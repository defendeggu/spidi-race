#!/usr/bin/env node
/**
 * Downloads the CC0 asset packs (Kenney, ambientCG) and extracts only the files the game uses
 * into client/public/cc0. Run with `npm run assets`; the result is committed to the repo.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'client/public/cc0');

const KENNEY = [
  {
    name: 'Car Kit',
    page: 'https://kenney.nl/assets/car-kit',
    url: 'https://kenney.nl/media/pages/assets/car-kit/1a312ec241-1775131960/kenney_car-kit.zip',
    dir: 'Models/GLB format/',
    out: 'cars',
    files: [
      'race-future.glb', 'race.glb',
      'debris-bolt.glb', 'debris-tire.glb', 'debris-plate-small-a.glb', 'debris-spoiler-a.glb', 'debris-door.glb',
      'Textures/colormap.png',
    ],
  },
  {
    name: 'Fantasy Town Kit',
    page: 'https://kenney.nl/assets/fantasy-town-kit',
    url: 'https://kenney.nl/media/pages/assets/fantasy-town-kit/efe948d309-1754222374/kenney_fantasy-town-kit_2.0.zip',
    dir: 'Models/GLB format/',
    out: 'fantasy',
    files: ['fountain-round-detail.glb', 'stall-red.glb', 'stall-green.glb', 'lantern.glb', 'Textures/colormap.png'],
  },
  {
    name: 'Retro Urban Kit',
    page: 'https://kenney.nl/assets/retro-urban-kit',
    url: 'https://kenney.nl/media/pages/assets/retro-urban-kit/8314d4db22-1738147509/kenney_retro-urban-kit.zip',
    dir: 'Models/GLB format/',
    out: 'retro',
    files: ['detail-bench.glb', 'Textures/metal.png', 'Textures/planks.png'],
  },
  {
    name: 'Food Kit',
    page: 'https://kenney.nl/assets/food-kit',
    url: 'https://kenney.nl/media/pages/assets/food-kit/83086fa91c-1719418518/kenney_food-kit.zip',
    dir: 'Models/GLB format/',
    out: 'food',
    files: [
      'bowl-cereal.glb', 'cup-saucer.glb', 'cup-coffee.glb', 'mug.glb', 'plate.glb', 'croissant.glb', 'bread.glb',
      'egg-cup.glb', 'carton.glb', 'honey.glb', 'peanut-butter.glb', 'utensil-knife.glb', 'utensil-spoon.glb',
      'utensil-fork.glb', 'cutting-board.glb', 'pancakes.glb', 'banana.glb', 'apple.glb', 'orange.glb',
      'shaker-salt.glb', 'donut-sprinkles.glb', 'muffin.glb', 'glass.glb', 'strawberry.glb', 'waffle.glb',
      'Textures/colormap.png',
    ],
  },
  {
    name: 'Blaster Kit',
    page: 'https://kenney.nl/assets/blaster-kit',
    url: 'https://kenney.nl/media/pages/assets/blaster-kit/261d80a716-1753959510/kenney_blaster-kit_2.1.zip',
    dir: 'Models/GLB format/',
    out: 'blaster',
    files: [
      'blaster-a.glb', 'blaster-d.glb', 'blaster-h.glb', 'blaster-l.glb', 'bullet-foam.glb', 'bullet-foam-thick.glb',
      'grenade-a.glb', 'grenade-b.glb', 'crate-small.glb',
      'Textures/colormap.png',
    ],
  },
];

const AMBIENTCG = [
  ['Asphalt031', 'asphalt'],
  ['Grass004', 'grass'],
  ['Rock064', 'rock'],
  ['Snow010A', 'snow'],
  ['Ground080', 'sand'],
  ['Gravel043', 'gravel'],
  ['Concrete034', 'concrete'],
  ['Ground106', 'dirt'],
  ['Ground037', 'forestfloor'],
  ['Ground071', 'mud'],
  ['Ground093C', 'dune'],
  ['Rock029', 'redrock'],
  ['Ground097', 'desertdirt'],
  ['Wood049', 'wood'],
];

async function download(url) {
  process.stdout.write(`  ↓ ${url}\n`);
  const res = await fetch(url, { headers: { 'user-agent': 'spidi-race-asset-fetcher' } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return new Uint8Array(await res.arrayBuffer());
}

function write(rel, data) {
  const p = join(OUT, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, data);
}

rmSync(OUT, { recursive: true, force: true });
const credits = [
  '# Asset-Credits',
  '',
  'Alle Grafiken in diesem Ordner stehen unter **CC0 1.0 (Public Domain)** – https://creativecommons.org/publicdomain/zero/1.0/',
  'Sie wurden mit `npm run assets` (scripts/fetch-assets.mjs) heruntergeladen. Danke an die Urheber!',
  '',
];

for (const kit of KENNEY) {
  console.log(`Kenney ${kit.name}`);
  const zip = unzipSync(await download(kit.url));
  for (const f of kit.files) {
    const data = zip[kit.dir + f];
    if (!data) throw new Error(`${f} fehlt in ${kit.name}`);
    write(`${kit.out}/${f}`, data);
  }
  credits.push(`- **${kit.name}** von Kenney (www.kenney.nl), CC0 – ${kit.page} → \`${kit.out}/\``);
}

console.log('ambientCG');
for (const [id, name] of AMBIENTCG) {
  const zip = unzipSync(await download(`https://ambientcg.com/get?file=${id}_1K-JPG.zip`));
  const color = zip[`${id}_1K-JPG_Color.jpg`];
  if (!color) throw new Error(`Color-Map fehlt in ${id}`);
  write(`textures/${name}.jpg`, color);
  credits.push(`- **${id}** von ambientCG (ambientcg.com), CC0 – https://ambientcg.com/view?id=${id} → \`textures/${name}.jpg\``);
}

write('CREDITS.md', credits.join('\n') + '\n');
console.log(`Fertig: ${OUT}`);
