/**
 * Dynamic resolution (from Spidi Ski): measures the frame rate in windows of one second and lowers the render
 * scale in steps when it falls clearly below the target, raises it again slowly when there is room.
 * Pure logic without DOM, the caller applies the scale to the renderer.
 */
export const RENDER_SCALE = {
  min: 0.6,
  max: 1,
  /** window length (s) */
  window: 1,
  down: 0.1,
  up: 0.05,
  /** below target × this: lower the scale */
  lowFps: 0.9,
  /** above target × this for `calm` windows in a row: raise it */
  highFps: 0.97,
  calm: 3,
} as const;

export class RenderScale {
  scale: number = RENDER_SCALE.max;
  private time = 0;
  private frames = 0;
  private good = 0;
  /** frame rate of the last full window (for the debug overlay) */
  fps = 0;

  constructor(readonly targetFps: number) {}

  /** Feeds one frame of `dt` seconds; returns the new scale when it changed, else null. */
  frame(dt: number): number | null {
    this.time += dt;
    this.frames++;
    if (this.time < RENDER_SCALE.window) return null;
    const fps = this.frames / this.time;
    this.fps = fps;
    this.time = 0;
    this.frames = 0;
    const before = this.scale;
    if (fps < this.targetFps * RENDER_SCALE.lowFps) {
      this.good = 0;
      this.scale = Math.max(RENDER_SCALE.min, Math.round((this.scale - RENDER_SCALE.down) * 100) / 100);
    } else if (fps >= this.targetFps * RENDER_SCALE.highFps) {
      if (++this.good >= RENDER_SCALE.calm) {
        this.good = 0;
        this.scale = Math.min(RENDER_SCALE.max, Math.round((this.scale + RENDER_SCALE.up) * 100) / 100);
      }
    } else this.good = 0;
    return this.scale !== before ? this.scale : null;
  }
}
