import { request } from 'node:http';
import type { NetworkInterfaceInfo } from 'node:os';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createApp } from './app';
import { isLan } from './lan';

const adapters = { eth0: [{ family: 'IPv6', address: '2001:db8:1:2::10', internal: false } as NetworkInterfaceInfo] };

describe('home network', () => {
  it.each(['127.0.0.1', '10.0.0.5', '172.16.0.1', '172.31.255.255', '192.168.1.20', '169.254.3.4', '::ffff:192.168.1.20', '::1', 'fd12::1', 'fe80::1%eth0'])(
    'accepts %s', (ip) => expect(isLan(ip, adapters)).toBe(true));

  it.each(['8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.0.1', '100.64.0.1', '::ffff:8.8.8.8', '::ffff:808:808', '2001:db8:1:3::10', '', 'unknown'])(
    'refuses "%s"', (ip) => expect(isLan(ip, adapters)).toBe(false));

  it('accepts public IPv6 addresses only from the own network', () => {
    expect(isLan('2001:db8:1:2::99', adapters)).toBe(true);
    expect(isLan('2001:db8:1:2::99', {})).toBe(false);
  });
});

describe('server for the home network only', () => {
  const app = createApp({ staticDir: '/nirgends', dataDir: '/nirgends' });
  let port = 0;
  beforeAll(async () => {
    await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
    port = (app.server.address() as { port: number }).port;
  });
  afterAll(async () => {
    app.room.close();
    app.wss.close();
    await new Promise((r) => app.server.close(r));
  });

  const get = (path: string, forwarded?: string) => new Promise<number>((resolve, reject) => {
    request({ host: '127.0.0.1', port, path, agent: false, headers: forwarded ? { 'x-forwarded-for': forwarded } : {} }, (res) => {
      res.resume();
      resolve(res.statusCode!);
    }).on('error', reject).end();
  });
  const socket = (forwarded: string) => new Promise<string>((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'x-forwarded-for': forwarded } });
    ws.on('open', () => { ws.terminate(); resolve('open'); });
    ws.on('error', (e) => resolve(e.message));
  });

  it('refuses visitors from the internet behind a proxy: page, API and WebSocket', async () => {
    for (const path of ['/', '/api/leaderboard', '/api/update', '/health']) expect(await get(path, '8.8.8.8')).toBe(403);
    expect(await get('/health', '8.8.8.8, 192.168.1.2')).toBe(403);
    expect(await socket('8.8.8.8')).toContain('403');
  });

  it('serves the home network, directly and through a proxy', async () => {
    expect(await get('/health')).toBe(200);
    expect(await get('/health', '192.168.1.20')).toBe(200);
    expect(await socket('192.168.1.20')).toBe('open');
  });

  it('LAN_ONLY=off also serves visitors from the internet', async () => {
    const open = createApp({ staticDir: '/nirgends', dataDir: '/nirgends', lanOnly: false });
    await new Promise<void>((r) => open.server.listen(0, '127.0.0.1', r));
    const res = await fetch(`http://127.0.0.1:${(open.server.address() as { port: number }).port}/health`, { headers: { 'x-forwarded-for': '8.8.8.8' } });
    expect(res.status).toBe(200);
    open.room.close();
    open.wss.close();
    open.server.closeAllConnections();
    await new Promise((r) => open.server.close(r));
  });
});
