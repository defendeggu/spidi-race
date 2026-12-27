import { describe, expect, it } from 'vitest';
import { getTown, TOWN_AIRPORT } from './town';
import { HELICOPTER_CYCLE, helicopterAt, helicopterBoxes, helicopterPads } from './townHelicopter';
import { planesAt } from './townPlane';

const town = getTown(), pads = helicopterPads(town)!, DT = 0.1;
const flight = Array.from({ length: Math.ceil(HELICOPTER_CYCLE / DT) + 1 }, (_, k) => helicopterAt(pads, k * DT));

describe('rescue helicopter', () => {
  it('flies from the airport to the roof of the hospital and back, in a loop', () => {
    expect(flight.map((p) => p.place).filter((p, k, a) => p !== a[k - 1])).toEqual(['airport', 'air', 'hospital', 'air', 'airport']);
    const roof = flight.find((p) => p.place === 'hospital')!, h = town.hospital!;
    expect(roof.y).toBeGreaterThan(h.h);
    expect(roof.y).toBeLessThan(h.h + 0.2);
    expect(Math.abs(roof.x - h.x)).toBeLessThan(h.w / 2);
    expect(Math.abs(roof.z - h.z)).toBeLessThan(h.d / 2);
    const a = helicopterAt(pads, 5), b = helicopterAt(pads, 5 + 7 * HELICOPTER_CYCLE);
    for (const k of ['x', 'y', 'z', 'heading'] as const) expect(b[k]).toBeCloseTo(a[k], 5);
  });

  it('moves without jumps, and the rotor stops on the ground only', () => {
    for (let k = 1; k < flight.length; k++) {
      const a = flight[k - 1], b = flight[k];
      expect(Math.hypot(b.x - a.x, b.z - a.z) / DT, `${k}`).toBeLessThan(35);
      expect(Math.abs(b.y - a.y) / DT, `${k}`).toBeLessThan(14);
      expect(1 - Math.cos(b.heading - a.heading), `${k}`).toBeLessThan(0.004);
      expect(Math.abs(b.pitch - a.pitch), `${k}`).toBeLessThan(0.03);
      expect(Math.abs(b.power - a.power), `${k}`).toBeLessThan(0.05);
      if (b.place === 'air') expect(b.power).toBe(1);
    }
    expect(Math.min(...flight.map((p) => p.power))).toBe(0);
  });

  it('keeps clear of all buildings, the tower and the aircraft', () => {
    const own = town.hospital, solid = [...town.buildings, ...town.props.filter((p) => p.h > 3)];
    const close = flight.flatMap((p) => solid.filter((b) => {
      // the cheap comparison first: most of the time the helicopter is far above everything
      if (p.y >= b.h + 5 || b === own) return false;
      return Math.hypot(Math.max(0, Math.abs(p.x - b.x) - b.w / 2), Math.max(0, Math.abs(p.z - b.z) - b.d / 2)) < 8;
    }).map((b) => `${b.model} ${b.x},${b.z}`));
    expect(close).toEqual([]);
    const { x, z, r } = TOWN_AIRPORT.helipad;
    for (let t = 0; t < 400; t++) for (const p of planesAt(t)) if (p.onGround) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(r + 25);
  });

  it('its pad is free of obstacles and goals; cars bump into it only when it is down there', () => {
    const { x, z, r } = TOWN_AIRPORT.helipad;
    expect(town.isFree(x, z, r)).toBe(true);
    for (const s of town.starSpots) expect(Math.hypot(s.x - x, s.z - z)).toBeGreaterThan(r + 5);
    expect(helicopterBoxes(helicopterAt(pads, 1))).toHaveLength(1);
    for (const p of flight) if (p.place === 'hospital' || p.y > 3) expect(helicopterBoxes(p)).toHaveLength(0);
  });
});
