import { describe, expect, it } from 'vitest';
import { PARKED_MODELS } from '@spidi/shared';
import { isStreetCar, streetCar } from './streetCars';

describe('street cars', () => {
  it('has an own design for every car in the traffic and in the parking bays', () => {
    for (const model of PARKED_MODELS) expect(isStreetCar(model), model).toBe(true);
  });

  it.each([...PARKED_MODELS, 'ambulance', 'suv-luxury', 'truck'])('%s stays light and stands on its wheels', (model) => {
    const c = streetCar(model), n = (g: typeof c.paint) => g.attributes.position.count / 3;
    const sum = n(c.paint) + n(c.glass) + n(c.detail) + n(c.tail) + 4 * n(c.wheel);
    expect(sum).toBeLessThan(4000);
    for (const g of [c.paint, c.glass, c.detail, c.tail, c.wheel]) {
      expect(n(g)).toBeGreaterThan(0);
      expect(Array.from(g.attributes.position.array).every(Number.isFinite)).toBe(true);
    }
    c.paint.computeBoundingBox();
    c.wheel.computeBoundingBox();
    expect(c.paint.boundingBox!.min.y).toBeGreaterThan(0.1);
    expect(c.wheel.boundingBox!.min.y).toBeCloseTo(-c.axles.r, 1);
  });
});
