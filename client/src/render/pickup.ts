import * as THREE from 'three';
import { curve, fourWheels, mergeParts, Parts, rounded, Shell } from './bodywork';
import { glassMat, lampMat, metalMat, paintMat, plasticMat, rubberMat } from './carPaint';

/**
 * Steinbock DC: a double-cab pickup in the proportions of a current Hilux: high sloping bonnet, big
 * trapezoid grille, slim lamps drawn far back, flared wheel arches, open bed with a sports bar. No brand marks.
 */
export function buildPickup(color: string, tail: THREE.Material) {
  const body = new THREE.Group(), p = new Parts(body);
  const paint = paintMat(color), black = plasticMat('#1a1d1f'), rubber = rubberMat(), glass = glassMat('#141d24');
  const silver = metalMat('#c5cbcf', 0.28), steel = metalMat('#3c4246', 0.42), lamp = lampMat(), grey = plasticMat('#34393d');
  const led = new THREE.MeshBasicMaterial({ color: '#f4faff' }), white = plasticMat('#e6e7e4'), amber = lampMat('#f0820e', { emissive: '#4a2200' });
  const rim = metalMat('#8f979c', 0.35);
  const materials = [rim, paint, black, rubber, glass, silver, steel, lamp, grey, led, white, amber];

  const FRONT = 2.62, REAR = -2.6, FA = 1.6, RA = -1.55, R = 0.43, CAB = -0.86, BELT = 1.3;
  const arches = [{ z: FA, y: 0.47, r: 0.53 }, { z: RA, y: 0.47, r: 0.53 }];
  const wide = curve([[0.4, 0.9], [0.7, 0.935], [1.02, 0.945], [1.16, 0.93], [BELT, 0.905], [1.95, 0.71]]);
  // the wings bulge out over the wheels
  const bulge = (z: number, y: number) => arches.reduce((s, a) => s + 0.055 * Math.exp(-(((z - a.z) / 0.62) ** 4)) * Math.exp(-(((y - 0.98) / 0.24) ** 2)), 0);
  const plan = curve([[REAR, 0.985], [-2.2, 1], [1.7, 1], [2.3, 0.985], [FRONT, 0.94]]);
  const sill = curve([[REAR, 0.62], [-2.1, 0.55], [-1, 0.5], [1.1, 0.5], [2.1, 0.52], [FRONT, 0.58]]);
  const bend = (v: THREE.Vector3) => {
    const f = Math.max(0, (v.z - 1.9) / (FRONT - 1.9));
    v.z += f * f * (-0.2 * (v.x / 0.9) ** 4 - 0.06 * (v.x / 0.9) ** 2 - 0.12 * Math.max(0, v.y - 0.85) - 0.25 * Math.max(0, 0.72 - v.y));
  };
  const shell = new Shell({
    rear: CAB, front: FRONT, arches: [arches[0]], crown: 0.035, corners: [0.5, 1.28, -0.76], sill, bend,
    top: curve([[CAB, 1.45], [-0.76, 1.84], [-0.6, 1.93], [-0.1, 1.97], [0.3, 1.94], [0.5, 1.87], [1.28, 1.36], [1.38, 1.335], [2.1, 1.285], [2.48, 1.22], [FRONT, 1.13]]),
    half: (z, y) => wide(y) * plan(z) + bulge(z, y), edge: curve([[CAB, 0.08], [0.5, 0.08], [1.15, 0.05], [1.45, 0.07], [FRONT, 0.05]]),
  });
  p.mesh(shell.geometry(0.75), paint);
  const bed = new Shell({
    rear: REAR, front: CAB - 0.012, arches: [arches[1]], open: true, sill, top: () => 1.36,
    half: (z, y) => wide(y) * plan(z) + bulge(z, y), edge: () => 0.03,
  });
  p.mesh(bed.geometry(0.75), paint);
  for (const [s, a] of [[shell, arches[0]], [bed, arches[1]]] as const) {
    p.arch(s, a, 0.085, 0.03, black);
    p.pair(0.5, 0.72, 1.06, 0.6, 0.66, a.z, black, 0.015);
  }
  p.box(1.1, 0.16, 4.7, 0, 0.5, -0.05, black);

  // bed: liner with ribs, tailgate, rail caps, black sports bar behind the cab
  p.box(1.72, 0.05, 1.68, 0, 0.9, -1.73, black);
  p.pair(0.05, 0.48, 1.7, 0.855, 1.12, -1.73, black);
  p.box(1.7, 0.5, 0.05, 0, 1.13, -0.9, black);
  for (let i = -6; i <= 6; i++) p.box(0.045, 0.018, 1.6, i * 0.115, 0.93, -1.73, grey, 0.006);
  p.pair(0.2, 0.22, 0.95, 0.74, 1.02, RA, black, 0.06);
  p.pair(0.09, 0.028, 1.72, 0.872, 1.365, -1.73, black, 0.012);
  p.box(1.74, 0.72, 0.07, 0, 0.99, REAR + 0.03, paint, 0.03);
  p.box(1.5, 0.05, 0.012, 0, 1.12, REAR - 0.006, paint, 0.005);
  p.box(1.74, 0.03, 0.09, 0, 1.36, REAR + 0.035, black, 0.012);
  p.box(0.3, 0.09, 0.02, 0, 1.24, REAR - 0.006, black);
  for (const s of [-1, 1]) {
    p.tube([[s * 0.86, 1.36, -1.75], [s * 0.82, 1.52, -1.36], [s * 0.74, 1.82, -1.07], [s * 0.5, 1.87, -1.04], [0, 1.87, -1.04]], 0.034, black, 0.3, 10);
    p.tube([[s * 0.86, 1.36, -1.03], [s * 0.77, 1.76, -1.09]], 0.03, black);
  }

  // glass with black edges
  p.onTop(shell, rounded([[-0.76, 1.25], [0.76, 1.25], [0.64, 0.52], [-0.64, 0.52]], 0.06), black, 0.004);
  p.onTop(shell, rounded([[-0.72, 1.2], [0.72, 1.2], [0.605, 0.56], [-0.605, 0.56]], 0.05), glass, 0.008);
  const win = (poly: [number, number][], r = 0.035) => {
    const cx = poly.reduce((s, q) => s + q[0], 0) / poly.length, cy = poly.reduce((s, q) => s + q[1], 0) / poly.length;
    const grow = poly.map(([z, y]): [number, number] => [z + Math.sign(z - cx) * 0.025, y + Math.sign(y - cy) * 0.025]);
    p.onSide(shell, rounded(grow, r), black, 0.004);
    p.onSide(shell, rounded(poly, r), glass, 0.009);
  };
  win([[0.18, 1.35], [1.05, 1.35], [0.5, 1.77], [0.18, 1.81]]);
  win([[-0.62, 1.37], [0.08, 1.35], [0.08, 1.815], [-0.5, 1.8]]);
  for (const x of [-0.55, 0.08]) p.tube([shell.over(x, 1.26, 0.02), shell.over(x + 0.3, 1.21, 0.022), shell.over(x + 0.55, 1.18, 0.022)], 0.009, black);
  p.onTop(shell, [[-0.66, -0.852], [0.66, -0.852], [0.6, -0.768], [-0.6, -0.768]], black, 0.004, 20);
  p.onTop(shell, [[-0.62, -0.846], [0.62, -0.846], [0.57, -0.774], [-0.57, -0.774]], glass, 0.01, 20);

  // doors, chrome handles, mirrors, side steps, waist crease
  p.seam(shell, [[1.0, 0.56], [1.05, 0.9], [1.08, 1.28]], black);
  p.seam(shell, [[0.13, 0.52], [0.13, 0.9], [0.13, 1.84]], black);
  p.seam(shell, [[-0.74, 0.86], [-0.74, 1.1], [-0.7, 1.4], [-0.6, 1.84]], black);
  p.onSide(shell, [[-0.84, 1.1], [1.5, 1.1], [1.5, 1.116], [-0.84, 1.116]], paint, 0.01, [-1, 1], 2, 30);
  for (const s of [-1, 1]) {
    for (const z of [0.26, -0.6]) {
      p.box(0.03, 0.06, 0.2, s * 0.93, 1.2, z, black, 0.014);
      p.box(0.035, 0.032, 0.21, s * 0.948, 1.205, z, silver, 0.014);
    }
    p.box(0.16, 0.05, 0.08, s * 0.93, 1.37, 0.92, black, 0.02);
    p.box(0.23, 0.19, 0.14, s * 1.06, 1.46, 0.92, silver, 0.055);
    p.box(0.19, 0.15, 0.012, s * 1.06, 1.46, 0.848, steel, 0.005);
    p.box(0.15, 0.05, 1.95, s * 0.95, 0.44, 0.02, black, 0.022);
    p.box(0.12, 0.012, 1.75, s * 0.96, 0.47, 0.02, silver, 0.005);
    for (const z of [-0.7, 0.75]) p.box(0.3, 0.05, 0.06, s * 0.8, 0.47, z, black);
    for (const z of [FA - 0.6, RA - 0.6]) p.box(0.26, 0.28, 0.02, s * 0.84, 0.4, z, rubber, 0.008);
  }

  // face: trapezoid grille with a bright frame, slim lamps, fog lamps in black corners, skid plate
  p.onNose(shell, rounded([[-0.53, 1.13], [-0.62, 0.975], [-0.5, 0.66], [0.5, 0.66], [0.62, 0.975], [0.53, 1.13]], 0.05), silver, 0.014);
  p.onNose(shell, rounded([[-0.5, 1.11], [-0.585, 0.975], [-0.47, 0.685], [0.47, 0.685], [0.585, 0.975], [0.5, 1.11]], 0.045), black, 0.022);
  for (const [y, w] of [[0.75, 0.49], [0.85, 0.52], [0.945, 0.565], [1.035, 0.54]]) p.onNose(shell, [[-w, y], [w, y], [w, y + 0.02], [-w, y + 0.02]], steel, 0.03);
  p.noseP(shell, rounded([[0.58, 1.015], [0.7, 1.], [0.9, 1.045], [0.9, 1.125], [0.57, 1.125]], 0.025), steel, 0.012);
  for (const s of [-1, 1]) for (const x of [0.65, 0.77]) {
    const c = shell.nose(s * x, 1.075, 0.012);
    p.mesh(new THREE.SphereGeometry(0.042, 18, 12).scale(1.1, 0.925, 0.4), lamp, c.x, c.y, c.z);
  }
  p.noseP(shell, [[0.6, 1.02], [0.7, 1.007], [0.88, 1.047], [0.88, 1.059], [0.7, 1.019], [0.6, 1.032]], led, 0.02);
  p.onSide(shell, rounded([[2.3, 1.075], [2.6, 1.025], [2.6, 1.125], [2.3, 1.125]], 0.02), steel, 0.006);
  p.onSide(shell, rounded([[2.32, 1.085], [2.42, 1.065], [2.42, 1.115], [2.32, 1.117]], 0.015), amber, 0.01);
  p.noseP(shell, rounded([[0.6, 0.64], [0.88, 0.67], [0.88, 0.935], [0.76, 0.915]], 0.04), black, 0.014);
  for (const s of [-1, 1]) {
    const c = shell.nose(s * 0.79, 0.735, 0.02);
    p.mesh(new THREE.SphereGeometry(0.045, 16, 10).scale(1, 1, 0.4), lamp, c.x, c.y, c.z);
  }
  p.onNose(shell, [[-0.55, 0.585], [0.55, 0.585], [0.58, 0.645], [-0.58, 0.645]], silver, 0.016);
  p.box(0.9, 0.16, 0.05, 0, 0.5, FRONT - 0.14, steel).rotation.x = 0.6;
  p.onNose(shell, rounded([[-0.25, 0.675], [0.25, 0.675], [0.25, 0.775], [-0.25, 0.775]], 0.01), white, 0.045);
  for (const d of [-1, 1]) {
    p.onTop(shell, d > 0 ? [[0.73, 1.33], [0.738, 1.33], [0.79, 2.5], [0.782, 2.5]] : [[-0.738, 1.33], [-0.73, 1.33], [-0.782, 2.5], [-0.79, 2.5]], black, 0.004, 20, 1);
    // folds along the bonnet
    p.tube([[1.36, 0.5], [1.9, 0.54], [2.5, 0.6]].map(([z, x]) => shell.over(d * x, z, -0.006)), 0.016, paint);
  }

  // rear: tall lamps wrapped around the corner, step bumper
  for (const s of [-1, 1]) {
    p.box(0.1, 0.42, 0.08, s * 0.885, 1.09, REAR + 0.02, tail, 0.03);
    p.box(0.102, 0.07, 0.082, s * 0.886, 1.02, REAR + 0.018, lamp, 0.025);
    p.box(0.45, 0.17, 0.2, s * 0.7, 0.62, REAR - 0.02, silver, 0.05);
  }
  p.box(1.0, 0.13, 0.18, 0, 0.6, REAR - 0.02, silver, 0.03);
  p.box(1.0, 0.012, 0.15, 0, 0.67, REAR - 0.03, black, 0.004);
  p.box(0.5, 0.11, 0.015, 0, 0.8, REAR - 0.012, white, 0.006);
  p.disc(0.035, 0.3, -0.45, 0.47, REAR + 0.15, steel);

  mergeParts(body);
  const wheels = fourWheels({ r: R, width: 0.27, rim: 0.23, tyre: rubber, face: rim, dark: black, nut: silver, style: 'offroad', lugs: 28 }, 0.86, FA, RA);
  return { body, materials, wheels, height: 2.02, wheelRadius: R };
}
