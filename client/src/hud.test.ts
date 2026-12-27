import { describe, expect, it } from 'vitest';
import { getTrack } from '@spidi/shared';
import { sectionAt } from './hud';

describe('sections of the Lauberhorn in the HUD', () => {
  const { sections, raceLength } = getTrack('lauberhorn');

  it('run from the bottom to the top', () => {
    const seen: string[] = [];
    for (let d = -40; d <= raceLength; d += 5) if (seen[seen.length - 1] !== sectionAt(sections, d)) seen.push(sectionAt(sections, d));
    expect(seen).toEqual([
      'Zielschuss', 'Ziel-S', 'Österreicherloch', 'Silberhornsprung', 'Seilersboden', 'Haneggschuss', 'Langentrejen', 'Wasserstation', 'Brüggli-S',
      'Alpweg', 'Canadian Corner', 'Minschkante', 'Hundschopf', 'Panoramakurve', 'Traverse', 'Traversenschuss', 'Russisprung', 'Starthang',
    ]);
  });
});
