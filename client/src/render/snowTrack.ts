import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fbm, RAILWAY, GATE_PENALTY, lerp, mulberry32, smoothstep, WALL_OFFSET, type Track } from '@spidi/shared';
import { buildBridge, buildRailway } from './railway';
import { kitHouse, scatter, type Variant } from './scenery';
import type { Terrain } from './terrain';
import { gateSignTexture } from './textures';

/** What belongs to a ski slope: gates, start house, snowy forest, chalets and the high mountains behind. */

const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) => {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), c = new THREE.Color(color);
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
};

/** Matrix of a spot on the track: x to the right, z along the driving direction. */
function spot(track: Track, i: number, lat: number, mirror = false) {
  const o = new THREE.Object3D();
  o.position.set(track.px[i] + track.rx[i] * lat, track.py[i] + track.bank[i] * lat, track.pz[i] + track.rz[i] * lat);
  // three's +x is left of the direction of travel here
  o.rotation.y = Math.atan2(track.tx[i], track.tz[i]) + (mirror ? 0 : Math.PI);
  o.updateMatrix();
  return o.matrix;
}

const PANEL = 1.3;
/** Super-G gates, red and blue in turn: a flag between two poles on either side of the opening. */
export function buildGates(track: Track) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  ['#d8232a', '#1f55c8'].forEach((color, turn) => {
    const gates = track.gates.filter((_, k) => k % 2 === turn);
    // built outwards from the opening (x from 0)
    const side = mergeGeometries([
      ...[0.04, PANEL].map((x) => box(0.08, 2.5, 0.08, x, 1.25, 0, color)),
      box(PANEL, 1.15, 0.05, PANEL / 2, 1.65, 0, color), box(PANEL * 0.86, 0.18, 0.07, PANEL / 2, 1.65, 0, '#f6f6f6'),
    ])!;
    const mesh = new THREE.InstancedMesh(side, mat, gates.length * 2);
    gates.forEach((g, k) => {
      mesh.setMatrixAt(k * 2, spot(track, g.idx, g.lat + g.halfWidth));
      mesh.setMatrixAt(k * 2 + 1, spot(track, g.idx, g.lat - g.halfWidth, true));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  });
  // before the first gate a board says what a miss costs
  const first = track.gates[0];
  if (first) {
    const i = Math.max(0, first.idx - Math.round(60 / track.ds)), lat = track.hw[i] + WALL_OFFSET + 2.2;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshLambertMaterial({ map: gateSignTexture(GATE_PENALTY) }));
    sign.applyMatrix4(spot(track, i, lat));
    sign.position.y += 2.6;
    const posts = new THREE.Mesh(mergeGeometries([-1.4, 1.4].map((x) => box(0.12, 4, 0.12, x, 1.5, -0.1, '#6e4a2c')))!, mat);
    posts.applyMatrix4(spot(track, i, lat));
    group.add(sign, posts);
  }
  return group;
}

/** The start house of the downhill race: up here it stands behind the end of the run-out. */
export function startHouse(track: Track) {
  const wood = '#8a5a34', dark = '#6a4226', snow = '#f4f8fc';
  const parts = [
    box(9, 3.6, 5, 0, 1.8, 0, wood), box(9.2, 0.3, 5.2, 0, 0.15, 0, '#8d8a84'),
    // the gate the racers leave through, windows, a red banner
    box(2.2, 2.6, 0.12, 0, 1.4, 2.53, '#20242a'), box(1.5, 1.1, 0.12, -3, 2, 2.53, '#9fd0ea'), box(1.5, 1.1, 0.12, 3, 2, 2.53, '#9fd0ea'),
    box(9, 0.7, 0.14, 0, 3.2, 2.56, '#d8232a'),
  ];
  for (const s of [-1, 1]) {
    parts.push(box(5.6, 0.22, 6.4, 0, 0, 0, dark).rotateZ(-s * 0.42).translate(s * 2.45, 4.55, 0), box(5.6, 0.3, 6.3, 0, 0, 0, snow).rotateZ(-s * 0.42).translate(s * 2.5, 4.8, 0));
  }
  // gable
  const gable = new THREE.CylinderGeometry(0.01, 4.5, 1.9, 4, 1).rotateY(Math.PI / 4).scale(1.41, 1, 0.78).translate(0, 4.5, 0).toNonIndexed();
  gable.deleteAttribute('uv');
  const c = new THREE.Color(wood);
  gable.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: gable.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
  parts.push(gable);
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const holder = new THREE.Group();
  holder.applyMatrix4(spot(track, track.n - 1, 0));
  mesh.position.set(0, 0, -5);
  holder.add(mesh);
  return holder;
}

const TREELINE = 620;

export function snowScenery(track: Track, terrain: Terrain) {
  const group = new THREE.Group(), seed = track.def.seed;
  // the forest thins out towards the tree line
  const rand = mulberry32(seed + 40);
  // nothing stands on the railway line or in the stream
  const free = (x: number, z: number, room: number) => track.landmarks.every((m) => {
    const [u, v] = track.landmarkAxes(m, x, z);
    return m.type === 'bridge' ? Math.abs(v) > 7 + room || Math.abs(u) > 75 : Math.abs(v) > 9 + room || u < RAILWAY.from - 12 || u > RAILWAY.to + 12;
  });
  const forest = (x: number, y: number, z: number) => y < TREELINE && free(x, z, 3) && rand() > smoothstep(TREELINE * 0.45, TREELINE, y);
  const trees: Variant[] = (['spruceTall', 'spruceSlim', 'spruceWide', 'spruceYoung', 'larch'] as const).map((nature) => ({ nature, scale: 1, snow: true }));
  group.add(scatter(track, terrain, trees, 3000, seed + 1, { minDist: 15, maxDist: 330, scale: [0.8, 1.45], ok: forest, maxSlope: 6 }));
  const rocks: Variant[] = (['rockFlat', 'rockRound', 'rockWide', 'rockTall', 'boulders'] as const).map((nature) => ({ nature, scale: 1, snow: true }));
  group.add(scatter(track, terrain, rocks, 420, seed + 2, { minDist: 15, maxDist: 260, scale: [0.6, 2.2], ok: (x, _y, z) => free(x, z, 3), maxSlope: 7 }));
  const chalets: Variant[] = ['a', 'c', 'e', 'g', 'k', 'o', 'r', 'u'].map((t) => ({ ...kitHouse(`building-type-${t}`, 7.5, '#7a5233', '#f2f6fa'), snow: true }));
  group.add(scatter(track, terrain, chalets, 46, seed + 3, { minDist: 26, maxDist: 190, scale: [0.9, 1.1], ok: (x, y, z) => y < 330 && free(x, z, 12), square: true, maxSlope: 3 }));
  for (const m of track.landmarks) group.add(m.type === 'bridge' ? buildBridge(track, m, terrain) : buildRailway(track, m));
  group.add(panorama(track, terrain));
  return group;
}

/** compass angle (atan2(x, z)), distance, altitude above the finish, radius of the foot: the three famous ones and some others */
const PEAKS: [number, number, number, number][] = [
  [1.25, 4300, 2300, 2000], [0.82, 5000, 2650, 2100], [0.28, 5200, 2750, 2600], [-0.2, 5000, 2150, 2100], [-0.65, 4700, 2000, 2000],
  [-1.1, 4500, 1600, 1900], [-1.6, 4700, 1500, 2100], [1.75, 4700, 1650, 2000], [2.25, 4900, 1450, 2100], [2.8, 5000, 1100, 2200], [-2.7, 5000, 1000, 2200], [-2.15, 4900, 1250, 2100],
];

/** Eiger, Mönch, Jungfrau and the ranges around, a ring outside the terrain; haze is painted in, fog would hide it. */
function panorama(track: Track, terrain: Terrain) {
  const b = track.bounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const seed = track.def.seed, turns = 300, rings = 34, inner = 1400, outer = 6400;
  const peaks = PEAKS.map(([a, r, h, foot]) => ({ x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r, h, foot }));
  const pos: number[] = [], col: number[] = [], index: number[] = [];
  const height = (x: number, z: number) => {
    // ridges run down from the summits, their crests are sharp
    const ridged = 1 - Math.abs(fbm(x * 0.0011, z * 0.0011, seed, 4) * 2 - 1) * 1.6;
    let h = 150 + ridged * 260;
    for (const p of peaks) {
      const d = Math.hypot(x - p.x, z - p.z) / p.foot;
      if (d < 1) h = Math.max(h, p.h * (1 - d) ** 1.15 * (0.72 + 0.28 * ridged + 0.28 * (1 - d)) + ridged * 260 * (1 - d) + 150);
    }
    return h + (fbm(x * 0.005, z * 0.005, seed + 9, 3) - 0.5) * 260;
  };
  for (let r = 0; r <= rings; r++) {
    const t = r / rings, R = lerp(inner, outer, t);
    for (let k = 0; k <= turns; k++) {
      const a = (k / turns) * Math.PI * 2, x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R;
      const edge = terrain.heightAt(x, z) - 60;
      pos.push(x, lerp(edge, height(x, z), smoothstep(0.08, 0.3, t)), z);
    }
  }
  const W = turns + 1;
  for (let r = 0; r < rings; r++)
    for (let k = 0; k < turns; k++) {
      const a = r * W + k, c = a + W;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
  const smooth = new THREE.BufferGeometry();
  smooth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  smooth.setIndex(index);
  const g = smooth.toNonIndexed();
  g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal;
  const sun = new THREE.Vector3(-0.55, 0.62, 0.45).normalize();
  const snow = new THREE.Color('#f3f7fc'), shade = new THREE.Color('#93acd0'), rock = new THREE.Color('#6f7684'), haze = new THREE.Color('#cfe0f0'), c = new THREE.Color();
  for (let i = 0; i < P.count; i += 3) {
    const up = Math.abs(N.getY(i)), lit = Math.max(0, N.getX(i) * sun.x + N.getY(i) * sun.y + N.getZ(i) * sun.z);
    const y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3;
    c.copy(shade).lerp(snow, Math.min(1, lit * 1.5));
    c.lerp(rock, smoothstep(0.72, 0.5, up) * 0.7);
    // dark forest low down, haze everywhere
    if (y < 550) c.lerp(new THREE.Color('#4f6b66'), smoothstep(550, 250, y) * 0.6);
    c.lerp(haze, 0.3 + 0.25 * smoothstep(900, 0, y));
    for (let v = 0; v < 3; v++) col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  return mesh;
}
