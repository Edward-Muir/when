import React, { useLayoutEffect, useRef, useState } from 'react';
import { DragScrollZone, edgeZoneSize } from '../../utils/dragScroll';
import { boardScroller, rowCentres } from '../../hooks/useDragScroll';

interface DragPositionStripProps {
  isDragging: boolean;
  zone: DragScrollZone;
}

/**
 * What shows where the board is while a card is carried over it, since the scrollbar goes with
 * the player's own scrolling: a thumb down the right side, over the part of the timeline on
 * screen. The glow marks the edge zone the card is held in, so the scrolling has a visible cause.
 *
 * The thumb is moved by hand on the board's scroll event: it changes every frame.
 */
const DragPositionStrip: React.FC<DragPositionStripProps> = ({ isDragging, zone }) => {
  const thumbRef = useRef<HTMLDivElement>(null);
  const [boardHeight, setBoardHeight] = useState<number | null>(null);

  useLayoutEffect(() => {
    const board = isDragging ? boardScroller() : null;
    if (!board) {
      setBoardHeight(null);
      return;
    }
    const { top, height } = board.getBoundingClientRect();
    const centres = rowCentres(board, '[data-timeline-index]').map((c) => c - top);
    const first = centres.at(0) ?? 0;
    const span = Math.max((centres.at(-1) ?? 0) - first, 1);
    setBoardHeight(height);

    const place = () => {
      const thumb = thumbRef.current;
      if (!thumb) return;
      const at = (y: number) => Math.min(1, Math.max(0, (y - first) / span));
      const from = at(board.scrollTop);
      thumb.style.top = `${from * 100}%`;
      thumb.style.height = `${(at(board.scrollTop + height) - from) * 100}%`;
    };
    // The thumb mounts with the height set above.
    const raf = requestAnimationFrame(place);
    board.addEventListener('scroll', place, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      board.removeEventListener('scroll', place);
    };
  }, [isDragging]);

  if (!isDragging || boardHeight === null) return null;
  const glow = (edge: 'earlier' | 'later') =>
    `absolute inset-x-0 from-accent to-transparent transition-opacity duration-150 ${
      zone === edge ? 'opacity-25' : 'opacity-0'
    }`;
  const height = edgeZoneSize(boardHeight);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[36]">
      <div className={`${glow('earlier')} top-0 bg-gradient-to-b`} style={{ height }} />
      <div className={`${glow('later')} bottom-0 bg-gradient-to-t`} style={{ height }} />
      <div className="absolute inset-y-7 right-1 w-1">
        <div
          ref={thumbRef}
          data-testid="drag-position"
          className="absolute w-full rounded-full bg-accent"
        />
      </div>
    </div>
  );
};

export default DragPositionStrip;
