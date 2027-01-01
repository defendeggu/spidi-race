import { carRatings, colourHex, getCar, MAX_PROFILES, RACE_TRACKS, type CarClass, type TrackDef } from '@spidi/shared';
import { chooseDevice, DEVICE_CHOICES, type DeviceChoice, type PlayerDevice } from '../devices';
import { padCount } from '../input';
import type { App } from './app';
import { shownName } from './extras';
import { html } from './html';
import { SKILLS } from './prefs';
import { newProfile } from './profiles';

export interface RaceSettings {
  trackId: string;
  laps: number;
  aiCount: number;
  aiSkill: number;
}

const CLASS_LABEL: Partial<Record<CarClass, string>> = { offroad: 'Offroad · ', micro: 'Micro · ', town: 'Stadt · ', kart: 'Kart · ' };

const DEVICE_LABEL: Record<Exclude<DeviceChoice, 'auto'>, string> = {
  wasd: 'WASD', arrows: 'Pfeiltasten', pad1: 'Gamepad 1', pad2: 'Gamepad 2', pad3: 'Gamepad 3', pad4: 'Gamepad 4',
};

/** What a player drives with, e.g. "Pfeiltasten + Gamepad 2". */
function deviceLabel(d: PlayerDevice) {
  const parts = [d.keys === 'wasd' || d.keys === 'arrows' ? DEVICE_LABEL[d.keys] : '', d.pad === null ? '' : `Gamepad ${d.pad + 1}`].filter(Boolean);
  return parts.join(' + ') || 'kein Gerät';
}

/** Panels of the n local players (compact from three players on). */
export function playerPanels(app: App, n: number, cls: CarClass) {
  return html`<div class="players ${n > 2 ? 'many' : ''}">${Array.from({ length: n }, (_, k) => playerPanel(app, k, cls, n))}</div>`;
}

/** Choice of the device: only with several players, a single one uses everything at once. */
function devicePicker(app: App, k: number, n: number) {
  const { devices, missing } = app.devices(n);
  const cur = app.prefs.devices[k];
  const pads = padCount();
  const items = DEVICE_CHOICES.filter((c) => !c.startsWith('pad') || c === cur || Number(c.slice(3)) <= pads);
  const text = (c: DeviceChoice) =>
    c === 'auto' ? `Auto${cur === 'auto' ? `: ${deviceLabel(devices[k])}` : ''}`
      : `${DEVICE_LABEL[c]}${c.startsWith('pad') && Number(c.slice(3)) > pads ? ' (nicht verbunden)' : ''}`;
  return html`<label class="device ${missing.includes(k) ? 'missing' : ''}"><span>Steuerung</span>
    <select data-a="device" data-k="${k}">${items.map((c) => html`<option value="${c}" ${c === cur ? html`selected` : ''}>${text(c)}</option>`)}</select></label>`;
}

/** Start is possible: every player has a device. Otherwise a hint what to do. */
export function deviceCheck(app: App, n: number) {
  const { missing } = app.devices(n);
  if (!missing.length) return { ok: true, hint: html`` };
  const who = missing.map((k) => app.nameOf(k)).join(' und ');
  const pads = padCount();
  return {
    ok: false,
    hint: html`<div class="notice"><b>${who}</b> ${missing.length > 1 ? 'haben' : 'hat'} noch kein Gerät. An die Tastatur passen zwei Spieler, alle weiteren brauchen ein Gamepad
      (${pads === 1 ? '1 Gamepad erkannt' : `${pads} Gamepads erkannt`}). Gamepad anschliessen und <b>eine Taste darauf drücken</b>, erst dann erkennt es der Browser.</div>`,
  };
}

/** The choices for the number of players at this device. */
export function playerCounts(counts: number[], cur: number) {
  return html`<div class="toggle town-row">${counts.map((n) => html`<button class="${n === cur ? 'sel' : ''}" data-a="players" data-id="${n}">${n} Spieler</button>`)}</div>`;
}

/** Who sits on seat k: a profile, or a guest with a free name. */
export function driverPicker(app: App, k: number) {
  const me = app.driver(k);
  const { all } = app.profiles;
  return html`<select class="driver-select" data-a="driver" data-k="${k}" aria-label="Fahrer auf Platz ${k + 1}">
      <option value="" ${me ? '' : html`selected`}>Gast</option>
      ${all.map((p) => html`<option value="${p.id}" ${p === me ? html`selected` : ''}>${shownName(p)}</option>`)}
      ${all.length < MAX_PROFILES ? html`<option value="new">+ Neuer Fahrer …</option>` : ''}
    </select>
    ${me ? '' : html`<input class="name" data-a="name" data-k="${k}" maxlength="16" aria-label="Name des Gastes" value="${app.prefs.players[k].name}" />`}`;
}

/** Name, car (with its ratings) and device of player k of n. */
function playerPanel(app: App, k: number, cls: CarClass, n: number) {
  const car = getCar(app.carOf(k, cls));
  const r = carRatings(car);
  const bar = (label: string, v: number) => html`<div class="stat"><span>${label}</span><div class="bar"><i style="width:${v * 100}%"></i></div></div>`;
  return html`
    <div class="player-panel" style="${app.driver(k) ? `border-left:5px solid ${colourHex(app.driver(k)!.colour)}` : ''}">
      <h3>Spieler ${k + 1}</h3>
      ${driverPicker(app, k)}
      <div class="car-select">
        <button class="arrow" data-a="carPrev" data-k="${k}">◀</button>
        <div class="car-name"><i style="background:${car.color}"></i>${car.name}</div>
        <button class="arrow" data-a="carNext" data-k="${k}">▶</button>
      </div>
      ${n > 1 ? devicePicker(app, k, n) : ''}
      ${n > 2 ? '' : html`<div class="car-desc">${car.description}</div>`}
      ${bar('Tempo', r.speed)}${bar('Beschl.', r.accel)}${bar('Handling', r.handling)}${bar('Bremsen', r.brakes)}
      <div class="car-top">${CLASS_LABEL[cls] ?? ''}Spitze ca. ${Math.round(car.topSpeed * 3.6 * 0.92)} km/h</div>
    </div>`;
}

export function playerActions(app: App, refresh: () => void, cls: () => CarClass) {
  const cycle = (el: HTMLElement, d: number) => {
    app.cycleCar(Number(el.dataset.k), cls(), d);
    refresh();
  };
  return {
    name: (el: HTMLElement) => {
      const k = Number(el.dataset.k);
      app.prefs.players[k].name = (el as HTMLInputElement).value.trim().slice(0, 16) || `Spieler ${k + 1}`;
      app.savePrefs();
    },
    driver: (el: HTMLElement) => {
      const k = Number(el.dataset.k), id = (el as HTMLSelectElement).value;
      if (id === 'new') return newProfile(app, k, refresh);
      app.setDriver(k, id || null);
      refresh();
    },
    device: (el: HTMLElement) => {
      app.prefs.devices = chooseDevice(app.prefs.devices, Number(el.dataset.k), (el as HTMLSelectElement).value as DeviceChoice);
      app.savePrefs();
      refresh();
    },
    carPrev: (el: HTMLElement) => cycle(el, -1),
    carNext: (el: HTMLElement) => cycle(el, 1),
  };
}

/** Track choice, laps, AI count and skill. */
export function settingsBlock(s: RaceSettings, editable: boolean, maxAi: number, tracks: TrackDef[] = RACE_TRACKS) {
  const dis = !editable;
  const badge = (cls: CarClass | undefined) =>
    cls === 'offroad' ? html` <em class="badge">OFFROAD</em>` : cls === 'micro' ? html` <em class="badge micro">MICRO</em>` : '';
  return html`
    <div class="settings">
      <div class="tracks">
        ${tracks.map((t) => html`
          <button class="track ${t.id === s.trackId ? 'sel' : ''} ${t.theme}" data-a="track" data-id="${t.id}" ${dis ? html`disabled` : ''}>
            <b>${t.name}${badge(t.class)}</b><span>${t.description}</span>
          </button>`)}
      </div>
      <div class="opts">
        ${tracks.find((t) => t.id === s.trackId)?.piste ? '' : html`<label>Runden <span class="stepper"><button data-a="lapsDown" ${dis ? html`disabled` : ''}>−</button><b>${s.laps}</b><button data-a="lapsUp" ${dis ? html`disabled` : ''}>+</button></span></label>`}
        <label>Computergegner <span class="stepper"><button data-a="aiDown" ${dis ? html`disabled` : ''}>−</button><b>${Math.min(s.aiCount, maxAi)}</b><button data-a="aiUp" ${dis ? html`disabled` : ''}>+</button></span></label>
        <label>KI-Stärke <select data-a="skill" ${dis ? html`disabled` : ''}>${SKILLS.map((k) => html`<option value="${k.v}" ${Math.abs(k.v - s.aiSkill) < 0.001 ? html`selected` : ''}>${k.label}</option>`)}</select></label>
      </div>
    </div>`;
}

export function settingsActions(s: RaceSettings, maxAi: number, changed: () => void) {
  return {
    track: (el: HTMLElement) => { s.trackId = el.dataset.id!; changed(); },
    lapsDown: () => { s.laps = Math.max(1, s.laps - 1); changed(); },
    lapsUp: () => { s.laps = Math.min(10, s.laps + 1); changed(); },
    aiDown: () => { s.aiCount = Math.max(0, Math.min(maxAi, s.aiCount) - 1); changed(); },
    aiUp: () => { s.aiCount = Math.min(maxAi, s.aiCount + 1); changed(); },
    skill: (el: HTMLElement) => { s.aiSkill = Number((el as HTMLSelectElement).value); changed(); },
  };
}
