export type Category =
  | 'empires'
  | 'revolution'
  | 'architecture'
  | 'writing'
  | 'invention'
  | 'figures'
  | 'media'
  | 'craft'
  | 'diplomacy'
  | 'disasters'
  | 'commerce'
  | 'law'
  | 'agriculture'
  | 'warfare'
  | 'science'
  | 'trade'
  | 'migration'
  | 'art'
  | 'medicine'
  | 'nature'
  | 'sports';

export const ALL_CATEGORIES: Category[] = [
  'empires',
  'revolution',
  'architecture',
  'writing',
  'invention',
  'figures',
  'media',
  'craft',
  'diplomacy',
  'disasters',
  'commerce',
  'law',
  'agriculture',
  'warfare',
  'science',
  'trade',
  'migration',
  'art',
  'medicine',
  'nature',
  'sports',
];

export type Difficulty = 'easy' | 'medium' | 'hard' | 'very-hard';

export const ALL_DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'very-hard'];

// All four difficulties are in play. Excluding 'very-hard' would be a blunt way to stop
// decks being punishing; the deck builder already places those events where they belong
// — ~1% of opening cards and ~22% by the end of the ramp — and including them measurably
// *increases* the variety a player sees over a year.
export const DEFAULT_DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'very-hard'];

export type Era =
  | 'prehistory'
  | 'ancient'
  | 'medieval'
  | 'earlyModern'
  | 'industrial'
  | 'worldWars'
  | 'coldWar'
  | 'modern';

/**
 * Both modes run the same mechanics (draw on correct, hand shrinks on a miss, game over
 * when the hand empties); they differ only in how the deck is built. `daily` is seeded
 * from the calendar date; `suddenDeath` is built from the Custom page's filters, or from a
 * curated theme's pool for an Archive replay (`GameConfig.curatedThemeId`), or from a past
 * day's daily deck for a day played from the Archive calendar (`GameConfig.dailyReplayDate`).
 */
export type GameMode = 'daily' | 'suddenDeath';

export interface EraDefinition {
  id: Era;
  name: string;
  startYear: number;
  endYear: number;
}

export interface HistoricalEvent {
  name: string; // Internal ID (e.g., "wwi-end")
  friendly_name: string; // Display name (e.g., "World War I Ends")
  year: number;
  category: Category;
  description: string;
  difficulty: Difficulty;
  image_url?: string; // Optional Wikipedia thumbnail URL
  image_width?: number; // Image width in pixels
  image_height?: number; // Image height in pixels
  color?: string; // Dominant color extracted from image, e.g. "#8B4513"
  text_color?: 'light' | 'dark'; // Whether to use light or dark text on this color
  /**
   * True when `public/events/detail/<source file>` holds written long-form prose for this
   * slug. It is what decides whether the detail popup offers its info button, so it must
   * never be set for an event without prose — an info button that opens nothing is worse
   * than no button.
   *
   * Written by `scripts/events/detail-apply.js` alongside the prose itself; never hand-edited,
   * and deliberately not part of the sidecar (the sidecar is lazy, this has to be known
   * synchronously, and a separate index file would be a third thing to keep in sync).
   */
  has_detail?: boolean;
  /**
   * Optional upper bound, for an event the record places in a window rather than at a year.
   *
   * `year` is the **lower** bound and stays the sole anchor for everything else — difficulty
   * scoring, deck composition, era filtering, recency, sorting. Only placement judging and the
   * year label read this field, so adding one can never move a daily deck.
   *
   * Must be strictly greater than `year`; `eventEnd` in `utils/gameLogic.ts` clamps anything
   * else back to a point card rather than trusting hand-editable JSON. Written by
   * `scripts/events/year-range-apply.js`, which is mechanically incapable of touching `year`.
   */
  year_end?: number;
  /**
   * Where on today's map the event happened: present-day country names ("Germany") and, where
   * no country says it, macro-regions ("Europe", "Global"), all from `src/data/regions.json`.
   * Plain readable names, never codes. `eventRegionSet` in `utils/regions.ts` resolves them to
   * macro-regions for filtering.
   *
   * Written by `scripts/events/region-apply.js` in canonical order; the rules for choosing
   * tags are in docs/regions/tagging-spec.md. Optional in the type; every catalogue event is
   * tagged (eventRegions.test.ts enforces it).
   */
  regions?: string[];
}

export interface Player {
  id: number;
  name: string;
  hand: HistoricalEvent[];
  hasWon: boolean;
  isEliminated?: boolean;
  placementHistory: boolean[];
  /**
   * Passes this player has spent this game. What they have left is derived from it
   * (`passesLeft` in utils/gameLogic.ts), never stored. Optional, and absent means none:
   * states built before the pass existed, and test and dev-page literals, lack it.
   */
  passesUsed?: number;
}

export type GamePhase = 'loading' | 'modeSelect' | 'transitioning' | 'playing' | 'gameOver';

export interface PlacementResult {
  success: boolean;
  event: HistoricalEvent;
  correctPosition: number;
  attemptedPosition: number;
  /**
   * The placement passed only because a range was involved — it would have been wrong with
   * every interval collapsed to its `year`. Still a full success (streak, replacement draw,
   * green square); it only changes the feedback. Optional so persisted `gameHistory` shapes
   * and `pages/animJig` keep typechecking.
   */
  closeEnough?: boolean;
}

export type AnimationPhase = 'flash' | 'moving' | null;

/** A card that was placed incorrectly — shown as a display-only tombstone at its true position. */
export interface FailedPlacement {
  event: HistoricalEvent;
  /** Timeline index the player attempted at the time of the miss (animation origin). */
  attemptedPosition: number;
  /**
   * Slot the card belonged in, and the timeline length before the attempt, so the game
   * history can record how far off the miss was. Optional: older states lack them.
   */
  correctPosition?: number;
  timelineLength?: number;
  /** Turn number of the miss; stable ordering for equal-year tombstones. */
  seq: number;
}

export type GamePopupType = 'description' | 'correct' | 'incorrect' | 'gameOver';

export interface GamePopupData {
  type: GamePopupType;
  event: HistoricalEvent | null;
  nextPlayer?: Player;
  gameState?: WhenGameState;
  /** Multiplayer only: a `correct` popup that was won on a range, so the banner softens. */
  closeEnough?: boolean;
}

export interface WhenGameState {
  phase: GamePhase;
  gameMode: GameMode | null;
  timeline: HistoricalEvent[];
  /** `name` of the initial seed event (excluded from per-game placement counts). */
  seedEventName?: string;
  deck: HistoricalEvent[];
  placementHistory: boolean[];
  /** Incorrectly placed cards, shown as tombstones at their true position (ignored by placement rules). */
  failedPlacements: FailedPlacement[];
  /**
   * Cards passed this game, in order: discarded unplayed, never placed and never missed.
   * They are gone for the game, and a curated theme cannot be cleared once this is non-empty
   * (`themeOutcome.ts`). Optional for the same reason as `Player.passesUsed`.
   */
  passedCards?: HistoricalEvent[];
  /**
   * Single player, while a placement animates: the hand and deck the turn will settle into,
   * worked out the moment the card is dropped. The hand bar shows these at once, so the next
   * card is dealt while the placed one is still landing, not after it. Display only: `players`
   * and `deck` keep the real state until the turn commits, which clears this.
   */
  settling?: { player: Player; deck: HistoricalEvent[] };
  lastPlacementResult: PlacementResult | null;
  isAnimating: boolean;
  animationPhase: AnimationPhase;
  lastConfig: GameConfig | null;
  /**
   * This board was restored from storage to be re-read, not played (`utils/dailyBoard.ts`).
   * Re-entering `gameOver` re-arms every game-over effect, and two of them write: the daily
   * result save would wipe the leaderboard rank stored after submission, and the stats
   * recorder would count the game a second time. Both check this flag.
   */
  isReview?: boolean;

  // Player state (single player = 1 player)
  players: Player[];
  currentPlayerIndex: number;
  turnNumber: number;
  roundNumber: number;
  winners: Player[];
  activePlayersAtRoundStart: number;

  // Streak tracking (consecutive correct placements)
  currentStreak: number;
  bestStreak: number;
}

export interface EventManifest {
  files: string[];
}

export interface GameConfig {
  mode: GameMode;
  selectedDifficulties: Difficulty[];
  selectedCategories: Category[];
  selectedEras: Era[];
  /**
   * Macro-region names from `ALL_REGIONS` (src/utils/regions.ts). Missing means every region,
   * which is what the daily, a theme replay and a 6-word challenge code all get.
   */
  selectedRegions?: string[];
  /**
   * (region, country) pairs switched off within the selected regions (`pairKey` in
   * src/utils/countrySelection.ts, applied by `filterByRegion`). Missing or empty means none, so
   * every selected region is dealt whole.
   */
  excludedCountries?: string[];
  dailySeed?: string;

  /**
   * An Archive replay of a curated theme: the deck is dealt from that theme's pool only. The
   * mode stays `suddenDeath` — a replay is a custom game with a hand-picked pool, and it must
   * not touch the daily's result, streak or leaderboard. See src/utils/themeReplay.ts.
   */
  curatedThemeId?: string;

  /**
   * A past day played from the Archive calendar (local `YYYY-MM-DD`). The mode stays
   * `suddenDeath` for the same reason as `curatedThemeId`: the daily's result, progress and
   * leaderboard hold today's game. A missed day still counts as that day's daily in the
   * stats, through `asRecordedDaily`. See src/utils/dailyReplay.ts.
   */
  dailyReplayDate?: string;
  /**
   * With `dailyReplayDate`: a day opened from a link after it left the Archive. It is practice
   * even if the player missed it, so an old link can't be used to fill in a streak.
   */
  dailyReplayPractice?: boolean;

  // Challenge code (shareable seeded games)
  challengeSeed?: string; // Seed string for deterministic shuffle (the challenge code itself)
  challengeCode?: string; // The challenge token (6+ hyphenated words), also the seed

  // Multiplayer settings
  playerCount?: number;
  playerNames?: string[];
  cardsPerHand?: number; // Hand size for the daily (DAILY_HAND_SIZE)

  // Hand size
  suddenDeathHandSize?: number; // Hand size for non-daily games (1-8, default 5)
}
