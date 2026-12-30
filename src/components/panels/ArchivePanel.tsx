import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { GameConfig, HistoricalEvent } from '../../types';
import { getThemeSeedEvent } from '../../utils/themeReplay';
import {
  ArchiveDay,
  ARCHIVE_DAYS,
  buildDayReplayConfig,
  dayBest,
  getArchiveDays,
  isReshuffledReplay,
} from '../../utils/dailyReplay';
import { buildDailyConfig, getDailyPreviewEvent } from '../../utils/dailyConfig';
import { getDailyCadence } from '../../utils/statsStorage';
import { getGameHistory } from '../../utils/gameHistory';
import { getThemeBests, ThemeBest } from '../../utils/themeBests';
import { ArchiveDayShareFacts } from '../../utils/share';
import { getThemeDisplayName } from '../../utils/dailyTheme';
import ArchiveDeckRow, { lockedRowText } from '../ArchiveDeckRow';
import HintStrip from '../HintStrip';
import { tabHintText } from '../../utils/hintCopy';
import { useTabHint } from '../../hooks/useTabHint';
import { useHaptics } from '../../hooks/useHaptics';

/** How long a locked row's reason stays up before it fades by itself. */
export const LOCK_NOTE_MS = 3000;

interface ArchivePanelProps {
  allEvents: HistoricalEvent[];
  /** The player's local date, from `useToday` — never read the clock in here. */
  today: string;
  /** Bumped after every calendar refetch so a theme fetched after boot gets its border. */
  calendarVersion: number;
  onPlay: (config: GameConfig) => void;
  /** Sends a day to a friend; the caller owns the share sheet and the "copied" toast. */
  onShare: (facts: ArchiveDayShareFacts) => void;
  /** A note to open with, from a link to a day that is not out yet. Read once, on mount. */
  initialNote?: string;
  /** Whether this panel is the visible pager tab (see `TimelinePanel`). */
  active?: boolean;
}

/**
 * Archive tab: every daily from the last `ARCHIVE_DAYS` days, laid out on the game's own
 * timeline by date, curated days in a gold border. Tapping a past day plays it (see
 * `utils/dailyReplay.ts`): a missed day counts as that day's daily, a played one is
 * practice, and a curated day deals its theme reshuffled. Today's row plays the ordinary
 * daily until it is played, then locks until tomorrow; tomorrow's daily closes the list
 * as a locked teaser. Tapping a locked row says why, in a pill floating at
 * the foot of the timeline: the list opens scrolled to the bottom, where both locked rows
 * sit, so a pill under the heading would land far from the thumb and, by shrinking the
 * scroll area, push the tapped row off screen.
 *
 * Every day that is out has a button at the end of its card that sends it to a friend: a
 * challenge when there is a score to beat, a plain share when there is not. The link is the
 * day's puzzle number and works long after the day has left this list (`ArchiveDayRoute`).
 *
 * The list opens scrolled to today, the row most players are here for, so the "↑ Earlier"
 * fade works the same way it does in a game.
 */
const ArchivePanel: React.FC<ArchivePanelProps> = ({
  allEvents,
  today,
  calendarVersion,
  onPlay,
  onShare,
  initialNote,
  active = true,
}) => {
  // Hold the rows back until the tab has been shown at least once. Archive sits one panel
  // from the Daily tab, inside Chrome's distance-based lazy-load threshold, so its thumbnails
  // would otherwise start downloading on the home screen. Latched so swiping away doesn't
  // unmount and refetch on return.
  const [hasBeenActive, setHasBeenActive] = useState(active);
  useEffect(() => {
    if (active) setHasBeenActive(true);
  }, [active]);

  const hint = useTabHint('archiveTab', active);

  // Re-read every render, like `getTodayResult()` on the Daily tab: a game just finished
  // writes here, and the pager re-renders on return without any of this panel's deps changing.
  const playedDates = getDailyCadence().playedDates;
  const history = getGameHistory();
  const bests = getThemeBests();
  const days = getArchiveDays(allEvents, today, playedDates);

  const seedEvents = useDaySeedEvents(hasBeenActive, allEvents, today, calendarVersion);

  const { haptics } = useHaptics();
  // `id` restarts the fade timer when the same row is tapped again.
  const [lockNote, setLockNote] = useState<{ text: string; id: number } | null>(() =>
    initialNote ? { text: initialNote, id: 0 } : null
  );
  useEffect(() => {
    if (!lockNote) return;
    const timer = setTimeout(() => setLockNote(null), LOCK_NOTE_MS);
    return () => clearTimeout(timer);
  }, [lockNote]);
  const explainLock = (day: ArchiveDay) => {
    haptics.warning();
    setLockNote((prev) => ({ text: lockedRowText(day), id: (prev?.id ?? 0) + 1 }));
  };

  const playFor = (day: ArchiveDay): (() => void) | undefined => {
    if (day.status === 'replayable') {
      return () => onPlay(buildDayReplayConfig(day.date, allEvents));
    }
    if (day.status === 'today' && !day.played) return () => onPlay(buildDailyConfig());
    return undefined;
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Header — the Daily and Custom pages' heading, so the three play tabs read alike */}
      <div className="mx-auto w-full max-w-sm px-3 text-left mb-3">
        <h1 className="text-5xl font-bold text-text font-display leading-none">Archive</h1>
        <p className="text-text-muted text-sm mt-1 font-body">
          The last {ARCHIVE_DAYS} days. Fill the gaps, beat your best
        </p>
        <HintStrip text={hint.show ? tabHintText('archiveTab') : null} onDismiss={hint.dismiss} />
      </div>

      <div className="flex-1 overflow-hidden">
        {!hasBeenActive ? (
          <div className="h-full" />
        ) : (
          <ArchiveTimeline
            days={days}
            allEventsReady={allEvents.length > 0}
            overlay={
              <HintStrip
                placement="floating"
                icon={Lock}
                text={lockNote?.text ?? null}
                onDismiss={() => setLockNote(null)}
              />
            }
          >
            {days.map((day) => {
              const themeBest =
                day.curated && Object.prototype.hasOwnProperty.call(bests, day.curated.id)
                  ? // eslint-disable-next-line security/detect-object-injection -- guarded above
                    bests[day.curated.id]
                  : undefined;
              const best = dayBest(history, day.date);
              const facts = shareFactsFor(day, themeBest, best);
              return (
                <ArchiveDeckRow
                  key={day.date}
                  day={day}
                  seedEvent={seedEvents.get(day.date) ?? null}
                  themeBest={themeBest}
                  best={day.curated ? undefined : best}
                  onPlay={playFor(day)}
                  onLockedTap={() => explainLock(day)}
                  challenge={facts?.correctCount !== undefined}
                  onShare={facts && (() => onShare(facts))}
                />
              );
            })}
          </ArchiveTimeline>
        )}
      </div>
    </div>
  );
};

/**
 * What a day's button sends, or undefined for tomorrow's teaser, which has nothing to play yet.
 * The score is the one the card shows. Today's card shows none, so today sends today's own
 * result: a curated theme's best could be from another date the theme ran on.
 */
function shareFactsFor(
  day: ArchiveDay,
  themeBest: ThemeBest | undefined,
  best: number | undefined
): ArchiveDayShareFacts | undefined {
  if (day.status === 'upcoming') return undefined;
  const pastCurated = day.status === 'replayable' && !!day.curated;
  const score = pastCurated ? themeBest?.correctCount : best;
  return {
    date: day.date,
    themeName: getThemeDisplayName(day.theme),
    correctCount: day.played ? score : undefined,
    perfect: pastCurated && !!themeBest?.perfect,
    deckOrder: day.curated && isReshuffledReplay(day.cardCount ?? 0) ? 'new' : 'same',
  };
}

/**
 * The card that opened each listed day, keyed by date, filled in one day per task.
 *
 * Each past day's opening card means walking its seven-day recency chain, 28-56 deck builds,
 * and the chain cache memoises only each walk's end, so thirty days cost ~700ms of main
 * thread in one go (measured in Chromium on a laptop-class CPU; a phone is slower). One day
 * per macrotask keeps every task to a few tens of milliseconds, so the tab stays responsive
 * while the art arrives. Newest first: the list opens on today. Nothing starts until the tab
 * has been shown, and a new day or catalogue starts over.
 *
 * The teaser on a curated day shows its theme's seeded opening card; on any other day it is
 * tomorrow's real opening card, the art the Daily tab will front then.
 */
function useDaySeedEvents(
  enabled: boolean,
  allEvents: HistoricalEvent[],
  today: string,
  calendarVersion: number
): Map<string, HistoricalEvent | null> {
  const [byDate, setByDate] = useState(() => new Map<string, HistoricalEvent | null>());
  useEffect(() => {
    setByDate(new Map());
    if (!enabled || allEvents.length === 0) return;
    const queue = getArchiveDays(allEvents, today, []).reverse();
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      const day = queue.shift();
      if (!day) return;
      const event =
        day.status === 'upcoming' && day.curated
          ? getThemeSeedEvent(allEvents, day.curated, day.date)
          : getDailyPreviewEvent(allEvents, day.date);
      setByDate((prev) => new Map(prev).set(day.date, event));
      timer = setTimeout(next);
    };
    timer = setTimeout(next);
    return () => clearTimeout(timer);
    // calendarVersion is the "the calendar changed" signal; the list itself is module state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, allEvents, today, calendarVersion]);
  return byDate;
}

/**
 * The timeline shell: spine, "Earlier"/"Later" fades and a native scroll container, as in
 * `Timeline/Timeline.tsx` but with no drop zone, ghost or tombstones — the rows here are
 * days, not events, which is why `Timeline` itself is not reused. `overlay` is pinned over
 * the shell rather than scrolled with the rows.
 */
const ArchiveTimeline: React.FC<{
  days: ArchiveDay[];
  allEventsReady: boolean;
  overlay?: React.ReactNode;
  children: React.ReactNode;
}> = ({ days, allEventsReady, overlay, children }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const hasScrolledToEndRef = useRef(false);

  // Open at today, once per mount. Rows are fixed-height, so scrollHeight is
  // stable as images lazy-load and the position holds.
  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!container || hasScrolledToEndRef.current || days.length === 0 || !allEventsReady) {
      return;
    }
    container.scrollTop = container.scrollHeight;
    hasScrolledToEndRef.current = true;
  }, [days.length, allEventsReady]);

  return (
    <div className="h-full relative">
      {/* Fixed "Earlier" indicator at top with fade */}
      <div className="absolute top-0 left-0 right-0 z-30 pointer-events-none">
        <div className="h-12 bg-gradient-to-b from-bg to-transparent" />
        <div className="absolute top-2 left-0 right-0 text-center text-text-muted text-sm font-medium font-body">
          ↑ Earlier
        </div>
      </div>

      {/* Vertical timeline line — `board-rail`, exactly as in Timeline.tsx */}
      <div className="board-rail absolute top-0 bottom-0 w-1 bg-accent rounded-full z-0" />

      <div
        ref={scrollRef}
        className="board-center h-full relative z-10 overflow-y-auto timeline-scroll-vertical"
      >
        <div className="relative flex flex-col items-start w-full pt-12 pb-16">{children}</div>
      </div>

      {/* Fixed "Later" indicator at bottom with fade */}
      <div className="absolute bottom-0 left-0 right-0 z-30 pointer-events-none">
        <div className="h-12 bg-gradient-to-t from-bg to-transparent" />
        <div className="absolute bottom-2 left-0 right-0 text-center text-text-muted text-sm font-medium font-body">
          Later ↓
        </div>
      </div>

      {overlay}
    </div>
  );
};

export default ArchivePanel;
