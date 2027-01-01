import { isProfileId, TRACK_DEFS, type CarClass, type LobbyPlayer, type TownTask } from '@spidi/shared';
import { DEVICE_CHOICES, type DeviceChoice } from '../devices';
import type { PadThrottle } from '../padMapping';
import { MAX_LOCAL } from '../splitLayout';

/** a player's preferences: carId is the road car, offroadCarId / microCarId / townCarId the cars of the other classes */
export type PlayerPref = LobbyPlayer & { offroadCarId?: string; microCarId?: string; townCarId?: string; kartCarId?: string };

/** the preference field holding the player's car for each class */
export const CAR_PREF = { road: 'carId', offroad: 'offroadCarId', micro: 'microCarId', town: 'townCarId', kart: 'kartCarId' } as const satisfies Record<CarClass, keyof PlayerPref>;

export type TrafficLevel = 'off' | 'few' | 'many';

/** graphics: 'auto' = low on phones and tablets, high elsewhere */
export type GraphicsLevel = 'auto' | 'high' | 'low';

export interface Prefs {
  /** always MAX_LOCAL entries */
  players: PlayerPref[];
  /** profile on each seat, null: guest with the name and cars from `players` */
  seats: (string | null)[];
  /** the names from before the profiles are not offered any more */
  profilesAsked: boolean;
  /** chosen device per player */
  devices: DeviceChoice[];
  /** players of a splitscreen car race (2–4) */
  splitPlayers: number;
  trackId: string;
  laps: number;
  aiCount: number;
  aiSkill: number;
  onlineLocal: number;
  /** practice town: players (1–4), task and traffic level */
  townPlayers: number;
  townTask: TownTask;
  townTraffic: TrafficLevel;
  /** goals of a solo run (5 / 10 / 20) */
  townGoals: number;
  /** kart race: players (1–4) and track (road and offroad tracks only) */
  kartPlayers: number;
  kartTrackId: string;
  /** kart race on a track or battle in the town, and the number of battle bots */
  kartMode: 'race' | 'battle';
  kartBots: number;
  graphics: GraphicsLevel;
  /** volume 0 (off) .. 1 */
  volume: number;
  /** Android app: address of the game server for the network game */
  server: string;
  /** gamepad gas: trigger / face button (default) or a stick */
  padThrottle: PadThrottle;
}

export const TRAFFIC: { id: TrafficLevel; label: string; cars: number }[] = [
  { id: 'off', label: 'Kein Verkehr', cars: 0 },
  { id: 'few', label: 'Wenig Verkehr', cars: 10 },
  { id: 'many', label: 'Mehr Verkehr', cars: 22 },
];

export const TASKS: { id: TownTask; label: string; hint: string }[] = [
  { id: 'free', label: 'Frei fahren', hint: 'Einfach durch die Stadt fahren, ohne Ziel.' },
  { id: 'stars', label: 'Sterne sammeln', hint: 'Ein Stern auf einer Lichtsäule zeigt das Ziel, der Pfeil oben zeigt die Richtung.' },
  { id: 'parking', label: 'Einparken', hint: 'Auf dem Parkplatz leuchtet ein Feld. Gerade hineinfahren (vorwärts oder rückwärts) und kurz stehen bleiben.' },
];

export const SKILLS = [
  { v: 0.86, label: 'Leicht' },
  { v: 0.93, label: 'Mittel' },
  { v: 1.0, label: 'Schwer' },
];

export const VOLUMES = [
  { v: 0, label: 'Aus' },
  { v: 0.25, label: 'Leise' },
  { v: 0.6, label: 'Normal' },
  { v: 1, label: 'Laut' },
];
const DEFAULT_VOLUME = 0.6;

const KEY = 'spidi-race-prefs';

/** Saved settings completed with the defaults (older versions stored only two players). */
export function completePrefs(saved: Partial<Prefs> = {}): Prefs {
  const def: Prefs = {
    players: [
      { name: 'Spieler 1', carId: 'falcone', offroadCarId: 'bergziege', microCarId: 'blitz', townCarId: 'familie', kartCarId: 'kart-oobi' },
      { name: 'Spieler 2', carId: 'kaito', offroadCarId: 'raider', microCarId: 'flitzer', townCarId: 'polizei', kartCarId: 'kart-ooli' },
      { name: 'Spieler 3', carId: 'aventador', offroadCarId: 'baron', microCarId: 'rakete', townCarId: 'feuerwehr', kartCarId: 'kart-oodi' },
      { name: 'Spieler 4', carId: 'sturmvogel', offroadCarId: 'hilux', microCarId: 'flitzer', townCarId: 'taxi', kartCarId: 'kart-oozi' },
    ],
    seats: Array(MAX_LOCAL).fill(null), profilesAsked: false,
    devices: Array(MAX_LOCAL).fill('auto'), splitPlayers: 2,
    trackId: TRACK_DEFS[0].id, laps: 2, aiCount: 4, aiSkill: 0.93, onlineLocal: 1,
    townPlayers: 1, townTask: 'stars', townTraffic: 'few', townGoals: 10,
    kartPlayers: 1, kartTrackId: 'alpenpass', kartMode: 'race', kartBots: 3,
    graphics: 'auto', volume: DEFAULT_VOLUME, server: '', padThrottle: 'buttons',
  };
  const p = { ...def, ...saved };
  const count = (v: unknown, min: number, max = MAX_LOCAL) => Math.max(min, Math.min(max, Math.round(Number(v)) || min));
  return {
    ...p,
    players: def.players.map((d, k) => ({ ...d, ...saved.players?.[k] })),
    seats: def.seats.map((_, k) => (isProfileId(saved.seats?.[k]) ? saved.seats[k] : null)),
    devices: def.devices.map((d, k) => DEVICE_CHOICES.find((c) => c === saved.devices?.[k]) ?? d),
    splitPlayers: count(p.splitPlayers, 2), townPlayers: count(p.townPlayers, 1), kartPlayers: count(p.kartPlayers, 1),
    onlineLocal: count(p.onlineLocal, 1, 2),
    volume: typeof p.volume === 'number' && p.volume >= 0 && p.volume <= 1 ? p.volume : DEFAULT_VOLUME,
    server: String(p.server).slice(0, 200),
  };
}

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return completePrefs(JSON.parse(raw) ?? {});
  } catch {
    /* storage unavailable */
  }
  return completePrefs();
}

export function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}
