// Spidi Kit | update 1.0.0 | sha256 ff9eac97a8f715f604dc0231f22705e4b4f6792fdec848116566c677cc069f3a | copy: change it in spidi-kit, or run "kit publish" afterwards
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { isNewer, type ReleaseFile, type ReleaseRules } from './updateRules';

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Silent, over the existing installation, then start the game again (arguments of the electron-builder installer). */
const INSTALLER_ARGS = ['--updated', '/S', '--force-run'];

/** nothing arrives any more for this long: give up (ms) */
const STALL_MS = 60_000;

/** Installer of the newest version, or null if the installed one is up to date. The app asks itself instead of trusting the page. */
export async function findUpdate(rules: ReleaseRules, installed: string, get: Fetch): Promise<ReleaseFile | null> {
  const res = await get(rules.api, { cache: 'no-store', headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!res) throw new Error('GitHub ist nicht erreichbar.');
  const release = res.ok ? rules.parse(await res.json().catch(() => null)) : null;
  if (!release) throw new Error(`Bei GitHub ist keine Version zu finden (${res.status}).`);
  if (!isNewer(release.version, installed)) return null;
  if (!release.files.windows) throw new Error('Zu dieser Version gibt es noch keinen Installer.');
  return release.files.windows;
}

/** Loads the file into the (emptied) folder and returns its path, but only if size and checksum are right. */
export async function download(file: ReleaseFile, dir: string, get: Fetch, onProgress: (share: number) => void): Promise<string> {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const path = join(dir, file.name);
  const abort = new AbortController();
  let stall = setTimeout(() => abort.abort(), STALL_MS);
  try {
    const res = await get(file.url, { signal: abort.signal });
    if (!res.ok || !res.body) throw new Error(`Antwort ${res.status}`);
    const hash = createHash('sha256');
    let size = 0, shown = 0;
    const check = new Transform({
      transform(chunk: Buffer, _enc, done) {
        clearTimeout(stall);
        stall = setTimeout(() => abort.abort(), STALL_MS);
        size += chunk.length;
        if (size > file.size) return done(new Error('zu gross'));
        hash.update(chunk);
        // whole percents are enough; 1 is only reported after the check
        const share = Math.min(0.99, Math.floor((size / file.size) * 100) / 100);
        if (share > shown) onProgress((shown = share));
        done(null, chunk);
      },
    });
    await pipeline(Readable.fromWeb(res.body as ReadableStream), check, createWriteStream(path), { signal: abort.signal });
    if (size !== file.size || hash.digest('hex') !== file.sha256) throw new Error('Prüfsumme');
    return path;
  } catch {
    await rm(dir, { recursive: true, force: true });
    throw new Error('Der Installer liess sich nicht vollständig herunterladen.');
  } finally {
    clearTimeout(stall);
  }
}

export interface UpdaterOptions {
  rules: ReleaseRules;
  /** version of the running app */
  installed: string;
  /** false outside the installed Windows app */
  possible: boolean;
  /** own folder for the installer, gets emptied */
  dir: string;
  get: Fetch;
  /** closes the app: the installer waits for that */
  quit: () => void;
}

/**
 * Update of the Windows app from the credits. The returned function resolves to an error text, or to null when the
 * installer takes over. The page can only call it; what is installed is decided here.
 */
export function createUpdater(o: UpdaterOptions) {
  let running = false;
  // the installer of the last update (still busy right after it: gone the next time)
  void rm(o.dir, { recursive: true, force: true }).catch(() => {});

  return async (onProgress: (share: number) => void): Promise<string | null> => {
    if (!o.possible) return 'Das geht nur in der installierten Windows-App.';
    if (running) return 'Das Update läuft bereits.';
    running = true;
    try {
      const file = await findUpdate(o.rules, o.installed, o.get);
      if (!file) return 'Die neueste Version ist schon installiert.';
      const installer = await download(file, o.dir, o.get, onProgress);
      onProgress(1);
      await new Promise<void>((resolve, reject) => {
        const child = spawn(installer, INSTALLER_ARGS, { detached: true, stdio: 'ignore' });
        child.once('error', () => reject(new Error('Der Installer startet nicht.')));
        child.once('spawn', () => {
          child.unref();
          resolve();
        });
      });
      // a moment for the last message
      setTimeout(o.quit, 1500);
      return null;
    } catch (e) {
      return (e as Error).message;
    } finally {
      running = false;
    }
  };
}
