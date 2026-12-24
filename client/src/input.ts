import type { CarInput } from '@spidi/shared';
import { PadSeats, type PlayerDevice } from './devices';
import { isPlayStation, readPad, type PadKind, type PadState, type PadThrottle } from './padMapping';
import type { TouchAction, TouchControls } from './touch';
import { loadPrefs } from './ui/prefs';

export interface KeyMap {
  up: string[];
  down: string[];
  left: string[];
  right: string[];
  handbrake: string[];
  camera: string[];
  /** use the held item (kart races) */
  item: string[];
  rocket?: string[];
}

export const KEYMAPS: KeyMap[] = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], handbrake: ['Space'], camera: ['KeyC'], item: ['KeyE'], rocket: ['KeyF'] },
  {
    up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
    handbrake: ['ControlRight', 'ShiftRight', 'Numpad0'], camera: ['Enter', 'NumpadEnter', 'Period'],
    // End, Num 1 and the '-' key of German keyboards (code Slash)
    item: ['End', 'Numpad1', 'Slash'],
    rocket: ['Numpad2', 'Delete'],
  },
];

/** Single player may use both WASD and the arrow keys. */
export const SOLO_KEYMAP: KeyMap = {
  up: [...KEYMAPS[0].up, ...KEYMAPS[1].up],
  down: [...KEYMAPS[0].down, ...KEYMAPS[1].down],
  left: [...KEYMAPS[0].left, ...KEYMAPS[1].left],
  right: [...KEYMAPS[0].right, ...KEYMAPS[1].right],
  handbrake: [...KEYMAPS[0].handbrake, ...KEYMAPS[1].handbrake],
  camera: [...KEYMAPS[0].camera, ...KEYMAPS[1].camera],
  item: [...KEYMAPS[0].item, ...KEYMAPS[1].item],
  rocket: ['KeyF'],
};

/** A player without a keyboard half (gamepad only). */
const NO_KEYS: KeyMap = { up: [], down: [], left: [], right: [], handbrake: [], camera: [], item: [], rocket: [] };

/** How one local player drives: keys and seat (0 = player 1; gamepad and touch belong to the seat). */
export interface PlayerControls {
  keymap: KeyMap;
  seat: number;
}

const BLOCKED = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'End']);

class InputManager {
  private down = new Set<string>();
  private pressed = new Set<string>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (BLOCKED.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  isDown(codes: string[]) {
    return codes.some((c) => this.down.has(c));
  }

  /** True once per key press. */
  consume(codes: string[]) {
    let hit = false;
    for (const c of codes) if (this.pressed.delete(c)) hit = true;
    return hit;
  }

  clearPressed() {
    this.pressed.clear();
  }

  /** on-screen controls on phones and tablets (player 1 only) */
  touch: TouchControls | null = null;

  /** True once per tap of a touch button (pause, camera, item). */
  consumeTouch(a: TouchAction) {
    return this.touch?.consume(a) ?? false;
  }

  private seats = new PadSeats();
  private seatKeys: PlayerDevice['keys'][] = [];

  /** Give the players of a new game their devices. */
  assign(devices: PlayerDevice[]): PlayerControls[] {
    const pads = gamepads();
    this.seats = new PadSeats(devices.map((d) => ({ index: d.pad === null ? null : pads[d.pad]?.index ?? null, wants: d.wantsPad })));
    this.seatKeys = devices.map((d) => d.keys);
    return devices.map((d, seat) => ({
      seat, keymap: d.keys === 'both' ? SOLO_KEYMAP : d.keys === 'wasd' ? KEYMAPS[0] : d.keys === 'arrows' ? KEYMAPS[1] : NO_KEYS,
    }));
  }

  /** A gamepad was plugged in or dropped out: returns the players that have just lost theirs. */
  padsChanged() {
    return this.seats.update(gamepads().map((p) => p.index));
  }

  hasPad(seat: number) {
    return this.seats.index(seat) !== null;
  }

  /** Players that have nothing to drive with at the moment (gamepad only, and it is gone). */
  stranded() {
    return this.seatKeys.flatMap((keys, k) => (keys || (k === 0 && this.touch) || this.seats.index(k) !== null ? [] : [k]));
  }

  padState(seat: number): PadState | null {
    const i = this.seats.index(seat);
    const p = i === null ? null : gamepads().find((g) => g.index === i);
    return p ? readPad(p, padThrottle) : null;
  }

  /** Which gamepad's buttons to show as hints for this player, null: show the keys. */
  padKind(seat: number): PadKind | null {
    const i = this.seats.index(seat);
    const p = i === null ? null : gamepads().find((g) => g.index === i);
    if (p) return isPlayStation(p) ? 'playstation' : 'xbox';
    return this.seatKeys[seat] ? null : 'xbox';
  }

  carInput(map: KeyMap, seat: number): CarInput {
    const rocketPressed = this.consume(map.rocket ?? []);
    const inp: CarInput = {
      throttle: this.isDown(map.up) ? 1 : 0,
      brake: this.isDown(map.down) ? 1 : 0,
      steer: (this.isDown(map.right) ? 1 : 0) - (this.isDown(map.left) ? 1 : 0),
      handbrake: this.isDown(map.handbrake),
      rocket: rocketPressed || this.isDown(map.rocket ?? []),
    };
    const pad = this.padState(seat);
    if (pad) {
      if (pad.steer !== 0) inp.steer = pad.steer;
      if (pad.throttle > 0) inp.throttle = pad.throttle;
      if (pad.brake > 0) inp.brake = pad.brake;
      if (pad.handbrake) inp.handbrake = true;
      if (pad.rocket) inp.rocket = true;
    }
    // the touch controls belong to player 1
    const t = seat === 0 ? this.touch?.state : undefined;
    if (t) {
      const rocketTapped = this.consumeTouch('rocket');
      if (t.steer !== 0) inp.steer = t.steer;
      if (t.throttle > 0) inp.throttle = t.throttle;
      if (t.brake > 0) inp.brake = t.brake;
      if (t.handbrake) inp.handbrake = true;
      if (t.rocket || rocketTapped) inp.rocket = true;
    }
    return inp;
  }

  /** True once per gamepad button press (camera / pause). */
  consumePad(seat: number, action: 'camera' | 'pause' | 'item') {
    const pad = this.padState(seat);
    const key = `${seat}:${action}`;
    const now = !!pad?.[action];
    const was = this.padHeld.has(key);
    if (now) this.padHeld.add(key);
    else this.padHeld.delete(key);
    return now && !was;
  }

  private padHeld = new Set<string>();
}

/**
 * Real gamepads in connection order. Skips sensor-only devices such as the
 * "Motion Sensors" node the Linux hid-sony driver creates for PS3/PS4 pads.
 */
function gamepads(): Gamepad[] {
  const list = navigator.getGamepads?.() ?? [];
  return list.filter((p): p is Gamepad => !!p && p.connected && p.buttons.length >= 8 && !/motion sensors/i.test(p.id));
}

/** gas on the trigger / face button or on a stick (setting on the controls screen) */
let padThrottle: PadThrottle = loadPrefs().padThrottle;

export function setPadThrottle(mode: PadThrottle) {
  padThrottle = mode;
}

export function getPadThrottle() {
  return padThrottle;
}

export const input = new InputManager();

/** Number of connected gamepads (browsers report a gamepad only after its first button press). */
export function padCount() {
  return gamepads().length;
}
