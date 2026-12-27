/**
 * Piste format. A piste is a 3D spline (centre line) with width, banking and features; the surrounding terrain, nets
 * and decoration are derived from it. `at` values are fractions 0..1 along the piste (horizontal arc length).
 */

export type Vec3Tuple = [number, number, number];

export interface WidthKey {
  at: number;
  /** total width of the groomed piste in metres */
  w: number;
}

export interface BankKey {
  at: number;
  /** banking towards the inside of the curve in degrees (the outer edge is raised) */
  deg: number;
}

/**
 * Jump ramp (kicker) over the whole piste with its lip at `at`: height and run-up length in metres. Spidi Race: the
 * run-up lies below the lip, it is made for those who come up the piste.
 */
export interface JumpKey {
  at: number;
  height: number;
  length: number;
}

/**
 * Something built at the piste, `length` metres long around `at`; the nets stand close to the edge there.
 * `bridge`: the piste crosses a gully on it; `underpass`: a railway crosses above the piste.
 */
export interface Landmark {
  type: 'bridge' | 'underpass';
  at: number;
  length: number;
}

/** Heights of the real ground around a piste on a square grid. */
export interface HeightField {
  x0: number;
  z0: number;
  cell: number;
  nx: number;
  nz: number;
  /** row by row from z0, each from x0 */
  h: number[];
}

export interface PisteDef {
  /** seed of all random decoration (trees, rocks, terrain noise) */
  seed: number;
  /** control points [x, y, z], y = height; the piste runs from the first to the last point */
  spline: Vec3Tuple[];
  width: WidthKey[];
  bank: BankKey[];
  jumps: JumpKey[];
  landmarks: Landmark[];
  /** steep ramp down from the start house: extra height at the start line, faded out over `length` metres */
  startRamp: { height: number; length: number };
  /** generated gates swing this much less (0..1): steep real pistes with tight bends */
  gateSwing: number;
  /** density of the forest and of rocks beside the piste 0..1 */
  decor: { forest: number; rocks: number };
  terrain: HeightField;
}
