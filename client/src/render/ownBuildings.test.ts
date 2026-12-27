import * as THREE from 'three';
import { buildingPlan, HALL_PLANS, HOUSE_PLANS, planHeight, SHOP_PLANS, TOWER_PLANS } from '@spidi/shared';
import { describe, expect, it } from 'vitest';
import { INDUSTRY_PROPS, plantGeometry, windTurbine } from './halls';
import { ownBuilding } from './ownBuildings';

const ALL = [...HALL_PLANS, ...HOUSE_PLANS, ...SHOP_PLANS, ...TOWER_PLANS, ...['hangar-a', 'hangar-b', 'skyline-a', 'skyline-c', 'office-1', 'tpl-fantasy-3x2x2', 'tpl-fantasy-1x2x3', 'tpl-retro-3x3x5', 'tpl-retro-10x4x3', 'tpl-church-4x8x3'].map((n) => buildingPlan(n)!)];

describe('our own buildings', () => {
  it('are light, finite and as large as their plan', () => {
    for (const plan of ALL) {
      const g = ownBuilding(plan), p = g.attributes.position;
      expect(p.count / 3, plan.name).toBeLessThan(plan.unit === 7.5 ? 2500 : 8000);
      expect((p.array as Float32Array).every(Number.isFinite)).toBe(true);
      g.computeBoundingBox();
      const b = g.boundingBox!, slack = 1.3 / plan.unit;
      expect(b.min.y).toBeGreaterThan(-3.01 / plan.unit);
      expect(b.max.y, plan.name).toBeGreaterThan(planHeight(plan) - 0.01);
      // eaves, balconies, steps and awnings may stick out a little
      expect(b.max.x, plan.name).toBeLessThan(plan.w / 2 + slack);
      expect(-b.min.x, plan.name).toBeLessThan(plan.w / 2 + slack);
      expect(b.max.z, plan.name).toBeLessThan(plan.d / 2 + slack);
      expect(-b.min.z, plan.name).toBeLessThan(plan.d / 2 + slack);
    }
  });

  it('have closed walls: from outside, no ray through a wall meets a face from behind first', () => {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), ray = new THREE.Raycaster();
    for (const plan of ALL) {
      const mesh = new THREE.Mesh(ownBuilding(plan), mat), w = plan.wings[0], k = 1 / plan.unit;
      for (let i = 0; i < 12; i++) {
        const y = (0.35 + (i % 4) * 0.7) * k, t = 0.07 + 0.078 * i, x = (w.x0 + (w.x1 - w.x0) * t) * k, z = (w.z0 + (w.z1 - w.z0) * t) * k;
        for (const [o, d] of [[[x, y, 99], [0, 0, -1]], [[x, y, -99], [0, 0, 1]], [[99, y, z], [-1, 0, 0]], [[-99, y, z], [1, 0, 0]]]) {
          ray.set(new THREE.Vector3(...o), new THREE.Vector3(...d));
          const hit = ray.intersectObject(mesh)[0];
          expect(hit, `${plan.name} ${o}`).toBeDefined();
          expect(hit.face!.normal.dot(ray.ray.direction), `${plan.name} ${o} ${d}`).toBeLessThan(0.01);
        }
      }
    }
  });
});

describe('plant between the halls', () => {
  it('is light and finite, and the rotor turns around its hub', () => {
    for (const n of INDUSTRY_PROPS) {
      const p = plantGeometry(n).attributes.position;
      expect(p.count / 3, n).toBeLessThan(3000);
      expect((p.array as Float32Array).every(Number.isFinite), n).toBe(true);
    }
    const { rotor } = windTurbine();
    rotor.computeBoundingSphere();
    expect(rotor.boundingSphere!.center.length()).toBeLessThan(4);
  });
});
