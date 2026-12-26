import * as THREE from 'three';
import { MANSARD, roofRise, wallHeight, wingTop, type BuildingPlan, type Canopy, type Wing } from '@spidi/shared';

/**
 * Low-poly houses, shops and towers built from their plans (shared/buildingPlans). Each building is one
 * geometry with vertex colours; `aTint` says which faces take the wall (1) or roof colour (2) of the instance.
 * Windows are real openings with a reveal, so nothing lies on top of anything else and nothing flickers.
 */

type V3 = [number, number, number];
const OWN = 0, WALL = 1, ROOF = 2;
type Tint = 0 | 1 | 2;

const linear = (hex: string) => new THREE.Color(hex);
const shades = Array.from({ length: 21 }, (_, i) => new THREE.Color().setScalar(0.5 + i * 0.03));
/** neutral shade 0.5 … 1.1 for tinted faces */
const shade = (v: number) => shades[Math.max(0, Math.min(20, Math.round((v - 0.5) / 0.03)))];
const PLAIN = shade(1.01), REVEAL = shade(0.8);
const C = {
  white: linear('#f1efe9'), dark: linear('#363b42'), plinth: linear('#8d8a84'), concrete: linear('#b9b6ae'), slab: linear('#d3d0c8'),
  gold: linear('#d8a83a'), wood: linear('#8a5c38'), woodDark: linear('#65432a'), door: linear('#6b3f26'), metal: linear('#8f979f'), brick: linear('#94523c'),
  skyTop: linear('#b4cddd'), skyLow: linear('#4b6274'), nightTop: linear('#86a4b8'), nightLow: linear('#33485a'), curtain: linear('#d9d6cc'), curtainLow: linear('#aeb0ad'),
  shopTop: linear('#9fb6c0'), shopLow: linear('#5c5648'), tar: linear('#6d6a66'), solar: linear('#1d2c4c'), solarTop: linear('#3a5484'), stone: linear('#c9c3b6'),
};

/** repeatable noise 0 … 1 */
const hash = (a: number, b = 0, c = 0) => {
  const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return h - Math.floor(h);
};

/** Collects flat faces with colours. */
class Mass {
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
interface Side {
  k: number;
  len: number;
  at: (u: number, y: number, out: number) => V3;
}
const FRONT = 0, BACK = 2;
function sides(w: Pick<Wing, 'x0' | 'x1' | 'z0' | 'z1'>): Side[] {
  const mk = (k: number, ox: number, oz: number, ux: number, uz: number, len: number): Side =>
    ({ k, len, at: (u, y, out) => [ox + ux * u - uz * out, y, oz + uz * u + ux * out] });
  return [
    mk(0, w.x0, w.z1, 1, 0, w.x1 - w.x0), mk(1, w.x1, w.z1, 0, -1, w.z1 - w.z0),
    mk(2, w.x1, w.z0, -1, 0, w.x1 - w.x0), mk(3, w.x0, w.z0, 0, 1, w.z1 - w.z0),
  ];
}

type OpeningKind = 'window' | 'door' | 'garage' | 'shop' | 'glass';
interface Opening {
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
const face = (m: Mass, s: Side, u0: number, u1: number, y0: number, y1: number, out: number, c: THREE.Color, tint: Tint = OWN, high = c) => {
  if (u1 - u0 > 1e-4 && y1 - y0 > 1e-4) m.quad(s.at(u0, y0, out), s.at(u1, y0, out), s.at(u1, y1, out), s.at(u0, y1, out), c, tint, high);
};

/** box standing out from a side (without a back) */
function plank(m: Mass, s: Side, u0: number, u1: number, y0: number, y1: number, n0: number, n1: number, c: THREE.Color, tint: Tint = OWN) {
  face(m, s, u0, u1, y0, y1, n1, c, tint);
  m.quad(s.at(u1, y0, n1), s.at(u1, y0, n0), s.at(u1, y1, n0), s.at(u1, y1, n1), c, tint);
  m.quad(s.at(u0, y0, n0), s.at(u0, y0, n1), s.at(u0, y1, n1), s.at(u0, y1, n0), c, tint);
  m.quad(s.at(u0, y1, n1), s.at(u1, y1, n1), s.at(u1, y1, n0), s.at(u0, y1, n0), c, tint);
  m.quad(s.at(u0, y0, n0), s.at(u1, y0, n0), s.at(u1, y0, n1), s.at(u0, y0, n1), c, tint);
}

/** frame, bars and panes in one plane, side by side */
function glazing(m: Mass, s: Side, u0: number, u1: number, y0: number, y1: number, cols: number, rows: number, out: number, frame: THREE.Color, kind: OpeningKind, seed: number, bar = 0.07) {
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
function wall(m: Mass, s: Side, y0: number, y1: number, list: Opening[], c: THREE.Color, tint: Tint, frame: THREE.Color, seed: number, deep = 0.16) {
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

const OVER = 0.42, THICK = 0.16;

function roof(m: Mass, w: Wing, y: number, seed: number) {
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
  slope(m, P(-l, e, v), P(l, e, v), P(l, r, 0), P(-l, r, 0), seed);
  slope(m, P(l, e, -v), P(-l, e, -v), P(-l, r, 0), P(l, r, 0), seed + 1);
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
    if (rise > 1.7 && look !== 'garage') {
      const s: Side = { k: -1, len: 1, at: (a, h, out) => P((L + out) * q, h, -a * q) };
      const h0 = y + rise * 0.22, h1 = h0 + Math.min(1.1, rise * 0.38);
      plank(m, s, -0.52, 0.52, h0 - 0.07, h1 + 0.07, 0, 0.05, trim);
      glazing(m, s, -0.45, 0.45, h0, h1, 2, 1, 0.08, trim, 'glass', seed);
    }
  }
}

// ------------------------------------------------------------------ family houses

/** foundations reach this far below the ground: no gap on the valley side of a slope (m) */
const DEEP = 3;
const HOUSE_LOOKS = new Set(['classic', 'plain', 'modern', 'chalet', 'garage', 'timber', 'church']);

/** Is the point inside another wing (then the wall needs no window there)? */
const covered = (plan: BuildingPlan, own: Wing, p: V3) =>
  plan.wings.some((w) => w !== own && p[0] > w.x0 - 0.1 && p[0] < w.x1 + 0.1 && p[2] > w.z0 - 0.1 && p[2] < w.z1 + 0.1 && p[1] - 1 < wingTop(w) && p[1] > (w.y0 ?? 0));

function houseWing(m: Mass, plan: BuildingPlan, w: Wing, seed: number) {
  const modern = w.look === 'modern', chalet = w.look === 'chalet', timber = w.look === 'timber', church = w.look === 'church', frame = modern ? C.dark : C.white;
  for (const s of sides(w)) {
    plank(m, s, -0.05, s.len + 0.05, -DEEP, 0.3, -0.05, 0.05, C.plinth);
    for (let f = 0; f < w.floors; f++) {
      const y0 = f === 0 ? 0.3 : w.ground + (f - 1) * w.floor, y1 = w.ground + f * w.floor, base = f === 0 ? 0 : y0;
      const list: Opening[] = [];
      const n = Math.max(1, Math.round(s.len / (s.k % 2 ? 3.7 : modern ? 3.4 : church ? 4.4 : 2.8))), step = s.len / n;
      if (w.look === 'garage' && s.k === FRONT) {
        const half = Math.min(s.len / 2 - 0.35, 2.5);
        list.push({ u0: s.len / 2 - half, u1: s.len / 2 + half, y0: 0.3, y1: 2.4, kind: 'garage', cols: 1, rows: 1 });
      } else for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * step;
        if (covered(plan, w, s.at(u, y0 + 1.5, 0.3))) continue;
        if (church) {
          // tall narrow windows, the portal in the tower
          const portal = f === 0 && s.k === FRONT && w.door !== undefined;
          if (portal && n % 2 === 0 && i !== n / 2) continue;
          const c = portal ? s.len / 2 : u;
          list.push(portal ? { u0: c - 1, u1: c + 1, y0: 0.3, y1: 3.6, kind: 'door', cols: 1, rows: 1 }
            : { u0: c - 0.55, u1: c + 0.55, y0: base + (f === 0 ? 3.2 : 1.6), y1: base + (f === 0 ? w.ground * 0.72 : w.floor - 1.2), kind: 'glass', cols: 2, rows: f === 0 ? 5 : 3, sill: true });
          continue;
        }
        const terrace = !timber && s.k === BACK && f === 0 && i === Math.floor(n / 2) && step > 2.4;
        const balcony = f === 1 && s.k === FRONT && plan.balcony && Math.abs(s.at(u, 0, 0)[0] - (plan.balcony[0] + plan.balcony[1]) / 2) <= step * 0.5;
        if (f === 0 && s.k === FRONT && w.door === i) list.push({ u0: u - 0.5, u1: u + 0.5, y0: 0.3, y1: 2.45, kind: 'door', cols: 1, rows: 1 });
        else if (terrace || balcony) list.push({ u0: u - 1.05, u1: u + 1.05, y0: base + 0.3, y1: base + 2.35, kind: 'glass', cols: 2, rows: 1 });
        else if (w.look === 'garage') list.push({ u0: u - 0.45, u1: u + 0.45, y0: 1.5, y1: 2.1, kind: 'glass', cols: 1, rows: 1, sill: true });
        else if (modern) {
          const tall = (i + f + s.k) % 2 === 0, hw = Math.min(step / 2 - 0.35, 1.25);
          list.push({ u0: u - hw, u1: u + hw, y0: base + (tall ? 0.45 : 1.05), y1: base + 2.35, kind: 'window', cols: 2, rows: 1 });
        } else list.push({ u0: u - 0.6, u1: u + 0.6, y0: base + 0.95, y1: base + 2.25, kind: 'window', cols: 2, rows: w.look === 'classic' || timber ? 2 : 1, sill: true, shutters: (w.look === 'classic' || chalet) && step > 2.45 });
      }
      const wooden = chalet && f > 0;
      wall(m, s, y0, y1, list, wooden ? C.wood : PLAIN, wooden ? OWN : WALL, frame, seed + f * 7 + s.k);
      if (timber && f > 0) {
        // half-timbering: beams at the floors, posts between the windows, braces in the outer bays
        plank(m, s, -0.07, s.len + 0.07, y0 - 0.1, y0 + 0.14, -0.07, 0.09, C.woodDark);
        plank(m, s, -0.07, s.len + 0.07, y1 - 0.2, y1 - 0.02, -0.07, 0.07, C.woodDark);
        for (let i = 0; i <= n; i++) {
          const u = Math.max(0.03, Math.min(s.len - 0.03, i * step));
          plank(m, s, u - 0.1, u + 0.1, y0 + 0.14, y1 - 0.2, 0, 0.07, C.woodDark);
        }
        const lo = y0 + 0.14, hi = y1 - 0.2, r = Math.min(0.55, step / 2 - 0.85);
        if (r > 0.2) for (const [u, q] of [[0.13, 1], [s.len - 0.13, -1]]) {
          const a = u + q * r, b = a + q * 0.17, c = u + q * 0.17;
          if (q > 0) m.quad(s.at(a, lo, 0.05), s.at(b, lo, 0.05), s.at(c, hi, 0.05), s.at(u, hi, 0.05), C.woodDark);
          else m.quad(s.at(b, lo, 0.05), s.at(a, lo, 0.05), s.at(u, hi, 0.05), s.at(c, hi, 0.05), C.woodDark);
        }
      }
      if (f === 0 && s.k === FRONT) for (const o of list) if (o.kind === 'door') {
        // steps and a small roof over the door
        plank(m, s, o.u0 - 0.35, o.u1 + 0.35, -DEEP, 0.28, 0.05, 1, C.concrete);
        plank(m, s, o.u0 - 0.35, o.u1 + 0.35, -DEEP, 0.14, 1, 1.35, C.concrete);
        if (!plan.canopies?.some((c) => c.z1 > w.z1 && s.at(o.u0, 0, 0)[0] > c.x0 - 1 && s.at(o.u1, 0, 0)[0] < c.x1 + 1)) {
          const a = s.at(o.u0 - 0.4, 2.62, 1.1), b = s.at(o.u1 + 0.4, 2.62, 1.1), c = s.at(o.u1 + 0.4, modern ? 2.72 : 3, 0), d = s.at(o.u0 - 0.4, modern ? 2.72 : 3, 0);
          if ((plan.balcony && !modern) || church) continue;
          m.quad(a, b, c, d, shade(0.95), ROOF);
          plank(m, s, o.u0 - 0.4, o.u1 + 0.4, 2.52, 2.62, 0, 1.1, frame);
        }
      }
    }
    // rainwater pipe at one corner
    if (s.k === FRONT && w.roof !== 'flat' && w.look !== 'garage' && !church) plank(m, s, s.len - 0.22, s.len - 0.12, 0.3, wallHeight(w) - 0.1, 0, 0.1, C.metal);
  }
  roof(m, w, wallHeight(w), seed);
}

/** Height of the front slope of a wing at z. */
function slopeAt(w: Wing, z: number) {
  const y = wallHeight(w), t = w.z1 - z;
  if (w.roof === 'mansard') return y + (t / MANSARD.inset) * MANSARD.rise;
  if (w.roof === 'flat' || w.roof === 'gableZ' || w.roof === 'shed') return y;
  return y + Math.min(t, (w.z1 - w.z0) / 2) * (w.pitch ?? 0.7);
}

function dormer(m: Mass, w: Wing, x: number, seed: number) {
  const mansard = w.roof === 'mansard', z1 = w.z1 - (mansard ? 0.15 : 0.75), hw = 0.78;
  const y0 = slopeAt(w, z1) - 0.1, y1 = y0 + 1.5, z0 = Math.max((w.z0 + w.z1) / 2, z1 - 1.7 / (w.pitch || 1));
  const s = sides({ x0: x - hw, x1: x + hw, z0, z1 });
  wall(m, s[0], y0, y1, [{ u0: 0.25, u1: hw * 2 - 0.25, y0: y0 + 0.3, y1: y1 - 0.15, kind: 'window', cols: 2, rows: 1 }], PLAIN, WALL, C.white, seed, 0.08);
  for (const k of [1, 3]) face(m, s[k], 0, s[k].len, y0, y1, 0, shade(0.9), WALL);
  roof(m, { x0: x - hw, x1: x + hw, z0, z1, floors: 1, ground: 1, floor: 1, roof: 'gableZ', pitch: 0.75, look: 'garage' }, y1, seed);
}

function canopy(m: Mass, c: Canopy, big: boolean) {
  const t = big ? 0.75 : 0.18, p = big ? 0.22 : 0.08;
  m.box(c.x0, c.x1, c.y, c.y + t, c.z0, c.z1, big ? C.white : C.woodDark, OWN, true);
  if (!big) m.box(c.x0 - 0.04, c.x1 + 0.04, c.y + t, c.y + t + 0.06, c.z0, c.z1 + 0.04, shade(0.95), ROOF);
  for (const [x, z] of c.posts) m.box(x - p, x + p, -DEEP, c.y, z - p, z + p, big ? C.concrete : C.wood);
}

function railing(m: Mass, x0: number, x1: number, y: number, z0: number, z1: number, glass: boolean) {
  const rim = sides({ x0, x1, z0, z1 }).filter((s) => s.k !== BACK);
  for (const s of rim) {
    if (glass) {
      plank(m, s, 0, s.len, y, y + 0.85, -0.05, 0, C.skyTop);
      plank(m, s, 0, s.len, y + 0.85, y + 0.93, -0.07, 0.02, C.dark);
      continue;
    }
    plank(m, s, 0, s.len, y + 0.88, y + 1, -0.1, 0.02, C.woodDark);
    const n = Math.max(2, Math.round(s.len / 0.42));
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * s.len;
      plank(m, s, u - 0.12, u + 0.12, y, y + 0.88, -0.05, -0.01, C.wood);
    }
  }
}

function buildHouse(m: Mass, plan: BuildingPlan, seed: number) {
  plan.wings.forEach((w, i) => houseWing(m, plan, w, seed + i * 31));
  const main = plan.wings[0];
  if (main.look === 'church') {
    // golden cross on the spire
    const t = plan.wings[1], x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, y = wingTop(t) - 0.2;
    m.box(x - 0.13, x + 0.13, y, y + 3.2, z - 0.13, z + 0.13, C.gold);
    m.box(x - 0.95, x + 0.95, y + 1.9, y + 2.16, z - 0.12, z + 0.12, C.gold, OWN, true);
  }
  plan.dormers?.forEach((x, i) => dormer(m, main, x, seed + i));
  for (const c of plan.canopies ?? []) canopy(m, c, false);
  if (plan.chimney) {
    const [x, z] = plan.chimney, top = wingTop(main) + 0.55;
    m.box(x - 0.32, x + 0.32, wallHeight(main), top, z - 0.32, z + 0.32, C.brick);
    m.box(x - 0.4, x + 0.4, top, top + 0.12, z - 0.4, z + 0.4, C.concrete, OWN, true);
    m.box(x - 0.14, x + 0.14, top + 0.12, top + 0.4, z - 0.14, z + 0.14, C.dark);
  }
  if (plan.balcony) {
    const [x0, x1] = plan.balcony, y = main.ground, deep = main.look === 'chalet' ? 1 : 1.25;
    m.box(x0, x1, y - 0.02, y + 0.18, main.z1 + 0.001, main.z1 + deep, main.look === 'chalet' ? C.woodDark : C.slab, OWN, true);
    railing(m, x0, x1, y + 0.18, main.z1, main.z1 + deep, main.look === 'modern');
  }
  if (plan.solar) {
    // panels lying a little above the front slope
    const [x0, x1] = plan.solar, n = Math.max(2, Math.round((x1 - x0) / 1.1)), half = (main.z1 - main.z0) / 2, p = main.pitch ?? 0.6;
    const at = (x: number, t: number): V3 => [x, wallHeight(main) + THICK + 0.17 + t * half * p, main.z1 - t * half];
    const cell = (x1 - x0) / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const a = x0 + i * cell + 0.03, b = a + cell - 0.06, t0 = 0.14 + j * 0.36, t1 = t0 + 0.34;
      m.quad(at(a, t0), at(b, t0), at(b, t1), at(a, t1), C.solar, OWN, C.solarTop);
    }
    const lo = at(x0, 0.13), hi = at(x0, 0.85), drop = 0.2;
    m.quad([x0, lo[1] - drop, lo[2]], [x1, lo[1] - drop, lo[2]], [x1, lo[1], lo[2]], lo, C.metal);
    m.quad([x0, hi[1] - drop, hi[2]], [x0, lo[1] - drop, lo[2]], lo, hi, C.metal);
    m.quad([x1, lo[1] - drop, lo[2]], [x1, hi[1] - drop, hi[2]], [x1, hi[1], hi[2]], [x1, lo[1], lo[2]], C.metal);
  }
}

// ------------------------------------------------------------------ shops, offices, towers

/** ground floor with shop windows, sign band and striped awnings */
function shopFloor(m: Mass, s: Side, h: number, seed: number, awnings: boolean) {
  const n = Math.max(1, Math.round(s.len / 4.2)), step = s.len / n, list: Opening[] = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * step, door = i === Math.floor(n / 2);
    list.push({ u0: u - step / 2 + 0.4, u1: u + step / 2 - 0.4, y0: door ? 0.12 : 0.55, y1: h - 1.05, kind: 'shop', cols: door ? 2 : 3, rows: 1 });
  }
  wall(m, s, 0, h - 0.25, list, shade(0.86), WALL, C.dark, seed, 0.3);
  plank(m, s, 0.3, s.len - 0.3, h - 0.9, h - 0.35, 0, 0.14, shade(0.9), ROOF);
  plank(m, s, -0.12, s.len + 0.12, h - 0.25, h, -0.1, 0.18, C.slab);
  if (awnings) for (const o of list) {
    const k = Math.round((o.u1 - o.u0) / 0.55), w = (o.u1 - o.u0) / k, top = h - 0.95, low = top - 0.6;
    for (let i = 0; i < k; i++) {
      const a = o.u0 + i * w, c = i % 2 ? C.white : PLAIN, t: Tint = i % 2 ? OWN : ROOF;
      m.quad(s.at(a, low, 1.35), s.at(a + w, low, 1.35), s.at(a + w, top, 0.02), s.at(a, top, 0.02), c, t);
      m.quad(s.at(a, low - 0.22, 1.35), s.at(a + w, low - 0.22, 1.35), s.at(a + w, low, 1.35), s.at(a, low, 1.35), c, t);
      m.quad(s.at(a + w, low, 1.33), s.at(a, low, 1.33), s.at(a, top - 0.03, 0.02), s.at(a + w, top - 0.03, 0.02), shade(0.7), t);
    }
  }
}

/** technical boxes on a flat roof, away from the edge */
function roofPlant(m: Mass, w: Wing, y: number, seed: number) {
  const a = w.x1 - w.x0, b = w.z1 - w.z0;
  if (a < 7 || b < 7) return;
  const x = w.x0 + a * (0.3 + 0.1 * hash(seed)), z = w.z0 + b * 0.3;
  m.box(x - 1.5, x + 1.5, y, y + 2.4, z - 1.3, z + 1.3, shade(0.92), WALL);
  m.box(x - 1.65, x + 1.65, y + 2.4, y + 2.6, z - 1.45, z + 1.45, C.slab, OWN, true);
  for (let i = 0; i < 2 + Math.floor(a / 14); i++) {
    const px = w.x0 + a * 0.55 + i * 2.1;
    if (px + 0.8 > w.x1 - 1) break;
    m.box(px - 0.75, px + 0.75, y, y + 1, z - 0.6, z + 0.6, C.metal);
    m.box(px - 0.5, px + 0.5, y + 1, y + 1.12, z - 0.4, z + 0.4, C.dark);
  }
}

function blockWing(m: Mass, w: Wing, seed: number, last: boolean) {
  const base = w.y0 ?? 0, look = w.look, ground = base === 0, top = base + wallHeight(w);
  for (const s of sides(w)) {
    if (ground) {
      if (look === 'skyline') face(m, s, 0, s.len, 0, w.ground, 0, C.shopLow, OWN, C.shopTop);
      else shopFloor(m, s, w.ground, seed + s.k, (look === 'shop' || look === 'brick') && s.k === FRONT);
    }
    for (let f = ground ? 1 : 0; f < w.floors; f++) {
      const y0 = base + (ground ? w.ground + (f - 1) * w.floor : f * w.floor), y1 = y0 + w.floor;
      if (look === 'glass' || look === 'skyline') {
        // curtain wall: a dark strip per storey and panes of slightly different brightness
        const n = look === 'skyline' ? 3 : Math.max(2, Math.round(s.len / 2.6)), step = s.len / n, b = look === 'skyline' ? 1.3 : 0.75;
        face(m, s, 0, s.len, y0, y0 + b, 0, shade(0.9), WALL);
        for (let i = 0; i < n; i++) {
          const v = hash(seed + s.k * 5, f, i), h = (y0 - base) / (top - base);
          const c = C.skyLow.clone().lerp(C.skyTop, 0.15 + 0.35 * h + 0.25 * v);
          face(m, s, i * step, (i + 1) * step, y0 + b, y1, 0, c, OWN, c.clone().multiplyScalar(1.25));
        }
        continue;
      }
      const cell = look === 'shop' || look === 'brick' ? (s.k === FRONT ? 2.7 : 3.4) : look === 'stone' ? 2.4 : look === 'clinic' ? 3.2 : 4;
      const n = Math.max(1, Math.round(s.len / cell)), step = s.len / n, list: Opening[] = [];
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * step;
        const [hw, lo, hi, cols, rows] = look === 'shop' || look === 'brick' ? [0.65, 0.85, 2.55, s.k === FRONT ? 2 : 1, 1] : look === 'loft' ? [step / 2 - 0.4, 0.6, w.floor - 0.4, 3, 2]
          : look === 'ribbon' ? [step / 2 - 0.08, 1, w.floor - 0.55, 2, 1] : look === 'clinic' ? [step / 2 - 0.45, 0.95, w.floor - 0.6, 2, 1] : [step / 2 - 0.45, 0.6, w.floor - 0.45, 1, 1];
        list.push({ u0: u - hw, u1: u + hw, y0: y0 + lo, y1: y0 + hi, kind: look === 'shop' || look === 'brick' ? 'window' : 'glass', cols, rows, sill: (look === 'shop' || look === 'brick') && s.k === FRONT });
      }
      wall(m, s, y0, y1, list, PLAIN, WALL, look === 'shop' || look === 'clinic' ? C.white : C.dark, seed + f * 13 + s.k, y0 > 18 ? 0 : look === 'stone' ? 0.3 : 0.18);
      // light lintels in the brickwork
      if (look === 'brick' && s.k === FRONT) for (const o of list) plank(m, s, o.u0 - 0.18, o.u1 + 0.18, o.y1, o.y1 + 0.24, 0, 0.07, C.stone);
      if (look === 'clinic') plank(m, s, -0.06, s.len + 0.06, y0 - 0.12, y0 + 0.12, -0.06, 0.08, C.white);
    }
    if (look === 'glass') {
      const n = Math.max(2, Math.round(s.len / 5.2));
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * s.len;
        plank(m, s, Math.max(0, u - 0.12), Math.min(s.len, u + 0.12), base + (ground ? w.ground : 0), top, 0, 0.22, C.white);
      }
    }
    // cornice
    if (look !== 'glass' && look !== 'skyline') plank(m, s, -0.2, s.len + 0.2, top - 0.35, top - 0.05, -0.2, 0.25, C.slab);
  }
  roof(m, w, top, seed);
  if (last && look !== 'skyline' && look !== 'clinic') roofPlant(m, w, top, seed);
}

function buildBlock(m: Mass, plan: BuildingPlan, seed: number) {
  plan.wings.forEach((w, i) => blockWing(m, w, seed + i * 17, i === plan.wings.length - 1));
  for (const c of plan.canopies ?? []) canopy(m, c, true);
  const top = plan.wings[plan.wings.length - 1];
  if (plan.name.startsWith('building-skyscraper')) {
    // aerial with a red lamp
    const x = (top.x0 + top.x1) / 2, z = (top.z0 + top.z1) / 2, y = wingTop(top);
    m.box(x - 0.14, x + 0.14, y, y + 7, z - 0.14, z + 0.14, C.metal);
    m.box(x - 0.25, x + 0.25, y + 7, y + 7.5, z - 0.25, z + 0.25, C.brick);
  }
}

// ------------------------------------------------------------------ geometry and material

/** Geometry of a building in model units (metres / plan.unit). */
export function ownBuilding(plan: BuildingPlan) {
  const m = new Mass(), seed = [...plan.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7);
  if (HOUSE_LOOKS.has(plan.wings[0].look)) buildHouse(m, plan, seed);
  else buildBlock(m, plan, seed);
  return m.geometry(1 / plan.unit);
}

let material: THREE.MeshLambertMaterial | null = null;
/** Vertex colours, multiplied by the wall / roof colour of the instance where the face asks for it. */
export function ownMaterial() {
  if (material) return material;
  material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.userData.keep = true;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTint;\nattribute vec3 iWall;\nattribute vec3 iRoof;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= aTint > 1.5 ? iRoof : aTint > 0.5 ? iWall : vec3( 1.0 );');
  };
  material.customProgramCacheKey = () => 'own-building';
  return material;
}
