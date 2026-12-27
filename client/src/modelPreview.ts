import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildingPlan, getCar, HALL_PLANS, HOUSE_PLANS, KART_CARS, SHOP_PLANS, TOWER_PLANS, type Building } from '@spidi/shared';
import { loadAssets } from './render/assets';
import { LIVERIES, planeGeometries, planeMaterial } from './render/airportScenery';
import { PlaneModel } from './render/flight/planeModel';
import { Helicopter } from './render/helicopter';
import { buildingMeshes, variantColors } from './render/buildingKit';
import { CaravanVisual } from './render/caravan';
import { CarVisual } from './render/carModel';
import { addLighting, THEMES } from './render/lighting';
import { INDUSTRY_PROPS, windTurbine } from './render/halls';
import { PROP_MODELS } from './render/props';
import { trainCars } from './render/trains';
import { isPlant, NATURE, natureGeometry } from './render/nature';
import { Dog, doctorLook, fireLook, Person, policeLook, randomLook } from './render/personModel';
import { streetColor } from './render/streetCars';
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
  let size = 8, height = 0.95, animate: ((t: number, dt: number) => void) | undefined;
  if (what === 'plane' && q.has('type')) {
    // ?type=airliner|a400m|helicopter: the aircraft of the practice town (&livery, power, gear, flaps); without: those of the airport tracks
    const type = q.get('type'), power = num('power', 0);
    if (type === 'helicopter') {
      const heli = new Helicopter();
      heli.group.rotation.y = Math.PI;
      animate = (_, dt) => heli.update(dt, power);
      scene.add(heli.group);
      applyShadows(heli.group);
      size = 16;
      height = 1.8;
    } else {
      const plane = new PlaneModel(type === 'a400m' ? 'a400m' : 'airliner', LIVERIES[num('livery', 0)]);
      plane.obj.position.z = 18;
      animate = (_, dt) => plane.update(dt, { power, gear: num('gear', 1), flaps: num('flaps', 0) });
      applyShadows(plane.obj);
      scene.add(plane.obj);
      size = 60;
      height = 4;
    }
  } else if (what === 'plane') {
    const { body, livery } = planeGeometries();
    const plane = new THREE.Group();
    plane.add(new THREE.Mesh(body, planeMaterial()), new THREE.Mesh(livery, planeMaterial(LIVERIES[num('livery', 0)])));
    plane.position.z = 18;
    applyShadows(plane);
    scene.add(plane);
    size = 45;
    height = 4;
  } else if (what === 'caravan') scene.add(new CaravanVisual().group);
  else if (what === 'people') {
    // passers-by in rows (walking, standing, sitting), uniforms, dogs
    const people = Array.from({ length: 30 }, (_, i) => {
      const child = i % 10 > 7, look = randomLook(i, i % 2 === 0, child);
      const p = new Person(i === 20 ? policeLook(look) : i === 21 ? fireLook(look) : i === 22 ? doctorLook(look) : look, i === 23 ? 'pram' : 'free', i * 0.7);
      p.obj.position.set(((i % 10) - 4.5) * -0.9, 0, 1.8 - Math.floor(i / 10) * 1.8);
      scene.add(p.obj);
      return p;
    });
    const dogs = Array.from({ length: 4 }, (_, i) => new Dog(i, i));
    dogs.forEach((d, i) => { d.obj.position.set(3 - i * 1.5, 0, 3.2); scene.add(d.obj); });
    animate = (t, dt) => {
      people.forEach((p, i) => (i % 10 === 5 ? p.sit(t, 0.5) : p.update(t, dt, i < 20 ? 1.3 : 0)));
      dogs.forEach((d, i) => d.update(t, dt, i < 3 ? 1.3 : 0));
    };
    for (let k = 0; k < 40; k++) animate(k / 30, 1 / 30);
    size = 9;
  }
  else if (what === 'houses') {
    // ?set=0 family houses, 1 shops, 2 towers, 3 old town and brick, 4 factories and hangars; ?only=building-type-a
    const only = q.get('only'), set = num('set', 0), all = [HOUSE_PLANS, SHOP_PLANS, TOWER_PLANS, ['tpl-fantasy-2x2x2', 'tpl-fantasy-3x2x3', 'tpl-fantasy-1x2x3', 'tpl-church-4x8x3', 'tpl-retro-3x2x3', 'tpl-retro-3x3x5', 'tpl-retro-4x2x4'].map((n) => buildingPlan(n)!), [...HALL_PLANS, buildingPlan('hangar-a')!, buildingPlan('hangar-b')!]][set].filter((p) => !only || p.name === only);
    const gap = [18, 34, 42, 28, 38][set], cols = set ? 4 : 7;
    all.forEach((p, i) => {
      const m = new THREE.Matrix4().makeScale(p.unit, p.unit, p.unit).setPosition(only ? 0 : ((i % cols) - (cols - 1) / 2) * gap, 0, only ? 0 : -Math.floor(i / cols) * gap);
      for (const o of buildingMeshes(p.name, [{ matrix: m, ...variantColors({ model: p.name, variant: num('v', i) } as Building) }])) {
        o.castShadow = o.receiveShadow = true;
        scene.add(o);
      }
    });
    size = 70;
    height = 3;
  }
  else if (what === 'karts') {
    KART_CARS.forEach((spec, i) => {
      const k = new CarVisual(spec);
      k.group.position.x = (i - 2) * -2.6;
      scene.add(k.group);
    });
    size = 15;
    height = 0.8;
  }
  else if (what === 'trains') {
    // both trains, and the plant between the halls behind them
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    (['sbahn', 'freight'] as const).forEach((id, k) => {
      let z = 24;
      for (const { geometry, flip } of trainCars(id)) {
        geometry.computeBoundingBox();
        const o = new THREE.Mesh(geometry, mat), l = geometry.boundingBox!.max.z - geometry.boundingBox!.min.z + 0.4;
        o.position.set(k * -7 + 3, 0, z - l / 2);
        o.rotation.y = flip ? Math.PI : 0;
        z -= l;
        applyShadows(o);
        scene.add(o);
      }
    });
    size = 48;
    height = 3;
  }
  else if (what === 'plant') {
    INDUSTRY_PROPS.forEach((n, i) => {
      const s = [12, 11, 16, 8][i], m = new THREE.Matrix4().makeScale(s, s, s).setPosition((i - 2) * 20, 0, 0);
      buildingMeshes(n, [{ matrix: m, ...variantColors({ model: n, variant: i } as Building) }]).forEach((o) => { applyShadows(o); scene.add(o); });
    });
    const { mast, rotor, hub } = windTurbine(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), blades = new THREE.Mesh(rotor, mat), t = new THREE.Group();
    blades.position.copy(hub);
    t.add(new THREE.Mesh(mast, mat), blades);
    t.position.x = 42;
    t.rotation.y = 1;
    applyShadows(t);
    scene.add(t);
    size = 170;
    height = 18;
  }
  else if (what === 'props') {
    // ?set=wc ships and boats, gy cemetery, sk skate park, semi lorry; ?only=wc-buoy&v=2 (colours)
    const only = q.get('only'), set = q.get('set') ?? 'wc', all = PROP_MODELS.filter((n) => (only ? n === only : n.startsWith(set) && !n.startsWith('wc-ship')));
    const gap = set === 'wc' ? 16 : 5, cols = set === 'sk' ? 3 : 5;
    all.forEach((n, i) => {
      const at = only ? new THREE.Vector3() : new THREE.Vector3(((i % cols) - (cols - 1) / 2) * gap, 0, (1 - Math.floor(i / cols)) * gap);
      if (n.startsWith('wc') && !n.includes('pile')) at.y = 0.9;
      buildingMeshes(n, [{ matrix: new THREE.Matrix4().setPosition(at), ...variantColors({ model: n, variant: num('v', i) } as Building) }]).forEach((o) => { applyShadows(o); scene.add(o); });
    });
    size = set === 'wc' ? 95 : 30;
    height = 2;
  }
  else if (what === 'nature') {
    // ?set=0 trees, 1 the rest; ?only=oak
    const only = q.get('only'), set = num('set', 0), all = NATURE.filter((n) => (only ? n === only : isPlant(n) === !set)), gap = set ? 7 : 8;
    all.forEach((n, i) => {
      const o = new THREE.Mesh(natureGeometry(n, q.has('desert')), new THREE.MeshLambertMaterial({ vertexColors: true }));
      if (!only) o.position.set(((i % 7) - 3) * gap, 0, -Math.floor(i / 7) * gap * 1.6 + 6);
      applyShadows(o);
      scene.add(o);
    });
    size = 55;
    height = 4;
  }
  else if (what === 'street') {
    // all everyday cars in rows
    Object.entries({ 'sedan-sports': 4.5, 'hatchback-sports': 4.2, sedan: 4.3, taxi: 4.5, police: 4.8, suv: 4.3, 'suv-luxury': 4.8, truck: 5, van: 4.4, delivery: 4.9, firetruck: 6, ambulance: 4.6 }).forEach(([model, length], i) => {
      const base = getCar('familie'), car = new CarVisual({ ...base, model, color: model === 'ambulance' ? '#f6f6f2' : streetColor(model, i * 5 + 5), shape: { ...base.shape, length } });
      car.group.position.set(((i % 4) - 1.5) * -3.6, 0, 7 - Math.floor(i / 4) * 7);
      scene.add(car.group);
    });
    size = 27;
  } else {
    await loadAssets(() => {});
    scene.add(new CarVisual(getCar(what)).group);
  }
  const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 9000);
  const az = (num('az', 35) * Math.PI) / 180, el = (num('el', 14) * Math.PI) / 180, d = num('d', size);
  camera.position.set(Math.sin(az) * Math.cos(el) * d, height + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, height, 0);
  controls.update();
  let last = 0;
  renderer.setAnimationLoop((ms) => {
    if (last) animate?.(ms / 1000 + 2, Math.min(0.1, (ms - last) / 1000));
    last = ms;
    renderViewports(scene, [{ camera, rect: [0, 0, 1, 1] }]);
    document.body.dataset.ready = String(renderer.info.render.calls);
  });
}
