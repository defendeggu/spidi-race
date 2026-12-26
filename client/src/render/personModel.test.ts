import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Dog, doctorLook, fireLook, Person, policeLook, randomLook } from './personModel';

const mesh = (o: THREE.Object3D) => o.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
/** lowest and highest point of the posed body */
function heights(o: THREE.Object3D) {
  o.updateMatrixWorld(true);
  const m = mesh(o), v = new THREE.Vector3();
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < m.geometry.attributes.position.count; i++) {
    m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
    lo = Math.min(lo, v.y);
    hi = Math.max(hi, v.y);
  }
  return [lo, hi];
}

describe('people', () => {
  it('are light, stand on the ground and have full bone weights', () => {
    const base = randomLook(3, false, false);
    for (const look of [...Array.from({ length: 26 }, (_, i) => randomLook(i, i % 2 === 0, false)), policeLook(base), fireLook(base), doctorLook(base)]) {
      const p = new Person(look), g = mesh(p.obj).geometry, w = g.attributes.skinWeight;
      expect(g.index!.count / 3).toBeLessThan(2200);
      for (let i = 0; i < w.count; i++) expect(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)).toBeCloseTo(1, 4);
      const [lo, hi] = heights(p.obj);
      expect(Math.abs(lo)).toBeLessThan(0.03);
      expect(hi).toBeGreaterThan(1.6);
      expect(hi).toBeLessThan(2.05);
    }
  });

  it('keep a foot near the ground while walking', () => {
    const p = new Person(randomLook(4, true, false));
    for (let k = 0; k < 60; k++) {
      p.update(k / 30, 1 / 30, 1.3);
      expect(Math.abs(heights(p.obj)[0])).toBeLessThan(0.09);
    }
  });

  it('share the geometry of the same look; children are smaller', () => {
    const a = new Person(randomLook(5, false, false)), b = new Person(randomLook(5, false, false));
    expect(mesh(a.obj).geometry).toBe(mesh(b.obj).geometry);
    expect(heights(new Person(randomLook(5, false, true)).obj)[1]).toBeLessThan(1.4);
    expect(heights(new Dog(1).obj)[1]).toBeLessThan(0.75);
  });
});
