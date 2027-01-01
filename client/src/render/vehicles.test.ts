import * as THREE from 'three';
import { EXTRAS, FREIGHT_CARS, KART_CARS, SBAHN_CARS, TRAIN_HALF_WIDTH } from '@spidi/shared';
import { describe, expect, it } from 'vitest';
import { buildKart, isKart, kartParts } from './kart';
import { trainCars } from './trains';

const size = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  return g.boundingBox!;
};

describe('trains', () => {
  it('fit the timetable and the collision boxes, wheels on the rails', () => {
    for (const [id, lengths] of [['sbahn', SBAHN_CARS], ['freight', FREIGHT_CARS]] as const) {
      const cars = trainCars(id);
      expect(cars).toHaveLength(lengths.length);
      cars.forEach(({ geometry }, i) => {
        const b = size(geometry), p = geometry.attributes.position;
        expect((p.array as Float32Array).every(Number.isFinite)).toBe(true);
        expect(p.count / 3).toBeLessThan(5000);
        // the coupling may reach into the gap between two cars
        expect(b.max.z - b.min.z).toBeLessThanOrEqual(lengths[i] + 0.2);
        expect(b.max.z - b.min.z).toBeGreaterThan(lengths[i] - 0.5);
        expect(Math.max(b.max.x, -b.min.x)).toBeLessThanOrEqual(TRAIN_HALF_WIDTH);
        expect(Math.abs(b.min.y)).toBeLessThan(0.02);
      });
    }
    expect(trainCars('sbahn').map((c) => c.flip)).toEqual([false, false, false, true]);
  });
});

describe('karts', () => {
  it('all five have their own shape, stand on their wheels and match the size of the spec', () => {
    const shapes = new Set<number>();
    for (const spec of KART_CARS) {
      if (!isKart(spec.model)) throw new Error(`${spec.model} fehlt`);
      const k = kartParts(spec.model), d = size(k.detail), paint = size(k.paint);
      shapes.add(k.paint.attributes.position.count * 7 + k.detail.attributes.position.count);
      expect((k.paint.attributes.position.count + k.detail.attributes.position.count) / 3).toBeLessThan(9000);
      const length = Math.max(d.max.z, paint.max.z) - Math.min(d.min.z, paint.min.z);
      expect(Math.abs(length - spec.shape.length)).toBeLessThan(0.5);
      const built = buildKart(spec.color, new THREE.MeshBasicMaterial(), spec.model);
      expect(built.wheels).toHaveLength(4);
      for (const w of built.wheels) expect(new THREE.Box3().setFromObject(w).min.y).toBeCloseTo(0, 2);
    }
    expect(shapes.size).toBe(5);
  });

  it('extras change the looks only, and never another kart', () => {
    const build = (extras = {}) => buildKart('#3a7ad8', new THREE.MeshBasicMaterial(), 'kart-oodi', extras);
    const plain = build(), colour = (k: typeof plain) => (k.materials[0] as THREE.MeshPhongMaterial).color.getHexString();
    for (const [item, { slot }] of Object.entries(EXTRAS)) {
      const k = build({ [slot]: item }), b = new THREE.Box3().setFromObject(k.body);
      expect([k.height, k.wheelRadius, k.wheels.map((w) => w.position)]).toEqual([plain.height, plain.wheelRadius, plain.wheels.map((w) => w.position)]);
      // the crown stays below the name
      expect(b.max.y).toBeLessThan(2.2);
      expect(k.body.children.length - plain.body.children.length).toBe(slot === 'top' ? 1 : 0);
      if (slot === 'paint') expect([colour(k), !!(k.materials[0] as THREE.MeshPhongMaterial).map]).not.toEqual([colour(plain), false]);
    }
    expect([colour(build()), colour(build({ paint: 'aus-der-zukunft', top: 'lack-gold' }))]).toEqual(['3a7ad8', '3a7ad8']);
  });

  it('the fairings face outwards', () => {
    const mesh = new THREE.Mesh(kartParts('kart-oobi').paint, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const ray = new THREE.Raycaster(new THREE.Vector3(0.1, 5, 1.1), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(mesh)[0].face!.normal.y).toBeGreaterThan(0);
  });
});
