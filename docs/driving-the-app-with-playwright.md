# Driving & Playing "When" with Playwright

A runbook for automating the app end-to-end — launching it, clicking through
it, placing cards, and (on production) playing the daily and submitting a
leaderboard score. Everything here is **not obvious** and cost real debugging
time to find.

If you only need to confirm a change works in the running app, this is your
fast path. Read it top-to-bottom once; after that the code blocks are
copy-pasteable.

---

## 1. Prerequisites (fresh container)

```bash
npm install                                   # only for a local dev server; project deps aren't pre-populated
NODE_PATH=/opt/node22/lib/node_modules node yourscript.js
```

- The Playwright driver is installed globally (1.56, at
  `/opt/node22/lib/node_modules/playwright`), so `npm install playwright` is
  unnecessary: run any script, in the repo or a scratchpad, with
  `NODE_PATH=/opt/node22/lib/node_modules`. Driving production needs no
  `npm install` at all.
- Chromium is already on disk at **`/opt/pw-browsers/chromium`** (a symlink).
  Never run `playwright install`. Always launch with
  `executablePath: '/opt/pw-browsers/chromium'`.

## 2. Launching the app

**Local (frontend only, no leaderboard API):**

```bash
BROWSER=none npm start        # serves http://localhost:3000 ; leave running in background
```

Use `vercel dev` instead if you need the `/api/leaderboard/*` routes (needs
Upstash Redis env vars — usually absent locally, so leaderboard submit 404s).

**Production (the real site, real leaderboard):** navigate to
`https://play-when.com/daily`. Note the apex 307-redirects to `www.` — either
host works. Production needs the proxy + TLS workaround below.

## 3. Three gotchas that will waste your time if you don't know them

| Symptom                                                                            | Cause                                                                                         | Fix                                                                                  |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `page.goto` hangs on `networkidle`                                                 | dev server keeps an HMR websocket open, so the network is never idle                          | use `waitUntil: 'domcontentloaded'` + explicit `waitForTimeout`/`waitFor`            |
| `page.screenshot` times out "waiting for fonts to load"                            | Google Fonts requests hang through the egress proxy, so `document.fonts.ready` never resolves | `page.route` and **abort** external fonts/analytics/images (regex below)             |
| Every HTTPS request to production is `net::ERR_CONNECTION_RESET` (curl works fine) | The egress proxy resets Chromium's TLS 1.3 **post-quantum ClientHello**                       | launch with `--ssl-version-max=tls1.2` **and** route Chromium through `$HTTPS_PROXY` |

Boilerplate that handles all three:

```js
const { chromium } = require('playwright');
const proxy = process.env.HTTPS_PROXY; // e.g. http://127.0.0.1:45019 (port rotates)
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium',
  args: ['--no-sandbox', '--ssl-version-max=tls1.2', '--disable-quic'], // tls flag only needed for prod
  proxy: proxy ? { server: proxy } : undefined, // omit for localhost
});
const ctx = await browser.newContext({
  viewport: { width: 402, height: 1200 }, // tall = fewer scroll problems (see §6)
  deviceScaleFactor: 2,
  isMobile: false, // keep the mouse/PointerSensor path
  ignoreHTTPSErrors: true, // trust the proxy's MITM cert (prod)
});
const page = await ctx.newPage();
await page.route('**/*', (r) => {
  const u = r.request().url();
  return /fonts\.googleapis|fonts\.gstatic|gstatic|google-analytics|googletagmanager|cloudinary/.test(
    u
  )
    ? r.abort()
    : r.continue(); // NEVER abort play-when.com/api/* calls
});
await page.goto('http://localhost:3000/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
```

(Aborting Cloudinary just means card art is blank — harmless for driving the game.)

## 4. Selectors & on-screen state

The app has almost **no `data-testid`s**, so rely on these stable handles:

- **Active card (the drag handle):** `div.cursor-grab` (first match). Its
  `innerText` (first line) is the event's `friendly_name`. It is a 174px square in the middle of the screen; once lifted
  it is `invisible` in the hand and the drag overlay is the landscape card, centred on the
  pointer.
- **Placed timeline markers:** `[data-timeline-year]`. The attribute value is
  the event's `year` (negative = BCE). It is on every timeline card, including
  the pre-placed seed, and **tombstones (wrong placements) are excluded**, so
  `[data-timeline-year]` count − 1 == your score.
  **It is the year label beside the card, not the card**, so clicking it opens
  nothing — which looks like a broken feature rather than a bad selector. To open
  a placed card's detail popup, click the card itself. Placed cards are buttons
  with no `aria-label`, so their accessible name is their `friendly_name`:
  `page.getByRole('button', { name: /<friendly_name>/i })`.
- **The detail popup:** `[data-testid="modal-card"]` is the card, and
  `[data-testid="detail-scroll"]` is the region holding the image and prose
  together. The card is a constant 606px tall (628 if its title wraps to two
  lines) and must stay so after the shard loads and after scrolling to the end.
- **Drop zones (dnd-kit droppables, ids not in the DOM):** `timeline-zone`
  (the timeline) and `bottom-bar-zone` (the hand — a drop here returns the card).
- **Hand buttons:** Pass, on the hand's left, is `button[aria-label="Pass this card"]` and
  Swap, on its right, is `button[aria-label="Cycle to next card"]`. The passes left are `[data-testid="pass-count"]`, and
  a passed card on its way out is `[data-testid="passed-card"]` for about 0.4 s. Both buttons
  are disabled during a drag and while a placement animates. The cards fanned behind the top
  one are `[data-hand-fan]`.
- **The hand shows the next card as soon as a card is dropped**, not when the placement
  settles. For the 0.6 s of a correct placement, and the 1.3 to 2.1 s of a miss, the top hand
  card is the next one but locked: its handle is `div.cursor-not-allowed`, not
  `div.cursor-grab`, and a tap on it does nothing. Wait for `div.cursor-grab` before the next
  drag, and read the card's name before the drop if the script needs the one just played.
- **There is no deck on screen.** A drawn card's first frame is off the bottom of the screen,
  240px under its place, and it is in place about a third of a second later. The cards left
  to draw are in the stats popup, `[data-testid="deck-count"]` ("30+" above thirty).
- **The dev server pauses for about a third of a second whenever the deck changes** (a pass,
  a correct placement). That is React's development build diffing the `state` prop for its
  performance track (`addObjectDiffToProperties` in a CPU profile), not the app. Time
  animations against `npm run build` served statically, never against `npm start`.
- **Top-left counters**, under the theme label: 📏 = timeline length, including the starting card (so one more
  than the score), `[data-testid="timeline-counter"]`; ⚡ = current streak,
  `[data-testid="streak-counter"]`, shown from 0. The row is one button,
  `aria-label` starting "Game stats", and tapping it opens the "Timeline Stats" popup. The
  hand count is the badge on the hand's top right corner, `[data-testid="hand-count"]`.
- **Pass ring:** `[data-testid="pass-ring"]` on the Pass button, `data-lit` = segments lit
  (0 to 2, or 3 for the first 170 ms of an earn). While a pass is being earned,
  `[data-testid="pass-count"]` shows the old count for half a second, then
  `[data-testid="pass-earned"]` (the "+1") is up for 0.75 s: wait about 1.3 s after the
  placement settles before reading the count.
- **Theme name:** the Daily card's band on Home shows the day's theme, and so does the
  label under the "When?" wordmark at the top left of the board in game (`div[title]`). A
  game has no top bar: the only control is `[aria-label="Go home"]`, top right.
- **No modal blocks the first drag.** How to Play opens from the menu only. To replay a
  fresh install's hints,
  `localStorage.removeItem('when-hints-seen')` — or click **Reset Hints** in the burger
  menu on Home (a game has no menu).
- **Onboarding hint strips:** one-line pills in `[role="status"]` (the in-game one sits
  just above the hand; each home tab has one under its heading). They appear once per
  install, never block a drag (the in-game ones are dismissed by a drag start), and
  tapping one dismisses it. The copy is in `src/utils/hintCopy.ts` if you need to match
  on it. The in-game idle nudge appears 4 s after play starts with no drag — note "play
  starts" is when the transition finishes, a second or two after the Play click, so budget
  from the first hand card appearing, not from the click.
- **A control nudged by a transform can never be clicked without `force: true`.**
  `animate-hint-glow` (infinite scale) and `animate-hint-lift` (infinite bob) never let
  Playwright's actionability check call the element "stable", so the click times out after 30 s.
  This looks like a broken selector and is not: a real tap works fine. It bites the swap and pass buttons,
  the Play button, the top-left counters and the top hand card, each while its hint is up.
  On a fresh install **"Play Daily Challenge" carries `animate-hint-glow`**, so click it with
  `{ force: true }`.
  The Daily card's eye is **not** affected: `animate-hint-halo` animates box-shadow only, so the
  element never moves and it clicks normally (measured at ~50 ms).
- **The in-game ladder is one pill per placement**, shown when the placement animation
  settles and replacing whatever is up: `wrong` → `correct` → `tapCard` → `stats` → `swap` →
  `pass`.
  Do **not** pause between drags to "let a hint appear": a test that waits never sees the
  pills race each other, which is where bugs hide. Each pill lands ~500-700 ms after `mouse.up`, and three of them glow a control at
  the same time (`[class*="animate-hint-"]`): the top hand card's wrapper for `tapCard`, the
  top-left counter button for `stats`, the cycle button for `swap`.
- **The menu drawer** (Home and the info pages only, never in a game): opened by
  `[aria-label="Open menu"]`. It does **not** close on
  Escape, and while open it swallows later clicks, so close it with
  `[aria-label="Close menu"]` (or reload) before driving anything else.
- **Home → Custom tab → start a game:** nav button `[aria-label="Custom game"]`, then
  the button matching `/Play\s+·/` ("Play · N events").
- **Custom filter chips** are `button[aria-pressed]`. A category chip's DOM text is the
  lowercase category id (`sports`), capitalised only by CSS, so match case-insensitively
  (`getByRole('button', { name: /^sports$/i })`); `:text-is("Sports")` never matches. Don't
  guard a chip click with `if (await chip.count())`: a filter click that silently no-ops
  looks exactly like a clean pass against an unfiltered deck.
- **Archive tab**: one row per day for the last 30 days, then tomorrow's daily locked,
  each `[data-testid="archive-day-YYYY-MM-DD"]` holding the play button ("Play Clockwork, Fri 2
  Oct"; today's is "Play <theme>, today") and, except on tomorrow's, a share button ("Challenge a
  friend: Clockwork, Fri 2 Oct" or "Share Clockwork, Fri 2 Oct"). The line reads "Missed", "High score: N" (or
  "N/M" on a curated day), "Played", "Today's challenge" or "Replay tomorrow". A row's art
  fills in one day per task after the tab opens, so wait before screenshotting it.
- **Game over:** the popup is a gallery, `[data-testid="gallery-grid"]`, one
  `[data-gallery-tile]` per card in date order (`placed`, `seed` or `missed`). The cards fly in
  from the board for about 1.4 s, in `[data-testid="gallery-flight"]` on `body`; the score and
  everything under it appear only after they land, so **wait about 2 s before reading or
  screenshotting it**. `reducedMotion: 'reduce'` skips the flight. The board behind is hidden
  (`.board-away`) until the popup closes. A Custom game shows **Restart** and **Home** in the
  bottom bar. The daily shows Today's Leaderboard and a name input pre-filled with a random
  name, with **Submit to Leaderboard**; once submitted, **Share** and a countdown take the
  form's place.
- **Leaderboard submit (at game over):** `input[placeholder*="name" i]` (maxlength
  20, pre-filled with a random name — clear it first), then the button matching
  `/submit to leaderboard/i`.

## 5. Placing a card — the drag that actually works

The board uses **`@dnd-kit`** with a custom **`PointerSensor`**
(`activationConstraint: { distance: 8 }`) and **`collisionDetection={pointerWithin}`**.
Two consequences:

1. dnd-kit **ignores HTML5 drag events**. Playwright's `dragTo` / synthetic
   `dragstart` do nothing. You must drive **real pointer events**.
2. Because collision is `pointerWithin`, the drop target is decided purely by
   the **pointer position** — so a correctly-placed pointer is all you need.

The recipe:

```js
await page.mouse.move(cx, cy); // cx,cy = active card centre
await page.mouse.down();
await page.mouse.move(cx, cy - 14, { steps: 4 }); // exceed the 8px activation distance
await page.mouse.move(targetX, targetY, { steps: 28 }); // drag to the insertion point
await page.mouse.move(targetX, targetY, { steps: 4 }); // settle onDragMove
await page.waitForTimeout(120);
await page.mouse.up();
await page.waitForTimeout(1600); // placement + feedback animation
```

**Computing `targetY` for insertion index `k`** (timeline is ascending, index 0
= earliest). The game picks the gap whose ghost card would sit closest to the pointer
(`nearestSlot` in `src/utils/dragScroll.ts`), and the ghost for gap `k` always sits exactly one
row below card `k - 1`, missed cards or not. So aim there. **Do not aim halfway between two
cards**: that was right until December 2026 and is now the boundary between two gaps.

```js
const pos = await page.$$eval('[data-timeline-year]', (els) =>
  els.map((e) => {
    const r = e.getBoundingClientRect();
    return r.top + r.height / 2;
  })
);
const rowHeight = await page.$eval(
  '[data-timeline-index]',
  (e) => e.getBoundingClientRect().height
);
const handTop = cardBox.y + 8; // the hand card stands 8px over the hand bar's top edge
let targetY;
if (pos.length === 0)
  targetY = (140 + handTop - 30) / 2; // empty timeline
else if (k <= 0)
  targetY = Math.max(148, pos[0] - 34); // before earliest
else targetY = Math.min(handTop - 30, pos[k - 1] + rowHeight); // after card k-1
const targetX = 402 / 2;
```

Keep `targetY` **above the hand bar** (`handTop`), or the drop lands in
`bottom-bar-zone` and the card just returns to hand.

## 6. The tall-timeline trap (important)

Once the timeline is longer than the viewport it scrolls, and your target
marker may be **off-screen**:

- Target **fully below the viewport** → drop is a **no-op** (card returns to
  hand, no penalty) — you get stuck re-drawing the same card forever.
- Target maps to a **wrong on-screen slot** → registers as a **wrong placement**
  (tombstone, hand shrinks by one).

Holding the card near the top or bottom of the board scrolls it (`useDragScroll`), about 300px/s,
so a script that rests the pointer there finds its measured positions stale. The bottom zone
only wakes once the pointer has been above it in the same drag. `[data-testid="drag-position"]`
is the bar on the right that shows the place while a card is carried.

Fix: **scroll the insertion boundary to centre before every drag.**

```js
await page.evaluate((k) => {
  const els = [...document.querySelectorAll('[data-timeline-year]')];
  els[Math.max(0, Math.min(els.length - 1, k))]?.scrollIntoView({
    block: 'center',
    behavior: 'instant',
  });
}, k);
await page.waitForTimeout(700); // then re-read marker rects and compute targetY
```

A tall viewport (height ≥ 1200) also helps by fitting more markers at once.

## 7. Modes, scoring & the daily

- **Game phases:** `loading → modeSelect → transitioning → playing → gameOver`.
- **One rule-set for every game:** a hand of 5, shown as the fanned cards in the hand bar. Correct
  placement → the card stays, a replacement is drawn, streak +1. Wrong placement →
  a grey tombstone at the card's true slot, hand −1, streak resets. **Game over when
  the hand is empty** (5 misses), or when a small deck runs dry ("Theme Cleared!" /
  "Perfect Clear!"). Score = events placed (the seed card excluded), plus best
  streak. `GameMode` is just `daily | suddenDeath`; they differ only in how the deck
  is built.
- **Deck size depends on the day's theme:** curated decks are ~30-36 cards, so a
  good game can clear one; seeded category/place days are filtered from the
  catalogue; Custom is filtered by difficulty, category, era, region and country.
- **Daily** (`/daily`, auto-starts): seeded per **local calendar date** — same
  cards, same order for everyone in the same timezone that day. Not UTC: see the
  header comment in `src/utils/puzzleDate.ts`, and note the test suite pins
  `TZ=America/Los_Angeles`. One-play-per-day is gated client-side, so a **fresh
  browser context replays the same seed** (useful if a tool bug forces a restart
  _before_ you submit). Single-player has no per-placement popups, so it flows
  fast.
- **Custom:** same mechanics, deck built from the Custom tab's filters.
- **Submitting:** at game over a "Submit to Leaderboard" panel appears. Fill the
  name input, click submit. The API dedups by a per-context deviceId, so a fresh
  context can submit once.

## 8. Oracle vs. honest play

- **Oracle (for smoke tests / guaranteed completion):** the full answer key is
  `public/events/*.json` — build a `friendly_name → year` map (iterate the files
  in `manifest.json`), and place each card at `count(years < cardYear)`.
- **Honest play (for a real score):** only read the card's `friendly_name` and
  the already-**revealed** timeline years, and decide from your own knowledge —
  do **not** read the dataset. The hidden card's year is never in the DOM; the
  placed markers give you legitimate anchors, exactly like a human sees. Watch
  "earliest-origin" cards, which date an invention to its earliest form
  (e.g. _Cheque_ is 300 BCE, not the 9th-c. Islamic sakk).

**Interactive harness pattern** (lets _you_ make each placement decision without
burning context on a giant script): run a long-lived Node process that, each
turn, writes the visible state (card name + revealed marker years + counters) to
`state.json` and polls `decisions.jsonl` for the next line; you `Read` the state,
decide the index, and append `{"turn":N,"index":K}` (or
`{"action":"submit","name":"claude"}` at game over). This keeps the browser alive
across your tool calls and keeps the answer key out of your view.

## 9. Minimal self-contained oracle script

A complete "does it boot, can it play, does placement work" smoke test:

```js
// NODE_PATH=/opt/node22/lib/node_modules node smoke.js   (app running on :3000)
const fs = require('fs'),
  path = require('path'),
  { chromium } = require('playwright');
const EV = '/home/user/when/public/events';
const yr = new Map();
for (const f of JSON.parse(fs.readFileSync(`${EV}/manifest.json`)).files)
  for (const e of JSON.parse(fs.readFileSync(`${EV}/${f}`)))
    if (e?.friendly_name != null && e.year != null && !yr.has(e.friendly_name))
      yr.set(e.friendly_name, e.year);

(async () => {
  const b = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium',
    args: ['--no-sandbox'],
  });
  const c = await b.newContext({ viewport: { width: 402, height: 1200 }, isMobile: false });
  const p = await c.newPage();
  await p.route('**/*', (r) =>
    /fonts\.g|gstatic|analytics|cloudinary/.test(r.request().url()) ? r.abort() : r.continue()
  );
  await p.goto('http://localhost:3000/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.click('button[aria-label="Custom game"]');
  await p.waitForTimeout(800);
  await p.getByRole('button', { name: /Play\s+·/ }).click({ force: true }); // may carry a hint glow
  await p.waitForTimeout(2500);

  for (let turn = 0; turn < 8; turn++) {
    const h = p.locator('div.cursor-grab').first();
    await h.waitFor({ state: 'visible', timeout: 6000 });
    await p.waitForTimeout(400);
    const box = await h.boundingBox();
    const name = (await h.innerText()).trim().split('\n')[0].trim();
    const marks = await p.$$eval('[data-timeline-year]', (els) =>
      els.map((e) => ({
        y: +e.getAttribute('data-timeline-year'),
        mid: e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2,
      }))
    );
    const cardYear = yr.get(name);
    const k = cardYear == null ? marks.length : marks.filter((m) => m.y < cardYear).length;
    await p.evaluate((i) => {
      const e = [...document.querySelectorAll('[data-timeline-year]')];
      e[Math.max(0, Math.min(e.length - 1, i))]?.scrollIntoView({ block: 'center' });
    }, k);
    await p.waitForTimeout(600);
    const pos = await p.$$eval('[data-timeline-year]', (els) =>
      els.map((e) => e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)
    );
    const rowHeight = await p.$eval(
      '[data-timeline-index]',
      (e) => e.getBoundingClientRect().height
    );
    const top = box.y;
    const ty =
      pos.length === 0
        ? (top + 110) / 2
        : k <= 0
          ? Math.max(148, pos[0] - 34)
          : Math.min(top - 30, pos[k - 1] + rowHeight);
    const cx = box.x + box.width / 2,
      cy = box.y + box.height / 2;
    await p.mouse.move(cx, cy);
    await p.mouse.down();
    await p.mouse.move(cx, cy - 14, { steps: 4 });
    await p.mouse.move(201, ty, { steps: 28 });
    await p.waitForTimeout(120);
    await p.mouse.up();
    await p.waitForTimeout(1600);
    console.log(`turn ${turn + 1}: placed "${name}" (${cardYear}) at index ${k}`);
  }
  await p.screenshot({ path: 'smoke.png' });
  await b.close();
})();
```

## 10. If you improve the tooling

The single highest-leverage change for future automation would be adding a few
`data-testid`s: on the active card, the timeline drop-zone, and the counters.
Everything above works without them, but they'd make it far less brittle.
