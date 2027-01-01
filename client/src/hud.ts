import { formatTime, GATE_PENALTY, getCar, type KartState, type Race, type Track } from '@spidi/shared';
import { ItemSlot } from './itemSlot';
import { CAMERA_MODES } from './render/cameras';
import { hudSize } from './splitLayout';
import { html, setHtml } from './ui/html';

export interface MapDot {
  x: number;
  z: number;
  color: string;
  self: boolean;
  /** projectiles: small dot without outline */
  small?: boolean;
}

/** Map of the track with the cars, square. */
class TrackMap {
  readonly canvas = document.createElement('canvas');
  private bg = document.createElement('canvas');
  private scale = 1;
  private ox = 0;
  private oz = 0;

  constructor(parent: HTMLElement, private track: Track, size: number) {
    this.canvas.className = 'hud-map';
    this.canvas.width = this.canvas.height = this.bg.width = this.bg.height = size;
    parent.appendChild(this.canvas);
    this.drawBackground(size);
  }

  private drawBackground(size: number) {
    const t = this.track, b = t.bounds;
    const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
    this.scale = (size - 16) / span;
    this.ox = 8 + (size - 16 - (b.maxX - b.minX) * this.scale) / 2 - b.minX * this.scale;
    this.oz = 8 + (size - 16 - (b.maxZ - b.minZ) * this.scale) / 2 - b.minZ * this.scale;
    const g = this.bg.getContext('2d')!;
    g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i <= t.n; i += 2) {
      const k = t.open ? Math.min(i, t.n - 1) : i % t.n;
      const [x, y] = this.toMap(t.px[k], t.pz[k]);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = 'rgba(0,0,0,0.6)';
    const f = Math.max(1, size / 200);
    g.lineWidth = 6 * f;
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 2.5 * f;
    g.stroke();
    const mark = (i: number, color: string) => {
      const [sx, sy] = this.toMap(t.px[i], t.pz[i]);
      g.fillStyle = color;
      g.fillRect(sx - 3, sy - 3, 6, 6);
    };
    mark(t.indexAt(t.startS), '#ffcc00');
    if (t.open) mark(t.indexAt(t.startS + t.raceLength), '#ff4040');
  }

  private toMap(x: number, z: number): [number, number] {
    // view from above with x to the right: flip x so the map matches the driving view (z forward = up)
    return [this.canvas.width - (x * this.scale + this.ox), this.canvas.height - (z * this.scale + this.oz)];
  }

  draw(dots: MapDot[]) {
    const g = this.canvas.getContext('2d')!;
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.drawImage(this.bg, 0, 0);
    // bigger dots on the big map
    const f = Math.max(1, this.canvas.width / 200);
    for (const d of [...dots].sort((a, b) => Number(a.self) - Number(b.self))) {
      const [x, y] = this.toMap(d.x, d.z);
      g.beginPath();
      g.arc(x, y, f * (d.self ? 5 : d.small ? 2 : 3.5), 0, Math.PI * 2);
      g.fillStyle = d.color;
      g.fill();
      if (d.small) continue;
      g.lineWidth = d.self ? 2 : 1;
      g.strokeStyle = d.self ? '#fff' : '#000';
      g.stroke();
    }
  }
}

/** Name of the section at this distance from the start line. */
export const sectionAt = (list: readonly [number, string][], distance: number) => (list.filter(([at]) => at <= distance).pop() ?? list[0])[1];

/** The free quarter with three players: a big map and the standings. */
export class RaceOverview {
  private map: TrackMap;
  private list = document.createElement('div');

  constructor(parent: HTMLElement, track: Track, private names: ShownNames = new Map()) {
    this.map = new TrackMap(parent, track, 480);
    this.list.className = 'hud-standings';
    parent.appendChild(this.list);
  }

  update(race: Race, dots: MapDot[], own: string[]) {
    this.map.draw(dots);
    setHtml(this.list, standings(race, own, this.names));
  }
}

/** Names as they are shown, with the favourite badge, by id of the entry. */
export type ShownNames = ReadonlyMap<string, string>;

function standings(race: Race, own: string[], names: ShownNames) {
  const rows = [...race.entries].sort((a, b) => a.position - b.position).slice(0, 8);
  return html`${rows.map((r) =>
    html`<div class="${own.includes(r.id) ? 'me' : ''}"><b>${r.position}</b><i style="background:${getCar(r.carId).color}"></i>${names.get(r.id) ?? r.name}${r.finished ? ' ✔' : ''}</div>`)}`;
}

/** HTML overlay for one viewport. */
export class Hud {
  readonly root: HTMLDivElement;
  private el: Record<string, HTMLElement> = {};
  private map: TrackMap;
  private msgTimer = 0;
  private lastCount = '';
  private item: ItemSlot;

  constructor(parent: HTMLElement, track: Track, private entryId: string, views: number, private names: ShownNames = new Map()) {
    this.root = document.createElement('div');
    this.root.className = 'hud' + hudSize(views);
    const { sections, raceLength } = track;
    setHtml(this.root, html`
      ${sections.length ? html`<div class="hud-progress"><div data-k="progress"></div>${sections.slice(1).map(([at]) => html`<i style="left:${((at / raceLength) * 100).toFixed(2)}%"></i>`)}</div><div class="hud-section" data-k="section"></div>` : ''}
      <div class="hud-tl">
        <div class="hud-pos"><span data-k="pos">1</span><small>/<span data-k="cnt">1</span></small></div>
        <div class="hud-lap">${track.open ? 'TOR' : 'RUNDE'} <span data-k="lap">1/3</span></div>
        <div class="hud-times">
          <div>ZEIT <span data-k="time">0:00.00</span></div>
          ${track.open
            ? html`<div>VERPASST <span data-k="missed">0</span></div><div>HÖHE <span data-k="climb">0 m</span></div>`
            : html`<div>LETZTE <span data-k="last">--:--.--</span></div><div>BESTE <span data-k="best">--:--.--</span></div>`}
        </div>
      </div>
      <div class="hud-standings" data-k="standings"></div>
      <div class="hud-center" data-k="center"></div>
      <div class="hud-msg" data-k="msg"></div>

      <div class="hud-br">
        <div class="hud-speed"><span data-k="speed">0</span><small>km/h</small></div>
        <div class="hud-gear">GANG <span data-k="gear">1</span></div>
        <div class="hud-rpm"><div data-k="rpm"></div></div>
      </div>`);
    this.root.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => (this.el[e.dataset.k!] = e));
    this.map = new TrackMap(this.root, track, views > 2 ? 100 : views > 1 ? 120 : 170);
    this.item = new ItemSlot(this.root);
    parent.appendChild(this.root);
  }

  flash(text: string, seconds = 2) {
    this.el.msg.textContent = text;
    this.el.msg.classList.add('show');
    this.msgTimer = seconds;
  }

  update(race: Race, speed: number, gear: number, rpm: number, dots: MapDot[], wrongWay: boolean, dt: number, kart?: KartState) {
    this.item.update(kart, dt);
    const e = race.entry(this.entryId);
    if (!e) return;
    const n = race.entries.length;
    this.el.pos.textContent = String(e.position);
    this.el.cnt.textContent = String(n);
    const t = race.track;
    this.el.lap.textContent = t.open ? `${e.nextGate}/${t.gates.length}` : `${race.displayLap(e)}/${race.laps}`;
    const lapTime = e.finished ? e.lastLap : race.phase === 'countdown' ? 0 : race.time - e.lapStart + e.missed * GATE_PENALTY;
    this.el.time.textContent = formatTime(Math.max(0.0001, lapTime));
    if (t.open) {
      this.el.missed.textContent = e.missed ? `${e.missed} (+${e.missed * GATE_PENALTY} s)` : '0';
      const from = t.indexAt(t.startS), at = t.indexAt(t.startS + e.distance);
      this.el.climb.textContent = `${Math.max(0, Math.round(t.py[at] - t.py[from]))} m`;
    } else {
      this.el.last.textContent = formatTime(e.lastLap);
      this.el.best.textContent = formatTime(e.bestLap);
    }
    if (t.sections.length) this.showProgress(t, e.distance);
    this.el.speed.textContent = String(Math.round(Math.abs(speed) * 3.6));
    this.el.gear.textContent = gear === 0 ? 'R' : String(gear);
    (this.el.rpm as HTMLElement).style.width = `${Math.min(100, (rpm / 7600) * 100)}%`;
    this.el.rpm.classList.toggle('red', rpm > 6900);

    let center = '';
    if (race.phase === 'countdown') center = race.countdown > 3 ? 'BEREIT' : String(Math.ceil(race.countdown));
    else if (race.time < 1) center = 'LOS!';
    else if (e.finished) center = e.position === 1 ? 'SIEG!' : `ZIEL – PLATZ ${e.position}`;
    else if (wrongWay) center = 'FALSCHE RICHTUNG';
    if (center !== this.lastCount) {
      this.el.center.textContent = center;
      this.el.center.className = 'hud-center' + (center ? ' show' : '') + (wrongWay && !e.finished ? ' warn' : '');
      this.lastCount = center;
    }

    if (this.msgTimer > 0) {
      this.msgTimer -= dt;
      if (this.msgTimer <= 0) this.el.msg.classList.remove('show');
    }

    setHtml(this.el.standings, standings(race, [this.entryId], this.names));
    this.map.draw(dots);
  }

  /** Bar along the way to the finish with the name of the section below it, as in Spidi Ski. */
  private showProgress(t: Track, distance: number) {
    this.el.progress.style.width = `${(Math.min(1, Math.max(0, distance / t.raceLength)) * 100).toFixed(1)}%`;
    const el = this.el.section, name = sectionAt(t.sections, distance);
    if (el.textContent === name) return;
    el.textContent = name;
    // restart the animation for every new name
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  showCameraMode(mode: number) {
    this.flash(`Kamera: ${CAMERA_MODES[mode]}`, 1.2);
  }

  dispose() {
    this.root.remove();
  }
}
