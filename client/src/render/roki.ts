import * as THREE from 'three';
import { curve, fourWheels, buildWheel, mergeParts, Parts, rounded, Shell, type P3, type WheelSpec } from './bodywork';
import { glassMat, lampMat, metalMat, paintMat, plasticMat, rubberMat } from './carPaint';

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Diamond tread plate of the bonnet and the wings (shared by every Roki). */
let treadPlate: THREE.Texture | null = null;
const treadPlateTexture = () => (treadPlate ??= canvasTexture(64, 64, (g) => {
  g.fillStyle = '#cfd4d6';
  g.fillRect(0, 0, 64, 64);
  g.lineCap = 'round';
  for (const [dx, color, w] of [[1.5, '#7d858a', 6], [0, '#f4f7f8', 4]] as const) {
    g.strokeStyle = color;
    g.lineWidth = w;
    for (const [x, y, d] of [[16, 16, 1], [48, 48, 1], [48, 16, -1], [16, 48, -1]]) {
      g.beginPath();
      g.moveTo(x - 8 + dx, y - 8 * d + dx);
      g.lineTo(x + 8 + dx, y + 8 * d + dx);
      g.stroke();
    }
  }
}));

/** The owner's own web address on the high roof. */
let letters: THREE.Texture | null = null;
const letteringTexture = () => (letters ??= canvasTexture(512, 96, (g) => {
  g.fillStyle = '#c42026';
  g.font = '64px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('rotekiste.ch', 256, 50);
}));

/**
 * Roki, after photos of the real one: a lifted long-wheelbase station wagon with a white pop-up roof that
 * rises towards the back, snorkel with a cyclone head, winch on a flat steel bumper, lamp guards, tread
 * plates, sand ladders over the rear left window, ladder and spare wheel on the back.
 */
export function buildRoki(color: string, tail: THREE.Material) {
  const body = new THREE.Group(), LIFT = 0.18, lifted = new THREE.Group();
  lifted.position.y = LIFT;
  body.add(lifted);
  const p = new Parts(lifted), under = new Parts(body);
  const paint = paintMat(color), white = paintMat('#efeee8'), black = plasticMat('#1b1d1f'), rubber = rubberMat(), glass = glassMat();
  const panel = plasticMat('#3a4045'), steel = metalMat('#565d62', 0.5), silver = metalMat('#c3c9cd', 0.38), lamp = lampMat();
  const amber = lampMat('#f0820e', { emissive: '#4a2200' }), winch = plasticMat('#4d6273'), rope = plasticMat('#3f9bd8');
  const plate = metalMat('#aeb4b8', 0.5, { map: treadPlateTexture() });
  const lettering = new THREE.MeshBasicMaterial({ map: letteringTexture(), transparent: true, depthWrite: false });
  const flag = new THREE.MeshLambertMaterial({ color: '#d8101c' });
  const materials = [paint, white, black, rubber, glass, panel, steel, silver, lamp, amber, winch, rope, plate, lettering, flag];

  const FRONT = 2.05, REAR = -2.2, WAIST = 1.22, HW = 0.86, TOP = 1.9, FA = 1.25, RA = -1.55, R = 0.47;
  const arches = [{ z: FA, y: 0.5, r: 0.5 }, { z: RA, y: 0.5, r: 0.5 }];
  // slab sides, a shoulder at the waist, the cabin slightly drawn in above it
  const shell = new Shell({
    rear: REAR, front: FRONT, arches, crown: 0.01, corners: [0.95, 0.955, 0.85],
    sill: () => 0.5,
    top: curve([[REAR, TOP], [0.85, TOP], [0.95, WAIST + 0.09], [0.955, WAIST], [FRONT, WAIST - 0.02]], false),
    half: (_z, y) => (y < WAIST - 0.02 ? HW : HW - 0.012 - (y - WAIST) * 0.1),
    edge: (z) => (z > 0.9 ? 0.035 : 0.045),
  });
  p.mesh(shell.geometry(0.5), paint);
  for (const a of arches) {
    p.arch(shell, a, 0.1, 0.065, panel);
    p.box(1.5, 0.5, 0.98, 0, 0.76, a.z, black, 0.1);
    for (const s of [-1, 1]) p.box(0.3, 0.36, 0.025, s * 0.78, 0.26, a.z - 0.56, rubber, 0.01).rotation.x = 0.06;
  }
  p.box(1.0, 0.18, 4.05, 0, 0.45, -0.08, black);
  p.pair(0.1, 0.09, 1.72, HW - 0.02, 0.46, -0.15, black);

  // bonnet: raised, narrower at the front, with tread plate on it and on both wings
  const bonnetHalf = curve([[0.97, 0.66], [FRONT, 0.52]]);
  const bonnet = new Shell({
    rear: 0.96, front: FRONT + 0.015, crown: 0.012, sill: () => WAIST - 0.03,
    top: curve([[0.96, WAIST + 0.12], [1.6, WAIST + 0.1], [FRONT, WAIST + 0.045]]),
    half: (z, y) => bonnetHalf(z) + (WAIST + 0.1 - y) * 0.45, edge: () => 0.03,
  });
  p.mesh(bonnet.geometry(), paint);
  const plates = (g: THREE.BufferGeometry) => {
    const pos = g.attributes.position, uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) uv.set([pos.getX(i) * 9, pos.getZ(i) * 9], i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  };
  plates(p.onTop(bonnet, [[-0.5, 1.12], [0.5, 1.12], [0.4, 1.94], [-0.4, 1.94]], plate, 0.006).geometry);
  for (const s of [-1, 1]) plates(p.onTop(shell, [[s * 0.7, 1.06], [s * 0.83, 1.06], [s * 0.83, 1.98], [s * 0.61, 1.98]], plate, 0.007).geometry);
  p.tube([[0.78, WAIST, 1.0], [0.78, WAIST + 0.75, 0.96]], 0.006, black);

  // glass: raked windscreen with a wide frame, side windows with rubber seals
  const screen = (x: number, y: number, out: number) => shell.over(x, 0.95 - ((y - (WAIST + 0.09)) / (TOP - WAIST - 0.09)) * 0.1).add(new THREE.Vector3(0, 0, out));
  const onScreen = (poly: [number, number][], mat: THREE.Material, out: number) => p.mesh(patchFront(poly, (x, y) => screen(x, y, out)), mat);
  onScreen(rounded([[-0.75, 1.36], [0.75, 1.36], [0.71, 1.84], [-0.71, 1.84]], 0.05), black, 0.008);
  onScreen(rounded([[-0.73, 1.38], [0.73, 1.38], [0.69, 1.82], [-0.69, 1.82]], 0.04), glass, 0.012);
  for (const x of [-0.28, 0.36]) {
    p.box(0.44, 0.016, 0.02, x, 1.42, 0.965, black, 0.006).rotation.z = 0.12;
    p.box(0.05, 0.03, 0.05, x + 0.2, 1.36, 0.97, black, 0.01);
  }
  for (const s of [-1, 1]) p.box(0.58, 0.055, 0.012, s * 0.33, WAIST + 0.045 + 0.04, 0.965, paint, 0.005);
  const win = (z0: number, z1: number, rake = 0) => {
    const poly = (g: number): [number, number][] => [[z0 - g, 1.37 - g], [z1 + g, 1.37 - g], [z1 + g - rake, 1.82 + g], [z0 - g, 1.82 + g]];
    p.onSide(shell, rounded(poly(0.018), 0.05), black, 0.006);
    p.onSide(shell, rounded(poly(0), 0.04), glass, 0.01);
  };
  win(0.02, 0.8, 0.06);
  win(-0.82, -0.14);
  win(-2.04, -1.02);
  for (const [z, y0, y1] of [[0.86, 0.56, 1.3], [-0.06, 0.52, 1.86], [-0.92, 0.9, 1.86]] as const) p.seam(shell, [[z, y0], [z, WAIST - 0.03], [z, y1]], black);
  p.onSide(shell, [[REAR + 0.01, WAIST - 0.016], [0.92, WAIST - 0.016], [0.92, WAIST - 0.006], [REAR + 0.01, WAIST - 0.006]], black, 0.008, [-1, 1], 1, 30);
  for (const s of [-1, 1]) {
    for (const z of [0.84, -0.08]) for (const y of [0.72, 1.12]) p.box(0.03, 0.07, 0.05, s * (HW + 0.012), y, z, paint, 0.008);
    for (const z of [0.08, -0.8]) p.box(0.035, 0.035, 0.15, s * (HW + 0.015), 1.1, z, black, 0.012);
    p.tube([[s * 0.84, 1.36, 0.86], [s * 1.0, 1.4, 0.87], [s * 1.02, 1.52, 0.87]], 0.012, black);
    p.box(0.17, 0.25, 0.06, s * 1.02, 1.56, 0.87, black, 0.03);
    p.box(0.14, 0.21, 0.01, s * 1.02, 1.56, 0.836, silver, 0.004);
    p.disc(0.028, 0.02, s * (HW + 0.008), 1.06, 1.86, amber, 'x');
  }
  // black locker flap on the left, fuel flap on the right, Swiss flag behind the front wheels
  p.box(0.012, 0.26, 0.24, HW + 0.004, 0.94, -2.05, black);
  p.box(0.012, 0.2, 0.14, -HW - 0.004, 0.98, -2.05, black);
  for (const s of [-1, 1]) {
    p.box(0.006, 0.13, 0.13, s * (HW + 0.003), 0.66, 0.67, white, 0.002);
    p.box(0.006, 0.115, 0.115, s * (HW + 0.006), 0.66, 0.67, flag, 0.002);
    p.box(0.006, 0.075, 0.025, s * (HW + 0.009), 0.66, 0.67, white, 0.002);
    p.box(0.006, 0.025, 0.075, s * (HW + 0.009), 0.66, 0.67, white, 0.002);
  }

  // snorkel on the right wing, up the windscreen pillar to the grey cyclone head
  p.tube([[-HW, 1.08, 1.34], [-HW - 0.05, 1.1, 1.24], [-HW - 0.065, 1.2, 1.1], [-HW - 0.05, 1.5, 0.99], [-HW - 0.01, 2.02, 0.93]], 0.052, black, 0.3, 12);
  p.disc(0.055, 0.12, -HW - 0.005, 2.06, 0.93, black, 'y');
  p.disc(0.075, 0.05, -HW - 0.005, 2.13, 0.93, panel, 'y', 0.12);
  p.disc(0.12, 0.13, -HW - 0.005, 2.215, 0.93, panel, 'y');
  p.disc(0.12, 0.05, -HW - 0.005, 2.3, 0.93, panel, 'y', 0.05);

  // pop-up roof (closed): low at the windscreen, rising to a high rounded tail, sides drawn in
  const roof = new Shell({
    rear: REAR - 0.05, front: 0.9, crown: 0.025, sill: () => TOP - 0.02,
    top: curve([[REAR - 0.05, TOP + 0.2], [REAR + 0.02, TOP + 0.3], [REAR + 0.25, TOP + 0.33], [-0.4, TOP + 0.31], [0.55, TOP + 0.2], [0.84, TOP + 0.13], [0.9, TOP + 0.06]]),
    half: (_z, y) => (y < TOP + 0.05 ? 0.85 : 0.835 - (y - TOP - 0.05) * 0.42), edge: () => 0.055,
  });
  p.mesh(roof.geometry(0.7), white);
  p.box(1.72, 0.02, 3.1, 0, TOP - 0.015, -0.68, black, 0.008);
  p.onSide(roof, rounded([[-1.62, TOP + 0.13], [-0.72, TOP + 0.13], [-0.72, TOP + 0.245], [-1.62, TOP + 0.245]], 0.055), black, 0.006);
  p.onSide(roof, rounded([[-1.59, TOP + 0.15], [-0.75, TOP + 0.15], [-0.75, TOP + 0.225], [-1.59, TOP + 0.225]], 0.035), glass, 0.01);
  p.box(1.0, 0.03, 1.3, 0, TOP + 0.365, -1.4, panel, 0.01);
  // roof bars with an aluminium box
  for (const z of [0.05, -0.45]) {
    p.box(1.36, 0.03, 0.05, 0, TOP + 0.4, z, black, 0.012);
    p.pair(0.04, 0.2, 0.07, 0.68, TOP + 0.31, z, black);
  }
  p.box(0.72, 0.24, 0.5, 0.2, TOP + 0.54, -0.2, silver, 0.02);
  p.box(0.74, 0.03, 0.52, 0.2, TOP + 0.62, -0.2, silver, 0.008);
  const label = (at: P3, ry: number, w = 0.62) => {
    p.mesh(new THREE.PlaneGeometry(w, w * 0.1875), lettering, ...at).rotation.y = ry;
  };
  label([-0.42, TOP + 0.045, REAR - 0.058], Math.PI);
  for (const s of [-1, 1]) label([s * 0.853, TOP + 0.02, 0.35], (s * Math.PI) / 2, 0.5);
  // awning on the left, sand ladders in front of the left rear window
  p.disc(0.055, 2.5, 0.9, TOP + 0.02, -0.9, white, 'z');
  for (const y of [1.485, 1.715]) {
    p.box(0.022, 0.21, 1.16, 0.875, y, -1.55, silver, 0.008);
    for (let i = 0; i < 9; i++) for (const d of [-0.055, 0.055]) p.disc(0.02, 0.01, 0.888, y + d, -2.05 + i * 0.125 + (d > 0 ? 0.03 : 0), black, 'x');
  }

  // front: dark lamp panels, bulged mesh grille, winch with blue rope on a flat bumper
  const F = FRONT;
  p.box(0.86, 0.45, 0.05, 0, 0.96, F + 0.02, black);
  for (let i = -5; i <= 5; i++) p.box(0.012, 0.4, 0.02, i * 0.074, 0.96, F + 0.05, panel, 0.004);
  for (let y = 0.8; y < 1.16; y += 0.055) p.box(0.8, 0.01, 0.02, 0, y, F + 0.052, panel, 0.003);
  for (const s of [-1, 1]) {
    p.box(0.38, 0.45, 0.02, s * 0.645, 0.96, F + 0.006, panel, 0.01);
    p.disc(0.112, 0.04, s * 0.62, 1.0, F + 0.025, silver);
    p.mesh(new THREE.SphereGeometry(0.1, 20, 12).scale(1, 1, 0.35), lamp, s * 0.62, 1.0, F + 0.035);
    p.disc(0.036, 0.035, s * 0.78, 1.1, F + 0.025, lamp);
    p.disc(0.036, 0.035, s * 0.78, 0.86, F + 0.025, amber);
    // lamp guards
    const gz = F + 0.13;
    p.tube([[s * 0.47, 0.76, F + 0.02], [s * 0.47, 0.76, gz], [s * 0.47, 1.16, gz], [s * 0.82, 1.16, gz], [s * 0.82, 0.76, gz], [s * 0.82, 0.76, F + 0.02]], 0.011, black, 0.05, 6);
    for (let y = 0.8; y < 1.15; y += 0.06) p.box(0.34, 0.01, 0.012, s * 0.645, y, gz, black, 0.004);
    p.box(0.06, 0.05, 0.09, s * 0.42, 0.5, F + 0.27, silver, 0.02);
  }
  p.box(1.86, 0.17, 0.26, 0, 0.6, F + 0.14, black, 0.012);
  p.box(0.62, 0.1, 0.2, 0, 0.73, F + 0.13, winch, 0.03);
  p.pair(0.15, 0.15, 0.17, 0.25, 0.77, F + 0.13, winch, 0.05);
  p.box(0.34, 0.07, 0.17, 0, 0.84, F + 0.12, winch, 0.03);
  p.disc(0.055, 0.3, 0, 0.755, F + 0.19, rope, 'x');
  p.box(0.32, 0.085, 0.035, 0, 0.6, F + 0.285, silver, 0.04);
  p.box(0.22, 0.035, 0.01, 0, 0.6, F + 0.304, black, 0.015);
  p.box(0.34, 0.095, 0.012, 0.62, 0.74, F + 0.2, white, 0.01);

  // rear: door with window, two corner windows, ladder, spare wheel, small round lamps
  const Z = REAR, back = (x0: number, x1: number, y0: number, y1: number, r: number, mat: THREE.Material, out: number) =>
    p.mesh(new THREE.ShapeGeometry(new THREE.Shape(rounded([[-x0, y0], [-x1, y0], [-x1, y1], [-x0, y1]], r).map(([a, b]) => new THREE.Vector2(a, b)))).rotateY(Math.PI), mat, 0, 0, Z - out);
  back(-0.47, 0.47, 1.34, 1.84, 0.06, black, 0.006);
  back(-0.45, 0.45, 1.36, 1.82, 0.05, glass, 0.01);
  for (const s of [-1, 1]) {
    back(s * 0.65 - 0.115, s * 0.65 + 0.115, 1.34, 1.78, 0.06, black, 0.006);
    back(s * 0.65 - 0.095, s * 0.65 + 0.095, 1.36, 1.76, 0.05, glass, 0.01);
    p.disc(0.042, 0.03, s * 0.77, 0.75, Z - 0.012, amber);
    p.disc(0.042, 0.03, s * 0.77, 1.12, Z - 0.012, tail);
    p.disc(0.042, 0.03, s * 0.66, 0.75, Z - 0.012, s > 0 ? tail : lamp);
    p.tube([[s * 0.5, 0.58, Z - 0.003], [s * 0.5, 1.88, Z - 0.003]], 0.006, black, 0, 4);
    p.box(0.1, 0.05, 0.05, -0.51, s > 0 ? 1.62 : 1.0, Z - 0.015, paint, 0.012);
  }
  for (const x of [0.6, 0.8]) p.tube([[x, 0.62, Z], [x, 0.66, Z - 0.1], [x, TOP - 0.1, Z - 0.1], [x, TOP - 0.04, Z]], 0.016, black, 0.2);
  for (let y = 0.8; y < TOP - 0.14; y += 0.23) p.disc(0.013, 0.2, 0.7, y, Z - 0.1, black, 'x');
  p.box(1.72, 0.17, 0.16, 0, 0.48, Z - 0.03, black, 0.015);
  p.box(0.13, 0.12, 0.22, 0, 0.42, Z - 0.16, steel);
  p.mesh(new THREE.SphereGeometry(0.03, 12, 8), silver, 0, 0.52, Z - 0.24);
  p.box(0.34, 0.03, 0.17, 0.42, 0.3, Z - 0.13, steel, 0.01);
  p.box(0.36, 0.095, 0.012, 0.64, 0.93, Z - 0.012, white, 0.01);
  p.disc(0.03, 0.26, 0.6, 0.36, Z + 0.04, steel);

  // mud tyres on black steel wheels, the same as the spare on the rear door
  const wheel: WheelSpec = { r: R, width: 0.27, rim: 0.225, tyre: rubber, face: steel, dark: black, nut: silver, style: 'steel', lugs: 26 };
  const spare = new THREE.Group();
  spare.position.set(-0.05, 1.08, Z - 0.17);
  spare.rotation.y = Math.PI / 2;
  lifted.add(spare);
  buildWheel(new Parts(spare), wheel, 1);
  p.box(0.2, 0.2, 0.08, -0.05, 1.08, Z - 0.03, black);

  // solid axles with springs show under the lifted body
  for (const z of [FA, RA]) {
    under.disc(0.05, 1.4, 0, R, z, black, 'x');
    under.mesh(new THREE.SphereGeometry(0.15, 14, 10).scale(1, 0.9, 0.8), black, 0.12, R, z);
    for (const s of [-1, 1]) {
      under.disc(0.03, 0.42, s * 0.52, R + 0.25, z + 0.12, winch, 'y');
      for (let k = 0; k < 5; k++) under.mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 14).rotateX(Math.PI / 2), winch, s * 0.5, R + 0.1 + k * 0.065, z - 0.12);
    }
  }
  mergeParts(body);
  return { body, materials, wheels: fourWheels(wheel, 0.82, FA, RA), height: TOP + 0.36 + LIFT, wheelRadius: R };
}

/** a polygon of (x, y) on a surface seen from the front */
function patchFront(poly: [number, number][], at: (x: number, y: number) => THREE.Vector3) {
  const s = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, y)))), pos = s.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...at(pos.getX(i), pos.getY(i)).toArray());
  s.computeVertexNormals();
  return s;
}
