import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { useNavigate } from 'react-router-dom';
import { isDailyReminderSupported, resyncDailyReminders } from './utils/dailyReminder';
import { useWhenGame } from './hooks/useWhenGame';
import { useImagePrefetch } from './hooks/useImagePrefetch';
import { CATCH_UP_REACH } from './utils/catchUp';
import { STARTING_PASSES } from './utils/gameLogic';
import { pickIntroEvents } from './utils/introEvents';
import { GameConfig } from './types';
import { buildDailyConfig, buildDailyDeck } from './utils/dailyConfig';
import { getDailyTheme } from './utils/dailyTheme';
import { buildLinkedDayConfig } from './utils/dailyReplay';
import { getLocalDateString } from './utils/puzzleDate';
import { hasPlayedToday } from './utils/playerStorage';
import { ChallengeConfig, challengeConfigToGameConfig } from './utils/challengeCode';
import ModeSelect from './components/ModeSelect';
import { NavDest } from './components/TopBar';
import Game from './components/Game';
import GameStartTransition from './components/GameStartTransition';

// How deep into today's daily deck the intro animation may sample without spoiling cards
// the player is about to see. This is a heuristic budget, NOT a hard bound on game length:
// the daily runs sudden-death mechanics, so a correct placement draws a replacement and
// there is no turn cap — a strong run can consume far more than 15 cards. 15 covers the
// opening (seed + 5-card hand) plus a typical run's early draws, which is the window where
// a spoiler would actually be noticed. After a miss a catch-up draw can reach up to
// CATCH_UP_REACH cards further (utils/catchUp.ts), so the guard covers that much more. Each
// pass draws one more card, and every game can spend its starting passes from the first move.
//
// Exported so src/utils/introSpoilerGuard.test.ts measures the real guard instead of a
// hand-copied mirror of this number.
export const DAILY_SPOILER_DEPTH = 15 + STARTING_PASSES + CATCH_UP_REACH;

/** A daily deck this small is kept out of the intro in full, like a curated one. */
export const THIN_DAILY_DECK = 60;

interface AppProps {
  /** Home-pager tab to open on; the URL names it (`src/pages/Home.tsx`). */
  initialTab?: NavDest;
  autoStartDaily?: boolean;
  autoStartChallenge?: ChallengeConfig;
  challengeCode?: string;
  /** A past day (local `YYYY-MM-DD`) to start on, from an `/archive/<number>` link. */
  autoStartDay?: string;
  /** A note for the Archive tab to open with (see `ArchiveDayRoute`). */
  archiveNote?: string;
  onNavigateHome?: () => void;
}

function App({
  initialTab,
  autoStartDaily = false,
  autoStartChallenge,
  challengeCode,
  autoStartDay,
  archiveNote,
  onNavigateHome,
}: AppProps) {
  // Set CSS custom property for viewport height (fallback for older browsers without dvh support)
  useEffect(() => {
    // Where dvh exists, let --vh follow it. An innerHeight snapshot goes stale when iOS Safari's
    // toolbars collapse and return without a resize, and `min-h-screen-safe` then holds the page
    // taller than the screen, its bottom unreachable under `overflow-hidden`.
    if (typeof CSS !== 'undefined' && CSS.supports?.('height', '100dvh')) {
      document.documentElement.style.setProperty('--vh', '1dvh');
      return;
    }
    const setVh = () => {
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };
    const handleOrientationChange = () => {
      setTimeout(setVh, 100);
    };

    setVh();
    window.addEventListener('resize', setVh);
    window.addEventListener('orientationchange', handleOrientationChange);

    return () => {
      window.removeEventListener('resize', setVh);
      window.removeEventListener('orientationchange', handleOrientationChange);
    };
  }, []);

  // Capacitor lifecycle: dispatch events so hooks can pause/resume background work
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listeners = Promise.all([
      CapApp.addListener('pause', () => {
        window.dispatchEvent(new Event('appPause'));
      }),
      CapApp.addListener('resume', () => {
        window.dispatchEvent(new Event('appResume'));
      }),
    ]);

    return () => {
      listeners.then((handles) => handles.forEach((h) => h.remove()));
    };
  }, []);

  // Daily reminder: top up the rolling 8am notification window on launch and
  // resume, and deep-link notification taps to /daily. No-op on web and in app
  // shells that predate the LocalNotifications plugin.
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  useEffect(() => {
    if (!isDailyReminderSupported()) return;

    resyncDailyReminders();
    const onResume = () => resyncDailyReminders();
    window.addEventListener('appResume', onResume);

    // Cold-start taps are retained by the plugin and delivered once this registers.
    const tapListener = LocalNotifications.addListener('localNotificationActionPerformed', () => {
      navigateRef.current('/daily');
    });

    return () => {
      window.removeEventListener('appResume', onResume);
      tapListener.then((h) => h.remove());
    };
  }, []);

  // Native only: lock zoom. WKWebView honors these constraints (Safari ignores
  // them for accessibility), so the web keeps pinch-to-zoom while the app can't
  // get stuck zoomed in with no chrome to reset it.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const viewport = document.querySelector('meta[name="viewport"]');
    viewport?.setAttribute(
      'content',
      'width=device-width, initial-scale=1.0, viewport-fit=cover, maximum-scale=1.0, user-scalable=no'
    );
  }, []);

  const {
    state,
    allEvents,
    startGame,
    completeTransition,
    placeCard,
    cycleHand,
    passCard,
    resetGame,
    restartGame,
    gameKey,
    enterReview,
    pendingPopup,
    showDescriptionPopup,
    showGameOverPopup,
    dismissPopup,
    newlyUnlockedAchievements,
    gameMilestones,
  } = useWhenGame();

  // Intro-animation cards. Selection is pure and bounded: a week-seeded pool of
  // INTRO_POOL_SIZE images that every player shares, with `introRotation` walking disjoint
  // windows of it so back-to-back games still get a fresh intro without touching any new
  // image. See introEvents.ts for why the pool is capped at all.
  //
  // `introDate` is frozen for the App's lifetime on purpose — do NOT wire it to the
  // visibilitychange/appResume/midnight-timer rollover that ModeSelect uses for the Daily
  // tab. A rollover firing during `transitioning` would swap cards mid-scroll and fire a
  // screenful of cold requests; one firing on an idle home screen would eagerly fetch a new
  // set for a game that may never start. On iOS the WKWebView keeps this state alive for
  // days, so that would recur. Carrying yesterday's intro into a session that crossed
  // midnight is the cheaper, invisible outcome — nothing labels the intro with a date.
  const [introDate] = useState(() => getLocalDateString());
  const [introRotation, setIntroRotation] = useState(0);

  // The intro shows names and years, i.e. answers. Keep today's daily deck out of it: the
  // intro is a shared week-seeded pool, so a collision would spoil the same
  // leaderboard-scored puzzle for everyone, on every replay. Excluding after
  // the pool is drawn means replacements come from the same pool, so the budget is untouched.
  //
  // A curated day is excluded in full rather than to the usual depth, and so is any other
  // thin day (a 30-card pairing like "Art in Italy"). The budget assumes a deck thousands
  // deep, where 15 cards is the slice a player could plausibly reach; a theme a few dozen
  // cards deep would leave much of the day's deck showing in the intro. Excluding all of it
  // is safe — the intro pool is drawn from the whole catalogue, so a theme this size barely
  // dents it.
  const dailyDeckNames = useMemo(() => {
    const deck = buildDailyDeck(allEvents, introDate);
    const theme = getDailyTheme(introDate);
    const whole = theme.type === 'curated' || deck.length <= THIN_DAILY_DECK;
    const depth = whole ? deck.length : DAILY_SPOILER_DEPTH;
    return new Set(deck.slice(0, depth).map((e) => e.name));
  }, [allEvents, introDate]);

  const introEvents = useMemo(
    () =>
      pickIntroEvents(allEvents, {
        dateString: introDate,
        rotation: introRotation,
        exclude: dailyDeckNames,
      }),
    [allEvents, introDate, introRotation, dailyDeckNames]
  );

  // Advance once the intro has finished playing, so the *next* game start differs. Bumping
  // any earlier would swap cards mid-animation (GameStartTransition keys on event.name).
  useEffect(() => {
    if (state.phase === 'playing') setIntroRotation((r) => r + 1);
  }, [state.phase]);

  useImagePrefetch(state, introEvents, allEvents);

  // Drop today's pending 8am reminder once the daily is played (resync skips it).
  useEffect(() => {
    if (state.phase === 'gameOver') resyncDailyReminders();
  }, [state.phase]);

  // Auto-start daily game when accessed via /daily route
  const hasAutoStarted = useRef(false);
  useEffect(() => {
    if (!autoStartDaily || hasAutoStarted.current) return;
    if (state.phase !== 'modeSelect') return; // Wait for events to load

    hasAutoStarted.current = true;

    if (hasPlayedToday()) {
      onNavigateHome?.();
      return;
    }

    startGame(buildDailyConfig());
  }, [autoStartDaily, state.phase, startGame, onNavigateHome]);

  // Auto-start challenge game when accessed via /challenge/:code route
  const hasAutoStartedChallenge = useRef(false);
  useEffect(() => {
    if (!autoStartChallenge || hasAutoStartedChallenge.current) return;
    if (state.phase !== 'modeSelect') return; // Wait for events to load

    hasAutoStartedChallenge.current = true;
    const gameConfig = challengeConfigToGameConfig(autoStartChallenge);
    gameConfig.challengeCode = challengeCode;
    gameConfig.challengeSeed = challengeCode;
    startGame(gameConfig);
  }, [autoStartChallenge, challengeCode, state.phase, startGame]);

  // Auto-start a past day when accessed via /archive/:day route
  const hasAutoStartedDay = useRef(false);
  useEffect(() => {
    if (!autoStartDay || hasAutoStartedDay.current) return;
    if (state.phase !== 'modeSelect') return; // Wait for events to load

    hasAutoStartedDay.current = true;
    startGame(buildLinkedDayConfig(autoStartDay, allEvents, getLocalDateString()));
  }, [autoStartDay, allEvents, state.phase, startGame]);

  const handleStart = (config: GameConfig) => {
    startGame(config);
  };

  const handlePlayAgain = () => {
    resetGame();
    onNavigateHome?.();
  };

  // All phases wrapped in AnimatePresence for smooth transitions
  return (
    <AnimatePresence mode="wait">
      {(state.phase === 'loading' || state.phase === 'modeSelect') && (
        <ModeSelect
          key="modeSelect"
          onStart={handleStart}
          onReviewDaily={enterReview}
          isLoading={state.phase === 'loading'}
          allEvents={allEvents}
          initialTab={initialTab}
          archiveNote={archiveNote}
        />
      )}
      {state.phase === 'transitioning' && (
        <GameStartTransition
          key="transition"
          onComplete={completeTransition}
          events={introEvents}
        />
      )}
      {(state.phase === 'playing' || state.phase === 'gameOver') && (
        <Game
          // Keyed by deal: a re-deal straight into play goes playing -> playing, and the board's own
          // state (hints, end-of-game sequence, placement feedback) must start over with it.
          key={`game-${gameKey}`}
          state={state}
          onPlacement={placeCard}
          onCycleHand={cycleHand}
          onPass={passCard}
          pendingPopup={pendingPopup}
          showDescriptionPopup={showDescriptionPopup}
          showGameOverPopup={showGameOverPopup}
          dismissPopup={dismissPopup}
          onRestart={() => restartGame()}
          onNewGame={handlePlayAgain}
          newlyUnlockedAchievements={newlyUnlockedAchievements}
          gameMilestones={gameMilestones}
          allEvents={allEvents}
        />
      )}
    </AnimatePresence>
  );
}

export default App;
