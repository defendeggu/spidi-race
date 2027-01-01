import * as THREE from 'three';
import type { Track } from '@spidi/shared/ski';
import { fallDirection, mountainHeight, smooth } from './landscapeShape';
import { graphics } from './graphics';
import { NOISE_GLSL, noiseTexture } from '../../kit/noiseTexture';

/** Light and air of a clear winter day. */
export const DAY = {
  /** air at the horizon: sky, fog and valley haze share it, so nothing ends in a visible edge */
  horizon: 0xc4d9ee, middle: 0x7cafe7, zenith: 0x3f73bc, cloud: 0xf7fbff, glow: 0xffefcf,
  // the piste stays clear, summits 4 km away turn pale (haze per metre, exponential squared)
  haze: 0.00021,
  // warm low sun, blue light from the sky: shadows on the snow turn blue
  hemi: { sky: 0xb9d2f7, ground: 0x9db1cf, power: 1.5 }, sun: { color: 0xffecd2, power: 3.2, up: 0.56 },
};

/** how far the landscape reaches from the middle of the piste (m) */
const REACH = 6800;

/** Low winter sun from the side, a little ahead of the skier: every bump and groove throws a shadow. */
export function sunDirection(t: Track, height: number) {
  const f = fallDirection(t);
  const ang = 1.15;
  return new THREE.Vector3(f.x * Math.cos(ang) - f.y * Math.sin(ang), height, f.x * Math.sin(ang) + f.y * Math.cos(ang)).normalize();
}

/** Alpine sky: deep blue overhead, pale at the horizon, glow around the sun, thin high clouds. */
export function buildSky(sunDir: THREE.Vector3) {
  const color = (hex: number) => ({ value: new THREE.Color(hex) });
  const geometry = new THREE.SphereGeometry(8200, 32, 20);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: sunDir }, uNoise: { value: noiseTexture() },
      uHorizon: color(DAY.horizon), uMiddle: color(DAY.middle), uZenith: color(DAY.zenith), uCloud: color(DAY.cloud), uGlow: color(DAY.glow),
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        // the dome moves with the camera
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        // Spidi Race: the cameras see less far than the dome is wide
        gl_Position.z = gl_Position.w * 0.99999;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uSun, uHorizon, uMiddle, uZenith, uCloud, uGlow;
      ${NOISE_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(uHorizon, uMiddle, smoothstep(0.0, 0.34, h));
        col = mix(col, uZenith, smoothstep(0.25, 0.95, h));
        // cirrus, stretched by the wind, thinning out towards the horizon
        vec2 q = d.xz / (h + 0.18);
        float c = noise(vec2(q.x * 0.9 + q.y * 0.35, q.y * 2.3 - q.x * 0.5) + noise(q * 1.3).x * 0.8).x;
        col = mix(col, uCloud, smoothstep(0.50, 0.82, c) * 0.62 * smoothstep(0.03, 0.22, h));
        float s = max(dot(d, uSun), 0.0);
        col += uGlow * (pow(s, 9.0) * 0.14 + pow(s, 120.0) * 0.35 + smoothstep(0.9994, 0.9998, s) * 3.0);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  // after everything solid: only the pixels nothing else covers
  mesh.renderOrder = 3;
  return { mesh, geometry, material };
}

/**
 * Mountain panorama as real terrain (concept 9): joins the edge of the modelled ground (`rect`), sinks into
 * valleys and rises to snowy summits. Same light and same fog as the piste; rock on steep faces, forest
 * below the tree line and haze in the valleys are added in the shader.
 */
export function buildMountains(t: Track, seed: number, rect: { x0: number; x1: number; z0: number; z1: number }) {
  const { height, floor } = mountainHeight(t, seed + 99);
  const cx = (rect.x0 + rect.x1) / 2, cz = (rect.z0 + rect.z1) / 2;
  const hx = (rect.x1 - rect.x0) / 2, hz = (rect.z1 - rect.z0) / 2;
  const cols = graphics === 'low' ? 160 : graphics === 'medium' ? 280 : 400;
  const rings = graphics === 'low' ? 36 : graphics === 'medium' ? 60 : 84;
  // the corners of the rectangle need their own columns, otherwise the ring would cut them off
  const corner = Math.atan2(hx, hz);
  const angles = [...Array.from({ length: cols }, (_, i) => (i / cols) * Math.PI * 2), corner, Math.PI - corner, Math.PI + corner, 2 * Math.PI - corner].sort((a, b) => a - b);
  const n = angles.length;
  const pos = new Float32Array(n * (rings + 1) * 3), away = new Float32Array(n * (rings + 1));
  angles.forEach((a, i) => {
    const dx = Math.sin(a), dz = Math.cos(a);
    const r0 = Math.min(hx / Math.max(1e-9, Math.abs(dx)), hz / Math.max(1e-9, Math.abs(dz)));
    const edge = t.heightAt(cx + dx * r0, cz + dz * r0).y - 0.6;
    for (let r = 0; r <= rings; r++) {
      const d = (REACH - r0) * (r / rings) ** 1.7;
      const x = cx + dx * (r0 + d), z = cz + dz * (r0 + d);
      const k = r * n + i;
      const join = smooth(d / 650);
      pos.set([x, edge + (height(x, z, d) - edge) * join, z], k * 3);
      away[k] = d;
    }
  });
  const idx: number[] = [];
  for (let r = 0; r < rings; r++)
    for (let i = 0; i < n; i++) {
      const a = r * n + i, b = r * n + ((i + 1) % n), c = a + n, d = b + n;
      idx.push(a, c, b, b, c, d);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('away', new THREE.BufferAttribute(away, 1));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();

  const material = graphics === 'low' ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const detail = graphics !== 'low';
  material.onBeforeCompile = (s) => {
    s.uniforms.uFloor = { value: floor };
    s.uniforms.uNoise = { value: noiseTexture() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float away;\nvarying float vAway;\nvarying vec3 vWorld;\nvarying vec3 vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAway = away;\nvWorld = position;\nvUp = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vAway;
varying vec3 vWorld;
varying vec3 vUp;
uniform float uFloor;
${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float mSteep = 1.0 - normalize(vUp).y;
float mN = noise(vWorld.xz * 0.011 + vWorld.y * 0.006).x;
float mJoin = smoothstep(120.0, 600.0, vAway);
float mRock = smoothstep(0.30, 0.44, mSteep + (mN - 0.5) * 0.5) * mJoin;
float mAlt = vWorld.y - uFloor;
float mTrees = noise(vWorld.xz * 0.045 + 5.0).x;
float mWood = smoothstep(430.0, 300.0, mAlt + (mN - 0.5) * 380.0) * smoothstep(0.42, 0.3, mSteep) * smoothstep(0.44, 0.50, noise(vWorld.xz * 0.0052 + 11.0).x) * smoothstep(0.36, 0.5, mTrees) * mJoin;
vec3 mRockCol = mix(vec3(0.115, 0.125, 0.155), vec3(0.30, 0.30, 0.32), noise(vec2(vWorld.x + vWorld.z, vWorld.y * 3.0) * 0.012).x);
diffuseColor.rgb = mix(vec3(0.90, 0.94, 1.0), mRockCol, mRock * 0.92);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.020, 0.048, 0.050), mWood * 0.9);
diffuseColor.rgb *= diffuse;`)
      .replace('#include <normal_fragment_maps>', detail ? `#include <normal_fragment_maps>
{
  // relief finer than the mesh: gullies and rock bands
  vec2 e = noise(vWorld.xz * 0.0085).yz;
  vec3 g = vec3(e.x, 0.0, e.y) * (0.25 + 0.35 * mRock) * mJoin;
  normal = normalize(normal - (viewMatrix * vec4(g, 0.0)).xyz);
}` : '#include <normal_fragment_maps>')
      // Spidi Race: no light from the reflection map of the cars
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <fog_fragment>', `#include <fog_fragment>
// haze lies in the valleys
float mMist = exp(-max(mAlt - 40.0, 0.0) / 190.0) * smoothstep(500.0, 2600.0, vAway) * 0.85;
gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mMist);`);
  };
  material.customProgramCacheKey = () => `mountains-${detail}`;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return { mesh, geometry, material };
}
