#!/usr/bin/env node
/**
 * The preamble every factory stage runs first (factory.md, The clone), in code rather than in
 * the skill's prose, because it is the part that can destroy work if it runs in the wrong place.
 *
 *   node scripts/factory/start.js            # auto: the state machine picks the stage
 *   node scripts/factory/start.js <health|author|art-batch|qc|ship|schedule>   # force one
 *
 * **One scheduled task runs the whole factory** (factory.md, section 2). With no stage, or
 * `auto`, phase 2 picks the first stage that has work, downstream first so a deck in flight
 * finishes before another starts (pickStage, below). Each run still does exactly one stage.
 *
 * It prints one JSON object as its last line:
 *   {"action": "run", "stage", "deck", "branch", "token", ...}  do the stage, then unlock
 *   {"action": "exit", "reason"}                                 nothing to do; lock released
 *   {"action": "blocked", "reason", ...}                         needs Edward; lock released
 *
 * Phase 1, which may be an old copy of this file left by the last checkout:
 *   1. The guard: refuse unless the repo folder is `when-factory` and a full clone (not a
 *      worktree). Everything after this resets the working tree.
 *   2. Take the global lock, or exit at once if another stage holds it.
 *   3. Rescue anything the reset would destroy (rescueWork: a stash, a branch), then
 *      `git fetch origin`, check out origin/main detached and clean the tree, keeping only
 *      node_modules, .env and settings.local.json.
 *   4. Re-run this script from the fresh checkout, so phase 2 is always main's version.
 * Phase 2:
 *   5. Register the JSON merge driver in the clone's own git config.
 *   6. Pick the deck for this stage (oldest first, at most one).
 *   7. Check out claude/deck-<id> from origin, or branch it off origin/main for a new deck, and
 *      merge origin/main into an existing one so the deck stays mergeable and runs current code.
 *   8. `npm ci`, only if package-lock.json changed since the last install.
 * Before picking, every run also brings each open deck PR's branch up to date with main
 * (refreshOpenDecks), reported as `refreshed_prs` / `refresh_blocked`.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const config = require('./config');
const lock = require('./lock');

const {
  REPO_ROOT,
  FACTORY_DIRNAME,
  DECK_BRANCH_PREFIX,
  MAX_IN_FLIGHT,
  BACKOFF_MS,
  NO_BACKOFF,
  HEALTH_EVERY_MS,
} = config;
const STAGES = ['health', 'author', 'art-batch', 'qc', 'ship', 'schedule'];
/** The order `auto` tries them in: cheap periodic checks when due, then downstream first. */
const AUTO_ORDER = ['health', 'schedule', 'ship', 'qc', 'art-batch', 'author'];
/** Stages that work on main and need no deck. */
const NO_DECK = new Set(['health', 'schedule']);
const KEEP = ['node_modules', '.env', '.claude/settings.local.json'];
/**
 * What a stage syncs to and branches from. Always origin/main in a real run; the override is
 * for trying out factory changes from a branch before they merge.
 */
const BASE = process.env.FACTORY_BASE_REF || 'origin/main';

function git(args, opts = {}) {
  return execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8', ...opts });
}

/**
 * Check out a deck branch from origin and merge `base` into it with the JSON merge driver,
 * pushing the merge commit if there was one. **Main is only ever merged into a deck branch,
 * never the other way:** a deck reaches main only when Edward merges its PR by hand.
 * Returns {merged} or {conflicted: [files]}, leaving the branch checked out (or the merge aborted).
 */
function mergeBaseInto(branch, { base = BASE, cwd = REPO_ROOT } = {}) {
  const g = (args, opts = {}) => execFileSync('git', args, { cwd, encoding: 'utf8', ...opts });
  g(['checkout', '-B', branch, `origin/${branch}`], { stdio: 'ignore' });
  const before = g(['rev-parse', 'HEAD']).trim();
  try {
    g(['merge', '--no-edit', base], { stdio: ['ignore', 'ignore', 'pipe'] });
  } catch {
    const conflicted = g(['diff', '--name-only', '--diff-filter=U'])
      .trim()
      .split('\n')
      .filter(Boolean);
    g(['merge', '--abort'], { stdio: 'ignore' });
    return { conflicted };
  }
  const merged = g(['rev-parse', 'HEAD']).trim() !== before;
  if (merged) g(['push', 'origin', branch], { stdio: 'ignore' });
  return { merged };
}

/** The GitHub state of a branch's PR (OPEN, MERGED, CLOSED), or null if there is none or gh fails. */
function prState(branch, cwd = REPO_ROOT) {
  try {
    return execFileSync('gh', ['pr', 'view', branch, '--json', 'state', '-q', '.state'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

/**
 * Keep every open deck PR up to date with main, at the start of every run (factory.md,
 * "Keeping open PRs mergeable"). A deck at pr-open is never picked by a stage again, so without
 * this its branch would stop taking in main, and after another deck merged its PR would conflict
 * on GitHub, which can't run the JSON merge driver. This is GitHub's "Update branch", done with
 * the driver: main is merged into the PR's branch, and the PR itself is left for Edward.
 * Returns {refreshed: [ids], blocked: [{deck, conflicted}]}; the clone ends back on `base`.
 */
function refreshOpenDecks(decks, { base = BASE, cwd = REPO_ROOT, stateOf = prState } = {}) {
  const g = (args, opts = {}) => execFileSync('git', args, { cwd, encoding: 'utf8', ...opts });
  const refreshed = [];
  const blocked = [];
  for (const deck of decks) {
    if (!deck.status || deck.status.stage !== 'pr-open') continue;
    const branch = `${DECK_BRANCH_PREFIX}${deck.id}`;
    if (stateOf(branch, cwd) !== 'OPEN') continue;
    try {
      g(['merge-base', '--is-ancestor', base, `origin/${branch}`], { stdio: 'ignore' });
      continue; // already contains main
    } catch {
      // behind main: bring it up to date
    }
    const result = mergeBaseInto(branch, { base, cwd });
    if (result.conflicted) blocked.push({ deck: deck.id, conflicted: result.conflicted });
    else if (result.merged) refreshed.push(deck.id);
  }
  g(['checkout', '--force', '--detach', base], { stdio: 'ignore' });
  return { refreshed, blocked };
}

function emit(result) {
  console.log(JSON.stringify(result));
}

function guardProblem(cwd = process.cwd(), root = REPO_ROOT) {
  if (path.basename(root) !== FACTORY_DIRNAME) {
    return `this checkout is ${root}, not a ${FACTORY_DIRNAME} clone; a stage resets its working tree, so it only runs there`;
  }
  const rel = path.relative(fs.realpathSync(root), fs.realpathSync(cwd));
  if (rel.startsWith('..') || path.isAbsolute(rel)) return `cwd ${cwd} is outside ${root}`;
  if (!fs.statSync(path.join(root, '.git')).isDirectory()) {
    return `${root} is a worktree; the factory runs in a full clone`;
  }
  return null;
}

/** Deck stages each stage works on, and whether a deck has work for it. */
function hasWork(stage, status) {
  if (!status) return false;
  const states = Object.values(status.slugs).map((s) => s.state);
  switch (stage) {
    case 'art-batch':
      return (
        ['authored', 'art-in-progress'].includes(status.stage) &&
        states.some((s) => s === 'pending' || s === 'qc-fail')
      );
    case 'qc':
      return states.includes('downloaded');
    case 'ship':
      // A card with no art means an unplayable deck: it waits for Edward, not for ship.
      return (
        ['ready-to-ship', 'uploaded'].includes(status.stage) && !states.includes('needs-human')
      );
    default:
      return false;
  }
}

const IN_FLIGHT_STAGES = new Set(['authored', 'art-in-progress', 'ready-to-ship', 'uploaded']);

/**
 * Which deck a stage takes. `decks` is decks.js's list, oldest first; `next` is the backlog's
 * next theme. Returns {deck, isNew} or {exit: reason, waiting?: [reasons]}.
 *
 * With a run log (auto), a deck whose last run of this stage ended blocked or failed is passed
 * over until its backoff ends, and the next deck with work goes instead: one deck's failing
 * check must never hold up the decks behind it. Forcing a stage passes no log and takes the
 * oldest deck, as before.
 */
function pickDeck(stage, decks, next, { runLog, now = Date.now() } = {}) {
  if (stage === 'author') {
    // A deck whose authoring crashed has a branch but no status.json yet: finish it first.
    const resume = decks.find((d) => !d.status && d.backlogStatus === 'authoring');
    if (resume) return { deck: resume.id, isNew: false, resumed: true };
    // A deck waiting only on Edward (a card with no art) doesn't hold a slot: the factory keeps
    // making decks while it waits, and the exit reason keeps naming it.
    const inFlight = decks.filter(
      (d) =>
        (!d.status && d.backlogStatus === 'authoring') ||
        (d.status && IN_FLIGHT_STAGES.has(d.status.stage) && !needsHuman(d).length)
    );
    if (inFlight.length >= MAX_IN_FLIGHT) {
      return {
        exit: `${inFlight.length} decks are still in progress (${inFlight.map((d) => d.id).join(', ')}); the cap is ${MAX_IN_FLIGHT}`,
      };
    }
    if (!next) return { exit: 'no queued theme left in backlog.json' };
    return { deck: next.id, isNew: true, theme: next };
  }
  const waiting = [];
  for (const d of decks) {
    if (!hasWork(stage, d.status)) continue;
    const why = runLog && outcomeBackoff(stage, runLog.decks?.[d.id]?.[stage], now);
    if (!why) return { deck: d.id, isNew: false };
    waiting.push(`${stage} ${d.id} (${why})`);
  }
  return waiting.length
    ? { exit: `every deck with work for ${stage} is backing off`, waiting }
    : { exit: `no deck has work for ${stage}` };
}

/** The local calendar day, for "once a day" and "until tomorrow". */
const localDay = (t) => new Date(t).toLocaleDateString('en-CA');

/** A finished deck's cards that have no art, which ship won't take until Edward resets them. */
function needsHuman(d) {
  if (!d.status || !['ready-to-ship', 'uploaded'].includes(d.status.stage)) return [];
  return Object.keys(d.status.slugs).filter((slug) => d.status.slugs[slug].state === 'needs-human');
}

function waitingOnEdward(decks) {
  return decks
    .filter((d) => needsHuman(d).length)
    .map((d) => `${d.id} needs Edward for ${needsHuman(d).join(', ')}`);
}

/**
 * Why `auto` should leave a stage alone for now, or null. A stage that ended blocked or failed
 * waits BACKOFF_MS, so one broken stage (Chrome signed out, a merge conflict) can't take every
 * run; art that hit Gemini's daily cap waits for the next local day. A blocked art batch doesn't
 * wait (NO_BACKOFF): Gemini's outages pass quickly. Forcing a stage ignores all of it.
 */
function backoffReason(stage, runLog, now) {
  const last = runLog[stage];
  if (!last) return null;
  if (last.outcome === 'quota') return outcomeBackoff(stage, last, now);
  // A run that names its deck backs off only that deck (pickDeck), not the whole stage.
  if (last.deck) return null;
  return outcomeBackoff(stage, last, now);
}

/** Why one recorded run (a stage's, or a stage's on one deck) still holds it off, or null. */
function outcomeBackoff(stage, last, now) {
  if (!last) return null;
  const at = Date.parse(last.at);
  if (last.outcome === 'quota' && localDay(at) === localDay(now))
    return 'image quota used up today';
  if (NO_BACKOFF.includes(stage)) return null;
  if ((last.outcome === 'blocked' || last.outcome === 'failed') && now - at < BACKOFF_MS) {
    return `${last.outcome} at ${last.at}; waiting ${BACKOFF_MS / 3600000}h`;
  }
  return null;
}

/**
 * Which stage an `auto` run takes. Returns pickDeck's result plus `stage`, or {exit: reason}.
 * `pending` is how many merged decks are not on the calendar yet.
 */
function pickStage({ decks, next, runLog = {}, now = Date.now(), pending = 0 }) {
  const waiting = [];
  for (const stage of AUTO_ORDER) {
    const why = backoffReason(stage, runLog, now);
    const last = runLog[stage];
    let pick = null;
    if (stage === 'health') {
      if (!last || now - Date.parse(last.at) >= HEALTH_EVERY_MS) pick = { deck: null };
    } else if (stage === 'schedule') {
      if (pending > 0 && (!last || localDay(Date.parse(last.at)) !== localDay(now)))
        pick = { deck: null };
    } else {
      const p = pickDeck(stage, decks, next, { runLog, now });
      if (!p.exit) pick = p;
      else if (p.waiting) waiting.push(...p.waiting);
    }
    if (!pick) continue;
    if (why) {
      waiting.push(`${stage} (${why})`);
      continue;
    }
    return { stage, ...pick };
  }
  waiting.push(...waitingOnEdward(decks));
  return { exit: `nothing to do${waiting.length ? `; waiting: ${waiting.join(', ')}` : ''}` };
}

function registerMergeDriver() {
  const driver = `node ${path.join(REPO_ROOT, 'scripts', 'factory', 'json-merge.js')} %O %A %B %P`;
  git(['config', 'merge.factory-json.name', 'structural JSON merge for the deck factory']);
  git(['config', 'merge.factory-json.driver', driver]);
  const attributes = path.join(REPO_ROOT, '.git', 'info', 'attributes');
  const line = '*.json merge=factory-json';
  const current = fs.existsSync(attributes) ? fs.readFileSync(attributes, 'utf8') : '';
  if (!current.split('\n').includes(line)) {
    fs.mkdirSync(path.dirname(attributes), { recursive: true });
    fs.writeFileSync(
      attributes,
      current + (current && !current.endsWith('\n') ? '\n' : '') + line + '\n'
    );
  }
}

function npmCiIfNeeded() {
  const lockfile = path.join(REPO_ROOT, 'package-lock.json');
  const stamp = path.join(REPO_ROOT, 'node_modules', '.factory-lock-hash');
  const hash = crypto.createHash('sha256').update(fs.readFileSync(lockfile)).digest('hex');
  const installed = fs.existsSync(stamp) ? fs.readFileSync(stamp, 'utf8').trim() : null;
  if (installed === hash && fs.existsSync(path.join(REPO_ROOT, 'node_modules'))) return false;
  const result = spawnSync('npm', ['ci'], {
    cwd: REPO_ROOT,
    // npm's chatter goes to stderr: stdout carries only the JSON result.
    stdio: ['ignore', process.stderr, process.stderr],
    env: { ...process.env, PUPPETEER_SKIP_DOWNLOAD: 'true' },
  });
  if (result.status !== 0) throw new Error('npm ci failed');
  fs.writeFileSync(stamp, hash + '\n');
  return true;
}

/** Scratch a stage writes and never commits; it has a lasting copy elsewhere (schedule.md). */
const SCRATCH = [':(exclude)factory/dispatch'];

/**
 * Never lose work to the reset in phase 1. The clone belongs to the factory, but a person or a
 * crashed run can leave changes in it: on 2026-11-28 a fix built by hand in this folder was
 * wiped by the next hourly run. Any uncommitted change is stashed and any local commit that no
 * remote has gets a branch, so the reset destroys nothing and the run still goes ahead.
 * Returns a one-line note for the report, or null when there was nothing to keep.
 */
function rescueWork(cwd = REPO_ROOT, now = new Date()) {
  const g = (args) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const notes = [];
  let unpushed = '';
  try {
    unpushed = g(['rev-list', '--max-count=1', 'HEAD', '--not', '--remotes']);
  } catch {
    // no HEAD yet, or no remotes: nothing to compare against
  }
  if (unpushed) {
    const name = `factory-rescue/${stamp}`;
    g(['branch', name, 'HEAD']);
    notes.push(`local commits kept on branch ${name}`);
  }
  if (g(['status', '--porcelain', '--', '.', ...SCRATCH])) {
    try {
      g([
        'stash',
        'push',
        '--include-untracked',
        '-m',
        `factory-rescue ${stamp}`,
        '--',
        '.',
        ...SCRATCH,
      ]);
      notes.push(`uncommitted changes stashed as "factory-rescue ${stamp}"`);
    } catch (error) {
      // A run that died mid-merge can't be stashed; that half-merge is the factory's own.
      notes.push(`could not stash uncommitted changes (${error.message.split('\n')[0]})`);
    }
  }
  return notes.length ? notes.join('; ') : null;
}

function phase1(stage) {
  const problem = guardProblem();
  if (problem) {
    emit({ action: 'blocked', reason: problem });
    process.exit(2);
  }
  const taken = lock.acquire({ stage });
  if (!taken.ok) {
    const h = taken.holder;
    emit({ action: 'exit', reason: `locked by ${h.stage} (pid ${h.pid}) since ${h.at}` });
    return;
  }
  const { token } = taken.lock;
  let rescued = null;
  try {
    rescued = rescueWork();
    git(['fetch', '--prune', 'origin'], { stdio: ['ignore', 'ignore', 'inherit'] });
    // A run that died mid-merge leaves MERGE_HEAD behind; a hard reset clears it.
    git(['reset', '--hard', '--quiet'], { stdio: 'ignore' });
    git(['checkout', '--force', '--detach', BASE], { stdio: 'ignore' });
    git(['clean', '-ffdx', ...KEEP.flatMap((p) => ['-e', p])], { stdio: 'ignore' });
  } catch (error) {
    lock.release({ token });
    emit({ action: 'blocked', reason: `sync failed: ${error.message.split('\n')[0]}` });
    process.exit(1);
  }
  const result = spawnSync(process.execPath, [__filename, stage, '--phase2', token], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    env: { ...process.env, FACTORY_RESCUED: rescued || '' },
  });
  process.exit(result.status ?? 1);
}

async function phase2(requested, token) {
  let stage = requested;
  let refresh = { refreshed: [], blocked: [] };
  let pickedDeck;
  const rescued = process.env.FACTORY_RESCUED || null;
  const finish = (result) => {
    if (refresh.refreshed.length) result.refreshed_prs = refresh.refreshed;
    if (refresh.blocked.length) result.refresh_blocked = refresh.blocked;
    if (rescued) result.rescued = rescued;
    if (result.action !== 'run') lock.release({ token });
    // A stage that can't even start is backed off like one that failed, or every auto run
    // would pick it again. Against its deck, when it has one, so the next deck still goes.
    if (result.action === 'blocked' && stage !== 'auto') {
      lock.recordRun({ stage, outcome: 'blocked', deck: pickedDeck });
    }
    emit(result);
  };
  try {
    registerMergeDriver();
    const { listDecks } = require('./decks');
    const backlog = require('./backlog');
    const decks = listDecks();
    refresh = refreshOpenDecks(decks);
    const doc = JSON.parse(fs.readFileSync(config.BACKLOG_FILE, 'utf8'));
    const next = backlog.nextTheme(doc.themes, backlog.inFlightIds());

    let pick = null;
    if (requested === 'auto') {
      let pending = 0;
      try {
        pending = (await require('./next-slot').pendingDecks()).length;
      } catch {
        // No calendar, no scheduling this run; every other stage still works offline.
      }
      pick = pickStage({ decks, next, runLog: lock.readRunLog(), pending });
      if (pick.exit) {
        finish({ action: 'exit', reason: pick.exit });
        return;
      }
      stage = pick.stage;
      // The lock was taken as `auto`; name the stage, so its outcome is logged against it.
      lock.refresh({ token, stage });
    }

    if (NO_DECK.has(stage)) {
      npmCiIfNeeded();
      finish({
        action: 'run',
        stage,
        deck: null,
        branch: null,
        token,
        decks: decks.map((d) => d.id),
      });
      return;
    }

    if (!pick) pick = pickDeck(stage, decks, next);
    if (pick.exit) {
      finish({ action: 'exit', reason: pick.exit });
      return;
    }

    pickedDeck = pick.deck;
    // The lock names the deck, so unlock records the outcome against it (per-deck backoff).
    lock.refresh({ token, deck: pick.deck });
    const branch = `${DECK_BRANCH_PREFIX}${pick.deck}`;
    if (pick.isNew) {
      git(['checkout', '-B', branch, BASE], { stdio: 'ignore' });
    } else {
      const result = mergeBaseInto(branch);
      if (result.conflicted) {
        finish({
          action: 'blocked',
          reason: `merging ${BASE} into ${branch} conflicts`,
          deck: pick.deck,
          conflicted: result.conflicted,
        });
        return;
      }
    }
    const installed = npmCiIfNeeded();
    finish({
      action: 'run',
      stage,
      deck: pick.deck,
      branch,
      token,
      new_deck: pick.isNew,
      resumed: Boolean(pick.resumed),
      npm_ci: installed,
      theme: pick.theme || undefined,
    });
  } catch (error) {
    finish({ action: 'blocked', reason: error.message.split('\n')[0] });
    process.exitCode = 1;
  }
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const stage = argv[0] && !argv[0].startsWith('--') ? argv.shift() : 'auto';
  const [flag, token] = argv;
  if (stage !== 'auto' && !STAGES.includes(stage)) {
    console.error(`usage: start.js [auto|${STAGES.join('|')}]`);
    process.exit(1);
  }
  if (flag === '--phase2') phase2(stage, token);
  else phase1(stage);
}

module.exports = {
  AUTO_ORDER,
  backoffReason,
  guardProblem,
  hasWork,
  mergeBaseInto,
  pickDeck,
  pickStage,
  refreshOpenDecks,
  rescueWork,
  STAGES,
};
