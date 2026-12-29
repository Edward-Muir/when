/**
 * How the board scrolls under a card being carried, and which gap the card is over, as pure
 * functions of time and finger position. `useDragScroll` runs one scroller per drag and owns the
 * DOM.
 *
 * Edge auto-scroll is the standard answer: hold the card near the top or bottom and the list
 * moves, faster nearer the edge. The libraries tune it for short rows on big screens (dnd-kit's
 * default is about 2000px/s, Atlassian's 900), which on 88px rows is 10 to 22 cards a second.
 * The known failure of edge-scrolling is overshoot, and too slow causes it as well as too fast
 * (Aceituno et al. 2016), so this runs at about three cards a second and the player's own finger
 * is the brake. Four rules:
 *
 *  - the bottom zone sleeps until the card has risen above it, because every pickup starts
 *    under the board and crosses it;
 *  - moving back towards the middle never scrolls;
 *  - nothing scrolls unless the finger is over the board;
 *  - scrolling ends with the first or last card at mid-screen, never in the empty runway.
 *
 * What else was tried, and the numbers' reasons: docs/gameplay-feel/index.md.
 */

export type ScrollEdge = 'earlier' | 'later';
/** The edge zone the finger is in, when the board has further to go that way. */
export type DragScrollZone = ScrollEdge | null;

export interface ScrollLimits {
  min: number;
  max: number;
}

export interface DragScrollInput {
  /** ms, monotonic. */
  now: number;
  /** The finger's height on screen. */
  pointerY: number;
  /** The board's box on screen. */
  board: { top: number; bottom: number };
  /** Where the board is scrolled to now. */
  scroll: number;
}

export interface DragScrollOutput {
  /** Where the board should be scrolled to. Fractional: the caller must not round and re-feed it. */
  scroll: number;
  zone: DragScrollZone;
}

/** The edge zones: a fifth of the board, within limits a thumb can find and still leave a middle. */
const ZONE_SHARE = 0.2;
const ZONE_MIN = 72;
const ZONE_MAX = 130;

export function edgeZoneSize(boardHeight: number): number {
  return Math.min(ZONE_MAX, Math.max(ZONE_MIN, boardHeight * ZONE_SHARE));
}

/** px/s at full depth, which is reached a little inside the edge. */
export const MAX_SPEED = 300;
const MIN_SPEED_SHARE = 0.15;
const FULL_DEPTH = 0.75;
/** Eased in over this long, so nothing lurches and the start reads as a response. */
const RAMP_MS = 400;

/** Pulling back this far stops the board; pushing out this far, or holding still, restarts it. */
export const BRAKE_PX = 6;
export const BRAKE_HOLD_MS = 300;
const HOLD_SLOP_PX = 3;

/** A frame longer than this is a stall, not motion: never jump the board to catch up. */
const MAX_FRAME_MS = 50;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The furthest the drag may scroll: the first and the last row at mid-screen. A board the player
 * had already scrolled past that keeps its place, and can only come back in.
 */
export function scrollLimits(
  firstCentre: number,
  lastCentre: number,
  boardHeight: number,
  scroll: number
): ScrollLimits {
  return {
    min: Math.min(firstCentre - boardHeight / 2, scroll),
    max: Math.max(lastCentre - boardHeight / 2, scroll),
  };
}

export interface BoardRowPosition {
  /** The row's centre in the board's own coordinates (screen y + scroll). */
  centre: number;
  /** A placed card, as against a missed one. Only placed cards make gaps. */
  placed: boolean;
}

/**
 * Where the ghost card sits for each gap, 0 to the number of placed cards, given the board as it
 * stands with no ghost on it. The ghost takes the place of the card it pushes down, or a new row
 * past the last card; where the gap already holds missed cards the first of them hosts it and
 * nothing is pushed (`Timeline.tsx`). That is all a missed card has to do with aiming: it never
 * makes a gap of its own.
 */
export function ghostCentres(rows: BoardRowPosition[], rowHeight: number): number[] {
  const centres: number[] = [];
  let host: number | null = null;
  for (const { centre, placed } of rows) {
    host ??= centre;
    if (!placed) continue;
    centres.push(host);
    host = null;
  }
  centres.push(host ?? (rows.at(-1)?.centre ?? 0) + rowHeight);
  return centres;
}

/**
 * The gap whose ghost would sit closest to a point: within half a row of it, either way, unless
 * a missed card is hosting. Asking which card's centre the finger was above instead put the
 * ghost anywhere from level with the finger to a full row below it, and never above.
 */
export function nearestSlot(contentY: number, ghosts: number[]): number {
  const past = ghosts.findIndex((ghost, i) => {
    const next = ghosts.at(i + 1);
    return next === undefined || contentY < (ghost + next) / 2;
  });
  return Math.max(past, 0);
}

/** px/s for a depth into the zone of 0 (its inner edge) to 1 (the board's edge). */
export function scrollSpeed(depth: number): number {
  const share = clamp(depth / FULL_DEPTH, 0, 1);
  return MAX_SPEED * (MIN_SPEED_SHARE + (1 - MIN_SPEED_SHARE) * share);
}

/**
 * The brake: open while the finger presses outwards or holds, shut the moment it pulls back.
 * `since` is when it last opened, which is what the ramp counts from.
 */
function createBrake() {
  let edge: ScrollEdge | null = null;
  let open = false;
  let since = 0;
  let peak = 0;
  let low = 0;
  let holdAt = 0;
  let holdFrom = 0;

  const release = (out: number, now: number) => {
    open = true;
    since = now;
    peak = out;
  };

  return (next: ScrollEdge | null, y: number, now: number): { open: boolean; since: number } => {
    const out = next === 'earlier' ? -y : y;
    if (next !== edge) {
      edge = next;
      release(out, now);
    } else if (open) {
      peak = Math.max(peak, out);
      if (peak - out >= BRAKE_PX) {
        open = false;
        low = out;
        holdAt = out;
        holdFrom = now;
      }
    } else {
      low = Math.min(low, out);
      if (Math.abs(out - holdAt) > HOLD_SLOP_PX) {
        holdAt = out;
        holdFrom = now;
      }
      if (out - low >= BRAKE_PX || now - holdFrom >= BRAKE_HOLD_MS) release(out, now);
    }
    return { open: open && edge !== null, since };
  };
}

/** One drag's scrolling. Call the result once a frame for as long as the card is carried. */
export function createDragScroller(
  limits: ScrollLimits
): (input: DragScrollInput) => DragScrollOutput {
  const brake = createBrake();
  let last: number | null = null;
  let hasRisen = false;

  /** The edge zone the finger is in, if the board has further to go that way, and how deep. */
  const edgeAt = ({ pointerY, board, scroll }: DragScrollInput): [DragScrollZone, number] => {
    const size = edgeZoneSize(board.bottom - board.top);
    const fromTop = pointerY - board.top;
    const fromBottom = board.bottom - pointerY;
    if (fromTop < 0 || fromBottom < 0) return [null, 0];
    if (fromBottom > size) hasRisen = true;
    if (fromTop < size && scroll > limits.min + 0.5) return ['earlier', 1 - fromTop / size];
    if (hasRisen && fromBottom < size && scroll < limits.max - 0.5) {
      return ['later', 1 - fromBottom / size];
    }
    return [null, 0];
  };

  return (input) => {
    const { now, pointerY, scroll } = input;
    const dt = last === null ? 0 : Math.min(now - last, MAX_FRAME_MS);
    last = now;

    const [zone, depth] = edgeAt(input);
    const { open, since } = brake(zone, pointerY, now);
    if (!open) return { scroll, zone };

    const ramp = clamp((now - since) / RAMP_MS, 0, 1);
    const px = (scrollSpeed(depth) * ramp * dt) / 1000;
    const next = scroll + (zone === 'earlier' ? -px : px);
    return { scroll: clamp(next, limits.min, limits.max), zone };
  };
}
