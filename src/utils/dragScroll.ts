/**
 * How the board scrolls under a card being carried, as pure functions of time and finger
 * position. `useDragScroll` runs one of these per drag and owns the DOM.
 *
 * Edge auto-scroll is the standard answer: hold the card near the top or bottom and the list
 * moves, faster nearer the edge. The libraries tune it for short rows on big screens (dnd-kit's
 * default is about 2000px/s, Atlassian's 900), which on 88px rows is 10 to 22 cards a second.
 * The known failure of edge-scrolling is overshoot, and too slow causes it as well as too fast
 * (Aceituno et al. 2016), so the speeds here are a few cards a second and the player's own
 * finger is the brake. Four rules hold for every style:
 *
 *  - the bottom zone sleeps until the card has risen above it, because every pickup starts
 *    under the board and crosses it;
 *  - moving back towards the middle never scrolls;
 *  - nothing scrolls unless the finger is over the board;
 *  - scrolling ends with the first or last card at mid-screen, never in the empty runway.
 */

export const DRAG_SCROLL_STYLES = ['glide', 'step', 'strip', 'off'] as const;
export type DragScrollStyle = (typeof DRAG_SCROLL_STYLES)[number];

export const DRAG_SCROLL_SPEEDS = ['slow', 'medium', 'fast'] as const;
export type DragScrollSpeed = (typeof DRAG_SCROLL_SPEEDS)[number];

export interface DragScrollSettings {
  style: DragScrollStyle;
  speed: DragScrollSpeed;
}

export const DEFAULT_DRAG_SCROLL: DragScrollSettings = { style: 'glide', speed: 'medium' };

export type ScrollEdge = 'earlier' | 'later';
/** Where the finger is, when that place scrolls the board. */
export type DragScrollZone = ScrollEdge | 'strip' | null;

export interface ScrollLimits {
  min: number;
  max: number;
}

export interface DragScrollInput {
  /** ms, monotonic. */
  now: number;
  pointer: { x: number; y: number };
  /** The board's box on screen. */
  board: { top: number; bottom: number; right: number };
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

const SPEED_FACTOR = new Map<DragScrollSpeed, number>([
  ['slow', 0.6],
  ['medium', 1],
  ['fast', 1.6],
]);

/** Glide: px/s at full depth on Medium, reached a little inside the edge. */
export const GLIDE_MAX_SPEED = 300;
const GLIDE_MIN_SHARE = 0.15;
const GLIDE_FULL_DEPTH = 0.75;
const GLIDE_RAMP_MS = 400;

/** Pulling back this far stops the board; pushing out this far, or holding still, restarts it. */
export const BRAKE_PX = 6;
export const BRAKE_HOLD_MS = 300;
const HOLD_SLOP_PX = 3;

export const STEP_ROWS = 2;
export const STEP_MOVE_MS = 250;
export const STEP_REST_MS = 600;
const STEP_FIRST_MS = 200;

/** Side strip: its width, the unused margin at each end, and the most board per px of finger. */
export const STRIP_WIDTH = 52;
const STRIP_END_MARGIN = 28;
const STRIP_MAX_RATIO = 6;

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

/** Glide's speed in px/s for a depth into the zone of 0 (its inner edge) to 1 (the board's edge). */
export function glideSpeed(depth: number, speed: DragScrollSpeed): number {
  const share = clamp(depth / GLIDE_FULL_DEPTH, 0, 1);
  const max = GLIDE_MAX_SPEED * (SPEED_FACTOR.get(speed) ?? 1);
  return max * (GLIDE_MIN_SHARE + (1 - GLIDE_MIN_SHARE) * share);
}

/**
 * The brake: open while the finger presses outwards or holds, shut the moment it pulls back.
 * `since` is when it last opened, which is what the ramp and the first step count from.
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

interface EdgeState {
  now: number;
  dt: number;
  scroll: number;
  edge: ScrollEdge | null;
  /** 0 at the zone's inner edge, 1 at the board's. */
  depth: number;
  open: boolean;
  since: number;
}

function glide(s: EdgeState, speed: DragScrollSpeed): number {
  if (!s.edge || !s.open) return s.scroll;
  const ramp = clamp((s.now - s.since) / GLIDE_RAMP_MS, 0, 1);
  const px = (glideSpeed(s.depth, speed) * ramp * s.dt) / 1000;
  return s.scroll + (s.edge === 'earlier' ? -px : px);
}

function createStep(
  speed: DragScrollSpeed,
  rowHeight: number,
  limits: ScrollLimits,
  jump: boolean
) {
  const rest = STEP_REST_MS / (SPEED_FACTOR.get(speed) ?? 1);
  const moveMs = jump ? 0 : STEP_MOVE_MS;
  let move: { from: number; to: number; at: number } | null = null;
  let restedAt = 0;

  return (s: EdgeState): number => {
    if (!move) {
      const due = Math.max(s.since + STEP_FIRST_MS, restedAt);
      if (!s.edge || !s.open || s.now < due) return s.scroll;
      const by = STEP_ROWS * rowHeight * (s.edge === 'earlier' ? -1 : 1);
      move = { from: s.scroll, to: clamp(s.scroll + by, limits.min, limits.max), at: s.now };
    }
    // A step under way always finishes, so the board comes to rest a whole step from where it was.
    const t = moveMs === 0 ? 1 : clamp((s.now - move.at) / moveMs, 0, 1);
    const at = move.from + (move.to - move.from) * (1 - (1 - t) ** 3);
    if (t === 1) {
      move = null;
      restedAt = s.now + rest;
    }
    return at;
  };
}

/**
 * The side strip is position control: the finger's height sets the board's place, so a still
 * finger is a still board. It is anchored where the finger came in, so entering moves nothing,
 * and each end of the strip reaches that end of the timeline. The ratio is capped, or coming in
 * near an end would throw the whole timeline past in a few px of travel.
 */
function createStrip(speed: DragScrollSpeed, limits: ScrollLimits) {
  const factor = SPEED_FACTOR.get(speed) ?? 1;
  let anchor: { y: number; scroll: number } | null = null;

  return (input: DragScrollInput, inside: boolean): number => {
    if (!inside) {
      anchor = null;
      return input.scroll;
    }
    const y = input.pointer.y;
    anchor ??= { y, scroll: input.scroll };
    const up = y < anchor.y;
    const range = up ? anchor.scroll - limits.min : limits.max - anchor.scroll;
    const travel = up
      ? anchor.y - (input.board.top + STRIP_END_MARGIN)
      : input.board.bottom - STRIP_END_MARGIN - anchor.y;
    const ratio = Math.min(range / Math.max(travel, 1), STRIP_MAX_RATIO) * factor;
    return clamp(anchor.scroll + (y - anchor.y) * ratio, limits.min, limits.max);
  };
}

export interface DragScrollerOptions extends DragScrollSettings {
  limits: ScrollLimits;
  /** A board row's height, px: what Step counts in. */
  rowHeight: number;
  /** Steps jump rather than slide. */
  reduceMotion?: boolean;
}

/** One drag's scrolling. Call the result once a frame for as long as the card is carried. */
export function createDragScroller(
  options: DragScrollerOptions
): (input: DragScrollInput) => DragScrollOutput {
  const { style, speed, limits, rowHeight, reduceMotion = false } = options;
  const brake = createBrake();
  let step = createStep(speed, rowHeight, limits, reduceMotion);
  const strip = createStrip(speed, limits);
  let last: number | null = null;
  let hasRisen = false;

  /** The edge zone the finger is in, if the board has further to go that way. */
  const edgeAt = ({ pointer, board, scroll }: DragScrollInput): [ScrollEdge | null, number] => {
    const size = edgeZoneSize(board.bottom - board.top);
    const fromTop = pointer.y - board.top;
    const fromBottom = board.bottom - pointer.y;
    if (fromBottom > size) hasRisen = true;
    if (fromTop < size && scroll > limits.min + 0.5) return ['earlier', 1 - fromTop / size];
    if (hasRisen && fromBottom < size && scroll < limits.max - 0.5) {
      return ['later', 1 - fromBottom / size];
    }
    return [null, 0];
  };

  return (input) => {
    const { now, pointer, board, scroll } = input;
    const dt = last === null ? 0 : Math.min(now - last, MAX_FRAME_MS);
    last = now;

    const overBoard = pointer.y >= board.top && pointer.y <= board.bottom;
    if (style === 'off' || !overBoard) {
      brake(null, pointer.y, now);
      strip(input, false);
      // Leaving the board stops a step where it stands.
      step = createStep(speed, rowHeight, limits, reduceMotion);
      return { scroll, zone: null };
    }

    if (style === 'strip') {
      const inside = pointer.x >= board.right - STRIP_WIDTH;
      return { scroll: strip(input, inside), zone: inside ? 'strip' : null };
    }

    const [edge, depth] = edgeAt(input);
    const state: EdgeState = { now, dt, scroll, edge, depth, ...brake(edge, pointer.y, now) };
    const next = style === 'glide' ? glide(state, speed) : step(state);
    return { scroll: clamp(next, limits.min, limits.max), zone: edge };
  };
}
