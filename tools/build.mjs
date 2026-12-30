// Składa grę w jeden plik HTML, który działa po dwukrotnym kliknięciu.
// Użycie: npm install && npm run build
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const r = await build({ entryPoints: [join(root, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, alias: { three: join(root, 'vendor/three.module.js') }, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let css = await readFile(join(root, 'style.css'), 'utf8');
for (const [u, f] of [...css.matchAll(/url\((fonts\/[^)]+)\)/g)]) css = css.replace(u, `url(data:font/woff2;base64,${(await readFile(join(root, f))).toString('base64')})`);
let html = await readFile(join(root, 'index.html'), 'utf8');
html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace(/<script type="importmap">.*?<\/script>\n/s, '').replace('<script type="module" src="src/main.js"></script>', () => `<!-- three.js: licencja MIT; Barlow Condensed: licencja OFL -->\n<script>${js}</script>`);
await mkdir(join(root, 'dist'), { recursive: true }); await writeFile(join(root, 'dist/extreme-ski-resort.html'), html);
console.log(`dist/extreme-ski-resort.html: ${(html.length / 1024).toFixed(0)} KB`);
