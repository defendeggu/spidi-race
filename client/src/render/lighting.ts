import * as THREE from 'three';
import type { TrackTheme } from '@spidi/shared';
import { lowGraphics, shaderTime } from './quality';
import { sunShadow } from './shadows';

export interface Lighting {
  skyTop: string;
  horizon: string;
  fog: string;
  sun: string;
  ground: string;
  fogFar: number;
  /** direction towards the sun: compass (rad) and elevation (degrees) */
  sunAt: [number, number];
  sunPower: number;
  skyPower: number;
  /** cloud cover 0..1; 0 = no sun disc either (indoors) */
  clouds: number;
}

export const THEMES: Record<TrackTheme, Lighting> = {
  alpine: { skyTop: '#2f74cf', horizon: '#d3e6f5', fog: '#cbdfee', sun: '#fff0d2', ground: '#6d8a55', fogFar: 1500, sunAt: [-2.2, 47], sunPower: 3.8, skyPower: 1.52, clouds: 0.5 },
  coast: { skyTop: '#2386dc', horizon: '#f4ead6', fog: '#ece7da', sun: '#ffedc8', ground: '#97a262', fogFar: 1700, sunAt: [-2.4, 44], sunPower: 3.9, skyPower: 1.52, clouds: 0.35 },
  city: { skyTop: '#4a7cc0', horizon: '#f6dcc0', fog: '#e2d3c2', sun: '#ffdfb0', ground: '#8a857c', fogFar: 1300, sunAt: [-2.2, 42], sunPower: 3.7, skyPower: 1.60, clouds: 0.45 },
  speedway: { skyTop: '#2278dc', horizon: '#e0edf8', fog: '#d8e7f3', sun: '#fff4da', ground: '#7ea058', fogFar: 2600, sunAt: [-2.2, 52], sunPower: 3.8, skyPower: 1.52, clouds: 0.4 },
  desert: { skyTop: '#3280d6', horizon: '#f7ddb4', fog: '#eed2ab', sun: '#ffeccb', ground: '#c47a50', fogFar: 1400, sunAt: [-2.0, 50], sunPower: 3.8, skyPower: 1.36, clouds: 0.18 },
  forest: { skyTop: '#4a86c8', horizon: '#d3e4cd', fog: '#bfd2b8', sun: '#fff0d0', ground: '#64804c', fogFar: 850, sunAt: [-2.2, 50], sunPower: 3.8, skyPower: 1.52, clouds: 0.45 },
  table: { skyTop: '#e9dcc8', horizon: '#f5ead8', fog: '#efe3cf', sun: '#fff1d8', ground: '#b98d62', fogFar: 1100, sunAt: [-2.2, 55], sunPower: 3.0, skyPower: 1.44, clouds: 0 },
  snow: { skyTop: '#1f63c0', horizon: '#dbe9f6', fog: '#d3e3f2', sun: '#fff3dc', ground: '#c9c6c0', fogFar: 4200, sunAt: [-0.9, 38], sunPower: 3.1, skyPower: 1.3, clouds: 0.3 },
  airport: { skyTop: '#3a80d2', horizon: '#e2edf5', fog: '#dae7ef', sun: '#fff4dc', ground: '#a9ac9c', fogFar: 2600, sunAt: [-2.2, 46], sunPower: 3.7, skyPower: 1.52, clouds: 0.5 },
};

function sunDirection([compass, elevation]: [number, number]) {
  const e = (elevation * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(compass) * Math.cos(e), Math.sin(e), Math.cos(compass) * Math.cos(e));
}

/** Sky dome: gradient, and in high graphics the sun with its glow and drifting clouds. */
export function sky(theme: Lighting) {
  const rich = !lowGraphics && theme.clouds > 0;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    defines: rich ? { RICH: 1 } : {},
    uniforms: {
      top: { value: new THREE.Color(theme.skyTop) }, horizon: { value: new THREE.Color(theme.horizon) },
      sunColor: { value: new THREE.Color(theme.sun) }, sunDir: { value: sunDirection(theme.sunAt) },
      cover: { value: theme.clouds }, time: shaderTime,
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunColor; uniform vec3 sunDir; uniform float cover; uniform float time;
      varying vec3 vDir;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(horizon, top, pow(h, 0.55));
        #ifdef RICH
          float s = max(dot(d, sunDir), 0.0);
          c += sunColor * (0.16 * pow(s, 8.0) + 0.35 * pow(s, 90.0));
          if (d.y > 0.015) {
            vec2 p = d.xz / (d.y + 0.12) * 1.5 + time * 0.006;
            float n = fbm(p), edge = 0.68 - cover * 0.36;
            float a = smoothstep(edge, edge + 0.2, n);
            float lit = smoothstep(-0.12, 0.16, n - fbm(p + sunDir.xz * 0.22));
            vec3 cloud = mix(mix(top, vec3(0.78), 0.72), vec3(1.0), 0.35 + 0.65 * lit);
            c = mix(c, cloud, a * 0.88 * smoothstep(0.015, 0.16, d.y));
          }
          c = mix(c, vec3(1.0, 0.98, 0.92), smoothstep(0.9993, 0.9997, s));
        #endif
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), mat);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

/** Sky, fog, daylight and sun of a scene; `scene.userData.sun` is the light whose shadows follow the views. */
export function addLighting(scene: THREE.Scene, theme: Lighting, fogNear: number) {
  scene.background = new THREE.Color(theme.horizon);
  scene.fog = new THREE.Fog(theme.fog, fogNear, theme.fogFar);
  const dome = sky(theme);
  scene.add(dome);
  scene.add(new THREE.HemisphereLight('#f0f5ff', new THREE.Color(theme.ground).lerp(new THREE.Color('#8a8a88'), 0.4), theme.skyPower));
  const sun = new THREE.DirectionalLight(theme.sun, theme.sunPower);
  sun.userData.dir = sunDirection(theme.sunAt);
  sun.position.copy(sun.userData.dir).multiplyScalar(500);
  sunShadow(sun);
  scene.add(sun, sun.target);
  scene.userData.sun = sun;
  scene.userData.theme = theme;
  return { sun, dome };
}
