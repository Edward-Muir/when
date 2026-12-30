import {
  GameConfig,
  HistoricalEvent,
  WhenGameState,
  ALL_CATEGORIES,
  DEFAULT_DIFFICULTIES,
} from '../types';
import { ALL_ERAS } from './eras';
import { DAILY_HAND_SIZE } from './dailyConfig';
import { buildCuratedPool } from './dailyPool';
import { CuratedTheme, getCuratedThemeForDate } from './curatedThemes';
import { DailyTheme, getDailyTheme } from './dailyTheme';
import { dayDiff, getDailyPuzzleNumber, getDateForPuzzleNumber } from './puzzleDate';
import { addDays } from './statsDerived';
import type { GameRecord } from './gameHistory';
import { buildThemeReplayConfig, REPLAY_MIN_POOL } from './themeReplay';

/**
 * Playing a past day's daily from the Archive.
 *
 * The Archive lists every daily from the last `ARCHIVE_DAYS` days on the game's own
 * timeline, and any past one can be played. Like a replay of a curated theme, a past day
 * runs as a `suddenDeath` game, never as a `daily` with an old seed: the daily's stored
 * result, board, in-progress save, leaderboard and reminder are all single slots holding
 * *today's* game, and the leaderboard accepts yesterday's date, so a past day dealt as a
 * daily would overwrite today's result or post to a board it was never played on.
 * `GameConfig.dailyReplayDate` names the day instead.
 *
 * What the day deals:
 * - **An ordinary day** deals that date's own deck, `buildDailyDeck(date)`, rebuilt from
 *   today's catalogue, so it can differ slightly from the deck dealt on the day. Accepted:
 *   the point is to play the day, not to reproduce it.
 * - **A curated day** deals the reshuffled replay of the whole theme, so its "High score"
 *   stays a placement test rather than a memory test (see `themeReplay.ts`). A theme whose
 *   resolved pool has fallen under `REPLAY_MIN_POOL` deals the date's deck instead, which is
 *   what the day itself dealt through the curated escape hatches.
 *
 * A **missed** day then counts as that day's daily in the stats, so it rejoins the daily
 * run; a day already played is practice and leaves the day's record alone. That split
 * happens once, in the recorder, through `asRecordedDaily`.
 *
 * A day can also be opened from its own link, `/archive/<puzzle number>`, which the buttons on
 * the Archive's cards share. The link keeps working after the day has left the list; from then
 * on it is always practice (`dailyReplayPractice`).
 */

/** How many days the Archive lists, today included. */
export const ARCHIVE_DAYS = 30;

/** A day the Archive offers to play: one of the listed days before today. */
export function isReplayableDay(date: string, today: string): boolean {
  return date < today && dayDiff(date, today) < ARCHIVE_DAYS;
}

/** What an `/archive/<puzzle number>` link opens. */
export type ArchiveLink =
  /** A past day, in the Archive's list or older. */
  | { kind: 'past'; date: string }
  /** Today's puzzle: the ordinary daily. */
  | { kind: 'today' }
  /** Not out yet, which includes today's puzzle for a friend whose day has not started. */
  | { kind: 'upcoming'; date: string }
  /** Not the number of any day, or of one too far ahead to be worth naming. */
  | { kind: 'unknown' };

/** Read the number off an `/archive/<puzzle number>` link. */
export function resolveArchiveLink(param: string | undefined, today: string): ArchiveLink {
  const date = /^\d{1,5}$/.test(param ?? '') ? getDateForPuzzleNumber(Number(param)) : null;
  if (!date) return { kind: 'unknown' };
  if (date === today) return { kind: 'today' };
  if (date < today) return { kind: 'past', date };
  return dayDiff(today, date) <= ARCHIVE_DAYS ? { kind: 'upcoming', date } : { kind: 'unknown' };
}

export type ArchiveDayStatus =
  /** A past day: playable. */
  | 'replayable'
  /** Today: the ordinary daily while unplayed, then replayable from tomorrow. */
  | 'today'
  /** Tomorrow's daily, teased but not yet playable. */
  | 'upcoming';

/** One row of the Archive. */
export interface ArchiveDay {
  date: string;
  theme: DailyTheme;
  /** The curated theme, on a curated day. */
  curated?: CuratedTheme;
  status: ArchiveDayStatus;
  /** In `playedDates`: played on the day, or filled in from the Archive since. */
  played: boolean;
  /** Curated days: the events the theme resolves to in the current catalogue. */
  cardCount?: number;
}

/**
 * The Archive's rows, oldest first: each of the last `ARCHIVE_DAYS` days ending today
 * (never before the first puzzle), then tomorrow's daily as a locked teaser, curated or not.
 * Always tomorrow, never the next curated deck: a teaser days away leaves a gap on the
 * timeline that reads as a missing day. The rest of the calendar stays hidden.
 */
export function getArchiveDays(
  allEvents: HistoricalEvent[],
  today: string,
  playedDates: string[]
): ArchiveDay[] {
  const played = new Set(playedDates);
  const row = (date: string, status: ArchiveDayStatus): ArchiveDay => {
    const theme = getDailyTheme(date);
    const curated = theme.type === 'curated' ? theme.curated : undefined;
    return {
      date,
      theme,
      status,
      played: played.has(date),
      ...(curated && { curated, cardCount: buildCuratedPool(allEvents, curated).length }),
    };
  };

  const days: ArchiveDay[] = [];
  for (let back = ARCHIVE_DAYS - 1; back >= 0; back--) {
    const date = addDays(today, -back);
    if (getDailyPuzzleNumber(date) === null) continue;
    days.push(row(date, back === 0 ? 'today' : 'replayable'));
  }

  const tomorrow = addDays(today, 1);
  if (getDailyPuzzleNumber(tomorrow) !== null) days.push(row(tomorrow, 'upcoming'));
  return days;
}

/**
 * The most events placed in any game of `date`: that day's daily record (played on the
 * day or filled in later) and every practice replay of it. Undefined when none is recorded.
 */
export function dayBest(history: GameRecord[], date: string): number | undefined {
  let best: number | undefined;
  for (const record of history) {
    const ofDay = record.mode === 'daily' ? record.date === date : record.replayOf === date;
    if (ofDay) best = Math.max(best ?? 0, record.correct.length);
  }
  return best;
}

/**
 * Whether replaying a curated day deals its whole pool reshuffled, rather than falling back to
 * the date's own deck because too little of the pool still resolves.
 */
export function isReshuffledReplay(cardCount: number): boolean {
  return cardCount >= REPLAY_MIN_POOL;
}

/** The GameConfig that plays `date`'s daily as a past day (see the module comment). */
export function buildDayReplayConfig(date: string, allEvents: HistoricalEvent[]): GameConfig {
  const theme = getCuratedThemeForDate(date);
  if (theme && isReshuffledReplay(buildCuratedPool(allEvents, theme).length)) {
    return { ...buildThemeReplayConfig(theme), dailyReplayDate: date };
  }
  return {
    mode: 'suddenDeath',
    selectedDifficulties: [...DEFAULT_DIFFICULTIES],
    selectedCategories: [...ALL_CATEGORIES],
    selectedEras: [...ALL_ERAS],
    dailyReplayDate: date,
    playerCount: 1,
    playerNames: ['Player 1'],
    cardsPerHand: DAILY_HAND_SIZE,
    suddenDeathHandSize: DAILY_HAND_SIZE,
  };
}

/** The GameConfig for a past day opened from its link: practice once it is off the list. */
export function buildLinkedDayConfig(
  date: string,
  allEvents: HistoricalEvent[],
  today: string
): GameConfig {
  const config = buildDayReplayConfig(date, allEvents);
  return isReplayableDay(date, today) ? config : { ...config, dailyReplayPractice: true };
}

/**
 * The finished game as the stats should record it. A past day the player missed is
 * recorded as that day's daily: the mode becomes `daily` and the replay date becomes the
 * `dailySeed`, so the cadence, the daily buckets, the per-game history and the milestones
 * all key on the replayed date with no change to their signatures. Anything else, a day
 * already played or one that had left the Archive included, is returned untouched and records
 * as an ordinary replay.
 *
 * Only the recorder calls this. The live game state never changes mode, which is what keeps
 * the daily-only single slots (result, board, progress, leaderboard) out of reach.
 */
export function asRecordedDaily(state: WhenGameState, playedDates: string[]): WhenGameState {
  const date = state.lastConfig?.dailyReplayDate;
  if (!date || !state.lastConfig || state.lastConfig.dailyReplayPractice) return state;
  if (playedDates.includes(date)) return state;
  return {
    ...state,
    gameMode: 'daily',
    lastConfig: { ...state.lastConfig, dailySeed: date },
  };
}
