// Spidi Kit | update 1.0.0 | sha256 474ca4c32f1222d8c4e8ea64662363d3f7ac0b7c28966713287f7d24a1a06ab1 | copy: change it in spidi-kit, or run "kit publish" afterwards
import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** shorter passwords do not switch the update on */
export const MIN_PASSWORD = 8;
/** wrong passwords of all visitors together before the button is locked for a while */
export const MAX_WRONG = 10;
export const LOCK_MS = 15 * 60_000;

/** what the helper on the host (scripts/update-docker.sh) reports */
export type UpdateState = 'ready' | 'waiting' | 'running' | 'done' | 'failed';
const STATES: readonly UpdateState[] = ['ready', 'waiting', 'running', 'done', 'failed'];

export interface UpdateStatus {
  state: UpdateState;
  /** version the helper is working on, '' if not known yet */
  version: string;
  text: string;
}

/** answer of GET /api/update */
export interface ServerUpdate {
  /** version of the running server */
  current: string;
  /** the helper is set up and a password is configured */
  canUpdate: boolean;
  status: UpdateStatus | null;
}

export interface UpdateOptions {
  /** the button in the credits needs it; empty: no update from the page */
  password?: string;
  /** folder in which the helper on the host reports (read-only for the server) */
  statusDir?: string;
  /** folder for the request, if it is not the data folder */
  requestDir?: string;
  now?: () => number;
}

/** The options of the Docker version. The apps never call this: there the server cannot be updated. */
export const updateOptions = (env: NodeJS.ProcessEnv): UpdateOptions => ({
  password: env.UPDATE_PASSWORD,
  statusDir: env.UPDATE_DIR,
  requestDir: env.UPDATE_REQUEST_DIR,
});

export function parseUpdateStatus(raw: unknown): UpdateStatus | null {
  const s = raw as Partial<Record<keyof UpdateStatus, unknown>> | null;
  const state = STATES.find((x) => x === s?.state);
  if (!s || !state) return null;
  return {
    state,
    version: typeof s.version === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(s.version) ? s.version : '',
    text: typeof s.text === 'string' ? s.text.slice(0, 200) : '',
  };
}

const digest = (s: string) => createHash('sha256').update(s).digest();

/**
 * Update of the Docker version from the credits. The server cannot replace itself and gets no access to Docker:
 * it only leaves a request in a folder. A helper on the host (scripts/update-docker.sh) notices it, decides
 * itself what to install and reports in `statusDir`.
 */
export class ServerUpdater {
  private readonly request: string;
  private readonly now: () => number;
  private wrong = 0;
  private lockedUntil = 0;

  constructor(dataDir: string, private readonly version: string, private readonly opts: UpdateOptions = {}) {
    this.request = join(opts.requestDir || dataDir, 'update-request');
    this.now = opts.now ?? Date.now;
  }

  private report(): UpdateStatus | null {
    if (!this.opts.statusDir) return null;
    try {
      return parseUpdateStatus(JSON.parse(readFileSync(join(this.opts.statusDir, 'status.json'), 'utf8')));
    } catch {
      return null;
    }
  }

  /** GET /api/update */
  info(): ServerUpdate {
    const report = this.report();
    const canUpdate = (this.opts.password?.length ?? 0) >= MIN_PASSWORD && !!report;
    // who may not update from here does not need to know more
    if (!canUpdate) return { current: this.version, canUpdate, status: null };
    const waiting = existsSync(this.request);
    return { current: this.version, canUpdate, status: waiting ? { state: 'waiting', version: '', text: '' } : report };
  }

  /** POST /api/update { password }: asks the helper for the newest version. Call it only for requests from the own page. */
  ask(password: unknown): { status: number; body: ServerUpdate | { error: string } } {
    const no = (status: number, error: string) => ({ status, body: { error } });
    if (!this.info().canUpdate) return no(403, 'Updates über die Seite sind auf diesem Server nicht eingerichtet');
    if (this.lockedUntil > this.now()) return no(429, 'Zu viele falsche Passwörter. Bitte in einer Viertelstunde nochmals versuchen.');
    // digests have the same length, so the comparison tells nothing about the password
    if (typeof password !== 'string' || !timingSafeEqual(digest(password), digest(this.opts.password!))) {
      if (++this.wrong >= MAX_WRONG) {
        this.lockedUntil = this.now() + LOCK_MS;
        this.wrong = 0;
      }
      return no(403, 'Das Passwort stimmt nicht');
    }
    this.wrong = 0;
    // without content: the helper would not believe it anyway
    writeFileSync(this.request, '');
    return { status: 200, body: this.info() };
  }
}
