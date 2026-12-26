import { boardSort, rankEntries, sanitizeSubmission, type LeaderboardEntry, type LeaderboardSubmission } from '@spidi/shared';

/** The leaderboard of the Android app: there is no server, so the results stay on the device. */

const KEY = 'spidi-race-board';
/** results kept per ranking (best lap, and total time per number of laps) */
const KEEP = 50;

function load(): LeaderboardEntry[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/** Results of one track. */
export const localBoard = (trackId: string) => load().filter((e) => e.trackId === trackId);

/** Saves plausible results; returns each one's rank on its track (0 = rejected). */
export function addLocal(subs: LeaderboardSubmission[]): number[] {
  const all = load(), date = new Date().toISOString();
  const added = subs.map((s, k) => {
    const clean = sanitizeSubmission(s);
    if (!clean) return null;
    const e: LeaderboardEntry = { ...clean, id: `${Date.now()}-${k}-${Math.random().toString(36).slice(2, 8)}`, date };
    all.push(e);
    return e;
  });
  const keep = new Set<LeaderboardEntry>();
  for (const track of new Set(all.map((e) => e.trackId))) {
    rankEntries(all, track, 'bestLap').slice(0, KEEP).forEach((e) => keep.add(e));
    for (const laps of new Set(all.filter((e) => e.trackId === track).map((e) => e.laps))) rankEntries(all, track, 'time', laps).slice(0, KEEP).forEach((e) => keep.add(e));
  }
  localStorage.setItem(KEY, JSON.stringify(all.filter((e) => keep.has(e))));
  return added.map((e) => (e ? rankEntries(all, e.trackId, boardSort(e.trackId), e.laps).indexOf(e) + 1 : 0));
}
