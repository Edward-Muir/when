import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import PlayerInfo, { GameCounters } from './PlayerInfo';
import { HistoricalEvent, Player } from '../types';

// jsdom has no matchMedia; framer's useReducedMotion reads it.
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

const card = (i: number): HistoricalEvent => ({
  name: `event-${i}`,
  friendly_name: `Event ${i}`,
  year: 1900 + i,
  category: 'science',
  description: 'A thing that happened',
  difficulty: 'medium',
  image_url: `https://res.cloudinary.com/dscb8inz1/image/upload/v1/events/event-${i}.png`,
});

const playerWithHand = (size: number): Player => ({
  id: 0,
  name: 'Player 1',
  hand: Array.from({ length: size }, (_, i) => card(i)),
  hasWon: false,
  placementHistory: [],
});

const renderCounters = (props: Partial<React.ComponentProps<typeof GameCounters>> = {}) =>
  render(<GameCounters timelineLength={99} currentStreak={42} {...props} />);

describe('the game counters', () => {
  it('show the timeline length and the streak on one line', () => {
    renderCounters();
    const row = screen.getByRole('button');
    expect(within(row).getByTestId('timeline-counter')).toHaveTextContent('99');
    expect(within(row).getByTestId('streak-counter')).toHaveTextContent('42');
    expect(row).toHaveClass('flex', 'items-center');
    expect(row).not.toHaveClass('flex-col');
  });

  // It was hidden at zero once; a counter that comes and goes moves the row about.
  it('show the streak from the start, at zero', () => {
    renderCounters({ currentStreak: 0 });
    expect(screen.getByTestId('streak-counter')).toHaveTextContent('0');
    expect(screen.getByTestId('timeline-counter')).toBeInTheDocument();
  });

  it('show the streak as it grows', () => {
    renderCounters({ currentStreak: 1 });
    expect(screen.getByTestId('streak-counter')).toHaveTextContent('1');
  });

  it('open the stats, and say what they hold to a screen reader', () => {
    const onStatsClick = jest.fn();
    renderCounters({ onStatsClick });
    fireEvent.click(
      screen.getByRole('button', { name: 'Game stats: 99 in the timeline, streak 42' })
    );
    expect(onStatsClick).toHaveBeenCalledTimes(1);
  });

  it('glow for the stats hint', () => {
    renderCounters({ nudge: 'stats' });
    expect(screen.getByRole('button')).toHaveClass('animate-hint-glow', 'bg-border');
  });

  // They sit in the HUD, which ignores the pointer everywhere else.
  it('take the pointer themselves', () => {
    renderCounters();
    expect(screen.getByRole('button')).toHaveClass('pointer-events-auto');
  });

  it('render nothing at game over', () => {
    const { container } = renderCounters({ hidden: true });
    expect(container).toBeEmptyDOMElement();
  });

  it('give way to the name of whoever’s turn it is in multiplayer', () => {
    const second = { ...playerWithHand(5), id: 1, name: 'Player 2' };
    renderCounters({ players: [playerWithHand(5), second], currentPlayerIndex: 1 });
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByTestId('turn-name')).toHaveTextContent('Player 2');
  });

  it('name nobody in a single-player game', () => {
    renderCounters({ players: [playerWithHand(5)], currentPlayerIndex: 0 });
    expect(screen.queryByTestId('turn-name')).toBeNull();
    expect(screen.getByRole('button')).toBeInTheDocument();
  });
});

// The fan is still drawn by the players list (the default export), one small icon a player.
describe('the hand fan icon', () => {
  const renderList = (size: number) =>
    render(
      <PlayerInfo
        players={[playerWithHand(size)]}
        currentPlayerIndex={0}
        turnNumber={1}
        roundNumber={1}
      />
    );
  const fannedCards = () => screen.getAllByTestId('hand-card');

  it.each([1, 2, 3, 4, 5])('draws one card per card in hand (%i)', (size) => {
    renderList(size);
    expect(fannedCards()).toHaveLength(size);
    expect(screen.getByText(String(size))).toBeInTheDocument();
  });

  it('caps the fan at five cards but still shows the true count', () => {
    renderList(7);
    expect(fannedCards()).toHaveLength(5);
    expect(screen.getByText('7')).toBeInTheDocument();
  });

  it('draws no cards when the hand empties', () => {
    renderList(0);
    // queryAllByTestId, not the getAllByTestId helper: that one throws on zero matches.
    expect(screen.queryAllByTestId('hand-card')).toHaveLength(0);
  });

  it('keeps the whole fan inside the 24x24 viewBox', () => {
    renderList(5);
    const halfStroke = 0.75;

    fannedCards().forEach((rect) => {
      const x = Number(rect.getAttribute('x'));
      const angle =
        (Math.abs(Number(/rotate\((-?[\d.]+)/.exec(rect.getAttribute('transform')!)![1])) *
          Math.PI) /
        180;
      // Half-extents of a 12x16 rect rotated about its own centre.
      const halfWidth = 6 * Math.cos(angle) + 8 * Math.sin(angle) + halfStroke;
      const halfHeight = 8 * Math.cos(angle) + 6 * Math.sin(angle) + halfStroke;

      expect(x + 6 - halfWidth).toBeGreaterThanOrEqual(0);
      expect(x + 6 + halfWidth).toBeLessThanOrEqual(24);
      expect(12 - halfHeight).toBeGreaterThanOrEqual(0);
      expect(12 + halfHeight).toBeLessThanOrEqual(24);
    });
  });
});
