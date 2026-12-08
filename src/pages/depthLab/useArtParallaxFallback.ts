import { useEffect } from 'react';

const SCROLLER = '[data-board-scroller]';
const CARD = '[data-board-card]';
const ART = `${CARD} img.card-art-fade`;

export function supportsViewTimeline(): boolean {
  return typeof CSS !== 'undefined' && CSS.supports('animation-timeline: view()');
}

/**
 * Where a card is on its way across the board: 0 as it enters at the bottom, 1 as it leaves at
 * the top. The same progress a CSS `view()` timeline reports.
 */
type Span = { top: number; height: number };

export function crossing(board: Span, card: Span): number {
  const p = (board.top + board.height - card.top) / (board.height + card.height);
  return Math.max(0, Math.min(1, p));
}

/**
 * "Paintings behind glass" for a browser without scroll-driven animations (Safari before 26,
 * Firefox): the same drift, written from script once per frame while the board scrolls.
 *
 * Every rect is read before any transform is written, and each value goes straight onto the one
 * `img` that uses it. The timeline wheel's first driver set custom properties on the rows
 * instead, which restyled every element of every row on every frame (docs/ui-redesign).
 */
export function useArtParallaxFallback(active: boolean, reach: number, forced: boolean): void {
  useEffect(() => {
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!active || still || (!forced && supportsViewTimeline())) return undefined;
    let frame = 0;

    const paint = () => {
      frame = 0;
      const scroller = document.querySelector<HTMLElement>(SCROLLER);
      if (!scroller) return;
      const board = scroller.getBoundingClientRect();
      const arts = Array.from(scroller.querySelectorAll<HTMLImageElement>(ART));
      const moves = arts.map((img): [HTMLImageElement, number] => {
        const card = img.closest(CARD)?.getBoundingClientRect();
        return [img, card ? (2 * crossing(board, card) - 1) * reach : 0];
      });
      moves.forEach(([img, shift]) => {
        img.style.transform = `translateY(${shift.toFixed(2)}px)`;
      });
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(paint);
    };

    // Rows arrive and leave as the game is played, and the board scrolls itself after a miss.
    const rows = new MutationObserver(schedule);
    rows.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    schedule();

    return () => {
      rows.disconnect();
      document.removeEventListener('scroll', schedule, { capture: true });
      window.removeEventListener('resize', schedule);
      window.cancelAnimationFrame(frame);
      document.querySelectorAll<HTMLImageElement>(ART).forEach((img) => {
        img.style.transform = '';
      });
    };
  }, [active, reach, forced]);
}
