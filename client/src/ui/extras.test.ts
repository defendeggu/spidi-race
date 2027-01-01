import { afterEach, expect, it, vi } from 'vitest';

const isle = { item: 'lack-insel', title: 'Zwei Inselwelten geschafft', from: ['islands'] };
const answer = () => ({
  on: true, looks: { aaaaaaaa: { paint: 'lack-insel', top: 'lack-insel' }, bbbbbbbb: { paint: 'lack-insel' } } as Record<string, Record<string, string>>,
  players: [
    { id: '1', name: 'Anna', color: '', profiles: ['aaaaaaaa'], items: [isle, { item: 'aus-der-zukunft', title: '', from: [] }], open: [], badges: [{ id: 'mutig', icon: '🦸', title: 'Mutig', level: 1 }], emblem: { id: 'mutig', icon: '🦸', title: 'Mutig', level: 1 } },
    { id: '2', name: 'Ben', color: '', profiles: ['bbbbbbbb'], items: [], open: [{ ...isle, steps: [{ value: 1, min: 2 }] }] },
  ],
});
async function load(link: boolean, state: object = answer()) {
  vi.resetModules();
  const store = new Map<string, string>(), fetched = vi.fn(async (_path: string, _init?: RequestInit) => Response.json(state));
  vi.stubGlobal('__SPIDI_LINK__', link);
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
  vi.stubGlobal('fetch', fetched);
  const extras = await import('./extras');
  await extras.refreshExtras();
  return { ...extras, fetched };
}
afterEach(() => vi.unstubAllGlobals());
const anna = { id: 'aaaaaaaa', name: 'Anna' }, ben = { id: 'bbbbbbbb', name: 'Ben' };

it('shows what was earned and how far the rest is', async () => {
  const x = await load(true);
  // only in its own slot, and only if earned
  expect([x.wornExtras(anna.id), x.wornExtras(ben.id), x.wornExtras(undefined)]).toEqual([{ paint: 'lack-insel' }, {}, {}]);
  expect(String(x.extraButtons(anna.id))).toContain('🏝️ Inselmuster</button>');
  expect(String(x.extraButtons(anna.id))).not.toContain('zukunft');
  expect(String(x.extraButtons(anna.id))).toContain('aria-pressed="true"');
  expect(String(x.extraButtons(ben.id))).toContain('Zwei Inselwelten geschafft in Spidi Islands <b>●○</b>');
  expect(x.extraButtons('cccccccc')).toBe('');
  expect([x.shownName(anna), x.shownName(ben)]).toEqual(['Anna 🦸', 'Ben']);
  expect(String(x.badgeRow(anna.id))).toContain('🦸 Mutig (Bronze)');
});

it('takes a worn extra off and puts another one on', async () => {
  const x = await load(true), sent = () => JSON.parse(String(x.fetched.mock.lastCall![1]!.body));
  await x.toggleExtra(anna.id, 'lack-insel');
  expect(sent()).toEqual({ profile: anna.id, slot: 'paint', item: null });
  await x.toggleExtra(anna.id, 'lack-gold');
  expect(sent()).toEqual({ profile: anna.id, slot: 'paint', item: 'lack-gold' });
  expect(await x.toggleExtra(anna.id, 'aus-der-zukunft')).toBe(false);
});

it('announces extras and badges once', async () => {
  const x = await load(true);
  expect(x.newExtras([anna, ben])).toEqual([expect.stringContaining('🎁 Aus Spidi Islands: Zwei Inselwelten geschafft. Anna'), '🦸 Anna hat den Badge «Mutig» in Bronze.']);
  expect(x.newExtras([anna, ben])).toEqual([]);
  expect([x.shortNews([]), x.shortNews(['A.', 'B.']), x.shortNews(['A.', 'B.', 'C.']), x.shortNews(['A.', 'B.', 'C.', 'D.'])]).toEqual(['', 'A. B.', 'A. B. Und noch 1 Neuigkeit in der Spidi Welt.', 'A. B. Und noch 2 Neuigkeiten in der Spidi Welt.']);
});

it.each([['in the apps', false, answer()], ['without a hub', true, { on: false }]])('shows nothing %s', async (_, link, state) => {
  const x = await load(link, state);
  expect(x.fetched).toHaveBeenCalledTimes(link ? 1 : 0);
  expect([x.wornExtras(anna.id), x.extraButtons(anna.id), x.badgeRow(anna.id), x.shownName(anna), x.newExtras([anna])]).toEqual([{}, '', '', 'Anna', []]);
});
