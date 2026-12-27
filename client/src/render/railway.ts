import * as THREE from 'three';
import { RAILWAY, WALL_OFFSET, type Landmark, type Track } from '@spidi/shared';
import { bar, Mass, OWN, type V3 } from './buildingParts';
import { shaderTime } from './quality';
import { moving } from './shadows';
import type { Terrain } from './terrain';
import { stoneTexture } from './textures';

/**
 * The two structures of the Lauberhorn, as in Spidi Ski: the little bridge of the Brüggli-S over a stream, and the
 * Wengernalp railway crossing above the piste on a stone wall with a concrete arch. The ground (gully, railway
 * embankment) is shaped in terrain.ts.
 */

const hex = (c: string) => new THREE.Color(c);
const K = {
  wood: hex('#7a5230'), snow: hex('#f3f7fc'), steel: hex('#5c6675'), dark: hex('#1d232d'), stone: hex('#85868a'), pad: hex('#ff7a1a'),
  concrete: hex('#a9acb0'), rail: hex('#39404c'), ballast: hex('#8b8680'), sleeper: hex('#5b4632'), yellow: hex('#f0c738'), green: hex('#1f6b43'),
  glass: hex('#26323f'), roof: hex('#d9dee4'), bogie: hex('#2a2d31'), lamp: hex('#fff6d8'), warn: hex('#f2c21a'),
};
const lambert = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

export function buildBridge(track: Track, m: Landmark, terrain: Terrain) {
  const group = new THREE.Group(), b = new Mass(), half = Math.round(m.length / 2 / track.ds);
  const at = (i: number, lat: number, up: number): V3 => [track.px[i] + track.rx[i] * lat, track.py[i] + track.bank[i] * lat + up, track.pz[i] + track.rz[i] * lat];
  const edge = (i: number) => track.hw[i] + WALL_OFFSET;
  for (let i = m.idx - half; i < m.idx + half; i++) {
    const j = i + 1;
    // underside of the deck
    b.quad(at(i, -edge(i) - 0.7, -0.4), at(i, edge(i) + 0.7, -0.4), at(j, edge(j) + 0.7, -0.4), at(j, -edge(j) - 0.7, -0.4), K.dark);
    for (const s of [-1, 1]) {
      const p = (k: number, out: number, up: number) => at(k, s * (edge(k) + out), up);
      // planks at the edge under the snow, steel girder below
      b.quad(p(i, 0, 0), p(j, 0, 0), p(j, 0.8, 0), p(i, 0.8, 0), K.snow);
      b.quad(p(i, 0.8, -0.35), p(j, 0.8, -0.35), p(j, 0.8, 0), p(i, 0.8, 0), K.wood);
      b.quad(p(i, 0.55, -1.5), p(j, 0.55, -1.5), p(j, 0.55, -0.35), p(i, 0.55, -0.35), K.steel);
      b.quad(p(i, 0.35, -1.5), p(j, 0.35, -1.5), p(j, 0.75, -1.5), p(i, 0.75, -1.5), K.steel);
      for (const h of [0.5, 1, 1.45]) bar(b, p(i, 0.45, h), p(j, 0.45, h), 0.07, K.wood);
      if ((i - m.idx) % 2 === 0) bar(b, p(i, 0.45, -0.4), p(i, 0.45, 1.5), 0.09, K.wood);
    }
  }
  for (const [end, dir] of [[m.idx - half, 1], [m.idx + half, -1]]) {
    // stone abutments, orange pads where the railing begins
    const w = edge(end) + 0.9, k = end + dir;
    const p = (i: number, lat: number, up: number) => at(i, lat, up);
    b.quad(p(k, -w, -9), p(k, w, -9), p(k, w, -0.4), p(k, -w, -0.4), K.stone);
    for (const s of [-1, 1]) {
      b.quad(p(end - dir * 2, s * w, -9), p(k, s * w, -9), p(k, s * w, -0.02), p(end - dir * 2, s * w, -0.02), K.stone);
      bar(b, p(end, s * (edge(end) + 0.45), 0), p(end, s * (edge(end) + 0.45), 1.7), 0.28, K.pad);
    }
  }
  group.add(new THREE.Mesh(b.geometry(1), lambert()));

  // the stream crosses below the middle
  const pos: number[] = [], index: number[] = [], steps = 60, reach = 62;
  for (let k = 0; k <= steps; k++) {
    const u = -reach + (k / steps) * reach * 2, v = Math.sin(u * 0.13) * 1.3;
    // runs out under the snow at both ends
    const w = 1.1 * Math.min(1, (reach - Math.abs(u)) / 25);
    for (const e of [-w, w]) {
      const x = track.px[m.idx] + track.rx[m.idx] * u + track.tx[m.idx] * (v + e), z = track.pz[m.idx] + track.rz[m.idx] * u + track.tz[m.idx] * (v + e);
      pos.push(x, terrain.heightAt(x, z) + 0.45, z);
    }
    if (k < steps) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  group.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#79aec4', side: THREE.DoubleSide })));
  return group;
}

/** Crown of the arch and half the length of the stone wall. */
const ARCH = 7.6, WALL_HALF = 46, DEEP = 24;
/** Two coaches, hidden in one of the galleries between two trips. */
const COACH = 14.4, TRAIN = COACH * 2 + 0.6, SPEED = 9, WAIT = 4;

export function buildRailway(track: Track, m: Landmark) {
  const group = new THREE.Group(), i = m.idx, top = RAILWAY.level;
  // local x across the piste to the right, y up, z against the driving direction; the railway runs at a slant,
  // the opening stays in line with the piste
  const o = new THREE.Object3D();
  o.position.set(track.px[i], track.py[i], track.pz[i]);
  o.rotation.y = Math.atan2(track.tx[i], track.tz[i]) + Math.PI;
  o.updateMatrix();
  const slant = new THREE.Matrix4();
  slant.elements[2] = -m.slant;
  group.matrixAutoUpdate = false;
  group.matrix.copy(o.matrix).multiply(slant);

  const half = track.hw[i] + WALL_OFFSET + 0.5, depth = m.length;
  const arch = (a: number, h: number, from: number, to: number) => Array.from({ length: 25 }, (_, k) => {
    const w = from + ((to - from) * k) / 24;
    return new THREE.Vector2(Math.cos(w) * a, Math.sin(w) * h);
  });
  const P = (x: number, y: number) => new THREE.Vector2(x, y);
  const wall = new THREE.Shape([P(-WALL_HALF, -DEEP), P(-half, -DEEP), ...arch(half, ARCH, Math.PI, 0), P(half, -DEEP), P(WALL_HALF, -DEEP), P(WALL_HALF, top), P(-WALL_HALF, top)]);
  group.add(new THREE.Mesh(new THREE.ExtrudeGeometry(wall, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), new THREE.MeshLambertMaterial({ map: stoneTexture() })));
  const inner = half - 0.05, outer = half + 1.2;
  const ring = new THREE.Shape([...arch(outer, ARCH + 1, Math.PI, 0), P(outer, -3), P(inner, -3), ...arch(inner, ARCH - 0.05, 0, Math.PI), P(-inner, -3), P(-outer, -3)]);
  group.add(new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: depth + 0.7, bevelEnabled: false }).translate(0, 0, -depth / 2 - 0.35), new THREE.MeshLambertMaterial({ color: K.concrete })));

  const b = new Mass(), { from, to, gallery } = RAILWAY;
  // yellow pads on both sides of the opening
  for (const s of [-1, 1]) for (const z of [-1, 1]) {
    const x = s * (half + 0.3), d = z * (depth / 2 + 0.5);
    b.box(x - 0.3, x + 0.3, -1.2, 2, d - 0.3, d + 0.3, K.warn);
  }
  // parapet with snow on the wall, track bed all along
  for (const z of [-1, 1]) b.box(-WALL_HALF, WALL_HALF, top, top + 0.55, z * (depth / 2 - 0.25) - 0.2, z * (depth / 2 - 0.25) + 0.2, K.snow);
  b.quad([from, top - 1.2, 3.6], [to, top - 1.2, 3.6], [to, top + 0.12, 2.1], [from, top + 0.12, 2.1], K.ballast);
  b.quad([to, top - 1.2, -3.6], [from, top - 1.2, -3.6], [from, top + 0.12, -2.1], [to, top + 0.12, -2.1], K.ballast);
  b.quad([from, top + 0.12, 2.1], [to, top + 0.12, 2.1], [to, top + 0.12, -2.1], [from, top + 0.12, -2.1], K.snow);
  for (let x = from + 1; x < to; x += 1.5) b.box(x - 0.13, x + 0.13, top + 0.12, top + 0.2, -0.95, 0.95, K.sleeper);
  // two rails and the rack in the middle
  for (const z of [-0.4, 0, 0.4]) b.box(from, to, top + 0.2, top + 0.34, z - 0.04, z + 0.04, K.rail);
  // posts and wire
  for (let x = from + gallery + 12; x < to - gallery; x += 26) {
    bar(b, [x, top - 0.6, -2.3], [x, top + 6, -2.3], 0.09, K.rail);
    bar(b, [x, top + 5.7, -2.3], [x, top + 5.5, 0.2], 0.05, K.rail);
  }
  bar(b, [from + gallery, top + 5.4, 0], [to - gallery, top + 5.4, 0], 0.02, K.rail);
  // avalanche galleries at both ends: here the train waits out of sight
  for (const [a, e, mouth] of [[from, from + gallery, 1], [to, to - gallery, -1]]) {
    const x0 = Math.min(a, e), x1 = Math.max(a, e), h = top + 6.6;
    for (const z of [-1, 1]) b.box(x0, x1, top - 3, h, z * 3.4 - 0.3, z * 3.4 + 0.3, K.concrete);
    b.box(x0, x1, h, h + 0.5, -4, 4, K.concrete, OWN, true);
    b.box(x0 - 0.2, x1 + 0.2, h + 0.5, h + 1, -4.2, 4.2, K.snow);
    b.box(mouth > 0 ? x0 : x1 - 0.5, mouth > 0 ? x0 + 0.5 : x1, top - 3, h, -3.4, 3.4, K.concrete);
    // dark inside, a little behind the mouth
    const d = e - mouth * 5;
    b.quad([d, top + 0.1, -3.1], [d, top + 0.1, 3.1], [d, h, 3.1], [d, h, -3.1], K.dark);
    // buttresses along both sides
    for (let x = x0 + 3; x < x1; x += 6) for (const z of [-1, 1]) bar(b, [x, top - 2, z * 5.2], [x, h - 0.6, z * 3.7], 0.35, K.concrete);
  }
  group.add(new THREE.Mesh(b.geometry(1), lambert()));
  group.add(train(from, to, top + 0.34));
  return group;
}

/** The train drives by itself: its place on the line is computed from the time in the vertex shader. */
function train(from: number, to: number, y: number) {
  const t = new Mass(), box = (x0: number, x1: number, y0: number, y1: number, w: number, c: THREE.Color) => t.box(x0, x1, y + y0, y + y1, -w, w, c, OWN, true);
  for (const x0 of [0, COACH + 0.6]) {
    const x1 = x0 + COACH;
    box(x0, x1, 0.55, 1.65, 1.25, K.green);
    box(x0, x1, 1.65, 3.05, 1.23, K.yellow);
    box(x0 + 0.1, x1 - 0.1, 3.05, 3.3, 1.12, K.roof);
    box(x0 + 0.9, x1 - 0.9, 3.3, 3.42, 0.85, K.snow);
    for (let k = 0; k < 8; k++) if (k !== 2 && k !== 5) box(x0 + 0.75 + k * 1.65, x0 + 2.05 + k * 1.65, 1.8, 2.75, 1.25, K.glass);
    for (const k of [2, 5]) {
      box(x0 + 0.7 + k * 1.65, x0 + 2.1 + k * 1.65, 0.6, 2.85, 1.27, K.green);
      box(x0 + 0.85 + k * 1.65, x0 + 1.95 + k * 1.65, 1.75, 2.65, 1.29, K.glass);
    }
    for (const x of [x0 + 2.4, x1 - 2.4]) box(x - 1.3, x + 1.3, 0.05, 0.6, 0.75, K.bogie);
  }
  // windscreens and lamps at both ends, bellows, pantograph
  for (const x of [0, TRAIN]) {
    box(x - 0.03, x + 0.03, 1.8, 2.8, 1.05, K.glass);
    for (const z of [-0.8, 0.8]) t.box(x - 0.06, x + 0.06, y + 1, y + 1.25, z - 0.14, z + 0.14, K.lamp);
  }
  box(COACH, COACH + 0.6, 0.8, 3, 0.8, K.bogie);
  const p = COACH - 3;
  for (const z of [-0.5, 0.5]) {
    bar(t, [p, y + 3.4, z], [p + 0.9, y + 4.2, z], 0.03, K.rail);
    bar(t, [p + 0.9, y + 4.2, z], [p, y + 5, z], 0.03, K.rail);
  }
  t.box(p - 0.1, p + 0.1, y + 5, y + 5.06, -0.7, 0.7, K.rail);

  const start = from + RAILWAY.gallery - 6 - TRAIN, way = to - RAILWAY.gallery + 6 - start, ride = way / SPEED;
  // polygonOffset: no shadow, it would stay where the geometry lies (see applyShadows)
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shaderTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = mod(uTime, ${(2 * (ride + WAIT)).toFixed(2)});
        float go = smoothstep(0.0, ${ride.toFixed(2)}, ph) - smoothstep(${(ride + WAIT).toFixed(2)}, ${(2 * ride + WAIT).toFixed(2)}, ph);
        transformed.x += ${start.toFixed(2)} + go * ${way.toFixed(2)};`);
  };
  const mesh = moving(new THREE.Mesh(t.geometry(1), mat));
  mesh.frustumCulled = false;
  return mesh;
}
