import { networkInterfaces } from 'node:os';
import { join, resolve } from 'node:path';
import { DEFAULT_PORT, EXTRAS, hubFacts } from '@spidi/shared';
import { version } from '../package.json';
import { createApp } from './app';
import { hubConfig, lanOnly } from './hub';
import { updateOptions } from './kit/updateServer';
import { SpidiLink } from './spidiLink';

const PORT = Number(process.env.PORT) || DEFAULT_PORT;
const dataDir = resolve(process.env.DATA_DIR ?? join(process.cwd(), 'data'));
const { server, leaderboard, profiles, connect } = createApp({
  staticDir: resolve(process.env.STATIC_DIR ?? join(process.cwd(), 'client/dist')),
  dataDir,
  update: updateOptions(process.env),
  lanOnly: lanOnly(process.env),
});

// Spidi Hub: here only, so the Windows app (which starts createApp itself) never gets it
const hub = hubConfig(process.env);
if (hub) {
  const link = new SpidiLink({
    ...hub, game: 'race', version, file: join(dataDir, 'spidi-link.json'),
    items: Object.fromEntries(Object.entries(EXTRAS).map(([id, x]) => [id, x.slot])),
    profiles: () => profiles.state().profiles.map((p) => ({ id: p.id, name: p.name, facts: hubFacts(p.log) })),
  });
  connect(link);
  link.start();
} else if (process.env.SPIDI_HUB_URL && !lanOnly(process.env)) console.log('  Spidi Hub: aus, denn mit LAN_ONLY=off spricht das Spiel nicht mit dem Hub');

// pending leaderboard changes must not get lost when the container stops
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => {
    leaderboard.flushSync();
    process.exit(0);
  });
}

server.listen(PORT, () => {
  console.log(`Spidi Race Server läuft auf Port ${PORT}`);
  if (!lanOnly(process.env)) console.log('  Achtung: LAN_ONLY=off, auch Besucher aus dem Internet werden bedient');
  if (process.env.IN_DOCKER) {
    console.log('  im LAN: http://<IP-dieses-Rechners>:<veröffentlichter Port>');
    return;
  }
  for (const list of Object.values(networkInterfaces()))
    for (const i of list ?? []) if (i.family === 'IPv4' && !i.internal) console.log(`  im LAN: http://${i.address}:${PORT}`);
});
