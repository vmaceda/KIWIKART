import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** The build label, read from src/core/build.ts so the service worker cache follows it. */
const BUILD = /BUILD = '([^']+)'/.exec(readFileSync('src/core/build.ts', 'utf8'))![1];

/** Every taunt clip under public/audio/taunts, as site-relative paths. */
function tauntFiles(): string[] {
  const root = 'public/audio/taunts';
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      readdirSync(`${root}/${d.name}`)
        .filter((f) => f.endsWith('.mp3'))
        .map((f) => `audio/taunts/${d.name}/${f}`),
    );
}

/**
 * Emits sw.js into the build with a precache list of every emitted file, so the game plays offline
 * after the first visit. The cache name carries the build label: a new build replaces the old cache.
 */
function serviceWorker(): Plugin {
  return {
    name: 'kk-service-worker',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const assets = [
        './',
        'manifest.webmanifest',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-maskable-512.png',
        'audio/Openning.mp3',
        'audio/Podium_Drift.mp3',
        'audio/Race_Track_1.mp3',
        'audio/Race_Track_2.mp3',
        'audio/Beach_Groove.mp3',
        'audio/Grand_Prix_Funk.mp3',
        'audio/Volcanic_Knockout.mp3',
        'audio/Alpine_Chime.mp3',
        ...tauntFiles(),
        ...files,
      ];
      const src = readFileSync('src/sw-template.js', 'utf8')
        .replace('__VERSION__', `kiwi-kart-build-${BUILD}`)
        .replace('__ASSETS__', JSON.stringify(assets));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

// Relative base so the build can be hosted under any sub-path (GitHub Pages etc).
export default defineConfig({
  base: './',
  worker: { format: 'es' },
  plugins: [serviceWorker()],
  build: { target: 'es2022', sourcemap: true, chunkSizeWarningLimit: 1200 },
  server: { host: true },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/property/**/*.test.ts', 'tests/sim/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120000,
  },
} as never);
