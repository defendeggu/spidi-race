// Spidi Kit | people 1.0.0 | sha256 cfb442a10e9c5f17c203463f94ae2b400ad9a20d6200a0e48dc04b1122854818 | copy: change it in spidi-kit, or run "kit publish" afterwards
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * The people and dogs of the town, built in code: a skinned body with vertex colours, one draw call each. The
 * animations (walking, standing, sitting) are computed from a few angles, so there are no clips to load.
 * +Z is forward, +X the left-hand side, metres.
 */

/** What differs from game to game. The material needs `vertexColors`. */
export interface PeopleStyle {
  material: THREE.Material;
  castShadow: boolean;
}

/** repeatable random numbers 0..1 (mulberry32): the same seed gives the same clothes in every game */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ skinned tubes

type Weights = [number, number][];
interface Ring {
  /** centre and half axes (across, along) */
  c: [number, number, number];
  r: [number, number];
  /** bones and weights, the same for the whole ring or by side */
  w: Weights | ((x: number, z: number) => Weights);
}

/** Collects parts with vertex colours and bone weights and joins them to one geometry. */
class Skin {
  private parts: THREE.BufferGeometry[] = [];

  /** closed tube through rings in ascending order along the axis */
  tube(color: string, rings: Ring[], sides = 8, axis: 'y' | 'z' = 'y') {
    const pos: number[] = [], w: Weights[] = [], idx: number[] = [];
    const point = (ring: Ring, x: number, y: number, z: number) => {
      pos.push(x, y, z);
      w.push(typeof ring.w === 'function' ? ring.w(x, z) : ring.w);
    };
    for (const ring of rings) for (let k = 0; k < sides; k++) {
      const t = ((k + 0.5) / sides) * Math.PI * 2, a = Math.cos(t) * ring.r[0], b = Math.sin(t) * ring.r[1], [x, y, z] = ring.c;
      if (axis === 'y') point(ring, x + a, y, z + b);
      else point(ring, x + a, y - b, z);
    }
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
      const a = (i - 1) * sides + k, b = (i - 1) * sides + ((k + 1) % sides), c = i * sides + ((k + 1) % sides), d = i * sides + k;
      idx.push(a, d, c, a, c, b);
    }
    for (const [ring, base, flip] of [[rings[0], 0, false], [rings[rings.length - 1], (rings.length - 1) * sides, true]] as const) {
      const m = pos.length / 3;
      point(ring, ...ring.c);
      for (let k = 0; k < sides; k++) idx.push(m, base + (flip ? (k + 1) % sides : k), base + (flip ? k : (k + 1) % sides));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.add(g, color, (i) => w[i]);
  }

  /** rigid part on one bone */
  solid(color: string, bone: number, g: THREE.BufferGeometry, x = 0, y = 0, z = 0) {
    g.deleteAttribute('uv');
    this.add(g.translate(x, y, z), color, () => [[bone, 1]]);
  }

  private add(g: THREE.BufferGeometry, color: string, weights: (i: number) => Weights) {
    const n = g.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      c.toArray(col, i * 3);
      weights(i).forEach(([bone, w], k) => {
        si[i * 4 + k] = bone;
        sw[i * 4 + k] = w;
      });
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    this.parts.push(g);
  }

  build() {
    const g = mergeGeometries(this.parts)!;
    for (const p of this.parts) p.dispose();
    g.userData.shared = true;
    return g;
  }
}

/** Bones as [parent, x, y, z] (position in the model). */
type Rig = [number, number, number, number][];

function skinned(g: THREE.BufferGeometry, rig: Rig, size: number, style: PeopleStyle) {
  const bones = rig.map(() => new THREE.Bone());
  rig.forEach(([parent, x, y, z], i) => {
    if (parent < 0) bones[i].position.set(x, y, z);
    else {
      const [, px, py, pz] = rig[parent];
      bones[i].position.set(x - px, y - py, z - pz);
      bones[parent].add(bones[i]);
    }
  });
  const mesh = new THREE.SkinnedMesh(g, style.material);
  mesh.castShadow = style.castShadow;
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  // room for every pose: nobody has to be measured, and people outside the picture are skipped
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, size / 2, 0), size * 0.75);
  return { mesh, bones };
}

// ------------------------------------------------------------------ people

const B = { hips: 0, chest: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, legL: 7, shinL: 8, footL: 9, legR: 10, shinR: 11, footR: 12 };
const PERSON: Rig = [
  [-1, 0, 0.93, 0], [0, 0, 1.04, 0], [1, 0, 1.47, 0],
  [1, 0.2, 1.39, 0], [3, 0.225, 1.12, 0], [1, -0.2, 1.39, 0], [5, -0.225, 1.12, 0],
  [0, 0.092, 0.9, 0], [7, 0.096, 0.49, 0], [8, 0.096, 0.09, 0], [0, -0.092, 0.9, 0], [10, -0.096, 0.49, 0], [11, -0.096, 0.09, 0],
];
export const PERSON_HEIGHT = 1.75;

export interface Look {
  female: boolean;
  child: boolean;
  skin: string;
  hair: string;
  /** colour of the top, trousers / skirt, shoes and of an accent (shirt under the jacket, backpack, cap) */
  top: string;
  bottom: string;
  shoes: string;
  accent: string;
  style: 'shirt' | 'jumper' | 'jacket' | 'coat' | 'dress' | 'police' | 'fire' | 'doctor';
  legs: 'trousers' | 'shorts' | 'skirt';
  hairstyle: 'short' | 'long' | 'bun' | 'tail' | 'bald';
  hat: 'none' | 'cap' | 'beanie';
  backpack: boolean;
}

const SKIN = ['#f1c9a5', '#e3ae86', '#f6d5ba', '#c58d61', '#97623f', '#6e4630'];
/** the first ones go with every skin tone */
const HAIR = ['#15120f', '#2b1d14', '#8d8a86', '#4a2f1c', '#7a4f2a', '#c39a55', '#a3522a'];
const TOPS = ['#b8322f', '#2f5f9e', '#e6e2d8', '#3b7a57', '#e0a92e', '#59606b', '#7b4a86', '#d9713c', '#1f2a3c', '#86b3c8', '#c9707f', '#6f7f4a'];
const BOTTOMS = ['#2c3e5c', '#3f5878', '#23252b', '#6b5b48', '#8c8574', '#4a4f57', '#1c2333'];
const SHOES = ['#ece9e2', '#26221f', '#5a3a25', '#8f2f2c', '#3c4856'];

/** Clothes of a passer-by: the same number gives the same person. */
export function randomLook(seed: number, female: boolean, child: boolean): Look {
  const rnd = random(seed * 7919 + 17), pick = <T,>(l: readonly T[]) => l[Math.floor(rnd() * l.length)];
  const style = pick(child ? (['shirt', 'jumper', 'jumper', 'shirt'] as const) : female ? (['shirt', 'jumper', 'jacket', 'coat', 'dress', 'dress'] as const) : (['shirt', 'jumper', 'jacket', 'jacket', 'coat'] as const));
  const skin = pick(SKIN), hair = pick(SKIN.indexOf(skin) > 2 ? HAIR.slice(0, 3) : child ? HAIR.filter((c) => c !== '#8d8a86') : HAIR);
  return {
    female, child, style, skin, hair, top: pick(TOPS), bottom: pick(BOTTOMS), shoes: pick(SHOES), accent: pick(TOPS),
    legs: style === 'dress' ? 'skirt' : female && !child && rnd() < 0.25 ? 'skirt' : rnd() < (child ? 0.5 : 0.15) ? 'shorts' : 'trousers',
    hairstyle: female ? pick(['long', 'bun', 'tail', 'long', 'short'] as const) : rnd() < 0.12 && !child ? 'bald' : 'short',
    hat: rnd() < (child ? 0.35 : 0.14) ? pick(['cap', 'beanie'] as const) : 'none',
    backpack: rnd() < (child ? 0.45 : 0.18),
  };
}

const uniform = (look: Look, o: Partial<Look>): Look => ({ ...look, legs: 'trousers', hat: 'none', backpack: false, ...o });
export const policeLook = (l: Look) => uniform(l, { style: 'police', top: '#27457a', bottom: '#1b2740', shoes: '#15161a', accent: '#d8dde2' });
export const fireLook = (l: Look) => uniform(l, { style: 'fire', top: '#2f3440', bottom: '#2f3440', shoes: '#15161a', accent: '#d8e02a' });
export const doctorLook = (l: Look) => uniform(l, { style: 'doctor', top: '#f3f5f6', bottom: '#4f93ad', shoes: '#eef0f1', accent: '#4f93ad' });

/** blend between two bones, w = share of the second */
const mix = (a: number, b: number, w: number): Weights => [[a, 1 - w], [b, w]];

function personGeometry(o: Look) {
  const s = new Skin(), f = o.female ? 1 : 0;
  const coat = o.style === 'coat' || o.style === 'doctor', bare = o.style === 'shirt' || (o.style === 'dress');

  // legs: skin or cloth, shoes
  for (const [side, leg, shin, foot] of [[1, B.legL, B.shinL, B.footL], [-1, B.legR, B.shinR, B.footR]]) {
    const x = side * 0.096, cloth = o.legs === 'trousers', w = cloth ? 1 : 0.86;
    const upper = o.legs === 'skirt' ? o.skin : o.bottom, lower = cloth ? o.bottom : o.skin;
    s.tube(upper, [
      { c: [side * 0.085, 0.47, 0], r: [0.062, 0.066], w: mix(leg, shin, 0.5) }, { c: [side * 0.09, 0.56, 0.002], r: [0.069, 0.074], w: mix(leg, shin, 0.1) },
      // under a skirt only the part that shows
      ...(o.legs === 'skirt' ? [{ c: [side * 0.08, 0.66, 0], r: [0.055, 0.06], w: [[leg, 1]] } as Ring] : [
        { c: [side * 0.088, 0.75, 0], r: [0.083, 0.092], w: [[leg, 1]] } as Ring, { c: [side * 0.082, 0.91, -0.004], r: [coat ? 0.075 : 0.09, coat ? 0.085 : 0.105], w: mix(B.hips, leg, 0.5) } as Ring,
      ]),
    ]);
    s.tube(lower, [
      { c: [x, 0.09, -0.012], r: [0.05 * w, 0.056 * w], w: [[shin, 1]] }, { c: [x, 0.31, -0.016], r: [0.058 * w, 0.066 * w], w: [[shin, 1]] },
      { c: [x, 0.43, -0.002], r: [0.06, 0.064], w: mix(leg, shin, 0.85) }, { c: [x, 0.5, 0.004], r: [0.061, 0.066], w: mix(leg, shin, 0.5) },
    ]);
    const boot = o.style === 'fire' ? 0.17 : 0.1;
    s.tube(o.shoes, [
      { c: [x, 0.012, 0.035], r: [0.05, 0.128], w: [[foot, 1]] }, { c: [x, 0.05, 0.034], r: [0.052, 0.13], w: [[foot, 1]] },
      { c: [x, 0.085, 0], r: [0.05, 0.085], w: [[foot, 1]] }, { c: [x, boot + 0.01, -0.012], r: [0.055, 0.062], w: mix(foot, shin, 0.5) },
    ]);
    if (o.style === 'fire') s.tube(o.accent, [{ c: [x, 0.29, -0.014], r: [0.064, 0.072], w: [[shin, 1]] }, { c: [x, 0.33, -0.014], r: [0.065, 0.073], w: [[shin, 1]] }]);
  }

  // hips and torso
  const waist = f ? 0.118 : 0.138, bust = f ? 0.158 : 0.176;
  s.tube(o.style === 'dress' ? o.top : o.bottom, [
    { c: [0, 0.83, -0.004], r: [0.13, 0.095], w: [[B.hips, 1]] }, { c: [0, 0.9, -0.006], r: [0.165 + f * 0.008, 0.118], w: [[B.hips, 1]] }, { c: [0, 1.02, 0], r: [waist + 0.012, 0.1], w: mix(B.hips, B.chest, 0.4) },
  ], 10);
  const thick = o.style === 'jacket' || o.style === 'fire' || coat ? 0.014 : o.style === 'jumper' ? 0.007 : 0;
  const hem = o.style === 'jumper' || o.style === 'jacket' || o.style === 'fire' ? 0.93 : 0.985;
  s.tube(o.top, [
    { c: [0, hem, 0], r: [waist + 0.026 + thick, 0.112 + thick], w: mix(B.hips, B.chest, 0.3) }, { c: [0, 1.06, 0.002], r: [waist + 0.008 + thick, 0.099 + thick], w: mix(B.hips, B.chest, 0.75) },
    { c: [0, 1.23, 0.008 + f * 0.008], r: [bust + thick, 0.112 + f * 0.012 + thick], w: [[B.chest, 1]] }, { c: [0, 1.36, 0], r: [0.182 - f * 0.012 + thick, 0.097 + thick], w: [[B.chest, 1]] },
    { c: [0, 1.435, -0.008], r: [0.11 + thick, 0.075 + thick * 0.5], w: [[B.chest, 1]] }, { c: [0, 1.465, -0.008], r: [0.062, 0.058], w: [[B.chest, 1]] },
  ], 10);
  // front of a jacket: shirt and zip
  if (o.style === 'jacket' || coat) {
    const g = new THREE.BufferGeometry(), z = f * 0.012;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.048, 1.445, 0.078, -0.048, 1.445, 0.078, -0.031, 1.36, 0.119 + z, 0.031, 1.36, 0.119 + z, 0, 1.25, 0.141 + z], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]);
    g.computeVertexNormals();
    s.solid(o.accent, B.chest, g);
    s.solid('#22252a', B.chest, new THREE.BoxGeometry(0.008, 0.2, 0.02), 0, 1.16, 0.125 + f * 0.008);
  }
  if (coat || o.legs === 'skirt') {
    // coat tails and skirts follow the legs a little
    const len = coat ? 0.58 : o.style === 'dress' ? 0.5 : 0.55, color = coat || o.style === 'dress' ? o.top : o.bottom;
    const swing = (share: number) => (x: number): Weights => {
      const l = Math.min(1, Math.max(0, 0.5 + x / 0.16));
      return [[B.hips, 1 - share], [B.legL, share * l], [B.legR, share * (1 - l)]];
    };
    s.tube(color, [
      { c: [0, len, 0], r: [0.205, 0.175], w: swing(0.8) }, { c: [0, 0.76, 0], r: [0.195, 0.158], w: swing(0.62) },
      { c: [0, 0.9, -0.002], r: [0.178, 0.13], w: [[B.hips, 1]] }, { c: [0, 1.04, 0], r: [waist + 0.018, 0.108], w: mix(B.hips, B.chest, 0.6) },
    ], 10);
  }
  if (o.style === 'fire' || o.style === 'police') {
    const [y, h] = o.style === 'fire' ? [1.12, 0.045] : [0.965, 0.04], r = o.style === 'fire' ? 0.168 : 0.166;
    s.tube(o.style === 'fire' ? o.accent : '#15161a', [{ c: [0, y, 0.002], r: [r, 0.128], w: mix(B.hips, B.chest, o.style === 'fire' ? 1 : 0.3) }, { c: [0, y + h, 0.002], r: [r, 0.128], w: mix(B.hips, B.chest, o.style === 'fire' ? 1 : 0.3) }], 10);
  }
  if (o.style === 'police') {
    s.solid(o.accent, B.chest, new THREE.BoxGeometry(0.24, 0.045, 0.012), 0, 1.3, -0.108);
    s.solid('#e2bf3a', B.chest, new THREE.BoxGeometry(0.035, 0.045, 0.012), 0.08, 1.29, 0.108);
  }
  if (o.backpack) {
    s.solid(o.accent, B.chest, new THREE.BoxGeometry(0.26, 0.34, 0.13), 0, 1.2, -0.17);
    s.solid(o.accent, B.chest, new THREE.BoxGeometry(0.2, 0.15, 0.05), 0, 1.13, -0.25);
    for (const x of [-0.105, 0.105]) s.solid(o.accent, B.chest, new THREE.BoxGeometry(0.035, 0.3, 0.02).rotateX(-0.1), x, 1.27, 0.112 + thick);
  }

  // arms, hands
  for (const [side, arm, fore] of [[1, B.armL, B.foreL], [-1, B.armR, B.foreR]]) {
    const t = thick * 0.6;
    s.tube(o.top, [
      { c: [side * 0.222, bare ? 1.2 : 1.11, 0], r: [0.046 + t, 0.048 + t], w: bare ? [[arm, 1]] : mix(arm, fore, 0.5) }, { c: [side * 0.212, 1.27, 0], r: [0.052 + t, 0.056 + t], w: [[arm, 1]] },
      { c: [side * 0.193, 1.375, -0.004], r: [0.06 + t, 0.066 + t], w: mix(B.chest, arm, 0.7) }, { c: [side * 0.165, 1.43, -0.006], r: [0.03, 0.04], w: [[B.chest, 1]] },
    ], 7);
    if (bare) s.tube(o.skin, [{ c: [side * 0.225, 1.1, 0], r: [0.037, 0.039], w: mix(arm, fore, 0.5) }, { c: [side * 0.22, 1.22, 0], r: [0.041, 0.043], w: [[arm, 1]] }], 7);
    s.tube(bare ? o.skin : o.top, [
      { c: [side * 0.232, 0.895, 0.01], r: [0.028 + t, 0.031 + t], w: [[fore, 1]] }, { c: [side * 0.228, 1.04, 0.002], r: [0.038 + t, 0.04 + t], w: [[fore, 1]] }, { c: [side * 0.224, 1.14, 0], r: [0.041 + t, 0.043 + t], w: mix(arm, fore, 0.5) },
    ], 7);
    if (o.style === 'fire') s.tube(o.accent, [{ c: [side * 0.231, 0.96, 0.006], r: [0.047, 0.049], w: [[fore, 1]] }, { c: [side * 0.23, 1.0, 0.004], r: [0.049, 0.051], w: [[fore, 1]] }], 7);
    s.tube(o.skin, [{ c: [side * 0.23, 0.79, 0.022], r: [0.017, 0.026], w: [[fore, 1]] }, { c: [side * 0.231, 0.845, 0.018], r: [0.026, 0.042], w: [[fore, 1]] }, { c: [side * 0.232, 0.905, 0.01], r: [0.022, 0.027], w: [[fore, 1]] }], 7);
  }
  headParts(s, o);
  const g = s.build();
  if (o.child) enlargeHead(g, 1.32);
  return g;
}

function headParts(s: Skin, o: Look) {
  const h = B.head, on: Weights = [[h, 1]];
  s.tube(o.skin, [{ c: [0, 1.43, -0.008], r: [0.052, 0.054], w: [[B.chest, 1]] }, { c: [0, 1.53, 0], r: [0.047, 0.05], w: on }]);
  s.tube(o.skin, [
    { c: [0, 1.505, 0.032], r: [0.034, 0.036], w: on }, { c: [0, 1.535, 0.022], r: [0.062, 0.074], w: on }, { c: [0, 1.6, 0.01], r: [0.077, 0.094], w: on },
    { c: [0, 1.665, 0.004], r: [0.08, 0.098], w: on }, { c: [0, 1.715, -0.002], r: [0.066, 0.083], w: on }, { c: [0, 1.745, -0.004], r: [0.032, 0.042], w: on },
  ], 12);
  s.solid(o.skin, h, new THREE.ConeGeometry(0.016, 0.045, 4).rotateY(Math.PI / 4).rotateX(-0.25), 0, 1.612, 0.105);
  for (const x of [-1, 1]) {
    s.solid('#f4f3ef', h, new THREE.SphereGeometry(0.0125, 6, 5), x * 0.031, 1.634, 0.0895);
    s.solid('#1d1a18', h, new THREE.SphereGeometry(0.0085, 6, 5), x * 0.031, 1.634, 0.0965);
    s.solid(o.hair, h, new THREE.BoxGeometry(0.03, 0.007, 0.012).rotateY(x * 0.25), x * 0.032, 1.657, 0.094);
    s.solid(o.skin, h, new THREE.SphereGeometry(0.02, 6, 5).scale(0.45, 1, 0.75), x * 0.08, 1.615, 0.002);
  }
  s.solid('#9c4a42', h, new THREE.BoxGeometry(0.036, 0.007, 0.01), 0, 1.563, 0.0945);

  // the hair sits a little further back and higher than the head, so the hairline comes by itself
  if (o.hairstyle !== 'bald') {
    s.solid(o.hair, h, new THREE.SphereGeometry(1, 12, 8).scale(0.09, 0.093, 0.105), 0, 1.68, -0.02);
    if (o.hairstyle !== 'short') s.solid(o.hair, h, new THREE.SphereGeometry(1, 10, 7).scale(0.086, 0.1, 0.07), 0, 1.62, -0.05);
  }
  if (o.hairstyle === 'long') s.tube(o.hair, [{ c: [0, 1.41, -0.085], r: [0.07, 0.024], w: mix(h, B.chest, 0.5) }, { c: [0, 1.5, -0.075], r: [0.092, 0.042], w: on }, { c: [0, 1.63, -0.045], r: [0.09, 0.062], w: on }]);
  if (o.hairstyle === 'bun') s.solid(o.hair, h, new THREE.SphereGeometry(0.046, 8, 6), 0, 1.745, -0.085);
  if (o.hairstyle === 'tail') s.tube(o.hair, [{ c: [0, 1.45, -0.135], r: [0.014, 0.014], w: on }, { c: [0, 1.56, -0.14], r: [0.032, 0.03], w: on }, { c: [0, 1.67, -0.115], r: [0.022, 0.03], w: on }], 6);

  const dome = (color: string, grow: number, y = 1.672) => s.solid(color, h, new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.094 + grow, 0.1 + grow, 0.112 + grow), 0, y, -0.012);
  if (o.style === 'fire') {
    dome('#c8202a', 0.022);
    s.solid('#c8202a', h, new THREE.CylinderGeometry(1, 1.04, 0.012, 18).scale(0.142, 1, 0.172), 0, 1.674, -0.022);
    s.solid('#c8202a', h, new THREE.BoxGeometry(0.022, 0.03, 0.2), 0, 1.79, -0.015);
    s.solid('#e8c020', h, new THREE.BoxGeometry(0.15, 0.045, 0.012), 0, 1.715, 0.122);
  } else if (o.style === 'police') {
    s.solid('#1b2740', h, new THREE.CylinderGeometry(0.104, 0.098, 0.05, 14).scale(1, 1, 1.12), 0, 1.71, -0.01);
    s.solid('#1b2740', h, new THREE.CylinderGeometry(0.128, 0.108, 0.032, 14).scale(1, 1, 1.12), 0, 1.75, -0.008);
    s.solid('#111318', h, new THREE.CylinderGeometry(0.1, 0.1, 0.01, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(0.2), 0, 1.69, 0.058);
    s.solid('#e2bf3a', h, new THREE.BoxGeometry(0.03, 0.032, 0.012), 0, 1.722, 0.108);
  } else if (o.hat === 'cap') {
    dome(o.accent, 0.004, 1.685);
    s.solid(o.accent, h, new THREE.CylinderGeometry(0.082, 0.082, 0.012, 12, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.25), 0, 1.692, 0.075);
  } else if (o.hat === 'beanie') {
    dome(o.accent, 0.006, 1.676);
    s.tube(o.accent, [{ c: [0, 1.668, -0.012], r: [0.104, 0.122], w: on }, { c: [0, 1.702, -0.012], r: [0.103, 0.121], w: on }], 12);
  }
}

/** Children have larger heads: everything that hangs on the head bone grows from the neck. */
function enlargeHead(g: THREE.BufferGeometry, k: number) {
  const p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  for (let i = 0; i < p.count; i++) {
    const own = [0, 1, 2, 3].reduce((sum, j) => sum + (si.getComponent(i, j) === B.head ? sw.getComponent(i, j) : 0), 0), f = 1 + (k - 1) * own;
    p.setXYZ(i, p.getX(i) * f, 1.48 + (p.getY(i) - 1.48) * f, p.getZ(i) * f);
  }
}

const looks = new Map<string, THREE.BufferGeometry>();

export type Hands = 'free' | 'pram' | 'leash';

/** One person: `pose` moves the bones, the caller places `obj`. */
export class Person {
  readonly obj = new THREE.Group();
  private bones: THREE.Bone[];
  private stride = 0;
  /** 0 standing … 1 walking */
  private go = 0;
  private scale: number;

  constructor(look: Look, style: PeopleStyle, private hands: Hands = 'free', private phase = 0) {
    const key = JSON.stringify(look);
    let g = looks.get(key);
    if (!g) looks.set(key, (g = personGeometry(look)));
    const { mesh, bones } = skinned(g, PERSON, 1.9, style);
    this.bones = bones;
    this.scale = look.child ? 0.68 : (look.female ? 0.96 : 1.02) + ((phase * 13) % 1) * 0.04;
    this.stride = phase;
    this.obj.add(mesh);
    this.obj.scale.setScalar(this.scale);
  }

  /** walk with `speed` (m/s) or stand; t = running time for breathing and looking around */
  update(t: number, dt: number, speed: number) {
    const b = this.bones, moving = speed > 0;
    this.go += ((moving ? 1 : 0) - this.go) * Math.min(1, dt * 7);
    const g = this.go, reach = 0.36 + 0.09 * Math.min(2.2, speed || 1.2);
    // one full cycle covers two steps of the length the legs reach
    this.stride += (speed * dt * Math.PI * 2) / (4 * 0.84 * this.scale * Math.sin(reach));
    const p = this.stride, idle = t * 0.9 + this.phase;
    for (const [side, leg, shin, foot, arm, fore] of [[1, B.legL, B.shinL, B.footL, B.armL, B.foreL], [-1, B.legR, B.shinR, B.footR, B.armR, B.foreR]]) {
      const a = p + (side < 0 ? Math.PI : 0), forward = Math.sin(a) * reach, lift = Math.max(0, Math.cos(a));
      const knee = 0.12 + lift * lift * 0.95;
      b[leg].rotation.x = -(forward + lift * 0.18) * g;
      b[shin].rotation.x = knee * g;
      b[foot].rotation.x = (forward * 0.55 - knee * 0.45) * g;
      const swing = Math.sin(a) * reach * 0.95 * g;
      const busy = this.hands === 'pram' || (this.hands === 'leash' && side > 0);
      b[arm].rotation.x = busy ? (this.hands === 'pram' ? -0.75 : -0.4) : swing;
      b[arm].rotation.z = busy ? 0 : side * (0.07 + 0.02 * Math.sin(idle));
      b[fore].rotation.x = busy ? (this.hands === 'pram' ? -0.55 : -0.7) : -(0.14 + (0.25 + Math.max(0, -Math.sin(a)) * 0.35) * g);
    }
    b[B.hips].position.y = PERSON[0][2] - 0.012 * g - Math.abs(Math.sin(p)) * 0.028 * g;
    b[B.hips].rotation.y = -Math.sin(p) * 0.09 * g;
    b[B.chest].rotation.set(0.03 * g + Math.sin(idle * 1.7) * 0.008, Math.sin(p) * 0.16 * g, Math.sin(idle * 0.5) * 0.02 * (1 - g));
    b[B.head].rotation.set(0, -Math.sin(p) * 0.07 * g + Math.sin(idle * 0.6) * Math.sin(idle * 0.23) * 0.7 * (1 - g), 0);
  }

  /** on a seat of the given height (m) */
  sit(t: number, seat: number) {
    const b = this.bones, idle = t * 0.9 + this.phase;
    b[B.hips].position.y = seat / this.scale + 0.075;
    b[B.chest].rotation.x = -0.06 + Math.sin(idle * 1.7) * 0.01;
    b[B.head].rotation.set(0.05, Math.sin(idle * 0.5) * Math.sin(idle * 0.21) * 0.8, 0);
    for (const [side, leg, shin, arm, fore] of [[1, B.legL, B.shinL, B.armL, B.foreL], [-1, B.legR, B.shinR, B.armR, B.foreR]]) {
      b[leg].rotation.set(-1.5, side * 0.1, 0);
      b[shin].rotation.x = 1.42;
      b[arm].rotation.set(-0.42, 0, side * 0.03);
      b[fore].rotation.set(-0.85, side * -0.35, 0);
    }
  }
}

// ------------------------------------------------------------------ dogs

const D = { body: 0, head: 1, tail: 2, legs: 3 };
const DOG: Rig = [
  [-1, 0, 0.4, 0], [0, 0, 0.5, 0.24], [0, 0, 0.47, -0.27],
  [0, 0.075, 0.36, 0.17], [0, -0.075, 0.36, 0.17], [0, 0.075, 0.36, -0.2], [0, -0.075, 0.36, -0.2],
];
const COATS: [string, string, string][] = [['#8a5a32', '#e8dcc8', '#3b2616'], ['#2a2624', '#c08a4a', '#1a1716'], ['#e6d2a8', '#f4ead4', '#b08a50'], ['#f0ece4', '#2f2a28', '#2f2a28']];
const dogs: THREE.BufferGeometry[] = [];

function dogGeometry([coat, chest, ear]: [string, string, string]) {
  const s = new Skin(), on = (b: number): Weights => [[b, 1]];
  s.tube(coat, [
    { c: [0, 0.42, -0.29], r: [0.05, 0.06], w: on(D.body) }, { c: [0, 0.42, -0.22], r: [0.092, 0.1], w: on(D.body) }, { c: [0, 0.41, 0], r: [0.092, 0.098], w: on(D.body) },
    { c: [0, 0.42, 0.17], r: [0.105, 0.125], w: on(D.body) }, { c: [0, 0.46, 0.25], r: [0.07, 0.085], w: [[D.body, 0.5], [D.head, 0.5]] },
  ], 8, 'z');
  s.solid(chest, D.body, new THREE.SphereGeometry(1, 8, 6).scale(0.075, 0.1, 0.07), 0, 0.395, 0.215);
  s.tube(coat, [{ c: [0, 0.44, 0.2], r: [0.07, 0.075], w: on(D.body) }, { c: [0, 0.56, 0.28], r: [0.055, 0.06], w: on(D.head) }]);
  s.tube(coat, [{ c: [0, 0.6, 0.22], r: [0.045, 0.05], w: on(D.head) }, { c: [0, 0.605, 0.28], r: [0.075, 0.072], w: on(D.head) }, { c: [0, 0.59, 0.35], r: [0.06, 0.056], w: on(D.head) }, { c: [0, 0.575, 0.38], r: [0.04, 0.038], w: on(D.head) }], 8, 'z');
  s.tube(chest, [{ c: [0, 0.57, 0.35], r: [0.042, 0.038], w: on(D.head) }, { c: [0, 0.562, 0.455], r: [0.028, 0.026], w: on(D.head) }], 7, 'z');
  s.solid('#17130f', D.head, new THREE.SphereGeometry(0.018, 6, 5), 0, 0.578, 0.46);
  for (const x of [-1, 1]) {
    s.solid('#17130f', D.head, new THREE.SphereGeometry(0.011, 6, 5), x * 0.036, 0.618, 0.355);
    s.solid(ear, D.head, new THREE.SphereGeometry(1, 7, 5).scale(0.016, 0.06, 0.036).rotateZ(x * 0.25), x * 0.08, 0.59, 0.265);
  }
  s.solid('#c0392b', D.head, new THREE.CylinderGeometry(0.069, 0.074, 0.025, 10).rotateX(0.55), 0, 0.52, 0.25);
  s.tube(coat, [{ c: [0, 0.56, -0.4], r: [0.012, 0.012], w: on(D.tail) }, { c: [0, 0.52, -0.34], r: [0.022, 0.022], w: on(D.tail) }, { c: [0, 0.46, -0.26], r: [0.026, 0.026], w: on(D.tail) }], 6, 'z');
  DOG.slice(3).forEach(([, x, , z], i) => {
    const b = D.legs + i;
    s.tube(coat, [{ c: [x, 0.03, z], r: [0.024, 0.026], w: on(b) }, { c: [x, 0.2, z - 0.006], r: [0.027, 0.032], w: on(b) }, { c: [x * 0.95, 0.4, z], r: [0.042, 0.062], w: [[b, 0.7], [D.body, 0.3]] }], 6);
    s.solid(chest, b, new THREE.SphereGeometry(1, 7, 5).scale(0.031, 0.024, 0.044), x, 0.024, z + 0.012);
  });
  return s.build();
}

export class Dog {
  readonly obj = new THREE.Group();
  private bones: THREE.Bone[];
  private stride = 0;

  constructor(kind: number, style: PeopleStyle, private phase = 0) {
    const k = kind % COATS.length;
    const { mesh, bones } = skinned((dogs[k] ??= dogGeometry(COATS[k])), DOG, 0.9, style);
    this.bones = bones;
    this.obj.add(mesh);
    this.obj.scale.setScalar(0.85 + (kind % 3) * 0.12);
  }

  update(t: number, dt: number, speed: number) {
    const b = this.bones, trot = speed > 0 ? 0.55 : 0;
    this.stride += speed * dt * 7;
    for (let i = 0; i < 4; i++) {
      // diagonal pairs move together
      const x = Math.sin(this.stride + (i === 0 || i === 3 ? 0 : Math.PI)) * trot;
      b[D.legs + i].rotation.x += (x - b[D.legs + i].rotation.x) * Math.min(1, dt * 14);
    }
    b[D.body].position.y = DOG[0][2] + Math.abs(Math.sin(this.stride)) * 0.02 * (speed > 0 ? 1 : 0);
    b[D.tail].rotation.y = Math.sin(t * 11 + this.phase) * 0.5;
    b[D.head].rotation.set(Math.sin(t * 0.7 + this.phase) * 0.12, Math.sin(t * 0.4 + this.phase) * 0.45, 0);
  }
}
