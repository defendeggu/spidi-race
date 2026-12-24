/** Splitscreen layout for 1–4 local players. Pure (no DOM, no three.js) so it can be unit-tested. */

export const MAX_LOCAL = 4;

/** fractions of the screen: x, y (from the top), width, height */
export type Rect = [number, number, number, number];

/** View of player k of n: full screen, top / bottom, or a 2×2 grid for three and four. */
export function viewRect(k: number, n: number): Rect {
  if (n <= 1) return [0, 0, 1, 1];
  if (n === 2) return [0, k * 0.5, 1, 0.5];
  return [(k % 2) * 0.5, Math.floor(k / 2) * 0.5, 0.5, 0.5];
}

/** The quarter nobody drives in with three players (it shows a big map), otherwise null. */
export function freeRect(n: number): Rect | null {
  return n === 3 ? viewRect(3, 4) : null;
}

/** Stereo position of player k's sounds: with two players one side each, in the grid the side of the view. */
export function viewPan(k: number, n: number) {
  if (n <= 1) return 0;
  return k % 2 === 0 ? -0.45 : 0.45;
}

/** Engine volume per player: several engines together must not get louder and louder. */
export function viewVolume(n: number) {
  return [1, 1, 0.75, 0.6, 0.5][Math.min(n, MAX_LOCAL)];
}

/** HUD size classes: compact for two views, additionally quad for quarters of the screen. */
export function hudSize(n: number) {
  return n > 2 ? ' compact quad' : n > 1 ? ' compact' : '';
}
