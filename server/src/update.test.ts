import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { newer } from '@spidi/shared';
import { hashPassword, Updates } from './update';

let dir = '', now = 0, asked = 0;
const make = (version = '2.2.0', docker = true) => new Updates({ dir, version, docker, now: () => now, latest: async () => { asked++; return '2.10.0'; } });

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'spidi-update-'));
  now = 1e6;
  asked = 0;
  writeFileSync(join(dir, 'password'), (await hashPassword('richtig-geheim')) + '\n');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const request = () => existsSync(join(dir, 'request'));

describe('update of the Docker version', () => {
  it('compares versions by number', () => {
    expect(newer('2.10.0', '2.9.9')).toBe(true);
    expect(newer('2.2.0', '2.2.0')).toBe(false);
    expect(newer('2.1.9', '2.2.0')).toBe(false);
  });

  it('asks the helper only after the right password', async () => {
    const u = make();
    expect(await u.start('falsch')).toBe('wrong');
    expect(await u.start('')).toBe('wrong');
    expect(request()).toBe(false);
    expect(await u.start('richtig-geheim')).toBe('started');
    expect(request()).toBe(true);
    expect(u.status()).toEqual({ enabled: true, docker: true, version: '2.2.0', pending: true });
  });

  it('does nothing when the newest version runs already, and asks GitHub only now and then', async () => {
    const u = make('2.10.0');
    expect(await u.available()).toBeNull();
    expect(await u.start('richtig-geheim')).toBe('latest');
    expect(request()).toBe(false);
    expect(asked).toBe(1);
    now += 6 * 60_000;
    await u.available();
    expect(asked).toBe(2);
  });

  it('locks the button after ten wrong passwords, also when they come at once', async () => {
    const u = make();
    const r = await Promise.all(Array.from({ length: 14 }, () => u.start('falsch')));
    expect(r.filter((x) => x === 'wrong')).toHaveLength(10);
    expect(await u.start('richtig-geheim')).toBe('locked');
    now += 16 * 60_000;
    expect(await u.start('richtig-geheim')).toBe('started');
  });

  it('is off without the helper, outside Docker and with a broken password file', async () => {
    expect(await make('2.2.0', false).start('richtig-geheim')).toBe('disabled');
    writeFileSync(join(dir, 'password'), 'kaputt');
    expect(await make().start('richtig-geheim')).toBe('wrong');
    rmSync(join(dir, 'password'));
    expect(await make().start('richtig-geheim')).toBe('disabled');
    expect(request()).toBe(false);
  });

  it('answers over HTTP, but not to foreign web pages', async () => {
    const app = createApp({ staticDir: dir, dataDir: join(dir, 'data'), updates: make() });
    await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${(app.server.address() as { port: number }).port}/api/update`;
    const post = (password: unknown, headers = {}) => fetch(url, { method: 'POST', headers, body: JSON.stringify({ password }) });
    try {
      expect(await (await fetch(url)).json()).toMatchObject({ enabled: true, version: '2.2.0' });
      expect(await (await fetch(`${url}?check`)).json()).toMatchObject({ available: '2.10.0' });
      expect((await post('richtig-geheim', { origin: 'http://evil.example' })).status).toBe(403);
      expect(await (await post(42)).json()).toEqual({ result: 'wrong' });
      expect(request()).toBe(false);
      expect(await (await post('richtig-geheim')).json()).toEqual({ result: 'started' });
      expect(request()).toBe(true);
    } finally {
      app.room.close();
      app.wss.close();
      await new Promise((r) => app.server.close(r));
    }
  });
});
