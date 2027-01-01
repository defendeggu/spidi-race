import { carsForClass, getCar, getTrack, type CarClass, type LobbyClient, type LobbyPlayer, type LobbySettings, type ResultRow } from '@spidi/shared';
import { isAndroidApp } from '../androidApp';
import { audio } from '../audio';
import { raceSpec, typeCheat } from '../cheats';
import { Profiles } from '../profiles';
import { assignDevices } from '../devices';
import { Game } from '../game';
import { input, padCount, type PlayerControls } from '../input';
import { isTouchDevice, TouchControls } from '../touch';
import type { Net } from '../net';
import { refreshExtras } from './extras';
import { TownGame } from '../townGame';
import { BattleGame } from '../battleGame';
import { showBattleResults, startBattle } from './battle';
import { Backdrop } from './backdrop';
import { html, setHtml, type SafeHtml } from './html';
import { leaveNet, showLobby, showOnlineSetup } from './lobby';
import { bindSound, showKartSetup, showMain, showSetup, soundToggle, startKart, startLocal } from './menus';
import { CAR_PREF, loadPrefs, savePrefs } from './prefs';
import { showProfiles } from './profiles';
import { showLeaderboard, showResults, type BoardView } from './results';
import { showTownResults, showTownSetup, startTown } from './town';

export type Mode = 'single' | 'split';

/**
 * Menu and game orchestration. The screens live in menus / town / results / lobby; they receive
 * the App and reach each other only through its methods.
 */
export class App {
  readonly ui = document.getElementById('ui')!;
  readonly hudLayer = document.getElementById('hud')!;
  readonly backdrop = new Backdrop();
  readonly prefs = loadPrefs();
  readonly profiles = new Profiles();
  game: Game | TownGame | BattleGame | null = null;
  net: Net | null = null;
  lobby: { hostId: string; phase: 'lobby' | 'race'; settings: LobbySettings; clients: LobbyClient[] } | null = null;
  lobbyNotice = '';
  screen = '';
  /** new extras and badges, shown until the main menu is left */
  news: string[] = [];
  lastLocal: { mode: Mode; kart?: boolean } | null = null;
  /** starts the current local session again (pause menu) */
  restart: (() => void) | null = null;
  /** draws the current screen again: a gamepad was plugged in or dropped, or profiles came from the server */
  onChange: (() => void) | null = null;
  /** players whose gamepad dropped out during the game */
  private lostPads: number[] = [];

  constructor() {
    audio.setVolume(this.prefs.volume);
    audio.onVolume = (v) => {
      this.prefs.volume = v;
      this.savePrefs();
      this.ui.querySelectorAll<HTMLElement>('[data-a="vol"]').forEach((b) => b.classList.toggle('sel', Number(b.dataset.v) === v));
    };
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('keydown', (e) => {
      if (this.screen === 'main' && !e.repeat && typeCheat(e.key)) audio.crash(14);
    });
    // also in the disconnect event the list of gamepads is only up to date a moment later in some browsers
    const pads = () => setTimeout(() => this.padsChanged());
    window.addEventListener('gamepadconnected', pads);
    window.addEventListener('gamepaddisconnected', pads);
    // another tab or app in front: pause and be silent; a network race goes on, so it gets no pause menu
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void audio.ctx?.resume();
      else if (this.net) void audio.ctx?.suspend();
      else this.background();
    });
    if (isAndroidApp) window.spidiApp = { back: () => this.goBack(), background: () => this.background() };
    this.showMain();
  }

  /** Back button of Android; false in the main menu: the app may close. */
  private goBack() {
    if (this.screen === 'main') return false;
    if (this.screen === 'game' || this.screen === 'pause') this.togglePause();
    else this.ui.querySelector<HTMLElement>('[data-a=back], [data-a=leave], [data-a=menu]')?.click();
    return true;
  }

  /** The app is no longer in front: pause the game and be silent (the next touch switches the sound on again). */
  private background() {
    if (this.screen === 'game') this.pauseGame();
    void audio.ctx?.suspend();
  }

  savePrefs() {
    savePrefs(this.prefs);
  }

  setScreen(name: string, content: SafeHtml) {
    this.screen = name;
    if (name !== 'main') this.news = [];
    this.onChange = null;
    this.ui.className = '';
    setHtml(this.ui, content);
  }

  bind(actions: Record<string, (el: HTMLElement) => void>) {
    this.ui.querySelectorAll<HTMLElement>('[data-a]').forEach((el) => {
      const fn = actions[el.dataset.a!];
      if (fn) el.addEventListener(el.tagName === 'SELECT' || el.tagName === 'INPUT' ? 'change' : 'click', () => fn(el));
    });
  }

  // ---------------------------------------------------------------- screens

  showMain(error = '') { showMain(this, error); }
  showSetup(mode: Mode) { showSetup(this, mode); }
  startLocal(mode: Mode) { startLocal(this, mode); }
  showKartSetup() { showKartSetup(this); }
  startKart() { startKart(this); }
  startBattle() { startBattle(this); }
  showTownSetup() { showTownSetup(this); }
  startTown() { startTown(this); }
  showResults(results: ResultRow[], ranks?: Record<string, number>) { showResults(this, results, ranks); }
  showLeaderboard(view: BoardView, back: () => void) { showLeaderboard(this, view, back); }
  showProfiles() {
    showProfiles(this);
    void this.syncProfiles();
  }
  showOnlineSetup(error = '') { showOnlineSetup(this, error); }
  showLobby() { showLobby(this); }
  leaveNet() { leaveNet(this); }

  // ---------------------------------------------------------------- cars of the players

  classOf(trackId: string): CarClass {
    return getTrack(trackId).carClass;
  }

  /** the profile on seat k, null for a guest */
  driver(k: number) {
    return this.profiles.get(this.prefs.seats[k]);
  }

  nameOf(k: number) {
    return this.driver(k)?.name ?? this.prefs.players[k].name;
  }

  /** Puts a profile (null: a guest) on seat k. Everybody sits only once: two drivers swap their seats. */
  setDriver(k: number, id: string | null) {
    const { seats } = this.prefs, other = id ? seats.indexOf(id) : -1;
    if (other >= 0) seats[other] = seats[k];
    seats[k] = id;
    this.savePrefs();
  }

  /** Fetches the profiles of the other devices and the extras of the Spidi Hub; the screen is drawn again if something is new. */
  async syncProfiles() {
    const news = await Promise.all([this.profiles.sync(), refreshExtras()]);
    if (news.some(Boolean)) this.redraw();
  }

  /** the car player k drives in the given class (falls back to a car of that class) */
  carOf(k: number, cls: CarClass) {
    const p = this.driver(k), id = p?.cars[cls] ?? this.prefs.players[k][CAR_PREF[cls]];
    const pool = carsForClass(cls);
    return pool.some((c) => c.id === id) ? id! : pool[k % pool.length].id;
  }

  cycleCar(k: number, cls: CarClass, d: number) {
    const pool = carsForClass(cls);
    const i = pool.findIndex((c) => c.id === this.carOf(k, cls));
    const p = this.driver(k), id = pool[(i + d + pool.length) % pool.length].id;
    if (p) {
      p.cars[cls] = id;
      this.profiles.save(p);
      return;
    }
    this.prefs.players[k][CAR_PREF[cls]] = id;
    this.savePrefs();
  }

  lobbyPlayers(cls: CarClass): LobbyPlayer[] {
    return Array.from({ length: this.prefs.onlineLocal }, (_, k) => {
      const carId = this.carOf(k, cls), p = this.driver(k);
      return { name: this.nameOf(k), carId, ...(p ? { profile: p.id, colour: p.colour } : {}), ...(raceSpec(getCar(carId)) !== getCar(carId) ? { cheat: true } : {}) };
    });
  }

  // ---------------------------------------------------------------- keyboard and gamepads

  /** Who of n players drives with what, from the choices in the menu and the connected gamepads. */
  devices(n: number) {
    return assignDevices(n, padCount(), this.prefs.devices);
  }

  /** Give the players of a new game their devices. */
  takeControls(n: number): PlayerControls[] {
    this.lostPads = [];
    return input.assign(this.devices(n).devices);
  }

  private padsChanged() {
    const lost = input.padsChanged();
    if (this.game && (this.screen === 'game' || this.screen === 'pause')) {
      this.lostPads = [...new Set([...this.lostPads, ...lost])];
      // never drive on without a gamepad unnoticed
      if (lost.length || this.screen === 'pause') this.pauseGame();
    }
    this.redraw();
  }

  private redraw() {
    if (!this.onChange) return;
    // a name being typed is saved before the screen is drawn again
    (document.activeElement as HTMLElement | null)?.blur();
    this.onChange?.();
  }

  private padNotice() {
    const gone = [...new Set([...this.lostPads.filter((k) => !input.hasPad(k)), ...input.stranded()])].sort();
    if (gone.length) return `Kein Gamepad für ${gone.map((k) => `Spieler ${k + 1}`).join(' und ')}. Bitte anschliessen und eine Taste darauf drücken.`;
    return this.lostPads.length ? 'Alle Gamepads sind wieder da.' : '';
  }

  // ---------------------------------------------------------------- running a game

  runGame(game: Game | TownGame | BattleGame) {
    this.backdrop.hide();
    this.game?.dispose();
    this.game = game;
    this.ui.className = 'hidden';
    this.ui.innerHTML = '';
    this.screen = 'game';
    // phones and tablets: on-screen controls for player 1, fullscreen and no page scrolling
    input.touch?.dispose();
    input.touch = null;
    if (isTouchDevice()) {
      const kart = (game instanceof Game && !!game.items) || game instanceof BattleGame;
      input.touch = new TouchControls(this.hudLayer, { item: kart });
      this.hudLayer.classList.add('touch-on');
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
    if (game instanceof Game) game.onFinish = (results, ranks) => this.showResults(results, ranks);
    else if (game instanceof BattleGame) game.onFinish = (r) => showBattleResults(this, game, r);
    else game.onFinish = (r) => showTownResults(this, game, r);
    game.onPause = () => this.togglePause();
    game.start();
    if (input.stranded().length) this.pauseGame();
  }

  private togglePause() {
    const g = this.game;
    if (!g) return;
    if (this.screen === 'pause') {
      this.resume();
      return;
    }
    if (this.screen === 'game') this.pauseGame();
  }

  /** Pause, with a notice if a player's gamepad is missing. */
  private pauseGame() {
    const g = this.game;
    if (!g) return;
    const notice = this.padNotice();
    g.paused = true;
    g.setEngineVolume(0);
    const online = !!this.net;
    const host = this.isHost();
    this.setScreen('pause', html`
      <div class="menu panel overlay">
        <h2>Pause</h2>
        ${notice ? html`<div class="notice">${notice}</div>` : ''}
        ${online ? html`<p class="hint">Im Netzwerkspiel läuft das Rennen weiter.</p>` : ''}
        <button class="big" data-a="resume">Weiter</button>
        ${g instanceof TownGame ? html`<button class="big" data-a="reset">Auto zum Start</button>` : ''}
        ${online ? '' : html`<button class="big" data-a="restart">Neustart</button>`}
        ${online && host ? html`<button class="big danger" data-a="abort">Rennen für alle abbrechen</button>` : ''}
        <button class="big secondary" data-a="quit">${online ? 'Netzwerkspiel verlassen' : 'Hauptmenü'}</button>
        ${soundToggle(this)}
      </div>`);
    this.ui.classList.add('dim');
    this.bind({
      ...bindSound(),
      resume: () => this.resume(),
      reset: () => {
        if (g instanceof TownGame) g.resetCars();
        this.resume();
      },
      restart: () => this.restart?.(),
      abort: (el) => this.confirmAbort(el),
      quit: () => this.quitGame(),
    });
  }

  private isHost() {
    return !!this.net && this.lobby?.hostId === this.net.clientId;
  }

  /** First click asks for confirmation, the second one tells the server to abort the race. */
  confirmAbort(el: HTMLElement) {
    if (el.dataset.armed) {
      this.net?.send({ type: 'abort' });
      el.textContent = 'Breche ab…';
      (el as HTMLButtonElement).disabled = true;
      return;
    }
    el.dataset.armed = '1';
    el.textContent = 'Wirklich abbrechen? Nochmal klicken';
    setTimeout(() => {
      if (!el.isConnected || !el.dataset.armed) return;
      delete el.dataset.armed;
      el.textContent = 'Rennen für alle abbrechen';
    }, 4000);
  }

  private resume() {
    if (!this.game) return;
    this.lostPads = [];
    this.game.paused = false;
    this.game.setEngineVolume(1);
    this.ui.className = 'hidden';
    this.ui.innerHTML = '';
    this.screen = 'game';
    input.clearPressed();
  }

  quitGame() {
    this.game?.dispose();
    this.game = null;
    input.touch?.dispose();
    input.touch = null;
    this.hudLayer.classList.remove('touch-on');
    this.showMain();
  }
}
