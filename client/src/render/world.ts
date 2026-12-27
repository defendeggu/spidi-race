import * as THREE from 'three';
import { getTrack, type Track } from '@spidi/shared';
import { breakfastScenery, kitchenRoom } from './breakfast';
import { buildScenery } from './scenery';
import { buildTerrain } from './terrain';
import { buildTrackMesh } from './trackMesh';
import { addLighting, THEMES } from './lighting';
import { applyShadows, fixedShadow, moving } from './shadows';
import { waterMaterial } from './water';

export interface World {
  track: Track;
  scene: THREE.Scene;
  /** container for cars and other per-race objects */
  dynamic: THREE.Group;
  sun: THREE.DirectionalLight;
}

const cache = new Map<string, World>();

export function getWorld(trackId: string): World {
  let w = cache.get(trackId);
  if (w) return w;
  const track = getTrack(trackId);
  const theme = THEMES[track.def.theme];
  const scene = new THREE.Scene();
  const { sun, dome } = addLighting(scene, theme, 200);
  const b = track.bounds;
  dome.position.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);

  if (track.open) {
    // so much height difference that a fixed sky would tilt the horizon: it moves along with each camera
    dome.onBeforeRender = (_r, _s, camera) => dome.matrixWorld.setPosition(new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld));
  }

  const terrain = buildTerrain(track);
  const road = buildTrackMesh(track);
  applyShadows(road);
  scene.add(road);
  if (track.def.theme === 'table') {
    // micro track: a kitchen table instead of a landscape
    // the walls and the ceiling must not shade the table
    const room = kitchenRoom(track);
    applyShadows(room, false);
    scene.add(room);
    const breakfast = breakfastScenery(track, terrain);
    applyShadows(breakfast);
    scene.add(breakfast);
  } else {
    applyShadows(terrain.mesh, false);
    const scenery = buildScenery(track, terrain);
    applyShadows(scenery);
    scene.add(terrain.mesh, scenery);
  }

  if (track.def.theme === 'coast') {
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(9000, 9000),
      waterMaterial('#2c7fae', 0.92, 2),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0;
    scene.add(water);
  }

  const dynamic = moving(new THREE.Group());
  scene.add(dynamic);
  // everything near the road; the hills further out are too far away to see a shadow
  const edge = track.def.theme === 'table' ? 20 : 170, ys = Array.from(track.py);
  fixedShadow(scene, new THREE.Box3(new THREE.Vector3(b.minX - edge, Math.min(...ys) - 15, b.minZ - edge), new THREE.Vector3(b.maxX + edge, Math.max(...ys) + 60, b.maxZ + edge)));
  w = { track, scene, dynamic, sun };
  cache.set(trackId, w);
  return w;
}
