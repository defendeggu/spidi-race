import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PlaneType } from '@spidi/shared';
import { S, coarse, fuselage, planform, rod, smoothStations, turnedBody, type Station } from './loft';
import { M, blade, blurDisc, pod, propBlade, wheel } from './parts';
import { BuiltModel, glazing, keep, type Brush, type Finish, type Pt, type Swap } from './skin';
import { buildFin, buildStab, buildWing } from './wings';

/**
 * Airliner and A400M, after three-view drawings and photos, taken over from Spidi Flight (fleetModel.ts there).
 * Built with x right, y up, the nose at −z and the origin at the centre of mass; `obj` stands on its wheels with the
 * nose at the origin, pointing to +z, like all aircraft of this game.
 */
const BLACK = '#121417', STEEL = '#b9bfc6', RED = '#c4141f', DARK_RED = '#8c0f18';

/** wheels (left, right, nose) and the tip of the nose, in body axes */
const SHAPE: Record<PlaneType, { wheels: { x: number; y: number; z: number }[]; nose: number }> = {
  airliner: { wheels: [{ x: -3.6, y: -3.4, z: 1.4 }, { x: 3.6, y: -3.4, z: 1.4 }, { x: 0, y: -3.4, z: -11.1 }], nose: -16.5 },
  a400m: { wheels: [{ x: -2.9, y: -4.2, z: 1.8 }, { x: 2.9, y: -4.2, z: 1.8 }, { x: 0, y: -4.2, z: -13 }], nose: -19.9 },
};

/** Colours of the airliners. */
export const LIVERIES = ['#c8202a', '#1f5fb8', '#2f8a4a', '#e07a1a'];

interface Leg {
  pivot: THREE.Group;
  /** folds about this axis by this angle */
  axis: 'x' | 'z';
  to: number;
}
/** What a picture needs to know: thrust 0..1, wheels out 0..1, flaps 0..1. */
export interface Motion {
  power: number;
  gear: number;
  flaps: number;
}

export class PlaneModel extends BuiltModel {
  readonly obj = new THREE.Group();
  private legs: Leg[] = [];
  private props: { blades: THREE.Group; disc: THREE.Mesh; way: number }[] = [];
  private flaps: THREE.Object3D[] = [];
  private spin = 0;
  private readonly shape;
  private readonly swap: Swap;

  /** `colour`: of an airliner's fin, stripe and engines */
  constructor(type: PlaneType, colour = RED) {
    super(type === 'airliner' ? 0.5 : 0);
    this.shape = SHAPE[type];
    const dark = `#${new THREE.Color(colour).multiplyScalar(0.5).getHexString()}`;
    this.swap = colour === RED ? keep : (c) => (c === RED ? colour : c === DARK_RED ? dark : c);
    if (type === 'a400m') this.atlas();
    else this.airliner();
    this.finish();
    this.root.rotation.y = Math.PI;
    this.root.position.set(0, -this.shape.wheels[0].y, this.shape.nose);
    this.obj.add(this.root);
  }

  private put(g: THREE.BufferGeometry | THREE.BufferGeometry[], color: string, finish: Finish = 'gloss', to?: THREE.Object3D) {
    this.kit.put(g, this.swap(color), finish, to);
  }
  private hull(st: Station[], color: string, x = 0, round: Pt = [0.12, 0.04], n = 24) {
    this.put(fuselage(smoothStations(st, 4), round, n).translate(x, 0, 0), color);
  }
  private leg(at: [number, number, number], axis: 'x' | 'z', to: number) {
    const pivot = new THREE.Group();
    pivot.position.set(...at);
    this.root.add(pivot);
    this.legs.push({ pivot, axis, to });
    return pivot;
  }
  /** Leg with twin wheels: `n` pairs one behind the other, `r` radius, `gap` half distance of a pair (0 = one wheel). */
  private strut(i: number, top: number, r: number, gap: number, n: number, axis: 'x' | 'z', to: number, thick: number) {
    const p = this.shape.wheels[i], g = this.leg([p.x, top, p.z], axis, to), ground = p.y - top, axle = ground + r, way = i === 2 ? 1 : -1;
    this.put(rod([0, 0, 0], [0, axle * 0.55, 0], thick), '#e4e6e8', 'gloss', g);
    this.put(rod([0, axle * 0.5, 0], [0, axle, 0], thick * 0.66), STEEL, 'metal', g);
    this.put([rod([0, axle * 0.12, way * axle * 0.62], [0, axle * 0.6, 0], thick * 0.45), rod([0, axle * 0.55, thick * 1.4], [0, axle * 0.78, thick * 3], thick * 0.3), rod([0, axle * 0.78, thick * 3], [0, axle * 0.97, thick], thick * 0.3)], '#cfd3d6', 'gloss', g);
    for (let q = 0; q < n; q++) {
      const z = (q - (n - 1) / 2) * r * 2.35;
      if (gap) this.put(rod([-gap, axle, z], [gap, axle, z], thick * 0.6), STEEL, 'metal', g);
      for (const d of gap ? [-gap, gap] : [0]) wheel(this.kit, g, d, ground, z, r, r * 0.62, '#d5d8da', 'gloss');
    }
    if (n > 1) this.put(rod([0, axle, -r * 1.3 * (n - 1)], [0, axle, r * 1.3 * (n - 1)], thick * 0.8), '#cfd3d6', 'gloss', g);
    return g;
  }

  // ---------- airliner, after the drawing of an A320
  private airliner() {
    const white = '#f3f5f7', red = RED, grey = '#b9c0c7', { kit, root } = this;
    kit.shell({
      ends: [0.1, 0.05], swap: this.swap, frame: '#50565d', inside: '#4a4f56', glaze: glazing(0x10181f, 0.82),
      body: [
        S(-16.38, 0.28, 0.08, -0.5, { n: 2 }), S(-16.05, 0.72, 0.42, -0.9, { n: 2 }), S(-15.4, 1.12, 0.84, -1.24, { n: 2 }), S(-14.95, 1.32, 1.18, -1.39, { n: 2.05 }), S(-14.4, 1.54, 1.68, -1.52, { n: 2.1 }), S(-13.4, 1.8, 2.1, -1.64, { n: 2.05 }), S(-11.9, 1.95, 2.28, -1.69, { n: 2 }), S(-10, 1.975, 2.3, -1.7, { n: 2 }),
        S(10.6, 1.975, 2.3, -1.7, { n: 2 }), S(14.4, 1.72, 2.29, -1.05, { n: 2 }), S(17.8, 1.05, 2.2, 0.22, { n: 2 }), S(20.4, 0.42, 1.9, 1.05, { n: 2 }), S(20.95, 0.27, 1.78, 1.24, { n: 2 }),
      ],
      glass: [
        { pts: [[-15.34, 0.82], [-15.34, 2.2], [-14.62, 2.2], [-14.6, 1], [-15, 0.86]], r: 0.06 }, { pts: [[-14.52, 1.0], [-14.55, 1.56], [-14.02, 1.62], [-13.92, 1.04]], r: 0.08 }, { pts: [[-13.82, 1.05], [-13.9, 1.6], [-13.5, 1.54], [-13.2, 1.16]], r: 0.09 },
      ],
      paint: (b) => {
        b.all(white);
        // sweep of colour up to the fin
        b.band(red, [[9.6, -1.8], [12, -0.6], [14.4, 1.2], [16, 2.4]], [[13.4, -1.8], [15.4, 0], [17.6, 1.5], [19, 2.4]]);
        b.band(DARK_RED, [[9.2, -1.8], [11.6, -0.6], [14, 1.2], [15.6, 2.4]], [[9.6, -1.8], [12, -0.6], [14.4, 1.2], [16, 2.4]]);
        b.poly('#8a939b', [[19.9, 0], [22, 0], [22, 3], [19.9, 3]]);
        b.text('SPIDI AIR', -9.8, 1.42, 0.62, red, 'italic bold');
        // cabin windows, doors, exits above the wing, cargo doors
        for (let z = -10.4; z < 11.6; z += 0.533) {
          b.disc('#cdd3d8', z, 0.72, 0.19);
          b.poly('#26313c', [[z - 0.115, 0.89], [z + 0.115, 0.89], [z + 0.115, 0.55], [z - 0.115, 0.55]], 0.1);
        }
        for (const z of [-11.75, 12.7]) {
          b.lid([[z, 1.42], [z + 0.86, 1.42], [z + 0.86, -0.42], [z, -0.42]], 0.14, 1.8);
          b.poly('#26313c', [[z + 0.35, 0.92], [z + 0.52, 0.92], [z + 0.52, 0.7], [z + 0.35, 0.7]], 0.05);
        }
        for (const z of [-2.2, -1.35]) b.lid([[z, 1.12], [z + 0.52, 1.12], [z + 0.52, 0.1], [z, 0.1]], 0.1, 1.5);
        b.lid([[-9.4, -0.55], [-7.6, -0.55], [-7.6, -1.5], [-9.4, -1.5]], 0.1, 1.2);
        b.lid([[5.4, -0.55], [7.2, -0.55], [7.2, -1.5], [5.4, -1.5]], 0.1, 1.2);
        b.joints([-15.6, -12.4, -9.9, -6.4, -3.8, 3.2, 6.6, 9.8, 14.2, 17.4], [-0.55], 0.55);
      },
    });
    const wingPaint = (b: Brush) => {
      b.all(grey);
      for (const s of [-1, 1]) {
        // bright slats, spoilers, walkway
        b.poly('#dfe3e6', [[s * 2, -4], [s * 6.5, -1.6], [s * 17.4, 3.9], [s * 17.4, 4.72], [s * 6.5, -0.45], [s * 2, -2.5]]);
        b.line('rgba(20,26,34,0.45)', 0.03, [[s * 2, -2.5], [s * 6.5, -0.45], [s * 17.4, 4.72]]);
        for (let i = 0; i < 5; i++) { const x = 4.4 + i * 1.7, z = 1.05 + Math.max(0, x - 6.5) * 0.262; b.lid([[s * x, z], [s * (x + 1.6), z + 0.262 * (x > 5 ? 1.6 : 0.4)], [s * (x + 1.6), z + 0.262 * (x > 5 ? 1.6 : 0.4) + 0.5], [s * x, z + 0.5]], 0.02, 1.2); }
      }
      b.joints([], [0.4], 0.5);
    };
    ({ flaps: this.flaps } = buildWing(kit, root, { rows: [[0, -4.6, 2.45, 0.13], [1.9, -3.6, 2.45, 0.14], [6.5, -1, 2.6, 0.115], [16.6, 4, 5.4, 0.1], [17, 4.25, 5.42, 0.09]], y: -1.12, dihedral: 0.088, thick: 0.12, round: 0.12, from: 1.2, cut: 0.77, flap: [2.1, 12.4], aileron: [12.6, 16.2], edge: grey, paint: wingPaint, ribs: 1.4 }));
    buildStab(kit, root, { rows: [[0, 14.9, 18.9], [1, 15.4, 18.95], [6.2, 19, 20.35], [6.3, 19.15, 20.36]], y: 1.2, dihedral: 0.1, hinge: 18.3, color: grey, round: 0.1, thick: 0.1 });
    buildFin(kit, root, {
      rows: [[1.9, 12.2, 18.7, 0.3], [2.35, 12.6, 18.85, 0.4], [2.75, 13.9, 18.95, 0.5], [8.1, 18.2, 20.25, 0.24], [8.25, 18.4, 20.28, 0.16]], hinge: (y) => 17.05 + (y - 2) * 0.42,
      paint: (b) => {
        b.all(red);
        b.band(DARK_RED, [[12, 2.6], [15, 4.6], [17.4, 7], [18.4, 9]], [[12, 1], [15.6, 3.2], [18.4, 6.2], [19.6, 9]]);
        b.cross(17.6, 5.5, 1.5);
      },
    }, this.swap);
    // belly fairing between the wings, sharklets
    this.hull([S(-5.6, 0.7, -1.2, -1.75), S(-3.6, 1.9, -0.7, -2.02, { n: 3 }), S(2.8, 1.95, -0.7, -2.02, { n: 3 }), S(5.6, 0.6, -1.2, -1.72)], '#dfe3e6', 0, [0.3, 0.3]);
    for (const s of [-1, 1]) {
      const tip = M(s * 16.96, 0.37, 0, Math.PI / 2 - s * 0.16);
      blade(kit, planform([[0, 4.2, 5.42], [0.5, 4.75, 5.62], [2.2, 6.1, 6.55]], { thick: 0.09, round: 0.12 }), this.swap(red), tip);
      for (const x of [4.2, 8.2, 11.2]) this.put(pod([S(0.9 + (x - 4) * 0.24, 0.06, -1.05, -1.12), S(2 + (x - 4) * 0.24, 0.17, -1, -1.42), S(3.5 + (x - 4) * 0.27, 0.05, -1, -1.12)]).translate(s * x, x * 0.088 - 0.05, 0), '#cdd2d7');
      this.engine(s * 5.8, -1.62, -4.95);
      this.put(rod([s * 1.94, 0.2, -13.9], [s * 1.75, 0.2, -13.9], 0.02), STEEL, 'metal');
    }
    for (const [z, y] of [[-9, 2.28], [-0.5, 2.28], [7, -2.05]] as const) blade(kit, planform([[0, 0, 0.5], [0.42, 0.3, 0.56]], { thick: 0.12 }), white, M(0, y, z, y > 0 ? Math.PI / 2 : -Math.PI / 2));
    this.put(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14).rotateX(Math.PI / 2).translate(0, 1.5, 20.98), BLACK, 'matt');
    this.strut(0, -1.1, 0.56, 0.44, 1, 'z', 1.45, 0.14);
    this.strut(1, -1.1, 0.56, 0.44, 1, 'z', -1.45, 0.14);
    this.strut(2, -1.5, 0.38, 0.25, 1, 'x', 1.5, 0.09);
    this.lights(0.1, [17, 0.42, 4.7], [[0, 2.38, -1.5], [0, -2.1, 0]]);
  }

  /** Turbofan with a polished lip, fan, core and pylon. */
  private engine(x: number, y: number, z: number) {
    const at = (g: THREE.BufferGeometry) => g.translate(x, y, z), side = Math.sign(x);
    this.put(at(turnedBody([[0.92, 0.42], [0.9, 0.16], [0.96, 0.02], [1.03, 0], [1.1, 0.08], [1.16, 0.28]], 32)), '#e8ebee', 'metal');
    this.put(at(turnedBody([[1.16, 0.28], [1.24, 0.9], [1.24, 1.7], [1.13, 2.6], [0.98, 3.25]], 32)), '#f3f5f7');
    this.put(at(turnedBody([[1.243, 1.0], [1.246, 1.35], [1.243, 1.6]], 32)), RED);
    this.put(at(turnedBody([[0.94, 3.24], [0.72, 2.7]], 28)), '#33383e', 'matt');
    this.put(at(turnedBody([[0.7, 2.6], [0.66, 3.4], [0.44, 4.15]], 24)), '#8d8a86', 'metal');
    this.put(at(turnedBody([[0.4, 4.0], [0.24, 4.4], [0.02, 4.75]], 16)), '#5d5a57', 'metal');
    // the fan stands deep in the duct
    this.put(at(turnedBody([[0.92, 0.4], [0.9, 0.62]], 28)), '#8b9198', 'matt');
    this.put(at(new THREE.CircleGeometry(0.9, 28).rotateY(Math.PI).translate(0, 0, 0.66)), '#101215', 'matt');
    for (let i = 0; i < 20; i++) this.put(at(new THREE.BoxGeometry(0.62, 0.012, 0.14).rotateX(0.75).translate(0.57, 0, 0.56).rotateZ((i / 20) * Math.PI * 2)), '#6d747c', 'metal');
    this.put(at(turnedBody([[0.01, 0.22], [0.13, 0.32], [0.26, 0.56]], 16)), '#23272c');
    this.put(at(new THREE.TorusGeometry(0.13, 0.014, 5, 12, Math.PI * 1.1).translate(0, 0, 0.32)), '#f2f2f2');
    blade(this.kit, planform([[0, z + 0.7, z + 5.4, 0.06], [0.7, z + 2.4, z + 6.4, 0.07]], { round: 0.02 }), '#e6e9ec', M(x, y + 1.05, 0, Math.PI / 2 + side * 0.02));
  }

  // ---------- A400M, after photos of the German Air Force
  private atlas() {
    const grey = '#7f8991', light = '#8b959c', dark = '#6d767e', { kit, root } = this;
    kit.shell({
      ends: [0.18, 0.1], frame: '#3b4147', inside: '#33373c', roughness: 0.66, shine: 0, glaze: glazing(0x0e1418, 0.86),
      body: [
        S(-19.75, 0.35, -0.55, -1.25, { n: 2 }), S(-19.2, 0.88, 0.0, -1.72, { n: 2 }), S(-18.4, 1.35, 0.62, -2.12, { n: 2.05 }), S(-17.9, 1.58, 0.95, -2.28, { n: 2.1 }), S(-17.1, 1.88, 1.72, -2.5, { n: 2.15 }), S(-15.8, 2.24, 2.26, -2.74, { n: 2.15 }), S(-13.4, 2.6, 2.56, -2.94, { n: 2.15 }), S(-10.5, 2.78, 2.65, -3, { n: 2.2 }),
        S(6.6, 2.78, 2.65, -3, { n: 2.2 }), S(10.5, 2.55, 2.65, -2.3, { n: 2.2 }), S(15.5, 1.75, 2.6, -0.35, { n: 2.2 }), S(20.5, 0.75, 2.4, 1.1, { n: 2.1 }), S(23, 0.22, 2.2, 1.68, { n: 2 }),
      ],
      glass: [
        { pts: [[-18.12, 0.6], [-18.12, 2.4], [-17.12, 2.4], [-17.2, 0.92], [-17.7, 0.66]], r: 0.08 }, { pts: [[-17.08, 0.92], [-17.02, 1.6], [-16.42, 1.72], [-16.3, 0.96]], r: 0.1 }, { pts: [[-16.18, 0.98], [-16.28, 1.72], [-15.72, 1.62], [-15.4, 1.06]], r: 0.12 },
        { pts: [[-17.7, 0.42], [-17.2, 0.66], [-16.7, 0.66], [-16.8, 0.24]], r: 0.07 },
      ],
      paint: (b) => {
        b.all(grey);
        b.band(dark, [[-20, -1.5], [-14, -2], [6, -2], [12, -1.4], [23, 1.9]], [[-20, -4], [0, -4], [23, -4]]);
        b.poly('#2f3439', [[-20, -4], [-19.1, -4], [-18.95, 3], [-20, 3]]);
        b.poly('#4a5157', [[-19, 0.05], [-18.1, 0.7], [-18.1, 0.5], [-18.95, -0.15]]);
        // crew door, doors of the parachutists, ramp
        b.lid([[-14.9, 0.7], [-13.9, 0.7], [-13.9, -1.5], [-14.9, -1.5]], 0.15, 1.8);
        b.lid([[8, 0.7], [9, 0.7], [9, -1.45], [8, -1.45]], 0.15, 1.8);
        b.lid([[10, -1.2], [19.4, 1.1], [19.4, 0.8], [10.2, -2.6]], 0.1, 1.4);
        for (const z of [-14.4, -10.6, -5.8, 8.5]) b.disc('#1d2125', z, 0.28, 0.2);
        b.joints([-18.95, -15.4, -12, -9, -6, 4, 7.4, 10, 13, 16, 19], [1.3, -0.9], 0.8);
        // iron cross
        for (const [c, k] of [['#e8eaeb', 0.07], ['#15171a', 0]] as const) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const l = 0.62 + k, a = 0.12 + k, w = 0.24 + k, o: Pt = [11.2, 0.45];
          b.poly(c, [[o[0] - dy * a, o[1] + dx * a], [o[0] + dx * l - dy * w, o[1] + dy * l + dx * w], [o[0] + dx * l + dy * w, o[1] + dy * l - dx * w], [o[0] + dy * a, o[1] - dx * a]]);
        }
        b.text('A400M', -12.8, 1.55, 0.36, '#3b4147');
      },
    });
    const wide = 5.9, outer = 12.2, y0 = 3.12, sag = -0.066, le = (x: number) => -3.3 + Math.max(0, x - 2.5) * 0.2, h = (x: number) => y0 + x * sag;
    const paint = (color: string) => (b: Brush) => {
      b.all(color);
      for (const s of [-1, 1]) {
        b.line('rgba(20,26,32,0.5)', 0.04, [[s * 2.5, -2.2], [s * 21, 1.1]]);
        for (let i = 0; i < 6; i++) b.lid([[s * (3.4 + i * 1.75), 1.35 - i * 0.12], [s * (5 + i * 1.75), 1.23 - i * 0.12], [s * (5 + i * 1.75), 2 - i * 0.14], [s * (3.4 + i * 1.75), 2.12 - i * 0.14]], 0.03, 1.2);
        // iron cross as seen from above
        for (const [c, k] of [['#e8eaeb', 0.1], ['#15171a', 0]] as const) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const l = 0.85 + k, a = 0.16 + k, w = 0.33 + k, o: Pt = [s * 17.2, 1.4];
          b.poly(c, [[o[0] - dy * a, o[1] + dx * a], [o[0] + dx * l - dy * w, o[1] + dy * l + dx * w], [o[0] + dx * l + dy * w, o[1] + dy * l - dx * w], [o[0] + dy * a, o[1] - dx * a]]);
        }
      }
      b.joints([], [0.2], 0.7);
    };
    ({ flaps: this.flaps } = buildWing(kit, root, { rows: [[0, le(0), 4.1, 0.15], [2.5, le(2.5), 4.1, 0.15], [20.8, le(20.8), 3.05, 0.11], [21.2, le(21.2) + 0.25, 3.02, 0.08]], y: y0, dihedral: sag, thick: 0.14, round: 0.2, cut: 0.76, flap: [2.7, 13.9], aileron: [14.2, 20.4], edge: grey, paint: paint(grey), under: paint(dark), ribs: 1.5 }, undefined, { shine: 0, roughness: 0.66 }));
    // fairing over the fuselage and sponsons of the wheels
    this.hull([S(-6.6, 0.6, 2.6, 2.1), S(-4, 2.2, 3.4, 1.7, { n: 2.6 }), S(3.2, 2.35, 3.5, 1.7, { n: 2.6 }), S(8.2, 0.7, 2.75, 2.1)], light, 0, [0.4, 0.3]);
    for (const s of [-1, 1]) {
      this.hull([S(-5.2, 0.35, -1.6, -2.5), S(-3.2, 1.2, -0.9, -3.25, { n: 2.8 }), S(6, 1.2, -0.9, -3.25, { n: 2.8 }), S(9.2, 0.3, -1.5, -2.3)], dark, s * 2.35, [0.3, 0.2]);
      for (const [x, way] of [[wide, 1], [outer, -1]] as const) {
        const a = h(x) - 0.42, z = le(x);
        // slim nacelle, intake under the spinner, exhaust at the side
        this.hull([S(z - 3.25, 0.5, a + 0.46, a - 0.62, { n: 2.2 }), S(z - 2.6, 0.62, a + 0.58, a - 0.92, { n: 2.4 }), S(z - 0.6, 0.68, a + 0.62, a - 0.92, { n: 2.6 }), S(z + 2.4, 0.5, a + 0.5, a - 0.62, { n: 2.4 }), S(z + 5, 0.12, a + 0.1, a - 0.18)], light, s * x, [0.1, 0.1]);
        this.put(new THREE.SphereGeometry(1, 18, 10).scale(0.34, 0.17, 0.05).translate(s * x, a - 0.52, z - 3.32), '#0c0e10', 'matt');
        this.put(rod([s * (x + 0.45), a + 0.05, z - 0.1], [s * (x + 0.74), a + 0.05, z + 0.5], 0.2, 1.3), '#3b3733', 'metal');
        this.propeller(s * x, a, z - 3.42, way * s);
      }
      // fairings of the flap tracks, pod near the tip
      for (const x of [4.1, 7.8, 10.2, 13.6]) this.put(pod([S(1.2, 0.05, -0.18, -0.26), S(2.6, 0.17, -0.12, -0.62), S(4.4 - x * 0.05, 0.05, -0.08, -0.2)]).translate(s * x, h(x), 0), light);
      this.put(pod([S(-1.1, 0.05, -0.5, -0.6), S(-0.4, 0.2, -0.38, -0.78), S(1.8, 0.2, -0.38, -0.78), S(2.9, 0.05, -0.45, -0.6)]).translate(s * 16.8, h(16.8), 1), dark);
      this.put(rod([s * 1.75, -0.4, -17.6], [s * 2.1, -0.42, -17.6], 0.03), STEEL, 'metal');
    }
    // T-tail
    buildFin(kit, root, {
      rows: [[2.2, 11.8, 21.6, 0.5], [2.6, 12.6, 21.75, 0.6], [3.3, 14.6, 21.9, 0.65], [9.2, 18, 22.9, 0.5], [9.3, 18.05, 22.9, 0.4]], hinge: (y) => 19.9 + (y - 2.2) * 0.2,
      paint: (b) => {
        b.all(grey);
        ['#15171a', '#d0021b', '#f7c600'].forEach((c, i) => b.poly(c, [[18.4, 7.3 - i * 0.24], [19.5, 7.3 - i * 0.24], [19.5, 7.06 - i * 0.24], [18.4, 7.06 - i * 0.24]]));
        b.text('54', 18.5, 5.8, 0.5, '#3b4147');
      },
    }, undefined, { shine: 0, roughness: 0.66 });
    buildStab(kit, root, { rows: [[0, 17.3, 22.3], [0.6, 17.5, 22.35], [9.1, 22, 24.1], [9.3, 22.25, 24.12]], y: 9.42, hinge: 21.4, color: grey, thick: 0.095, round: 0.15, dihedral: -0.02 });
    this.hull([S(16.4, 0.1, 9.5, 9.3), S(18, 0.42, 9.78, 9.05), S(21, 0.38, 9.72, 9.1), S(23.6, 0.08, 9.5, 9.34)], light, 0, [0.2, 0.1]);
    // probe for refuelling above the cockpit
    this.put(rod([0, 1.75, -16.6], [0, 1.42, -20.6], 0.075), '#9aa2a8');
    this.put(rod([0, 1.42, -20.6], [0, 1.39, -20.95], 0.05), '#2c3035', 'matt');
    for (const [z, y] of [[-10.5, 2.63], [9.6, 2.62], [-8, -2.98]] as const) blade(kit, planform([[0, 0, 0.6], [0.5, 0.35, 0.7]], { thick: 0.12 }), light, M(0, y, z, y > 0 ? Math.PI / 2 : -Math.PI / 2));
    this.strut(0, -2.4, 0.6, 0.42, 3, 'z', 0, 0.13);
    this.strut(1, -2.4, 0.6, 0.42, 3, 'z', 0, 0.13);
    this.strut(2, -2.5, 0.48, 0.3, 1, 'x', 1.5, 0.11);
    this.lights(0.11, [21.15, h(21.1), 1.4], [[0, 9.95, 18.5], [0, -3.1, -4]]);
  }

  /** Eight curved blades; two of the four turn the other way. */
  private propeller(x: number, y: number, z: number, way: number) {
    const r = 2.66, hub = new THREE.Group(), blades = new THREE.Group();
    for (let i = 0; i < 8; i++) for (const g of propBlade(r, 0.4, 0.55, '#1c1f23')) this.kit.raw((way < 0 ? mirrorX(g) : g).rotateZ((i / 8) * Math.PI * 2), 'matt', blades);
    this.put(turnedBody(Array.from({ length: 10 }, (_, i): Pt => { const t = i / 9; return [0.47 * Math.sqrt(1 - (1 - t) ** 1.8), 0.2 - 1.05 * (1 - t)]; }), 20), '#33383d', 'gloss', hub);
    const disc = blurDisc(r, 8, 0.18, 0.85);
    hub.add(blades, disc);
    hub.position.set(x, y, z);
    this.root.add(hub);
    this.props.push({ blades, disc, way });
  }

  update(dt: number, m: Motion) {
    this.blink(dt);
    for (const { pivot, axis, to } of this.legs) {
      pivot.visible = m.gear > 0.03;
      if (to) pivot.rotation[axis] = (1 - m.gear) * to;
      // the bogies of the A400M rise straight into their sponsons
      else pivot.position.y = -2.4 + (1 - m.gear) * 0.9;
    }
    for (const f of this.flaps) f.rotation.x = m.flaps * 0.65;
    this.spin += (1 + m.power * 5) * dt * Math.PI * 2;
    for (const p of this.props) {
      p.blades.rotation.z = this.spin * p.way;
      p.disc.visible = m.power > 0.12;
    }
  }
}

/** The same part for the other hand. */
function mirrorX(g: THREE.BufferGeometry) {
  g.scale(-1, 1, 1);
  g.computeVertexNormals();
  return g;
}

/** The parts of a model that stands still, joined to one geometry per material (to draw several of them at once). */
function joinedParts(model: PlaneModel) {
  const bins = new Map<THREE.Material, { list: THREE.BufferGeometry[]; order: number }>();
  model.obj.updateMatrixWorld(true);
  model.obj.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const own = bins.get(o.material) ?? { list: [], order: o.renderOrder };
    own.list.push((o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld));
    bins.set(o.material, own);
  });
  return [...bins].map(([material, { list, order }]) => ({ material, order, geometry: mergeGeometries(list)! }));
}

/** Airliners that stand still (`at`: nose on the ground, pointing to +z): one drawing per livery and material. */
export function parkedAirliners(planes: { at: THREE.Matrix4; livery: number }[]) {
  const group = new THREE.Group();
  LIVERIES.forEach((colour, livery) => {
    const own = planes.filter((p) => p.livery % LIVERIES.length === livery);
    if (!own.length) return;
    for (const { geometry, material, order } of joinedParts(coarse(() => new PlaneModel('airliner', colour)))) {
      const mesh = new THREE.InstancedMesh(geometry, material, own.length);
      own.forEach((p, i) => mesh.setMatrixAt(i, p.at));
      mesh.renderOrder = order;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  });
  return group;
}
