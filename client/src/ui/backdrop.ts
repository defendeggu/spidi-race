import * as THREE from 'three';
import { type Extras, getCar, gridPosition, type Track } from '@spidi/shared';
import { CarVisual } from '../render/carModel';
import { getTownWorld } from '../render/townWorld';
import { getWorld, type World } from '../render/world';
import { renderViewports } from '../renderer';
import { createCarState } from '@spidi/shared';

/** Slowly orbiting camera around the selected car(s) on the start grid, shown behind the menus. */
export class Backdrop {
  private camera = new THREE.PerspectiveCamera(50, 1, 0.3, 9000);
  private world: World | null = null;
  private visuals: CarVisual[] = [];
  private raf = 0;
  private angle = 0.6;
  private last = 0;
  private center = new THREE.Vector3();
  private trackId = '';
  private cars = '';

  /** extras: what the karts wear, in the order of the cars */
  show(trackId: string, carIds: string[], extras: Extras[] = []) {
    const cars = JSON.stringify([carIds, extras]);
    if (trackId !== this.trackId || cars !== this.cars) {
      this.clear();
      this.trackId = trackId;
      this.cars = cars;
      this.world = getWorld(trackId);
      const track = this.world.track;
      carIds.forEach((id, k) => {
        const v = new CarVisual(getCar(id), undefined, 0, extras[k]);
        const g = gridPosition(track, carIds.length > 1 ? k : 0);
        const s = createCarState('menu', track, g.x, g.z, g.heading);
        v.update(g.x, g.y, g.z, g.heading, s, 1, track.upAt(s.idx, { x: 0, y: 1, z: 0 }), 0);
        this.world!.dynamic.add(v.group);
        this.visuals.push(v);
      });
      const c = this.center.set(0, 0, 0);
      for (const v of this.visuals) c.add(v.group.position);
      c.divideScalar(Math.max(1, this.visuals.length));
      this.groundHeading = gridPosition(track as Track, 0).heading;
    }
    if (!this.raf) {
      this.last = performance.now();
      const loop = (now: number) => {
        this.raf = requestAnimationFrame(loop);
        this.render(Math.max(0, (now - this.last) / 1000));
        this.last = now;
      };
      this.raf = requestAnimationFrame(loop);
    }
  }

  private groundHeading = 0;

  private render(dt: number) {
    if (!this.world) return;
    if (this.debugView(dt)) return;
    this.angle += Math.min(dt, 0.1) * 0.18;
    const a = this.groundHeading + this.angle;
    const r = [8, 8, 11, 14, 17][Math.min(4, this.visuals.length)];
    this.camera.position.set(this.center.x + Math.sin(a) * r, this.center.y + 2.6, this.center.z + Math.cos(a) * r);
    this.camera.lookAt(this.center.x, this.center.y + 0.6, this.center.z);
    this.world.piste?.animate(Math.min(dt, 0.1), this.visuals.map((v) => v.group.position));
    renderViewports(this.world.scene, [{ camera: this.camera, rect: [0, 0, 1, 1] }]);
  }

  /**
   * Developer aid: `?view=<trackId>@<metres>` places the camera on the track at that distance
   * (slowly driving forward) to inspect the scenery there.
   */
  private debugS = -1;
  private debugView(dt: number) {
    // `?townview=x,z,yawDeg[,height]`: a fixed camera in the practice town (`&nofog`: without fog, for overviews)
    const tv = /[?&]townview=(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)(?:,([\d.]+))?/.exec(location.search);
    if (tv) {
      document.getElementById('ui')!.style.display = 'none';
      const [x, z, yaw] = [Number(tv[1]), Number(tv[2]), (Number(tv[3]) * Math.PI) / 180];
      const h = Number(tv[4] ?? 2.5);
      this.camera.position.set(x, h, z);
      // high cameras look down at the ground in front of them, low ones straight ahead
      const ahead = h > 40 ? h * 1.1 : 50;
      this.camera.lookAt(x + Math.sin(yaw) * ahead, h > 40 ? 0 : h * 0.6, z + Math.cos(yaw) * ahead);
      const scene = getTownWorld().scene;
      if (/[?&]nofog\b/.test(location.search)) scene.fog = null;
      renderViewports(scene, [{ camera: this.camera, rect: [0, 0, 1, 1] }]);
      return true;
    }
    const m = /[?&]view=([a-z-]+)@(\d+)/.exec(location.search);
    if (!m) return false;
    const world = getWorld(m[1]);
    if (this.debugS < 0) {
      this.debugS = Number(m[2]);
      document.getElementById('ui')!.style.display = 'none';
    }
    this.debugS += Math.min(dt, 0.1) * 8;
    const p = world.track.pointAt(this.debugS, 0);
    const q = world.track.pointAt(this.debugS + 40, 0);
    this.camera.position.set(p.x, p.y + 2.5, p.z);
    this.camera.lookAt(q.x, q.y + 1.5, q.z);
    world.piste?.animate(Math.min(dt, 0.1), [p]);
    renderViewports(world.scene, [{ camera: this.camera, rect: [0, 0, 1, 1] }]);
    return true;
  }

  private clear() {
    for (const v of this.visuals) v.dispose();
    this.visuals = [];
  }

  hide() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.clear();
    this.trackId = '';
    this.cars = '';
  }
}
