import { clamp, lerp } from './math';
import { buildCourse, buildTrack, RUNOUT, type Course, type PisteDef, type Track as Piste } from './ski';

export type TrackTheme = 'alpine' | 'coast' | 'city' | 'speedway' | 'desert' | 'forest' | 'table' | 'airport' | 'snow';
/** Every theme but the ski piste, which has a world of its own (client/src/render/ski). */
export type LoopTheme = Exclude<TrackTheme, 'snow'>;
/** 'race' = car race (single, splitscreen, network), 'kart' = kart race with items */
export type TrackMode = 'race' | 'kart';
/**
 * 'town' cars drive only in the open practice town, 'kart's in kart races on road and offroad tracks
 * (no race track has these classes)
 */
export type CarClass = 'road' | 'offroad' | 'micro' | 'town' | 'kart';
export type Surface = 'asphalt' | 'dirt' | 'sand' | 'mud' | 'water' | 'snow';
export const SURFACES: Surface[] = ['asphalt', 'dirt', 'sand', 'mud', 'water', 'snow'];

/** Grip factor, rolling drag (per m/s) and visual roughness of each surface. */
export const SURFACE_PROPS: Record<Surface, { grip: number; drag: number; rough: number }> = {
  asphalt: { grip: 1, drag: 0, rough: 0 },
  dirt: { grip: 0.8, drag: 0.03, rough: 0.6 },
  sand: { grip: 0.72, drag: 0.07, rough: 0.5 },
  mud: { grip: 0.55, drag: 0.24, rough: 0.9 },
  water: { grip: 0.6, drag: 0.24, rough: 0.4 },
  // groomed piste: slippery, but it rolls well
  snow: { grip: 0.66, drag: 0.02, rough: 0.3 },
};

/**
 * A jump: at control-point position u the road rises over `up` metres to `height` (parabolic kicker),
 * optionally followed by a `gap` (pit `depth` metres deep, e.g. a riverbed) and a landing slope of `land` metres.
 */
export interface JumpDef {
  u: number;
  up: number;
  height: number;
  gap?: number;
  depth?: number;
  land: number;
}

export interface TrackDef {
  id: string;
  name: string;
  description: string;
  theme: TrackTheme;
  /** default road width in metres */
  width: number;
  /** closed loop of control points: [x, z, height, width?]; empty with `piste` */
  points: number[][];
  /** avalanche galleries: [fromU, toU, side] with U in control-point units, side = mountain side (-1 left / +1 right) */
  galleries?: number[][];
  defaultLaps: number;
  seed: number;
  /** road banking in corners: slope = -curvature * gain, clamped to ±max (default gain 4, max 0.08) */
  banking?: { gain: number; max: number };
  /** vehicle class allowed on this track (default 'road') */
  class?: CarClass;
  /** default surface (default 'asphalt') and sections with other surfaces: [fromU, toU, surface] */
  surface?: Surface;
  surfaces?: [number, number, Surface][];
  jumps?: JumpDef[];
  /** initial camera: behind the car (default) or bird's-eye view */
  camera?: 'chase' | 'topdown';
  /**
   * In which modes the track is offered. Default: every track in the car race, every track except the
   * micro ones in the kart race.
   */
  modes?: TrackMode[];
  /**
   * From A to B instead of a loop: up a ski piste, driven once. The start line is the finish line of the ski race; the
   * finish line and the end of the track lie this far below the start house (m).
   */
  piste?: { def: PisteDef; finish: number; top: number };
  /** names of the sections of a piste: [fraction of its length where it begins, seen from the top, name] */
  sections?: [number, string][];
}

/** A gate to drive through. */
export interface Gate {
  /** arc length on the track */
  s: number;
  idx: number;
  /** lateral offset of its middle and half its width */
  lat: number;
  halfWidth: number;
}

export interface Projection {
  idx: number;
  t: number;
  s: number;
  /** signed lateral offset, positive = right of the driving direction */
  lat: number;
  y: number;
  halfWidth: number;
  /** distance of the barrier from the middle line */
  wall: number;
  rx: number;
  rz: number;
  tx: number;
  tz: number;
}

export interface TrackPoint {
  x: number;
  y: number;
  z: number;
  heading: number;
  idx: number;
}

/** Distance from road edge to the barrier. */
export const WALL_OFFSET = 1.6;
const SPACING = 2;
const SEARCH_WINDOW = 20;

function centripetal(p0: number[], p1: number[], p2: number[], p3: number[], t: number, out: number[]) {
  const d = (a: number[], b: number[]) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) || 1e-4;
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const tt = lerp(t1, t2, t);
  for (let k = 0; k < 3; k++) {
    const a1 = ((t1 - tt) * p0[k] + (tt - t0) * p1[k]) / (t1 - t0);
    const a2 = ((t2 - tt) * p1[k] + (tt - t1) * p2[k]) / (t2 - t1);
    const a3 = ((t3 - tt) * p2[k] + (tt - t2) * p3[k]) / (t3 - t2);
    const b1 = ((t2 - tt) * a1 + (tt - t0) * a2) / (t2 - t0);
    const b2 = ((t3 - tt) * a2 + (tt - t1) * a3) / (t3 - t1);
    out[k] = ((t2 - tt) * b1 + (tt - t1) * b2) / (t2 - t1);
  }
}

/** Moving average around the loop. */
function smoothAlong(a: Float64Array, radius: number, passes: number) {
  const n = a.length;
  const tmp = new Float64Array(n);
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += a[(i + k + n) % n];
      tmp[i] = sum / (radius * 2 + 1);
    }
    a.set(tmp);
  }
}

interface DenseLine {
  x: number[];
  z: number[];
  h: number[];
  /** position in control points */
  u: number[];
  /** length up to each point; the last value is the whole loop */
  cum: Float64Array;
}

/** The loop through the control points in small steps. */
function denseLine(points: number[][]): DenseLine {
  const P = points.map((p) => [p[0], p[1], p[2]]), m = P.length, SUB = 64;
  const x: number[] = [], z: number[] = [], h: number[] = [], u: number[] = [], tmp = [0, 0, 0];
  for (let i = 0; i < m; i++) {
    for (let k = 0; k < SUB; k++) {
      centripetal(P[(i - 1 + m) % m], P[i], P[(i + 1) % m], P[(i + 2) % m], k / SUB, tmp);
      x.push(tmp[0]);
      z.push(tmp[1]);
      h.push(tmp[2]);
      u.push(i + k / SUB);
    }
  }
  const cum = new Float64Array(x.length + 1);
  for (let j = 0; j < x.length; j++) {
    const k = (j + 1) % x.length;
    cum[j + 1] = cum[j] + Math.hypot(x[k] - x[j], z[k] - z[j]);
  }
  return { x, z, h, u, cum };
}

/**
 * A race track: a closed loop, a centripetal Catmull-Rom spline through the control points resampled at equal
 * arc length (~2 m) in the horizontal plane; or an open line up a ski piste, one sample per metre.
 */
export class Track {
  readonly def: TrackDef;
  readonly n: number;
  readonly ds: number;
  /** length of the whole line (closed: one lap) */
  readonly length: number;
  /** from A to B: the samples do not wrap around */
  readonly open: boolean;
  /** arc length of the start line, and distance from there to the finish (closed: one lap) */
  readonly startS: number;
  readonly raceLength: number;
  readonly gates: Gate[] = [];
  /** names of the sections in driving direction and where they begin (m from the start line) */
  readonly sections: [number, string][] = [];
  /** the ski piste this track runs up; `bottom`: place on the piste (m from the top) of the first sample */
  readonly piste: { track: Piste; course: Course; bottom: number } | null = null;
  readonly px: Float64Array;
  readonly py: Float64Array;
  readonly pz: Float64Array;
  readonly tx: Float64Array;
  readonly tz: Float64Array;
  readonly rx: Float64Array;
  readonly rz: Float64Array;
  readonly hw: Float64Array;
  /** distance of the barrier (piste: the net) from the middle line */
  readonly wall: Float64Array;
  readonly curv: Float64Array;
  readonly bank: Float64Array;
  readonly grade: Float64Array;
  readonly gallery: Int8Array;
  /** surface index into SURFACES per sample */
  readonly surface: Uint8Array;
  /** extra height of jumps/pits per sample (already included in py) */
  readonly jumpH: Float64Array;
  readonly u: Float64Array;
  readonly bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, minY: Infinity, maxY: -Infinity };

  constructor(def: TrackDef) {
    this.def = def;
    const open = (this.open = !!def.piste);
    const line = def.piste ? null : denseLine(def.points);
    if (def.piste) {
      const track = buildTrack(def.piste.def);
      // from the middle of the run-out, a few metres before its net
      this.piste = { track, course: buildCourse(track), bottom: Math.floor(track.length) + RUNOUT - 2 };
      this.length = this.piste.bottom - def.piste.top;
      this.n = this.length + 1;
      this.ds = 1;
    } else {
      this.length = line!.cum[line!.x.length];
      this.n = Math.round(this.length / SPACING);
      this.ds = this.length / this.n;
    }
    const n = this.n;

    const alloc = () => new Float64Array(n);
    this.px = alloc(); this.py = alloc(); this.pz = alloc();
    this.tx = alloc(); this.tz = alloc(); this.rx = alloc(); this.rz = alloc();
    this.hw = alloc(); this.wall = alloc(); this.curv = alloc(); this.bank = alloc(); this.grade = alloc();
    this.gallery = new Int8Array(n);
    this.surface = new Uint8Array(n);
    this.jumpH = alloc();
    this.u = alloc();
    if (line) this.sampleLoop(line);
    else this.samplePiste();

    const prev = (j: number) => (open ? Math.max(0, j - 1) : (j - 1 + n) % n), next = (j: number) => this.next(j);
    for (let j = 0; j < n; j++) {
      const a = prev(j), b = next(j);
      const tx = this.px[b] - this.px[a], tz = this.pz[b] - this.pz[a];
      const l = Math.hypot(tx, tz) || 1;
      this.tx[j] = tx / l;
      this.tz[j] = tz / l;
      this.rx[j] = -this.tz[j];
      this.rz[j] = this.tx[j];
      this.grade[j] = (this.py[b] - this.py[a]) / (open && (j === 0 || j === n - 1) ? this.ds : 2 * this.ds);
    }
    if (line) {
      for (let j = 0; j < n; j++) {
        const a = prev(j), b = next(j);
        this.curv[j] = ((this.tx[b] - this.tx[a]) * this.rx[j] + (this.tz[b] - this.tz[a]) * this.rz[j]) / (2 * this.ds);
      }
      smoothAlong(this.curv, 3, 2);
      const bk = def.banking ?? { gain: 4, max: 0.08 };
      for (let j = 0; j < n; j++) this.bank[j] = clamp(-this.curv[j] * bk.gain, -bk.max, bk.max);
      smoothAlong(this.bank, 4, 2);
    }

    const bd = this.bounds;
    for (let j = 0; j < n; j++) {
      bd.minX = Math.min(bd.minX, this.px[j]); bd.maxX = Math.max(bd.maxX, this.px[j]);
      bd.minZ = Math.min(bd.minZ, this.pz[j]); bd.maxZ = Math.max(bd.maxZ, this.pz[j]);
      bd.minY = Math.min(bd.minY, this.py[j]); bd.maxY = Math.max(bd.maxY, this.py[j]);
    }

    this.startS = this.piste ? this.piste.bottom - this.piste.course.finishS : 0;
    this.raceLength = this.piste ? this.piste.course.finishS - def.piste!.finish : this.length;
    // the gates of the ski race, those above the finish line of the cars left out; the first one is the lowest
    for (const g of this.piste?.course.gates ?? []) {
      const s = this.piste!.bottom - g.s;
      if (g.s > def.piste!.finish + 20) this.gates.unshift({ s, idx: this.indexAt(s), lat: -g.d, halfWidth: g.width / 2 });
    }
    // driving up, a section begins where the next one of the ski race begins
    if (this.piste) (def.sections ?? []).forEach(([, name], i, all) => this.sections.unshift([this.piste!.course.finishS - (all[i + 1]?.[0] ?? 1) * this.piste!.track.length, name]));
  }

  /** Samples of a loop: middle line, width, surfaces and jumps. */
  private sampleLoop({ x: dx, z: dz, h: dh, u: du, cum }: DenseLine) {
    const { def, n, u } = this, D = dx.length, m = def.points.length;
    let seg = 0;
    for (let j = 0; j < n; j++) {
      const s = j * this.ds;
      while (seg < D - 1 && cum[seg + 1] < s) seg++;
      const f = (s - cum[seg]) / (cum[seg + 1] - cum[seg] || 1);
      const a = seg, b = (seg + 1) % D;
      this.px[j] = lerp(dx[a], dx[b], f);
      this.pz[j] = lerp(dz[a], dz[b], f);
      this.py[j] = lerp(dh[a], dh[b], f);
      u[j] = lerp(du[a], b === 0 ? m : du[b], f);
    }

    for (let j = 0; j < n; j++) {
      const i0 = Math.floor(u[j]) % m;
      const w0 = def.points[i0][3] ?? def.width;
      const w1 = def.points[(i0 + 1) % m][3] ?? def.width;
      this.hw[j] = lerp(w0, w1, u[j] - Math.floor(u[j])) / 2;
      for (const g of def.galleries ?? []) if (u[j] >= g[0] && u[j] <= g[1]) this.gallery[j] = g[2] >= 0 ? 1 : -1;
      this.surface[j] = SURFACES.indexOf(def.surface ?? 'asphalt');
      for (const [a, b, sf] of def.surfaces ?? []) if (u[j] >= a && u[j] <= b) this.surface[j] = SURFACES.indexOf(sf);
    }
    smoothAlong(this.py, 2, 3);
    // jumps are added after smoothing so the kicker lip stays sharp
    for (const jd of def.jumps ?? []) {
      let start = 0;
      while (start < n - 1 && u[start] < jd.u) start++;
      const gap = jd.gap ?? 0, depth = jd.depth ?? 0;
      const total = jd.up + gap + jd.land;
      for (let k = 0; k * this.ds <= total; k++) {
        const d = k * this.ds;
        let h: number;
        if (d <= jd.up) h = jd.height * (d / jd.up) ** 2;
        else if (d <= jd.up + gap) h = -depth;
        else h = jd.height * 0.7 * (1 + Math.cos(Math.PI * Math.min(1, (d - jd.up - gap) / jd.land))) / 2;
        this.jumpH[(start + k) % n] += h;
      }
    }
    for (let j = 0; j < n; j++) this.py[j] += this.jumpH[j];
    smoothAlong(this.hw, 3, 2);
    for (let j = 0; j < n; j++) this.wall[j] = this.hw[j] + WALL_OFFSET;
  }

  /** Samples of the piste, from the bottom to the top; left and right change sides. */
  private samplePiste() {
    const { track: t, bottom } = this.piste!, { radius, centre } = t.runout;
    this.surface.fill(SURFACES.indexOf(this.def.surface ?? 'snow'));
    for (let j = 0; j < this.n; j++) {
      const s = bottom - j, below = Math.max(0, s - t.length), i = clamp(s, 0, t.n - 1);
      const c = t.center(s), tg = t.tangent(s);
      this.u[j] = j;
      this.px[j] = c.x + tg.x * below;
      this.pz[j] = c.z + tg.z * below;
      this.py[j] = c.y + t.kick[i];
      this.jumpH[j] = t.kick[i];
      this.curv[j] = below ? 0 : t.curvature[i];
      this.bank[j] = -t.bankSlope[i];
      // behind the piste the nets close in a half circle
      this.wall[j] = below > centre ? Math.sqrt(radius ** 2 - (below - centre) ** 2) : t.netOffset(s);
      this.hw[j] = Math.min(t.widthAt(s) / 2, this.wall[j]);
    }
  }

  /** Height of the ground at arc length s, `lat` metres beside the middle line; x, z is the same place. */
  private groundY(i: number, t: number, lat: number, x: number, z: number) {
    if (this.piste) {
      const s = this.piste.bottom - i - t, L = this.piste.track.length;
      return this.piste.track.surfaceY(Math.min(s, L), -lat, x, z, Math.max(0, s - L));
    }
    const j = this.next(i);
    return lerp(this.py[i], this.py[j], t) + lat * lerp(this.bank[i], this.bank[j], t);
  }

  /** The sample after i (the last one of an open line is its own neighbour). */
  next(i: number) {
    return i + 1 < this.n ? i + 1 : this.open ? this.n - 1 : 0;
  }

  /** Sample at arc length s (closed: any number of laps on or back; open: the nearest end). */
  indexAt(s: number) {
    if (this.open) return clamp(Math.floor(s / this.ds), 0, this.n - 1);
    const L = this.length;
    return Math.floor((((s % L) + L) % L) / this.ds) % this.n;
  }

  surfaceAt(i: number): Surface {
    return SURFACES[this.surface[i]];
  }

  get carClass(): CarClass {
    return this.def.class ?? 'road';
  }

  /** Extra lateral grip (m/s²) from the road's banking at sample i. */
  bankGrip(i: number) {
    return 9.81 * Math.abs(this.bank[i]) * 0.9;
  }

  get maxHalfWidth() {
    let m = 0;
    for (let j = 0; j < this.n; j++) m = Math.max(m, this.hw[j]);
    return m;
  }

  /** Project a world position onto the track. With a hint index only nearby segments are searched. */
  project(x: number, z: number, hint = -1): Projection {
    const n = this.n;
    const count = hint < 0 ? n : SEARCH_WINDOW * 2 + 1;
    const start = hint < 0 ? 0 : hint - SEARCH_WINDOW;
    let best = 0, bestT = 0, bestD = Infinity;
    for (let k = 0; k < count; k++) {
      if (this.open && (start + k < 0 || start + k > n - 2)) continue;
      const i = (((start + k) % n) + n) % n;
      const j = this.next(i);
      const ax = this.px[i], az = this.pz[i];
      const bx = this.px[j] - ax, bz = this.pz[j] - az;
      const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
      const cx = ax + bx * t - x, cz = az + bz * t - z;
      const d = cx * cx + cz * cz;
      if (d < bestD) {
        bestD = d;
        best = i;
        bestT = t;
      }
    }
    return this.frame(best, bestT, x, z);
  }

  private frame(i: number, t: number, x: number, z: number): Projection {
    const j = this.next(i);
    const cx = lerp(this.px[i], this.px[j], t), cz = lerp(this.pz[i], this.pz[j], t);
    let rx = lerp(this.rx[i], this.rx[j], t), rz = lerp(this.rz[i], this.rz[j], t);
    const l = Math.hypot(rx, rz) || 1;
    rx /= l;
    rz /= l;
    const lat = (x - cx) * rx + (z - cz) * rz;
    return {
      idx: i,
      t,
      s: (i + t) * this.ds,
      lat,
      y: this.groundY(i, t, lat, x, z),
      halfWidth: lerp(this.hw[i], this.hw[j], t),
      wall: lerp(this.wall[i], this.wall[j], t),
      rx,
      rz,
      tx: rz,
      tz: -rx,
    };
  }

  /** World position at arc length s and lateral offset lat. */
  pointAt(s: number, lat = 0): TrackPoint {
    const L = this.length;
    s = this.open ? clamp(s, 0, L) : ((s % L) + L) % L;
    const f = s / this.ds;
    const i = this.open ? Math.min(Math.floor(f), this.n - 2) : Math.floor(f) % this.n;
    const t = this.open ? f - i : f - Math.floor(f);
    const j = this.next(i);
    const rx = lerp(this.rx[i], this.rx[j], t), rz = lerp(this.rz[i], this.rz[j], t);
    const x = lerp(this.px[i], this.px[j], t) + rx * lat;
    const z = lerp(this.pz[i], this.pz[j], t) + rz * lat;
    return { x, y: this.groundY(i, t, lat, x, z), z, heading: Math.atan2(lerp(this.tx[i], this.tx[j], t), lerp(this.tz[i], this.tz[j], t)), idx: i };
  }

  /** Surface normal of the (banked, sloped) road at sample i. */
  upAt(i: number, out: { x: number; y: number; z: number }) {
    const ax = this.rx[i], ay = this.bank[i], az = this.rz[i];
    const bx = this.tx[i], by = this.grade[i], bz = this.tz[i];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
    const l = Math.hypot(x, y, z) || 1;
    out.x = x / l;
    out.y = y / l;
    out.z = z / l;
    return out;
  }
}

/** Starting grid position for slot k (0 = pole); its `s` counts from the start line and is negative. */
export function gridPosition(track: Track, slot: number) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const s = -12 - row * 9 - (slot % 2) * 3;
  const p = track.pointAt(track.startS + s, side * track.hw[track.indexAt(track.startS)] * 0.45);
  return { ...p, s };
}
