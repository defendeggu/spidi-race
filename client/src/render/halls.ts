import * as THREE from 'three';
import { SAW, wallHeight, wingTop, type BuildingPlan, type Wing } from '@spidi/shared';
import { bar, bore, C, drum, face, FRONT, hash, ladder, Mass, OWN, PLAIN, plank, ring, roof, ROOF, shade, sides, wall, WALL, type Opening, type Side, type V3 } from './buildingParts';

/**
 * Factories, warehouses and hangars from their plans (shared/buildingPlans) and the plant between them: water
 * tower, wind turbine, cooling tower, chimney and tanks. Same technique as the houses: one geometry with
 * vertex colours, `aTint` marks the faces in the wall or roof colour of the instance.
 */

const X = {
  yellow: new THREE.Color('#e9b820'), black: new THREE.Color('#26292d'), door: new THREE.Color('#c3c8cc'), doorDark: new THREE.Color('#9aa1a7'),
  steel: new THREE.Color('#aeb5ba'), steelDark: new THREE.Color('#7d858c'), red: new THREE.Color('#c23a2c'), rust: new THREE.Color('#8f4d38'), rustDark: new THREE.Color('#7a3f2f'),
  concrete: new THREE.Color('#c4c0b7'), concreteDark: new THREE.Color('#a9a59c'), white: new THREE.Color('#eceeed'), blue: new THREE.Color('#3f78a8'), pipe: new THREE.Color('#d0d4d6'),
};

const LOOKS = new Set(['hall', 'works', 'bureau', 'hangar']);
export const isHall = (plan: BuildingPlan) => LOOKS.has(plan.wings[0].look);

// ------------------------------------------------------------------ silos and chimneys

function silo(m: Mass, x: number, z: number, r: number, y1: number) {
  const top = y1 - r * 0.55, n = 14;
  drum(m, x, z, r * 1.06, r * 1.06, -0.5, 0.5, n, C.plinth);
  ring(m, x, z, r * 1.06, r, 0.5, n, C.plinth);
  // rings of sheet metal in two shades
  const k = Math.max(3, Math.round((top - 0.5) / 2.2)), h = (top - 0.5) / k;
  for (let i = 0; i < k; i++) drum(m, x, z, r, r, 0.5 + i * h, 0.5 + (i + 1) * h, n, i % 2 ? X.steel : X.pipe);
  drum(m, x, z, r * 1.05, r * 0.18, top, y1, n, X.steelDark, OWN, true);
  ring(m, x, z, r * 1.05, r * 0.9, top, n, X.steelDark, false);
  ladder(m, x, z + r + 0.12, 0.5, top + 0.4);
}

function stack(m: Mass, x: number, z: number, r: number, y0: number, y1: number, brick: boolean) {
  const n = 10, h = y1 - y0, at = (t: number) => r * (1 - 0.28 * t);
  m.box(x - r * 1.2, x + r * 1.2, y0 - 0.4, y0 + 1, z - r * 1.2, z + r * 1.2, brick ? X.rustDark : X.steelDark);
  // red and white rings near the top of steel chimneys, stone bands on brick ones
  const cuts = brick ? [0, 0.8, 0.86, 0.95, 1] : [0, 0.58, 0.68, 0.78, 0.88, 1], cols = brick ? [X.rust, C.stone, X.rust, C.stone] : [X.steel, X.red, X.white, X.red, X.white];
  cols.forEach((c, i) => drum(m, x, z, at(cuts[i]), at(cuts[i + 1]), y0 + 1 + (h - 1) * cuts[i], y0 + 1 + (h - 1) * cuts[i + 1], n, c));
  ring(m, x, z, at(1), at(1) * 0.75, y1, n, X.steelDark);
  bore(m, x, z, at(1) * 0.75, at(1) * 0.75, y1 - 0.8, y1, n, X.black);
}

// ------------------------------------------------------------------ walls and roofs of the halls

const inOther = (plan: BuildingPlan, own: Wing, p: V3) =>
  plan.wings.some((w) => w !== own && p[0] > w.x0 - 0.1 && p[0] < w.x1 + 0.1 && p[2] > w.z0 - 0.1 && p[2] < w.z1 + 0.1 && p[1] < wingTop(w))
  || !!plan.drums?.some((d) => d.y0 === 0 && Math.hypot(d.x - p[0], d.z - p[2]) < d.r + 0.3 && p[1] < d.y1);

/** roller door with a yellow and black frame, a bumper on both sides and a small roof */
function dock(m: Mass, s: Side, u0: number, u1: number, y1: number, deep: number, roofed: boolean) {
  const n = Math.round(y1 / 0.62), h = (y1 - 0.05) / n;
  const r = shade(0.8);
  m.quad(s.at(u0, 0.05, 0), s.at(u0, 0.05, -deep), s.at(u0, y1, -deep), s.at(u0, y1, 0), r, WALL);
  m.quad(s.at(u1, 0.05, -deep), s.at(u1, 0.05, 0), s.at(u1, y1, 0), s.at(u1, y1, -deep), r, WALL);
  m.quad(s.at(u0, y1, -deep), s.at(u1, y1, -deep), s.at(u1, y1, 0), s.at(u0, y1, 0), r, WALL);
  m.quad(s.at(u0, 0.05, 0), s.at(u1, 0.05, 0), s.at(u1, 0.05, -deep), s.at(u0, 0.05, -deep), C.slab);
  for (let k = 0; k < n; k++) {
    const y = 0.05 + k * h, pane = k === Math.floor(n * 0.6);
    face(m, s, u0, u1, y, y + h - 0.06, -deep, pane ? C.skyLow : X.door, OWN, pane ? C.skyTop : X.door);
    face(m, s, u0, u1, y + h - 0.06, y + h, -deep, X.doorDark);
  }
  for (const [a, b] of [[u0 - 0.28, u0], [u1, u1 + 0.28]]) {
    for (let k = 0; k < 4; k++) plank(m, s, a, b, k * 0.4, (k + 1) * 0.4, 0, 0.16, k % 2 ? X.black : X.yellow);
    plank(m, s, a, b, 1.6, y1 + 0.05, 0, 0.08, X.steelDark);
  }
  if (roofed) {
    const a = s.at(u0 - 0.4, y1 + 0.3, 1.2), b = s.at(u1 + 0.4, y1 + 0.3, 1.2);
    m.quad(a, b, s.at(u1 + 0.4, y1 + 0.55, 0), s.at(u0 - 0.4, y1 + 0.55, 0), shade(0.95), ROOF);
    plank(m, s, u0 - 0.4, u1 + 0.4, y1 + 0.18, y1 + 0.3, 0, 1.2, X.steelDark);
  }
}

/** Wall of a hall from the ground to y1 with docks in front and a band of windows below the eaves. */
function hallWall(m: Mass, plan: BuildingPlan, w: Wing, s: Side, y1: number, seed: number) {
  const works = w.look === 'works', deep = 0.25, free = (u: number, y: number) => !inOther(plan, w, s.at(u, y, 0.4));
  const bay = works ? 3.6 : 4.8, n = Math.max(1, Math.round(s.len / bay)), step = s.len / n;
  const split = Math.min(4.6, y1 - 1.7);
  const low: Opening[] = [], docks: [number, number][] = [], high: Opening[] = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * step;
    if (free(u - 1.2, 1.5) && free(u + 1.2, 1.5)) {
      const middle = i === Math.floor(n / 2), gate = s.k === FRONT && (works ? middle : n < 3 || i % 4 !== 3);
      if (gate) docks.push([u - Math.min(1.75, step / 2 - 0.45), u + Math.min(1.75, step / 2 - 0.45)]);
      else if (!works && s.k === FRONT) low.push({ u0: u - 0.55, u1: u + 0.55, y0: 0.3, y1: 2.45, kind: 'door', cols: 1, rows: 1 });
      else if (works) low.push({ u0: u - 1.05, u1: u + 1.05, y0: 1.1, y1: split - 0.35, kind: 'glass', cols: 3, rows: 3, sill: true });
    }
    // tall works get further rows of large windows, halls one band below the eaves
    if (free(u, y1 - 0.8)) {
      if (!works) high.push({ u0: u - step / 2 + 0.25, u1: u + step / 2 - 0.25, y0: y1 - 1.35, y1: y1 - 0.45, kind: 'glass', cols: 3, rows: 1 });
      else if (y1 - split > 2.6) high.push({ u0: u - 1.05, u1: u + 1.05, y0: split + 0.5, y1: Math.min(y1 - 0.7, split + 5), kind: 'glass', cols: 3, rows: 3, sill: true });
    }
  }
  plank(m, s, 0, s.len, -1, 0.05, -0.05, 0.02, C.plinth);
  // the lower part: strips between the openings
  const at = [...docks.map(([a, b]) => ({ a, b, o: undefined as Opening | undefined })), ...low.map((o) => ({ a: o.u0, b: o.u1, o }))].sort((p, q) => p.a - q.a);
  let u = 0;
  const body = works ? PLAIN : shade(0.96), gateTop = Math.min(3.9, split - 0.2);
  const strip = (a: number, b: number) => {
    face(m, s, a, b, 0.05, 0.9, 0, works ? shade(0.8) : C.concrete, works ? WALL : OWN);
    face(m, s, a, b, 0.9, split, 0, body, WALL);
  };
  for (const { a, b, o } of at) {
    strip(u, a);
    if (o) {
      // the opening itself with the pieces above and below it, moved to the left end of its own little wall
      const part: Side = { k: s.k, len: b - a, at: (v, y, out) => s.at(a + v, y, out) };
      wall(m, part, 0.05, split, [{ ...o, u0: 0, u1: b - a }], body, WALL, works ? C.dark : C.white, seed + s.k, 0.16);
    } else {
      face(m, s, a, b, gateTop, split, 0, body, WALL);
      dock(m, s, a, b, gateTop, deep, !works);
    }
    u = b;
  }
  strip(u, s.len);
  if (!works) {
    // coloured band and ribs of the metal cladding
    wall(m, s, split, y1, high, body, WALL, C.dark, seed + s.k * 3, 0.12);
    const ribs = Math.max(2, Math.round(s.len / 1.6));
    for (let i = 0; i <= ribs; i++) {
      const v = Math.max(0.06, Math.min(s.len - 0.06, (i / ribs) * s.len));
      if (split + 0.7 < y1 - 1.5) plank(m, s, v - 0.05, v + 0.05, split + 0.6, y1 - 1.45, 0, 0.06, shade(0.86), WALL);
    }
    plank(m, s, -0.06, s.len + 0.06, split, split + 0.6, -0.06, 0.08, shade(0.95), ROOF);
    return;
  }
  wall(m, s, split, y1, high, PLAIN, WALL, C.dark, seed + s.k * 3, 0.16);
  // pilasters and a dentilled cornice
  for (let i = 0; i <= n; i++) {
    const v = Math.max(0.2, Math.min(s.len - 0.2, i * step));
    if (docks.some(([a, b]) => v > a - 0.5 && v < b + 0.5) || !free(v, 1)) continue;
    plank(m, s, v - 0.2, v + 0.2, 0.05, y1 - 0.35, 0, 0.16, shade(0.9), WALL);
  }
  plank(m, s, -0.1, s.len + 0.1, y1 - 0.35, y1, -0.1, 0.22, C.stone);
}

/** Saw-tooth roof: glass on the steep sides, metal sheets on the slopes. */
function sawRoof(m: Mass, w: Wing, y: number, seed: number) {
  const n = Math.max(2, Math.round((w.x1 - w.x0) / SAW.tooth)), t = (w.x1 - w.x0) / n, h = SAW.rise, e = 0.25;
  for (let i = 0; i < n; i++) {
    const a = w.x0 + i * t, b = a + t, c = shade(0.88 + 0.14 * hash(seed, i));
    m.quad([a, y + 0.05, w.z1 + e], [b, y + h, w.z1 + e], [b, y + h, w.z0 - e], [a, y + 0.05, w.z0 - e], c, ROOF);
    // the glazed side faces +x
    const s: Side = { k: 1, len: w.z1 - w.z0, at: (u, v, out) => [b + out, v, w.z1 - u] };
    const cells = Math.max(2, Math.round(s.len / 2.4)), cell = s.len / cells;
    face(m, s, 0, s.len, y, y + 0.35, 0, shade(0.8), ROOF);
    face(m, s, 0, s.len, y + h - 0.2, y + h, 0, shade(0.8), ROOF);
    for (let k = 0; k < cells; k++) {
      face(m, s, k * cell, k * cell + 0.12, y + 0.35, y + h - 0.2, 0, C.white);
      face(m, s, k * cell + 0.12, (k + 1) * cell, y + 0.35, y + h - 0.2, 0, C.skyLow, OWN, C.skyTop);
    }
    // gables, with the narrow edge of the sheets above them
    m.tri([a, y, w.z1], [b, y, w.z1], [b, y + h, w.z1], PLAIN, WALL);
    m.tri([b, y, w.z0], [a, y, w.z0], [b, y + h, w.z0], PLAIN, WALL);
    m.quad([a, y - 0.12, w.z1 + e], [b, y + h - 0.17, w.z1 + e], [b, y + h, w.z1 + e], [a, y + 0.05, w.z1 + e], C.white);
    m.quad([b, y + h - 0.17, w.z0 - e], [a, y - 0.12, w.z0 - e], [a, y + 0.05, w.z0 - e], [b, y + h, w.z0 - e], C.white);
  }
}

/** skylights, fans and pipes on a flat roof */
function hallRoofPlant(m: Mass, plan: BuildingPlan, w: Wing, y: number, seed: number) {
  const a = w.x1 - w.x0, b = w.z1 - w.z0, clear = (x: number, z: number, r: number) => !plan.drums?.some((d) => d.y0 > 0 && Math.hypot(d.x - x, d.z - z) < d.r * 1.5 + r);
  if (a < 6 || b < 6) return;
  const n = Math.max(1, Math.floor(a / 5.5));
  for (let i = 0; i < n; i++) {
    const x = w.x0 + ((i + 0.5) * a) / n, z = (w.z0 + w.z1) / 2 + b * 0.1;
    if (i % 3 === 2 || !clear(x, z, 2)) {
      // fan with a round housing
      const q = w.z0 + b * 0.28;
      if (!clear(x, q, 1.2)) continue;
      m.box(x - 0.9, x + 0.9, y, y + 0.6, q - 0.9, q + 0.9, X.steelDark);
      drum(m, x, q, 0.7, 0.7, y + 0.6, y + 1.1, 10, X.steel, OWN, true);
      drum(m, x, q, 0.3, 0.3, y + 1.1, y + 1.2, 8, X.black, OWN, true);
      continue;
    }
    // skylight: a small glazed ridge
    const hw = 0.95, l = b * 0.22, k = y + 0.35, r = y + 1;
    m.box(x - hw, x + hw, y, k, z - l, z + l, C.white);
    m.quad([x + hw, k, z + l], [x + hw, k, z - l], [x, r, z - l], [x, r, z + l], C.skyLow, OWN, C.skyTop);
    m.quad([x - hw, k, z - l], [x - hw, k, z + l], [x, r, z + l], [x, r, z - l], C.skyLow, OWN, C.skyTop);
    m.tri([x - hw, k, z + l], [x + hw, k, z + l], [x, r, z + l], C.white, OWN);
    m.tri([x + hw, k, z - l], [x - hw, k, z - l], [x, r, z - l], C.white, OWN);
  }
  if (hash(seed, 3) > 0.35 && clear(w.x0 + a * 0.2, w.z0 + b * 0.2, 1.6)) {
    const x = w.x0 + a * 0.2, z = w.z0 + b * 0.18;
    m.box(x - 1.4, x + 1.4, y, y + 1.5, z - 0.9, z + 0.9, X.pipe);
    m.box(x - 1.2, x + 1.2, y + 1.5, y + 1.6, z - 0.7, z + 0.7, X.steelDark);
  }
}

/** two or three storeys of offices with ribbon windows and a glass entrance */
function bureau(m: Mass, plan: BuildingPlan, w: Wing, seed: number) {
  for (const s of sides(w)) {
    plank(m, s, 0, s.len, -1, 0.05, -0.05, 0.02, C.plinth);
    const n = Math.max(1, Math.round(s.len / 3)), step = s.len / n;
    for (let f = 0; f < w.floors; f++) {
      const y0 = f * w.floor + (f ? 0 : 0.05), y1 = (f + 1) * w.floor, base = f * w.floor, list: Opening[] = [];
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * step;
        if (inOther(plan, w, s.at(u, y0 + 1.5, 0.4))) continue;
        const entrance = f === 0 && s.k === FRONT && i === Math.floor(n / 2);
        list.push(entrance ? { u0: u - 1.1, u1: u + 1.1, y0: 0.12, y1: 2.6, kind: 'glass', cols: 2, rows: 1 }
          : { u0: u - step / 2 + 0.12, u1: u + step / 2 - 0.12, y0: base + 1, y1: base + 2.6, kind: 'glass', cols: 2, rows: 1 });
        if (entrance) plank(m, s, u - 1.7, u + 1.7, 2.85, 3.05, 0, 1.2, shade(0.95), ROOF);
      }
      wall(m, s, y0, y1, list, shade(1.04), WALL, C.dark, seed + f * 5 + s.k, 0.18);
      plank(m, s, -0.05, s.len + 0.05, y1 - 0.18, y1, -0.05, 0.08, C.white);
    }
  }
}

/** Aircraft hangar: the whole front is one row of tall sliding doors. */
function hangar(m: Mass, w: Wing, y1: number, seed: number) {
  for (const s of sides(w)) {
    plank(m, s, 0, s.len, -0.5, 0.05, -0.05, 0.02, C.plinth);
    const ribs = Math.round(s.len / 4);
    if (s.k === FRONT) {
      const u0 = 3, u1 = s.len - 3, top = y1 - 3, n = 8, d = (u1 - u0) / n;
      for (const [a, b] of [[0, u0], [u1, s.len]]) face(m, s, a, b, 0.05, y1, 0, shade(0.96), WALL);
      face(m, s, u0, u1, top, y1, 0, shade(0.96), WALL);
      m.quad(s.at(u0, 0.05, 0), s.at(u0, 0.05, -0.8), s.at(u0, top, -0.8), s.at(u0, top, 0), X.steelDark);
      m.quad(s.at(u1, 0.05, -0.8), s.at(u1, 0.05, 0), s.at(u1, top, 0), s.at(u1, top, -0.8), X.steelDark);
      m.quad(s.at(u0, top, -0.8), s.at(u1, top, -0.8), s.at(u1, top, 0), s.at(u0, top, 0), X.steelDark);
      m.quad(s.at(u0, 0.05, 0), s.at(u1, 0.05, 0), s.at(u1, 0.05, -0.8), s.at(u0, 0.05, -0.8), C.slab);
      // the leaves stand in two tracks, one behind the other
      for (let i = 0; i < n; i++) {
        const a = u0 + i * d, b = a + d, out = i % 2 ? -0.7 : -0.35, win = top * 0.55;
        plank(m, s, a, b, 0.05, win, -0.8, out, i % 2 ? X.doorDark : X.door);
        plank(m, s, a, b, win + 1.8, top, -0.8, out, i % 2 ? X.doorDark : X.door);
        face(m, s, a, a + 0.4, win, win + 1.8, out, X.steelDark);
        face(m, s, a + 0.4, b - 0.4, win, win + 1.8, out, C.skyLow, OWN, C.skyTop);
        face(m, s, b - 0.4, b, win, win + 1.8, out, X.steelDark);
        plank(m, s, a, b, 0.05, 0.5, out, out + 0.05, i % 2 ? X.black : X.yellow);
      }
      plank(m, s, 0, s.len, top + 0.4, top + 1.1, 0, 0.12, shade(0.95), ROOF);
      continue;
    }
    const list: Opening[] = [];
    for (let i = 0; i < ribs; i++) list.push({ u0: (i * s.len) / ribs + 0.4, u1: ((i + 1) * s.len) / ribs - 0.4, y0: y1 - 3.4, y1: y1 - 1.6, kind: 'glass', cols: 2, rows: 1 });
    wall(m, s, 0.05, y1, list, shade(0.96), WALL, C.dark, seed + s.k, 0.2);
    for (let i = 0; i <= ribs; i++) {
      const v = Math.max(0.2, Math.min(s.len - 0.2, (i * s.len) / ribs));
      plank(m, s, v - 0.18, v + 0.18, 0.05, y1 - 0.2, 0, 0.3, shade(0.84), WALL);
    }
    plank(m, s, 0, s.len, 5, 5.7, 0, 0.12, shade(0.95), ROOF);
  }
}

export function buildHall(m: Mass, plan: BuildingPlan, seed: number) {
  plan.wings.forEach((w, i) => {
    const y = wallHeight(w), k = seed + i * 23;
    if (w.look === 'bureau') bureau(m, plan, w, k);
    else if (w.look === 'hangar') hangar(m, w, y, k);
    else for (const s of sides(w)) hallWall(m, plan, w, s, y, k);
    if (w.roof === 'saw') sawRoof(m, w, y, k);
    else roof(m, w, y, k);
    if (w.roof === 'flat' && w.look !== 'bureau') hallRoofPlant(m, plan, w, y, k);
  });
  const brick = plan.wings[0].look === 'works';
  for (const d of plan.drums ?? []) {
    if (d.kind === 'silo') silo(m, d.x, d.z, d.r, d.y1);
    else stack(m, d.x, d.z, d.r, d.y0, d.y1, brick);
  }
}

// ------------------------------------------------------------------ plant between the halls

/** height of the cooling tower and radius of its mouth (m) */
export const COOLING_TOWER = { height: 27, mouth: 4.3 };

const PLANT: Record<string, { unit: number; build: (m: Mass) => void }> = {
  // round tank on six legs
  'ind-water-tower': {
    unit: 12,
    build: (m) => {
      const legs = Array.from({ length: 6 }, (_, k): [number, number] => [Math.sin((k * Math.PI) / 3), Math.cos((k * Math.PI) / 3)]);
      legs.forEach(([a, b], k) => {
        const [c, d] = legs[(k + 1) % 6];
        m.box(a * 4.7 - 0.45, a * 4.7 + 0.45, -0.5, 0.5, b * 4.7 - 0.45, b * 4.7 + 0.45, C.plinth);
        bar(m, [a * 4.7, 0.3, b * 4.7], [a * 3.4, 16.4, b * 3.4], 0.2, X.steel);
        for (const [y, r] of [[5.5, 4.28], [11, 3.84]]) bar(m, [a * r, y, b * r], [c * r, y, d * r], 0.1, X.steelDark);
        bar(m, [a * 4.28, 5.5, b * 4.28], [c * 3.84, 11, d * 3.84], 0.06, X.steelDark);
      });
      drum(m, 0, 0, 0.55, 0.55, 0, 15.5, 8, X.steelDark);
      drum(m, 0, 0, 0.6, 4.4, 14.6, 17, 14, X.blue);
      ring(m, 0, 0, 5.2, 4.4, 17, 14, X.steelDark);
      ring(m, 0, 0, 5.2, 4.4, 16.9, 14, X.steelDark, false);
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2, b = ((k + 1) / 14) * Math.PI * 2;
        for (const y of [17.55, 18.1]) bar(m, [Math.sin(a) * 5.15, y, Math.cos(a) * 5.15], [Math.sin(b) * 5.15, y, Math.cos(b) * 5.15], 0.035, X.steelDark);
        bar(m, [Math.sin(a) * 5.15, 17, Math.cos(a) * 5.15], [Math.sin(a) * 5.15, 18.1, Math.cos(a) * 5.15], 0.04, X.steelDark);
      }
      drum(m, 0, 0, 4.4, 4.4, 17, 20, 14, X.white);
      drum(m, 0, 0, 4.42, 4.42, 20, 21, 14, X.blue);
      drum(m, 0, 0, 4.4, 4.4, 21, 23, 14, X.white);
      drum(m, 0, 0, 4.6, 0.5, 23, 25.6, 14, X.blue);
      ring(m, 0, 0, 4.6, 4.3, 23, 14, X.blue, false);
      drum(m, 0, 0, 0.5, 0.4, 25.6, 26.6, 8, X.steelDark, OWN, true);
      ladder(m, 0, 4.85, 0.5, 17);
    },
  },
  // cooling tower: a waist two thirds up, legs around the air inlet
  'ind-chimney-large': {
    unit: 11,
    build: (m) => {
      const n = 20, H = COOLING_TOWER.height, at = (y: number) => 3.9 * Math.hypot(1, (y - H * 0.75) / (H * 0.66)) - 0.02;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, b = ((k + 1) / n) * Math.PI * 2, r0 = at(0) + 0.1, r1 = at(2.6);
        bar(m, [Math.sin(a) * r0, 0, Math.cos(a) * r0], [Math.sin(b) * r1, 2.7, Math.cos(b) * r1], 0.13, X.concreteDark);
        bar(m, [Math.sin(b) * r0, 0, Math.cos(b) * r0], [Math.sin(a) * r1, 2.7, Math.cos(a) * r1], 0.13, X.concreteDark);
      }
      drum(m, 0, 0, at(0) + 0.3, at(0) + 0.3, -0.5, 0.35, n, C.plinth, OWN, true);
      drum(m, 0, 0, at(0) - 1.2, at(0) - 1.4, 0.35, 2.8, n, X.black);
      const k = 9;
      for (let i = 0; i < k; i++) {
        const y0 = 2.6 + ((H - 2.6) * i) / k, y1 = 2.6 + ((H - 2.6) * (i + 1)) / k;
        drum(m, 0, 0, at(y0), at(y1), y0, y1, n, i === k - 1 ? X.red : i === k - 2 ? X.white : i % 2 ? X.concrete : new THREE.Color('#bcb8ae'));
      }
      ring(m, 0, 0, at(H), at(H) - 0.35, H, n, X.concrete);
      bore(m, 0, 0, at(H - 5) - 0.35, at(H) - 0.35, H - 5, H, n, X.concreteDark);
    },
  },
  // tall slim chimney
  'ind-chimney-medium': {
    unit: 16,
    build: (m) => {
      m.box(-3.4, 3.4, -0.5, 4, -3.4, 3.4, X.concreteDark);
      m.box(-3.55, 3.55, 4, 4.3, -3.55, 3.55, C.slab);
      const H = 38, n = 12, at = (t: number) => 2.4 - 0.95 * t, cols = [X.concrete, X.concrete, X.concrete, X.red, X.white, X.red, X.white, X.red], cuts = [0, 0.2, 0.4, 0.58, 0.68, 0.78, 0.88, 0.95, 1];
      cols.forEach((c, i) => drum(m, 0, 0, at(cuts[i]), at(cuts[i + 1]), 4.3 + (H - 4.3) * cuts[i], 4.3 + (H - 4.3) * cuts[i + 1], n, c));
      for (const t of [0.4, 0.78]) {
        const y = 4.3 + (H - 4.3) * t;
        drum(m, 0, 0, at(t) + 0.7, at(t) + 0.7, y - 0.12, y, n, X.steelDark, OWN, true);
        ring(m, 0, 0, at(t) + 0.7, at(t), y - 0.12, n, X.steelDark, false);
      }
      ring(m, 0, 0, at(1), at(1) - 0.3, H, n, X.steelDark);
      bore(m, 0, 0, at(1) - 0.3, at(1) - 0.3, H - 2, H, n, X.black);
      ladder(m, 0, 2.55, 4.3, 17);
    },
  },
  // three upright tanks in a low basin with pipes (12 × 13.3 m)
  'ind-detail-tank-large': {
    unit: 8,
    build: (m) => {
      const n = 16;
      for (const [x0, x1, z0, z1] of [[-5.9, 5.9, 6.2, 6.5], [-5.9, 5.9, -6.5, -6.2], [-5.9, -5.6, -6.2, 6.2], [5.6, 5.9, -6.2, 6.2]]) m.box(x0, x1, -0.5, 0.8, z0, z1, X.concrete);
      m.box(-5.6, 5.6, -0.5, 0.06, -6.2, 6.2, X.concreteDark);
      for (const [x, z, r, h, c] of [[-1.7, 2.3, 3.4, 6.2, X.white], [-2.5, -3.6, 2.2, 7.2, X.pipe], [2.7, -3.3, 2.5, 5.2, X.white]] as const) {
        drum(m, x, z, r, r, 0.06, h * 0.55, n, c);
        drum(m, x, z, r, r, h * 0.55, h * 0.7, n, shade(0.95), ROOF);
        drum(m, x, z, r, r, h * 0.7, h, n, c);
        drum(m, x, z, r, 0.3, h, h + r * 0.16, n, X.steelDark, OWN, true);
        bar(m, [x + r, 0.5, z], [4.6, 0.5, z], 0.14, X.yellow);
      }
      bar(m, [4.6, 0.5, -5.4], [4.6, 0.5, 5.2], 0.16, X.yellow);
      bar(m, [4.6, 0.5, 5.2], [4.6, 2.4, 5.2], 0.16, X.yellow);
      m.box(3.7, 5.2, 0.06, 1.3, 3.2, 4.6, X.blue);
      ladder(m, -1.7, 5.85, 0.06, 6.4);
    },
  },
};

export const isPlantModel = (model: string) => model in PLANT;
export const INDUSTRY_PROPS = Object.keys(PLANT);

/** Geometry in model units, like the buildings. */
export function plantGeometry(model: string) {
  const m = new Mass(), p = PLANT[model];
  p.build(m);
  return m.geometry(1 / p.unit);
}

/** Wind turbine, 32 m to the hub: mast with the nacelle, and the rotor that turns about the x axis at `hub`. */
export function windTurbine() {
  const mast = new Mass(), rotor = new Mass(), n = 12, H = 32;
  drum(mast, 0, 0, 2.1, 2.1, -0.5, 0.4, n, C.plinth, OWN, true);
  drum(mast, 0, 0, 1.25, 0.95, 0.4, 14, n, X.white);
  drum(mast, 0, 0, 0.95, 0.6, 14, H - 0.6, n, X.white);
  mast.box(-1.6, 3, H - 0.8, H + 0.9, -0.85, 0.85, X.white, OWN, true);
  mast.box(2.2, 2.4, H + 0.9, H + 1.9, -0.05, 0.05, X.steelDark);
  // hub and three twisted blades in the plane x = 0
  const at = (r: number, k: number, x: number): V3 => [x, Math.cos((k / 10) * Math.PI * 2) * r, Math.sin((k / 10) * Math.PI * 2) * r];
  for (let k = 0; k < 10; k++) {
    rotor.quad(at(0.75, k, 0.6), at(0.75, k + 1, 0.6), at(0.7, k + 1, -0.5), at(0.7, k, -0.5), X.white);
    rotor.tri(at(0.7, k, -0.5), at(0.7, k + 1, -0.5), [-1.3, 0, 0], X.white, OWN);
  }
  for (let b = 0; b < 3; b++) {
    const a = (b * Math.PI * 2) / 3, turn = ([x, y, z]: V3): V3 => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    // stations along the blade: distance, half depth in front of and behind its axis, thickness, twist
    const st = [[0.5, 0.3, 0.3, 0.22, 0], [2.6, 0.35, 1.05, 0.2, 0.5], [8, 0.25, 0.7, 0.1, 0.22], [13.5, 0.12, 0.28, 0.04, 0.05]];
    const rim = ([y, f, r, t, w]: number[]): V3[] => [[0, -f], [t, 0.1 * r], [0, r], [-t, 0.1 * r]].map(([x, z]) => turn([x * Math.cos(w) - z * Math.sin(w), y, x * Math.sin(w) + z * Math.cos(w)]));
    for (let i = 0; i < 3; i++) {
      const p = rim(st[i]), q = rim(st[i + 1]);
      for (let k = 0; k < 4; k++) {
        const l = (k + 1) % 4, c = i === 2 ? X.red : X.white;
        rotor.quad(p[l], p[k], q[k], q[l], c);
      }
    }
    const e = rim(st[3]);
    rotor.quad(e[3], e[2], e[1], e[0], X.red);
  }
  return { mast: mast.geometry(1), rotor: rotor.geometry(1), hub: new THREE.Vector3(-2, H, 0) };
}
