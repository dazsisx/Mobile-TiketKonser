/**
 * Membangun bundel denah 3D untuk WebView:
 *   node scripts/venue3d/build.mjs
 * Hasil: assets/venue3d/venue3d-html.ts (string HTML berisi three.js + scene, tanpa CDN, jalan offline).
 * Jalankan ulang setiap kali utils/venue3d/scene.ts atau utils/venueMapping.ts berubah.
 */
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const result = await build({
  entryPoints: [resolve(root, 'scripts/venue3d/webview-entry.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2019',
  write: false,
  legalComments: 'none',
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>html,body,#root{margin:0;width:100%;height:100%;background:#0b1211;overflow:hidden;-webkit-tap-highlight-color:transparent}</style></head><body><div id="root"></div><script>${js}</script></body></html>`;
const out = resolve(root, 'assets/venue3d/venue3d-html.ts');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `// FILE HASIL BUILD - jangan diedit. Bangun ulang: node scripts/venue3d/build.mjs\nexport const VENUE3D_HTML: string = ${JSON.stringify(html)};\n`);
console.log(`OK ${out} (${(html.length / 1024).toFixed(0)} KB)`);
