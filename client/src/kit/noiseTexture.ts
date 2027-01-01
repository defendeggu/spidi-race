// Spidi Kit | snow 1.0.0 | sha256 37c0c2c50987d2460a7d95362e2531810c3756b874f793447f1dc528a8d97e11 | copy: change it in spidi-kit, or run "kit publish" afterwards
import * as THREE from 'three';

/** Texture size and number of noise cells across it (4 octaves: 16, 32, 64, 128 cells). */
const SIZE = 512;
const CELLS = 16;
/** range of the stored gradient (per cell), see `noise` in NOISE_GLSL */
const GRAD = 6;

let cached: THREE.DataTexture | null = null;

/**
 * Tileable fractal noise, computed once and kept for the session: r = height 0..1, g/b = its gradient.
 * One texture read replaces up to a dozen noise functions per pixel (snow relief, rock, forest, clouds).
 */
export function noiseTexture() {
  if (cached) return cached;
  const h = new Float32Array(SIZE * SIZE);
  let seed = 9;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (const [cells, amp] of [[CELLS, 0.5], [CELLS * 2, 0.27], [CELLS * 4, 0.15], [CELLS * 8, 0.08]]) {
    const grid = Float32Array.from({ length: cells * cells }, rand);
    const step = cells / SIZE;
    for (let y = 0; y < SIZE; y++) {
      const v = y * step, j = Math.floor(v), fy = v - j, wy = fy * fy * (3 - 2 * fy);
      const r0 = j * cells, r1 = ((j + 1) % cells) * cells;
      for (let x = 0; x < SIZE; x++) {
        const u = x * step, i = Math.floor(u), fx = u - i, wx = fx * fx * (3 - 2 * fx), i1 = (i + 1) % cells;
        const a = grid[r0 + i] + (grid[r0 + i1] - grid[r0 + i]) * wx, b = grid[r1 + i] + (grid[r1 + i1] - grid[r1 + i]) * wx;
        h[y * SIZE + x] += (a + (b - a) * wy) * amp;
      }
    }
  }
  const data = new Uint8Array(SIZE * SIZE * 4);
  const perCell = SIZE / CELLS;
  const enc = (g: number) => Math.round(Math.min(1, Math.max(0, g / GRAD + 0.5)) * 255);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const k = y * SIZE + x;
      const dx = (h[y * SIZE + ((x + 1) % SIZE)] - h[y * SIZE + ((x + SIZE - 1) % SIZE)]) * 0.5 * perCell;
      const dy = (h[((y + 1) % SIZE) * SIZE + x] - h[((y + SIZE - 1) % SIZE) * SIZE + x]) * 0.5 * perCell;
      data.set([Math.round(h[k] * 255), enc(dx), enc(dy), 255], k * 4);
    }
  const t = new THREE.DataTexture(data, SIZE, SIZE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return (cached = t);
}

/** `noise(p)`: x = height 0..1 (mean 0.5), yz = gradient; p in noise cells. Needs the uniform uNoise. */
export const NOISE_GLSL = /* glsl */ `
uniform sampler2D uNoise;
vec3 noise(vec2 p) { vec3 n = texture2D(uNoise, p / ${CELLS}.0).rgb; return vec3(n.x, (n.yz - ${(128 / 255).toFixed(5)}) * ${GRAD}.0); }`;
