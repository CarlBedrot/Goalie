// Bundles the Vite build into one self-contained HTML file (CSS and JS inlined, no service worker),
// for hosts that serve a single page, such as a claude.ai artifact.
// Run after `vite build`: node scripts/build-single.mjs [out-file]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const out = process.argv[2] ?? 'dist-single/goalie.html';
const html = readFileSync('dist/index.html', 'utf8');
const asset = (re) => {
  const m = html.match(re);
  if (!m) throw new Error(`not found in dist/index.html: ${re}`);
  return readFileSync(`dist/${m[1].replace(/^\.\//, '')}`, 'utf8');
};
const css = asset(/<link rel="stylesheet"[^>]*href="([^"]+)"/);
// Escape non-ASCII as \uXXXX (valid in strings, regexes and identifiers) so the page works even if served without a charset.
const ascii = (s) => s.replace(/[^\x00-\x7f]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const js = ascii(asset(/<script type="module"[^>]*src="([^"]+)"/)).replace(/<\/script/gi, '<\\/script');

const page = `<meta charset="utf-8">
<title>Goalie Pixel Pet</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<style>${css}</style>
<canvas id="game" aria-label="Goalie, spelv&auml;rlden"></canvas>
<div id="safe" aria-hidden="true"></div>
<div id="menu" hidden></div>
<script type="module">${js}</script>
`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page);
console.log(`wrote ${out} (${(page.length / 1024).toFixed(1)} kB)`);
