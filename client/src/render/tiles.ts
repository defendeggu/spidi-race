import type { Matrix4 } from 'three';
import { lowGraphics, movingShadows } from './quality';

/** Edge length of a tile (m; larger in low graphics, where draw calls cost more than triangles) and the number of instances below which splitting does not pay off. */
const TILE = !lowGraphics ? 260 : movingShadows ? 380 : 520, MIN_ITEMS = 24;

/**
 * Splits the instances of a model by place, so that views (and the shadow box) can skip the tiles they
 * do not see. One mesh for the whole track would always be drawn completely.
 */
export function tiles<T>(items: T[], matrixOf: (item: T) => Matrix4): T[][] {
  if (items.length < MIN_ITEMS) return [items];
  const map = new Map<string, T[]>();
  for (const it of items) {
    const e = matrixOf(it).elements;
    const key = `${Math.floor(e[12] / TILE)},${Math.floor(e[14] / TILE)}`;
    const list = map.get(key);
    if (list) list.push(it);
    else map.set(key, [it]);
  }
  return [...map.values()];
}
