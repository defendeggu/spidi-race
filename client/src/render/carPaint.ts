import * as THREE from 'three';
import { lowGraphics } from './quality';

/**
 * Materials of the vehicles. High graphics: physically based with the scene's sky as reflection
 * (scene.environment, made in renderer.ts); low graphics: cheap Phong materials without reflections.
 */
function finish(color: string, roughness: number, metalness: number, low: THREE.MeshPhongMaterialParameters, env = 1) {
  return lowGraphics
    ? new THREE.MeshPhongMaterial({ color, ...low })
    : new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: env, side: low.side, map: low.map, emissive: low.emissive });
}

type Extra = Pick<THREE.MeshPhongMaterialParameters, 'side' | 'map' | 'emissive'>;

/** glossy car paint; solid colours (Nardo grey, white) have no metallic flakes */
export const paintMat = (color: string, extra: Extra = {}) => finish(color, 0.3, 0.08, { shininess: 95, specular: '#cbd3da', ...extra });
export const glassMat = (color = '#16232c', extra: Extra = {}) => finish(color, 0.08, 0.35, { shininess: 150, specular: '#a9c9da', ...extra }, 1.2);
export const plasticMat = (color = '#17191b', extra: Extra = {}) => finish(color, 0.78, 0, { shininess: 20, ...extra }, 0.7);
export const rubberMat = (color = '#17181a', extra: Extra = {}) => finish(color, 0.95, 0, { shininess: 6, ...extra }, 0.5);
export const metalMat = (color = '#b4bcc2', roughness = 0.35, extra: Extra = {}) => finish(color, roughness, 0.85, { shininess: 110, ...extra });
export const lampMat = (color = '#eef3f4', extra: Extra = {}) => finish(color, 0.12, 0.3, { shininess: 150, emissive: '#3a4246', ...extra });
