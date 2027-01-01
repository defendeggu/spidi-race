// Spidi Kit | loft 1.0.0 | sha256 b8269c9127358358762b005284d3731e5d7f13deca48bcb48208d0fbda28745b | copy: change it in spidi-kit, or run "kit publish" afterwards
import * as THREE from 'three';

/** Building blocks of the aircraft: smooth fuselages and real wing profiles instead of boxes. */
export interface Station {
  z: number;
  /** half width, top and bottom */
  w: number;
  top: number;
  bottom: number;
  /** exponents of the upper and the lower half of the cross-section: 2 = ellipse, larger = boxier */
  n: number;
  nb: number;
  /** height of the widest place (0 bottom, 1 top) and width of the roof as a share of it */
  mid: number;
  roof: number;
}

/** Share of the usual number of steps in all curves: fewer in low graphics and for the many parked aircraft. */
let fine = 1;
const steps = (n: number, least: number) => Math.max(Math.min(n, least), Math.round(n * fine));
/** Set once by the game, before anything is built: 1 = all steps, 0.5 = half of them. */
export const setDetail = (share: number) => void (fine = share);
/** What is built inside gets at most half the steps. */
export function coarse<T>(build: () => T): T {
  const before = fine;
  fine = Math.min(fine, 0.5);
  try {
    return build();
  } finally {
    fine = before;
  }
}

type Shape = Partial<Pick<Station, 'n' | 'nb' | 'mid' | 'roof'>>;

/** Station of a fuselage; the shape of the section carries on from the default. */
export const S = (z: number, w: number, top: number, bottom: number, o: Shape = {}): Station => ({ z, w, top, bottom, n: 2.4, nb: o.n ?? 2.4, mid: 0.5, roof: 1, ...o });

const KEYS = ['w', 'top', 'bottom', 'n', 'nb', 'mid', 'roof'] as const;

/** Monotone curves through the stations: no waves, and two stations close together make an edge. */
export function smoothStations(st: Station[], per = 5): Station[] {
  const out: Station[] = [];
  const slope = (i: number, key: (typeof KEYS)[number]) => {
    if (i <= 0 || i >= st.length - 1) return null;
    const a = (st[i][key] - st[i - 1][key]) / (st[i].z - st[i - 1].z), b = (st[i + 1][key] - st[i][key]) / (st[i + 1].z - st[i].z);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  for (let i = 0; i < st.length - 1; i++) {
    const b = st[i], c = st[i + 1], h = c.z - b.z, n = h < 0.06 ? 1 : steps(per, 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, q = { z: b.z + h * t } as Station;
      for (const key of KEYS) {
        const line = c[key] - b[key], m1 = (slope(i, key) ?? line / h) * h, m2 = (slope(i + 1, key) ?? line / h) * h;
        q[key] = (2 * t3 - 3 * t2 + 1) * b[key] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * c[key] + (t3 - t2) * m2;
      }
      out.push(q);
    }
  }
  out.push(st[st.length - 1]);
  return out;
}

export function stationAt(st: Station[], z: number): Station {
  const i = Math.max(0, Math.min(st.length - 2, (st.findIndex((s) => s.z > z) + st.length) % st.length - 1)), a = st[i], b = st[i + 1], t = Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z)));
  const q = { z } as Station;
  for (const key of KEYS) q[key] = a[key] + (b[key] - a[key]) * t;
  return q;
}

/** Points of a cross-section, clockwise from the top. */
export function section(s: Station, n: number, k = 1) {
  const h = s.top - s.bottom, mid = s.bottom + h * s.mid, up = s.top - mid, low = mid - s.bottom;
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI, sx = Math.sin(a), cy = Math.cos(a), e = 2 / (cy > 0 ? s.n : s.nb), y = Math.abs(cy) ** e;
    const x = Math.sign(sx) * Math.abs(sx) ** e * s.w * (cy > 0 ? 1 - (1 - s.roof) * y : 1);
    return [x * k, mid + (cy > 0 ? y * up : -y * low) * k] as const;
  });
}

function strips(rings: number[][][], uvs: number[][][] | null) {
  const n = rings[0].length, idx: number[] = [];
  for (let r = 0; r + 1 < rings.length; r++)
    for (let i = 0; i + 1 < n; i++) {
      const a = r * n + i, b = a + n;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(rings.flat(2), 3));
  if (uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Turns the faces of a geometry round. */
function turned(g: THREE.BufferGeometry) {
  const idx = g.index!;
  for (let i = 0; i < idx.count; i += 3) {
    const k = idx.getX(i);
    idx.setX(i, idx.getX(i + 1));
    idx.setX(i + 1, k);
  }
  g.computeVertexNormals();
  return g;
}

/** Makes the normals of a closed ring meet at its seam (first and last point are the same place). */
function closeSeam(g: THREE.BufferGeometry, n: number) {
  const nor = g.attributes.normal as THREE.BufferAttribute, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let r = 0; r * n < nor.count; r++) {
    const a = r * n, b = a + n - 1;
    v.fromBufferAttribute(nor, a).add(w.fromBufferAttribute(nor, b)).normalize();
    nor.setXYZ(a, v.x, v.y, v.z);
    nor.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

/** Box around a fuselage as seen from the side; the texture covers exactly this. */
export function extent(st: Station[], round: [number, number]) {
  return { z0: st[0].z - round[0], z1: st[st.length - 1].z + round[1], lo: Math.min(...st.map((s) => s.bottom)), hi: Math.max(...st.map((s) => s.top)) };
}

/** Fuselage with rounded ends, faces outwards; the texture is projected from the side. */
export function fuselage(st: Station[], round: [number, number] = [0.12, 0.04], around = 36) {
  const n = steps(around, 12);
  const { z0, z1, lo, hi } = extent(st, round), rings: number[][][] = [], uvs: number[][][] = [];
  const ring = (s: Station, k: number, z: number) => {
    const p = section(s, n, k);
    rings.push(p.map(([x, y]) => [x, y, z]));
    uvs.push(p.map(([, y]) => [(z - z0) / (z1 - z0), (y - lo) / (hi - lo)]));
  };
  const cap = [0.001, 0.5, 0.8, 0.94];
  cap.forEach((k) => ring(st[0], k, st[0].z - round[0] * Math.sqrt(1 - k * k)));
  st.forEach((s) => ring(s, 1, s.z));
  const last = st[st.length - 1];
  [...cap].reverse().forEach((k) => ring(last, k, last.z + round[1] * Math.sqrt(1 - k * k)));
  return closeSeam(turned(strips(rings, uvs)), n + 1);
}

/** One rib of a wing: place along the span, leading edge, chord, thickness (share of the chord), height. */
export interface Rib {
  at: number;
  le: number;
  chord: number;
  thick: number;
  y: number;
}

/** Half thickness of a NACA four-digit profile at the share c of the chord. */
const naca = (c: number) => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
const camberLine = (c: number, m: number) => (c < 0.4 ? (m / 0.16) * (0.8 * c - c * c) : (m / 0.36) * (0.2 + 0.8 * c - c * c));

/** Share of the chord, fixed or different from rib to rib (straight hinge line on a tapered surface). */
export type Cut = number | ((r: Rib) => number);
const share = (c: Cut, r: Rib) => (typeof c === 'number' ? c : c(r));
/** The cut along a straight hinge line at z(at). */
export const hingeAt = (z: (at: number) => number): Cut => (r) => Math.max(0.03, Math.min(0.97, (z(r.at) - r.le) / r.chord));

/**
 * Lifting surface between the shares c0 and c1 of the chord (fixed part, or a control surface behind it).
 * Built along x with y up and z back. Upper and lower side are returned apart, so they can be painted differently.
 */
export function wing(ribs: Rib[], c0: Cut, c1: Cut, camber: number, uv: (x: number, z: number) => [number, number] = () => [0, 0]) {
  const n = steps(11, 5), front = c0 === 0, side = (s: 1 | -1) => {
    const rings = ribs.map((r) => Array.from({ length: n + 1 }, (_, i) => {
      // more points at the round leading edge
      const a = share(c0, r), t = i / n, c = a + (share(c1, r) - a) * (front ? t * t : t);
      return [r.at, r.y + (camberLine(c, camber) + s * naca(c) * r.thick) * r.chord, r.le + c * r.chord];
    }));
    return strips(rings, rings.map((ring) => ring.map(([x, , z]) => uv(x, z))));
  };
  const upper = side(1), lower = turned(side(-1));
  if (front) {
    const a = upper.attributes.normal as THREE.BufferAttribute, b = lower.attributes.normal as THREE.BufferAttribute, v = new THREE.Vector3(), w = new THREE.Vector3();
    for (let r = 0; r < ribs.length; r++) {
      const i = r * (n + 1);
      v.fromBufferAttribute(a, i).add(w.fromBufferAttribute(b, i)).normalize();
      a.setXYZ(i, v.x, v.y, v.z);
      b.setXYZ(i, v.x, v.y, v.z);
    }
  }
  // front wall of a control surface
  const wall = front ? null : strips([1, -1].map((s) => ribs.map((r) => {
    const c = share(c0, r);
    return [r.at, r.y + (camberLine(c, camber) + s * naca(c) * r.thick) * r.chord, r.le + c * r.chord];
  })), null);
  return { upper, lower, wall };
}

/** Closes the cut end of a wing part. */
export function endCap(r: Rib, c0: Cut, c1: Cut, camber: number) {
  const edge = wing([r, { ...r, at: r.at + 1e-4 }], c0, c1, camber), up = edge.upper.attributes.position, lo = edge.lower.attributes.position, n = up.count / 2, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) pos.push(up.getX(i), up.getY(i), up.getZ(i), lo.getX(i), lo.getY(i), lo.getZ(i));
  for (let i = 0; i + 1 < n; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Row of a plan view: distance from the middle, leading edge, trailing edge, thickness, height. */
export type Row = [x: number, le: number, te: number, thick?: number, y?: number];

/** Ribs of one half from the rows of a plan view; `round`: length over which the tip closes in a curve. */
export function planform(rows: Row[], o: { thick?: number; dihedral?: number; round?: number; y?: number } = {}): Rib[] {
  const thick = o.thick ?? 0.12, last = rows[rows.length - 1], b = last[0], round = o.round ?? Math.min(0.12, 0.3 * (last[2] - last[1]));
  const at = (x: number): Rib => {
    let i = Math.max(1, rows.findIndex((r) => r[0] >= x - 1e-9));
    if (rows[i][0] === rows[i - 1][0]) i++;
    const p = rows[i - 1], q = rows[i], t = (x - p[0]) / (q[0] - p[0]), mix = (k: number, d: number) => (p[k] ?? d) + ((q[k] ?? d) - (p[k] ?? d)) * t;
    const le = mix(1, 0), chord = mix(2, 0) - le, e = Math.max(0, (x - (b - round)) / round), k = Math.sqrt(Math.max(0, 1 - e * e)), plan = round > 0.3 ? Math.max(0.1, k) : 1 - 0.12 * (1 - k);
    return { at: x, le: le + chord * (1 - plan) * 0.42, chord: chord * plan, thick: Math.max(0.006, mix(3, thick) * (round > 0.3 ? Math.min(1, k * 1.25) : k)), y: mix(4, 0) + (o.y ?? 0) + x * (o.dihedral ?? 0) };
  };
  const xs = [...rows.map((r) => r[0]), ...Array.from({ length: 7 }, (_, i) => b - round + round * Math.sin((i / 6) * (Math.PI / 2)))].sort((p, q) => p - q);
  return xs.filter((x, i) => i === 0 || x - xs[i - 1] > 1e-3).map(at);
}

/** The same ribs on both sides, from tip to tip. */
export const both = (half: Rib[]): Rib[] => [...half.filter((r) => r.at > 0).reverse().map((r) => ({ ...r, at: -r.at })), ...half];
/** One half on the side s, in the order along x. */
export const onSide = (half: Rib[], s: number): Rib[] => (s > 0 ? half : half.map((r) => ({ ...r, at: -r.at })).reverse());

/** Interpolates ribs at x (for control surfaces that cover a part of the span). */
export function ribAt(ribs: Rib[], x: number): Rib {
  let i = ribs.findIndex((r) => r.at >= x);
  if (i < 1) i = i === 0 ? 1 : ribs.length - 1;
  const a = ribs[i - 1], b = ribs[i], t = (x - a.at) / (b.at - a.at), mix = (p: number, q: number) => p + (q - p) * t;
  return { at: x, le: mix(a.le, b.le), chord: mix(a.chord, b.chord), thick: mix(a.thick, b.thick), y: mix(a.y, b.y) };
}
/** The ribs between two places. */
export const between = (ribs: Rib[], from: number, to: number): Rib[] => [ribAt(ribs, from), ...ribs.filter((r) => r.at > from + 0.01 && r.at < to - 0.01), ribAt(ribs, to)];

/** Rod between two points; `flat` stretches its section along the flight direction (a fairing). */
export function rod(a: [number, number, number], b: [number, number, number], r: number, flat = 1, r2 = r) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p);
  // x across, z along the flight: build a frame so that the flat side always looks forward
  const y = d.clone().normalize(), z = new THREE.Vector3(0, 0, 1).addScaledVector(y, -y.z), x = new THREE.Vector3();
  if (z.lengthSq() < 1e-4) z.set(0, 1, 0).addScaledVector(y, -y.y);
  x.crossVectors(y, z.normalize());
  return new THREE.CylinderGeometry(r2, r, d.length(), 10).scale(1, 1, flat).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z)).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
}

/** Body of revolution along the flight direction from [radius, z] pairs. */
export const turnedBody = (pts: [number, number][], seg = 24) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, -z)).reverse(), steps(seg, 10)).rotateX(-Math.PI / 2);
