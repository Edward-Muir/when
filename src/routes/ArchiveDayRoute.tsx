import { useCallback, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import App from '../App';
import { resolveArchiveLink } from '../utils/dailyReplay';
import { getLocalDateString } from '../utils/puzzleDate';
import { formatShareDate } from '../utils/share';

/**
 * `/archive/<puzzle number>`: one day's deck, the link an Archive card shares. A past day
 * starts at once, however old it is. Today's number is the ordinary daily. A day that is not
 * out yet lands on the Archive with a note saying when it opens, and says nothing about its
 * theme. Leaving the game goes to the Archive, where the day is listed with its new score.
 */
export default function ArchiveDayRoute() {
  const { day } = useParams<{ day: string }>();
  const navigate = useNavigate();
  // Read once: midnight passing mid-game must not turn the day being played into another.
  const [today] = useState(() => getLocalDateString());
  const goToArchive = useCallback(() => navigate('/archive', { replace: true }), [navigate]);

  const link = resolveArchiveLink(day, today);
  switch (link.kind) {
    case 'past':
      return (
        <App
          key={link.date}
          initialTab="archive"
          autoStartDay={link.date}
          onNavigateHome={goToArchive}
        />
      );
    case 'today':
      return <App key="today" initialTab="archive" autoStartDaily onNavigateHome={goToArchive} />;
    case 'upcoming':
      return (
        <Navigate
          to="/archive"
          replace
          state={{ archiveNote: `Deck #${Number(day)} opens ${formatShareDate(link.date)}` }}
        />
      );
    default:
      return <Navigate to="/" replace />;
  }
}
