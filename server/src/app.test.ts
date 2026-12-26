import { existsSync, mkdirSync, mkdtempSync, readdirSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { request } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createApp } from './app';

let base = '';
let port = 0;
let root = '';
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'spidi-app-'));
  const dist = join(root, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Spidi</title>');
  writeFileSync(join(dist, 'assets', 'app.js'), 'console.log("spidi");\n'.repeat(200));
  // big and incompressible, so an abort hits a running download
  writeFileSync(join(dist, 'assets', 'big.js'), randomBytes(3_000_000).toString('base64'));
  // a sibling folder whose name starts like the static folder (security report S-5)
  mkdirSync(join(root, 'dist-secret'));
  writeFileSync(join(root, 'dist-secret', 'secret.txt'), 'geheim');
  app = createApp({ staticDir: dist, dataDir: join(root, 'data') });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  port = (app.server.address() as { port: number }).port;
  base = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  app.room.close();
  app.wss.close();
  await new Promise((r) => app.server.close(r));
  rmSync(root, { recursive: true, force: true });
});

/** Raw request (fetch would normalise the paths we want to send). */
function raw(path: string, headers: Record<string, string> = {}) {
  return new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: Buffer }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

describe('http server', () => {
  it('answers 404 for a missing build file instead of the start page', async () => {
    const r = await raw('/assets/alt-1234.js');
    expect(r.status).toBe(404);
    expect(r.body.toString()).not.toContain('<!doctype');
    // other paths still lead to the start page
    expect((await raw('/irgendwo')).body.toString()).toContain('<!doctype');
  });

  // /proc exists on Linux only (CI and Docker)
  it.skipIf(!existsSync('/proc/self/fd'))('closes the file when the browser aborts the download', async () => {
    const abort = (gzip: boolean) =>
      new Promise<void>((resolve, reject) => {
        const s = connect(port, '127.0.0.1', () => s.write(`GET /assets/big.js HTTP/1.1\r\nHost: x\r\n${gzip ? 'Accept-Encoding: gzip\r\n' : ''}\r\n`));
        s.once('data', () => {
          s.destroy();
          resolve();
        });
        s.once('error', reject);
      });
    for (let i = 0; i < 400; i += 20) await Promise.all(Array.from({ length: 20 }, (_, k) => abort(k % 2 === 0)));
    const open = () =>
      readdirSync('/proc/self/fd').filter((fd) => {
        try {
          return readlinkSync(`/proc/self/fd/${fd}`).endsWith('big.js');
        } catch {
          return false;
        }
      }).length;
    for (let i = 0; i < 50 && open() > 0; i++) await new Promise((r) => setTimeout(r, 50));
    expect(open()).toBe(0);
    expect((await raw('/health')).status).toBe(200);
  }, 60_000);

  it('answers malformed URLs with 400 instead of crashing (S-1)', async () => {
    expect((await raw('/%E0%A4%A')).status).toBe(400);
    expect((await raw('//')).status).toBe(400);
    expect((await raw('/health')).status).toBe(200);
  });

  it('never serves files outside the static folder (S-5)', async () => {
    const r = await raw('/..%2fdist-secret/secret.txt');
    expect(r.status).toBe(403);
    expect(r.body.toString()).not.toContain('geheim');
  });

  it('compresses text, sends ETags and 304s, and security headers (F-2, S-9)', async () => {
    const r = await raw('/assets/app.js', { 'accept-encoding': 'gzip' });
    expect(r.status).toBe(200);
    expect(r.headers['content-encoding']).toBe('gzip');
    expect(gunzipSync(r.body).toString()).toContain('spidi');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['content-security-policy']).toContain("default-src 'self'");
    const again = await raw('/assets/app.js', { 'accept-encoding': 'gzip', 'if-none-match': String(r.headers.etag) });
    expect(again.status).toBe(304);
    const plain = await raw('/assets/app.js');
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(plain.headers.etag).not.toBe(r.headers.etag);
  });

  it('records all four players of a splitscreen race, but not more', async () => {
    const entries = Array.from({ length: 5 }, (_, k) => ({ name: `Split${k}`, carId: 'falcone', trackId: 'alpenpass', laps: 2, time: 400 + k, bestLap: 195 + k, mode: 'split' }));
    const { ranks } = await (await fetch(`${base}/api/leaderboard`, { method: 'POST', body: JSON.stringify({ entries }) })).json() as { ranks: number[] };
    expect(ranks).toEqual([1, 2, 3, 4]);
  });

  it('does not accept online races or floods over HTTP (S-2, S-6)', async () => {
    const post = (entries: unknown[]) => fetch(`${base}/api/leaderboard`, { method: 'POST', body: JSON.stringify({ entries }) });
    const fake = { name: 'Fake', carId: 'falcone', trackId: 'alpenpass', laps: 2, time: 100, bestLap: 45, mode: 'online' };
    expect(await (await post([fake])).json()).toEqual({ ranks: [0] });
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await post([{ ...fake, mode: 'solo' }])).status;
    expect(last).toBe(429);
  });
});

describe('websocket', () => {
  const connect = (origin?: string) =>
    new Promise<string>((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, origin ? { origin } : {});
      ws.on('message', (d) => {
        resolve(JSON.parse(String(d)).type);
        ws.close();
      });
      ws.on('error', () => resolve('rejected'));
    });

  it('rejects connections from foreign web pages (S-4)', async () => {
    expect(await connect('http://evil.example')).toBe('rejected');
    expect(await connect(`http://127.0.0.1:${port}`)).toBe('welcome');
    // the Android app brings its own page
    expect(await connect('http://spidi-race.localhost')).toBe('welcome');
    expect(await connect('http://spidi-race.localhost.evil.example')).toBe('rejected');
    // tools without an Origin header (no browser) are fine
    expect(await connect()).toBe('welcome');
  });
});
