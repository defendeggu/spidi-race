import { emptyLog, parseProfile, type Profile } from '@spidi/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseStored, Profiles, reconcile } from './profiles';
import { completePrefs } from './ui/prefs';
import { suggestions } from './ui/profiles';

const id = (c: string) => c.repeat(24);
const profile = (c: string, name: string, races = 0): Profile => ({ id: id(c), name, colour: 'rot', cars: {}, log: { ...emptyLog(), races } });
const kept = (p: Profile, shared = true, dirty = false) => ({ profile: p, shared, dirty });

describe('profiles of a device', () => {
  it('reads what it has written, and nothing else', () => {
    const data = { list: [kept(profile('a', 'Anna', 6))], gone: [id('b')] };
    expect(parseStored(JSON.stringify(data))).toEqual(data);
    for (const raw of [null, '', '{', 'null', '[]', '{"list":[null,{},{"profile":{"id":"x"}}],"gone":[1]}']) expect(parseStored(raw)).toEqual({ list: [], gone: [] });
  });

  it('a name changed elsewhere arrives, one changed here stays', () => {
    const there = { profiles: [profile('a', 'Anna K', 2)], deleted: [] };
    expect(reconcile({ list: [kept(profile('a', 'Anna', 3))], gone: [] }, there)[0]).toMatchObject({ profile: { name: 'Anna K', log: { races: 3 } }, dirty: true });
    expect(reconcile({ list: [kept(profile('a', 'Anni', 1), true, true)], gone: [] }, there)[0]).toMatchObject({ profile: { name: 'Anni', log: { races: 2 } } });
  });

  it('only what was really deleted disappears, not what an empty server does not know', () => {
    const here = () => ({ list: [kept(profile('a', 'Anna')), kept(profile('b', 'Ben'))], gone: [] });
    expect(reconcile(here(), { profiles: [], deleted: [id('a')] })).toMatchObject([{ profile: { name: 'Ben' }, shared: false }]);
    // deleted here while the server could not be reached
    expect(reconcile({ list: [], gone: [id('a')] }, { profiles: [profile('a', 'Anna')], deleted: [] })).toEqual([]);
  });
});

describe('two devices and a server', () => {
  afterEach(() => void (vi.unstubAllGlobals(), vi.useRealTimers()));

  it('show the same state', async () => {
    vi.useFakeTimers();
    let server: Profile[] = [], deleted: string[] = [], online = true;
    vi.stubGlobal('fetch', async (_: string, o: { method: string; body?: string }) => {
      if (!online) throw new Error('offline');
      const body = o.body && JSON.parse(o.body);
      if (o.method === 'POST') server = [...server.filter((p) => p.id !== body.id), parseProfile(body)!];
      if (o.method === 'DELETE') [server, deleted] = [server.filter((p) => p.id !== body.id), [...deleted, body.id]];
      return new Response(JSON.stringify(o.method === 'GET' ? { profiles: server, deleted } : { profile: body }));
    });
    const device = () => {
      const data = new Map<string, string>();
      const use = <T>(f: () => T) => (vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) }), f());
      const profiles = use(() => new Profiles());
      return { profiles, sync: () => use(() => profiles.sync()), use };
    };
    const a = device(), b = device();
    const anna = a.use(() => a.profiles.create('Anna', { kart: 'kart-oobi' }));
    await vi.advanceTimersByTimeAsync(1500);
    expect(await b.sync()).toBe(true);
    expect(b.profiles.all).toEqual(a.profiles.all);
    expect(await b.sync()).toBe(false);
    // without a connection: the race is entered later
    online = false;
    anna.log.races = 1;
    a.use(() => a.profiles.save(anna));
    await vi.advanceTimersByTimeAsync(1500);
    expect(await a.sync()).toBe(false);
    online = true;
    await a.sync();
    await b.sync();
    expect(b.profiles.get(anna.id)!.log.races).toBe(1);
    // deleted on one, gone on the other
    b.use(() => b.profiles.remove(anna.id));
    await vi.advanceTimersByTimeAsync(10);
    await a.sync();
    expect(a.profiles.all).toEqual([]);
  });
});

describe('names from before the profiles', () => {
  const old = completePrefs({ players: [{ name: 'Anna', carId: 'kaito', kartCarId: 'kart-oodi' }, { name: 'Spieler 2', carId: 'falcone' }, { name: 'anna', carId: 'falcone' }, { name: 'Ben', carId: 'weg' }] });

  it('are offered with their cars, numbered and double ones are left out', () => {
    const list = suggestions(old, []);
    expect(list.map((s) => [s.seat, s.name])).toEqual([[0, 'Anna'], [3, 'Ben']]);
    expect(list[0].cars).toMatchObject({ road: 'kaito', kart: 'kart-oodi' });
    expect(list[1].cars.road).toBeUndefined();
  });

  it('not if the profile exists or the player has declined', () => {
    expect(suggestions(old, [profile('a', 'ANNA')]).map((s) => s.name)).toEqual(['Ben']);
    expect(suggestions({ ...old, profilesAsked: true }, [])).toEqual([]);
  });

  it('seats from storage are checked', () => {
    expect(completePrefs({ seats: [id('a'), '../x', 5] } as never).seats).toEqual([id('a'), null, null, null]);
  });
});
