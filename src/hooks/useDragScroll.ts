import { MutableRefObject, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  BoardRowPosition,
  createDragScroller,
  DragScrollZone,
  scrollLimits,
} from '../utils/dragScroll';
import { useDragScrollSettings } from './useDragScrollSettings';

export interface Point {
  x: number;
  y: number;
}

/** Every row on the board, placed or missed: what the drag may scroll between. */
const BOARD_ROWS = '[data-timeline-index], [data-tombstone-name]';

/** The board's scrolling element, or null when no board is up. */
export function boardScroller(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-board-scroller]');
}

/** Row centres in the board's own coordinates, so they stay true as it scrolls. */
export function rowCentres(board: HTMLElement, selector: string): number[] {
  return Array.from(board.querySelectorAll(selector)).map((row) => {
    const box = row.getBoundingClientRect();
    return box.top + box.height / 2 + board.scrollTop;
  });
}

/** Every row on the board in order, and how tall a row is, for `ghostCentres`. */
export function measureRows(board: HTMLElement): { rows: BoardRowPosition[]; height: number } {
  const centres = rowCentres(board, BOARD_ROWS);
  const nodes = Array.from(board.querySelectorAll(BOARD_ROWS));
  return {
    rows: centres.map((centre, i) => ({
      centre,
      placed: nodes.at(i)?.hasAttribute('data-timeline-index') ?? false,
    })),
    height: nodes.at(0)?.getBoundingClientRect().height ?? 0,
  };
}

interface UseDragScrollOptions {
  isDragging: boolean;
  /** The finger, in viewport coordinates, kept current by `useDragAndDrop`. */
  pointer: MutableRefObject<Point | null>;
  /** Called on any frame that moved the board or changed the zone, with where the finger is. */
  onChange: (zone: DragScrollZone) => void;
}

/**
 * Scrolls the board under a carried card: one frame loop, alive only while a card is carried.
 * The behaviour is all in `utils/dragScroll.ts`; this measures the board and moves it.
 *
 * It sets `scrollTop` on a board that stays `overflow-hidden` for the whole drag, and that is
 * load-bearing. dnd-kit adds the scroll of every scrollable ancestor to the drag distance it
 * reports, and auto-scrolls it, both only if its overflow is `auto` or `scroll`. Unlock the board
 * mid-drag and the drop slot drifts by however far it has scrolled.
 */
export function useDragScroll({
  isDragging,
  pointer,
  onChange,
}: UseDragScrollOptions): DragScrollZone {
  const { style, speed } = useDragScrollSettings();
  const reduceMotion = useReducedMotion() ?? false;
  const [zone, setZone] = useState<DragScrollZone>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const board = isDragging && style !== 'off' ? boardScroller() : null;
    if (!board) return;

    const box = board.getBoundingClientRect();
    const centres = rowCentres(board, BOARD_ROWS).map((c) => c - box.top);
    const first = centres.at(0);
    const last = centres.at(-1);
    if (first === undefined || last === undefined) return;

    const scroller = createDragScroller({
      style,
      speed,
      reduceMotion,
      limits: scrollLimits(first, last, box.height, board.scrollTop),
      rowHeight: board.querySelector(BOARD_ROWS)?.getBoundingClientRect().height ?? 0,
    });

    // The exact position is kept here, because a browser may round `scrollTop` and at a slow
    // glide the lost fractions are most of the movement.
    let scroll = board.scrollTop;
    let lastZone: DragScrollZone = null;
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!pointer.current) return;
      const next = scroller({ now, pointer: pointer.current, board: box, scroll });
      const moved = next.scroll !== scroll;
      if (moved) {
        scroll = next.scroll;
        board.scrollTop = scroll;
      }
      if (next.zone !== lastZone) setZone(next.zone);
      if (moved || next.zone !== lastZone) {
        lastZone = next.zone;
        onChangeRef.current(next.zone);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      setZone(null);
    };
  }, [isDragging, style, speed, reduceMotion, pointer]);

  return zone;
}
