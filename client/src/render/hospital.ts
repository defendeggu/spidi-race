import * as THREE from 'three';
import { getCar, helicopterPads, HOSPITAL_ROOF as ROOF, hospitalLayout, type Ambulance, type CarSpec, type TownMap } from '@spidi/shared';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeParts, Parts } from './bodywork';
import { CarVisual } from './carModel';

/**
 * The hospital (Spital) made unmistakable: a big sign on the facade and lettering on the roof,
 * "NOTFALL" over the ambulance bay, a blue H road sign on the sidewalk and a helipad on the roof.
 * Positions in model units of the hospital tower (see shared/townHospital), as in its plan (shared/buildingPlans).
 */

/** height of the canopy over the ambulance bay (model units above the base; ROOF: the main roof) */
const CANOPY = 0.4;
const RED = '#d0202a';

function signTexture(text: string, opts: { bg: string; fg: string; cross?: string; w?: number; h?: number }) {
  const w = opts.w ?? 1024, h = opts.h ?? 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = opts.bg;
  g.fillRect(0, 0, w, h);
  let x = w / 2;
  if (opts.cross) {
    // a cross in a square on the left, the text to the right of it
    const s = h * 0.62, cx = h * 0.55, cy = h / 2, t = s / 3;
    g.fillStyle = opts.cross;
    g.fillRect(cx - t / 2, cy - s / 2, t, s);
    g.fillRect(cx - s / 2, cy - t / 2, s, t);
    x = (w + h) / 2;
  }
  g.fillStyle = opts.fg;
  g.font = `bold ${Math.round(h * 0.62)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, h / 2 + h * 0.03);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Round landing pad with the H, for the roof and the airfield. */
export function helipadTexture() {
  const s = 512, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, s, s);
  g.fillStyle = '#3c4048';
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.49, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#f4f4f0';
  g.lineWidth = s * 0.035;
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#f4f4f0';
  g.font = `bold ${s * 0.5}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('H', s / 2, s / 2 + s * 0.02);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Signs, lettering and helipad of the hospital (an empty group if the town has none). */
export function hospitalDecor(town: TownMap) {
  const group = new THREE.Group();
  const h = hospitalLayout(town);
  if (!h) return group;
  const b = h.building, s = b.scale;
  // everything is built in the model frame (metres, origin at the model centre on the ground) and turned with it
  group.position.set(b.x, 0, b.z);
  group.rotation.y = b.rot;
  const panel = (tex: THREE.Texture, w: number, hh: number, x: number, y: number, z: number, back = false, lit = true) => {
    const mat = lit ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshLambertMaterial({ map: tex });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), mat);
    m.position.set(x, y, z);
    if (back) m.rotation.y = Math.PI;
    group.add(m);
    return m;
  };
  const spital = signTexture('SPITAL', { bg: '#ffffff', fg: RED, cross: RED });
  // on the facade towards the street, high up, and on the back
  panel(spital, 13, 3.25, 0.3 * s, ROOF * s - 3.6, 0.91 * s + 0.35);
  panel(spital, 13, 3.25, 0.3 * s, ROOF * s - 3.6, -0.73 * s - 0.35, true);
  // big lettering standing on the roof (both sides), on two posts
  const frame = new THREE.MeshLambertMaterial({ color: '#555b63' });
  const board = new THREE.Mesh(new THREE.BoxGeometry(14.4, 3.3, 0.25), frame);
  board.position.set(0.3 * s, ROOF * s + 3.2, 0.72 * s);
  group.add(board);
  for (const dx of [-5, 5]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6, 0.3), frame);
    post.position.set(0.3 * s + dx, ROOF * s + 0.8, 0.72 * s);
    group.add(post);
  }
  panel(spital, 14, 3.1, 0.3 * s, ROOF * s + 3.2, 0.72 * s + 0.14);
  panel(spital, 14, 3.1, 0.3 * s, ROOF * s + 3.2, 0.72 * s - 0.14, true);
  // NOTFALL over the mouth of the ambulance bay, on the front edge of the canopy
  panel(signTexture('NOTFALL', { bg: RED, fg: '#ffffff' }), 7, 1.75, -0.82 * s, CANOPY * s + 0.9, 0.91 * s);
  // helipad on the roof (between the stair house and the vents)
  const pad = new THREE.Mesh(new THREE.CircleGeometry(6.6, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: helipadTexture(), transparent: true }));
  const at = helicopterPads(town)!.hospital;
  pad.position.set(at.x - b.x, ROOF * s + 0.04, at.z - b.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -b.rot);
  group.add(pad);
  // blue H road sign (hospital) on the sidewalk next to the bay
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3, 8), new THREE.MeshLambertMaterial({ color: '#9aa1a8' }));
  pole.position.set(-1.3 * s, 1.5, 1.1 * s);
  group.add(pole);
  const hSign = signTexture('H', { bg: '#1f4f9a', fg: '#ffffff', w: 256, h: 256 });
  panel(hSign, 1.1, 1.1, -1.3 * s, 2.6, 1.1 * s + 0.08, false, false);
  panel(hSign, 1.1, 1.1, -1.3 * s, 2.6, 1.1 * s - 0.08, true, false);
  return group;
}

/** An ambulance: a white van with a red band and a blue light bar that flashes on its way to the hospital. */
export class AmbulanceVisual {
  readonly car: CarVisual;
  private blue: THREE.MeshBasicMaterial[] = [];
  private extras: THREE.Material[] = [];

  constructor() {
    const base = getCar('familie');
    const spec: CarSpec = { ...base, id: 'ambulance', model: 'ambulance', color: '#f6f6f2', shape: { ...base.shape, length: 4.6, roof: 2.2 } };
    this.car = new CarVisual(spec);
    const g = this.car.group;
    const dark = new THREE.MeshLambertMaterial({ color: '#22262c' }), white = new THREE.MeshLambertMaterial({ color: '#f6f6f2' });
    this.extras.push(dark, white);
    const parts = new THREE.Group(), p = new Parts(parts);
    // light bar with two blue lamps on the roof
    p.box(1.5, 0.1, 0.34, 0, this.car.height + 0.06, 1.1, dark, 0.03);
    p.box(0.2, 0.13, 0.28, 0, this.car.height + 0.18, 1.1, white, 0.03);
    mergeParts(parts);
    g.add(parts);
    for (const side of [-1, 1]) {
      const m = new THREE.MeshBasicMaterial({ color: '#1a3cff' });
      this.blue.push(m);
      const lamp = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.17, 0.3, 3, 0.07), m);
      lamp.position.set(side * 0.42, this.car.height + 0.2, 1.1);
      g.add(lamp);
    }
  }

  update(x: number, z: number, heading: number, a: Ambulance, t: number, dt: number) {
    this.car.update(x, 0, z, heading, a.state, dt, { x: 0, y: 1, z: 0 }, 0);
    // the two lamps flash in turn; dark blue while switched off
    this.blue.forEach((m, k) => {
      const on = a.lights && Math.floor(t * 6 + k * 1.5) % 3 !== 2 && (Math.floor(t * 3) + k) % 2 === 0;
      m.color.set(on ? '#4f7bff' : '#16245a');
    });
  }

  dispose() {
    this.car.dispose();
    for (const m of [...this.blue, ...this.extras]) m.dispose();
  }
}
