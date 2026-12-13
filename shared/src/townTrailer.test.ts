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
    events.push(...trailer.step([{ state: car.state, spec }]));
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
