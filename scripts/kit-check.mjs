// Spidi Kit: checks the copies of the shared code and models in this game. Every copy carries its element, version and
// checksum in the first line; no network needed. This file is a copy itself: change it in spidi-kit (tools/).
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** only copies live here */
export const KIT_DIRS = ['client/src/kit', 'server/src/kit', 'desktop/src/kit', 'scripts/kit'];
const HEAD = /^(?:\/\/|#) Spidi Kit \| ([a-z0-9-]+) (\d+\.\d+\.\d+) \| sha256 ([0-9a-f]{64}) \|[^\n]*\n/;

/** Windows may check files out with other line ends: they do not count. */
export const normal = (text) => text.replace(/\r\n/g, '\n');
export const sum = (body) => createHash('sha256').update(normal(body)).digest('hex');
export const withHead = (id, version, body, mark = '//') => `${mark} Spidi Kit | ${id} ${version} | sha256 ${sum(body)} | copy: change it in spidi-kit, or run "kit publish" afterwards\n${normal(body)}`;

/** Takes a copy apart; null without the first line of the kit. */
export function readCopy(text) {
  const t = normal(text), m = HEAD.exec(t);
  if (!m) return null;
  const body = t.slice(m[0].length);
  return { id: m[1], version: m[2], body, intact: sum(body) === m[3] };
}

/** All problems with the copies in the folder of a game, as sentences. */
export function problems(game) {
  const found = [], versions = new Map();
  const files = KIT_DIRS.map((dir) => join(game, dir)).filter((root) => existsSync(root))
    .flatMap((root) => readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()));
  if (!files.length) return ['Keine Kopien aus dem Kit gefunden'];
  for (const f of files) {
    const copy = readCopy(readFileSync(join(f.parentPath, f.name), 'utf8'));
    if (!copy) {
      found.push(`${f.name} stammt nicht aus dem Kit`);
      continue;
    }
    if (!copy.intact) found.push(`«${copy.id}» weicht vom Kit ab: ${f.name} wurde geändert. Im Kit «kit publish ${copy.id}» ausführen`);
    const other = versions.get(copy.id);
    if (other && other !== copy.version) found.push(`«${copy.id}» ist gemischt: ${other} und ${copy.version}`);
    versions.set(copy.id, copy.version);
  }
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const found = problems(process.cwd());
  for (const p of found) console.error(process.env.GITHUB_ACTIONS ? `::error::${p}` : p);
  if (!found.length) console.log('Kopien aus dem Spidi Kit sind unverändert.');
  process.exitCode = found.length ? 1 : 0;
}
