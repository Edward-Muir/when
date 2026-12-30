import { useCallback, useEffect, useRef, useState } from 'react';
import { GamePhase, GamePopupType } from '../types';

/**
 * The screens that may follow the game-over popup, in the order they are shown. Each appears
 * only when the game earned it, so most games have none and end on the popup itself, which
 * carries the score, the leaderboard and the share (`GameOverGallery`).
 */
export type EndOfGameStep = 'milestones' | 'achievements';

interface EndOfGameSequence {
  /** The screen to show now, or null when the sequence has finished (or not started). */
  step: EndOfGameStep | null;
  /** Move to the next screen. Each step's own dismissal calls this. */
  advance: () => void;
}

interface Options {
  /** `pendingPopup?.type` — the sequence starts when this goes from 'gameOver' to undefined. */
  popupType: GamePopupType | undefined;
  phase: GamePhase;
  hasMilestones: boolean;
  hasAchievements: boolean;
}

/**
 * The end-of-game screen queue: the screens that follow the game-over popup, run in order
 * from one explicit queue rather than hand-wired from screen to screen.
 *
 * **The game-over popup itself is not in the queue**, and that is on purpose. It lives on
 * `pendingPopup` in `useWhenGame`, and its dismissal is gated by `gameOverDismiss` in
 * `GamePopup.tsx`: while a leaderboard submission is pending and possible the popup is
 * `'locked'`, so the daily cannot get past it without submitting; if the board is unreachable
 * the backdrop dismisses it; with nothing to submit any tap advances. Folding it in would mean
 * re-implementing that gate for no gain. So the flow is unified from the game-over popup
 * *onward* — this hook starts where that popup ends.
 */
export function useEndOfGameSequence({
  popupType,
  phase,
  hasMilestones,
  hasAchievements,
}: Options): EndOfGameSequence {
  const [queue, setQueue] = useState<EndOfGameStep[]>([]);
  const prevPopupTypeRef = useRef(popupType);
  // The transition fires on every render where the popup just closed; this keeps the sequence
  // to once per game, so re-opening a popup later cannot replay it.
  const consumedRef = useRef(false);

  useEffect(() => {
    if (phase === 'playing') {
      consumedRef.current = false;
      setQueue([]);
    }
  }, [phase]);

  useEffect(() => {
    const wasGameOver = prevPopupTypeRef.current === 'gameOver';
    prevPopupTypeRef.current = popupType;
    if (!wasGameOver || popupType || consumedRef.current) return;
    consumedRef.current = true;
    setQueue([
      ...(hasMilestones ? (['milestones'] as const) : []),
      ...(hasAchievements ? (['achievements'] as const) : []),
    ]);
  }, [popupType, hasMilestones, hasAchievements]);

  const advance = useCallback(() => setQueue((rest) => rest.slice(1)), []);

  return { step: queue[0] ?? null, advance };
}
