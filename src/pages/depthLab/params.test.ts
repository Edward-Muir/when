import { DEFAULT_DEPTH } from '../../components/depthTuning';
import { carryTuning, isPreset, PRESETS, readDepth, rootStyling, toggleFx } from './params';
import { crossing } from './useArtParallaxFallback';

const read = (query: string) => readDepth(new URLSearchParams(query));

describe('the depth rig', () => {
  // The carried card reads these in the game, where no provider is mounted. They are what the
  // game did before the rig existed; changing them changes the game.
  it('leaves the game its own lift and no lean', () => {
    expect(DEFAULT_DEPTH).toEqual({ lift: 1.05, lean: 0 });
  });

  it('opens as the flat game', () => {
    const s = read('');
    expect(s.on.size).toBe(0);
    expect(carryTuning(s)).toBe(DEFAULT_DEPTH);
    const { attrs, vars } = rootStyling(s);
    expect(attrs.every(([, on]) => !on)).toBe(true);
    expect(vars.every(([, value]) => value === null)).toBe(true);
  });

  it('reads only the techniques it knows, in a fixed order', () => {
    const s = read('fx=lean,nonsense,elev');
    expect([...s.on]).toEqual(['elev', 'lean']);
    expect(toggleFx(s.on, 'art')).toBe('elev,art,lean');
    expect(toggleFx(s.on, 'elev')).toBe('lean');
  });

  it('clamps a strength to its range and falls back on rubbish', () => {
    expect(read('lift=9').lift).toBe(1.14);
    expect(read('lift=1').lift).toBe(1.05);
    expect(read('lean=abc').lean).toBe(3);
    expect(read('n=').seated).toBe(10);
  });

  it('hands the carried card the rig values only while its technique is on', () => {
    expect(carryTuning(read('lift=1.1&sway=2'))).toBe(DEFAULT_DEPTH);
    expect(carryTuning(read('fx=carry&lift=1.1&sway=2'))).toEqual({ lift: 1.1, lean: 2 });
  });

  it('sets a custom property only for a technique that is on', () => {
    const { attrs, vars } = rootStyling(read('fx=art,carry&art=4&lift=1.1&settle=200'));
    expect(attrs.filter(([, on]) => on).map(([name]) => name)).toEqual([
      'data-depth-art',
      'data-depth-carry',
    ]);
    expect(Object.fromEntries(vars)).toEqual({
      '--depth-elev': null,
      '--depth-art': '4px',
      '--depth-carry': '2.00',
      '--depth-settle-ms': '200',
      '--depth-lean': null,
    });
  });

  it('lies flat while scrolling unless told otherwise', () => {
    expect(read('fx=lean').flat).toBe(true);
    expect(read('fx=lean&flat=0').flat).toBe(false);
  });

  it('recognises each preset from the techniques that are on', () => {
    PRESETS.forEach((preset) => {
      const s = read(`fx=${preset.fx.join(',')}`);
      expect(PRESETS.filter((p) => isPreset(s.on, p)).map((p) => p.id)).toEqual([preset.id]);
    });
  });

  it('measures a card crossing the board from 0 at the bottom to 1 at the top', () => {
    const board = { top: 100, height: 600 };
    expect(crossing(board, { top: 700, height: 96 })).toBe(0);
    expect(crossing(board, { top: 4, height: 96 })).toBe(1);
    expect(crossing(board, { top: 352, height: 96 })).toBeCloseTo(0.5);
    expect(crossing(board, { top: 2000, height: 96 })).toBe(0);
  });
});
