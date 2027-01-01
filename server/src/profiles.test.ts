import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { emptyLog, MAX_PROFILES, type Profile } from '@spidi/shared';
import { createApp } from './app';
import { ProfileStore } from './profiles';

const id = (c: string) => c.repeat(24);
const profile = (c: string, name: string, races = 0): Profile => ({ id: id(c), name, colour: 'rot', cars: {}, log: { ...emptyLog(), races } });
const undo: (() => unknown)[] = [];
afterEach(async () => {
  for (const f of undo.splice(0).reverse()) await f();
});
const folder = () => {
  const d = mkdtempSync(join(tmpdir(), 'spidi-pr-'));
  undo.push(() => rmSync(d, { recursive: true, force: true }));
  return d;
};

describe('profile store', () => {
  it('keeps profiles over a restart, and the better log', () => {
    const file = join(folder(), 'profiles.json'), s = new ProfileStore(file);
    s.put(profile('a', 'Anna', 5));
    expect(s.put(profile('a', 'Anna K', 3))).toMatchObject({ status: 200, body: { profile: { name: 'Anna K', log: { races: 5 } } } });
    expect(new ProfileStore(file).state().profiles).toMatchObject([{ name: 'Anna K', log: { races: 5 } }]);
  });

  it('a deleted profile does not come back', () => {
    const file = join(folder(), 'profiles.json'), s = new ProfileStore(file);
    s.put(profile('a', 'Anna'));
    s.remove(id('a'));
    expect(new ProfileStore(file).put(profile('a', 'Anna')).status).toBe(410);
    expect(new ProfileStore(file).state()).toEqual({ profiles: [], deleted: [id('a')] });
  });

  it('refuses nonsense and too many, and saves a broken file aside', () => {
    const file = join(folder(), 'profiles.json');
    writeFileSync(file, '{kaputt');
    const s = new ProfileStore(file);
    expect(readFileSync(`${file}.defekt`, 'utf8')).toBe('{kaputt');
    for (const v of [null, 'x', {}, { id: '../x', name: 'x' }]) expect(s.put(v).status).toBe(400);
    expect(s.remove(null).status).toBe(400);
    for (let k = 0; k < MAX_PROFILES; k++) s.put({ ...profile('a', 'Anna'), id: `fahrer-${k}-xx` });
    expect(s.put(profile('b', 'Ben')).status).toBe(409);
    expect(s.put({ ...profile('a', 'Neu'), id: 'fahrer-0-xx' }).status).toBe(200);
  });
});

it('profiles over http: only from the own page and as JSON', async () => {
  const d = folder(), app = createApp({ staticDir: d, dataDir: d });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  undo.push(() => new Promise((r) => app.server.close(r)), () => app.wss.close(), () => app.room.close());
  const url = `http://127.0.0.1:${(app.server.address() as { port: number }).port}/api/profiles`;
  const send = (method: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(url, { method, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }).then((r) => r.status);
  expect(await send('POST', profile('a', 'Jürg Ä'))).toBe(200);
  expect(await send('POST', profile('b', 'Ben'), { origin: 'http://example.org' })).toBe(403);
  expect(await send('POST', profile('b', 'Ben'), { 'content-type': 'text/plain' })).toBe(415);
  expect(await send('PUT', profile('b', 'Ben'))).toBe(405);
  expect(await (await fetch(url)).json()).toEqual({ profiles: [profile('a', 'Jürg Ä')], deleted: [] });
  expect(await send('DELETE', { id: id('a') })).toBe(200);
  expect(await (await fetch(url)).json()).toEqual({ profiles: [], deleted: [id('a')] });
});
