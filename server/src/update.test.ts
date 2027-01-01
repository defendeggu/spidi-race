import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { version } from '../package.json';
import { createApp } from './app';
import type { UpdateOptions } from './kit/updateServer';

// the rules of the update itself are tested in the Spidi Kit; here only the way through this server
let dir = '';
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'spidi-race-update-'));
  mkdirSync(join(dir, 'data'));
  writeFileSync(join(dir, 'status.json'), JSON.stringify({ state: 'ready', version: '', text: 'da' }));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));
const request = () => existsSync(join(dir, 'data/update-request'));

async function withServer(update: UpdateOptions | undefined, fn: (url: string) => Promise<void>) {
  const app = createApp({ staticDir: dir, dataDir: join(dir, 'data'), update });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  try {
    await fn(`http://127.0.0.1:${(app.server.address() as { port: number }).port}/api/update`);
  } finally {
    app.room.close();
    app.wss.close();
    await new Promise((r) => app.server.close(r));
  }
}
const ask = (url: string, password: unknown, headers = {}) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ password }) });

it('takes an update request only with the password and only from its own page', async () => {
  await withServer({ password: 'sehr-geheim', statusDir: dir }, async (url) => {
    expect(await (await fetch(url)).json()).toMatchObject({ current: version, canUpdate: true });
    expect((await ask(url, 'sehr-geheim', { origin: 'http://evil.example' })).status).toBe(403);
    const wrong = await ask(url, 'falsch');
    expect([wrong.status, await wrong.json()]).toEqual([403, { error: 'Das Passwort stimmt nicht' }]);
    expect(request()).toBe(false);
    expect(await (await ask(url, 'sehr-geheim')).json()).toMatchObject({ status: { state: 'waiting' } });
    expect(request()).toBe(true);
  });
});

it('has no update without a password, as in the Windows app', async () => {
  await withServer(undefined, async (url) => {
    expect(await (await fetch(url)).json()).toEqual({ current: version, canUpdate: false, status: null });
    expect((await ask(url, 'sehr-geheim')).status).toBe(403);
    expect(request()).toBe(false);
  });
});

// scripts/ and docker-compose.yml must fit together: otherwise the helper waits in the wrong place
it('the helper knows the container', () => {
  // Windows checks files out with other line ends
  const read = (file: string) => readFileSync(join(import.meta.dirname, '../..', file), 'utf8').replace(/\r\n/g, '\n');
  const compose = read('docker-compose.yml'), script = read('scripts/update-docker.sh');
  const value = (name: string) => new RegExp(`^${name}='?([^'\n]*)'?$`, 'm').exec(script)?.[1];
  const [hostVar, hostPort] = value('HOST_PORT')!.split(' ');
  expect(compose).toContain(`container_name: ${value('NAME')}\n`);
  expect(compose).toContain(`${value('IMAGE') ?? value('NAME')}:latest`);
  expect(compose).toContain(`:\${${hostVar}:-${hostPort}}:${value('PORT')}"`);
  expect(compose).toContain('UPDATE_PASSWORD: ${UPDATE_PASSWORD:-}\n');
  expect(compose).toContain('UPDATE_DIR: /app/update\n');
  expect(compose).toContain('- ./update:/app/update:ro\n');
  expect(value('REQUEST')).toBeUndefined();
});
