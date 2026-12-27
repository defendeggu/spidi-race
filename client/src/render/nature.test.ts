import { describe, expect, it } from 'vitest';
import { isPlant, NATURE, natureGeometry } from './nature';

describe('nature', () => {
  it.each(NATURE)('%s is light, stands on the ground and has valid colours', (name) => {
    const g = natureGeometry(name);
    expect(g.attributes.position.count / 3).toBeLessThan(name.startsWith('palm') ? 300 : 260);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.min.y).toBeLessThanOrEqual(0.05);
    expect(b.min.y).toBeGreaterThan(-1.6);
    expect(b.max.y).toBeGreaterThan(0.4);
    expect(b.max.y).toBeLessThan(14);
    for (const a of [g.attributes.position, g.attributes.normal, g.attributes.color]) expect(Array.from(a.array).every(Number.isFinite)).toBe(true);
    expect(natureGeometry(name)).toBe(g);
  });

  it('closed shapes face outwards (positive volume)', () => {
    for (const name of NATURE) {
      const p = natureGeometry(name).attributes.position.array;
      let v = 0;
      // measured from a point on the ground in the middle
      for (let i = 0; i < p.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from(p.slice(i, i + 9));
        v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
      }
      expect(v, name).toBeGreaterThan(0);
    }
  });

  it('rocks are red in the desert, only plants sway', () => {
    expect(natureGeometry('rockFlat', true)).not.toBe(natureGeometry('rockFlat'));
    expect(isPlant('oak') && isPlant('bush')).toBe(true);
    expect(isPlant('rockFlat') || isPlant('cactusTall')).toBe(false);
  });
});
