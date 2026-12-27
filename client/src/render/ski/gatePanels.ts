import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CarSpec, CarState } from '@spidi/shared';
import { GATE_PANEL, type Course, type Track } from '@spidi/shared/ski';

/** height of the poles; a car higher than this above the snow jumps over them (m) */
const POLE = 2.5;
/** where the bumper pushes (m above the snow), and how fast a panel can be knocked over (rad/s) */
const BUMPER = 0.6;
const PUSH = { min: 3, max: 15 };
/** a falling rod of this length: 1.5 g / length (1/s²); what is left of the speed when it hits the snow, and at most (rad/s) */
const FALL = (1.5 * 9.81) / POLE;
const BOUNCE = { part: 0.25, max: 1.4 };
/** poles and cloth are not flat: so far above the snow it comes to rest (rad) */
const REST = 0.03;

/** Two poles with the flag between them, standing in the snow; it falls about the line between the feet. */
interface Panel {
  /** middle between the feet, vector from one foot to the other, and uphill (horizontal, length 1) */
  at: THREE.Vector3;
  across: THREE.Vector3;
  up: THREE.Vector3;
  /** angle at which it lies on the snow after falling uphill and downhill */
  flat: [number, number];
  /** angle from upright, positive uphill, and its speed */
  angle: number;
  speed: number;
  /** direction it falls to; 0: stands */
  way: number;
}

type Car = { state: CarState; spec: CarSpec };

/** The flag panels of the gates. A car that drives into one knocks it over; it stays down until the next race. */
export class GatePanels {
  readonly group = new THREE.Group();
  private readonly panels: Panel[] = [];
  private readonly poles: THREE.InstancedMesh;
  private readonly flags: THREE.InstancedMesh;

  constructor(t: Track, course: Course, cloth: THREE.Material) {
    for (const g of course.gates) for (const side of [-1, 1]) {
      const d = g.d + side * (g.width / 2 + GATE_PANEL / 2), v = (s: number, lat: number) => { const p = t.pointAt(s, lat); return new THREE.Vector3(p.x, p.y, p.z); };
      const a = v(g.s, d - GATE_PANEL / 2), b = v(g.s, d + GATE_PANEL / 2), tg = t.tangent(g.s), at = a.clone().add(b).multiplyScalar(0.5);
      const up = new THREE.Vector3(-tg.x, 0, -tg.z).normalize();
      // the snow where the poles will lie, in both directions
      const flat = [1, -1].map((way) => {
        const rise = Math.max(...[0.4, 0.7, 1].map((k) => (v(g.s - way * POLE * k, d).y - at.y) / (POLE * k)));
        return way * (Math.PI / 2 - REST - Math.atan(rise));
      }) as [number, number];
      this.panels.push({ at, across: b.sub(a), up, flat, angle: 0, speed: 0, way: 0 });
    }
    const pole = new THREE.CylinderGeometry(0.035, 0.035, POLE, 8).translate(0, POLE / 2, 0);
    // x is measured in widths of the panel
    const pair = mergeGeometries([-0.5, 0.5].map((x) => pole.clone().scale(1 / GATE_PANEL, 1, 1).translate(x, 0, 0)))!;
    pole.dispose();
    this.poles = new THREE.InstancedMesh(pair, new THREE.MeshLambertMaterial({ color: 0xf4f6fa }), this.panels.length);
    this.flags = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1.4).translate(0, 1.75, 0), cloth, this.panels.length);
    this.flags.castShadow = true;
    this.group.add(this.poles, this.flags);
    this.panels.forEach((_, i) => this.place(i));
    // room for those that lie on the snow
    for (const m of [this.poles, this.flags]) {
      m.computeBoundingSphere();
      m.boundingSphere!.radius += POLE;
    }
  }

  /** How many are down. */
  get down() {
    return this.panels.filter((p) => p.way).length;
  }

  /** All stand again. */
  reset() {
    this.panels.forEach((p, i) => {
      p.angle = p.speed = p.way = 0;
      this.place(i);
    });
  }

  /** Knocks over what the cars touch; returns the index of the car for every panel that falls. */
  knock(cars: readonly Car[]): number[] {
    const hits: number[] = [];
    for (const p of this.panels) {
      if (p.way) continue;
      const k = cars.findIndex(({ state: c, spec }) => touches(p, c, spec));
      if (k < 0) continue;
      const c = cars[k].state, v = c.vx * p.up.x + c.vz * p.up.z;
      // a car that only turns on the spot pushes it away from itself
      p.way = Math.sign(Math.abs(v) > 0.3 ? v : (p.at.x - c.x) * p.up.x + (p.at.z - c.z) * p.up.z) || 1;
      p.speed = p.way * Math.min(PUSH.max, Math.max(PUSH.min, Math.abs(v) / BUMPER));
      hits.push(k);
    }
    return hits;
  }

  animate(dt: number) {
    this.panels.forEach((p, i) => {
      const flat = p.flat[p.way > 0 ? 0 : 1];
      if (!p.way || (!p.speed && p.angle === flat)) return;
      p.speed += FALL * Math.sin(Math.abs(p.angle)) * p.way * dt;
      p.angle += p.speed * dt;
      if ((p.angle - flat) * p.way >= 0) {
        p.angle = flat;
        p.speed = Math.abs(p.speed) > 1.6 ? -p.way * Math.min(BOUNCE.max, Math.abs(p.speed) * BOUNCE.part) : 0;
      }
      this.place(i);
    });
  }

  private place(i: number) {
    const { at, across, up, angle } = this.panels[i], c = Math.cos(angle), s = Math.sin(angle);
    // the feet stay in the snow; the flag looks downhill and uphill
    const y = new THREE.Vector3(up.x * s, c, up.z * s), z = new THREE.Vector3(up.x * c, -s, up.z * c);
    const m = new THREE.Matrix4().makeBasis(across, y, z).setPosition(at);
    for (const mesh of [this.poles, this.flags]) {
      mesh.setMatrixAt(i, m);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

/** Does the outline of the car lie over the line between the feet? */
function touches(p: Panel, c: CarState, spec: CarSpec) {
  const dx = p.at.x - c.x, dz = p.at.z - c.z, l = spec.shape.length / 2, w = spec.shape.width / 2;
  if (dx * dx + dz * dz > (l + w + GATE_PANEL) ** 2 || c.y - p.at.y > POLE) return false;
  const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
  for (let k = -2; k <= 2; k++) {
    const x = dx + (p.across.x * k) / 4, z = dz + (p.across.z * k) / 4;
    if (Math.abs(x * fx + z * fz) < l && Math.abs(x * fz - z * fx) < w) return true;
  }
  return false;
}
