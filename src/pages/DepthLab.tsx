import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Layers, X } from 'lucide-react';
import Game from '../components/Game';
import { DepthTuningContext } from '../components/depthTuning';
import { useTheme } from '../hooks/useTheme';
import { useWhenGame } from '../hooks/useWhenGame';
import { ALL_CATEGORIES, type GameConfig } from '../types';
import { ALL_ERAS } from '../utils/eras';
import { sortByYear } from '../utils/gameLogic';
import DepthControls from './depthLab/DepthControls';
import { carryTuning, readDepth } from './depthLab/params';
import { supportsViewTimeline, useArtParallaxFallback } from './depthLab/useArtParallaxFallback';
import { useBoardMoving, useDepthRoot } from './depthLab/useDepthRoot';
import './depthLab/depth.css';

/**
 * Dev-only rig (route: /depth-lab) for trying ways of giving the board and the hand some depth:
 * the board as a surface further away, the hand nearer, a placement as a card set down from one
 * onto the other.
 *
 * It hosts a REAL game (`useWhenGame` + `Game`, as `App` does), because the thing being judged
 * is the placement, and neither /timeline-lab (a faked drag) nor /anim-jig (no marker) can
 * commit a drop. The only liberty it takes is to seat some cards before the first turn, so there
 * is a board to look at: the deck's opening cards are moved onto the timeline through
 * `enterReview`, which is a plain `setState`.
 *
 * The techniques are CSS scoped under `data-depth-*` attributes on <html> (depthLab/depth.css)
 * plus `DepthTuningContext` for the carried card. With every technique off this is the game,
 * unchanged. The URL params are listed in depthLab/params.ts.
 *
 * Unlike the other lab rigs it has a vercel.json rewrite, so a preview deployment opens it on a
 * phone: whether an effect is comfortable can only be judged in the hand.
 */

const config = (deal: number): GameConfig => ({
  mode: 'suddenDeath',
  selectedDifficulties: ['easy', 'medium'],
  selectedCategories: ALL_CATEGORIES,
  selectedEras: ALL_ERAS,
  // Seeded, so a setting can be compared on the same board; "Deal again" moves to the next.
  challengeSeed: `depth-lab-${deal}`,
});

/**
 * The game, dealt and re-dealt by the rig. `ready` is false until the board has been seated,
 * so `Game` never mounts on the one-card board a deal starts with.
 */
function useRigGame(seated: number) {
  const game = useWhenGame();
  const { state, gameKey, startGame, enterReview } = game;
  const [deal, setDeal] = useState(1);
  const [dealt, setDealt] = useState<string | null>(null);
  const [seatedKey, setSeatedKey] = useState<number | null>(null);

  const loaded = state.phase !== 'loading' && game.allEvents.length > 0;
  const wanted = `${deal}:${seated}`;
  useEffect(() => {
    if (!loaded || dealt === wanted) return;
    setDealt(wanted);
    startGame(config(deal), { skipIntro: true });
  }, [loaded, dealt, wanted, deal, startGame]);

  useEffect(() => {
    if (state.phase !== 'playing' || seatedKey === gameKey || state.turnNumber !== 1) return;
    const extra = state.deck.slice(0, seated - 1);
    enterReview({
      ...state,
      timeline: sortByYear([...state.timeline, ...extra]),
      deck: state.deck.slice(extra.length),
    });
    setSeatedKey(gameKey);
  }, [state, gameKey, seatedKey, seated, enterReview]);

  // A deal puts its first card in the middle of the screen, which suits a board of one. Seated,
  // the board opens on its middle row instead, by the attribute the drag code measures.
  const ready = seatedKey === gameKey && dealt === wanted;
  useEffect(() => {
    if (!ready) return undefined;
    const timer = window.setTimeout(() => {
      const rows = document.querySelectorAll('[data-timeline-index]');
      rows
        .item(Math.floor(rows.length / 2))
        ?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [ready, gameKey]);

  const dealAgain = useCallback(() => setDeal((d) => d + 1), []);
  return { game, ready, dealAgain };
}

const DepthLab: React.FC = () => {
  const { isDark, toggleTheme } = useTheme();
  const [params, setParams] = useSearchParams();
  const [sheetOpen, setSheetOpen] = useState(false);
  const settings = useMemo(() => readDepth(params), [params]);
  const { game, ready, dealAgain } = useRigGame(settings.seated);

  useDepthRoot(settings);
  useBoardMoving(settings.on.has('lean') && settings.flat);
  useArtParallaxFallback(settings.on.has('art'), settings.art, settings.artScripted);
  const carry = useMemo(() => carryTuning(settings), [settings]);

  useEffect(() => {
    if (settings.theme !== null && (settings.theme === 'dark') !== isDark) toggleTheme();
  }, [settings.theme, isDark, toggleTheme]);

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => next.set(k, v));
    setParams(next, { replace: true });
  };

  const controls = (
    <DepthControls
      settings={settings}
      isDark={isDark}
      nativeArt={!settings.artScripted && supportsViewTimeline()}
      onChange={update}
      onDeal={dealAgain}
    />
  );

  return (
    <div className="flex h-screen-safe overflow-hidden bg-bg">
      <div
        className={`h-full min-h-0 w-full shrink-0 overflow-hidden ${
          settings.bare ? '' : 'md:w-[402px] md:border-r md:border-border'
        }`}
      >
        {ready ? (
          <DepthTuningContext.Provider value={carry}>
            <Game
              key={`game-${game.gameKey}`}
              state={game.state}
              onPlacement={game.placeCard}
              onCycleHand={game.cycleHand}
              onPass={game.passCard}
              pendingPopup={game.pendingPopup}
              showDescriptionPopup={game.showDescriptionPopup}
              showGameOverPopup={game.showGameOverPopup}
              dismissPopup={game.dismissPopup}
              onRestart={dealAgain}
              onNewGame={dealAgain}
              newlyUnlockedAchievements={game.newlyUnlockedAchievements}
              gameMilestones={game.gameMilestones}
              allEvents={game.allEvents}
            />
          </DepthTuningContext.Provider>
        ) : (
          <div className="flex h-full items-center justify-center font-body text-text-muted">
            Dealing…
          </div>
        )}
      </div>

      {!settings.bare && (
        <>
          <aside className="hidden flex-1 overflow-y-auto p-4 md:block">{controls}</aside>

          {/* On a phone the game has the whole screen, and the panel is a sheet over the hand. */}
          <button
            onClick={() => setSheetOpen(true)}
            aria-label="Depth settings"
            className="fixed right-2 top-1/3 z-[60] flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-text shadow-sm active:scale-95 md:hidden"
          >
            <Layers className="h-5 w-5" />
          </button>
          {sheetOpen && (
            <div className="fixed inset-x-0 bottom-0 z-[70] max-h-[55dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-bg px-4 pb-safe shadow-sm md:hidden">
              <div className="sticky top-0 z-10 -mx-4 flex justify-center bg-bg">
                <button
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close depth settings"
                  className="flex h-11 w-full items-center justify-center text-text-muted active:scale-95"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="pb-4">{controls}</div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default DepthLab;
