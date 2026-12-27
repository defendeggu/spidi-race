import * as THREE from 'three';
import { lowGraphics } from '../quality';
import { between, both, endCap, hingeAt, planform, ribAt, wing, type Cut, type Rib, type Row } from './loft';
import { Brush, canvas, keep, lacquer, type Kit, type Pt, type Swap } from './skin';

/** Wings and tails with moving surfaces, taken over from Spidi Flight. */
export interface WingShape {
  rows: Row[];
  y: number;
  dihedral: number;
  thick: number;
  round?: number;
  /** begins at this distance from the middle, so that it does not run through the cabin */
  from?: number;
  /** share of the chord in front of flaps and ailerons */
  cut: number;
  flap?: Pt;
  aileron?: Pt;
  camber?: number;
  /** colour of cut ends */
  edge: string;
  /** the brush paints in (across, back) seen from above */
  paint: (b: Brush) => void;
  under?: (b: Brush) => void;
  /** distance of the rows of rivets, 0 = none */
  ribs?: number;
}
export interface StabShape {
  rows: Row[];
  y: number;
  hinge: number;
  color: string;
  elevator?: string;
  round?: number;
  dihedral?: number;
  thick?: number;
}
export interface FinShape {
  /** rows from the bottom up: height, leading edge, trailing edge, thickness in metres */
  rows: [y: number, le: number, te: number, t: number][];
  hinge: (y: number) => number;
  paint: (b: Brush) => void;
}
type Shine = { shine?: number; roughness?: number };
const WALL = '#3a3d42';

/** Pivot along the line from p to q: what goes into `back` stays where it was built and turns about the line. */
function hingeLine(p: THREE.Vector3, line: THREE.Vector3, axis: THREE.Vector3, parent: THREE.Object3D) {
  const hinge = new THREE.Group(), turn = new THREE.Group(), back = new THREE.Group();
  hinge.position.copy(p);
  hinge.quaternion.setFromUnitVectors(axis, line);
  back.quaternion.copy(hinge.quaternion).invert();
  back.position.copy(p).negate().applyQuaternion(back.quaternion);
  turn.add(back);
  hinge.add(turn);
  parent.add(hinge);
  return { turn, back };
}

export function buildWing(kit: Kit, root: THREE.Object3D, w: WingShape, swap: Swap = keep, shine: Shine = {}) {
  const ribs = both(planform(w.rows, { thick: w.thick, dihedral: w.dihedral, round: w.round, y: w.y })), b = w.rows[w.rows.length - 1][0], z0 = Math.min(...w.rows.map((r) => r[1])), z1 = Math.max(...w.rows.map((r) => r[2])), camber = w.camber ?? 0.02;
  const uv = (x: number, z: number): Pt => [x / (2 * b) + 0.5, 1 - (z - z0) / (z1 - z0)], size = lowGraphics ? 1024 : 2048;
  const skin = (paint: (q: Brush) => void) => lacquer({ ...shine, map: canvas(size, size / 8, (c, cw, ch) => {
    const q = new Brush(c, cw, ch, { a0: -b, a1: b, b0: z1, b1: z0 }, false, swap);
    paint(q);
    // the edges of flaps and ailerons
    const half = planform(w.rows, { thick: w.thick, round: w.round }), back = (x: number, c: number): Pt => { const r = ribAt(half, Math.abs(x)); return [x, r.le + c * r.chord]; };
    for (const m of [w.flap, w.aileron]) if (m) for (const s of [-1, 1]) q.line('rgba(12,18,30,0.4)', 0.006, [back(s * m[0], 1.02), back(s * m[0], w.cut), back(s * m[1], w.cut), back(s * m[1], 1.02)]);
    // rows of rivets, or ribs under the fabric
    const step = w.ribs ?? 0.6;
    if (step) q.joints(Array.from({ length: Math.floor((2 * b) / step) }, (_, i) => -b + (i + 0.5) * step), [], w.ribs ? 0.75 : 0.45);
  }) });
  const top = skin(w.paint), under = skin(w.under ?? w.paint), from = w.from ?? 0, flaps: THREE.Object3D[] = [], ailerons: THREE.Object3D[] = [];
  const piece = (x0: number, x1: number, c0: number, c1: number, parent: THREE.Object3D) => {
    const part = between(ribs, x0, x1), g = wing(part, c0, c1, camber, uv);
    kit.mesh(g.upper, top, parent);
    kit.mesh(g.lower, under, parent);
    if (g.wall) kit.put(g.wall, swap(w.edge), 'matt', parent);
    for (const r of [part[0], part[part.length - 1]]) kit.put(endCap(r, c0, c1, camber), swap(w.edge), 'gloss', parent);
  };
  // moving parts from the inside out, the rest of the trailing edge is fixed
  const moving = [w.flap && { at: w.flap, list: flaps }, w.aileron && { at: w.aileron, list: ailerons }].filter((m) => !!m);
  if (!from) piece(-b, b, 0, w.cut, root);
  for (const s of [-1, 1]) {
    const span = (p: number, q: number): Pt => (s < 0 ? [-q, -p] : [p, q]);
    if (from) piece(...span(from, b), 0, w.cut, root);
    let x = from;
    for (const { at: [x0, x1], list } of moving) {
      if (x0 - x > 0.08) piece(...span(x, x0 - 0.005), w.cut, 1, root);
      x = x1 + 0.005;
      const r0 = ribAt(ribs, s * x0), r1 = ribAt(ribs, s * x1);
      const p = new THREE.Vector3(s * x0, r0.y + 0.02 * r0.chord, r0.le + w.cut * r0.chord), q = new THREE.Vector3(s * x1, r1.y + 0.02 * r1.chord, r1.le + w.cut * r1.chord);
      const { turn, back } = hingeLine(p, q.sub(p).multiplyScalar(s).normalize(), new THREE.Vector3(1, 0, 0), root);
      piece(...span(x0, x1), w.cut, 1, back);
      list.push(turn);
    }
    if (b - x > 0.02) piece(...span(x, b), w.cut, 1, root);
  }
  return { flaps, ailerons };
}

/** Tailplane; returns the elevator. */
export function buildStab(kit: Kit, root: THREE.Object3D, t: StabShape, swap: Swap = keep) {
  const ribs = both(planform(t.rows, { thick: t.thick ?? 0.085, round: t.round, y: t.y, dihedral: t.dihedral })), cut = hingeAt(() => t.hinge) as (r: Rib) => number, elevator = new THREE.Group();
  const h = wing(ribs, 0, cut, 0);
  kit.put([h.upper, h.lower], swap(t.color));
  elevator.position.set(0, t.y, t.hinge);
  const tip = t.rows[t.rows.length - 1][0] - 0.01, e = wing(between(ribs, -tip, tip), (r) => Math.min(0.98, cut(r) + 0.003), 1, 0);
  for (const g of [e.upper, e.lower]) kit.put(g.translate(0, -t.y, -t.hinge), swap(t.elevator ?? t.color), 'gloss', elevator);
  kit.put(e.wall!.translate(0, -t.y, -t.hinge), swap(t.color), 'matt', elevator);
  root.add(elevator);
  return elevator;
}

/** Fin: a wing standing up, painted differently for the two sides; returns the rudder. */
export function buildFin(kit: Kit, root: THREE.Object3D, f: FinShape, swap: Swap = keep, shine: Shine = {}) {
  const first = f.rows[0][0], last = f.rows[f.rows.length - 1][0], z0 = Math.min(...f.rows.map((r) => r[1])), z1 = Math.max(...f.rows.map((r) => r[2]));
  const ribs: Rib[] = f.rows.map(([y, le, te, d]) => ({ at: y, le, chord: te - le, thick: d / (te - le), y: 0 })), over = (last - first) * 0.012;
  ribs.push({ ...ribs[ribs.length - 1], at: last + over, thick: 0.004 });
  ribs.unshift({ ...ribs[0], at: first - over, thick: 0.004 });
  const y1 = last + over, y0 = first - over, uv = (y: number, z: number): Pt => [(z - z0) / (z1 - z0), (y - y0) / (y1 - y0)];
  const paint = [false, true].map((right) => lacquer({ ...shine, map: canvas(512, 512, (c, cw, ch) => {
    const b = new Brush(c, cw, ch, { a0: z0, a1: z1, b0: y0, b1: y1 }, right, swap);
    f.paint(b);
    b.joints([], [y0 + (y1 - y0) * 0.45, y0 + (y1 - y0) * 0.72], 0.6);
  }) }));
  const line: Cut = hingeAt(f.hinge), fixed = wing(ribs, 0, line, 0, uv), moving = wing(ribs, (r) => Math.min(0.98, (line as (r: Rib) => number)(r) + 0.002), 1, 0, uv);
  // after standing up the upper side (+y) looks to −x: left; the hinge may lean
  [fixed.upper, fixed.lower].forEach((g, i) => kit.mesh(g.rotateZ(Math.PI / 2), paint[i], root));
  const { turn, back } = hingeLine(new THREE.Vector3(0, first, f.hinge(first)), new THREE.Vector3(0, last - first, f.hinge(last) - f.hinge(first)).normalize(), new THREE.Vector3(0, 1, 0), root);
  [moving.upper, moving.lower].forEach((g, i) => kit.mesh(g.rotateZ(Math.PI / 2), paint[i], back));
  kit.put(moving.wall!.rotateZ(Math.PI / 2), WALL, 'matt', back);
  return turn;
}
