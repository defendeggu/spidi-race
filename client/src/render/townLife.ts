import * as THREE from 'three';
import { HARBOR, helicopterAt, helicopterPads, PLANE_SIZE, planesAt, trainsAt, type Building, type HelicopterPads, type HelicopterPose, type TownMap } from '@spidi/shared';
import { LIVERIES } from './airportScenery';
import { buildingMeshes, variantColors } from './buildingKit';
import { PlaneModel } from './flight/planeModel';
import { windTurbine } from './halls';
import { Helicopter } from './helicopter';
import { trainCars } from './trains';

let puff: THREE.Texture | null = null;

/** A soft round white puff for steam (canvas, shared). */
function puffTexture() {
  if (puff) return puff;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(250,250,252,0.7)');
  grad.addColorStop(1, 'rgba(240,242,246,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  puff = new THREE.CanvasTexture(c);
  return puff;
}

interface TrainModel {
  cars: { obj: THREE.Object3D; flip: boolean }[];
}

/**
 * Moving scenery of the practice town, driven by the game time: the trains of the timetable (see
 * townRail – their collisions are in the game), the aircraft, the rescue helicopter and boats in the harbour basin.
 */
export class TownLife {
  readonly group = new THREE.Group();
  private trains: TrainModel[] = [];
  private boats: { obj: THREE.Object3D; path: (t: number) => [number, number, number] }[] = [];
  private rotors: THREE.Object3D[] = [];
  /** the moving aircraft (see townPlane), one airliner per livery: departing (they take turns with the A400M) and taxiing */
  private departing = LIVERIES.map((c) => new PlaneModel('airliner', c));
  private a400m = new PlaneModel('a400m');
  private taxiing = new PlaneModel('airliner', LIVERIES[1]);

  /** the rescue helicopter (see townHelicopter) and where it is now */
  private heli = new Helicopter();
  private pads: HelicopterPads | null;
  helicopter: HelicopterPose | null = null;
  private last = 0;

  private steam: { sprite: THREE.Sprite; x: number; z: number; top: number; r: number; phase: number }[] = [];

  /**
   * White steam rising out of a cooling tower (top at height `top`, opening radius r): soft puffs
   * well up, grow, drift with the wind and fade.
   */
  addSteam(x: number, z: number, top: number, r: number) {
    const N = 26;
    for (let i = 0; i < N; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, depthWrite: false, color: '#ffffff', fog: true }));
      this.group.add(sprite);
      this.steam.push({ sprite, x, z, top, r, phase: (i / N + Math.random() * 0.02) % 1 });
    }
  }

  /** A wind turbine with a turning rotor. */
  addWindmill(x: number, z: number, rot: number) {
    const { mast, rotor, hub } = windTurbine(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const obj = new THREE.Group(), blades = new THREE.Mesh(rotor, mat);
    blades.position.copy(hub);
    obj.add(new THREE.Mesh(mast, mat), blades);
    obj.position.set(x, 0, z);
    obj.rotation.y = rot;
    this.group.add(obj);
    this.rotors.push(blades);
  }

  constructor(town: TownMap) {
    this.pads = helicopterPads(town);
    this.heli.group.rotation.order = 'YXZ';
    if (this.pads) this.group.add(this.heli.group);

    const trainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const id of ['sbahn', 'freight'] as const) {
      this.trains.push({
        cars: trainCars(id).map(({ geometry, flip }) => {
          const obj = new THREE.Mesh(geometry, trainMat);
          obj.visible = false;
          this.group.add(obj);
          return { obj, flip };
        }),
      });
    }

    for (const p of [...this.departing, this.a400m, this.taxiing]) {
      p.obj.rotation.order = 'YXZ';
      this.group.add(p.obj);
    }

    const Q = HARBOR.quayZ;
    const loop = (cx: number, cz: number, rx: number, rz: number, period: number, phase: number) => (t: number): [number, number, number] => {
      const a = ((t / period) * 2 + phase) * Math.PI;
      // heading along the tangent of the ellipse
      return [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz, Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz)];
    };
    const boat = (model: string, variant: number, path: (t: number) => [number, number, number]) => {
      const obj = new THREE.Group();
      obj.add(...buildingMeshes(model, [{ matrix: new THREE.Matrix4(), ...variantColors({ model, variant } as Building) }]));
      this.group.add(obj);
      this.boats.push({ obj, path });
    };
    boat('wc-boat-speed-a', 2, loop(0, Q - 160, 380, 50, 70, 0));
    boat('wc-boat-sail-b', 4, loop(-150, Q - 260, 200, 60, 160, 0.5));
    boat('wc-boat-tug-a', 1, loop(150, Q - 110, 260, 25, 110, 1.2));
  }

  update(t: number) {
    this.updateTrain(t);
    for (const s of this.steam) {
      // one puff every few seconds, each lives 14 s: up 40 m, drifting 30 m with the wind
      const age = (t / 14 + s.phase) % 1;
      const wobble = Math.sin(t * 0.7 + s.phase * 40) * s.r * 0.15;
      s.sprite.position.set(s.x + age * age * 30 + wobble, s.top + age * 40, s.z + age * 8 + wobble * 0.5);
      s.sprite.scale.setScalar(s.r * (1.2 + age * 3.2));
      s.sprite.material.opacity = 0.75 * Math.min(1, age * 6) * (1 - age);
    }
    const dt = Math.max(0, Math.min(0.1, t - this.last)), clamp = (v: number) => Math.max(0, Math.min(1, v));
    planesAt(t).forEach((p, k) => {
      const plane = k ? this.taxiing : p.type === 'a400m' ? this.a400m : this.departing[p.livery % LIVERIES.length];
      if (!k) for (const o of [...this.departing, this.a400m]) o.obj.visible = o === plane;
      // it pitches up around its main wheels, which go in once it climbs
      plane.obj.position.set(p.x, p.y + PLANE_SIZE[p.type].gear * Math.sin(p.pitch), p.z);
      plane.obj.rotation.set(-p.pitch, p.heading, 0);
      plane.update(dt, { power: p.power, gear: 1 - clamp((p.y - 10) / 30), flaps: k ? 0 : 0.35 * (1 - clamp((p.y - 60) / 60)) });
    });
    if (this.pads) {
      const p = (this.helicopter = helicopterAt(this.pads, t));
      // in the air it rocks a little; the model looks along its -z
      const air = p.place === 'air' ? Math.min(1, (p.y - (Math.hypot(p.x - this.pads.airport.x, p.z - this.pads.airport.z) < 60 ? 0 : this.pads.hospital.y)) / 8) : 0;
      this.heli.group.position.set(p.x, p.y, p.z);
      this.heli.group.rotation.set(-p.pitch, p.heading + Math.PI, Math.sin(t * 0.8) * 0.03 * Math.max(0, air));
      this.heli.update(dt, p.power);
    }
    this.last = t;
    for (const r of this.rotors) r.rotation.x = t * 1.4;
    for (const b of this.boats) {
      const [x, z, h] = b.path(t);
      b.obj.position.set(x, HARBOR.waterY + Math.sin(t * 1.3 + x * 0.01) * 0.15, z);
      b.obj.rotation.set(Math.sin(t * 0.9 + z) * 0.03, h, Math.sin(t * 1.1 + x) * 0.04);
    }
  }

  /** Both trains where the timetable puts them. */
  private updateTrain(t: number) {
    trainsAt(t).forEach((tr, k) => {
      tr.cars.forEach((pose, i) => {
        const m = this.trains[k].cars[i];
        m.obj.visible = !pose.hidden;
        m.obj.position.set(pose.x, 0.25, pose.z);
        m.obj.rotation.y = pose.heading + (m.flip ? Math.PI : 0);
      });
    });
  }
}
