import React from 'react';
import { Moon, RefreshCw, Sun } from 'lucide-react';
import {
  isPreset,
  PRESETS,
  RANGES,
  toggleFx,
  type DepthFx,
  type DepthSettings,
  type Preset,
  type Range,
} from './params';

const chip = (active: boolean) =>
  `min-h-[44px] rounded-xl border px-3 py-1.5 text-sm transition-colors active:scale-95 ${
    active
      ? 'border-accent bg-accent text-white'
      : 'border-border bg-surface text-text hover:bg-border'
  }`;

interface SliderProps {
  label: string;
  range: Range;
  value: number;
  unit: string;
  disabled: boolean;
  onChange: (patch: Record<string, string>) => void;
}

const Slider: React.FC<SliderProps> = ({ label, range, value, unit, disabled, onChange }) => (
  <label className={`block text-sm ${disabled ? 'opacity-40' : ''}`}>
    <span className="flex items-baseline justify-between gap-3">
      <span className="text-text-muted">{label}</span>
      <span className="font-mono text-xs text-text">
        {value}
        {unit}
      </span>
    </span>
    <input
      type="range"
      min={range.min}
      max={range.max}
      step={range.step}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange({ [range.key]: e.target.value })}
      className="h-11 w-full accent-accent"
    />
  </label>
);

interface TechniqueProps {
  fx: DepthFx;
  name: string;
  motion: string;
  settings: DepthSettings;
  onChange: (patch: Record<string, string>) => void;
  children?: React.ReactNode;
  blurb: string;
}

const Technique: React.FC<TechniqueProps> = ({
  fx,
  name,
  motion,
  blurb,
  settings,
  onChange,
  children,
}) => {
  const on = settings.on.has(fx);
  return (
    <section className="space-y-2 rounded-xl border border-border p-3" data-depth-technique={fx}>
      <div className="flex items-center justify-between gap-3">
        <button
          className={chip(on)}
          aria-pressed={on}
          onClick={() => onChange({ fx: toggleFx(settings.on, fx) })}
        >
          {name}
        </button>
        <span className="text-right font-mono text-xs text-text-muted">{motion}</span>
      </div>
      <p className="max-w-prose text-sm leading-relaxed text-text-muted">{blurb}</p>
      {children}
    </section>
  );
};

interface DepthControlsProps {
  settings: DepthSettings;
  isDark: boolean;
  /** False where the paintings are being driven from script instead of a scroll timeline. */
  nativeArt: boolean;
  onChange: (patch: Record<string, string>) => void;
  onDeal: () => void;
}

const presetPatch = (preset: Preset): Record<string, string> => ({
  ...preset.set,
  fx: preset.fx.join(','),
});

/** The rig's panel: beside the phone on a wide screen, in a bottom sheet on a phone. */
const DepthControls: React.FC<DepthControlsProps> = ({
  settings,
  isDark,
  nativeArt,
  onChange,
  onDeal,
}) => {
  const off = (fx: DepthFx) => !settings.on.has(fx);
  return (
    <div className="space-y-4 font-body text-text">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Depth lab</h1>
        <div className="flex gap-2">
          <button
            onClick={onDeal}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface hover:bg-border active:scale-95"
            aria-label="Deal again"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
          <button
            onClick={() => onChange({ theme: isDark ? 'light' : 'dark' })}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface hover:bg-border active:scale-95"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <p className="max-w-prose text-sm leading-relaxed text-text-muted">
        A real game, with four ways of giving it depth. Each can be on by itself or with the others.
        In all but the last, every row still moves exactly with the finger and nothing changes size
        while the board scrolls.
      </p>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            className={chip(isPreset(settings.on, preset))}
            onClick={() => onChange(presetPatch(preset))}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <Technique
        fx="elev"
        name="Elevation"
        motion="no motion"
        blurb="One light and four heights: the board, the cards lying on it, the hand, the card being carried. Placed cards get a contact shadow and a lit top edge; the hand shades the near edge of the board."
        settings={settings}
        onChange={onChange}
      >
        <Slider
          label="Reach of the shadows"
          range={RANGES.elev}
          value={settings.elev}
          unit="×"
          disabled={off('elev')}
          onChange={onChange}
        />
      </Technique>

      <Technique
        fx="art"
        name="Paintings behind glass"
        motion="a few px, inside the frame"
        blurb="Each painting sits a little behind its frame and drifts as the row crosses the board. The frame, the title, the year and the rail do not move any differently."
        settings={settings}
        onChange={onChange}
      >
        <Slider
          label="Drift each way"
          range={RANGES.art}
          value={settings.art}
          unit="px"
          disabled={off('art')}
          onChange={onChange}
        />
        {!nativeArt && (
          <p className="text-xs text-text-muted">
            Driven from script here: this browser has no scroll-driven animations.
          </p>
        )}
      </Technique>

      <Technique
        fx="carry"
        name="Lift and set down"
        motion="only the card in the fingers"
        blurb="The carried card is held higher: larger, with a shadow that falls further, and a slight lean as it is moved sideways. On a drop it comes down onto the board and its shadow closes up under it."
        settings={settings}
        onChange={onChange}
      >
        <Slider
          label="Lift (the game's is 1.05)"
          range={RANGES.lift}
          value={settings.lift}
          unit="×"
          disabled={off('carry')}
          onChange={onChange}
        />
        <Slider
          label="Lean when moved sideways"
          range={RANGES.sway}
          value={settings.sway}
          unit="°"
          disabled={off('carry')}
          onChange={onChange}
        />
        <Slider
          label="Time to set down (the game's is 130)"
          range={RANGES.settle}
          value={settings.settle}
          unit="ms"
          disabled={off('carry')}
          onChange={onChange}
        />
      </Technique>

      <Technique
        fx="lean"
        name="Board leans away"
        motion="changes row size: the risky one"
        blurb="The board hinges at the hand and tips back, so the far end is smaller. This is the closest to a board on a table, and it is also what the timeline wheel did: far rows move slower than the finger. Try it last."
        settings={settings}
        onChange={onChange}
      >
        <Slider
          label="Tilt"
          range={RANGES.lean}
          value={settings.lean}
          unit="°"
          disabled={off('lean')}
          onChange={onChange}
        />
        <button
          className={chip(settings.flat)}
          aria-pressed={settings.flat}
          disabled={off('lean')}
          onClick={() => onChange({ flat: settings.flat ? '0' : '1' })}
        >
          Lie flat while scrolling
        </button>
      </Technique>

      <section className="space-y-2 rounded-xl border border-border p-3">
        <Slider
          label="Cards on the board at the deal"
          range={RANGES.n}
          value={settings.seated}
          unit=""
          disabled={false}
          onChange={onChange}
        />
      </section>
    </div>
  );
};

export default DepthControls;
