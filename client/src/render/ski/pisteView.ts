import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GATE_PENALTY, type Gate, type Track as RaceTrack } from '@spidi/shared';
import { GATE_PANEL, lineOffset, placeDecor, rng, TERRAIN, type Course, type Track, type Vec3 } from '@spidi/shared/ski';
import { Helicopter } from '../helicopter';
import { THEMES } from '../lighting';
import { moving, sunShadow } from '../shadows';
import { gateSignTexture } from '../textures';
import { Fans } from './fans';
import { FinishArea, inFinishArea, STAND_DEPTH } from './finishArea';
import { finishLoop } from './finishPlan';
import { graphics } from './graphics';
import { heliPad, PAD_RADIUS, type Pad } from './heliPad';
import { boardAt, Landmarks } from './landmarks';
import { buildMountains, buildSky, DAY, sunDirection } from './landscape';
import { crossStrip, pisteGeometry } from './pisteGeometry';
import { snowMaterial } from './snowMaterial';
import { StartHouse } from './startHouse';
import { bannerTexture, flagTexture, grooveTexture, netTexture, snowTexture } from './textures';
import { Wildlife } from './wildlife';

/** Trees and rocks are grouped in square blocks of this size (m) for frustum culling. */
const DECOR_BLOCK = 120;
/** How far the terrain mesh reaches beyond the centre line's bounding box (m). */
const MARGIN = 170;
/** the ground is drawn in squares of this many cells */
const TILE = 48;
/** dye lines beside the racing line (m): distance from it, width, length of a dash and of the gap */
const DYE_SIDE = 6;
const DYE_WIDTH = 0.24;
const DYE_DASH = 5;
const DYE_GAP = 4;
/** the red line at start and finish (m along the piste) */
const FINISH_LINE = 2;
/** the four boxes of the start house (m beside the middle) */
const LANES = [-5.25, -1.75, 1.75, 5.25];
/** the crowd is wild while a car is nearer to the line than this (m) */
const LOUD = 220;

/** Flags and banners: the sun shines through the cloth, bright also when seen against the light. */
const cloth = (map: THREE.Texture, side: THREE.Side = THREE.DoubleSide) => new THREE.MeshLambertMaterial({ map, side, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.55 });

/**
 * The 3D world of the Lauberhorn, taken over from Spidi Ski (trackView.ts there): terrain mesh from the shared height
 * function, the groomed piste on top, safety nets and edge markers, forest and rocks, gates, dye lines, kickers, the
 * arena around the finish, bridge and railway, animals, the rescue helicopter, sky and distant mountains.
 * The cars come up the piste (Spidi Race): what one has to read can be read from below, too.
 */
export class PisteView {
  /** direction towards the sun (for the sky, the light and the shadows) */
  readonly sunDir: THREE.Vector3;
  private readonly finish: FinishArea;
  private readonly fans: Fans;
  private wildlife!: Wildlife;
  private time = 0;
  /** the rescue helicopter waits here */
  private readonly pad: Pad;
  private readonly bottom: number;
  private readonly piste: Track;
  private readonly startLine: THREE.Vector3;

  constructor(readonly scene: THREE.Scene, race: RaceTrack) {
    const { track: t, course, bottom } = race.piste!, top = race.def.piste!.finish;
    this.bottom = bottom;
    this.piste = t;
    const line = t.center(course.finishS);
    this.startLine = new THREE.Vector3(line.x, line.y, line.z);
    this.pad = heliPad(t, course);
    scene.fog = new THREE.FogExp2(DAY.horizon, DAY.haze);
    this.sunDir = sunDirection(t, DAY.sun.up);
    scene.add(new THREE.HemisphereLight(DAY.hemi.sky, DAY.hemi.ground, DAY.hemi.power));
    const sun = new THREE.DirectionalLight(DAY.sun.color, DAY.sun.power);
    sun.userData.dir = this.sunDir;
    sunShadow(sun);
    scene.add(sun, sun.target);
    // what the renderer needs to know: shadows, reflections on the cars, and the tones of Spidi Ski
    Object.assign(scene.userData, { sun, theme: THEMES.snow, toneMapping: THREE.ACESFilmicToneMapping, exposure: 1.05 });
    scene.add(buildSky(this.sunDir).mesh);

    this.buildTerrain(t);
    this.buildPiste(t);
    this.buildNets(t);
    this.buildDecor(t, course);
    // uphill one reads what the skiers read, downhill what the cars need
    this.arch(t, course.finishS, ['ZIEL', '#d81f2a'], ['START', '#1f4fb8']);
    this.arch(t, top, ['SPIDI RACE', '#1f4fb8'], ['ZIEL', '#d81f2a']);
    this.buildGates(t, course);
    this.buildDyeLines(t, course);
    this.finish = new FinishArea(t, course, t.def.seed);
    this.fans = new Fans(t, course, this.sunDir);
    scene.add(moving(this.finish.group), moving(this.fans.group));
    this.buildBanners(t, course);
    this.buildKickers(t);
    this.buildFinishLine(t, course.finishS);
    this.buildFinishLine(t, top);
    this.buildHelicopter(t);
    this.buildRules(t, course);
    scene.add(new StartHouse(t, LANES).group, new Landmarks(t).group);
  }

  // ---------------------------------------------------------------- terrain

  private buildTerrain(t: Track) {
    const b = t.bounds();
    const cell = graphics === 'low' ? 6 : graphics === 'medium' ? 4 : 3;
    const x0 = b.x0 - MARGIN, z0 = b.z0 - MARGIN;
    const nx = Math.ceil((b.x1 - b.x0 + 2 * MARGIN) / cell) + 1;
    const nz = Math.ceil((b.z1 - b.z0 + 2 * MARGIN) / cell) + 1;
    const pos = new Float32Array(nx * nz * 3);
    const uv = new Float32Array(nx * nz * 2);
    const col = new Float32Array(nx * nz * 3);
    // nearest sample of the centre line per coarse square: a real piste may bend back towards itself
    const coarse = 24, bx = Math.ceil(((nx - 1) * cell) / coarse) + 1;
    const near = Array.from({ length: bx * (Math.ceil(((nz - 1) * cell) / coarse) + 1) }, (_, k) => t.locate(x0 + ((k % bx) + 0.5) * coarse, z0 + (Math.floor(k / bx) + 0.5) * coarse).i);
    const snow = new THREE.Color(0xffffff), shade = new THREE.Color(0xc9d8ef);
    const c = new THREE.Color();
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const x = x0 + i * cell, z = z0 + j * cell;
        const h = t.heightAt(x, z, near[Math.floor((j * cell) / coarse) * bx + Math.floor((i * cell) / coarse)]);
        const k = j * nx + i;
        pos[k * 3] = x;
        // under the groomed piste the coarse ground stays out of the way
        const under = !h.loc.beyond && Math.abs(h.loc.d) < t.widthAt(h.loc.s) / 2 - cell * 1.5;
        pos[k * 3 + 1] = under ? h.y - 0.5 : h.y;
        pos[k * 3 + 2] = z;
        uv[k * 2] = x / 14;
        uv[k * 2 + 1] = z / 14;
        // hollows a bit bluer: compare with the piste height at the same place
        const rel = h.y - t.center(h.loc.s).y;
        c.copy(shade).lerp(snow, THREE.MathUtils.clamp(0.55 + rel / 14, 0, 1));
        col.set([c.r, c.g, c.b], k * 3);
      }
    }
    const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    // square after square, so each is a range of the index with its own bounding sphere
    const tiles: { start: number; count: number }[] = [];
    let n = 0;
    for (let tj = 0; tj < nz - 1; tj += TILE)
      for (let ti = 0; ti < nx - 1; ti += TILE) {
        const start = n;
        for (let j = tj; j < Math.min(nz - 1, tj + TILE); j++)
          for (let i = ti; i < Math.min(nx - 1, ti + TILE); i++) {
            const a = j * nx + i, b2 = a + 1, c2 = a + nx, d = c2 + 1;
            idx.set([a, c2, b2, b2, c2, d], n);
            n += 6;
          }
        tiles.push({ start, count: n - start });
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    const tex = snowTexture();
    const m = snowMaterial('fresh', { color: 0xffffff, map: tex, vertexColors: true, roughness: 0.92 });
    for (const { start, count } of tiles) {
      // the squares share all buffers; only what a camera sees is drawn
      const part = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(g.attributes)) part.setAttribute(name, a);
      part.setIndex(g.index);
      part.setDrawRange(start, count);
      const box = new THREE.Box3(), v = new THREE.Vector3();
      for (let k = start; k < start + count; k++) box.expandByPoint(v.fromArray(pos, idx[k] * 3));
      part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(part, m);
      mesh.receiveShadow = true;
      // after the piste, which hides a good part of it
      mesh.renderOrder = 1;
      this.scene.add(mesh);
    }

    const far = buildMountains(t, t.def.seed, { x0, x1: x0 + (nx - 1) * cell, z0, z1: z0 + (nz - 1) * cell });
    this.scene.add(far.mesh);
  }

  // ---------------------------------------------------------------- groomed piste

  private buildPiste(t: Track) {
    const g = pisteGeometry(t);
    const tex = grooveTexture();
    // uv is in metres, one tile of the texture covers 5 m
    tex.repeat.set(1 / 5, 1 / 5);
    const m = snowMaterial('piste', { map: tex, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // edge markers every 25 m: blue on the right, red on the left (like on real slopes, in the colour of the run)
    const pole = new THREE.CylinderGeometry(0.05, 0.05, 1.6, 5);
    pole.translate(0, 0.8, 0);
    const count = Math.floor(t.length / 25) + 1;
    const mat = new THREE.MeshLambertMaterial({ color: 0x2f6fe0 });
    const inst = new THREE.InstancedMesh(pole, mat, count * 2);
    const mtx = new THREE.Matrix4();
    let n = 0;
    for (let s = 0; s <= t.length; s += 25)
      for (const side of [-1, 1]) {
        const p = t.pointAt(s, (side * t.widthAt(s)) / 2 + side * 0.6);
        mtx.makeTranslation(p.x, p.y, p.z);
        inst.setMatrixAt(n++, mtx);
      }
    inst.count = n;
    this.scene.add(inst);
  }

  // ---------------------------------------------------------------- safety nets

  private buildNets(t: Track) {
    const ds = 4;
    const rows = Math.floor(t.length / ds) + 1;
    const tex = netTexture();
    const m = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
    const postGeo = new THREE.CylinderGeometry(0.06, 0.06, TERRAIN.netHeight + 0.2, 5);
    postGeo.translate(0, (TERRAIN.netHeight + 0.2) / 2, 0);
    const postMat = new THREE.MeshLambertMaterial({ color: 0x3a3f4a });
    const posts = new THREE.InstancedMesh(postGeo, postMat, rows * 2);
    const mtx = new THREE.Matrix4();
    let np = 0;
    for (const side of [-1, 1]) {
      const pos = new Float32Array(rows * 2 * 3);
      const uv = new Float32Array(rows * 2 * 2);
      for (let r = 0; r < rows; r++) {
        const s = Math.min(t.length, r * ds);
        const p = t.pointAt(s, side * t.netOffset(s));
        pos.set([p.x, p.y - 0.1, p.z, p.x, p.y + TERRAIN.netHeight, p.z], r * 6);
        uv.set([s / 1.5, 0, s / 1.5, 1.1], r * 4);
        if (r % 2 === 0) {
          mtx.makeTranslation(p.x, p.y - 0.1, p.z);
          posts.setMatrixAt(np++, mtx);
        }
      }
      const idx: number[] = [];
      for (let r = 0; r < rows - 1; r++) {
        const a = r * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      this.scene.add(new THREE.Mesh(g, m));
    }
    this.buildEndNet(t, m);
    posts.count = np;
    this.scene.add(posts);
  }

  /** The nets of both sides go on behind the finish and meet in a half circle (Track.runout). */
  private buildEndNet(t: Track, m: THREE.Material) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const at = finishLoop(t, 0);
    const n = Math.ceil(at.length / 3);
    for (let i = 0; i <= n; i++) {
      const p = at.point((i / n) * at.length);
      const y = t.heightAt(p.x, p.z).y;
      pos.push(p.x, y - 0.1, p.z, p.x, y + TERRAIN.netHeight, p.z);
      const u = ((i / n) * at.length) / 1.5;
      uv.push(u, 0, u, 1.1);
      if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.scene.add(new THREE.Mesh(g, m));
  }

  // ---------------------------------------------------------------- forest and rocks

  private buildDecor(t: Track, course: Course) {
    // room for the grandstands and the helicopter
    const boards = [this.rulesAt(course), ...t.landmarks.filter((m) => m.type === 'bridge').map(boardAt)];
    const items = placeDecor(t).filter((d) => {
      if (this.nearPad(t, d.x, d.z)) return false;
      const loc = t.locate(d.x, d.z);
      // the boards on the left (seen from the top) can be read from below
      if (loc.d < 0 && -loc.d < t.netOffset(loc.s) + 9 && boards.some((s) => loc.s > s - 5 && loc.s < s + 40)) return false;
      return !inFinishArea(course, loc.s) || Math.abs(loc.d) > t.netOffset(loc.s) + STAND_DEPTH;
    });
    const trees = items.filter((d) => d.kind === 'tree');
    this.wildlife = new Wildlife(t, course, this.pad, items);
    this.scene.add(moving(this.wildlife.group));
    const rocks = items.filter((d) => d.kind === 'rock');
    const tint = (g: THREE.BufferGeometry, hex: number) => {
      const c = new THREE.Color(hex);
      const n = g.getAttribute('position').count;
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return g;
    };
    // a layer of branches: star-shaped cone, green below, snow lying towards the trunk
    const branches = (radius: number, h: number, y: number, hex: number, twist: number) => {
      const seg = graphics === 'low' ? 8 : graphics === 'medium' ? 10 : 14;
      const g = new THREE.ConeGeometry(radius, h, seg, graphics === 'low' ? 1 : 2, true).rotateY(twist);
      const p = g.getAttribute('position');
      const col = new Float32Array(p.count * 3), green = new THREE.Color(hex), snow = new THREE.Color(0xe6eefa), c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const k = (h / 2 - p.getY(i)) / h, tip = (i % (seg + 1)) % 2 === 0;
        const w = tip ? 1 : 0.7;
        p.setXYZ(i, p.getX(i) * w, p.getY(i) - (tip ? 0.32 * k : 0), p.getZ(i) * w);
        c.copy(green).lerp(snow, k < 0.25 ? 0.55 : k < 0.75 ? (tip ? 0.62 : 0.18) : tip ? 0.3 : 0);
        col.set([c.r, c.g, c.b], i * 3);
      }
      g.translate(0, y, 0);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.computeVertexNormals();
      return g;
    };
    const parts = [
      tint(new THREE.CylinderGeometry(0.16, 0.3, 1.8, 6).translate(0, 0.9, 0), 0x4a3223),
      branches(2.35, 2.9, 2.6, 0x1d4434, 0),
      branches(1.95, 2.6, 3.9, 0x214c39, 0.3),
      branches(1.5, 2.3, 5.1, 0x25533e, 0.7),
      branches(1.0, 2.0, 6.2, 0x2a5a44, 0.1),
      branches(0.5, 1.5, 7.2, 0x305f4a, 0.5),
    ];
    const treeGeo = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
    parts.forEach((p) => p.dispose());
    const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const r = rng(t.def.seed);
    // one instanced mesh per block of the map: blocks outside a camera's view (or the shadow box) are skipped
    const blocks = <T extends { x: number; z: number }>(items: T[]) => {
      const map = new Map<string, T[]>();
      for (const d of items) {
        const k = `${Math.floor(d.x / DECOR_BLOCK)}:${Math.floor(d.z / DECOR_BLOCK)}`;
        map.set(k, [...(map.get(k) ?? []), d]);
      }
      return [...map.values()];
    };
    for (const group of blocks(trees)) {
      const mesh = new THREE.InstancedMesh(treeGeo, treeMat, group.length);
      group.forEach((d, i) => {
        q.setFromAxisAngle(up, d.rot);
        sc.set(d.scale, d.scale * (0.85 + r() * 0.4), d.scale);
        mtx.compose(new THREE.Vector3(d.x, d.y - 0.2, d.z), q, sc);
        mesh.setMatrixAt(i, mtx);
      });
      mesh.computeBoundingSphere();
      mesh.castShadow = true;
      this.scene.add(mesh);
    }

    const rockGeo = new THREE.IcosahedronGeometry(1, 0);
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x7d838f, flatShading: true });
    for (const group of blocks(rocks)) {
      const mesh = new THREE.InstancedMesh(rockGeo, rockMat, group.length);
      group.forEach((d, i) => {
        q.setFromAxisAngle(up, d.rot);
        sc.set(d.scale * 1.3, d.scale * 0.7, d.scale);
        mtx.compose(new THREE.Vector3(d.x, d.y, d.z), q, sc);
        mesh.setMatrixAt(i, mtx);
      });
      mesh.computeBoundingSphere();
      mesh.castShadow = true;
      this.scene.add(mesh);
    }
  }

  // ---------------------------------------------------------------- start and finish

  /** Arch over the piste; `up` is read by those who come down, `down` by those who come up. */
  private arch(t: Track, s: number, up: [string, string], down: [string, string]) {
    const w = t.widthAt(s) + 2, c = t.pointAt(s, 0), tg = t.tangent(s), group = new THREE.Group();
    const postGeo = new THREE.BoxGeometry(0.5, 5, 0.5), postMat = new THREE.MeshLambertMaterial({ color: 0xe8edf5 });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, postMat);
      p.position.set((side * w) / 2, 2.5, 0);
      p.castShadow = true;
      group.add(p);
    }
    const plane = new THREE.PlaneGeometry(w, w / 5.3);
    [up, down].forEach(([text, bg], k) => {
      const banner = new THREE.Mesh(plane, cloth(bannerTexture(text, bg), THREE.FrontSide));
      banner.position.set(0, 5 + w / 10.6, 0);
      banner.rotation.y = k * Math.PI;
      group.add(banner);
    });
    group.position.set(c.x, c.y, c.z);
    // local −Z points downhill, so the front (+Z) faces those who come down
    group.rotation.y = Math.atan2(-tg.x, -tg.z);
    this.scene.add(group);
  }

  /** The board stands on the left (seen from the top), a little below the lowest gate. */
  private rulesAt(course: Course) {
    return course.gates[course.gates.length - 1].s + 25;
  }

  /** Before the first gate a board says what a miss costs (Spidi Race). */
  private buildRules(t: Track, course: Course) {
    const s = this.rulesAt(course), p = t.pointAt(s, -t.netOffset(s) - 2), tg = t.tangent(s), group = new THREE.Group();
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), cloth(gateSignTexture(GATE_PENALTY)));
    board.position.y = 3.2;
    const posts = new THREE.Mesh(mergeGeometries([-1.9, 1.9].map((x) => new THREE.BoxGeometry(0.16, 5.4, 0.16).translate(x, 1.5, -0.12)))!, new THREE.MeshLambertMaterial({ color: 0x5d3a20 }));
    posts.castShadow = true;
    group.add(board, posts);
    group.position.set(p.x, p.y, p.z);
    group.rotation.y = Math.atan2(tg.x, tg.z);
    this.scene.add(group);
  }

  // ---------------------------------------------------------------- gates and dye

  /** arrows over the next gate, shown per view (showNextGate) */
  private readonly marker = moving(new THREE.Group());

  /**
   * Downhill gates: two pairs of poles with a big flag panel between them, and a dye line on the snow from side to side. The panels stand outside of the
   * passage, so the visible gap is the one that counts.
   */
  private buildGates(t: Track, course: Course) {
    const poleGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8).translate(0, 1.25, 0);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0xf4f6fa });
    const flagGeo = new THREE.PlaneGeometry(GATE_PANEL, 1.4).translate(0, 1.75, 0);
    const mat = cloth(flagTexture('#e8202c'));
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, course.gates.length * 4);
    const mtx = new THREE.Matrix4();
    let n = 0;
    for (const g of course.gates) {
      const tg = t.tangent(g.s);
      const yaw = Math.atan2(-tg.x, -tg.z);
      for (const side of [-1, 1]) {
        // the panel faces uphill between its two poles
        const d = g.d + side * (g.width / 2 + GATE_PANEL / 2);
        for (const off of [-GATE_PANEL / 2, GATE_PANEL / 2]) {
          const p = t.pointAt(g.s, d + side * off);
          mtx.makeTranslation(p.x, p.y, p.z);
          poles.setMatrixAt(n++, mtx);
        }
        const c = t.pointAt(g.s, d);
        const flag = new THREE.Mesh(flagGeo, mat);
        flag.position.set(c.x, c.y, c.z);
        flag.rotation.y = yaw;
        flag.castShadow = true;
        this.scene.add(flag);
      }
    }
    poles.count = n;
    this.scene.add(poles);

    const arrow = new THREE.ConeGeometry(0.34, 0.8, 4).rotateX(Math.PI).translate(0, 0.4, 0);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffc928, fog: false, toneMapped: false });
    this.marker.add(new THREE.Mesh(arrow, arrowMat), new THREE.Mesh(arrow, arrowMat));
    this.marker.visible = false;
    this.scene.add(this.marker);
  }

  /** Arrows over both sides of a player's next gate; they keep a readable size in the distance. Undefined: none. */
  showNextGate(gate: Gate | undefined, camera: THREE.Vector3) {
    const g = gate && { s: this.bottom - gate.s, d: -gate.lat, width: gate.halfWidth * 2 };
    this.marker.visible = !!g;
    if (!g) return;
    this.marker.children.forEach((a, k) => {
      const p = this.piste.pointAt(g.s, g.d + (k ? 1 : -1) * (g.width / 2 + GATE_PANEL / 2));
      const size = Math.min(5, Math.max(1, Math.hypot(p.x - camera.x, p.z - camera.z) / 24));
      a.scale.setScalar(size);
      a.position.set(p.x, p.y + 2.7 + Math.sin(this.time * 5) * 0.12 * size, p.z);
      a.rotation.y = this.time * 1.6;
    });
  }

  /** Dye on the snow like on real race pistes: dashed blue lines along the course, a line across every gate. */
  private buildDyeLines(t: Track, course: Course) {
    const strips = (list: [number, number, number, number][], color: number) => {
      // each strip: s0, d0 → s1, d1; subdivided so it follows the ground
      const pos: number[] = [], idx: number[] = [];
      for (const [s0, d0, s1, d1] of list) {
        const n = Math.max(1, Math.ceil(Math.hypot(s1 - s0, d1 - d0) / 1.5));
        const l = Math.hypot(s1 - s0, d1 - d0), ox = (-(d1 - d0) / l) * DYE_WIDTH / 2, oy = ((s1 - s0) / l) * DYE_WIDTH / 2;
        for (let i = 0; i <= n; i++) {
          const s = s0 + ((s1 - s0) * i) / n, d = d0 + ((d1 - d0) * i) / n;
          for (const k of [-1, 1]) {
            const p = t.pointAt(s + ox * k, d + oy * k);
            pos.push(p.x, p.y + 0.045, p.z);
          }
          if (i < n) {
            const a = pos.length / 3 - 2;
            idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };
    const side: [number, number, number, number][] = [];
    for (let s = 14; s < course.finishS - 8; s += DYE_DASH + DYE_GAP)
      for (const k of [-1, 1]) {
        const at = (x: number) => {
          const max = t.widthAt(x) / 2 - 1;
          return Math.min(max, Math.max(-max, lineOffset(course, x) + k * DYE_SIDE));
        };
        side.push([s, at(s), s + DYE_DASH, at(s + DYE_DASH)]);
      }
    strips(side, 0x2f6fe0);
    strips(course.gates.map((g) => [g.s, g.d - g.width / 2, g.s, g.d + g.width / 2]), 0xd8222e);
  }

  // ---------------------------------------------------------------- finish area

  /** Banners on the nets along the finish area. */
  private buildBanners(t: Track, course: Course) {
    // banners on the nets along the finish area (no brands: the game's own name and the finish)
    const tex = bannerTexture('SPIDI RACE', '#1f4fb8');
    const tex2 = bannerTexture('ZIEL', '#d81f2a');
    const bm = cloth(tex);
    const bm2 = cloth(tex2);
    const bg = new THREE.PlaneGeometry(5.3, 1).translate(0, 0.6, 0);
    let k = 0;
    const loop = finishLoop(t, -0.15), n = Math.floor(loop.length / 6);
    for (let i = 0; i < n; i++, k++) {
      const p = loop.point(((i + 0.5) / n) * loop.length);
      const banner = new THREE.Mesh(bg, k % 3 === 1 ? bm2 : bm);
      banner.position.set(p.x, t.heightAt(p.x, p.z).y, p.z);
      banner.rotation.y = Math.atan2(-p.out.x, -p.out.z);
      this.scene.add(banner);
    }
    for (let s = course.finishS - 36; s < t.length; s += 6, k++)
      for (const side of [-1, 1]) {
        const p = t.pointAt(s, side * (t.netOffset(s) - 0.15));
        const tg = t.tangent(s);
        const banner = new THREE.Mesh(bg, k % 3 === 1 ? bm2 : bm);
        banner.position.set(p.x, p.y, p.z);
        // the printed front faces the piste on both sides
        banner.rotation.y = Math.atan2(-tg.x, -tg.z) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
        this.scene.add(banner);
      }
  }

  /** The red line on the snow under a banner: here the clock starts or stops. */
  private buildFinishLine(t: Track, s: number) {
    const g = crossStrip(t, s - FINISH_LINE / 2, FINISH_LINE);
    g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ color: 0xe01822, emissive: 0xe01822, emissiveIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  /** No trees on the landing pad, nor between it and the piste: everybody shall see it. */
  private nearPad(t: Track, x: number, z: number) {
    const p = this.pad;
    if (Math.hypot(x - p.x, z - p.z) < PAD_RADIUS + 5) return true;
    const loc = t.locate(x, z);
    return Math.sign(loc.d) === p.side && Math.abs(loc.d) < Math.abs(t.locate(p.x, p.z).d) && loc.s > p.s - 45 && loc.s < p.s + PAD_RADIUS;
  }

  /** Rescue helicopter on a pad of packed snow beside the piste. */
  private buildHelicopter(t: Track) {
    const p = this.pad, heli = new Helicopter(), tg = t.tangent(p.s);
    heli.group.position.set(p.x, p.y, p.z);
    heli.group.rotation.y = Math.atan2(-tg.x, -tg.z) + p.side * 1.15;
    const h = p.y - p.low + 1.5;
    const base = new THREE.CylinderGeometry(PAD_RADIUS, PAD_RADIUS + h * 0.55, h, 32).translate(p.x, p.y - h / 2 - 0.02, p.z);
    const ring = new THREE.RingGeometry(PAD_RADIUS - 0.9, PAD_RADIUS - 0.5, 40).rotateX(-Math.PI / 2).translate(p.x, p.y + 0.02, p.z);
    const snow = new THREE.MeshLambertMaterial({ color: 0xf3f6fc }), paint = new THREE.MeshLambertMaterial({ color: 0xff7a1a });
    for (const [g, m] of [[base, snow], [ring, paint]] as const) {
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
    heli.group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
    this.scene.add(heli.group);
  }

  // ---------------------------------------------------------------- kickers

  /** Blue dye lines across the piste at the start of the ramp and at the lip (like on real race pistes). */
  private buildKickers(t: Track) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x2a62d8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const geos: THREE.BufferGeometry[] = [];
    const strip = (s: number, len: number) => geos.push(crossStrip(t, s, len));
    for (const j of t.jumps) {
      strip(j.end - 0.5, 0.5);
      strip(j.lip + 0.05, 0.55);
    }
    for (const g of geos) {
      const mesh = new THREE.Mesh(g, mat);
      this.scene.add(mesh);
    }
  }

  // ---------------------------------------------------------------- per frame

  /** Once per frame: spectators and flags, animals that shy at the cars. */
  animate(dt: number, cars: readonly Vec3[]) {
    this.time += dt;
    const away = Math.min(...cars.map((c) => Math.hypot(c.x - this.startLine.x, c.z - this.startLine.z)));
    this.wildlife.animate(dt, cars);
    this.finish.animate(dt, 0, cars.length ? Math.max(0, 1 - away / LOUD) * 1.4 : 0, cars.length ? away : 0);
    this.fans.animate(dt, this.finish.excitement, cars);
  }
}
