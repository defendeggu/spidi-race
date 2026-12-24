import * as THREE from 'three';
import { lowGraphics } from './quality';

/** The shadow box of one view: half size (m), map size and how far in front of the camera its centre lies. */
const WIDE = { half: 62, map: 2048, ahead: 46 };
/** 3 and 4 players draw the scene and its shadows once per view: smaller box, smaller map */
const SMALL = { half: 40, map: 1024, ahead: 28 };
const DISTANCE = 320;

/**
 * Lets the solid parts of `root` cast and receive sun shadows. Flat overlays (markings) only receive;
 * unlit, transparent and shader materials (sky, water, lights, particles) take no part.
 */
export function applyShadows(root: THREE.Object3D, cast = true) {
  if (lowGraphics) return;
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.Material;
    if (m.transparent || m instanceof THREE.MeshBasicMaterial || m instanceof THREE.ShaderMaterial) return;
    o.receiveShadow = true;
    o.castShadow = cast && !m.polygonOffset;
  });
}

export function sunShadow(sun: THREE.DirectionalLight) {
  if (lowGraphics) return;
  sun.castShadow = true;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = DISTANCE * 2;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 1.4;
}

const fwd = new THREE.Vector3(), centre = new THREE.Vector3(), dir = new THREE.Vector3();
const right = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

/** Moves the shadow box in front of the camera of the next view, in whole texels so edges do not crawl. */
export function followShadow(sun: THREE.DirectionalLight, camera: THREE.Camera, views: number) {
  if (!sun.castShadow) return;
  const s = views > 2 ? SMALL : WIDE;
  const cam = sun.shadow.camera;
  if (cam.right !== s.half) {
    cam.left = cam.bottom = -s.half;
    cam.right = cam.top = s.half;
    cam.updateProjectionMatrix();
    sun.shadow.mapSize.set(s.map, s.map);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  camera.getWorldDirection(fwd).setY(0).normalize();
  centre.copy(camera.position).addScaledVector(fwd, s.ahead);
  dir.copy(sun.userData.dir as THREE.Vector3);
  right.crossVectors(Y, dir).normalize();
  up.crossVectors(dir, right);
  const texel = (2 * s.half) / s.map;
  for (const axis of [right, up]) {
    const d = centre.dot(axis);
    centre.addScaledVector(axis, Math.round(d / texel) * texel - d);
  }
  sun.target.position.copy(centre);
  sun.position.copy(centre).addScaledVector(dir, DISTANCE);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
}
