import { hospitalLayout } from './townHospital';
import { TOWN_AIRPORT, type TownMap } from './town';
import type { MovingBox } from './townRail';

/**
 * The rescue helicopter of the practice town, a function of the game time like the aircraft: it waits on its pad
 * on the apron, flies to the roof of the hospital, waits there and flies back, round and round. It climbs
 * almost upright out of the towers, turns into its course while it hovers and cruises above every roof.
 */

/** main roof of the hospital and the middle of its helipad (model units, see buildingPlans) */
export const HOSPITAL_ROOF = 2.0;
const ROOF_PAD = { x: 0.15, z: -0.15 };

/** height of the cruise above the ground (m); the highest tower on the way has about 60 m */
const CRUISE = 100;
/** waiting at the airport and on the roof, one flight (s) */
const WAIT = [26, 20], FLIGHT = 42;
/** the rotor needs this long to stop and to come up to speed (s) */
const SPOOL = 7;
/** climb or descent at the airport and at the hospital (s), and when the way over the ground begins or ends there */
const CLIMB = [12, 14], ROLL = [3, 7];
/** speeding up and slowing down (s) */
const RAMP = 9;
export const HELICOPTER_CYCLE = WAIT[0] + WAIT[1] + 2 * FLIGHT;

export interface HelicopterPose {
  /** between the skids */
  x: number;
  y: number;
  z: number;
  heading: number;
  /** nose down (rad) */
  pitch: number;
  /** rotor: 0 (stopped) .. 1 (flying) */
  power: number;
  /** standing on the pad at the airport or on the roof, or in the air */
  place: 'airport' | 'hospital' | 'air';
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
/** area below `smooth` from 0 to v */
const area = (v: number) => (v < 1 ? clamp(v) ** 3 - clamp(v) ** 4 / 2 : v - 0.5);

export interface HelicopterPads {
  airport: { x: number; y: number; z: number };
  hospital: { x: number; y: number; z: number };
}

/** Both landing places, or null in a town without a hospital. */
export function helicopterPads(town: TownMap): HelicopterPads | null {
  const h = hospitalLayout(town), a = TOWN_AIRPORT.helipad;
  if (!h) return null;
  return { airport: { x: a.x, y: 0.03, z: a.z }, hospital: { ...h.toWorld(ROOF_PAD.x, ROOF_PAD.z), y: HOSPITAL_ROOF * h.building.scale + 0.05 } };
}

export function helicopterAt(pads: HelicopterPads, t: number): HelicopterPose {
  let u = ((t % HELICOPTER_CYCLE) + HELICOPTER_CYCLE) % HELICOPTER_CYCLE;
  const ends = [pads.airport, pads.hospital];
  // out: from the airport (0) to the hospital (1), then back
  let from = 0;
  if (u >= WAIT[0] + FLIGHT) {
    u -= WAIT[0] + FLIGHT;
    from = 1;
  }
  const to = 1 - from, a = ends[from], b = ends[to];
  const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz), course = Math.atan2(dx, dz);
  // it still looks the way it came
  if (u < WAIT[from]) {
    const power = Math.max(1 - u / SPOOL, 1 - (WAIT[from] - u) / SPOOL, 0);
    return { ...a, heading: course + Math.PI, pitch: 0, power: smooth(power), place: from ? 'hospital' : 'airport' };
  }
  u -= WAIT[from];
  const left = FLIGHT - u;
  const y = u < FLIGHT / 2 ? a.y + (CRUISE - a.y) * smooth(u / CLIMB[from]) : b.y + (CRUISE - b.y) * smooth(left / CLIMB[to]);
  // over the ground: speed up, cruise, slow down
  const time = FLIGHT - ROLL[from] - ROLL[to], speed = dist / (time - RAMP), w = u - ROLL[from], rest = left - ROLL[to];
  const s = w <= 0 ? 0 : rest <= 0 ? dist : w < time / 2 ? speed * RAMP * area(w / RAMP) : dist - speed * RAMP * area(rest / RAMP);
  const v = speed * Math.min(smooth(w / RAMP), smooth(rest / RAMP));
  const bump = (q: number) => (6 * clamp(q) * (1 - clamp(q)) * speed) / RAMP;
  return {
    x: a.x + (dx * s) / dist, y, z: a.z + (dz * s) / dist,
    heading: course + Math.PI * (1 - smooth((u - 1.6) / 6.5)),
    pitch: 0.045 * (bump(w / RAMP) - bump(rest / RAMP)) + 0.002 * v, power: 1, place: 'air',
  };
}

/** The cabin as an obstacle for cars while it stands at the airport or hovers just above the pad. */
export function helicopterBoxes(p: HelicopterPose): MovingBox[] {
  if (p.y > 2) return [];
  const mid = 0.65;
  return [{ x: p.x + Math.sin(p.heading) * mid, z: p.z + Math.cos(p.heading) * mid, heading: p.heading, length: 6.6, halfWidth: 1.15 }];
}
