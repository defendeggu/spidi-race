import type { Track } from './track';

/** The downhill course on a piste: gates and finish line, and the line through them. */
const COURSE = {
  /** the finish line lies this far before the end of the piste (the run-out follows) */
  finishBeforeEnd: 35,
  /** first gate at this fraction, spacing (m), distance between the poles (m) */
  first: 0.06,
  spacing: 120,
  width: 12,
  /** no gate on a kicker, nor this far beyond it where the cars land: uphill (Spidi Race); nor this close to a landmark (m) */
  afterJump: 50,
  landmarkRoom: 20,
  /** gates swing this far towards the edge (fraction of the free room); half as far in a bend of this radius (m) */
  swing: 0.55,
  bendRadius: 45,
  /** no swing in bends tighter than this (m) */
  tightRadius: 90,
  /** keep this much room between a gate pole and the piste edge (m) */
  edgeRoom: 2,
} as const;

/** Each side of a gate is a panel between two poles; this wide (m), outwards from the inner pole. */
export const GATE_PANEL = 2;

export interface CourseGate {
  /** position along the piste and lateral offset of the gate's centre (m) */
  s: number;
  d: number;
  /** distance between the two poles (m) */
  width: number;
}

export interface Course {
  gates: CourseGate[];
  finishS: number;
}

export function buildCourse(track: Track): Course {
  const finishS = track.length - COURSE.finishBeforeEnd, { width } = COURSE, gates: CourseGate[] = [];
  let side = 1;
  for (let s = COURSE.first * track.length; s < finishS - 40; s += COURSE.spacing) {
    // a gate in the air cannot be passed
    if (track.jumps.some((j) => s >= j.start - COURSE.afterJump && s <= j.end + 4)) continue;
    // nor on a bridge or under one: it is narrow enough
    if (track.atLandmark(s, COURSE.landmarkRoom)) continue;
    const room = Math.max(0, track.widthAt(s) / 2 - width / 2 - COURSE.edgeRoom), k = Math.abs(track.curvature[Math.round(s)]);
    // in a tight bend the gate stands in the middle, the bend itself is the task
    const bend = k > 1 / COURSE.tightRadius ? 0 : 1 / (1 + k * COURSE.bendRadius);
    gates.push({ s, d: side * room * COURSE.swing * track.def.gateSwing * bend, width });
    side = -side;
  }
  return { gates, finishS };
}

/**
 * Lateral offset of the racing line at s: through the centre of every gate, smooth in between, on the
 * centre line before the first and after the last gate.
 */
export function lineOffset(course: Course, s: number) {
  const g = course.gates;
  const knots = [{ s: 0, d: 0 }, ...g, { s: course.finishS + 20, d: 0 }];
  for (let i = 1; i < knots.length; i++) {
    if (s > knots[i].s) continue;
    const a = knots[i - 1], b = knots[i];
    const u = Math.min(1, Math.max(0, (s - a.s) / Math.max(1e-6, b.s - a.s)));
    return a.d + (b.d - a.d) * ((1 - Math.cos(u * Math.PI)) / 2);
  }
  return 0;
}
