import React, { useEffect, useRef, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { WhenGameState } from '../../types';
import { shareResults } from '../../utils/share';
import DailyReminderPrompt from '../DailyReminderPrompt';
import NextDailyCountdown from '../NextDailyCountdown';

const COPIED_MS = 2000;

interface GameOverShareProps {
  gameState: WhenGameState;
  /** Null until the board resolves a placing, which for a custom game is never. */
  leaderboardRank?: number | null;
}

/**
 * The foot of the game-over screen: the Share button and, on the Daily, the reasons to come
 * back (the reminder opt-in and the countdown).
 *
 * `GameOverGallery` renders it once there is nothing left to submit, so the button takes the
 * place of the submit form and the message can carry the rank.
 *
 * The popup continues on a tap anywhere, so the button and the prompt stop their own clicks:
 * using them must not also close the popup.
 */
const GameOverShare: React.FC<GameOverShareProps> = ({ gameState, leaderboardRank }) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const didCopy = await shareResults(gameState, {
      leaderboardRank: leaderboardRank ?? undefined,
    });
    if (!didCopy) return;
    setCopied(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), COPIED_MS);
  };

  return (
    <div className="mt-3 text-center">
      {gameState.lastConfig?.challengeCode && (
        <p className="mb-2 text-xs text-text-muted">
          They&apos;ll play with the same cards in the same order.
        </p>
      )}
      {/* The confirmation is the button's own label: this card scrolls, so a toast positioned
          inside it could land off screen. */}
      <button
        type="button"
        onClick={handleShare}
        className="w-full min-h-[44px] px-4 rounded-lg bg-accent-secondary text-white font-semibold flex items-center justify-center gap-2 transition-all hover:opacity-90 active:scale-95"
      >
        {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
        <span aria-live="polite">{copied ? 'Copied to clipboard!' : 'Share'}</span>
      </button>

      {gameState.gameMode === 'daily' && (
        <>
          <div className="text-left" onClick={(e) => e.stopPropagation()}>
            <DailyReminderPrompt />
          </div>
          <p className="mt-3">
            <NextDailyCountdown />
          </p>
        </>
      )}
    </div>
  );
};

export default GameOverShare;
