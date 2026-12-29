import React, { useLayoutEffect, useRef, useState } from 'react';
import { DragScrollZone, edgeZoneSize, STRIP_WIDTH } from '../../utils/dragScroll';
import { boardScroller, rowCentres } from '../../hooks/useDragScroll';
import { useDragScrollSettings } from '../../hooks/useDragScrollSettings';

interface DragPositionStripProps {
  isDragging: boolean;
  zone: DragScrollZone;
}

/** The track's inset from the board's top and bottom, px. */
const TRACK_INSET = 28;

/**
 * What shows where the board is while a card is carried over it, since the scrollbar goes with
 * the player's own scrolling: a track down the right side with a dash per card and a thumb over
 * the ones on screen. For the side strip it is also the control, so it is as wide as the part
 * that scrolls. The glow marks the edge zone that is scrolling, or about to.
 *
 * The thumb is moved by hand on the board's scroll event: it changes every frame.
 */
const DragPositionStrip: React.FC<DragPositionStripProps> = ({ isDragging, zone }) => {
  const { style } = useDragScrollSettings();
  const shown = isDragging && style !== 'off';
  const thumbRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ height: number; marks: number[] } | null>(null);

  useLayoutEffect(() => {
    const board = shown ? boardScroller() : null;
    if (!board) {
      setLayout(null);
      return;
    }
    const { top, height } = board.getBoundingClientRect();
    const centres = rowCentres(board, '[data-timeline-index]').map((c) => c - top);
    const first = centres.at(0) ?? 0;
    const span = Math.max((centres.at(-1) ?? 0) - first, 1);
    setLayout({ height, marks: centres.map((c) => (c - first) / span) });

    const place = () => {
      const thumb = thumbRef.current;
      if (!thumb) return;
      const at = (y: number) => Math.min(1, Math.max(0, (y - first) / span));
      const from = at(board.scrollTop);
      thumb.style.top = `${from * 100}%`;
      thumb.style.height = `${(at(board.scrollTop + height) - from) * 100}%`;
    };
    // The thumb mounts with the layout set above.
    const raf = requestAnimationFrame(place);
    board.addEventListener('scroll', place, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      board.removeEventListener('scroll', place);
    };
  }, [shown]);

  if (!shown || !layout) return null;
  const wide = style === 'strip';
  const glow = (edge: 'earlier' | 'later') =>
    `absolute inset-x-0 from-accent to-transparent transition-opacity duration-150 ${
      zone === edge ? 'opacity-25' : 'opacity-0'
    }`;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[36]">
      {!wide && (
        <>
          <div
            className={`${glow('earlier')} top-0 bg-gradient-to-b`}
            style={{ height: edgeZoneSize(layout.height) }}
          />
          <div
            className={`${glow('later')} bottom-0 bg-gradient-to-t`}
            style={{ height: edgeZoneSize(layout.height) }}
          />
        </>
      )}
      <div className="absolute inset-y-0 right-0" style={{ width: wide ? STRIP_WIDTH : 12 }}>
        {wide && (
          <div
            className={`absolute inset-0 border-l transition-opacity ${
              zone === 'strip' ? 'border-accent bg-surface' : 'border-border bg-surface opacity-80'
            }`}
          />
        )}
        <div className="absolute inset-x-0" style={{ top: TRACK_INSET, bottom: TRACK_INSET }}>
          <div
            ref={thumbRef}
            data-testid="drag-position"
            className={`absolute rounded-full bg-accent ${
              wide ? 'inset-x-1.5 opacity-30' : 'right-1 w-1'
            }`}
          />
          {wide &&
            layout.marks.map((mark) => (
              <div
                key={mark}
                className="absolute inset-x-4 h-0.5 -translate-y-1/2 bg-text-muted"
                style={{ top: `${mark * 100}%` }}
              />
            ))}
        </div>
      </div>
    </div>
  );
};

export default DragPositionStrip;
