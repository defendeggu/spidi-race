import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, isAbsolute, join, normalize, relative } from 'node:path';
import { pipeline } from 'node:stream';
import { createGzip } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { APP_ORIGIN } from '@spidi/shared';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fromLan } from './lan';
import { Leaderboard } from './leaderboard';
import { ProfileStore } from './profiles';
import { fromApp, type SpidiLink, type SpidiState } from './spidiLink';
import { Room } from './room';
import { version } from '../package.json';
import { ServerUpdater, type UpdateOptions } from './kit/updateServer';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
  '.md': 'text/markdown; charset=utf-8',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
/** text formats worth compressing (models and images are already compact) */
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.md']);

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss: https://api.github.com; object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
};

/** POSTs to the leaderboard per IP and minute. */
const POSTS_PER_MINUTE = 10;
/** changes of profiles per IP and minute (behind Docker all devices can share one address) */
const PROFILE_CHANGES_PER_MINUTE = 120;
/** results per POST: one per local player of a splitscreen race */
const MAX_ENTRIES = 4;

/** what the server needs of the link to the Spidi Hub */
type Link = Pick<SpidiLink, 'changed' | 'state' | 'choose'>;

export interface AppOptions {
  staticDir: string;
  dataDir: string;
  /** update from the credits (Docker only) */
  update?: UpdateOptions;
  /** refuse visitors from outside the home network (default) */
  lanOnly?: boolean;
}

/** HTTP server (static client, leaderboard API) with the WebSocket lobby attached; not yet listening. */
export function createApp({ staticDir, dataDir, update, lanOnly = true }: AppOptions) {
  const updater = new ServerUpdater(dataDir, version, update);
  const leaderboard = new Leaderboard(join(dataDir, 'leaderboard.json'));
  const profiles = new ProfileStore(join(dataDir, 'profiles.json'));
  const room = new Room(leaderboard);
  let link: Link | null = null;
  const posts = new Map<string, { count: number; reset: number }>();

  function json(res: ServerResponse, status: number, body: unknown) {
    res.writeHead(status, { ...SECURITY_HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(body));
  }

  function rateLimited(req: IncomingMessage, kind = '', limit = POSTS_PER_MINUTE) {
    const ip = kind + (req.socket.remoteAddress ?? '?');
    const now = Date.now();
    let e = posts.get(ip);
    if (!e || e.reset < now) {
      e = { count: 0, reset: now + 60_000 };
      posts.set(ip, e);
      // forget old addresses now and then
      if (posts.size > 1000) for (const [k, v] of posts) if (v.reset < now) posts.delete(k);
    }
    return ++e.count > limit;
  }

  /** GET /api/leaderboard[?track=id] – POST /api/leaderboard { entries: LeaderboardSubmission[] } */
  function leaderboardApi(req: IncomingMessage, res: ServerResponse, url: URL) {
    if (req.method === 'GET') {
      const track = url.searchParams.get('track');
      json(res, 200, { entries: track ? leaderboard.forTrack(track) : leaderboard.top() });
      return;
    }
    if (req.method !== 'POST') {
      json(res, 405, { error: 'method not allowed' });
      return;
    }
    if (rateLimited(req)) {
      json(res, 429, { error: 'too many requests' });
      return;
    }
    readJson(req, res, (data) => {
      const entries = Array.isArray(data?.entries) ? data.entries.slice(0, MAX_ENTRIES) : [];
      json(res, 200, { ranks: leaderboard.add(entries) });
    });
  }

  /** GET /api/profiles – POST /api/profiles Profile – DELETE /api/profiles { id } */
  function profilesApi(req: IncomingMessage, res: ServerResponse) {
    if (req.method === 'GET') return json(res, 200, profiles.state());
    if (req.method !== 'POST' && req.method !== 'DELETE') return json(res, 405, { error: 'method not allowed' });
    if (!sameOrigin(req)) return json(res, 403, { error: 'Fremde Herkunft' });
    // a foreign page cannot send this type without asking first
    if (!/^application\/json\b/.test(String(req.headers['content-type']))) return json(res, 415, { error: 'JSON erwartet' });
    if (rateLimited(req, 'profiles ', PROFILE_CHANGES_PER_MINUTE)) return json(res, 429, { error: 'too many requests' });
    readJson(req, res, (data) => {
      const { status, body } = req.method === 'POST' ? profiles.put(data) : profiles.remove(data?.id);
      if (status === 200) link?.changed();
      json(res, status, body);
    });
  }

  /** GET /api/spidi: extras and badges of the Spidi Hub – POST /api/spidi/look { profile, slot, item } */
  function spidiApi(req: IncomingMessage, res: ServerResponse, look: boolean) {
    if (req.method !== (look ? 'POST' : 'GET')) return json(res, 405, { error: 'method not allowed' });
    const state = (): SpidiState => (link && !fromApp(req.headers['user-agent']) ? link.state() : { on: false });
    if (!look) return json(res, 200, state());
    if (!sameOrigin(req)) return json(res, 403, { error: 'Fremde Herkunft' });
    readJson(req, res, (data) => {
      const { profile, slot, item } = (data ?? {}) as Record<string, unknown>;
      if (!link || !state().on) return json(res, 404, { error: 'Nicht gefunden' });
      if (typeof profile !== 'string' || typeof slot !== 'string' || (typeof item !== 'string' && item !== null)) return json(res, 400, { error: 'Ungültige Auswahl' });
      if (!link.choose(profile, slot, item)) return json(res, 403, { error: 'Dieses Extra ist noch nicht verdient' });
      json(res, 200, state());
    });
  }

  function readJson(req: IncomingMessage, res: ServerResponse, done: (data: any) => void) {
    let body = '';
    // a letter like ü may be split between two chunks
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 16 * 1024) req.destroy();
    });
    req.on('end', () => {
      try {
        done(JSON.parse(body));
      } catch {
        json(res, 400, { error: 'invalid json' });
      }
    });
  }

  /** false for requests from a page of another server */
  function sameOrigin(req: IncomingMessage) {
    const origin = req.headers.origin;
    if (!origin) return true;
    try {
      return new URL(origin).host === req.headers.host;
    } catch {
      return false;
    }
  }

  /** GET /api/update – POST /api/update { password }: start the update (Docker only) */
  function updateApi(req: IncomingMessage, res: ServerResponse) {
    if (req.method === 'GET') return json(res, 200, updater.info());
    if (req.method !== 'POST') return json(res, 405, { error: 'method not allowed' });
    if (!sameOrigin(req)) return json(res, 403, { error: 'Fremde Herkunft' });
    readJson(req, res, (data) => {
      const { status, body } = updater.ask(data?.password);
      json(res, status, body);
    });
  }

  function serveStatic(req: IncomingMessage, res: ServerResponse, pathname: string) {
    let file = normalize(join(staticDir, pathname));
    // the resolved file must stay inside the static folder (no sibling folders with the same prefix)
    const rel = relative(staticDir, file);
    if (rel.startsWith('..') || isAbsolute(rel)) {
      res.writeHead(403, SECURITY_HEADERS).end();
      return;
    }
    if (!existsSync(file) || statSync(file).isDirectory()) {
      // a missing build file is a real 404: an old tab after an update must not get HTML as JavaScript
      if (/^\/assets\//.test(pathname)) {
        res.writeHead(404, { ...SECURITY_HEADERS, 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end('Nicht gefunden');
        return;
      }
      file = join(staticDir, 'index.html');
    }
    if (!existsSync(file)) {
      res.writeHead(404, { ...SECURITY_HEADERS, 'content-type': 'text/plain; charset=utf-8' })
        .end('Client nicht gebaut – bitte "npm run build" ausführen oder im Dev-Modus Port 5173 verwenden.');
      return;
    }
    const st = statSync(file);
    const ext = extname(file);
    const gzip = COMPRESSIBLE.has(ext) && st.size > 1024 && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
    const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}${gzip ? '-gz' : ''}"`;
    const headers: Record<string, string> = {
      ...SECURITY_HEADERS,
      'content-type': TYPES[ext] ?? 'application/octet-stream',
      'cache-control': file.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      etag,
      'last-modified': st.mtime.toUTCString(),
      vary: 'Accept-Encoding',
    };
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers).end();
      return;
    }
    if (gzip) headers['content-encoding'] = 'gzip';
    else headers['content-length'] = String(st.size);
    if (req.method === 'HEAD') {
      res.writeHead(200, headers).end();
      return;
    }
    const stream = createReadStream(file);
    // unreadable, or too many open files: answer instead of crashing on an unhandled error
    stream.once('error', () => {
      if (!res.headersSent) res.writeHead(503, SECURITY_HEADERS).end();
    });
    stream.once('open', () => {
      if (res.destroyed) {
        stream.destroy();
        return;
      }
      res.writeHead(200, headers);
      // pipeline closes the file when the browser aborts the download (pipe() would leave it open)
      const done = () => {};
      if (gzip) pipeline(stream, createGzip(), res, done);
      else pipeline(stream, res, done);
    });
  }

  const server = createServer((req, res) => {
    if (lanOnly && !fromLan(req)) {
      res.writeHead(403, { ...SECURITY_HEADERS, 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', connection: 'close' })
        .end('Spidi Race läuft nur im Heimnetz.');
      return;
    }
    let url: URL, pathname: string;
    try {
      url = new URL(req.url ?? '/', 'http://localhost');
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400, SECURITY_HEADERS).end();
      return;
    }
    if (url.pathname === '/api/leaderboard') {
      leaderboardApi(req, res, url);
      return;
    }
    if (url.pathname === '/api/profiles') {
      profilesApi(req, res);
      return;
    }
    if (url.pathname === '/api/update') {
      updateApi(req, res);
      return;
    }
    if (pathname === '/api/spidi' || pathname === '/api/spidi/look') {
      spidiApi(req, res, pathname !== '/api/spidi');
      return;
    }
    if (url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
      return;
    }
    serveStatic(req, res, pathname);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    if (lanOnly && !fromLan(req)) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    if (!req.url?.startsWith('/ws')) {
      socket.destroy();
      return;
    }
    // only pages served by this server and the Android app may connect (no foreign web page in a player's browser)
    if (!sameOrigin(req) && req.headers.origin !== APP_ORIGIN) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => room.add(ws));
  });

  /** Connects the Spidi Hub (Docker only, see index.ts). */
  const connect = (l: Link) => void (link = l);
  return { server, room, leaderboard, wss, profiles, connect };
}
