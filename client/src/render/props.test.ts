import * as THREE from 'three';
import { CONTAINER_20, CONTAINER_40, getTown, SEMI_TRUCK } from '@spidi/shared';
import { describe, expect, it } from 'vitest';
import { PROP_MODELS, isOwnProp, propGeometry } from './props';

describe('ships, cemetery and skate park', () => {
  it('are light, finite and have unit normals', () => {
    for (const n of PROP_MODELS) {
      const g = propGeometry(n), p = g.attributes.position, nor = g.attributes.normal;
      expect((p.array as Float32Array).every(Number.isFinite), n).toBe(true);
      expect(p.count / 3, n).toBeLessThan(n.startsWith('wc-ship') ? 6000 : n === 'semi-truck' ? 8000 : n.startsWith('wc-') ? 2600 : 900);
      for (let i = 0; i < nor.count; i += 97) expect(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)), n).toBeCloseTo(1, 3);
    }
  });

  it('boats float: the keel is below the water line, the deck above', () => {
    for (const n of PROP_MODELS.filter((m) => /^wc-(ship|boat|buoy)/.test(m))) {
      const g = propGeometry(n);
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y, n).toBeLessThan(-0.2);
      expect(g.boundingBox!.min.y, n).toBeGreaterThan(-2);
      expect(g.boundingBox!.max.y, n).toBeGreaterThan(0.6);
    }
  });

  it('solid parts face outwards', () => {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    for (const [n, h] of [['wc-ship-cargo-a', 2], ['wc-ship-cargo-b', 2], ['wc-boat-tug-a', 0.8], ['wc-boat-sail-b', 0.5], ['gy-pillar-obelisk', 2.5], ['gy-crypt-small', 1.6], ['gy-pine', 3], ['sk-obstacle-box', 0.6]] as const) {
      const mesh = new THREE.Mesh(propGeometry(n), mat);
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6 + 0.1, d = new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a));
        const hit = new THREE.Raycaster(new THREE.Vector3(0, h, 0).addScaledVector(d, -60), d).intersectObject(mesh)[0];
        if (hit) expect(hit.face!.normal.dot(d), `${n} ${k}`).toBeLessThan(0.01);
      }
    }
  });

  it('the lorry stands on its wheels and fits its collision box (only the mirrors stick out)', () => {
    const g = propGeometry('semi-truck'), [w, l, h] = SEMI_TRUCK;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    expect(min.y).toBeCloseTo(0, 1);
    expect(max.y).toBeLessThanOrEqual(h);
    expect(max.z).toBeLessThanOrEqual(l / 2 + 0.05);
    expect(min.z).toBeGreaterThanOrEqual(-l / 2 - 0.05);
    expect(max.x).toBeLessThan(w / 2 + 0.35);
    expect(max.x).toBeCloseTo(-min.x, 1);
  });

  it('containers have their real size', () => {
    for (const [n, [w, l, h]] of [['container-20', CONTAINER_20], ['container-40', CONTAINER_40], ['container-40-spidi', CONTAINER_40]] as const) {
      const g = propGeometry(n);
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      expect(max.x - min.x, n).toBeCloseTo(w, 1);
      expect(max.y - min.y, n).toBeCloseTo(h, 1);
      expect(max.z - min.z, n).toBeCloseTo(l, 0);
      expect(min.y, n).toBeCloseTo(0, 2);
    }
  });

  it('every ship, grave and skate obstacle of the town has a model that fits its box', () => {
    const town = getTown();
    const used = town.props.filter((p) => /^(wc|gy|sk)-/.test(p.model));
    expect(used.length).toBeGreaterThan(100);
    for (const p of used) {
      expect(isOwnProp(p.model), p.model).toBe(true);
      expect(p.scale, p.model).toBe(1);
      if (!/^sk-|gy-(bench|crypt|gravestone)|pile/.test(p.model)) continue;
      const g = propGeometry(p.model);
      g.computeBoundingBox();
      const b = g.boundingBox!, turned = Math.abs(Math.sin(p.rot)) > 0.5, w = turned ? p.d : p.w, d = turned ? p.w : p.d;
      expect(b.max.x - b.min.x, p.model).toBeLessThan(w + 1);
      expect(b.max.z - b.min.z, p.model).toBeLessThan(d + 1);
    }
  });
});
