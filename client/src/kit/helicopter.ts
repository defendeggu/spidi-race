// Spidi Kit | helicopter 1.1.0 | sha256 9f14db30ad82551e2002db58dee67ccb7c8456894d37d013c02172b927a70fda | copy: change it in spidi-kit, or run "kit publish" afterwards
import * as THREE from 'three';
import { S, fuselage, onSide, planform, rod, smoothStations, turnedBody, wing } from './loft';
import { BuiltModel, M, blade, blurDisc, person, type Pt } from './skin';

/** main rotor: middle and radius; shrouded tail rotor: middle and radius (heights above the skids) */
const HUB = { y: 3.3, z: -0.35, radius: 5.5 };
const TAIL = { y: 1.98, z: 5.95, radius: 0.52 };
/** turns per second at full power: slower than real, so the eye follows */
const SPIN = 5.5;
const RED = '#c4141f', WHITE = '#f1f3f5', DARK = '#23272d', METAL = '#8a9098';

/**
 * Red and white rescue helicopter after photos of an H145: rounded cabin with big windows, high tail boom, shrouded tail rotor,
 * end plates on the tailplane, four blades and skids. No emblems.
 * Origin between the skids on the ground, local −Z is forward.
 */
export class Helicopter extends BuiltModel {
  private readonly rotor = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly discs: THREE.Mesh[] = [];
  protected readonly lamps: THREE.Mesh[];

  constructor() {
    super();
    const { kit } = this, put = kit.put.bind(kit);
    kit.shell({
      ends: [0.06, 0.02], frame: '#15181c', inside: '#4a4e55', tall: true,
      body: [
        S(-3.92, 0.16, 1.46, 1.16, { n: 2 }), S(-3.72, 0.42, 1.6, 0.98, { n: 2.1 }), S(-3.3, 0.7, 1.86, 0.8, { n: 2.2 }), S(-2.7, 0.9, 2.2, 0.65, { n: 2.4 }), S(-2, 0.98, 2.42, 0.56, { n: 2.7, nb: 3 }), S(-1.2, 1, 2.48, 0.52, { n: 3, nb: 3.4 }),
        S(0.8, 1, 2.48, 0.54, { n: 3, nb: 3.4 }), S(1.6, 0.93, 2.44, 0.78, { n: 2.7, nb: 3 }), S(2.3, 0.68, 2.38, 1.3, { n: 2.4 }), S(2.9, 0.38, 2.32, 1.72, { n: 2.2 }), S(3.5, 0.28, 2.26, 1.78, { n: 2.2 }), S(5.3, 0.17, 2.16, 1.8, { n: 2.1 }),
      ],
      glass: [
        { pts: [[-3.66, 1.36], [-3.66, 2.9], [-2.12, 2.9], [-2.2, 2.2], [-2.62, 1.92], [-2.86, 1.34]], r: 0.09 }, { pts: [[-3.5, 1.2], [-2.98, 1.2], [-3.06, 0.92], [-3.32, 0.94]], r: 0.05 },
        { pts: [[-2.7, 1.36], [-2.46, 1.86], [-2.02, 2.06], [-1.98, 1.32]], r: 0.09 }, { pts: [[-1.86, 1.34], [-1.86, 2.06], [-0.86, 2.06], [-0.86, 1.34]], r: 0.1 },
        { pts: [[-0.62, 1.4], [-0.62, 2], [0.02, 2], [0.02, 1.4]], r: 0.09 }, { pts: [[0.28, 1.42], [0.24, 1.98], [0.72, 1.92], [0.52, 1.42]], r: 0.07 },
      ],
      paint: (b) => {
        b.all(RED);
        b.band(WHITE, [[-4.1, 1.12], [-2.8, 1.08], [-0.6, 1.02], [1, 1.2], [2.3, 1.9], [3, 2.6]], [[-4.1, 0], [0, 0], [3.6, 0], [3.9, 2.6]]);
        b.band('#1c2733', [[-4.1, 1.2], [-2.8, 1.17], [-0.6, 1.11], [1, 1.29], [2.2, 1.95], [2.85, 2.6]], [[-4.1, 1.12], [-2.8, 1.08], [-0.6, 1.02], [1, 1.2], [2.3, 1.9], [3, 2.6]]);
        b.text('RETTUNG', -0.62, 0.72, 0.2, RED, 'italic bold');
        b.joints([-3.68, 1.24, 2.62, 3.4, 4.6], [], 0.8);
        // doors with handles
        b.lid([[-2.9, 1.2], [-2.55, 1.95], [-2, 2.14], [-1.93, 0.78], [-2.7, 0.78]], 0.12, 1.5);
        b.lid([[-1.9, 2.14], [-0.74, 2.14], [-0.74, 0.72], [-1.9, 0.72]], 0.12, 1.5);
        b.line('#4a5058', 0.03, [[-1.9, 2.2], [0.9, 2.2]]);
        for (const z of [-2.18, -0.98]) b.poly('#2a2e34', [[z, 1.2], [z + 0.14, 1.2], [z + 0.14, 1.16], [z, 1.16]]);
      },
    });
    // post between the windscreens
    put(rod([0, 1.52, -3.78], [0, 1.88, -3.27], 0.025), '#15181c', 'matt');
    put(rod([0, 1.88, -3.27], [0, 2.2, -2.7], 0.025), '#15181c', 'matt');
    put(rod([0, 2.2, -2.7], [0, 2.4, -2.12], 0.03), RED);
    // engine deck with intakes, two exhausts, fairing of the mast
    const deck = (st: Parameters<typeof smoothStations>[0], color: string, x = 0) => put(fuselage(smoothStations(st, 4), [0.08, 0.05], 24).translate(x, 0, 0), color);
    deck([S(-2.1, 0.2, 2.46, 2.36), S(-1.5, 0.58, 2.68, 2.2, { n: 2.6 }), S(-0.6, 0.72, 2.86, 2.1, { n: 2.7 }), S(0.7, 0.72, 2.84, 2.1, { n: 2.7 }), S(1.7, 0.58, 2.66, 2.1, { n: 2.6 }), S(2.7, 0.22, 2.4, 2.16)], RED);
    deck([S(-1.1, 0.12, 2.86, 2.7), S(-0.5, 0.28, 3.02, 2.7), S(0, 0.26, 3, 2.7), S(0.7, 0.08, 2.86, 2.7)], RED);
    for (const s of [-1, 1]) {
      put(new THREE.BoxGeometry(0.03, 0.2, 0.62).translate(s * 0.715, 2.52, -0.35), DARK, 'matt');
      put(rod([s * 0.42, 2.52, 1.35], [s * 0.66, 2.56, 1.95], 0.15, 1), '#6b625a', 'metal');
      put(new THREE.CylinderGeometry(0.125, 0.125, 0.01, 14).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(s * 0.24, 0.04, 0.6).normalize())).translate(s * 0.663, 2.561, 1.957), '#0c0d0f', 'matt');
      // tailplane with end plates
      blade(kit, onSide(planform([[0, 4.32, 4.86], [1.42, 4.38, 4.86]], { thick: 0.12, y: 2.02, round: 0.03 }), s), WHITE);
      blade(kit, planform([[1.5, 4.46, 5.05], [2.05, 4.24, 4.9], [2.62, 4.5, 5.12]], { thick: 0.07, round: 0.05 }), RED, M(s * 1.43, 0, 0, Math.PI / 2));
      // skids: tubes bent up at the front, cross tubes, long step
      const x = s * 1.1;
      put([rod([x, 0.055, -2.3], [x, 0.055, 1.6], 0.055), rod([x, 0.055, -2.3], [x, 0.14, -2.62], 0.055), rod([x, 0.14, -2.62], [x, 0.34, -2.84], 0.05)], '#3c424a', 'gloss');
      for (const z of [-1.55, 0.75]) put([rod([x, 0.07, z], [s * 0.98, 0.34, z], 0.05), rod([s * 0.98, 0.34, z], [s * 0.6, 0.62, z], 0.05), rod([s * 0.6, 0.62, z], [0, 0.66, z], 0.05)], '#3c424a', 'gloss');
      put(new THREE.BoxGeometry(0.2, 0.035, 1.9).translate(s * 1.2, 0.36, -1.05), DARK, 'matt');
      for (const z of [-1.85, -0.25]) put(rod([s * 1.18, 0.36, z], [s * 0.85, 0.62, z], 0.022), '#3c424a');
      put([rod([s * 0.5, 1.02, -3.55], [s * 0.72, 1.0, -3.95], 0.014)], METAL, 'metal');
    }
    // hoist above the right door
    put([rod([0.7, 2.62, -0.4], [1.28, 2.62, -0.4], 0.06), rod([0.7, 2.44, -0.4], [1.1, 2.6, -0.4], 0.035)], '#3c424a', 'gloss');
    put(new THREE.CapsuleGeometry(0.11, 0.3, 4, 12).rotateX(Math.PI / 2).translate(1.25, 2.55, -0.4), DARK);
    put(new THREE.SphereGeometry(0.12, 12, 8).translate(0, 0.5, -3.05), '#2a2e34');
    put(new THREE.CylinderGeometry(0.13, 0.16, 0.14, 14).translate(0.34, 0.5, -2.5), DARK);

    this.fenestron(put);

    // cabin
    put(new THREE.BoxGeometry(1.4, 0.34, 0.34).translate(0, 1.22, -3.02), '#1d2024', 'matt');
    for (const s of [-1, 1]) person(kit, [s * 0.42, 1.82, -2.22], 'helmet', undefined, '#33373d', '#a8301f');
    put([new THREE.BoxGeometry(1.5, 0.5, 0.1).translate(0, 1.05, -1.6), new THREE.BoxGeometry(0.62, 0.16, 1.9).translate(-0.35, 1.02, -0.6)], '#d8772a', 'matt');
    put(new THREE.BoxGeometry(1.3, 0.05, 3.4).translate(0, 0.82, -0.8), '#3a3e44', 'matt');

    // rotor head and four blades with swept tips
    this.rotor.position.set(0, HUB.y, HUB.z);
    put(rod([0, 2.95, HUB.z], [0, HUB.y - 0.05, HUB.z], 0.09), METAL, 'metal');
    put(rod([0, 3.0, HUB.z], [0, 3.1, HUB.z], 0.26), '#3c424a');
    put(new THREE.SphereGeometry(0.24, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.06, 0), '#c9cdd1', 'gloss', this.rotor);
    put(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 14), '#565c64', 'metal', this.rotor);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.6, r = HUB.radius, w = wing(planform([[0.72, -0.1, 0.2, 0.18], [1.1, -0.14, 0.24, 0.12], [r - 0.55, -0.14, 0.24, 0.1], [r, 0.04, 0.27, 0.07]], { round: 0.03, dihedral: -0.028, y: 0.04 }), 0, 1, 0.01);
      put([w.upper, w.lower].map((g) => g.rotateY(a)), '#2a2e34', 'matt', this.rotor);
      put(new THREE.BoxGeometry(0.3, 0.044, 0.386).translate(r - 0.72, -0.094, 0.05).rotateY(a), '#d9b430', 'matt', this.rotor);
      put([rod([0.1, 0, 0], [0.8, 0.02, 0.02], 0.055, 1.5), rod([0.34, -0.2, 0.18], [0.36, 0.0, 0.16], 0.018)].map((g) => g.rotateY(a)), '#565c64', 'metal', this.rotor);
    }
    const main = blurDisc(HUB.radius, 4, 0.06, 0.6);
    main.rotation.x = -Math.PI / 2;
    this.rotor.add(main);
    this.root.add(this.rotor);
    this.discs.push(main);

    this.lamps = this.lights(0.045, [1.46, 2.6, 4.8], [[0, 3.62, 6.35], [0, 0.44, 0.4]]);
    for (const d of this.discs) d.visible = false;
    this.finish();
  }

  /** Fin with the shrouded tail rotor inside. */
  private fenestron(put: (g: THREE.BufferGeometry | THREE.BufferGeometry[], color: string, finish?: 'gloss' | 'matt' | 'metal', to?: THREE.Object3D) => void) {
    const { y, z, radius: r } = TAIL, side = (pts: Pt[], hole: boolean, depth: number) => {
      const shape = new THREE.Shape();
      pts.forEach(([a, b], i) => (i ? shape.lineTo(a, b) : shape.moveTo(a, b)));
      if (hole) shape.holes.push(new THREE.Path().absarc(z, y, r, 0, Math.PI * 2, true));
      return new THREE.ExtrudeGeometry(shape, { depth: depth - 0.1, bevelThickness: 0.05, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 3, curveSegments: 28 }).translate(0, 0, -(depth - 0.1) / 2).rotateY(-Math.PI / 2);
    };
    // round shroud, fin above, keel below
    const ring: Pt[] = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return [z + Math.cos(a) * (r + 0.2), y + Math.sin(a) * (r + 0.2)]; });
    put(side(ring, true, 0.36), RED);
    put(side([[5.45, 2.4], [5.98, 3.5], [6.72, 3.5], [6.5, 2.44], [5.98, 2.62]], false, 0.16), RED);
    put(side([[6.06, 3.22], [6.0, 3.5], [6.72, 3.5], [6.66, 3.22]], false, 0.17), WHITE);
    put(side([[5.42, 1.58], [5.7, 1.0], [6.36, 1.12], [6.44, 1.52], [5.95, 1.36]], false, 0.15), WHITE);
    put(fuselage(smoothStations([S(4.9, 0.17, 2.18, 1.8, { n: 2.1 }), S(5.3, 0.14, 2.2, 1.76, { n: 2.1 }), S(5.42, 0.1, 2.16, 1.8, { n: 2.1 })], 3), [0.02, 0.02], 20), RED);
    this.tail.position.set(0, y, z);
    put(turnedBody([[0.01, -0.16], [0.1, -0.12], [0.13, 0], [0.13, 0.12]], 14).rotateY(Math.PI / 2), '#c9cdd1', 'gloss', this.tail);
    for (let i = 0; i < 10; i++) put(new THREE.BoxGeometry(0.02, r - 0.12, 0.09).rotateY(0.6).translate(0, (r + 0.1) / 2, 0).rotateX((i / 10) * Math.PI * 2 + (i % 2) * 0.12), '#2a2e34', 'matt', this.tail);
    for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.03, r - 0.1, 0.05).translate(-0.12, (r + 0.1) / 2, 0).rotateX((i / 5) * Math.PI * 2 + 0.3).translate(0, y, z), '#5a6068', 'matt');
    const disc = blurDisc(r, 10, 0.2);
    disc.rotation.y = Math.PI / 2;
    this.tail.add(disc);
    this.root.add(this.tail);
    this.discs.push(disc);
  }

  get group() {
    return this.root;
  }

  /** `power` 0 (parked) .. 1 (flying): the rotors turn. */
  update(dt: number, power: number) {
    if (power) this.blink(dt);
    this.rotor.rotation.y += dt * power * SPIN * Math.PI * 2;
    this.tail.rotation.x += dt * power * SPIN * 2.7 * Math.PI * 2;
    for (const d of this.discs) {
      d.visible = power > 0.3;
      (d.material as THREE.MeshBasicMaterial).opacity = power;
    }
  }
}
