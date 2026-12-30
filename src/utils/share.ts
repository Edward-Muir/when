import { WhenGameState } from '../types';
import { getDailyPuzzleNumber, getLocalDateString } from './puzzleDate';

/**
 * The game's name carries its question mark — the home-screen H1, the manifest, the page
 * title and the OG tags all say "When?". The share text must match.
 */
const BRAND = 'When?';

/** The share sheet's title. Some targets use it as a subject line; the link is never in it. */
const SHARE_TITLE = 'When? - The Timeline Game';

/**
 * What a recipient is being asked, on any share that reports a result.
 *
 * The message briefly carried no call to action at all, on the reasoning that Wordle's does
 * not either. That was wrong for this game: Wordle can omit one because a recipient who
 * cannot decode the grid still recognises the brand, and "When?" has no such recognition to
 * lean on. A share that neither explains itself nor asks for anything just gets scrolled
 * past.
 *
 * It names the mechanic rather than an abstract "score" so the whole message shares one
 * vocabulary — this line, `DESCRIPTOR` and the `Timeline of N` stat line all say "timeline",
 * and the How to Play modal (menu) already says "Build the longest timeline!".
 */
const SCORE_CTA = 'Can you make a longer timeline?';

/**
 * The same idea for surfaces where no game has been played, so there is no result to beat:
 * the app invite and the pre-game challenge link. Also multiplayer, where a score exists but
 * belongs to whoever won rather than to the sender, so "a longer timeline" than *whose* is
 * ambiguous.
 */
const DESCRIPTOR = 'Make the longest timeline.';

/**
 * The question after a perfect clear: every card in the deck is on the timeline, so no longer
 * one exists.
 */
const PERFECT_CTA = 'Can you match it?';

/** What a challenge link actually does, stated flatly. */
const CHALLENGE_PROMISE = 'Same cards, same order.';

/** The same for a past curated day, whose theme is reshuffled for every play. */
const RESHUFFLED_PROMISE = 'Same cards, new order.';

/**
 * Every separator in a share string.
 *
 * Explicitly not an em dash — that is a standing instruction, and a test enforces it rather
 * than trusting this to stay applied. The middle dot is what the app already uses.
 */
const SEP = ' · ';

/** Used as an href by the Custom page's challenge-code box, so it keeps its scheme. */
export const CHALLENGE_URL = 'https://www.play-when.com/challenge';

/**
 * Links in the share text carry their scheme. Most targets linkify a bare `play-when.com`,
 * but not all of them do (Discord is one), and a link nobody can tap defeats the share.
 */
const SITE_URL = 'https://play-when.com';
const DAILY_URL = `${SITE_URL}/daily`;
const ARCHIVE_URL = `${SITE_URL}/archive`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * "2026-08-15" -> "Aug 15", parsed by hand.
 *
 * `new Date('2026-08-15')` is parsed as UTC midnight and then rendered in local time,
 * which prints the previous day for everyone west of Greenwich. The puzzle day is a
 * local calendar day (see docs/leaderboard-daily), so the string is already correct —
 * it just needs splitting, never re-parsing.
 */
export function formatShareDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return isoDate;
  return `${month} ${Number(match[3])}`;
}

/**
 * Emoji grid from placement history.
 *
 * Not part of the share text: a flat run of greens with at most `handSize` reds restates
 * the score and grows longer the better you play. It is stored on the daily result and
 * submitted to the leaderboard, which validates it against the counts.
 */
export function generateEmojiGrid(placementHistory: boolean[]): string {
  return placementHistory.map((correct) => (correct ? '🟩' : '🟥')).join('');
}

/** "#47 globally", or "#1 globally 👑" — the only emoji left in the share text. */
function formatRank(rank: number): string {
  return rank === 1 ? '#1 globally 👑' : `#${rank} globally`;
}

/**
 * Assemble the message: an identity line, any body lines, then the link alone.
 *
 * The link is last and is the *only* URL in the message — WhatsApp and iMessage preview
 * the first URL they find, so a second one upstream would silently change which page
 * gets the preview card.
 */
function composeShareText(headline: string, lines: string[], url: string): string {
  const body = lines.filter(Boolean).join('\n');
  return body ? `${headline}\n${body}\n\n${url}` : `${headline}\n\n${url}`;
}

/** `When? #49 · Can you make a longer timeline?`, or the numberless form for a junk date. */
function dailyHeadline(date: string, line: string = SCORE_CTA): string {
  const puzzleNumber = getDailyPuzzleNumber(date);
  return [BRAND + (puzzleNumber ? ` #${puzzleNumber}` : ''), line].join(SEP);
}

export interface DailyShareFacts {
  date: string;
  correctCount: number;
  leaderboardRank?: number;
}

/** The daily message, shared by the game-over screen and the home screen's result card. */
export function generateDailyShareText(facts: DailyShareFacts): string {
  const { date, correctCount, leaderboardRank } = facts;
  // +1 for the seed card the timeline starts with, matching the on-screen count.
  const timelineLength = correctCount + 1;
  const headline = dailyHeadline(date);
  const stats = [
    `Timeline of ${timelineLength}`,
    leaderboardRank ? formatRank(leaderboardRank) : '',
  ]
    .filter(Boolean)
    .join(SEP);

  return composeShareText(headline, [stats], DAILY_URL);
}

export interface ArchiveDayShareFacts {
  /** The day's local `YYYY-MM-DD`. Its puzzle number is the link. */
  date: string;
  themeName: string;
  /** The player's best on the day. Undefined when there is no score to challenge with. */
  correctCount?: number;
  /** That best is a perfect clear of a curated deck. */
  perfect?: boolean;
  /** What the link deals: the day's own deck, or a curated theme reshuffled. */
  deckOrder: 'same' | 'new';
}

/**
 * The message behind an Archive card's button: a challenge when there is a score to beat, an
 * invitation to the deck when there is not. Names the theme, which is the reason to share a
 * past day at all, and links to that day (`resolveArchiveLink` in `dailyReplay.ts`).
 */
export function generateArchiveDayShareText(facts: ArchiveDayShareFacts): string {
  const { date, themeName, correctCount, perfect = false, deckOrder } = facts;
  const puzzleNumber = getDailyPuzzleNumber(date);
  const url = puzzleNumber ? `${ARCHIVE_URL}/${puzzleNumber}` : ARCHIVE_URL;
  if (correctCount === undefined) {
    return composeShareText(dailyHeadline(date, DESCRIPTOR), [themeName], url);
  }
  // +1 for the seed card, as in the daily's own message.
  const stats = [themeName, `Timeline of ${correctCount + 1}`, perfect ? 'Perfect clear' : '']
    .filter(Boolean)
    .join(SEP);
  const promise = deckOrder === 'new' ? RESHUFFLED_PROMISE : CHALLENGE_PROMISE;
  return composeShareText(
    dailyHeadline(date, perfect ? PERFECT_CTA : SCORE_CTA),
    [stats, promise],
    url
  );
}

/**
 * Generate the share text based on game mode and results.
 *
 * Only the daily is named, because it is the only thing a recipient can go and play a
 * shared instance of. A non-daily game carries no mode label: the internal `suddenDeath`
 * name never surfaces, and a mode word would imply a choice of rule-sets the game does not
 * offer. Do not add one here.
 */
export function generateShareText(state: WhenGameState): string {
  const { gameMode, placementHistory, lastConfig, players, winners, roundNumber } = state;
  const playerCount = players.length;
  const correctCount = placementHistory.filter((p) => p).length;

  if (gameMode === 'daily') {
    const date = lastConfig?.dailySeed || getLocalDateString();
    return generateDailyShareText({ date, correctCount });
  }

  const challengeCode = lastConfig?.challengeCode;
  const url = challengeCode ? `${SITE_URL}/challenge/${challengeCode}` : SITE_URL;
  // A challenge link replays the identical deck, which is the whole reason to follow it.
  const promise = challengeCode ? CHALLENGE_PROMISE : '';

  if (playerCount > 1) {
    const winnerNames = winners.map((w) => w.name).join(', ');
    // `DESCRIPTOR`, not `SCORE_CTA`: the result belongs to whoever won, so "a longer
    // timeline" than whose is ambiguous.
    const headline = [BRAND, `${playerCount} players`, DESCRIPTOR].join(SEP);
    const stats = [winnerNames ? `${winnerNames} wins` : 'No winner', `${roundNumber} rounds`].join(
      SEP
    );
    return composeShareText(headline, [stats, promise], url);
  }

  const headline = [BRAND, SCORE_CTA].join(SEP);
  return composeShareText(headline, [`Timeline of ${correctCount}`, promise], url);
}

/**
 * Share content using the Web Share API, falling back to the clipboard.
 *
 * **Never attach a file, and never move the link out of `text`.** iOS hands each part of the
 * payload to the share sheet as a separate item, and the target picks which ones it keeps.
 * With an image attached, the sheet's own Copy pasted the picture alone, so the share had no
 * link to the game, which is the point of sharing. One string is the only payload every
 * target delivers whole. See docs/sharing-challenges/index.md.
 *
 * Returns true if the caller should show the "copied to clipboard" toast.
 */
export async function shareContent(text: string, title: string): Promise<boolean> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return false; // Native share handled it, no toast needed
    } catch (err) {
      // A cancel is a decision, not a failure: no clipboard, no toast.
      if ((err as Error).name === 'AbortError') return false;
    }
  }

  // Fallback: copy to clipboard
  try {
    await navigator.clipboard.writeText(text);
    return true; // Show toast
  } catch (err) {
    // Final fallback for older browsers
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
    return true; // Show toast
  }
}

/**
 * Share game results using Web Share API or fallback to clipboard
 * Returns true if copied to clipboard (toast should be shown)
 */
export async function shareResults(
  state: WhenGameState,
  options: { leaderboardRank?: number } = {}
): Promise<boolean> {
  const { leaderboardRank } = options;
  const { gameMode, placementHistory, lastConfig } = state;

  // The rank only exists once the player has submitted, and only the daily has one. Passing
  // it here keeps a game-over share in step with the popup's "#22 globally" and with the home
  // screen's share.
  const text =
    gameMode === 'daily'
      ? generateDailyShareText({
          date: lastConfig?.dailySeed || getLocalDateString(),
          correctCount: placementHistory.filter((p) => p).length,
          leaderboardRank,
        })
      : generateShareText(state);

  return shareContent(text, SHARE_TITLE);
}

/**
 * The Custom page's challenge invite, sent *before* a game is played.
 *
 * There is no result to report, so it carries no stat line.
 */
export function generateChallengeInviteText(url: string): string {
  return composeShareText([BRAND, DESCRIPTOR].join(SEP), [CHALLENGE_PROMISE], url);
}

/**
 * Share the app (invite link) using Web Share API or fallback to clipboard
 * Returns true if copied to clipboard (toast should be shown)
 */
export async function shareApp(): Promise<boolean> {
  const text = composeShareText([BRAND, DESCRIPTOR].join(SEP), [], SITE_URL);
  return shareContent(text, SHARE_TITLE);
}

/**
 * Share daily result from stored data (for a completed daily on the home screen).
 * Returns true if copied to clipboard (toast should be shown)
 */
export async function shareDailyResult(facts: DailyShareFacts): Promise<boolean> {
  return shareContent(generateDailyShareText(facts), SHARE_TITLE);
}

/**
 * Share a day from the Archive, with the player's best on it if they have one.
 * Returns true if copied to clipboard (toast should be shown)
 */
export async function shareArchiveDay(facts: ArchiveDayShareFacts): Promise<boolean> {
  return shareContent(generateArchiveDayShareText(facts), SHARE_TITLE);
}
