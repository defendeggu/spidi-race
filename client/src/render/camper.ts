import * as THREE from 'three';
import { curve, fourWheels, mergeParts, Parts, rounded, Shell } from './bodywork';
import { glassMat, lampMat, metalMat, paintMat, plasticMat, rubberMat } from './carPaint';

/**
 * Weltenbummler: a camper van in the proportions of a T6.1 California (4.90 × 1.90 × 1.99 m, wheelbase 3 m):
 * short bonnet, flat windscreen, slim lamps joined by the grille, pop-up roof and awning. No brand marks.
 */
export function buildCamper(color: string, tail: THREE.Material) {
  const body = new THREE.Group(), p = new Parts(body);
  const paint = paintMat(color), trim = plasticMat('#1c1f21'), glass = glassMat('#141d24'), chrome = metalMat('#d5dadd', 0.2);
  const lamp = lampMat('#dfe8ec'), led = new THREE.MeshBasicMaterial({ color: '#f4faff' }), rubber = rubberMat(), alloy = metalMat('#c2c8cc', 0.3);
  const dark = plasticMat('#25292c'), white = plasticMat('#e6e7e4'), amber = lampMat('#f0820e', { emissive: '#4a2200' });
  const materials = [paint, trim, glass, chrome, lamp, led, rubber, alloy, dark, white, amber];

  const FRONT = 2.42, REAR = -2.47, R = 0.345, AX = 1.5;
  const arches = [{ z: AX, y: R, r: 0.41 }, { z: -AX, y: R, r: 0.41 }];
  const top = curve([[REAR, 1.83], [-2.3, 1.885], [-1.2, 1.9], [0.6, 1.9], [0.86, 1.87], [1.02, 1.8], [1.72, 1.27], [1.8, 1.245], [2.1, 1.19], [2.32, 1.125], [FRONT, 1.05]]);
  // waist line with a crease; the sides lean in above it, the nose narrows a little
  const wide = curve([[0.25, 0.9], [0.5, 0.945], [0.98, 0.952], [1.12, 0.94], [1.2, 0.925], [1.85, 0.8]]);
  const plan = curve([[REAR, 0.965], [-2.1, 1], [1.6, 1], [2.2, 0.985], [FRONT, 0.95]]);
  const shell = new Shell({
    rear: REAR, front: FRONT, arches, crown: 0.025, corners: [1.02, 1.72], sill: curve([[REAR, 0.36], [-2, 0.28], [2, 0.28], [FRONT, 0.25]]),
    top, half: (z, y) => wide(y) * plan(z), edge: curve([[REAR, 0.09], [0.8, 0.09], [1.5, 0.05], [1.8, 0.08], [FRONT, 0.065]]),
    bend: (v) => {
      const f = Math.max(0, (v.z - 1.7) / (FRONT - 1.7)), b = Math.max(0, (-2.2 - v.z) / (-2.2 - REAR));
      // curved nose, bumper a little in front; slightly raked tailgate
      v.z += f * f * (-0.17 * (v.x / 0.9) ** 4 - 0.05 * (v.x / 0.9) ** 2 - 0.05 * Math.max(0, v.y - 0.6)) + b * (0.05 * (v.x / 0.9) ** 4 + Math.max(0, v.y - 1.15) * 0.13);
    },
  });
  p.mesh(shell.geometry(0.75), paint);
  for (const z of [AX, -AX]) p.pair(0.55, 0.6, 0.86, 0.57, 0.52, z, trim, 0.015);
  for (const a of arches) p.arch(shell, a, 0.035, 0.012, paint);
  p.box(1.6, 0.12, 4.5, 0, 0.32, 0, trim);
  p.onSide(shell, [[-1.05, 0.285], [1.05, 0.285], [1.05, 0.37], [-1.05, 0.37]], trim, 0.012, [-1, 1], 2, 12);

  // glass: one dark band over the doors with thin pillars, windscreen with a black edge
  p.onTop(shell, rounded([[-0.79, 1.7], [0.79, 1.7], [0.7, 1.03], [-0.7, 1.03]], 0.06), trim, 0.004);
  p.onTop(shell, rounded([[-0.75, 1.65], [0.75, 1.65], [0.665, 1.07], [-0.665, 1.07]], 0.05), glass, 0.008);
  p.onSide(shell, rounded([[0.6, 1.235], [1.55, 1.235], [1.06, 1.74], [0.6, 1.76]], 0.04), trim, 0.004);
  p.onSide(shell, rounded([[0.63, 1.26], [1.27, 1.26], [1.02, 1.72], [0.63, 1.735]], 0.03), glass, 0.008);
  p.onSide(shell, rounded([[1.32, 1.26], [1.49, 1.26], [1.13, 1.64]], 0.02), glass, 0.008);
  p.onSide(shell, rounded([[-0.8, 1.235], [0.52, 1.235], [0.52, 1.765], [-0.8, 1.765]], 0.05), trim, 0.004);
  p.onSide(shell, rounded([[-0.76, 1.265], [0.48, 1.265], [0.48, 1.735], [-0.76, 1.735]], 0.04), glass, 0.008);
  p.onSide(shell, rounded([[-2.24, 1.255], [-0.88, 1.235], [-0.88, 1.765], [-2.2, 1.75]], 0.06), trim, 0.004);
  p.onSide(shell, rounded([[-2.2, 1.285], [-0.92, 1.265], [-0.92, 1.735], [-2.16, 1.72]], 0.05), glass, 0.008);
  for (const x of [-0.5, 0.12]) p.tube([shell.over(x, 1.7, 0.02), shell.over(x + 0.3, 1.655, 0.022), shell.over(x + 0.58, 1.635, 0.022)], 0.009, trim);

  // doors, handles, rail of the sliding door, waist crease
  p.seam(shell, [[1.62, 0.8], [1.58, 1.0], [1.5, 1.22]], trim);
  p.seam(shell, [[0.56, 0.38], [0.56, 0.9], [0.56, 1.78]], trim);
  p.seam(shell, [[-0.84, 0.38], [-0.84, 0.9], [-0.84, 1.78]], trim, 0.004, [-1]);
  p.onSide(shell, [[-2.3, 1.085], [1.55, 1.085], [1.55, 1.1], [-2.3, 1.1]], paint, 0.008, [-1, 1], 2, 40);
  p.onSide(shell, [[-2.2, 1.165], [-0.9, 1.165], [-0.9, 1.19], [-2.2, 1.19]], trim, 0.004, [-1], 2, 12);
  for (const s of [-1, 1]) for (const z of s > 0 ? [0.68] : [0.68, 0.4]) {
    p.box(0.02, 0.05, 0.2, s * 0.95, 1.02, z, trim, 0.01);
    p.box(0.03, 0.032, 0.22, s * 0.965, 1.03, z, paint, 0.012);
  }
  for (const s of [-1, 1]) {
    p.box(0.14, 0.05, 0.08, s * 0.98, 1.27, 1.3, trim, 0.02);
    p.box(0.19, 0.24, 0.13, s * 1.09, 1.37, 1.3, paint, 0.05);
    p.box(0.16, 0.2, 0.012, s * 1.09, 1.375, 1.232, chrome, 0.005);
    p.box(0.1, 0.02, 0.012, s * 1.1, 1.39, 1.367, amber, 0.005);
  }

  // face: lamps and upper grille in one band, wide lower grille with chrome bars
  p.onNose(shell, rounded([[-0.42, 0.915], [0.42, 0.915], [0.45, 1.015], [-0.45, 1.015]], 0.02), trim, 0.012);
  p.noseP(shell, rounded([[0.4, 0.885], [0.7, 0.88], [0.87, 0.95], [0.85, 1.035], [0.6, 1.035], [0.43, 1.015]], 0.03), dark, 0.012);
  for (const [x, w] of [[0.55, 0.05], [0.7, 0.05]]) {
    for (const s of [-1, 1]) {
      const c = shell.nose(s * x, 0.96, 0.012);
      p.mesh(new THREE.SphereGeometry(w, 18, 12).scale(1, 0.85, 0.35), lamp, c.x, c.y, c.z);
    }
  }
  p.noseP(shell, [[0.44, 0.892], [0.72, 0.888], [0.82, 0.93], [0.82, 0.945], [0.71, 0.903], [0.44, 0.907]], led, 0.022);
  p.onNose(shell, [[-0.44, 0.955], [0.44, 0.955], [0.44, 0.97], [-0.44, 0.97]], chrome, 0.018);
  p.onNose(shell, rounded([[-0.62, 0.42], [0.62, 0.42], [0.72, 0.73], [-0.72, 0.73]], 0.05), trim, 0.012);
  for (const y of [0.5, 0.58, 0.66]) p.onNose(shell, [[-0.6, y], [0.6, y], [0.6, y + 0.013], [-0.6, y + 0.013]], y > 0.65 ? chrome : dark, 0.02);
  p.noseP(shell, rounded([[0.68, 0.45], [0.86, 0.47], [0.86, 0.62], [0.75, 0.62]], 0.03), trim, 0.012);
  p.noseP(shell, rounded([[0.75, 0.5], [0.83, 0.51], [0.83, 0.57], [0.77, 0.57]], 0.02), lamp, 0.02);
  p.onNose(shell, [[-0.78, 0.27], [0.78, 0.27], [0.8, 0.34], [-0.8, 0.34]], trim, 0.014);
  p.onNose(shell, rounded([[-0.26, 0.52], [0.26, 0.52], [0.26, 0.625], [-0.26, 0.625]], 0.01), white, 0.03);
  for (const d of [-1, 1]) p.onTop(shell, d > 0 ? [[0.7, 1.75], [0.708, 1.75], [0.768, 2.34], [0.76, 2.34]] : [[-0.708, 1.75], [-0.7, 1.75], [-0.76, 2.34], [-0.768, 2.34]], trim, 0.004, 16, 1);

  // tailgate: big window, tall lamps, handle strip, bumper
  p.onTail(shell, rounded([[-0.76, 1.2], [0.76, 1.2], [0.7, 1.72], [-0.7, 1.72]], 0.07), trim, 0.006);
  p.onTail(shell, rounded([[-0.72, 1.23], [0.72, 1.23], [0.665, 1.69], [-0.665, 1.69]], 0.06), glass, 0.01);
  p.tailP(shell, rounded([[0.76, 0.76], [0.9, 0.78], [0.87, 1.24], [0.78, 1.24]], 0.03), tail, 0.012);
  p.tailP(shell, rounded([[0.775, 0.93], [0.885, 0.935], [0.88, 0.99], [0.775, 0.985]], 0.012), lamp, 0.02);
  p.onTail(shell, rounded([[-0.3, 1.0], [0.3, 1.0], [0.3, 1.05], [-0.3, 1.05]], 0.015), chrome, 0.014);
  p.onTail(shell, rounded([[-0.27, 0.8], [0.27, 0.8], [0.27, 0.91], [-0.27, 0.91]], 0.01), white, 0.014);
  p.onTail(shell, [[-0.86, 0.38], [0.86, 0.38], [0.86, 0.46], [-0.86, 0.46]], trim, 0.012);
  p.onTail(shell, [[-0.84, 0.63], [0.84, 0.63], [0.84, 0.64], [-0.84, 0.64]], trim, 0.008);
  p.onTail(shell, rounded([[-0.22, 1.755], [0.22, 1.755], [0.22, 1.78], [-0.22, 1.78]], 0.008), tail, 0.012);
  p.tube([shell.tail(-0.02, 1.25, 0.03), shell.tail(0.4, 1.28, 0.03)], 0.01, trim);
  p.tube([shell.tail(0.8, 1.27, 0.004), shell.tail(0.8, 0.66, 0.004)], 0.004, trim);
  p.tube([shell.tail(-0.8, 1.27, 0.004), shell.tail(-0.8, 0.66, 0.004)], 0.004, trim);

  // pop-up roof (closed) lying on the body with a shadow gap, awning on the right
  const pop = new Shell({
    rear: -2.33, front: 0.98, crown: 0.02, sill: () => 1.885, top: curve([[-2.33, 1.95], [-2.2, 1.985], [0.4, 1.99], [0.8, 1.965], [0.98, 1.915]]),
    half: (z) => curve([[-2.33, 0.68], [-2.1, 0.74], [0.6, 0.74], [0.98, 0.64]])(z), edge: () => 0.025,
    bend: (v) => { if (v.z > 0.6) v.z -= 0.1 * (v.x / 0.7) ** 2 * ((v.z - 0.6) / 0.38); },
  });
  p.box(1.44, 0.03, 3.1, 0, 1.895, -0.75, trim, 0.01);
  p.mesh(pop.geometry(), paint);
  p.box(0.09, 0.1, 2.6, -0.83, 1.915, -0.75, alloy, 0.035);
  p.mesh(new THREE.ConeGeometry(0.03, 0.09, 10), trim, 0, 2.01, -2.1);

  mergeParts(body);
  const wheels = fourWheels({ r: R, width: 0.235, rim: 0.235, tyre: rubber, face: alloy, dark: trim, nut: chrome, style: 'alloy' }, 0.835, AX, -AX);
  return { body, materials, wheels, height: 2.0, wheelRadius: R };
}
