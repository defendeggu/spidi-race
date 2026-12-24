import * as THREE from 'three';
import { curve, fourWheels, mergeParts, Parts, rounded, Shell } from './bodywork';
import { glassMat, lampMat, metalMat, paintMat, plasticMat, rubberMat } from './carPaint';

/**
 * Toro Fulmine: a low mid-engined wedge with sharp folds, big side intakes, engine louvres and a rear wing.
 * Its own design in the proportions of a V12 sports car; no brand marks.
 */
export function buildAventador(color: string, tail: THREE.Material) {
  const body = new THREE.Group(), p = new Parts(body);
  const paint = paintMat(color), carbon = plasticMat('#15181a'), glass = glassMat('#101a21'), rubber = rubberMat();
  const alloy = metalMat('#4a5258', 0.32), metal = metalMat('#b3babf', 0.25), red = plasticMat('#c91d19'), lamp = lampMat('#dfe8ec');
  const led = new THREE.MeshBasicMaterial({ color: '#effaff' });
  const materials = [paint, carbon, glass, rubber, alloy, metal, red, lamp, led];

  const FRONT = 2.4, REAR = -2.36, AX = 1.35, R = 0.35;
  const arches = [{ z: AX, y: R, r: 0.4 }, { z: -AX, y: R, r: 0.41 }];
  // lower body: sharp waist fold, wheel bulges, a nose that comes to a point
  const wide = curve([[0.2, 0.9], [0.42, 0.94], [0.68, 0.985], [0.74, 0.975], [0.98, 0.86]], false);
  const plan = curve([[REAR, 0.97], [-1.9, 1.03], [-1.0, 1.03], [-0.2, 0.965], [0.7, 0.96], [1.35, 1.02], [1.8, 0.99], [FRONT, 0.84]]);
  const shell = new Shell({
    rear: REAR, front: FRONT, arches, crown: -0.012,
    sill: curve([[REAR, 0.34], [-1.9, 0.24], [1.9, 0.22], [FRONT, 0.24]]),
    top: curve([[REAR, 0.86], [-1.9, 0.93], [-1.35, 0.94], [-0.6, 0.86], [0.6, 0.81], [1.2, 0.835], [1.55, 0.8], [FRONT, 0.52]]),
    half: (z, y) => wide(y) * plan(z), edge: () => 0.035,
    bend: (v) => {
      const f = Math.max(0, (v.z - 1.7) / (FRONT - 1.7)), b = Math.max(0, (-1.9 - v.z) / (-1.9 - REAR));
      v.z += f * f * (-0.2 * Math.abs(v.x / 0.9) ** 1.6 + 0.1 * Math.max(0, 0.45 - v.y)) + b * (0.1 * (v.x / 0.95) ** 2 + 0.28 * Math.max(0, 0.75 - v.y));
    },
  });
  p.mesh(shell.geometry(0.32), paint);
  // cabin: windscreen in one line with the bonnet, fastback down to the engine
  const roof = new Shell({
    rear: -1.95, front: 1.24, sill: () => 0.74, corners: [0.2], crown: 0.02,
    top: curve([[-1.95, 0.93], [-1.2, 1.07], [-0.6, 1.17], [-0.15, 1.195], [0.2, 1.17], [1.24, 0.79]]),
    half: (z, y) => curve([[0.74, 0.9], [0.86, 0.84], [1.2, 0.6]], false)(y) * curve([[-1.95, 0.76], [-1, 0.95], [0.1, 1], [1.24, 0.9]])(z), edge: () => 0.045,
  });
  p.mesh(roof.geometry(0.4), paint);
  p.box(1.7, 0.16, 3.9, 0, 0.27, 0, carbon);
  for (const z of [AX, -AX]) p.pair(0.42, 0.42, 0.84, 0.6, 0.46, z, carbon, 0.015);
  for (const a of arches) p.arch(shell, a, 0.03, 0.008, paint);

  // glass
  p.onTop(roof, rounded([[-0.74, 1.14], [0.74, 1.14], [0.55, 0.23], [-0.55, 0.23]], 0.05), carbon, 0.004);
  p.onTop(roof, rounded([[-0.7, 1.1], [0.7, 1.1], [0.52, 0.27], [-0.52, 0.27]], 0.04), glass, 0.009);
  p.onSide(roof, rounded([[-0.72, 0.89], [0.92, 0.87], [0.24, 1.12], [-0.3, 1.135]], 0.03), carbon, 0.005);
  p.onSide(roof, rounded([[-0.62, 0.905], [0.8, 0.89], [0.22, 1.1], [-0.28, 1.115]], 0.025), glass, 0.01);
  p.tube([roof.over(-0.05, 1.12, 0.02), roof.over(0.3, 1.02, 0.02), roof.over(0.52, 0.93, 0.02)], 0.008, carbon);
  // engine cover: hexagonal louvres down the middle
  p.onTop(roof, [[-0.4, -0.78], [0.4, -0.78], [0.5, -1.9], [-0.5, -1.9]], carbon, 0.006, 24);
  for (let i = 0; i < 5; i++) {
    const z = -0.95 - i * 0.2, w = 0.36 + i * 0.022, c = roof.over(0, z, 0.012);
    p.box(w * 2, 0.018, 0.12, 0, c.y, z, alloy, 0.007).rotation.x = -0.02;
  }

  // sides: door seam, large intake behind the door, sills, mirrors
  p.onSide(shell, [[-0.5, 0.38], [-0.95, 0.74], [-0.72, 0.76], [-0.12, 0.38]], carbon, 0.006);
  p.onSide(shell, [[-0.62, 0.38], [-0.7, 0.38], [-0.99, 0.745], [-0.95, 0.745]], paint, 0.03);
  p.onSide(shell, [[-1.0, 0.84], [-0.55, 0.8], [-0.62, 0.86], [-0.98, 0.88]], carbon, 0.008);
  p.seam(shell, [[0.8, 0.79], [0.86, 0.62], [0.72, 0.36]], carbon);
  p.seam(shell, [[0.72, 0.34], [-0.1, 0.34], [-0.62, 0.76]], carbon);
  p.onSide(shell, [[-0.86, 0.225], [0.88, 0.225], [0.9, 0.31], [-0.84, 0.31]], carbon, 0.035, [-1, 1], 2, 12);
  for (const s of [-1, 1]) {
    p.box(0.012, 0.025, 0.16, s * 0.945, 0.7, -0.28, carbon, 0.005);
    p.tube([[s * 0.8, 0.88, 0.72], [s * 0.93, 0.95, 0.7], [s * 1.0, 0.97, 0.68]], 0.018, carbon);
    p.box(0.19, 0.1, 0.17, s * 1.05, 0.98, 0.66, paint, 0.035);
    p.box(0.16, 0.075, 0.012, s * 1.05, 0.98, 0.572, metal, 0.005);
  }

  // folds on the bonnet, slim lamps with a double light strip, wide intakes, splitter
  for (const s of [-1, 1]) {
    const flip = (poly: [number, number][]): [number, number][] => poly.map(([x, z]) => [s * x, z]);
    p.tube([[0.5, 1.2], [0.42, 1.7], [0.2, 2.3]].map(([x, z]) => shell.over(s * x, z, -0.006)), 0.014, paint);
    p.onTop(shell, flip([[0.52, 2.14], [0.8, 2.06], [0.87, 1.62], [0.74, 1.66]]), carbon, 0.006);
    p.onTop(shell, flip([[0.57, 2.1], [0.6, 2.1], [0.8, 1.68], [0.77, 1.68]]), led, 0.014);
    p.onTop(shell, flip([[0.68, 2.08], [0.71, 2.075], [0.845, 1.7], [0.82, 1.7]]), led, 0.014);
    const c = shell.over(s * 0.66, 2.0, 0.004);
    p.mesh(new THREE.SphereGeometry(0.045, 16, 10).scale(1, 0.4, 1), lamp, c.x, c.y, c.z);
  }
  p.noseP(shell, [[0.26, 0.29], [0.8, 0.29], [0.76, 0.44], [0.4, 0.44]], carbon, 0.008);
  p.noseP(shell, [[0.3, 0.36], [0.78, 0.36], [0.78, 0.372], [0.3, 0.372]], alloy, 0.016);
  p.noseP(shell, [[0.5, 0.29], [0.52, 0.29], [0.57, 0.44], [0.55, 0.44]], paint, 0.02);
  p.onNose(shell, [[-0.2, 0.29], [0.2, 0.29], [0.16, 0.35], [-0.16, 0.35]], carbon, 0.008);
  const lip = new THREE.Shape([[-0.86, 1.8], [0.86, 1.8], [0.84, 2.24], [0.3, 2.47], [-0.3, 2.47], [-0.84, 2.24]].map(([x, z]) => new THREE.Vector2(x, -z)));
  p.mesh(new THREE.ExtrudeGeometry(lip, { depth: 0.025, bevelEnabled: false }).rotateX(-Math.PI / 2), carbon, 0, 0.205, 0);

  // rear: dark panel with light strips, mesh, centre exhaust, diffuser, wing
  p.onTail(shell, [[-0.9, 0.56], [0.9, 0.56], [0.88, 0.8], [-0.88, 0.8]], carbon, 0.008);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = s * (0.36 + i * 0.19), at = (dx: number, y: number) => shell.tail(x + s * dx, y, 0.02);
    p.tube([at(-0.06, 0.66), at(0, 0.73), at(0.07, 0.73)], 0.014, tail, 0.05, 6);
  }
  for (let i = -8; i <= 8; i++) p.onTail(shell, [[i * 0.095 - 0.004, 0.57], [i * 0.095 + 0.004, 0.57], [i * 0.095 + 0.004, 0.63], [i * 0.095 - 0.004, 0.63]], alloy, 0.014, 1, 1);
  p.onTail(shell, [[-0.8, 0.35], [0.8, 0.35], [0.88, 0.5], [-0.88, 0.5]], carbon, 0.012);
  p.box(0.34, 0.12, 0.16, 0, 0.47, REAR + 0.02, metal, 0.05);
  p.box(0.27, 0.07, 0.02, 0, 0.47, REAR - 0.056, carbon, 0.03);
  p.box(1.55, 0.05, 0.4, 0, 0.27, REAR + 0.22, carbon, 0.01).rotation.x = 0.25;
  for (const x of [-0.66, -0.36, 0.36, 0.66]) p.box(0.02, 0.17, 0.42, x, 0.29, REAR + 0.2, carbon, 0.006);
  p.box(1.62, 0.03, 0.24, 0, 1.03, REAR + 0.16, carbon, 0.012).rotation.x = 0.08;
  p.pair(0.03, 0.16, 0.14, 0.5, 0.95, REAR + 0.2, carbon, 0.01);

  mergeParts(body);
  const wheels = fourWheels({ r: R, width: 0.27, rim: 0.265, tyre: rubber, face: alloy, dark: carbon, nut: metal, style: 'sport' }, 0.87, AX, -AX);
  // the calipers stay with the holder instead of turning with the rim
  for (const h of wheels) new Parts(h).box(0.03, 0.15, 0.07, Math.sign(h.position.x) * 0.1, 0, 0.17, red, 0.015);
  return { body, materials, wheels, height: 1.2, wheelRadius: R };
}
