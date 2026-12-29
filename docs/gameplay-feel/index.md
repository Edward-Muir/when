# Gameplay & Feel

Deck composition, fuzzy placement, tombstones, the game-over gallery, streak feedback,
transitions, and the colour system.

## Repo-wide trap: Tailwind opacity modifiers on our colour tokens compile to nothing

`text-text-muted/60`, `bg-accent/20`, `border-accent-secondary/50` — **none of these do
anything.** The tokens in `tailwind.config.js` are plain `var(--color-x)` values with no
`<alpha-value>` channel, so Tailwind's `parseColor` returns `null` and it **drops the whole
declaration**. The utility class is _absent from the built CSS_ — it does not fall back to the
flat colour. There is no error, no warning.

That distinction matters, because the failure is louder than "wrong colour": an element whose
only background is `bg-surface/60` renders **fully transparent**, so text meant to sit on a
scrim sits on unobscured card artwork instead (the game-start overlay below is built to avoid
exactly that).

```
.bg-bg{background-color:var(--color-bg)}   ← emitted
.bg-bg\/85                                 ← ABSENT from the stylesheet
.bg-black\/50{background-color:#00000080}  ← emitted (hex parses fine)
```

Use `opacity-60` on the element, or a `color-mix(in srgb, var(--color-accent) 60%, transparent)`
utility in `index.css` — `.bg-player-row` and `.scrim-band` are the two live precedents.
Standard Tailwind colours (`bg-black/50`, `text-white/70`) are unaffected and do work.

**There are dozens of these in `src/`** — they are latent, not urgent, but don't add more,
and don't be surprised when an existing one has no visual effect. To recount:

```bash
grep -rEoh '\b(bg|text|border|from|via|to|ring|fill|stroke)-(bg|surface|text|text-muted|border|accent|accent-secondary|success|error)/[0-9]+' src/ --include='*.tsx' | wc -l
```

To check a specific one really landed, grep the build output rather than trusting the source:
`npm run build && grep -o '\.scrim-band{[^}]*}' build/static/css/*.css`.

## Curated themes and thin pools

`BuildRampedDeckOptions` has two escape hatches, `bandSpread` and `minAfterExclusion`, both
defaulting to the measured tuning below so nothing outside a curated day changes.

They are not cosmetic. With the default `SPREAD`, a pool whose band-0 population is under ~12
gives every band a budget of 1, and since `availableBands` prefers bands inside their budget,
deck positions 0-3 become a round-robin of one card per band. Positions 1-5 are the opening
hand, so the hardest quartile lands in it on **99.7%** of seeds against **11.7%** on the full
catalogue — a direct inversion of the foothold this whole section exists to guarantee. Curated
days pass `bandSpread: 1` to lift the cap; `Infinity` does NOT work (it floors the budget to 0
and `max(1, 0)` is the pathological value again).

Both options must be derived from the date in one place — `getDailyBuildOptions` in
`dailyPool.ts` — and used by every builder call site on the daily path, including
`dailyRecency`'s chain walk. See [curated-themes/](../curated-themes/index.md).

## Fuzzy placement: events that name a period

An optional `year_end` upper bound on an event whose date the record gives as a window. `year`
stays the lower bound **and the sole anchor for everything else** — difficulty scoring, deck
composition, era filtering, recency. Only placement judging and the year label read `year_end`,
which is what makes adding one provably unable to move a daily deck.

### The neighbour rule is unsound — do not re-propose it

The obvious generalisation is to compare the card's interval against its two immediate
neighbours. It is wrong, and the failure is not an edge case:

> Seed `P = 2000-3000`. Drop `Q = 1000-2500` after it: passes, `2500 >= 2000`. Now drop
> `C = 1100-1200` after `Q`: passes, `1200 >= 1000`. The board reads
> `2000-3000 | 1000-2500 | 1100-1200` and no left-to-right reading of it is non-decreasing.
> The game said "correct" for putting an 1100-1200 event after a 2000-3000 one.

Correctness of a board of intervals is a **global** property; adjacency is local. So judge
against the accumulated bounds instead — the latest start committed to by everything on the
left, the earliest end committed to by everything on the right. That buys four things:

1. The board stays readable after any accepted insertion.
2. A valid gap always exists, so `findCorrectPosition` can never fall through wrongly.
3. The valid gaps form one **contiguous** band. Adjacency produces non-contiguous bands
   (gaps 0 and 2 valid, gap 1 not), which cannot be explained to a player.
4. On a point-only timeline it is byte-identical to comparing points, so point cards judge
   exactly as they always would.

Both (1) and (2) rest on `start <= end` for every event, which is why `eventEnd` **clamps
rather than trusts**: the JSON is hand-editable and fetched at runtime, so a malformed
`year_end` degrades the card to a point card instead of producing an unjudgeable board.

**The property test in `gameLogic.test.ts` is the guard.** It inserts random intervals at
randomly chosen valid gaps and asserts the board stays readable. It goes red against the
adjacency rule and green against this one, and **no other test catches the difference** — the hand-written cases all pass under both. If you touch the predicate, run it
against your change before trusting a green suite.

### Other decisions worth not re-deriving

- **A correct card settles at its `year`**, the start of its window, via `settledPosition` —
  so the board is always sorted by `year` and a card won on a window slides there from
  wherever it was dropped. Inserting at the player's own index instead (to avoid the slide) is
  the wrong trade: it lets the board read `1400 | 1350-1450`, which looks like a bug, and makes
  the in-game order disagree with the My Timeline tab, which sorts by `year` independently. The
  slide is legible because the card shows its span.
  - **The sorted slot is always a legal placement**, which is what makes settling
    unconditional rather than a special case: every card left of it has
    `year <= this year <= this end`, and every card at or right of it has
    `end >= year >= this year`. A property test pins it.
  - The player's index is preserved when it already sits in the sorted band, so equal-year
    ties stay on the side they chose instead of snapping left.
- **A close-enough is a full success** — streak, replacement draw, green square. Only the
  feedback differs; stats, sharing and the leaderboard treat it as correct.
- **Confetti is withheld, not reduced.** A smaller burst reads as a rendering glitch; its
  absence reads as a different outcome. The vignette takes `accent-secondary` and the haptic
  drops to a single tick.
- **The explanation rides the one-shot hint machinery**, sitting above `correct` in
  `SETTLE_PRIORITY` so a first placement that happens to be close-enough explains the
  surprising part rather than the ordinary one. Seen once per install; the vignette and
  confetti carry it after that.
- **`closeEnough` requires something adjacent to be ranged**, not just that the collapsed
  predicate disagreed. On a board that carries ranges the collapsed predicate can go
  degenerate and report _every_ placement as close-enough.
- **There is no span ceiling, and re-proposing one would be a regression.** A per-era cap
  looks like obvious balance: a window wide enough to cover the board makes its card
  unloseable, and a wide range does genuinely slacken the running bounds for every placement
  around it. It is still wrong. The uncertainty is real — a prehistoric window is millions of
  years and `boats` carries ~850,000 of them — and suppressing it to protect the game makes the
  card lie. A flat cap also binds hardest on the agriculture and domestication cards (a
  1,000-year rule for -10000..0), which are the clearest processes in the catalogue. Width is an
  editorial judgement, visible through the apply script's widest-ranges and nested-pairs
  printout, not a validation.
- **Known cosmetic tension, deliberately not fixed:** a ranged card dropped above its band
  tombstones back to the band's first gap, so the miss-travel animation runs longer than the
  error deserves. Clamping to the nearest valid gap instead makes tombstone position depend on
  a stale attempted index and lets tombstones drift as the board grows.
- `TimelinePanel` re-sorts the collection by `.year`, which matches the in-game row order
  because a correct card settles at its `year`.

## Deck composition

Decks are **composed, not shuffled**: the first `RAMP_WINDOW` (24) cards are chosen so a game
opens easy and well-spread and ramps from there; the tail is a plain seeded shuffle. Applies
to every mode — daily and Custom both funnel through the same builder.

The mechanism is documented in the header comments of `deckBuilder.ts`, `difficultyScore.ts`
and `dailyRecency.ts`. What follows is the evidence and the constraints, which are not.

**Why it exists.** Only a small share of the eligible pool is easy, so a uniform deal makes a
beginner's opening card a coin flip. Worse, the _level of a day_ would swing with the daily
theme — the easy share varies about tenfold between categories, against ~±1.2 cards of shuffle
noise. A score would measure the day, not the player.

**Why the `difficulty` label alone can't drive it.** The label grades _recognition_; placement
difficulty is mostly _placeability_ — how crowded the timeline is where the card belongs.
Measured, they disagree **backwards**: Pearson r between label and log-density is **−0.161**.
Fame concentrates in the modern era, so the "easiest" cards sit in the most crowded stretch.

| label     | median events within ±25 years |
| --------- | ------------------------------ |
| easy      | 325                            |
| medium    | 293                            |
| hard      | 137                            |
| very-hard | 114                            |

The canonical pair: **First Moon Landing** is `easy` with 634 neighbours (famous, genuinely
hard to place); **Archean Eon Begins** is `very-hard` with 0 (unrecognisable, impossible to
get wrong). A ramp on the raw label would open games with the most crowded cards.

Hence `C = 0.6·recognition + 0.4·placeability`, banded by **global quartiles** of C.
`w = 0.6` is the measured optimum — 0.5 drops the smallest band-0 pool to 23 cards, 0.4 to 13.
Distance for the spacing kernel is in **empirical-CDF rank space**, not years (the catalogue
spans 4.5 billion of them) and not log-age (measured worse on every metric).

**Results** over 113 scored days, against a uniform shuffle: open-to-close gap ratio 8.7x →
**11.1x**; repeats within 7 days **46.9% of days → 7.1%**. Cost: ~1.81 ms per deck build with
the chain memoised. (Jest/jsdom inflates timings ~5x — don't benchmark from a test run.)

**`very-hard` is in `DEFAULT_DIFFICULTIES`.** Excluding it is a blunt anti-punishment measure
the ramp makes unnecessary: it places those events properly (~1% of opening cards, ~22% by
card 24), and including them raises the distinct cards seen per year.

### Rules for changing any of this

- **Never unsaturate the spacing kernel.** Replacing `min(distance, τ)` with `distance` looks
  like a harmless simplification; it rewards being _maximally_ extreme, so the same temporal
  outliers win every day and repeats nearly double. Guarded by a test.
- **Never hard-exclude an approximate history.** Sourcing recency from decks rebuilt without
  their own exclusion is the obvious way to delete the chain walk, and is measurably **worse
  than no recency at all** (51.3% of days repeat vs 46.9%). A cheap history may only ever be a
  soft weight; only an accurate one may be a hard filter.
- **Band thresholds must be global quartiles, never the day's pool.** Per-pool quartiles
  guarantee every theme has a "band 0", but it means something different per theme — which is
  the day-to-day swing this whole design exists to remove.
- **Don't change the RNG.** `introEvents.test.ts` pins `shuffleArraySeeded` output by name
  list. Layer on top of `seededRandom` / `stringToSeed`; never modify them.
- **Don't do raw-year arithmetic.** `year` spans −4.5e9 to 30000. Use the `u` coordinate.
- **Keep both call sites on the shared builder.** `buildDailyDeck` and `startGame` must not
  duplicate filter-and-shuffle logic: if they diverge, the `/daily` preview card silently stops
  matching the deck actually dealt.

A recurring question, already answered: **recency does not make games harder.** Largest delta
in mean band index at any position is 0.025 on a 0–3 scale. The exclusion changes _which_ card
is dealt, not which band.

## Catch-up draws

After a miss, the next replacement is the easiest card in a lookahead window instead of the top
of the deck (`src/utils/catchUp.ts`, header comment for the mechanism). This is the Candy Crush
idea: King tracks a skill profile per player and says easier content keeps players longer
("retention always wins"). It runs in every mode, the Daily included, and **is silent by
decision**: there is no UI cue, nothing on How to Play, and nothing in share text. Don't add one.

- **Struggle** is 0-3, folded from the player's own `placementHistory`. A miss raises it, and
  each hit draws at the current level and then lowers it by one. Lookahead is 1, 8, 16, 32.
  At 0 the draw is exactly `deck[0]`, so a clean game deals exactly as before.
- **Ease is measured on the player's board, not the label.** `boardRoom` is the distance, in
  `u` space, from the card's window to the nearest bound that would make it a miss: the same
  running bounds `isPlacementCorrect` judges with. The recognition label only scales it by up
  to 25% to break near-ties. The catalogue-wide crowding term in `score` is deliberately
  unused, because the real board replaces it.
- **A miss still draws nothing.** The leaderboard's red-square cap and `themeOutcome.ts`
  depend on that. A pass always draws, and is never a catch-up draw: see [The pass](#the-pass).
- **The rest of the deck keeps its order.** A pick lifts one card out, so the remaining deck
  is always the composed deck minus every card seen. Daily resume (`dailyProgress.ts`) rebuilds
  it that way and checks that the opening deal is the deck's front and that every seen card is
  within reach. The intro spoiler guard reaches `CATCH_UP_REACH` cards deeper for the same
  reason.
- **Every drawn card goes on top of the hand, as the active card** (`DRAW_SLOT = 0` in
  `gameLogic.ts`), eased or not, so where a card lands never gives away that it was eased. It
  is played at once, on the board it was picked for. It was slot 2 until the deal was shown on
  screen; see the slot table below for why it moved.

**Measured against a player model that never sees room.** 60 Dailies × 20 runs. The simulated
player guesses each card's year with error proportional to its age (`age · e^(σz)`, σ scaled
×1–2.5 from easy to very-hard), drops it where that guess falls, and is judged by
`isPlacementCorrect`. The earlier room-driven model is not evidence (it was circular). The
pick rules are compared on identical guesses; "eased hit" is the hit rate of the cards drawn
at struggle > 0.

| σ (player)     | rule              | eased hit | events placed | eased picks at a board edge |
| -------------- | ----------------- | --------- | ------------- | --------------------------- |
| 0.15 (average) | top card (before) | 63%       | 16.5          |                             |
|                | random in window  | 60%       | 16.3          | 8%                          |
|                | **`u` room**      | **74%**   | **17.0**      | 14%                         |
|                | log-age room      | 82%       | 17.5          | 23%                         |
| 0.08 (strong)  | top → `u` room    | 69 → 83%  | 23.3 → 24.1   |                             |
| 0.5 (beginner) | top → `u` room    | 48 → 59%  | 8.2 → 8.6     |                             |

- **The metric is what helps.** A random card from the same window does no better than the
  top card, so the gain comes from choosing by room, not from reshuffling.
- **Don't switch to log-age.** It scores a little higher in this model, which itself measures
  error in log-age and so flatters it. But it hoards the extremes: at σ 0.15 its eased picks
  were 12% prehistory and 22% modern, against 2% and 6% for ordinary draws. `u` room keeps the
  era mix within a few points of ordinary draws (prehistory 4%). `u` is a rank coordinate, so
  it already compresses deep time harder than a log does: everything before −10,000 is 3% of
  `u`.
- **The score effect is small, by design**: about half an event per game from catch-up alone,
  because only the draws right after a miss are eased. Help that lasts longer, with one level
  of decay per 2 hits, raised this to +0.6 to +1.8 events.
- **Drawn cards go on top (slot 1), not to slot 2 and not to the back.** Same model and
  seeds, every draw placed at each slot, average player (σ 0.15):

  | every draw goes to  | no catch-up | with catch-up | catch-up's own lift | blanket easing |
  | ------------------- | ----------- | ------------- | ------------------- | -------------- |
  | back (original)     | 16.20       | 16.78         | +0.58               | 0              |
  | slot 2 (before)     | 16.48       | 17.16         | +0.68               | +0.27          |
  | **slot 1 (active)** | 16.60       | **17.20**     | +0.59               | **+0.40**      |

  Moving every draw, not only eased ones, is the point: eased-only would mark the eased cards,
  and measured it changed scores by under 0.05 anyway. Slot 2 was the first choice, on this
  table: slot 1 adds more blanket easing but less catch-up (+0.34 against +0.46 at σ 0.3), and
  it changes the card the player is looking at. The maintainer moved every draw to slot 1
  once the deal was shown on screen. A card seen arriving and
  tucking in behind another reads as wrong, and "the card you drew is the card you play" is
  now the intent rather than a cost. The two rows are 0.04 events a game apart, so nothing was
  re-measured. Don't move it back for the score.

## The pass

A player holding a card they cannot place had no move but to guess. The pass gives them one:
the button on the hand's left discards the top card unplayed and draws another in its place. Every player starts a
game with one (`STARTING_PASSES`; it was three until 2026-11-27, when the maintainer cut it) and earns one more each time a run of correct placements
reaches a multiple of three (`PASS_STREAK`), with no cap. It runs in every mode, the Daily
included. The rules are `processPass` in `placementLogic.ts` and the helpers beside
`STARTING_PASSES` in `gameLogic.ts`.

- **A passed card is gone for the game**, and that is its cost on a curated day: a theme
  cannot be cleared once any card has been passed (`themeOutcome.ts`), and "N of M events
  placed" keeps M as the true deck size, so M is out of reach after a pass. Sending the card
  to the bottom of the deck was considered and rejected by the maintainer for exactly this
  reason: the pass should cost something on a theme.
- **Only passes used are stored** (`Player.passesUsed`). Passes left are
  `STARTING_PASSES + passesAwarded(placementHistory) - passesUsed`. There is no award step, so
  `useWhenGame.placeCard` and `settleDailyPlacement` cannot drift apart, a state with no field
  has used none, and in multiplayer each player earns from their own run, not from the shared
  `currentStreak`.
- **A pass is not a placement.** It leaves the placement history, the streak, the score, the
  turn and the leaderboard result alone. The leaderboard API needed no change.
- **A pass is one synchronous commit and never sets `isAnimating`.** The daily save only
  writes when nothing is animating, so an animating pass could be seen and then taken back by
  closing the app. The throw is presentation only, a copy of the card in `ActiveCardDisplay`.
- **A pass is refused on an empty deck**, and that guard is load-bearing. `themeOutcome.ts` and
  the leaderboard's red-square cap both rely on a hand shrinking only on a miss or a dry-deck
  hit. A pass that discarded without drawing would be a third way.
- **The draw is the top of the deck, never a catch-up draw.** Struggle only decays on a hit,
  so an eased pass would be eased twice, and catch-up is meant to stay invisible.
- **The drawn card goes on top of the hand**, like every other draw (`DRAW_SLOT`). A pass
  asks for a different card to play now; landing behind the next card, as the first build
  did, showed a card the player already held and read as a swap.
- **Passed cards are recorded**: `passedCards` on the state, `passed` slugs in the daily
  progress and board saves. Daily resume rebuilds the deck as the composed deck minus every
  card seen, and a passed card is seen. Without the list a passed opening card fails the
  opening check and the daily is dealt again to a player who knows the answers.
  `placementLogic.test.ts` holds the property test for the invariant.
- **`minDeckSize` is unchanged.** Raising it would stop thin Custom decks and existing
  challenge codes that start today. `DAILY_SPOILER_DEPTH` grew by `STARTING_PASSES`.
- **Neither hand button works during a drag.** The drop places whatever is on top of the hand
  at that moment, so a second finger on Swap placed a card the player never dragged, and one
  on Pass would discard the card in their hand. A 450 ms cooldown stops a double tap spending
  two passes.
- **The throw is a ghost, not an `AnimatePresence` exit.** The top card's element also
  unmounts on a swap and on every placement, and an exiting `DraggableCard` would register the
  drag id twice. It animates transform only.
- **The hand moves with the placement, not after it** (`WhenGameState.settling`, `handOnShow`
  in `Game.tsx`). The engine still commits a turn when its animation ends: 0.6 s after a
  correct drop, 1.3 to 2.1 s after a miss. The hand bar used to wait for that commit, so a
  placement read as flash, pause, then draw, and the maintainer asked for one movement. Now
  `placeCard` works out the settled state the moment the card is dropped
  (`settleDailyPlacement`, the function the daily save already used for exactly that) and the
  bar shows its hand at once: the new card is on its way up from below the screen 44 ms after
  the drop and in place by about 330 ms, inside the green flash. A miss shows the next card
  straight away. Three things to keep:
  - **It is display only.** `players` and `deck` hold the real state until the commit, and
    input stays locked until then: the shown card cannot be dragged, Pass and Cycle are
    disabled, and a tap on the card is ignored, because `onCardTap` would open the engine's
    active card, which is still the one just played.
  - **The preview must equal the commit**, or the hand would visibly change twice.
    `useWhenGame.settling.test.ts` pins that through hits, misses and catch-up draws.
  - **No preview in multiplayer, or when the placement empties the hand.** Those keep the old
    behaviour: the top card stays hidden until the turn commits (`topHidden`).
    The lock itself is the next thing a player waits on, most of all after a miss. Lifting it
    means letting a second placement start while the first is still animating, which is an
    engine change and was not attempted.
- **A drawn card rises from below the screen**, on a pass and on a correct placement alike
  (`arrivalPose`, `RISE_PX` in `ActiveCardDisplay.tsx`): it starts straight under its place,
  off the bottom, and springs up in about a third of a second, passing under the two
  buttons. `useDrawnCards` finds the card by comparing the hand's names with the last render
  for the same player, so a swap, a miss, the first paint, a resumed daily and a multiplayer
  hand-off animate nothing. The card is opaque and full size throughout, which keeps it clear
  of the Android WebView flicker. The bottom is the edge a passed card leaves by, so cards
  come and go the same way.
- **The game's root is `overflow: clip`, and the rise depends on it.** When a drop ends,
  dnd-kit scrolls the draggable into view if it is wholly off screen
  (`scrollIntoViewIfNeeded`), and a drawn card's first frame is exactly that. An
  `overflow-hidden` box can still be scrolled by script, so the whole game jumped up 200px
  and slid back as the card rose, on every correct placement and only then: a pass ends no
  drag. `clip` cannot be scrolled at all (`supports-[overflow:clip]:overflow-clip` on the
  root in `Game.tsx`, with `overflow-hidden` under it for a browser without it). It does not
  show in the dev server, which stalls through the animation; a frame sequence of
  `npm run build` does. Anything else that starts off screen inside a draggable needs the
  same care.
- **There is no deck on screen, and there was one for two days.** #158 put a pile in the hand
  bar's left panel: the paintings of the deck's next three cards with the count on a gold
  pill, captioned "Deck", and a drawn card was dealt from it. With the pass button, three
  count pills and three captions, the bar read as busy. Turning the pile face down and moving
  its count into the caption was built and looked at on 2026-11-28, and the maintainer's
  answer was to ask why the deck was there at all: it filled a column and did nothing. It
  went, and Pass took its side of the hand. Don't bring a pile back to explain where cards
  come from; the rise does that.
- **The cards left to draw are shown in the stats popup only** (`StatsPopup.tsx`, the row
  "Cards left in the deck"), capped at "30+" (`DECK_COUNT_CAP`): an ordinary day's deck is
  thousands deep, so the true number would be noise, and a small deck counts down, which is
  the case the number is for (a curated theme starts at 24). On an empty deck Pass is simply
  disabled.
- **A ring on the Pass button shows progress to the next pass** (`PassRing`,
  `passProgress`): three segments on the button's own border, one lit for each correct
  placement in a row. It exists because the button looked plain and the earning rule was
  nowhere on screen; the alternative, a gold-filled button, was passed over because gold fill
  is how a hint points at a button. The gaps sit under the count badge and at thirds from it,
  so the badge hides a gap and the last segment runs up to the badge it is about to raise. It
  stays visible on a spent or disabled button, and steps aside while the pass hint has the
  button filled gold.
- **An earned pass is a small event of its own** (`usePassEarn`, `EarnPhase`), in three
  beats: the ring shows complete (170 ms); its gold runs round both sides of the button into
  the count badge, thickening as it shortens (330 ms); the badge takes the new count at twice
  its size and settles, throwing off a ring of gold and a "+1" that lifts away. The first
  version only held the ring full and then emptied it, and the maintainer asked for the gold
  to be seen gathering into the "+1". Three things in it are deliberate:
  - **The badge's count is held back until the gold lands.** Only the display lags; the pass
    is spendable, and announced to a screen reader, from the first frame.
  - **The earn is noticed during render, not in an effect.** An effect let one frame of the
    finished state paint first, and the badge jumped to the new count and back.
  - **The badge's spring is firm** (damping 24). A looser one shrank it to a dot on the
    rebound.
    It follows pass progress, not a streak tier, so it lives in `ActiveCardDisplay` and not in
    `streakFeedback.ts`. Under reduced motion the count simply changes.
- **No warning is shown when a pass forfeits a theme clear.** It is stated on How to Play only.

## Tombstones

A single-player miss shows no popup. The failed card FLIP-morphs from the attempted slot to
its **correct** gap and settles as a greyscale "dead card".

- **Tombstones are mechanically neutral** — a hard requirement. They never subdivide gaps or
  affect correctness, drag insertion math, centering or ripples. Never put
  `data-timeline-index` / `data-timeline-year` on tombstone DOM. The one thing aiming reads off
  them is where the ghost will be drawn, since the first tombstone in a gap hosts it
  (`ghostCentres`); beside one the ghost can be a full row from the finger rather than half.
- **Their gap position is derived per render** via `findCorrectPosition`, not stored. Stale
  index bugs are impossible by construction.
- Multiplayer keeps the incorrect popup (turn handoff needs it) but still records tombstones.

**The drag mechanic over a tombstone is approved:** tombstone rows are full card-height with
the same footprint as real rows; hovering their gap swaps the ghost card into that row with
**zero displacement** of anything else, and only the tombstone's content slides right — never
up or down. Don't re-propose the rejected alternatives: a slim full-width row (reads as a
timeline anchor), a right-aligned margin-note chip (still displaced vertically during drag),
and collapse-to-0px-plus-slide-out.

**The miss reveal:** the card travels slowly, scaled by distance; verify how the path rows'
layout shift animates before relying on it. Two framer-motion rules:

- For a shared-`layoutId` FLIP, the **top-level** `transition` of the entering element wins;
  a nested `layout:` key is masked by the surrounding spring.
- **Animating `y` on the projection element kills in-flight layout animations**, so ripple
  bumps live on an inner wrapper div. Similarly, leaving a `layoutId` in place after a FLIP
  leaves a stale projection transform that blocks later x-animations — remount with a `key`.

No automated check covers the tombstone drag invariants; before touching `TombstoneRow.tsx`,
write a Playwright check (see [../driving-the-app-with-playwright.md](../driving-the-app-with-playwright.md)).
Measure the tombstone **button**, not the row — transforms live there.

## The game-over gallery

The game-over popup is the timeline itself: every card on the board as a square painting, in
date order, missed cards grey in their true places, with the score under it
(`components/gameOver/GameOverGallery.tsx`). It replaced a trophy icon and a number. The cards
travel there from the board when the popup opens.

Decisions:

- **The grid is the board.** Tiles come from `buildTimelineRows`, the same function the board
  renders from, so a tombstone is in the same place in both. Tombstones are never counted; the
  score is `placementHistory`. The starting card carries a gold pip, because it is on the
  timeline and not in the score.
- **The `thumbnail` rung only.** It is already cached from the board. No new size, never
  `detail` ([../cloudinary-cost-controls.md](../cloudinary-cost-controls.md)).
- **Columns are the square root of the tile count, rounded up** (`galleryLayout.ts`), so the
  grid is never taller than wide. The one exception is the Daily on a short phone: the square
  grid pushed Submit to Leaderboard below the fold of a popup that is locked until it is
  pressed, so there the grid widens to more, smaller tiles until it fits (`dailyFit`).
- **The plain "Game Over" heading is not shown**, only announced (it names the dialog). A
  cleared deck and a multiplayer win keep a visible heading. The tier word ("Legendary!") is
  gone; it topped out at 12, so 14 and a flawless 29 read the same. The line under the score
  is the span of the timeline instead ("120 million years in one timeline", `timelineSpan.ts`).
- **A Perfect Clear has a gold frame**, the Archive's mark for a curated day.
- **Restart and Home stay in the bottom bar.** In the popup they would let a player leave
  before submitting a Daily score or seeing a new badge. Share is in the popup
  ([../sharing-challenges/](../sharing-challenges/index.md#the-share-is-on-the-game-over-screen)).
- **The gallery never leaves the app.** It is in date order, so on a shared picture it would be
  the day's answer. A share is text and a link
  ([../sharing-challenges/](../sharing-challenges/index.md#every-share-is-one-string-and-the-link-is-in-it)).

The travel (`hooks/useGalleryTravel.ts`, `GalleryFlight.tsx`) is an entrance and nothing else.
Reduced motion, the tests, and a page with no board all get the finished grid at once.

- **Measured, not `layoutId`.** It reads where each card's art sits (`data-board-card` on the
  card button in `TimelineEvent` and `TombstoneRow`) and where its tile sits, and moves a
  clone between them. A shared `layoutId` would tie the board's rows to a popup that mounts and
  unmounts; see the two traps under [Tombstones](#tombstones).
- **The clones fly in a body portal**, outside the popup, because the Modal card clips its
  content. The real tiles are hidden until they land and swap in on the same frame.
- **Only the rows on screen travel from their rows**, about eight. The rest fade in from the
  nearest edge of the board. A long game cannot do better: its other cards are not on screen.
- **The Modal card is mid scale-in when the tiles are measured**, so their rects are un-scaled
  about the card's centre.
- **The card moves during the flight on the Daily**: the leaderboard block swaps its skeleton
  for the form, the card grows and re-centres. A `ResizeObserver` feeds the shift into every
  clone's target. Without it they land a few pixels off and jump.
- **The popup opens without its surface** and is given it partway through the flight
  (`gameOverShell` in `GamePopup.tsx`, colours only). Starting with the surface and removing
  it left a ghost of the card under the first frames.
- **Game over has its own `Modal`**, always mounted beside the card popup's. Sharing one handed
  the game-over card the last card popup's colour: in multiplayer the final "Wrong!" popup is
  still closing when game over opens.
- **The board steps back** (`.board-away`, from `boardAreaClass` in `Game.tsx`) while the popup
  is up, or every card would show twice, and returns when it closes.
- **No opacity is animated by framer-motion's `animate` here.** Clone styles are `useTransform`s
  of one progress value, written per frame, and the caption is a CSS transition. See the
  Android WebView note in [../mobile-ios/index.md](../mobile-ios/index.md).

Checked in Chromium only, at 402x874 and 375x667. Not checked on a phone or in the Android
app, where 35 images moving at once is the thing to look at.

## Streak feedback

`streakFeedback.ts` is the single source of tier config; `getStreakFeedback(streak)` returns
every tier-dependent value at once (confetti count, haptics, glow class, ripple multiplier,
bolt classes). Add new streak-driven effects there, not inline.

| Tier | Streak | Bolt                 | Card glow      | Confetti |
| ---- | ------ | -------------------- | -------------- | -------- |
| 0    | 0–1    | outline grey + count | normal green   | 50       |
| 1    | 2–3    | filled grey + count  | brighter green | 70       |
| 2    | 4–5    | filled gold + pulse  | golden         | 90       |
| 3    | 6+     | filled gold + glow   | golden intense | 120      |

Glow keyframes use `color-mix()` against the CSS custom properties so they adapt to dark mode
automatically, and all are inside the `prefers-reduced-motion` block.

## Colour system

All colours are CSS custom properties in `src/index.css` (`:root` and `.dark`), referenced by
Tailwind as semantic tokens: `bg`, `surface`, `text`, `text-muted`, `border`, `accent`
(goldenrod), `accent-secondary` (teal), `success`, `error`. **Write `bg-bg`, never
`bg-light-bg dark:bg-dark-bg`** — no `dark:` prefixes are needed anywhere. To change the
palette, edit the two blocks in `index.css` and nothing else.

## Game start transition

3 s before handing off to `playing`, over a 7.5 s linear scroll of 20 events through 66%
of their height, reusing the real `TimelineEvent` component. Reduced-motion users get a static
screen that auto-completes in 500 ms. Constants live at the top of `GameStartTransition.tsx`.
It is an unskippable fake load.

**`SCROLL_DURATION` sets the scroll _speed_, not how long the transition lasts.** The component
unmounts at `TOTAL_DURATION` (3 s), so only the first ~40% of the 7.5 s animation is ever seen —
raising it slows the drift, it does not make the transition longer. `SCROLL_PERCENTAGE` (0.66)
is likewise a distance, not a duration. To change how long players wait, edit `TOTAL_DURATION`.

The "Loading events from across time…" overlay is **not a card** — it deliberately has no
panel, border or shadow. It is a full-width band of `backdrop-blur-xl` plus a 95% `--color-bg`
wash (`.scrim-band` in `index.css`), **masked with a vertical linear-gradient** so it fades to
nothing above and below. The scrolling timeline therefore stays sharp at the top and bottom of
the screen and dissolves only behind the title, leaving no edge anywhere to read as a box.

Three things are load-bearing, and a "simplification" will break one of them:

- **The mask is what makes it pretty.** An unmasked full-screen frost flattens the whole
  timeline into grey mush and throws away the artwork the transition exists to show off.
- **The wash must be `--color-bg`, not black.** A dark scrim reads as a grey smudge over the
  light page background outside the cards. A bg-coloured one vanishes against the page and
  only bites where the artwork is.
- **`backdrop-blur-xl` is not decoration.** The 5% of artwork coming through the wash is only
  an unreadable colour cast once blurred; drop the blur and card text becomes legible again
  right behind the serif.

Rejected alternatives: a bordered frosted card (reads as a modal
dialog interrupting the scene), a full-bleed band with hard gold rules, a minimal pill with a
spinner (loses the serif entirely), an unmasked full-screen frost, and a radial/elliptical
mask (the rectangular band was preferred).

## Scrolling under a carried card

Holding a card near the top or bottom of the board scrolls it (`utils/dragScroll.ts`,
`useDragScroll.ts`). Until December 2026 the board was locked for the whole drag, so a player had to
scroll first and pick up second, and players asked for the other thing. Earlier attempts at it were
dropped for being oversensitive.

**Edge auto-scroll is the standard pattern, at speeds that do not suit this board.** The usual
defaults, on 88px rows: dnd-kit about 2000px/s (22 cards a second), hello-pangea/dnd 1680 (19),
Atlassian's Pragmatic drag and drop 900 (10). Ours tops out at 300px/s, about three. The research
(Aceituno et al. 2016, _The design, use, and performance of edge-scrolling techniques_; desktop and
mouse only) names overshoot as the usual failure, from too slow as well as too fast, and gives the
rest of the design: a linear ramp, no unexplained delay before it starts (it eases in over 0.4s,
under a glow), nothing scrolling when the finger moves back inwards, and the place in the list always
visible (the bar on the right, because the scrollbar goes with `overflow-hidden`).

- **The bottom zone sleeps until the card has risen above it.** Every pickup starts under the
  board and crosses that zone, so otherwise every drag begins with a scroll nobody asked for.
- **The brake:** pulling back 6px stops the board; pushing out 6px, or holding still for 0.3s,
  starts it again.
- **The board must stay `overflow-hidden` for the whole drag.** dnd-kit adds the scroll of every
  ancestor whose overflow is `auto` or `scroll` to the drag distance it reports, and auto-scrolls
  them itself. Unlock the board and the drop slot drifts by however far it has scrolled. The finger
  is read off the raw events for the same reason.
- **Tried and not shipped**, chosen between on a phone: _Step_ (two cards, then a rest, so a card is
  always placed on a still board), _Side strip_ (a 52px strip down the right where the finger's
  height sets the place), and Slow (180px/s) and Fast (480px/s). They are in the history of the
  branch's pull request.

**The ghost sits closest to the finger.** The gap is the one whose ghost card would be nearest, so it
is within half a card either way. It used to be the first card whose centre was below the finger,
which put the ghost anywhere from level with the finger to a full card below it, and never above.

## Elastic draggable cards — not built

Making the timeline feel physical (first card centred, elastic pan, momentum fling) has no
implementation. The numeric vocabulary for "subtle & refined": framer spring
`stiffness 300–400 / damping 30–40 / mass 1` (the placed-card `bounceSpring` in
`animationTuning.ts` is 400/25, slightly bouncier), `dragElastic 0.1–0.15`, use-gesture
`rubberband: 0.15`. Centring the first card is a layout problem (≈50vh padding +
`scrollIntoView({block:'center'})`), not a physics one. Framer's drag doesn't expose release
velocity cleanly for a true momentum fling — that is the argument for `@use-gesture` +
`react-spring` if this is picked up.
