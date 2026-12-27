import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fixedShadow, layered } from './shadows';

describe('shadows', () => {
  it('knows the light shader of this three.js version', () => {
    expect(layered).toBe(true);
    expect(THREE.ShaderChunk.lights_fragment_begin).toContain('NUM_DIR_LIGHT_SHADOWS == 2');
  });

  it('the fixed map covers the whole area', () => {
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight();
    sun.userData.dir = new THREE.Vector3(-0.5, 0.7, -0.4).normalize();
    scene.userData.sun = sun;
    const area = new THREE.Box3(new THREE.Vector3(-300, -10, -500), new THREE.Vector3(700, 90, 400));
    fixedShadow(scene, area);
    const light = scene.userData.fixedShadow as THREE.DirectionalLight, v = new THREE.Vector3();
    light.shadow.updateMatrices(light);
    for (const x of [area.min.x, area.max.x]) for (const y of [area.min.y, area.max.y]) for (const z of [area.min.z, area.max.z]) {
      v.set(x, y, z).applyMatrix4(light.shadow.matrix);
      for (const c of v.toArray()) {
        expect(c).toBeGreaterThan(-0.001);
        expect(c).toBeLessThan(1.001);
      }
    }
  });
});
