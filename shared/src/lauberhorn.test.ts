import { describe, expect, it } from 'vitest';
import { AIDriver } from './ai';
import { carsForClass, getCar } from './cars';
import { kartBoardTrack, KART_PREFIX, sanitizeSubmission } from './leaderboard';
import { createCarState, forwardSpeed, stepCar } from './physics';
import { GATE_PENALTY, Race, type Slot } from './race';
import { placeDecor } from './ski';
import { gridPosition } from './track';
import { getTrack } from './tracks';

const DT = 1 / 60;
const t = getTrack('lauberhorn');
const { track: piste, course, bottom } = t.piste!;
/** place on the track of a landmark of the ski piste */
const place = (type: string) => { const m = piste.landmarks.find((k) => k.type === type)!; return { ...m, s: bottom - m.s }; };
const slot = (id: string, grid = 0): Slot => ({ id, name: id, carId: 'bergziege', isAI: false, ownerId: '', grid });

/** Moves a car along the track by hand; `lat` says how far beside the middle it is at a gate. */
function run(lat: (gate: number) => number) {
  const race = new Race(t, 5, [slot('a')], 0.1);
  race.update(0.2, () => 0);
  let s = t.startS - 12;
  while (!race.entry('a')!.finished) {
    s += 1;
    const next = race.entry('a')!.nextGate;
    race.update(1 / 30, () => s, () => lat(next));
  }
  return race;
}

describe('Lauberhorn: an open track', () => {
  it('climbs about 1000 m from the start to the finish and does not wrap around', () => {
    const from = t.indexAt(t.startS), to = t.indexAt(t.startS + t.raceLength);
    expect(t.open).toBe(true);
    expect(t.raceLength).toBeGreaterThan(3750);
    expect(t.raceLength).toBeLessThan(3950);
    expect(t.py[to] - t.py[from]).toBeGreaterThan(1000);
    expect(t.pointAt(-50)).toEqual(t.pointAt(0));
    expect(t.pointAt(t.length + 50)).toEqual(t.pointAt(t.length));
    expect(t.project(t.px[t.n - 1], t.pz[t.n - 1], 3).idx).toBeLessThan(30);
    for (let i = 0; i < t.n; i++) expect(Number.isFinite(t.py[i] + t.curv[i] + t.grade[i] + t.hw[i]), String(i)).toBe(true);
  });

  it('has room for the whole grid before the start line', () => {
    for (let k = 0; k < 8; k++) {
      const g = gridPosition(t, k), p = t.project(g.x, g.z);
      expect(p.s).toBeGreaterThan(20);
      expect(Math.abs(p.lat)).toBeLessThan(p.halfWidth - 1);
      expect(p.s).toBeLessThan(t.startS);
    }
  });

  it('every gate stands on the piste, clear of the jumps, and the next one is within reach', () => {
    expect(t.gates.length).toBeGreaterThan(20);
    t.gates.forEach((g, k) => {
      expect(Math.abs(g.lat) + g.halfWidth, `gate ${k}`).toBeLessThan(t.hw[g.idx]);
      expect(t.jumpH[g.idx]).toBe(0);
      if (k) expect(g.s - t.gates[k - 1].s).toBeGreaterThan(100);
    });
  });

  it('is the piste of Spidi Ski: same middle line, ground, widths and nets, only upwards', () => {
    for (let i = 0; i < t.n; i += 7) {
      const s = bottom - i;
      if (s > piste.length) continue;
      const c = piste.center(s);
      expect(Math.hypot(t.px[i] - c.x, t.pz[i] - c.z)).toBeLessThan(1e-6);
      expect(t.hw[i] * 2).toBeCloseTo(piste.widthAt(s), 6);
      expect(t.wall[i]).toBeCloseTo(piste.netOffset(s), 6);
      for (const lat of [-t.wall[i] + 1, -3, 0, 5]) {
        const p = t.pointAt(i, lat);
        expect(p.y, `sample ${i}, ${lat} m`).toBeCloseTo(piste.heightAt(p.x, p.z, Math.round(s)).y, 0);
      }
    }
  });

  it('trees and rocks stand behind the nets', () => {
    const items = placeDecor(piste);
    expect(items.length).toBeGreaterThan(2000);
    for (const d of items) {
      const p = t.project(d.x, d.z);
      if (p.idx > 2 && p.idx < t.n - 3) expect(Math.abs(p.lat)).toBeGreaterThan(p.wall + 1);
    }
  });

  it('kickers are made for those who come up: a long ramp, then a short knoll', () => {
    expect(piste.jumps).toHaveLength(4);
    for (const j of piste.jumps) {
      const lip = bottom - j.lip;
      expect(t.jumpH[lip]).toBeCloseTo(j.height, 6);
      expect(t.jumpH[lip - 5]).toBeGreaterThan(0);
      expect(t.jumpH[lip + 6]).toBe(0);
      expect(t.jumpH[lip] - t.jumpH[lip - 1]).toBeLessThan(0.2);
    }
  });

  it('bridge and underpass leave room: no gate or jump there', () => {
    for (const type of ['bridge', 'underpass']) {
      const m = place(type);
      expect(t.gates.every((g) => Math.abs(g.s - m.s) > m.length / 2 + 15), type).toBe(true);
      for (let i = t.indexAt(m.s) - 15; i <= m.s + 15; i++) expect(t.jumpH[i]).toBe(0);
      expect(t.wall[t.indexAt(m.s)]).toBeLessThan(10);
    }
  });

  it('sections begin where they end for the skiers', () => {
    const names = t.sections.map(([, name]) => name);
    expect(names[0]).toBe('Zielschuss');
    expect(names[names.length - 1]).toBe('Starthang');
    const begins = t.sections.map(([at]) => at);
    expect([...begins].sort((a, b) => a - b)).toEqual(begins);
    expect(t.sections.find(([, name]) => name === 'Brüggli-S')![0]).toBeCloseTo(course.finishS - 0.51 * piste.length, 6);
  });

  it('is driven once; missed gates cost time', () => {
    const clean = run((g) => t.gates[g]?.lat ?? 0), sloppy = run((g) => (t.gates[g]?.lat ?? 0) + (g < 3 ? 7 : 0));
    expect(clean.laps).toBe(1);
    const [a] = clean.results(), [b] = sloppy.results();
    expect(a.missed).toBe(0);
    expect(b.missed).toBe(3);
    expect(b.time - a.time).toBeCloseTo(3 * GATE_PENALTY, 5);
    expect(b.bestLap).toBeCloseTo(b.time, 5);
  });

  it('turning back does not count a gate twice, and online clients see the gates', () => {
    const race = new Race(t, 1, [slot('a')], 0.1), g = t.gates[0], off = () => g.lat + 7;
    race.update(0.2, () => 0);
    for (const s of [g.s - 1, g.s + 1, g.s - 5, g.s + 2]) race.update(DT, () => s, off);
    expect(race.entry('a')).toMatchObject({ missed: 1, nextGate: 1 });
    const client = new Race(t, 1, [slot('a')]);
    client.applyNet(JSON.parse(JSON.stringify(race.toNet())));
    expect(client.entry('a')).toMatchObject({ missed: 1, nextGate: 1 });
  });

  it('every offroad car climbs it, hardly misses a gate and stops behind the finish', () => {
    for (const spec of carsForClass('offroad')) {
      const p = gridPosition(t, 0), c = createCarState('a', t, p.x, p.z, p.heading), ai = new AIDriver(2, 0.95);
      let time = 0, gate = 0, missed = 0, slowest = Infinity;
      while (c.s < t.startS + t.raceLength && time < 240) {
        stepCar(c, spec, ai.update(c, spec, t, DT), t, DT);
        time += DT;
        if (time > 12) slowest = Math.min(slowest, forwardSpeed(c));
        // no car is thrown high into the air on the steep slope
        expect(c.y - t.py[c.idx], `${spec.id} at ${c.s.toFixed(0)} m`).toBeLessThan(9);
        // below the arch of the railway
        if (Math.abs(c.s - place('underpass').s) < 6) expect(c.y - t.py[c.idx]).toBeLessThan(3);
        const g = t.gates[gate];
        if (g && c.s >= g.s) {
          gate++;
          if (Math.abs(c.lat - g.lat) > g.halfWidth) missed++;
        }
      }
      expect(time, spec.id).toBeLessThan(150);
      expect(slowest, spec.id).toBeGreaterThan(10);
      expect(missed, spec.id).toBeLessThanOrEqual(2);
      for (let k = 0; k < 60 * 20; k++) stepCar(c, spec, ai.update(c, spec, t, DT), t, DT);
      expect(Math.abs(forwardSpeed(c)), spec.id).toBeLessThan(0.3);
      expect(t.length - c.s, spec.id).toBeGreaterThan(5);
    }
  });

  it('nets close both ends', () => {
    for (const [s, turn] of [[t.length - 40, 0], [40, Math.PI]]) {
      const p = t.pointAt(s), c = createCarState('a', t, p.x, p.z, p.heading + turn), end = turn ? 0 : t.n - 1;
      for (let k = 0; k < 60 * 8; k++) stepCar(c, getCar('bergziege'), { throttle: 1, brake: 0, steer: 0, handbrake: false }, t, DT);
      const out = ((c.x - t.px[end]) * t.tx[end] + (c.z - t.pz[end]) * t.tz[end]) * (turn ? -1 : 1);
      expect(out).toBeLessThan(0);
      expect(Math.abs(c.lat)).toBeLessThan(t.wall[c.idx]);
    }
  });

  it('times count for the car board with one run; there is no kart board', () => {
    const run = { name: 'Lea', carId: 'bergziege', trackId: 'lauberhorn', laps: 1, time: 121, bestLap: 121, mode: 'solo' as const };
    expect(sanitizeSubmission(run)).not.toBeNull();
    expect(sanitizeSubmission({ ...run, laps: 2, time: 242 })).toBeNull();
    expect(sanitizeSubmission({ ...run, time: 40, bestLap: 40 })).toBeNull();
    expect(kartBoardTrack(KART_PREFIX + 'lauberhorn')).toBeUndefined();
  });
});
