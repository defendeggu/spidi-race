import * as THREE from 'three';
import { CARAVAN } from '@spidi/shared';
import { buildWheel, curve, mergeParts, Parts, rounded, Shell } from './bodywork';
import { glassMat, lampMat, metalMat, paintMat, plasticMat, rubberMat } from './carPaint';
import { lowGraphics } from './quality';
import { applyShadows } from './shadows';

/**
 * Single-axle touring caravan: white body with a raked front and blue swooshes, A-frame drawbar with a coupler head.
 * Metres; the axle stands at the origin, the drawbar points along +Z.
 */
export class CaravanVisual {
  readonly group = new THREE.Group();
  private wheels: THREE.Object3D[] = [];
  private materials: THREE.Material[] = [];
  private up = new THREE.Vector3(0, 1, 0);
  private f3 = new THREE.Vector3();
  private x3 = new THREE.Vector3();
  private basis = new THREE.Matrix4();

  constructor() {
    const C = CARAVAN, p = new Parts(this.group), F = C.front, B = C.rear, W = C.width / 2, T = C.height, FLOOR = 0.42;
    const white = paintMat('#f3f1ea'), band = paintMat('#2b6f9e'), light = paintMat('#8fb9d2'), skirt = plasticMat('#c3c7c9'), glass = glassMat('#22333d');
    const frame = plasticMat('#23282c'), steel = metalMat('#aab2b8', 0.35), rubber = rubberMat(), alloy = metalMat('#c2c8cc', 0.3);
    const tail = lampMat('#c0141d', { emissive: '#3a0000' }), amber = lampMat('#f0a020', { emissive: '#3a2000' }), lamp = lampMat();
    this.materials.push(white, band, light, skirt, glass, frame, steel, rubber, alloy, tail, amber, lamp);

    // body: straight sides, a raked and rounded front, a slightly rounded rear, wheel openings
    const arch = { z: 0, y: C.wheelRadius, r: C.wheelRadius + 0.09 };
    const shell = new Shell({
      rear: B, front: F, arches: [arch], crown: 0.03, sill: curve([[B, FLOOR + 0.12], [B + 0.5, FLOOR], [F - 0.3, FLOOR], [F, FLOOR + 0.12]]),
      top: curve([[B, T - 0.16], [B + 0.18, T - 0.03], [B + 0.5, T], [F - 1.1, T], [F - 0.75, T - 0.06], [F - 0.4, T - 0.45], [F - 0.12, T - 0.95], [F, T - 1.2]]),
      half: (z, y) => W - 0.02 * Math.max(0, y - 1.4) - 0.05 * Math.max(0, (z - F + 0.4) / 0.4) ** 2, edge: curve([[B, 0.07], [F - 0.8, 0.07], [F, 0.1]]),
      bend: (v) => {
        const f = Math.max(0, (v.z - F + 0.6) / 0.6), r = Math.max(0, (B + 0.4 - v.z) / 0.4);
        v.z += -f * 0.12 * (v.x / W) ** 4 + r * 0.06 * (v.x / W) ** 4;
      },
    });
    p.mesh(shell.geometry(0.7), white);
    p.box(C.width - 0.3, 0.1, F - B - 0.5, 0, FLOOR, (F + B) / 2, frame);
    p.pair(0.4, 0.5, 0.8, W - 0.28, 0.58, 0, frame, 0.015);
    p.arch(shell, arch, 0.05, 0.02, skirt);
    // skirt, two swooshes of colour that rise towards the front, rail along the roof edge
    for (const [z0, z1] of [[B + 0.06, -arch.r - 0.06], [arch.r + 0.06, F - 0.14]]) p.onSide(shell, [[z0, FLOOR + 0.13], [z1, FLOOR + 0.13], [z1, FLOOR + 0.27], [z0, FLOOR + 0.27]], skirt, 0.012, [-1, 1], 2, 16);
    p.onSide(shell, [[B + 0.08, 1.0], [F - 0.2, 1.14], [F - 0.2, 1.3], [B + 0.08, 1.05]], band, 0.008, [-1, 1], 8, 24);
    p.onSide(shell, [[B + 0.08, 1.07], [F - 0.5, 1.33], [F - 0.75, 1.37], [B + 0.08, 1.1]], light, 0.008, [-1, 1], 8, 24);
    p.seam(shell, [[B + 0.2, T - 0.17], [(F + B) / 2, T - 0.13], [F - 1.0, T - 0.16]], skirt, 0.014);

    // windows with frames: panorama window in the raked front, side windows, rear window
    const win = (z0: number, z1: number, y0: number, y1: number, sides = [-1, 1]) => {
      p.onSide(shell, rounded([[z0, y0], [z1, y0], [z1, y1], [z0, y1]], 0.09), frame, 0.008, sides);
      p.onSide(shell, rounded([[z0 + 0.035, y0 + 0.035], [z1 - 0.035, y0 + 0.035], [z1 - 0.035, y1 - 0.035], [z0 + 0.035, y1 - 0.035]], 0.07), glass, 0.016, sides);
    };
    win(1.72, 2.72, 1.42, 1.98);
    win(B + 0.45, B + 1.4, 1.42, 1.98);
    p.onTop(shell, rounded([[-0.86, F - 0.1], [0.86, F - 0.1], [0.84, F - 0.62], [-0.84, F - 0.62]], 0.1), frame, 0.008, 20);
    p.onTop(shell, rounded([[-0.82, F - 0.13], [0.82, F - 0.13], [0.8, F - 0.59], [-0.8, F - 0.59]], 0.08), glass, 0.016, 20);
    p.onTail(shell, rounded([[-0.72, 1.45], [0.72, 1.45], [0.72, 2.0], [-0.72, 2.0]], 0.1), frame, 0.008);
    p.onTail(shell, rounded([[-0.68, 1.49], [0.68, 1.49], [0.68, 1.96], [-0.68, 1.96]], 0.08), glass, 0.016);

    // door on the right with window, handle, grab rail and step; service flaps on the left
    p.seam(shell, [[0.62, 0.62], [0.62, 0.7], [0.62, 2.2], [0.66, 2.25], [1.24, 2.25], [1.28, 2.2], [1.28, 0.7], [1.28, 0.62]], frame, 0.007, [-1]);
    win(0.74, 1.16, 1.52, 2.02, [-1]);
    p.box(0.04, 0.05, 0.16, -W - 0.015, 1.3, 0.75, frame, 0.015);
    p.tube([[-W, 1.05, 1.4], [-W - 0.06, 1.1, 1.4], [-W - 0.06, 1.5, 1.4], [-W, 1.55, 1.4]], 0.014, steel);
    p.box(0.42, 0.04, 0.56, -W + 0.12, 0.3, 0.95, steel, 0.012);
    p.pair(0.03, 0.12, 0.03, W - 0.1, 0.36, 0.95, steel, 0.01);
    p.box(0.012, 0.3, 0.5, W + 0.002, 0.88, 1.2, skirt, 0.004);
    p.box(0.012, 0.14, 0.14, W + 0.002, 0.9, -1.2, skirt, 0.004);
    p.box(0.06, 0.05, 0.3, -W - 0.01, 2.18, 1.72, lamp, 0.02);

    // roof: skylights, rolled-up awning on the door side
    p.box(0.72, 0.08, 0.72, 0, T + 0.06, 0.8, frame, 0.03);
    p.mesh(new THREE.SphereGeometry(0.42, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.78, 0.16, 0.78), glass, 0, T + 0.1, 0.8);
    p.box(0.42, 0.08, 0.42, 0, T + 0.06, -0.9, skirt, 0.03);
    p.box(0.1, 0.11, 2.6, -W + 0.03, T - 0.07, 0.3, steel, 0.04);

    // rear: tall lamp clusters in a panel, plate, bumper; reflectors and marker lamps
    for (const s of [-1, 1]) {
      p.box(0.15, 0.5, 0.05, s * (W - 0.16), 0.98, B - 0.005, skirt, 0.025);
      p.box(0.11, 0.2, 0.05, s * (W - 0.16), 1.1, B - 0.018, tail, 0.03);
      p.box(0.11, 0.1, 0.05, s * (W - 0.16), 0.93, B - 0.018, amber, 0.025);
      p.box(0.11, 0.08, 0.05, s * (W - 0.16), 0.82, B - 0.018, lamp, 0.025);
      p.box(0.06, 0.03, 0.05, s * (W - 0.18), T - 0.24, B - 0.004, tail, 0.01);
      for (const z of [B + 0.35, F - 0.6]) p.box(0.02, 0.035, 0.09, s * (W + 0.004), 0.78, z, amber, 0.006);
    }
    p.box(0.52, 0.12, 0.02, 0, 0.86, B - 0.012, white, 0.008);
    p.box(C.width - 0.1, 0.16, 0.12, 0, 0.56, B, skirt, 0.05);
    for (const [x, z] of [[-W + 0.25, B + 0.35], [W - 0.25, B + 0.35], [-W + 0.25, F - 0.4], [W - 0.25, F - 0.4]]) p.box(0.05, 0.05, 0.4, x, FLOOR - 0.06, z, steel, 0.01);

    // axle, A-frame drawbar, gas locker, jockey wheel, coupler head
    p.disc(0.045, C.width - 0.4, 0, C.wheelRadius, 0, frame, 'x');
    for (const s of [-1, 1]) p.tube([[s * 0.6, FLOOR + 0.02, F - 0.4], [0, FLOOR + 0.04, C.coupler - 0.3]], 0.045, steel, 0);
    p.box(1.15, 0.5, 0.42, 0, FLOOR + 0.32, F + 0.1, white, 0.09);
    p.box(1.17, 0.02, 0.44, 0, FLOOR + 0.42, F + 0.1, skirt, 0.008);
    p.disc(0.028, 0.6, 0.13, 0.42, C.coupler - 0.72, steel, 'y');
    p.tube([[0.13, 0.72, C.coupler - 0.72], [0.13, 0.76, C.coupler - 0.72], [0.13, 0.76, C.coupler - 0.6]], 0.012, frame);
    p.disc(0.09, 0.05, 0.13, 0.09, C.coupler - 0.72, rubber, 'x');
    p.box(0.13, 0.11, 0.4, 0, FLOOR + 0.06, C.coupler - 0.18, frame, 0.03);
    p.tube([[0, FLOOR + 0.1, C.coupler - 0.1], [0, FLOOR + 0.24, C.coupler - 0.24], [0, FLOOR + 0.24, C.coupler - 0.4]], 0.018, steel);
    p.mesh(new THREE.SphereGeometry(0.075, 12, 8), frame, 0, FLOOR + 0.04, C.coupler);
    mergeParts(this.group);

    for (const s of [-1, 1]) {
      const holder = new THREE.Group(), spin = new THREE.Group();
      holder.position.set(s * (W - 0.14), C.wheelRadius, 0);
      buildWheel(new Parts(spin), { r: C.wheelRadius, width: 0.2, rim: C.wheelRadius * 0.62, tyre: rubber, face: alloy, dark: frame, nut: steel, style: 'offroad' }, s);
      mergeParts(spin);
      holder.add(spin);
      this.group.add(holder);
      this.wheels.push(spin);
    }
    const len = F - B, mid = (F + B) / 2;
    // soft shadow under the body
    const shade = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.16, depthWrite: false });
    this.materials.push(shade);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(C.width + 0.4, len + 0.4).rotateX(-Math.PI / 2),
      shade,
    );
    shadow.position.set(0, 0.03, mid);
    // the sun casts a real one
    shadow.visible = lowGraphics;
    this.group.add(shadow);
    applyShadows(this.group);
  }

  /**
   * Axle position, heading, drawbar tilt (positive = coupler up) and ground normal; `rolled` turns the
   * wheels. The tilt turns the caravan about its axle, so the coupler stays on the tow ball.
   */
  update(x: number, y: number, z: number, heading: number, pitch: number, rolled: number, up: { x: number; y: number; z: number }, dt: number) {
    this.group.position.set(x, y, z);
    const k = 1 - Math.exp(-dt * 10);
    this.up.x += (up.x - this.up.x) * k;
    this.up.y += (up.y - this.up.y) * k;
    this.up.z += (up.z - this.up.z) * k;
    this.up.normalize();
    const c = Math.cos(pitch);
    const f = this.f3.set(Math.sin(heading) * c, Math.sin(pitch), Math.cos(heading) * c);
    // the drawbar sets the tilt along the caravan; the ground only tilts it sideways
    this.up.addScaledVector(f, -f.dot(this.up)).normalize();
    this.basis.makeBasis(this.x3.crossVectors(this.up, f), this.up, f);
    this.group.quaternion.setFromRotationMatrix(this.basis);
    for (const w of this.wheels) w.rotation.x = rolled / CARAVAN.wheelRadius;
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    for (const m of this.materials) m.dispose();
  }
}

/** A tow bar with ball for the cars that can pull the caravan (rear bumper at -length / 2). */
export function towBar(length: number) {
  const g = new THREE.Group();
  const m = new THREE.MeshPhongMaterial({ color: '#1c2024', shininess: 60 });
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.3), m);
  neck.position.set(0, 0.42, -length / 2 - 0.02);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), m);
  ball.position.set(0, 0.5, -length / 2 - 0.1);
  g.add(neck, ball);
  return g;
}
