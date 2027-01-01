import { emptyLog, isProfileId, mergeLogs, parseProfile, PROFILE_COLOURS, type Profile } from '@spidi/shared';
import { isAndroidApp } from './androidApp';

const KEY = 'spidi-race-profiles';
/** several changes in a row (trying out cars) go to the server together */
const SEND_DELAY = 1000;

interface Kept {
  profile: Profile;
  /** the server has it too */
  shared: boolean;
  /** changed here since the server last heard of it: name, colour and cars of this device count */
  dirty: boolean;
}
export interface Stored {
  list: Kept[];
  /** deleted here, the server does not know yet */
  gone: string[];
}
export interface ServerState {
  profiles: Profile[];
  deleted: string[];
}

export function parseStored(raw: string | null): Stored {
  try {
    const o = JSON.parse(raw ?? '{}') as { list?: unknown; gone?: unknown };
    const list = (Array.isArray(o.list) ? o.list : []).flatMap((x: { profile?: unknown; shared?: unknown; dirty?: unknown } | null) => {
      const profile = parseProfile(x?.profile);
      return profile ? [{ profile, shared: x!.shared === true, dirty: x!.dirty === true }] : [];
    });
    return { list, gone: (Array.isArray(o.gone) ? o.gone : []).filter(isProfileId) };
  } catch {
    return { list: [], gone: [] };
  }
}

/**
 * What both sides know: logs are merged, so nothing gets lost. Name, colour and cars come from the server
 * unless they were changed here. Only profiles the server lists as deleted disappear: a server with an
 * empty data folder gets them back instead.
 */
export function reconcile(here: Stored, there: ServerState): Kept[] {
  const list = here.list.filter((x) => !there.deleted.includes(x.profile.id));
  for (const x of list) if (!there.profiles.some((p) => p.id === x.profile.id)) x.shared = false;
  for (const p of there.profiles) {
    if (here.gone.includes(p.id)) continue;
    const own = list.find((x) => x.profile.id === p.id);
    if (!own) {
      list.push({ profile: p, shared: true, dirty: false });
      continue;
    }
    const log = mergeLogs(p.log, own.profile.log);
    own.shared = true;
    if (!own.dirty) Object.assign(own.profile, p);
    own.dirty ||= JSON.stringify(log) !== JSON.stringify(p.log);
    own.profile.log = log;
  }
  return list;
}

class HttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function call(method: string, body?: unknown) {
  if (isAndroidApp) throw new Error('Kein Server');
  const res = await fetch('/api/profiles', { method, cache: 'no-store', ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  if (!res.ok) throw new HttpError(res.status);
  return res.json();
}

const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Profiles of this device, kept in step with the server as far as it can be reached. */
export class Profiles {
  private data: Stored;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      /* forbidden: only for this visit */
    }
    this.data = parseStored(raw);
  }

  get all(): readonly Profile[] {
    return this.data.list.map((x) => x.profile);
  }

  get(id: string | null | undefined) {
    return this.all.find((p) => p.id === id) ?? null;
  }

  create(name: string, cars: Profile['cars'] = {}) {
    // the first colour nobody has yet
    const colour = (PROFILE_COLOURS.find((c) => !this.all.some((p) => p.colour === c.id)) ?? PROFILE_COLOURS[this.all.length % PROFILE_COLOURS.length]).id;
    const profile: Profile = { id: newId(), name, colour, cars, log: emptyLog() };
    this.data.list.push({ profile, shared: false, dirty: true });
    this.save(profile);
    return profile;
  }

  /** After every change. */
  save(p: Profile) {
    const x = this.data.list.find((y) => y.profile.id === p.id);
    if (!x) return;
    x.dirty = true;
    this.keep();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.push(), SEND_DELAY);
  }

  remove(id: string) {
    this.data.list = this.data.list.filter((x) => x.profile.id !== id);
    this.data.gone.push(id);
    this.keep();
    void this.push();
  }

  /** Fetches what other devices have changed; true if anything is different now. */
  async sync() {
    const before = JSON.stringify(this.all);
    try {
      const s = await call('GET');
      const there: ServerState = { profiles: (s.profiles as unknown[]).map(parseProfile).filter((p) => p !== null), deleted: (s.deleted as unknown[]).filter(isProfileId) };
      this.data.list = reconcile(this.data, there);
      this.keep();
      await this.push();
    } catch {
      /* not reachable: the profiles of this device go on */
    }
    return JSON.stringify(this.all) !== before;
  }

  /** Sends everything the server does not know yet; what fails is tried again at the next visit. */
  private async push() {
    try {
      for (const id of [...this.data.gone]) {
        await call('DELETE', { id });
        this.data.gone = this.data.gone.filter((g) => g !== id);
        this.keep();
      }
      for (const x of this.data.list.filter((y) => y.dirty || !y.shared)) {
        const sent = JSON.stringify(x.profile);
        try {
          const { profile } = await call('POST', x.profile);
          x.shared = true;
          // changed again in the meantime: stays to be sent
          x.dirty = JSON.stringify(x.profile) !== sent;
          x.profile.log = mergeLogs(x.profile.log, parseProfile(profile)?.log ?? x.profile.log);
        } catch (e) {
          if (!(e instanceof HttpError) || e.status === 429) throw e;
          // deleted on another device; any other refusal (full) leaves it on this device only
          if (e.status === 410) this.data.list = this.data.list.filter((y) => y !== x);
        }
        this.keep();
      }
    } catch {
      /* not reachable */
    }
  }

  private keep() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* full or forbidden: only for this visit */
    }
  }
}
