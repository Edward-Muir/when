import {
  BRAKE_HOLD_MS,
  BRAKE_PX,
  createDragScroller,
  DragScrollerOptions,
  edgeZoneSize,
  ghostCentres,
  GLIDE_MAX_SPEED,
  glideSpeed,
  nearestSlot,
  scrollLimits,
  STEP_MOVE_MS,
  STEP_REST_MS,
  STEP_ROWS,
} from './dragScroll';

const BOARD = { top: 60, bottom: 660, right: 390 };
const MID = { x: 195, y: 360 };
const TOP_EDGE = { x: 195, y: 62 };
const BOTTOM_EDGE = { x: 195, y: 658 };
const ROW = 88;

/** A board driven frame by frame, feeding each result back in as the app does. */
function rig(options: Partial<DragScrollerOptions> = {}, scroll = 1000, hz = 60) {
  const scroller = createDragScroller({
    style: 'glide',
    speed: 'medium',
    limits: { min: 0, max: 2000 },
    rowHeight: ROW,
    ...options,
  });
  const at = { now: 0, scroll, zone: null as string | null };
  const frame = (pointer: { x: number; y: number }) => {
    const out = scroller({ now: at.now, pointer, board: BOARD, scroll: at.scroll });
    at.now += 1000 / hz;
    at.scroll = out.scroll;
    at.zone = out.zone;
  };
  const hold = (pointer: { x: number; y: number }, ms: number) => {
    const until = at.now + ms;
    while (at.now < until) frame(pointer);
  };
  return { at, frame, hold };
}

describe('the board under a carried card', () => {
  it('sizes the edge zones between a floor and a ceiling', () => {
    expect(edgeZoneSize(200)).toBe(72);
    expect(edgeZoneSize(500)).toBe(100);
    expect(edgeZoneSize(1200)).toBe(130);
  });

  it.each(['glide', 'step', 'strip', 'off'] as const)('%s never moves in the middle', (style) => {
    const { at, hold } = rig({ style });
    hold(MID, 3000);
    expect(at.scroll).toBe(1000);
    expect(at.zone).toBeNull();
  });

  it('off never moves anywhere', () => {
    const { at, hold } = rig({ style: 'off' });
    hold(MID, 100);
    hold(TOP_EDGE, 2000);
    hold(BOTTOM_EDGE, 2000);
    expect(at.scroll).toBe(1000);
  });

  it.each(['glide', 'step'] as const)('%s ignores the bottom zone on pickup', (style) => {
    const { at, hold } = rig({ style });
    hold({ x: 195, y: 750 }, 200);
    hold(BOTTOM_EDGE, 2000);
    expect(at.scroll).toBe(1000);
    hold(MID, 50);
    hold(BOTTOM_EDGE, 2000);
    expect(at.scroll).toBeGreaterThan(1000);
  });

  it.each(['glide', 'step'] as const)('%s stops over the hand', (style) => {
    const { at, hold } = rig({ style });
    hold(MID, 50);
    hold(BOTTOM_EDGE, 330);
    const stopped = at.scroll;
    expect(stopped).toBeGreaterThan(1000);
    hold({ x: 195, y: 700 }, 1000);
    expect(at.scroll).toBe(stopped);
  });

  it.each(['glide', 'step'] as const)('%s ends at the limits', (style) => {
    const { at, hold } = rig({ style, speed: 'fast' }, 150);
    hold(TOP_EDGE, 4000);
    expect(at.scroll).toBeCloseTo(0, 0);
    expect(at.zone).toBeNull();
  });
});

describe('glide', () => {
  it('is faster nearer the edge, up to a ceiling the speed setting scales', () => {
    expect(glideSpeed(0.2, 'medium')).toBeLessThan(glideSpeed(0.5, 'medium'));
    expect(glideSpeed(1, 'medium')).toBe(GLIDE_MAX_SPEED);
    expect(glideSpeed(1, 'slow')).toBeCloseTo(180);
    expect(glideSpeed(1, 'fast')).toBeCloseTo(480);
  });

  it('eases in rather than lurching', () => {
    const { at, hold } = rig();
    hold(TOP_EDGE, 100);
    expect(1000 - at.scroll).toBeLessThan(6);
  });

  it('travels as far at 120Hz as at 60Hz', () => {
    const [a, b] = [60, 120].map((hz) => {
      const { at, hold } = rig({}, 1000, hz);
      hold(TOP_EDGE, 2000);
      return at.scroll;
    });
    expect(Math.abs(a - b)).toBeLessThan(6);
  });

  it('does not jump after a stalled frame', () => {
    const { at, hold, frame } = rig();
    hold(TOP_EDGE, 1000);
    const before = at.scroll;
    at.now += 2000;
    frame(TOP_EDGE);
    expect(before - at.scroll).toBeLessThanOrEqual(GLIDE_MAX_SPEED * 0.05 + 0.01);
  });

  it('stops dead when the finger pulls back, and goes again on a push', () => {
    const { at, hold, frame } = rig();
    hold({ x: 195, y: 90 }, 1000);
    frame({ x: 195, y: 90 + BRAKE_PX });
    const braked = at.scroll;
    hold({ x: 195, y: 90 + BRAKE_PX }, BRAKE_HOLD_MS - 50);
    expect(at.scroll).toBe(braked);
    hold({ x: 195, y: 88 }, 300);
    expect(at.scroll).toBeLessThan(braked);
  });

  it('stays stopped all the way back to the middle', () => {
    const { at, hold, frame } = rig();
    hold(TOP_EDGE, 1000);
    frame({ x: 195, y: TOP_EDGE.y + BRAKE_PX });
    const braked = at.scroll;
    for (let y = TOP_EDGE.y + BRAKE_PX; y < MID.y; y += 2) frame({ x: 195, y });
    expect(at.scroll).toBe(braked);
  });

  it('goes again when the finger holds still', () => {
    const { at, hold, frame } = rig();
    hold({ x: 195, y: 90 }, 500);
    frame({ x: 195, y: 100 });
    const braked = at.scroll;
    hold({ x: 195, y: 100 }, BRAKE_HOLD_MS + 500);
    expect(at.scroll).toBeLessThan(braked);
  });
});

describe('step', () => {
  it('moves two rows, rests, then moves two more', () => {
    const { at, hold } = rig({ style: 'step' });
    hold(TOP_EDGE, 200 + STEP_MOVE_MS + 50);
    expect(at.scroll).toBeCloseTo(1000 - STEP_ROWS * ROW);
    hold(TOP_EDGE, STEP_REST_MS - 150);
    expect(at.scroll).toBeCloseTo(1000 - STEP_ROWS * ROW);
    hold(TOP_EDGE, 200 + STEP_MOVE_MS);
    expect(at.scroll).toBeCloseTo(1000 - 2 * STEP_ROWS * ROW);
  });

  it('finishes a step the finger has walked away from', () => {
    const { at, hold } = rig({ style: 'step' });
    hold(TOP_EDGE, 300);
    hold(MID, 1000);
    expect(at.scroll).toBeCloseTo(1000 - STEP_ROWS * ROW);
  });

  it('jumps under reduced motion', () => {
    const { at, hold, frame } = rig({ style: 'step', reduceMotion: true });
    hold(TOP_EDGE, 190);
    expect(at.scroll).toBe(1000);
    frame(TOP_EDGE);
    frame(TOP_EDGE);
    expect(at.scroll).toBe(1000 - STEP_ROWS * ROW);
  });
});

describe('side strip', () => {
  const strip = (y: number) => ({ x: 380, y });

  it('moves nothing on entry, and nothing while the finger is still', () => {
    const { at, hold } = rig({ style: 'strip' });
    hold(strip(200), 1000);
    expect(at.zone).toBe('strip');
    expect(at.scroll).toBe(1000);
    hold(strip(240), 1000);
    const there = at.scroll;
    expect(there).toBeGreaterThan(1000);
    hold(strip(240), 1000);
    expect(at.scroll).toBe(there);
  });

  it('reaches both ends of the timeline from the middle', () => {
    const { at, frame } = rig({ style: 'strip' });
    frame(strip(360));
    frame(strip(70));
    expect(at.scroll).toBe(0);
    frame(strip(650));
    expect(at.scroll).toBe(2000);
  });

  it('is not hair-trigger when entered near an end', () => {
    const { at, frame } = rig({ style: 'strip' });
    frame(strip(100));
    frame(strip(95));
    expect(1000 - at.scroll).toBeLessThanOrEqual(30);
  });

  it('leaves the board where it was put', () => {
    const { at, frame, hold } = rig({ style: 'strip' });
    frame(strip(360));
    frame(strip(300));
    const put = at.scroll;
    hold(MID, 500);
    expect(at.scroll).toBe(put);
  });
});

describe('where the card would land', () => {
  /** Rows 88px apart from 400: `c` a placed card, `x` a missed one. */
  const ghostsFor = (board: string) =>
    ghostCentres(
      board.split('').map((row, i) => ({ centre: 400 + i * ROW, placed: row === 'c' })),
      ROW
    );

  it.each(['c', 'cc', 'cccccc'])('keeps the ghost within half a card of the finger (%s)', (b) => {
    const ghosts = ghostsFor(b);
    expect(ghosts).toHaveLength(b.length + 1);
    for (let y = 400 - ROW / 2; y <= 400 + b.length * ROW + ROW / 2; y += 1) {
      expect(Math.abs(ghosts[nearestSlot(y, ghosts)] - y)).toBeLessThanOrEqual(ROW / 2);
    }
  });

  it('reaches both ends, however far past them the finger is', () => {
    const ghosts = ghostsFor('ccc');
    expect(nearestSlot(-5000, ghosts)).toBe(0);
    expect(nearestSlot(5000, ghosts)).toBe(3);
    expect(nearestSlot(10, ghostsFor(''))).toBe(0);
  });

  it('puts the ghost in the first missed card of a gap, and gives missed cards no gap', () => {
    // First, middle (two of them) and last gap.
    expect(ghostsFor('xccxxcx')).toEqual([400, 576, 664, 928]);
    expect(ghostsFor('cxxc')).toEqual([400, 488, 752]);
  });

  it('stays within a row of the finger beside a missed card', () => {
    const ghosts = ghostsFor('ccxcc');
    for (let y = 400; y <= 400 + 5 * ROW; y += 1) {
      expect(Math.abs(ghosts[nearestSlot(y, ghosts)] - y)).toBeLessThanOrEqual(ROW);
    }
  });

  it('never goes backwards as the finger moves down', () => {
    const ghosts = ghostsFor('xccxxcx');
    let last = 0;
    for (let y = 300; y < 1200; y += 1) {
      const slot = nearestSlot(y, ghosts);
      expect(slot).toBeGreaterThanOrEqual(last);
      last = slot;
    }
    expect(last).toBe(3);
  });

  it('limits scrolling to the first and last card at mid-screen', () => {
    expect(scrollLimits(400, 2000, 600, 900)).toEqual({ min: 100, max: 1700 });
    // Already out in the runway: stay put, and only come back in.
    expect(scrollLimits(400, 2000, 600, 20)).toEqual({ min: 20, max: 1700 });
  });
});
