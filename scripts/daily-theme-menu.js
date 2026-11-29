#!/usr/bin/env node
/**
 * The menu the seeded daily draws its themes from: regions, countries and category + place
 * pairings, alongside the categories. Writes src/data/dailyThemeMenu.json.
 *
 *   npm run daily-menu                      # dry run: what a new epoch would hold, and why
 *   npm run daily-menu -- --from 2026-11-02 # append that epoch to the menu
 *
 * The menu is frozen and dated, never derived at runtime. A day's theme is drawn by a seeded
 * RNG as `list[floor(random() * list.length)]`, so any change to a list re-themes every date
 * it covers, past ones included, and the recency chain then replays decks nobody was dealt.
 * An epoch therefore only ever applies from a `from` date that has not opened yet, and a
 * change to the menu is a new epoch, not an edit. See docs/curated-themes/index.md, "Seeded
 * themes: the dated menu".
 *
 * A candidate is admitted on two gates, both measured over the pool the daily would deal:
 *
 *   MIN_POOL             30 cards: a deck worth a day.
 *   MIN_BAND_ZERO_DAILY  8 cards in the easiest quarter of the whole catalogue. The ramp's
 *                        opening consumes about 4, and pool size does not predict this
 *                        (South Korea has 56 cards and 1 easy one), so without the gate a
 *                        themed day opens on hard cards. 8 leaves room for an overlapping theme
 *                        earlier in the week having used some.
 *
 * Admission and drift are two numbers on purpose. "Easy" is the easiest quarter of the whole
 * catalogue, so every new card moves the line and an admitted entry slowly loses easy cards
 * with nothing about it changing. An entry admitted on 8 stays on the menu down to
 * MIN_BAND_ZERO_DRIFT (5): one above the 4 the opening keeps however many the week used
 * (FOOTHOLD_FLOOR in src/utils/dailyPool.ts), so a player is never dealt a hard opening.
 * src/utils/dailyThemeMenu.test.ts checks the latest epoch against the drift floor.
 *
 *   npm run daily-menu -- --repair          # below the drift floor? append a fresh epoch
 *
 * `--repair` is what keeps drift from stopping anything: when an entry of the latest epoch has
 * fallen under the drift floor it appends an epoch built from today's catalogue, starting
 * REPAIR_LEAD_DAYS out (or the day after the latest epoch, if that is later), and otherwise
 * writes nothing. The factory's ship stage runs it before its tests.
 */

const fs = require('fs');
const path = require('path');
const { buildIndex, loadEligibleEvents } = require('./themes/catalogue');
const { regionSetOf } = require('./events/region-spec');
const taxonomy = require('../src/data/regions.json');

const MENU_PATH = path.join(__dirname, '..', 'src', 'data', 'dailyThemeMenu.json');
const TYPES_PATH = path.join(__dirname, '..', 'src', 'types', 'index.ts');

const MIN_POOL = 30;
const MIN_BAND_ZERO_DAILY = 8;
/** Where an admitted entry may drift to before the menu needs a new epoch. */
const MIN_BAND_ZERO_DRIFT = 5;
/** How far out a repair epoch starts: past any deck PR's merge, so it never touches a live day. */
const REPAIR_LEAD_DAYS = 30;
/** An entry this close to a gate is flagged, since the next catalogue change may cross it. */
const NEAR_GATE = 1.2;

/** The share of seeded days each kind of theme gets. Integers; only their ratio matters. */
const WEIGHTS = { all: 30, category: 25, region: 10, country: 15, mix: 20 };

/** Global is a footprint, not a place a player would pick as a theme. */
const EXCLUDED_REGIONS = new Set(['Global']);

/** Mirrors `opensAtMs` in lib/themes/schema.ts: date D opens at D 00:00 in UTC+14. */
function opensAtMs(date) {
  return Date.parse(`${date}T00:00:00Z`) - 14 * 3600 * 1000;
}

/** ALL_CATEGORIES, in its declared order, read out of src/types/index.ts. */
function readAllCategories() {
  const source = fs.readFileSync(TYPES_PATH, 'utf8');
  const match = source.match(/ALL_CATEGORIES: Category\[\] = \[([^\]]*)\]/);
  if (!match) throw new Error(`could not find ALL_CATEGORIES in ${TYPES_PATH}`);
  return [...match[1].matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
}

function measure(events, bandOf) {
  const bands = [0, 0, 0, 0];
  for (const event of events) bands[bandOf(event)]++;
  return { n: events.length, bands };
}

const passes = (m) => m.n >= MIN_POOL && m.bands[0] >= MIN_BAND_ZERO_DAILY;
const nearGate = (m) => m.n < MIN_POOL * NEAR_GATE || m.bands[0] < MIN_BAND_ZERO_DAILY * NEAR_GATE;

function buildEpoch() {
  const events = loadEligibleEvents();
  const { bandOf } = buildIndex(events);
  const categories = readAllCategories();

  const regionsOf = new Map(events.map((e) => [e.name, regionSetOf(e.regions ?? [])]));
  const inRegion = (region) => (e) => regionsOf.get(e.name).has(region);
  const inCountry = (country) => (e) => (e.regions ?? []).includes(country);

  const countryCounts = new Map();
  for (const event of events) {
    for (const tag of event.regions ?? []) {
      if (Object.prototype.hasOwnProperty.call(taxonomy.countries, tag)) {
        countryCounts.set(tag, (countryCounts.get(tag) ?? 0) + 1);
      }
    }
  }
  // Most-tagged first, the order the country picker uses; frozen once written.
  const allCountries = [...countryCounts.keys()].sort(
    (a, b) => countryCounts.get(b) - countryCounts.get(a) || a.localeCompare(b)
  );
  const allRegions = taxonomy.regions.filter((r) => !EXCLUDED_REGIONS.has(r));

  const report = [];
  const admit = (kind, label, pool) => {
    const m = measure(pool, bandOf);
    report.push({ kind, label, ...m, ok: passes(m), near: passes(m) && nearGate(m) });
    return passes(m);
  };

  const regions = allRegions.filter((r) => admit('region', r, events.filter(inRegion(r))));
  const countries = allCountries.filter((c) => admit('country', c, events.filter(inCountry(c))));
  const mixes = [];
  for (const category of categories) {
    const inCategory = events.filter((e) => e.category === category);
    for (const region of allRegions) {
      if (admit('mix', `${category} / ${region}`, inCategory.filter(inRegion(region)))) {
        mixes.push([category, region]);
      }
    }
    for (const country of allCountries) {
      if (admit('mix', `${category} / ${country}`, inCategory.filter(inCountry(country)))) {
        mixes.push([category, country]);
      }
    }
  }

  return {
    epoch: { weights: WEIGHTS, categories, regions, countries, mixes },
    report,
    eligible: events.length,
  };
}

function printReport({ epoch, report, eligible }) {
  console.log(`Eligible events: ${eligible}`);
  console.log(`Gates: ${MIN_POOL}+ cards and ${MIN_BAND_ZERO_DAILY}+ in band 0\n`);
  const near = report.filter((r) => r.near);
  if (near.length > 0) {
    console.log(`Admitted but within ${Math.round((NEAR_GATE - 1) * 100)}% of a gate:`);
    for (const r of near)
      console.log(`  ${r.kind.padEnd(8)} ${r.label}  n=${r.n} bands=${r.bands.join('/')}`);
    console.log('');
  }
  const rejected = report.filter((r) => !r.ok && r.n >= MIN_POOL);
  if (rejected.length > 0) {
    console.log(`Big enough but too few easy cards (${rejected.length}):`);
    for (const r of rejected)
      console.log(`  ${r.kind.padEnd(8)} ${r.label}  n=${r.n} bands=${r.bands.join('/')}`);
    console.log('');
  }
  console.log(
    `Epoch: ${epoch.categories.length} categories, ${epoch.regions.length} regions, ` +
      `${epoch.countries.length} countries, ${epoch.mixes.length} pairings`
  );
}

function readMenu() {
  return fs.existsSync(MENU_PATH) ? JSON.parse(fs.readFileSync(MENU_PATH, 'utf8')) : { epochs: [] };
}

/**
 * The latest epoch's entries that have drifted under the drift floor (or under MIN_POOL),
 * measured the way src/utils/dailyThemeMenu.test.ts measures them.
 */
function driftFailures(epoch) {
  if (!epoch) return [];
  const events = loadEligibleEvents();
  const { bandOf } = buildIndex(events);
  const isCountry = (place) => Object.prototype.hasOwnProperty.call(taxonomy.countries, place);
  const regionsOf = new Map(events.map((e) => [e.name, regionSetOf(e.regions ?? [])]));
  const inPlace = (place) =>
    isCountry(place)
      ? (e) => (e.regions ?? []).includes(place)
      : (e) => regionsOf.get(e.name).has(place);

  const entries = [
    ...epoch.regions.map((place) => [place, events.filter(inPlace(place))]),
    ...epoch.countries.map((place) => [place, events.filter(inPlace(place))]),
    ...epoch.mixes.map(([category, place]) => [
      `${category} / ${place}`,
      events.filter((e) => e.category === category).filter(inPlace(place)),
    ]),
  ];
  const failures = [];
  for (const [label, pool] of entries) {
    const m = measure(pool, bandOf);
    if (m.n < MIN_POOL || m.bands[0] < MIN_BAND_ZERO_DRIFT) {
      failures.push(`${label}: ${m.n} cards, ${m.bands[0]} easy`);
    }
  }
  return failures;
}

const DAY_MS = 86400000;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

function appendEpoch(menu, from, epoch) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) throw new Error(`--from wants YYYY-MM-DD, got ${from}`);
  if (opensAtMs(from) <= Date.now()) {
    throw new Error(
      `${from} has already opened (at ${new Date(opensAtMs(from)).toISOString()}). ` +
        'An epoch must start on a date nobody has played yet.'
    );
  }
  const last = menu.epochs.at(-1);
  if (last && from <= last.from) {
    throw new Error(`--from ${from} must be after the last epoch's ${last.from}`);
  }
  menu.epochs.push({ from, ...epoch });
  fs.writeFileSync(MENU_PATH, `${JSON.stringify(menu, null, 2)}\n`);
  console.log(`\nAppended the epoch from ${from} to ${path.relative(process.cwd(), MENU_PATH)}.`);
}

/** `--repair`: a new epoch only when the latest one has drifted under the floor. */
function repair() {
  const menu = readMenu();
  const last = menu.epochs.at(-1);
  const failures = driftFailures(last);
  if (failures.length === 0) {
    console.log(
      `The latest epoch is above the drift floor (${MIN_BAND_ZERO_DRIFT}+ easy). Nothing written.`
    );
    return;
  }
  console.log(`Under the drift floor (${MIN_BAND_ZERO_DRIFT}+ easy, ${MIN_POOL}+ cards):`);
  for (const failure of failures) console.log(`  ${failure}`);
  const lead = Date.now() + REPAIR_LEAD_DAYS * DAY_MS;
  const afterLast = last ? Date.parse(last.from) + DAY_MS : 0;
  const built = buildEpoch();
  printReport(built);
  appendEpoch(menu, isoDay(Math.max(lead, afterLast)), built.epoch);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--repair')) {
    repair();
    return;
  }
  appendFromArgs(args);
}

function appendFromArgs(args) {
  const fromIndex = args.indexOf('--from');
  const from = fromIndex === -1 ? null : args[fromIndex + 1];

  const built = buildEpoch();
  printReport(built);
  if (!from) {
    console.log('\nDry run. Pass --from YYYY-MM-DD to append this epoch.');
    return;
  }
  appendEpoch(readMenu(), from, built.epoch);
}

if (require.main === module) main();

module.exports = { MIN_BAND_ZERO_DAILY, MIN_BAND_ZERO_DRIFT, driftFailures, repair };
