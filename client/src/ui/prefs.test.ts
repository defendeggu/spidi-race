import { describe, expect, it } from 'vitest';
import { carsForClass } from '@spidi/shared';
import { CAR_PREF, completePrefs, type Prefs } from './prefs';

describe('saved settings', () => {
  it('fills up settings from versions with two players', () => {
    const old = { players: [{ name: 'Anna', carId: 'kaito' }, { name: 'Ben', carId: 'falcone' }], kartPlayers: 2, laps: 5 } as Partial<Prefs>;
    const p = completePrefs(old);
    expect(p.players.map((x) => x.name)).toEqual(['Anna', 'Ben', 'Spieler 3', 'Spieler 4']);
    expect(p.players[0].carId).toBe('kaito');
    expect(p.players[0].kartCarId).toBeTruthy();
    expect(p.devices).toEqual(['auto', 'auto', 'auto', 'auto']);
    expect([p.kartPlayers, p.splitPlayers, p.laps]).toEqual([2, 2, 5]);
  });

  it('ignores broken values', () => {
    const p = completePrefs({ devices: ['pad2', 'xyz'], townPlayers: 9, splitPlayers: 'x', onlineLocal: 4 } as unknown as Partial<Prefs>);
    expect(p.devices).toEqual(['pad2', 'auto', 'auto', 'auto']);
    expect([p.townPlayers, p.splitPlayers, p.onlineLocal]).toEqual([4, 2, 2]);
  });

  it('keeps a valid volume, also off', () => {
    expect(completePrefs().volume).toBe(0.6);
    expect(completePrefs({ volume: 0 }).volume).toBe(0);
    for (const v of [2, -1, null, 'laut', NaN]) expect(completePrefs({ volume: v } as unknown as Partial<Prefs>).volume).toBe(0.6);
  });

  it('the default cars exist in their class', () => {
    for (const p of completePrefs().players) {
      for (const [cls, key] of Object.entries(CAR_PREF)) expect(carsForClass(cls as keyof typeof CAR_PREF).map((c) => c.id)).toContain(p[key]);
    }
  });
});
