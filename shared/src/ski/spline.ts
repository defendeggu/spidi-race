import type { Vec3Tuple } from './schema';

/**
 * Centripetal Catmull-Rom spline through all control points (no cusps or self-intersections between
 * points, unlike the uniform variant). The ends are extended with mirrored phantom points.
 * Returns `steps` points per segment plus the last control point.
 */
export function centripetalCatmullRom(points: readonly Vec3Tuple[], steps: number): Vec3Tuple[] {
  if (points.length < 2) return points.map((p) => [...p] as Vec3Tuple);
  const p = [
    mirror(points[0], points[1]),
    ...points,
    mirror(points[points.length - 1], points[points.length - 2]),
  ];
  const out: Vec3Tuple[] = [];
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    const t0 = 0;
    const t1 = t0 + knot(p0, p1);
    const t2 = t1 + knot(p1, p2);
    const t3 = t2 + knot(p2, p3);
    for (let k = 0; k < steps; k++) {
      const t = t1 + ((t2 - t1) * k) / steps;
      out.push(point(p0, p1, p2, p3, t0, t1, t2, t3, t));
    }
  }
  out.push([...points[points.length - 1]] as Vec3Tuple);
  return out;
}

function mirror(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
}

/** centripetal parametrisation: square root of the distance (never 0, so coincident points stay defined) */
function knot(a: Vec3Tuple, b: Vec3Tuple) {
  return Math.max(1e-6, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])));
}

function point(p0: Vec3Tuple, p1: Vec3Tuple, p2: Vec3Tuple, p3: Vec3Tuple, t0: number, t1: number, t2: number, t3: number, t: number): Vec3Tuple {
  const out: Vec3Tuple = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const a1 = ((t1 - t) / (t1 - t0)) * p0[c] + ((t - t0) / (t1 - t0)) * p1[c];
    const a2 = ((t2 - t) / (t2 - t1)) * p1[c] + ((t - t1) / (t2 - t1)) * p2[c];
    const a3 = ((t3 - t) / (t3 - t2)) * p2[c] + ((t - t2) / (t3 - t2)) * p3[c];
    const b1 = ((t2 - t) / (t2 - t0)) * a1 + ((t - t0) / (t2 - t0)) * a2;
    const b2 = ((t3 - t) / (t3 - t1)) * a2 + ((t - t1) / (t3 - t1)) * a3;
    out[c] = ((t2 - t) / (t2 - t1)) * b1 + ((t - t1) / (t2 - t1)) * b2;
  }
  return out;
}
