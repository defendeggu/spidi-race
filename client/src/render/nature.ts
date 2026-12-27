import * as THREE from 'three';
import { mulberry32 } from '@spidi/shared';

/**
 * Trees, rocks and everything else that grows or lies around, as our own low-poly models: every model is one
 * geometry in metres with a colour per face, so a whole group of trees is a single draw call.
 */
export const NATURE = [
  'spruceTall', 'spruceWide', 'spruceSlim', 'larch', 'spruceYoung', 'scotsPine',
  'oak', 'linden', 'maple', 'birch', 'poplar', 'palm', 'palmBent', 'bush',
  'rockFlat', 'rockRound', 'rockWide', 'rockTall', 'boulders', 'cliff', 'cactusTall', 'cactusShort',
  'log', 'logMossy', 'logStack', 'stump', 'stumpOld', 'mushroomsRed', 'mushroomsBrown', 'tent', 'campfire',
] as const;
export type NatureModel = (typeof NATURE)[number];

export const isNature = (model: string): model is NatureModel => (NATURE as readonly string[]).includes(model);
const PLANTS = new Set<NatureModel>(NATURE.slice(0, NATURE.indexOf('rockFlat')));
/** Plants sway in the wind and get a slightly different shade each. */
export const isPlant = (model: NatureModel) => PLANTS.has(model);

type V = [number, number, number];

const BARK = '#6b4a30', BARK_DARK = '#4e3626', CUT = '#d3b183';

/** Collects triangles with one colour per face. */
class Mesh {
  readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly c = new THREE.Color();
  private readonly d = new THREE.Color();

  constructor(readonly rand: () => number) {}

  /** a triangle, counter-clockwise seen from outside; `shade` brightens or darkens the colour */
  tri(a: V, b: V, c: V, color: string, shade = 1) {
    this.pos.push(...a, ...b, ...c);
    this.c.set(color).multiplyScalar(shade * (0.95 + this.rand() * 0.1));
    for (let i = 0; i < 3; i++) this.col.push(this.c.r, this.c.g, this.c.b);
  }

  quad(a: V, b: V, c: V, d: V, color: string, shade = 1) {
    this.tri(a, b, c, color, shade);
    this.tri(a, c, d, color, shade);
  }

  /** A lumpy ball; the faces turn from `low` at the bottom to `high` at the top. */
  blob(at: V, r: V, detail: number, jitter: number, low: string, high: string, flat = -Infinity) {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
    const seen = new Map<string, V>(), turn = this.rand() * Math.PI, cos = Math.cos(turn), sin = Math.sin(turn);
    const point = (i: number): V => {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
      let v = seen.get(key);
      if (!v) {
        const k = 1 - jitter + this.rand() * 2 * jitter;
        v = [at[0] + (x * cos + z * sin) * r[0] * k, Math.max(flat, at[1] + y * r[1] * k), at[2] + (z * cos - x * sin) * r[2] * k];
        seen.set(key, v);
      }
      return v;
    };
    for (let i = 0; i < p.count; i += 3) {
      const a = point(i), b = point(i + 1), c = point(i + 2);
      const t = THREE.MathUtils.clamp(((a[1] + b[1] + c[1]) / 3 - at[1]) / r[1] / 1.6 + 0.5, 0, 1);
      this.tri(a, b, c, `#${this.d.set(low).lerp(this.c.set(high), t).getHexString()}`);
    }
    g.dispose();
  }

  /** A trunk or branch through points with radii, open at the bottom; `cap` closes the top. */
  tube(path: V[], radii: number[], sides: number, color: string, cap?: string) {
    const rings = path.map((p, k) => {
      const q = new THREE.Vector3(...path[Math.min(k + 1, path.length - 1)]).sub(new THREE.Vector3(...path[Math.max(k - 1, 0)])).normalize();
      const u = new THREE.Vector3(Math.abs(q.x) > 0.9 ? 0 : 1, 0, Math.abs(q.x) > 0.9 ? 1 : 0).cross(q).normalize(), w = q.clone().cross(u);
      return Array.from({ length: sides }, (_, i): V => {
        const a = (i / sides) * Math.PI * 2, c = Math.cos(a) * radii[k], s = Math.sin(a) * radii[k];
        return [p[0] + u.x * c + w.x * s, p[1] + u.y * c + w.y * s, p[2] + u.z * c + w.z * s];
      });
    });
    for (let k = 1; k < rings.length; k++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.quad(rings[k - 1][i], rings[k - 1][j], rings[k][j], rings[k][i], color, 0.92 + 0.08 * (i % 2));
    }
    if (cap) {
      const top = rings[rings.length - 1], end = path[path.length - 1];
      for (let i = 0; i < sides; i++) this.tri(end, top[i], top[(i + 1) % sides], cap);
    }
    return rings;
  }

  /** A log with cut faces at both ends. */
  log(from: V, to: V, r: number, sides = 7, bark = BARK) {
    const [first] = this.tube([from, to], [r, r * 0.92], sides, bark, CUT);
    for (let i = 0; i < sides; i++) this.tri(from, first[(i + 1) % sides], first[i], CUT);
  }

  /** One storey of a conifer: a jagged skirt around the trunk, closed below. */
  skirt(y: number, r: number, top: number, spikes: number, color: string, tip: string, shade: number) {
    const n = spikes * 2, turn = this.rand() * 3, ring: V[] = [];
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2, out = r * (i % 2 ? 0.7 : 0.94 + this.rand() * 0.12);
      ring.push([Math.sin(a) * out, y + (i % 2 ? r * 0.16 : 0), Math.cos(a) * out]);
    }
    const apex: V = [0, top, 0], mid: V = [0, y + r * 0.34, 0];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.tri(ring[i], ring[j], apex, i % 4 < 2 ? color : tip, shade);
    }
    // seen from below: dark, with half the triangles
    for (let i = 0; i < n; i += 2) this.tri(ring[(i + 2) % n], ring[i], mid, color, shade * 0.55);
  }

  /** The palm leaf: a bent strip, folded along its middle, visible from both sides. */
  frond(at: V, angle: number, length: number, lift: number, color: string) {
    const n = 3, s = Math.sin(angle), c = Math.cos(angle), rows: [V, V, V][] = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, d = length * (t - 0.12 * t * t), y = at[1] + lift * Math.sin(t * 2) - length * 0.62 * t * t;
      const w = length * 0.13 * Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)) + 0.02;
      const x = at[0] + s * d, z = at[2] + c * d;
      rows.push([[x + c * w, y - w * 0.5, z - s * w], [x, y, z], [x - c * w, y - w * 0.5, z + s * w]]);
    }
    for (let k = 0; k < n; k++) for (const side of [0, 1]) {
      const a = rows[k][side], b = rows[k][side + 1], d = rows[k + 1][side], e = rows[k + 1][side + 1], shade = (side ? 1 : 0.88) * (0.85 + 0.08 * k);
      this.quad(a, d, e, b, color, shade);
      this.quad(a, b, e, d, color, shade * 0.7);
    }
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.userData.shared = true;
    return g;
  }
}

/** Spruces and larches: a trunk and storeys of branches that get smaller towards the top. */
function conifer(m: Mesh, o: { h: number; r: number; trunk: number; tiers: number; spikes?: number; color: string; tip: string; bark?: string }) {
  m.tube([[0, -0.6, 0], [0, o.trunk + 0.8, 0]], [o.h * 0.026 + 0.08, o.h * 0.02 + 0.05], 5, o.bark ?? BARK_DARK);
  const step = (o.h - o.trunk) / (o.tiers + 0.75);
  for (let k = 0; k < o.tiers; k++) {
    const t = k / o.tiers, y = o.trunk + step * k;
    m.skirt(y, o.r * Math.pow(1 - t, 0.85), Math.min(o.h, y + step * 1.9), o.spikes ?? 5, o.color, o.tip, 0.82 + 0.28 * t);
  }
}

/** Leafy trees: a trunk with a few branches and a crown of lumps [x, y, z, radius, height]. */
function leafy(m: Mesh, trunk: { h: number; r: number; color?: string }, crown: [number, number, number, number, number][], low: string, high: string) {
  m.tube([[0, -0.6, 0], [0, 0.35, 0], [0.05, trunk.h, 0]], [trunk.r * 1.5, trunk.r, trunk.r * 0.7], 6, trunk.color ?? BARK);
  crown.forEach(([x, y, z, r, h], k) => {
    if (k > 0 && k < 4) m.tube([[0, trunk.h * 0.68, 0], [x * 0.8, y - h * 0.3, z * 0.8]], [trunk.r * 0.5, trunk.r * 0.22], 3, trunk.color ?? BARK);
    m.blob([x, y, z], [r, h, r], k === 0 ? 1 : 0, k === 0 ? 0.1 : 0.12, low, high);
  });
}

/** Rock: a lumpy ball cut off by planes, so that it gets large flat faces; darker near the ground. */
function rock(m: Mesh, at: V, size: V, cuts: number, colors: Stone, detail = 1) {
  const part = new Mesh(m.rand);
  part.blob([0, 0, 0], [1, 1, 1], detail, 0.12, '#ffffff', '#ffffff');
  const p = part.pos, v = new THREE.Vector3(), planes = Array.from({ length: cuts }, () => {
    const a = m.rand() * Math.PI * 2, y = m.rand() * 1.1 - 0.15, r = Math.sqrt(Math.max(0, 1 - y * y));
    return new THREE.Plane(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), -(0.62 + m.rand() * 0.2));
  });
  const pts: V[] = [];
  for (let i = 0; i < p.length; i += 3) {
    v.set(p[i], p[i + 1], p[i + 2]);
    for (const q of planes) {
      const d = q.distanceToPoint(v);
      if (d > 0) v.addScaledVector(q.normal, -d);
    }
    // the widest part lies on the ground, the rest is buried
    pts.push([at[0] + v.x * size[0], at[1] + Math.max(-0.35, v.y) * size[1], at[2] + v.z * size[2]]);
  }
  const n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pts.length; i += 3) {
    a.fromArray(pts[i]);
    n.subVectors(b.fromArray(pts[i + 1]), a).cross(c.fromArray(pts[i + 2]).sub(a));
    if (n.length() < 1e-5) continue;
    n.normalize();
    const y = ((pts[i][1] + pts[i + 1][1] + pts[i + 2][1]) / 3 - at[1]) / size[1];
    // nothing to see on the buried underside
    if (n.y < -0.8 && y < -0.2) continue;
    m.tri(pts[i], pts[i + 1], pts[i + 2], n.y > 0.72 ? colors.top : colors.sides[Math.floor(m.rand() * colors.sides.length)], 0.78 + 0.26 * THREE.MathUtils.clamp(y + 0.3, 0, 1));
  }
}

interface Stone { top: string; sides: string[] }
const GREY: Stone = { top: '#a7a59b', sides: ['#8d8981', '#96928a', '#857f77'] };
const SANDSTONE: Stone = { top: '#cf8d5e', sides: ['#a9583a', '#b5653f', '#9c4f36'] };

/** Table mountain in small: uneven layers of rock on top of each other. */
function cliff(m: Mesh, s: Stone) {
  const n = 9, layers: [number, number][] = [[4.6, 0], [4.1, 2.3], [4.3, 2.5], [3.5, 5], [3.75, 5.3], [3.1, 7.9], [2.5, 8.6]];
  const shape = Array.from({ length: n }, () => 0.8 + m.rand() * 0.35);
  const rings = layers.map(([r, y], k) => shape.map((q, i): V => {
    const a = (i / n) * Math.PI * 2, out = r * q * (0.95 + m.rand() * 0.1);
    return [Math.sin(a) * out, k ? y + (m.rand() - 0.5) * 0.35 : -1.2, Math.cos(a) * out * 0.72];
  }));
  for (let k = 1; k < rings.length; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    m.quad(rings[k - 1][i], rings[k - 1][j], rings[k][j], rings[k][i], s.sides[(k >> 1) % s.sides.length], 0.8 + 0.05 * k);
  }
  const top = rings[rings.length - 1];
  for (let i = 0; i < n; i++) m.tri(top[i], top[(i + 1) % n], [0, 8.7, 0], s.top);
}

function cactus(m: Mesh, h: number, r: number, arms: [number, number, number, number][]) {
  const green = '#4f7f3c';
  const top = (x: number, z: number, y: number, q: number) => m.blob([x, y, z], [q, q * 0.8, q], 0, 0.02, green, '#6f9c4c');
  m.tube([[0, -0.4, 0], [0, h * 0.5, 0], [0, h - r * 0.6, 0]], [r * 0.85, r, r * 0.86], 7, green);
  top(0, 0, h - r * 0.6, r * 0.9);
  for (const [angle, y, out, up] of arms) {
    const s = Math.sin(angle), c = Math.cos(angle), q = r * 0.62;
    m.tube([[0, y, 0], [s * out, y + 0.1, c * out], [s * (out + 0.12), y + up, c * (out + 0.12)]], [q * 0.8, q, q * 0.85], 5, green);
    top(s * (out + 0.12), c * (out + 0.12), y + up, q * 0.9);
  }
}

function mushrooms(m: Mesh, cap: string, dots: boolean) {
  for (const [x, z, h, r] of [[0, 0, 0.95, 0.52], [0.55, 0.2, 0.6, 0.34], [-0.4, 0.42, 0.45, 0.27]]) {
    m.tube([[x, -0.2, z], [x, h, z]], [r * 0.34, r * 0.26], 5, '#e8dcc4');
    const n = 8, ring = (y: number, q: number) => Array.from({ length: n }, (_, i): V => [x + Math.sin((i / n) * Math.PI * 2) * q, y, z + Math.cos((i / n) * Math.PI * 2) * q]);
    const low = ring(h - r * 0.12, r), high = ring(h + r * 0.38, r * 0.66), top: V = [x, h + r * 0.62, z];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      m.quad(low[i], low[j], high[j], high[i], cap);
      m.tri(high[i], high[j], top, dots && i % 3 === 0 ? '#f4ece0' : cap, 1.06);
      m.tri(low[j], low[i], [x, h, z], '#d8c8a8', 0.8);
    }
  }
}

/** A ridge tent, open at the front (+z). */
function tent(m: Mesh) {
  const w = 2.6, h = 2.9, l = 2.5, cloth = '#c8502f', light = '#e0703f';
  const A: V = [-w, 0, l], B: V = [w, 0, l], C: V = [0, h, l], D: V = [-w, 0, -l], E: V = [w, 0, -l], F: V = [0, h, -l];
  m.quad(B, E, F, C, cloth);
  m.quad(D, A, C, F, light);
  m.tri(E, D, F, cloth, 0.85);
  // inside: dark, with a ground sheet
  m.quad(C, F, E, B, '#6a2f22');
  m.quad(F, C, A, D, '#74372a');
  m.tri(D, E, F, '#5a281e');
  m.quad([-w, 0.04, l], [w, 0.04, l], [w, 0.04, -l], [-w, 0.04, -l], '#4c5a4a');
  // the flaps of the door, folded back
  m.tri(A, [-w * 0.55, 0, l + 0.35], C, light, 0.95);
  m.tri([-w * 0.55, 0, l + 0.35], A, C, light, 0.7);
  m.tri([w * 0.55, 0, l + 0.35], B, C, cloth);
  m.tri(B, [w * 0.55, 0, l + 0.35], C, cloth, 0.7);
  for (const z of [l, -l]) m.tube([[0, 0, z], [0, h + 0.15, z]], [0.05, 0.05], 4, BARK, BARK);
}

function campfire(m: Mesh) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    m.blob([Math.sin(a) * 0.95, 0.08, Math.cos(a) * 0.95], [0.22, 0.17, 0.22], 0, 0.15, '#6f6b64', '#9a968d');
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    m.tube([[Math.sin(a) * 0.62, 0.02, Math.cos(a) * 0.62], [0, 0.62, 0]], [0.1, 0.07], 5, BARK_DARK, BARK_DARK);
  }
  for (const [x, z, r, h, c] of [[0, 0, 0.3, 1.05, '#ff8a1e'], [0.18, 0.1, 0.2, 0.7, '#ffc23a'], [-0.15, 0.12, 0.18, 0.62, '#ff6a1a']] as const) {
    for (let i = 0; i < 4; i++) {
      const p = (k: number): V => [x + Math.sin((k / 4) * Math.PI * 2) * r, 0.12, z + Math.cos((k / 4) * Math.PI * 2) * r];
      m.tri(p(i), p(i + 1), [x, h, z], c, 1.15);
    }
  }
}

const BUILD: Record<NatureModel, (m: Mesh, s: Stone) => void> = {
  spruceTall: (m) => conifer(m, { h: 12, r: 2.3, trunk: 1.3, tiers: 6, color: '#35652f', tip: '#427539' }),
  spruceWide: (m) => conifer(m, { h: 10.6, r: 2.7, trunk: 0.9, tiers: 5, spikes: 6, color: '#3a6b34', tip: '#477d3c' }),
  spruceSlim: (m) => conifer(m, { h: 13, r: 1.7, trunk: 1.5, tiers: 6, color: '#2f5d34', tip: '#3a6c3c' }),
  larch: (m) => conifer(m, { h: 11.4, r: 2.2, trunk: 2, tiers: 5, color: '#5d8a3c', tip: '#709c46', bark: '#7a5a42' }),
  spruceYoung: (m) => conifer(m, { h: 6.4, r: 1.7, trunk: 0.5, tiers: 4, color: '#40753a', tip: '#4f8742' }),
  scotsPine: (m) => {
    m.tube([[0, -0.6, 0], [0.12, 3.6, 0.05], [-0.1, 8, 0]], [0.38, 0.28, 0.16], 6, '#9a6040');
    for (const [x, y, z, r, h] of [[0.1, 8.7, 0, 2, 1.05], [1.4, 7, 0.4, 1.35, 0.7], [-1.35, 7.3, -0.5, 1.4, 0.72], [0.1, 6.1, -1.2, 1.1, 0.55]]) {
      m.blob([x, y, z], [r, h, r], 0, 0.12, '#264f35', '#41754a');
      m.tube([[0, y - 1.3, 0], [x * 0.8, y - h * 0.3, z * 0.8]], [0.12, 0.07], 3, '#8a5438');
    }
  },
  oak: (m) => leafy(m, { h: 3.6, r: 0.42 }, [[0, 6, 0, 2.6, 2.2], [1.9, 4.9, 0.6, 1.5, 1.25], [-1.6, 5.1, 1.1, 1.6, 1.3], [-0.5, 4.8, -1.8, 1.5, 1.2], [0.7, 7.5, -0.4, 1.5, 1.2]], '#33642b', '#6b9f42'),
  linden: (m) => leafy(m, { h: 4, r: 0.34 }, [[0, 7.2, 0, 2.4, 3.1], [0.9, 5.2, 0.9, 1.6, 1.5], [-1.1, 5.4, -0.5, 1.6, 1.6], [0.1, 9.6, 0.1, 1.4, 1.4]], '#3a6f2d', '#78ab48'),
  maple: (m) => leafy(m, { h: 3, r: 0.32 }, [[0, 5.3, 0, 2.5, 2.4], [1.3, 4.2, -0.9, 1.4, 1.1], [-1.3, 4.2, 0.9, 1.4, 1.1]], '#4a7a2c', '#8eb84c'),
  birch: (m) => {
    leafy(m, { h: 5.4, r: 0.2, color: '#dedbd2' }, [[0, 7.6, 0, 1.7, 2.3], [0.8, 5.7, 0.5, 1.1, 1.2], [-0.8, 6, -0.4, 1.1, 1.2], [0.1, 9.6, 0, 0.95, 1.2]], '#5c8c38', '#a2c25a');
    // dark patches on the white bark
    for (const [y, a] of [[1, 0.4], [2, 2.6], [2.9, 4.6], [3.9, 1.4]]) {
      const s = Math.sin(a), c = Math.cos(a), r = 0.215, w = 0.13;
      m.quad([s * r + c * w, y, c * r - s * w], [s * r + c * w, y + 0.14, c * r - s * w], [s * r - c * w, y + 0.14, c * r + s * w], [s * r - c * w, y, c * r + s * w], '#3a3632');
    }
  },
  poplar: (m) => leafy(m, { h: 2.6, r: 0.28 }, [[0, 6.4, 0, 1.5, 4], [0.45, 3.9, 0.35, 1.1, 1.5], [-0.4, 4.3, -0.4, 1.1, 1.7], [0, 9.8, 0, 0.8, 1.5]], '#2f5c2c', '#5f9040'),
  palm: (m) => palm(m, [[0, -0.6, 0], [0.15, 3, 0], [0.1, 6, 0.1], [0, 8.9, 0]], 8),
  palmBent: (m) => palm(m, [[-1.6, -0.6, 0], [-1, 2.6, 0], [0.1, 5.6, 0], [1.7, 7.9, 0]], 8),
  bush: (m) => {
    m.blob([0, 0.7, 0], [1.15, 0.95, 1.1], 0, 0.12, '#345f2b', '#6f9f45', -0.2);
    m.blob([0.85, 0.45, 0.35], [0.75, 0.6, 0.75], 0, 0.12, '#345f2b', '#6f9f45', -0.2);
    m.blob([-0.7, 0.5, 0.45], [0.8, 0.65, 0.75], 0, 0.12, '#3b6a2f', '#7aaa4c', -0.2);
  },
  rockFlat: (m, s) => rock(m, [0, 0, 0], [2.3, 1.5, 2.7], 6, s),
  rockRound: (m, s) => rock(m, [0, 0, 0], [2.1, 2.2, 2.5], 7, s),
  rockWide: (m, s) => {
    rock(m, [-0.5, 0, 0.2], [2.2, 1.9, 2.1], 6, s);
    rock(m, [1.9, 0, -0.9], [1.1, 0.95, 1.2], 4, s, 0);
  },
  rockTall: (m, s) => rock(m, [0, 0.4, 0], [1.9, 4.4, 1.6], 7, s),
  boulders: (m, s) => {
    rock(m, [0, 0, 0], [1.6, 2.6, 1.5], 6, s);
    rock(m, [1.7, 0, 0.7], [1.1, 1.2, 1.1], 4, s, 0);
    rock(m, [-1.2, 0, 1.4], [0.9, 0.8, 0.9], 4, s, 0);
  },
  cliff,
  cactusTall: (m) => cactus(m, 4.8, 0.42, [[1.4, 1.7, 0.95, 1.7], [4.5, 2.3, 0.85, 1.1]]),
  cactusShort: (m) => cactus(m, 2.9, 0.44, [[1.7, 1.1, 0.85, 0.85]]),
  log: (m) => {
    m.log([0, 0.42, -2.1], [0.1, 0.4, 2.1], 0.46);
    m.tube([[0.2, 0.7, 0.5], [0.55, 1.25, 0.75]], [0.13, 0.09], 5, BARK, CUT);
  },
  logMossy: (m) => {
    m.log([-2, 0.72, 0], [2, 0.66, 0.1], 0.8, 8, BARK_DARK);
    m.blob([-0.5, 1.42, 0.05], [1.1, 0.16, 0.5], 0, 0.15, '#48702f', '#6c953f');
  },
  logStack: (m) => {
    for (const [x, y] of [[-0.62, 0.32], [0, 0.32], [0.62, 0.32], [-0.31, 0.86], [0.31, 0.86], [0, 1.4]]) m.log([x, y, -1.7 + m.rand() * 0.2], [x, y, 1.6 + m.rand() * 0.2], 0.32, 6);
  },
  stump: (m) => roots(m, 0.62, 0.95, 5),
  stumpOld: (m) => {
    roots(m, 0.7, 0.8, 6);
    m.tri([0.62, 0.7, 0.2], [0.35, 0.7, 0.62], [0.55, 1.5, 0.45], BARK_DARK);
    m.tri([0.35, 0.7, 0.62], [0.62, 0.7, 0.2], [0.55, 1.5, 0.45], CUT, 0.8);
    m.blob([-0.35, 0.82, -0.2], [0.4, 0.1, 0.35], 0, 0.15, '#48702f', '#6c953f');
  },
  mushroomsRed: (m) => mushrooms(m, '#c23a28', true),
  mushroomsBrown: (m) => mushrooms(m, '#a8713f', false),
  tent,
  campfire,
};

function roots(m: Mesh, r: number, h: number, n: number) {
  m.tube([[0, -0.4, 0], [0, 0.25, 0], [0, h, 0]], [r * 1.35, r, r * 0.92], 8, BARK, CUT);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + m.rand() * 0.5, d = r * (1.7 + m.rand() * 0.5);
    m.tube([[Math.sin(a) * d, -0.1, Math.cos(a) * d], [Math.sin(a) * r * 0.6, 0.4, Math.cos(a) * r * 0.6]], [0.07, 0.17], 4, BARK);
  }
}

function palm(m: Mesh, trunk: V[], leaves: number) {
  m.tube(trunk, trunk.map((_, k) => 0.34 - k * 0.055), 6, '#8d7350');
  const top = trunk[trunk.length - 1];
  for (let i = 0; i < leaves; i++) {
    m.frond([top[0], top[1] - 0.1, top[2]], (i / leaves) * Math.PI * 2 + m.rand() * 0.35, 3.3 + m.rand() * 0.8, 0.7 + (i % 2) * 0.8, i % 2 ? '#5f9a3a' : '#4c8534');
  }
  for (let i = 0; i < 3; i++) m.blob([top[0] + Math.sin(i * 2.1) * 0.28, top[1] - 0.3, top[2] + Math.cos(i * 2.1) * 0.28], [0.19, 0.22, 0.19], 0, 0.05, '#5a4326', '#7a5c34');
}

const cache = new Map<string, THREE.BufferGeometry>();

/** The model in metres, standing on y = 0 (stems and rocks reach a little below); in the desert rocks are red sandstone. */
/** Snow lies on everything that faces up. */
function snowOn(g: THREE.BufferGeometry) {
  const n = g.attributes.normal, c = g.attributes.color, white = new THREE.Color('#f2f6fb'), t = new THREE.Color();
  for (let i = 0; i < c.count; i++) {
    const k = Math.min(1, Math.max(0, (n.getY(i) - 0.15) / 0.35)) * 0.9;
    t.fromBufferAttribute(c as THREE.BufferAttribute, i).lerp(white, k);
    c.setXYZ(i, t.r, t.g, t.b);
  }
}

export function natureGeometry(model: NatureModel, desert = false, snow = false) {
  const key = `${model}|${desert}|${snow}`;
  let g = cache.get(key);
  if (!g) {
    const m = new Mesh(mulberry32(NATURE.indexOf(model) * 97 + 5));
    BUILD[model](m, desert ? SANDSTONE : GREY);
    g = m.build();
    if (snow) snowOn(g);
    cache.set(key, g);
  }
  return g;
}
