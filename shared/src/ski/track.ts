import { clamp, type Vec3 } from './math';
import type { HeightField, Landmark, PisteDef } from './schema';
import { centripetalCatmullRom } from './spline';
import { valueNoise2 } from './noise';

/** Spacing of the resampled centre line in metres. */
export const TRACK_DS = 1;
/** length of the knoll beyond a kicker's lip per metre of kicker height */
const KICK_KNOLL = 3;

/** A kicker from s = `start` to `end`. Spidi Race: seen from below, `end` is where the ramp begins and `start` the end of the knoll. */
export interface Jump {
  start: number;
  lip: number;
  end: number;
  height: number;
}

/**
 * Shape of the terrain beside the piste (concept 4.1: deep snow, hills, forest, softly blended in).
 * Not part of the feel tuning: changing it changes the pistes, so it lives here with the geometry.
 */
export const TERRAIN = {
  /** distance of the safety nets from the piste edge (m); between edge and net lies deep snow */
  netGap: 6,
  netHeight: 1.6,
  /** … at a bridge or an underpass only this far, narrowing over so many metres before and after it */
  landmarkGap: 1.2,
  landmarkRamp: 25,
  /** gully under a bridge: depth, it begins this far beyond the net and is this wide to the full depth, ends within … to … (m) */
  gullyDepth: 6,
  gullyFrom: 0.4,
  gullyBank: 4,
  gullyEnd: [22, 50],
  /** soft berm right beside the edge: height (m) and width (m) */
  bermHeight: 1.1,
  bermWidth: 9,
  /** further out the terrain climbs with this grade */
  outerGrade: 0.14,
  /** hills: noise amplitude (m) */
  noiseAmp: 7,
  /** behind the start the mountain keeps climbing with this grade */
  startGrade: 0.35,
  /** real pistes: the prepared strip blends into the real ground from … to … metres beyond the edge */
  geoFrom: 8,
  geoTo: 45,
  /** … inside of a tight bend sooner: over at least geoBlend metres, done after geoMin at the earliest */
  geoBlend: 6,
  geoMin: 7,
  /** … the middle counts as this much nearer: the curvature is smoothed, the bend a little tighter at one point */
  geoTight: 0.85,
  /** … bends wider than this do not matter (m) */
  outerRoom: 1000,
  /** … and matter less with the distance along the piste (m per m) */
  roomGrowth: 0.15,
  /** … around the finish later: the stands need level ground; it starts this far before the end (m) */
  geoFinishFrom: 22,
  geoFinishTo: 70,
  geoFinish: 75,
  /** … with small hills on top (part of noiseAmp) */
  geoNoise: 0.2,
} as const;

/** The furthest a skier gets behind the end of the piste (m); the net closes the run-out in a half circle. */
export const RUNOUT = 40;

/** Position on the piste: arc length s (m), lateral offset d (m, right positive), nearest sample index. */
export interface TrackLoc {
  s: number;
  d: number;
  /** distance beyond the start (< 0) or the end (> 0) along the end tangents, else 0 */
  beyond: number;
  i: number;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const smoothstep = (a: number, b: number, x: number) => smooth(clamp((x - a) / (b - a), 0, 1));

/** Piecewise interpolation of `at`-keyed values with smooth transitions between the keys. */
function keyed<T extends { at: number }>(keys: readonly T[], at: number, value: (k: T) => number, fallback: number) {
  if (!keys.length) return fallback;
  if (at <= keys[0].at) return value(keys[0]);
  for (let i = 1; i < keys.length; i++) {
    if (at <= keys[i].at) {
      const a = keys[i - 1], b = keys[i];
      const t = smooth((at - a.at) / Math.max(1e-9, b.at - a.at));
      return value(a) + (value(b) - value(a)) * t;
    }
  }
  return value(keys[keys.length - 1]);
}

/** Smooth height of a grid (cubic B-spline): no edges between the cells. */
export function fieldHeight(f: HeightField, x: number, z: number) {
  const u = clamp((x - f.x0) / f.cell, 0, f.nx - 1), v = clamp((z - f.z0) / f.cell, 0, f.nz - 1);
  const i = Math.floor(u), j = Math.floor(v);
  const w = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
  const wu = w(u - i), wv = w(v - j);
  let y = 0;
  for (let b = 0; b < 4; b++) {
    const row = clamp(j + b - 1, 0, f.nz - 1) * f.nx;
    for (let a = 0; a < 4; a++) y += wu[a] * wv[b] * f.h[row + clamp(i + a - 1, 0, f.nx - 1)];
  }
  return y;
}

/**
 * The geometry of a piste, built once from its PisteDef: the centre line resampled every metre with
 * horizontal tangents, width, banking and features, plus the height of the whole surrounding terrain.
 * Pure and deterministic: the simulation, the server and the renderer all use the same heights.
 */
export class Track {
  readonly length: number;
  /** samples every TRACK_DS metres (horizontal arc length) */
  readonly n: number;
  readonly cx: Float64Array;
  readonly cy: Float64Array;
  readonly cz: Float64Array;
  /** horizontal unit tangent (downhill direction) */
  readonly tx: Float64Array;
  readonly tz: Float64Array;
  readonly width: Float64Array;
  /** height added at the right edge (negative: the left edge is raised), from banking */
  readonly bankSlope: Float64Array;
  /** signed curvature (1/m), positive = turning left; smoothed */
  readonly curvature: Float64Array;
  /** how far to the left and right of the centre line the piste stays the nearest one (m): radius of the bends around */
  private readonly roomLeft: Float64Array;
  private readonly roomRight: Float64Array;
  readonly landmarks: { type: Landmark['type']; s: number; length: number }[];
  /** distance of the nets from the edge */
  private readonly gap: Float64Array;
  readonly jumps: Jump[] = [];
  /** height of the kickers on the piste (fades out beside it, so the forest stays untouched) */
  readonly kick: Float64Array;

  constructor(readonly def: PisteDef) {
    const dense = centripetalCatmullRom(def.spline, 64);
    // cumulative horizontal length of the dense polyline
    const acc = [0];
    for (let i = 1; i < dense.length; i++) acc.push(acc[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][2] - dense[i - 1][2]));
    this.length = acc[acc.length - 1];
    this.n = Math.floor(this.length / TRACK_DS) + 1;
    const n = this.n;
    this.cx = new Float64Array(n);
    this.cy = new Float64Array(n);
    this.cz = new Float64Array(n);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const s = i * TRACK_DS;
      while (j < dense.length - 2 && acc[j + 1] < s) j++;
      const t = clamp((s - acc[j]) / Math.max(1e-9, acc[j + 1] - acc[j]), 0, 1);
      const a = dense[j], b = dense[j + 1];
      this.cx[i] = a[0] + (b[0] - a[0]) * t;
      this.cy[i] = a[1] + (b[1] - a[1]) * t;
      this.cz[i] = a[2] + (b[2] - a[2]) * t;
    }
    this.tx = new Float64Array(n);
    this.tz = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const dx = this.cx[b] - this.cx[a], dz = this.cz[b] - this.cz[a];
      const l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l;
      this.tz[i] = dz / l;
    }
    // curvature from the heading change, smoothed over ±10 m
    const raw = new Float64Array(n);
    for (let i = 1; i < n - 1; i++) {
      const cross = this.tx[i - 1] * this.tz[i + 1] - this.tz[i - 1] * this.tx[i + 1];
      const dot = this.tx[i - 1] * this.tx[i + 1] + this.tz[i - 1] * this.tz[i + 1];
      // heading measured from −Z with positive = left: a left turn makes cross (x·z' − z·x') negative
      raw[i] = -Math.atan2(cross, dot) / (2 * TRACK_DS);
    }
    this.curvature = new Float64Array(n);
    const R = 10;
    for (let i = 0; i < n; i++) {
      let sum = 0, cnt = 0;
      for (let k = Math.max(0, i - R); k <= Math.min(n - 1, i + R); k++) {
        sum += raw[k];
        cnt++;
      }
      this.curvature[i] = sum / cnt;
    }
    this.roomLeft = new Float64Array(n).fill(Infinity);
    this.roomRight = new Float64Array(n).fill(Infinity);
    for (const [room, side] of [[this.roomLeft, 1], [this.roomRight, -1]] as const) {
      // growing with the distance from the bend, in both directions along the piste
      for (let i = 0; i < n; i++) room[i] = Math.min(TERRAIN.outerRoom, TERRAIN.geoTight / Math.max(1e-9, this.curvature[i] * side), i ? room[i - 1] + TRACK_DS * TERRAIN.roomGrowth : Infinity);
      for (let i = n - 2; i >= 0; i--) room[i] = Math.min(room[i], room[i + 1] + TRACK_DS * TERRAIN.roomGrowth);
    }
    this.width = new Float64Array(n);
    this.bankSlope = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const at = (i * TRACK_DS) / this.length;
      this.width[i] = keyed(def.width, at, (k) => k.w, 30);
      const deg = keyed(def.bank, at, (k) => k.deg, 0);
      const k = this.curvature[i];
      // the outer edge is raised: in a left turn (k > 0) the right edge goes up
      const fade = Math.min(1, Math.abs(k) * 60);
      this.bankSlope[i] = Math.tan((deg * Math.PI) / 180) * Math.sign(k) * fade;
    }
    this.landmarks = def.landmarks.map((m) => ({ type: m.type, s: m.at * this.length, length: m.length }));
    this.gap = new Float64Array(n).fill(TERRAIN.netGap);
    for (const m of this.landmarks)
      for (let i = 0; i < n; i++) {
        const off = Math.abs(i * TRACK_DS - m.s) - m.length / 2;
        this.gap[i] = Math.min(this.gap[i], TERRAIN.landmarkGap + (TERRAIN.netGap - TERRAIN.landmarkGap) * smoothstep(0, TERRAIN.landmarkRamp, off));
      }
    // the ramp down from the start house: steepest at the top, runs out into the piste
    const ramp = def.startRamp;
    for (let i = 0; i * TRACK_DS < ramp.length; i++) this.cy[i] += ramp.height * (1 - (i * TRACK_DS) / ramp.length) ** 2;
    // kickers: a ramp that gets steeper towards the lip, beyond it a steep knoll back down to the slope.
    // Spidi Race: made for those who come up, so the ramp lies below the lip (s greater) and the knoll above it
    this.kick = new Float64Array(n);
    for (const f of def.jumps) {
      // the lip sits on a sample
      const lip = Math.round((f.at * this.length) / TRACK_DS) * TRACK_DS, end = lip + f.length;
      const start = lip - Math.max(2, f.height * KICK_KNOLL);
      this.jumps.push({ start, lip, end, height: f.height });
      for (let i = 0; i < n; i++) {
        const s = i * TRACK_DS;
        if (s >= lip && s < end) this.kick[i] += f.height * ((end - s) / f.length) ** 2;
        else if (s > start && s < lip) this.kick[i] += f.height * smoothstep(start, lip, s);
      }
    }
  }

  /** Is s on a kicker (ramp or knoll), or this far behind it? */
  inJump(s: number, after = 4) {
    return this.jumps.some((j) => s >= j.start - 1 && s <= j.end + after);
  }

  private idx(s: number) {
    return clamp(Math.round(s / TRACK_DS), 0, this.n - 1);
  }

  /** Interpolated centre line point at arc length s (clamped to the piste). */
  center(s: number): Vec3 {
    const f = clamp(s / TRACK_DS, 0, this.n - 1);
    const i = Math.min(this.n - 2, Math.floor(f));
    const t = f - i;
    return {
      x: this.cx[i] + (this.cx[i + 1] - this.cx[i]) * t,
      y: this.cy[i] + (this.cy[i + 1] - this.cy[i]) * t,
      z: this.cz[i] + (this.cz[i + 1] - this.cz[i]) * t,
    };
  }

  /** Horizontal unit tangent at s. */
  tangent(s: number) {
    const i = this.idx(s);
    return { x: this.tx[i], z: this.tz[i] };
  }

  /** Width of the groomed piste at s. */
  widthAt(s: number) {
    const f = clamp(s / TRACK_DS, 0, this.n - 1);
    const i = Math.min(this.n - 2, Math.floor(f));
    return this.width[i] + (this.width[i + 1] - this.width[i]) * (f - i);
  }

  /** World point at arc length s and lateral offset d (right positive), on the surface. */
  pointAt(s: number, d: number): Vec3 {
    const c = this.center(s);
    const t = this.tangent(s);
    const x = c.x - t.z * d, z = c.z + t.x * d;
    return { x, y: this.surfaceY(s, d, x, z), z };
  }

  /**
   * Nearest centre line position of a world point. `hint` (a sample index from the last query) makes
   * this a short local search; without it the whole line is scanned coarsely first.
   */
  locate(x: number, z: number, hint = -1): TrackLoc {
    const n = this.n;
    const d2 = (i: number) => (this.cx[i] - x) ** 2 + (this.cz[i] - z) ** 2;
    let i: number;
    if (hint < 0 || hint >= n) {
      i = 0;
      let best = Infinity;
      for (let k = 0; k < n; k += 4) {
        const v = d2(k);
        if (v < best) {
          best = v;
          i = k;
        }
      }
    } else i = hint;
    // hill climbing with shrinking steps
    let cur = d2(i);
    for (let step = 16; step >= 1; step >>= 1) {
      for (;;) {
        const a = i - step >= 0 ? d2(i - step) : Infinity;
        const b = i + step < n ? d2(i + step) : Infinity;
        if (a < cur && a <= b) {
          i -= step;
          cur = a;
        } else if (b < cur) {
          i += step;
          cur = b;
        } else break;
      }
    }
    // project onto the neighbouring segment
    let s = i * TRACK_DS;
    const tx = this.tx[i], tz = this.tz[i];
    const along = (x - this.cx[i]) * tx + (z - this.cz[i]) * tz;
    let beyond = 0;
    if (i === 0 && along < 0) beyond = along;
    else if (i === n - 1 && along > 0) beyond = along;
    else s = clamp(s + clamp(along, -TRACK_DS, TRACK_DS), 0, (n - 1) * TRACK_DS);
    const c = this.center(s);
    const t = this.tangent(s);
    const d = (x - c.x) * -t.z + (z - c.z) * t.x;
    return { s, d, beyond, i };
  }

  /** Height of the surface at piste coordinates (s, d); x, z is the same point in the world (for the noise). */
  surfaceY(s: number, d: number, x: number, z: number, beyond = 0) {
    const f = clamp(s / TRACK_DS, 0, this.n - 1);
    const i = Math.min(this.n - 2, Math.floor(f));
    const t = f - i;
    const lerp = (a: Float64Array) => a[i] + (a[i + 1] - a[i]) * t;
    const half = lerp(this.width) / 2;
    let y = lerp(this.cy) + clamp(d, -half, half) * lerp(this.bankSlope);
    const e = Math.abs(d) - half;
    const real = this.def.terrain;
    // behind the end the prepared ground closes in a half circle, before the start it ends soon
    const out = !beyond ? e : beyond > 0 ? this.outside(d, beyond, half) : Math.hypot(beyond, Math.max(0, e));
    const k = lerp(this.kick);
    if (k) y += k * (e > 0 ? smoothstep(TERRAIN.bermWidth, 0, e) : 1);
    if (e > 0) y -= this.gully(s, e - lerp(this.gap));
    if (e > 0) {
      y += TERRAIN.bermHeight * smoothstep(0, TERRAIN.bermWidth, e) + TERRAIN.outerGrade * Math.max(0, e - TERRAIN.bermWidth);
    }
    if (out > 0) {
      const f = smoothstep(this.length - 2 * TERRAIN.geoFinish, this.length - TERRAIN.geoFinish, s);
      let from = TERRAIN.geoFrom + (TERRAIN.geoFinishFrom - TERRAIN.geoFrom) * f, to = TERRAIN.geoTo + (TERRAIN.geoFinishTo - TERRAIN.geoTo) * f;
      // inside of a bend: at its middle the piste above and below meet, there must be real ground by then
      to = clamp(lerp(d < 0 ? this.roomLeft : this.roomRight) - half, TERRAIN.geoMin, to);
      from = Math.min(from, to - TERRAIN.geoBlend);
      if (out <= from) return beyond < 0 ? y - beyond * TERRAIN.startGrade : y;
      const ground = fieldHeight(real, x, z) + valueNoise2(this.def.seed, x, z) * TERRAIN.noiseAmp * TERRAIN.geoNoise;
      if (beyond < 0) y += -beyond * TERRAIN.startGrade;
      return y + (ground - (e > 0 ? this.gully(s, e - lerp(this.gap)) : 0) - y) * smoothstep(from, to, out);
    }
    if (beyond < 0) y += -beyond * TERRAIN.startGrade;
    return y;
  }

  /** Terrain height at a world point; returns the location too, so callers can reuse it as a hint. */
  heightAt(x: number, z: number, hint = -1): { y: number; loc: TrackLoc } {
    const loc = this.locate(x, z, hint);
    return { y: this.surfaceY(loc.s, loc.d, x, z, loc.beyond), loc };
  }

  /** Surface normal at a world point (finite differences, 0.5 m). */
  normalAt(x: number, z: number, hint = -1): Vec3 {
    const h = 0.5;
    const yx0 = this.heightAt(x - h, z, hint).y, yx1 = this.heightAt(x + h, z, hint).y;
    const yz0 = this.heightAt(x, z - h, hint).y, yz1 = this.heightAt(x, z + h, hint).y;
    const nx = -(yx1 - yx0) / (2 * h), nz = -(yz1 - yz0) / (2 * h);
    const l = Math.hypot(nx, 1, nz);
    return { x: nx / l, y: 1 / l, z: nz / l };
  }

  /** Half width at s plus the gap to the safety net: the furthest a skier can get from the centre line. */
  netOffset(s: number) {
    const f = clamp(s / TRACK_DS, 0, this.n - 1), i = Math.min(this.n - 2, Math.floor(f));
    return this.widthAt(s) / 2 + this.gap[i] + (this.gap[i + 1] - this.gap[i]) * (f - i);
  }

  /** How much deeper the ground lies beside a bridge, `out` metres beyond the net. */
  private gully(s: number, out: number) {
    let deep = 0;
    if (out > TERRAIN.gullyFrom)
      for (const m of this.landmarks) {
        if (m.type !== 'bridge') continue;
        const along = smoothstep(m.length * 0.75, m.length * 0.3, Math.abs(s - m.s));
        deep = Math.max(deep, TERRAIN.gullyDepth * along * smoothstep(TERRAIN.gullyFrom, TERRAIN.gullyFrom + TERRAIN.gullyBank, out) * smoothstep(TERRAIN.gullyEnd[1], TERRAIN.gullyEnd[0], out));
      }
    return deep;
  }

  /** Is this place on or beside a bridge or an underpass, `room` metres around it? */
  atLandmark(s: number, room = 0) {
    return this.landmarks.some((m) => Math.abs(s - m.s) < m.length / 2 + room);
  }

  /** How far a point behind the end of the piste lies outside a half circle of this radius around the run-out. */
  private outside(d: number, beyond: number, radius: number) {
    return Math.hypot(d, Math.max(0, beyond - this.runout.centre)) - radius;
  }

  /**
   * The run-out behind the end: the nets of both sides go on and meet in a half circle of `radius` around
   * the point `centre` metres behind the end.
   */
  get runout() {
    const radius = this.netOffset(this.length);
    return { radius, centre: Math.max(0, RUNOUT - radius) };
  }

  /** Bounding box of the centre line (for the terrain mesh). */
  bounds() {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < this.n; i++) {
      x0 = Math.min(x0, this.cx[i]);
      x1 = Math.max(x1, this.cx[i]);
      z0 = Math.min(z0, this.cz[i]);
      z1 = Math.max(z1, this.cz[i]);
      y0 = Math.min(y0, this.cy[i]);
      y1 = Math.max(y1, this.cy[i]);
    }
    return { x0, x1, z0, z1, y0, y1 };
  }
}

/** Built tracks are cached: the geometry is immutable and used by the simulation and the renderer. */
const cache = new WeakMap<PisteDef, Track>();
export function buildTrack(def: PisteDef) {
  let t = cache.get(def);
  if (!t) {
    t = new Track(def);
    cache.set(def, t);
  }
  return t;
}
