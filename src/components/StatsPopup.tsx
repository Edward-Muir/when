import React from 'react';
import { Ruler, Zap, Layers, SquareStack } from 'lucide-react';
import Modal from './ui/Modal';

/** The deck's count stops here: an ordinary day's deck is thousands of cards deep. */
export const DECK_COUNT_CAP = 30;

/** The cards left to draw, as shown: the true count up to the cap, then "30+". */
export function deckCountLabel(count: number): string {
  return count > DECK_COUNT_CAP ? `${DECK_COUNT_CAP}+` : String(Math.max(0, count));
}

interface StatsPopupProps {
  isOpen: boolean;
  cardsInHand: number;
  /**
   * Cards left to draw. This popup is the only place the number is shown: it was on a deck
   * pile beside the hand for two days, and the maintainer took the pile off the screen.
   */
  cardsInDeck: number;
  timelineLength: number;
  currentStreak: number;
  onDismiss: () => void;
}

const StatsPopup: React.FC<StatsPopupProps> = ({
  isOpen,
  cardsInHand,
  cardsInDeck,
  timelineLength,
  currentStreak,
  onDismiss,
}) => {
  return (
    <Modal open={isOpen} onDismiss={onDismiss} header="Timeline Stats">
      {/* Stats content */}
      <div className="px-4 py-4 space-y-4">
        {/* Cards in hand */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-bg flex items-center justify-center">
            <Layers className="w-5 h-5 text-text-muted" />
          </div>
          <div className="flex-1">
            <div className="text-2xl font-bold font-mono text-text">{cardsInHand}</div>
            <div className="text-sm text-text-muted font-body">Cards remaining in hand</div>
          </div>
        </div>

        {/* Cards left to draw */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-bg flex items-center justify-center">
            <SquareStack className="w-5 h-5 text-text-muted" />
          </div>
          <div className="flex-1">
            <div data-testid="deck-count" className="text-2xl font-bold font-mono text-text">
              {deckCountLabel(cardsInDeck)}
            </div>
            <div className="text-sm text-text-muted font-body">Cards left in the deck</div>
          </div>
        </div>

        {/* Current timeline length */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-bg flex items-center justify-center">
            <Ruler className="w-5 h-5 text-text-muted" />
          </div>
          <div className="flex-1">
            <div className="text-2xl font-bold font-mono text-text">{timelineLength}</div>
            <div className="text-sm text-text-muted font-body">Events in your timeline</div>
          </div>
        </div>

        {/* Current streak */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-bg flex items-center justify-center">
            <Zap className="w-5 h-5 text-text-muted" />
          </div>
          <div className="flex-1">
            <div className="text-2xl font-bold font-mono text-text">{currentStreak}</div>
            <div className="text-sm text-text-muted font-body">Current streak</div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default StatsPopup;
