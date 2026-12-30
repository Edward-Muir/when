import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ArchiveDayRoute from './ArchiveDayRoute';
import HomeRoute from '../pages/Home';

jest.mock('../App', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => (
    <pre>
      {JSON.stringify({
        tab: props.initialTab,
        day: props.autoStartDay,
        daily: props.autoStartDaily,
        note: props.archiveNote,
      })}
    </pre>
  ),
}));

const openAt = (path: string) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/:tab?" element={<HomeRoute />} />
        <Route path="/archive/:day" element={<ArchiveDayRoute />} />
      </Routes>
    </MemoryRouter>
  );
  return JSON.parse(screen.getByText(/^\{/).textContent ?? '{}');
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 29, 12));
});
afterEach(() => jest.useRealTimers());

describe('ArchiveDayRoute', () => {
  it('starts the day the number names', () => {
    expect(openAt('/archive/165')).toEqual({ tab: 'archive', day: '2026-12-09' });
  });

  it('starts a day older than the list', () => {
    expect(openAt('/archive/10')).toEqual({ tab: 'archive', day: '2026-07-07' });
  });

  it("plays today's number as the ordinary daily", () => {
    expect(openAt('/archive/185')).toEqual({ tab: 'archive', daily: true });
  });

  it('opens the Archive with a note for a day that is not out yet', () => {
    expect(openAt('/archive/186')).toEqual({ tab: 'archive', note: 'Deck #186 opens Dec 30' });
  });

  it('goes home for anything else', () => {
    expect(openAt('/archive/nonsense')).toEqual({ tab: 'home' });
  });
});
