import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCarState, getCar, getTrack } from '@spidi/shared';
import { GATE_PANEL } from '@spidi/shared/ski';
import { GatePanels } from './gatePanels';

const track = getTrack('lauberhorn'), { track: piste, course } = track.piste!, spec = getCar('roki');
const make = () => new GatePanels(piste, course, new THREE.MeshBasicMaterial());
/** a car on the piste at the place s (from the top), d beside the middle, driving uphill with v */
const car = (s: number, d: number, v: number) => {
  const p = piste.pointAt(s, d), tg = piste.tangent(s), l = Math.hypot(tg.x, tg.z), state = createCarState('x', track, p.x, p.z, Math.atan2(-tg.x, -tg.z));
  return { spec, state: Object.assign(state, { y: p.y, vx: (-tg.x / l) * v, vz: (-tg.z / l) * v }) };
};
const gate = course.gates[10], beside = gate.d + gate.width / 2 + GATE_PANEL / 2;
/** height of the top of the poles above the snow below it */
function tops(g: GatePanels) {
  const m = new THREE.Matrix4(), mesh = g.group.children[0] as THREE.InstancedMesh;
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, m);
    const p = new THREE.Vector3(0, 2.5, 0).applyMatrix4(m);
    return p.y - piste.heightAt(p.x, p.z).y;
  });
}

describe('gate panels', () => {
  it('stand at both sides of every gate and stay when a car drives through the middle', () => {
    const g = make();
    expect(tops(g)).toHaveLength(course.gates.length * 2);
    for (const h of tops(g)) expect(h).toBeCloseTo(2.5, 0);
    expect(g.knock([car(gate.s, gate.d, 25)])).toEqual([]);
    expect(g.down).toBe(0);
  });

  it('a car knocks over the panel it drives into: it falls the way the car goes and stays down', () => {
    for (const v of [25, -8, 0.5]) {
      const g = make();
      expect(g.knock([car(gate.s, gate.d, 25), car(gate.s, beside, v)])).toEqual([1]);
      expect(g.knock([car(gate.s, beside, v)])).toEqual([]);
      for (let k = 0; k < 300; k++) g.animate(1 / 60);
      const low = tops(g).filter((h) => h < 1);
      expect(low).toHaveLength(1);
      // on the snow, not below it
      expect(low[0]).toBeGreaterThan(-0.15);
      expect(low[0]).toBeLessThan(0.5);
    }
  });

  it('every panel lies on the snow, whichever way it falls', () => {
    for (const v of [20, -20]) {
      const g = make();
      for (const c of course.gates) for (const side of [-1, 1]) g.knock([car(c.s, c.d + side * (c.width / 2 + GATE_PANEL / 2), v)]);
      expect(g.down).toBe(course.gates.length * 2);
      for (let k = 0; k < 300; k++) g.animate(1 / 60);
      for (const h of tops(g)) expect(Math.abs(h - 0.08)).toBeLessThan(0.2);
    }
  });

  it('a car high in the air passes over it; a new race puts all up again', () => {
    const g = make(), jump = car(gate.s, beside, 30);
    jump.state.y += 3;
    expect(g.knock([jump])).toEqual([]);
    expect(g.knock([car(gate.s, beside, 30)])).toEqual([0]);
    g.animate(0.2);
    expect(g.down).toBe(1);
    g.reset();
    expect(g.down).toBe(0);
    for (const h of tops(g)) expect(h).toBeCloseTo(2.5, 0);
  });

  it('no car gets past a panel between two pictures, even at top speed', () => {
    const g = make(), v = 45;
    for (let s = gate.s + 20 + 0.37; s > gate.s - 20; s -= v / 20) g.knock([car(s, beside, v)]);
    expect(g.down).toBe(1);
  });
});
