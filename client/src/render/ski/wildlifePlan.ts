import { rng, type Course, type Track, type Vec3 } from '@spidi/shared/ski';
import { inFinishArea } from './finishArea';
import type { Pad } from './heliPad';

/** Where chamois and ibex live beside a piste and how they jump about. Only for the eye: they never come onto the piste. */

export type Species = 'chamois' | 'ibex';

/** one herd per so many metres; distance of its middle from the net; how far the animals stray from it (m) */
const EVERY = 180, FROM_NET = [7.5, 17], STRAY = 5;
const HERD = [4, 6];
/** distance of the animals from the net, tree trunks and the landing pad (m) */
const NET_ROOM = 2.5, TREE_ROOM = 1.7, PAD_ROOM = 22;
/** places tried per herd; a skier looks at it from so far before (m); eye and animal height, room beside the line of sight (m) */
const TRIES = 120, VIEWS = [75, 50, 30], EYE = 2.5, SEEN = 1.2, SIGHT = 2;
/**
 * what makes a place bad: a tree or a slope in the line of sight, a tree among the animals, a radian beside the direction of travel,
 * lying low behind the net instead of so far (m) above the piste */
const HIDDEN = 1, CROWDED = 0.3, ASIDE = 1.2, LOW = 1.2, ABOVE = 4;
/** trees further from the middle of a herd's stretch do not matter (m) */
const AROUND = EVERY + 60;
/** a leap: length, height (m), duration (s); leaps in a row; rest between them (s) */
const LEAP = { length: [1.2, 2.2], height: 0.5, time: 0.62, row: [1, 3], rest: [5, 14] };
/** a skier closer than this (m) makes them jump sooner (their rest passes so much faster) and higher */
const SCARE = 25, HURRY = 5, SCARED = 1.3;
/** a moment on the ground between two leaps in a row (s) */
const PAUSE = 0.25;

export interface Herd {
  species: Species;
  x: number;
  z: number;
  s: number;
  side: number;
  count: number;
}

type Spot = { x: number; z: number };
const mix = ([a, b]: readonly number[], r: number) => a + (b - a) * r;

/** How badly those who come up (Spidi Race) see this place: 0 = open and straight ahead. */
export function hiddenness(t: Track, s: number, p: Vec3, trees: readonly Spot[]) {
  let bad = trees.filter((d) => Math.hypot(d.x - p.x, d.z - p.z) < STRAY).length * CROWDED;
  bad += LOW * Math.min(1, Math.max(0, 1 - (p.y - t.center(s).y) / ABOVE));
  for (const back of VIEWS) {
    const from = Math.min(t.length, s + back), c = t.center(from), down = t.tangent(from), tg = { x: -down.x, z: -down.z }, dx = p.x - c.x, dz = p.z - c.z, l = Math.hypot(dx, dz);
    bad += (ASIDE * Math.abs(Math.atan2(tg.x * dz - tg.z * dx, tg.x * dx + tg.z * dz))) / VIEWS.length;
    const near = trees.filter((d) => {
      const along = ((d.x - c.x) * dx + (d.z - c.z) * dz) / l;
      return along > 0 && along < l && Math.abs(((d.x - c.x) * dz - (d.z - c.z) * dx) / l) < SIGHT;
    });
    const slope = [0.3, 0.5, 0.7, 0.85].some((k) => t.heightAt(c.x + dx * k, c.z + dz * k).y > c.y + EYE + (p.y + SEEN - c.y - EYE) * k);
    if (near.length || slope) bad += HIDDEN;
  }
  return bad;
}

export function herds(t: Track, course: Course, pad: Pad, trees: readonly Spot[]): Herd[] {
  const rand = rng(t.def.seed * 31 + 5), out: Herd[] = [], n = Math.max(2, Math.round(course.finishS / EVERY));
  for (let k = 0; k < n; k++) {
    const mid = t.center(((k + 0.5) / n) * course.finishS), around = trees.filter((d) => Math.hypot(d.x - mid.x, d.z - mid.z) < AROUND);
    let best: Omit<Herd, 'species' | 'count'> | null = null, score = Infinity;
    for (let i = 0; i < TRIES; i++) {
      const s = ((k + 0.1 + rand() * 0.8) / n) * course.finishS, side = rand() < 0.5 ? -1 : 1;
      const p = t.pointAt(s, side * (t.netOffset(s) + mix(FROM_NET, rand()))), own = t.locate(p.x, p.z);
      if (s < 40 || inFinishArea(course, s) || t.atLandmark(own.s, 25) || own.beyond > 0) continue;
      // not between two parts of the piste
      if (Math.abs(own.d) < t.netOffset(own.s) + FROM_NET[0] - 1) continue;
      if (Math.hypot(p.x - pad.x, p.z - pad.z) < PAD_ROOM) continue;
      const bad = hiddenness(t, s, { x: p.x, y: t.heightAt(p.x, p.z).y, z: p.z }, around);
      if (bad >= score) continue;
      score = bad;
      best = { x: p.x, z: p.z, s, side };
    }
    if (best) out.push({ ...best, species: out.length % 2 ? 'ibex' : 'chamois', count: Math.round(mix(HERD, rand())) });
  }
  return out;
}

/** One animal: stands and looks, then leaps a few times to another place near its herd. */
export class Animal {
  pos: Vec3;
  yaw: number;
  /** 0..1 through the leap, −1 = stands */
  phase = -1;
  /** height above the ground (m) */
  up = 0;
  private from: Vec3;
  private to: Vec3;
  private wait: number;
  private left = 0;
  private high = 1;

  constructor(private readonly t: Track, readonly herd: Herd, private readonly trees: readonly Spot[], private readonly rand: () => number) {
    let at: Spot = herd;
    for (let i = 0; i < 12; i++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * STRAY, x = herd.x + Math.cos(a) * r, z = herd.z + Math.sin(a) * r;
      if (!this.free(x, z)) continue;
      at = { x, z };
      break;
    }
    this.pos = this.ground(at.x, at.z);
    this.from = this.to = this.pos;
    this.yaw = rand() * Math.PI * 2;
    this.wait = rand() * LEAP.rest[1];
  }

  private ground(x: number, z: number): Vec3 {
    return { x, y: this.t.heightAt(x, z).y, z };
  }

  /** Room for an animal: behind the net, not in a tree, near the herd. */
  private free(x: number, z: number) {
    if (Math.hypot(x - this.herd.x, z - this.herd.z) > STRAY) return false;
    const loc = this.t.locate(x, z);
    return Math.abs(loc.d) > this.t.netOffset(loc.s) + NET_ROOM && !this.trees.some((d) => Math.hypot(d.x - x, d.z - z) < TREE_ROOM);
  }

  private leap(scared: boolean) {
    for (let i = 0; i < 8; i++) {
      // rather straight on, more and more to the side if there is no room
      const yaw = this.yaw + (this.rand() - 0.5) * (1 + i * 0.8), len = mix(LEAP.length, this.rand());
      const x = this.pos.x - Math.sin(yaw) * len, z = this.pos.z - Math.cos(yaw) * len;
      if (!this.free(x, z)) continue;
      this.yaw = yaw;
      this.from = this.pos;
      this.to = this.ground(x, z);
      this.phase = 0;
      this.high = (scared ? SCARED : 1) * (0.7 + this.rand() * 0.5);
      return;
    }
    // no way out: turn round and try again
    this.yaw += 2;
    this.wait = 0.2;
  }

  update(dt: number, skiers: readonly Vec3[]) {
    const scared = skiers.some((p) => Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < SCARE);
    if (this.phase < 0) {
      this.wait -= dt * (scared ? HURRY : 1);
      if (this.wait > 0) return;
      if (this.left <= 0) this.left = Math.round(mix(LEAP.row, this.rand()));
      this.leap(scared);
      return;
    }
    const p = (this.phase = Math.min(1, this.phase + dt / LEAP.time)), { from, to } = this;
    this.up = 4 * p * (1 - p) * LEAP.height * this.high;
    this.pos = { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p, z: from.z + (to.z - from.z) * p };
    if (p < 1) return;
    this.phase = -1;
    this.up = 0;
    this.left--;
    this.wait = this.left > 0 ? PAUSE : mix(LEAP.rest, this.rand());
  }
}
