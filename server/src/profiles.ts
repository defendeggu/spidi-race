import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { isProfileId, MAX_PROFILES, mergeLogs, parseProfile, type Profile } from '@spidi/shared';

/** ids of deleted profiles kept, so that other devices delete them too */
const MAX_DELETED = 500;

/** The profiles of all players as a JSON file (few, small and rarely changed: written at once). */
export class ProfileStore {
  private profiles: Profile[] = [];
  private deleted: string[] = [];

  constructor(private file: string) {
    if (!existsSync(file)) return;
    try {
      const data = JSON.parse(readFileSync(file, 'utf8'));
      if (!Array.isArray(data?.profiles)) throw new Error('keine Profile');
      this.profiles = data.profiles.map(parseProfile).filter((p: Profile | null) => p !== null);
      if (Array.isArray(data.deleted)) this.deleted = data.deleted.filter(isProfileId);
    } catch (e) {
      console.error(`[profile] ${file} konnte nicht gelesen werden, Kopie in ${file}.defekt:`, e);
      try {
        copyFileSync(file, `${file}.defekt`);
      } catch {
        /* unreadable */
      }
    }
  }

  state() {
    return { profiles: this.profiles, deleted: this.deleted };
  }

  put(v: unknown): { status: number; body: unknown } {
    const p = parseProfile(v);
    if (!p) return { status: 400, body: { error: 'Ungültiges Profil' } };
    if (this.deleted.includes(p.id)) return { status: 410, body: { error: 'Dieses Profil wurde gelöscht' } };
    const k = this.profiles.findIndex((x) => x.id === p.id);
    if (k < 0 && this.profiles.length >= MAX_PROFILES) return { status: 409, body: { error: `Höchstens ${MAX_PROFILES} Profile` } };
    // driven with on another device in the meantime: nothing gets lost
    if (k >= 0) this.profiles[k] = { ...p, log: mergeLogs(this.profiles[k].log, p.log) };
    else this.profiles.push(p);
    this.write();
    return { status: 200, body: { profile: k >= 0 ? this.profiles[k] : p } };
  }

  remove(id: unknown): { status: number; body: unknown } {
    if (!isProfileId(id)) return { status: 400, body: { error: 'Ungültige Kennung' } };
    this.profiles = this.profiles.filter((p) => p.id !== id);
    if (!this.deleted.includes(id)) this.deleted = [...this.deleted, id].slice(-MAX_DELETED);
    this.write();
    return { status: 200, body: { ok: true } };
  }

  private write() {
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      writeFileSync(tmp, JSON.stringify({ version: 1, ...this.state() }));
      renameSync(tmp, this.file);
    } catch (e) {
      console.error(`[profile] !!! Profile können NICHT gespeichert werden (${this.file}). Schreibrechte des Ordners prüfen.`, e);
    }
  }
}
