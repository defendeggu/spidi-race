import { describe, expect, it } from 'vitest';
import { getCar } from './cars';
import { forwardSpeed, NO_INPUT, type CarInput } from './physics';
import { createTownCar, getTown, stepCarTown } from './town';
import { TaskTracker } from './townTasks';
import { ball, canTow, Trailer, towingSpec, type TrailerEvent } from './townTrailer';

const DT = 1 / 60;

/** A car standing `gap` metres in front of the coupler, facing away from the caravan. */
function behindCaravan(trailer: Trailer, carId: string, gap: number) {
  const spec = getCar(carId);
  const cp = trailer.coupler();
  const back = spec.shape.length / 2 + 0.1 + gap;
  const fx = Math.sin(trailer.heading), fz = Math.cos(trailer.heading);
  const state = createTownCar('p1', { x: cp.x + fx * back, z: cp.z + fz * back, heading: trailer.heading });
  return { state, spec };
}

/** Drive for `seconds` with input chosen per step; collects the caravan events. */
function drive(trailer: Trailer, car: ReturnType<typeof behindCaravan>, seconds: number, inp: (t: number) => CarInput) {
  const town = getTown();
  const events: TrailerEvent[] = [];
  for (let t = 0; t < seconds; t += DT) {
    const spec = trailer.hitched === 0 ? towingSpec(car.spec) : car.spec;
    stepCarTown(car.state, spec, inp(t), town, DT);
    events.push(...trailer.step([{ state: car.state, spec }], DT));
    trailer.collide([{ state: car.state, spec }]);
  }
  return events;
}

const REVERSE: CarInput = { ...NO_INPUT, brake: 1 };
const FORWARD: CarInput = { ...NO_INPUT, throttle: 0.6 };
const STOP: CarInput = { ...NO_INPUT, brake: 1, handbrake: true };

describe('caravan', () => {
  it('waits in its own bay at the airport parking, which is never a parking goal', () => {
    const town = getTown();
    const bays = town.bays.filter((b) => b.caravan);
    expect(bays).toHaveLength(1);
    expect(bays[0].parked).toBe(-1);
    expect(bays[0].x).toBe(476);
    const trailer = new Trailer(town);
    const c = trailer.center();
    expect(Math.hypot(c.x - bays[0].x, c.z - bays[0].z)).toBeLessThan(0.01);
    // the drawbar points out of the bay towards the lane
    expect(trailer.coupler().x).toBeLessThan(bays[0].x);
    const tracker = new TaskTracker(town, 'parking', 1);
    for (let k = 0; k < 300; k++) {
      tracker.next(createTownCar('p', { x: 0, z: 0, heading: 0 }), []);
      expect(town.bays[tracker.target!.bay].caravan).toBeFalsy();
    }
  });

  it('only Roki, the white pickup and the camper van have a tow bar', () => {
    expect(['roki-town', 'hilux-town', 'california-town'].every((id) => canTow(getCar(id)))).toBe(true);
    expect(['familie', 'taxi', 'feuerwehr', 'aventador-town'].some((id) => canTow(getCar(id)))).toBe(false);
  });

  it('couples when a towing car backs up to the drawbar, but not other cars', () => {
    const trailer = new Trailer(getTown());
    const other = behindCaravan(trailer, 'familie', 2.5);
    drive(trailer, other, 4, () => REVERSE);
    expect(trailer.hitched).toBe(-1);

    for (const id of ['roki-town', 'hilux-town', 'california-town']) {
      const t = new Trailer(getTown());
      const car = behindCaravan(t, id, 2.5);
      const events = drive(t, car, 4, () => REVERSE);
      expect(events).toEqual([{ kind: 'hitched', car: 0 }]);
      // driving forward does not couple: it has to be backwards
      const t2 = new Trailer(getTown());
      const fwd = behindCaravan(t2, id, 0.6);
      fwd.state.heading += Math.PI;
      drive(t2, fwd, 1, () => STOP);
      expect(t2.hitched).toBe(-1);
    }
  });

  it('follows the car, then uncouples when backed into the same bay again', () => {
    const trailer = new Trailer(getTown());
    const car = behindCaravan(trailer, 'hilux-town', 1.5);
    // back up until it clicks, then stop
    drive(trailer, car, 3, () => (trailer.hitched === 0 ? STOP : REVERSE));
    expect(trailer.hitched).toBe(0);
    // pull away: the caravan comes along, its coupler stays on the tow ball
    expect(drive(trailer, car, 3.5, () => FORWARD)).toEqual([]);
    drive(trailer, car, 1.5, () => STOP);
    const b = ball(car.state, car.spec), cp = trailer.coupler();
    expect(Math.hypot(b.x - cp.x, b.z - cp.z)).toBeLessThan(0.01);
    const bay = trailer.bay;
    const away = trailer.center();
    expect(Math.hypot(away.x - bay.x, away.z - bay.z)).toBeGreaterThan(8);
    expect(trailer.hitched).toBe(0);
    // straight back into the bay and stop there
    let parked = false;
    const events = drive(trailer, car, 15, () => {
      const c = trailer.center();
      if (Math.hypot(c.x - bay.x, c.z - bay.z) < 0.6) parked = true;
      return parked ? STOP : { ...NO_INPUT, brake: Math.abs(forwardSpeed(car.state)) < 1.5 ? 0.3 : 0 };
    });
    expect(events).toEqual([{ kind: 'unhitched', car: 0 }]);
    expect(trailer.hitched).toBe(-1);
    // and it stays there when the car drives off
    const left = trailer.center();
    drive(trailer, car, 2, () => FORWARD);
    expect(trailer.center()).toEqual(left);
  });

  it('the caravan does not swing through the car (no jackknife beyond the limit)', () => {
    const trailer = new Trailer(getTown());
    const car = behindCaravan(trailer, 'roki-town', 1.5);
    drive(trailer, car, 3, () => REVERSE);
    expect(trailer.hitched).toBe(0);
    drive(trailer, car, 2, () => ({ ...NO_INPUT, throttle: 0.5 }));
    // backwards with full lock: the caravan folds in, but only up to the limit
    drive(trailer, car, 3, () => ({ ...NO_INPUT, brake: 0.5, steer: 1 }));
    const rel = Math.abs(Math.atan2(Math.sin(trailer.heading - car.state.heading), Math.cos(trailer.heading - car.state.heading)));
    expect(rel).toBeLessThanOrEqual(1.36);
  });
});

describe('caravan in the air', () => {
  /** a rig standing on the open apron, coupled and lined up */
  function rig() {
    const trailer = new Trailer(getTown());
    const car = behindCaravan(trailer, 'roki-town', 1.5);
    drive(trailer, car, 3, () => (trailer.hitched === 0 ? STOP : REVERSE));
    expect(trailer.hitched).toBe(0);
    drive(trailer, car, 1, () => STOP);
    return { trailer, car };
  }

  it('the rocket hop works with the caravan, and the caravan flies along', () => {
    const { trailer, car } = rig();
    expect(towingSpec(car.spec).rocket).toBe(true);
    let top = 0, carTop = 0;
    drive(trailer, car, 3, (t) => {
      top = Math.max(top, trailer.y);
      carTop = Math.max(carTop, car.state.y);
      // the coupler stays on the tow ball, the drawbar never tilts beyond its limit
      const b = ball(car.state, car.spec), cp = trailer.coupler();
      expect(Math.hypot(b.x - cp.x, b.z - cp.z)).toBeLessThan(0.05);
      expect(Math.abs(trailer.pitch)).toBeLessThanOrEqual(0.61);
      return { ...NO_INPUT, rocket: t < 0.1 };
    });
    expect(carTop).toBeGreaterThan(3);
    // not left on the ground: it is lifted almost as high as the car
    expect(top).toBeGreaterThan(carTop - 2.3);
    expect(top).toBeGreaterThan(2);
    // both back on the ground, still coupled
    expect(car.state.airborne).toBe(false);
    expect(trailer.airborne).toBe(false);
    expect(trailer.y).toBe(0);
    expect(trailer.hitched).toBe(0);
  });

  it('jumping off a ramp, the caravan follows through the air instead of waiting at the landing', () => {
    const { trailer, car } = rig();
    // the car is thrown up and forward like off a kicker
    car.state.airborne = true;
    car.state.vy = 7;
    car.state.vx = Math.sin(car.state.heading) * 12;
    car.state.vz = Math.cos(car.state.heading) * 12;
    let inAir = 0;
    drive(trailer, car, 0.8, () => {
      if (trailer.airborne && trailer.y > 0.5) inAir++;
      return NO_INPUT;
    });
    expect(inAir).toBeGreaterThan(10);
  });
});

describe('flat roofs', () => {
  const town = getTown();
  const spec = getCar('familie');
  /** a car dropped from above (x, z) */
  const drop = (x: number, z: number, y: number) => {
    const c = createTownCar('p', { x, z, heading: 0 });
    c.y = y;
    c.airborne = true;
    for (let t = 0; t < 3; t += DT) stepCarTown(c, spec, NO_INPUT, town, DT);
    return c;
  };

  it('a car lands on the flat roof of the supermarket and the fire station and can drive off the edge', () => {
    const market = town.buildings.find((b) => b.model === 'supermarket')!;
    const c = drop(market.x, market.z, 12);
    expect(c.airborne).toBe(false);
    expect(c.y).toBeCloseTo(8.45, 2);
    // drive along the roof until it drops back to the street
    let maxFall = 0;
    for (let t = 0; t < 8 && c.y > 0; t += DT) {
      stepCarTown(c, spec, { ...NO_INPUT, throttle: 1 }, town, DT);
      maxFall = Math.max(maxFall, 8.45 - c.y);
    }
    expect(c.y).toBe(0);
    expect(maxFall).toBeCloseTo(8.45, 2);

    const fire = town.buildings.find((b) => b.model === 'firestation')!;
    expect(drop(fire.x - 5, fire.z, 12).y).toBeCloseTo(8.4, 2);
  });

  it('flat roofs of shops, towers and brick houses are landable; pitched roofs of houses are not', () => {
    const roofed = (model: string) => town.buildings.filter((b) => b.model.startsWith(model));
    for (const prefix of ['building-a', 'tpl-retro']) {
      const b = roofed(prefix)[0];
      const c = drop(b.x, b.z, b.h + 4);
      expect(c.airborne).toBe(false);
      expect(c.y).toBeGreaterThan(b.h * 0.6);
      expect(c.y).toBeLessThanOrEqual(b.h);
    }
    // a gabled house: the car slides off and ends up on the ground beside it
    const house = roofed('building-type-a')[0];
    const c = drop(house.x, house.z, house.h + 3);
    expect(c.y).toBe(0);
  });

  it('the hose tower stands on the fire station roof like a wall', () => {
    const fire = town.buildings.find((b) => b.model === 'firestation')!;
    const c = drop(fire.x, fire.z - 5, 12);
    expect(c.y).toBeCloseTo(8.4, 2);
    // drive east along the roof towards the tower (12 m east of the centre)
    c.heading = Math.PI / 2;
    for (let t = 0; t < 2; t += DT) stepCarTown(c, spec, { ...NO_INPUT, throttle: 0.5 }, town, DT);
    expect(c.x).toBeLessThan(fire.x + 12 - 2.25);
    expect(c.y).toBeCloseTo(8.4, 2);
  });
});
