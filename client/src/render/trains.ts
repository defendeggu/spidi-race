import * as THREE from 'three';
import { FREIGHT_CARS, SBAHN_CARS } from '@spidi/shared';
import { bar, Mass, OWN, rod, type V3 } from './buildingParts';

/**
 * The trains of the practice town: a commuter train and a freight train in a free design, one geometry with
 * vertex colours per car. Metres, wheels on y = 0, front towards +z; the lengths come from the timetable.
 */

const T = {
  red: new THREE.Color('#c62a2f'), white: new THREE.Color('#eef0ef'), dark: new THREE.Color('#33383d'), black: new THREE.Color('#1f2225'), roof: new THREE.Color('#a4abb0'),
  steel: new THREE.Color('#8c949a'), wheel: new THREE.Color('#5b5650'), glassLow: new THREE.Color('#1c2a35'), glassTop: new THREE.Color('#4d6a7d'), lamp: new THREE.Color('#fff7d6'),
  amber: new THREE.Color('#f2a51d'), green: new THREE.Color('#2f6b4c'), cream: new THREE.Color('#e9dfc3'), yellow: new THREE.Color('#e9b820'), tank: new THREE.Color('#c9ced1'), wood: new THREE.Color('#75604a'),
};

/** frame, two axles and springs under one end of a car */
function bogie(m: Mass, z: number) {
  for (const s of [-1, 1]) {
    m.box(s * 1 - 0.09, s * 1 + 0.09, 0.38, 0.72, z - 1.15, z + 1.15, T.dark, OWN, true);
    m.box(s * 1.02 - 0.13, s * 1.02 + 0.13, 0.5, 0.85, z - 0.25, z + 0.25, T.steel, OWN, true);
    for (const a of [-0.75, 0.75]) {
      rod(m, [s * 0.68, 0.43, z + a], [s * 0.82, 0.43, z + a], 0.43, 0.43, 14, T.wheel, T.steel);
      m.box(s * 1.02 - 0.12, s * 1.02 + 0.12, 0.3, 0.56, z + a - 0.16, z + a + 0.16, T.black, OWN, true);
    }
  }
  for (const a of [-0.75, 0.75]) rod(m, [-0.68, 0.43, z + a], [0.68, 0.43, z + a], 0.08, 0.08, 6, T.wheel);
  m.box(-0.9, 0.9, 0.5, 0.75, z - 0.3, z + 0.3, T.dark, OWN, true);
}

function buffers(m: Mass, L: number) {
  for (const q of [-1, 1]) {
    for (const s of [-0.85, 0.85]) {
      rod(m, [s, 1.05, q * (L - 0.32)], [s, 1.05, q * (L - 0.1)], 0.1, 0.1, 8, T.steel);
      rod(m, [s, 1.05, q * (L - 0.1)], [s, 1.05, q * L], 0.22, 0.22, 10, T.dark, T.dark);
    }
    m.box(-0.1, 0.1, 0.92, 1.12, q > 0 ? L - 0.3 : -L, q > 0 ? L : -L + 0.3, T.black, OWN, true);
  }
}

// ------------------------------------------------------------------ commuter train

/** cross section from the skirt to the ridge: half width and height */
const ROWS: [number, number][] = [[1.36, 0.42], [1.5, 0.92], [1.55, 1.4], [1.55, 1.95], [1.51, 2.95], [1.43, 3.35], [1.1, 3.72], [0.55, 3.9], [0, 3.94]];
const GLASS = 3;
const PAINT = [T.dark, T.red, T.white, T.glassLow, T.white, T.roof, T.roof, T.roof];

function railcar(length: number, cab: boolean) {
  const m = new Mass(), L = length / 2 - 0.12, n = ROWS.length - 1;
  // the nose leans back above the lamps and is a little narrower
  const back = (y: number) => (y < 1.4 ? (1.4 - y) * 0.12 : (y - 1.4) * 0.5);
  const at = (row: number, s: number, st: number): V3 => {
    const [w, y] = ROWS[row];
    if (st === 0) return [s * w, y, -L];
    if (st === 1) return [s * w, y, cab ? L - 1.7 : L];
    return [s * w * 0.8, y, L - back(y)];
  };
  for (let r = 0; r < n; r++) {
    const c = PAINT[r], hi = r === GLASS ? T.glassTop : c;
    for (let st = 0; st < (cab ? 2 : 1); st++) {
      m.quad(at(r, 1, st + 1), at(r, 1, st), at(r + 1, 1, st), at(r + 1, 1, st + 1), c, OWN, hi);
      m.quad(at(r, -1, st), at(r, -1, st + 1), at(r + 1, -1, st + 1), at(r + 1, -1, st), c, OWN, hi);
    }
    // the ends: nose with the windscreen, dark gangway end
    const f = cab ? 2 : 1, front = cab ? (r === 4 ? T.dark : c) : T.dark;
    m.quad(at(r, -1, f), at(r, 1, f), at(r + 1, 1, f), at(r + 1, -1, f), front, OWN, cab ? hi : T.dark);
    m.quad(at(r, 1, 0), at(r, -1, 0), at(r + 1, -1, 0), at(r + 1, 1, 0), r > 4 ? T.roof : T.dark);
  }
  m.quad([-1.36, 0.42, -L], [1.36, 0.42, -L], [1.36, 0.42, L - 1.5], [-1.36, 0.42, L - 1.5], T.black);
  // panels on the sides: they follow the rows of the cross section
  const panel = (z0: number, z1: number, r0: number, r1: number, out: number, low: THREE.Color, high = low) => {
    for (let r = r0; r < r1; r++) for (const s of [-1, 1]) {
      const p = (row: number, z: number): V3 => [s * (ROWS[row][0] + out), ROWS[row][1], z];
      if (s > 0) m.quad(p(r, z1), p(r, z0), p(r + 1, z0), p(r + 1, z1), low, OWN, high);
      else m.quad(p(r, z0), p(r, z1), p(r + 1, z1), p(r + 1, z0), low, OWN, high);
    }
  };
  const end = cab ? L - 1.75 : L - 0.35, doors = cab ? [-L * 0.45, L * 0.25] : [-L * 0.5, L * 0.5];
  const free = (z: number) => doors.every((d) => Math.abs(z - d) > 0.95);
  for (let z = -L + 0.35; z <= end + 0.01; z += (end + L - 0.35) / Math.round((end + L) / 1.25)) if (free(z)) panel(z - 0.07, z + 0.07, GLASS, GLASS + 1, 0.012, T.white);
  panel(-L, -L + 0.3, GLASS, GLASS + 1, 0.012, T.white);
  for (const d of doors) {
    for (const k of [-1, 1]) {
      const a = d + (k < 0 ? -0.7 : 0.02), b = d + (k < 0 ? -0.02 : 0.7);
      panel(a, b, 1, GLASS, 0.03, T.red);
      panel(a, a + 0.12, GLASS, GLASS + 1, 0.03, T.red);
      panel(b - 0.12, b, GLASS, GLASS + 1, 0.03, T.red);
      panel(a + 0.12, b - 0.12, GLASS, GLASS + 1, 0.03, T.glassLow, T.glassTop);
      panel(a, b, GLASS + 1, GLASS + 2, 0.03, T.red);
    }
    for (const s of [-1, 1]) m.box(s * 1.5 - 0.12, s * 1.5 + 0.12, 0.82, 0.9, d - 0.75, d + 0.75, T.yellow, OWN, true);
  }
  // roof: air conditioning, on the middle cars the current collector
  m.box(-0.75, 0.75, 3.75, 4.08, -L * 0.75, -L * 0.75 + 1.7, T.steel);
  if (!cab) {
    for (const s of [-0.45, 0.45]) {
      m.box(s - 0.05, s + 0.05, 3.85, 4.05, 0.2, 2, T.dark);
      bar(m, [s, 4.05, 0.4], [s * 0.8, 4.65, 1.6], 0.035, T.dark);
      bar(m, [s * 0.8, 4.65, 1.6], [s * 0.8, 5.2, 0.7], 0.03, T.dark);
    }
    m.box(-0.85, 0.85, 5.18, 5.24, 0.55, 0.85, T.black, OWN, true);
  } else {
    // lamps, destination and wiper on the nose, coupling below
    const z = L - back(1.15);
    for (const s of [-1, 1]) {
      m.box(s * 0.92 - 0.2, s * 0.92 + 0.2, 1.05, 1.27, z - 0.2, z + 0.05, T.lamp, OWN, true);
      m.box(s * 0.62 - 0.08, s * 0.62 + 0.08, 1.09, 1.23, z - 0.2, z + 0.045, T.dark, OWN, true);
    }
    m.box(-0.5, 0.5, 3.0, 3.24, L - back(3.0) - 0.25, L - back(3.0) + 0.02, T.amber, OWN, true);
    bar(m, [0.1, 2, L - back(2) + 0.03], [0.55, 2.7, L - back(2.7) + 0.03], 0.02, T.black);
    m.box(-0.16, 0.16, 0.6, 0.85, L - 0.4, L + 0.1, T.black, OWN, true);
  }
  for (const q of [-1, 1]) bogie(m, q * (L - 1.75));
  m.box(-1.1, 1.1, 0.35, 0.8, -0.9, 0.9, T.dark, OWN, true);
  return m.geometry(1);
}

// ------------------------------------------------------------------ freight train

/** Diesel shunter: long bonnet in front of the cab, walkway with handrails, warning stripes. */
function locomotive(length: number) {
  const m = new Mass(), L = length / 2 - 0.1, F = L - 0.35;
  m.box(-1.45, 1.45, 0.9, 1.25, -F, F, T.dark, OWN, true);
  for (const q of [-1, 1]) for (let k = 0; k < 8; k++) {
    const x = -1.44 + k * 0.36, z = q * F;
    m.box(x, x + 0.36, 0.72, 1.25, Math.min(z, z + q * 0.06), Math.max(z, z + q * 0.06), k % 2 ? T.black : T.yellow, OWN, true);
  }
  buffers(m, L);
  const cab0 = -2.35, cab1 = -0.35;
  // bonnets with a light stripe and vents
  for (const [z0, z1, top] of [[cab1, F - 0.45, 2.75], [-F + 0.45, cab0, 2.35]]) {
    m.box(-0.98, 0.98, 1.25, 1.75, z0, z1, T.green);
    m.box(-0.98, 0.98, 1.75, 1.95, z0, z1, T.cream);
    m.box(-0.98, 0.98, 1.95, top, z0, z1, T.green);
    m.box(-0.75, 0.75, top, top + 0.12, z0 + 0.1, z1 - 0.12, T.dark);
    for (let z = z0 + 0.35; z < z1 - 0.7; z += 0.85) for (const s of [-1, 1]) {
      m.box(s * 0.99 - 0.02, s * 0.99 + 0.02, 1.32, 1.7, z, z + 0.62, T.dark, OWN, true);
      m.box(s * 0.99 - 0.02, s * 0.99 + 0.02, 2.02, top - 0.12, z, z + 0.62, T.green, OWN, true);
    }
  }
  m.box(-0.6, 0.6, 1.9, 2.55, F - 0.46, F - 0.4, T.black);
  for (const s of [-0.75, 0.75]) {
    rod(m, [s, 1.5, F - 0.5], [s, 1.5, F - 0.38], 0.13, 0.13, 10, T.steel, T.lamp);
    rod(m, [s, 1.5, -F + 0.5], [s, 1.5, -F + 0.38], 0.13, 0.13, 10, T.steel, T.lamp);
  }
  rod(m, [0, 2.8, 1.3], [0, 3.35, 1.3], 0.16, 0.2, 10, T.steel, T.black);
  // cab with windows all around
  m.box(-1.38, 1.38, 1.25, 2.35, cab0, cab1, T.green);
  m.box(-1.38, 1.38, 3.35, 3.6, cab0, cab1, T.green);
  m.quad([-1.33, 2.35, cab1 - 0.05], [1.33, 2.35, cab1 - 0.05], [1.33, 3.35, cab1 - 0.05], [-1.33, 3.35, cab1 - 0.05], T.glassLow, OWN, T.glassTop);
  m.quad([1.33, 2.35, cab0 + 0.05], [-1.33, 2.35, cab0 + 0.05], [-1.33, 3.35, cab0 + 0.05], [1.33, 3.35, cab0 + 0.05], T.glassLow, OWN, T.glassTop);
  for (const s of [-1, 1]) {
    const x = s * 1.33, a = s > 0 ? cab1 : cab0, b = s > 0 ? cab0 : cab1;
    m.quad([x, 2.35, a], [x, 2.35, b], [x, 3.35, b], [x, 3.35, a], T.glassLow, OWN, T.glassTop);
    for (const z of [cab0 + 0.09, (cab0 + cab1) / 2, cab1 - 0.09]) m.box(s * 1.31 - 0.08, s * 1.31 + 0.08, 2.35, 3.35, z - 0.09, z + 0.09, T.green);
    for (const z of [cab0 + 0.02, cab1 - 0.02]) m.box(s * 0.45 - 0.05, s * 0.45 + 0.05, 2.35, 3.35, z - 0.04, z + 0.04, T.green);
    // handrails along the walkway, steps
    for (const y of [1.75, 2.2]) bar(m, [s * 1.4, y, cab1 + 0.1], [s * 1.4, y, F - 0.1], 0.025, T.yellow);
    for (let z = cab1 + 0.7; z <= F; z += 1) bar(m, [s * 1.4, 1.25, z - 0.1], [s * 1.4, 2.2, z - 0.1], 0.025, T.yellow);
    m.box(s * 1.35 - 0.15, s * 1.35 + 0.15, 0.45, 0.52, F - 0.6, F - 0.15, T.yellow, OWN, true);
  }
  m.box(-1.5, 1.5, 3.6, 3.72, cab0 - 0.12, cab1 + 0.12, T.cream, OWN, true);
  m.box(-1.1, 1.1, 3.72, 3.84, cab0 + 0.15, cab1 - 0.15, T.cream);
  rod(m, [0.8, 3.84, -0.9], [0.8, 4.02, -0.9], 0.1, 0.08, 8, T.amber, T.amber);
  m.box(-1.15, 1.15, 0.32, 0.9, -0.85, 0.85, T.black, OWN, true);
  for (const q of [-1, 1]) bogie(m, q * (L - 2));
  return m.geometry(1);
}

function flatWagon(m: Mass, L: number) {
  m.box(-1.35, 1.35, 0.95, 1.18, -L + 0.35, L - 0.35, T.dark, OWN, true);
  m.box(-0.35, 0.35, 0.6, 0.95, -L + 1, L - 1, T.black, OWN, true);
  buffers(m, L);
  for (const q of [-1, 1]) bogie(m, q * (L - 1.75));
}

function containerWagon(length: number, color: string) {
  const m = new Mass(), L = length / 2 - 0.1, c = new THREE.Color(color), rib = c.clone().multiplyScalar(0.8), frame = c.clone().multiplyScalar(0.62);
  flatWagon(m, L);
  const H = L - 0.55, y0 = 1.22, y1 = 3.81, w = 1.22;
  m.box(-w, w, y0, y1, -H, H, rib, OWN, true);
  // corrugated sides, frame and doors
  for (let k = 0, n = Math.round((2 * H - 0.3) / 0.42); k < n; k++) {
    const z = -H + 0.15 + (k + 0.15) * 0.42;
    for (const s of [-1, 1]) m.box(s * w - 0.05, s * w + 0.05, y0 + 0.16, y1 - 0.14, z, z + 0.26, c);
    m.box(-w + 0.1, w - 0.1, y1, y1 + 0.03, z, z + 0.26, c);
  }
  for (const s of [-1, 1]) {
    for (const [a, b] of [[y0, y0 + 0.15], [y1 - 0.13, y1 + 0.03]]) m.box(s * w - 0.06, s * w + 0.06, a, b, -H, H, frame, OWN, true);
    for (const q of [-1, 1]) m.box(s * w - 0.07, s * w + 0.07, y0, y1 + 0.03, q * H - 0.08, q * H + 0.08, frame);
  }
  for (const q of [-1, 1]) for (const x of [-0.85, -0.3, 0.3, 0.85]) bar(m, [x, y0 + 0.1, q * (H + 0.05)], [x, y1 - 0.1, q * (H + 0.05)], 0.03, T.steel);
  m.box(-0.02, 0.02, y0, y1, -H - 0.02, -H, T.black);
  return m.geometry(1);
}

function tankWagon(length: number) {
  const m = new Mass(), L = length / 2 - 0.1, H = L - 0.75, y = 2.55, r = 1.27, n = 18;
  flatWagon(m, L);
  const rings = 5;
  for (let k = 0; k < rings; k++) rod(m, [0, y, -H + (2 * H * k) / rings], [0, y, -H + (2 * H * (k + 1)) / rings], r, r, n, k === 2 ? T.amber : k % 2 ? T.tank : T.white);
  for (const q of [-1, 1]) {
    rod(m, [0, y, q * H], [0, y, q * (H + 0.22)], r, r * 0.72, n, T.tank);
    rod(m, [0, y, q * (H + 0.22)], [0, y, q * (H + 0.32)], r * 0.72, 0.02, n, T.tank);
    rod(m, [0, y, q * H * 0.62 - 0.08], [0, y, q * H * 0.62 + 0.08], r + 0.04, r + 0.04, n, T.dark, T.dark);
    m.box(-1.05, 1.05, 1.15, 1.75, q * H * 0.62 - 0.18, q * H * 0.62 + 0.18, T.dark);
  }
  rod(m, [0, y + r - 0.1, 0], [0, y + r + 0.32, 0], 0.42, 0.42, 12, T.steel, T.dark);
  m.box(-0.45, 0.45, y + r + 0.02, y + r + 0.07, -H * 0.8, H * 0.8, T.wood, OWN, true);
  for (const s of [-1, 1]) for (const z of [-0.22, 0.22]) bar(m, [s * 1.36, 1.1, z], [s * 0.6, y + r * 0.95, z], 0.03, T.steel);
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
    const t = (k + 0.5) / 6, x = s * (1.36 - 0.76 * t), h = 1.1 + (y + r * 0.95 - 1.1) * t;
    bar(m, [x, h, -0.22], [x, h, 0.22], 0.025, T.steel);
  }
  return m.geometry(1);
}

export interface TrainCar {
  geometry: THREE.BufferGeometry;
  /** drawn turned around (the cab at the other end) */
  flip: boolean;
}

/** All cars in the order of the timetable: the first one leads. */
export function trainCars(id: 'sbahn' | 'freight'): TrainCar[] {
  if (id === 'sbahn') {
    const cab = railcar(SBAHN_CARS[0], true), middle = railcar(SBAHN_CARS[1], false);
    return SBAHN_CARS.map((_, i, all) => ({ geometry: i === 0 || i === all.length - 1 ? cab : middle, flip: i === all.length - 1 }));
  }
  const colors = ['#2f66a8', '#b8342c', '#3f8f58', '', '#d8862a'];
  return FREIGHT_CARS.map((length, i) => ({ geometry: i === 0 ? locomotive(length) : colors[i - 1] ? containerWagon(length, colors[i - 1]) : tankWagon(length), flip: false }));
}
