import {
  BRAKE_HOLD_MS,
  BRAKE_PX,
  createDragScroller,
  edgeZoneSize,
  ghostCentres,
  MAX_SPEED,
  nearestSlot,
  scrollLimits,
  scrollSpeed,
} from './dragScroll';

const BOARD = { top: 60, bottom: 660 };
const MID = 360;
const TOP_EDGE = 62;
const BOTTOM_EDGE = 658;
const ROW = 88;

/** A board driven frame by frame, feeding each result back in as the app does. */
function rig(scroll = 1000, hz = 60) {
  const scroller = createDragScroller({ min: 0, max: 2000 });
  const at = { now: 0, scroll, zone: null as string | null };
  const frame = (pointerY: number) => {
    const out = scroller({ now: at.now, pointerY, board: BOARD, scroll: at.scroll });
    at.now += 1000 / hz;
    at.scroll = out.scroll;
    at.zone = out.zone;
  };
  const hold = (pointerY: number, ms: number) => {
    const until = at.now + ms;
    while (at.now < until) frame(pointerY);
  };
  return { at, frame, hold };
}

describe('the board under a carried card', () => {
  it('sizes the edge zones between a floor and a ceiling', () => {
    expect(edgeZoneSize(200)).toBe(72);
    expect(edgeZoneSize(500)).toBe(100);
    expect(edgeZoneSize(1200)).toBe(130);
  });

  it('never moves in the middle', () => {
    const { at, hold } = rig();
    hold(MID, 3000);
    expect(at.scroll).toBe(1000);
    expect(at.zone).toBeNull();
  });

  it('ignores the bottom zone on pickup, until the card has risen above it', () => {
    const { at, hold } = rig();
    hold(750, 200);
    hold(BOTTOM_EDGE, 2000);
    expect(at.scroll).toBe(1000);
    hold(MID, 50);
    hold(BOTTOM_EDGE, 2000);
    expect(at.scroll).toBeGreaterThan(1000);
  });

  it('stops over the hand', () => {
    const { at, hold } = rig();
    hold(MID, 50);
    hold(BOTTOM_EDGE, 330);
    const stopped = at.scroll;
    expect(stopped).toBeGreaterThan(1000);
    hold(700, 1000);
    expect(at.scroll).toBe(stopped);
  });

  it('ends at the limits', () => {
    const { at, hold } = rig(150);
    hold(TOP_EDGE, 4000);
    expect(at.scroll).toBeCloseTo(0, 0);
    expect(at.zone).toBeNull();
  });

  it('is faster nearer the edge, up to a ceiling', () => {
    expect(scrollSpeed(0)).toBeGreaterThan(0);
    expect(scrollSpeed(0.2)).toBeLessThan(scrollSpeed(0.5));
    expect(scrollSpeed(1)).toBe(MAX_SPEED);
  });

  it('eases in rather than lurching', () => {
    const { at, hold } = rig();
    hold(TOP_EDGE, 100);
    expect(1000 - at.scroll).toBeLessThan(6);
  });

  it('travels as far at 120Hz as at 60Hz', () => {
    const [a, b] = [60, 120].map((hz) => {
      const { at, hold } = rig(1000, hz);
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
    expect(before - at.scroll).toBeLessThanOrEqual(MAX_SPEED * 0.05 + 0.01);
  });
});

describe('the brake', () => {
  it('stops the board dead when the finger pulls back, and goes again on a push', () => {
    const { at, hold, frame } = rig();
    hold(90, 1000);
    frame(90 + BRAKE_PX);
    const braked = at.scroll;
    hold(90 + BRAKE_PX, BRAKE_HOLD_MS - 50);
    expect(at.scroll).toBe(braked);
    hold(88, 300);
    expect(at.scroll).toBeLessThan(braked);
  });

  it('stays on all the way back to the middle', () => {
    const { at, hold, frame } = rig();
    hold(TOP_EDGE, 1000);
    frame(TOP_EDGE + BRAKE_PX);
    const braked = at.scroll;
    for (let y = TOP_EDGE + BRAKE_PX; y < MID; y += 2) frame(y);
    expect(at.scroll).toBe(braked);
  });

  it('comes off when the finger holds still', () => {
    const { at, hold, frame } = rig();
    hold(90, 500);
    frame(100);
    const braked = at.scroll;
    hold(100, BRAKE_HOLD_MS + 500);
    expect(at.scroll).toBeLessThan(braked);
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
