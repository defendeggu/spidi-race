import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { angleDiff, type Course, type Track, type Vec3 } from '@spidi/shared/ski';
import { graphics } from './graphics';
import { FanRow, FANS, fanPose, type FanName } from './fansPlan';

/**
 * Murmeli, Lotti and Flöckli from the sister game Spidi Run stand on the snow behind the finish line and cheer.
 * The figures are taken from there (client/src/render/figures/friends.ts); here every movable part is one
 * mesh with coloured vertices, so the three cost few draw calls.
 */

/** in Spidi Run they are 1.2 m tall; here they are mascots, a head taller than the skiers */
const SIZE = 1.8;
/** further from every skier they are not drawn (m) */
const SEEN = 420;
/** they look at whoever is nearer than this, else up the piste (m) */
const LOOK = 160;
/** how fast they turn (1/s) and how far the head turns before the body follows (rad) */
const TURN = 4;
const HEAD = 0.7;

type At = [number, number, number];
type Paint = string | ((p: THREE.Vector3) => string);
type Slot = 'body' | 'head' | 'arm' | 'leg' | 'loose';

const fine = { low: 0.4, medium: 0.6, high: 1 }[graphics as string] ?? 0.6;
const seg = (n: number) => Math.max(6, Math.round(n * fine));

/** Collects the coloured pieces of the parts. Arms and legs are built once and used on both sides. */
class Kit {
  private readonly parts: Record<Slot, THREE.BufferGeometry[]> = { body: [], head: [], arm: [], leg: [], loose: [] };

  put(slot: Slot, geo: THREE.BufferGeometry, paint: Paint, at: At = [0, 0, 0], rot: At = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.getAttribute('position'), a = new Float32Array(p.count * 3), c = new THREE.Color(), v = new THREE.Vector3();
    if (g !== geo) geo.dispose();
    for (let i = 0; i < p.count; i++) c.set(typeof paint === 'string' ? paint : paint(v.fromBufferAttribute(p, i))).toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    this.parts[slot].push(g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...at)));
  }
  ball(slot: Slot, paint: Paint, r: At, at: At, rot?: At, n = 24) {
    this.put(slot, new THREE.SphereGeometry(1, seg(n), seg(n * 0.7)).scale(...r), paint, at, rot);
  }
  /** hangs down from the joint */
  limb(slot: Slot, paint: Paint, r: number, len: number) {
    this.put(slot, new THREE.CapsuleGeometry(r, len, 4, seg(14)).translate(0, -len / 2, 0), paint);
  }
  ring(slot: Slot, paint: Paint, r: number, tube: number, at: At) {
    this.put(slot, new THREE.TorusGeometry(r, tube, seg(12), seg(28)).rotateX(Math.PI / 2), paint, at);
  }
  smile(paint: Paint, r: number, tube: number, at: At, tilt: number) {
    this.put('head', new THREE.TorusGeometry(r, tube, 6, seg(16), Math.PI), paint, at, [tilt, 0, Math.PI]);
  }
  /** two eyes with a highlight on the front of the head */
  eyes(r: number, [x, y, z]: At, white = true) {
    for (const s of [-1, 1]) {
      if (white) this.ball('head', '#ffffff', [r, r * 1.2, r * 0.6], [s * x, y, z], undefined, 16);
      const f = white ? 0.5 : 0.85, k = white ? 0.92 : 1;
      this.ball('head', '#15151a', [r * f, r * f * 1.15, r * 0.4], [s * x * k, y - r * 0.05, z - r * (white ? 0.36 : 0.1)], undefined, 14);
      this.ball('head', '#ffffff', [r * 0.15, r * 0.15, r * 0.1], [s * x * k + r * 0.17, y + r * 0.22, z - r * (white ? 0.72 : 0.44)], undefined, 8);
    }
  }
  geometry(slot: Slot) {
    const list = this.parts[slot], g = mergeGeometries(list)!;
    list.forEach((x) => x.dispose());
    return g;
  }
}

/** Stands on y = 0 and looks towards −Z. Joints of the right side; `loose` swings: scarf or bell. */
interface Style {
  neck: At;
  shoulder: At;
  hip: At;
  loose: At;
  /** how far the arms stand off the body at rest (rad) */
  armOut: number;
  build(k: Kit): void;
}

/** a marmot with chubby cheeks, front teeth and a red scarf */
const MARMOT: Style = {
  neck: [0, 0.68, 0], shoulder: [0.25, 0.6, -0.03], hip: [0.15, 0.24, 0], loose: [0.1, 0.68, 0.19], armOut: 0.3,
  build(k) {
    const fur = '#a8713f', light = '#e6c08c', dark = '#4f3221', red = '#d8322c';
    k.ball('body', fur, [0.3, 0.33, 0.27], [0, 0.42, 0.01]);
    k.ball('body', light, [0.22, 0.26, 0.13], [0, 0.4, -0.17]);
    k.ball('head', fur, [0.27, 0.245, 0.255], [0, 0.17, -0.01]);
    k.ball('head', dark, [0.2, 0.09, 0.18], [0, 0.36, 0.03]);
    for (const s of [-1, 1]) {
      k.ball('head', light, [0.115, 0.1, 0.1], [s * 0.085, 0.09, -0.2]);
      k.ball('head', fur, [0.075, 0.08, 0.035], [s * 0.2, 0.36, 0.02], undefined, 14);
      k.ball('head', light, [0.045, 0.05, 0.03], [s * 0.2, 0.36, -0.005], undefined, 12);
      k.put('head', new RoundedBoxGeometry(0.042, 0.08, 0.02, 1, 0.008), '#fffbe8', [s * 0.024, 0.01, -0.275]);
    }
    k.ball('head', '#2a1a16', [0.045, 0.034, 0.03], [0, 0.145, -0.295], undefined, 12);
    k.eyes(0.055, [0.115, 0.215, -0.215], false);
    k.ring('body', red, 0.19, 0.055, [0, 0.68, -0.01]);
    k.put('loose', new RoundedBoxGeometry(0.11, 0.3, 0.035, 1, 0.015), red, [0, -0.14, 0.03], [-0.25, 0, 0.15]);
    k.ball('body', fur, [0.075, 0.08, 0.17], [0, 0.28, 0.36], [0.45, 0, 0], 14);
    k.ball('body', dark, [0.06, 0.065, 0.09], [0, 0.35, 0.49], [0.45, 0, 0], 12);
    k.limb('arm', fur, 0.07, 0.17);
    k.ball('arm', dark, [0.065, 0.06, 0.065], [0, -0.25, 0], undefined, 14);
    k.limb('leg', fur, 0.095, 0.06);
    k.ball('leg', dark, [0.09, 0.06, 0.15], [0, -0.18, -0.05], undefined, 14);
  },
};

/** an alpine cow with patches, horns and a bell */
const COW: Style = {
  neck: [0, 0.7, 0], shoulder: [0.26, 0.63, -0.02], hip: [0.15, 0.3, 0], loose: [0, 0.68, -0.21], armOut: 0.28,
  build(k) {
    const pale = '#fbf6ee', brown = '#6b3f26', pink = '#f3a9a0', dark = '#3a2620';
    const patches = (seed: number) => (p: THREE.Vector3) =>
      Math.sin(p.x * 11 + seed) * Math.cos(p.y * 9 - seed) + Math.sin(p.z * 10 + p.y * 5 + seed * 2) * 0.7 > 0.35 ? brown : pale;
    // finer than the other balls: the edges of the patches follow the corners
    k.ball('body', patches(5), [0.3, 0.31, 0.27], [0, 0.48, 0.01], undefined, 52);
    k.ball('body', pink, [0.13, 0.09, 0.08], [0, 0.29, -0.17], undefined, 16);
    k.ball('head', patches(9), [0.235, 0.225, 0.22], [0, 0.18, 0], undefined, 52);
    k.ball('head', pink, [0.165, 0.11, 0.12], [0, 0.095, -0.18]);
    for (const s of [-1, 1]) {
      k.ball('head', dark, [0.022, 0.03, 0.015], [s * 0.06, 0.115, -0.293], undefined, 10);
      k.ball('head', brown, [0.115, 0.055, 0.035], [s * 0.285, 0.24, 0.01], [0, 0, s * -0.25], 14);
      k.put('head', new THREE.ConeGeometry(0.036, 0.15, seg(14)), '#efe0bd', [s * 0.13, 0.42, 0], [0, 0, s * -0.4]);
    }
    k.smile(dark, 0.05, 0.01, [0, 0.06, -0.29], 0.3);
    k.eyes(0.06, [0.095, 0.25, -0.19]);
    k.ring('body', '#b3262e', 0.185, 0.026, [0, 0.7, -0.01]);
    const bell = [[0.03, 0], [0.05, -0.02], [0.058, -0.08], [0.082, -0.125], [0.07, -0.125]].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
    k.put('loose', new THREE.LatheGeometry(bell, seg(24)), '#e8b23a', [0, 0, -0.04]);
    k.ball('loose', dark, [0.024, 0.024, 0.024], [0, -0.13, -0.04], undefined, 10);
    k.put('body', new THREE.CapsuleGeometry(0.018, 0.24, 3, 6), pale, [0, 0.39, 0.31], [-0.4, 0, 0]);
    k.ball('body', brown, [0.04, 0.065, 0.04], [0, 0.25, 0.37], undefined, 10);
    k.limb('arm', pale, 0.07, 0.2);
    k.ball('arm', dark, [0.072, 0.06, 0.072], [0, -0.28, 0], undefined, 14);
    k.limb('leg', pale, 0.09, 0.12);
    k.put('leg', new THREE.CylinderGeometry(0.095, 0.11, 0.1, seg(20)), dark, [0, -0.25, 0]);
  },
};

/** a snowman with hat, carrot and scarf */
const SNOWMAN: Style = {
  neck: [0, 0.68, 0], shoulder: [0.24, 0.6, 0], hip: [0.13, 0.2, 0], loose: [-0.1, 0.67, 0.19], armOut: 0.75,
  build(k) {
    const snow = '#f7fbff', coal = '#1d1d22', wool = '#2a9d57', stick = '#6a452b', felt = '#2c2f3c';
    k.ball('body', snow, [0.34, 0.31, 0.33], [0, 0.4, 0]);
    k.ball('head', snow, [0.245, 0.235, 0.24], [0, 0.17, 0]);
    for (const y of [0.32, 0.43, 0.54]) k.ball('body', coal, [0.028, 0.028, 0.02], [0, y, -0.33 * Math.sqrt(1 - ((y - 0.4) / 0.31) ** 2) - 0.004], undefined, 10);
    k.eyes(0.045, [0.085, 0.215, -0.215], false);
    k.put('head', new THREE.ConeGeometry(0.038, 0.22, seg(16)).rotateX(-Math.PI / 2), '#ff8420', [0, 0.155, -0.33]);
    for (let i = -2; i <= 2; i++) k.ball('head', coal, [0.014, 0.014, 0.01], [i * 0.04, 0.075 + i * i * 0.008, -0.222 + i * i * 0.004], undefined, 8);
    k.put('head', new THREE.CylinderGeometry(0.235, 0.235, 0.025, seg(32)), felt, [0, 0.355, 0.01], [0.08, 0, 0]);
    k.put('head', new THREE.CylinderGeometry(0.15, 0.14, 0.19, seg(28)), felt, [0, 0.45, 0.02], [0.08, 0, 0]);
    k.put('head', new THREE.CylinderGeometry(0.153, 0.153, 0.045, seg(28)), '#d8322c', [0, 0.39, 0.013], [0.08, 0, 0]);
    k.ring('body', wool, 0.185, 0.05, [0, 0.68, 0]);
    k.put('loose', new RoundedBoxGeometry(0.1, 0.27, 0.035, 1, 0.015), wool, [0, -0.13, 0.05], [-0.35, 0, -0.12]);
    k.put('loose', new RoundedBoxGeometry(0.104, 0.045, 0.039, 1, 0.015), '#f3f0e2', [-0.012, -0.2, 0.078], [-0.35, 0, -0.12]);
    k.put('arm', new THREE.CylinderGeometry(0.014, 0.022, 0.34, 6).translate(0, -0.17, 0), stick);
    for (const [y, turn] of [[-0.27, 0.75], [-0.29, -0.65]]) k.put('arm', new THREE.CylinderGeometry(0.009, 0.012, 0.1, 5).translate(0, -0.05, 0), stick, [0, y, 0], [0, 0, turn]);
    k.ball('leg', snow, [0.125, 0.1, 0.16], [0, -0.1, -0.05], undefined, 18);
  },
};

const STYLES: Record<FanName, Style> = { Murmeli: MARMOT, Lotti: COW, Flöckli: SNOWMAN };

class Fan {
  readonly group = new THREE.Group();
  private readonly figure = new THREE.Group();
  private readonly head: THREE.Mesh;
  private readonly arms: THREE.Mesh[];
  private readonly legs: THREE.Mesh[];
  private readonly loose: THREE.Mesh;
  private readonly rest: number;
  private yaw: number;

  constructor(readonly name: FanName, private readonly uphill: number, mat: THREE.Material) {
    const style = STYLES[name], k = new Kit();
    style.build(k);
    this.rest = style.armOut;
    this.yaw = uphill;
    const part = (g: THREE.BufferGeometry, [x, y, z]: At = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    };
    const geo = (slot: Slot) => k.geometry(slot);
    const both = (slot: Slot, [x, y, z]: At) => {
      const g = geo(slot);
      return [-1, 1].map((s) => part(g, [s * x, y, z]));
    };
    const body = part(geo('body'));
    this.head = part(geo('head'), style.neck);
    this.arms = both('arm', style.shoulder);
    this.legs = both('leg', style.hip);
    this.loose = part(geo('loose'), style.loose);
    body.add(this.head, ...this.arms, this.loose);
    this.figure.add(body, ...this.legs);
    this.figure.scale.setScalar(SIZE);
    this.group.add(this.figure);
    this.group.name = name;
  }

  update(dt: number, time: number, mood: number, at: Vec3, target: Vec3 | null) {
    this.group.position.set(at.x, at.y, at.z);
    const want = target ? Math.atan2(at.x - target.x, at.z - target.z) : this.uphill;
    this.yaw += angleDiff(this.yaw, want) * (1 - Math.exp(-TURN * dt));
    const p = fanPose(this.name, time, mood, this.rest), side = 1 / Math.sqrt(p.squash);
    this.figure.position.y = p.up * SIZE;
    this.figure.scale.set(SIZE * side, SIZE * p.squash, SIZE * side);
    this.figure.rotation.set(0, this.yaw, p.rock, 'YXZ');
    this.head.rotation.set(p.nod, Math.max(-HEAD, Math.min(HEAD, angleDiff(this.yaw, want))), -p.rock * 0.5);
    this.arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * p.arms[i]));
    this.legs.forEach((l, i) => (l.rotation.x = (i ? 1 : -1) * p.legs));
    this.loose.rotation.set(-p.legs, 0, p.rock * 2 + Math.sin(time * 9) * 0.35 * p.legs);
  }
}

export class Fans {
  readonly group = new THREE.Group();
  /** 0..1: what they show at the moment (debug overlay) */
  mood = 0;
  private readonly list: Fan[];
  private readonly row: FanRow;
  private time = 0;

  constructor(t: Track, course: Course, sun: { x: number; z: number }) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), tg = t.tangent(course.finishS);
    this.row = new FanRow(t, course, sun);
    this.list = FANS.map((name) => new Fan(name, Math.atan2(tg.x, tg.z), mat));
    this.group.add(...this.list.map((f) => f.group));
    this.animate(0, 0, []);
  }

  /** `mood`: how loud the arena is; `skiers`: whom they look at. */
  animate(dt: number, mood: number, skiers: readonly Vec3[]) {
    this.time += dt;
    this.mood = mood;
    this.row.update(dt, skiers);
    const p = this.row.at(0), far = (s: Vec3) => Math.hypot(s.x - p.x, s.z - p.z);
    const next = skiers.length ? skiers.reduce((a, b) => (far(b) < far(a) ? b : a)) : null;
    this.group.visible = !next || far(next) < SEEN;
    if (this.group.visible) for (const [i, f] of this.list.entries()) f.update(dt, this.time, mood, this.row.at(i), next && far(next) < LOOK ? next : null);
  }
}
