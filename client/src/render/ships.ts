import * as THREE from 'three';
import { bar, C, drum, hash, Mass, OWN, ring, rod, ROOF, shade, WALL, type V3 } from './buildingParts';

/**
 * Ships, boats and buoys of the harbour and the coast, and the bulk bays on the quay. Metres, the bow points
 * to +z and the water line is at y = 0. The hull takes the wall colour of the instance, sails and funnels the
 * roof colour.
 */

const S = {
  bottom: new THREE.Color('#8c3428'), white: new THREE.Color('#f2f1ec'), cream: new THREE.Color('#ded9cc'), dark: new THREE.Color('#25292e'), steel: new THREE.Color('#8f979e'),
  deck: new THREE.Color('#9a6b45'), green: new THREE.Color('#5d7a68'), orange: new THREE.Color('#e8641e'), yellow: new THREE.Color('#efc02a'), rope: new THREE.Color('#c8b48a'),
  net: new THREE.Color('#3f7f74'), red: new THREE.Color('#cc3427'), concrete: new THREE.Color('#bdb9b0'), leaf: new THREE.Color('#5c8f3e'), black: new THREE.Color('#17191c'),
};
const BOXES = ['#b8342c', '#2f5f9e', '#3f7f4a', '#d8862a', '#8a8f96', '#e8e4dc', '#c8a020'].map((c) => new THREE.Color(c));

/** cross-section of a hull: z, half beam at the deck, half beam at the water line, height of the deck */
type Frame = [number, number, number, number];
interface HullStyle {
  draught: number;
  /** height of the bulwark above the deck */
  bulwark: number;
  deck: THREE.Color;
  /** share of the side that is painted as a stripe below the rail, in white or the second colour */
  stripe?: number;
  accent?: boolean;
}

/** Hull from the stern to the bow with antifouling paint, stripe, deck and bulwark. */
function hull(m: Mass, frames: Frame[], h: HullStyle) {
  const { draught, bulwark, deck, stripe = 0.22, accent } = h, wide = 0.1 + bulwark * 0.06;
  const row = ([z, a, w, y]: Frame, k: number, s: number): V3 => {
    const top = y + bulwark, line = 0.18 + (top - 0.18) * (1 - stripe), t = (line - 0.18) / (top - 0.18);
    return k === 0 ? [s * w * 0.7, -draught, z] : k === 1 ? [s * w, 0.18, z] : k === 2 ? [s * (w + (a - w) * t), line, z] : [s * a, top, z];
  };
  const paint: [THREE.Color, 0 | 1 | 2][] = [[S.bottom, OWN], [shade(1.01), WALL], accent ? [shade(1.01), ROOF] : [S.white, OWN]];
  for (let k = 0; k < 3; k++) {
    const [c, tint] = paint[k];
    for (let i = 0; i + 1 < frames.length; i++) {
      const a = frames[i], b = frames[i + 1];
      m.quad(row(b, k, 1), row(a, k, 1), row(a, k + 1, 1), row(b, k + 1, 1), c, tint);
      m.quad(row(a, k, -1), row(b, k, -1), row(b, k + 1, -1), row(a, k + 1, -1), c, tint);
    }
    m.quad(row(frames[0], k, 1), row(frames[0], k, -1), row(frames[0], k + 1, -1), row(frames[0], k + 1, 1), c, tint);
  }
  const inner = ([z, a, , y]: Frame, s: number, up: number): V3 => [s * Math.max(0.01, a - wide), y + up, z];
  for (let i = 0; i + 1 < frames.length; i++) {
    const a = frames[i], b = frames[i + 1];
    m.quad(inner(b, -1, 0), inner(b, 1, 0), inner(a, 1, 0), inner(a, -1, 0), deck);
    // rail and the inside of the bulwark
    m.quad(row(b, 3, 1), row(a, 3, 1), inner(a, 1, bulwark), inner(b, 1, bulwark), S.white);
    m.quad(row(a, 3, -1), row(b, 3, -1), inner(b, -1, bulwark), inner(a, -1, bulwark), S.white);
    m.quad(inner(a, 1, 0), inner(b, 1, 0), inner(b, 1, bulwark), inner(a, 1, bulwark), S.cream);
    m.quad(inner(b, -1, 0), inner(a, -1, 0), inner(a, -1, bulwark), inner(b, -1, bulwark), S.cream);
  }
  const f = frames[0], z = f[0], q = z + wide;
  m.box(-f[1], f[1], f[3], f[3] + bulwark, z, q, S.white);
}

/** Cabin with slanted front, windows all round and an overhanging roof. */
function cabin(m: Mass, x: number, y0: number, y1: number, z0: number, z1: number, wall: THREE.Color, o: { rake?: number; low?: number; high?: number; roof?: THREE.Color; tint?: 0 | 1 | 2; over?: number } = {}) {
  const { rake = 0.3, low = 0.42, high = 0.86, roof = S.white, tint = OWN, over = 0.18 } = o, h = y1 - y0;
  const at = (t: number, s: number, front: boolean, out = 0): V3 => [s * (x + out), y0 + h * t, front ? z1 - rake * t + out : z0 - out];
  const band = (a: number, b: number, c: THREE.Color, out: number, high = c) => {
    m.quad(at(a, -1, true, out), at(a, 1, true, out), at(b, 1, true, out), at(b, -1, true, out), c, OWN, high);
    m.quad(at(a, 1, false, out), at(a, -1, false, out), at(b, -1, false, out), at(b, 1, false, out), c, OWN, high);
    m.quad(at(a, 1, true, out), at(a, 1, false, out), at(b, 1, false, out), at(b, 1, true, out), c, OWN, high);
    m.quad(at(a, -1, false, out), at(a, -1, true, out), at(b, -1, true, out), at(b, -1, false, out), c, OWN, high);
  };
  band(0, 1, wall, 0);
  band(low, high, C.skyLow, 0.02, C.skyTop);
  // posts between the windows
  const n = Math.max(2, Math.round((z1 - z0) / 1.3)), w = Math.max(2, Math.round((x * 2) / 1.2)), a = y0 + h * low, b = y0 + h * high;
  for (let i = 0; i <= n; i++) {
    const z = z0 + 0.05 + ((z1 - rake * high - z0 - 0.1) * i) / n;
    for (const s of [-1, 1]) m.box(s * x - 0.05, s * x + 0.05, a, b, z - 0.06, z + 0.06, wall);
  }
  for (let i = 0; i <= w; i++) {
    const u = -x + 0.04 + ((x * 2 - 0.08) * i) / w;
    bar(m, [u, a, z1 - rake * low], [u, b, z1 - rake * high], 0.06, wall);
    m.box(u - 0.06, u + 0.06, a, b, z0 - 0.05, z0 + 0.05, wall);
  }
  m.box(-x - over, x + over, y1, y1 + 0.14, z0 - over, z1 - rake + over * 2, roof, tint, true);
}

function railing(m: Mass, pts: V3[], h: number, c = S.white) {
  pts.forEach((p, i) => {
    bar(m, p, [p[0], p[1] + h, p[2]], 0.035, c);
    const q = pts[i + 1];
    if (q) for (const k of [0.55, 1]) bar(m, [p[0], p[1] + h * k, p[2]], [q[0], q[1] + h * k, q[2]], 0.025, c);
  });
}

/** black tyres along the side as fenders */
function tyres(m: Mass, list: [number, number, number][]) {
  for (const [x, y, z] of list) {
    const s = Math.sign(x);
    rod(m, [x, y, z], [x + s * 0.22, y, z], 0.42, 0.42, 10, S.dark, S.dark);
    rod(m, [x + s * 0.2, y, z], [x + s * 0.24, y, z], 0.2, 0.2, 8, S.steel, S.steel);
  }
}

/** sail of three corners, slightly bellied and visible from both sides */
function sail(m: Mass, a: V3, b: V3, c: V3, belly: number, col: THREE.Color, tint: 0 | 1 | 2, n = 5) {
  const at = (i: number, j: number): V3 => {
    // i along the foot (a → b), j up to the head c
    const v = j / n, u = i / Math.max(1, n - j), p = [0, 1, 2].map((k) => (a[k] + (b[k] - a[k]) * u) * (1 - v) + c[k] * v);
    return [p[0] + belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v + 0.25)), p[1], p[2]];
  };
  const both = (p: V3, q: V3, r: V3) => { m.tri(p, q, r, col, tint); m.tri(p, r, q, col, tint); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n - j; i++) {
    both(at(i, j), at(i + 1, j), at(i, j + 1));
    if (i + 1 < n - j) both(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
  }
}

// ------------------------------------------------------------------ the big ones

const SHIP: Frame[] = [[-26, 6.4, 5.4, 4.4], [-23.5, 7, 6.6, 4.4], [12, 7, 6.8, 4.4], [18, 6.6, 5, 4.7], [22.5, 4.6, 2.2, 5.3], [26.5, 0.5, 0.1, 6]];

/** superstructure with the bridge across the whole beam, funnel, lifeboats and mast */
function superstructure(m: Mass) {
  const z0 = -23.5, z1 = -15;
  for (let k = 0; k < 3; k++) cabin(m, 5.4 - k * 0.3, 4.4 + k * 2.6, 6.9 + k * 2.6, z0 + k * 0.4, z1 - k * 0.5, S.white, { rake: 0, low: 0.45, high: 0.78, over: 0.35 });
  cabin(m, 6.6, 12.2, 14.9, -19.6, -16.2, S.white, { rake: -0.35, low: 0.35, high: 0.85, over: 0.25 });
  railing(m, [[-6.2, 15.04, -19.6], [6.2, 15.04, -19.6]], 1);
  bar(m, [0, 15, -18], [0, 20, -18], 0.13, S.white);
  bar(m, [-1.6, 18, -18], [1.6, 18, -18], 0.07, S.white);
  m.box(-1.3, 1.3, 19, 19.25, -17.85, -17.6, S.dark);
  // funnel in the colours of the line
  for (const [y0, y1, c, t] of [[12.2, 14.6, shade(1), ROOF], [14.6, 15.4, S.white, OWN], [15.4, 16.4, S.dark, OWN]] as const) m.box(-1.5, 1.5, y0, y1, -23, -20.6, c, t);
  for (const x of [-0.6, 0.6]) drum(m, x, -21.8, 0.3, 0.3, 16.4, 17.1, 8, S.dark, OWN, true);
  for (const s of [-1, 1]) {
    // lifeboats under their davits
    rod(m, [s * 6.4, 8.3, -21.6], [s * 6.4, 8.3, -18.4], 0.75, 0.75, 8, S.orange, S.orange);
    for (const z of [-21, -19]) bar(m, [s * 5.2, 9.8, z], [s * 6.5, 9.4, z], 0.1, S.white);
  }
}

function foredeck(m: Mass) {
  bar(m, [0, 5.2, 21.5], [0, 11.5, 21.5], 0.14, S.white);
  m.box(-0.5, 0.5, 5, 6, 19.4, 20.2, S.steel);
  for (const s of [-1, 1]) {
    drum(m, s * 1.8, 20.5, 0.4, 0.4, 4.9, 5.7, 8, S.dark, OWN, true);
    // anchor
    bar(m, [s * 3.45, 2.4, 22.3], [s * 3.9, 4, 22.3], 0.16, S.dark);
    bar(m, [s * 3.5, 2.5, 21.6], [s * 3.5, 2.5, 23], 0.14, S.dark);
  }
}

function container(m: Mass, x: number, y: number, z: number, c: THREE.Color) {
  const w = 1.2, h = 2.55, l = 2.98, edge = c.clone().multiplyScalar(0.72);
  m.box(x - w, x + w, y, y + h, z - l, z + l, c);
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) {
    const u = x + s * (w + 0.02), a = z - l + 0.5 + k * 1.15, b = a + 0.45, [p, q] = s > 0 ? [b, a] : [a, b];
    m.quad([u, y + 0.12, p], [u, y + 0.12, q], [u, y + h - 0.12, q], [u, y + h - 0.12, p], edge);
  }
  m.box(x - 0.04, x + 0.04, y + 0.1, y + h - 0.1, z + l, z + l + 0.03, edge);
}

function containerShip(m: Mass) {
  hull(m, SHIP, { draught: 1.8, bulwark: 1, deck: S.green, stripe: 0.12 });
  superstructure(m);
  foredeck(m);
  for (let r = 0; r < 5; r++) {
    const z = -11.2 + r * 6.4, wide = r === 4 ? 4 : 5;
    m.box(-6.2, 6.2, 4.4, 5, z - 3, z + 3, S.steel);
    for (let k = 0; k < wide; k++) {
      const x = (k - (wide - 1) / 2) * 2.46, levels = 1 + Math.floor(hash(r, k) * 2.9);
      for (let l = 0; l < levels; l++) container(m, x, 5 + l * 2.6, z, BOXES[Math.floor(hash(r, k, l + 1) * BOXES.length)]);
    }
  }
}

/** bulk carrier with hatch covers and two deck cranes */
function bulkCarrier(m: Mass) {
  hull(m, SHIP, { draught: 1.8, bulwark: 1, deck: new THREE.Color('#8f4a3c'), stripe: 0.12 });
  superstructure(m);
  foredeck(m);
  for (let r = 0; r < 3; r++) {
    const z = -9.5 + r * 10.4;
    m.box(-4.8, 4.8, 4.4, 6, z - 3.6, z + 3.6, S.cream);
    for (let k = 0; k < 4; k++) m.box(-5, 5, 6, 6.35, z - 3.7 + k * 1.86, z - 3.7 + k * 1.86 + 1.72, k % 2 ? S.steel : S.cream);
  }
  for (const [z, turn] of [[-4.3, 0.35], [6.1, -0.3]]) {
    drum(m, 0, z, 0.9, 0.75, 4.4, 10.5, 10, S.yellow);
    m.box(-1.1, 1.1, 10.5, 12.6, z - 1.1, z + 1.1, S.yellow, OWN, true);
    m.box(0.5, 1.15, 11.1, 12.2, z + 0.3, z + 1.15, C.skyLow);
    const tip: V3 = [Math.sin(turn) * 9, 15.5, z + Math.cos(turn) * 9];
    for (const s of [-0.5, 0.5]) bar(m, [s, 11, z + 1], [tip[0] + s * 0.4, tip[1], tip[2]], 0.12, S.yellow);
    for (let k = 1; k < 5; k++) bar(m, [-0.5 + (tip[0] + 0.3) * (k / 5), 11 + 4.5 * (k / 5), z + 1 + (tip[2] - z - 1) * (k / 5)], [0.5 + (tip[0] - 0.3) * (k / 5), 11 + 4.5 * (k / 5), z + 1 + (tip[2] - z - 1) * (k / 5)], 0.07, S.yellow);
    bar(m, [0, 12.6, z - 0.6], [0, 15, z - 0.6], 0.12, S.yellow);
    bar(m, [0, 15, z - 0.6], tip, 0.04, S.dark);
    bar(m, tip, [tip[0], 8, tip[2]], 0.04, S.dark);
    m.box(tip[0] - 0.3, tip[0] + 0.3, 7.4, 8, tip[2] - 0.3, tip[2] + 0.3, S.yellow, OWN, true);
  }
}

// ------------------------------------------------------------------ boats

function tug(m: Mass) {
  const F: Frame[] = [[-6.6, 2.1, 1.8, 1.2], [-5.6, 2.6, 2.3, 1.2], [1.5, 2.75, 2.5, 1.35], [4.4, 2.2, 1.6, 1.8], [6.2, 0.9, 0.5, 2.2], [6.8, 0.25, 0.1, 2.35]];
  hull(m, F, { draught: 0.9, bulwark: 0.6, deck: S.green, stripe: 0.3, accent: true });
  // black rubber around the bow
  for (const s of [-1, 1]) for (let i = 2; i < 5; i++) bar(m, [s * (F[i][1] + 0.1), F[i][3] + 0.35, F[i][0]], [s * (F[i + 1][1] + 0.1), F[i + 1][3] + 0.35, F[i + 1][0]], 0.2, S.dark);
  tyres(m, [-1, 1].flatMap((s) => [-4.4, -2.4, -0.4].map((z): [number, number, number] => [s * 2.62, 1, z])));
  cabin(m, 1.75, 1.3, 3.7, -1.9, 3, S.white, { rake: 0.2, low: 0.5, high: 0.8 });
  cabin(m, 1.35, 3.84, 6, -0.4, 2.4, S.white, { rake: -0.25, low: 0.35, high: 0.88, roof: shade(1), tint: ROOF });
  drum(m, 0, -1.2, 0.5, 0.45, 3.84, 5.4, 10, shade(1), ROOF);
  drum(m, 0, -1.2, 0.47, 0.42, 5.4, 6, 10, S.dark, OWN, true);
  bar(m, [0, 6.1, 0.6], [0, 9, 0.4], 0.08, S.white);
  bar(m, [-0.7, 7.8, 0.5], [0.7, 7.8, 0.5], 0.05, S.white);
  // towing winch and hook on the after deck
  m.box(-0.7, 0.7, 1.2, 1.5, -3.6, -2.6, S.steel);
  rod(m, [-0.6, 1.9, -3.1], [0.6, 1.9, -3.1], 0.42, 0.42, 10, S.rope, S.dark);
  bar(m, [-1.6, 1.2, -4.6], [-1.3, 2.3, -4.6], 0.09, S.yellow);
  bar(m, [1.6, 1.2, -4.6], [1.3, 2.3, -4.6], 0.09, S.yellow);
  bar(m, [-1.35, 2.3, -4.6], [1.35, 2.3, -4.6], 0.09, S.yellow);
  railing(m, [[-1.5, 3.84, -1.7], [1.5, 3.84, -1.7]], 0.9);
}

function fishing(m: Mass) {
  hull(m, [[-5, 1.7, 1.4, 1], [-4, 1.9, 1.7, 1], [1, 2, 1.8, 1.1], [3.4, 1.5, 1, 1.5], [5.2, 0.2, 0.08, 2]], { draught: 0.7, bulwark: 0.5, deck: S.deck, stripe: 0.3 });
  cabin(m, 1.15, 1.1, 3.4, 0.4, 2.9, S.white, { rake: 0.25, low: 0.48, high: 0.85, roof: shade(1), tint: ROOF });
  // mast with the boom, net drum, crates and floats
  bar(m, [0, 1.1, 0], [0, 7.2, 0], 0.09, S.deck);
  bar(m, [0, 2.6, -0.1], [0, 5.4, -4.2], 0.07, S.deck);
  bar(m, [0, 7, 0], [0, 5.4, -4.2], 0.025, S.dark);
  bar(m, [0, 7, 0], [0, 2.4, 5], 0.025, S.dark);
  rod(m, [-1, 1.75, -3.9], [1, 1.75, -3.9], 0.55, 0.55, 10, S.net, S.yellow);
  for (const [x, z, c] of [[-1, -1.4, BOXES[1]], [-1, -2.2, BOXES[5]], [-0.95, -1.8, BOXES[1]]] as const) m.box(x - 0.45, x + 0.45, 1 + (x > -1 ? 0.4 : 0), 1.4 + (x > -1 ? 0.4 : 0), z - 0.32, z + 0.32, c);
  for (const [x, z] of [[1.2, -1.2], [1.3, -1.8], [1.1, -2.3]]) drum(m, x, z, 0.24, 0.1, 1, 1.5, 7, S.orange, OWN, true);
  tyres(m, [-1, 1].flatMap((s) => [-2.6, 0.2].map((z): [number, number, number] => [s * 1.88, 0.85, z])));
}

function sailingBoat(m: Mass, long: number, coloured: boolean) {
  const L = long / 2, mast = long * 1.25, foot = 2.35;
  hull(m, [[-L, 1, 0.75, 1], [-L * 0.55, 1.45, 1.25, 0.95], [L * 0.15, 1.5, 1.25, 1], [L * 0.6, 0.95, 0.55, 1.15], [L, 0.08, 0.04, 1.4]], { draught: 0.6, bulwark: 0.12, deck: S.deck, stripe: 0.2, accent: true });
  // low cabin with portholes, cockpit with the wheel
  m.quad([-0.85, 1, L * 0.35], [0.85, 1, L * 0.35], [0.75, 1.55, L * 0.12], [-0.75, 1.55, L * 0.12], C.skyLow, OWN, C.skyTop);
  m.box(-0.85, 0.85, 1, 1.6, -L * 0.25, L * 0.12, S.white);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) m.box(s * 0.85 - 0.02, s * 0.85 + 0.02, 1.2, 1.45, -L * 0.2 + k * 0.6, -L * 0.2 + k * 0.6 + 0.4, C.skyLow);
  m.box(-0.75, 0.75, 0.98, 1.04, -L * 0.8, -L * 0.28, S.dark);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, b = a + Math.PI / 4, z = -L * 0.62;
    bar(m, [Math.sin(a) * 0.42, 1.55 + Math.cos(a) * 0.42, z], [Math.sin(b) * 0.42, 1.55 + Math.cos(b) * 0.42, z], 0.03, S.steel);
  }
  // rig: mast, boom, stays, main sail and jib
  const mz = L * 0.18;
  bar(m, [0, 1.2, mz], [0, mast, mz], 0.075, S.white);
  bar(m, [0, foot - 0.12, mz], [0.35, foot - 0.12, -L * 0.72], 0.06, S.white);
  bar(m, [0, mast - 0.1, mz], [0, 1.4, L * 0.98], 0.02, S.dark);
  bar(m, [0, mast - 0.1, mz], [0, 1.1, -L * 0.97], 0.02, S.dark);
  for (const s of [-1, 1]) bar(m, [0, mast * 0.8, mz], [s * 1.45, 1.1, mz - 0.2], 0.02, S.dark);
  sail(m, [0.35, foot, -L * 0.7], [0, foot, mz - 0.1], [0, mast - 0.4, mz - 0.1], 0.45, coloured ? shade(1.01) : S.white, coloured ? ROOF : OWN);
  sail(m, [0.5, 1.8, mz + 0.1], [0, 1.6, L * 0.93], [0, mast * 0.88, mz + L * 0.1], 0.4, coloured ? S.white : shade(1.01), coloured ? OWN : ROOF);
  m.box(-0.02, 0.02, mast, mast + 0.35, mz - 0.7, mz, S.red, OWN, true);
}

/** barge with a flat to live in: deck with plants on the roof (a) or a second storey (b) */
function houseBoat(m: Mass, two: boolean) {
  const L = two ? 8 : 6.8;
  hull(m, [[-L, 2.2, 2, 0.8], [L * 0.72, 2.3, 2.1, 0.8], [L, 1.5, 1.1, 0.95]], { draught: 0.6, bulwark: 0.2, deck: S.deck, stripe: 0.3 });
  const z0 = -L + 1.5, z1 = L * 0.5, cream = two ? S.cream : S.white;
  cabin(m, 1.75, 0.8, 3.3, z0, z1, cream, { rake: 0, low: 0.35, high: 0.8, roof: shade(1), tint: ROOF, over: 0.25 });
  // front door with a step, stove pipe
  m.box(-0.45, 0.45, 0.82, 2.85, z1 - 0.02, z1 + 0.06, S.deck);
  drum(m, 1.1, z0 + 1.2, 0.13, 0.13, 3.4, 4.5, 7, S.dark, OWN, true);
  const top = 3.44;
  if (two) cabin(m, 1.45, top, 5.6, z0 + 0.4, z0 + 5, S.white, { rake: 0, low: 0.35, high: 0.8, roof: shade(1), tint: ROOF });
  else {
    m.box(-1.2, 0.2, top, top + 0.06, -1.4, 0.8, C.solar, OWN);
    m.box(-1.2, 0.2, top + 0.06, top + 0.08, -0.35, -0.25, S.white);
  }
  const back = two ? z0 + 5.3 : z0 + 0.3, front = z1 - 0.1;
  railing(m, [[-1.8, top, back], [-1.8, top, (back + front) / 2], [-1.8, top, front], [0, top, front], [1.8, top, front], [1.8, top, (back + front) / 2], [1.8, top, back]], 0.95);
  // plant boxes and a parasol
  for (const [x, z] of [[-1.35, front - 0.6], [1.35, front - 0.6], [1.35, front - 2]]) {
    m.box(x - 0.25, x + 0.25, top, top + 0.4, z - 0.45, z + 0.45, S.deck);
    drum(m, x, z, 0.4, 0.12, top + 0.4, top + 0.95, 6, S.leaf, OWN, true);
  }
  bar(m, [0.9, top, front - 3.2], [0.9, top + 2.2, front - 3.2], 0.04, S.white);
  drum(m, 0.9, front - 3.2, 1.2, 0.05, top + 1.8, top + 2.3, 8, shade(1.01), ROOF, true);
  ring(m, 0.9, front - 3.2, 1.2, 0.01, top + 1.8, 8, S.white, false);
}

function speedBoat(m: Mass) {
  hull(m, [[-3.8, 1.25, 1.15, 0.85], [-1, 1.35, 1.2, 0.95], [1.4, 1.15, 0.8, 1.1], [3, 0.6, 0.25, 1.2], [3.9, 0.08, 0.04, 1.3]], { draught: 0.45, bulwark: 0.08, deck: S.white, stripe: 0.35, accent: true });
  // windscreen, cockpit with four seats
  m.box(-1, 1, 0.96, 1.02, -2.9, 0.3, S.dark);
  m.quad([-1.05, 1.1, 1], [1.05, 1.1, 1], [0.9, 1.75, 0.25], [-0.9, 1.75, 0.25], C.skyLow, OWN, C.skyTop);
  m.quad([0.9, 1.75, 0.25], [1.05, 1.1, 1], [-1.05, 1.1, 1], [-0.9, 1.75, 0.25], C.skyLow, OWN);
  for (const s of [-1, 1]) for (const z of [-0.6, -2]) {
    m.box(s * 0.5 - 0.32, s * 0.5 + 0.32, 1, 1.3, z - 0.3, z + 0.3, S.cream);
    m.box(s * 0.5 - 0.32, s * 0.5 + 0.32, 1.3, 1.75, z - 0.38, z - 0.24, S.cream);
  }
  // two outboard engines and a flag
  for (const x of [-0.45, 0.45]) {
    m.box(x - 0.24, x + 0.24, 0.9, 1.6, -4.4, -3.75, S.dark, OWN, true);
    m.box(x - 0.1, x + 0.1, -0.3, 0.9, -4.25, -3.95, S.steel);
  }
  bar(m, [0, 1.1, -3.5], [0, 2.1, -3.7], 0.03, S.steel);
}

function rowingBoat(m: Mass) {
  const F: Frame[] = [[-2.2, 0.6, 0.4, 0.12], [-1, 0.85, 0.65, 0.1], [0.6, 0.85, 0.62, 0.1], [1.7, 0.45, 0.2, 0.2], [2.4, 0.05, 0.02, 0.3]];
  hull(m, F, { draught: 0.25, bulwark: 0.42, deck: S.deck, stripe: 0.3 });
  for (const z of [-1.5, -0.2, 1]) m.box(-0.74, 0.74, 0.36, 0.42, z - 0.15, z + 0.15, S.rope, OWN, true);
  for (const s of [-1, 1]) {
    bar(m, [s * 0.35, 0.62, -0.5], [s * 2.3, 0.35, 0.5], 0.03, S.rope);
    bar(m, [s * 2.3, 0.35, 0.5], [s * 2.75, 0.28, 0.73], 0.09, S.rope);
  }
}

// ------------------------------------------------------------------ buoys and bulk bays

function buoy(m: Mass, flag: boolean) {
  const c = flag ? S.yellow : S.red, n = 10;
  drum(m, 0, 0, 1, 1.25, -0.7, 0.1, n, c);
  drum(m, 0, 0, 1.25, 1.05, 0.1, 0.65, n, c, OWN, true);
  drum(m, 0, 0, 1.3, 1.3, 0, 0.2, n, S.dark);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.4;
    bar(m, [Math.sin(a) * 0.85, 0.6, Math.cos(a) * 0.85], [Math.sin(a) * 0.3, 3, Math.cos(a) * 0.3], 0.07, c);
  }
  drum(m, 0, 0, 0.62, 0.62, 1.65, 2, n, S.white);
  if (flag) {
    bar(m, [0, 2.9, 0], [0, 5.4, 0], 0.05, S.dark);
    for (const [a, b] of [[0, 1], [1, 0]]) m.tri([0, 5.3, 0], a ? [0, 4.5, 0] : [0, 4.9, 1.3], b ? [0, 4.5, 0] : [0, 4.9, 1.3], S.red, OWN);
  } else {
    drum(m, 0, 0, 0.36, 0.36, 3, 3.15, 8, S.dark, OWN, true);
    drum(m, 0, 0, 0.22, 0.18, 3.15, 3.6, 8, S.white, OWN, true);
  }
}

/** Bay of concrete blocks, open to +z, with a heap of coal or gravel (13.5 × 14.5 m). */
function bulkBay(m: Mass, coal: boolean) {
  const block = (x0: number, x1: number, z0: number, z1: number, k: number) => {
    const along = x1 - x0 > z1 - z0, len = along ? x1 - x0 : z1 - z0, n = Math.round(len / 2.4);
    for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) {
      const a = (len * i) / n + 0.03, b = (len * (i + 1)) / n - 0.03, c = S.concrete.clone().multiplyScalar(0.86 + 0.18 * hash(k, r, i));
      if (along) m.box(x0 + a, x1 - len + b, r * 1.15, (r + 1) * 1.15 - 0.04, z0, z1, c);
      else m.box(x0, x1, r * 1.15, (r + 1) * 1.15 - 0.04, z0 + a, z1 - len + b, c);
    }
  };
  block(-6.75, 6.75, -7.25, -6.35, 1);
  block(-6.75, -5.85, -6.35, 5.6, 2);
  block(5.85, 6.75, -6.35, 5.6, 3);
  // heap: height field over a grid, highest in front of the back wall
  const n = 10, base = coal ? new THREE.Color('#3b3d42') : new THREE.Color('#c29a62');
  const at = (i: number, j: number): V3 => {
    const x = -5.85 + (11.7 * i) / n, z = -6.35 + (13.4 * j) / n, edge = i === 0 || i === n || j === 0 ? 0 : (hash(i, j, coal ? 5 : 9) - 0.5) * 0.5;
    const h = 5.6 - Math.hypot(x * (coal ? 0.62 : 0.72), (z + 2.6) * 0.66) + edge;
    return [x + edge * 0.6, Math.max(j === n ? 0 : 0.02, Math.min(h, 5.6)), z + edge * 0.6];
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const c = base.clone().multiplyScalar(0.88 + 0.24 * hash(i, j, 3)), d = base.clone().multiplyScalar(0.88 + 0.24 * hash(i, j, 4));
    m.tri(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), c, OWN);
    m.tri(at(i, j + 1), at(i + 1, j), at(i, j), d, OWN);
  }
}

export const SHIPS: Record<string, (m: Mass) => void> = {
  'wc-ship-cargo-a': containerShip,
  'wc-ship-cargo-b': bulkCarrier,
  'wc-boat-tug-a': tug,
  'wc-boat-fishing-small': fishing,
  'wc-boat-sail-a': (m) => sailingBoat(m, 9, false),
  'wc-boat-sail-b': (m) => sailingBoat(m, 11, true),
  'wc-boat-house-a': (m) => houseBoat(m, false),
  'wc-boat-house-b': (m) => houseBoat(m, true),
  'wc-boat-speed-a': speedBoat,
  'wc-boat-row-small': rowingBoat,
  'wc-buoy': (m) => buoy(m, false),
  'wc-buoy-flag': (m) => buoy(m, true),
  'wc-cargo-pile-a': (m) => bulkBay(m, true),
  'wc-cargo-pile-b': (m) => bulkBay(m, false),
};
