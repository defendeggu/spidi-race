// Spidi Kit | snow 1.0.0 | sha256 37765dca09ae26b8a01c7b97709598083a5c4264c0f8a33ee363067b3ec149ef | copy: change it in spidi-kit, or run "kit publish" afterwards
import * as THREE from 'three';
import { NOISE_GLSL, noiseTexture } from './noiseTexture';

/** What differs from game to game. */
export interface SnowStyle {
  /** low level of detail: colours only */
  low: boolean;
  /** the scene has a map for reflections (cars, for example) that must not light the snow */
  ignoreReflections?: boolean;
}

/**
 * Snow surface (concept 9). `piste`: groomed corduroy with the lanes of the snow groomer, scraped patches;
 * needs the attributes `across` (unit vector to the right) and uv = (metres across, metres along).
 * `fresh`: wind-blown drifts beside the piste. Both glitter: single grains light up depending on where the
 * camera looks from. The relief works on the normals, so the low sun models it. Low level: colours only.
 */
export function snowMaterial(kind: 'piste' | 'fresh', { roughness, ...params }: THREE.MeshStandardMaterialParameters, { low, ignoreReflections = false }: SnowStyle) {
  // low level: without the shine, half the work per pixel
  const m = low ? new THREE.MeshLambertMaterial(params as THREE.MeshLambertMaterialParameters) : new THREE.MeshStandardMaterial({ ...params, roughness });
  const piste = kind === 'piste', relief = !low;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = { value: noiseTexture() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSnowPos;${piste ? '\nattribute vec3 across;\nvarying vec3 vAcross;\nvarying vec2 vPiste;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvSnowPos = (modelMatrix * vec4(transformed, 1.0)).xyz;${piste ? '\nvAcross = across;\nvPiste = uv;' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vSnowPos;
${piste ? 'varying vec3 vAcross;\nvarying vec2 vPiste;' : ''}
float snowHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${piste ? `
// lanes of the groomer: each pass reflects a little differently, a thin ridge between them
const float LANE = 5.2;
float lane = vPiste.x / LANE + 0.5;
float laneEdge = abs(fract(lane) - 0.5) * LANE;
float ridge = smoothstep(LANE * 0.5 - 0.22, LANE * 0.5 - 0.05, laneEdge);
float tone = mod(floor(lane), 2.0) * 0.045;
// scraped, bluish and harder patches; long along the piste
float icy = smoothstep(0.54, 0.70, noise(vec2(vPiste.x * 0.35, vPiste.y * 0.07)).x);
// loose snow lying across, passes quickly under the skis
float loose = smoothstep(0.52, 0.72, noise(vec2(vPiste.x * 0.5, vPiste.y * 0.9)).x);
float corduroy = 0.5 + 0.5 * cos(vPiste.x / 0.18 * 6.2832);
corduroy = mix(0.5, corduroy, 1.0 - smoothstep(0.3, 0.8, fwidth(vPiste.x / 0.18)));
diffuseColor.rgb *= vec3(1.0 - tone - ridge * 0.10) * mix(vec3(0.90, 0.94, 1.0), vec3(1.0), corduroy) * mix(vec3(1.0), vec3(0.80, 0.89, 0.98), icy * 0.75) * (1.0 - 0.07 * loose);` : `
float drift = noise(vSnowPos.xz * 0.11).x;
diffuseColor.rgb *= mix(vec3(0.88, 0.93, 1.0), vec3(1.0), smoothstep(0.33, 0.62, drift));`}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${piste ? '\nroughnessFactor = mix(roughnessFactor, 0.42, icy * 0.8);' : ''}`)
      .replace('#include <normal_fragment_maps>', !relief ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
{
${piste ? `
  // corduroy: grooves along the fall line, faded out before they get finer than a pixel
  const float GROOVE = 0.18;
  float x = vPiste.x / GROOVE;
  float fine = 1.0 - smoothstep(0.3, 0.8, fwidth(x));
  float slope = cos(x * 6.2832) * 0.42 * fine * (1.0 - icy * 0.7);
  slope += (fract(lane) > 0.5 ? 1.0 : -1.0) * ridge * 0.25;
  vec3 g = vAcross * slope;` : 'vec3 g = vec3(0.0);'}
  // drifts and bumps
  vec2 e = noise(vSnowPos.xz * ${piste ? '0.55' : '0.42'}).yz;
  float near = smoothstep(110.0, 15.0, length(cameraPosition - vSnowPos));
  g += vec3(e.x, 0.0, e.y) * ${piste ? '0.05' : '0.13'} * near;
  normal = normalize(normal - (viewMatrix * vec4(g, 0.0)).xyz);
}`)
      .replace('#include <lights_fragment_maps>', ignoreReflections ? '' : '#include <lights_fragment_maps>')
      .replace('#include <emissivemap_fragment>', !relief ? '#include <emissivemap_fragment>' : `#include <emissivemap_fragment>
{
  // grains of about 4 cm, few of them; each sparkles only for some viewing directions,
  // and only at a middle distance (close up a grain would be a visible square, far away noise)
  vec3 cell = floor(vSnowPos * 24.0);
  vec3 toCam = cameraPosition - vSnowPos;
  float dist = length(toCam);
  float grain = step(0.994, snowHash(cell));
  float twinkle = step(0.6, snowHash(cell + floor(toCam / dist * 16.0)));
  float sparkle = grain * twinkle * smoothstep(3.0, 7.0, dist) * smoothstep(30.0, 12.0, dist);
  totalEmissiveRadiance += vec3(0.95, 0.98, 1.0) * sparkle * min(1.0, diffuseColor.r * 1.3) * ${piste ? '0.6' : '0.9'};
}`);
  };
  m.customProgramCacheKey = () => `snow-${kind}-${relief}-${ignoreReflections}`;
  return m;
}
