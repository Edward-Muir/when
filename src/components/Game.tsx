import { useState, useEffect, useRef, useMemo, CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import ConfettiExplosion from 'react-confetti-explosion';
import {
  DndContext,
  DragOverlay,
  useSensor,
  useSensors,
  useDroppable,
  pointerWithin,
  MeasuringStrategy,
} from '@dnd-kit/core';
import { JsonCvPointerSensor, JsonCvTouchSensor } from '../utils/dndSensors';
import { WhenGameState, PlacementResult, HistoricalEvent, GamePopupData, Player } from '../types';
import { useDragAndDrop } from '../hooks/useDragAndDrop';
import { useScreenShake } from '../hooks/useScreenShake';
import { useHaptics } from '../hooks/useHaptics';
import { warmLeaderboard } from '../hooks/useLeaderboard';
import { getThemeNameForConfig } from '../utils/themeReplay';
import { getLocalDateString } from '../utils/puzzleDate';
import Timeline from './Timeline/Timeline';
import DragPositionStrip from './Timeline/DragPositionStrip';
import GamePopup from './GamePopup';
import StatsPopup from './StatsPopup';
import Modal from './ui/Modal';
import HandDragOverlay, { dropAnimationFor } from './HandDragOverlay';
import { Toast } from './Toast';
import { GameCounters } from './PlayerInfo';
import GameHud from './GameHud';
import HintStrip from './HintStrip';
import HandBar from './HandBar';
import { hintText } from '../utils/hintCopy';
import { passedCount, passesLeft } from '../utils/gameLogic';
import { useOnboardingHints } from '../hooks/useOnboardingHints';
import { useThemeIntro } from '../hooks/useThemeIntro';
import ThemeIntroPopup from './ThemeIntroPopup';
import GameOverControls from './GameOverControls';
import ActiveCardDisplay from './ActiveCardDisplay';
import AchievementUnlock from './AchievementUnlock';
import ShareStepPopup from './ShareStepPopup';
import MilestonePopup from './MilestonePopup';
import { useEndOfGameSequence, EndOfGameStep } from '../hooks/useEndOfGameSequence';
import { useDailyLeaderboard } from '../hooks/useDailyLeaderboard';
import { buildDailyResult } from '../utils/dailyResult';
import { getStreakFeedback } from '../utils/streakFeedback';
import { getVignetteColor } from '../utils/vignettePulse';
import { ACHIEVEMENTS } from '../data/achievements';
import { buildEventsByName, GameMilestone } from '../utils/statsStorage';
import { preloadEventImages } from '../utils/preloadImage';

// Extracted modal components to reduce main function line count
const HomeConfirmModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  state: Pick<WhenGameState, 'gameMode'>;
}> = ({ open, onClose, onConfirm, state }) => (
  <Modal
    open={open}
    onDismiss={onClose}
    backdrop="scrim"
    widthClass="w-full max-w-sm"
    rounded="2xl"
    shadow="xl"
    bordered={false}
    cardClassName="p-6"
  >
    <h2 className="text-lg font-display text-text mb-2">Leave game?</h2>
    <p className="text-text-muted text-sm mb-6 font-body">
      {/* A daily is saved as it is played (utils/dailyProgress.ts), so leaving loses nothing. */}
      {state.gameMode === 'daily'
        ? 'Your progress is saved. Pick up where you left off from the Daily card.'
        : 'Your current progress will be lost.'}
    </p>
    <div className="flex gap-3">
      <button
        onClick={onClose}
        className="flex-1 py-3 px-4 bg-border text-text rounded-xl font-medium transition-colors hover:bg-border/80 active:scale-95 font-body"
      >
        Cancel
      </button>
      <button
        onClick={onConfirm}
        className="flex-1 py-3 px-4 bg-accent text-white rounded-xl font-medium transition-colors hover:bg-accent/90 active:scale-95 font-body"
      >
        Leave
      </button>
    </div>
  </Modal>
);

// Whether the popup should reveal the event's year: cards already on the timeline and
// revealed tombstones do; a hand card being previewed doesn't (that's the puzzle).
/**
 * A close-enough hit's haptic: one short tick, against the streak tier's escalating pattern.
 * Distinct enough to feel, quiet enough not to read as a miss.
 */
const CLOSE_ENOUGH_HAPTIC = [10];

function shouldShowYearInPopup(pendingPopup: GamePopupData | null, state: WhenGameState): boolean {
  if (pendingPopup?.type === 'description' && pendingPopup.event) {
    const name = pendingPopup.event.name;
    return (
      state.timeline.some((e) => e.name === name) ||
      state.failedPlacements.some((f) => f.event.name === name)
    );
  }
  return pendingPopup?.type !== 'gameOver'; // Show year for correct/incorrect, not for gameOver
}

/**
 * The bottom bar's Share button is the fallback route, for once every end-of-game screen is
 * gone. While the game-over popup or any sequence step is up, one of those owns the share and
 * showing this too would be a second, redundant button.
 *
 * Extracted rather than inlined because `Game` sits on ESLint's complexity ceiling of 15 —
 * same reason `shouldShowYearInPopup` above is a function.
 */
function isBottomBarShareVisible(
  pendingPopup: GamePopupData | null,
  endStep: EndOfGameStep | null
): boolean {
  return !pendingPopup && endStep === null;
}

/**
 * A card-description popup is open. The tap-a-card hint has been answered by definition, so
 * the hook stops offering it.
 *
 * Extracted rather than inlined at the `useOnboardingHints` call for the same reason as the
 * two helpers above — `Game` sits on ESLint's complexity ceiling of 15.
 */
function isCardPopupOpen(pendingPopup: GamePopupData | null): boolean {
  return pendingPopup?.type === 'description';
}

/**
 * The hand and deck the bottom bar shows. While a single-player placement animates, that is
 * the pair the turn will settle into (`state.settling`), so the next card is dealt, and the
 * deck gives it up, as the placed card lands. The player asked for exactly this: one movement,
 * not a flash, a wait and then a draw.
 *
 * `topHidden` is the old behaviour, kept for when there is nothing to show ahead: multiplayer,
 * which has no preview, and a placement that empties the hand. There the top card is still the
 * one just played, so it stays hidden until the turn commits.
 *
 * A function for the same reason as the helpers above: `Game` sits on the complexity ceiling.
 */
function handOnShow(
  state: WhenGameState,
  currentPlayer: Player
): { player: Player; deck: HistoricalEvent[]; topHidden: boolean } {
  const ahead = state.isAnimating ? state.settling : undefined;
  if (ahead && ahead.player.hand.length > 0) {
    return { player: ahead.player, deck: ahead.deck, topHidden: false };
  }
  return { player: currentPlayer, deck: state.deck, topHidden: state.isAnimating };
}

interface GameProps {
  state: WhenGameState;
  onPlacement: (index: number) => PlacementResult | null;
  onCycleHand: () => void;
  onPass: () => void;
  pendingPopup: GamePopupData | null;
  showDescriptionPopup: (event: HistoricalEvent) => void;
  showGameOverPopup: () => void;
  dismissPopup: () => void;
  onRestart: () => void;
  onNewGame: () => void;
  newlyUnlockedAchievements: string[];
  gameMilestones: GameMilestone[];
  allEvents: HistoricalEvent[];
}

/**
 * The board steps back while the game-over popup is up: its cards have travelled into the
 * popup's gallery, so the rows behind the scrim would show every card twice. It returns when
 * the popup closes. The classes are in index.css; `GameOverGallery` owns the travel.
 *
 * A function for the same reason as the helpers above: `Game` sits on the complexity ceiling.
 */
function boardAreaClass(pendingPopup: GamePopupData | null): string {
  const away = pendingPopup?.type === 'gameOver';
  return `flex-1 overflow-hidden relative ${away ? 'board-away' : 'board-back'}`;
}

const Game: React.FC<GameProps> = ({
  state,
  onPlacement,
  onCycleHand,
  onPass,
  pendingPopup,
  showDescriptionPopup,
  showGameOverPopup,
  dismissPopup,
  onRestart,
  onNewGame,
  newlyUnlockedAchievements,
  gameMilestones,
  allEvents,
}) => {
  const [showConfetti, setShowConfetti] = useState(false);
  const [newEventName, setNewEventName] = useState<string | undefined>(undefined);
  const [showToast, setShowToast] = useState(false);
  const [showHomeConfirm, setShowHomeConfirm] = useState(false);
  const [gameOverPopupShown, setGameOverPopupShown] = useState(false);
  const [showStatsPopup, setShowStatsPopup] = useState(false);
  // Full-screen edge-in colour pulse shown on each placement. `key` remounts
  // the overlay so the animation retriggers on rapid back-to-back placements.
  const [vignette, setVignette] = useState<{ color: string; key: number } | null>(null);

  // Catalogue keyed by name so unlocked badges can resolve their art (reuses loaded events).
  const eventsByName = useMemo(() => buildEventsByName(allEvents), [allEvents]);

  // Resolve the unlocked ids to badge defs (skip any id without a card).
  const unlockedDefs = useMemo(
    () =>
      newlyUnlockedAchievements
        .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
        .filter((def): def is (typeof ACHIEVEMENTS)[number] => def !== undefined),
    [newlyUnlockedAchievements]
  );

  // Warm the badge-art cache at game over (when unlockedDefs lands), so by the time the
  // unlock modal opens — after the game-over popup is dismissed — the images are ready.
  // Detail variant matches what AchievementCard renders, so the URL is a cache hit.
  useEffect(() => {
    preloadEventImages(
      unlockedDefs.map((def) => eventsByName.get(def.eventName)),
      ['detail']
    );
  }, [unlockedDefs, eventsByName]);

  // The daily leaderboard, owned here because three screens want it: the game-over popup shows
  // the board and the submit form, the popup's dismiss gate depends on whether the score is on
  // it, and the share step prints the rank. One instance, read directly, rather than owned by
  // LeaderboardSubmit and reported upward through callbacks that could fall out of sync.
  // A board being re-read has nothing to submit: its score is already on the board (or was
  // declined), so no result means `useDailyLeaderboard` stays idle.
  const dailyResult = useMemo(() => (state.isReview ? null : buildDailyResult(state)), [state]);
  const leaderboard = useDailyLeaderboard(dailyResult);

  // The end-of-game screens after the game-over popup, in order: milestones (if any),
  // achievements (if any), then always the share. See the hook for why the game-over popup
  // itself stays outside the queue.
  const { step: endStep, advance: advanceEndStep } = useEndOfGameSequence({
    popupType: pendingPopup?.type,
    phase: state.phase,
    hasMilestones: gameMilestones.length > 0,
    hasAchievements: unlockedDefs.length > 0,
  });

  // Game feel hooks
  const { shakeClassName, triggerShake } = useScreenShake();
  const { haptics, vibrate } = useHaptics();

  // Prefetch leaderboard for daily mode

  // Track previous placement result to detect changes
  const prevPlacementRef = useRef(state.lastPlacementResult);

  // Capture streak feedback config at time of placement for confetti/haptics
  const streakFeedbackRef = useRef(getStreakFeedback(0));

  const currentPlayer = state.players[state.currentPlayerIndex];
  const activeCard = currentPlayer?.hand[0] || null;

  // Theme name for the pill in `GameHud`: the deck an Archive replay is of, or the theme of the day
  // being played (today's daily, or a past day from the Archive calendar).
  const dailyThemeDisplay = useMemo(
    () => getThemeNameForConfig(state.lastConfig),
    [state.lastConfig]
  );

  const { setNodeRef: setBottomBarRef } = useDroppable({ id: 'bottom-bar-zone' });

  const pointerSensor = useSensor(JsonCvPointerSensor, {
    activationConstraint: { distance: 8 },
  });

  const touchSensor = useSensor(JsonCvTouchSensor, {
    activationConstraint: { delay: 100, tolerance: 8 },
  });

  const sensors = useSensors(pointerSensor, touchSensor);

  const {
    state: dragState,
    handlers: dragHandlers,
    droppedOnTimelineRef,
    draggedCardRef,
    carry,
  } = useDragAndDrop({
    activeCard,
    onPlacement,
    isAnimating: state.isAnimating,
    haptics,
  });

  // The curated theme's intro, opened as play begins on the first game of a theme.
  const themeIntro = useThemeIntro(state);

  // The one-shot hints: the idle drag nudge, then one strip per placement walking the ladder
  // wrong / correct -> tap a card -> the counter -> swap -> pass. All the conditions live in the
  // hook; this component only mounts the strip and passes the glow target its key.
  const hints = useOnboardingHints({
    phase: state.phase,
    isAnimating: state.isAnimating,
    isDragging: dragState.isDragging,
    lastPlacementResult: state.lastPlacementResult,
    handLength: currentPlayer?.hand.length ?? 0,
    deckLength: state.deck.length,
    timelineLength: state.timeline.length,
    activeCardName: activeCard?.name,
    passesLeft: passesLeft(currentPlayer),
    passedCount: passedCount(state),
    isMultiplayer: state.players.length > 1,
    statsOpen: showStatsPopup,
    cardOpen: isCardPopupOpen(pendingPopup),
    introOpen: themeIntro.open,
  });

  useEffect(() => {
    const placement = state.lastPlacementResult;
    if (placement && placement !== prevPlacementRef.current) {
      // Whole-screen edge-in pulse: red on a miss, streak colour on a hit, the secondary
      // accent when a window is what carried it.
      const closeEnough = placement.closeEnough === true;
      const color = getVignetteColor(placement.success, state.currentStreak, closeEnough);
      setVignette({ color, key: Date.now() });
      setTimeout(() => setVignette(null), 900); // matches --anim-vignette-dur
      if (placement.success) {
        // Capture streak feedback for this placement
        streakFeedbackRef.current = getStreakFeedback(state.currentStreak);
        // The one-shot hint teaches close-enough once; this is what keeps it legible every
        // time after that. Confetti is withheld rather than reduced — a smaller burst reads
        // as a rendering glitch, its absence reads as a different outcome. The haptic drops
        // to a single tick for the same reason.
        setShowConfetti(!closeEnough);
        setTimeout(() => setShowConfetti(false), 2000);
        vibrate(closeEnough ? CLOSE_ENOUGH_HAPTIC : streakFeedbackRef.current.hapticPattern);
      } else {
        triggerShake('medium');
        haptics.error();
      }
      setNewEventName(placement.event.name);
      setTimeout(() => setNewEventName(undefined), 1000);
    }
    prevPlacementRef.current = state.lastPlacementResult;
  }, [state.lastPlacementResult, state.currentStreak, haptics, vibrate, triggerShake]);

  // Show game over popup when game ends. A review opens straight onto the board: the summary
  // has been seen, and never showing the popup is also what keeps `useEndOfGameSequence`
  // dormant, since that queue arms on the popup closing.
  useEffect(() => {
    if (state.phase === 'gameOver' && !state.isReview && !gameOverPopupShown) {
      setGameOverPopupShown(true);
      showGameOverPopup();
    }
    // Reset when starting a new game. The end-of-game sequence resets itself on the same
    // phase change.
    if (state.phase === 'playing') {
      setGameOverPopupShown(false);
    }
  }, [state.phase, state.isReview, gameOverPopupShown, showGameOverPopup]);

  // Warm the daily board while the player is still playing. `useDailyLeaderboard` above only
  // starts fetching once the game is over and there is a result to submit; this makes sure the
  // slow part is already done by then — the serverless function is warm and the date's bots have
  // been lazily generated.
  //
  // So it only needs to touch the endpoint, not download the board. Sending no deviceId and
  // `limit=1` takes the cheap path in api/leaderboard/[date].ts, which otherwise reads the
  // whole sorted set to locate the caller.
  useEffect(() => {
    if (state.gameMode === 'daily' && !state.isReview) {
      warmLeaderboard(getLocalDateString());
    }
  }, [state.gameMode, state.isReview]);

  const shown = handOnShow(state, currentPlayer);

  const handleActiveCardTap = () => {
    if (activeCard) showDescriptionPopup(activeCard);
  };

  const showYearInPopup = shouldShowYearInPopup(pendingPopup, state);
  // Tombstoned (failed) events get the muted/greyscale popup treatment
  const isTombstonePopup =
    pendingPopup?.type === 'description' &&
    state.failedPlacements.some((f) => f.event.name === pendingPopup.event?.name);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={dragHandlers.handleDragStart}
        onDragMove={dragHandlers.handleDragMove}
        onDragOver={dragHandlers.handleDragOver}
        onDragEnd={dragHandlers.handleDragEnd}
        onDragCancel={dragHandlers.handleDragCancel}
        autoScroll={false}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      >
        {/* `overflow: clip`, not `hidden`, wherever it exists: a hidden box can still be scrolled
            by script, and dnd-kit does exactly that when a drop ends with the draggable off
            screen (`scrollIntoViewIfNeeded`), which is where a drawn card starts its rise. The
            whole game jumped up 200px and slid back on every correct placement. */}
        <div
          className={`h-dvh min-h-screen-safe flex flex-col bg-bg overflow-hidden supports-[overflow:clip]:overflow-clip pt-safe transition-colors ${shakeClassName}`}
        >
          {showConfetti && (
            <div className="fixed top-1/4 left-1/2 -translate-x-1/2 z-50">
              <ConfettiExplosion
                force={streakFeedbackRef.current.confettiForce}
                duration={streakFeedbackRef.current.confettiDuration}
                particleCount={streakFeedbackRef.current.confettiParticles}
                width={streakFeedbackRef.current.confettiWidth}
              />
            </div>
          )}

          {/* Main Timeline Area - takes remaining space */}
          <div className={boardAreaClass(pendingPopup)}>
            <GameHud
              // "Leave game?" is the wrong question for a finished board
              // being re-read, so a review leaves straight away.
              onHome={() => (state.isReview ? onNewGame() : setShowHomeConfirm(true))}
              theme={dailyThemeDisplay}
              counters={
                <GameCounters
                  hidden={state.phase === 'gameOver'}
                  players={state.players}
                  currentPlayerIndex={state.currentPlayerIndex}
                  timelineLength={state.timeline.length}
                  currentStreak={state.currentStreak}
                  onStatsClick={() => setShowStatsPopup(true)}
                  nudge={hints.active}
                />
              }
            />
            <Timeline
              events={state.timeline}
              onEventTap={showDescriptionPopup}
              failedPlacements={state.failedPlacements}
              newEventName={newEventName}
              isDragging={dragState.isDragging}
              insertionIndex={dragState.insertionIndex}
              draggedCard={activeCard}
              isOverTimeline={dragState.isOverTimeline}
              lastPlacementResult={state.lastPlacementResult}
              animationPhase={state.animationPhase}
              currentStreak={state.currentStreak}
              enableCentering={true}
            />
            <DragPositionStrip isDragging={dragState.isDragging} zone={dragState.scrollZone} />
            <HintStrip
              placement="floating"
              text={hintText(hints.active)}
              onDismiss={hints.dismiss}
            />
          </div>

          {/* Bottom bar: the hand while playing, the result buttons at game over. */}
          <HandBar phase={state.phase} isOverHand={dragState.isOverHand} barRef={setBottomBarRef}>
            {state.phase === 'gameOver' ? (
              /* Game Over: Full-width horizontal buttons */
              <GameOverControls
                state={state}
                onRestart={onRestart}
                onNewGame={onNewGame}
                onShowToast={() => setShowToast(true)}
                // While the game-over popup is up it owns the share, positioned after the
                // leaderboard so the sequence reads score -> submit -> rank -> share. Showing
                // this one too puts two identical Share buttons on screen at once. It returns
                // when the popup is dismissed, which is the case it exists for.
                showShare={isBottomBarShareVisible(pendingPopup, endStep)}
              />
            ) : (
              <div className="hand-grid">
                {/* Pass, the hand card in the middle of the screen, and Cycle */}
                {activeCard && (
                  <ActiveCardDisplay
                    activeCard={shown.player.hand[0]}
                    currentPlayer={shown.player}
                    isAnimating={state.isAnimating}
                    topHidden={shown.topHidden}
                    onCycleHand={onCycleHand}
                    onPass={onPass}
                    deckLength={shown.deck.length}
                    onCardTap={handleActiveCardTap}
                    nudge={hints.active}
                  />
                )}
              </div>
            )}
          </HandBar>

          {createPortal(
            <DragOverlay dropAnimation={dropAnimationFor(droppedOnTimelineRef.current)}>
              {draggedCardRef.current ? (
                <HandDragOverlay event={draggedCardRef.current} carry={carry} />
              ) : null}
            </DragOverlay>,
            document.body
          )}

          <GamePopup
            type={pendingPopup?.type ?? 'correct'}
            event={pendingPopup?.event ?? null}
            onDismiss={dismissPopup}
            nextPlayer={pendingPopup?.nextPlayer}
            showYear={showYearInPopup}
            gameState={pendingPopup?.gameState}
            closeEnough={pendingPopup?.closeEnough}
            tombstone={isTombstonePopup}
            dailyResult={dailyResult}
            leaderboard={leaderboard}
          />

          <ThemeIntroPopup intro={themeIntro} />

          <StatsPopup
            isOpen={showStatsPopup}
            cardsInHand={currentPlayer?.hand.length ?? 0}
            cardsInDeck={state.deck.length}
            timelineLength={state.timeline.length}
            currentStreak={state.currentStreak}
            onDismiss={() => setShowStatsPopup(false)}
          />

          <Toast
            message="Copied to clipboard!"
            isVisible={showToast}
            onClose={() => setShowToast(false)}
          />

          <HomeConfirmModal
            open={showHomeConfirm}
            onClose={() => setShowHomeConfirm(false)}
            onConfirm={onNewGame}
            state={state}
          />

          {/* The end-of-game sequence. Each step dismisses to the next; the share always
              ends it, so the finale is the same screen whether or not this game unlocked
              anything. No step chains into another by hand — the queue owns the order. */}
          <MilestonePopup
            open={endStep === 'milestones'}
            milestones={gameMilestones}
            onDismiss={advanceEndStep}
          />

          <AchievementUnlock
            open={endStep === 'achievements'}
            achievements={unlockedDefs}
            eventsByName={eventsByName}
            onDismiss={advanceEndStep}
          />

          <ShareStepPopup
            open={endStep === 'share'}
            gameState={state}
            leaderboardRank={leaderboard.rank}
            onDismiss={advanceEndStep}
          />
        </div>
      </DndContext>

      {/* Whole-screen placement feedback: colour blooms in from the edges and
          fades toward the centre. Sits outside the shake container so it stays
          stationary while the board shakes on a miss. */}
      {vignette && (
        <div
          key={vignette.key}
          aria-hidden="true"
          className="vignette-overlay animate-vignette pointer-events-none fixed inset-0 z-[45]"
          style={{ '--vignette-color': vignette.color } as CSSProperties}
        />
      )}
    </motion.div>
  );
};

export default Game;
