export { clamp } from '../math';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Shortest way from angle a to angle b (radians). */
export function angleDiff(a: number, b: number) {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}
