import {
  CARS, carsForClass, cleanName, colourHex, formatTime, KART_PREFIX, KART_TRACKS, kartBoardTrack, logRace, MAX_PROFILES, NAME_LENGTH, PROFILE_COLOURS, TRACK_DEFS, type Profile, type ProfileColour,
} from '@spidi/shared';
import type { App } from './app';
import { badgeRow, extraButtons, shownName, toggleExtra, wornExtras } from './extras';
import { html } from './html';
import { CAR_PREF, type Prefs } from './prefs';

const dot = (p: Profile) => html`<i class="player-dot" style="background:${colourHex(p.colour)}"></i>`;
const races = (n: number) => `${n} Rennen`;

/** Names of the settings from before the profiles that nobody has taken over yet; seat: index of the player. */
export function suggestions(prefs: Prefs, profiles: readonly Profile[]) {
  if (prefs.profilesAsked) return [];
  const seen = new Set(profiles.map((p) => p.name.toLowerCase()));
  return prefs.players.flatMap((p, seat) => {
    const name = cleanName(p.name), key = name.toLowerCase();
    if (!name || /^spieler [1-4]$/.test(key) || seen.has(key)) return [];
    seen.add(key);
    const cars: Profile['cars'] = {};
    for (const [cls, field] of Object.entries(CAR_PREF)) {
      const car = CARS.find((c) => c.id === p[field]);
      if (car && (car.class ?? 'road') === cls) cars[cls as keyof typeof CAR_PREF] = car.id;
    }
    return [{ seat, name, cars }];
  });
}

/** All drivers: name, colour and log of each. */
export function showProfiles(app: App) {
  const { all } = app.profiles, again = () => showProfiles(app), offers = suggestions(app.prefs, all), full = all.length >= MAX_PROFILES;
  app.setScreen('profiles', html`
    <div class="menu panel wide">
      <h2>Fahrer</h2>
      <p class="hint">Jeder Fahrer hat eine Farbe, seine Fahrzeuge und ein Fahrtenbuch. Wer fährt, wählst du vor dem Rennen. Gäste fahren ohne Profil mit.</p>
      ${offers.length && !full ? html`<div class="notice"><p>Diese Namen stehen in deinen bisherigen Einstellungen. Als Fahrer übernehmen?</p>
        <div class="toggle">${offers.map((o) => html`<button data-a="adopt" data-seat="${o.seat}">+ ${o.name}</button>`)}<button data-a="never">Nein danke</button></div></div>` : ''}
      <div class="tracks">
        ${all.map((p) => html`<button class="track driver" data-a="edit" data-id="${p.id}"><b>${dot(p)}${shownName(p)}</b><span>${races(p.log.races)} · ${p.log.podiums} Podestplätze</span></button>`)}
        ${full ? '' : html`<button class="track driver" data-a="new"><b>+ Neuer Fahrer</b><span>Für jedes Familienmitglied einen</span></button>`}
      </div>
      <div class="row"><button data-a="back">Zurück</button></div>
    </div>`);
  app.onChange = again;
  app.bind({
    back: () => app.showMain(),
    edit: (el) => showProfile(app, el.dataset.id!, again),
    new: () => newProfile(app, null, again),
    adopt: (el) => {
      const o = offers.find((x) => x.seat === Number(el.dataset.seat))!;
      const p = app.profiles.create(o.name, o.cars);
      if (!app.driver(o.seat)) app.setDriver(o.seat, p.id);
      again();
    },
    never: () => {
      app.prefs.profilesAsked = true;
      app.savePrefs();
      again();
    },
  });
}

/** Creates a driver, puts them on the seat (if any) and lets the player type the name. */
export function newProfile(app: App, seat: number | null, back: () => void) {
  const names = new Set(app.profiles.all.map((p) => p.name));
  let n = 1;
  while (names.has(`Fahrer ${n}`)) n++;
  const p = app.profiles.create(`Fahrer ${n}`);
  if (seat !== null) app.setDriver(seat, p.id);
  showProfile(app, p.id, back);
  app.ui.querySelector<HTMLInputElement>('input.name')?.select();
}

function showProfile(app: App, id: string, back: () => void, sure = false) {
  const p = app.profiles.get(id);
  // deleted on another device
  if (!p) return back();
  const { log } = p, again = () => showProfile(app, id, back);
  const best = Object.entries(log.best).flatMap(([board, t]) => {
    const kart = kartBoardTrack(board), def = kart ?? TRACK_DEFS.find((d) => d.id === board);
    return def ? [{ name: def.name + (board.startsWith(KART_PREFIX) ? ' (Kart)' : ''), t }] : [];
  });
  const fact = (label: string, v: number | string) => html`<div><b>${v}</b><span>${label}</span></div>`;
  const extras = extraButtons(id);
  // the kart of this driver behind the menu
  if (extras) app.backdrop.show(KART_TRACKS[0].id, [p.cars.kart ?? carsForClass('kart')[0].id], [wornExtras(id)]);
  app.setScreen('profile', html`
    <div class="menu panel wide">
      <h2>${dot(p)}<span>${shownName(p)}</span></h2>
      <label class="name-field"><span>Name</span><input class="name" data-a="name" maxlength="${NAME_LENGTH}" value="${p.name}" /></label>
      <div class="toggle colours"><span>Farbe</span>${PROFILE_COLOURS.map((c) => html`<button class="${c.id === p.colour ? 'sel' : ''}" data-a="colour" data-id="${c.id}" title="${c.name}" aria-label="${c.name}"><i class="player-dot" style="background:${c.hex}"></i></button>`)}</div>
      ${extras}
      ${badgeRow(id)}
      <h3>Fahrtenbuch</h3>
      <div class="facts">${fact('Rennen', log.races)}${fact('davon mit dem Kart', log.karts)}${fact('Podestplätze', log.podiums)}${fact('Strecken', log.tracks.length)}${fact('Sterne in der Stadt', log.stars)}${fact('Parkfelder', log.parking)}</div>
      ${best.length ? html`<h3>Schnellste Runden</h3><div class="best">${best.map((b) => html`<div><span>${b.name}</span><b>${formatTime(b.t)}</b></div>`)}</div>` : html`<p class="hint">Nach dem ersten beendeten Rennen stehen hier die schnellsten Runden.</p>`}
      <div class="row"><button class="danger" data-a="delete">${sure ? 'Wirklich löschen? Nochmal klicken' : 'Löschen'}</button><button class="go" data-a="back">Fertig</button></div>
    </div>`);
  /** also when the Back button of Android leaves the screen while typing */
  const keepName = () => {
    const name = cleanName(app.ui.querySelector<HTMLInputElement>('input.name')?.value);
    if (!name || name === p.name) return;
    p.name = name;
    app.profiles.save(p);
  };
  app.bind({
    name: () => { keepName(); app.ui.querySelector('h2 span')!.textContent = shownName(p); },
    colour: (el) => {
      keepName();
      p.colour = el.dataset.id as ProfileColour;
      app.profiles.save(p);
      again();
    },
    extra: (el) => {
      keepName();
      void toggleExtra(id, el.dataset.id!).then((ok) => ok && app.screen === 'profile' && showProfile(app, id, back));
    },
    delete: () => {
      if (!sure) return showProfile(app, id, back, true);
      app.profiles.remove(id);
      back();
    },
    back: () => { keepName(); back(); },
  });
}

/** Enters the finished races of the drivers of this device; returns nothing for guests. */
export function logResults(app: App, rows: { profile?: string; position: number; bestLap: number }[], board: string, field: number) {
  for (const r of rows) {
    const p = app.profiles.get(r.profile);
    if (!p) continue;
    logRace(p.log, { board, position: r.position, field, bestLap: r.bestLap });
    app.profiles.save(p);
  }
}
