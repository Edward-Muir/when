import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Game from '../components/Game';
import { useWhenGame } from '../hooks/useWhenGame';
import type { HistoricalEvent, WhenGameState } from '../types';
import { buildBoard, drawOrder, MAX_BOARD } from './timelineLab/board';

/**
 * TEMPORARY (route: /scroll-lab): the real game opened on a board already 20 cards long, to try
 * the ways of scrolling under a carried card (`DragScrollPicker`). A real game needs about seven
 * right answers before the board is taller than the screen. `?n=1..30` sets the length.
 */
const HAND_SIZE = 5;

function labState(all: HistoricalEvent[], count: number): WhenGameState {
  const draw = drawOrder(all);
  const { events } = buildBoard(draw, count);
  const onBoard = new Set(events.map((e) => e.name));
  const rest = [...draw, ...all].filter((e) => !onBoard.has(e.name));
  return {
    phase: 'playing',
    gameMode: 'suddenDeath',
    timeline: events,
    seedEventName: events[0]?.name,
    deck: rest.slice(HAND_SIZE, HAND_SIZE + 60),
    placementHistory: [],
    failedPlacements: [],
    passedCards: [],
    lastPlacementResult: null,
    isAnimating: false,
    animationPhase: null,
    lastConfig: null,
    players: [
      {
        id: 0,
        name: 'You',
        hand: rest.slice(0, HAND_SIZE),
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
    // Nothing played here is a real game: keep it out of the stats.
    isReview: true,
  };
}

const ScrollLab: React.FC = () => {
  const game = useWhenGame();
  const navigate = useNavigate();
  const { allEvents, enterReview, state } = game;
  const dealt = useRef(false);

  useEffect(() => {
    // `modeSelect` is the hook saying it has finished loading, and that it will not reset us.
    if (dealt.current || allEvents.length === 0 || state.phase !== 'modeSelect') return;
    dealt.current = true;
    const n = Number(new URLSearchParams(window.location.search).get('n')) || 20;
    enterReview(labState(allEvents, Math.min(MAX_BOARD, Math.max(1, n))));
  }, [allEvents, enterReview, state.phase]);

  if (state.phase !== 'playing' && state.phase !== 'gameOver') {
    return (
      <div className="flex h-dvh items-center justify-center bg-bg font-body text-text-muted">
        Loading events…
      </div>
    );
  }

  return (
    <Game
      state={state}
      onPlacement={game.placeCard}
      onCycleHand={game.cycleHand}
      onPass={game.passCard}
      pendingPopup={game.pendingPopup}
      showDescriptionPopup={game.showDescriptionPopup}
      showGameOverPopup={game.showGameOverPopup}
      dismissPopup={game.dismissPopup}
      onRestart={() => enterReview(labState(allEvents, 20))}
      onNewGame={() => navigate('/')}
      newlyUnlockedAchievements={[]}
      gameMilestones={[]}
      allEvents={allEvents}
    />
  );
};

export default ScrollLab;
