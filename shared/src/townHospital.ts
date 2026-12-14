import { approach } from './math';
import { newCarState, type CarState } from './physics';
import { GRID, LANE_OFFSET, type TownMap } from './town';
import type { Obstacle } from './traffic';

/**
 * The hospital (Spital) of the practice town and its two ambulances. In the model of the hospital
 * tower (units relative to its centre, +z = front towards the street) the ground floor is set back
 * on the −x side: there is a covered bay under a canopy for the ambulances, open towards the street.
 * The ambulances circle the hospital's block on the lane next to it (block on their right), turn into
 * the bay, wait there with the engine running, back out again when the lane is clear and drive on.
 * They are kinematic like the traffic: they wait for cars ahead, players bounce off them.
 */

/** the ambulance bay in model units: middle across (x), from the street (z1) to its back end (z0) */
const BAY = { x: -0.8, z1: 0.65, z0: -0.35 };

const DX = [1, 0, -1, 0];
const DZ = [0, 1, 0, -1];
const right = (k: number) => (k + 1) % 4;
/** where the lane pieces end in front of an intersection (as for the traffic) */
const STOP = 8;
const CRUISE = 7.5;
const TURN = 4;
const MANOEUVRE = 2.2;
/** the turn into the bay starts this far before its mouth (m) */
const TURN_IN = 9;
/** while the other ambulance backs out, wait this far before the turn-in point (m) */
const HOLD = 12;
/** waiting in the bay (s) */
const BAY_WAIT = 18;
const LOOK = 14;
/** centre-to-centre distance kept to whatever is ahead */
const GAP = 7;

type P = { x: number; z: number };

/** The hospital, its bay and where the street in front of it runs. */
export function hospitalLayout(town: TownMap) {
  const b = town.hospital;
  if (!b) return null;
  const cos = Math.cos(b.rot), sin = Math.sin(b.rot);
  /** model units (relative to the centre) → world */
  const toWorld = (mx: number, mz: number): P => ({ x: b.x + (mx * cos + mz * sin) * b.scale, z: b.z + (-mx * sin + mz * cos) * b.scale });
  // towards the street (model +z), as one of the four grid directions
  const fx = Math.round(Math.sin(b.rot)), fz = Math.round(Math.cos(b.rot));
  const fk = DX.findIndex((d, k) => d === fx && DZ[k] === fz);
  return {
    building: b,
    toWorld,
    /** front direction (grid index) */
    fk,
    /** the bay: its mouth at the street side and its back end */
    bayMouth: toWorld(BAY.x, BAY.z1),
    bayEnd: toWorld(BAY.x, BAY.z0),
    block: town.blockAt(b.x, b.z)!,
  };
}

interface Segment {
  pts: P[];
  cum: number[];
  len: number;
  /** driven backwards (the ambulance looks against the direction of travel) */
  reverse: boolean;
  speed: number;
  /** a turn through an intersection: wait until it is free of traffic */
  node?: P;
  /** the bay: stop at the end and wait */
  bay?: boolean;
  /** backing out onto the lane: wait for a gap in the traffic first */
  merge?: { at: P; dir: P };
  /** blue lights on (on the way to the hospital) */
  lights: boolean;
}

function segment(pts: P[], opts: Partial<Segment> = {}): Segment {
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
  return { pts, cum, len: cum[cum.length - 1], reverse: false, speed: CRUISE, lights: false, ...opts };
}

function bezier(p0: P, p1: P, p2: P, p3: P, n = 14): P[] {
  const out: P[] = [];
  for (let s = 0; s <= n; s++) {
    const u = s / n, a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, c = 3 * u * u * (1 - u), d = u ** 3;
    out.push({ x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, z: a * p0.z + b * p1.z + c * p2.z + d * p3.z });
  }
  return out;
}

const add = (p: P, k: number, d: number): P => ({ x: p.x + DX[k] * d, z: p.z + DZ[k] * d });

/**
 * The ambulances' loop: round the hospital's block on the lane next to it (block on the right, right
 * turns only), with the visit to the bay on the street in front of the hospital.
 */
export function ambulanceRoute(town: TownMap): Segment[] {
  const h = hospitalLayout(town);
  if (!h) return [];
  const { block, fk } = h;
  // along the front street the block (−front) is on the right
  const k0 = (fk + 1) % 4;
  const half = GRID / 2;
  const frontMid = { x: block.cx + DX[fk] * half, z: block.cz + DZ[fk] * half };
  const corner0 = add(frontMid, k0, -half);
  /** point on the lane next to the block, `along` metres from the corner in direction k */
  const lane = (corner: P, k: number, along: number) => {
    const r = right(k);
    return { x: corner.x + DX[k] * along + DX[r] * LANE_OFFSET, z: corner.z + DZ[k] * along + DZ[r] * LANE_OFFSET };
  };
  const segs: Segment[] = [];
  let corner = corner0, k = k0;
  for (let side = 0; side < 4; side++) {
    const lights = side >= 2;
    if (side === 0) {
      // in front of the hospital: turn into the bay, wait, back out (ending up behind the bay mouth)
      const mouthAlong = (h.bayMouth.x - corner.x) * DX[k] + (h.bayMouth.z - corner.z) * DZ[k];
      const turnIn = lane(corner, k, mouthAlong - TURN_IN);
      segs.push(segment([lane(corner, k, STOP), turnIn], { lights: true }));
      segs.push(segment(bezier(turnIn, add(turnIn, k, 6), add(h.bayMouth, fk, 3), h.bayEnd), { speed: MANOEUVRE + 1, bay: true, lights: true }));
      // backing out ends where it turned in: an ambulance that finds the bay taken simply drives on
      const out = turnIn;
      segs.push(segment(bezier(h.bayEnd, add(h.bayEnd, fk, 17), add(out, k, 6), out), { reverse: true, speed: MANOEUVRE, merge: { at: out, dir: { x: DX[k], z: DZ[k] } } }));
      segs.push(segment([out, lane(corner, k, GRID - STOP)]));
    } else segs.push(segment([lane(corner, k, STOP), lane(corner, k, GRID - STOP)], { lights }));
    // right turn round the next corner
    const next = add(corner, k, GRID), k2 = right(k);
    const p0 = lane(next, k, -STOP), p1 = lane(next, k2, STOP);
    const t = (p1.x - p0.x) * DX[k] + (p1.z - p0.z) * DZ[k];
    const c = { x: p0.x + DX[k] * t, z: p0.z + DZ[k] * t };
    const pts: P[] = [];
    for (let s = 0; s <= 8; s++) {
      const u = s / 8, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u;
      pts.push({ x: w0 * p0.x + w1 * c.x + w2 * p1.x, z: w0 * p0.z + w1 * c.z + w2 * p1.z });
    }
    segs.push(segment(pts, { speed: TURN, node: next, lights: side >= 1 }));
    corner = next;
    k = k2;
  }
  return segs;
}

export interface Ambulance {
  state: CarState;
  /** blue lights flashing */
  lights: boolean;
  /** waiting in the bay */
  parked: boolean;
  seg: number;
  dist: number;
  speed: number;
  wait: number;
}

/** The two ambulances of the hospital. */
export class Ambulances {
  readonly cars: Ambulance[] = [];
  readonly route: Segment[];

  constructor(town: TownMap) {
    this.route = ambulanceRoute(town);
    if (this.route.length === 0) return;
    // one is just arriving at the hospital, the other one is on the far side of the block
    const bay = this.route.findIndex((s) => s.bay);
    for (const [k, seg] of [[0, 0], [1, bay + 5]] as const) {
      const a: Ambulance = { state: newCarState(`ambulance${k}`, 0, 0, 0, 0), lights: false, parked: false, seg, dist: 0, speed: 0, wait: 0 };
      this.place(a);
      this.cars.push(a);
    }
  }

  private pointAt(s: Segment, d: number) {
    let k = 1;
    while (k < s.pts.length - 1 && s.cum[k] < d) k++;
    const len = s.cum[k] - s.cum[k - 1] || 1;
    const t = Math.min(1, Math.max(0, (d - s.cum[k - 1]) / len));
    const A = s.pts[k - 1], B = s.pts[k];
    return { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t, tx: (B.x - A.x) / len, tz: (B.z - A.z) / len };
  }

  private place(a: Ambulance) {
    const seg = this.route[a.seg];
    const p = this.pointAt(seg, a.dist);
    const dir = seg.reverse ? -1 : 1;
    const s = a.state;
    s.x = p.x;
    s.z = p.z;
    s.heading = Math.atan2(p.tx * dir, p.tz * dir);
    s.vx = p.tx * a.speed;
    s.vz = p.tz * a.speed;
    s.gear = seg.reverse ? 0 : 1;
    a.lights = seg.lights && !a.parked;
  }

  /** Free distance to the nearest thing in the direction of travel (Infinity if none). */
  private gapAhead(a: Ambulance, others: Obstacle[]) {
    const seg = this.route[a.seg];
    const p = this.pointAt(seg, a.dist);
    let gap = Infinity;
    for (const o of others) {
      const dx = o.x - p.x, dz = o.z - p.z;
      const ahead = dx * p.tx + dz * p.tz, lat = -dx * p.tz + dz * p.tx;
      if (ahead > 0.5 && ahead < LOOK && Math.abs(lat) < 2.6) gap = Math.min(gap, ahead - GAP);
    }
    return gap;
  }

  /** the other ambulance is in the bay, on the way in or backing out */
  private bayTaken(a: Ambulance) {
    return this.cars.some((o) => o !== a && (o.parked || this.route[o.seg].bay || this.route[o.seg].merge));
  }

  /** Move on, keeping clear of the players and the traffic cars. */
  step(dt: number, players: Obstacle[], traffic: Obstacle[] = []) {
    const bay = this.route.findIndex((s) => s.bay);
    for (const a of this.cars) {
      const seg = this.route[a.seg];
      const mates = this.cars.filter((o) => o !== a).map((o) => o.state);
      // backing out across the lane, only players count: the traffic waits for the ambulance
      const all = seg.merge ? players : [...players, ...traffic, ...mates];
      if (a.parked) {
        a.wait -= dt;
        a.speed = 0;
        // back out only into a gap: nothing coming along the lane, nothing standing right behind
        const m = this.route[(a.seg + 1) % this.route.length].merge;
        const free = !m || all.every((o) => {
          const dx = o.x - m.at.x, dz = o.z - m.at.z;
          const along = dx * m.dir.x + dz * m.dir.z, lat = -dx * m.dir.z + dz * m.dir.x;
          return Math.abs(lat) > 3.5 || along < -HOLD + 1 || along > 10;
        });
        if (a.wait <= 0 && free) {
          a.parked = false;
          a.seg = (a.seg + 1) % this.route.length;
          a.dist = 0;
        }
        this.place(a);
        continue;
      }
      let target = seg.speed;
      const remaining = seg.len - a.dist;
      const next = this.route[(a.seg + 1) % this.route.length];
      // slow down for the turn and for the stop in the bay
      if (next.node || seg.bay) target = Math.min(target, Math.sqrt((seg.bay ? 0 : next.speed * next.speed) + 4 * remaining));
      // the other ambulance backs out of the bay: wait a little before the turn-in point
      if (a.seg === bay - 1 && this.cars.some((o) => o !== a && this.route[o.seg].merge)) {
        target = Math.min(target, Math.sqrt(5 * Math.max(0, seg.len - HOLD - a.dist)));
      }
      // an intersection still busy with a traffic car: wait at the stop line
      if (next.node && remaining < 10) {
        const busy = all.some((o) => Math.abs(o.x - next.node!.x) < 9 && Math.abs(o.z - next.node!.z) < 9);
        if (busy) target = Math.min(target, Math.sqrt(5 * Math.max(0, remaining - 0.5)));
      }
      const gap = this.gapAhead(a, all);
      if (gap < Infinity) target = Math.min(target, Math.sqrt(6 * Math.max(0, gap)));
      a.speed = target < a.speed ? approach(a.speed, target, 7 * dt) : approach(a.speed, target, 1.8 * dt);
      if (target === 0 && a.speed < 0.3) a.speed = 0;
      a.dist += a.speed * dt;
      if (a.dist >= seg.len) {
        if (seg.bay) {
          a.dist = seg.len;
          a.parked = true;
          a.wait = BAY_WAIT;
          a.speed = 0;
        } else {
          a.dist -= seg.len;
          a.seg = (a.seg + 1) % this.route.length;
          // the bay is taken: drive past it this time
          if (a.seg === bay && this.bayTaken(a)) a.seg = bay + 2;
        }
      }
      this.place(a);
    }
  }
}
