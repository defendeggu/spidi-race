/**
 * Who drives with what: distributes the keyboard halves and gamepads among the local players and keeps
 * each gamepad with its player during a game. Pure (no DOM access) so it can be unit-tested.
 */

/** A player's choice in the menu. pad1..pad4: n-th connected gamepad. */
export const DEVICE_CHOICES = ['auto', 'wasd', 'arrows', 'pad1', 'pad2', 'pad3', 'pad4'] as const;
export type DeviceChoice = (typeof DEVICE_CHOICES)[number];

export type KeySide = 'wasd' | 'arrows';

export interface PlayerDevice {
  /** keyboard half, 'both' for a single player, null: no keyboard */
  keys: KeySide | 'both' | null;
  /** n-th connected gamepad (from 0), null: none at the moment */
  pad: number | null;
  /** takes a gamepad that is connected later */
  wantsPad: boolean;
}

const SIDES: KeySide[] = ['wasd', 'arrows'];
const padOf = (c: DeviceChoice) => (c.startsWith('pad') ? Number(c.slice(3)) - 1 : null);

/**
 * Devices for n players with `pads` connected gamepads.
 * - one player: everything at once (both keyboard halves and the first gamepad), choices do not matter
 * - two players on 'auto': a keyboard half each, and additionally the gamepads in connection order
 * - three and four on 'auto': a gamepad each if there are enough, otherwise the first players take the
 *   keyboard (WASD, then the arrow keys) and the others the gamepads
 * missing: players without any working device.
 */
export function assignDevices(n: number, pads: number, choices: readonly DeviceChoice[] = []): { devices: PlayerDevice[]; missing: number[] } {
  if (n <= 1) return { devices: [{ keys: 'both', pad: pads > 0 ? 0 : null, wantsPad: true }], missing: [] };
  const devices: (PlayerDevice | null)[] = Array(n).fill(null);
  const taken = new Set<DeviceChoice>();
  // fixed choices first; a device chosen twice stays with the first player
  for (let k = 0; k < n; k++) {
    const c = choices[k] ?? 'auto';
    if (c === 'auto' || taken.has(c)) continue;
    taken.add(c);
    const pad = padOf(c);
    devices[k] = pad === null
      ? { keys: c as KeySide, pad: null, wantsPad: false }
      : { keys: null, pad: pad < pads ? pad : null, wantsPad: true };
  }
  const autos = devices.flatMap((d, k) => (d ? [] : [k]));
  const freePads = Array.from({ length: pads }, (_, i) => i).filter((i) => !devices.some((d) => d?.pad === i));
  const freeSides = SIDES.filter((s) => !taken.has(s));
  if (n === 2) {
    for (const k of autos) {
      const own = freeSides.includes(SIDES[k]) ? SIDES[k] : freeSides[0];
      freeSides.splice(freeSides.indexOf(own), 1);
      devices[k] = { keys: own, pad: freePads.shift() ?? null, wantsPad: true };
    }
  } else {
    let onKeys = Math.max(0, autos.length - freePads.length);
    for (const k of autos) {
      const side = onKeys-- > 0 ? freeSides.shift() : undefined;
      devices[k] = side ? { keys: side, pad: null, wantsPad: false } : { keys: null, pad: freePads.shift() ?? null, wantsPad: true };
    }
  }
  const all = devices as PlayerDevice[];
  return { devices: all, missing: all.flatMap((d, k) => (d.keys || d.pad !== null ? [] : [k])) };
}

/** Player k chooses a device; whoever had chosen it gets k's old choice in exchange. */
export function chooseDevice(choices: readonly DeviceChoice[], k: number, c: DeviceChoice): DeviceChoice[] {
  const next = [...choices];
  const other = c === 'auto' ? -1 : next.findIndex((x, i) => i !== k && x === c);
  if (other >= 0) next[other] = next[k];
  next[k] = c;
  return next;
}

/**
 * The gamepads during a game, by the browser's fixed gamepad index: when one drops out nobody else's
 * moves up. A lost gamepad comes back to its player; another free one can replace it.
 */
export class PadSeats {
  private seats: { index: number | null; wants: boolean; lost: boolean }[];

  /** indices: fixed index per player (null: none yet) */
  constructor(seats: { index: number | null; wants: boolean }[] = []) {
    this.seats = seats.map((s) => ({ ...s, lost: false }));
  }

  /** The connected gamepad of player k, or null. */
  index(k: number) {
    const s = this.seats[k];
    return s && !s.lost ? s.index : null;
  }

  /** The connected gamepads changed: returns the players that have just lost theirs. */
  update(connected: readonly number[]) {
    const gone: number[] = [];
    this.seats.forEach((s, k) => {
      if (s.index === null) return;
      const there = connected.includes(s.index);
      if (!there && !s.lost) gone.push(k);
      s.lost = !there;
    });
    for (const s of this.seats) {
      if (!s.wants || (s.index !== null && !s.lost)) continue;
      // gamepads of other players stay reserved while they are only lost for a moment
      const free = connected.find((i) => !this.seats.some((o) => o.index === i));
      if (free === undefined) continue;
      s.index = free;
      s.lost = false;
    }
    return gone;
  }
}
