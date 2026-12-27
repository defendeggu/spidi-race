import type * as THREE from 'three';
import { Mass } from './buildingParts';
import { CHURCHYARD } from './churchyard';
import { CONTAINERS } from './containers';
import { LORRY } from './lorry';
import { SHIPS } from './ships';
import { SKATE_PARK } from './skatePark';

/** Our own ships, cemetery, skate park, lorry and containers, by model name. */
const PROPS: Record<string, (m: Mass) => void> = { ...SHIPS, ...CHURCHYARD, ...SKATE_PARK, ...LORRY, ...CONTAINERS };
export const PROP_MODELS = Object.keys(PROPS);
export const isOwnProp = (model: string) => model in PROPS;

const cache = new Map<string, THREE.BufferGeometry>();

/** Geometry in metres with `aTint` marking the faces in the colours of the instance; shared, do not change it. */
export function propGeometry(model: string) {
  let g = cache.get(model);
  if (!g) {
    const m = new Mass();
    PROPS[model](m);
    cache.set(model, (g = m.geometry(1)));
  }
  return g;
}
