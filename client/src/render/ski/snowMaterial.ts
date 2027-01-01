import type { MeshStandardMaterialParameters } from 'three';
import { snowMaterial as kitSnow } from '../../kit/snowMaterial';
import { graphics } from './graphics';

/** The snow of the Spidi Kit at the graphics level of this game; the map for the reflections on the cars does not light it. */
export const snowMaterial = (kind: 'piste' | 'fresh', params: MeshStandardMaterialParameters) => kitSnow(kind, params, { low: graphics === 'low', ignoreReflections: true });
