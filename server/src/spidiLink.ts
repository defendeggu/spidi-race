/**
 * Link between the server of a Spidi game and the Spidi Hub (docs/KONZEPT.md, chapters 4, 5 and 12).
 * Lives in spidi-kit/link and is copied into the games: change it there, not in the copy.
 *
 * Only the game server talks to the hub, always in the background: nothing in the game ever waits for it.
 * Needs Node only. Without an address and a key in the environment there is no link at all.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Badge, EarnedItem, LinkedPlayer, Looks, ProfileReport, SpidiState } from './spidiTypes.js';

export type * from './spidiTypes.js';

// ---- the link

const TIMEOUT = 3000;
/** the players are fetched this often (ms) */
const POLL = 60_000;
/** a change is reported this long after it, so that a burst becomes one report (ms) */
const SETTLE = 5000;
/** all profiles are reported at least this often (ms) */
const FULL = 3600_000;
/** opening the profiles several times in a row asks only once (ms) */
const FRESH = 3000;

export interface LinkConfig {
  url: string;
  key: string;
}

/** Address and key from the environment; null if the game is to run on its own. */
export function linkConfig(env: NodeJS.ProcessEnv): LinkConfig | null {
  const url = env.SPIDI_HUB_URL?.trim(), key = env.SPIDI_HUB_KEY?.trim();
  if (!env.IN_DOCKER || !url) return null;
  if (!key) {
    console.warn('[hub] SPIDI_HUB_KEY fehlt, das Spiel läuft ohne Hub.');
    return null;
  }
  try {
    const u = new URL(url);
    if (u.protocol === 'http:' || u.protocol === 'https:') return { url: u.href.replace(/\/+$/, ''), key };
  } catch {
    /* reported below */
  }
  console.warn('[hub] SPIDI_HUB_URL ist keine gültige Adresse, das Spiel läuft ohne Hub.');
  return null;
}

/** The Android and Windows apps get no extras, even if they open the page of a Docker server. */
export const fromApp = (userAgent: string | undefined) => /\bSpidi[A-Za-z]*App\/|\bElectron\//.test(userAgent ?? '');

export interface LinkOptions extends LinkConfig {
  game: string;
  version: string;
  /** extras this game can show, each with the slot it goes into: { 'suit-flieger': 'suit' } */
  items: Readonly<Record<string, string>>;
  /** all profiles of the game as they are now */
  profiles: () => ProfileReport[];
  /** where the last answer and the chosen extras are kept: data/spidi-link.json */
  file: string;
  fetch?: typeof fetch;
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const strs = (v: unknown) => arr(v).filter((x): x is string => typeof x === 'string');

/** Reads the answer of a hub, which may be newer or older; null if it is none. */
export function parsePlayers(v: unknown): LinkedPlayer[] | null {
  const list = obj(v).players;
  if (!Array.isArray(list)) return null;
  const earned = (x: unknown): EarnedItem[] => {
    const o = obj(x);
    return str(o.item) ? [{ item: str(o.item), title: str(o.title), from: strs(o.from) }] : [];
  };
  const badge = (x: unknown): Badge[] => {
    const o = obj(x), level = Number(o.level);
    return str(o.id) && str(o.icon) && str(o.icon).length <= 16 && (level === 1 || level === 2 || level === 3) ? [{ id: str(o.id), icon: str(o.icon), title: str(o.title), level }] : [];
  };
  return list.flatMap((x) => {
    const o = obj(x), [emblem] = badge(o.emblem), badges = arr(o.badges).flatMap(badge);
    if (!str(o.id)) return [];
    const open = arr(o.open).flatMap((y) =>
      earned(y).map((e) => ({ ...e, steps: arr(obj(y).steps).map(obj).map((s) => ({ value: Number(s.value) || 0, min: Number(s.min) || 0 })) })));
    return [{ id: str(o.id), name: str(o.name), color: str(o.color), profiles: strs(o.profiles), items: arr(o.items).flatMap(earned), open, ...(badges.length && { badges }), ...(emblem && { emblem }) }];
  });
}

function parseLooks(v: unknown): Looks {
  const looks: Looks = Object.create(null);
  for (const [profile, slots] of Object.entries(obj(v))) {
    const own = Object.entries(obj(slots)).filter((e): e is [string, string] => typeof e[1] === 'string');
    if (own.length) looks[profile] = Object.fromEntries(own);
  }
  return looks;
}

class HubError extends Error {
  constructor(readonly status: number) {
    super(`Antwort ${status}`);
  }
}

export class SpidiLink {
  private players: LinkedPlayer[] = [];
  private looks: Looks = Object.create(null);
  private registered = false;
  /** there is something to report */
  private dirty = true;
  private reportedAt = 0;
  private fetchedAt = 0;
  private running: Promise<void> | null = null;
  private again = false;
  private poll: NodeJS.Timeout | null = null;
  private settle: NodeJS.Timeout | null = null;
  /** last problem written to the log: each one is mentioned once, not every minute */
  private problem: string | null = null;

  constructor(private readonly o: LinkOptions) {
    try {
      const kept = obj(JSON.parse(readFileSync(o.file, 'utf8')));
      this.players = parsePlayers(kept) ?? [];
      this.looks = parseLooks(kept.looks);
    } catch {
      /* first start, or unreadable: the hub knows everything but the chosen extras */
    }
  }

  start() {
    this.poll ??= setInterval(() => void this.sync(), POLL).unref();
    void this.sync();
  }

  stop() {
    if (this.poll) clearInterval(this.poll);
    if (this.settle) clearTimeout(this.settle);
    this.poll = this.settle = null;
  }

  /** A profile has changed. */
  changed() {
    this.dirty = true;
    this.settle ??= setTimeout(() => {
      this.settle = null;
      void this.sync();
    }, SETTLE).unref();
  }

  /** For the browser: what is known now. Newer things are fetched in the background. */
  state(): SpidiState {
    if (Date.now() - this.fetchedAt > FRESH) void this.sync();
    return { on: true, players: this.players, looks: this.looks };
  }

  /** Has a player with this profile earned the extra, and does the game have it? */
  has(profile: string, item: string) {
    return Object.hasOwn(this.o.items, item) && this.players.some((p) => p.profiles.includes(profile) && p.items.some((x) => x.item === item));
  }

  /** Chooses an extra for a slot (null: the normal look again). False if it is not earned. */
  choose(profile: string, slot: string, item: string | null) {
    if (!Object.values(this.o.items).includes(slot)) return false;
    if (item !== null && (!this.has(profile, item) || this.o.items[item] !== slot)) return false;
    const { [slot]: _, ...rest } = this.looks[profile] ?? {};
    const next = item === null ? rest : { ...rest, [slot]: item };
    if (Object.keys(next).length) this.looks[profile] = next;
    else delete this.looks[profile];
    this.keep();
    return true;
  }

  /** Reports and fetches once; never throws. Calls during a run are done in one more run after it. */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    const run = async () => {
      do {
        this.again = false;
        await this.once();
      } while (this.again && !this.problem);
    };
    return (this.running = run().finally(() => (this.running = null)));
  }

  private async once() {
    try {
      try {
        await this.exchange();
      } catch (e) {
        // 409: the hub does not know this game (any more), e.g. after a fresh start
        if (!(e instanceof HubError) || e.status !== 409) throw e;
        this.registered = false;
        this.dirty = true;
        await this.exchange();
      }
      if (this.problem) console.log('[hub] wieder verbunden.');
      this.problem = null;
    } catch (e) {
      const text = e instanceof HubError && e.status === 401 ? 'der Schlüssel stimmt nicht (SPIDI_HUB_KEY)' : e instanceof HubError ? e.message : 'nicht erreichbar';
      if (text !== this.problem) console.warn(`[hub] ${text}. Das Spiel läuft normal weiter.`);
      this.problem = text;
    }
  }

  private async exchange() {
    const path = `/v1/games/${this.o.game}`;
    if (!this.registered) {
      await this.call('PUT', path, { version: this.o.version, items: Object.keys(this.o.items) });
      this.registered = true;
    }
    if (this.dirty || Date.now() - this.reportedAt > FULL) {
      // before the request: a change during it is reported by the next one
      this.dirty = false;
      try {
        await this.call('PUT', `${path}/profiles`, { profiles: this.o.profiles() });
      } catch (e) {
        this.dirty = true;
        throw e;
      }
      this.reportedAt = Date.now();
    }
    const players = parsePlayers(await this.call('GET', `${path}/players`));
    if (!players) throw new Error('keine Spielerliste');
    this.fetchedAt = Date.now();
    if (JSON.stringify(players) === JSON.stringify(this.players)) return;
    this.players = players;
    this.keep();
  }

  private async call(method: string, path: string, body?: unknown): Promise<unknown> {
    const res = await (this.o.fetch ?? fetch)(this.o.url + path, {
      method,
      // the key must not follow a redirect to somewhere else
      redirect: 'error',
      headers: { authorization: `Bearer ${this.o.key}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) {
      await res.body?.cancel();
      throw new HubError(res.status);
    }
    return res.json();
  }

  private keep() {
    try {
      mkdirSync(dirname(this.o.file), { recursive: true });
      writeFileSync(`${this.o.file}.tmp`, JSON.stringify({ players: this.players, looks: this.looks }));
      renameSync(`${this.o.file}.tmp`, this.o.file);
    } catch (e) {
      console.error('[hub] spidi-link.json kann nicht gespeichert werden:', (e as Error).message);
    }
  }
}
