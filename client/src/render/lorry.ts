import * as THREE from 'three';
import { bar, C, Mass, OWN, rod, ROOF, shade, WALL, type Tint, type V3 } from './buildingParts';

/**
 * Articulated lorry with a 40 ft container on a skeletal trailer: harbour and paddock. Metres, 2.55 × 16.5 × 4,
 * the cab points to +z. The container takes the wall colour of the instance, the cab the roof colour.
 */

const L = {
  frame: new THREE.Color('#33373c'), plastic: new THREE.Color('#24272b'), tyre: new THREE.Color('#1b1c1e'), tread: new THREE.Color('#26282a'), rim: new THREE.Color('#b9c0c6'), hub: new THREE.Color('#7b838a'),
  chrome: new THREE.Color('#d3d9dd'), tank: new THREE.Color('#aab2b9'), lamp: new THREE.Color('#f7f8f2'), amber: new THREE.Color('#f09a1c'), red: new THREE.Color('#c2201c'), white: new THREE.Color('#f3f2ec'),
  yellow: new THREE.Color('#efc02a'), blue: new THREE.Color('#2f66b8'), seam: new THREE.Color('#1d2023'), wood: new THREE.Color('#7a5a3c'),
};
/** the colour of the container, darkened for the field behind the lettering */
const FIELD = new THREE.Color().setScalar(0.2);
const PAINT = shade(1.01), PAINT_LOW = shade(0.86), RIB = shade(0.77), EDGE = shade(0.68);

/** Flat convex face through `pts`, turned so that it looks towards `out`. */
function panel(m: Mass, pts: V3[], out: V3, c: THREE.Color, tint: Tint = OWN) {
  const [a, b] = pts, d = pts[pts.length - 1];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2];
  const p = n < 0 ? [...pts].reverse() : pts;
  for (let k = 1; k + 1 < p.length; k++) m.tri(p[0], p[k], p[k + 1], c, tint);
}

/** Face on the side s at the distance x from the middle, outline as [z, y]. */
const flank = (m: Mass, s: number, x: number, pts: [number, number][], c: THREE.Color, tint: Tint = OWN) =>
  panel(m, pts.map(([z, y]): V3 => [s * x, y, z]), [s, 0, 0], c, tint);

// ------------------------------------------------------------------ wheels

const R = 0.5;

/** Wheel on the side s; the outer face is at x, twin tyres have a dished rim. */
function wheel(m: Mass, s: number, x: number, z: number, twin: boolean) {
  const n = 16, P = (d: number, r: number): V3[] => Array.from({ length: n }, (_, k) => {
    const a = ((k + 0.5) / n) * Math.PI * 2;
    return [s * d, R + Math.sin(a) * r, z + Math.cos(a) * r];
  });
  /** ring between two circles */
  const band = (a: V3[], b: V3[], out: (k: number) => V3, c: THREE.Color) => {
    for (let k = 0; k < n; k++) panel(m, [a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]], out(k), c);
  };
  const side = (): V3 => [s, 0, 0], radial = (q: number) => (k: number): V3 => {
    const a = ((k + 1) / n) * Math.PI * 2;
    return [s * 0.01, q * Math.sin(a), q * Math.cos(a)];
  };
  for (const at of twin ? [x, x - 0.31] : [x]) {
    band(P(at - 0.28, R), P(at - 0.03, R), radial(1), L.tread);
    band(P(at - 0.03, R), P(at, R - 0.05), radial(1), L.tyre);
    if (at === x) band(P(x, R - 0.05), P(x, 0.29), side, L.tyre);
  }
  const deep = twin ? 0.15 : 0.03;
  band(P(x + 0.004, 0.31), P(x + 0.004, 0.27), side, L.chrome);
  band(P(x, 0.27), P(x - deep, 0.23), radial(-1), L.hub);
  band(P(x - deep, 0.23), P(x - deep + 0.02, 0.1), side, L.rim);
  rod(m, [s * (x - deep), R, z], [s * (x + 0.02), R, z], 0.11, 0.08, 8, L.hub, L.rim);
  // hand holes in the rim
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, u = Math.cos(a), v = Math.sin(a), at = (r: number, t: number): V3 => [s * (x - deep + 0.022), R + v * r + u * t, z + u * r - v * t];
    panel(m, [at(0.16, -0.025), at(0.16, 0.025), at(0.205, 0.025), at(0.205, -0.025)], side(), L.plastic);
  }
}

/** Mudguard in flat pieces over a wheel. */
function guard(m: Mass, s: number, x0: number, x1: number, z: number, r: number, from: number, to: number) {
  const n = 6, at = (k: number, x: number, d = r): V3 => {
    const a = ((from + ((to - from) * k) / n) * Math.PI) / 180;
    return [s * x, R + Math.sin(a) * d, z + Math.cos(a) * d];
  };
  for (let k = 0; k < n; k++) {
    const a = ((from + ((to - from) * (k + 0.5)) / n) * Math.PI) / 180, up: V3 = [0, Math.sin(a), Math.cos(a)];
    panel(m, [at(k, x0), at(k, x1), at(k + 1, x1), at(k + 1, x0)], up, L.plastic);
    panel(m, [at(k, x0, r - 0.03), at(k, x1, r - 0.03), at(k + 1, x1, r - 0.03), at(k + 1, x0, r - 0.03)], [0, -up[1], -up[2]], L.plastic);
    panel(m, [at(k, x1), at(k, x1, r - 0.05), at(k + 1, x1, r - 0.05), at(k + 1, x1)], [s, 0, 0], L.frame);
  }
}

// ------------------------------------------------------------------ cab

const AXLE = 6.85, BACK = 5.95, BELT = 2.02, HEAD = 2.98;
/** heights of the cab: y, half width, how far the front leans back */
const LEVELS: [number, number, number][] = [[1.18, 1.23, 0], [BELT, 1.23, 0.02], [HEAD, 1.17, 0.2], [3.2, 1.1, 0.36], [3.28, 0.98, 0.55]];
/** outline of the front from the side to the middle: share of the half width, z */
const PLAN: [number, number][] = [[1, 7.62], [0.93, 7.96], [0.72, 8.12]];

function cabRing(y: number): V3[] {
  const i = Math.max(0, Math.min(LEVELS.length - 2, LEVELS.findIndex((l) => l[0] >= y) - 1)), [a, b] = [LEVELS[i], LEVELS[i + 1]], t = (y - a[0]) / (b[0] - a[0]);
  const w = a[1] + (b[1] - a[1]) * t, lean = a[2] + (b[2] - a[2]) * t;
  const half = [[1, BACK] as const, ...PLAN.map(([u, z]) => [u, z - lean] as const)];
  return [...half.map(([u, z]): V3 => [u * w, y, z]), ...[...half].reverse().map(([u, z]): V3 => [-u * w, y, z])];
}

/** Piece of the front between two heights, moved `out` forwards; `u` = share of the flat middle part. */
function front(m: Mass, u0: number, u1: number, y0: number, y1: number, out: number, c: THREE.Color, tint: Tint = OWN) {
  const at = (u: number, y: number): V3 => {
    const r = cabRing(y)[3];
    return [r[0] * u, y, r[2] + out];
  };
  panel(m, [at(u0, y0), at(u1, y0), at(u1, y1), at(u0, y1)], [0, 0, 1], c, tint);
}

function cab(m: Mass) {
  for (let i = 0; i + 1 < LEVELS.length; i++) {
    const a = cabRing(LEVELS[i][0]), b = cabRing(LEVELS[i + 1][0]);
    a.forEach((p, k) => {
      const q = (k + 1) % a.length, out: V3 = [p[0] + a[q][0], i > 1 ? 0.6 : 0, (p[2] + a[q][2]) / 2 - 6.9];
      if (k === a.length - 1) out[2] = -9;
      panel(m, [p, a[q], b[q], b[k]], out, PAINT, ROOF);
    });
  }
  panel(m, cabRing(3.28), [0, 1, 0], PAINT, ROOF);

  // windscreen: dark frame, panes round the corner, wipers and the sun visor
  const ring = (y: number, out: number) => cabRing(y).map((p): V3 => [p[0] * (1 + out / 1.2), p[1], p[2] + (p[2] > 7 ? out : 0)]);
  const [f0, f1, g0, g1] = [ring(BELT - 0.04, 0.012), ring(HEAD, 0.012), ring(BELT + 0.05, 0.026), ring(HEAD - 0.06, 0.026)];
  for (const k of [2, 3, 4]) {
    panel(m, [f0[k], f0[k + 1], f1[k + 1], f1[k]], [0, 0, 1], L.plastic);
    const [p, q, r, t] = [g0[k + 1], g0[k], g1[k], g1[k + 1]];
    m.quad(p, q, r, t, C.skyLow, OWN, C.skyTop);
  }
  for (const x of [-0.62, 0.12]) bar(m, [x, BELT + 0.04, 8.15], [x + 0.55, BELT + 0.34, 8.1], 0.014, L.seam);
  const v0 = ring(HEAD - 0.03, 0.03), v1 = ring(HEAD - 0.12, 0.26), v2 = ring(HEAD + 0.03, 0.03);
  for (const k of [2, 3, 4]) {
    panel(m, [v2[k], v2[k + 1], v1[k + 1], v1[k]], [0, 1, 0.5], L.plastic);
    panel(m, [v0[k], v0[k + 1], v1[k + 1], v1[k]], [0, -1, 0], L.plastic);
  }

  // grille with slats and an emblem
  front(m, -0.94, 0.94, 1.24, 1.84, 0.012, L.plastic);
  for (let k = 0; k < 4; k++) m.box(-0.8, 0.8, 1.3 + k * 0.14, 1.345 + k * 0.14, 8.1, 8.16, k === 3 ? L.chrome : L.hub, OWN, true);
  front(m, -0.16, 0.16, 1.9, 1.95, 0.02, L.chrome);

  // bumper with lamps, intake, plate and tow hook covers
  const B: [number, number][] = [[1.25, 7.46], [1.25, 7.74], [1.14, 8.07], [0.86, 8.22]], bumper = (y: number, inset: number): V3[] => {
    const h = B.map(([x, z], k) => [x - inset, k ? z - inset : z] as const);
    return [...h.map(([x, z]): V3 => [x, y, z]), ...[...h].reverse().map(([x, z]): V3 => [-x, y, z])];
  };
  const rows: [V3[], THREE.Color, Tint][] = [[bumper(0.32, 0.07), L.plastic, OWN], [bumper(0.5, 0), PAINT_LOW, ROOF], [bumper(1.1, 0), PAINT_LOW, ROOF], [bumper(1.2, 0.07), PAINT, ROOF]];
  for (let i = 0; i + 1 < rows.length; i++) {
    const [a, c, t] = rows[i], b = rows[i + 1][0];
    for (let k = 0; k + 1 < a.length; k++) panel(m, [a[k], a[k + 1], b[k + 1], b[k]], [a[k][0] + a[k + 1][0], 0, k > 0 && k < 6 ? 1.5 : 0], c, t);
  }
  panel(m, rows[3][0], [0, 1, 0], PAINT, ROOF);
  m.box(-0.72, 0.72, 0.55, 0.78, 8.2, 8.235, L.plastic);
  m.box(-0.26, 0.26, 0.84, 0.95, 8.2, 8.24, L.white);
  for (const s of [-1, 1]) {
    // headlamp round the corner: frame, lens, indicator
    const lamp = (y0: number, y1: number, a: number, b: number, out: number, c: THREE.Color) => {
      const at = (t: number, y: number): V3 => [s * (0.86 + 0.28 * t + out * 0.5), y, 8.22 - 0.15 * t + out];
      panel(m, [at(a, y0), at(b, y0), at(b, y1), at(a, y1)], [s, 0, 2], c);
    };
    lamp(0.66, 1.04, -0.35, 1, 0.012, L.plastic);
    lamp(0.8, 1, 0, 0.92, 0.026, L.lamp);
    lamp(0.8, 1, -0.28, -0.05, 0.026, L.chrome);
    lamp(0.7, 0.76, -0.28, 0.92, 0.026, L.amber);
  }

  for (const s of [-1, 1]) {
    // wheel arch
    const n = 8, r = 0.62, at = (k: number): [number, number] => [AXLE + Math.cos((k / n) * Math.PI) * r, R + Math.sin((k / n) * Math.PI) * r];
    for (let k = 0; k < n; k++) {
      const [p, q] = [at(k), at(k + 1)];
      flank(m, s, 1.23, [p, q, [q[0], 1.18], [p[0], 1.18]], PAINT_LOW, ROOF);
      panel(m, [[s * 1.23, p[1], p[0]], [s * 1.23, q[1], q[0]], [s * 0.75, q[1], q[0]], [s * 0.75, p[1], p[0]]], [0, AXLE ? R - (p[1] + q[1]) / 2 : 0, AXLE - (p[0] + q[0]) / 2], L.plastic);
      const o = (k2: number, d: number): [number, number] => [AXLE + Math.cos((k2 / n) * Math.PI) * d, R + Math.sin((k2 / n) * Math.PI) * d];
      flank(m, s, 1.25, [o(k, r), o(k + 1, r), o(k + 1, r + 0.055), o(k, r + 0.055)], L.plastic);
    }
    // entry steps behind the bumper and the box behind the wheel
    const [x0, x1] = s > 0 ? [0.75, 1.23] : [-1.23, -0.75];
    m.box(x0, x1, 0.36, 1.18, BACK, AXLE - 0.62, L.plastic, OWN, true);
    for (const y of [0.5, 0.82]) flank(m, s, 1.245, [[BACK + 0.03, y], [AXLE - 0.65, y], [AXLE - 0.65, y + 0.05], [BACK + 0.03, y + 0.05]], L.tank);

    // door: seams, window with a slanted front edge, handle, grab rail, stripe
    const x = (y: number) => (y <= BELT ? 1.23 : 1.23 - (0.06 * (y - BELT)) / (HEAD - BELT));
    const skin = (pts: [number, number][], out: number, c: THREE.Color, tint: Tint = OWN) => panel(m, pts.map(([z, y]): V3 => [s * (x(y) + out), y, z]), [s, 0, 0], c, tint);
    for (const z of [6.5, 7.56]) {
      skin([[z - 0.01, 1.2], [z + 0.01, 1.2], [z + 0.01, BELT], [z - 0.01, BELT]], 0.008, L.seam);
      if (z < 7) skin([[z - 0.01, BELT], [z + 0.01, BELT], [z + 0.01, HEAD], [z - 0.01, HEAD]], 0.008, L.seam);
    }
    skin([[6.58, BELT - 0.02], [7.56, BELT - 0.14], [7.4, HEAD - 0.03], [6.58, HEAD - 0.03]].map(([z, y]) => [z, Math.max(y, BELT)]), 0.01, L.plastic);
    const w: [number, number][] = [[6.64, BELT + 0.05], [7.48, BELT + 0.05], [7.35, HEAD - 0.08], [6.64, HEAD - 0.08]], P = w.map(([z, y]): V3 => [s * (x(y) + 0.022), y, z]);
    if (s > 0) m.quad(P[1], P[0], P[3], P[2], C.skyLow, OWN, C.skyTop);
    else m.quad(P[0], P[1], P[2], P[3], C.skyLow, OWN, C.skyTop);
    skin([[BACK + 0.02, 1.36], [7.55, 1.36], [7.55, 1.44], [BACK + 0.02, 1.44]], 0.012, L.white);
    skin([[BACK + 0.02, 1.27], [7.55, 1.27], [7.55, 1.32], [BACK + 0.02, 1.32]], 0.012, L.plastic);
    skin([[6.6, 1.8], [6.82, 1.8], [6.82, 1.86], [6.6, 1.86]], 0.02, L.plastic);
    bar(m, [s * 1.27, 1.4, 6.42], [s * 1.25, 2.5, 6.42], 0.018, L.chrome);
    // mirrors on their arms
    for (const y of [2.2, 2.92]) bar(m, [s * 1.16, y, 7.62], [s * 1.42, y, 7.8], 0.022, L.plastic);
    const [a, b] = s > 0 ? [1.34, 1.54] : [-1.54, -1.34];
    m.box(a, b, 2.2, 2.92, 7.76, 7.88, L.plastic, OWN, true);
    m.box(a + 0.02, b - 0.02, 2.25, 2.87, 7.745, 7.76, C.skyTop);
    // side flaps that close the gap to the container
    const [c, d] = s > 0 ? [1.17, 1.21] : [-1.21, -1.17];
    m.box(c, d, 1.25, 3.2, BACK - 0.5, BACK, PAINT_LOW, ROOF, true);
    // clearance lamps and horns
    m.box(s * 0.78 - 0.07, s * 0.78 + 0.07, 3.26, 3.33, 7.42, 7.5, L.amber);
    rod(m, [s * 0.42, 3.36, 6.95], [s * 0.42, 3.36, 7.5], 0.03, 0.075, 8, L.chrome, L.plastic);
  }

  // roof spoiler rising to the height of the container
  const lo = 3.27, S: [number, number, number][] = [[0.62, lo, 7.15], [0.86, 3.62, 6.55], [0.98, 3.84, BACK]];
  for (let i = 0; i < 2; i++) {
    const [p, q] = [S[i], S[i + 1]];
    panel(m, [[-p[0], p[1], p[2]], [p[0], p[1], p[2]], [q[0], q[1], q[2]], [-q[0], q[1], q[2]]], [0, 1, 1], PAINT, ROOF);
    for (const s of [-1, 1]) panel(m, [[s * (p[0] + 0.06 * i), lo, p[2]], [s * (q[0] + 0.06), lo, q[2]], [s * q[0], q[1], q[2]], [s * p[0], p[1], p[2]]].slice(i ? 0 : 1) as V3[], [s, 0, 0.3], PAINT_LOW, ROOF);
  }
  panel(m, [[-1.04, lo, BACK], [1.04, lo, BACK], [0.98, 3.84, BACK], [-0.98, 3.84, BACK]], [0, 0, -1], L.plastic);
}

// ------------------------------------------------------------------ tractor and trailer

const DRIVE = 3.35, TRAILER = [-3.5, -4.81, -6.12];

function tractor(m: Mass) {
  for (const s of [-1, 1]) {
    m.box(s * 0.42 - 0.05, s * 0.42 + 0.05, 0.6, 0.86, 2.3, 7.5, L.frame, OWN, true);
    wheel(m, s, 1.23, AXLE, false);
    wheel(m, s, 1.25, DRIVE, true);
    guard(m, s, 0.62, 1.26, DRIVE, 0.58, 12, 168);
    // tail lamps on the end of the frame
    m.box(s * 0.8 - 0.2, s * 0.8 + 0.2, 0.62, 0.76, 2.28, 2.34, L.red);
  }
  for (const z of [AXLE, DRIVE]) rod(m, [-1, R, z], [1, R, z], 0.1, 0.1, 6, L.frame);
  m.box(-0.8, 0.8, 0.66, 0.78, 2.3, 2.42, L.frame, OWN, true);
  // fuel tank on the left, batteries and air tanks on the right
  rod(m, [0.88, 0.68, 4.1], [0.88, 0.68, 5.8], 0.34, 0.34, 12, L.tank, L.chrome);
  for (const z of [4.4, 5.45]) rod(m, [0.88, 0.68, z], [0.88, 0.68, z + 0.07], 0.352, 0.352, 12, L.frame);
  rod(m, [1.02, 0.98, 5.2], [1.06, 1.08, 5.2], 0.06, 0.06, 6, L.plastic, L.plastic);
  m.box(-1.2, -0.6, 0.4, 0.98, 4.95, 5.8, L.plastic, OWN, true);
  for (let k = 0; k < 3; k++) m.box(-1.215, -1.2, 0.5 + k * 0.15, 0.55 + k * 0.15, 5.02, 5.73, L.frame);
  for (const y of [0.52, 0.82]) rod(m, [-1, y, 4.05], [-1, y, 4.85], 0.13, 0.13, 8, L.tank, L.hub);
  // catwalk, fifth wheel, coiled air and power lines
  m.box(-0.75, 0.75, 0.88, 0.93, 4.45, 5.85, L.tank, OWN, true);
  m.box(-0.5, 0.5, 0.86, 1, 2.9, 3.8, L.plastic);
  [L.red, L.yellow, L.blue].forEach((c, i) => {
    const x = -0.3 + i * 0.3, P: V3[] = [[x, 2.1, BACK], [x, 1.62, 5.7], [x * 0.9, 1.42, 5.25], [x * 0.8, 1.5, 4.85], [x * 0.8, 1.8, 4.62]];
    for (let k = 0; k + 1 < P.length; k++) bar(m, P[k], P[k + 1], 0.022, c);
  });
}

const BOX = { x: 1.22, y0: 1.22, y1: 3.81, z0: -7.62, z1: 4.57 };

function trailer(m: Mass) {
  const { z0, z1, y0 } = BOX;
  for (const s of [-1, 1]) {
    m.box(s * 0.48 - 0.06, s * 0.48 + 0.06, 0.92, 1.18, z0, z1 - 0.05, L.frame, OWN, true);
    for (const z of TRAILER) {
      wheel(m, s, 1.25, z, false);
      guard(m, s, 0.88, 1.24, z, 0.57, 28, 152);
    }
    // landing gear with feet
    m.box(s * 0.85 - 0.07, s * 0.85 + 0.07, 0.32, 1.02, 0.93, 1.07, L.tank, OWN, true);
    m.box(s * 0.85 - 0.15, s * 0.85 + 0.15, 0.26, 0.32, 0.84, 1.16, L.frame, OWN, true);
    bar(m, [s * 0.85, 0.5, 0.95], [s * 0.5, 0.95, 0.1], 0.035, L.frame);
    // side guard with reflectors
    for (const z of [-2.55, -1.2, 0.35]) m.box(s * 1.14 - 0.03, s * 1.14 + 0.03, 0.42, 1.06, z - 0.04, z + 0.04, L.frame, OWN, true);
    for (const y of [0.45, 0.74]) m.box(s * 1.19 - 0.02, s * 1.19 + 0.02, y, y + 0.12, -2.75, 0.55, L.tank, OWN, true);
    for (const z of [-2.3, -0.95, 0.35]) m.box(s * 1.215 - 0.01, s * 1.215 + 0.01, 0.78, 0.83, z - 0.07, z + 0.07, L.amber);
    // tail lamps, marker boards, mud flaps
    m.box(s * 0.92 - 0.27, s * 0.92 + 0.27, 0.74, 0.92, z0 - 0.09, z0 - 0.02, L.plastic, OWN, true);
    for (const [u, c] of [[0.74, L.white], [0.9, L.amber], [1.07, L.red]] as const) m.box(s * u - 0.07, s * u + 0.07, 0.77, 0.89, z0 - 0.105, z0 - 0.09, c);
    m.box(s * 0.9 - 0.25, s * 0.9 + 0.25, 0.97, 1.09, z0 - 0.07, z0 - 0.05, L.yellow);
    for (const e of [-0.25, 0.25]) m.box(s * 0.9 + e - 0.02, s * 0.9 + e + 0.02, 0.97, 1.09, z0 - 0.08, z0 - 0.07, L.red);
    m.box(s * 1.05 - 0.17, s * 1.05 + 0.17, 0.22, 0.78, -6.84, -6.81, L.plastic);
    m.quad([s * 1.05 + 0.17, 0.22, -6.841], [s * 1.05 - 0.17, 0.22, -6.841], [s * 1.05 - 0.17, 0.78, -6.841], [s * 1.05 + 0.17, 0.78, -6.841], L.plastic);
  }
  for (const z of TRAILER) rod(m, [-1, R, z], [1, R, z], 0.09, 0.09, 6, L.frame);
  // cross members under the container, with twist locks at the corners
  for (const z of [z0 + 0.12, -4.8, -2.6, -0.4, 1.8, z1 - 0.12]) m.box(-1.2, 1.2, y0 - 0.16, y0 - 0.02, z - 0.09, z + 0.09, L.frame, OWN, true);
  // bumper bar and number plate
  m.box(-1.2, 1.2, 0.46, 0.58, z0 - 0.05, z0 + 0.05, L.frame, OWN, true);
  for (let k = 0; k < 8; k++) m.box(-1.2 + k * 0.3, -0.9 + k * 0.3, 0.48, 0.56, z0 - 0.06, z0 - 0.05, k % 2 ? L.white : L.red);
  for (const s of [-0.48, 0.48]) m.box(s - 0.04, s + 0.04, 0.55, 0.95, z0, z0 + 0.08, L.frame);
  m.box(-0.26, 0.26, 0.78, 0.9, z0 - 0.05, z0 - 0.02, L.white);
}

// ------------------------------------------------------------------ container

const GLYPHS: Record<string, string[]> = {
  S: ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'], P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'], D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'], A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'], G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], ' ': ['..', '..', '..', '..', '..', '..', '..'],
};

/** Block letters as rectangles [u0, u1, v0, v1] in units of one dot, v upwards. */
function lettering(text: string) {
  const out: [number, number, number, number][] = [];
  let u = 0;
  for (const ch of text) {
    const g = GLYPHS[ch], open = new Map<string, number>();
    // equal runs of neighbouring rows become one rectangle
    for (let r = 0; r <= 7; r++) {
      const runs = new Set(r < 7 ? [...g[r].matchAll(/#+/g)].map((x) => `${x.index},${x.index + x[0].length}`) : []);
      for (const [k, from] of open) if (!runs.has(k)) {
        const [a, b] = k.split(',').map(Number);
        out.push([u + a, u + b, 7 - r, 7 - from]);
        open.delete(k);
      }
      for (const k of runs) if (!open.has(k)) open.set(k, r);
    }
    u += g[0].length + 1;
  }
  return { rects: out, width: u - 1 };
}

function container(m: Mass) {
  const { x, y0, y1, z0, z1 } = BOX, post = 0.16, rail = 0.13, deep = 0.045;
  /** corrugated wall: `at(u, y, in)` */
  const ribs = (len: number, at: (u: number, y: number, into: number) => V3, out: V3) => {
    const n = Math.round(len / 0.37), p = len / n, lo = y0 + rail, hi = y1 - rail;
    for (let k = 0; k < n; k++) {
      const u = k * p, cut = [[0, 0], [0.32, deep], [0.5, deep], [0.82, 0], [1, 0]];
      // sloping, recessed, sloping, outer face
      const c = [shade(0.86), RIB, shade(0.92), PAINT];
      for (let i = 0; i < 4; i++) {
        const [a, b] = [cut[i], cut[i + 1]], ua = u + a[0] * p, ub = u + b[0] * p;
        panel(m, [at(ua, lo, a[1]), at(ub, lo, b[1]), at(ub, hi, b[1]), at(ua, hi, a[1])], out, c[i], WALL);
      }
    }
  };
  for (const s of [-1, 1]) {
    ribs(z1 - z0 - 2 * post, (u, y, into) => [s * (x - 0.02 - into), y, z0 + post + u], [s, 0, 0]);
    const [a, b] = s > 0 ? [x - post, x] : [-x, post - x];
    for (const [za, zb] of [[z0, z0 + post], [z1 - post, z1]]) {
      m.box(a, b, y0, y1, za, zb, EDGE, WALL);
      // corner castings stand slightly proud
      for (const y of [y0 - 0.01, y1 - 0.11]) {
        m.box(s > 0 ? a : a - 0.012, s > 0 ? b + 0.012 : b, y, y + 0.12, za - 0.012, zb + 0.012, L.hub, OWN, true);
        flank(m, s, x + 0.018, [[(za + zb) / 2 - 0.04, y + 0.03], [(za + zb) / 2 + 0.04, y + 0.03], [(za + zb) / 2 + 0.04, y + 0.09], [(za + zb) / 2 - 0.04, y + 0.09]], L.seam);
      }
    }
    for (const [ya, yb] of [[y0, y0 + rail], [y1 - rail, y1]]) m.box(a, b, ya, yb, z0 + post, z1 - post, EDGE, WALL, true);
    // lettering on a dark field, reading from the front of each side
    const { rects, width } = lettering('SPIDI CARGO'), dot = 0.125, mid = (z0 + z1) / 2, low = 2.16, put = (u: number) => mid - s * (u - width / 2) * dot;
    flank(m, s, x - 0.006, [[mid - width * dot * 0.5 - 0.4, low - 0.24], [mid + width * dot * 0.5 + 0.4, low - 0.24], [mid + width * dot * 0.5 + 0.4, low + 7 * dot + 0.24], [mid - width * dot * 0.5 - 0.4, low + 7 * dot + 0.24]], FIELD, WALL);
    for (const [u0, u1, v0, v1] of rects) flank(m, s, x + 0.012, [[put(u0), low + v0 * dot], [put(u1), low + v0 * dot], [put(u1), low + v1 * dot], [put(u0), low + v1 * dot]], L.white);
  }
  // front wall
  ribs(2 * (x - post), (u, y, into) => [post - x + u, y, z1 - 0.02 - into], [0, 0, 1]);
  for (const [ya, yb] of [[y0, y0 + rail], [y1 - rail, y1]]) m.box(post - x, x - post, ya, yb, z1 - post, z1, EDGE, WALL, true);
  // roof with shallow beads
  const n = 20, len = (z1 - z0 - 2 * post) / n;
  panel(m, [[-x, y1 - 0.01, z0], [x, y1 - 0.01, z0], [x, y1 - 0.01, z1], [-x, y1 - 0.01, z1]], [0, 1, 0], shade(0.92), WALL);
  for (let k = 0; k < n; k++) m.box(-x + post, x - post, y1 - 0.01, y1 + 0.012, z0 + post + k * len + 0.1, z0 + post + (k + 0.55) * len, PAINT, WALL);

  // doors at the back: two leaves with locking bars, handles and hinges
  m.box(post - x, x - post, y0, y0 + rail, z0, z0 + post, EDGE, WALL, true);
  m.box(post - x, x - post, y1 - rail, y1, z0, z0 + post, EDGE, WALL, true);
  const lo = y0 + rail, hi = y1 - rail, z = z0 + 0.05;
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [0.015, x - post] : [post - x, -0.015];
    m.box(a, b, lo, hi, z, z + 0.05, PAINT, WALL);
    for (let k = 0; k < 4; k++) m.box(a + 0.07, b - 0.07, lo + 0.12 + k * 0.56, lo + 0.5 + k * 0.56, z - 0.012, z, RIB, WALL);
    for (const u of [0.24, 0.78]) {
      rod(m, [s * u, lo - 0.05, z - 0.05], [s * u, hi + 0.05, z - 0.05], 0.022, 0.022, 6, L.chrome);
      for (const y of [lo + 0.02, lo + 0.75, hi - 0.6, hi - 0.06]) m.box(s * u - 0.05, s * u + 0.05, y, y + 0.05, z - 0.075, z, L.hub, OWN, true);
      m.box(s * u - (s > 0 ? 0.02 : 0.32), s * u + (s > 0 ? 0.32 : 0.02), lo + 0.92, lo + 0.96, z - 0.09, z - 0.06, L.chrome, OWN, true);
    }
    for (let k = 0; k < 4; k++) m.box(s * (x - post) - 0.05, s * (x - post) + 0.05, lo + 0.2 + k * 0.6, lo + 0.32 + k * 0.6, z - 0.075, z, L.hub, OWN, true);
  }
  // markings on the right leaf (seen from behind)
  for (let k = 0; k < 4; k++) m.box(-0.7, -0.7 + [0.38, 0.3, 0.36, 0.22][k], 3.42 - k * 0.09, 3.46 - k * 0.09, z - 0.02, z - 0.012, L.white);
}

export const LORRY: Record<string, (m: Mass) => void> = {
  'semi-truck': (m) => {
    tractor(m);
    cab(m);
    trailer(m);
    container(m);
  },
};
