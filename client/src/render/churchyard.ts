import * as THREE from 'three';
import { bar, drum, hash, Mass, OWN, shade, WALL, type V3 } from './buildingParts';

/**
 * The cemetery behind the church: graves and gravestones, crypt, obelisk, iron fence, lanterns, benches and
 * cypresses. Metres, the front points to +z; the gravestones take the wall colour of the instance (kinds of stone).
 */

const G = {
  iron: new THREE.Color('#2b2f33'), stone: new THREE.Color('#b9b5ab'), stoneDark: new THREE.Color('#8f8b82'), earth: new THREE.Color('#6b4f38'), gravel: new THREE.Color('#cfc8b8'), ink: new THREE.Color('#4a4a48'),
  gold: new THREE.Color('#d0a344'), wood: new THREE.Color('#8a5c38'), slate: new THREE.Color('#4f5866'), door: new THREE.Color('#4c6b5a'), glow: new THREE.Color('#ffe2a0'),
  leaf: new THREE.Color('#3f6b3a'), trunk: new THREE.Color('#6a4b34'), red: new THREE.Color('#c8372f'), yellow: new THREE.Color('#f0c43a'), white: new THREE.Color('#f3f0e8'), pink: new THREE.Color('#d987a8'), candle: new THREE.Color('#b8261f'),
};
const FLOWERS = [G.red, G.yellow, G.white, G.pink];

/** Plate with a convex outline (seen from +z, counter-clockwise) between z0 and z1. */
function plate(m: Mass, pts: [number, number][], z0: number, z1: number, c: THREE.Color, tint: 0 | 1 | 2 = OWN) {
  const n = pts.length, f = (k: number, z: number): V3 => [pts[k % n][0], pts[k % n][1], z];
  for (let k = 1; k + 1 < n; k++) {
    m.tri(f(0, z1), f(k, z1), f(k + 1, z1), c, tint);
    m.tri(f(0, z0), f(k + 1, z0), f(k, z0), c, tint);
  }
  for (let k = 0; k < n; k++) m.quad(f(k, z1), f(k, z0), f(k + 1, z0), f(k + 1, z1), c, tint);
}

const STONE = shade(0.95), EDGE = shade(0.8);

function stoneFoot(m: Mass, w: number, d = 0.3) {
  m.box(-w / 2, w / 2, -0.1, 0.18, -d, d, EDGE, WALL);
}

/** lines of writing on the side that faces the grave (-z) */
function writing(m: Mass, y: number, w: number, z: number, lines = 3) {
  for (let k = 0; k < lines; k++) {
    const u = (w / 2) * (k === 0 ? 0.8 : 0.55 + 0.2 * hash(k, w)), v = y - k * 0.15;
    m.box(-u, u, v - 0.03, v + 0.03, z - 0.012, z, k === 0 ? G.gold : G.ink, OWN, true);
  }
}

const arc = (r: number, y: number, from: number, to: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, k) => {
  const a = from + ((to - from) * k) / n;
  return [Math.cos(a) * r, y + Math.sin(a) * r];
});

function lantern(m: Mass) {
  // cast-iron post with an arm that holds the lamp towards +z
  drum(m, 0, 0, 0.17, 0.12, 0, 0.35, 8, G.iron, OWN, true);
  drum(m, 0, 0, 0.06, 0.05, 0.35, 3.1, 6, G.iron, OWN, true);
  bar(m, [0, 2.95, 0], [0, 3.05, 0.62], 0.035, G.iron);
  bar(m, [0, 2.5, 0], [0, 2.98, 0.4], 0.025, G.iron);
  drum(m, 0, 0.62, 0.1, 0.17, 2.45, 2.85, 6, G.glow);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    bar(m, [Math.sin(a) * 0.105, 2.45, 0.62 + Math.cos(a) * 0.105], [Math.sin(a) * 0.175, 2.85, 0.62 + Math.cos(a) * 0.175], 0.014, G.iron);
  }
  drum(m, 0, 0.62, 0.24, 0.03, 2.85, 3.08, 6, G.iron, OWN, true);
  drum(m, 0, 0.62, 0.05, 0.11, 2.38, 2.45, 6, G.iron, OWN, true);
}

function grave(m: Mass, kerb: boolean) {
  const w = 0.8, l = 1.42;
  if (kerb) {
    // kerb of stone filled with gravel, a slab across the middle
    m.box(-w, w, -0.05, 0.1, -l, l, G.gravel);
    for (const s of [-1, 1]) m.box(s * w - 0.09, s * w + 0.09, -0.05, 0.24, -l - 0.09, l + 0.09, STONE, WALL);
    for (const s of [-1, 1]) m.box(-w, w, -0.05, 0.24, s * l - 0.09, s * l + 0.09, STONE, WALL);
    m.box(-0.5, 0.5, 0.1, 0.17, -0.9, 0.1, STONE, WALL);
  } else {
    // mound of earth with a low hedge
    m.quad([-w, 0, l], [w, 0, l], [w * 0.7, 0.24, l * 0.85], [-w * 0.7, 0.24, l * 0.85], G.earth);
    m.quad([w, 0, -l], [-w, 0, -l], [-w * 0.7, 0.24, -l * 0.85], [w * 0.7, 0.24, -l * 0.85], G.earth);
    m.quad([w, 0, l], [w, 0, -l], [w * 0.7, 0.24, -l * 0.85], [w * 0.7, 0.24, l * 0.85], G.earth);
    m.quad([-w, 0, -l], [-w, 0, l], [-w * 0.7, 0.24, l * 0.85], [-w * 0.7, 0.24, -l * 0.85], G.earth);
    m.quad([-w * 0.7, 0.24, l * 0.85], [w * 0.7, 0.24, l * 0.85], [w * 0.7, 0.24, -l * 0.85], [-w * 0.7, 0.24, -l * 0.85], G.earth);
  }
  // flowers and a candle in front of the stone
  const y = kerb ? 0.1 : 0.22;
  for (let k = 0; k < 7; k++) {
    const x = (hash(k, kerb ? 1 : 2) - 0.5) * 1, z = l * 0.62 - hash(k, 7) * 0.7;
    drum(m, x, z, 0.13, 0.05, y, y + 0.2, 5, G.leaf);
    drum(m, x, z, 0.1, 0.02, y + 0.17, y + 0.3, 5, FLOWERS[k % 4], OWN, true);
  }
  drum(m, 0.5, 0.1, 0.07, 0.07, y, y + 0.24, 6, G.candle, OWN, true);
}

function bench(m: Mass) {
  for (const s of [-0.75, 0.75]) {
    m.box(s - 0.04, s + 0.04, 0, 0.46, 0.22, 0.3, G.iron);
    bar(m, [s, 0, -0.28], [s, 1, -0.36], 0.04, G.iron);
    m.box(s - 0.04, s + 0.04, 0.4, 0.48, -0.3, 0.3, G.iron, OWN, true);
  }
  for (const z of [-0.18, 0, 0.18]) m.box(-1, 1, 0.48, 0.54, z - 0.075, z + 0.075, G.wood, OWN, true);
  for (const y of [0.68, 0.88]) m.box(-1, 1, y, y + 0.14, -0.35, -0.3, G.wood, OWN, true);
}

function crypt(m: Mass) {
  const w = 2.3, z0 = -2.5, z1 = 1.7, h = 2.7;
  m.box(-2.7, 2.7, -0.1, 0.3, -2.8, 2.8, G.stoneDark);
  m.box(-1.2, 1.2, -0.1, 0.15, 2.8, 3.15, G.stone);
  // front with the doorway, the bronze door behind it
  for (const s of [-1, 1]) m.box(s > 0 ? 0.75 : -w, s > 0 ? w : -0.75, 0.3, h, z1 - 0.3, z1, G.stone);
  m.box(-0.75, 0.75, 2.25, h, z1 - 0.3, z1, G.stone, OWN, true);
  m.box(-w, w, 0.3, h, z0, z1 - 0.3, G.stone);
  m.box(-0.75, 0.75, 0.3, 2.25, z1 - 0.3, z1 - 0.2, G.door);
  m.box(-0.02, 0.02, 0.3, 2.25, z1 - 0.2, z1 - 0.18, G.iron);
  for (const s of [-1, 1]) {
    m.box(s * 0.38 - 0.24, s * 0.38 + 0.24, 1.35, 2.05, z1 - 0.2, z1 - 0.18, G.iron);
    m.box(s * 0.12 - 0.03, s * 0.12 + 0.03, 1, 1.25, z1 - 0.2, z1 - 0.14, G.gold);
    // side windows of coloured glass
    m.box(s * w - 0.02, s * w + 0.02, 1.1, 2.1, -0.7, -0.1, G.slate);
    for (const [y, c] of [[1.15, G.red], [1.47, G.yellow], [1.79, G.leaf]] as const) m.box(s * w - 0.04, s * w + 0.04, y, y + 0.26, -0.62, -0.18, c);
  }
  // portico: four columns under a gable
  for (const x of [-1.95, -1, 1, 1.95]) {
    drum(m, x, 2.4, 0.24, 0.24, 0.3, 0.45, 8, G.stoneDark, OWN, true);
    drum(m, x, 2.4, 0.18, 0.15, 0.45, 2.5, 8, G.stone);
    m.box(x - 0.23, x + 0.23, 2.5, h, 2.17, 2.63, G.stone, OWN, true);
  }
  m.box(-w - 0.25, w + 0.25, h, h + 0.25, z0 - 0.15, 2.75, G.stone, OWN, true);
  const e = w + 0.35, y0 = h + 0.25, r = 4.05, a = z0 - 0.25, b = 2.85;
  m.tri([-e, y0, b - 0.2], [e, y0, b - 0.2], [0, r - 0.08, b - 0.2], G.stone, OWN);
  m.tri([e, y0, a + 0.1], [-e, y0, a + 0.1], [0, r - 0.08, a + 0.1], G.stone, OWN);
  m.quad([e, y0, b], [e, y0, a], [0, r, a], [0, r, b], G.slate);
  m.quad([-e, y0, a], [-e, y0, b], [0, r, b], [0, r, a], G.slate);
  drum(m, 0, b - 0.18, 0.26, 0.26, 3.2, 3.2001, 8, G.gold);
  m.box(-0.06, 0.06, r - 0.05, r + 0.85, b - 0.35, b - 0.23, G.gold);
  m.box(-0.27, 0.27, r + 0.45, r + 0.57, b - 0.35, b - 0.23, G.gold, OWN, true);
}

function obelisk(m: Mass) {
  m.box(-0.65, 0.65, -0.1, 0.3, -0.65, 0.65, G.stoneDark);
  m.box(-0.5, 0.5, 0.3, 1, -0.5, 0.5, G.stone);
  m.box(-0.58, 0.58, 1, 1.12, -0.58, 0.58, G.stoneDark, OWN, true);
  // four sides, turned by 45° to stand square on the plinth
  const at = (r: number, y: number, k: number): V3 => [(k % 4 === 0 || k % 4 === 3 ? 1 : -1) * r, y, (k % 4 < 2 ? 1 : -1) * r];
  for (let k = 0; k < 4; k++) {
    m.quad(at(0.36, 1.12, k + 1), at(0.36, 1.12, k), at(0.22, 4.1, k), at(0.22, 4.1, k + 1), G.stone);
    m.tri(at(0.22, 4.1, k + 1), at(0.22, 4.1, k), [0, 4.55, 0], G.gold, OWN);
  }
  for (const s of [-1, 1]) m.box(-0.36, 0.36, 0.42, 0.88, s * 0.505 - 0.005, s * 0.505 + 0.005, G.ink);
}

function cypress(m: Mass, seed: number, bent: boolean) {
  const n = 7, rings = 7, H = bent ? 6.6 : 8.2, lean = bent ? 0.5 : 0.12;
  drum(m, 0, 0, 0.2, 0.16, -0.1, 1, 6, G.trunk);
  const at = (k: number, j: number): V3 => {
    const t = j / rings, r = (bent ? 1.05 : 0.95) * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.8 * (j === rings ? 0 : 1) * (0.85 + 0.3 * hash(k % n, j, seed));
    const a = ((k + (j % 2) * 0.5) / n) * Math.PI * 2;
    return [Math.sin(a) * r + lean * t * t, 0.7 + (H - 0.7) * t, Math.cos(a) * r];
  };
  for (let j = 0; j < rings; j++) for (let k = 0; k < n; k++) {
    const c = (i: number) => G.leaf.clone().multiplyScalar(0.72 + (0.35 * j) / rings + 0.22 * hash(k, j, seed + i));
    const o = j % 2;
    if (o) {
      m.tri(at(k, j), at(k + 1, j), at(k + 1, j + 1), c(1), OWN);
      m.tri(at(k, j), at(k + 1, j + 1), at(k, j + 1), c(2), OWN);
    } else {
      m.tri(at(k, j), at(k + 1, j), at(k, j + 1), c(1), OWN);
      m.tri(at(k + 1, j), at(k + 1, j + 1), at(k, j + 1), c(2), OWN);
    }
  }
  for (let k = 0; k < n; k++) m.tri(at(k + 1, 0), at(k, 0), [0, 0.8, 0], G.leaf.clone().multiplyScalar(0.5), OWN);
}

export const CHURCHYARD: Record<string, (m: Mass) => void> = {
  // one length of fence is 2.2 m
  'gy-iron-fence': (m) => {
    m.box(-1.1, 1.1, -0.1, 0.28, -0.13, 0.13, G.stone);
    for (const y of [0.45, 1.45]) m.box(-1.1, 1.1, y, y + 0.06, -0.025, 0.025, G.iron, OWN, true);
    for (let k = 0; k < 9; k++) {
      const x = -0.98 + k * 0.245, tall = k % 2 ? 1.62 : 1.76;
      m.box(x - 0.018, x + 0.018, 0.28, tall, -0.018, 0.018, G.iron);
      drum(m, x, 0, 0.05, 0, tall, tall + 0.16, 4, k % 2 ? G.iron : G.gold);
    }
  },
  'gy-iron-fence-border-column': (m) => {
    m.box(-0.38, 0.38, -0.1, 0.35, -0.38, 0.38, G.stoneDark);
    m.box(-0.3, 0.3, 0.35, 2.15, -0.3, 0.3, G.stone);
    m.box(-0.4, 0.4, 2.15, 2.3, -0.4, 0.4, G.stoneDark, OWN, true);
    drum(m, 0, 0, 0.1, 0.24, 2.3, 2.5, 8, G.stone);
    drum(m, 0, 0, 0.24, 0.24, 2.5, 2.62, 8, G.stone);
    drum(m, 0, 0, 0.24, 0.05, 2.62, 2.85, 8, G.stone, OWN, true);
  },
  'gy-gravestone-round': (m) => {
    stoneFoot(m, 1.1);
    plate(m, [[-0.46, 0.18], [0.46, 0.18], ...arc(0.46, 0.85, 0, Math.PI, 8)], -0.12, 0.12, STONE, WALL);
    writing(m, 0.95, 0.75, -0.12);
  },
  'gy-gravestone-bevel': (m) => {
    stoneFoot(m, 1.1);
    plate(m, [[-0.48, 0.18], [0.48, 0.18], [0.48, 0.9], [0.24, 1.18], [-0.24, 1.18], [-0.48, 0.9]], -0.13, 0.13, STONE, WALL);
    writing(m, 0.88, 0.75, -0.13);
  },
  'gy-gravestone-wide': (m) => {
    stoneFoot(m, 1.9);
    m.box(-0.8, 0.8, 0.18, 0.98, -0.13, 0.13, STONE, WALL);
    m.box(-0.9, 0.9, 0.98, 1.08, -0.2, 0.2, EDGE, WALL, true);
    writing(m, 0.8, 1.2, -0.13);
  },
  'gy-gravestone-roof': (m) => {
    stoneFoot(m, 1.15);
    m.box(-0.42, 0.42, 0.18, 1, -0.13, 0.13, STONE, WALL);
    plate(m, [[-0.58, 1], [0.58, 1], [0, 1.42]], -0.22, 0.22, EDGE, WALL);
    writing(m, 0.82, 0.7, -0.13);
  },
  'gy-gravestone-cross': (m) => {
    stoneFoot(m, 0.95, 0.36);
    m.box(-0.32, 0.32, 0.18, 0.5, -0.24, 0.24, STONE, WALL);
    m.box(-0.11, 0.11, 0.5, 1.95, -0.09, 0.09, STONE, WALL);
    m.box(-0.45, 0.45, 1.3, 1.52, -0.088, 0.088, STONE, WALL, true);
    writing(m, 0.38, 0.5, -0.24, 1);
  },
  // polished stone with a heart-shaped top and a bronze vase
  'gy-gravestone-decorative': (m) => {
    stoneFoot(m, 1.15);
    for (const s of [-1, 1]) {
      const p: [number, number][] = [[0, 0.18], [s * 0.42, 0.18], ...arc(0.25, 1, s > 0 ? -0.2 : Math.PI + 0.2, s > 0 ? Math.PI : 0, 6).map(([x, y]): [number, number] => [x + s * 0.25, y])];
      plate(m, s > 0 ? p : [...p].reverse(), -0.12, 0.12, STONE, WALL);
    }
    writing(m, 0.92, 0.7, -0.12);
    drum(m, 0.45, -0.3, 0.05, 0.09, 0, 0.3, 6, G.gold);
    drum(m, 0.45, -0.3, 0.14, 0.05, 0.28, 0.48, 6, G.pink, OWN, true);
  },
  'gy-grave': (m) => grave(m, false),
  'gy-grave-border': (m) => grave(m, true),
  'gy-crypt-small': crypt,
  'gy-pillar-obelisk': obelisk,
  'gy-pine': (m) => cypress(m, 3, false),
  'gy-pine-crooked': (m) => cypress(m, 8, true),
  'gy-lightpost-single': lantern,
  'gy-bench': bench,
};
