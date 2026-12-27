import * as THREE from 'three';
import { bar, drum, hash, Mass, OWN, rod, ROOF, shade, WALL } from './buildingParts';

/**
 * Obstacles of the skate park: rails, grind boxes, picnic tables and pallets with a few boards lying about. Metres;
 * painted parts take the wall and roof colour of the instance.
 */

const K = {
  steel: new THREE.Color('#aeb5ba'), dark: new THREE.Color('#33373c'), concrete: new THREE.Color('#bab6ad'), light: new THREE.Color('#cfcbc2'), wood: new THREE.Color('#a5764a'), woodDark: new THREE.Color('#7f5836'),
  wheel: new THREE.Color('#efe9da'), black: new THREE.Color('#22252a'), yellow: new THREE.Color('#efc02a'),
};
const DECKS = ['#d8432e', '#2f7fc0', '#3f9a5a', '#e8a02a'].map((c) => new THREE.Color(c));

/** skateboard standing on its wheels, along z */
function board(m: Mass, x: number, y: number, z: number, k: number) {
  const c = DECKS[k % 4], h = y + 0.13;
  m.box(x - 0.11, x + 0.11, h, h + 0.025, z - 0.28, z + 0.28, K.black, OWN, true);
  m.box(x - 0.112, x + 0.112, h - 0.012, h, z - 0.28, z + 0.28, c, OWN, true);
  for (const s of [-1, 1]) {
    // upturned ends
    const a = z + s * 0.28, b = z + s * 0.42;
    const p = (u: number, v: number, w: number): [number, number, number] => [x + u, v, w];
    if (s > 0) {
      m.quad(p(-0.11, h + 0.025, a), p(-0.09, h + 0.09, b), p(0.09, h + 0.09, b), p(0.11, h + 0.025, a), K.black);
      m.quad(p(0.11, h, a), p(0.09, h + 0.065, b), p(-0.09, h + 0.065, b), p(-0.11, h, a), c);
    } else {
      m.quad(p(0.11, h + 0.025, a), p(0.09, h + 0.09, b), p(-0.09, h + 0.09, b), p(-0.11, h + 0.025, a), K.black);
      m.quad(p(-0.11, h, a), p(-0.09, h + 0.065, b), p(0.09, h + 0.065, b), p(0.11, h, a), c);
    }
    for (const q of [-1, 1]) rod(m, [x + q * 0.06, y + 0.045, z + s * 0.2], [x + q * 0.11, y + 0.045, z + s * 0.2], 0.045, 0.045, 7, K.wheel, K.wheel);
    m.box(x - 0.06, x + 0.06, y + 0.04, h - 0.01, z + s * 0.2 - 0.02, z + s * 0.2 + 0.02, K.steel);
  }
}

/** rail on posts with foot plates, 6 m long */
function rail(m: Mass, high: number, posts: number) {
  rod(m, [0, high, -3], [0, high, 3], 0.09, 0.09, 8, K.steel, K.dark);
  // painted sleeve
  rod(m, [0, high, -1.4], [0, high, 1.4], 0.094, 0.094, 8, K.yellow);
  for (let i = 0; i < posts; i++) {
    const z = -2.5 + (5 * i) / (posts - 1);
    m.box(-0.3, 0.3, 0, 0.05, z - 0.2, z + 0.2, K.dark);
    drum(m, 0, z, 0.06, 0.06, 0.05, high - 0.05, 6, K.steel);
    for (const s of [-1, 1]) drum(m, s * 0.22, z, 0.03, 0.03, 0.05, 0.09, 5, K.steel, OWN, true);
  }
}

/** spray-painted panel: bold shapes in the colours of the instance */
function graffiti(m: Mass, x0: number, x1: number, y0: number, y1: number, z: number, seed: number) {
  const n = Math.round((x1 - x0) / 0.55), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w + 0.04, b = a + w * 1.02, lean = (hash(seed, i) - 0.5) * 0.3, top = y1 - hash(seed, i, 2) * 0.16, low = y0 + hash(seed, i, 3) * 0.1;
    const s = z > 0 ? 1 : -1, l = s > 0 ? a : b, r = s > 0 ? b : a;
    m.quad([l, low, z], [r, low, z], [r + lean * s * 0.4, top, z], [l + lean * s * 0.4, top, z], shade(0.7 + 0.3 * hash(seed, i, 4)), i % 3 === 1 ? ROOF : WALL);
    const mid = (a + b) / 2, q = z + s * 0.004;
    if (i % 2) m.quad([mid - s * 0.08, low + 0.12, q], [mid + s * 0.08, low + 0.12, q], [mid + s * 0.08, top - 0.1, q], [mid - s * 0.08, top - 0.1, q], K.wheel);
  }
}

function box(m: Mass, w: number, l: number, h: number, edge: boolean) {
  m.box(-w, w, 0, h - 0.08, -l, l, K.concrete);
  m.box(-w - 0.03, w + 0.03, h - 0.08, h, -l - 0.03, l + 0.03, K.light, OWN, true);
  graffiti(m, -w + 0.1, w - 0.1, 0.14, h - 0.16, l + 0.006, 3);
  graffiti(m, -w + 0.1, w - 0.1, 0.14, h - 0.16, -l - 0.006, 5);
  m.box(-w - 0.006, w + 0.006, 0.2, 0.5, -l + 0.12, l - 0.12, shade(0.95), ROOF);
  // steel angles where the boards slide
  for (const s of [-1, 1]) m.box(s * w - 0.06, s * w + 0.06, h - 0.1, h + 0.02, -l - 0.04, l + 0.04, K.steel, OWN, true);
  if (edge) for (const s of [-1, 1]) m.box(-w - 0.04, w + 0.04, h - 0.1, h + 0.02, s * l - 0.06, s * l + 0.06, K.steel, OWN, true);
}

export const SKATE_PARK: Record<string, (m: Mass) => void> = {
  'sk-rail-high': (m) => rail(m, 1.15, 3),
  'sk-rail-low': (m) => rail(m, 0.55, 4),
  'sk-obstacle-box': (m) => {
    box(m, 1.95, 1.95, 0.85, true);
    board(m, 0.7, 0.87, 0.4, 0);
  },
  'sk-obstacle-box-grind': (m) => box(m, 0.95, 1.95, 0.85, false),
  // picnic table with two benches, a board leans against it
  'sk-benches': (m) => {
    for (let k = 0; k < 5; k++) m.box(-1.3, 1.3, 0.78, 0.84, -0.42 + k * 0.17, -0.42 + k * 0.17 + 0.15, k % 2 ? K.wood : K.woodDark, OWN, true);
    for (const s of [-1, 1]) {
      for (const k of [0, 1]) m.box(-1.3, 1.3, 0.46, 0.52, s * 0.95 - 0.17 + k * 0.17, s * 0.95 - 0.17 + k * 0.17 + 0.15, k ? K.wood : K.woodDark, OWN, true);
      m.box(s * 0.95 - 0.04, s * 0.95 + 0.04, 0.38, 0.46, -1.05, 1.05, K.dark, OWN, true);
      for (const q of [-1, 1]) bar(m, [s * 0.95, 0, q * 0.75], [s * 0.95, 0.78, q * 0.25], 0.045, K.dark);
    }
    drum(m, 0.5, 0.1, 0.05, 0.05, 0.84, 1.02, 7, DECKS[1], OWN, true);
    drum(m, -0.3, -0.15, 0.05, 0.05, 0.84, 1.02, 7, DECKS[0], OWN, true);
    board(m, 0.6, 0, 1.45, 3);
  },
  // two pallets, one across the other
  'sk-pallet': (m) => {
    for (let l = 0; l < 3; l++) {
      const y = l * 0.2, turn = (l % 2) * 0.12;
      for (const s of [-0.85, 0, 0.85]) m.box(s - 0.08 + turn, s + 0.08 + turn, y, y + 0.13, -0.95, 0.95, K.woodDark);
      for (let k = 0; k < 6; k++) m.box(-0.95 + turn, 0.95 + turn, y + 0.13, y + 0.17, -0.95 + k * 0.34, -0.95 + k * 0.34 + 0.22, hash(l, k) > 0.4 ? K.wood : K.woodDark, OWN, true);
    }
    board(m, 0.1, 0.57, 0, 1);
  },
};
