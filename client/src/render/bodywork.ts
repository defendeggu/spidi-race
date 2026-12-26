import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Building kit for our own vehicles: smooth body shells made of cross-sections with real wheel openings,
 * windows and trim that follow the surface, wheels, and merging of all parts into one mesh per material.
 * Metres; +Z is forward, +X the left-hand side.
 */

export type P3 = [number, number, number];
type Curve = [number, number][];

/** Piecewise curve through (at, value) points; `smooth` rounds the corners, otherwise straight lines. */
export function curve(points: Curve, smooth = true) {
  return (at: number) => {
    if (at <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [x1, y1] = points[i];
      if (at > x1) continue;
      const [x0, y0] = points[i - 1], t = (at - x0) / (x1 - x0 || 1);
      if (!smooth) return y0 + (y1 - y0) * t;
      // monotone cubic: no overshoot between the points
      const slope = (k: number) => {
        if (k <= 0 || k >= points.length - 1) return 0;
        const a = (points[k][1] - points[k - 1][1]) / (points[k][0] - points[k - 1][0] || 1);
        const b = (points[k + 1][1] - points[k][1]) / (points[k + 1][0] - points[k][0] || 1);
        return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
      };
      const h = x1 - x0;
      const first = i === 1 ? (y1 - y0) / h : slope(i - 1), last = i === points.length - 1 ? (y1 - y0) / h : slope(i);
      const t2 = t * t, t3 = t2 * t;
      return y0 * (2 * t3 - 3 * t2 + 1) + first * h * (t3 - 2 * t2 + t) + y1 * (3 * t2 - 2 * t3) + last * h * (t3 - t2);
    }
    return points[points.length - 1][1];
  };
}

export interface ShellSpec {
  rear: number;
  front: number;
  /** lower edge without the wheel openings */
  sill: (z: number) => number;
  /** top line at the edge of the roof / bonnet */
  top: (z: number) => number;
  /** half width at a height */
  half: (z: number, y: number) => number;
  /** radius of the edge between side and top */
  edge: (z: number) => number;
  /** how much the middle of the top is higher than its edges */
  crown?: number;
  arches?: { z: number; y: number; r: number }[];
  /** no top surface (loading bed) */
  open?: boolean;
  /** z values where the top line has a corner */
  corners?: number[];
  /**
   * light version for the many cars in the streets: heights with a row of points on the side (the waist line …),
   * few points everywhere else; the corners of the top line have to be in `corners`
   */
  levels?: number[];
  /** moves the finished points (curved nose, raked tail) */
  bend?: (p: THREE.Vector3) => void;
}

const SIDE_ROWS = 12;
/** points of the rounded edge and the top, across the front, along the car (m) and around a wheel */
const FINE = { edge: 5, top: 7, cap: 10, step: 0.09, arch: 20 }, LIGHT = { edge: 2, top: 2, cap: 4, step: 0.7, arch: 8 };

const same = (a: THREE.Vector3, b: THREE.Vector3) => a.distanceToSquared(b) < 1e-10;

/** A body shell: side, rounded edge and top in one smooth surface, closed at the front and the rear. */
export class Shell {
  private n: typeof FINE;

  constructor(private s: ShellSpec) {
    this.n = s.levels ? LIGHT : FINE;
  }

  /** lower edge including the wheel openings */
  low(z: number) {
    let y = this.s.sill(z);
    for (const a of this.s.arches ?? []) {
      const d = a.r * a.r - (z - a.z) ** 2;
      if (d > 0) y = Math.max(y, a.y + Math.sqrt(d));
    }
    return y;
  }

  /** point on the side at (z, y), `out` metres in front of the surface */
  side(side: number, z: number, y: number, out = 0) {
    return this.bent(side * (this.width(z, y) + out), y, z);
  }

  /** point on the top at (x, z), `out` metres above it */
  over(x: number, z: number, out = 0) {
    const { edge, top, crown = 0 } = this.s, r = edge(z), w = Math.max(0.01, this.s.half(z, top(z) - r) - r);
    return this.bent(x, top(z) + crown * (1 - Math.min(1, (x / w) ** 2)) + out, z);
  }

  /** point on the front / rear face at (x, y), `out` metres in front of it */
  nose(x: number, y: number, out = 0) {
    return this.bent(x, y, this.s.front).add(new THREE.Vector3(0, 0, out));
  }

  tail(x: number, y: number, out = 0) {
    return this.bent(x, y, this.s.rear).add(new THREE.Vector3(0, 0, -out));
  }

  private bent(x: number, y: number, z: number) {
    const p = new THREE.Vector3(x, y, z);
    this.s.bend?.(p);
    return p;
  }

  private width(z: number, y: number) {
    const { top, edge, half } = this.s, r = edge(z), over = y - (top(z) - r);
    return over <= 0 ? half(z, y) : half(z, top(z) - r) - r + Math.sqrt(Math.max(0, r * r - over * over));
  }

  /** half cross-section from the lower edge over the side to the middle of the top */
  private section(z: number) {
    const { top, edge, half, open, crown = 0 } = this.s;
    const r = edge(z), y1 = top(z) - r, y0 = Math.min(this.low(z), y1 - 0.001), pts: THREE.Vector3[] = [];
    const ys = this.s.levels
      ? [y0, ...this.s.levels.map((y) => Math.min(y1, Math.max(y0, y))), y1]
      : Array.from({ length: SIDE_ROWS + 1 }, (_, i) => y0 + ((y1 - y0) * i) / SIDE_ROWS);
    for (const y of ys) {
      pts.push(new THREE.Vector3(half(z, y), y, z));
    }
    const w = half(z, y1) - r;
    for (let i = 1; i <= this.n.edge; i++) {
      const a = (i / this.n.edge) * (Math.PI / 2);
      pts.push(new THREE.Vector3(w + r * Math.cos(a), y1 + r * Math.sin(a), z));
    }
    if (!open) for (let i = 1; i <= this.n.top; i++) {
      const x = w * (1 - i / this.n.top);
      pts.push(new THREE.Vector3(x, top(z) + crown * (1 - (x / w) ** 2), z));
    }
    return pts;
  }

  private stations() {
    const { rear, front, arches = [], corners = [] } = this.s, zs = new Set<number>([rear, front, ...corners]);
    const n = Math.ceil((front - rear) / this.n.step);
    for (let i = 1; i < n; i++) zs.add(rear + ((front - rear) * i) / n);
    for (const a of arches) {
      for (let i = 0; i <= this.n.arch; i++) zs.add(a.z - a.r * Math.cos((i / this.n.arch) * Math.PI));
    }
    return [...zs].filter((z) => z >= rear && z <= front).sort((a, b) => a - b).filter((z, i, l) => i === 0 || z - l[i - 1] > 0.004);
  }

  geometry(crease = 0.6) {
    const cap = this.n.cap, rings = this.stations().map((z) => this.section(z)), tris: number[] = [];
    const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
      // rows that lie on each other (light version) give no triangle
      if (!same(a, b) && !same(b, c) && !same(a, c)) for (const p of [a, b, c]) tris.push(p.x, p.y, p.z);
      if (!same(a, c) && !same(c, d) && !same(a, d)) for (const p of [a, c, d]) tris.push(p.x, p.y, p.z);
    };
    const mirror = (p: THREE.Vector3) => new THREE.Vector3(-p.x, p.y, p.z);
    for (let i = 1; i < rings.length; i++) for (let k = 1; k < rings[i].length; k++) {
      const a = rings[i - 1][k - 1], b = rings[i - 1][k], c = rings[i][k], d = rings[i][k - 1];
      quad(a, b, c, d);
      quad(mirror(d), mirror(c), mirror(b), mirror(a));
    }
    // front and rear: a grid between the left and the right half, so they can be curved too
    if (!this.s.open) for (const [ring, out] of [[rings[0], -1], [rings[rings.length - 1], 1]] as const) {
      const at = (k: number, i: number) => ring[k].clone().setX(ring[k].x * (1 - (2 * i) / cap));
      for (let k = 1; k < ring.length; k++) for (let i = 0; i < cap; i++) {
        const a = at(k - 1, i), b = at(k, i), c = at(k, i + 1), d = at(k - 1, i + 1);
        if (out > 0) quad(a, b, c, d);
        else quad(d, c, b, a);
      }
    }
    const g = new THREE.BufferGeometry(), p = new THREE.Vector3();
    if (this.s.bend) for (let i = 0; i < tris.length; i += 3) {
      this.s.bend(p.set(tris[i], tris[i + 1], tris[i + 2]));
      tris[i] = p.x;
      tris[i + 1] = p.y;
      tris[i + 2] = p.z;
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
    return toCreasedNormals(g, crease);
  }
}

/** Rounds the corners of a convex polygon. */
export function rounded(poly: Curve, r: number): Curve {
  const out: Curve = [];
  poly.forEach((p, i) => {
    const a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ra = Math.min(r, la / 2) / la, rb = Math.min(r, lb / 2) / lb;
    const s = [p[0] + (a[0] - p[0]) * ra, p[1] + (a[1] - p[1]) * ra], e = [p[0] + (b[0] - p[0]) * rb, p[1] + (b[1] - p[1]) * rb];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5, u = 1 - t;
      out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]);
    }
  });
  return out;
}

/** A convex polygon in surface coordinates (u, v), laid onto the surface `at` in fine strips. */
export function patch(poly: Curve, at: (u: number, v: number) => THREE.Vector3, rows = 14, cols = 8) {
  const vs = poly.map((p) => p[1]), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const range = (v: number) => {
    let lo = Infinity, hi = -Infinity;
    poly.forEach(([u0, a], i) => {
      const [u1, b] = poly[(i + 1) % poly.length];
      if ((v < a && v < b) || (v > a && v > b)) return;
      for (const u of a === b ? [u0, u1] : [u0 + ((u1 - u0) * (v - a)) / (b - a)]) {
        lo = Math.min(lo, u);
        hi = Math.max(hi, u);
      }
    });
    return [lo, hi];
  };
  const pos: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const v = v0 + (v1 - v0) * (0.5 - 0.5 * Math.cos((r / rows) * Math.PI)), [lo, hi] = range(Math.min(v1 - 1e-6, Math.max(v0 + 1e-6, v)));
    for (let c = 0; c <= cols; c++) pos.push(...at(lo + ((hi - lo) * c) / cols, v).toArray());
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1;
    idx.push(a, b, d, b, d + 1, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Adds named parts to a group; all parts of one material end up in one mesh (see `merge`). */
export class Parts {
  constructor(readonly group: THREE.Object3D) {}

  /** the same tools for another group (a wheel, the lifted shell) */
  on(group: THREE.Object3D) {
    return new Parts(group);
  }

  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    this.group.add(m);
    return m;
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, r = 0.02) {
    return this.mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat, x, y, z);
  }

  /** box on both sides of the car */
  pair(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, r = 0.02) {
    for (const s of [-1, 1]) this.box(w, h, d, s * x, y, z, mat, r);
  }

  /** round part along an axis */
  disc(r: number, depth: number, x: number, y: number, z: number, mat: THREE.Material, axis: 'x' | 'y' | 'z' = 'z', r2 = r) {
    const g = new THREE.CylinderGeometry(r2, r, depth, 24);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    return this.mesh(g, mat, x, y, z);
  }

  tube(points: (P3 | THREE.Vector3)[], r: number, mat: THREE.Material, tension = 0.15, sides = 8) {
    const c = new THREE.CatmullRomCurve3(points.map((p) => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(...p))), false, 'catmullrom', tension);
    return this.mesh(new THREE.TubeGeometry(c, points.length * 5, r, sides, false), mat);
  }

  /** window, seam or trim on the side of a shell: polygon of (z, y) on both sides (or only one) */
  onSide(shell: Shell, poly: Curve, mat: THREE.Material, out = 0.006, sides = [-1, 1], rows = 14, cols = 8) {
    for (const s of sides) {
      const g = patch(poly, (z, y) => shell.side(s, z, y, out), rows, cols);
      this.mesh(s > 0 ? flipped(g) : g, mat);
    }
  }

  /** trim on the top of a shell: polygon of (x, z) */
  onTop(shell: Shell, poly: Curve, mat: THREE.Material, out = 0.006, rows = 14, cols = 12) {
    return this.mesh(flipped(patch(poly, (x, z) => shell.over(x, z, out), rows, cols)), mat);
  }

  /** trim on the front face: polygon of (x, y) */
  onNose(shell: Shell, poly: Curve, mat: THREE.Material, out = 0.006, rows = 10, cols = 12) {
    return this.mesh(patch(poly, (x, y) => shell.nose(x, y, out), rows, cols), mat);
  }

  /** the same on both halves of the front (polygon for the left half, x > 0) */
  noseP(shell: Shell, poly: Curve, mat: THREE.Material, out = 0.006) {
    this.onNose(shell, poly, mat, out);
    this.onNose(shell, poly.map(([x, y]) => [-x, y]), mat, out);
  }

  /** trim on the rear face: polygon of (x, y) */
  onTail(shell: Shell, poly: Curve, mat: THREE.Material, out = 0.006, rows = 10, cols = 12) {
    return this.mesh(flipped(patch(poly, (x, y) => shell.tail(x, y, out), rows, cols)), mat);
  }

  tailP(shell: Shell, poly: Curve, mat: THREE.Material, out = 0.006) {
    this.onTail(shell, poly, mat, out);
    this.onTail(shell, poly.map(([x, y]) => [-x, y]), mat, out);
  }

  /** thin line on the side of a shell */
  seam(shell: Shell, line: Curve, mat: THREE.Material, r = 0.004, sides = [-1, 1]) {
    for (const s of sides) this.tube(line.map(([z, y]) => shell.side(s, z, y, 0.001)), r, mat, 0.1, 4);
  }

  /** wheel arch lip or wide flare: a band around the wheel opening, `out` metres in front of the body */
  arch(shell: Shell, a: { z: number; y: number; r: number }, width: number, out: number, mat: THREE.Material, from = 0, to = Math.PI) {
    for (const s of [-1, 1]) {
      const pos: number[] = [], idx: number[] = [], n = 28;
      for (let i = 0; i <= n; i++) {
        const t = from + ((to - from) * i) / n, c = Math.cos(t), q = Math.sin(t);
        // inner edge deep in the wheel house, outer lip, outer edge on the body
        for (const [r, o] of [[a.r - 0.012, -0.12], [a.r - 0.012, out], [a.r + width * 0.75, out], [a.r + width, -0.004]]) {
          const p = shell.side(s, a.z + c * r, a.y + q * r, o);
          pos.push(p.x, p.y, p.z);
        }
      }
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
        const p = i * 4 + k;
        if (s > 0) idx.push(p, p + 1, p + 4, p + 1, p + 5, p + 4);
        else idx.push(p, p + 4, p + 1, p + 1, p + 4, p + 5);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      this.mesh(toCreasedNormals(g, 0.7), mat);
    }
  }
}

function flipped(g: THREE.BufferGeometry) {
  const idx = Array.from(g.index!.array);
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Joins all meshes below `root` that share a material: a car needs a dozen draw calls instead of hundreds. */
export function mergeParts(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(), byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const old: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    old.push(o);
    const g: THREE.BufferGeometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
    const list = byMat.get(o.material);
    if (list) list.push(g);
    else byMat.set(o.material, [g]);
  });
  for (const m of old) m.geometry.dispose();
  root.clear();
  for (const [mat, list] of byMat) {
    root.add(new THREE.Mesh(mergeGeometries(list)!, mat));
    for (const g of list) g.dispose();
  }
}

export interface WheelSpec {
  r: number;
  width: number;
  rim: number;
  tyre: THREE.Material;
  /** face of the rim, dark parts behind it, nuts and centre cap */
  face: THREE.Material;
  dark: THREE.Material;
  nut: THREE.Material;
  style: 'steel' | 'alloy' | 'offroad' | 'sport';
  /** rubber blocks on the tread */
  lugs?: number;
}

/** A wheel turning about the x axis, its outside towards `side` (+1 / -1). */
export function buildWheel(p: Parts, w: WheelSpec, side: number) {
  const h = w.width / 2, lug = w.lugs ? 0.016 : 0;
  // tyre: rounded shoulders, side wall drawn in towards the rim
  const R = w.r - lug, prof: Curve = [[w.rim, -h * 0.78], [w.rim + 0.02, -h * 0.94], [(R + w.rim) / 2, -h], [R - 0.035, -h * 0.93], [R - 0.008, -h * 0.78], [R, -h * 0.5], [R, h * 0.5], [R - 0.008, h * 0.78], [R - 0.035, h * 0.93], [(R + w.rim) / 2, h], [w.rim + 0.02, h * 0.94], [w.rim, h * 0.78]];
  p.mesh(new THREE.LatheGeometry(prof.map(([r, x]) => new THREE.Vector2(r, x)), 40).rotateZ(-Math.PI / 2), w.tyre);
  if (w.lugs) for (let i = 0; i < w.lugs; i++) {
    const a = (i / w.lugs) * Math.PI * 2;
    for (const [x, turn, len] of [[-0.68, 0.0, 0.5], [0.68, 0.5, 0.5], [0, 0.25, 0.62]]) {
      const b = a + (turn / w.lugs) * Math.PI * 2;
      const m = p.mesh(new THREE.BoxGeometry(h * len, 0.034, ((Math.PI * 2 * w.r) / w.lugs) * 0.56), w.tyre, x * h, Math.cos(b) * (w.r - 0.016), Math.sin(b) * (w.r - 0.016));
      m.rotation.x = b;
    }
  }
  const o = side * h, ring = (r: number, t: number, x: number, m: THREE.Material) => p.mesh(new THREE.TorusGeometry(r, t, 8, 36).rotateY(Math.PI / 2), m, x, 0, 0);
  p.disc(w.rim, w.width * 0.7, 0, 0, 0, w.dark, 'x');
  ring(w.rim - 0.004, 0.012, o * 0.82, w.face);
  const spokes = (n: number, wide: number, pairs = 0, narrow = wide * 0.7) => {
    for (let i = 0; i < n; i++) for (const d of pairs ? [-pairs, pairs] : [0]) {
      const a = (i / n) * Math.PI * 2 + d, len = w.rim - 0.04;
      const s = new THREE.Shape([new THREE.Vector2(-narrow / 2, 0.03), new THREE.Vector2(narrow / 2, 0.03), new THREE.Vector2(wide / 2, len + 0.03), new THREE.Vector2(-wide / 2, len + 0.03)]);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.005, bevelSegments: 1 }).rotateY((side * Math.PI) / 2);
      const m = p.mesh(g, w.face, o * 0.8 - side * 0.012, 0, 0);
      m.rotation.x = a;
    }
  };
  if (w.style === 'steel') {
    // pressed steel wheel: dished disc with round holes near the rim
    p.disc(w.rim * 0.94, 0.03, o * 0.62, 0, 0, w.face, 'x');
    ring(w.rim * 0.6, 0.02, o * 0.72, w.face);
    for (let i = 0; i < 12; i++) p.disc(0.017, 0.012, o * 0.62 + side * 0.014, Math.cos((i * Math.PI) / 6) * w.rim * 0.8, Math.sin((i * Math.PI) / 6) * w.rim * 0.8, w.tyre, 'x');
    p.disc(w.rim * 0.52, 0.03, o * 0.72, 0, 0, w.face, 'x');
  } else if (w.style === 'offroad') spokes(6, 0.1, 0, 0.07);
  else if (w.style === 'sport') spokes(5, 0.03, 0.13);
  else spokes(5, 0.045, 0.2, 0.03);
  p.disc(w.rim * 0.3, 0.05, o * 0.8, 0, 0, w.style === 'steel' ? w.dark : w.face, 'x', w.rim * 0.26);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    p.disc(0.011, 0.022, o * 0.8 + side * 0.014, Math.cos(a) * w.rim * 0.42, Math.sin(a) * w.rim * 0.42, w.nut, 'x');
  }
}

/** The four wheels: holder (steering, suspension) with a spinning group inside. */
export function fourWheels(spec: WheelSpec, track: number, front: number, rear: number) {
  return ([[track, front], [-track, front], [track, rear], [-track, rear]] as const).map(([x, z]) => {
    const holder = new THREE.Group(), wheel = new THREE.Group();
    holder.position.set(x, spec.r, z);
    holder.add(wheel);
    buildWheel(new Parts(wheel), spec, Math.sign(x));
    mergeParts(wheel);
    return holder;
  });
}
