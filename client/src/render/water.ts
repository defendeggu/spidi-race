import * as THREE from 'three';
import { lowGraphics, shaderTime } from './quality';

/**
 * Water of the coast, the harbour, the pond and the creeks. High graphics: moving waves (bent normals,
 * the surface itself stays flat) and a reflection of the sky that grows towards the horizon.
 */
export function waterMaterial(color: string, opacity: number, wave = 1, extra: THREE.MeshPhongMaterialParameters = {}) {
  const m = new THREE.MeshPhongMaterial({ color, shininess: 110, specular: '#9fd3ff', transparent: true, opacity, ...extra });
  if (lowGraphics) return m;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shaderTime;
    shader.uniforms.uWave = { value: wave };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWater;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWater = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWater; uniform float uTime; uniform float uWave;
        vec2 ripple(vec2 p, vec2 d, float k, float v, float a) { return d * a * cos(dot(p, d) * k + uTime * v); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float wDist = length(cameraPosition - vWater);
        vec2 wp = vWater.xz / uWave;
        vec2 slope = ripple(wp, vec2(0.8, 0.6), 0.35, 1.1, 0.07) + ripple(wp, vec2(-0.5, 0.86), 0.62, 1.5, 0.06)
          + ripple(wp, vec2(0.95, -0.3), 1.3, 2.1, 0.05) + ripple(wp, vec2(0.2, 0.98), 2.3, 2.9, 0.04);
        slope *= 1.0 / (1.0 + wDist * 0.006);
        vec3 wn = normalize(vec3(-slope.x, 1.0, -slope.y));
        normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
        float fres = 0.04 + 0.7 * pow(1.0 - max(dot(wn, normalize(cameraPosition - vWater)), 0.0), 4.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.76, 0.88), fres);`);
  };
  return m;
}
