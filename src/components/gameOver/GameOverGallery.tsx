import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { animate, useIsPresent } from 'framer-motion';
import { Trophy } from 'lucide-react';
import { Player, WhenGameState } from '../../types';
import { DailyResult } from '../../utils/playerStorage';
import { DailyLeaderboard } from '../../hooks/useDailyLeaderboard';
import { useGalleryTravel } from '../../hooks/useGalleryTravel';
import { buildTimelineRows } from '../../utils/timelineRows';
import { galleryColumns, GalleryFit } from '../../utils/galleryLayout';
import { formatTimelineSpan, getTimelineSpan } from '../../utils/timelineSpan';
import { GAME_OVER_TITLE, getGameOverEyebrow, getGameOverTitle } from '../../utils/gameOverCopy';
import { getThemeOutcome } from '../../utils/themeOutcome';
import { getCuratedThemeIdForConfig } from '../../utils/themeReplay';
import { getImageUrl } from '../../utils/cloudinaryImage';
import { formatEventYear, passedCount } from '../../utils/gameLogic';
import CategoryIcon from '../CategoryIcon';
import LeaderboardSubmit from '../LeaderboardSubmit';
import { ModalDismissMode } from '../ui/Modal';
import GameOverShare from './GameOverShare';
import GalleryFlight, { GalleryTile } from './GalleryFlight';

/** The id `GamePopup` hands to `Modal` as `labelledBy`, so the dialog is named by its title. */
export const GAME_OVER_TITLE_ID = 'game-over-title';

interface GameOverGalleryProps {
  gameState: WhenGameState;
  /** The completed daily, or null when this game has no leaderboard. */
  dailyResult?: DailyResult | null;
  leaderboard?: DailyLeaderboard;
  /** How the popup may be left, decided by `GamePopup`. `locked` holds the share back too. */
  dismiss: ModalDismissMode;
  /**
   * Told true once the popup's own surface should show: partway through the flight, or at
   * once when there is none. Until then `GamePopup` keeps the card bare, so the paintings
   * cross the scrim and the popup forms under them.
   */
  onSurfaceChange?: (visible: boolean) => void;
}

/**
 * The timeline as tiles, in the board's own order.
 *
 * `buildTimelineRows` is what the board renders from, so a tombstone sits here exactly where
 * it sits there: at its true place among the placed cards. Tombstones are never counted; the
 * score comes from `placementHistory`.
 */
function buildTiles(state: WhenGameState): GalleryTile[] {
  // `?? []` because a partial state is legitimately handed to game-over code by tests and by
  // a game that ended before it was dealt (the same allowance `getThemeOutcome` makes).
  return buildTimelineRows(state.timeline ?? [], state.failedPlacements ?? []).map((row) => {
    if (row.kind === 'tombstone') return { event: row.failed.event, kind: 'missed' };
    return { event: row.event, kind: row.event.name === state.seedEventName ? 'seed' : 'placed' };
  });
}

const TileArt: React.FC<{ tile: GalleryTile }> = ({ tile }) => {
  const [failed, setFailed] = useState(false);
  // The `thumbnail` rung, already in the browser's cache from the board. Never `detail`, and
  // never a new size: see docs/cloudinary-cost-controls.md.
  const src = getImageUrl(tile.event.image_url, 'thumbnail');
  if (!src || failed) {
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <CategoryIcon category={tile.event.category} className="text-text-muted w-6 h-6" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt=""
      data-testid="gallery-art"
      decoding="async"
      onError={() => setFailed(true)}
      className={`absolute inset-0 w-full h-full object-cover ${
        tile.kind === 'missed' ? 'grayscale opacity-60' : ''
      }`}
    />
  );
};

function tileLabel(tile: GalleryTile): string {
  const base = `${tile.event.friendly_name}, ${formatEventYear(tile.event)}`;
  if (tile.kind === 'missed') return `${base}, missed`;
  return tile.kind === 'seed' ? `${base}, starting card` : base;
}

/**
 * How tall the Daily's popup is under the grid, with the leaderboard preview and the submit
 * form: the caption, three rows, the portrait and name, the button. Measured at 375 and 402
 * wide; it does not change with the width.
 */
const DAILY_BODY_PX = 384;

/**
 * The room the grid has on the Daily, where Submit to Leaderboard has to stay on screen. Read
 * once when the popup opens; the popup is `Modal`'s `wide` size, capped at 90% of the height.
 */
function dailyFit(): GalleryFit | undefined {
  if (typeof window === 'undefined') return undefined;
  return {
    cardWidth: Math.min(400, window.innerWidth * 0.9),
    maxGridHeight: window.innerHeight * 0.9 - DAILY_BODY_PX,
  };
}

/** Counts up to `target` once `run` turns true; shows `target` until then. */
function useCountUp(target: number, run: boolean): number {
  const [value, setValue] = useState(target);
  useEffect(() => {
    if (!run) return;
    const controls = animate(0, target, {
      duration: 0.5,
      ease: 'easeOut',
      onUpdate: (latest) => setValue(Math.round(latest)),
    });
    return () => controls.stop();
  }, [run, target]);
  return value;
}

const playerStats = (player: Player) => ({
  correct: player.placementHistory.filter(Boolean).length,
  total: player.placementHistory.length,
});

/** Multiplayer: one row per player, the winners marked. */
const PlayerResults: React.FC<{ players: Player[]; winners: Player[] }> = ({
  players,
  winners,
}) => (
  <div className="space-y-2 mt-3">
    {players.map((player) => {
      const stats = playerStats(player);
      const isWinner = winners.some((winner) => winner.id === player.id);
      return (
        <div
          key={player.id}
          className={`flex items-center justify-between px-3 py-2 rounded-lg ${
            isWinner ? 'bg-player-row' : 'bg-bg'
          }`}
        >
          <span className="font-body text-text">
            {player.name}
            {isWinner && <Trophy className="inline-block w-4 h-4 ml-1 text-accent" />}
          </span>
          <span className="font-mono text-text">
            {stats.correct}/{stats.total}
          </span>
        </div>
      );
    })}
  </div>
);

/** The single-player score: the count in the display serif, with the deck size on a theme. */
const Score: React.FC<{ gameState: WhenGameState; countUp: boolean }> = ({
  gameState,
  countUp,
}) => {
  const placed = playerStats(gameState.players[0]).correct;
  const shown = useCountUp(placed, countUp);
  // Every card of a curated deck is either placed, missed, passed or still undealt, and the
  // hand is empty at game over, so this is how many there were to place. The Archive shows the
  // same figure as "High score: N/M".
  const deckSize = getCuratedThemeIdForConfig(gameState.lastConfig)
    ? (gameState.placementHistory?.length ?? 0) +
      (gameState.deck?.length ?? 0) +
      passedCount(gameState)
    : 0;
  const unit = `${placed === 1 ? 'event' : 'events'} placed`;
  return (
    <p className="mt-1 flex items-baseline gap-2.5 font-body">
      <span
        data-testid="gallery-score"
        className="font-display font-bold text-[46px] leading-none text-text lining-nums"
      >
        {shown}
      </span>
      <span className="text-[17px] text-text-muted">
        {deckSize > 0 ? `of ${deckSize} ${unit}` : unit}
      </span>
    </p>
  );
};

/** "Best streak 9 · 120 million years in one timeline", either half dropping out. */
function resultLine(gameState: WhenGameState, isSinglePlayer: boolean): string {
  const span = formatTimelineSpan(getTimelineSpan(gameState.timeline ?? []));
  const parts = [
    isSinglePlayer && gameState.bestStreak >= 2 ? `Best streak ${gameState.bestStreak}` : null,
    span ? `${span} in one timeline` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

/**
 * The share and the way out.
 *
 * `locked` is exactly "a score is waiting to be submitted and can be", so the share waits with
 * the way out: one main button at a time, and a message with the rank in it. An unreachable
 * board unlocks both. The share is latched, because each background retry of that board clears
 * its error and locks the popup again for the length of the request, which would blink it.
 */
const Foot: React.FC<{
  gameState: WhenGameState;
  leaderboardRank?: number | null;
  dismiss: ModalDismissMode;
}> = ({ gameState, leaderboardRank, dismiss }) => {
  const locked = dismiss === 'locked';
  const [showsShare, setShowsShare] = useState(!locked);
  if (!locked && !showsShare) setShowsShare(true);
  return (
    <>
      {showsShare && <GameOverShare gameState={gameState} leaderboardRank={leaderboardRank} />}
      {!locked && (
        <p className="mt-3 text-center text-sm text-text-muted">
          {dismiss === 'backdrop' ? 'Tap outside to continue' : 'Tap to continue'}
        </p>
      )}
    </>
  );
};

const GameOverGallery: React.FC<GameOverGalleryProps> = ({
  gameState,
  dailyResult,
  leaderboard,
  dismiss,
  onSurfaceChange,
}) => {
  const gridRef = useRef<HTMLUListElement>(null);
  const tiles = useMemo(() => buildTiles(gameState), [gameState]);
  const names = useMemo(() => tiles.map((tile) => tile.event.name), [tiles]);
  const hasBoard = !!dailyResult && !!leaderboard;
  const columns = useMemo(
    () => galleryColumns(tiles.length, hasBoard ? dailyFit() : undefined),
    [tiles.length, hasBoard]
  );
  const travel = useGalleryTravel(gridRef, names);
  // False once the popup has begun to close: the clones are outside it and would outlive it.
  const isPresent = useIsPresent();

  const { surface } = travel;
  useLayoutEffect(() => {
    onSurfaceChange?.(surface);
  }, [surface, onSurfaceChange]);
  // Back to the state every game-over popup opens in: no surface until its gallery says so.
  useEffect(() => () => onSurfaceChange?.(false), [onSurfaceChange]);

  const isSinglePlayer = gameState.players.length === 1;
  const title = getGameOverTitle(gameState);
  const line = resultLine(gameState, isSinglePlayer);
  const landed = travel.phase === 'landed';
  const { perfect } = getThemeOutcome(gameState);

  return (
    <div className="font-body">
      <ul
        ref={gridRef}
        data-testid="gallery-grid"
        data-gilt={perfect || undefined}
        aria-label="Your timeline, earliest first"
        className={`grid gap-[2px] p-[3px] m-0 list-none ${perfect ? 'gallery-gilt' : ''}`}
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {tiles.map((tile) => (
          <li
            key={tile.event.name}
            data-gallery-tile={tile.kind}
            aria-label={tileLabel(tile)}
            className={`relative aspect-square overflow-hidden rounded-[3px] bg-bg ${
              landed ? '' : 'invisible'
            }`}
          >
            <TileArt tile={tile} />
            {tile.kind === 'seed' && <span aria-hidden className="gallery-pip" />}
          </li>
        ))}
      </ul>

      {travel.phase === 'flying' && isPresent && (
        <GalleryFlight
          tiles={tiles}
          paths={travel.paths}
          progress={travel.progress}
          shiftY={travel.shiftY}
        />
      )}

      <div className={`gallery-caption px-4 pt-3 pb-4 ${landed ? 'is-in' : ''}`}>
        <p className="font-mono text-[11px] leading-snug tracking-[0.17em] uppercase text-accent">
          {getGameOverEyebrow(gameState)}
        </p>
        {/* Plain "Game Over" names the dialog for a screen reader and is not shown: the
            gallery is the result, and the word reads as failure over a timeline of 28 cards.
            A cleared deck and a multiplayer win are outcomes worth a heading. */}
        <h2
          id={GAME_OVER_TITLE_ID}
          className={
            title === GAME_OVER_TITLE
              ? 'sr-only'
              : 'mt-1.5 font-display font-bold text-[25px] leading-tight text-text'
          }
        >
          {title}
        </h2>

        {isSinglePlayer && <Score gameState={gameState} countUp={landed && travel.flew} />}
        {line && <p className="mt-0.5 text-[13px] text-text-muted">{line}</p>}
        {!isSinglePlayer && (
          <PlayerResults players={gameState.players} winners={gameState.winners} />
        )}

        {/* Today's board and the form to claim a place on it, exactly as before. */}
        {hasBoard && <LeaderboardSubmit leaderboard={leaderboard} />}

        <Foot gameState={gameState} leaderboardRank={leaderboard?.rank} dismiss={dismiss} />
      </div>
    </div>
  );
};

export default GameOverGallery;
