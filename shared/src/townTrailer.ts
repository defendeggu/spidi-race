import type { CarSpec } from './cars';
import { clamp, wrapAngle } from './math';
import { collideCars, forwardSpeed, newCarState, updateVertical, type CarState } from './physics';
import type { ParkingBay, TownMap } from './town';

/**
 * Caravan in the practice town. In its own frame the axle stands at the origin and the drawbar
 * points forward (+z): the body reaches from `rear` to `front`, the coupler sits at `coupler`.
 */
export const CARAVAN = { rear: -1.9, front: 3.2, coupler: 4.0, width: 2.2, height: 2.6, wheelRadius: 0.33 };
/** centre of the caravan body ahead of the axle */
const BODY_CENTER = (CARAVAN.rear + CARAVAN.front) / 2;
const BODY_SPEC = { shape: { length: CARAVAN.front - CARAVAN.rear } } as CarSpec;

/** Vehicles with a tow bar: Roki, the white pickup and the camper van. */
const TOW_MODELS = new Set(['roki', 'toyota-hilux', 'vw-t6-california']);
export const canTow = (spec: CarSpec) => TOW_MODELS.has(spec.model);

/** tow ball: this far behind the rear bumper */
const BALL_BEHIND = 0.1;
/** coupling: tow ball this close to the coupler, car nearly in line with the caravan, slowly backwards */
const COUPLE_DIST = 0.9;
const COUPLE_ANGLE = 0.6;
const COUPLE_SPEED = 6;
/** uncoupling: caravan or car this close to the middle of the home bay, lined up with it, nearly stopped */
const BAY_DIST = 1.4;
const BAY_ANGLE = 0.45;
const BAY_SPEED = 1;
/** farthest the caravan can swing against the car before the drawbar would hit the bumper */
const JACKKNIFE = 1.35;
/** steepest the drawbar can tilt up or down against the car (rad) */
const MAX_PITCH = 0.6;
/** how quickly a caravan in the air takes on the vertical speed of the car pulling it (1/s) */
const LIFT = 5;

/** Driving with the caravan: a bit slower (the rocket hop works, the caravan flies along). */
export function towingSpec(spec: CarSpec): CarSpec {
  return { ...spec, accel: spec.accel * 0.8, topSpeed: spec.topSpeed * 0.9, mass: spec.mass + 1200 };
}

export type TrailerEvent = { kind: 'hitched' | 'unhitched'; car: number };

export interface TowCar {
  state: CarState;
  spec: CarSpec;
}

/** The caravan: waits in its bay at the airport, follows a car that backed up to it. */
export class Trailer {
  /** axle position and heading (forward = towards the coupler); y = height of the axle's ground point */
  x = 0;
  y = 0;
  z = 0;
  heading = 0;
  /** tilt of the drawbar: positive = coupler higher than the axle (rad) */
  pitch = 0;
  /** index of the towing car, -1 = parked */
  hitched = -1;
  /** distance rolled (for the wheels) */
  rolled = 0;
  readonly bay: ParkingBay;
  /** a collision body for the other cars (and for the map, while towed) */
  readonly body: CarState;
  /** the caravan left its bay since coupling: driving back in uncouples it */
  private leftBay = false;
  /** the car that just uncoupled has to drive away before it can couple again */
  private blocked = -1;
  /** jumping and landing of the axle, with the same rules as a car */
  private vert = newCarState('caravan-axle', 0, 0, 0, 0);

  constructor(private town: TownMap) {
    const bay = town.bays.find((b) => b.caravan);
    if (!bay) throw new Error('town has no caravan bay');
    this.bay = bay;
    this.body = newCarState('caravan', 0, 0, 0, 0);
    this.park();
  }

  /** Back into the bay, drawbar out towards the lane. */
  park() {
    this.hitched = -1;
    this.leftBay = false;
    this.blocked = -1;
    this.heading = wrapAngle(this.bay.heading + Math.PI);
    this.x = this.bay.x - Math.sin(this.heading) * BODY_CENTER;
    this.z = this.bay.z - Math.cos(this.heading) * BODY_CENTER;
    this.vert = newCarState('caravan-axle', this.x, this.town.heightAt(this.x, this.z), this.z, this.heading);
    this.y = this.vert.y;
    this.pitch = 0;
    this.syncBody();
  }

  /** where the coupler is */
  coupler() {
    return { x: this.x + Math.sin(this.heading) * CARAVAN.coupler, z: this.z + Math.cos(this.heading) * CARAVAN.coupler };
  }

  /** middle of the caravan body */
  center() {
    return { x: this.x + Math.sin(this.heading) * BODY_CENTER, z: this.z + Math.cos(this.heading) * BODY_CENTER };
  }

  /** One step after the cars have moved. Returns coupling and uncoupling. */
  step(cars: TowCar[], dt: number): TrailerEvent[] {
    const events: TrailerEvent[] = [];
    this.fly(this.hitched >= 0 ? cars[this.hitched].state : null, dt);
    if (this.hitched >= 0) {
      const k = this.hitched;
      const car = cars[k];
      this.follow(car);
      this.collideMap(car);
      if (this.unhitchHere(car)) {
        this.hitched = -1;
        this.blocked = k;
        events.push({ kind: 'unhitched', car: k });
      }
    } else {
      const cp = this.coupler();
      cars.forEach(({ state: c, spec }, k) => {
        const b = ball(c, spec);
        const d = Math.hypot(b.x - cp.x, b.z - cp.z);
        if (k === this.blocked) {
          if (d > 3) this.blocked = -1;
          return;
        }
        if (this.hitched >= 0 || !canTow(spec) || c.airborne || Math.abs(c.y - this.y) > 0.5) return;
        const v = forwardSpeed(c);
        if (d < COUPLE_DIST && v < 0.3 && v > -COUPLE_SPEED && Math.abs(wrapAngle(c.heading - this.heading)) < COUPLE_ANGLE) {
          this.hitched = k;
          this.leftBay = !this.inBay(this.center(), this.heading);
          // a gentle bump on the tow ball
          c.vx *= 0.2;
          c.vz *= 0.2;
          events.push({ kind: 'hitched', car: k });
        }
      });
    }
    this.syncBody();
    return events;
  }

  /**
   * Up and down: the axle drives over ramps, jumps and lands like a car. In the air it takes on the
   * car's vertical speed, and the drawbar keeps it within reach of the tow ball, so it flies along.
   */
  private fly(car: CarState | null, dt: number) {
    const v = this.vert;
    v.x = this.x;
    v.z = this.z;
    v.vx = car?.vx ?? 0;
    v.vz = car?.vz ?? 0;
    if (car?.airborne && (v.airborne || (car.vy > 0 && car.y - v.y > 0.3))) {
      if (!v.airborne) v.airTime = 0;
      v.airborne = true;
      v.vy += (car.vy - v.vy) * Math.min(1, LIFT * dt);
    }
    updateVertical(v, this.town.inWater(this.x, this.z) ? -100 : this.town.groundAt(this.x, this.z, v.y), dt, true);
    if (car) {
      const reach = CARAVAN.coupler * Math.sin(MAX_PITCH);
      if (v.y < car.y - reach) {
        v.y = car.y - reach;
        v.vy = Math.max(v.vy, car.vy);
        v.airborne = true;
      } else if (v.y > car.y + reach) {
        v.y = car.y + reach;
        v.vy = Math.min(v.vy, car.vy);
      }
      this.pitch = Math.asin(clamp((car.y - v.y) / CARAVAN.coupler, -1, 1));
    } else this.pitch = 0;
    this.y = v.y;
  }

  /** the caravan is in the air */
  get airborne() {
    return this.vert.airborne;
  }

  /** Cars bump into the parked caravan, and others into a towed one, which does not move. */
  collide(cars: TowCar[]) {
    cars.forEach(({ state, spec }, k) => {
      if (k !== this.hitched) collideCars(state, this.body, spec.mass, Infinity);
    });
  }

  /** The axle is pulled towards the tow ball and keeps its distance from it (a real trailer, also backwards). */
  private follow({ state: c, spec }: TowCar) {
    const b = ball(c, spec);
    const ox = this.x, oz = this.z;
    let heading = Math.atan2(b.x - this.x, b.z - this.z);
    // no jackknifing through the car
    const rel = wrapAngle(heading - c.heading);
    if (Math.abs(rel) > JACKKNIFE) heading = c.heading + clamp(rel, -JACKKNIFE, JACKKNIFE);
    this.heading = heading;
    this.x = b.x - Math.sin(heading) * CARAVAN.coupler;
    this.z = b.z - Math.cos(heading) * CARAVAN.coupler;
    this.rolled += (this.x - ox) * Math.sin(heading) + (this.z - oz) * Math.cos(heading);
  }

  /** The caravan cannot drive through walls: the whole rig is pushed back. */
  private collideMap({ state: c }: TowCar) {
    const body = this.body;
    this.syncBody();
    const bx = body.x, bz = body.z;
    body.vx = c.vx;
    body.vz = c.vz;
    const impact = this.town.collide(body, BODY_SPEC);
    const dx = body.x - bx, dz = body.z - bz;
    const d = Math.hypot(dx, dz);
    if (d < 1e-6) return;
    const nx = dx / d, nz = dz / d;
    c.x += dx;
    c.z += dz;
    this.x += dx;
    this.z += dz;
    const vn = c.vx * nx + c.vz * nz;
    if (vn < 0) {
      c.vx -= nx * vn;
      c.vz -= nz * vn;
    }
    c.impact = Math.max(c.impact, impact);
  }

  private inBay(p: { x: number; z: number }, heading: number) {
    const a = Math.abs(wrapAngle(heading - this.bay.heading));
    return Math.hypot(p.x - this.bay.x, p.z - this.bay.z) < BAY_DIST && (a < BAY_ANGLE || a > Math.PI - BAY_ANGLE);
  }

  /** Back in the home bay (caravan or car on it) and stopped: time to uncouple. */
  private unhitchHere({ state: c }: TowCar) {
    const center = this.center();
    if (!this.leftBay) {
      this.leftBay = Math.hypot(center.x - this.bay.x, center.z - this.bay.z) > 8;
      return false;
    }
    if (Math.abs(forwardSpeed(c)) > BAY_SPEED) return false;
    return this.inBay(center, this.heading) || this.inBay(c, c.heading);
  }

  private syncBody() {
    const p = this.center();
    this.body.x = p.x;
    this.body.z = p.z;
    this.body.y = this.y;
    this.body.heading = this.heading;
    this.body.vx = 0;
    this.body.vz = 0;
  }
}

/** The tow ball behind the rear bumper. */
export function ball(c: CarState, spec: CarSpec) {
  const back = spec.shape.length / 2 + BALL_BEHIND;
  return { x: c.x - Math.sin(c.heading) * back, z: c.z - Math.cos(c.heading) * back };
}
