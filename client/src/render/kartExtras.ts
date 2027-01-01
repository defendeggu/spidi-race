import type { Extras } from '@spidi/shared';
import * as THREE from 'three';
import { metalMat, paintMat } from './carPaint';
import { collect } from './streetCars';

/** Extras from the other Spidi games on a kart (shared/src/extras.ts): another paint and a crown on the helmet. */

const GOLD = '#f2b21c', TILE = 0.62;
const waves = new Map<string, THREE.Texture>();

/** Waves in turquoise and sand over the colour of the kart, as on the beach of Spidi Islands; one tile is TILE metres long. */
function islandMap(color: string) {
  const hit = waves.get(color);
  if (hit) return hit;
  const size = 128, data = new Uint8Array(size * size * 4);
  const [base, turquoise, sand] = [color, '#18b5b0', '#ffdf9a'].map((c) => {
    const n = new THREE.Color(c).getHex(THREE.SRGBColorSpace);
    return [n >> 16, (n >> 8) & 255, n & 255];
  });
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = (y / size + 0.035 * Math.sin((x / size) * Math.PI * 2 * 2) + 1) % 1;
    data.set([...(v < 0.24 ? turquoise : v < 0.33 ? sand : v > 0.91 ? sand : base), 255], (y * size + x) * 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  waves.set(color, map);
  return map;
}

/** The pattern lies on the kart from above, across the driving direction; seen from behind the helmet still shows the colour of the kart. */
export function patternUv(g: THREE.BufferGeometry) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) uv.set([p.getX(i) / TILE, p.getZ(i) / TILE + 0.5], i * 2);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export const kartPaint = (color: string, extras: Extras) =>
  extras.paint === 'lack-gold' ? metalMat(GOLD, 0.24) : extras.paint === 'lack-insel' ? paintMat('#ffffff', { map: islandMap(color) }) : paintMat(color);

let crown: THREE.BufferGeometry | null = null, crownMat: THREE.Material | null = null;

/** Crown with five points and coloured stones, sitting on the helmet of the driver. */
export function crownMesh() {
  if (!crown) {
    const root = new THREE.Group(), mark = (c: string) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    const gold = mark('#ffc62e'), stones = [mark('#e8433a'), mark('#18b5b0')], r = 0.2, n = 5;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      root.add(o);
      return o;
    };
    // a band that rises to the points, seen from outside and (mirrored, so it faces inwards) from inside
    for (const side of [1, 0.9]) {
      const g = new THREE.CylinderGeometry(r * side * 1.12, r * side, 0.2, n * 4, 1, true), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) {
        const k = i % (n * 4 + 1) % 4;
        p.setY(i, k === 0 ? 0.1 : k === 2 ? -0.03 : 0.035);
      }
      if (side < 1) g.scale(-1, 1, 1);
      g.computeVertexNormals();
      add(g, gold, 0, 0.1, 0);
    }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = a + Math.PI / n;
      add(new THREE.SphereGeometry(0.032, 8, 6), gold, Math.sin(a) * r * 1.12, 0.215, Math.cos(a) * r * 1.12);
      add(new THREE.SphereGeometry(0.024, 6, 5), stones[i % 2], Math.sin(b) * r * 1.03, 0.045, Math.cos(b) * r * 1.03);
    }
    crown = collect(root, () => true);
    root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }
  if (!crownMat) {
    crownMat = metalMat('#ffffff', 0.3, { emissive: '#4a2c00' });
    (crownMat as THREE.MeshPhongMaterial).vertexColors = true;
  }
  const m = new THREE.Mesh(crown, crownMat);
  m.position.set(0, 1.735, -0.27);
  m.rotation.x = -0.1;
  return m;
}
