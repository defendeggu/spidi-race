import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, type Course, type Track, type Vec3 } from '@spidi/shared/ski';
import type { Pad } from './heliPad';
import { Animal, herds, type Species } from './wildlifePlan';

/** drawn a little larger than in nature, to be recognised at speed */
const SIZE = 1.7;
/** the legs hang on hips at this height, in front and behind (m) */
const HIP = { y: 0.62, front: -0.34, hind: 0.4 };

const paint = (g: THREE.BufferGeometry, hex: number) => {
  const x = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = x.getAttribute('position').count;
  x.deleteAttribute('uv');
  x.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return x;
};
const ball = (x: number, y: number, z: number, w: number, h: number, l: number, hex: number) => paint(new THREE.SphereGeometry(1, 10, 7).scale(w, h, l).translate(x, y, z), hex);
/** tapered limb between two points of the middle plane (or beside it) */
const limb = (a: [number, number, number], b: [number, number, number], r0: number, r1: number, hex: number) => {
  const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p);
  return paint(new THREE.CylinderGeometry(r1, r0, d.length(), 7).translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(p.x, p.y, p.z), hex);
};
/** horn: part of a ring that starts in front, goes up and back */
const horn = (x: number, y: number, z: number, radius: number, tube: number, arc: number, out: number, hex: number) =>
  paint(new THREE.TorusGeometry(radius, tube, 5, 12, arc).rotateY(Math.PI / 2).translate(0, 0, radius).rotateY(out).translate(x, y, z), hex);

/** Chamois: slender, almost black in winter, pale face with dark stripes, short horns hooked at the tip. */
function chamois() {
  const coat = 0x5a4030, belly = 0x8a6a4a, pale = 0xe8dcc4, dark = 0x17120f;
  const body = [
    ball(0, 0.78, 0.02, 0.2, 0.22, 0.52, coat), ball(0, 0.8, 0.36, 0.2, 0.23, 0.24, coat), ball(0, 0.68, 0, 0.16, 0.14, 0.4, belly), ball(0, 0.88, 0.58, 0.05, 0.05, 0.09, dark),
    limb([0, 0.84, -0.36], [0, 1.2, -0.58], 0.15, 0.085, coat),
    ball(0, 1.26, -0.64, 0.09, 0.1, 0.13, pale), limb([0, 1.25, -0.68], [0, 1.15, -0.86], 0.075, 0.045, pale), ball(0, 1.145, -0.87, 0.035, 0.03, 0.03, dark),
  ];
  for (const e of [-1, 1]) {
    body.push(limb([e * 0.075, 1.3, -0.6], [e * 0.058, 1.17, -0.84], 0.028, 0.018, dark), limb([e * 0.07, 1.3, -0.57], [e * 0.17, 1.4, -0.54], 0.035, 0.01, coat));
    body.push(limb([e * 0.035, 1.34, -0.64], [e * 0.06, 1.56, -0.66], 0.018, 0.013, dark), horn(e * 0.06, 1.56, -0.66, 0.045, 0.012, 2.9, 0, dark));
  }
  return { body, leg: coat, foot: dark, thick: 1 };
}

/** Ibex buck: heavy, grey-brown, with a beard and long ridged horns that sweep back over the shoulders. */
function ibex() {
  const coat = 0x7a6650, belly = 0xb7a68c, dark = 0x4a3b2d, horns = 0x5d5040;
  const body = [
    ball(0, 0.82, 0.02, 0.26, 0.27, 0.6, coat), ball(0, 0.84, 0.4, 0.24, 0.26, 0.27, coat), ball(0, 0.68, 0.02, 0.2, 0.16, 0.46, belly), ball(0, 0.94, 0.66, 0.05, 0.05, 0.09, dark),
    limb([0, 0.88, -0.4], [0, 1.2, -0.62], 0.2, 0.12, coat),
    ball(0, 1.26, -0.68, 0.11, 0.12, 0.15, coat), limb([0, 1.24, -0.72], [0, 1.13, -0.93], 0.09, 0.055, coat), ball(0, 1.125, -0.94, 0.045, 0.035, 0.035, dark), limb([0, 1.12, -0.85], [0, 0.98, -0.83], 0.035, 0.008, dark),
  ];
  for (const e of [-1, 1]) {
    body.push(limb([e * 0.08, 1.28, -0.6], [e * 0.2, 1.32, -0.56], 0.035, 0.012, coat), horn(e * 0.055, 1.32, -0.73, 0.4, 0.042, 2.3, e * 0.2, horns));
    // knots on the front of the horns
    for (let k = 1; k < 7; k++) {
      const a = k * 0.3, r = 0.435, out = e * 0.2, z = 0.4 - Math.cos(a) * r;
      body.push(ball(e * 0.055 + Math.sin(out) * z, 1.32 + Math.sin(a) * r, -0.73 + Math.cos(out) * z, 0.05, 0.022, 0.022, dark));
    }
  }
  return { body, leg: dark, foot: 0x2a221b, thick: 1.3 };
}

/** Pair of legs, hanging from the hip in the origin. */
const legs = (m: { leg: number; foot: number; thick: number }, hind: boolean) => [-1, 1].flatMap((e) => {
  const x = e * 0.11 * m.thick, knee = hind ? 0.07 : -0.02;
  return [limb([x, 0.05, 0], [x, -0.3, knee], 0.06 * m.thick, 0.034 * m.thick, m.leg), limb([x, -0.3, knee], [x, -0.6, 0], 0.032 * m.thick, 0.024 * m.thick, m.leg), limb([x, -0.56, 0], [x, -HIP.y, -0.02], 0.032 * m.thick, 0.036 * m.thick, m.foot)];
});

/** animals further from every skier are too small to see and are not drawn (m) */
const SEEN = 350;

/** Herds of chamois and ibex beside the piste: three instanced meshes per species (body, front legs, hind legs). */
export class Wildlife {
  readonly group = new THREE.Group();
  readonly animals: Animal[];
  private readonly parts: { list: Animal[]; body: THREE.InstancedMesh; front: THREE.InstancedMesh; hind: THREE.InstancedMesh }[] = [];
  /** where the skiers were last (empty: nobody yet, draw all) */
  private viewers: readonly Vec3[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly leg = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly size = new THREE.Vector3(SIZE, SIZE, SIZE);

  constructor(t: Track, course: Course, pad: Pad, trees: readonly { x: number; z: number }[]) {
    const rand = rng(t.def.seed * 17 + 3);
    this.animals = herds(t, course, pad, trees).flatMap((h) => {
      const near = trees.filter((d) => Math.hypot(d.x - h.x, d.z - h.z) < 12);
      return Array.from({ length: h.count }, () => new Animal(t, h, near, rand));
    });
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const [species, build] of [['chamois', chamois], ['ibex', ibex]] as [Species, typeof chamois][]) {
      const list = this.animals.filter((a) => a.herd.species === species), model = build();
      if (!list.length) continue;
      const mesh = (geos: THREE.BufferGeometry[]) => {
        const g = mergeGeometries(geos)!, x = new THREE.InstancedMesh(g, mat, list.length);
        geos.forEach((p) => p.dispose());
        // they are all over the piste
        x.frustumCulled = false;
        x.castShadow = true;
        this.group.add(x);
        return x;
      };
      this.parts.push({ list, body: mesh(model.body), front: mesh(legs(model, false)), hind: mesh(legs(model, true)) });
    }
    this.animate(0, []);
  }

  animate(dt: number, skiers: readonly Vec3[]) {
    for (const a of this.animals) a.update(dt, skiers);
    if (skiers.length) this.viewers = skiers;
    const seen = (a: Animal) => !this.viewers.length || this.viewers.some((v) => Math.hypot(v.x - a.pos.x, v.z - a.pos.z) < SEEN);
    for (const { list, body, front, hind } of this.parts) {
      let i = 0;
      for (const a of list) {
        if (!seen(a)) continue;
        // nose up on take-off, down for the landing; the legs reach out and gather
        const p = a.phase, air = p < 0 ? 0 : Math.sin(p * Math.PI), pitch = p < 0 ? 0 : Math.cos(p * Math.PI) * 0.38;
        this.e.set(pitch, a.yaw, 0);
        this.m.compose(new THREE.Vector3(a.pos.x, a.pos.y + a.up - 0.03, a.pos.z), this.q.setFromEuler(this.e), this.size);
        body.setMatrixAt(i, this.m);
        const swing = (z: number, angle: number) => this.leg.makeRotationX(angle).setPosition(0, HIP.y, z).premultiply(this.m);
        front.setMatrixAt(i, swing(HIP.front, air * (p < 0.55 ? 1.1 : 0.8)));
        hind.setMatrixAt(i++, swing(HIP.hind, -air * (p < 0.55 ? 0.9 : 0.2)));
      }
      for (const x of [body, front, hind]) {
        x.count = i;
        x.instanceMatrix.needsUpdate = true;
      }
    }
  }
}
