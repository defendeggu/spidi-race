import * as THREE from 'three';
import { personAt, townPeople, type CarState, type PersonRoute, type TownMap } from '@spidi/shared';
import { mergeParts, Parts } from './bodywork';
import { Dog, doctorLook, fireLook, Person, policeLook, randomLook } from './personModel';

/** only people this close to a player are drawn and animated (m) */
const VIEW = 180;
/** a car closer than this makes a pedestrian step aside (m) – too late for a car that comes fast */
const DODGE = 4;
/** height of the seat of a bench (m) */
const SEAT = 0.54;
/** different passers-by among the grown-ups and among the children */
const VARIANTS = 26;
/** a car this close (from either end of the car) to a person, dog or pram has hit them (m) */
const HIT = 1.5;
/** the same person counts once within this time (s) */
const HIT_COOLDOWN = 3;

interface Walker {
  route: PersonRoute;
  body: Person;
  dog?: Dog;
  leash?: THREE.Line;
  pram?: THREE.Object3D;
  /** sideways step away from a car */
  offset: THREE.Vector2;
  /** time of the last hit per car index (cooldown) */
  hitAt: number[];
}

/** A pram: round tub with a folding hood on a sprung frame with four wheels and a push bar. */
function pram(color: string): THREE.Object3D {
  const g = new THREE.Group(), p = new Parts(g);
  const paint = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), dark = new THREE.MeshLambertMaterial({ color: '#26282c' }), steel = new THREE.MeshLambertMaterial({ color: '#b4bac0' }), white = new THREE.MeshLambertMaterial({ color: '#f1ede4' });
  // tub: lower half of an ellipsoid with a cover, the hood a quarter of one over the pushing side
  p.mesh(new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.23, 0.27, 0.42), paint, 0, 0.8, 0.02);
  p.mesh(new THREE.SphereGeometry(1, 14, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.225, 0.05, 0.41), white, 0, 0.795, 0.02);
  p.mesh(new THREE.SphereGeometry(1, 14, 7, Math.PI, Math.PI).rotateX(-Math.PI / 2).scale(0.24, 0.3, 0.36).rotateY(Math.PI), paint, 0, 0.8, -0.03);
  for (const s of [-1, 1]) {
    p.tube([[s * 0.2, 0.17, 0.32], [s * 0.2, 0.52, -0.06], [s * 0.2, 0.78, -0.42], [s * 0.19, 1.03, -0.62]], 0.012, steel, 0.1, 5);
    p.tube([[s * 0.2, 0.17, -0.32], [s * 0.2, 0.5, 0], [s * 0.19, 0.66, 0.24]], 0.012, steel, 0.1, 5);
    for (const z of [-0.32, 0.32]) {
      p.mesh(new THREE.TorusGeometry(0.15, 0.018, 5, 16).rotateY(Math.PI / 2), dark, s * 0.23, 0.168, z);
      p.disc(0.035, 0.05, s * 0.23, 0.168, z, steel, 'x');
      for (let k = 0; k < 3; k++) p.mesh(new THREE.BoxGeometry(0.008, 0.29, 0.01).rotateX((k * Math.PI) / 3), steel, s * 0.23, 0.168, z);
    }
  }
  for (const z of [-0.32, 0.32]) p.disc(0.01, 0.46, 0, 0.168, z, steel, 'x');
  p.disc(0.018, 0.4, 0, 1.03, -0.62, dark, 'x');
  mergeParts(g);
  return g;
}

const PRAM_COLORS = ['#3a5f8a', '#8a3a5a', '#4a7a4a', '#6a6a72'];

/**
 * The pedestrians of the practice town (routes from shared/townPeople): grown-ups and children,
 * policemen, firefighters and doctors, dogs on a leash, prams (models in personModel.ts). They step aside when a
 * car comes close – nobody gets run over.
 */
export class TownPeople {
  readonly group = new THREE.Group();
  private walkers: Walker[] = [];

  constructor(town: TownMap) {
    for (const route of townPeople(town)) {
      // even models are women, odd ones men (shared/townPeople)
      const child = route.kind === 'child', look = randomLook((route.model + 12 * Math.floor(route.phase)) % (child ? 10 : VARIANTS), route.model % 2 === 0, child);
      const dressed = route.kind === 'firefighter' ? fireLook(look) : route.kind === 'doctor' ? doctorLook(look) : route.kind === 'police' ? policeLook(look) : look;
      const body = new Person(dressed, route.kind === 'pram' ? 'pram' : route.kind === 'dog' ? 'leash' : 'free', route.phase);
      const w: Walker = { route, body, offset: new THREE.Vector2(), hitAt: [] };
      this.group.add(body.obj);
      if (route.kind === 'dog') {
        w.dog = new Dog(route.model, route.phase);
        this.group.add(w.dog.obj);
        w.leash = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#c0392b' }));
        w.leash.frustumCulled = false;
        this.group.add(w.leash);
      }
      if (route.kind === 'pram') {
        w.pram = pram(PRAM_COLORS[route.model % PRAM_COLORS.length]);
        this.group.add(w.pram);
      }
      this.walkers.push(w);
    }
  }

  /**
   * Move everybody to where the game time puts them; cars (the players) make them step aside.
   * Returns the indices of the cars that ran into someone (a person, a dog or a pram) in this frame.
   */
  update(t: number, dt: number, cars: CarState[]): number[] {
    const hits: number[] = [];
    for (const w of this.walkers) {
      const r = w.route;
      const home = r.pts[0];
      const near = cars.some((c) => Math.abs(c.x - home.x) < VIEW + 60 && Math.abs(c.z - home.z) < VIEW + 60);
      const pose = personAt(r, t);
      const seen = near && cars.some((c) => Math.hypot(c.x - pose.x, c.z - pose.z) < VIEW);
      const wasShown = w.body.obj.visible;
      this.show(w, seen);
      if (!seen) continue;

      // ran into: the person, the dog or the pram – where they were drawn in the last frame, as the player
      // saw them – is within reach of either end of a moving car
      const parts = !wasShown ? [] : [w.body.obj.position, ...(w.dog ? [w.dog.obj.position] : []), ...(w.pram ? [w.pram.position] : [])];
      cars.forEach((c, k) => {
        if (Math.hypot(c.vx, c.vz) < 2 || c.y > 1.5 || t - (w.hitAt[k] ?? -1e9) < HIT_COOLDOWN) return;
        const cx = Math.sin(c.heading) * 1.3, cz = Math.cos(c.heading) * 1.3;
        const hit = parts.some((p) => Math.hypot(p.x - c.x - cx, p.z - c.z - cz) < HIT || Math.hypot(p.x - c.x + cx, p.z - c.z + cz) < HIT);
        if (!hit) return;
        w.hitAt[k] = t;
        hits.push(k);
        // knocked aside (and back on the feet a moment later)
        const ax = w.body.obj.position.x - c.x, az = w.body.obj.position.z - c.z, d = Math.hypot(ax, az) || 1;
        w.offset.set(w.offset.x + (ax / d) * 3, w.offset.y + (az / d) * 3);
      });

      // step aside: away from the nearest car, back again once it has passed
      let tx = 0, tz = 0;
      for (const c of cars) {
        const dx = pose.x + w.offset.x - c.x, dz = pose.z + w.offset.y - c.z, d = Math.hypot(dx, dz);
        if (d < DODGE && d > 1e-3) {
          tx += (dx / d) * (DODGE - d + 1.5);
          tz += (dz / d) * (DODGE - d + 1.5);
        }
      }
      // quick to jump aside, slow to walk back onto the way
      const dodging = tx !== 0 || tz !== 0;
      const k = Math.min(1, dt * (dodging ? 5 : 1.5));
      w.offset.x += (tx - w.offset.x) * k;
      w.offset.y += (tz - w.offset.y) * k;
      const len = w.offset.length();
      if (len > 4) w.offset.multiplyScalar(4 / len);
      const x = pose.x + w.offset.x, z = pose.z + w.offset.y;

      const speed = pose.moving || dodging ? Math.max(r.speed, dodging ? 2 : 0) : 0;
      w.body.obj.position.set(x, dodging ? Math.abs(Math.sin(t * 9)) * 0.25 : 0, z);
      w.body.obj.rotation.y = pose.heading;
      if (r.kind === 'sitter') w.body.sit(t, SEAT);
      else w.body.update(t, dt, speed);

      const fx = Math.sin(pose.heading), fz = Math.cos(pose.heading);
      if (w.dog && w.leash) {
        // the dog trots ahead and a little to the side, on a leash from the hand
        const dx = x + fx * 1.8 + fz * 0.5, dz = z + fz * 1.8 - fx * 0.5;
        w.dog.obj.position.set(dx, 0, dz);
        w.dog.obj.rotation.y = pose.heading;
        w.dog.update(t, dt, speed);
        const pos = w.leash.geometry.attributes.position as THREE.BufferAttribute;
        pos.setXYZ(0, x + fz * 0.22 + fx * 0.42, 1.0, z - fx * 0.22 + fz * 0.42);
        pos.setXYZ(1, dx + fx * 0.25, 0.5, dz + fz * 0.25);
        pos.needsUpdate = true;
      }
      if (w.pram) {
        w.pram.position.set(x + fx * 0.95, 0, z + fz * 0.95);
        w.pram.rotation.y = pose.heading;
      }

    }
    return hits;
  }

  private show(w: Walker, on: boolean) {
    w.body.obj.visible = on;
    if (w.dog) w.dog.obj.visible = on;
    if (w.leash) w.leash.visible = on;
    if (w.pram) w.pram.visible = on;
  }
}
