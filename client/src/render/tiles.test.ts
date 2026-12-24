import { Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { tiles } from './tiles';

const at = (x: number, z: number) => new Matrix4().makeTranslation(x, 0, z);

describe('tiles', () => {
  it('keeps small groups together', () => {
    const few = [at(0, 0), at(5000, 0)];
    expect(tiles(few, (m) => m)).toEqual([few]);
  });

  it('splits many instances by place and loses none', () => {
    const many = Array.from({ length: 100 }, (_, i) => at(i * 40 - 2000, (i % 2) * 600));
    const parts = tiles(many, (m) => m);
    expect(parts.length).toBeGreaterThan(5);
    expect(new Set(parts.flat()).size).toBe(100);
    for (const p of parts) {
      const xs = p.map((m) => m.elements[12]);
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(520);
    }
  });
});
