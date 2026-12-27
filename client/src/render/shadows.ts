import * as THREE from 'three';
import { lowGraphics, movingShadows } from './quality';

/**
 * Sun shadows in two layers. The moving layer is a sharp map of the surroundings of a view, drawn again in every
 * frame with cars and people. The fixed layer is one map of the whole track, drawn once when it is first shown:
 * trees, rocks and houses keep their shadow up to the horizon, at almost no cost. Outside the moving box
 * (and without it, in low graphics) the fixed layer is used.
 */

/** The shadow box of one view: half size (m), map size and how far in front of the camera its centre lies. */
const WIDE = lowGraphics ? { half: 42, map: 1024, ahead: 30 } : { half: 62, map: 2048, ahead: 46 };
/** 3 and 4 players draw the scene and its shadows once per view: smaller box, smaller map */
const SMALL = { half: 40, map: 1024, ahead: 28 };
const DISTANCE = 320;
const FIXED_MAP = lowGraphics ? 2048 : 4096;

/** With two shadow maps in a scene the first is the moving box and the second the fixed map around it. */
const single = 'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';
const line = `directLight.color *= ( directLight.visible && receiveShadow ) ? ${single} : 1.0;`;
const layer = (i: number) => single.replaceAll('directionalLightShadow.', `directionalLightShadows[ ${i} ].`).replaceAll('[ i ]', `[ ${i} ]`);
/** false when a new three.js version changed this part of the shader (checked by shadows.test.ts) */
export const layered = THREE.ShaderChunk.lights_fragment_begin.includes(line);
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(line, `
		#if NUM_DIR_LIGHT_SHADOWS == 2
			#if UNROLLED_LOOP_INDEX == 0
				if ( receiveShadow ) {
					vec2 box = abs( vDirectionalShadowCoord[ 0 ].xy - 0.5 );
					directLight.color *= max( box.x, box.y ) < 0.49 ? ${layer(0)} : ${layer(1)};
				}
			#endif
		#else
			${line}
		#endif`);

/**
 * Lets the solid parts of `root` cast and receive sun shadows. Flat overlays (markings) only receive;
 * unlit, transparent and shader materials (sky, water, lights, particles) take no part.
 */
export function applyShadows(root: THREE.Object3D, cast = true) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.Material;
    if (m.transparent || m instanceof THREE.MeshBasicMaterial || m instanceof THREE.ShaderMaterial) return;
    o.receiveShadow = true;
    o.castShadow = cast && !m.polygonOffset;
  });
}

/** The moving layer of a new scene. */
export function sunShadow(sun: THREE.DirectionalLight) {
  if (!movingShadows) return;
  sun.castShadow = true;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = DISTANCE * 2;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 1.4;
}

/** Marks a part of the scene that moves (or is too thin for the coarse map): it throws no fixed shadow. */
export function moving<T extends THREE.Object3D>(o: T): T {
  o.userData.moving = true;
  return o;
}

/** Adds the fixed layer for everything inside `area`; call it when the scene is complete. */
export function fixedShadow(scene: THREE.Scene, area: THREE.Box3) {
  const sun = scene.userData.sun as THREE.DirectionalLight, dir = sun.userData.dir as THREE.Vector3;
  // without the moving layer the sun itself has the fixed map; otherwise a second light carries it (and gives no light)
  const light = movingShadows ? new THREE.DirectionalLight('#000000', 0) : sun;
  const centre = area.getCenter(new THREE.Vector3()), radius = area.getSize(new THREE.Vector3()).length() / 2;
  light.target.position.copy(centre);
  light.position.copy(centre).addScaledVector(dir, radius + 50);
  if (light !== sun) scene.add(light, light.target);
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();
  // as small as possible around the area, seen from the sun
  const cam = light.shadow.camera;
  const seen = area.clone().applyMatrix4(new THREE.Matrix4().lookAt(light.position, centre, cam.up).setPosition(light.position).invert());
  cam.left = seen.min.x;
  cam.right = seen.max.x;
  cam.bottom = seen.min.y;
  cam.top = seen.max.y;
  cam.near = Math.max(1, -seen.max.z);
  cam.far = -seen.min.z;
  cam.updateProjectionMatrix();
  const texel = Math.max(seen.max.x - seen.min.x, seen.max.y - seen.min.y) / FIXED_MAP;
  light.castShadow = true;
  light.shadow.mapSize.set(FIXED_MAP, FIXED_MAP);
  light.shadow.bias = -(0.2 + texel) / (cam.far - cam.near);
  light.shadow.normalBias = texel * 1.5;
  light.shadow.radius = 1;
  light.shadow.autoUpdate = false;
  scene.userData.fixedShadow = light;
}

/** Draws the fixed layer once, without the moving parts of the scene. */
export function drawFixedShadow(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const light = scene.userData.fixedShadow as THREE.DirectionalLight | undefined;
  if (!light || light.userData.drawn) return;
  light.userData.drawn = true;
  light.shadow.needsUpdate = true;
  const hidden: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (o.userData.moving && o.visible) hidden.push(o);
  });
  for (const o of hidden) o.visible = false;
  const target = new THREE.WebGLRenderTarget(1, 1), before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(before);
  target.dispose();
  for (const o of hidden) o.visible = true;
}

let stopped = !movingShadows;

/** The soft patch under a vehicle: strong when the sun casts no moving shadow of it, else only a trace of contact. */
export function groundPatch(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>, alone: number, withSun: number) {
  mesh.onBeforeRender = () => { mesh.material.opacity = stopped ? alone : withSun; };
}

/** Weak graphics card: only the fixed layer from now on (the box moves off the map, no shader changes). */
export function stopMovingShadow(sun: THREE.DirectionalLight) {
  stopped = true;
  sun.shadow.autoUpdate = false;
  sun.shadow.matrix.set(0, 0, 0, 5, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 1);
}

const fwd = new THREE.Vector3(), centre = new THREE.Vector3(), dir = new THREE.Vector3();
const right = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

/** Moves the shadow box in front of the camera of the next view, in whole texels so edges do not crawl. */
export function followShadow(sun: THREE.DirectionalLight, camera: THREE.Camera, views: number) {
  if (!movingShadows || !sun.shadow.autoUpdate) return;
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
