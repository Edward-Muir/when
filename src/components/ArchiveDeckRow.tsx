import React, { useState } from 'react';
import { Lock, Check, Share2, Trophy } from 'lucide-react';
import { HistoricalEvent } from '../types';
import { ArchiveDay } from '../utils/dailyReplay';
import { getThemeDisplayName } from '../utils/dailyTheme';
import { ThemeBest } from '../utils/themeBests';
import { formatShareDate } from '../utils/share';
import { formatWeekday, formatWeekdayDate } from '../utils/statsDerived';
import { getImageUrl } from '../utils/cloudinaryImage';
import CategoryIcon from './CategoryIcon';
import { LANDSCAPE_CARD_CLASS, SHAREABLE_CARD_CLASS } from '../utils/cardSize';

interface ArchiveDeckRowProps {
  day: ArchiveDay;
  /** The card that opened the day's deck, for the art. Null when the day resolves to nothing. */
  seedEvent: HistoricalEvent | null;
  /** Curated days: the stored best on the theme. */
  themeBest: ThemeBest | undefined;
  /** Ordinary days: the most events placed in any game of the day (`dayBest`). */
  best: number | undefined;
  /** Starts the day; absent for a locked row. */
  onPlay?: () => void;
  /** A locked row's tap: the panel says why it is locked. */
  onLockedTap?: () => void;
  /** Sends the day to a friend; absent for tomorrow's teaser, which has no button. */
  onShare?: () => void;
  /** There is a score to beat, so the button challenges rather than just shares. */
  challenge?: boolean;
}

/**
 * One day on the Archive timeline: the game's own timeline row (date column, tick, landscape
 * card) with the day's deck in the card instead of an event. The row and card dimensions
 * mirror `Timeline/TimelineEvent.tsx` and `Card.tsx`'s landscape size exactly, so the Archive
 * reads as the same object the player builds in a game.
 *
 * A curated day's card has a gold border. A missed day's art is greyed, the same treatment
 * a locked row gets, without the lock: it is the one the player can still go and fill in.
 * A locked row is `aria-disabled` rather than `disabled`, so a tap still lands: the card
 * shakes and the panel shows `lockedRowText`, instead of the tap doing nothing at all.
 *
 * The last 48px of the card is a second button, which sends the day to a friend: gold for a
 * challenge, plain for a share. It is built into the card rather than set beside it, chosen
 * from four designs on a phone (2026-12-29), so the frame belongs to the box around both. The
 * play part keeps the landscape card's size where the screen is wide enough and gives way below
 * about 415px. Today's button stays bright while the locked part beside it is dimmed.
 * No opacity modifiers on theme tokens anywhere here — those compile to nothing (see
 * CLAUDE.md); dimming is `opacity-70` and `grayscale`.
 */
const ArchiveDeckRow: React.FC<ArchiveDeckRowProps> = ({
  day,
  seedEvent,
  themeBest,
  best,
  onPlay,
  onLockedTap,
  onShare,
  challenge = false,
}) => {
  const [shaking, setShaking] = useState(false);
  const { date, status, played, curated } = day;
  const name = getThemeDisplayName(day.theme);
  const locked = !onPlay;
  const missed = !played && status === 'replayable';

  const handleClick = () => {
    if (onPlay) {
      onPlay();
      return;
    }
    onLockedTap?.();
    // Off then on across a frame, so a tap mid-shake restarts it.
    setShaking(false);
    requestAnimationFrame(() => setShaking(true));
  };

  return (
    <div className="flex items-center w-full py-1" data-testid={`archive-day-${date}`}>
      {/* Date column (fixed 96px width) with tick */}
      <div className="w-24 pl-2 flex items-center justify-end shrink-0">
        <span className="pr-2 text-right leading-tight font-mono">
          <span className="block text-text font-bold text-sm">{formatShareDate(date)}</span>
          <span className="block text-text-muted text-xs">{formatWeekday(date)}</span>
        </span>
        <div className="w-3 h-1 bg-accent shrink-0" />
      </div>

      {/* Card area - landscape card, with the share button on its end */}
      <div className="flex-1 min-w-0 pl-3 pr-2 flex">
        <div
          data-testid="archive-card"
          onAnimationEnd={() => setShaking(false)}
          className={`${onShare ? SHAREABLE_CARD_CLASS : LANDSCAPE_CARD_CLASS} flex min-w-0 rounded-lg overflow-hidden bg-surface shadow-sm ${
            curated ? 'border-2 border-accent' : 'border border-border'
          } ${locked && !onShare ? 'opacity-70' : ''} ${shaking ? 'animate-shake-medium' : ''}`}
        >
          <button
            onClick={handleClick}
            aria-disabled={locked}
            aria-label={rowLabel(day, name, locked)}
            className={`relative flex-1 min-w-0 text-left touch-manipulation focus-visible:outline-offset-[-2px] ${
              locked ? (onShare ? 'opacity-70' : '') : 'active:brightness-90'
            }`}
          >
            <div className="absolute inset-0">
              <DayArt seedEvent={seedEvent} locked={locked} missed={missed} />
              <div className="absolute inset-y-0 right-0 w-[48%] flex flex-col justify-center pl-2 pr-2 py-1 gap-0.5">
                <span className="font-display font-semibold text-sm leading-tight line-clamp-2 text-text">
                  {name}
                </span>
                <DayLine day={day} themeBest={themeBest} best={best} />
              </div>
            </div>
          </button>
          {onShare && (
            <DayShareButton
              onClick={onShare}
              challenge={challenge}
              label={`${name}, ${formatWeekdayDate(date)}`}
            />
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Same face as a game card (see CardFace): art fading into the surface. The art is narrower
 * here and the text stays left-aligned: dark text on a light surface has no halo to lean on, so
 * it must clear the fade. The lock sits over the solid part.
 */
const DayArt: React.FC<{
  seedEvent: HistoricalEvent | null;
  locked: boolean;
  missed: boolean;
}> = ({ seedEvent, locked, missed }) => {
  const [imageError, setImageError] = useState(false);
  return (
    <>
      {seedEvent?.image_url && !imageError ? (
        <img
          src={getImageUrl(seedEvent.image_url, 'thumbnail')}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setImageError(true)}
          className={`card-art-fade absolute inset-y-0 left-0 w-[58%] h-full object-cover ${
            locked || missed ? 'grayscale' : ''
          }`}
        />
      ) : (
        <div className="absolute inset-y-0 left-0 w-[40%] flex items-center justify-center bg-border">
          {seedEvent && (
            <CategoryIcon category={seedEvent.category} className="text-text-muted w-8 h-8" />
          )}
        </div>
      )}
      {locked && (
        <div className="absolute inset-y-0 left-0 w-[40%] flex items-center justify-center">
          <Lock className="w-6 h-6 text-white drop-shadow-md" />
        </div>
      )}
    </>
  );
};

/** The end of the card: gold when there is a score to challenge with, plain to pass a deck on. */
const DayShareButton: React.FC<{ onClick: () => void; challenge: boolean; label: string }> = ({
  onClick,
  challenge,
  label,
}) => (
  <button
    onClick={onClick}
    aria-label={challenge ? `Challenge a friend: ${label}` : `Share ${label}`}
    className={`w-12 shrink-0 flex items-center justify-center touch-manipulation active:brightness-90 focus-visible:outline-offset-[-2px] ${
      challenge ? 'bg-accent text-white' : 'border-l border-border text-text'
    }`}
  >
    <Share2 className="w-5 h-5" />
  </button>
);

/** What a screen reader hears for the row: what tapping it does, and which day it is. */
function rowLabel({ date, status }: ArchiveDay, name: string, locked: boolean): string {
  if (status === 'upcoming') return `${name}: coming tomorrow`;
  if (status === 'today') return locked ? `${name}: replay tomorrow` : `Play ${name}, today`;
  return `Play ${name}, ${formatWeekdayDate(date)}`;
}

/**
 * Why a locked row can't be played, for the pill its tap raises. One line on a 375px phone,
 * so under ~36 characters (see `hintCopy.ts`). The teaser is always tomorrow.
 */
export function lockedRowText({ status }: ArchiveDay): string {
  if (status === 'upcoming') return 'Opens tomorrow as the Daily Challenge';
  return 'Done for today. Replay it tomorrow.';
}

/**
 * The record line: how the player did, or why there is nothing to show. A curated day's best
 * is over the cards a run can place — the resolved pool minus the seed card that opens the
 * timeline — so a perfect clear reads as a full fraction. An ordinary day's pool is the
 * catalogue, so its best is a bare count. The upcoming teaser carries no line at all: its
 * date column is already in the future, which says everything.
 */
const DayLine: React.FC<{
  day: ArchiveDay;
  themeBest: ThemeBest | undefined;
  best: number | undefined;
}> = ({ day, themeBest, best }) => {
  const lineClass = 'flex items-center gap-1 text-xs leading-tight font-body';
  const muted = (text: string) => <span className={`${lineClass} text-text-muted`}>{text}</span>;
  if (day.status === 'upcoming') return null;
  if (day.status === 'today') return muted(day.played ? 'Replay tomorrow' : "Today's challenge");
  if (!day.played) return muted('Missed');
  if (day.curated && themeBest) {
    const placeable = Math.max(1, (day.cardCount ?? 0) - 1);
    return (
      <span className={`${lineClass} text-accent font-semibold`}>
        {themeBest.perfect ? (
          <Trophy className="w-3 h-3 shrink-0" aria-label="Perfect clear" />
        ) : themeBest.cleared ? (
          <Check className="w-3 h-3 shrink-0" aria-label="Cleared" />
        ) : null}
        High score: {themeBest.correctCount}/{placeable}
      </span>
    );
  }
  if (!day.curated && best !== undefined) {
    return <span className={`${lineClass} text-accent font-semibold`}>High score: {best}</span>;
  }
  return muted('Played');
};

export default ArchiveDeckRow;
