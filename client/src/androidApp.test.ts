import { afterEach, describe, expect, it, vi } from 'vitest';
import { newerApk, serverSocket } from './androidApp';
import { addLocal, localBoard } from './localBoard';

afterEach(() => vi.unstubAllGlobals());

describe('address of the game server', () => {
  it('completes what the player types', () => {
    expect(serverSocket(' 192.168.1.20 ')).toBe('ws://192.168.1.20:8090/ws');
    expect(serverSocket('nas:9000')).toBe('ws://nas:9000/ws');
    expect(serverSocket('nas:80')).toBe('ws://nas/ws');
    expect(serverSocket('http://nas:8090/')).toBe('ws://nas:8090/ws');
    expect(serverSocket('https://race.example')).toBe('wss://race.example/ws');
  });

  it('refuses what is no address', () => {
    for (const t of ['', '   ', 'zwei worte', 'user@host', 'nas/pfad', 'http://']) expect(serverSocket(t), t).toBeNull();
  });
});

describe('update of the app', () => {
  const release = (tag: string, name: string, url: string) =>
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ tag_name: tag, assets: [{ name, browser_download_url: url }] })));
  const url = 'https://github.com/defendeggu/spidi-race/releases/download/v2.6.0/Spidi-Race-2.6.0.apk';

  it('offers only a newer release with an APK of this project', async () => {
    release('v2.6.0', 'Spidi-Race-2.6.0.apk', url);
    expect(await newerApk('2.5.0')).toEqual({ version: '2.6.0', url });
    expect(await newerApk('2.6.0')).toBeNull();
    release('v2.6.0', 'Setup.exe', url);
    expect(await newerApk('2.5.0')).toBeNull();
    release('v2.6.0', 'x.apk', 'https://evil.example/x.apk');
    expect(await newerApk('2.5.0')).toBeNull();
  });
});

describe('leaderboard on the device', () => {
  it('ranks, keeps and checks results', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    const sub = (name: string, bestLap: number) => ({ name, carId: 'falcone', trackId: 'alpenpass', laps: 2, time: bestLap * 2 + 3, bestLap, mode: 'solo' as const });
    expect(addLocal([sub('Anna', 70), sub('Ben', 65)])).toEqual([2, 1]);
    expect(addLocal([sub('Speedy', 5), sub('Cleo', 68)])).toEqual([0, 2]);
    expect(localBoard('alpenpass').map((e) => e.name).sort()).toEqual(['Anna', 'Ben', 'Cleo']);
    for (let i = 0; i < 80; i++) addLocal([sub(`P${i}`, 71 + i)]);
    expect(localBoard('alpenpass')).toHaveLength(50);
    store.set('spidi-race-board', 'kaputt');
    expect(localBoard('alpenpass')).toEqual([]);
  });
});
