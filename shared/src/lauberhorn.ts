import { LAUBERHORN_PISTE } from './ski';
import type { TrackDef } from './track';

/**
 * The Lauberhorn downhill race driven the wrong way round: from the finish area near Wengen up to the start house.
 * Piste, gates and everything beside it are those of the sister game Spidi Ski (see ski/); only the kickers are
 * turned round, so that one can take off from below.
 */

/** Sections of the downhill race: the fraction of the piste where they begin, seen from the top. */
const SECTIONS: [number, string][] = [
  [0, 'Starthang'], [0.17, 'Russisprung'], [0.2, 'Traversenschuss'], [0.262, 'Traverse'], [0.295, 'Panoramakurve'], [0.322, 'Hundschopf'],
  [0.368, 'Minschkante'], [0.4, 'Canadian Corner'], [0.43, 'Alpweg'], [0.468, 'Brüggli-S'], [0.51, 'Wasserstation'], [0.54, 'Langentrejen'],
  [0.715, 'Haneggschuss'], [0.79, 'Seilersboden'], [0.855, 'Silberhornsprung'], [0.9, 'Österreicherloch'], [0.93, 'Ziel-S'], [0.968, 'Zielschuss'],
];

export const LAUBERHORN: TrackDef = {
  id: 'lauberhorn',
  name: 'Lauberhorn',
  description: 'Offroad im Schnee: die Weltcup-Abfahrt verkehrt herum, vom Ziel bei Wengen 1000 Höhenmeter hinauf zum Starthaus – mit Toren und Sprüngen.',
  theme: 'snow',
  class: 'offroad',
  modes: ['race'],
  width: 24,
  defaultLaps: 1,
  seed: LAUBERHORN_PISTE.seed,
  surface: 'snow',
  points: [],
  // enough room to stop on the steep slope below the start house
  piste: { def: LAUBERHORN_PISTE, finish: 108, top: 8 },
  sections: SECTIONS,
};
