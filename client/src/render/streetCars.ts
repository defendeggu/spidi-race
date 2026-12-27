import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { curve, Parts, Shell } from './bodywork';
import { paintMat, plasticMat } from './carPaint';
import { tiles } from './tiles';

/**
 * The everyday cars of the town (traffic, parked cars, town cars) and some race cars: free designs without brand
 * marks, built from the light version of our body shells. Each model is built once and shared by all its cars:
 * about 3000 triangles in four geometries (paint, glass, details with vertex colours, tail lamps) plus the wheel.
 */

/** Marker materials: they only sort the parts; the real materials are made by CarVisual and for the parked cars in townWorld.ts. */
const mark = (color: string) => new THREE.MeshBasicMaterial({ color });
const PAINT = mark('#ffffff'), GLASS = mark('#141e26'), TAIL = mark('#a01414');
const TRIM = mark('#1b1e20'), TYRE = mark('#191a1c'), CHROME = mark('#c3cacf'), LAMP = mark('#eef4f6'), PLATE = mark('#e9e9e4');
const WHITE = mark('#f3f3ef'), YELLOW = mark('#f5c91c'), BLUE = mark('#1d58c9'), SILVER = mark('#a9b1b7'), AMBER = mark('#ef8a12'), CROSS = mark('#d0202a');

export interface StreetCar {
  paint: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  detail: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
  /** wheel with its outside towards +X */
  wheel: THREE.BufferGeometry;
  /** x (left-hand side), front and rear axle, radius */
  axles: { x: number; front: number; rear: number; r: number };
  length: number;
  height: number;
}

/** Side view of a car: z forward, y up, metres. */
interface Look {
  /** half length and half width */
  L: number;
  W: number;
  front: number;
  rear: number;
  r: number;
  /** foot of the windscreen, front and rear end of the roof, foot of the rear window: [z, y] */
  cowl: [number, number];
  roof: [number, number];
  roofEnd: [number, number];
  deck: [number, number];
  /** top of the front and the rear end */
  nose: number;
  stern: number;
  /** half width of the roof */
  roofW: number;
  sill?: number;
  /** z of the pillars between the side windows */
  pillars: number[];
  /** closed sides behind this z (delivery van, ambulance) */
  windowsTo?: number;
  /** rear window in spite of closed sides */
  rearWindow?: boolean;
  rim?: 'five' | 'steel' | 'ten';
  /** dark plastic on sills and wheel arches */
  rugged?: boolean;
}

type Poly = [number, number][];

/** Body, windows, lamps, bumpers and doors that all cars have in common. */
function basic(p: Parts, c: Look) {
  const sill = c.sill ?? 0.27, waist = Math.min(c.cowl[1], c.deck[1]) + 0.01, roofY = c.roof[1];
  const arches = [c.front, c.rear].map((z) => ({ z, y: c.r, r: c.r + 0.055 }));
  const line: Poly = [[-c.L, c.stern - 0.05], [-c.L + 0.09, c.stern], c.deck, c.roofEnd, [(c.roof[0] + c.roofEnd[0]) / 2, roofY + 0.015], c.roof, c.cowl, [(c.cowl[0] + c.L) / 2, (c.cowl[1] + c.nose) / 2 + 0.03], [c.L - 0.12, c.nose], [c.L, c.nose - 0.07]];
  const top = curve(line.filter((q, i) => i === 0 || q[0] > line[i - 1][0] + 0.001), false);
  const wide = curve([[sill, c.W * 0.95], [0.5, c.W], [waist - 0.12, c.W * 0.985], [waist, c.W * 0.95], [roofY, c.roofW]], false);
  const plan = curve([[-c.L, 0.93], [-c.L + 0.45, 1], [c.L - 0.7, 1], [c.L, 0.9]], false);
  const shell = new Shell({
    rear: -c.L, front: c.L, arches, crown: 0.02, top, corners: line.map((q) => q[0]).concat(c.L - 0.7, -c.L + 0.45),
    levels: [0.5, waist - 0.12, waist], sill: () => sill, half: (z, y) => wide(y) * plan(z), edge: () => 0.07,
    bend: (v) => {
      const f = Math.max(0, (v.z - (c.L - 0.6)) / 0.6), b = Math.max(0, (-c.L + 0.5 - v.z) / 0.5), q = (v.x / c.W) ** 2;
      v.z += -f * f * (0.16 * q + 0.1 * Math.max(0, v.y - 0.5)) + b * b * (0.09 * q);
    },
  });
  p.mesh(shell.geometry(0.5), PAINT);
  // underbody and wheel houses
  p.mesh(new THREE.BoxGeometry(c.W * 1.7, 0.14, c.L * 1.86), TRIM, 0, sill + 0.05, 0);
  for (const a of arches) p.mesh(new THREE.BoxGeometry(c.W * 1.82, c.r + 0.12, a.r * 2.02), TRIM, 0, c.r + 0.1, a.z);

  // windows: the glass follows the slope of the windscreen and the rear window
  const lerp = (a: [number, number], b: [number, number], y: number) => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1);
  const lo = waist + 0.035, hi = roofY - 0.105;
  const zf = (y: number) => lerp(c.cowl, c.roof, y) - 0.13, zr = (y: number) => Math.max(c.windowsTo ?? -99, lerp(c.deck, c.roofEnd, y) + 0.13);
  const cuts = [...c.pillars].sort((a, b) => b - a), n = cuts.length;
  for (let i = 0; i <= n; i++) {
    const f0 = i ? cuts[i - 1] - 0.035 : zf(lo), f1 = i ? cuts[i - 1] - 0.035 : zf(hi), r0 = i < n ? cuts[i] + 0.035 : zr(lo), r1 = i < n ? cuts[i] + 0.035 : zr(hi);
    if (Math.min(f0 - r0, f1 - r1) > 0.08 || f0 - r0 > 0.25) p.onSide(shell, [[r0, lo], [f0, lo], [Math.max(f1, r1 + 0.03), hi], [r1, hi]], GLASS, 0.014, [-1, 1], 3, 6);
  }
  const wB = c.W * 0.95 * 0.86, wT = c.roofW - 0.12;
  const screen = (foot: [number, number], head: [number, number], a: number) => {
    const z0 = foot[0] + (head[0] - foot[0]) * 0.07, z1 = foot[0] + (head[0] - foot[0]) * a;
    const poly: Poly = [[-wB, z0], [wB, z0], [wT, z1], [-wT, z1]];
    // the distance to the body is measured upwards: steep panes need more of it
    p.onTop(shell, poly, GLASS, 0.016 * Math.hypot(1, (head[1] - foot[1]) / (head[0] - foot[0])), 3, 4);
  };
  screen(c.cowl, c.roof, 0.93);
  if (c.windowsTo === undefined || c.rearWindow) screen(c.deck, c.roofEnd, 0.9);

  // face: grille, lamps with a dark frame, lower intake, plate
  const h = c.nose - 0.09;
  p.onNose(shell, [[-c.W * 0.42, h - 0.15], [c.W * 0.42, h - 0.15], [c.W * 0.46, h - 0.01], [-c.W * 0.46, h - 0.01]], TRIM, 0.012, 2, 4);
  p.onNose(shell, [[-c.W * 0.42, h - 0.085], [c.W * 0.42, h - 0.085], [c.W * 0.42, h - 0.065], [-c.W * 0.42, h - 0.065]], CHROME, 0.022, 1, 4);
  const lamp: Poly = [[c.W * 0.48, h - 0.14], [c.W * 0.82, h - 0.11], [c.W * 0.85, h + 0.02], [c.W * 0.5, h]];
  for (const s of [-1, 1]) p.onNose(shell, lamp.map(([x, y]) => [s * x, y]), LAMP, 0.016, 3, 3);
  p.onNose(shell, [[-c.W * 0.62, sill + 0.05], [c.W * 0.62, sill + 0.05], [c.W * 0.54, sill + 0.17], [-c.W * 0.54, sill + 0.17]], TRIM, 0.012, 2, 4);
  p.onNose(shell, [[-0.26, sill + 0.15], [0.26, sill + 0.15], [0.26, sill + 0.26], [-0.26, sill + 0.26]], PLATE, 0.026, 1, 2);
  // rear: lamps, plate, dark bumper insert
  const t = c.stern - 0.1;
  const tail: Poly = [[c.W * 0.5, t - 0.15], [c.W * 0.86, t - 0.15], [c.W * 0.86, t], [c.W * 0.5, t]];
  for (const s of [-1, 1]) p.onTail(shell, tail.map(([x, y]) => [s * x, y]), TAIL, 0.016, 2, 3);
  p.onTail(shell, [[-0.26, t - 0.16], [0.26, t - 0.16], [0.26, t - 0.05], [-0.26, t - 0.05]], PLATE, 0.02, 1, 2);
  p.onTail(shell, [[-c.W * 0.7, sill + 0.03], [c.W * 0.7, sill + 0.03], [c.W * 0.74, sill + 0.15], [-c.W * 0.74, sill + 0.15]], TRIM, 0.012, 1, 4);

  // sides: sill, door seams, handles, mirrors
  const inner = [c.rear + arches[1].r + 0.03, c.front - arches[0].r - 0.03];
  p.onSide(shell, [[inner[0], sill + 0.005], [inner[1], sill + 0.005], [inner[1], sill + (c.rugged ? 0.17 : 0.08)], [inner[0], sill + (c.rugged ? 0.17 : 0.08)]], TRIM, 0.014, [-1, 1], 1, 2);
  if (c.rugged) for (const a of arches) p.arch(shell, a, 0.06, 0.025, TRIM);
  const doors = [Math.min(inner[1] - 0.02, c.cowl[0] - 0.12), ...cuts.filter((z) => z > (c.windowsTo ?? -99))];
  for (const z of doors) if (z > inner[0]) p.onSide(shell, [[z - 0.006, sill + 0.1], [z + 0.006, sill + 0.1], [z + 0.006, waist], [z - 0.006, waist]], TRIM, 0.01, [-1, 1], 3, 1);
  for (const z of doors.slice(1)) for (const s of [-1, 1]) {
    const at = shell.side(s, z + 0.16, waist - 0.1, 0.012);
    p.mesh(new THREE.BoxGeometry(0.03, 0.03, 0.17), CHROME, at.x, at.y, at.z);
  }
  for (const s of [-1, 1]) {
    const at = shell.side(s, zf(lo) - 0.1, lo + 0.04, 0.09);
    p.mesh(new THREE.BoxGeometry(0.2, 0.13, 0.1), PAINT, at.x, at.y + 0.03, at.z);
    p.mesh(new THREE.BoxGeometry(0.16, 0.09, 0.01), GLASS, at.x, at.y + 0.03, at.z - 0.055);
  }
  return { shell, waist, sill };
}

const box = (p: Parts, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => p.mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);

/** Light bar with two blue lamps. */
function lightBar(p: Parts, y: number, z: number, w: number) {
  box(p, w, 0.07, 0.26, 0, y + 0.035, z, TRIM);
  for (const s of [-1, 1]) box(p, w * 0.42, 0.12, 0.24, s * w * 0.27, y + 0.12, z, BLUE);
  box(p, w * 0.12, 0.1, 0.22, 0, y + 0.11, z, WHITE);
}

const SEDAN: Look = {
  L: 2.2, W: 0.9, front: 1.36, rear: -1.32, r: 0.325, cowl: [0.92, 0.93], roof: [0.2, 1.42], roofEnd: [-0.95, 1.4], deck: [-1.55, 1.0],
  nose: 0.76, stern: 0.97, roofW: 0.66, pillars: [-0.18], rim: 'ten',
};

const VAN: Look = {
  L: 2.2, W: 0.94, front: 1.42, rear: -1.3, r: 0.33, cowl: [1.62, 1.12], roof: [0.95, 1.9], roofEnd: [-2.06, 1.88], deck: [-2.16, 1.13],
  nose: 0.92, stern: 1.1, roofW: 0.8, sill: 0.29, pillars: [0.42, -0.85], rim: 'steel',
};

const LOOKS: Record<string, { look: Look; extra?: (p: Parts, b: ReturnType<typeof basic>, c: Look) => void }> = {
  sedan: { look: SEDAN },
  taxi: {
    look: { ...SEDAN, rim: 'steel' },
    extra: (p, { shell, waist }, c) => {
      p.box(0.62, 0.17, 0.2, 0, c.roof[1] + 0.12, -0.25, YELLOW, 0.04);
      box(p, 0.5, 0.09, 0.21, 0, c.roof[1] + 0.12, -0.25, TRIM);
      // two rows of chequers along the doors
      for (let k = 0; k < 14; k++) {
        const z = -0.86 + k * 0.125, y = waist - 0.27 + (k % 2) * 0.055;
        p.onSide(shell, [[z, y], [z + 0.125, y], [z + 0.125, y + 0.055], [z, y + 0.055]], TRIM, 0.012, [-1, 1], 1, 1);
      }
    },
  },
  police: {
    look: { ...SEDAN, L: 2.35, front: 1.44, rear: -1.4, stern: 0.99, rim: 'steel' },
    extra: (p, { shell, waist }, c) => {
      lightBar(p, c.roof[1] + 0.02, -0.15, 1.15);
      p.onSide(shell, [[-0.96, 0.56], [1.0, 0.56], [1.0, waist - 0.17], [-0.96, waist - 0.17]], BLUE, 0.012, [-1, 1], 2, 3);
      p.onSide(shell, [[-0.96, 0.51], [1.0, 0.51], [1.0, 0.55], [-0.96, 0.55]], YELLOW, 0.012, [-1, 1], 1, 3);
      p.onTop(shell, [[-0.6, 1.25], [0.6, 1.25], [0.58, 1.75], [-0.58, 1.75]], BLUE, 0.012, 2, 4);
      p.tube([[-0.5, 0.36, 2.33], [-0.42, 0.66, 2.4], [0.42, 0.66, 2.4], [0.5, 0.36, 2.33]], 0.025, TRIM, 0.05, 5);
    },
  },
  'hatchback-sports': {
    look: {
      L: 2.05, W: 0.9, front: 1.3, rear: -1.27, r: 0.335, cowl: [0.92, 0.91], roof: [0.25, 1.37], roofEnd: [-1.35, 1.33], deck: [-1.84, 0.97],
      nose: 0.74, stern: 0.95, roofW: 0.67, pillars: [-0.35], rim: 'five',
    },
    extra: (p, _b, c) => {
      box(p, 1.2, 0.04, 0.24, 0, c.roofEnd[1] + 0.015, c.roofEnd[0] - 0.06, PAINT);
      for (const s of [-1, 1]) p.disc(0.045, 0.1, s * 0.5, 0.31, -c.L - 0.01, CHROME);
    },
  },
  suv: {
    look: {
      L: 2.2, W: 0.95, front: 1.36, rear: -1.34, r: 0.385, cowl: [0.95, 1.13], roof: [0.42, 1.72], roofEnd: [-1.86, 1.69], deck: [-2.08, 1.16],
      nose: 0.98, stern: 1.12, roofW: 0.73, sill: 0.36, pillars: [-0.12, -1.0], rim: 'five', rugged: true,
    },
    extra: (p, _b, c) => {
      for (const s of [-1, 1]) {
        box(p, 0.045, 0.035, 1.9, s * 0.62, c.roof[1] + 0.065, -0.72, SILVER);
        for (const z of [0.15, -0.72, -1.6]) box(p, 0.04, 0.07, 0.07, s * 0.62, c.roof[1] + 0.025, z, SILVER);
      }
    },
  },
  'suv-luxury': {
    look: {
      L: 2.4, W: 0.98, front: 1.5, rear: -1.45, r: 0.4, cowl: [0.98, 1.12], roof: [0.38, 1.7], roofEnd: [-1.75, 1.63], deck: [-2.2, 1.17],
      nose: 1.0, stern: 1.13, roofW: 0.72, sill: 0.34, pillars: [-0.15, -1.1], rim: 'ten',
    },
    extra: (p, { shell, waist }, c) => {
      p.onSide(shell, [[-1.95, waist + 0.005], [0.8, waist + 0.005], [0.8, waist + 0.028], [-1.95, waist + 0.028]], CHROME, 0.014, [-1, 1], 1, 4);
      p.onTop(shell, [[-0.45, -1.2], [0.45, -1.2], [0.45, 0.15], [-0.45, 0.15]], GLASS, 0.012, 2, 4);
      box(p, 1.0, 0.05, 0.03, 0, 0.42, c.L + 0.02, CHROME);
    },
  },
  'sedan-sports': {
    look: {
      L: 2.25, W: 0.94, front: 1.38, rear: -1.33, r: 0.335, cowl: [0.72, 0.84], roof: [-0.08, 1.23], roofEnd: [-0.78, 1.21], deck: [-1.68, 0.93],
      nose: 0.66, stern: 0.92, roofW: 0.62, sill: 0.22, pillars: [-0.62], rim: 'five',
    },
    extra: (p, _b, c) => {
      box(p, 1.55, 0.035, 0.26, 0, 1.06, -c.L + 0.2, PAINT);
      for (const s of [-1, 1]) {
        box(p, 0.04, 0.14, 0.14, s * 0.55, 0.98, -c.L + 0.24, TRIM);
        p.disc(0.05, 0.1, s * 0.45, 0.29, -c.L - 0.01, CHROME);
      }
    },
  },
  van: {
    look: VAN,
    extra: (p, { shell }) => p.onSide(shell, [[-1.95, 1.02], [-0.5, 1.02], [-0.5, 1.045], [-1.95, 1.045]], TRIM, 0.014, [-1, 1], 1, 2),
  },
  ambulance: {
    look: { ...VAN, pillars: [0.42], windowsTo: -0.35, rearWindow: true },
    extra: (p, { shell }) => {
      // red band with a yellow line below, red cross on a white field behind the side window
      const field = (z0: number, y0: number, z1: number, y1: number, m: THREE.Material, out: number) => p.onSide(shell, [[z0, y0], [z1, y0], [z1, y1], [z0, y1]], m, out, [-1, 1], 3, 5);
      field(-2.0, 0.8, 1.5, 0.93, CROSS, 0.034);
      field(-2.0, 0.745, 1.5, 0.785, YELLOW, 0.034);
      field(-1.36, 1.34, -0.86, 1.48, CROSS, 0.016);
      field(-1.18, 1.16, -1.04, 1.66, CROSS, 0.018);
    },
  },
  delivery: {
    look: {
      L: 2.45, W: 0.95, front: 1.58, rear: -1.45, r: 0.36, cowl: [1.72, 1.2], roof: [1.2, 1.92], roofEnd: [0.62, 1.92], deck: [0.5, 1.21],
      nose: 1.0, stern: 0.72, roofW: 0.8, sill: 0.33, pillars: [], windowsTo: 0.78, rim: 'steel',
    },
    extra: (p) => {
      // loading box with corner profiles, roller door and marker lamps
      p.box(2.06, 1.82, 2.98, 0, 1.63, -0.97, WHITE, 0.03);
      for (const s of [-1, 1]) {
        for (const y of [0.76, 2.5]) box(p, 0.05, 0.07, 2.96, s * 1.02, y, -0.97, SILVER);
        box(p, 0.02, 0.5, 2.5, s * 1.032, 1.5, -0.97, PAINT);
        box(p, 0.02, 0.05, 0.1, s * 1.045, 0.8, 0.3, AMBER);
        box(p, 0.24, 0.14, 0.03, s * 0.84, 0.58, -2.47, TAIL);
      }
      for (let k = 0; k < 6; k++) box(p, 1.76, 0.235, 0.03, 0, 0.93 + k * 0.255, -2.47, SILVER);
      box(p, 1.9, 0.1, 0.12, 0, 0.44, -2.45, TRIM);
    },
  },
  truck: {
    look: {
      L: 2.5, W: 0.97, front: 1.6, rear: -1.5, r: 0.4, cowl: [0.95, 1.14], roof: [0.4, 1.72], roofEnd: [-0.62, 1.7], deck: [-0.76, 1.12],
      nose: 1.02, stern: 1.08, roofW: 0.73, sill: 0.4, pillars: [-0.1], rim: 'five', rugged: true,
    },
    extra: (p, _b, c) => {
      // loading bed: dark liner on the deck between raised rails
      box(p, 1.5, 0.03, 1.5, 0, 1.125, -1.6, TRIM);
      for (const s of [-1, 1]) box(p, 0.1, 0.07, 1.6, s * 0.79, 1.14, -1.6, PAINT);
      p.tube([[-0.66, 1.1, -0.9], [-0.6, 1.62, -0.95], [0.6, 1.62, -0.95], [0.66, 1.1, -0.9]], 0.035, SILVER, 0.05, 6);
      box(p, 1.2, 0.09, 0.06, 0, 0.5, c.L + 0.03, SILVER);
    },
  },
  firetruck: {
    look: {
      L: 3, W: 1.08, front: 1.95, rear: -1.65, r: 0.47, cowl: [2.72, 1.42], roof: [2.5, 2.38], roofEnd: [0.86, 2.38], deck: [0.8, 1.42],
      nose: 1.3, stern: 1.1, roofW: 0.98, sill: 0.45, pillars: [1.62], windowsTo: 0.98, rim: 'steel',
    },
    extra: (p, { shell }, c) => {
      p.box(2.18, 1.72, 3.72, 0, 1.72, -1.12, PAINT, 0.04);
      for (const s of [-1, 1]) {
        // roller shutters of the equipment lockers, white band, ladder rail
        for (const z of [0.05, -1.05, -2.2]) {
          box(p, 0.03, 0.92, 0.96, s * 1.092, 1.83, z, SILVER);
          for (let k = 1; k < 5; k++) box(p, 0.034, 0.012, 0.96, s * 1.093, 1.37 + k * 0.184, z, TRIM);
        }
        box(p, 0.03, 0.16, 3.6, s * 1.09, 1.18, -1.12, WHITE);
        box(p, 0.032, 0.04, 3.6, s * 1.09, 1.07, -1.12, YELLOW);
        p.onSide(shell, [[1.0, 1.1], [2.5, 1.1], [2.5, 1.26], [1.0, 1.26]], WHITE, 0.014, [s], 1, 3);
        box(p, 0.05, 0.08, 3.3, s * 0.27, 2.7, -0.9, SILVER);
        box(p, 0.26, 0.26, 0.03, s * 0.86, 1.05, -c.L - 0.01, TAIL);
      }
      for (let k = 0; k < 9; k++) box(p, 0.5, 0.04, 0.05, 0, 2.7, 0.55 - k * 0.37, SILVER);
      box(p, 1.5, 1.15, 0.03, 0, 1.85, -c.L + 0.005, SILVER);
      box(p, 2.1, 0.16, 0.2, 0, 0.62, c.L - 0.02, WHITE);
      box(p, 2.1, 0.14, 0.16, 0, 0.58, -c.L, TRIM);
      lightBar(p, c.roof[1] + 0.02, 2.1, 1.6);
    },
  },
};

export const isStreetCar = (model: string) => model in LOOKS;

/** Wheel with 16 sides: rounded tyre, dished rim and spokes on the outside (+X). */
function wheelGeometry(r: number, style: Look['rim']) {
  const g = new THREE.Group(), p = new Parts(g), h = 0.11, rim = r * 0.68;
  const prof = [[rim, -h], [r - 0.03, -h], [r, -h * 0.65], [r, h * 0.65], [r - 0.03, h], [rim, h * 0.95], [rim - 0.02, h * 0.35]].map(([a, b]) => new THREE.Vector2(a, b));
  p.mesh(new THREE.LatheGeometry(prof, 18).rotateZ(-Math.PI / 2), TYRE);
  const plate = new THREE.CircleGeometry(rim, 18).rotateY(Math.PI / 2);
  p.mesh(plate, style === 'steel' ? SILVER : TRIM, h * 0.4, 0, 0);
  p.mesh(new THREE.RingGeometry(rim - 0.03, rim + 0.012, 18).rotateY(Math.PI / 2), SILVER, h * 0.97, 0, 0);
  const n = style === 'five' ? 5 : style === 'ten' ? 10 : 0;
  for (let i = 0; i < n; i++) {
    const m = p.mesh(new THREE.BoxGeometry(0.03, rim - 0.02, n > 5 ? 0.026 : 0.06).translate(0, rim / 2, 0), SILVER, h * 0.72, 0, 0);
    m.rotation.x = (i / n) * Math.PI * 2;
  }
  if (!n) p.mesh(new THREE.RingGeometry(rim * 0.62, rim * 0.8, 18).rotateY(Math.PI / 2), TRIM, h * 0.45, 0, 0);
  p.mesh(new THREE.CylinderGeometry(rim * 0.2, rim * 0.26, 0.05, 10).rotateZ(-Math.PI / 2), n ? SILVER : TRIM, h * 0.8, 0, 0);
  return collect(g, () => true);
}

/** All parts below `root` whose marker passes, as one geometry with vertex colours. */
export function collect(root: THREE.Object3D, pick: (m: THREE.Material) => boolean) {
  root.updateMatrixWorld(true);
  const list: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !pick(o.material)) return;
    const src: THREE.BufferGeometry = o.geometry, g = src.index ? src.toNonIndexed() : src.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.applyMatrix4(o.matrixWorld);
    const c: THREE.Color = o.material.color, col = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < col.length; i += 3) c.toArray(col, i);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(g);
  });
  const out = list.length ? mergeGeometries(list)! : new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3));
  for (const g of list) g.dispose();
  // shared by all cars of the model: CarVisual.dispose leaves it alone
  out.userData.shared = true;
  return out;
}

const cache = new Map<string, StreetCar>();

export function streetCar(model: string): StreetCar {
  const hit = cache.get(model);
  if (hit) return hit;
  const { look, extra } = LOOKS[model], root = new THREE.Group(), p = new Parts(root);
  const base = basic(p, look);
  extra?.(p, base, look);
  const box = new THREE.Box3().setFromObject(root);
  const car: StreetCar = {
    paint: collect(root, (m) => m === PAINT), glass: collect(root, (m) => m === GLASS), tail: collect(root, (m) => m === TAIL),
    detail: collect(root, (m) => m !== PAINT && m !== GLASS && m !== TAIL),
    wheel: wheelGeometry(look.r, look.rim), axles: { x: look.W - 0.12, front: look.front, rear: look.rear, r: look.r },
    length: 2 * look.L, height: box.max.y,
  };
  root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  cache.set(model, car);
  return car;
}

/** Everyday paint colours for traffic and parked cars. */
export const STREET_COLORS = ['#f1f1ed', '#c9ced2', '#8e969c', '#3b4147', '#17191c', '#a3171d', '#1f4a8c', '#2f7fb8', '#23563c', '#8a9a86', '#d8c9a8', '#d2691e', '#6d2331'];
/** Models that always have the same colour. */
const FIXED: Record<string, string> = { taxi: '#f4c20d', police: '#f4f5f3', firetruck: '#c9151b' };

export const streetColor = (model: string, pick: number) => FIXED[model] ?? STREET_COLORS[Math.abs(Math.floor(pick)) % STREET_COLORS.length];

/** length in the streets (m) */
export const streetLength = (model: string) => ({ ambulance: 4.6, delivery: 4.9, police: 4.8, firetruck: 6 })[model] ?? 4.4;

/**
 * Parked cars need no moving parts, so each model takes two draw calls per tile: paint and glass (the car's colour
 * darkens the glass only a little further) and everything else including the wheels.
 */
export function parkedCars(model: string, matrices: THREE.Matrix4[], color?: string): THREE.Object3D[] {
  if (!matrices.length) return [];
  const c = streetCar(model), s = streetLength(model) / c.length, scale = new THREE.Matrix4().makeScale(s, s, s), rest = [c.detail.clone(), c.tail.clone()];
  for (const [side, z] of [[1, c.axles.front], [-1, c.axles.front], [1, c.axles.rear], [-1, c.axles.rear]]) {
    const w = c.wheel.clone();
    if (side < 0) w.rotateY(Math.PI);
    rest.push(w.translate(side * c.axles.x, c.axles.r, z));
  }
  const shiny = mergeGeometries([c.paint, c.glass])!, dull = mergeGeometries(rest)!;
  for (const g of rest) g.dispose();
  const paint = paintMat('#ffffff'), other = plasticMat('#ffffff'), tint = new THREE.Color(), m = new THREE.Matrix4();
  paint.vertexColors = other.vertexColors = true;
  return tiles(matrices, (x) => x).flatMap((part) => [[shiny, paint] as const, [dull, other] as const].map(([geo, mat]) => {
    const mesh = new THREE.InstancedMesh(geo, mat, part.length);
    part.forEach((at, i) => {
      mesh.setMatrixAt(i, m.multiplyMatrices(at, scale));
      const place = Math.round(at.elements[12] * 7 + at.elements[14] * 3);
      if (mat === paint) mesh.setColorAt(i, tint.set(color ?? streetColor(model, place)));
    });
    mesh.computeBoundingSphere();
    return mesh;
  }));
}
