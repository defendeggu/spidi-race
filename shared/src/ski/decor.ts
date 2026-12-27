import type { Track } from './track';
import { TERRAIN } from './track';
import { rng, valueNoise2 } from './noise';

export interface DecorItem {
  kind: 'tree' | 'rock';
  x: number;
  y: number;
  z: number;
  /** size factor */
  scale: number;
  /** rotation about the vertical axis (radians) */
  rot: number;
}

/** Trees and rocks keep at least this distance beyond the safety nets. */
const CLEARANCE = 3;
/** no trees this close to a bridge or an underpass, along the piste */
const LANDMARK_ROOM = 8;
/** furthest lateral distance of decoration beyond the piste edge */
const REACH = 110;

/**
 * Deterministic placement of trees and rocks beside the piste.
 */
export function placeDecor(track: Track): DecorItem[] {
  const { forest, rocks } = track.def.decor;
  const rand = rng(track.def.seed * 7919 + 13);
  const out: DecorItem[] = [];
  const step = 3;
  for (let s = 0; s <= track.length; s += step) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const r = rand(), r2 = rand(), r3 = rand(), r4 = rand();
        const kind: DecorItem['kind'] = r4 < rocks * 0.18 ? 'rock' : 'tree';
        const density = kind === 'rock' ? 1 : forest;
        // more trees close to the piste, thinning out further away
        const e = TERRAIN.netGap + CLEARANCE + Math.pow(r, 1.6) * REACH;
        const half = track.widthAt(s) / 2;
        const p = track.pointAt(s + (r2 - 0.5) * step, side * (half + e));
        // clearings: forest noise
        const cluster = 0.5 + 0.5 * valueNoise2(track.def.seed + 7, p.x * 1.7, p.z * 1.7);
        const share = 0.25 + 0.95 * cluster;
        if (r3 > density * share) continue;
        // keep away from other parts of the piste (curves, hairpins)
        const loc = track.locate(p.x, p.z);
        if (track.atLandmark(loc.s, LANDMARK_ROOM)) continue;
        if (Math.abs(loc.d) < track.widthAt(loc.s) / 2 + TERRAIN.netGap + CLEARANCE && loc.beyond === 0) continue;
        const scale = kind === 'tree' ? 0.75 + rand() * 0.7 : 0.6 + rand() * 1.4;
        out.push({ kind, x: p.x, y: track.heightAt(p.x, p.z, loc.i).y, z: p.z, scale, rot: rand() * Math.PI * 2 });
      }
    }
  }
  return out;
}
