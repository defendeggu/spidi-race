import * as THREE from 'three';
import { MANSARD, roofRise, type Wing } from '@spidi/shared';

/**
 * Tools for the game's own buildings (houses and towers in ownBuildings.ts, factories in halls.ts, trains in trains.ts): flat faces
 * with vertex colours, walls with real openings and the roofs.
 */

export type V3 = [number, number, number];
export const OWN = 0, WALL = 1, ROOF = 2;
export type Tint = 0 | 1 | 2;

const linear = (hex: string) => new THREE.Color(hex);
const shades = Array.from({ length: 21 }, (_, i) => new THREE.Color().setScalar(0.5 + i * 0.03));
/** neutral shade 0.5 … 1.1 for tinted faces */
export const shade = (v: number) => shades[Math.max(0, Math.min(20, Math.round((v - 0.5) / 0.03)))];
export const PLAIN = shade(1.01), REVEAL = shade(0.8);
export const C = {
  white: linear('#f1efe9'), dark: linear('#363b42'), plinth: linear('#8d8a84'), concrete: linear('#b9b6ae'), slab: linear('#d3d0c8'),
  gold: linear('#d8a83a'), wood: linear('#8a5c38'), woodDark: linear('#65432a'), door: linear('#6b3f26'), metal: linear('#8f979f'), brick: linear('#94523c'),
  skyTop: linear('#b4cddd'), skyLow: linear('#4b6274'), nightTop: linear('#86a4b8'), nightLow: linear('#33485a'), curtain: linear('#d9d6cc'), curtainLow: linear('#aeb0ad'),
  shopTop: linear('#9fb6c0'), shopLow: linear('#5c5648'), tar: linear('#6d6a66'), solar: linear('#1d2c4c'), solarTop: linear('#3a5484'), stone: linear('#c9c3b6'),
};

/** repeatable noise 0 … 1 */
export const hash = (a: number, b = 0, c = 0) => {
  const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return h - Math.floor(h);
};

/** Collects flat faces with colours. */
export class Mass {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private tint: number[] = [];

  tri(a: V3, b: V3, c: V3, ca: THREE.Color, tint: Tint, cb = ca, cc = ca) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) return;
    this.pos.push(...a, ...b, ...c);
    for (const k of [ca, cb, cc]) {
      this.nor.push(nx / l, ny / l, nz / l);
      this.col.push(k.r, k.g, k.b);
      this.tint.push(tint);
    }
  }

  /** a, b below, c, d above (seen from outside: left, right, right, left) */
  quad(a: V3, b: V3, c: V3, d: V3, low: THREE.Color, tint: Tint = OWN, high = low) {
    this.tri(a, b, c, low, tint, low, high);
    this.tri(a, c, d, low, tint, high, high);
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, tint: Tint = OWN, bottom = false) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, tint);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, tint);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, tint);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, tint);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, tint);
    if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c, tint);
  }

  geometry(scale: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos.map((v) => v * scale), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.tint, 1));
    return g;
  }
}

// ------------------------------------------------------------------ walls with openings

/** One side of a wing: `at(u, y, out)` = metres from its left end, height, metres in front of the wall. */
export interface Side {
  k: number;
  len: number;
  at: (u: number, y: number, out: number) => V3;
}
export const FRONT = 0, BACK = 2;
export function sides(w: Pick<Wing, 'x0' | 'x1' | 'z0' | 'z1'>): Side[] {
  const mk = (k: number, ox: number, oz: number, ux: number, uz: number, len: number): Side =>
    ({ k, len, at: (u, y, out) => [ox + ux * u - uz * out, y, oz + uz * u + ux * out] });
  return [
    mk(0, w.x0, w.z1, 1, 0, w.x1 - w.x0), mk(1, w.x1, w.z1, 0, -1, w.z1 - w.z0),
    mk(2, w.x1, w.z0, -1, 0, w.x1 - w.x0), mk(3, w.x0, w.z0, 0, 1, w.z1 - w.z0),
  ];
}

type OpeningKind = 'window' | 'door' | 'garage' | 'shop' | 'glass';
export interface Opening {
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  kind: OpeningKind;
  cols: number;
  rows: number;
  shutters?: boolean;
  sill?: boolean;
}

/** quad in the plane of a side */
export const face = (m: Mass, s: Side, u0: number, u1: number, y0: number, y1: number, out: number, c: THREE.Color, tint: Tint = OWN, high = c) => {
  if (u1 - u0 > 1e-4 && y1 - y0 > 1e-4) m.quad(s.at(u0, y0, out), s.at(u1, y0, out), s.at(u1, y1, out), s.at(u0, y1, out), c, tint, high);
};

/** box standing out from a side (without a back) */
export function plank(m: Mass, s: Side, u0: number, u1: number, y0: number, y1: number, n0: number, n1: number, c: THREE.Color, tint: Tint = OWN) {
  face(m, s, u0, u1, y0, y1, n1, c, tint);
  m.quad(s.at(u1, y0, n1), s.at(u1, y0, n0), s.at(u1, y1, n0), s.at(u1, y1, n1), c, tint);
  m.quad(s.at(u0, y0, n0), s.at(u0, y0, n1), s.at(u0, y1, n1), s.at(u0, y1, n0), c, tint);
  m.quad(s.at(u0, y1, n1), s.at(u1, y1, n1), s.at(u1, y1, n0), s.at(u0, y1, n0), c, tint);
  m.quad(s.at(u0, y0, n0), s.at(u1, y0, n0), s.at(u1, y0, n1), s.at(u0, y0, n1), c, tint);
}

/** frame, bars and panes in one plane, side by side */
export function glazing(m: Mass, s: Side, u0: number, u1: number, y0: number, y1: number, cols: number, rows: number, out: number, frame: THREE.Color, kind: OpeningKind, seed: number, bar = 0.07) {
  const w = (u1 - u0 - bar * (cols + 1)) / cols, h = (y1 - y0 - bar * (rows + 1)) / rows;
  for (let i = 0; i <= cols; i++) face(m, s, u0 + i * (w + bar), u0 + i * (w + bar) + bar, y0, y1, out, frame);
  const look = hash(seed, u0, y0);
  for (let i = 0; i < cols; i++) {
    const a = u0 + bar + i * (w + bar);
    for (let j = 0; j <= rows; j++) face(m, s, a, a + w, y0 + j * (h + bar), y0 + j * (h + bar) + bar, out, frame);
    for (let j = 0; j < rows; j++) {
      const b = y0 + bar + j * (h + bar);
      // curtains at the outer edges of some windows
      const curtain = kind === 'window' && look < 0.45 && cols === 2 ? w * 0.38 : 0;
      const [low, high] = kind === 'shop' ? [C.shopLow, C.shopTop] : look > 0.75 ? [C.nightLow, C.nightTop] : [C.skyLow, C.skyTop];
      const c0 = i === 0 ? curtain : 0, c1 = i === cols - 1 ? curtain : 0;
      face(m, s, a, a + c0, b, b + h, out, C.curtainLow, OWN, C.curtain);
      face(m, s, a + w - c1, a + w, b, b + h, out, C.curtainLow, OWN, C.curtain);
      face(m, s, a + c0, a + w - c1, b, b + h, out, low, OWN, high);
    }
  }
}

function opening(m: Mass, s: Side, o: Opening, frame: THREE.Color, wall: THREE.Color, tint: Tint, seed: number, deep: number) {
  const { u0, u1, y0, y1 } = o, r = tint === OWN ? wall : REVEAL;
  m.quad(s.at(u0, y0, 0), s.at(u0, y0, -deep), s.at(u0, y1, -deep), s.at(u0, y1, 0), r, tint);
  m.quad(s.at(u1, y0, -deep), s.at(u1, y0, 0), s.at(u1, y1, 0), s.at(u1, y1, -deep), r, tint);
  m.quad(s.at(u0, y1, -deep), s.at(u1, y1, -deep), s.at(u1, y1, 0), s.at(u0, y1, 0), r, tint);
  m.quad(s.at(u0, y0, 0), s.at(u1, y0, 0), s.at(u1, y0, -deep), s.at(u0, y0, -deep), C.slab);
  if (o.kind === 'door') {
    // panelled door with a small pane, handle side by side in the same plane
    const w = u1 - u0, p = y1 - 0.75;
    face(m, s, u0, u1, y0, p, -deep, C.door);
    face(m, s, u0, u0 + w * 0.3, p, p + 0.45, -deep, C.door);
    face(m, s, u0 + w * 0.7, u1, p, p + 0.45, -deep, C.door);
    face(m, s, u0 + w * 0.3, u0 + w * 0.7, p, p + 0.45, -deep, C.skyLow, OWN, C.skyTop);
    face(m, s, u0, u1, p + 0.45, y1, -deep, C.door);
    plank(m, s, u1 - 0.2, u1 - 0.14, y0 + 0.95, y0 + 1.15, -deep, -deep + 0.06, C.metal);
  } else if (o.kind === 'garage') {
    const n = 5, h = (y1 - y0) / n;
    for (let k = 0; k < n; k++) {
      face(m, s, u0, u1, y0 + k * h, y0 + (k + 1) * h - 0.04, -deep, C.white);
      face(m, s, u0, u1, y0 + (k + 1) * h - 0.04, y0 + (k + 1) * h, -deep, C.metal);
    }
  } else glazing(m, s, u0, u1, y0, y1, o.cols, o.rows, -deep, frame, o.kind, seed);
  if (o.sill) plank(m, s, u0 - 0.08, u1 + 0.08, y0 - 0.09, y0, 0, 0.12, C.slab);
  if (o.shutters) for (const [a, b] of [[u0 - 0.6, u0 - 0.04], [u1 + 0.04, u1 + 0.6]]) plank(m, s, a, b, y0 - 0.02, y1 + 0.02, 0, 0.06, shade(0.8), ROOF);
}

/** Wall of one storey: strips between the openings, pieces above and below them. */
export function wall(m: Mass, s: Side, y0: number, y1: number, list: Opening[], c: THREE.Color, tint: Tint, frame: THREE.Color, seed: number, deep = 0.16) {
  let u = 0;
  for (const o of [...list].sort((a, b) => a.u0 - b.u0)) {
    face(m, s, u, o.u0, y0, y1, 0, c, tint);
    face(m, s, o.u0, o.u1, y0, o.y0, 0, c, tint);
    face(m, s, o.u0, o.u1, o.y1, y1, 0, c, tint);
    if (deep > 0) opening(m, s, o, frame, c, tint, seed, deep);
    else {
      // high up: only the pane, flush with the wall
      const dark = hash(seed, o.u0) > 0.6;
      face(m, s, o.u0, o.u1, o.y0, o.y1, 0, dark ? C.nightLow : C.skyLow, OWN, dark ? C.nightTop : C.skyTop);
    }
    u = o.u1;
  }
  face(m, s, u, s.len, y0, y1, 0, c, tint);
}

// ------------------------------------------------------------------ roofs

/** A slope from the eave (a → b) up to the ridge (d → c) in overlapping rows of tiles. */
function slope(m: Mass, a: V3, b: V3, c: V3, d: V3, seed: number, row = 0.75) {
  const mix = (p: V3, q: V3, t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const rise = Math.hypot((d[0] + c[0] - a[0] - b[0]) / 2, (d[1] + c[1] - a[1] - b[1]) / 2, (d[2] + c[2] - a[2] - b[2]) / 2);
  const n = Math.max(1, Math.round(rise / row));
  const up = (p: V3): V3 => [p[0], p[1] + 0.07, p[2]];
  for (let i = 0; i < n; i++) {
    const l = mix(a, d, i / n), r = mix(b, c, i / n), k = shade(0.9 + 0.16 * hash(seed, i));
    m.quad(l, r, up(r), up(l), shade(0.65), ROOF);
    m.quad(up(l), up(r), mix(b, c, (i + 1) / n), mix(a, d, (i + 1) / n), k, ROOF);
  }
}

export const OVER = 0.42, THICK = 0.16;

export function roof(m: Mass, w: Wing, y: number, seed: number) {
  const industrial = w.look === 'hall' || w.look === 'works' || w.look === 'hangar', sheet = industrial ? 2.6 : undefined;
  const look = w.look, trim = look === 'chalet' || look === 'timber' ? C.woodDark : look === 'modern' ? C.dark : C.white;
  const cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2;
  if (w.roof === 'flat') {
    const p = look === 'garage' || look === 'modern' ? 0.18 : 0.3, t = 0.28;
    // parapet: outside in the wall colour, a light coping, the roof surface inside
    for (const s of sides(w)) {
      face(m, s, 0, s.len, y, y + p, 0, look === 'modern' || look === 'garage' ? trim : PLAIN, look === 'modern' || look === 'garage' ? OWN : WALL);
      m.quad(s.at(0, y + p, 0), s.at(s.len, y + p, 0), s.at(s.len - t, y + p, -t), s.at(t, y + p, -t), C.slab);
      m.quad(s.at(s.len - t, y, -t), s.at(t, y, -t), s.at(t, y + p, -t), s.at(s.len - t, y + p, -t), C.slab);
    }
    m.quad([w.x0 + t, y, w.z1 - t], [w.x1 - t, y, w.z1 - t], [w.x1 - t, y, w.z0 + t], [w.x0 + t, y, w.z0 + t], C.tar);
    return;
  }
  // frame of the roof: `u` along the ridge, `v` across it
  const turned = w.roof === 'gableZ' || (w.roof === 'hip' || w.roof === 'mansard' ? w.z1 - w.z0 > w.x1 - w.x0 : false);
  const P = (u: number, h: number, v: number): V3 => (turned ? [cx + v, h, cz - u] : [cx + u, h, cz + v]);
  const L = (turned ? w.z1 - w.z0 : w.x1 - w.x0) / 2, B = (turned ? w.x1 - w.x0 : w.z1 - w.z0) / 2;
  const pitch = w.pitch ?? 0.7, rise = roofRise(w);
  if (w.roof === 'shed') {
    // high side at the front with a band of windows below the roof
    const y1 = y + rise, x0 = w.x0 - OVER, x1 = w.x1 + OVER, z0 = w.z0 - OVER, z1 = w.z1 + OVER + 0.2;
    const lo = y - OVER * pitch + THICK, hi = y1 + (OVER + 0.2) * pitch + THICK;
    slope(m, [x1, lo, z0], [x0, lo, z0], [x0, hi, z1], [x1, hi, z1], seed, 1.2);
    m.quad([x0, lo - THICK, z0], [x1, lo - THICK, z0], [x1, hi - THICK, z1], [x0, hi - THICK, z1], C.wood);
    m.quad([x0, hi - THICK, z1], [x1, hi - THICK, z1], [x1, hi, z1], [x0, hi, z1], trim);
    m.quad([x1, lo - THICK, z0], [x0, lo - THICK, z0], [x0, lo + 0.07, z0], [x1, lo + 0.07, z0], trim);
    m.quad([x1, hi - THICK, z1], [x1, lo - THICK, z0], [x1, lo + 0.05, z0], [x1, hi, z1], trim);
    m.quad([x0, lo - THICK, z0], [x0, hi - THICK, z1], [x0, hi, z1], [x0, lo + 0.05, z0], trim);
    const f = sides(w)[0];
    wall(m, f, y, y1, [{ u0: 0.5, u1: f.len - 0.5, y0: y + 0.25, y1: y1 - 0.2, kind: 'glass', cols: Math.round(f.len / 1.6), rows: 1 }], PLAIN, WALL, C.dark, seed);
    m.tri([w.x1, y, w.z1], [w.x1, y, w.z0], [w.x1, y1, w.z1], PLAIN, WALL);
    m.tri([w.x0, y, w.z0], [w.x0, y, w.z1], [w.x0, y1, w.z1], PLAIN, WALL);
    return;
  }
  /** four slopes over the rectangle ±l × ±b at height h up to the smaller rectangle ±l1 × ±b1 at h1 */
  const four = (l: number, b: number, h: number, l1: number, b1: number, h1: number, row?: number) => {
    slope(m, P(-l, h, b), P(l, h, b), P(l1, h1, b1), P(-l1, h1, b1), seed, row);
    slope(m, P(l, h, -b), P(-l, h, -b), P(-l1, h1, -b1), P(l1, h1, -b1), seed + 1, row);
    slope(m, P(l, h, b), P(l, h, -b), P(l1, h1, -b1), P(l1, h1, b1), seed + 2, row);
    slope(m, P(-l, h, -b), P(-l, h, b), P(-l1, h1, b1), P(-l1, h1, -b1), seed + 3, row);
  };
  /** eaves board around the rectangle and the soffit below */
  const eaves = (l: number, b: number, h: number) => {
    const r = [P(-l, 0, b), P(l, 0, b), P(l, 0, -b), P(-l, 0, -b)];
    r.forEach((p, i) => {
      const q = r[(i + 1) % 4];
      m.quad([p[0], h - THICK, p[2]], [q[0], h - THICK, q[2]], [q[0], h, q[2]], [p[0], h, p[2]], trim);
    });
    m.quad(P(-l, h - THICK, -b), P(l, h - THICK, -b), P(l, h - THICK, b), P(-l, h - THICK, b), trim);
  };
  if (w.roof === 'hip') {
    eaves(L + OVER, B + OVER, y + 0.08);
    four(L + OVER, B + OVER, y + 0.08, L - B, 0, y + rise + 0.08);
    return;
  }
  if (w.roof === 'mansard') {
    const i = MANSARD.inset, h = y + MANSARD.rise;
    eaves(L + 0.25, B + 0.25, y + 0.08);
    four(L + 0.25, B + 0.25, y + 0.08, L - i, B - i, h, 0.55);
    four(L - i, B - i, h, L - B, 0, y + rise);
    return;
  }
  // gable
  const drop = OVER * pitch, l = L + OVER * 0.8, v = B + OVER, e = y - drop + THICK, r = y + rise + THICK;
  slope(m, P(-l, e, v), P(l, e, v), P(l, r, 0), P(-l, r, 0), seed, sheet);
  slope(m, P(l, e, -v), P(-l, e, -v), P(-l, r, 0), P(l, r, 0), seed + 1, sheet);
  for (const q of [-1, 1]) {
    // soffit, gutter board, verge boards
    m.quad(P(-l * q, e - THICK, -v * q), P(l * q, e - THICK, -v * q), P(l * q, r - THICK, 0), P(-l * q, r - THICK, 0), look === 'chalet' ? C.wood : C.white);
    m.quad(P(-l * q, e - THICK - 0.04, v * q), P(l * q, e - THICK - 0.04, v * q), P(l * q, e + 0.02, v * q), P(-l * q, e + 0.02, v * q), trim);
    m.quad(P(l * q, e - THICK, v * q), P(l * q, r - THICK, 0), P(l * q, r + 0.03, 0), P(l * q, e + 0.03, v * q), trim);
    m.quad(P(l * q, r - THICK, 0), P(l * q, e - THICK, -v * q), P(l * q, e + 0.03, -v * q), P(l * q, r + 0.03, 0), trim);
    // the gable: plaster, or boards on the chalet
    const boards = look === 'chalet' ? 6 : 1;
    for (let i = 0; i < boards; i++) {
      const h0 = i / boards, h1 = (i + 1) / boards;
      m.quad(P(L * q, y + rise * h0, B * q * (1 - h0)), P(L * q, y + rise * h0, -B * q * (1 - h0)), P(L * q, y + rise * h1, -B * q * (1 - h1)), P(L * q, y + rise * h1, B * q * (1 - h1)),
        boards > 1 ? (i % 2 ? C.wood : C.woodDark) : PLAIN, boards > 1 ? OWN : WALL);
    }
    // attic window standing proud of the gable
    if (rise > 1.7 && look !== 'garage' && !industrial) {
      const s: Side = { k: -1, len: 1, at: (a, h, out) => P((L + out) * q, h, -a * q) };
      const h0 = y + rise * 0.22, h1 = h0 + Math.min(1.1, rise * 0.38);
      plank(m, s, -0.52, 0.52, h0 - 0.07, h1 + 0.07, 0, 0.05, trim);
      glazing(m, s, -0.45, 0.45, h0, h1, 2, 1, 0.08, trim, 'glass', seed);
    }
  }
}

// ------------------------------------------------------------------ round parts

const BLACK = new THREE.Color('#26292d'), STEEL = new THREE.Color('#7d858c');

/** Cylinder or cone with n flat sides. */
export function drum(m: Mass, x: number, z: number, r0: number, r1: number, y0: number, y1: number, n: number, c: THREE.Color, tint: Tint = OWN, cap = false) {
  const at = (r: number, y: number, k: number): V3 => [x + Math.sin((k / n) * Math.PI * 2) * r, y, z + Math.cos((k / n) * Math.PI * 2) * r];
  for (let k = 0; k < n; k++) {
    if (r1 > 0.001) m.quad(at(r0, y0, k), at(r0, y0, k + 1), at(r1, y1, k + 1), at(r1, y1, k), c, tint);
    else m.tri(at(r0, y0, k), at(r0, y0, k + 1), [x, y1, z], c, tint);
    if (cap && r1 > 0.001) m.tri(at(r1, y1, k), at(r1, y1, k + 1), [x, y1, z], c, tint);
  }
}

/** flat ring seen from above (r outside, q inside) */
export function ring(m: Mass, x: number, z: number, r: number, q: number, y: number, n: number, c: THREE.Color, up = true) {
  const at = (d: number, k: number): V3 => [x + Math.sin((k / n) * Math.PI * 2) * d, y, z + Math.cos((k / n) * Math.PI * 2) * d];
  for (let k = 0; k < n; k++) {
    if (up) m.quad(at(r, k), at(r, k + 1), at(q, k + 1), at(q, k), c);
    else m.quad(at(q, k), at(q, k + 1), at(r, k + 1), at(r, k), c);
  }
}

/** inside of a chimney or tower, seen from above */
export function bore(m: Mass, x: number, z: number, r0: number, r1: number, y0: number, y1: number, n: number, c: THREE.Color) {
  const at = (r: number, y: number, k: number): V3 => [x + Math.sin((k / n) * Math.PI * 2) * r, y, z + Math.cos((k / n) * Math.PI * 2) * r];
  for (let k = 0; k < n; k++) m.quad(at(r0, y0, k + 1), at(r0, y0, k), at(r1, y1, k), at(r1, y1, k + 1), c);
  ring(m, x, z, r0, 0.001, y0, n, BLACK);
}

/** straight bar of square section between two points */
export function bar(m: Mass, a: V3, b: V3, t: number, c: THREE.Color) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(t);
  const v = new THREE.Vector3().crossVectors(d, u);
  const at = (p: V3, i: number): V3 => {
    const s = i === 0 || i === 3 ? 1 : -1, q = i < 2 ? 1 : -1;
    return [p[0] + u.x * s + v.x * q, p[1] + u.y * s + v.y * q, p[2] + u.z * s + v.z * q];
  };
  for (let i = 0; i < 4; i++) m.quad(at(a, i), at(a, (i + 1) % 4), at(b, (i + 1) % 4), at(b, i), c);
}

export function ladder(m: Mass, x: number, z: number, y0: number, y1: number) {
  for (const s of [-0.22, 0.22]) m.box(x + s - 0.04, x + s + 0.04, y0, y1, z - 0.04, z + 0.04, STEEL);
  for (let y = y0 + 0.4; y < y1; y += 0.8) m.box(x - 0.2, x + 0.2, y, y + 0.06, z - 0.03, z + 0.03, STEEL);
}

/** Cylinder or cone between two points in any direction, with closed ends if wanted. */
export function rod(m: Mass, a: V3, b: V3, r0: number, r1: number, n: number, c: THREE.Color, caps?: THREE.Color) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
  const v = new THREE.Vector3().crossVectors(d, u);
  const at = (p: V3, r: number, k: number): V3 => {
    const w = (k / n) * Math.PI * 2, s = Math.cos(w) * r, t = Math.sin(w) * r;
    return [p[0] + u.x * s + v.x * t, p[1] + u.y * s + v.y * t, p[2] + u.z * s + v.z * t];
  };
  for (let k = 0; k < n; k++) {
    m.quad(at(a, r0, k), at(a, r0, k + 1), at(b, r1, k + 1), at(b, r1, k), c);
    if (!caps) continue;
    if (r1 > 0) m.tri(at(b, r1, k), at(b, r1, k + 1), b, caps, OWN);
    if (r0 > 0) m.tri(at(a, r0, k + 1), at(a, r0, k), a, caps, OWN);
  }
}
