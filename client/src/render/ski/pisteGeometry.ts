import * as THREE from 'three';
import { TRACK_DS, type Track } from '@spidi/shared/ski';

/** the mesh lies this much above the simulated surface, clear of the ground beside it (m) */
export const PISTE_LIFT = 0.01;

/** Triangles of a grid of points with `cols` + 1 per row: across to the right, rows downhill. Front side up. */
function gridIndex(rows: number, cols: number) {
  const idx: number[] = [];
  for (let r = 0; r < rows - 1; r++)
    for (let k = 0; k < cols; k++) {
      const a = r * (cols + 1) + k, b = a + 1, c = a + cols + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  return idx;
}

/**
 * The groomed piste as a mesh. uv = metres across and along (for the grooves, see snowMaterial.ts),
 * `across` = unit vector to the right.
 */
export function pisteGeometry(t: Track) {
  // rows every 2 m, every sample on a kicker so the lip stays sharp
  const ds = 2, cols = 10;
  const rowS: number[] = [];
  // no row right before the last one: triangles without area
  for (let s = 0; s < t.length - TRACK_DS; s += ds) rowS.push(s);
  for (const j of t.jumps) for (let s = Math.ceil(j.start); s <= j.end + TRACK_DS; s += TRACK_DS) rowS.push(s);
  rowS.push(t.length);
  const sorted = [...new Set(rowS.map((s) => Math.round(s * 1000) / 1000))].sort((a, b) => a - b);
  const pos: number[] = [], uv: number[] = [], across: number[] = [];
  const right = new THREE.Vector3();
  for (const s of sorted) {
    const w = t.widthAt(s);
    const l = t.pointAt(s, -1), q = t.pointAt(s, 1);
    right.set(q.x - l.x, q.y - l.y, q.z - l.z).normalize();
    for (let k = 0; k <= cols; k++) {
      const d = (k / cols - 0.5) * w;
      const p = t.pointAt(s, d);
      pos.push(p.x, p.y + PISTE_LIFT, p.z);
      uv.push(d, s);
      across.push(right.x, right.y, right.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('across', new THREE.Float32BufferAttribute(across, 3));
  g.setIndex(gridIndex(sorted.length, cols));
  g.computeVertexNormals();
  return g;
}

/** A strip of dye from s to s + len: across the whole piste. */
export function crossStrip(t: Track, s: number, len: number) {
  const cols = 10;
  const pos: number[] = [];
  for (const ds of [0, len])
    for (let k = 0; k <= cols; k++) {
      const p = t.pointAt(s + ds, (k / cols - 0.5) * t.widthAt(s));
      pos.push(p.x, p.y + 0.05, p.z);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(gridIndex(2, cols));
  return g;
}
