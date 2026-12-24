import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AIRPORT, getTrack, mulberry32, onStrip, WALL_OFFSET, type Area, type Strip, type Track } from '@spidi/shared';
import { assetsReady, getModel, getTexture, type TextureName } from './assets';
import { buildingMeshes, type BuildingInstance } from './buildingKit';
import { curve } from './bodywork';
import { colored, fallback, instanced, type Variant } from './scenery';
import type { Terrain } from './terrain';

/**
 * Scenery of the airport, shared by the road race `flughafen` and the kart race `flughafen-kart`:
 * paved runways, taxiways and aprons with their markings and lights, terminal, docks with jet bridges,
 * tower, hangars, the taxiway bridge, parked aircraft, apron vehicles, windsocks, the perimeter fence
 * and trees outside it. Point objects keep clear of the roadways of BOTH tracks (they share the world).
 */

/**
 * Heights of the flat layers: grass (terrain) < paved scenery < markings < the track's own road (0).
 * 10–20 cm apart, so nothing flickers far away; markings under a driven roadway are left out.
 */
const Y_RUNWAY = -0.16, Y_TAXI = -0.17, Y_APRON = -0.18, Y_MARK = -0.13;

/** the taxiway bridge deck: its top is just above the underpass roof of the road race */
export const BRIDGE_DECK = 7.15;

const TRACK_IDS = ['flughafen', 'flughafen-kart'];

/** True if a circle of radius r at (x, z) stays off the roadway (incl. barriers) of both airport tracks. */
export function clearOfTracks(x: number, z: number, r: number) {
  return TRACK_IDS.every((id) => {
    const t = getTrack(id);
    const p = t.project(x, z);
    return Math.abs(p.lat) > p.halfWidth + WALL_OFFSET + r + 1;
  });
}

// ------------------------------------------------------------------ paved ground and markings

/** Flat rectangles collected into one mesh; uv in metres (along / across). */
class Decals {
  private pos: number[] = [];
  private uv: number[] = [];

  /** an oriented rectangle from (x1, z1) to (x2, z2) of the given width at height y */
  strip(x1: number, z1: number, x2: number, z2: number, width: number, y: number) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 1e-6) return;
    const tx = (x2 - x1) / len, tz = (z2 - z1) / len;
    const nx = -tz * (width / 2), nz = tx * (width / 2);
    const a = [x1 + nx, y, z1 + nz], b = [x1 - nx, y, z1 - nz], c = [x2 + nx, y, z2 + nz], d = [x2 - nx, y, z2 - nz];
    // counter-clockwise seen from above
    this.pos.push(...a, ...c, ...b, ...b, ...c, ...d);
    this.uv.push(0, 0, len, 0, 0, width, 0, width, len, 0, len, width);
  }

  area(a: Area, y: number) {
    this.strip(a.x - a.w / 2, a.z, a.x + a.w / 2, a.z, a.d, y);
  }

  mesh(mat: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
}

function paved(tex: TextureName, metres: number, tint: string, plain: string) {
  const src = getTexture(tex);
  let map: THREE.Texture | null = null;
  if (src) {
    map = src.clone();
    map.needsUpdate = true;
    map.repeat.set(1 / metres, 1 / metres);
  }
  return new THREE.MeshLambertMaterial({ map, color: map ? tint : plain });
}

const markMat = (color: string) => new THREE.MeshLambertMaterial({ color });

/** A marking line along a strip, cut into 5 m pieces; pieces under a driven roadway are left out. */
function markLine(d: Decals, s: Strip, t0: number, t1: number, lat: number, w: number, own: Strip | null) {
  for (let t = t0; t < t1; t += 5) {
    const e = Math.min(t1, t + 5);
    const [ax, az] = along(s, t, lat), [bx, bz] = along(s, e, lat);
    if (!clearOfTracks((ax + bx) / 2, (az + bz) / 2, w / 2) || onOtherRunway(own, (ax + bx) / 2, (az + bz) / 2)) continue;
    d.strip(ax, az, bx, bz, w, Y_MARK);
  }
}

/** True if (x, z) is on a runway other than `own` (markings and lights stop where runways cross). */
const onOtherRunway = (own: Strip | null, x: number, z: number) => AIRPORT.runways.some((r) => r !== own && onStrip(r, x, z, 2));

/** point along a strip: t = metres from its start, lat = metres to the left (+) / right (-) */
function along(s: Strip, t: number, lat: number): [number, number] {
  const len = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
  const tx = (s.x2 - s.x1) / len, tz = (s.z2 - s.z1) / len;
  return [s.x1 + tx * t - tz * lat, s.z1 + tz * t + tx * lat];
}

export function numberTexture(text: string) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.font = 'bold 150px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function signTexture(text: string) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1d2b4a';
  g.fillRect(0, 0, 512, 96);
  g.fillStyle = '#f2c230';
  g.fillRect(0, 86, 512, 10);
  g.fillStyle = '#ffffff';
  g.font = 'bold 56px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 46);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function groundAndMarkings(group: THREE.Group) {
  const runway = new Decals(), taxi = new Decals(), apron = new Decals();
  const white = new Decals(), yellow = new Decals();
  // crossing runways lie a few millimetres apart, so their surfaces do not flicker
  AIRPORT.runways.forEach((r, k) => runway.strip(r.x1, r.z1, r.x2, r.z2, r.width, Y_RUNWAY + k * 0.008));
  for (const t of AIRPORT.taxiways) taxi.strip(t.x1, t.z1, t.x2, t.z2, t.width, Y_TAXI);
  for (const a of AIRPORT.aprons) apron.area(a, Y_APRON);
  // apron in front of the terminal between the docks and the taxiway
  group.add(runway.mesh(paved('concrete', 8, '#e4e2dc', '#b4b2ac')));
  group.add(taxi.mesh(paved('asphalt', 7, '#a4a4a4', '#56585b')));
  group.add(apron.mesh(paved('concrete', 6, '#d6d4ce', '#a8a6a0')));

  const numbers: THREE.Object3D[] = [];
  for (const r of AIRPORT.runways) {
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const mark = (t0: number, t1: number, lat: number, w: number) => markLine(white, r, t0, t1, lat, w, r);
    for (const end of [0, 1]) {
      const at = (t: number) => (end === 0 ? t : len - t);
      // threshold "piano keys"
      for (let k = 0; k < 8; k++) {
        const lat = (k - 3.5) * (r.width / 9);
        mark(at(6), at(36), lat, 1.8);
      }
      // aiming points
      for (const lat of [-10, 10]) mark(at(400), at(450), lat, 9);
      // touchdown zone pairs
      for (const t of [150, 300, 600]) for (const lat of [-8, 8]) mark(at(t), at(t + 22), lat, 3);
    }
    // centre line dashes and edge lines
    for (let t = 120; t + 30 < len - 120; t += 50) mark(t, t + 30, 0, 0.9);
    for (const lat of [-(r.width / 2 - 1), r.width / 2 - 1]) mark(0, len, lat, 0.9);
    // runway numbers (generic designators, read when landing)
    const [n1, n2] = r.name.split('/');
    for (const [text, t, flip] of [[n2, 60, false], [n1, len - 60, true]] as const) {
      const [x, z] = along(r, t, 0);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 18), new THREE.MeshLambertMaterial({ map: numberTexture(text), transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      const holder = new THREE.Group();
      if (!clearOfTracks(x, z, 5)) continue;
      holder.position.set(x, Y_MARK + 0.005, z);
      holder.rotation.y = Math.atan2(r.x2 - r.x1, r.z2 - r.z1) + (flip ? 0 : Math.PI);
      holder.add(m);
      numbers.push(holder);
    }
  }
  for (const t of AIRPORT.taxiways) {
    const len = Math.hypot(t.x2 - t.x1, t.z2 - t.z1);
    markLine(yellow, t, 0, len, 0, 0.3, null);
  }
  group.add(white.mesh(markMat('#f2f2ee')));
  group.add(yellow.mesh(markMat('#e8c22a')));
  numbers.forEach((n) => group.add(n));
}

// ------------------------------------------------------------------ lights

function lights(group: THREE.Group) {
  const o = new THREE.Object3D();
  const sets: Record<string, THREE.Matrix4[]> = { white: [], blue: [], green: [] };
  let own: Strip | null = null;
  const put = (set: string, x: number, z: number) => {
    if (!clearOfTracks(x, z, 0.3) || onOtherRunway(own, x, z)) return;
    o.position.set(x, 0.18, z);
    o.updateMatrix();
    sets[set].push(o.matrix.clone());
  };
  for (const r of AIRPORT.runways) {
    own = r;
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    for (let t = 0; t <= len; t += 60) for (const lat of [-(r.width / 2 + 1.5), r.width / 2 + 1.5]) put('white', ...along(r, t, lat));
    for (const t of [0, len]) for (let lat = -r.width / 2; lat <= r.width / 2; lat += 4) put('green', ...along(r, t, lat));
  }
  own = null;
  for (const tw of AIRPORT.taxiways) {
    const len = Math.hypot(tw.x2 - tw.x1, tw.z2 - tw.z1);
    for (let t = 15; t < len; t += 30) for (const lat of [-(tw.width / 2 + 0.8), tw.width / 2 + 0.8]) put('blue', ...along(tw, t, lat));
  }
  const geo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
  for (const [name, color] of [['white', '#fffbe6'], ['blue', '#3a7bff'], ['green', '#3aff7a']] as const) {
    const list = sets[name];
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color }), list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.computeBoundingSphere();
    group.add(im);
  }
}

// ------------------------------------------------------------------ buildings

/** Model size (model units) and the matrix that stretches it to w × h × d metres at (x, z). */
export function stretched(model: string, x: number, z: number, w: number, d: number, h: number, rot: number, y = 0) {
  const src = getModel(model)!;
  const box = new THREE.Box3().setFromObject(src);
  const size = box.getSize(new THREE.Vector3());
  // the model's origin is not always the middle of its footprint (the cargo hall's is 0.23 u off):
  // centre it, or the stretched hall stands metres away from its collision box
  const centre = new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, 0, -(box.min.z + box.max.z) / 2);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot),
    new THREE.Vector3(w / size.x, h / size.y, d / size.z),
  ).multiply(centre);
}

const WALLS = ['#e8e4dc', '#d8dde4', '#f0e6d2', '#c9d4dc'];
const ROOFS = ['#6a7078', '#7a5236', '#4f5866', '#5e5e5e'];

/** Kenney buildings (hangars, landside offices) with their palette recoloured. */
function kitBuildings(group: THREE.Group) {
  const byModel = new Map<string, BuildingInstance[]>();
  const add = (model: string, m: THREE.Matrix4, k: number) => {
    const list = byModel.get(model) ?? byModel.set(model, []).get(model)!;
    list.push({ matrix: m, wall: new THREE.Color(WALLS[k % WALLS.length]), roof: new THREE.Color(ROOFS[k % ROOFS.length]) });
  };
  const boxes: { m: THREE.Matrix4; color: string }[] = [];
  const hangarModels = ['ind-building-q', 'ind-building-c'];
  AIRPORT.hangars.forEach((h, k) => {
    // w and d are world x and z: a hall turned sideways gets them swapped in model space
    const side = Math.abs(Math.sin(h.facing)) > 0.5;
    if (assetsReady()) add(hangarModels[k % 2], stretched(hangarModels[k % 2], h.x, h.z, side ? h.d : h.w, side ? h.w : h.d, 22, h.facing), k);
    else boxes.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(h.x, 0, h.z), new THREE.Quaternion(), new THREE.Vector3(h.w, 22, h.d)), color: '#b8bcc2' });
  });
  // landside offices and car park buildings in a row behind the terminal (south of it)
  const offices = ['building-e', 'building-k', 'building-j', 'building-i'];
  const t = AIRPORT.terminal;
  for (let k = 0; k < Math.floor((t.w - 20) / 75) + 1; k++) {
    const x = t.x - t.w / 2 + 30 + k * 75, z = t.z - t.d / 2 - 70;
    const model = offices[k % offices.length];
    if (assetsReady()) add(model, stretched(model, x, z, 50, 40, 18 + (k % 3) * 8, Math.PI), k);
    else boxes.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(50, 20, 40)), color: '#c9c4ba' });
  }
  // containers on the cargo apron, in stacks of one or two
  const cargo = AIRPORT.aprons[AIRPORT.aprons.length - 1];
  const rand = mulberry32(99);
  const containers: BuildingInstance[] = [];
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 6; k++) {
      if (rand() < 0.25) continue;
      const x = cargo.x + cargo.w / 2 - 22 - row * 5, z = cargo.z - cargo.d / 2 + 20 + k * 14;
      for (let lv = 0; lv < 1 + Math.floor(rand() * 2); lv++) {
        const m = new THREE.Matrix4().compose(new THREE.Vector3(x, lv * 2.6, z), new THREE.Quaternion(), new THREE.Vector3(2.44, 2.59, 12.19));
        const c = new THREE.Color(['#b8342c', '#2f5f9e', '#3f7f4a', '#d8862a', '#8a8f96', '#c8a020'][Math.floor(rand() * 6)]);
        containers.push({ matrix: m, wall: c, roof: c });
      }
    }
  }
  if (assetsReady()) byModel.set('container', containers);
  else containers.forEach((c) => boxes.push({ m: c.matrix, color: `#${c.wall.getHexString()}` }));
  for (const [model, items] of byModel) buildingMeshes(model, items).forEach((m) => group.add(m));
  if (boxes.length) {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial(), boxes.length);
    boxes.forEach((b, i) => {
      im.setMatrixAt(i, b.m);
      im.setColorAt(i, new THREE.Color(b.color));
    });
    group.add(im);
  }
}

/** The tower: base with windows, ribbed shaft, gallery, leaning glass cab with struts, roof with radar and antennas (52 m). */
export function towerGeometry(tx: number, tz: number, base = 16) {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, color: string) => parts.push(colored(g.translate(tx, 0, tz), color));
  const drum = (r0: number, r1: number, y0: number, y1: number, n: number, color: string) => add(new THREE.CylinderGeometry(r1, r0, y1 - y0, n).translate(0, (y0 + y1) / 2, 0), color);
  add(new THREE.BoxGeometry(base, 6, base).translate(0, 3, 0), '#d9d5cc');
  add(new THREE.BoxGeometry(base + 0.2, 1.7, base * 0.8).translate(0, 3.4, 0), '#3a5570');
  add(new THREE.BoxGeometry(base * 0.8, 1.7, base + 0.2).translate(0, 3.4, 0), '#3a5570');
  add(new THREE.BoxGeometry(base + 0.7, 0.5, base + 0.7).translate(0, 6.1, 0), '#9aa0a6');
  drum(3.7, 3.1, 6, 38, 24, '#eeebe4');
  for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(0.5, 31, 0.5).rotateY((-i * Math.PI) / 4).translate(Math.cos((i * Math.PI) / 4) * 3.5, 22, Math.sin((i * Math.PI) / 4) * 3.5), '#cfcac0');
  drum(3.1, 6.6, 37, 40.5, 24, '#d9d5cc');
  drum(6.9, 6.9, 40.5, 41.4, 24, '#9aa0a6');
  for (const y of [41.9, 42.4]) add(new THREE.TorusGeometry(6.8, 0.06, 5, 32).rotateX(Math.PI / 2).translate(0, y, 0), '#8a9096');
  drum(5.3, 5.5, 41.4, 42.6, 12, '#eeebe4');
  drum(5.4, 7, 42.6, 46.6, 12, '#2c4a63');
  for (let i = 0; i < 12; i++) {
    const g = new THREE.BoxGeometry(0.2, 4.3, 0.2).rotateZ(-0.38).translate(6.25, 44.6, 0).rotateY((i * Math.PI) / 6 + Math.PI / 2);
    add(g, '#e4e1da');
  }
  drum(7.8, 7.8, 46.6, 47.3, 24, '#e4e1da');
  drum(7.2, 5.8, 47.3, 48, 24, '#8a9096');
  drum(0.5, 0.4, 48, 49.6, 8, '#9aa0a6');
  add(new THREE.BoxGeometry(4.2, 0.9, 0.35).translate(0, 50, 0), '#d8472f');
  for (const [x, z, h] of [[3, 2, 4], [-3, 1.5, 3], [1, -3.4, 3.4]]) add(new THREE.CylinderGeometry(0.06, 0.08, h, 6).translate(x, 48 + h / 2, z), '#c62f2f');
  return parts.map((g) => (g.index ? g.toNonIndexed() : g));
}

/** Glass front with struts and sills on a wall; centre (x, y, z), `along` = direction of the wall. */
export function glassFront(w: number, h: number, x: number, y: number, z: number, along: 'x' | 'z', out: number, step = 4) {
  const parts: THREE.BufferGeometry[] = [], n = Math.max(1, Math.round(w / step));
  const add = (len: number, hh: number, deep: number, at: number, dy: number, color: string) => {
    const g = along === 'x' ? new THREE.BoxGeometry(len, hh, deep) : new THREE.BoxGeometry(deep, hh, len);
    const o = out * deep * 0.5;
    parts.push(colored((along === 'x' ? g.translate(x + at, y + dy, z + o) : g.translate(x + o, y + dy, z + at)).toNonIndexed(), color));
  };
  // two tones of glass like the sky on it, struts and sills in front
  add(w, h, 0.3, 0, 0, '#2f4f69');
  add(w, h * 0.42, 0.33, 0, h * 0.29, '#456c8a');
  for (let i = 0; i <= n; i++) add(0.18, h, 0.5, -w / 2 + (w * i) / n, 0, '#dfe3e6');
  for (const dy of [-h / 2, 0.08 * h, h / 2]) add(w + 0.2, 0.2, 0.55, 0, dy, '#dfe3e6');
  return parts;
}

/** Air conditioning, skylights and a parapet on a flat roof of w × d metres at height y. */
export function roofDetails(w: number, d: number, x: number, y: number, z: number) {
  const parts: THREE.BufferGeometry[] = [], along = w > d, len = Math.max(w, d), wide = Math.min(w, d);
  const add = (l: number, h: number, b: number, at: number, dy: number, side: number, color: string) => {
    const g = along ? new THREE.BoxGeometry(l, h, b).translate(x + at, y + dy, z + side) : new THREE.BoxGeometry(b, h, l).translate(x + side, y + dy, z + at);
    parts.push(colored(g.toNonIndexed(), color));
  };
  for (const s of [-1, 1]) {
    add(len, 0.7, 0.35, 0, 0.35, s * (wide / 2 - 0.2), '#c3c7ca');
    add(0.35, 0.7, wide, s * (len / 2 - 0.2), 0.35, 0, '#c3c7ca');
  }
  for (let at = -len / 2 + 9, k = 0; at < len / 2 - 6; at += 15, k++) {
    if (k % 3 === 2) add(6, 0.8, wide * 0.4, at, 0.4, 0, '#7fa3bb');
    else {
      add(3.4, 1.7, 2.4, at, 0.85, (k % 2 ? 1 : -1) * wide * 0.18, '#b4babf');
      add(3, 0.1, 2, at, 1.75, (k % 2 ? 1 : -1) * wide * 0.18, '#5d656c');
    }
  }
  return parts;
}

/**
 * Passenger bridge: two telescoping tunnels with window strips from the building (z = length) to a turning cab at
 * the door (z = 0), on a wheeled lifting frame. Local frame: door height, tunnel along +z.
 */
export function jetBridge(length: number) {
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) => parts.push(colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), color));
  const Y = 4.55, mid = Math.max(3.5, length * 0.55);
  const tunnel = (w: number, h: number, z0: number, z1: number, wall: string) => {
    const z = (z0 + z1) / 2, d = z1 - z0;
    box(w, h, d, 0, Y, z, wall);
    box(w + 0.12, 0.14, d, 0, Y + h / 2, z, '#8a9096');
    box(w + 0.12, 0.2, d, 0, Y - h / 2, z, '#6d757c');
    box(w + 0.06, 0.8, d - 0.7, 0, Y + 0.25, z, '#3a5a74');
    for (let k = z0 + 1.4; k < z1 - 0.5; k += 1.5) box(w + 0.1, 0.85, 0.12, 0, Y + 0.25, k, wall);
  };
  tunnel(2.2, 2.4, 1.2, mid + 0.6, '#e6e8e9');
  tunnel(2.6, 2.75, mid, length, '#d3d7da');
  // cab with folding canopy, lifting frame on wheels
  parts.push(colored(new THREE.CylinderGeometry(1.65, 1.65, 2.8, 16).translate(0, Y, 1).toNonIndexed(), '#d3d7da'));
  parts.push(colored(new THREE.CylinderGeometry(1.75, 1.75, 0.2, 16).translate(0, Y + 1.45, 1).toNonIndexed(), '#8a9096'));
  for (const s of [-1, 1]) {
    box(0.24, Y - 1, 0.24, s * 1.25, Y / 2 - 0.1, mid - 1, '#6d757c');
    parts.push(colored(new THREE.CylinderGeometry(0.42, 0.42, 0.35, 14).rotateZ(Math.PI / 2).translate(s * 1.25, 0.42, mid - 1).toNonIndexed(), '#1d2023'));
  }
  box(2.9, 0.3, 0.4, 0, 0.75, mid - 1, '#e0a51c');
  box(2.9, 0.24, 0.35, 0, Y - 1.5, mid - 1, '#6d757c');
  return parts;
}

/** Terminal, docks (piers with glass bands) and the tower – procedural, one mesh. */
function terminalDocksTower(group: THREE.Group) {
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) =>
    parts.push(colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), color));
  const t = AIRPORT.terminal;
  box(t.w, 16, t.d, t.x, 8, t.z, '#dcd8d0');
  box(t.w + 2, 1.2, t.d + 2, t.x, 16.6, t.z, '#9aa0a6');
  // glass front towards the apron (north)
  parts.push(...glassFront(t.w - 20, 9, t.x, 7.5, t.z + t.d / 2, 'x', 1, 5), ...roofDetails(t.w, t.d, t.x, 17.2, t.z));
  for (const d of AIRPORT.docks) {
    box(d.w, 11, d.d, d.x, 5.5, d.z, '#e4e0d8');
    box(d.w + 1, 0.8, d.d + 1, d.x, 11.4, d.z, '#8a9096');
    box(d.w + 0.3, 1, d.d + 0.3, d.x, 3.4, d.z, '#b9bec2');
    parts.push(...roofDetails(d.w, d.d, d.x, 11.8, d.z));
    // glass bands on both long sides
    if (d.d > d.w) for (const s of [-1, 1]) parts.push(...glassFront(d.d - 10, 4, d.x + s * (d.w / 2), 7, d.z, 'z', s));
    else for (const s of [-1, 1]) parts.push(...glassFront(d.w - 10, 4, d.x, 7, d.z + s * (d.d / 2), 'x', s));
  }
  parts.push(...towerGeometry(AIRPORT.tower.x, AIRPORT.tower.z));
  group.add(new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));

  // generic signs
  const sign = (text: string, w: number, h: number, x: number, y: number, z: number, rot: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(text) }));
    m.position.set(x, y, z);
    m.rotation.y = rot;
    group.add(m);
  };
  // on the terminal roof edge between the two piers, facing the apron
  sign('Flughafen', 60, 11, t.x, 22, t.z + t.d / 2 + 0.5, 0);
  const cargo = AIRPORT.hangars[AIRPORT.hangars.length - 1];
  sign('Fracht', 30, 6, cargo.x - cargo.w / 2 - 0.6, 18, cargo.z, -Math.PI / 2);
  for (const d of AIRPORT.docks) {
    // piers: on the head end, away from the terminal
    if (d.d > d.w) sign(d.name, 26, 5, d.x, 14.5, d.z + d.d / 2 + 0.5, 0);
    else sign(d.name, 26, 5, d.x + d.w / 2 + 0.5, 14.5, d.z, Math.PI / 2);
  }
}

// ------------------------------------------------------------------ taxiway bridge

function taxiwayBridge(group: THREE.Group) {
  const b = AIRPORT.bridge;
  const parts: THREE.BufferGeometry[] = [];
  const top = BRIDGE_DECK;
  // deck across the service road, ramps down to the taxiway on both ends
  parts.push(colored(new THREE.BoxGeometry(b.length, 0.9, b.width).translate(0, top - 0.45, 0), '#9a9c9e'));
  for (const s of [-1, 1]) {
    const ramp = new THREE.BoxGeometry(80, top, b.width).translate(0, top / 2, 0);
    const pos = ramp.attributes.position;
    // the far end of the ramp comes down to the ground
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0.1 && pos.getX(i) * s > 0) pos.setY(i, 0.05);
    ramp.computeVertexNormals();
    parts.push(colored(ramp.translate(s * (b.length / 2 + 40), 0, 0), '#9a9c9e'));
    // railings along the deck
    parts.push(colored(new THREE.BoxGeometry(b.length, 1.1, 0.3).translate(0, top + 0.55, s * (b.width / 2 - 0.2)), '#d8dce0'));
  }
  // yellow centre line on top and piers outside the road
  parts.push(colored(new THREE.BoxGeometry(b.length + 160, 0.05, 0.4).translate(0, top + 0.03, 0), '#e8c22a'));
  for (const x of [-48, -30, 30, 48]) for (const z of [-14, 14]) parts.push(colored(new THREE.BoxGeometry(1.4, top - 0.9, 1.4).translate(x, (top - 0.9) / 2, z), '#b4b0a8'));
  const mesh = new THREE.Mesh(mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.position.set(b.x, 0, b.z);
  mesh.rotation.y = b.heading - Math.PI / 2;
  group.add(mesh);
}

// ------------------------------------------------------------------ aircraft

/** engine nacelles: side offset, height of the axis and front edge along the plane (nose = 0, −z = back) */
const ENGINE_X = [-6, 6], ENGINE_Y = 1.75, ENGINE_Z = -12.6;
/** radius and axis height of the fuselage along the plane: rounded, slightly drooping nose, tail swept up */
const FUSE_R = curve([[-36.6, 0.28], [-34, 0.95], [-30, 1.62], [-26, 1.95], [-22, 2.05], [-5.6, 2.05], [-3.6, 1.86], [-1.8, 1.4], [-0.7, 0.88], [-0.18, 0.42], [0, 0.02]]);
const FUSE_Y = curve([[-36.6, 4.75], [-32, 4.12], [-26, 3.5], [-22, 3.4], [-6, 3.4], [-2.5, 3.24], [0, 2.95]]);

/** Tapered, swept surface (wing, tailplane, fin) with a rounded leading edge between two profiles. */
function foil(root: { at: number[]; chord: number; thick: number }, tip: { at: number[]; chord: number; thick: number }, upright = false) {
  const shape = [[0, 0], [0.03, 0.55], [0.12, 0.95], [0.35, 1], [0.7, 0.55], [1, 0.04], [1, -0.04], [0.7, -0.35], [0.35, -0.55], [0.12, -0.6], [0.03, -0.4]];
  const ring = (e: typeof root) => shape.map(([c, t]) => {
    const u = upright ? (t > 0 ? t : t * 1.6) * e.thick * 0.5 : t * e.thick * 0.6;
    return upright ? [e.at[0] + u, e.at[1], e.at[2] - c * e.chord] : [e.at[0], e.at[1] + u, e.at[2] - c * e.chord];
  });
  const a = ring(root), b = ring(tip), pos: number[] = [], n = shape.length;
  const flip = (upright ? tip.at[1] > root.at[1] : tip.at[0] < root.at[0]);
  const tri = (p: number[], q: number[], r: number[]) => pos.push(...p, ...(flip ? r : q), ...(flip ? q : r));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(a[i], b[i], b[j]);
    tri(a[i], b[j], a[j]);
    if (i > 0 && i < n - 1) tri(b[0], b[i + 1], b[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return toCreasedNormals(g, 0.8);
}

/** A patch on the fuselage: z range and angle range (0 = side, π/2 = top), side = ±1. */
function skin(side: number, z0: number | ((a: number) => number), z1: number | ((a: number) => number), a0: number, a1: number, out: number, nz = 1, na = 2) {
  const pos: number[] = [], nor: number[] = [];
  const from = typeof z0 === 'number' ? () => z0 : z0, to = typeof z1 === 'number' ? () => z1 : z1;
  const at = (z: number, a: number) => [side * Math.cos(a) * (FUSE_R(z) + out), FUSE_Y(z) + Math.sin(a) * (FUSE_R(z) + out), z];
  const put = (z: number, a: number) => {
    pos.push(...at(z, a));
    nor.push(side * Math.cos(a), Math.sin(a), 0);
  };
  for (let i = 0; i < nz; i++) for (let k = 0; k < na; k++) {
    const aa = a0 + ((a1 - a0) * k) / na, ab = a0 + ((a1 - a0) * (k + 1)) / na;
    const z = (n: number, a: number) => from(a) + ((to(a) - from(a)) * n) / nz;
    // counter-clockwise seen from outside (z1 > z0, a1 > a0)
    for (const [n, a] of side > 0 ? [[1, aa], [0, aa], [0, ab], [1, aa], [0, ab], [1, ab]] : [[0, aa], [1, aa], [1, ab], [0, aa], [1, ab], [0, ab]]) put(z(i + n, a), a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

const joined = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;

/**
 * An airliner in the proportions of an A320: nose at the origin pointing +z, 37 m long, 34 m span, with sharklets,
 * nacelles, landing gear, doors and window rows. body = neutral parts, livery = tinted per instance (no airline marks).
 */
export function planeGeometries() {
  const white = '#f4f6f8', wing = '#c3c9cf', dark = '#1c252e', grey = '#8b939a', tyre = '#1b1d1f';
  const zs = [0, -0.05, -0.18, -0.4, -0.7, -1.1, -1.8, -2.7, -3.6, -4.6, -5.6, -14, -22, -24, -26, -28, -30, -32, -34, -35.5, -36.6];
  const fuselage = new THREE.LatheGeometry(zs.map((z) => new THREE.Vector2(FUSE_R(z), z)), 28).rotateX(Math.PI / 2);
  // the lathe turns about z now; bend its axis to the height of the fuselage
  const fp = fuselage.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setY(i, fp.getY(i) + FUSE_Y(fp.getZ(i)));
  fuselage.computeVertexNormals();
  const body: THREE.BufferGeometry[] = [colored(outward(fuselage), white)];
  const livery: THREE.BufferGeometry[] = [];
  // belly fairing between the wings, dark exhaust of the auxiliary power unit
  body.push(colored(new THREE.SphereGeometry(1, 20, 12).scale(2.15, 1.15, 6.2).translate(0, 2.2, -16.8), '#dfe3e7'));
  body.push(colored(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12).rotateX(Math.PI / 2).translate(0, 4.75, -36.62), dark));
  for (const s of [-1, 1]) {
    // wing with a kink at the engine, 5° dihedral, sharklet in the livery colour
    const root = { at: [s * 1.3, 2.35, -11.6], chord: 7.2, thick: 0.95 }, kink = { at: [s * 6.4, 2.72, -14.2], chord: 4.1, thick: 0.55 }, tip = { at: [s * 16.4, 3.55, -19.3], chord: 1.6, thick: 0.22 };
    body.push(colored(foil(root, kink), wing), colored(foil(kink, tip), wing));
    livery.push(colored(foil({ ...tip }, { at: [s * 17, 5.6, -20.9], chord: 0.7, thick: 0.1 }), '#ffffff'));
    for (const [x, z] of [[4.4, -17.6], [8.4, -18.2], [11.6, -19.2]]) body.push(colored(new THREE.CapsuleGeometry(0.16, 1.7, 3, 8).rotateX(Math.PI / 2).translate(s * x, 2.35 + x * 0.055, z), '#aab1b8'));
    body.push(colored(foil({ at: [s * 0.5, 4.5, -31.3], chord: 3.5, thick: 0.4 }, { at: [s * 6.2, 5.0, -34.4], chord: 1.4, thick: 0.16 }), wing));
    // cabin windows, cockpit glass, doors, wing exits
    for (let z = -6.6; z > -29.5; z -= 0.56) {
      if (Math.abs(z + 16.2) < 0.3 || Math.abs(z + 29) < 0.35) continue;
      body.push(colored(skin(s, z - 0.13, z + 0.13, 0.2, 0.37, 0.012, 1, 1), '#2b3a48'));
    }
    for (const [a, b, lo, hi] of [[-2.18, -1.62, 0.5, 1.02], [-2.72, -2.26, 0.47, 0.9], [-3.2, -2.8, 0.47, 0.8]]) body.push(colored(skin(s, a, b, lo, hi, 0.02, 3, 4), dark));
    body.push(colored(skin(s, -2.1, -1.52, 1.06, Math.PI / 2 - 0.03, 0.02, 3, 4), dark));
    for (const z of [-5.0, -30.6]) for (const [a, b, lo, hi] of [[-0.43, -0.39, -0.3, 0.62], [0.39, 0.43, -0.3, 0.62], [-0.43, 0.43, 0.6, 0.62], [-0.43, 0.43, -0.3, -0.28]]) body.push(colored(skin(s, z + a, z + b, lo, hi, 0.012, 1, 5), grey));
    // sweep of colour over the rear fuselage and a thin line below the windows
    livery.push(colored(skin(s, (a) => -34.4 + (a - 0.3) * 1.6, (a) => -31.6 + (a - 0.3) * 4, 0.3, Math.PI / 2, 0.014, 10, 12), '#ffffff'));
    livery.push(colored(skin(s, -28.6, -5.7, -0.02, 0.05, 0.012, 22, 1), '#ffffff'));
  }
  livery.push(colored(foil({ at: [0, 4.6, -28.6], chord: 6.1, thick: 0.55 }, { at: [0, 11.6, -34.2], chord: 2.3, thick: 0.22 }, true), '#ffffff'));
  body.push(colored(foil({ at: [0, 5.2, -25.8], chord: 4, thick: 0.2 }, { at: [0, 6.2, -29.8], chord: 1, thick: 0.2 }, true), white));
  for (const x of ENGINE_X) {
    const lathe = (pts: number[][], color: string) => {
      const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 24).rotateX(Math.PI / 2).translate(x, ENGINE_Y, ENGINE_Z);
      return colored(outward(g, new THREE.Vector3(x, ENGINE_Y, 0)), color);
    };
    body.push(lathe([[0.98, -0.06], [1.02, -0.18], [1.12, -0.5]], '#e3e7ea'), lathe([[1.12, -0.5], [1.18, -1.2], [1.14, -2.3], [0.98, -3.1]], white));
    body.push(lathe([[0.7, -2.9], [0.6, -3.7], [0.34, -4.5]], grey));
    livery.push(lathe([[1.187, -1.05], [1.19, -1.35], [1.183, -1.65]], '#ffffff'));
    // intake: bright lip, dark fan and spinner
    body.push(colored(new THREE.TorusGeometry(0.93, 0.06, 8, 24).translate(x, ENGINE_Y, ENGINE_Z - 0.06), '#e3e7ea'));
    body.push(colored(new THREE.CircleGeometry(0.93, 24).translate(x, ENGINE_Y, ENGINE_Z - 0.35), '#23292f'));
    body.push(colored(new THREE.ConeGeometry(0.26, 0.42, 12).rotateX(Math.PI / 2).translate(x, ENGINE_Y, ENGINE_Z - 0.16), '#c9ced3'));
    body.push(colored(new THREE.RingGeometry(0.6, 1.0, 24).rotateY(Math.PI).translate(x, ENGINE_Y, ENGINE_Z - 3.05), '#2c3238'));
    body.push(colored(foil({ at: [x, ENGINE_Y + 0.95, ENGINE_Z - 0.9], chord: 4.2, thick: 0.4 }, { at: [x, ENGINE_Y + 1.35, ENGINE_Z - 1.9], chord: 3.4, thick: 0.36 }, true), wing));
  }
  // landing gear: twin wheels on struts
  const gear = (x: number, z: number, r: number, top: number) => {
    body.push(colored(new THREE.CylinderGeometry(0.1, 0.12, top - r, 10).translate(x, (top + r) / 2, z), '#b9c0c6'));
    body.push(colored(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8).rotateX(0.7).translate(x, r + 0.75, z + 0.38), '#b9c0c6'));
    for (const d of [-0.34, 0.34]) {
      body.push(colored(new THREE.CylinderGeometry(r, r, 0.3, 20).rotateZ(Math.PI / 2).translate(x + d, r, z), tyre));
      body.push(colored(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.32, 14).rotateZ(Math.PI / 2).translate(x + d, r, z), '#cfd4d8'));
    }
  };
  gear(0, -5.2, 0.4, 1.6);
  gear(-3.6, -17.7, 0.56, 2.4);
  gear(3.6, -17.7, 0.56, 2.4);
  return { body: joined(body), livery: joined(livery) };
}

/** Turns lathe faces outwards, away from the axis (x, y) of the part. */
function outward(g: THREE.BufferGeometry, axis?: THREE.Vector3) {
  const flat = g.index ? g.toNonIndexed() : g, pos = flat.attributes.position, nor = flat.attributes.normal;
  const v = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, i);
  let sum = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const a = v(i), n = v(i + 1).sub(a).cross(v(i + 2).sub(a)), z = a.z;
    sum += n.x * (a.x - (axis?.x ?? 0)) + n.y * (a.y - (axis?.y ?? FUSE_Y(z)));
  }
  if (sum < 0) for (let i = 0; i < pos.count; i += 3) for (const at of [pos, nor]) {
    const b = new THREE.Vector3().fromBufferAttribute(at, i + 1), c = new THREE.Vector3().fromBufferAttribute(at, i + 2);
    at.setXYZ(i + 1, c.x, c.y, c.z);
    at.setXYZ(i + 2, b.x, b.y, b.z);
  }
  // normals must point the same way as the faces
  let agree = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const a = v(i), n = v(i + 1).sub(a).cross(v(i + 2).sub(a));
    agree += n.dot(new THREE.Vector3().fromBufferAttribute(nor, i));
  }
  if (agree < 0) for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
  return flat;
}

/** Smooth paint of the aircraft; `color` tints the livery part. */
export const planeMaterial = (color = '#ffffff') => new THREE.MeshPhongMaterial({ vertexColors: true, color, shininess: 70, specular: '#5a6066' });

export const LIVERIES = ['#c8202a', '#1f5fb8', '#2f8a4a', '#e07a1a'];

/** A departure: lined up at (x, z), take-off run along `heading`, then climbing away; repeats every `period` s. */
export interface Departure {
  x: number;
  z: number;
  heading: number;
  livery: string;
  /** seconds into the cycle at load time (so several departures do not start together) */
  offset: number;
}

const WAIT = 15, ROLL = 450, VR = 75, PERIOD = 100, CLIMB = Math.tan((9 * Math.PI) / 180);

/** Position along the departure path after t seconds of the cycle: distance, height and nose-up angle (or null = gone). */
export function departureAt(t: number): { d: number; y: number; pitch: number } | null {
  const accel = (VR * VR) / (2 * ROLL), tRoll = VR / accel;
  if (t < WAIT) return { d: 0, y: 0, pitch: 0 };
  if (t < WAIT + tRoll) return { d: 0.5 * accel * (t - WAIT) ** 2, y: 0, pitch: 0 };
  const air = t - WAIT - tRoll;
  if (air > 60) return null;
  const d = ROLL + VR * air;
  // rotate within 3 s
  return { d, y: (d - ROLL) * CLIMB * Math.min(1, air / 3), pitch: Math.atan(CLIMB) * Math.min(1, air / 3) };
}

/** Aircraft that take off again and again (animated in onBeforeRender, so nothing has to call them). */
export function departures(group: THREE.Group, list: Departure[]) {
  const { body, livery } = planeGeometries();
  const bodyMat = planeMaterial();
  const start = performance.now() / 1000;
  const yAxis = new THREE.Vector3(0, 1, 0), xAxis = new THREE.Vector3(1, 0, 0);
  for (const dep of list) {
    const q = new THREE.Quaternion(), qp = new THREE.Quaternion(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const fx = Math.sin(dep.heading), fz = Math.cos(dep.heading);
    const place = (m: THREE.Object3D) => {
      const t = (performance.now() / 1000 - start + dep.offset) % PERIOD;
      const p = departureAt(t);
      // gone: far below the ground until the next cycle
      if (!p) pos.set(dep.x, -500, dep.z);
      else pos.set(dep.x + fx * p.d, p.y, dep.z + fz * p.d);
      q.setFromAxisAngle(yAxis, dep.heading).multiply(qp.setFromAxisAngle(xAxis, -(p?.pitch ?? 0)));
      m.matrixWorld.compose(pos, q, one);
    };
    for (const [geo, mat] of [[body, bodyMat], [livery, planeMaterial(dep.livery)]] as const) {
      const m = new THREE.Mesh(geo, mat);
      m.matrixAutoUpdate = false;
      m.matrixWorldAutoUpdate = false;
      m.frustumCulled = false;
      m.onBeforeRender = () => place(m);
      group.add(m);
    }
  }
}

function aircraft(group: THREE.Group) {
  const { body, livery } = planeGeometries();
  const b = AIRPORT.bridge;
  const mats = AIRPORT.planes.map((p) => {
    const onBridge = Math.abs(p.x - b.x) < b.length / 2 && Math.abs(p.z - b.z) < b.width / 2;
    return new THREE.Matrix4().compose(
      new THREE.Vector3(p.x, onBridge ? BRIDGE_DECK : 0, p.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.heading),
      new THREE.Vector3(1, 1, 1),
    );
  });
  const a = new THREE.InstancedMesh(body, planeMaterial(), mats.length);
  const l = new THREE.InstancedMesh(livery, planeMaterial(), mats.length);
  mats.forEach((m, i) => {
    a.setMatrixAt(i, m);
    l.setMatrixAt(i, m);
    l.setColorAt(i, new THREE.Color(LIVERIES[AIRPORT.planes[i].livery % LIVERIES.length]));
  });
  a.computeBoundingSphere();
  l.computeBoundingSphere();
  group.add(a, l);

  // jet bridges from the docks to the front door of each plane parked at a dock
  const jet: THREE.BufferGeometry[] = [];
  for (const p of AIRPORT.planes) {
    const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
    const nearDock = AIRPORT.docks.some((d) => Math.abs(p.x + fx * 6 - d.x) <= d.w / 2 + 1 && Math.abs(p.z + fz * 6 - d.z) <= d.d / 2 + 1);
    if (!nearDock) continue;
    // left side door 5 m behind the nose, the bridge runs forward to the pier
    const lx = fz, lz = -fx;
    const door = [p.x - fx * 5 + lx * 2.6, p.z - fz * 5 + lz * 2.6];
    const at = new THREE.Matrix4().compose(new THREE.Vector3(door[0], 0, door[1]), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.heading), new THREE.Vector3(1, 1, 1));
    jet.push(...jetBridge(12).map((g) => g.applyMatrix4(at)));
  }
  if (jet.length) group.add(new THREE.Mesh(mergeGeometries(jet)!, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
}

// ------------------------------------------------------------------ apron vehicles, windsocks, fence, trees

function apronVehicles(group: THREE.Group, rand: () => number) {
  const variants: Variant[] = [
    { model: 'van', geo: () => colored(new THREE.BoxGeometry(2, 2.2, 5).translate(0, 1.1, 0), '#f2f2f2'), scale: 1.9 },
    { model: 'delivery', geo: () => colored(new THREE.BoxGeometry(2.2, 2.6, 6).translate(0, 1.3, 0), '#e8c22a'), scale: 1.9 },
  ];
  const buckets: THREE.Matrix4[][] = variants.map(() => []);
  const o = new THREE.Object3D();
  for (const p of AIRPORT.planes) {
    for (let k = 0; k < 2; k++) {
      const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
      const side = k === 0 ? 1 : -1;
      const x = p.x - fx * (10 + rand() * 14) + fz * side * (9 + rand() * 4);
      const z = p.z - fz * (10 + rand() * 14) - fx * side * (9 + rand() * 4);
      if (!clearOfTracks(x, z, 4)) continue;
      o.position.set(x, 0, z);
      o.rotation.set(0, p.heading + (rand() - 0.5) * 1.2, 0);
      o.updateMatrix();
      buckets[Math.floor(rand() * variants.length)].push(o.matrix.clone());
    }
  }
  variants.forEach((v, i) => instanced(v, buckets[i]).forEach((m) => group.add(m)));
}

/** Pole with a striped, tapering sock blowing towards +x. */
export const windsockGeometry = () => joined([
  colored(new THREE.CylinderGeometry(0.09, 0.14, 6, 10).translate(0, 3, 0), '#e4e6e8'),
  colored(new THREE.CylinderGeometry(0.5, 0.6, 0.25, 12).translate(0, 0.12, 0), '#a9adb0'),
  colored(new THREE.TorusGeometry(0.55, 0.04, 6, 18).rotateY(Math.PI / 2).translate(0.15, 5.65, 0), '#8a9096'),
  ...[0, 1, 2, 3, 4].map((k) => colored(new THREE.CylinderGeometry(0.55 - k * 0.065, 0.485 - k * 0.065, 0.76, 14).rotateZ(Math.PI / 2 - k * 0.05).translate(0.52 + k * 0.74, 5.65 - k * k * 0.024, 0), k % 2 ? '#f6f4ef' : '#ff6a13')),
]);

function windsocks(group: THREE.Group) {
  const geo = windsockGeometry();
  const list = AIRPORT.windsocks.filter((w) => clearOfTracks(w.x, w.z, 2.5));
  const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), list.length);
  // the wind blows from the west
  list.forEach((w, i) => im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(w.x, 0, w.z)));
  group.add(im);
}

function fence(group: THREE.Group) {
  const b = AIRPORT.bounds;
  const corners: [number, number][] = [[b.minX, b.minZ], [b.maxX, b.minZ], [b.maxX, b.maxZ], [b.minX, b.maxZ]];
  const posts: THREE.Matrix4[] = [];
  const pos: number[] = [];
  for (let k = 0; k < 4; k++) {
    const [x1, z1] = corners[k], [x2, z2] = corners[(k + 1) % 4];
    const len = Math.hypot(x2 - x1, z2 - z1);
    for (let t = 0; t < len; t += 8) posts.push(new THREE.Matrix4().makeTranslation(x1 + ((x2 - x1) * t) / len, 1.3, z1 + ((z2 - z1) * t) / len));
    // a vertical mesh panel
    pos.push(x1, 0, z1, x2, 0, z2, x1, 2.5, z1, x1, 2.5, z1, x2, 0, z2, x2, 2.5, z2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  group.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#b8bec4', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })));
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), new THREE.MeshLambertMaterial({ color: '#8a9096' }), posts.length);
  posts.forEach((m, i) => im.setMatrixAt(i, m));
  group.add(im);
}

function trees(group: THREE.Group, rand: () => number) {
  const variants: Variant[] = [
    { model: 'tree_default', geo: fallback.round, scale: 7 },
    { model: 'tree_oak', geo: fallback.round, scale: 7 },
    { model: 'tree_pineRoundA', geo: fallback.pine, scale: 7 },
    { model: 'plant_bushLarge', geo: fallback.round, scale: 7 },
  ];
  const buckets: THREE.Matrix4[][] = variants.map(() => []);
  const b = AIRPORT.bounds;
  const o = new THREE.Object3D();
  for (let c = 0; c < 70; c++) {
    // a cluster somewhere in the ring outside the fence
    const side = Math.floor(rand() * 4);
    const out = 25 + rand() * 300;
    const cx = side === 0 ? b.minX - out : side === 1 ? b.maxX + out : b.minX + rand() * (b.maxX - b.minX);
    const cz = side === 2 ? b.minZ - out : side === 3 ? b.maxZ + out : b.minZ + rand() * (b.maxZ - b.minZ);
    const n = 5 + Math.floor(rand() * 9);
    for (let k = 0; k < n; k++) {
      const x = cx + (rand() - 0.5) * 50, z = cz + (rand() - 0.5) * 50;
      if (x > b.minX - 8 && x < b.maxX + 8 && z > b.minZ - 8 && z < b.maxZ + 8) continue;
      o.position.set(x, -0.1, z);
      o.rotation.set(0, rand() * Math.PI * 2, 0);
      o.scale.setScalar(0.8 + rand() * 0.6);
      o.updateMatrix();
      buckets[Math.floor(rand() * variants.length)].push(o.matrix.clone());
    }
  }
  variants.forEach((v, i) => instanced(v, buckets[i]).forEach((m) => group.add(m)));
}

/** Scenery of the airport (shared by the road race and the kart race). */
export function buildAirportScenery(track: Track, _terrain: Terrain): THREE.Group {
  const group = new THREE.Group();
  // the same seed for both tracks: identical airport in both races
  const rand = mulberry32(4711);
  groundAndMarkings(group);
  lights(group);
  kitBuildings(group);
  terminalDocksTower(group);
  taxiwayBridge(group);
  aircraft(group);
  const [r16, r10, r14] = AIRPORT.runways;
  // lined up 3 % into the runway, from its end (x2, z2) when `reverse`
  const lineUp = (r: Strip, reverse: boolean, livery: number, offset: number): Departure => {
    const f = reverse ? 0.97 : 0.03;
    const heading = Math.atan2(r.x2 - r.x1, r.z2 - r.z1) + (reverse ? Math.PI : 0);
    return { x: r.x1 + (r.x2 - r.x1) * f, z: r.z1 + (r.z2 - r.z1) * f, heading, livery: LIVERIES[livery], offset };
  };
  // only where the take-off run stays off the race's roadway: the road race drives on 14/32 and crosses
  // 10/28, so it sees departures on 34 climbing over it; the kart race (south of 10/28) those on 28 and 14
  departures(group, track.def.id === 'flughafen' ? [lineUp(r16, false, 1, 0)] : [lineUp(r10, true, 1, 0), lineUp(r14, false, 0, 50)]);
  apronVehicles(group, rand);
  windsocks(group);
  fence(group);
  trees(group, rand);
  return group;
}
