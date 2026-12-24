import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getCar } from '@spidi/shared';
import { loadAssets } from './render/assets';
import { LIVERIES, planeGeometries, planeMaterial } from './render/airportScenery';
import { CaravanVisual } from './render/caravan';
import { CarVisual } from './render/carModel';
import { addLighting, THEMES } from './render/lighting';
import { applyShadows } from './render/shadows';
import { renderer, renderViewports } from './renderer';

/**
 * Developer aid (client/*-preview.html): one model on a plain floor in the light of the game. Drag to rotate,
 * scroll to zoom; `?az=30&el=15&d=8` sets the camera (degrees from the front, degrees up, metres).
 */
export async function preview(what: string) {
  const q = new URLSearchParams(location.search);
  const num = (key: string, def: number) => Number(q.get(key) ?? def);
  const scene = new THREE.Scene();
  addLighting(scene, { ...THEMES.speedway, clouds: 0.4 }, 300);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a7adb2' }));
  floor.receiveShadow = true;
  scene.add(floor);
  let size = 8, height = 0.95;
  if (what === 'plane') {
    const { body, livery } = planeGeometries();
    const plane = new THREE.Group();
    plane.add(new THREE.Mesh(body, planeMaterial()), new THREE.Mesh(livery, planeMaterial(LIVERIES[num('livery', 0)])));
    plane.position.z = 18;
    applyShadows(plane);
    scene.add(plane);
    size = 45;
    height = 4;
  } else if (what === 'caravan') scene.add(new CaravanVisual().group);
  else {
    await loadAssets(() => {});
    scene.add(new CarVisual(getCar(what)).group);
  }
  const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 9000);
  const az = (num('az', 35) * Math.PI) / 180, el = (num('el', 14) * Math.PI) / 180, d = num('d', size);
  camera.position.set(Math.sin(az) * Math.cos(el) * d, height + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, height, 0);
  controls.update();
  renderer.setAnimationLoop(() => {
    renderViewports(scene, [{ camera, rect: [0, 0, 1, 1] }]);
    document.body.dataset.ready = String(renderer.info.render.calls);
  });
}
