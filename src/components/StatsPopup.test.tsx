import { render, screen } from '@testing-library/react';
import StatsPopup, { deckCountLabel } from './StatsPopup';

// jsdom has no matchMedia; the modal's motion reads it.
beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
      dispatchEvent: jest.fn(),
      onchange: null,
    })),
  });
});

const open = (cardsInDeck: number) =>
  render(
    <StatsPopup
      isOpen
      cardsInHand={5}
      cardsInDeck={cardsInDeck}
      timelineLength={3}
      currentStreak={2}
      onDismiss={() => {}}
    />
  );

// The only place the number is shown: the deck pile that carried it is gone from the bar.
describe('the cards left in the deck', () => {
  it.each([
    [7, '7'],
    [30, '30'],
    [31, '30+'],
    [3000, '30+'],
    [0, '0'],
  ])('show %i as "%s"', (count, text) => {
    open(count);
    expect(screen.getByTestId('deck-count')).toHaveTextContent(text);
    expect(screen.getByText('Cards left in the deck')).toBeInTheDocument();
  });

  it('never show a negative count', () => {
    expect(deckCountLabel(-3)).toBe('0');
  });

  it('sit beside the hand, the timeline and the streak', () => {
    open(7);
    expect(screen.getByText('Cards remaining in hand')).toBeInTheDocument();
    expect(screen.getByText('Events in your timeline')).toBeInTheDocument();
    expect(screen.getByText('Current streak')).toBeInTheDocument();
  });
});
