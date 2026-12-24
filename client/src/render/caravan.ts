import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CARAVAN } from '@spidi/shared';
import { applyShadows } from './shadows';

/**
 * Single-axle touring caravan: cream body with a blue band, A-frame drawbar with a coupler head.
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
    const C = CARAVAN;
    const mat = (color: string, shininess = 40, extra: THREE.MeshPhongMaterialParameters = {}) => {
      const m = new THREE.MeshPhongMaterial({ color, shininess, ...extra });
      this.materials.push(m);
      return m;
    };
    const shell = mat('#f1ede2', 70, { specular: '#9aa0a4' });
    const band = mat('#2b6f9e', 60);
    const skirt = mat('#5d646a', 30);
    const glass = mat('#1d2f3a', 130, { specular: '#9fc0d2' });
    const frame = mat('#22272b', 25);
    const steel = mat('#9aa3aa', 110);
    const rubber = mat('#151719', 6);
    const tail = mat('#b5121b', 60, { emissive: '#3a0000' });
    const amber = mat('#f0a020', 60, { emissive: '#3a2000' });
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      this.group.add(mesh);
      return mesh;
    };
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, r = 0.03) =>
      add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 3, h / 3, d / 3)), m, x, y, z);

    const len = C.front - C.rear, mid = (C.front + C.rear) / 2;
    const floor = 0.48, top = C.height, h = top - floor, cy = floor + h / 2;
    // body with well rounded edges, a darker skirt below and the blue band along the sides
    box(C.width, h, len, 0, cy, mid, shell, 0.28);
    box(C.width + 0.01, 0.32, len - 0.3, 0, floor + 0.2, mid, skirt, 0.08);
    for (const side of [-1, 1]) {
      box(0.03, 0.16, len - 0.5, side * (C.width / 2 + 0.005), 1.12, mid, band, 0.01);
      box(0.02, 0.05, len - 0.6, side * (C.width / 2 + 0.008), 1.27, mid, band, 0.01);
    }
    // windows: wide front window, side windows, rear window and the door on the -x side
    box(1.7, 0.5, 0.05, 0, 1.75, C.front, glass);
    box(1.4, 0.5, 0.05, 0, 1.75, C.rear, glass);
    for (const side of [-1, 1]) {
      box(0.05, 0.55, 1.1, side * (C.width / 2), 1.72, 2.3, glass);
      box(0.05, 0.55, 0.9, side * (C.width / 2), 1.72, -1.1, glass);
    }
    box(0.05, 1.75, 0.68, -C.width / 2, floor + 0.95, 0.95, shell, 0.04);
    box(0.06, 0.45, 0.4, -C.width / 2, 1.85, 0.95, glass);
    box(0.08, 0.05, 0.16, -C.width / 2 - 0.02, 1.35, 0.72, steel);
    // entry step under the door
    box(0.4, 0.06, 0.6, -C.width / 2 + 0.2, 0.3, 0.95, frame);
    // roof: skylight and a little vent
    box(0.8, 0.12, 0.8, 0, top + 0.04, 0.7, mat('#d9e3e8', 90, { transparent: true, opacity: 0.85 }), 0.05);
    box(0.4, 0.08, 0.4, 0, top + 0.03, -1.0, shell, 0.04);
    // rear: lights, number plate, bumper
    for (const side of [-1, 1]) {
      box(0.25, 0.22, 0.05, side * 0.8, 0.72, C.rear - 0.02, tail);
      box(0.12, 0.08, 0.05, side * 0.8, 0.88, C.rear - 0.02, amber);
    }
    box(0.5, 0.12, 0.03, 0, 0.75, C.rear - 0.03, mat('#f4f4f0', 20));
    box(C.width - 0.2, 0.1, 0.1, 0, 0.45, C.rear - 0.02, frame);
    // axle with fenders
    for (const side of [-1, 1]) {
      const holder = new THREE.Group();
      holder.position.set(side * (C.width / 2 - 0.16), C.wheelRadius, 0);
      const spin = new THREE.Group();
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(C.wheelRadius, C.wheelRadius, 0.2, 20).rotateZ(Math.PI / 2), rubber);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.21, 12).rotateZ(Math.PI / 2), steel);
      spin.add(tyre, rim);
      holder.add(spin);
      this.group.add(holder);
      this.wheels.push(spin);
      box(0.28, 0.05, 0.85, side * (C.width / 2 - 0.12), floor + 0.08, 0, frame);
    }
    box(C.width - 0.4, 0.08, 0.08, 0, C.wheelRadius, 0, frame);
    // A-frame drawbar, gas bottle cover, jockey wheel, coupler head
    const bar = (x0: number, z0: number, x1: number, z1: number) => {
      const l = Math.hypot(x1 - x0, z1 - z0);
      const m = box(0.09, 0.1, l, (x0 + x1) / 2, floor - 0.02, (z0 + z1) / 2, frame, 0.02);
      m.rotation.y = Math.atan2(x1 - x0, z1 - z0);
    };
    bar(-0.55, C.front - 0.2, 0, C.coupler - 0.25);
    bar(0.55, C.front - 0.2, 0, C.coupler - 0.25);
    box(0.95, 0.5, 0.45, 0, floor + 0.27, C.front + 0.15, shell, 0.08);
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.45, 8), steel, 0.12, 0.28, C.coupler - 0.7);
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12).rotateZ(Math.PI / 2), rubber, 0.12, 0.08, C.coupler - 0.7);
    box(0.14, 0.12, 0.42, 0, floor, C.coupler - 0.18, steel, 0.03);
    add(new THREE.SphereGeometry(0.075, 10, 8), frame, 0, floor - 0.02, C.coupler);
    // soft shadow under the body
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(C.width + 0.4, len + 0.4).rotateX(-Math.PI / 2),
      mat('#000000', 0, { transparent: true, opacity: 0.16, depthWrite: false }),
    );
    shadow.position.set(0, 0.03, mid);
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
