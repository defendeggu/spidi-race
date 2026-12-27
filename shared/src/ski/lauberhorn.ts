import { LAUBERHORN_LINE, LAUBERHORN_TERRAIN } from '../lauberhornGeo';
import type { PisteDef, Vec3Tuple } from './schema';

/** Heights count from here, in metres above sea level: the finish area in Wengen lies at 0. */
export const LAUBERHORN_BASE = 1287;

/** Wengen, the downhill from the Lauberhorn: Hundschopf, Wasserstation, Haneggschuss, Silberhorn jump, finish S. */
export const LAUBERHORN_PISTE: PisteDef = {
  seed: 1287,
  spline: LAUBERHORN_LINE.map(([x, y, z]): Vec3Tuple => [x, y - LAUBERHORN_BASE, z]),
  width: [{ at: 0, w: 24 }, { at: 0.03, w: 24 }, { at: 0.2, w: 32 }, { at: 0.34, w: 22 }, { at: 0.42, w: 24 }, { at: 0.465, w: 24 }, { at: 0.483, w: 14 }, { at: 0.493, w: 14 }, { at: 0.51, w: 24 }, { at: 0.525, w: 17 }, { at: 0.535, w: 17 }, { at: 0.56, w: 28 }, { at: 0.7, w: 32 }, { at: 0.9, w: 28 }, { at: 1, w: 46 }],
  bank: [{ at: 0.1, deg: 6 }, { at: 0.36, deg: 7 }, { at: 0.48, deg: 6 }, { at: 0.93, deg: 5 }],
  jumps: [
    // Russisprung, Hundschopf, edge of the Haneggschuss, Silberhornsprung
    { at: 0.186, height: 1.6, length: 18 },
    { at: 0.328, height: 0.9, length: 14 },
    { at: 0.725, height: 0.9, length: 14 },
    { at: 0.872, height: 1.6, length: 18 },
  ],
  // both lie where OpenStreetMap has them: the little bridge and the railway above the piste
  landmarks: [{ type: 'bridge', at: 0.488, length: 22 }, { type: 'underpass', at: 0.53, length: 9 }],
  startRamp: { height: 6, length: 32 },
  gateSwing: 0.5,
  decor: { forest: 0.45, rocks: 0.4 },
  terrain: { ...LAUBERHORN_TERRAIN, h: LAUBERHORN_TERRAIN.h.map((y) => y - LAUBERHORN_BASE) },
};
