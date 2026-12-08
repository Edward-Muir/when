import { useEffect } from 'react';
import { rootStyling, type DepthSettings } from './params';

const MOVING_ATTR = 'data-depth-moving';
/** How long after the last scroll event the board counts as at rest, ms. */
const REST_MS = 160;

/**
 * Puts the rig's settings on `<html>` (see `rootStyling`) and takes every one of them off again
 * when the rig unmounts, so nothing follows the player back into the game.
 */
export function useDepthRoot(settings: DepthSettings): void {
  useEffect(() => {
    const root = document.documentElement;
    const { attrs, vars } = rootStyling(settings);
    attrs.forEach(([name, on]) => root.toggleAttribute(name, on));
    vars.forEach(([name, value]) => {
      if (value === null) root.style.removeProperty(name);
      else root.style.setProperty(name, value);
    });
    return () => {
      attrs.forEach(([name]) => root.removeAttribute(name));
      vars.forEach(([name]) => root.style.removeProperty(name));
    };
  }, [settings]);
}

/**
 * Marks `<html>` while the board is scrolling, so the lean can lie flat until it stops (the
 * advice the timeline wheel left behind). One attribute flip at each end of a scroll, nothing
 * per frame.
 */
export function useBoardMoving(active: boolean): void {
  useEffect(() => {
    if (!active) return undefined;
    const root = document.documentElement;
    let timer = 0;
    let moving = false;
    const rest = () => {
      moving = false;
      root.removeAttribute(MOVING_ATTR);
    };
    const onScroll = (e: Event) => {
      if (!(e.target instanceof Element) || !e.target.matches('[data-board-scroller]')) return;
      if (!moving) root.setAttribute(MOVING_ATTR, '');
      moving = true;
      window.clearTimeout(timer);
      timer = window.setTimeout(rest, REST_MS);
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true });
      window.clearTimeout(timer);
      rest();
    };
  }, [active]);
}
