import type { Course, Track } from '@spidi/shared/ski';

/** Where the three friends from Spidi Run stand and how they move; how they look is in fans.ts. */

export const FANS = ['Murmeli', 'Lotti', 'Flöckli'] as const;
export type FanName = (typeof FANS)[number];

/** Spidi Race: behind the line the cars wait for the start, so they stand a little above it, beside the way of the cars (m) */
const BEHIND = -14;
/** the first one stands this far beside the middle, the others further out (m) */
const BESIDE = 15;
const APART = 2.1;
/** the middle one stands a little further back (m) */
const STAGGER = 0.8;
/** a skier gets this much room to both sides, and they start to move when he is this far before them (m) */
const ROOM = 2;
const AHEAD = 12;
const PASSED = 2.5;
/** they never come closer to each other than this (m) */
const TOGETHER = 1.5;
/** how fast they jump aside (1/s) */
const ASIDE = 7;

interface Spot {
  x: number;
  z: number;
}

/** Their row behind the finish, on the side away from the sun: the stage turns to the other one. */
export class FanRow {
  /** distance from the middle, outwards (m) */
  readonly out = FANS.map((_, i) => BESIDE + i * APART);
  private readonly c: Spot;
  private readonly f: Spot;
  readonly side: 1 | -1;

  constructor(private readonly t: Track, course: Course, sun: Spot) {
    const s = course.finishS + BEHIND, tg = t.tangent(s), flat = Math.hypot(tg.x, tg.z);
    this.c = t.center(s);
    this.f = { x: tg.x / flat, z: tg.z / flat };
    this.side = sun.x * -this.f.z + sun.z * this.f.x > 0 ? -1 : 1;
  }

  /** where number `i` stands now */
  at(i: number) {
    const { c, f } = this, d = this.side * this.out[i], b = (i % 2) * STAGGER, x = c.x - f.z * d + f.x * b, z = c.z + f.x * d + f.z * b;
    return { x, y: this.t.heightAt(x, z).y, z };
  }

  /** They make room for a skier who comes straight at them, and go back afterwards. */
  update(dt: number, skiers: readonly Spot[]) {
    const want = FANS.map((_, i) => BESIDE + i * APART);
    for (const s of skiers) {
      const x = s.x - this.c.x, z = s.z - this.c.z, o = (z * this.f.x - x * this.f.z) * this.side, b = x * this.f.x + z * this.f.z;
      if (b < -AHEAD || b > PASSED) continue;
      // by where they stand now: whoever has started to one side goes on
      const first = this.out.findIndex((w) => w > o), outer = first < 0 ? want.length : first;
      for (let i = outer; i < want.length; i++) want[i] = Math.max(want[i], i === outer ? o + ROOM : want[i - 1] + TOGETHER);
      for (let i = outer - 1; i >= 0; i--) want[i] = Math.min(want[i], i === outer - 1 ? o - ROOM : want[i + 1] - TOGETHER);
    }
    const k = 1 - Math.exp(-ASIDE * dt);
    want.forEach((w, i) => (this.out[i] += (w - this.out[i]) * k));
  }
}

/** Everybody cheers in an own way: jumps per second, height (m), how far the body rocks (rad), phase. */
const MANNER: Record<FanName, { hz: number; hop: number; rock: number; phase: number }> = {
  Murmeli: { hz: 2.1, hop: 0.34, rock: 0.05, phase: 0 },
  Lotti: { hz: 1.5, hop: 0.2, rock: 0.12, phase: 1.1 },
  Flöckli: { hz: 1.75, hop: 0.14, rock: 0.2, phase: 2.3 },
};
/** from this mood on they wave, and from this one on they jump with both arms up */
const WAVE = 0.08;
const JUMP = 0.45;

export interface FanPose {
  /** above the snow (m) */
  up: number;
  /** 1 = as tall as usual, less just before and after a jump */
  squash: number;
  /** to the side (rad) */
  rock: number;
  /** how far the arms are lifted sideways (rad, 0 = hanging down) */
  arms: [number, number];
  /** spread legs in the air (rad) */
  legs: number;
  /** head back (rad) */
  nod: number;
}

const ramp = (from: number, to: number, x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));

/** `mood` 0..1: nobody near … somebody comes in. `rest`: how far the arms stand off the body. */
export function fanPose(name: FanName, time: number, mood: number, rest: number): FanPose {
  const m = MANNER[name], wave = ramp(WAVE, WAVE + 0.15, mood), jump = ramp(JUMP, JUMP + 0.3, mood);
  const beat = Math.PI * m.hz * time + m.phase, air = Math.abs(Math.sin(beat));
  const breath = Math.sin(time * 2.2 + m.phase) * 0.05, swing = Math.sin(time * 8 + m.phase) * 0.28;
  // first one arm waves, then both are up
  const raised = 2.5 + 0.3 * air;
  const right = rest + breath + (2.35 + swing - rest) * wave, left = rest + breath;
  return {
    up: jump * m.hop * air,
    squash: 1 - jump * 0.14 * (1 - air) ** 3,
    rock: Math.sin(beat) * m.rock * (0.15 + 0.85 * wave),
    arms: [left + (raised - left) * jump, right + (raised - right) * jump],
    legs: 0.35 * jump * air,
    nod: 0.15 * wave,
  };
}
