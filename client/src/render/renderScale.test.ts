import { describe, expect, it } from 'vitest';
import { RENDER_SCALE, RenderScale } from './renderScale';

const run = (r: RenderScale, fps: number, sec: number) => {
  let last: number | null = null;
  for (let i = 0; i < fps * sec; i++) last = r.frame(1 / fps) ?? last;
  return last;
};

describe('dynamic resolution', () => {
  it('stays at full resolution while the target is met', () => {
    const r = new RenderScale(60);
    expect(run(r, 60, 10)).toBeNull();
    expect(r.scale).toBe(1);
  });

  it('lowers the scale in steps down to the minimum when frames drop', () => {
    const r = new RenderScale(60);
    run(r, 40, 2.5);
    expect(r.scale).toBeCloseTo(0.8);
    run(r, 40, 10);
    expect(r.scale).toBe(RENDER_SCALE.min);
  });

  it('raises it again slowly when there is room', () => {
    const r = new RenderScale(30);
    run(r, 20, 4);
    const low = r.scale;
    run(r, 30, 3.5);
    expect(r.scale).toBeCloseTo(low + RENDER_SCALE.up);
    run(r, 30, 60);
    expect(r.scale).toBe(1);
  });
});
