/**
 * Plans of the game's own buildings (family houses, shops, office towers, hospital, factories). The client builds the
 * models from them (render/ownBuildings) and the town derives the collision boxes, so walls and obstacles
 * always match. Lengths in metres at the usual scale `unit` of the kind; origin at the centre of the plot on
 * the ground, +z = front towards the street.
 */

export type RoofKind = 'gableX' | 'gableZ' | 'hip' | 'mansard' | 'shed' | 'flat' | 'saw';
/** how the walls of a wing look */
export type Look = 'classic' | 'plain' | 'modern' | 'chalet' | 'garage' | 'timber' | 'church' | 'brick' | 'shop' | 'ribbon' | 'loft' | 'glass' | 'stone' | 'clinic' | 'skyline' | 'hall' | 'works' | 'bureau' | 'hangar';

export interface Wing {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** height of its base above the ground (upper parts of towers) */
  y0?: number;
  floors: number;
  /** height of the ground floor and of the others */
  ground: number;
  floor: number;
  roof: RoofKind;
  /** rise per metre of the roof (tangent) */
  pitch?: number;
  look: Look;
  /** window position of the front door (counted from the left), none if missing */
  door?: number;
}

/** A light roof on posts in front of the walls (porch, carport, ambulance bay): cars fit below it. */
export interface Canopy {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y: number;
  posts: [number, number][];
}

/** Round part of a factory: a silo on the ground or a chimney standing on the roof. */
export interface Drum {
  kind: 'silo' | 'stack';
  x: number;
  z: number;
  r: number;
  /** bottom and top */
  y0: number;
  y1: number;
}

export interface BuildingPlan {
  name: string;
  unit: number;
  /** plot in model units (metres / unit) including the eaves: decides the distance to the neighbours */
  w: number;
  d: number;
  wings: Wing[];
  canopies?: Canopy[];
  drums?: Drum[];
  /** x of the dormers on the front slope of the first wing */
  dormers?: number[];
  /** chimney (x, z) */
  chimney?: [number, number];
  /** balcony on the first floor at the front: x from … to */
  balcony?: [number, number];
  /** solar panels on the front slope: x from … to */
  solar?: [number, number];
}

export const wallHeight = (w: Wing) => w.ground + (w.floors - 1) * w.floor;
/** height of the ridge above the walls */
export function roofRise(w: Wing) {
  const a = w.x1 - w.x0, b = w.z1 - w.z0, p = w.pitch ?? 0.7;
  if (w.roof === 'flat') return 0;
  if (w.roof === 'saw') return SAW.rise;
  if (w.roof === 'shed') return b * p;
  if (w.roof === 'gableX') return (b / 2) * p;
  if (w.roof === 'gableZ') return (a / 2) * p;
  if (w.roof === 'hip') return (Math.min(a, b) / 2) * p;
  return MANSARD.rise + (Math.min(a, b) / 2 - MANSARD.inset) * 0.35;
}
/** saw-tooth roof: height and usual length of a tooth (m) */
export const SAW = { rise: 2.4, tooth: 5 };
export const MANSARD = { inset: 0.9, rise: 2.3 };
export const wingTop = (w: Wing) => (w.y0 ?? 0) + wallHeight(w) + roofRise(w);

// ------------------------------------------------------------------ family houses

/** eaves: the walls stay this far inside the plot */
const EAVES = 0.45;
type HouseWing = [x0: number, x1: number, z0: number, z1: number, floors: number, roof: RoofKind, pitch: number, look: Look, door?: number];

/** House on a plot w × d (model units); the wings are given as fractions −1 … 1 of the plot inside the eaves. */
function house(letter: string, w: number, d: number, wings: HouseWing[], more: Omit<Partial<BuildingPlan>, 'wings'> = {}): BuildingPlan {
  const unit = 7.5, X = (w * unit) / 2 - EAVES, Z = (d * unit) / 2 - EAVES;
  const sx = (v: number) => v * X, sz = (v: number) => v * Z;
  return {
    name: `building-type-${letter}`, unit, w, d,
    wings: wings.map(([x0, x1, z0, z1, floors, roof, pitch, look, door]) => ({
      x0: sx(x0), x1: sx(x1), z0: sz(z0), z1: sz(z1), floors, ground: look === 'garage' ? 2.65 : 2.9, floor: 2.7, roof, pitch, look, door,
    })),
    ...more,
    canopies: more.canopies?.map((c) => ({ x0: sx(c.x0), x1: sx(c.x1), z0: sz(c.z0), z1: sz(c.z1), y: c.y, posts: c.posts.map(([x, z]) => [sx(x), sz(z)]) })),
    dormers: more.dormers?.map(sx),
    chimney: more.chimney && [sx(more.chimney[0]), sz(more.chimney[1])],
    balcony: more.balcony && [sx(more.balcony[0]), sx(more.balcony[1])],
    solar: more.solar && [sx(more.solar[0]), sx(more.solar[1])],
  };
}

export const HOUSE_PLANS: BuildingPlan[] = [
  // storey and a half with dormers
  house('a', 1.3, 1.03, [[-1, 1, -1, 1, 1, 'gableX', 0.95, 'classic', 1]], { dormers: [-0.5, 0.5], chimney: [0.6, -0.3] }),
  // two storeys with a garage at the side
  house('b', 1.83, 1.14, [[-1, 0.35, -1, 1, 2, 'gableX', 0.65, 'classic', 2], [0.35, 1, -0.7, 0.75, 1, 'gableX', 0.65, 'garage']], { chimney: [-0.7, -0.3] }),
  // gable towards the street, balcony
  house('c', 1.29, 1.03, [[-1, 1, -1, 1, 2, 'gableZ', 0.6, 'plain', 0]], { balcony: [-0.35, 0.9], chimney: [-0.5, -0.5] }),
  // hipped main house with a low wing
  house('d', 1.76, 1.03, [[-1, 0.3, -1, 1, 2, 'hip', 0.65, 'classic', 1], [0.3, 1, -0.8, 0.6, 1, 'hip', 0.65, 'plain']], { chimney: [-0.35, -0.2] }),
  house('e', 1.3, 1.03, [[-1, 1, -1, 1, 2, 'hip', 0.7, 'classic', 1]], { chimney: [0.3, -0.3] }),
  // L-shaped with a porch in the corner
  house('f', 1.43, 1.41, [[-1, 1, -1, 0.15, 2, 'gableX', 0.75, 'plain', 2], [-1, -0.05, 0.15, 1, 2, 'gableZ', 0.75, 'plain']],
    { canopies: [{ x0: -0.05, x1: 0.95, z0: 0.15, z1: 0.62, y: 2.7, posts: [[0.9, 0.58]] }], chimney: [0.65, -0.6] }),
  // bungalow with a garage under the same roof
  house('g', 1.45, 1.18, [[-1, 0.3, -1, 1, 1, 'hip', 0.6, 'plain', 1], [0.3, 1, -0.9, 0.7, 1, 'hip', 0.6, 'garage']], { chimney: [-0.4, -0.2] }),
  house('h', 1.3, 0.92, [[-1, 1, -1, 1, 1, 'gableX', 0.6, 'plain', 2]], { solar: [-0.7, 0.55], chimney: [0.8, -0.4] }),
  // modern bungalow with a single-pitch roof
  house('i', 1.29, 1.03, [[-1, 1, -1, 1, 1, 'shed', 0.2, 'modern', 0]]),
  // two storeys with a carport
  house('j', 1.37, 0.92, [[-0.4, 1, -1, 1, 2, 'gableX', 0.65, 'plain', 1]],
    { canopies: [{ x0: -1.04, x1: -0.4, z0: -0.85, z1: 0.95, y: 2.5, posts: [[-0.98, -0.75], [-0.98, 0.85]] }], solar: [-0.2, 0.8] }),
  // narrow and steep
  house('k', 0.92, 1.02, [[-1, 1, -1, 1, 2, 'gableZ', 1.15, 'classic', 0]], { chimney: [0.55, -0.4] }),
  house('l', 1.03, 1.02, [[-1, 1, -1, 1, 2, 'gableZ', 0.8, 'plain', 1]], { chimney: [-0.5, -0.4] }),
  // L-shaped bungalow
  house('m', 1.43, 1.43, [[-1, 1, -1, 0.1, 1, 'gableX', 0.55, 'plain', 2], [-1, -0.05, 0.1, 1, 1, 'gableZ', 0.55, 'plain']],
    { canopies: [{ x0: -0.05, x1: 0.95, z0: 0.1, z1: 0.5, y: 2.55, posts: [[0.9, 0.46]] }], chimney: [0.5, -0.65] }),
  // villa: hipped roof, garage in front with a flat roof
  house('n', 1.78, 1.38, [[-1, 1, -1, 0.35, 2, 'hip', 0.55, 'classic', 1], [0.25, 1, 0.35, 1, 1, 'flat', 0, 'garage']], { chimney: [-0.5, -0.45] }),
  house('o', 1.27, 1.03, [[-1, 1, -1, 0.75, 2, 'gableX', 0.7, 'classic', 0], [-0.32, 0.38, 0.4, 1, 2, 'gableZ', 1, 'plain']], { chimney: [0.7, -0.4] }),
  // modern cube
  house('p', 1.24, 0.99, [[-1, 1, -1, 1, 2, 'flat', 0, 'modern', 0]], { balcony: [0, 0.95] }),
  house('q', 1.24, 0.89, [[-0.4, 1, -1, 1, 2, 'shed', 0.22, 'modern', 0]],
    { canopies: [{ x0: -1.03, x1: -0.4, z0: -0.9, z1: 0.9, y: 2.5, posts: [[-0.97, -0.8], [-0.97, 0.8]] }] }),
  // chalet: wooden upper floor, wide balcony
  house('r', 1.03, 1.02, [[-1, 1, -1, 0.85, 2, 'gableZ', 0.55, 'chalet', 1]], { balcony: [-0.98, 0.98], chimney: [0.5, -0.4] }),
  house('s', 1.41, 1.09, [[-1, 0.55, -1, 1, 2, 'gableX', 0.7, 'classic', 1]],
    { canopies: [{ x0: 0.55, x1: 1.02, z0: -0.6, z1: 0.85, y: 2.6, posts: [[0.96, -0.5], [0.96, 0.78]] }], dormers: [-0.25], chimney: [-0.7, -0.3] }),
  house('t', 1.31, 1.41, [[-1, 0.1, -1, 1, 2, 'gableZ', 0.75, 'plain', 0], [0.1, 1, -0.9, 0.35, 1, 'gableX', 0.7, 'plain']], { chimney: [-0.6, -0.4], balcony: [-0.6, 0] }),
  // mansard roof with dormers
  house('u', 1.43, 1.09, [[-1, 1, -1, 1, 2, 'mansard', 0, 'classic', 1]], { dormers: [-0.6, 0, 0.6], chimney: [0.65, -0.3] }),
];

// ------------------------------------------------------------------ shops, offices and towers

type Tier = [x0: number, x1: number, z0: number, z1: number, height: number];

/** Flat-roofed building; the tiers (model units) stand on each other, the first on the ground. */
function block(name: string, unit: number, w: number, d: number, look: Look, tiers: Tier[], floor: number, ground: number): BuildingPlan {
  let y = 0;
  const wings = tiers.map(([x0, x1, z0, z1, h], k): Wing => {
    const g = k === 0 ? ground : 0, floors = Math.max(1, Math.round((h * unit - g) / floor)) + (k === 0 ? 1 : 0);
    // the storeys share the given height evenly
    const f = (h * unit - g) / (floors - (k === 0 ? 1 : 0));
    const wing: Wing = { x0: x0 * unit, x1: x1 * unit, z0: z0 * unit, z1: z1 * unit, y0: y, floors, ground: k === 0 ? g : f, floor: f, roof: 'flat', look, door: k === 0 ? 0 : undefined };
    y += h * unit;
    return wing;
  });
  return { name, unit, w, d, wings };
}
const plot = (w: number, d: number, h: number, inset = 0.03): Tier => [-w / 2 + inset, w / 2 - inset, -d / 2 + inset, d / 2 - inset, h];
const shop = (c: string, w: number, d: number, h: number, look: Look) => block(`building-${c}`, 14, w, d, look, [plot(w, d, h)], 3.2, 4.2);

export const SHOP_PLANS: BuildingPlan[] = [
  shop('a', 0.88, 0.94, 1.2, 'shop'), shop('b', 0.97, 0.94, 1.2, 'loft'), shop('c', 0.88, 1.09, 0.8, 'shop'),
  shop('d', 0.84, 0.9, 1.2, 'ribbon'), shop('e', 1.64, 1.01, 0.8, 'loft'), shop('f', 0.84, 1.03, 1.6, 'shop'),
  shop('g', 0.97, 0.92, 1.6, 'loft'), shop('h', 0.88, 1.01, 1.2, 'shop'), shop('i', 1.24, 1.3, 1.6, 'ribbon'),
  shop('j', 2.08, 1.34, 1.6, 'shop'), shop('k', 2.08, 0.94, 1.2, 'ribbon'),
];

/** the tower with the ambulance bay under a canopy: the town's hospital (Spital) */
export const HOSPITAL_MODEL = 'building-n';
const tower = (name: string, w: number, d: number, look: Look, tiers: Tier[]) => block(name, 15, w, d, look, tiers, 3.5, 5);
const inset = (w: number, d: number, by: number, h: number): Tier => plot(w, d, h, by);

export const OFFICE_TOWER_PLAN = tower('building-l', 1.37, 1.4, 'loft', [inset(1.37, 1.4, 0.04, 1.6), inset(1.37, 1.4, 0.2, 0.5)]);
export const TOWER_PLANS: BuildingPlan[] = [
  tower('building-skyscraper-a', 1.36, 1.36, 'glass', [inset(1.36, 1.36, 0.04, 2.7)]),
  tower('building-skyscraper-b', 1.36, 1.36, 'stone', [inset(1.36, 1.36, 0.04, 2.3), inset(1.36, 1.36, 0.17, 1.3), inset(1.36, 1.36, 0.32, 0.6)]),
  tower('building-skyscraper-c', 1.28, 1.39, 'glass', [inset(1.28, 1.39, 0.04, 3), [-0.6, 0.15, -0.6, 0.6, 0.9]]),
  tower('building-skyscraper-d', 1.28, 1.39, 'stone', [inset(1.28, 1.39, 0.04, 3), inset(1.28, 1.39, 0.14, 1.5), inset(1.28, 1.39, 0.28, 0.7)]),
  tower('building-skyscraper-e', 1.29, 1.24, 'glass', [inset(1.29, 1.24, 0.04, 2), inset(1.29, 1.24, 0.12, 1.9)]),
  OFFICE_TOWER_PLAN,
  tower('building-m', 1.24, 1.24, 'ribbon', [inset(1.24, 1.24, 0.04, 2.6), inset(1.24, 1.24, 0.2, 0.4)]),
  {
    ...tower(HOSPITAL_MODEL, 2.32, 1.82, 'clinic', [[-0.48, 1.16, -0.73, 0.91, 2]]),
    canopies: [{ x0: -1.16 * 15, x1: -0.48 * 15, z0: -0.5 * 15, z1: 0.89 * 15, y: 0.4 * 15, posts: [[-1.12 * 15, -0.47 * 15], [-1.12 * 15, 0.1 * 15], [-1.12 * 15, 0.65 * 15]] }],
  },
];

// ------------------------------------------------------------------ factories and halls

type HallWing = [x0: number, x1: number, z0: number, z1: number, height: number, roof: RoofKind, look: Look, pitch?: number];
type HallDrum = [kind: Drum['kind'], x: number, z: number, r: number, y0: number, y1: number];

/** Factory on a plot w × d (model units); wings and the places of the drums as fractions −1 … 1 of the plot, heights in metres. */
function hall(letter: string, w: number, d: number, wings: HallWing[], drums: HallDrum[] = [], unit = 12): BuildingPlan {
  const X = (w * unit) / 2 - EAVES, Z = (d * unit) / 2 - EAVES;
  return {
    name: `ind-building-${letter}`, unit, w, d,
    wings: wings.map(([x0, x1, z0, z1, h, roof, look, pitch]): Wing => {
      const floors = look === 'bureau' ? Math.round(h / 3.4) : 1;
      return { x0: x0 * X, x1: x1 * X, z0: z0 * Z, z1: z1 * Z, floors, ground: h / floors, floor: h / floors, roof, pitch, look };
    }),
    drums: drums.map(([kind, x, z, r, y0, y1]) => ({ kind, x: x * X, z: z * Z, r, y0, y1 })),
  };
}

export const HALL_PLANS: BuildingPlan[] = [
  // warehouse with the offices at the corner
  hall('a', 2.08, 1.24, [[-1, 0.4, -1, 1, 9.5, 'flat', 'hall'], [0.4, 1, -0.7, 0.9, 7, 'flat', 'bureau']]),
  // old brick factory with a saw-tooth roof
  hall('b', 2.08, 1.26, [[-1, 1, -1, 1, 7, 'saw', 'works']], [['stack', 0.8, -0.65, 0.8, 7, 19]]),
  // logistics centre: high store behind a low loading wing
  hall('c', 1.87, 2.11, [[-1, 1, -1, 0.3, 12, 'gableX', 'hall', 0.2], [-0.85, 0.85, 0.3, 0.95, 6, 'flat', 'hall']]),
  hall('d', 0.88, 1.42, [[-1, 1, -1, 1, 8.5, 'gableZ', 'works', 0.6]], [['stack', 0.5, -0.6, 0.65, 9, 17]]),
  // mill with silos
  hall('e', 1.68, 1.29, [[-1, 0.35, -1, 1, 13, 'gableZ', 'works', 0.45]], [['silo', 0.72, 0.5, 2.4, 0, 14], ['silo', 0.72, -0.42, 2.4, 0, 14]]),
  // foundry with two chimneys
  hall('f', 1.79, 1.28, [[-1, 0.2, -1, 1, 11, 'gableX', 'works', 0.4], [0.2, 1, -0.85, 0.85, 7, 'flat', 'works']], [['stack', 0.45, -0.5, 0.85, 7, 22], ['stack', 0.8, -0.5, 0.85, 7, 22]]),
  hall('g', 1.68, 1.28, [[-0.35, 1, -1, 1, 9, 'gableX', 'hall', 0.25], [-1, -0.35, -0.6, 0.85, 7, 'flat', 'bureau']]),
  // workshop
  hall('k', 1.3, 0.91, [[-1, 1, -1, 1, 6, 'flat', 'hall']]),
  hall('m', 1.32, 1.7, [[-1, 1, -1, 0.45, 8, 'saw', 'works'], [-0.9, 0.5, 0.45, 1, 7, 'flat', 'bureau']]),
  hall('p', 1.68, 0.99, [[-1, 1, -1, 1, 6.5, 'flat', 'hall']]),
  hall('q', 2.14, 1.77, [[-1, 1, -1, 1, 10, 'gableX', 'hall', 0.18]]),
  hall('r', 2.48, 1.27, [[-1, 0.5, -1, 1, 8, 'saw', 'hall'], [0.5, 1, -0.8, 0.95, 10.2, 'flat', 'bureau']]),
  hall('s', 2.12, 0.92, [[-1, 1, -1, 1, 6, 'gableX', 'hall', 0.3]]),
  // chemical works: two halls and slim tanks
  hall('t', 1.72, 1.39, [[-1, 0, -1, 1, 11, 'flat', 'hall'], [0, 1, -0.2, 0.95, 6.5, 'flat', 'hall']], [['silo', 0.22, -0.65, 1.6, 0, 10], ['silo', 0.72, -0.65, 1.6, 0, 10]]),
  // machine hall of the power plant
  hall('l', 2.08, 1.87, [[-1, 0.45, -1, 1, 17, 'flat', 'works'], [0.45, 1, -0.6, 0.9, 10.2, 'flat', 'bureau']], [['stack', -0.7, -0.7, 0.9, 17, 26], ['stack', -0.35, -0.7, 0.9, 17, 26]], 13),
];

/** aircraft hangars and the cargo hall: unit size, stretched to the plot by the airport */
const HANGAR_PLANS: BuildingPlan[] = (['a', 'b'] as const).map((c) => ({
  name: `hangar-${c}`, unit: 1, w: 60, d: 50,
  wings: [{ x0: -29.5, x1: 29.5, z0: -24.5, z1: 24.5, floors: 1, ground: c === 'a' ? 17 : 20, floor: 17, roof: c === 'a' ? 'gableZ' : 'flat', pitch: 0.17, look: 'hangar' } satisfies Wing],
}));

/** offices behind the airport terminal (real size) and the simple towers on the horizon */
const OTHER_PLANS: BuildingPlan[] = [
  ...[18, 26, 34].map((h, k) => block(`office-${k}`, 1, 50, 40, k === 1 ? 'glass' : 'ribbon', [plot(50, 40, h, 0.3)], 3.8, 5)),
  ...([['a', 2], ['c', 2.25], ['f', 2], ['h', 2.1], ['l', 1.85]] as const).map(([c, h], k) =>
    block(`skyline-${c}`, 26, 0.5, 0.5, 'skyline', k % 2 ? [plot(0.5, 0.5, h * 0.7, 0), plot(0.5, 0.5, h * 0.3, 0.08)] : [plot(0.5, 0.5, h, 0)], 3.7, 5)),
];

/**
 * Old-town, brick and church buildings are named by their size: 'tpl-<kind>-<cells x>x<cells z>x<levels>'
 * (cells of 4.5 m, brick 4 m).
 */
function templatePlan(model: string): BuildingPlan | undefined {
  const m = /^tpl-(fantasy|retro|church)-(\d+)x(\d+)x(\d+)$/.exec(model);
  if (!m) return undefined;
  const [w, d, levels] = m.slice(2).map(Number);
  if (m[1] === 'retro') return block(model, 4, w, d, 'brick', [plot(w, d, levels)], 3.3, 4);
  const u = 4.5, X = (w * u) / 2 - 0.15, Z = (d * u) / 2 - 0.15, h = levels * u;
  if (m[1] === 'church') {
    // nave with a tower of twice the height at the front
    return {
      name: model, unit: u, w, d,
      wings: [
        { x0: -X, x1: X, z0: -Z, z1: Z - 2 * u + 0.3, floors: 1, ground: h, floor: h, roof: 'gableZ', pitch: 0.95, look: 'church' },
        { x0: -u, x1: u, z0: Z - 2 * u, z1: Z, floors: 3, ground: h, floor: h / 2, roof: 'hip', pitch: 3.4, look: 'church', door: 1 },
      ],
    };
  }
  const floors = Math.round(h / 3.1), ground = 3.2;
  return {
    name: model, unit: u, w, d,
    wings: [{ x0: -X, x1: X, z0: -Z, z1: Z, floors, ground, floor: (h - ground) / (floors - 1), roof: w < d ? 'gableZ' : 'gableX', pitch: w < d ? 1.3 : 0.9, look: 'timber', door: w === 3 ? 2 : 0 }],
    chimney: [X * 0.45, -Z * 0.45],
  };
}

const byName = new Map<string, BuildingPlan | undefined>([...HOUSE_PLANS, ...SHOP_PLANS, ...TOWER_PLANS, ...HALL_PLANS, ...HANGAR_PLANS, ...OTHER_PLANS].map((p) => [p.name, p]));
/** The plan of one of the game's own buildings (undefined for all other models). */
export function buildingPlan(model: string) {
  if (!byName.has(model)) byName.set(model, templatePlan(model));
  return byName.get(model);
}
/** Height of the highest wing in model units. */
export const planHeight = (p: BuildingPlan) => Math.max(...p.wings.map(wingTop)) / p.unit;
