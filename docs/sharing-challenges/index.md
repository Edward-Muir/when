# Sharing & Challenges

Two things live here: the **share payload** (what a result looks like when a player posts
it) and the **challenge code** (settings + seed packed into a token so a recipient plays
the identical game).

## The share payload

`src/utils/share.ts` builds one string and hands it to the share sheet, or to the clipboard
where there is no sheet. Every share button (game-over screen, bottom bar, home Daily card,
Archive cards, Custom tab, Menu) goes through `shareContent`.

### Every share is one string, and the link is in it

**The share must link to the game; that is the point of it.** So the payload is
`{ title, text }` with the link as the last line of `text`: no `files`, and no separate `url`.

iOS is the reason. WebKit adds the text, the url and each file to the share sheet as **separate
items** (`WKShareSheet.mm`), and the target keeps the ones it wants. A page cannot tell which
target was picked or change what the sheet's own actions do. One string is the only payload
every target takes whole.

From August to December 2026 a result travelled with a rendered 4:5 picture of the timeline. On
an iPhone the sheet's **Copy** then pasted the picture with no link, and so could any target that
takes only images. The retry for a failed share sent the picture alone, which dropped the link
everywhere. The URL printed on the picture was no substitute, since nobody can tap it.

**Do not attach the picture again.** What it cost to remove, accepted knowingly:

- **Instagram is not in the sheet.** It takes images and video only. It also discards the
  message text, and a photo in a DM cannot carry a link, so a share there never linked to the
  game anyway.
- **Chats show the site's standard preview image**, from the OG tags, rather than the player's
  own timeline. See [Not done yet](#not-done-yet).

If a picture ever returns it must be a separate, clearly named action, never part of Share. The
renderer is in git history (`src/utils/shareImage.ts`). Its one content rule still holds: the
Daily deals everyone the same cards, so a picture **must never show the timeline in date order**.

### The message carries the result

Identity, a question for the reader, the result (timeline length, and rank once there is one),
then the link. The result has to be in the words, because nothing else travels with them.

### The caption asks a question — and why the Wordle argument does not apply

**Wordle's share has no call to action at all** — `Wordle 1,234 4/6` plus the grid, no URL,
no verb, nothing aimed at the recipient. It reads as a _receipt_ rather than a _claim_, and
it spreads because a recipient who cannot decode it has to ask what it is. That is genuinely
why it works for Wordle.

**It does not transfer.** Wordle can afford to withhold because a recipient who cannot decode
the grid still recognises the brand. "When?" has no such recognition — a message that neither
explains itself nor asks for anything just gets scrolled past. So:

- Where a result exists, the caption asks: **`Can you make a longer timeline?`** (`SCORE_CTA`).
- Where none does — the app invite, the pre-game challenge link, and multiplayer, where the
  result belongs to whoever won — it describes: **`Make the longest timeline.`**
  (`DESCRIPTOR`). Tests pin which surfaces get which.

Both name the mechanic rather than an abstract "score", so the whole message shares one
vocabulary with the `Timeline of N` stat line and with the How to Play modal (menu), which
says _Build the longest timeline!_ The question is one fixed line, never score-adaptive or
exhorting: `your turn` and `can you beat 5?` read as cringe.

Wordle's `4/6` denominator does not transfer either: a run ends when the hand empties, so wrong
placements nearly always equal the hand size and a `5/8` would be arithmetic rather than
information. The only scaling stat available is the rank.

### No em dashes

A standing instruction. Every separator in a share string is the middle dot `·` the app
already uses (`When? · 2 players`), `SEP` in `share.ts`. A test asserts no share string contains `—`, because "applied once" and "enforced" are
different things.

### Decisions in force on the message

- **The brand keeps its question mark.** "When?", matching the home-screen H1, the
  manifest, the page title and the OG tags. `BRAND` in `share.ts` is the single source.
- **The puzzle is identified by number, not date.** `Daily #49`, from
  `getDailyPuzzleNumber` in `puzzleDate.ts` (epoch `2026-06-28` = #1, immutable — moving it
  renumbers every puzzle retroactively). A shared message gets forwarded, so a date
  goes stale overnight and duplicates the timestamp the chat app already stamps on the
  bubble. Same reasoning as `Connections #768`. It delegates to `dayDiff`, which reads both
  operands as UTC midnight — hand-rolled local-date arithmetic breaks on the two DST days a
  year. Pre-epoch and junk dates return `null` and fall back to a numberless label rather
  than printing `#NaN`. DST cases in its tests must sit after the epoch (the spring-forward
  case is the 2027 transition), or `getDailyPuzzleNumber` correctly returns `null` and the
  test fails on its own bug.
- **No emoji grid.** Unlike Wordle's 2D narrative, ours would be a 1D run of greens with at
  most `handSize` reds, restating the number on the line below it and growing _longer_ the
  better you played. `generateEmojiGrid()` exists because the daily result stores the grid
  and the leaderboard submission is validated against it.
- **No mode label on a non-daily game.** Naming a mode implies a choice of rule-sets the
  UI does not offer; everything that is not the Daily is a Custom game or an Archive replay.
  Guarded by a test. See CLAUDE.md on game modes.
- **One number, no best-streak line.** The daily share's number is the timeline length,
  `correctCount + 1` (the seed card included, matching the on-screen timeline); a Custom
  share's number is `correctCount`. The game-over popup and the leaderboard report events
  placed (`correctCount`). `bestStreak` is still tracked in game state and on the stored
  daily result.
- **A challenge link states what it does.** `Same cards, same order.` is a fact about the
  link. It is `generateChallengeInviteText` in `share.ts`, not an inline literal.
- **A game-over share carries the rank.** `shareResults` takes it as an option, so the
  game-over share agrees with the popup's "#22 globally" and with the home screen's share:
  the popup passes the rank up from `LeaderboardSubmit` via `onRankResolved`, and the bottom
  bar reads it from the stored daily result.
- **One emoji, reserved for `#1 globally`.** Everything else is plain text.
- **Exactly one URL, always last.** WhatsApp and iMessage preview the _first_ URL they
  find, so a second one upstream would silently change which page gets the preview card.
- **Links carry `https://`.** Most targets make a bare `play-when.com` tappable, but not all do
  (Discord is one).
- **Dates are split, never re-parsed.** `new Date('2026-08-15')` is UTC midnight rendered
  in local time, which prints the previous day west of Greenwich. `formatShareDate()`
  regex-splits the string the puzzle day already got right.

### The share is on the game-over screen

```
gameOver      collage · score · submit · rank · Share      (GamePopup, GameOverGallery)
   ↓
milestones    if any
   ↓
achievements  if any
   ↓
the board     Share, Restart and Home in the bottom bar    (GameOverControls)
```

Until December 2026 the share had its own screen at the end (`ShareStepPopup`), so that a player
saw what they had unlocked before sharing. The message never mentions an unlock, so the order
bought nothing, and the extra screen repeated the first one: its count included the starting card,
so a Daily read "12 events placed" and then "13 events". **Don't give the share its own screen
again.** Most games unlock nothing and now end on one popup.

`components/gameOver/GameOverShare.tsx` holds the button, the challenge-link note and, on the
Daily, the reminder prompt and the countdown. Constraints:

- **On the Daily, Share waits for the submit.** It renders when the popup's dismissal is not
  `locked` (`gameOverDismiss`), the value that already means a score is pending and can be sent.
  So there is one main button at a time and the message carries the rank. When the leaderboard is
  unreachable, Share shows beside the form, and stays: each retry of the board locks the popup
  again for a moment, so the gallery latches it.
- **It takes the place of the form**, and has to stay about as high up: the collage is sized so
  that Submit is on screen (`dailyFit`) and is not laid out again afterwards. That is why the
  percentile and the player count are one line. Reminder and countdown go below the button.
- **Its clicks stop at the button**, because a tap anywhere else on the popup continues.
- **"Copied to clipboard!" is the button's own label.** The card scrolls, so a toast inside it
  could land off screen.
- **The bottom-bar Share hides until every popup is gone** (`isBottomBarShareVisible`), or two
  identical buttons are on screen at once.

`src/hooks/useEndOfGameSequence.ts` owns the screens after the popup. `GamePopup` itself stays out
of that queue: its dismissal is locked while a daily submission is pending and possible, and
folding it in would mean re-implementing that gate.

**Trap:** `MilestonePopup` and `AchievementUnlock` must not call `onDismiss()` from inside a
`setIndex` updater. Updaters must be pure, and StrictMode double-invokes them, so `onDismiss` fires
twice and the next step in the queue is popped without ever rendering. Any future step must keep
side effects out of updaters.

### Sending an Archive day

Every Archive card that is out ends in a 48px button. It **challenges** (gold, with the score)
when the player has one for that day, and **shares** (plain, no score) when the day was missed or
was played before scores were kept. Tomorrow's teaser has none. The button is built into the
card; beside the card, beside it with a word, and below it were the other three designs, compared
at true size on a phone.

- **The link is the puzzle number**, `/archive/184` (`ArchiveDayRoute`, `resolveArchiveLink`).
  The number fixes the date and the date fixes the deck, so nothing is stored, and the score is
  only in the message. A challenge code could never do this: it carries filters, and no filter
  expresses a curated pool.
- **It works for good.** The Archive list stops at 30 days; the link does not. A day opened after
  it left the list is always practice (`dailyReplayPractice`), or an old link would fill in a
  streak. A listed day behaves exactly as if tapped in the Archive.
- **Today's number is the ordinary daily.** A number not out yet opens the Archive with a note
  giving the date and never the theme. That covers a friend whose day has not started.
- **A curated day says `Same cards, new order.`**, because its theme is reshuffled for every play
  and the sender's best came from another shuffle. Any other day deals its own deck, so it keeps
  `Same cards, same order.`
- **The number is the timeline length** (`correctCount + 1`), as in the daily's message, though the
  card shows events placed. A perfect clear asks `Can you match it?`: no longer timeline exists.

### Not done yet

A game played from the Archive still shares the bare site link from its game-over screen, with no
theme and no day.

The OG tags in `public/index.html` are static, so a `/daily` result and a
`/challenge/<code>` invite both preview identically. A per-route OG image (Vercel edge +
Satori) is the obvious next win. Constraints if picked up: ~1200x630, **under 600 KB**,
JPG/PNG/WebP only, and WhatsApp caches previews for days with no refresh mechanism, so
iterating needs a cache-busting query param.

## The challenge code

**`src/utils/challengeCode.ts` is the source of truth for the wire format.** Its header
comment carries the bit layout. Read it before touching the encoding.

A code is **6 base words** (72 bits from a single 4096-entry `WORDLIST`, 12 bits each:
reserved bit, hand size, player count, difficulties, eras, a **fixed 32-bit** category mask and
a 21-bit seed), then an **optional 7th word** for regions, then optional **country words**.

Two properties of the base layout are load-bearing:

- **The category mask is fixed-width at 32 bits**, though `ALL_CATEGORIES` has 21. The fixed
  width is what lets the taxonomy grow without invalidating existing links. Do not shrink it
  to fit.
- **Bit 0 is reserved: written as 0 and ignored on decode** (codes in circulation set it).
  It cannot be reclaimed: the format is positional, so shifting it would misdecode _every_
  existing link.

### The optional 7th word: regions

The 6 base words have no spare bits, so the region mask is a 7th word (bits 72-83), in
`ALL_REGIONS` order (`src/data/regions.json`).

- **It is written only when the regions are narrowed or a country is picked.** An all-regions
  game encodes to 6 words, so a code's length tells you whether it filters by region.
- **A 6-word code decodes as all regions**, and must keep doing so: 6-word codes without a
  region filter are in circulation.
- **A 7th word with no region set, or a bit past the last region, is rejected** as a code this
  app did not write, the same way an empty category mask is.
- **The region order is positional**, like everything else here. Adding a region means
  appending it, which the taxonomy test's "Global is last" rule would force you to rethink
  first. `challengeCode.test.ts` pins the order so a reorder fails loudly.

### Words 8 onward: countries

Country words follow the regions word. There are two formats, told apart by the **regions
word's spare 12th bit** (`COUNTRY_FORMAT_BIT`; 11 regions use bits 0-10). The encoder writes
only the pair format; the pick format is decoded for codes in circulation.

**The pair format (bit set), from the select-all picker.** The state is excluded
(region, country) pairs, so a word names a pair:

- **Value** `iso + 676 * side`, where `iso` is the country's ISO 3166-1 alpha-2 code packed as
  `(first letter) * 26 + (second letter)` with A = 0 (0-675), and `side` is the region's index
  in the country's `spans` (always 0 for a one-region country; Russia under North & Central
  Asia is `RU + 676`). Adding `EXCLUDE_FLAG` (2048) marks the pair as switched off; without it
  the pair is listed as on.
- **Each narrowed region is written in whichever form is shorter**, all its words in one form. An
  include form lists the region's countries still on, and the decoder excludes the rest of the
  region's taxonomy countries. So "only the UK" is one include word, "Europe without the UK" one
  exclude word, and neither ever needs 51. A region with everything off stays in exclude form,
  since zero include words would read as the whole region.
- **Rejected:** an unknown value or side, a repeated pair, a pair outside the decoded regions, one
  region mixing include and exclude words, or the format bit with no country words.

**The pick format (bit clear).** One word per _picked_ country, the packed ISO code alone. A
pick narrows every region it belongs to; the picks go through `legacyPicksToExclusions` into
the same pool. A transcontinental pick reaches only the sides whose regions are selected; see
[../regions/](../regions/index.md#the-country-picker).

Both formats share these rules:

- **The regions word is always written when a country word is**, even with all 11 regions
  selected, because country words must start at word 8.
- **Words are sorted by value**, so one selection always makes one token.
- **Codes without country words are 6 or 7 words**, unaffected by the country formats.
- **The decoder packs only the first 7 words.** Packing the country words too would push their
  bits into the regions mask and fail its range check.
- **A build that predates a format rejects its codes.** Accepted over dropping countries from
  links, which would break "others play the exact same game".

### Decisions in force

- **`WORDLIST` order is immutable.** Reordering or removing a word changes what every
  existing token decodes to. Append only, and only in multiples that keep the length a power
  of two.
- **Player count travels with the challenge**, rather than being forced to single-player, so
  a recipient can play multiplayer if they have people around. No menu builds a code with
  `playerCount > 1`, but decoding one starts a multiplayer game (see CLAUDE.md).
- **Restart re-rolls the seed** rather than replaying the identical game.
- **Same deck, not the same draws.** A challenge replays the identical composed deck and
  opening hand, but after a miss the next draw is a catch-up pick that depends on the
  recipient's own board and misses ([gameplay-feel/](../gameplay-feel/index.md#catch-up-draws)).
  Two players who place the same cards in the same order get the same game.
- **BigInt via `BigInt()` calls, not `12n` literals.** The 72-bit value exceeds JS's 53-bit
  safe-integer range, but the TS target is below ES2020 so literals won't parse.
- **Event-set drift is accepted.** Adding or removing events can make an old token produce a
  different game — same tradeoff the daily makes.

### The Custom tab's code field

The share code on the Custom tab (`CustomGameSettings.tsx`) is a two-way field: it shows the
code for the current filters, and a pasted code decodes back into the controls.

- **A `useRef` flag guards the two-way sync.** Applying a decoded code updates the settings,
  which recomputes the code via `useMemo`, which would sync back and overwrite what the user
  typed. `applyingCodeRef` skips the sync for one cycle. Removing it reintroduces the loop.
- Invalid codes show a red border rather than being silently ignored — a deliberate choice,
  since silently keeping the old settings is confusing.
