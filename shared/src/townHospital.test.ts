import { describe, expect, it } from 'vitest';
import { HOSPITAL_MODEL } from './buildingPlans';
import { getTown } from './town';
import { Ambulances, ambulanceRoute, hospitalLayout } from './townHospital';

const DT = 1 / 60;

describe('hospital', () => {
  const town = getTown();

  it('there is exactly one hospital tower; its bay is under the canopy, next to the walls', () => {
    expect(town.buildings.filter((b) => b.model === HOSPITAL_MODEL)).toHaveLength(1);
    const h = hospitalLayout(town)!;
    expect(h).not.toBeNull();
    // the bay is free (no wall, no canopy post) and lies within the hospital's footprint
    for (const p of [h.bayEnd, h.bayMouth]) {
      expect(town.pointHit(p.x, p.z, 1.2)).toBeNull();
      expect(Math.abs(p.x - h.building.x)).toBeLessThan(h.building.w / 2);
      expect(Math.abs(p.z - h.building.z)).toBeLessThan(h.building.d / 2);
    }
  });

  it('the ambulance loop is closed and runs only over free ground', () => {
    const route = ambulanceRoute(town);
    expect(route.length).toBe(11);
    for (let k = 0; k < route.length; k++) {
      const s = route[k], n = route[(k + 1) % route.length];
      const end = s.pts[s.pts.length - 1];
      // the next piece starts where this one ends (the bay: backing out starts at the parking spot)
      expect(Math.hypot(n.pts[0].x - end.x, n.pts[0].z - end.z)).toBeLessThan(0.01);
      for (let d = 0; d <= s.len; d += 0.5) {
        let i = 1;
        while (i < s.pts.length - 1 && s.cum[i] < d) i++;
        const t = Math.min(1, (d - s.cum[i - 1]) / (s.cum[i] - s.cum[i - 1] || 1));
        const x = s.pts[i - 1].x + (s.pts[i].x - s.pts[i - 1].x) * t, z = s.pts[i - 1].z + (s.pts[i].z - s.pts[i - 1].z) * t;
        expect(town.pointHit(x, z, 1.1), `segment ${k} at ${d.toFixed(1)} m (${x.toFixed(1)}, ${z.toFixed(1)})`).toBeNull();
      }
    }
  });

  it('two ambulances drive to the hospital, wait in the bay and drive away again', () => {
    const amb = new Ambulances(town);
    expect(amb.cars).toHaveLength(2);
    const visits = [0, 0];
    const wasParked = [false, false];
    let lights = false;
    for (let t = 0; t < 240; t += DT) {
      amb.step(DT, []);
      amb.cars.forEach((a, k) => {
        if (a.parked && !wasParked[k]) visits[k]++;
        wasParked[k] = a.parked;
        lights ||= a.lights;
        // never on top of each other
        const o = amb.cars[1 - k].state;
        expect(Math.hypot(o.x - a.state.x, o.z - a.state.z)).toBeGreaterThan(4);
      });
    }
    expect(visits[0]).toBeGreaterThanOrEqual(2);
    expect(visits[1]).toBeGreaterThanOrEqual(2);
    expect(lights).toBe(true);
  });

  it('an ambulance waits behind a car standing in its way', () => {
    const amb = new Ambulances(town);
    const a = amb.cars[0];
    for (let t = 0; t < 1; t += DT) amb.step(DT, []);
    const ahead = { x: a.state.x + Math.sin(a.state.heading) * 12, z: a.state.z + Math.cos(a.state.heading) * 12 };
    for (let t = 0; t < 10; t += DT) amb.step(DT, [ahead]);
    expect(Math.hypot(ahead.x - a.state.x, ahead.z - a.state.z)).toBeGreaterThan(5);
    expect(a.speed).toBeLessThan(0.5);
  });
});
