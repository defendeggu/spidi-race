import { describe, expect, it } from 'vitest';
import { assignDevices, chooseDevice, PadSeats, type DeviceChoice } from './devices';

/** short form: keys + gamepad number, e.g. 'wasd+1', 'pad2', '-' */
const show = (n: number, pads: number, choices: DeviceChoice[] = []) =>
  assignDevices(n, pads, choices).devices.map((d) => [d.keys, d.pad === null ? null : `pad${d.pad + 1}`].filter(Boolean).join('+') || '-');

describe('devices of the local players', () => {
  it('one and two players: keyboard and gamepads at the same time, as before', () => {
    expect(show(1, 0)).toEqual(['both']);
    expect(show(1, 2, ['pad2'])).toEqual(['both+pad1']);
    expect(show(2, 0)).toEqual(['wasd', 'arrows']);
    expect(show(2, 1)).toEqual(['wasd+pad1', 'arrows']);
    expect(show(2, 4)).toEqual(['wasd+pad1', 'arrows+pad2']);
  });

  it('three and four players: a gamepad each, or the first players on the keyboard', () => {
    expect(show(3, 0)).toEqual(['wasd', 'arrows', '-']);
    expect(show(3, 1)).toEqual(['wasd', 'arrows', 'pad1']);
    expect(show(3, 2)).toEqual(['wasd', 'pad1', 'pad2']);
    expect(show(3, 3)).toEqual(['pad1', 'pad2', 'pad3']);
    expect(show(4, 2)).toEqual(['wasd', 'arrows', 'pad1', 'pad2']);
    expect(show(4, 3)).toEqual(['wasd', 'pad1', 'pad2', 'pad3']);
    expect(show(4, 4)).toEqual(['pad1', 'pad2', 'pad3', 'pad4']);
    expect(assignDevices(4, 1).missing).toEqual([3]);
    expect(assignDevices(4, 0).missing).toEqual([2, 3]);
  });

  it('never gives a device to two players and reports exactly those without one', () => {
    const all: DeviceChoice[] = ['auto', 'wasd', 'arrows', 'pad1', 'pad2', 'pad4'];
    for (let n = 2; n <= 4; n++) for (let pads = 0; pads <= 4; pads++) for (const a of all) for (const b of all) for (const c of all) {
      const { devices, missing } = assignDevices(n, pads, [a, b, c]);
      const used = devices.flatMap((d) => [d.keys, d.pad === null ? null : `pad${d.pad}`]).filter(Boolean);
      expect(new Set(used).size).toBe(used.length);
      expect(missing).toEqual(devices.flatMap((d, k) => (d.keys || d.pad !== null ? [] : [k])));
    }
  });

  it('respects choices and swaps a device that is already chosen', () => {
    expect(show(4, 2, ['pad2', 'auto', 'auto', 'auto'])).toEqual(['pad2', 'wasd', 'arrows', 'pad1']);
    expect(show(2, 1, ['arrows'])).toEqual(['arrows', 'wasd+pad1']);
    expect(assignDevices(2, 0, ['pad1']).missing).toEqual([0]);
    expect(chooseDevice(['wasd', 'pad1', 'auto', 'auto'], 1, 'wasd')).toEqual(['pad1', 'wasd', 'auto', 'auto']);
    expect(chooseDevice(['auto', 'pad1', 'auto', 'auto'], 0, 'auto')).toEqual(['auto', 'pad1', 'auto', 'auto']);
  });
});

describe('gamepads during a game', () => {
  const seats = () => new PadSeats([0, 1, 2].map((index) => ({ index, wants: true })));

  it('nobody moves up when a gamepad drops out, and it returns to its player', () => {
    const s = seats();
    expect(s.update([0, 2])).toEqual([1]);
    expect([0, 1, 2].map((k) => s.index(k))).toEqual([0, null, 2]);
    expect(s.update([0, 2])).toEqual([]);
    s.update([0, 1, 2]);
    expect(s.index(1)).toBe(1);
  });

  it('two lost gamepads do not get swapped; a new one replaces a lost one', () => {
    const s = seats();
    expect(s.update([2])).toEqual([0, 1]);
    s.update([1, 2]);
    expect([s.index(0), s.index(1)]).toEqual([null, 1]);
    s.update([1, 2, 3]);
    expect(s.index(0)).toBe(3);
  });

  it('a player who started on the keyboard gets a gamepad connected later, others do not', () => {
    const s = new PadSeats([{ index: null, wants: false }, { index: null, wants: true }]);
    expect(s.update([5])).toEqual([]);
    expect([s.index(0), s.index(1)]).toEqual([null, 5]);
  });
});
