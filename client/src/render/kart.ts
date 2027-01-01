import type { Extras } from '@spidi/shared';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Parts as CarParts } from './bodywork';
import { glassMat, plasticMat } from './carPaint';
import { crownMesh, kartPaint, patternUv } from './kartExtras';
import { collect } from './streetCars';

/**
 * The five karts with their drivers: a free design with tubular bumpers, side pods and wide slicks. They share
 * the chassis and differ in nose, wings and exhaust, so they can be told apart from behind. Each kart is three
 * geometries (paint, visor, details with vertex colours) plus the wheels, built once per model.
 */

const mark = (color: string) => new THREE.MeshBasicMaterial({ color });
const PAINT = mark('#ffffff'), VISOR = mark('#0d1422');
const FRAME = mark('#3a3f45'), CHROME = mark('#c3cacf'), DARK = mark('#1d2023'), SEAT = mark('#2b2f34'), TYRE = mark('#18191b'), RIM = mark('#d5dadd');
const WHITE = mark('#f3f3ef'), SUIT = mark('#2a3140'), SHOE = mark('#e8e6df'), ENGINE = mark('#8a9197'), GOLD = mark('#e0a92a');

const FRONT = { x: 0.7, z: 0.68, r: 0.34, w: 0.27 }, REAR = { x: 0.7, z: -0.68, r: 0.4, w: 0.36 };

/** Up to eight karts drive at once: small edges stay sharp and larger ones get a single bevel. */
class Parts extends CarParts {
  override box(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, r = 0) {
    return this.mesh(r > 0.02 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  }
}

type Style = 'kart-oobi' | 'kart-oodi' | 'kart-ooli' | 'kart-oopi' | 'kart-oozi';

interface KartParts {
  paint: THREE.BufferGeometry;
  visor: THREE.BufferGeometry;
  detail: THREE.BufferGeometry;
  front: THREE.BufferGeometry;
  rear: THREE.BufferGeometry;
}

/** Fairing from stations [z, half width, bottom, top]: rounded on top. */
function fairing(stations: [number, number, number, number][]) {
  const pos: number[] = [], idx: number[] = [], n = 8;
  for (const [z, w, y0, y1] of stations) {
    for (let k = 0; k <= n; k++) {
      const a = Math.PI * (1 - k / n), c = Math.cos(a), s = Math.sin(a);
      // squarer than an ellipse
      pos.push(Math.sign(c) * Math.abs(c) ** 0.6 * w, y0 + (y1 - y0) * s ** 0.6, z);
    }
  }
  const row = n + 1;
  for (let i = 0; i + 1 < stations.length; i++) for (let k = 0; k < n; k++) {
    const a = i * row + k, b = a + row;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  // front and rear end as fans, and the bottom
  const last = (stations.length - 1) * row;
  for (let k = 1; k < n; k++) idx.push(0, k, k + 1, last, last + k + 1, last + k);
  for (let i = 0; i + 1 < stations.length; i++) idx.push(i * row, i * row + n, (i + 1) * row, (i + 1) * row, i * row + n, (i + 1) * row + n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** capsule between two points */
function limb(p: Parts, a: [number, number, number], b: [number, number, number], r: number, mat: THREE.Material) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from);
  const m = p.mesh(new THREE.CapsuleGeometry(r, d.length(), 3, 8), mat);
  m.position.copy(from).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

/** Driver with racing suit, gloves and a helmet in the kart's colour with a white stripe. */
function driver(p: Parts) {
  const chest = p.mesh(new THREE.CapsuleGeometry(0.25, 0.36, 4, 10), SUIT, 0, 0.86, -0.3);
  chest.rotation.x = -0.22;
  p.box(0.3, 0.07, 0.03, 0, 1.05, -0.04, WHITE, 0.01);
  for (const s of [-1, 1]) {
    limb(p, [s * 0.16, 0.55, -0.16], [s * 0.21, 0.64, 0.4], 0.105, SUIT);
    limb(p, [s * 0.21, 0.64, 0.42], [s * 0.17, 0.44, 0.78], 0.085, SUIT);
    p.box(0.13, 0.17, 0.2, s * 0.17, 0.43, 0.86, SHOE, 0.04);
    limb(p, [s * 0.29, 1.05, -0.2], [s * 0.34, 0.86, 0.08], 0.085, SUIT);
    limb(p, [s * 0.33, 0.86, 0.1], [s * 0.17, 0.89, 0.36], 0.072, SUIT);
    p.mesh(new THREE.SphereGeometry(0.095, 8, 6), SHOE, s * 0.165, 0.9, 0.39);
  }
  // helmet: shell, stripe from the forehead to the neck, visor, chin guard
  const y = 1.52, z = -0.24, r = 0.31, squash = new THREE.Vector3(1, 0.96, 1.08);
  const part = (g: THREE.BufferGeometry, mat: THREE.Material, ry = 0) => {
    const m = p.mesh(g, mat, 0, y, z);
    m.scale.copy(squash);
    m.rotation.y = ry;
    return m;
  };
  part(new THREE.SphereGeometry(r, 16, 11), PAINT);
  for (const ry of [Math.PI / 2, -Math.PI / 2]) part(new THREE.SphereGeometry(r * 1.012, 3, 8, -0.18, 0.36, 0, Math.PI * (ry > 0 ? 0.33 : 0.6)), WHITE, ry);
  part(new THREE.SphereGeometry(r * 1.03, 14, 5, Math.PI * 0.17, Math.PI * 0.66, Math.PI * 0.36, Math.PI * 0.22), VISOR);
  part(new THREE.SphereGeometry(r * 1.02, 14, 4, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.62, Math.PI * 0.13), WHITE);
  p.mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.14, 10), SUIT, 0, 1.24, -0.26);
}

function wheel(r: number, w: number) {
  const g = new THREE.Group(), p = new Parts(g), h = w / 2, rim = r * 0.58;
  const prof = [[rim, -h], [r - 0.05, -h], [r, -h + 0.05], [r, h - 0.05], [r - 0.05, h], [rim, h]].map(([a, b]) => new THREE.Vector2(a, b));
  p.mesh(new THREE.LatheGeometry(prof, 16).rotateZ(-Math.PI / 2), TYRE);
  for (const s of [-1, 1]) p.mesh(new THREE.CircleGeometry(rim, 16).rotateY((s * Math.PI) / 2), DARK, s * h * 0.55, 0, 0);
  p.mesh(new THREE.RingGeometry(rim * 0.86, rim * 1.04, 16).rotateY(Math.PI / 2), RIM, h * 1.01, 0, 0);
  // five spokes on the outside (+X) and a yellow line on the tyre
  for (let i = 0; i < 5; i++) {
    const m = p.mesh(new THREE.BoxGeometry(0.04, rim * 0.9, 0.055).translate(0, rim * 0.45, 0), RIM, h * 0.72, 0, 0);
    m.rotation.x = (i / 5) * Math.PI * 2;
  }
  p.mesh(new THREE.CylinderGeometry(rim * 0.24, rim * 0.3, 0.07, 10).rotateZ(-Math.PI / 2), GOLD, h * 0.8, 0, 0);
  p.mesh(new THREE.RingGeometry(r * 0.76, r * 0.81, 16).rotateY(Math.PI / 2), WHITE, h * 1.012, 0, 0);
  return collect(g, () => true);
}

/** number on a white plate made of simple strokes (seven segments) */
function digit(p: Parts, value: number, x: number, y: number, z: number, h: number, face: 1 | -1, tilt: number) {
  const seg = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011'][value], w = h * 0.5, t = h * 0.15;
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.rotation.set(tilt, face < 0 ? Math.PI : 0, 0);
  p.group.add(holder);
  const q = new Parts(holder), put = (a: number, b: number, u: number, v: number) => q.mesh(new THREE.BoxGeometry(a, b, 0.012), DARK, u, v, 0.012);
  q.mesh(new THREE.BoxGeometry(h * 1.05, h * 1.4, 0.02), WHITE);
  if (seg[0] === '1') put(w, t, 0, h / 2 - t / 2);
  if (seg[1] === '1') put(t, h / 2, -w / 2 + t / 2, h / 4);
  if (seg[2] === '1') put(t, h / 2, w / 2 - t / 2, h / 4);
  if (seg[3] === '1') put(w, t, 0, 0);
  if (seg[4] === '1') put(t, h / 2, -w / 2 + t / 2, -h / 4);
  if (seg[5] === '1') put(t, h / 2, w / 2 - t / 2, -h / 4);
  if (seg[6] === '1') put(w, t, 0, -h / 2 + t / 2);
}

const NUMBER: Record<Style, number> = { 'kart-oobi': 1, 'kart-oodi': 2, 'kart-ooli': 3, 'kart-oopi': 4, 'kart-oozi': 5 };

function chassis(p: Parts, style: Style) {
  // floor and frame tubes
  p.box(0.92, 0.05, 1.75, 0, 0.2, 0.08, DARK, 0.02);
  for (const s of [-1, 1]) p.tube([[s * 0.42, 0.24, -0.98], [s * 0.47, 0.24, -0.3], [s * 0.47, 0.24, 0.4], [s * 0.36, 0.24, 1.05]], 0.035, FRAME, 0.2, 6);
  // axles
  p.disc(0.04, 1.3, 0, FRONT.r, FRONT.z, CHROME, 'x');
  p.disc(0.045, 1.3, 0, REAR.r, REAR.z, CHROME, 'x');
  // seat shell with raised sides
  p.box(0.62, 0.1, 0.56, 0, 0.4, -0.22, SEAT, 0.04);
  const back = p.box(0.62, 0.66, 0.09, 0, 0.72, -0.56, SEAT, 0.04);
  back.rotation.x = -0.2;
  for (const s of [-1, 1]) p.box(0.07, 0.26, 0.5, s * 0.32, 0.5, -0.24, SEAT, 0.03);
  // steering column and wheel
  p.tube([[0, 0.3, 0.86], [0, 0.62, 0.62], [0, 0.88, 0.42]], 0.028, FRAME, 0.05, 6);
  const ring = p.mesh(new THREE.TorusGeometry(0.19, 0.032, 6, 16), DARK, 0, 0.9, 0.4);
  ring.rotation.x = -0.75;
  // engine on the right behind the seat, chain guard, tank between the legs
  p.box(0.32, 0.34, 0.36, -0.28, 0.52, -0.86, ENGINE, 0.03);
  for (let k = 0; k < 4; k++) p.box(0.38, 0.025, 0.4, -0.28, 0.44 + k * 0.075, -0.86, FRAME, 0.01);
  p.disc(0.1, 0.06, -0.48, 0.52, -0.86, DARK, 'x');
  p.box(0.3, 0.22, 0.24, 0.26, 0.42, -0.84, DARK, 0.04);
  p.box(0.2, 0.14, 0.24, 0, 0.32, 0.36, WHITE, 0.04);
  // side pods, longer and flatter on the fast karts
  const big = style === 'kart-oozi' ? 0.06 : 0, low = style === 'kart-oopi' ? 0.06 : 0;
  for (const s of [-1, 1]) {
    p.mesh(fairing([[-0.27, 0.1, 0.2, 0.4 + big], [-0.2, 0.15 + big / 2, 0.17, 0.47 + big - low], [0.12, 0.15 + big / 2, 0.17, 0.45 + big - low], [0.3, 0.08, 0.2, 0.34]]), PAINT, s * (0.62 + big / 3), 0, 0);
    p.box(0.012, 0.09, 0.34, s * (0.775 + big * 0.8), 0.3, -0.04, WHITE, 0.004);
  }
}

/** nose fairing, bumpers, wings and exhausts: what tells the karts apart */
function character(p: Parts, style: Style) {
  const n = NUMBER[style];
  const plate = (y: number, z: number, tilt: number) => digit(p, n, 0, y, z, 0.2, 1, tilt);
  const rearBar = (y: number, r: number) => p.tube([[-0.56, 0.3, -0.96], [-0.56, y, -1.16], [0.56, y, -1.16], [0.56, 0.3, -0.96]], r, CHROME, 0.08, 6);
  const pipe = (x: number, y: number, up: number, r: number) => {
    p.tube([[x, 0.42, -0.92], [x, y, -1.08], [x, y + up, -1.3]], r, CHROME, 0.2, 8);
    const end = p.disc(r * 1.25, 0.1, x, y + up, -1.31, DARK);
    end.rotation.x = -Math.atan2(up, 0.22);
  };
  const plateRear = (y: number, z: number) => digit(p, n, 0, y, z, 0.2, -1, 0);
  if (style === 'kart-oobi') {
    // the classic: round nose
    p.mesh(fairing([[0.5, 0.24, 0.42, 0.72], [0.75, 0.36, 0.24, 0.72], [1.05, 0.42, 0.16, 0.56], [1.32, 0.36, 0.16, 0.38], [1.46, 0.2, 0.18, 0.27]]), PAINT);
    p.tube([[-0.62, 0.3, 1.02], [-0.5, 0.28, 1.4], [0, 0.27, 1.55], [0.5, 0.28, 1.4], [0.62, 0.3, 1.02]], 0.045, DARK, 0.5, 6);
    plate(0.62, 1.01, -1.05);
    rearBar(0.5, 0.045);
    pipe(-0.3, 0.55, 0.05, 0.055);
    plateRear(0.8, -0.72);
  } else if (style === 'kart-oodi') {
    // rocket start: slim nose and four upright exhausts
    p.mesh(fairing([[0.5, 0.2, 0.42, 0.7], [0.8, 0.28, 0.24, 0.66], [1.2, 0.26, 0.17, 0.48], [1.52, 0.1, 0.2, 0.29]]), PAINT);
    p.box(1.5, 0.04, 0.24, 0, 0.17, 1.28, DARK, 0.015);
    for (const s of [-1, 1]) {
      p.box(0.035, 0.17, 0.3, s * 0.74, 0.23, 1.28, PAINT, 0.01);
      for (const k of [0, 1]) p.tube([[s * (0.3 + k * 0.13), 0.5, -0.86], [s * (0.33 + k * 0.14), 0.72, -1.02], [s * (0.35 + k * 0.15), 1.06, -1.12]], 0.055, CHROME, 0.2, 8);
      for (const k of [0, 1]) p.mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.08, 8), DARK, s * (0.35 + k * 0.15), 1.07, -1.12);
    }
    plate(0.58, 1.02, -1.15);
    rearBar(0.42, 0.045);
    plateRear(0.78, -0.72);
  } else if (style === 'kart-ooli') {
    // grip: front and rear wing
    p.mesh(fairing([[0.5, 0.22, 0.42, 0.72], [0.8, 0.32, 0.24, 0.66], [1.15, 0.32, 0.17, 0.46], [1.4, 0.16, 0.18, 0.3]]), PAINT);
    p.box(1.62, 0.045, 0.32, 0, 0.18, 1.36, PAINT, 0.015);
    const flap = p.box(1.62, 0.035, 0.16, 0, 0.29, 1.24, WHITE, 0.012);
    flap.rotation.x = -0.35;
    for (const s of [-1, 1]) {
      p.box(0.035, 0.22, 0.42, s * 0.82, 0.25, 1.34, DARK, 0.01);
      p.tube([[s * 0.36, 0.45, -0.9], [s * 0.36, 0.85, -1.05], [s * 0.36, 1.12, -1.1]], 0.03, FRAME, 0.1, 6);
      p.box(0.035, 0.34, 0.46, s * 0.72, 1.16, -1.1, DARK, 0.01);
    }
    const wing = p.box(1.42, 0.05, 0.36, 0, 1.14, -1.1, PAINT, 0.02);
    wing.rotation.x = 0.16;
    const upper = p.box(1.42, 0.035, 0.14, 0, 1.28, -1.24, WHITE, 0.012);
    upper.rotation.x = 0.5;
    plate(0.58, 1.02, -1.15);
    rearBar(0.42, 0.04);
    pipe(-0.28, 0.5, 0.02, 0.05);
  } else if (style === 'kart-oopi') {
    // top speed: long low wedge, streamlined hump behind the seat
    p.mesh(fairing([[0.48, 0.24, 0.4, 0.68], [0.8, 0.44, 0.2, 0.6], [1.2, 0.5, 0.14, 0.4], [1.56, 0.4, 0.14, 0.22]]), PAINT);
    p.box(0.7, 0.03, 0.22, 0, 0.13, 1.55, DARK, 0.01);
    p.mesh(fairing([[-1.36, 0.08, 0.5, 0.66], [-1.05, 0.2, 0.5, 0.95], [-0.68, 0.28, 0.5, 1.12]]), PAINT);
    p.box(0.035, 0.34, 0.5, 0, 1.02, -1.1, WHITE, 0.012);
    plate(0.52, 1.03, -1.12);
    rearBar(0.36, 0.04);
    for (const s of [-1, 1]) pipe(s * 0.34, 0.46, 0, 0.06);
  } else {
    // heavyweight: bull bar and roll hoop
    p.mesh(fairing([[0.48, 0.28, 0.4, 0.76], [0.78, 0.46, 0.22, 0.76], [1.12, 0.48, 0.17, 0.62], [1.3, 0.42, 0.18, 0.46]]), PAINT);
    for (const y of [0.28, 0.56]) p.tube([[-0.6, y, 1.0], [-0.52, y, 1.42], [0.52, y, 1.42], [0.6, y, 1.0]], 0.055, CHROME, 0.1, 6);
    for (const x of [-0.3, 0.3]) p.tube([[x, 0.2, 1.4], [x, 0.42, 1.44], [x, 0.66, 1.36]], 0.045, CHROME, 0.1, 6);
    p.tube([[-0.36, 0.3, -0.72], [-0.34, 1.1, -0.74], [0, 1.24, -0.75], [0.34, 1.1, -0.74], [0.36, 0.3, -0.72]], 0.05, FRAME, 0.4, 6);
    plate(0.7, 0.99, -1.1);
    rearBar(0.56, 0.065);
    p.tube([[-0.56, 0.36, -1.14], [0, 0.36, -1.16], [0.56, 0.36, -1.14]], 0.055, CHROME, 0.1, 6);
    for (const s of [-1, 1]) pipe(s * 0.24, 0.66, 0.1, 0.075);
  }
}

export const isKart = (model: string): model is Style => model in NUMBER;
const cache = new Map<Style, KartParts>();

export function kartParts(style: Style): KartParts {
  let k = cache.get(style);
  if (k) return k;
  const root = new THREE.Group(), p = new Parts(root);
  chassis(p, style);
  character(p, style);
  driver(p);
  k = {
    paint: collect(root, (m) => m === PAINT), visor: collect(root, (m) => m === VISOR), detail: collect(root, (m) => m !== PAINT && m !== VISOR),
    front: wheel(FRONT.r, FRONT.w), rear: wheel(REAR.r, REAR.w),
  };
  patternUv(k.paint);
  root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  cache.set(style, k);
  return k;
}

let detail: THREE.Material | null = null, visor: THREE.Material | null = null;

/** Body with driver and the four wheel holders (front left, front right, rear left, rear right; children[0] spins). */
export function buildKart(color: string, tail: THREE.Material, style: Style, extras: Extras = {}) {
  const k = kartParts(style), paint = kartPaint(color, extras), body = new THREE.Group();
  if (!detail) {
    detail = plasticMat('#ffffff');
    (detail as THREE.MeshPhongMaterial).vertexColors = true;
  }
  visor ??= glassMat('#0d1422');
  const dull = detail;
  body.add(new THREE.Mesh(k.paint, paint), new THREE.Mesh(k.visor, visor), new THREE.Mesh(k.detail, dull));
  if (extras.top === 'krone') body.add(crownMesh());
  // brake lights on both sides of the rear bumper
  const lamp = new THREE.BoxGeometry(0.2, 0.09, 0.05);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(lamp, tail);
    m.position.set(s * 0.44, 0.42, -1.2);
    body.add(m);
  }
  const wheels = [[1, FRONT, k.front], [-1, FRONT, k.front], [1, REAR, k.rear], [-1, REAR, k.rear]].map(([s, at, geo]) => {
    const a = at as typeof FRONT, holder = new THREE.Group(), spinner = new THREE.Group(), w = new THREE.Mesh(geo as THREE.BufferGeometry, dull);
    holder.position.set((s as number) * a.x, a.r, a.z);
    if ((s as number) < 0) w.rotation.y = Math.PI;
    spinner.add(w);
    holder.add(spinner);
    return holder;
  });
  return { body, wheels, materials: [paint], height: 2.4, wheelRadius: (FRONT.r + REAR.r) / 2 };
}
