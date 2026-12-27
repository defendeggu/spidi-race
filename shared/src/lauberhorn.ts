import { LAUBERHORN_LINE, LAUBERHORN_TERRAIN } from './lauberhornGeo';
import type { TrackDef } from './track';

/**
 * The Lauberhorn downhill race driven the wrong way round: from the finish area near Wengen up to the start house.
 * Line and mountain are real; heights are metres above the finish. The downhill race's own fractions
 * (0 = start house, 1 = finish) are used to place things, like in Spidi Ski.
 */
const BASE = 1287;
/** flat ground added before the start line (grid) and behind the finish (to stop) */
const RUN_UP = 100, RUN_OUT = 150;

const line = [...LAUBERHORN_LINE].reverse().map(([x, y, z]) => [x, z, y - BASE]);

/** Straight on from `b` as seen from `a`, `d` metres further. */
const beyond = (a: number[], b: number[], d: number, h: number) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [b[0] + ((b[0] - a[0]) / l) * d, b[1] + ((b[1] - a[1]) / l) * d, h];
};

const last = line.length - 1;
const before = [1, 2 / 3, 1 / 3].map((f) => beyond(line[4], line[0], RUN_UP * f, line[0][2] - 1.5 * f));
const after = [0.25, 0.5, 0.75, 1].map((f) => beyond(line[last - 2], line[last], RUN_OUT * f, line[last][2] + 1.5 * f));
// every second point is enough (~30 m) and smooths the measured line
const points = [...before, ...line.filter((_, i) => i % 2 === 0 && i < last - 1), line[last], ...after];
const START = before.length, FINISH = points.length - 1 - after.length;

const cum = [0];
for (let i = START + 1; i <= FINISH; i++) cum.push(cum[cum.length - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));

/** Position in control points of a fraction of the downhill race. */
function at(fraction: number) {
  const d = (1 - fraction) * cum[cum.length - 1];
  let i = 0;
  while (i < cum.length - 2 && cum[i + 1] < d) i++;
  return START + i + (d - cum[i]) / (cum[i + 1] - cum[i]);
}

/** Sections of the downhill race: where they begin, seen from the top. */
const SECTIONS: [number, string][] = [
  [0, 'Starthang'], [0.17, 'Russisprung'], [0.2, 'Traversenschuss'], [0.262, 'Traverse'], [0.295, 'Panoramakurve'], [0.322, 'Hundschopf'],
  [0.368, 'Minschkante'], [0.4, 'Canadian Corner'], [0.43, 'Alpweg'], [0.468, 'Brüggli-S'], [0.51, 'Wasserstation'], [0.54, 'Langentrejen'],
  [0.715, 'Haneggschuss'], [0.79, 'Seilersboden'], [0.855, 'Silberhornsprung'], [0.9, 'Österreicherloch'], [0.93, 'Ziel-S'], [0.968, 'Zielschuss'],
];

// a little wider at the start, where the whole field sets off together
points.forEach((p, i) => { if (i <= START + 5) p.push(22); });

const BRIDGE = at(0.488), UNDERPASS = at(0.53);
// narrower on the bridge and under the railway
for (const u of [BRIDGE, UNDERPASS]) for (const i of [Math.floor(u), Math.ceil(u)]) points[i].push(15);

export const LAUBERHORN: TrackDef = {
  id: 'lauberhorn',
  name: 'Lauberhorn',
  description: 'Offroad im Schnee: die Weltcup-Abfahrt verkehrt herum, vom Ziel bei Wengen 1000 Höhenmeter hinauf zum Starthaus – mit Toren und Sprüngen.',
  theme: 'snow',
  class: 'offroad',
  modes: ['race'],
  width: 17,
  defaultLaps: 1,
  seed: 127,
  surface: 'snow',
  points,
  open: { start: START, finish: FINISH },
  gates: { first: 170, every: 118, halfWidth: 3.6 },
  // on straight stretches, so that nobody flies off in a bend
  jumps: [
    { u: at(0.845), up: 14, height: 1.1, land: 40 },
    { u: at(0.62), up: 14, height: 1.2, land: 45 },
    { u: at(0.456), up: 12, height: 0.9, land: 30 },
    { u: at(0.303), up: 13, height: 1.2, land: 40 },
    { u: at(0.2), up: 13, height: 0.8, land: 40 },
  ],
  // both lie where OpenStreetMap has them; the railway follows the slope, at a slant to the piste
  landmarks: [{ type: 'bridge', u: BRIDGE, length: 24 }, { type: 'underpass', u: UNDERPASS, length: 9, slant: -Math.tan(Math.PI / 12) }],
  // driving up, a section begins where the next one of the downhill race begins
  sections: SECTIONS.map(([, name], i): [number, string] => [1 - (SECTIONS[i + 1]?.[0] ?? 1), name]).reverse(),
  heightmap: { ...LAUBERHORN_TERRAIN, base: BASE },
};
