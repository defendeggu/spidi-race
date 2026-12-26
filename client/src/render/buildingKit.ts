import * as THREE from 'three';
import { tiles } from './tiles';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildingPlan, type Building } from '@spidi/shared';
import { getModel, getTexture } from './assets';
import { ownBuilding, ownMaterial } from './ownBuildings';

/**
 * Buildings for the practice town: our own models (ownBuildings) and Kenney's industrial halls, drawn as
 * instanced meshes whose wall and roof colours are chosen per instance. A shader swaps the colours
 * of the wall / roof cells of the kit's palette texture, keeping the shading of each cell.
 */

type Kit = 'industrial' | 'other';

export function kitOf(model: string): Kit {
  if (model.startsWith('ind-')) return 'industrial';
  return 'other';
}

// ------------------------------------------------------------------ colours

const WALLS = ['#f3e2c0', '#f0b88a', '#b8d0e8', '#d9896a', '#bcd0a8', '#f2d77a', '#f4f4f0', '#e8b8c0'];
const ROOFS = ['#a8452f', '#4f5866', '#3f7a4a', '#7a5236', '#3d6a9a', '#8a3a3a', '#5e5e5e', '#b0703a'];
/** our own houses: tiles, slate and a few painted roofs (also the colour of the shutters and awnings) */
const HOUSE_ROOFS = ['#a5503a', '#565d68', '#7d4a34', '#4e6a58', '#8e3f36', '#5b5753', '#b0694a', '#48607c'];
/** towers: stone and glass tones instead of pastels */
const TOWER_WALLS = ['#d8dde4', '#c9b8a0', '#a8b8c8', '#e0d0c0', '#b0c4b8', '#c8c8d8', '#e8e2d8', '#9fb0c0'];
const BRICK_WALLS = ['#a65a45', '#b87058', '#8f4f3e', '#c08a68', '#9a6a55', '#b9a48a', '#7f4a3c', '#a8765a'];
const INDUSTRY_WALLS = ['#c8c0b0', '#b8a890', '#a8b0b8', '#d0c8b8', '#b0b8a0', '#c09078', '#d8d8d8', '#a0a8b0'];

const CONTAINER_COLORS = ['#b8342c', '#2f5f9e', '#3f7f4a', '#d8862a', '#8a8f96', '#e8e4dc', '#c8a020', '#6a3f8a'];
const CAB_COLORS = ['#e83a2a', '#f2f2f2', '#2a6ad8', '#f0b020', '#3aa04a', '#202428', '#d84a9a', '#e86a20'];

/** Wall and roof colour of a building (linear colours for the shader). */
export function variantColors(b: Building) {
  const v = b.variant;
  // shipping containers and lorries: typical container colours, cabs in bright colours
  if (b.model === 'container' || b.model === 'semi-truck') {
    return { wall: new THREE.Color(CONTAINER_COLORS[v % CONTAINER_COLORS.length]), roof: new THREE.Color(CAB_COLORS[(v * 3 + 1) % CAB_COLORS.length]) };
  }
  // the church is light stone with a slate roof
  if (b.model.startsWith('tpl-church')) return { wall: new THREE.Color('#e8e2d4'), roof: new THREE.Color('#4f5866') };
  const kit = kitOf(b.model);
  const tower = /^(building-skyscraper|skyline|office)/.test(b.model) || /^building-[lmn]$/.test(b.model);
  const walls = b.model.startsWith('tpl-retro') ? BRICK_WALLS : tower ? TOWER_WALLS : kit === 'industrial' ? INDUSTRY_WALLS : WALLS;
  const roofs = buildingPlan(b.model) ? HOUSE_ROOFS : ROOFS;
  return { wall: new THREE.Color(walls[v % walls.length]), roof: new THREE.Color(roofs[(v * 3 + 1) % roofs.length]) };
}

// ------------------------------------------------------------------ palette mask per kit

const COLS = 16, ROWS = 4;

interface KitPalette {
  map: THREE.Texture;
  mask: THREE.DataTexture;
  material: THREE.MeshLambertMaterial;
}

const palettes = new Map<Kit, KitPalette | null>();

function srgbToLinear(c: number) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/**
 * Find the palette cells used for walls (light, unsaturated, on vertical faces) and roofs (coloured,
 * on upward faces) in the kit's models, and build the mask texture: R = wall, G = roof, B = reference brightness.
 */
function kitPalette(kit: Kit, sample: string[]): KitPalette | null {
  if (palettes.has(kit)) return palettes.get(kit)!;
  let map: THREE.Texture | null = null;
  const vert = new Float64Array(COLS * ROWS), up = new Float64Array(COLS * ROWS);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const name of sample) {
    const model = getModel(name);
    if (!model) continue;
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mat = o.material as THREE.MeshStandardMaterial;
      if (!mat.map) return;
      map ??= mat.map;
      const g = o.geometry, pos = g.attributes.position, uv = g.attributes.uv;
      if (!uv) return;
      const idx = g.index;
      const count = idx ? idx.count : pos.count;
      for (let t = 0; t < count; t += 3) {
        const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
        a.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld);
        b.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld);
        c.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
        n.crossVectors(b.clone().sub(a), c.clone().sub(a));
        const area = n.length();
        if (area < 1e-9) continue;
        n.divideScalar(area);
        const u = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3, v = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
        const cell = Math.min(ROWS - 1, Math.max(0, Math.floor(v * ROWS))) * COLS + Math.min(COLS - 1, Math.max(0, Math.floor(u * COLS)));
        if (Math.abs(n.y) < 0.3) vert[cell] += area;
        else if (n.y > 0.5) up[cell] += area;
      }
    });
  }
  const img = (map as THREE.Texture | null)?.image as HTMLImageElement | ImageBitmap | undefined;
  if (!map || !img) {
    palettes.set(kit, null);
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const g2 = canvas.getContext('2d')!;
  g2.drawImage(img as CanvasImageSource, 0, 0);
  const px = g2.getImageData(0, 0, canvas.width, canvas.height);
  const cellRgb = (k: number) => {
    const x = Math.floor(((k % COLS) + 0.5) * (canvas.width / COLS)), y = Math.floor((Math.floor(k / COLS) + 0.5) * (canvas.height / ROWS));
    const i = (y * canvas.width + x) * 4;
    return [px.data[i] / 255, px.data[i + 1] / 255, px.data[i + 2] / 255];
  };
  const hsl = (k: number) => {
    const [r, gg, bb] = cellRgb(k);
    const o = { h: 0, s: 0, l: 0 };
    new THREE.Color().setRGB(r, gg, bb, THREE.SRGBColorSpace).getHSL(o, THREE.SRGBColorSpace);
    return o;
  };
  const maxVert = Math.max(...vert), maxUp = Math.max(...up);
  const data = new Uint8Array(COLS * ROWS * 4);
  for (let k = 0; k < COLS * ROWS; k++) {
    const h = hsl(k);
    const wall = vert[k] > maxVert * 0.12 && h.s < 0.3 && h.l > 0.55;
    const roof = !wall && up[k] > maxUp * 0.12 && h.s > 0.22;
    const [r, gg, bb] = cellRgb(k);
    const lum = 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(gg) + 0.0722 * srgbToLinear(bb);
    data.set([wall ? 255 : 0, roof ? 255 : 0, Math.round(Math.min(1, lum) * 255), 255], k * 4);
  }
  const mask = new THREE.DataTexture(data, COLS, ROWS, THREE.RGBAFormat);
  mask.magFilter = mask.minFilter = THREE.NearestFilter;
  mask.needsUpdate = true;
  const material = recolorMaterial(map, mask);
  const pal: KitPalette = { map, mask, material };
  palettes.set(kit, pal);
  return pal;
}

/** Lambert material that replaces the wall / roof palette cells with per-instance colours. */
function recolorMaterial(map: THREE.Texture, mask: THREE.DataTexture) {
  // double sided: the procedural roofs and gables do not care about winding
  const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.paletteMask = { value: mask };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 iWall;\nattribute vec3 iRoof;\nvarying vec3 vWall;\nvarying vec3 vRoof;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = iWall;\nvRoof = iRoof;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D paletteMask;\nvarying vec3 vWall;\nvarying vec3 vRoof;')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          vec4 pm = texture2D( paletteMask, vMapUv );
          float lum = dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
          float f = clamp( lum / max( 0.02, pm.b ), 0.0, 1.5 );
          vec3 col = sampledDiffuseColor.rgb;
          col = mix( col, vWall * f, step( 0.5, pm.r ) );
          col = mix( col, vRoof * f, step( 0.5, pm.g ) );
          diffuseColor *= vec4( col, sampledDiffuseColor.a );
        #endif`,
      );
  };
  m.customProgramCacheKey = () => 'palette-recolor';
  return m;
}

// ------------------------------------------------------------------ parts of a building

interface Part {
  geometry: THREE.BufferGeometry;
  /** source material (decides how the part is drawn) */
  material: THREE.Material;
  /** colour of the instance that tints the part */
  tint?: 'wall' | 'roof' | 'accent';
}

const plainCache = new Map<THREE.Material, THREE.MeshLambertMaterial>();
function plainLambert(m: THREE.Material) {
  let l = plainCache.get(m);
  if (!l) {
    const s = m as THREE.MeshStandardMaterial;
    // alpha-blended kit textures (e.g. window frames) are cut out instead: no sorting artefacts between buildings
    const cutout = s.transparent && s.opacity >= 1;
    l = new THREE.MeshLambertMaterial({
      color: s.color, map: s.map ?? null, transparent: s.transparent && !cutout, opacity: s.opacity,
      alphaTest: cutout ? 0.5 : s.alphaTest, side: s.side,
    });
    plainCache.set(m, l);
  }
  return l;
}

/** All meshes of a Kenney model, transformed into one geometry per material, centred on its footprint. */
function modelParts(name: string, place = new THREE.Matrix4(), centre = true): Part[] {
  const model = getModel(name);
  if (!model) return [];
  model.updateMatrixWorld(true);
  const shift = new THREE.Matrix4();
  if (centre) {
    const box = new THREE.Box3().setFromObject(model);
    shift.makeTranslation(-(box.min.x + box.max.x) / 2, 0, -(box.min.z + box.max.z) / 2);
  }
  const parts: Part[] = [];
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(place, shift).multiply(o.matrixWorld));
    parts.push({ geometry: g, material: o.material as THREE.Material });
  });
  return parts;
}

/** Merge parts that share a material. */
function mergeParts(parts: Part[]): Part[] {
  const by = new Map<THREE.Material, Part[]>();
  for (const p of parts) {
    const k = by.get(p.material) ?? [];
    k.push(p);
    by.set(p.material, k);
  }
  const out: Part[] = [];
  for (const [material, list] of by) {
    const geos = list.map((p) => {
      const g = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry;
      for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      return g;
    });
    out.push({ geometry: mergeGeometries(geos)!, material, tint: list[0].tint });
  }
  return out;
}

const templateCache = new Map<string, Part[]>();

/** Corrugated steel for containers (the instance colour tints it). */
let ribTex: THREE.Texture | null = null;
function containerMaterial() {
  if (!ribTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 16;
    const g = c.getContext('2d')!;
    for (let x = 0; x < 256; x += 8) {
      g.fillStyle = '#f0f0f0';
      g.fillRect(x, 0, 5, 16);
      g.fillStyle = '#b8b8b8';
      g.fillRect(x + 5, 0, 3, 16);
    }
    ribTex = new THREE.CanvasTexture(c);
    ribTex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.MeshLambertMaterial({ map: ribTex });
  m.userData.keep = true;
  return m;
}
let containerMat: THREE.Material | null = null;

/** Shipping container of unit size (scaled per instance to 2.44 × 2.59 × 12.19 or 6.06 m). */
function containerUnit(): Part[] {
  containerMat ??= containerMaterial();
  return [
    { geometry: new THREE.BoxGeometry(1, 0.96, 1).translate(0, 0.5, 0), material: containerMat, tint: 'wall' },
    // dark corner posts and rails
    { geometry: new THREE.BoxGeometry(1.01, 0.05, 1.01).translate(0, 0.025, 0), material: mats().metal },
    { geometry: new THREE.BoxGeometry(1.01, 0.05, 1.01).translate(0, 0.975, 0), material: mats().metal },
  ];
}

/** Articulated lorry 2.55 × 4 × 16.5 m with a 40 ft container on the trailer, cab at +z. */
function semiTruck(): Part[] {
  containerMat ??= containerMaterial();
  const m = mats();
  const wheels: THREE.BufferGeometry[] = [];
  for (const z of [6.3, 3.6, -4.6, -5.9]) {
    for (const x of [-1.05, 1.05]) wheels.push(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 12).rotateZ(Math.PI / 2).translate(x, 0.5, z));
  }
  return [
    { geometry: new THREE.BoxGeometry(2.5, 2.6, 2.3).translate(0, 2.05, 6.95), material: m.cab, tint: 'accent' },
    { geometry: new THREE.BoxGeometry(2.3, 1.1, 0.1).translate(0, 2.6, 8.12), material: m.glass },
    { geometry: new THREE.BoxGeometry(2.3, 0.35, 15.6).translate(0, 0.95, 0.2), material: m.chassis },
    { geometry: mergeGeometries(wheels)!, material: m.tyre },
    { geometry: new THREE.BoxGeometry(2.44, 2.59, 12.19).translate(0, 1.2 + 1.3, -1.6), material: containerMat, tint: 'wall' },
  ];
}

/** Tunnel portal: a stone block (unit size, scaled per instance) – the dark opening is drawn by the town. */
function portalUnit(): Part[] {
  return [{ geometry: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), material: mats().stone }];
}

// ------------------------------------------------------------------ procedural specials

function signTexture(text: string, bg = '#c8202a', fg = '#ffd200') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 128);
  g.fillStyle = fg;
  g.font = 'italic 900 86px "Arial Black", Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 512, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let specialMats: Record<string, THREE.Material> | null = null;
function mats() {
  if (specialMats) return specialMats;
  const concrete = getTexture('concrete');
  let wallMap: THREE.Texture | null = null;
  if (concrete) {
    wallMap = concrete.clone();
    wallMap.needsUpdate = true;
    wallMap.repeat.set(8, 2);
  }
  specialMats = {
    wall: new THREE.MeshLambertMaterial({ color: '#ece6da', map: wallMap }),
    glass: new THREE.MeshPhongMaterial({ color: '#2c4a63', shininess: 90, specular: '#9fc4e0' }),
    red: new THREE.MeshLambertMaterial({ color: '#c8202a' }),
    sign: new THREE.MeshBasicMaterial({ map: signTexture('SPIDI MARKT') }),
    metal: new THREE.MeshLambertMaterial({ color: '#8a9096' }),
    green: new THREE.MeshLambertMaterial({ color: '#3f8a3a' }),
    fence: new THREE.MeshLambertMaterial({ color: '#6f767c', transparent: true, opacity: 0.85 }),
    gold: new THREE.MeshLambertMaterial({ color: '#d8b040', emissive: '#3a2a00' }),
    stone: new THREE.MeshLambertMaterial({ color: '#8f8a80', map: wallMap }),
    cab: new THREE.MeshLambertMaterial({ color: '#ffffff' }),
    chassis: new THREE.MeshLambertMaterial({ color: '#2a2c30' }),
    tyre: new THREE.MeshLambertMaterial({ color: '#1a1a1a' }),
  };
  for (const m of Object.values(specialMats)) m.userData.keep = true;
  return specialMats;
}

/** Supermarket hall 48 × 30 × 8 m, entrance on the +z side. */
function supermarket(): Part[] {
  const m = mats();
  const W = 48, D = 30, H = 8;
  return [
    { geometry: new THREE.BoxGeometry(W, H, D).translate(0, H / 2, 0), material: m.wall },
    { geometry: new THREE.BoxGeometry(W + 0.4, 0.7, D + 0.4).translate(0, H + 0.1, 0), material: m.red },
    { geometry: new THREE.BoxGeometry(36, 4.2, 0.3).translate(0, 2.4, D / 2 + 0.05), material: m.glass },
    { geometry: new THREE.BoxGeometry(14, 0.5, 5).translate(0, 4.7, D / 2 + 2.5), material: m.red },
    {
      geometry: mergeGeometries([
        new THREE.BoxGeometry(0.3, 4.6, 0.3).translate(-6.5, 2.3, D / 2 + 4.7),
        new THREE.BoxGeometry(0.3, 4.6, 0.3).translate(6.5, 2.3, D / 2 + 4.7),
      ])!,
      material: m.metal,
    },
    { geometry: new THREE.PlaneGeometry(24, 3).translate(0, 6.5, D / 2 + 0.2), material: m.sign },
    // a second sign on the roof edge facing the back
    { geometry: new THREE.PlaneGeometry(16, 2).rotateY(Math.PI).translate(0, 6.6, -D / 2 - 0.2), material: m.sign },
  ];
}

/** Fire station 30 × 16 × 8 m: red hall with three white-framed doors on the +z side, a hose tower, sign. */
function fireStation(): Part[] {
  const m = mats();
  const W = 30, D = 16, H = 8;
  const brick = new THREE.MeshLambertMaterial({ color: '#b5402e' });
  const door = new THREE.MeshLambertMaterial({ color: '#d8dde2' });
  const sign = new THREE.MeshBasicMaterial({ map: signTexture('FEUERWEHR', '#c8202a', '#ffffff') });
  // own colours: not tinted by the town's wall / roof palettes
  for (const x of [brick, door, sign]) x.userData.keep = true;
  const doors: THREE.BufferGeometry[] = [], frames: THREE.BufferGeometry[] = [];
  for (const x of [-9, 0, 9]) {
    doors.push(new THREE.BoxGeometry(6.4, 5.2, 0.2).translate(x, 2.6, D / 2 + 0.05));
    // horizontal panel lines on the roller doors
    for (let y = 0.8; y < 5.2; y += 0.9) frames.push(new THREE.BoxGeometry(6.4, 0.08, 0.1).translate(x, y, D / 2 + 0.2));
    frames.push(new THREE.BoxGeometry(7, 0.4, 0.3).translate(x, 5.4, D / 2 + 0.1));
  }
  return [
    { geometry: new THREE.BoxGeometry(W, H, D).translate(0, H / 2, 0), material: brick },
    { geometry: new THREE.BoxGeometry(W + 0.4, 0.6, D + 0.4).translate(0, H + 0.1, 0), material: m.metal },
    { geometry: mergeGeometries(doors)!, material: door },
    { geometry: mergeGeometries(frames)!, material: m.metal },
    // hose drying tower at the back corner with a lookout window
    { geometry: new THREE.BoxGeometry(4.5, 15, 4.5).translate(W / 2 - 3, 7.5, -D / 2 + 3), material: brick },
    { geometry: new THREE.BoxGeometry(5, 0.6, 5).translate(W / 2 - 3, 15.2, -D / 2 + 3), material: m.metal },
    { geometry: new THREE.BoxGeometry(2.4, 1.6, 0.2).translate(W / 2 - 3, 12.5, -D / 2 + 5.3), material: m.glass },
    { geometry: new THREE.PlaneGeometry(14, 1.8).translate(0, 6.7, D / 2 + 0.2), material: sign },
  ];
}

/** Police station 24 × 14 × 9 m: white two-storey building with a blue band, glass entrance on +z, sign. */
function policeStation(): Part[] {
  const m = mats();
  const W = 24, D = 14, H = 9;
  const blue = new THREE.MeshLambertMaterial({ color: '#1f4f9a' });
  const white = new THREE.MeshLambertMaterial({ color: '#eef0f2' });
  const sign = new THREE.MeshBasicMaterial({ map: signTexture('POLIZEI', '#1f4f9a', '#ffffff') });
  for (const x of [blue, white, sign]) x.userData.keep = true;
  const windows: THREE.BufferGeometry[] = [];
  for (const y of [2.2, 5.8]) for (let x = -9.5; x <= 9.5; x += 3.8) if (y > 3 || Math.abs(x) > 3) windows.push(new THREE.BoxGeometry(2.2, 1.6, 0.2).translate(x, y, D / 2 + 0.05));
  return [
    { geometry: new THREE.BoxGeometry(W, H, D).translate(0, H / 2, 0), material: white },
    { geometry: new THREE.BoxGeometry(W + 0.1, 0.8, D + 0.1).translate(0, 4, 0), material: blue },
    { geometry: new THREE.BoxGeometry(W + 0.4, 0.5, D + 0.4).translate(0, H + 0.1, 0), material: blue },
    { geometry: mergeGeometries(windows)!, material: m.glass },
    // glass entrance with a canopy
    { geometry: new THREE.BoxGeometry(5, 3, 0.25).translate(0, 1.5, D / 2 + 0.1), material: m.glass },
    { geometry: new THREE.BoxGeometry(7, 0.3, 2.5).translate(0, 3.3, D / 2 + 1.25), material: blue },
    { geometry: new THREE.PlaneGeometry(10, 1.6).translate(0, 7.6, D / 2 + 0.2), material: sign },
  ];
}

/** Trolley shelter 7 × 2.6 m with a few trolleys. */
function cartShelter(): Part[] {
  const m = mats();
  const posts: THREE.BufferGeometry[] = [];
  for (const x of [-3.3, 3.3]) for (const z of [-1.1, 1.1]) posts.push(new THREE.BoxGeometry(0.12, 2.3, 0.12).translate(x, 1.15, z));
  const trolleys: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) trolleys.push(new THREE.BoxGeometry(0.6, 0.6, 0.9).translate(-2.6 + k * 0.95, 0.65, 0));
  return [
    { geometry: new THREE.BoxGeometry(7.2, 0.12, 2.8).translate(0, 2.35, 0), material: m.green },
    { geometry: new THREE.BoxGeometry(7, 1.2, 0.08).translate(0, 1.2, -1.25), material: m.glass },
    { geometry: mergeGeometries(posts)!, material: m.metal },
    { geometry: mergeGeometries(trolleys)!, material: m.metal },
  ];
}

/** Fence segment of 1 × 1 × 1 m (scaled per instance to length, thickness and height). */
function fenceUnit(): Part[] {
  return [{ geometry: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), material: mats().fence }];
}

function partsFor(model: string): Part[] {
  let parts = templateCache.get(model);
  if (parts) return parts;
  const plan = buildingPlan(model);
  if (plan) parts = [{ geometry: ownBuilding(plan), material: ownMaterial() }];
  else if (model === 'supermarket') parts = supermarket();
  else if (model === 'firestation') parts = fireStation();
  else if (model === 'policestation') parts = policeStation();
  else if (model === 'cart-shelter') parts = cartShelter();
  else if (model === 'fence') parts = fenceUnit();
  else if (model === 'tunnel-portal') parts = portalUnit();
  else if (model === 'container') parts = containerUnit();
  else if (model === 'semi-truck') parts = semiTruck();
  else parts = mergeParts(modelParts(model));
  templateCache.set(model, parts);
  return parts;
}

// ------------------------------------------------------------------ instancing

const TAR = new THREE.Color('#5a5650');

export interface BuildingInstance {
  matrix: THREE.Matrix4;
  wall: THREE.Color;
  roof: THREE.Color;
}

const PALETTE_SAMPLES: Record<string, string[]> = {
  industrial: ['ind-building-a', 'ind-building-c', 'ind-building-e', 'ind-building-r', 'ind-building-t'],
};

/** Instanced meshes for all instances of one model; each instance gets its own wall and roof colour. */
export function buildingMeshes(model: string, items: BuildingInstance[]): THREE.Object3D[] {
  if (items.length === 0) return [];
  const parts = tiles(items, (it) => it.matrix);
  return parts.flatMap((p) => buildingTile(model, p));
}

function buildingTile(model: string, items: BuildingInstance[]): THREE.Object3D[] {
  const kit = kitOf(model);
  const pal = PALETTE_SAMPLES[kit] ? kitPalette(kit, PALETTE_SAMPLES[kit]) : null;
  const out: THREE.Object3D[] = [];
  for (const part of partsFor(model)) {
    const src = part.material as THREE.MeshStandardMaterial;
    const own = part.material === ownMaterial(), usesPalette = !own && !!pal && (src.name === `kit:${kit}` || !!src.map);
    const geo = part.geometry.clone();
    let material: THREE.Material;
    if (own || usesPalette) {
      material = own ? src : pal!.material;
      const wall = new Float32Array(items.length * 3), roof = new Float32Array(items.length * 3);
      items.forEach((it, i) => {
        wall.set([it.wall.r, it.wall.g, it.wall.b], i * 3);
        roof.set([it.roof.r, it.roof.g, it.roof.b], i * 3);
      });
      geo.setAttribute('iWall', new THREE.InstancedBufferAttribute(wall, 3));
      geo.setAttribute('iRoof', new THREE.InstancedBufferAttribute(roof, 3));
    } else {
      // our own materials are used as they are; kit materials (some are unlit) get normal lighting
      material = src.userData.keep ? src : plainLambert(src);
    }
    const im = new THREE.InstancedMesh(geo, material, items.length);
    items.forEach((it, i) => {
      im.setMatrixAt(i, it.matrix);
      // flat roofs: dark tar with a hint of the roof colour
      if (!usesPalette && part.tint) im.setColorAt(i, part.tint === 'wall' ? it.wall : part.tint === 'accent' ? it.roof : TAR.clone().lerp(it.roof, 0.25));
    });
    im.computeBoundingSphere();
    out.push(im);
  }
  return out;
}
