import {
  formatShareDate,
  generateArchiveDayShareText,
  generateChallengeInviteText,
  generateDailyShareText,
  generateShareText,
  shareApp,
  shareArchiveDay,
  shareContent,
  shareDailyResult,
  shareResults,
} from './share';
import { WhenGameState } from '../types';

function makeState(overrides: Partial<WhenGameState> = {}): WhenGameState {
  return {
    phase: 'gameOver',
    gameMode: 'suddenDeath',
    timeline: [],
    deck: [],
    placementHistory: [],
    failedPlacements: [],
    lastPlacementResult: null,
    isAnimating: false,
    animationPhase: 'idle',
    lastConfig: null,
    players: [
      {
        id: 0,
        name: 'Player 1',
        hand: [],
        hasWon: false,
        placementHistory: [],
      },
    ],
    currentPlayerIndex: 0,
    turnNumber: 1,
    roundNumber: 1,
    winners: [],
    activePlayersAtRoundStart: 1,
    currentStreak: 0,
    bestStreak: 0,
    ...overrides,
  } as WhenGameState;
}

const EMOJI = /\p{Extended_Pictographic}/u;

describe('formatShareDate', () => {
  it('formats an ISO puzzle date without re-parsing it as a Date', () => {
    expect(formatShareDate('2026-08-15')).toBe('Aug 15');
    expect(formatShareDate('2026-01-01')).toBe('Jan 1');
    expect(formatShareDate('2026-12-31')).toBe('Dec 31');
  });

  it('passes anything unrecognised straight through', () => {
    expect(formatShareDate('tomorrow')).toBe('tomorrow');
    expect(formatShareDate('2026-13-01')).toBe('2026-13-01');
  });
});

describe('generateDailyShareText', () => {
  const facts = { date: '2026-08-15', correctCount: 10 };

  it('is identity, question, result and link', () => {
    expect(generateDailyShareText({ ...facts, leaderboardRank: 47 })).toBe(
      'When? #49 · Can you make a longer timeline?\nTimeline of 11 · #47 globally\n\nhttps://play-when.com/daily'
    );
  });

  it('leaves the rank out until there is one', () => {
    expect(generateDailyShareText(facts)).toBe(
      'When? #49 · Can you make a longer timeline?\nTimeline of 11\n\nhttps://play-when.com/daily'
    );
  });

  it('identifies the puzzle by number, never by date', () => {
    expect(generateDailyShareText(facts)).toContain('#49');
    expect(generateDailyShareText(facts)).not.toContain('Aug');
  });

  it('falls back to a numberless headline for a pre-epoch or junk date', () => {
    expect(generateDailyShareText({ date: 'tomorrow', correctCount: 3 })).toBe(
      'When? · Can you make a longer timeline?\nTimeline of 4\n\nhttps://play-when.com/daily'
    );
    expect(generateDailyShareText({ date: '2020-01-01', correctCount: 3 })).not.toContain('#');
  });

  it('counts the seed card in the timeline length', () => {
    expect(generateDailyShareText({ ...facts, correctCount: 0 })).toContain('Timeline of 1\n');
  });

  it('spends its one emoji on the top spot and nowhere else', () => {
    const top = generateDailyShareText({ ...facts, leaderboardRank: 1 });
    expect(top).toContain('#1 globally 👑');
    expect([...top].filter((c) => EMOJI.test(c))).toHaveLength(1);
    // No crown, and no red/green grid either.
    expect(generateDailyShareText({ ...facts, leaderboardRank: 2 })).not.toMatch(EMOJI);
  });
});

describe('generateShareText', () => {
  it('routes daily games through the daily format', () => {
    const text = generateShareText(
      makeState({
        gameMode: 'daily',
        placementHistory: [true, true, false, true],
        bestStreak: 2,
        lastConfig: {
          mode: 'daily',
          selectedDifficulties: [],
          selectedCategories: [],
          selectedEras: [],
          dailySeed: '2026-08-15',
        },
      })
    );
    expect(text).toBe(
      'When? #49 · Can you make a longer timeline?\nTimeline of 4\n\nhttps://play-when.com/daily'
    );
  });

  it('names no mode for a custom game, and drops the seed bonus', () => {
    const text = generateShareText(
      makeState({ placementHistory: [true, true, true, false], bestStreak: 3 })
    );
    expect(text).toBe(
      'When? · Can you make a longer timeline?\nTimeline of 3\n\nhttps://play-when.com'
    );
  });

  it('never labels a game "Marathon" or "Sudden Death"', () => {
    const custom = generateShareText(makeState({ placementHistory: [true, true] }));
    const daily = generateShareText(makeState({ gameMode: 'daily', placementHistory: [true] }));
    for (const text of [custom, daily]) {
      expect(text).not.toMatch(/marathon|sudden death/i);
    }
  });

  it('never mentions a best run', () => {
    const text = generateShareText(
      makeState({ placementHistory: [true, true, true], bestStreak: 7 })
    );
    expect(text).not.toMatch(/best run/i);
    expect(text).not.toContain('7');
  });

  it('swaps in the challenge link when the game came from a code, and says what it does', () => {
    const text = generateShareText(
      makeState({
        placementHistory: [true, true],
        lastConfig: {
          mode: 'suddenDeath',
          selectedDifficulties: [],
          selectedCategories: [],
          selectedEras: [],
          challengeCode: 'able-baker-cane-dog-echo-fox',
        },
      })
    );
    expect(text.split('\n').pop()).toBe(
      'https://play-when.com/challenge/able-baker-cane-dog-echo-fox'
    );
    expect(text).toContain('Same cards, same order.');
  });

  it('names the winner in a multiplayer game', () => {
    const text = generateShareText(
      makeState({
        players: [
          { id: 0, name: 'Ada', hand: [], hasWon: true, placementHistory: [] },
          { id: 1, name: 'Alan', hand: [], hasWon: false, placementHistory: [] },
        ],
        winners: [{ id: 0, name: 'Ada', hand: [], hasWon: true, placementHistory: [] }],
        roundNumber: 12,
      })
    );
    expect(text).toBe(
      'When? · 2 players · Make the longest timeline.\nAda wins · 12 rounds\n\nhttps://play-when.com'
    );
  });

  it('never emits the emoji grid', () => {
    const text = generateShareText(
      makeState({ placementHistory: [true, false, true, true, false], bestStreak: 2 })
    );
    expect(text).not.toMatch(EMOJI);
  });
});

describe('generateChallengeInviteText', () => {
  it('describes rather than challenges, because nothing has been played yet', () => {
    expect(generateChallengeInviteText('play-when.com/challenge/able-baker-cane')).toBe(
      'When? · Make the longest timeline.\nSame cards, same order.\n\nplay-when.com/challenge/able-baker-cane'
    );
  });
});

describe('generateArchiveDayShareText', () => {
  const pirates = {
    date: '2026-12-28',
    themeName: 'Pirates & Privateers',
    correctCount: 13,
    deckOrder: 'new' as const,
  };

  it('challenges with the score, the theme and a link to that day', () => {
    expect(generateArchiveDayShareText(pirates)).toBe(
      'When? #184 · Can you make a longer timeline?\nPirates & Privateers · Timeline of 14\nSame cards, new order.\n\nhttps://play-when.com/archive/184'
    );
  });

  it('promises the same order on a day that deals its own deck', () => {
    expect(generateArchiveDayShareText({ ...pirates, deckOrder: 'same' })).toContain(
      'Same cards, same order.'
    );
  });

  it('does not ask for a longer timeline than a perfect clear', () => {
    const text = generateArchiveDayShareText({ ...pirates, correctCount: 33, perfect: true });
    expect(text).toContain('Can you match it?');
    expect(text).toContain('Timeline of 34 · Perfect clear');
    expect(text).not.toContain('longer');
  });

  it('only describes a day with no score', () => {
    expect(generateArchiveDayShareText({ ...pirates, correctCount: undefined })).toBe(
      'When? #184 · Make the longest timeline.\nPirates & Privateers\n\nhttps://play-when.com/archive/184'
    );
  });

  it('still challenges with a score of nothing', () => {
    expect(generateArchiveDayShareText({ ...pirates, correctCount: 0 })).toContain(
      'Timeline of 1\n'
    );
  });
});

describe('the line every share carries', () => {
  const CTA = 'Can you make a longer timeline?';
  const DESCRIPTOR = 'Make the longest timeline.';

  const multiplayer = () =>
    generateShareText(
      makeState({
        players: [
          { id: 0, name: 'Ada', hand: [], hasWon: true, placementHistory: [] },
          { id: 1, name: 'Alan', hand: [], hasWon: false, placementHistory: [] },
        ],
        winners: [],
        roundNumber: 3,
      })
    );

  it('asks the question wherever a result exists', () => {
    const withResult = [
      generateDailyShareText({ date: '2026-08-15', correctCount: 10, leaderboardRank: 47 }),
      generateShareText(makeState({ placementHistory: [true, true] })),
    ];
    for (const text of withResult) {
      expect(text).toContain(CTA);
    }
  });

  it('describes instead wherever there is no result to beat', () => {
    // Nothing has been played on the challenge invite; multiplayer has a result, but it
    // belongs to whoever won, so "a longer timeline" than whose is ambiguous.
    expect(generateChallengeInviteText('play-when.com/challenge/x')).toContain(DESCRIPTOR);
    expect(generateChallengeInviteText('play-when.com/challenge/x')).not.toContain(CTA);
    expect(multiplayer()).toContain(DESCRIPTOR);
    expect(multiplayer()).not.toContain(CTA);
  });

  it('never uses an em dash', () => {
    // A standing instruction, enforced rather than trusted to stay applied. The separator
    // is the middle dot the app and the card already use.
    const strings = [
      generateDailyShareText({ date: '2026-08-15', correctCount: 10, leaderboardRank: 47 }),
      generateDailyShareText({ date: 'tomorrow', correctCount: 1 }),
      generateShareText(makeState({ placementHistory: [true, true] })),
      multiplayer(),
      generateShareText(
        makeState({
          placementHistory: [true],
          lastConfig: {
            mode: 'suddenDeath',
            selectedDifficulties: [],
            selectedCategories: [],
            selectedEras: [],
            challengeCode: 'able-baker-cane',
          },
        })
      ),
      generateChallengeInviteText('play-when.com/challenge/x'),
      generateArchiveDayShareText({
        date: '2026-12-28',
        themeName: 'Nature',
        correctCount: 4,
        perfect: true,
        deckOrder: 'new',
      }),
    ];

    for (const text of strings) {
      expect(text).not.toContain('—');
    }
  });
});

/**
 * iOS hands each part of a share to the sheet as its own item, and the target keeps the ones it
 * likes. With an image attached, Copy pasted the image alone and the link was gone. So every
 * route must send one string, with the link in it, and nothing beside it.
 */
describe('what reaches the share sheet', () => {
  const daily = makeState({
    gameMode: 'daily',
    placementHistory: [true, true, false],
    lastConfig: { mode: 'daily', dailySeed: '2026-08-15' } as WhenGameState['lastConfig'],
  });
  const custom = makeState({ placementHistory: [true, true, false] });
  const challenge = makeState({
    placementHistory: [true, false],
    lastConfig: {
      mode: 'suddenDeath',
      challengeCode: 'able-baker-cane',
    } as WhenGameState['lastConfig'],
  });
  const routes: [string, () => Promise<boolean>, string][] = [
    [
      'the daily, from game over',
      () => shareResults(daily, { leaderboardRank: 3 }),
      'https://play-when.com/daily',
    ],
    [
      'the daily, from the home screen',
      () => shareDailyResult({ date: '2026-08-15', correctCount: 2, leaderboardRank: 3 }),
      'https://play-when.com/daily',
    ],
    ['a custom game', () => shareResults(custom), 'https://play-when.com'],
    [
      'a challenge game',
      () => shareResults(challenge),
      'https://play-when.com/challenge/able-baker-cane',
    ],
    [
      'an Archive day',
      () =>
        shareArchiveDay({
          date: '2026-12-28',
          themeName: 'Nature',
          correctCount: 4,
          deckOrder: 'same',
        }),
      'https://play-when.com/archive/184',
    ],
    ['the app', () => shareApp(), 'https://play-when.com'],
    [
      'a challenge invite',
      () =>
        shareContent(generateChallengeInviteText('https://www.play-when.com/challenge/x'), 'When?'),
      'https://www.play-when.com/challenge/x',
    ],
  ];

  const share = jest.fn();
  const writeText = jest.fn();

  beforeEach(() => {
    share.mockReset().mockResolvedValue(undefined);
    writeText.mockReset().mockResolvedValue(undefined);
    Object.assign(navigator, { share, clipboard: { writeText } });
  });

  it.each(routes)('sends %s as text ending in its one link', async (_name, send, link) => {
    await expect(send()).resolves.toBe(false);

    expect(share).toHaveBeenCalledTimes(1);
    const payload: ShareData = share.mock.calls[0][0];
    expect(Object.keys(payload).sort()).toEqual(['text', 'title']);
    expect(payload.text?.split('\n').pop()).toBe(link);
    expect(payload.text?.match(/play-when\.com/g)).toHaveLength(1);
  });

  it.each(routes)(
    'copies %s with its link when there is no share sheet',
    async (_n, send, link) => {
      Object.assign(navigator, { share: undefined });
      await expect(send()).resolves.toBe(true);
      expect(writeText.mock.calls[0][0].split('\n').pop()).toBe(link);
    }
  );

  it('says the same thing from game over and from the home screen', async () => {
    await routes[0][1]();
    await routes[1][1]();
    expect(share.mock.calls[0][0]).toEqual(share.mock.calls[1][0]);
  });

  it('does nothing more when the player cancels', async () => {
    share.mockRejectedValue(Object.assign(new Error('cancelled'), { name: 'AbortError' }));
    await expect(shareApp()).resolves.toBe(false);
    expect(share).toHaveBeenCalledTimes(1);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the message when the sheet fails to open', async () => {
    share.mockRejectedValue(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
    await expect(shareApp()).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith(share.mock.calls[0][0].text);
  });
});
