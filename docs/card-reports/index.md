# Card Reports

Players flag bad card data (wrong year/image/description) from the card detail popup;
reports land in Upstash Redis and are read at the hidden `/card-reports` page.

Endpoints, Redis keys, env vars and the `?key=` flow are documented in
[../architecture-reference.md](../architecture-reference.md) — not repeated here. This file
is the reasoning behind the design and the traps.

## Why it works the way it does

- **In-app, not `mailto:`.** A mail-app handoff bounces the player out of the game on mobile,
  and most reports never get finished.
- **Minimal stored payload.** Only event id + reason id + timestamp + app version; the device
  id is used for the dedup and rate-limit keys and never stored. The admin page
  joins the id back to the full card client-side via `loadAllEvents()`, so a report can't be
  forged to carry arbitrary display text.
- **Dedup is the real anti-spam control; the rate limit only stops floods.** 20/hour per IP
  is deliberately generous — carrier CGNAT and office wifi put many genuine players behind
  one address, and blocking them would be invisible to us.
- **Auth is checked before any Redis call.** Upstash bills per command, and an open GET runs
  a `ZRANGE` + `LRANGE` for anyone who loops it. That cost is the whole reason for the gate.

## Correctness details that are easy to undo

- **The dedup key is claimed with `SET … NX`, atomically.** A get-then-set lets a double-tap
  through. The claim is released with `DEL` if the write pipeline throws, so a transient
  Redis error can't lock a device out for 30 days with nothing recorded.
- **From `x-forwarded-for`, take the _last_ hop.** A client can prepend entries, so the
  first is attacker-controlled and would make the limit trivially bypassable.
  `x-vercel-forwarded-for` is preferred (edge-written, not settable by the caller). With no
  proxy headers at all it falls back to the device id — not one shared bucket, which would
  429 every user at once if the headers went missing.
- **Timing-safe comparison runs over SHA-256 digests, not raw keys.** Digesting first
  matters: `timingSafeEqual` throws on mismatched buffer lengths, so a wrong-length guess
  would 500 instead of 401.
- **A duplicate returns 409 and the client treats it as success.** The report already
  exists, so surfacing an error would be wrong.

## Gotchas

- **A `tap-advance` popup dismisses on any tap, the card included.** `Modal.tsx` stops
  propagation at the card only in its other dismiss modes, so every control in the report row
  (`ReportIssueButton.tsx`) stops it itself or the card vanishes mid-report. The wrapper
  `<div>` carries it.
- **Event ids are not all ASCII.** Two live ids carry accents (`mining-mercury-potosí`,
  `chimú-chan-chan-peak`), so the validation regex is Unicode-aware (`\p{L}\p{N}`), pinned by
  a test. An ASCII-only `/^[a-z0-9-]+$/` silently makes those cards unreportable.
- **CRA's Jest sets `resetMocks: true`** — a `jest.mock()` factory's `mockResolvedValue` is
  wiped before each test; re-apply implementations in `beforeEach`.
- **`src/` tests can import from `lib/`** across the tsconfig boundary. That is how the
  reason-id allowlist (`lib/card-reports/reportSchema.ts`) and the auth decision table
  (`lib/adminAuth.ts`) are unit-tested.
- **Capacitor iOS needs no release for API changes.** `capacitor.config.ts` points
  `server.url` at the live site, so relative `/api/*` resolves the same as on web.

## Open reports

**Triaged 2026-12-08: every image report since 2026-10-10, 13 cards, all remade.**
`first-ascent-k2`, `gunpowder-cannons-develop`, `yellowstone-supervolcano`, `mh370-disappearance`,
`henry-ii-becomes-king`, `the-ashes-born-1882`, `tokugawa-shogunate`, `battle-of-marignano`,
`japan-annexes-korea`, `gaius-institutes-written`, `first-copa-america-1916`,
`rotary-printing-press-hoe` and `cambrian-explosion` got Nano Banana 3 art from
[`card-report-remakes-2026-12_prompts.csv`](../curated-themes/art/card-report-remakes-2026-12_prompts.csv),
each passing `card-art-qc` (verdicts in `factory/remakes/card-reports-2026-12/qc/`). None was a
cross-card swap: dHash matched every live image only to its own local file. Two were plain wrong
subjects (K2 a seaplane, the cannon a rocket) and the rest were artefacts or weak scenes. **Treat
every image report as real:** six of these looked fine at thumbnail size, and each had a visible
fault such as extra hands. They went up under new `public_id`s through
`scripts/images/replace-art.js`, which queued the 13 old assets in `cloudinary_delete_list.json`
(none deleted) and swapped only these `image_url`s. A new id rather than an overwrite, because the
service worker's image cache is cache-first and unversioned, so an overwritten asset stays stale
for anyone who already has it.

**Triaged 2026-10-10: 49 reports on 43 cards.** The text and year reports were acted on and are
recorded in [catalogue-error-backlog.md](../events-images/catalogue-error-backlog.md#2026-10-10-card-report-pass).
**All 26 art remakes shipped on 2026-10-10, and none is pending.** Every card in the first
three rows of the table below has new art, generated from
[`card-report-remakes_prompts.csv`](../curated-themes/art/card-report-remakes_prompts.csv)
(built by `theme-art-prompts.py --remake` from
[`scenes-remake/`](../curated-themes/art/scenes-remake/card-reports-2026-10.json)). Each image
was checked by eye against its prompt before upload, and none was rejected. The 26 old assets
were deleted from Cloudinary, and the replaced sources are kept in
`when-images/_replaced/card-reports-2026-10/`. `first-pharmacopoeia`'s old asset was the one
`dioscorides-de-materia-medica` also pointed at, so that picture was first copied to a
Dioscorides-owned asset (`dioscorides-de-materia-medica_xxj2v7`): Dioscorides keeps the same art
under its own `public_id`. Colours were re-extracted for just these cards with
`extract_event_colors.py --force --slugs`.

**The main cause is art uploaded under the wrong card.** 17 reported images show another
event entirely, and several are pixel-identical to that event's own image under a different
`public_id`: `crossbow-adoption-medieval` is the Pluto discovery, `medieval-jousting-tournaments`
the Lindbergh trial, `tea-ceremony-codification` the VOC nutmeg plantation,
`virchow-cellular-pathology` Great Zimbabwe, `paris-salon-culture` an iron bloomery and
`jackie-robinson-mlb-debut` a honey hunter. Art also moved in chains: Wat Tyler's scene sits on
`stari-most-mostar` while `wat-tyler-killed` shows a map being drawn, and the NS Lenin icebreaker
sits on `world-food-programme-founded` while `ns-lenin-enters-service` shows a snow vehicle.
**The unreported swaps were audited on 2026-10-10, and 44 more cards were remade.** Every live
image was compared against its card, and the 44 ruled wrong got new art from
[`art-audit-remakes_prompts.csv`](../curated-themes/art/art-audit-remakes_prompts.csv) (scenes in
[`scenes-remake/art-audit-2026-10.json`](../curated-themes/art/scenes-remake/art-audit-2026-10.json)):
37 showed another card's picture and 7 were framed or canvas mockups.

What the audit established, for a future pass:

- **The swaps were made before upload, not during it.** 24 of the 26 known-bad assets were
  byte-identical to the local `downsampled_generated_images/<slug>.jpg` they came from, so the
  wrong picture was already in `when-images`. A free "local bytes == Cloudinary bytes" check
  therefore catches none of them. The audit has to look at the pictures.
- **That listing is still useful.** It tells you which local file faithfully stands in for the
  live asset (5,369 of 5,838), so only the rest need fetching, at the `thumbnail` rung.
- **A dHash duplicate pass is free and exact.** Same picture on two cards means one is wrong;
  it found 16 such cards on its own.
- **Haiku reviewers need structure to be reliable.** 3×3 contact sheets with the card text kept
  out of the image, a "describe every tile before judging" step, and a pilot with planted known
  swaps (4×4 sheets missed 3 of 8). They also skip sheets, so check each agent's transcript for
  both reads of every sheet. Their flag rate (~8%) needs a second, stricter pass and a human trim.
- **Many swaps were alphabetical neighbours** (`mehen-snake-game` held `medieval-pointed-shoes`,
  which held `medieval-jousting-tournaments`), consistent with an off-by-one rename when moving
  files out of `~/Downloads`. The Haiku pass is not exhaustive, so checking the neighbours of
  known swaps is the cheapest next lead if more turn up.

| Verdict                   | Cards                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wrong subject (17)        | `crossbow-adoption-medieval`, `qhapaq-nan-expansion`, `world-food-programme-founded`, `wat-tyler-killed`, `stari-most-mostar`, `tea-ceremony-codification`, `medieval-jousting-tournaments`, `virchow-cellular-pathology`, `paris-salon-culture`, `jackie-robinson-mlb-debut`, `pascal-probability-theory`, `first-pharmacopoeia` (shares the Dioscorides asset), `sulfuric-acid-production`, `apuleius-golden-ass`, `birth-richard-nixon` (Churchill), `antioch-crusader-conflicts`, `ns-lenin-enters-service` (unreported) |
| On topic, clear error (5) | `tv-remote-control` (a real-looking handgun), `telescope-invention` (19th-century dress and spyglass), `statue-unity` (about 5x human scale), `servetus-burned-at-stake` (mockup border, unclothed, night), `treaty-of-bretigny` (mockup frame, wrong heraldry)                                                                                                                                                                                                                                                              |
| Remade by request (4)     | `birth-napoleon`, `human-genome-project` (double helix reads as 1953), `ripken-breaks-iron-man-record-1995` (road greys), `scots-reformation-movement` (19th-century oil lamp)                                                                                                                                                                                                                                                                                                                                               |
| Fine, no action (2)       | `hippocratic-surgical-texts`, `jaffa-crusades` (the fault was its title, now fixed)                                                                                                                                                                                                                                                                                                                                                                                                                                          |

**"Birth of X" cards picture X's active life, not the birth.** The card stands for the era the
person shaped, so a nursery scene misleads; the remake scenes for Napoleon and Nixon say so
explicitly. **When replacing an asset, delete the old one** (or queue it in
`when-images/compare-app/cloudinary_delete_list.json`, the path both `find_images_to_upload.js`
and `delete_old_cloudinary.js` read): `update-cloudinary-urls.js` keeps whichever asset of a
slug is listed last. The Admin API lists newest first, so that is the **oldest** one. Before
deleting, check that no other event's `image_url` points at the asset.

## Known gaps

- **The Redis wiring is untested against real Upstash.** The logic is covered by unit tests
  and Playwright against stubbed responses; the wiring needs one manual pass.
- No notification — reports sit until someone visits `/card-reports`.
- No free-text field. Deliberate: it would bring in sanitization, length caps and
  moderation. Cost is that "Other" reports say a card is wrong but not why.
- Two feedback addresses coexist app-wide (`feedback@play-when.com` in Menu,
  `playwhenfeedback@gmail.com` in Support/Privacy/Terms). Unrelated, but worth unifying.
