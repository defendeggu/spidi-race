import { describe, expect, it } from 'vitest';
import { sanitizeSubmission } from './leaderboard';
import { emptyLog, hubFacts, logRace, mergeLogs, parseProfile } from './profile';

const id = 'abcdef0123456789';

describe('profiles', () => {
  it('keep what is valid and drop the rest', () => {
    const p = parseProfile({
      id, name: '  Anna <b> ', colour: 'blau', cars: { road: 'kaito', kart: 'kaito', town: 5 },
      log: { races: 2.7, podiums: -1, karts: 'x', tracks: ['alpenpass', 'alpenpass', '../x', 3], best: { alpenpass: 61.5, 'kart:alpenpass': 70, '<b>': 5, canyon: -2 } },
    });
    expect(p).toEqual({
      id, name: 'Anna b', colour: 'blau', cars: { road: 'kaito' },
      log: { ...emptyLog(), races: 2, tracks: ['alpenpass'], best: { alpenpass: 61.5, 'kart:alpenpass': 70 } },
    });
    expect(parseProfile({ id, name: 'Anna', colour: 'red;}' })!.colour).toBe('rot');
    for (const v of [null, 5, {}, { id: 'x', name: 'Anna' }, { id, name: ' <> ' }]) expect(parseProfile(v)).toBeNull();
  });

  it('two devices: nothing gets lost, the faster lap counts', () => {
    const a = { ...emptyLog(), races: 5, stars: 3, tracks: ['alpenpass'], best: { alpenpass: 60, canyon: 80 } };
    const b = { ...emptyLog(), races: 4, parking: 7, tracks: ['canyon'], best: { alpenpass: 58, constructor: 50 } };
    const both = { races: 5, podiums: 0, karts: 0, stars: 3, parking: 7, tracks: ['alpenpass', 'canyon'], best: { alpenpass: 58, canyon: 80, constructor: 50 } };
    expect(mergeLogs(a, b)).toEqual(both);
    expect(mergeLogs(both, b)).toEqual(both);
  });

  it('enters races: karts apart, tracks once, podium only with somebody behind', () => {
    const log = emptyLog();
    logRace(log, { board: 'alpenpass', position: 3, field: 8, bestLap: 60 });
    logRace(log, { board: 'kart:alpenpass', position: 4, field: 8, bestLap: 70.12345 });
    logRace(log, { board: 'kart:alpenpass', position: 1, field: 1, bestLap: 75 });
    logRace(log, { board: 'canyon', position: 2, field: 2, bestLap: 0 });
    expect(log).toEqual({ races: 4, podiums: 1, karts: 2, stars: 0, parking: 0, tracks: ['alpenpass', 'canyon'], best: { alpenpass: 60, 'kart:alpenpass': 70.123 } });
  });
});

it('the leaderboard takes entries with and without a profile', () => {
  const sub = { name: 'Anna', carId: 'falcone', trackId: 'alpenpass', laps: 2, time: 150, bestLap: 70, mode: 'solo' as const };
  expect(sanitizeSubmission(sub)).toEqual(sub);
  expect(sanitizeSubmission({ ...sub, profile: id })).toEqual({ ...sub, profile: id });
  expect(sanitizeSubmission({ ...sub, profile: '<script>' })).toEqual(sub);
});

it('reports what a driver has done to the Spidi Hub', () => {
  const log = { ...emptyLog(), races: 4, karts: 2, podiums: 3, stars: 5, parking: 10, best: { a: 20 } };
  logRace(log, { board: 'kart:speedway', position: 1, field: 4, bestLap: 30 });
  expect(hubFacts(log)).toEqual({ races: 5, tracks: 1, podiums: 4, karts: 3, stars: 5, parking: 10 });
});
