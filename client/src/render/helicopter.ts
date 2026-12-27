import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** One ring of a hull: position along the machine, height of its middle, half width and half height (m). */
interface Ring {
  z: number;
  y: number;
  w: number;
  h: number;
}

const RED = 0xd2141e, WHITE = 0xf2f4f8, GLASS = 0x18222f, METAL = 0x3b4250, BLADE = 0x23272f;
/** main rotor: middle and radius; tail rotor */
const HUB = { y: 3.62, z: -0.35, radius: 5.5 };
const TAIL = { x: -0.32, y: 3.3, z: 6.55, radius: 0.98 };
/** turns per second at full power: slower than real, so the eye follows */
const SPIN = 5.5;

/** Tube through rings (rounded boxes); `paint` gives every face its colour, so windows have crisp borders. */
function hull(rings: Ring[], paint: (x: number, y: number, z: number) => number, seg = 24) {
  // finer along the machine than the given rings
  const curve = (k: keyof Ring) => {
    const c = new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(r.z, r[k], 0)), false, 'centripetal');
    return (u: number) => c.getPoint(u).y;
  };
  const z = new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(r.z, 0, 0)), false, 'centripetal');
  const y = curve('y'), w = curve('w'), h = curve('h'), n = rings.length * 6;
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      // between a circle and a box
      const f = (v: number) => Math.sign(v) * Math.abs(v) ** 0.72;
      pos.push(f(c) * Math.max(0.01, w(u)), y(u) + f(s) * Math.max(0.01, h(u)), z.getPoint(u).x);
    }
    if (i < n) for (let k = 0; k < seg; k++) {
      const a = i * seg + k, b = i * seg + ((k + 1) % seg);
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  }
  const smooth = new THREE.BufferGeometry();
  smooth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  smooth.setIndex(idx);
  smooth.computeVertexNormals();
  const g = smooth.toNonIndexed();
  smooth.dispose();
  const p = g.getAttribute('position'), col = new Float32Array(p.count * 3), c = new THREE.Color();
  // two triangles of a square share a colour
  for (let i = 0; i < p.count; i += 6) {
    let mx = 0, my = 0, mz = 0;
    for (let k = 0; k < 6; k++) {
      mx += p.getX(i + k) / 6;
      my += p.getY(i + k) / 6;
      mz += p.getZ(i + k) / 6;
    }
    c.set(paint(mx, my, mz));
    for (let k = 0; k < 6; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function colored(g: THREE.BufferGeometry, hex: number) {
  const out = g.index ? g.toNonIndexed() : g, n = out.getAttribute('position').count, c = new THREE.Color(hex);
  if (out !== g) g.dispose();
  out.deleteAttribute('uv');
  out.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return out;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number) => colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);

function tube(from: THREE.Vector3, to: THREE.Vector3, r: number, hex: number) {
  const d = to.clone().sub(from), g = new THREE.CylinderGeometry(r, r, d.length(), 7);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = from.clone().add(to).multiplyScalar(0.5);
  return colored(g.translate(m.x, m.y, m.z), hex);
}

/**
 * Red and white rescue helicopter, built after the proportions of an EC 145: rounded cabin with a glass
 * nose, high tail boom, end plates on the tailplane, tail rotor, four blades and skids. No emblems.
 * Origin between the skids on the ground, local −Z is forward. Taken over from Spidi Ski; its flight is in shared/townHelicopter.
 */
export class Helicopter {
  readonly group = new THREE.Group();
  private readonly rotor = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly discs: THREE.Mesh[] = [];

  constructor() {
    const cabin = hull([
      { z: -3.95, y: 1.2, w: 0.12, h: 0.12 }, { z: -3.6, y: 1.28, w: 0.58, h: 0.48 }, { z: -2.8, y: 1.5, w: 0.88, h: 0.86 }, { z: -1.8, y: 1.68, w: 0.98, h: 1.06 },
      { z: 0.6, y: 1.7, w: 1, h: 1.08 }, { z: 1.7, y: 1.85, w: 0.9, h: 0.9 }, { z: 2.6, y: 2.2, w: 0.5, h: 0.5 }, { z: 2.9, y: 2.35, w: 0.3, h: 0.32 },
    ], (x, y, z) => {
      const post = Math.abs(x) < 0.07;
      if (z < -2.05 && y > 1.45 && y < 2.5 && !post) return GLASS;
      if (z < -2.7 && y < 1.02 && y > 0.8 && !post) return GLASS;
      const side = Math.abs(x) > 0.6 && y > 1.68 && y < 2.4;
      if (side && ((z > -1.85 && z < -0.85) || (z > -0.6 && z < 0.35) || (z > 0.55 && z < 1.3))) return GLASS;
      return y < 1.22 ? WHITE : RED;
    });
    const boom = hull([{ z: 2.2, y: 2.4, w: 0.42, h: 0.42 }, { z: 4, y: 2.52, w: 0.27, h: 0.3 }, { z: 6.3, y: 2.62, w: 0.16, h: 0.2 }, { z: 6.6, y: 2.62, w: 0.05, h: 0.06 }], (_, y, z) => (z > 3 && z < 3.5 ? WHITE : y < 2.35 ? WHITE : RED), 14);
    const engines = hull([{ z: -1.7, y: 2.75, w: 0.3, h: 0.08 }, { z: -0.9, y: 2.88, w: 0.66, h: 0.38 }, { z: 0.6, y: 2.88, w: 0.68, h: 0.4 }, { z: 1.9, y: 2.72, w: 0.4, h: 0.24 }, { z: 2.5, y: 2.6, w: 0.1, h: 0.08 }], (x, _, z) => (z > 1.35 && Math.abs(x) > 0.2 ? METAL : RED), 16);
    // swept fin, tailplane with end plates
    const fin = new THREE.Shape([new THREE.Vector2(5.6, 2.65), new THREE.Vector2(6.35, 3.85), new THREE.Vector2(6.85, 3.85), new THREE.Vector2(6.6, 2.55)]);
    const finG = colored(new THREE.ExtrudeGeometry(fin, { depth: 0.12, bevelEnabled: false }).applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -0.06, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)), RED);
    const parts = [
      cabin, boom, engines, finG,
      box(2.9, 0.08, 0.5, 0, 2.62, 5.15, WHITE),
      box(0.07, 1.05, 0.72, -1.45, 2.66, 5.25, RED), box(0.07, 1.05, 0.72, 1.45, 2.66, 5.25, RED),
      colored(new THREE.CylinderGeometry(0.09, 0.14, 0.62, 8).translate(0, 3.38, HUB.z), METAL),
      // hoist above the right door
      tube(new THREE.Vector3(0.7, 2.78, -0.4), new THREE.Vector3(1.32, 2.6, -0.4), 0.07, METAL), box(0.18, 0.18, 0.42, 1.25, 2.5, -0.4, METAL),
    ];
    for (const x of [-1.1, 1.1]) {
      parts.push(tube(new THREE.Vector3(x, 0.07, -2.4), new THREE.Vector3(x, 0.07, 1.6), 0.07, METAL), tube(new THREE.Vector3(x, 0.07, -2.4), new THREE.Vector3(x, 0.32, -2.85), 0.06, METAL));
      for (const z of [-1.5, 0.8]) parts.push(tube(new THREE.Vector3(x, 0.07, z), new THREE.Vector3(x * 0.55, 0.78, z), 0.06, METAL));
    }
    const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x555555 });
    const body = this.mesh(mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p; }))!, mat);
    parts.forEach((p) => p.dispose());
    this.group.add(body, this.rotor, this.tail);

    const blades = [0, 1, 2, 3].map((k) => box(HUB.radius - 0.3, 0.035, 0.3, HUB.radius / 2 + 0.15, 0, 0, BLADE).rotateZ(-0.03).rotateY((k * Math.PI) / 2 + 0.6));
    blades.push(colored(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 10), METAL));
    this.rotor.add(this.mesh(mergeGeometries(blades)!, mat));
    this.rotor.position.set(0, HUB.y + 0.08, HUB.z);
    const small = [0, 1].map((k) => box(0.05, TAIL.radius * 2, 0.17, 0, 0, 0, WHITE).rotateX((k * Math.PI) / 2));
    this.tail.add(this.mesh(mergeGeometries(small)!, mat));
    this.tail.position.set(TAIL.x, TAIL.y, TAIL.z);
    [...blades, ...small].forEach((g) => g.dispose());

    // spinning, the blades blur into a disc
    const blur = new THREE.MeshBasicMaterial({ color: 0x2a3140, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const disc = (r: number, parent: THREE.Object3D, turn: (g: THREE.BufferGeometry) => void) => {
      const g = new THREE.CircleGeometry(r, 40);
      turn(g);
      const m = new THREE.Mesh(g, blur);
      m.visible = false;
      parent.add(m);
      this.discs.push(m);
    };
    disc(HUB.radius, this.rotor, (g) => g.rotateX(-Math.PI / 2));
    disc(TAIL.radius, this.tail, (g) => g.rotateY(Math.PI / 2));
  }

  private mesh(g: THREE.BufferGeometry, m: THREE.Material) {
    return new THREE.Mesh(g, m);
  }

  /** `power` 0 (parked) .. 1 (flying): the rotors turn. */
  update(dt: number, power: number) {
    this.rotor.rotation.y += dt * power * SPIN * Math.PI * 2;
    this.tail.rotation.x += dt * power * SPIN * 2.7 * Math.PI * 2;
    for (const d of this.discs) {
      d.visible = power > 0.3;
      (d.material as THREE.MeshBasicMaterial).opacity = 0.22 * power;
    }
  }
}
