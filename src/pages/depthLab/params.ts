import { DEFAULT_DEPTH, type DepthTuning } from '../../components/depthTuning';

/**
 * The depth rig's settings, all of them in the URL so a setup can be bookmarked, sent to a
 * phone, or addressed by a screenshot script. Nothing in the game imports this file.
 *
 *   ?fx=elev,art,carry,lean   which techniques are on (any combination; none is the flat game)
 *   ?elev=<0.5..2.5>          Elevation: how far the shadows reach, 1 is the designed amount
 *   ?art=<1..10>              Paintings behind glass: how far the art drifts, px each way
 *   ?lift=<1.05..1.14>        Lift and set down: the carried card's scale (the game's is 1.05)
 *   ?sway=<0..4>              ...its lean with sideways speed, degrees
 *   ?settle=<130..300>        ...how long it takes to seat itself, ms (the game's is 130)
 *   ?lean=<1..7>              Board leans away: the tilt, degrees
 *   ?flat=0                   ...keep the tilt while the board scrolls (it flattens by default)
 *   ?n=<1..24>                cards already on the board when the game starts
 *   ?theme=light|dark
 *   ?bare=1                   the game only, no controls
 *   ?artjs=1                  drive the paintings from script even where CSS could (to test the
 *                             fallback an older Safari gets)
 */

export type DepthFx = 'elev' | 'art' | 'carry' | 'lean';

export const DEPTH_FX: readonly DepthFx[] = ['elev', 'art', 'carry', 'lean'];

export interface DepthSettings {
  on: ReadonlySet<DepthFx>;
  elev: number;
  art: number;
  lift: number;
  sway: number;
  settle: number;
  lean: number;
  flat: boolean;
  seated: number;
  bare: boolean;
  artScripted: boolean;
  theme: 'light' | 'dark' | null;
}

export interface Range {
  key: 'elev' | 'art' | 'lift' | 'sway' | 'settle' | 'lean' | 'n';
  min: number;
  max: number;
  step: number;
  fallback: number;
}

export const RANGES: Readonly<Record<Range['key'], Range>> = {
  elev: { key: 'elev', min: 0.5, max: 2.5, step: 0.1, fallback: 1 },
  art: { key: 'art', min: 1, max: 10, step: 1, fallback: 5 },
  lift: { key: 'lift', min: 1.05, max: 1.14, step: 0.01, fallback: 1.09 },
  sway: { key: 'sway', min: 0, max: 4, step: 0.5, fallback: 1.5 },
  settle: { key: 'settle', min: 130, max: 300, step: 10, fallback: 190 },
  lean: { key: 'lean', min: 1, max: 7, step: 0.5, fallback: 3 },
  n: { key: 'n', min: 1, max: 24, step: 1, fallback: 10 },
};

function readRange(params: URLSearchParams, range: Range): number {
  const raw = params.get(range.key);
  const n = raw === null || raw === '' ? Number.NaN : Number(raw);
  if (!Number.isFinite(n)) return range.fallback;
  return Math.max(range.min, Math.min(range.max, n));
}

function readFx(raw: string | null): Set<DepthFx> {
  const asked = new Set((raw ?? '').split(','));
  return new Set(DEPTH_FX.filter((fx) => asked.has(fx)));
}

export function readDepth(params: URLSearchParams): DepthSettings {
  const theme = params.get('theme');
  return {
    on: readFx(params.get('fx')),
    elev: readRange(params, RANGES.elev),
    art: readRange(params, RANGES.art),
    lift: readRange(params, RANGES.lift),
    sway: readRange(params, RANGES.sway),
    settle: readRange(params, RANGES.settle),
    lean: readRange(params, RANGES.lean),
    flat: params.get('flat') !== '0',
    seated: Math.round(readRange(params, RANGES.n)),
    bare: params.get('bare') === '1',
    artScripted: params.get('artjs') === '1',
    theme: theme === 'light' || theme === 'dark' ? theme : null,
  };
}

/** The `fx` param with one technique switched. Kept in `DEPTH_FX` order so URLs are stable. */
export function toggleFx(on: ReadonlySet<DepthFx>, fx: DepthFx): string {
  return DEPTH_FX.filter((f) => (f === fx ? !on.has(f) : on.has(f))).join(',');
}

export interface Preset {
  id: string;
  label: string;
  fx: readonly DepthFx[];
  /** Strengths the preset sets; anything it does not name keeps its current value. */
  set?: Readonly<Record<string, string>>;
}

export const PRESETS: readonly Preset[] = [
  { id: 'off', label: 'Flat (today)', fx: [] },
  { id: 'elev', label: 'Elevation', fx: ['elev'] },
  { id: 'art', label: 'Paintings', fx: ['art'] },
  { id: 'carry', label: 'Lift & set down', fx: ['carry'] },
  { id: 'lean', label: 'Board leans', fx: ['lean'] },
  {
    id: 'tabletop',
    label: 'Tabletop (all but the lean)',
    fx: ['elev', 'art', 'carry'],
    set: { elev: '1', art: '4', lift: '1.08', sway: '1', settle: '180' },
  },
];

export function isPreset(on: ReadonlySet<DepthFx>, preset: Preset): boolean {
  return on.size === preset.fx.length && preset.fx.every((fx) => on.has(fx));
}

/** What the carried card is told, through `DepthTuningContext`. The game's own values when off. */
export function carryTuning(s: DepthSettings): DepthTuning {
  return s.on.has('carry') ? { lift: s.lift, lean: s.sway } : DEFAULT_DEPTH;
}

/**
 * What goes on `<html>`: one `data-depth-*` attribute per technique that is on, and the custom
 * properties depth.css reads. On the root because the carried card and the insertion marker are
 * portalled to `body`, outside anything the rig renders. Written once per change of setting,
 * never per scroll frame.
 *
 * `--depth-carry` is the carried card's height in units of the game's own 5% lift.
 */
export function rootStyling(s: DepthSettings): {
  attrs: [name: string, on: boolean][];
  vars: [name: string, value: string | null][];
} {
  const carry = s.on.has('carry');
  return {
    attrs: [
      ...DEPTH_FX.map((fx): [string, boolean] => [`data-depth-${fx}`, s.on.has(fx)]),
      ['data-depth-art-js', s.on.has('art') && s.artScripted],
    ],
    vars: [
      ['--depth-elev', s.on.has('elev') ? String(s.elev) : null],
      ['--depth-art', s.on.has('art') ? `${s.art}px` : null],
      ['--depth-carry', carry ? ((s.lift - 1) / 0.05).toFixed(2) : null],
      ['--depth-settle-ms', carry ? String(s.settle) : null],
      ['--depth-lean', s.on.has('lean') ? `${s.lean}deg` : null],
    ],
  };
}
