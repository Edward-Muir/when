# Architecture Reference

Detailed reference for the "When" codebase. See [../CLAUDE.md](../CLAUDE.md) for the essentials.

## Component Hierarchy

`ls src/components/`, `src/hooks/` and `src/utils/` for the full inventory — an exhaustive
list here only goes stale. What follows is the spine plus the relationships you would
guess wrong.

```
index.tsx                      # BrowserRouter + the routes below
├── App.tsx                    # Phase router, viewport height fix
│   ├── ModeSelect.tsx         # The home screen: five-tab pager via ModePager.tsx
│   │   ├── TopBar.tsx              # Home + nav; scrolls the pager or routes to a tab's path
│   │   │   ├── Menu.tsx                # Burger drawer: Dark Mode, Daily reminder (native), Share App,
│   │   │   │   │                       # Download the App (iOS web) / Add to Home Screen, How to Play,
│   │   │   │   │                       # Reset Hints, What's New, Help & FAQ, Send Feedback,
│   │   │   │   │                       # Privacy Policy, Terms of Service
│   │   │   │   └── HowToPlayModal.tsx  # The rules in text; opens from the menu only
│   │   │   └── UpdatePopup.tsx         # (child of TopBar) — lists the new version's notes
│   │   ├── DailyCta.tsx            # Daily hero's Play / Share / Submit button
│   │   ├── panels/CustomPanel.tsx → CustomGameSettings.tsx  # Custom tab: filters + Play
│   │   ├── Leaderboard.tsx         # (mounted here, NOT under Game)
│   │   ├── panels/                 # Daily, Archive, Custom, Stats, Timeline panels — one per tab
│   │   │   └── stats/AchievementsSection.tsx # Last card of StatsPanel
│   │   └── ArchiveDeckRow.tsx      # One day on the Archive timeline (not an event Card)
│   ├── GameStartTransition.tsx # Animated transition into gameplay
│   └── Game.tsx               # Main gameplay, owns the DndContext
│       ├── ActiveCardDisplay.tsx → DraggableCard.tsx → Card.tsx
│       ├── HintStrip.tsx      # The one-line hint pill (also inline on each home tab)
│       ├── Timeline/          # Timeline.tsx, TimelineEvent.tsx, TombstoneRow.tsx
│       ├── GamePopup.tsx      # Correct/incorrect/description/gameOver
│       │   └── gameOver/GameOverGallery.tsx # The game-over screen: the timeline as a grid of
│       │       │                    # paintings, score and leaderboard block under it
│       │       ├── GalleryFlight.tsx # The cards in flight from the board (body portal)
│       │       └── GameOverShare.tsx # Share, and on the Daily the reminder and countdown
│       ├── ThemeIntroPopup.tsx # A curated theme's blurb and fact as play begins (useThemeIntro)
│       │   └── LeaderboardSubmit.tsx   # (child of the popup, not of Game)
│       ├── GameHud.tsx        # All of a game's chrome: the wordmark, the theme label, Home, light/dark. A game
│       │                      # mounts no TopBar, so no Menu and no UpdatePopup either
│       ├── HandBar.tsx        # The bottom bar's shell, with the tab that tucks the hand away
│       └── PlayerInfo.tsx, GameOverControls.tsx, Toast.tsx
├── routes/DailyRoute.tsx      # /daily — auto-starts the daily
├── routes/ChallengeRoute.tsx  # /challenge/:code — decodes a share link into a GameConfig
└── pages/                     # Standalone routes, not App children (Home = the pager,
                               # Support, Changelog, ImageQc, CardReports, …)
```

Easy to get wrong: `FilterPopup` is mounted by `panels/TimelinePanel`, not `Game`.
`CategoryIcon` has five importers across the tree. "How to Play" (`HowToPlayModal`) is
mounted by `Menu.tsx` only and never opens unasked; the rules copy `GameRules` lives in that
file, not in `Menu.tsx`. Teaching happens through the in-game hint strips.

## Hooks

`src/hooks/` — `useWhenGame` (the state machine: phases, placement, scoring) is the one to
read first; `useGameStatsRecorder` is where a finished game reaches `statsStorage`. The
rest are single-purpose and named for what they do (`useDragAndDrop`, `useLeaderboard`,
`useHaptics`, `useTheme`, `useScreenShake`, `useVersionCheck`, `usePWAInstall`, `useToday`,
`useImagePrefetch`, `useDailyReminder`, `useEndOfGameSequence` — the post-game screen queue:
milestones, then achievements, if any; `useGalleryTravel` — measures the board and
flies its cards into the game-over gallery, see
[gameplay-feel](gameplay-feel/index.md#the-game-over-gallery); `useOnboardingHints` — the in-game one-shot
hint machine, kept out of `Game.tsx` because Game sits on the ESLint complexity ceiling;
settle-driven, one hint per placement, walking `wrong` -> `correct` -> `tapCard` -> `stats`
-> `swap` with only the idle drag nudge on a timer;
`useTabHint` — a home tab's first-visit strip, gated on `active`; `useThemeIntro` — whether
a game opens on its curated theme's intro popup, once per theme).

## Utils

`src/utils/` — the ones with non-obvious contracts, each carrying a load-bearing header
comment worth reading before you change it:

| Util              | Why it needs care                                                            |
| ----------------- | ---------------------------------------------------------------------------- |
| `deckBuilder`     | Decks are composed, not shuffled — opening ramp + spacing                    |
| `difficultyScore` | Composite: recognition label blended with timeline crowding                  |
| `catchUp`         | After a miss, draws the card with the most room on the board                 |
| `dailyRecency`    | Seven-day no-repeat chain for the daily                                      |
| `puzzleDate`      | **Local** calendar day, never `toISOString()` — see the header comment       |
| `challengeCode`   | Positional bit-packed share links; bit 0 is reserved and ignored on read     |
| `cloudinaryImage` | Transform rung ladder with hard cost rules — see cloudinary-cost-controls.md |
| `statsStorage`    | Persisted lifetime stats and achievements; folds older stored shapes on read |
| `dailyReplay`     | Archive days: `suddenDeath` + `dailyReplayDate`; a missed day records as one |
| `themeReplay`     | Curated-theme replays: why they are `suddenDeath` and reshuffled             |
| `themeBests`      | Per-curated-theme personal bests (`when-theme-bests`)                        |

Everything else (`gameLogic`, `placementLogic`, `eventLoader`, `playerStorage`,
`dailyPool`, `dailyConfig`, `dailyTheme`, `share`, `streakFeedback`, `deviceFingerprint`,
`dndSensors`, `eras`, `eventNameLength`, `introEvents`, `timelineRows`, `eventColor`, …)
does what its name says.

## Routes (`src/index.tsx`)

Player-facing: `/:tab?` is the home pager (`/`, `/archive`, `/custom`, `/stats`, `/timeline`
open it on that tab and the URL follows the swipe; see `src/pages/Home.tsx`), `/daily`,
`/archive/:day` (one past day by puzzle number, the link an Archive card shares),
`/challenge/:code`, `/privacy`, `/terms`, `/support`, `/changelog`. `/achievements` redirects
to `/stats`, where the badges live. Anything else redirects to `/`.

Unlinked maintainer tools: `/image-qc`, `/card-reports`, `/cards-preview`, `/unlock-preview`,
`/anim-jig`, `/reminder-preview`, `/timeline-lab`, `/admin/dedup` (the
duplicate-review tool; see [dedup/](dedup/index.md)).

**A client route needs a rewrite in `vercel.json` or it 404s on a direct load in production.**
Every tab path has one, and so does `/achievements` so its redirect can run on a hard load.
Only `/image-qc`, `/card-reports` and `/admin/dedup` among the maintainer tools have one; the rest are local-dev
only. Check `vercel.json` rather than trusting this list.

## Type Definitions (types/index.ts)

Core types: `HistoricalEvent`, `Player`, `WhenGameState`, `GameConfig`, `GamePhase`, `GamePopupType`, `AnimationPhase`, `PlacementResult`, `Category` (the list is `ALL_CATEGORIES`), `Difficulty` (4, incl. `very-hard`), `Era` (8), `GameMode` (2 — `daily` and `suddenDeath`, same mechanics, different deck source).

There is no turn cap in either mode: a game ends only when the hand empties.

## API Routes (Vercel Serverless)

Located in `api/`. Requires `vercel dev` to run locally.

| Endpoint                   | Method | Purpose                                                               |
| -------------------------- | ------ | --------------------------------------------------------------------- |
| `/api/leaderboard/[date]`  | GET    | Fetch daily leaderboard (with bot generation, names filtered on read) |
| `/api/leaderboard/submit`  | POST   | Submit daily score                                                    |
| `/api/card-reports/submit` | POST   | Report a problem with a card's data                                   |
| `/api/card-reports/list`   | GET    | Read reports (feeds the hidden `/card-reports` page) — **key-gated**  |
| `/api/themes`              | GET    | The curated-theme calendar, read by every client at boot (CDN-cached) |
| `/api/themes/publish`      | POST   | Write the curated-theme calendar — **key-gated** (`THEMES_ADMIN_KEY`) |

Backend uses **Upstash Redis** for the leaderboard, card reports and the theme calendar. Bot players are auto-generated per date via `botGeneration.ts`.

Display names go through `nameFilter.ts` (built on `obscenity`) on **both** write and read — a blocked name is silently swapped for a deterministic generated one rather than rejected. Filtering on read is deliberate: the sorted set's member is the JSON entry itself, so masking on the way out means any word-list addition applies to entries already stored. See [Leaderboard & Daily Mode](leaderboard-daily/index.md).

Card reports store only an event id + reason id + timestamp under `cardreport:*` keys — no device id, no IP, no free text. Every key is TTL'd or capped. Abuse controls are a per-device-per-card dedup (30d) and a per-IP rate limit (20/hour); the IP is SHA-256 hashed and used only as an expiring rate-limit key. `npm run typecheck:api` type-checks `api/`, which `npm run typecheck` does not cover (root `tsconfig.json` has `"include": ["src"]`). `npm run lint` **does** cover it — it runs `eslint src api`.

Environment variables in `.env`:

- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` - Redis connection
- `REPORTS_ADMIN_KEY` - Shared secret for reading card reports (see below)
- `THEMES_ADMIN_KEY` - Shared secret for publishing the theme calendar (held in GitHub Secrets for the publish-theme Action)
- `CLOUDINARY_*` - Image hosting
- `WIKI_*` - Wikipedia API access

`/api/card-reports/submit` is public — it is the player-facing write path. `/api/card-reports/list` requires `REPORTS_ADMIN_KEY`, checked before any Redis call so a rejected request costs no Upstash commands (the reason for the gate: Upstash bills per command, and an open GET runs a `ZRANGE` + `LRANGE` for anyone who loops it). Generate a key with `openssl rand -hex 24` and set it in the Vercel project for **both Production and Preview** — previews are a separate environment. With the variable unset the endpoint returns 503 in production (fails closed) but allows through elsewhere, so `vercel dev` needs no setup. The `/card-reports` page takes the key from `?key=…` once (then strips it from the URL) or from a paste-in field, and stores it in localStorage under `when-reports-key`.

## Z-Index Hierarchy

Low to high. Verify against source before relying on it — grep `z-` in the three files.

| Layer                       | Z-Index | File                                           |
| --------------------------- | ------- | ---------------------------------------------- |
| Timeline spine              | z-0     | Timeline.tsx:400                               |
| Card stack (back/mid/front) | z-0/1/2 | ActiveCardDisplay.tsx                          |
| Timeline scroll content     | z-10    | Timeline.tsx:409                               |
| Timeline fade overlays      | z-30    | Timeline.tsx:392, 471                          |
| Wordmark, theme label, Home | z-[34]  | GameHud.tsx (in Game's timeline area)          |
| Onboarding hint strip       | z-[35]  | HintStrip.tsx (in Game's timeline area)        |
| Bottom bar (hand zone)      | z-40    | Game.tsx                                       |
| Placement vignette          | z-[45]  | Game.tsx                                       |
| Cycle button                | z-50    | ActiveCardDisplay:33                           |
| Leave-game confirm modal    | z-50    | Game.tsx (`HomeConfirmModal`)                  |
| Confetti burst              | z-50    | Game.tsx                                       |
| Game-over cards in flight   | z-[57]  | GalleryFlight.tsx (body portal, `flight`)      |
| How-to-play modal           | z-[60]  | HowToPlayModal.tsx (`ui/Modal` `reveal` layer) |

## Drag and Drop

Uses `@dnd-kit/core` with custom sensors in `utils/dndSensors.ts`. `useDragAndDrop` manages drag state and picks the gap whose ghost card would sit closest to the finger. `useDragScroll` scrolls the board while the card is held near its top or bottom, and `DragPositionStrip` shows where the board is. The rules for both are pure functions in `utils/dragScroll.ts`; the reasons, and the dnd-kit trap, are in [gameplay-feel/](gameplay-feel/index.md#scrolling-under-a-carried-card).

## Capacitor (iOS and Android)

Native shells in `ios/` and `android/`. Key commands:

```bash
npm run cap:sync            # Sync web build to the native projects
npm run cap:open:ios        # Open the Xcode project
npm run cap:open:android    # Open the Android Studio project
```

Haptic feedback via `@capacitor/haptics` (see `useHaptics` hook).

## Dependencies

**Frontend**: `react`, `react-dom`, `react-router-dom`, `@dnd-kit/core`, `framer-motion`, `lucide-react`, `react-confetti-explosion`, `tailwindcss`

**Backend**: `@vercel/node`, `@upstash/redis`, `obscenity` (display-name filtering; server-only, never bundled into the client)

**Mobile**: `@capacitor/core`, `@capacitor/android`, `@capacitor/app`, `@capacitor/haptics`, `@capacitor/ios`, `@capacitor/local-notifications`, `@capacitor/splash-screen`, `@capacitor/status-bar`

**Dev**: `husky`, `lint-staged`, `prettier`, `commit-and-tag-version`, `eslint-plugin-security`, `puppeteer`. Note `typescript` sits in `dependencies`, not `devDependencies`, and `eslint` itself is not a declared dependency at all — it arrives transitively via `react-scripts`.

## Versioning & Releases

Uses conventional commits with `commit-and-tag-version` for semantic versioning.

On release: bumps `package.json` version, updates `CHANGELOG.md`, moves the staged human
notes into `public/release-notes.json`, regenerates `public/feed.xml` (RSS, from the
changelog) and `public/version.json` (version + that release's notes), creates git tag.

A release **aborts** unless a human note is staged, at the `prerelease` hook and again as a
workflow step; the `skip-note` dispatch input is the one way past it, and records a
maintenance entry rather than nothing. See [release-notes.md](release-notes.md) for the
sync contract between the two histories.

**How a release runs.** `./scripts/release.sh [patch|minor|major]` (or `npm run release[:patch|:minor|:major]`)
bumps `package.json`, regenerates `CHANGELOG.md`, runs the `postchangelog` hook
(`scripts/release-notes.js` → `generate-rss.js` → `inject-version.js`, in that order, updating
`public/release-notes.json`, `public/feed.xml`, `src/version.ts`, `public/version.json` and
`public/service-worker.js`), commits `chore(release): x.y.z`, tags `vX.Y.Z` and pushes with
`--follow-tags`.

- **Bump auto-detect** reads Conventional Commits since the last tag: `feat` → minor,
  `fix`/`perf` → patch; `docs`/`refactor`/`chore`/`ci` are hidden from the changelog.
- **Automatic release on merge:** `.github/workflows/release.yml` runs on every push to `main`
  with `GITHUB_TOKEN` (which can push to `main`), and releases only when the merge contains a
  `feat`/`fix`/`perf` commit. Squash-merging a PR with a `feat:`/`fix:` title ships a release
  with no further action; a docs/chore/ci/refactor-only merge is skipped.
- **Manual release:** the same workflow's `workflow_dispatch` (Actions → Release → Run
  workflow) forces a bump, including for a merge that auto-skipped, and its **skip-note** input
  records a maintenance release with nothing to tell a player. The GitHub mobile app cannot
  trigger workflows; mobile web can, at `github.com/Edward-Muir/when/actions/workflows/release.yml`.
- **Why CI, not local:** cloud (Claude Code on the web) sessions are org-policy-blocked from
  pushing to `main` (HTTP 403), so they open and merge PRs and leave the release to the Action.

Key files: `src/version.ts` (auto-generated), `.versionrc.json` (config),
`scripts/inject-version.js`, `scripts/generate-rss.js`, `scripts/release-notes-lib.js`
(shared format rules + changelog parser), `scripts/release-notes.js`,
`scripts/check-release-notes.js`, `src/utils/releaseNotes.ts` (what the app reads)
