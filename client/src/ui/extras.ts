import { EXTRAS, parseEmblem, type Extra, type Extras } from '@spidi/shared';
// types only, nothing of the server gets into the client
import type { LinkedPlayer, SpidiState } from '../../../server/src/spidiTypes';
import { html, type SafeHtml } from './html';

/**
 * Extras for the karts and badges, earned in the other Spidi games (github.com/defendeggu/spidi-kit). Only the build
 * for the Docker image has this; in the apps Vite removes everything behind LINK.
 */
const LINK = typeof __SPIDI_LINK__ !== 'undefined' && __SPIDI_LINK__;
const SEEN = 'spidi-race-extras';
const GAMES: Record<string, { icon: string; name: string }> = {
  flight: { icon: '✈️', name: 'Spidi Flight' }, race: { icon: '🏎️', name: 'Spidi Race' }, run: { icon: '⭐', name: 'Spidi Run' }, islands: { icon: '🏝️', name: 'Spidi Islands' }, ski: { icon: '⛷️', name: 'Spidi Ski' },
};
const LEVELS = ['', 'Bronze', 'Silber', 'Gold'];
const iconsOf = (from: readonly string[]) => from.map((g) => GAMES[g]?.icon ?? '🎁').join('');
const namesOf = (from: readonly string[]) => from.map((g) => GAMES[g]?.name ?? g).join(' und ') || 'den Spidi-Spielen';
const known = (x: { item: string }) => Object.hasOwn(EXTRAS, x.item);

let state: SpidiState = { on: false };

async function ask(path: string, body?: unknown) {
  const res = await fetch(path, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as SpidiState;
}

/** Asks the own server; true if something is different now. */
export async function refreshExtras(): Promise<boolean> {
  if (!LINK) return false;
  const before = JSON.stringify(state);
  try {
    state = await ask('/api/spidi');
  } catch {
    /* not reachable: what is known stays */
  }
  return JSON.stringify(state) !== before;
}

const playerOf = (profile: string | undefined): LinkedPlayer | undefined => (LINK && profile && state.on ? state.players.find((p) => p.profiles.includes(profile)) : undefined);

/** What the kart of a profile looks like: chosen, and really earned. */
export function wornExtras(profile: string | undefined): Extras {
  const p = playerOf(profile), worn: Extras = {};
  if (!p || !state.on) return worn;
  for (const [slot, item] of Object.entries(state.looks[profile!] ?? {}))
    if (known({ item }) && EXTRAS[item].slot === slot && p.items.some((x) => x.item === item)) worn[slot as Extra['slot']] = item;
  return worn;
}

/** Puts an extra on or takes it off again; false if that did not work. */
export async function toggleExtra(profile: string, item: string): Promise<boolean> {
  if (!LINK || !known({ item })) return false;
  const { slot } = EXTRAS[item];
  try {
    state = await ask('/api/spidi/look', { profile, slot, item: wornExtras(profile)[slot] === item ? null : item });
    return true;
  } catch {
    return false;
  }
}

/** Name with the favourite badge behind it, only to be shown. */
export function shownName(p: { id?: string; name: string }) {
  const emblem = parseEmblem(playerOf(p.id)?.emblem?.icon);
  return emblem ? `${p.name} ${emblem}` : p.name;
}

/** Up to five points as points, more as numbers. */
const progress = (steps: readonly { value: number; min: number }[]) =>
  steps.map(({ value, min }) => (min <= 5 ? '●'.repeat(Math.min(value, min)) + '○'.repeat(Math.max(0, min - value)) : `${Math.min(value, min)}/${min}`)).join(' + ');

/** Buttons for the extras of a profile; what is still to be earned shows how far it is. */
export function extraButtons(profile: string | undefined): SafeHtml | '' {
  const p = playerOf(profile), items = p?.items.filter(known) ?? [], open = p?.open.filter(known) ?? [];
  if (!items.length && !open.length) return '';
  const worn = Object.values(wornExtras(profile));
  return html`<div class="extras"><h3>Extras fürs Kart</h3>
    ${items.length ? html`<div class="toggle">${items.map((x) => html`<button class="${worn.includes(x.item) ? 'sel' : ''}" data-a="extra" data-id="${x.item}" aria-pressed="${String(worn.includes(x.item))}" title="Aus ${namesOf(x.from)}: ${x.title}">${iconsOf(x.from)} ${EXTRAS[x.item].name}</button>`)}</div>` : ''}
    ${open.map((x) => html`<p class="hint">🔒 ${EXTRAS[x.item].name}: ${x.title} in ${namesOf(x.from)} <b>${progress(x.steps)}</b></p>`)}
  </div>`;
}

/** Badges over all games; the favourite one is chosen on the page of the hub. */
export function badgeRow(profile: string): SafeHtml | '' {
  const badges = playerOf(profile)?.badges;
  return badges?.length ? html`<p class="hint">Spidi-Badges: ${badges.map((b) => `${b.icon} ${b.title} (${LEVELS[b.level]})`).join(', ')}</p>` : '';
}

/** Texts for extras and badges that were not announced on this device yet; each one comes once. */
export function newExtras(profiles: readonly { id: string; name: string }[]): string[] {
  if (!LINK || !state.on) return [];
  let seen: unknown;
  try {
    seen = JSON.parse(localStorage.getItem(SEEN) ?? '[]');
  } catch {
    /* broken: everything is announced again */
  }
  const told = new Set(Array.isArray(seen) ? seen : []), texts: string[] = [];
  const tell = (key: string, text: string) => {
    if (told.has(key)) return;
    told.add(key);
    texts.push(text);
  };
  for (const { id, name } of profiles) {
    for (const x of playerOf(id)?.items.filter(known) ?? [])
      tell(`${id}:${x.item}`, `🎁 Aus ${namesOf(x.from)}: ${x.title}. ${name} hat fürs Kart das Extra «${EXTRAS[x.item].name}», zu finden unter Fahrer.`);
    for (const b of playerOf(id)?.badges ?? []) tell(`${id}:badge:${b.id}:${b.level}`, `${b.icon} ${name} hat den Badge «${b.title}» in ${LEVELS[b.level]}.`);
  }
  try {
    if (texts.length) localStorage.setItem(SEEN, JSON.stringify([...told]));
  } catch {
    /* forbidden: announced again the next time */
  }
  return texts;
}

/** The first time a family connects the hub there may be a dozen news: two are shown, the rest as a number. */
export const shortNews = (texts: readonly string[]) =>
  [...texts.slice(0, 2), ...(texts.length > 2 ? [`Und noch ${texts.length - 2} ${texts.length === 3 ? 'Neuigkeit' : 'Neuigkeiten'} in der Spidi Welt.`] : [])].join(' ');
