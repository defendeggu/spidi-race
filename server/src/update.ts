import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RELEASE_URL = 'https://api.github.com/repos/defendeggu/spidi-race/releases/latest';
/** the answer of GitHub is kept this long: its API allows only 60 requests per hour */
const CACHE_MS = 5 * 60_000;
/** wrong passwords of all players together before the button is locked for a while */
const MAX_WRONG = 10, LOCK_MS = 15 * 60_000;

export type UpdateStatus = {
  /** Docker container whose helper is set up (scripts/docker-update.sh setup) */
  enabled: boolean;
  /** running in Docker: the credits explain how to set the helper up */
  docker: boolean;
  version: string;
  /** the helper has not yet picked up the last request */
  pending: boolean;
};
export type UpdateResult = 'started' | 'latest' | 'wrong' | 'locked' | 'disabled';

/** 'salt:hash' (hex), the content of the password file */
export async function hashPassword(password: string, salt = randomBytes(16)) {
  return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
}

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 32, (e, key) => (e ? reject(e) : resolve(key))));
}

/** true when version a (1.2.3) is newer than b */
export function newer(a: string, b: string) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

async function latestRelease() {
  const res = await fetch(RELEASE_URL, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'spidi-race' }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`GitHub: ${res.status}`);
  const version = /^v(\d+\.\d+\.\d+)$/.exec(String(((await res.json()) as { tag_name?: unknown }).tag_name))?.[1];
  if (!version) throw new Error('GitHub: unexpected version');
  return version;
}

/**
 * Update button of the Docker version. The container cannot replace itself and has no access to Docker: after the
 * right password it only creates the file `request`. A helper on the host (scripts/docker-update.sh) waits for it
 * and fetches the newest official image; the request has no content, so nobody can make the helper do anything else.
 */
export class Updates {
  private cache: { version: string; until: number } | null = null;
  private wrong = 0;
  private lockedUntil = 0;

  constructor(private o: { dir: string; version: string; docker: boolean; latest?: () => Promise<string>; now?: () => number }) {}

  private get passwordFile() { return join(this.o.dir, 'password'); }
  private get requestFile() { return join(this.o.dir, 'request'); }
  private now() { return (this.o.now ?? Date.now)(); }

  status(): UpdateStatus {
    return { enabled: this.o.docker && existsSync(this.passwordFile), docker: this.o.docker, version: this.o.version, pending: existsSync(this.requestFile) };
  }

  /** the newest version when it is newer than the running one; rejects when GitHub cannot be reached */
  async available() {
    if (!this.cache || this.cache.until < this.now()) this.cache = { version: await (this.o.latest ?? latestRelease)(), until: this.now() + CACHE_MS };
    return newer(this.cache.version, this.o.version) ? this.cache.version : null;
  }

  async start(password: string): Promise<UpdateResult> {
    if (!this.status().enabled) return 'disabled';
    if (this.lockedUntil > this.now()) return 'locked';
    // counted before the slow check, so that many tries at once do not slip through
    if (++this.wrong >= MAX_WRONG) {
      this.lockedUntil = this.now() + LOCK_MS;
      this.wrong = 0;
    }
    const [salt, hash] = readFileSync(this.passwordFile, 'utf8').trim().split(':').map((h) => Buffer.from(h, 'hex'));
    if (!salt?.length || hash?.length !== 32 || !timingSafeEqual(await derive(password, salt), hash)) return 'wrong';
    this.wrong = 0;
    this.lockedUntil = 0;
    if (!(await this.available())) return 'latest';
    writeFileSync(this.requestFile, '');
    return 'started';
  }
}
