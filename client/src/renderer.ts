import * as THREE from 'three';
import { RENDER_SCALE, RenderScale } from './render/renderScale';
import { lowGraphics, movingShadows, shaderTime } from './render/quality';
import { sky, type Lighting } from './render/lighting';
import { drawFixedShadow, followShadow, stopMovingShadow } from './render/shadows';

/** One WebGL renderer for the whole app (menus and races). */
export const renderer = new THREE.WebGLRenderer({ antialias: !lowGraphics, powerPreference: 'high-performance' });
const pixelRatio = lowGraphics ? (window.innerWidth >= 1400 ? 0.75 : 1) : Math.min(window.devicePixelRatio, 1.5);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.domElement.id = 'view';
document.getElementById('app')!.prepend(renderer.domElement);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
window.addEventListener('resize', resize);
resize();

export interface Viewport {
  camera: THREE.PerspectiveCamera;
  /** fractions of the canvas: x, y (from top), w, h */
  rect: [number, number, number, number];
  /** called right before this view is drawn */
  before?: () => void;
}

/**
 * Three and four views draw the whole scene three or four times per frame: there the resolution goes down
 * by itself while the frame rate is too low. One and two views always keep the full resolution.
 */
const ADAPTIVE_VIEWS = 3, ADAPTIVE_FPS = 50;
let adaptive: { scale: RenderScale; last: number } | null = null;

function adaptResolution(views: number) {
  const now = performance.now();
  if (views < ADAPTIVE_VIEWS) {
    if (adaptive && adaptive.scale.scale < 1) renderer.setPixelRatio(pixelRatio);
    adaptive = null;
    return;
  }
  adaptive ??= { scale: new RenderScale(ADAPTIVE_FPS), last: now };
  const dt = (now - adaptive.last) / 1000;
  adaptive.last = now;
  // a hidden tab or a loading pause is not a slow graphics card
  const scale = dt < 0.5 ? adaptive.scale.frame(dt) : null;
  if (scale !== null) renderer.setPixelRatio(pixelRatio * scale);
}

/** The scene's sky and ground, blurred into a map for the reflections on paint, glass and metal. */
function reflections(scene: THREE.Scene) {
  const theme = scene.userData.theme as Lighting | undefined;
  if (lowGraphics || scene.environment || !theme) return;
  const env = new THREE.Scene();
  const dome = sky(theme);
  dome.scale.setScalar(0.01);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(39, 32).rotateX(-Math.PI / 2).translate(0, -1.2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.ground).lerp(new THREE.Color('#8a8a88'), 0.75) }));
  env.add(dome, ground);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env, 0.02, 0.1, 100).texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();
  for (const m of [dome, ground]) {
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  }
}

/**
 * Safety net for weak graphics cards: when the frame rate stays below SLOW_FPS for some seconds (and with
 * three or four views the resolution is already at its lowest), the moving shadows go off until the page reloads.
 */
const SLOW_FPS = 38, SLOW_WINDOWS = 4;
/** the camera views for screenshots (ui/backdrop.ts) always show the full graphics */
const fixedQuality = /[?&](view|townview|fixedgfx)\b/.test(location.search);
const guard = { last: 0, time: 0, frames: 0, slow: 0, off: false };

function guardShadows(sun: THREE.DirectionalLight) {
  if (!movingShadows || !sun.shadow.autoUpdate || fixedQuality) return;
  if (guard.off) return stopMovingShadow(sun);
  const now = performance.now(), dt = (now - guard.last) / 1000;
  guard.last = now;
  if (dt > 0.5) return;
  guard.time += dt;
  guard.frames++;
  if (guard.time < 1) return;
  const low = guard.frames / guard.time < SLOW_FPS && (!adaptive || adaptive.scale.scale <= RENDER_SCALE.min);
  guard.slow = low ? guard.slow + 1 : 0;
  guard.time = guard.frames = 0;
  if (guard.slow >= SLOW_WINDOWS) guard.off = true;
}

export function renderViewports(scene: THREE.Scene, views: Viewport[]) {
  adaptResolution(views.length);
  // a scene may have its own tones (the ski piste)
  renderer.toneMapping = scene.userData.toneMapping ?? THREE.NeutralToneMapping;
  renderer.toneMappingExposure = scene.userData.exposure ?? 1;
  reflections(scene);
  shaderTime.value = performance.now() / 1000;
  const sun = scene.userData.sun as THREE.DirectionalLight | undefined;
  if (sun) guardShadows(sun);
  const size = renderer.getSize(new THREE.Vector2());
  if (views.length) drawFixedShadow(renderer, scene, views[0].camera);
  renderer.setScissorTest(true);
  for (const v of views) {
    const [fx, fy, fw, fh] = v.rect;
    const x = fx * size.x, w = fw * size.x, h = fh * size.y;
    const y = size.y - (fy * size.y + h);
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    const aspect = w / h;
    if (Math.abs(v.camera.aspect - aspect) > 1e-3) {
      v.camera.aspect = aspect;
      v.camera.updateProjectionMatrix();
    }
    if (sun) followShadow(sun, v.camera, views.length);
    v.before?.();
    renderer.render(scene, v.camera);
  }
  renderer.setScissorTest(false);
}

if (import.meta.env.DEV) (window as unknown as { spidiRenderer: THREE.WebGLRenderer }).spidiRenderer = renderer;
