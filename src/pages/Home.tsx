import React from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import App from '../App';
import { navForPath } from '../components/TopBar';

/**
 * The home screen at `/`, `/archive`, `/custom`, `/stats` and `/timeline`: one route, one
 * `App`, opened on the tab the path names. One route rather than five so the URL can follow the pager as
 * the player swipes without remounting the whole home screen (`ModeSelect` replaces the
 * path on each tab change). Any other single segment falls back to `/`, as the catch-all
 * route does for deeper paths.
 */
const HomeRoute: React.FC = () => {
  const { tab } = useParams();
  // Left by `ArchiveDayRoute` for a link to a day that is not out yet.
  const { state } = useLocation() as { state: { archiveNote?: string } | null };
  // Achievements live on the Stats tab; `/achievements` links and bookmarks land there.
  if (tab === 'achievements') return <Navigate to="/stats" replace />;
  const key = navForPath(`/${tab ?? ''}`);
  if (!key) return <Navigate to="/" replace />;
  return <App initialTab={key} archiveNote={state?.archiveNote} />;
};

export default HomeRoute;
