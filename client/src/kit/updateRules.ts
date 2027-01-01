// Spidi Kit | update 1.0.0 | sha256 b0002bb10a77327344961deac6e80147b8c1ee41a71fc75952531e80838ec706 | copy: change it in spidi-kit, or run "kit publish" afterwards
/**
 * Update from GitHub: which version is the newest and which file belongs to which device. Pure functions without
 * network; the page and the Windows app use the same rules.
 */

/** no installer or APK is anywhere near this size (bytes) */
const MAX_FILE = 1024 * 1024 * 1024;
const VERSION = /^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/;

export type UpdatePlatform = 'windows' | 'android';

export interface ReleaseFile {
  name: string;
  url: string;
  size: number;
  /** 64 hex digits, lower case */
  sha256: string;
}

export interface Release {
  version: string;
  files: Partial<Record<UpdatePlatform, ReleaseFile>>;
}

/** "1.10.0" as three numbers; null for anything else (no pre-releases). */
export function parseVersion(v: unknown): [number, number, number] | null {
  const m = typeof v === 'string' ? VERSION.exec(v) : null;
  return m && [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Is `candidate` a higher version than `installed`? False if one of them is no version. */
export function isNewer(candidate: string, installed: string) {
  const a = parseVersion(candidate), b = parseVersion(installed);
  if (!a || !b) return false;
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] > b[i];
}

export interface ReleaseRules {
  /** address that names the newest release */
  api: string;
  /** page of the newest release, for people */
  page: string;
  /** Answer of `api`; null if it is no finished release. Files with a foreign address or without a checksum are left out. */
  parse(raw: unknown): Release | null;
}

/** The rules of one game, e.g. releaseRules('spidi-ski', 'Spidi-Ski'). */
export function releaseRules(repo: string, prefix: string): ReleaseRules {
  const home = `https://github.com/defendeggu/${repo}/releases`;
  const fileName = (platform: UpdatePlatform, version: string) => (platform === 'windows' ? `${prefix}-Setup-${version}.exe` : `${prefix}-${version}.apk`);

  function parseFile(raw: unknown, name: string, version: string): ReleaseFile | null {
    const a = raw as { name?: unknown; browser_download_url?: unknown; size?: unknown; digest?: unknown } | null;
    if (!a || a.name !== name) return null;
    const url = `${home}/download/v${version}/${name}`;
    const sha256 = typeof a.digest === 'string' ? /^sha256:([0-9a-f]{64})$/.exec(a.digest)?.[1] : undefined;
    if (a.browser_download_url !== url || !sha256) return null;
    if (typeof a.size !== 'number' || !Number.isInteger(a.size) || a.size <= 0 || a.size > MAX_FILE) return null;
    return { name, url, size: a.size, sha256 };
  }

  return {
    api: `https://api.github.com/repos/defendeggu/${repo}/releases/latest`,
    page: `${home}/latest`,
    parse(raw) {
      const r = raw as { tag_name?: unknown; draft?: unknown; prerelease?: unknown; assets?: unknown } | null;
      if (!r || typeof r !== 'object' || typeof r.tag_name !== 'string' || !r.tag_name.startsWith('v') || r.draft || r.prerelease) return null;
      const version = r.tag_name.slice(1);
      if (!parseVersion(version)) return null;
      const files: Release['files'] = {};
      for (const platform of ['windows', 'android'] as const)
        for (const a of Array.isArray(r.assets) ? r.assets : []) {
          const file = parseFile(a, fileName(platform, version), version);
          if (file) files[platform] = file;
        }
      return { version, files };
    },
  };
}
