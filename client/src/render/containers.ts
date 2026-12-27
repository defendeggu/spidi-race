import * as THREE from 'three';
import { Mass, OWN, rod, shade, WALL, type Tint, type V3 } from './buildingParts';

/**
 * Shipping containers in metres, in the wall colour of the instance: the detailed one on the lorries and a light
 * one for the stacks in the harbour and at the airport, of which hundreds stand around.
 */

const K = {
  chrome: new THREE.Color('#d3d9dd'), hub: new THREE.Color('#7b838a'), seam: new THREE.Color('#1d2023'), white: new THREE.Color('#f3f2ec'),
};
/** the colour of the container, darkened for the field behind the lettering */
const FIELD = new THREE.Color().setScalar(0.2);
const PAINT = shade(1.01), RIB = shade(0.77), EDGE = shade(0.68);

/** half width, floor and roof, back (doors) and front */
export interface ContainerBox { x: number; y0: number; y1: number; z0: number; z1: number }

/** Flat convex face through `pts`, turned so that it looks towards `out`. */
export function panel(m: Mass, pts: V3[], out: V3, c: THREE.Color, tint: Tint = OWN) {
  const [a, b] = pts, d = pts[pts.length - 1];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2];
  const p = n < 0 ? [...pts].reverse() : pts;
  for (let k = 1; k + 1 < p.length; k++) m.tri(p[0], p[k], p[k + 1], c, tint);
}

/** Face on the side s at the distance x from the middle, outline as [z, y]. */
export const flank = (m: Mass, s: number, x: number, pts: [number, number][], c: THREE.Color, tint: Tint = OWN) =>
  panel(m, pts.map(([z, y]): V3 => [s * x, y, z]), [s, 0, 0], c, tint);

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

/** Container on the lorry, seen from close by: real corrugation, doors with locking bars, lettering. */
export function loadedContainer(m: Mass, { x, y0, y1, z0, z1 }: ContainerBox) {
  const post = 0.16, rail = 0.13, deep = 0.045;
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
        m.box(s > 0 ? a : a - 0.012, s > 0 ? b + 0.012 : b, y, y + 0.12, za - 0.012, zb + 0.012, K.hub, OWN, true);
        flank(m, s, x + 0.018, [[(za + zb) / 2 - 0.04, y + 0.03], [(za + zb) / 2 + 0.04, y + 0.03], [(za + zb) / 2 + 0.04, y + 0.09], [(za + zb) / 2 - 0.04, y + 0.09]], K.seam);
      }
    }
    for (const [ya, yb] of [[y0, y0 + rail], [y1 - rail, y1]]) m.box(a, b, ya, yb, z0 + post, z1 - post, EDGE, WALL, true);
    // lettering on a dark field, reading from the front of each side
    const { rects, width } = lettering('SPIDI CARGO'), dot = 0.125, mid = (z0 + z1) / 2, low = 2.16, put = (u: number) => mid - s * (u - width / 2) * dot;
    flank(m, s, x - 0.006, [[mid - width * dot * 0.5 - 0.4, low - 0.24], [mid + width * dot * 0.5 + 0.4, low - 0.24], [mid + width * dot * 0.5 + 0.4, low + 7 * dot + 0.24], [mid - width * dot * 0.5 - 0.4, low + 7 * dot + 0.24]], FIELD, WALL);
    for (const [u0, u1, v0, v1] of rects) flank(m, s, x + 0.012, [[put(u0), low + v0 * dot], [put(u1), low + v0 * dot], [put(u1), low + v1 * dot], [put(u0), low + v1 * dot]], K.white);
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
      rod(m, [s * u, lo - 0.05, z - 0.05], [s * u, hi + 0.05, z - 0.05], 0.022, 0.022, 6, K.chrome);
      for (const y of [lo + 0.02, lo + 0.75, hi - 0.6, hi - 0.06]) m.box(s * u - 0.05, s * u + 0.05, y, y + 0.05, z - 0.075, z, K.hub, OWN, true);
      m.box(s * u - (s > 0 ? 0.02 : 0.32), s * u + (s > 0 ? 0.32 : 0.02), lo + 0.92, lo + 0.96, z - 0.09, z - 0.06, K.chrome, OWN, true);
    }
    for (let k = 0; k < 4; k++) m.box(s * (x - post) - 0.05, s * (x - post) + 0.05, lo + 0.2 + k * 0.6, lo + 0.32 + k * 0.6, z - 0.075, z, K.hub, OWN, true);
  }
  // markings on the right leaf (seen from behind)
  for (let k = 0; k < 4; k++) m.box(-0.7, -0.7 + [0.38, 0.3, 0.36, 0.22][k], 3.42 - k * 0.09, 3.46 - k * 0.09, z - 0.02, z - 0.012, K.white);
}

/**
 * Light container standing on the ground, doors at -z. The corrugation is a zigzag of two faces per rib;
 * `text` is painted on both sides.
 */
function stackedContainer(m: Mass, length: number, text?: string) {
  const x = 1.22, h = 2.59, l = length / 2, post = 0.15, rail = 0.13, deep = 0.05, lo = rail, hi = h - rail;
  const n = Math.round((length - 2 * post) / 0.56), p = (length - 2 * post) / n;
  for (const s of [-1, 1]) {
    for (let k = 0; k < n; k++) {
      const a = -l + post + k * p, b = a + p * 0.5, c = a + p, X = s * (x - 0.015), Y = s * (x - 0.015 - deep);
      panel(m, [[X, lo, a], [Y, lo, b], [Y, hi, b], [X, hi, a]], [s, 0, 0], RIB, WALL);
      panel(m, [[Y, lo, b], [X, lo, c], [X, hi, c], [Y, hi, b]], [s, 0, 0], PAINT, WALL);
    }
    const [a, b] = s > 0 ? [x - post, x] : [-x, post - x];
    for (const y of [0, hi]) flank(m, s, x, [[-l + post, y], [l - post, y], [l - post, y + rail], [-l + post, y + rail]], EDGE, WALL);
    for (const z of [-l, l - post]) {
      m.box(a, b, 0, h, z, z + post, EDGE, WALL);
      // corner castings with their slot
      for (const y of [0, h - 0.12]) {
        const [c, d] = s > 0 ? [a, b + 0.012] : [a - 0.012, b];
        m.box(c, d, y, y + 0.12, z - 0.012, z + post + 0.012, K.hub);
        flank(m, s, x + 0.016, [[z + 0.04, y + 0.035], [z + 0.11, y + 0.035], [z + 0.11, y + 0.085], [z + 0.04, y + 0.085]], K.seam);
      }
    }
    if (text) {
      const { rects, width } = lettering(text), dot = 0.16, low = 0.75, put = (u: number) => -s * (u - width / 2) * dot, half = (width * dot) / 2 + 0.35;
      flank(m, s, x - 0.008, [[-half, low - 0.2], [half, low - 0.2], [half, low + 7 * dot + 0.2], [-half, low + 7 * dot + 0.2]], FIELD, WALL);
      for (const [u0, u1, v0, v1] of rects) flank(m, s, x + 0.008, [[put(u0), low + v0 * dot], [put(u1), low + v0 * dot], [put(u1), low + v1 * dot], [put(u0), low + v1 * dot]], K.white);
    }
  }
  // roof with beads, front wall
  panel(m, [[-x, h - 0.005, -l], [x, h - 0.005, -l], [x, h - 0.005, l], [-x, h - 0.005, l]], [0, 1, 0], shade(0.89), WALL);
  const beads = Math.round(length / 1.2), w = (length - 0.5) / beads;
  for (let k = 0; k < beads; k++) panel(m, [[-x + 0.2, h + 0.012, -l + 0.25 + k * w], [x - 0.2, h + 0.012, -l + 0.25 + k * w], [x - 0.2, h + 0.012, -l + 0.25 + (k + 0.6) * w], [-x + 0.2, h + 0.012, -l + 0.25 + (k + 0.6) * w]], [0, 1, 0], PAINT, WALL);
  for (let k = 0; k < 8; k++) {
    const a = -x + post + (k * 2 * (x - post)) / 8, b = a + (x - post) / 4;
    panel(m, [[a, 0, l - 0.03], [b, 0, l - 0.03], [b, h, l - 0.03], [a, h, l - 0.03]], [0, 0, 1], k % 2 ? RIB : PAINT, WALL);
  }
  // doors with locking bars, handles and a few lines of markings
  const face = (x0: number, x1: number, y0: number, y1: number, out: number, c: THREE.Color, tint: Tint = OWN) =>
    panel(m, [[x0, y0, -l - out], [x1, y0, -l - out], [x1, y1, -l - out], [x0, y1, -l - out]], [0, 0, -1], c, tint);
  face(post - x, x - post, 0, h, -0.03, EDGE, WALL);
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [0.015, x - post] : [post - x, -0.015];
    face(a, b, lo, hi, -0.02, PAINT, WALL);
    for (let k = 0; k < 3; k++) face(a + 0.08, b - 0.08, lo + 0.14 + k * 0.75, lo + 0.68 + k * 0.75, -0.012, RIB, WALL);
    for (const u of [0.26, 0.8]) {
      m.box(s * u - 0.022, s * u + 0.022, lo - 0.05, hi + 0.05, -l - 0.03, -l + 0.01, K.chrome);
      face(s > 0 ? u - 0.02 : -u - 0.28, s > 0 ? u + 0.28 : -u + 0.02, lo + 0.9, lo + 0.95, 0.035, K.chrome);
    }
  }
  for (let k = 0; k < 3; k++) face(-0.72, -0.72 + [0.36, 0.28, 0.34][k], 2.2 - k * 0.1, 2.25 - k * 0.1, 0, K.white);
}

export const CONTAINERS: Record<string, (m: Mass) => void> = {
  'container-20': (m) => stackedContainer(m, 6.06),
  'container-40': (m) => stackedContainer(m, 12.19),
  'container-40-spidi': (m) => stackedContainer(m, 12.19, 'SPIDI CARGO'),
};
