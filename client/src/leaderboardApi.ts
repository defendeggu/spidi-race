import { isAndroidApp } from './androidApp';
import { addLocal, localBoard } from './localBoard';
import type { LeaderboardEntry, LeaderboardSubmission } from '@spidi/shared';

/** Permanent leaderboard of one track on the game server (same host that served the page), in the Android app on the device. */
export async function fetchLeaderboard(trackId: string): Promise<LeaderboardEntry[]> {
  if (isAndroidApp) return localBoard(trackId);
  const res = await fetch(`/api/leaderboard?track=${encodeURIComponent(trackId)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()).entries;
}

/** Submits finished races; resolves with each one's best-lap rank on its track (0 = rejected). */
export async function submitResults(entries: LeaderboardSubmission[]): Promise<number[]> {
  if (isAndroidApp) return addLocal(entries);
  const res = await fetch('/api/leaderboard', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ entries }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()).ranks;
}
