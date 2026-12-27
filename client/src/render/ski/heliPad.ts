import type { Course, Track } from '@spidi/shared/ski';

/** Where the rescue helicopter is parked; the model is in helicopter.ts. */

/** radius of the landing pad, its distance from the net (m) */
export const PAD_RADIUS = 7.5;
const FROM_NET = 5;
/** steps outwards that are tried, so many metres apart */
const TRIES = 4, STEP = 4;
/** it stands in this part of the piste (fractions), away from start, finish area, bridges and tight bends */
const FROM = 0.2, TO = 0.8;
const BEND = 1 / 150;

export interface Pad {
  x: number;
  z: number;
  /** height of the pad, of the lowest ground under it */
  y: number;
  low: number;
  s: number;
  side: number;
}

/** The most level place beside the piste, where nothing else is. */
export function heliPad(t: Track, course: Course): Pad {
  let best: Pad | null = null, score = Infinity;
  const steps = 60;
  for (let k = 0; k <= steps; k++) {
    const s = course.finishS * (FROM + ((TO - FROM) * k) / steps), tg = t.tangent(s);
    if (t.atLandmark(s, 60) || t.inJump(s, 20)) continue;
    const bend = Math.abs(t.curvature[Math.round((s / t.length) * (t.n - 1))]);
    for (const side of [-1, 1])
      for (let i = 0; i < TRIES; i++) {
        const d = side * (t.netOffset(s) + FROM_NET + PAD_RADIUS + i * STEP), c = t.center(s);
        const x = c.x - tg.z * d, z = c.z + tg.x * d;
        // a bend may bring another part of the piste close
        const own = t.locate(x, z);
        if (Math.abs(own.d) < t.netOffset(own.s) + PAD_RADIUS + FROM_NET - 1) continue;
        let low = Infinity, high = -Infinity;
        for (let a = 0; a < 12; a++) for (const r of [0, PAD_RADIUS / 2, PAD_RADIUS]) {
          const h = t.heightAt(x + Math.cos((a * Math.PI) / 6) * r, z + Math.sin((a * Math.PI) / 6) * r).y;
          low = Math.min(low, h);
          high = Math.max(high, h);
        }
        // level, near, not far above or below the piste, and seen in time on a straight
        const v = high - low + i * 0.6 + Math.abs(high - c.y) * 0.15 + Math.max(0, bend - BEND) * 150;
        if (v < score) {
          score = v;
          best = { x, z, y: high + 0.15, low, s, side };
        }
      }
  }
  if (!best) throw new Error(`Lauberhorn: kein Platz für den Helikopter`);
  return best;
}
