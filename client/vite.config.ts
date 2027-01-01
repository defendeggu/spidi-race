import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version), __SPIDI_LINK__: JSON.stringify(process.env.SPIDI_LINK === '1') },
  server: {
    port: 5173,
    proxy: {
      '/ws': { target: 'ws://localhost:8090', ws: true },
      '/api': { target: 'http://localhost:8090' },
    },
  },
  build: { outDir: 'dist', chunkSizeWarningLimit: 1500 },
});
