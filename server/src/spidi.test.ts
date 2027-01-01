import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from './app';
import { hubConfig } from './hub';

const dir = mkdtempSync(join(tmpdir(), 'spidi-race-hub-'));
const app = createApp({ staticDir: dir, dataDir: dir });
let base = '';
beforeAll(async () => {
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}/api`;
});
afterAll(async () => {
  app.room.close();
  app.wss.close();
  await new Promise((r) => app.server.close(r));
  rmSync(dir, { recursive: true, force: true });
});

it('knows extras only with a hub, and never for the apps', async () => {
  const get = (agent = 'Firefox') => fetch(`${base}/spidi`, { headers: { 'user-agent': agent } }).then((r) => r.json());
  const look = (body: object, headers = {}) => fetch(`${base}/spidi/look`, { method: 'POST', headers, body: JSON.stringify({ profile: 'mia-00001', slot: 'top', item: 'krone', ...body }) }).then((r) => r.status);
  const save = (method: string, body: object) => fetch(`${base}/profiles`, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'mia-00001', ...body }) }).then((r) => r.status);
  // without a hub everything works as before
  expect(await get()).toEqual({ on: false });
  expect(await look({})).toBe(404);
  expect(await save('POST', { name: 'Mia' })).toBe(200);

  let earned = false, changes = 0;
  app.connect({ changed: () => void changes++, state: () => ({ on: true, players: [], looks: {} }), choose: () => earned });
  expect(await get()).toEqual({ on: true, players: [], looks: {} });
  for (const agent of ['Chrome SpidiRaceApp/2.15.0', 'Chrome Electron/40']) expect(await get(agent)).toEqual({ on: false });
  expect(await look({})).toBe(403);
  earned = true;
  expect(await look({})).toBe(200);
  expect(await look({ item: null })).toBe(200);
  expect(await look({ item: 5 })).toBe(400);
  expect(await look({}, { origin: 'http://boese.example' })).toBe(403);
  expect(await look({}, { 'user-agent': 'Chrome Electron/40' })).toBe(404);
  // a profile the server refuses is no news for the hub
  expect([await save('POST', { name: 'Mia' }), await save('POST', { name: '' }), await save('DELETE', {}), changes]).toEqual([200, 400, 200, 2]);
});

it('a game that is open to the internet has no hub', () => {
  const env = { IN_DOCKER: '1', SPIDI_HUB_URL: 'http://hub:8095/', SPIDI_HUB_KEY: 'x' };
  expect(hubConfig(env)).toEqual({ url: 'http://hub:8095', key: 'x' });
  expect(hubConfig({ ...env, LAN_ONLY: 'on' })).not.toBeNull();
  expect(hubConfig({ ...env, LAN_ONLY: 'off' })).toBeNull();
  expect(hubConfig({ ...env, IN_DOCKER: '' })).toBeNull();
  expect(hubConfig({})).toBeNull();
});
