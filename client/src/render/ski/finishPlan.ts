import type { Course, Track } from '@spidi/shared/ski';

/** Ground plan of the round grandstand around the finish and its run-out; the scenery is in finishArea.ts. */

/** length of one piece of the stand (m) */
const MODULE_LENGTH = 12.6;
/** the stand begins this far before the finish line, this far behind the net (m) */
export const STAND_FROM = 28;
export const STAND_GAP = 2.2;

/** Point of a way around the finish: `along` its direction, `out` away from the snow. */
interface LoopPoint {
  x: number;
  z: number;
  along: { x: number; z: number };
  out: { x: number; z: number };
}

/**
 * The way around the run-out, `gap` metres outside of the net: from the right net at the end of the piste
 * around the half circle to the left one. `length` in metres.
 */
export function finishLoop(t: Track, gap: number) {
  const { radius, centre } = t.runout, R = radius + gap;
  const c = t.center(t.length), tg = t.tangent(t.length), right = { x: -tg.z, z: tg.x };
  const side = centre, arc = Math.PI * R;
  /** d to the right, b behind the end */
  const make = (d: number, b: number, ad: number, ab: number, od: number, ob: number): LoopPoint => ({
    x: c.x + right.x * d + tg.x * b, z: c.z + right.z * d + tg.z * b,
    along: { x: right.x * ad + tg.x * ab, z: right.z * ad + tg.z * ab }, out: { x: right.x * od + tg.x * ob, z: right.z * od + tg.z * ob },
  });
  const point = (u: number) => {
    if (u < side) return make(R, u, 0, 1, 1, 0);
    if (u > side + arc) return make(-R, centre - (u - side - arc), 0, -1, -1, 0);
    const a = (u - side) / R;
    return make(R * Math.cos(a), centre + R * Math.sin(a), -Math.sin(a), Math.cos(a), Math.cos(a), Math.sin(a));
  };
  return { length: 2 * side + arc, side, arc, radius: R, point };
}

/** One piece of the grandstand: middle of its front, width there, how much wider it gets per metre of depth and side. */
interface Module extends LoopPoint {
  width: number;
  flare: number;
}

/** The pieces from the right side of the piste around the finish to the left side. */
export function standModules(t: Track, course: Course): Module[] {
  const out: Module[] = [];
  const from = course.finishS - STAND_FROM, n = Math.round((t.length - from) / MODULE_LENGTH), L = (t.length - from) / n;
  const beside = (side: number, k: number): Module => {
    const s = from + (k + 0.5) * L, tg = t.tangent(s), p = t.pointAt(s, side * (t.netOffset(s) + STAND_GAP));
    // clockwise seen from the snow: down the piste on the right, back up on the left
    return { x: p.x, z: p.z, along: { x: tg.x * side, z: tg.z * side }, out: { x: -tg.z * side, z: tg.x * side }, width: L, flare: 0 };
  };
  for (let k = 0; k < n; k++) out.push(beside(1, k));
  const loop = finishLoop(t, STAND_GAP), bends = Math.round(loop.arc / MODULE_LENGTH), h = Math.tan(Math.PI / bends / 2);
  const straight = loop.side > 1;
  if (straight) out.push({ ...loop.point(loop.side / 2), width: loop.side, flare: 0 });
  for (let k = 0; k < bends; k++) out.push({ ...loop.point(loop.side + ((k + 0.5) / bends) * loop.arc), width: 2 * loop.radius * h, flare: h });
  if (straight) out.push({ ...loop.point(loop.length - loop.side / 2), width: loop.side, flare: 0 });
  for (let k = n - 1; k >= 0; k--) out.push(beside(-1, k));
  return out;
}
