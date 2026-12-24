import { describe, expect, it } from 'vitest';
import { freeRect, viewPan, viewRect } from './splitLayout';

describe('splitscreen layout', () => {
  it('keeps full screen and top / bottom for one and two players', () => {
    expect(viewRect(0, 1)).toEqual([0, 0, 1, 1]);
    expect([0, 1].map((k) => viewRect(k, 2))).toEqual([[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]]);
    expect([viewPan(0, 1), viewPan(0, 2), viewPan(1, 2)]).toEqual([0, -0.45, 0.45]);
  });

  it('fills the screen without overlap for three (with the free quarter) and four players', () => {
    for (const n of [3, 4]) {
      const rects = Array.from({ length: n }, (_, k) => viewRect(k, n));
      const free = freeRect(n);
      if (free) rects.push(free);
      expect(rects.reduce((s, [, , w, h]) => s + w * h, 0)).toBe(1);
      expect(new Set(rects.map(([x, y]) => `${x},${y}`)).size).toBe(4);
      // sounds come from the side of the view
      for (let k = 0; k < n; k++) expect(Math.sign(viewPan(k, n))).toBe(viewRect(k, n)[0] === 0 ? -1 : 1);
    }
    expect(freeRect(3)).not.toBeNull();
    expect(freeRect(4)).toBeNull();
  });
});
