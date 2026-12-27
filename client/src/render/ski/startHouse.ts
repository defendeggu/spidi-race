import * as THREE from 'three';
import type { Track } from '@spidi/shared/ski';
import { bannerTexture } from './textures';

/** the skiers stand this far from the top (m) */
const START_S = 3;
/** height of the roof's front edge above the skiers' skis, its rise towards the back, depth of the house (m) */
const ROOF = 4.3;
const ROOF_RISE = 0.34;
const BACK = 8;
/** free room beside the outer skiers (m) */
const SIDE = 2.6;
/** start bar: this far in front of the boots, at knee height; opens within this time (s) */
const BAR_AHEAD = 0.75;
const BAR_HEIGHT = 0.55;
const BAR_HALF = 0.95;
const BAR_OPEN_S = 0.18;
/** a clock on each side stands this far down the ramp (m) */
const CLOCK_AHEAD = 9;

/**
 * Start house on top of the ramp (concept M8): one roof over a start box per skier, each with its own
 * start bar that swings open at the signal, and clocks down the ramp that count to it.
 */
export class StartHouse {
  readonly group = new THREE.Group();
  private readonly bars: THREE.Object3D[] = [];
  private readonly screen: CanvasRenderingContext2D;
  private readonly screenTexture: THREE.CanvasTexture;
  private shown = '';
  private open = 0;

  constructor(t: Track, lanes: readonly number[]) {
    const o = t.pointAt(START_S, 0), tg = t.tangent(START_S);
    this.group.position.set(o.x, o.y, o.z);
    // local −Z runs down the ramp, +X is the right side
    this.group.rotation.y = Math.atan2(-tg.x, -tg.z);
    const ground = (x: number, z: number) => {
      const wx = o.x - tg.z * x - tg.x * z, wz = o.z + tg.x * x - tg.z * z;
      return t.heightAt(wx, wz).y - o.y;
    };
    const half = Math.max(...lanes.map(Math.abs)) + SIDE;
    const mat = (color: number) => {
      const m = new THREE.MeshLambertMaterial({ color });
      return m;
    };
    const wood = mat(0x9a6236), dark = mat(0x5d3a20), snow = mat(0xf2f6fc), red = mat(0xd8222e);
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, parent: THREE.Object3D = this.group) => {
      const g = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const length = BACK + 1.4, middle = BACK / 2 - 0.7, roofY = (z: number) => ROOF + ROOF_RISE * z;
    // side walls: boards that follow the slope
    for (const x of [-half, half])
      for (let z = -0.4; z < BACK; z += 1.4) {
        const low = Math.min(ground(x, z - 0.7), ground(x, z + 0.7)) - 0.6, high = roofY(z - 0.7);
        box(0.14, high - low, 1.41, x, (high + low) / 2, z, wood);
      }
    const low = ground(0, BACK) - 1;
    box(half * 2, roofY(BACK) - low, 0.14, 0, (roofY(BACK) + low) / 2, BACK, wood);
    // roof, a thick layer of snow on it, icicle board in front
    const tilt = -Math.atan(ROOF_RISE), slope = length / Math.cos(tilt);
    box(half * 2 + 1.2, 0.16, slope, 0, roofY(middle) + 0.08, middle, dark).rotation.x = tilt;
    box(half * 2 + 1, 0.34, slope - 0.3, 0, roofY(middle) + 0.33, middle, snow).rotation.x = tilt;
    for (const x of [-half, half]) box(0.24, ROOF + 1, 0.24, x, ROOF / 2 - 0.5, -1.2, dark);

    const sign = bannerTexture('START', '#1f4fb8');
    const signMat = new THREE.MeshLambertMaterial({ map: sign, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.4, side: THREE.DoubleSide });
    const w = Math.min(9, half * 2);
    const signGeo = new THREE.PlaneGeometry(w, w / 5.3);
    const banner = new THREE.Mesh(signGeo, signMat);
    banner.position.set(0, ROOF + w / 10.6 + 0.1, -1.55);
    banner.rotation.y = Math.PI;
    this.group.add(banner);

    // start boxes: low rails, two posts, the bar turns on the left one
    for (const lane of lanes) {
      for (const x of [lane - 1.15, lane + 1.15]) {
        box(0.1, 0.45, 2.6, x, ground(x, 0.9) + 0.4, 0.9, dark).rotation.x = -Math.atan((ground(x, 2.2) - ground(x, -0.4)) / 2.6);
        box(0.12, 1.1, 0.12, x, ground(x, -BAR_AHEAD) + 0.45, -BAR_AHEAD, dark);
      }
      const hinge = new THREE.Group();
      hinge.position.set(lane - 1.08, ground(lane, -BAR_AHEAD) + BAR_HEIGHT, -BAR_AHEAD);
      box(BAR_HALF * 2, 0.07, 0.05, BAR_HALF, 0, 0, red, hinge);
      this.group.add(hinge);
      this.bars.push(hinge);
    }

    // clocks
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    this.screen = canvas.getContext('2d')!;
    this.screenTexture = new THREE.CanvasTexture(canvas);
    this.screenTexture.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshBasicMaterial({ map: this.screenTexture, toneMapped: false });
    const faceGeo = new THREE.PlaneGeometry(1.3, 1.3);
    for (const cx of [-half - 0.6, half + 0.6]) {
      const cy = ground(cx, -CLOCK_AHEAD);
      box(0.16, 2.6, 0.16, cx, cy + 1.1, -CLOCK_AHEAD - 0.12, dark);
      box(1.5, 1.5, 0.16, cx, cy + 3, -CLOCK_AHEAD - 0.1, dark);
      const clock = new THREE.Mesh(faceGeo, face);
      clock.position.set(cx, cy + 3, -CLOCK_AHEAD + 0.01);
      this.group.add(clock);
    }
    this.draw('');
  }

  private draw(text: string) {
    if (text === this.shown && text) return;
    this.shown = text;
    const g = this.screen, go = text === 'LOS';
    g.fillStyle = go ? '#0f8a3c' : '#10141f';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = go ? '#fff' : '#ffd23c';
    g.font = `900 ${go ? 52 : 100}px Arial Black, Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text || '–', 64, 70);
    this.screenTexture.needsUpdate = true;
  }

  /** Once per frame: seconds left to the start signal, 0 = the way is free. */
  show(left: number, dt: number) {
    this.draw(left > 0 ? String(left) : 'LOS');
    this.open = left > 0 ? 0 : Math.min(1, this.open + dt / BAR_OPEN_S);
    // the bar swings away down the ramp
    for (const b of this.bars) b.rotation.y = this.open * 1.9;
  }
}
