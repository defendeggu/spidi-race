import { CARS } from './cars';
import { KART_PREFIX } from './leaderboard';
import type { CarClass } from './track';

/** Player profiles: name, colour, last cars and driver's log. Kept in the browser and on the game server. */

/** Colours of the players in lobby and menus; stored by id, so the list can grow anywhere. */
export const PROFILE_COLOURS = [
  { id: 'rot', name: 'Rot', hex: '#ff4b3e' },
  { id: 'blau', name: 'Blau', hex: '#3d9bff' },
  { id: 'gruen', name: 'Grün', hex: '#3ad16b' },
  { id: 'gelb', name: 'Gelb', hex: '#ffd23f' },
  { id: 'violett', name: 'Violett', hex: '#b07bff' },
  { id: 'orange', name: 'Orange', hex: '#ff9a2e' },
  { id: 'tuerkis', name: 'Türkis', hex: '#22d3c5' },
  { id: 'pink', name: 'Pink', hex: '#ff7ac0' },
] as const;
export type ProfileColour = (typeof PROFILE_COLOURS)[number]['id'];

export const isProfileColour = (v: unknown): v is ProfileColour => PROFILE_COLOURS.some((c) => c.id === v);
export const colourHex = (id: unknown) => PROFILE_COLOURS.find((c) => c.id === id)?.hex ?? '#8a94c4';

/** What a driver has done; every figure only ever grows, best laps only get faster. */
export interface DriverLog {
  /** finished races, kart races included */
  races: number;
  /** among the first three, with at least one car behind */
  podiums: number;
  karts: number;
  /** stars and parking bays reached in the practice town */
  stars: number;
  parking: number;
  /** ids of the tracks finished at least once */
  tracks: string[];
  /** fastest lap (s) per board: a track, or 'kart:<track>' */
  best: Record<string, number>;
}

export interface Profile {
  id: string;
  name: string;
  colour: ProfileColour;
  /** last chosen car per class */
  cars: Partial<Record<CarClass, string>>;
  log: DriverLog;
}

export const MAX_PROFILES = 50;
export const NAME_LENGTH = 16;
export const isProfileId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{8,40}$/.test(v);

/** A name without control characters and markup, at most NAME_LENGTH long; '' if nothing is left. */
export function cleanName(v: unknown) {
  if (typeof v !== 'string') return '';
  return [...v.slice(0, 200).normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_LENGTH).join('').trim();
}

export const emptyLog = (): DriverLog => ({ races: 0, podiums: 0, karts: 0, stars: 0, parking: 0, tracks: [], best: {} });

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(Math.min(1e6, Math.max(0, v))) : 0);
const TRACK_ID = /^[a-z0-9-]{1,40}$/;
const isBoard = (k: string) => TRACK_ID.test(k.startsWith(KART_PREFIX) ? k.slice(KART_PREFIX.length) : k);

function parseLog(v: unknown): DriverLog {
  const o = obj(v), best: Record<string, number> = {};
  for (const [k, t] of Object.entries(obj(o.best)).slice(0, 200)) if (isBoard(k) && typeof t === 'number' && t > 0 && t <= 3600) best[k] = t;
  const tracks = Array.isArray(o.tracks) ? [...new Set(o.tracks.filter((t): t is string => typeof t === 'string' && TRACK_ID.test(t)))].slice(0, 100) : [];
  return { races: count(o.races), podiums: count(o.podiums), karts: count(o.karts), stars: count(o.stars), parking: count(o.parking), tracks, best };
}

/** Reads a profile from storage or the network, null if it is none. */
export function parseProfile(v: unknown): Profile | null {
  const o = obj(v), name = cleanName(o.name);
  if (!isProfileId(o.id) || !name) return null;
  const cars: Profile['cars'] = {};
  for (const [cls, id] of Object.entries(obj(o.cars))) {
    const car = CARS.find((c) => c.id === id);
    if (car && (car.class ?? 'road') === cls) cars[cls as CarClass] = car.id;
  }
  return { id: o.id, name, colour: isProfileColour(o.colour) ? o.colour : PROFILE_COLOURS[0].id, cars, log: parseLog(o.log) };
}

/** The better of two states of a log, for a profile that was driven with on two devices. */
export function mergeLogs(a: DriverLog, b: DriverLog): DriverLog {
  const best = { ...a.best };
  for (const [k, t] of Object.entries(b.best)) best[k] = Object.hasOwn(best, k) ? Math.min(best[k], t) : t;
  const max = (k: 'races' | 'podiums' | 'karts' | 'stars' | 'parking') => Math.max(a[k], b[k]);
  return { races: max('races'), podiums: max('podiums'), karts: max('karts'), stars: max('stars'), parking: max('parking'), tracks: [...new Set([...a.tracks, ...b.tracks])], best };
}

/** Enters a finished race. board: leaderboard id of the track, field: number of cars in the result. */
export function logRace(log: DriverLog, r: { board: string; position: number; field: number; bestLap: number }) {
  const kart = r.board.startsWith(KART_PREFIX), track = kart ? r.board.slice(KART_PREFIX.length) : r.board;
  log.races++;
  if (kart) log.karts++;
  // alone on the track, or last of three, is no podium
  if (r.position <= 3 && r.position < r.field) log.podiums++;
  if (!log.tracks.includes(track)) log.tracks.push(track);
  if (r.bestLap > 0 && !(Object.hasOwn(log.best, r.board) && log.best[r.board] <= r.bestLap)) log.best[r.board] = Math.round(r.bestLap * 1000) / 1000;
}

/** What the Spidi Hub learns about a driver; every figure only ever grows. */
export const hubFacts = (log: DriverLog) => ({ races: log.races, tracks: log.tracks.length, podiums: log.podiums, karts: log.karts, stars: log.stars, parking: log.parking });
