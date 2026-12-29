import { useSyncExternalStore } from 'react';
import {
  DEFAULT_DRAG_SCROLL,
  DRAG_SCROLL_SPEEDS,
  DRAG_SCROLL_STYLES,
  DragScrollSettings,
} from '../utils/dragScroll';
import { readJson, writeJson } from '../utils/storage';

/**
 * TEMPORARY, with `DragScrollPicker`: which way of scrolling under a carried card is being
 * tried. One value for the page, since the picker and the drag both read it. Once a style is
 * chosen this goes, and `useDragScroll` takes a constant.
 */
const KEY = 'when-drag-scroll';

function parse(raw: unknown): DragScrollSettings {
  const stored = (raw ?? {}) as Partial<Record<keyof DragScrollSettings, unknown>>;
  return {
    style: DRAG_SCROLL_STYLES.find((s) => s === stored.style) ?? DEFAULT_DRAG_SCROLL.style,
    speed: DRAG_SCROLL_SPEEDS.find((s) => s === stored.speed) ?? DEFAULT_DRAG_SCROLL.speed,
  };
}

let current: DragScrollSettings | null = null;
const listeners = new Set<() => void>();

function getSettings(): DragScrollSettings {
  current ??= readJson(KEY, DEFAULT_DRAG_SCROLL, parse);
  return current;
}

export function setDragScrollSettings(patch: Partial<DragScrollSettings>): void {
  current = { ...getSettings(), ...patch };
  writeJson(KEY, current, 'drag scrolling choice');
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDragScrollSettings(): DragScrollSettings {
  return useSyncExternalStore(subscribe, getSettings);
}
