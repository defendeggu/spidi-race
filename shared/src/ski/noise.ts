/**
 * Deterministic noise and random numbers from a seed (concept 7.3: no Math.random in the simulation).
 * Integer hashing with Math.imul gives the same values in every JavaScript engine.
 */

export function hash2(seed: number, ix: number, iz: number) {
  let h = Math.imul(seed | 0, 0x27d4eb2d) ^ Math.imul(ix | 0, 0x165667b1) ^ Math.imul(iz | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const fade = (t: number) => t * t * (3 - 2 * t);

function layer(seed: number, x: number, z: number, cell: number) {
  const fx = x / cell, fz = z / cell;
  const ix = Math.floor(fx), iz = Math.floor(fz);
  const tx = fade(fx - ix), tz = fade(fz - iz);
  const a = hash2(seed, ix, iz), b = hash2(seed, ix + 1, iz);
  const c = hash2(seed, ix, iz + 1), d = hash2(seed, ix + 1, iz + 1);
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}

/** Smooth value noise in −1..1: two octaves with cells of 70 m and 23 m (gentle hills). */
export function valueNoise2(seed: number, x: number, z: number) {
  return (layer(seed, x, z, 70) * 0.7 + layer(seed + 101, x, z, 23) * 0.3) * 2 - 1;
}

/** Small seeded random generator (mulberry32) for decoration placement. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
