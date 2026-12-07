import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

// Every build gets an id. It is baked into the app and also written to dist/version.json, so an installed app
// can compare the two and offer to update when a newer build has been published.
const sha = (() => {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return 'dev';
  }
})();
const BUILD = { id: `${sha}-${Date.now().toString(36)}`, sha, time: new Date().toISOString() };

// Relative base so the build works on any host or sub-path (Vercel, GitHub Pages, ...).
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [
    {
      name: 'version-json',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(BUILD) });
      },
    },
  ],
});
