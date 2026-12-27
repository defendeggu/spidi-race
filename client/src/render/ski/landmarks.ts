import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Track } from '@spidi/shared/ski';
import { bannerTexture, stoneTexture } from './textures';

type Place = Track['landmarks'][number];

/** railing beside the net: distance (m), height, distance of the posts */
const RAIL_OUT = 0.35, RAIL_HEIGHT = 1.35, RAIL_POST = 2;
/** underpass: height of the arch and of the wall, half its width (m) */
const ARCH = 7.6, WALL = 9.6, WALL_HALF = 48;
const WALL_DEEP = 24;

/** name board: size, height of its middle, how far behind the net (m) */
const BOARD = { w: 6, h: 6 / 5.3, y: 3, out: 2 };

/** Where the name board of the bridge stands: this far below its lower end (m along the piste). */
export const boardAt = (m: Place) => m.s + m.length / 2 + 14;

/** Name board on two posts behind the net, on the right of those who come up (Spidi Race) and readable for them. */
function signBoard(t: Track, text: string, s: number, cloth: string, wood: number) {
  const group = new THREE.Group(), p = t.pointAt(s, -t.netOffset(s) - BOARD.out), tg = t.tangent(s), tex = bannerTexture(text, cloth);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 }));
  face.position.y = BOARD.y;
  const stand = new THREE.Mesh(mergeGeometries([-2.6, 2.6].map((x) => new THREE.BoxGeometry(0.16, 5, 0.16).translate(x, 1.2, -0.12)))!, new THREE.MeshLambertMaterial({ color: wood }));
  stand.castShadow = true;
  group.add(face, stand);
  group.position.set(p.x, p.y, p.z);
  group.rotation.y = Math.atan2(tg.x, tg.z);
  return group;
}

/**
 * Bridge and underpass of the Lauberhorn, built after photos: the little bridge carries the piste over a
 * gully with a stream; at the "Wasserstation" the piste runs through a concrete arch in a wall of natural
 * stone, on top a mountain railway. The ground is shaped in shared/ (Track.gully).
 */
export class Landmarks {
  readonly group = new THREE.Group();

  constructor(private readonly t: Track) {
    for (const m of t.landmarks) (m.type === 'bridge' ? this.bridge(m) : this.underpass(m));
  }

  private mat(params: THREE.MeshLambertMaterialParameters) {
    const m = new THREE.MeshLambertMaterial(params);
    return m;
  }

  private add(parts: THREE.BufferGeometry[], m: THREE.Material, parent: THREE.Object3D = this.group) {
    const g = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }

  /** beam between two points */
  private beam(a: THREE.Vector3, b: THREE.Vector3, w: number, h: number) {
    const d = b.clone().sub(a), m = a.clone().add(b).multiplyScalar(0.5);
    const g = new THREE.BoxGeometry(w, h, d.length() + w * 0.5);
    return g.applyMatrix4(new THREE.Matrix4().lookAt(b, a, new THREE.Vector3(0, 1, 0)).setPosition(m));
  }

  private bridge(m: Place) {
    const { t } = this, from = m.s - m.length / 2, n = Math.round(m.length / RAIL_POST);
    const wood: THREE.BufferGeometry[] = [], snow: THREE.BufferGeometry[] = [], steel: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [], stone: THREE.BufferGeometry[] = [], pads: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const at = (s: number, up: number, out = RAIL_OUT) => {
        const d = side * (t.netOffset(s) + out), c = t.center(s), tg = t.tangent(s);
        // the deck is level with the edge of the piste, whatever the ground beside it does
        return new THREE.Vector3(c.x - tg.z * d, t.pointAt(s, side * t.netOffset(s)).y + up, c.z + tg.x * d);
      };
      for (let k = 0; k <= n; k++) {
        const s = from + (k / n) * m.length;
        wood.push(this.beam(at(s, -0.5), at(s, RAIL_HEIGHT), 0.16, 0.16));
        if (k === n) break;
        const e = from + ((k + 1) / n) * m.length;
        for (const h of [0.45, 0.9, RAIL_HEIGHT]) wood.push(this.beam(at(s, h), at(e, h), 0.09, 0.16));
        snow.push(this.beam(at(s, RAIL_HEIGHT + 0.13), at(e, RAIL_HEIGHT + 0.13), 0.17, 0.12));
        // edge of the deck, cross planks showing below the snow, steel girder and the dark underside
        snow.push(this.beam(at(s, -0.02, 0.1), at(e, -0.02, 0.1), 1.1, 0.16));
        wood.push(this.beam(at(s, -0.22, 0.2), at(e, -0.22, 0.2), 1, 0.2));
        steel.push(this.beam(at(s, -0.72, 0.3), at(e, -0.72, 0.3), 0.3, 0.8));
        dark.push(this.beam(at(s, -4, 0.1), at(e, -4, 0.1), 0.2, 6));
      }
      // abutments of stone on both banks
      for (const s of [from + 1.2, from + m.length - 1.2]) stone.push(this.beam(at(s - 1.6, -4, 0.25), at(s + 1.6, -4, 0.25), 1, 6.2));
      // orange pads in front of the first posts at both ends: those of the lower one is what one sees coming up
      for (const s of [from - 0.5, from + m.length - 2.2]) pads.push(this.beam(at(s, 0.75, 0), at(s + 2.7, 0.75, 0), 0.4, 1.5));
    }
    const planks = this.mat({ color: 0x7a5230 });
    this.add(wood, planks);
    this.add(snow, this.mat({ color: 0xf4f7fc }));
    this.add(steel, this.mat({ color: 0x5c6675 }));
    this.add(dark, this.mat({ color: 0x1a202b }));
    this.add(stone, this.mat({ color: 0x85868a }));
    this.add(pads, this.mat({ color: 0xff7a1a, emissive: 0xff7a1a, emissiveIntensity: 0.15 }));
    this.stream(m);
    this.group.add(signBoard(t, 'BRÜGGLI-S', boardAt(m), '#6b4526', 0x5d3a20));
  }

  /** Water in the gully on both sides of the bridge. */
  private stream(m: Place) {
    const { t } = this, pos: number[] = [], idx: number[] = [];
    for (const side of [-1, 1]) {
      const first = pos.length / 3, n = 14;
      for (let k = 0; k <= n; k++) {
        const d = side * (t.netOffset(m.s) + 1.2 + k * 1.7), wave = Math.sin(k * 1.1) * 0.8;
        for (const e of [-0.9, 0.9]) {
          const c = t.center(m.s), tg = t.tangent(m.s), x = c.x - tg.z * d + tg.x * (wave + e), z = c.z + tg.x * d + tg.z * (wave + e);
          pos.push(x, t.heightAt(x, z).y + 0.3, z);
        }
        const a = first + k * 2;
        if (k < n) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.group.add(new THREE.Mesh(g, this.mat({ color: 0x4a7f96, side: THREE.DoubleSide, emissive: 0x1a3440 })));
  }

  private underpass(m: Place) {
    const { t } = this, c = t.center(m.s), tg = t.tangent(m.s), g = new THREE.Group();
    // local x across the piste to the right, −z downhill
    g.position.set(c.x, c.y, c.z);
    g.rotation.y = Math.atan2(-tg.x, -tg.z);
    const half = t.netOffset(m.s) + 0.5, depth = m.length;
    const arch = (a: number, b: number, from: number, to: number) => Array.from({ length: 25 }, (_, k) => {
      const w = from + ((to - from) * k) / 24;
      return new THREE.Vector2(Math.cos(w) * a, Math.sin(w) * b);
    });
    const wall = new THREE.Shape([
      new THREE.Vector2(-WALL_HALF, -WALL_DEEP), new THREE.Vector2(-half, -WALL_DEEP), ...arch(half, ARCH, Math.PI, 0),
      new THREE.Vector2(half, -WALL_DEEP), new THREE.Vector2(WALL_HALF, -WALL_DEEP), new THREE.Vector2(WALL_HALF, WALL), new THREE.Vector2(-WALL_HALF, WALL),
    ]);
    const tex = stoneTexture();
    this.add([new THREE.ExtrudeGeometry(wall, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)], this.mat({ map: tex }), g);
    // ring of concrete around the arch on both sides
    const ring = new THREE.Shape([...arch(half + 1.3, ARCH + 1.1, Math.PI, 0), new THREE.Vector2(half + 1.3, -3), new THREE.Vector2(half - 0.05, -3), ...arch(half - 0.05, ARCH - 0.05, 0, Math.PI), new THREE.Vector2(-half + 0.05, -3), new THREE.Vector2(-half - 1.3, -3)]);
    this.add([new THREE.ExtrudeGeometry(ring, { depth: depth + 0.7, bevelEnabled: false }).translate(0, 0, -depth / 2 - 0.35)], this.mat({ color: 0xa9acb0 }), g);
    // yellow pads at both entries
    this.add([-1, 1].flatMap((e) => [-1, 1].map((k) => new THREE.BoxGeometry(0.5, 2.2, 1.6).translate(e * (half - 0.25), 0.9, k * (depth / 2 + 0.6)))), this.mat({ color: 0xf2c21a, emissive: 0xf2c21a, emissiveIntensity: 0.12 }), g);
    // snow on top, rails, posts and wire of the railway
    const bar = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    this.add([bar(2 * WALL_HALF, 0.3, 1.2, 0, WALL + 0.45, depth / 2 - 0.4), bar(2 * WALL_HALF, 0.3, 1.2, 0, WALL + 0.45, -depth / 2 + 0.4), bar(2 * WALL_HALF, 0.12, depth, 0, WALL + 0.06, 0)], this.mat({ color: 0xf4f7fc }), g);
    const steel = [-0.4, 0, 0.4].map((z) => bar(2 * WALL_HALF, 0.16, 0.08, 0, WALL + 0.2, z));
    for (let x = -WALL_HALF + 6; x < WALL_HALF; x += 21) steel.push(bar(0.18, 6, 0.18, x, WALL + 3, -2.4), bar(0.1, 0.1, 2.6, x, WALL + 5.6, -1.2));
    steel.push(bar(2 * WALL_HALF, 0.04, 0.04, 0, WALL + 5.5, 0));
    this.add(steel, this.mat({ color: 0x39404c }), g);
    this.train(g);
    this.group.add(g);
  }

  /** Two coaches wait above the arch, full of people who watch. */
  private train(parent: THREE.Object3D) {
    const upper: THREE.BufferGeometry[] = [], lower: THREE.BufferGeometry[] = [], glass: THREE.BufferGeometry[] = [], roof: THREE.BufferGeometry[] = [];
    const y = WALL + 0.5;
    const bar = (w: number, h: number, d: number, x: number, dy: number, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + dy, z);
    for (const x of [-10.5, 4.5]) {
      lower.push(bar(14.4, 1.3, 2.5, x, 0.85));
      upper.push(bar(14.4, 1.35, 2.46, x, 2.15));
      roof.push(bar(14.2, 0.24, 2.3, x, 2.95));
      for (let k = -4; k <= 4; k++) glass.push(bar(1.15, 0.85, 2.54, x + k * 1.5, 2.1));
    }
    this.add(lower, this.mat({ color: 0x1f6b43 }), parent);
    this.add(upper, this.mat({ color: 0xf0c738 }), parent);
    this.add(glass, this.mat({ color: 0x1c2733 }), parent);
    this.add(roof, this.mat({ color: 0xe9eef6 }), parent);
  }
}
