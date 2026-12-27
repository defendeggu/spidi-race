import * as THREE from 'three';
import { fuselage, smoothStations, turnedBody, wing, type Rib, type Station } from './loft';
import { canvas, type Finish, type Kit, type Pt } from './skin';

/** Wheels, small wing-like parts and propellers of the aircraft. Taken over from Spidi Flight. */
const TYRE = '#1a1b1e', RUBBER = '#2a2c30';

/** Tyre with a round profile and a hub, standing on its contact point. */
export function wheel(k: Kit, to: THREE.Object3D | undefined, x: number, ground: number, z: number, r: number, wide: number, hub: string, finish: Finish) {
  const e = wide / 2, y = ground + r, tyre: Pt[] = [[r * 0.56, -e * 0.72], [r * 0.76, -e], [r * 0.93, -e * 0.82], [r, -e * 0.34], [r, e * 0.34], [r * 0.93, e * 0.82], [r * 0.76, e], [r * 0.56, e * 0.72]];
  k.put(turnedBody(tyre, 24).rotateY(Math.PI / 2).translate(x, y, z), TYRE, 'matt', to);
  k.put(new THREE.CylinderGeometry(r * 0.57, r * 0.57, wide * 0.6, 18).rotateZ(Math.PI / 2).translate(x, y, z), hub, finish, to);
  k.put(new THREE.CylinderGeometry(r * 0.2, r * 0.2, wide * 0.86, 10).rotateZ(Math.PI / 2).translate(x, y, z), RUBBER, 'matt', to);
}
/** Small wing-like part that stands or lies fixed. */
export function blade(k: Kit, ribs: Rib[], color: string, turn?: THREE.Matrix4, finish: Finish = 'gloss', to?: THREE.Object3D) {
  const w = wing(ribs, 0, 1, 0);
  for (const g of [w.upper, w.lower]) k.put(turn ? g.applyMatrix4(turn) : g, color, finish, to);
}
export const M = (x: number, y: number, z: number, rz = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(rz));
/** Pod: small streamlined body. */
export const pod = (st: Station[], round: Pt = [0.03, 0.02]) => fuselage(smoothStations(st, 3), round, 18);
/** Twisted propeller blade along x: steep at the hub, flat at the tip; black with a small yellow tip. */
export function propBlade(r: number, wide: number, sweep = 0, color = '#17191d') {
  const ribs: Rib[] = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, chord = wide * (0.42 + 1.75 * t - 1.6 * t * t) * (t > 0.95 ? 0.55 : 1);
    return { at: r * (0.1 + 0.9 * t), le: -chord * 0.45 + sweep * t * t, chord, thick: 0.18 - 0.11 * t, y: 0 };
  });
  const w = wing(ribs, 0, 1, 0.03), dark = new THREE.Color(color), tip = new THREE.Color('#d9b430');
  return [w.upper, w.lower].map((g) => {
    const q = g.attributes.position, col = new Float32Array(q.count * 3);
    for (let v = 0; v < q.count; v++) {
      const x = q.getX(v), a = 1.05 - 0.72 * (x / r), y = q.getY(v), z = q.getZ(v), c = x > r * 0.93 ? tip : dark;
      q.setXYZ(v, x, z * Math.cos(a) - y * Math.sin(a), z * Math.sin(a) + y * Math.cos(a));
      col.set([c.r, c.g, c.b], v * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  });
}
/** The shimmer of a turning propeller or rotor. */
export function blurDisc(r: number, blades: number, hub = 0.1, strength = 1) {
  const map = canvas(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 127), a = (v: number) => `rgba(28,31,37,${v * strength})`;
    g.addColorStop(0, a(0.55));
    g.addColorStop(hub, a(0.4));
    g.addColorStop(0.55, a(0.2));
    g.addColorStop(0.92, a(0.12));
    g.addColorStop(0.94, `rgba(205,175,80,${0.16 * strength})`);
    g.addColorStop(0.985, `rgba(205,175,80,${0.1 * strength})`);
    g.addColorStop(1, 'rgba(205,175,80,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    // soft shadows of the blades standing in the light
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < blades * 2; i++) {
      c.fillStyle = `rgba(18,20,25,${0.12 * strength})`;
      c.beginPath();
      c.moveTo(128, 128);
      c.arc(128, 128, 128, (i / blades) * Math.PI, (i / blades) * Math.PI + 0.32);
      c.fill();
    }
  });
  return new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
}
