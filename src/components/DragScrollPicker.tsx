import React from 'react';
import { DRAG_SCROLL_SPEEDS, DRAG_SCROLL_STYLES, DragScrollStyle } from '../utils/dragScroll';
import { setDragScrollSettings, useDragScrollSettings } from '../hooks/useDragScrollSettings';

/**
 * TEMPORARY: chooses how the board scrolls under a carried card, so the styles can be compared
 * on a phone. Remove it, `useDragScrollSettings` and `/scroll-lab` once one is chosen.
 *
 * Native selects at 16px, because iOS zooms the page into any smaller field.
 */
const STYLE_NAMES = new Map<DragScrollStyle, string>([
  ['glide', 'Glide'],
  ['step', 'Step'],
  ['strip', 'Side strip'],
  ['off', 'Off'],
]);

const selectClass =
  'pointer-events-auto h-11 w-[104px] rounded-xl border border-border bg-surface px-2 font-body text-base text-text shadow-sm';

const DragScrollPicker: React.FC = () => {
  const { style, speed } = useDragScrollSettings();
  return (
    <>
      <select
        aria-label="Scrolling style"
        className={selectClass}
        value={style}
        onChange={(e) =>
          setDragScrollSettings({ style: DRAG_SCROLL_STYLES.find((s) => s === e.target.value) })
        }
      >
        {DRAG_SCROLL_STYLES.map((s) => (
          <option key={s} value={s}>
            {STYLE_NAMES.get(s)}
          </option>
        ))}
      </select>
      {style !== 'off' && (
        <select
          aria-label="Scrolling speed"
          className={`${selectClass} capitalize`}
          value={speed}
          onChange={(e) =>
            setDragScrollSettings({ speed: DRAG_SCROLL_SPEEDS.find((s) => s === e.target.value) })
          }
        >
          {DRAG_SCROLL_SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s[0].toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>
      )}
    </>
  );
};

export default DragScrollPicker;
