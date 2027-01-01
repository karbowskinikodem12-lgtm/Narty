// Liczy mapy gór z rzeźby (src/relief.js): normalne i cień (massif_n), las i trasy (massif_c) oraz obraz mapy do menu (massif_map), a także miejsca startu (src/massif-spots.js).
// Użycie: node --import ./test/loader.mjs tools/massif-bake.mjs <katalog na surowe dane>, potem python3 tools/massif-bake.py <ten katalog>. Same miejsca startu: dopisz `spots`.
import { writeFileSync, readFileSync } from 'node:fs';
import { fork } from 'node:child_process';
import { Relief, toX, toZ, CELL } from '../src/relief.js';
import { AREA } from '../src/massif-data.js';
import { demo as dem } from '../test/alps.mjs';
const MAP = [0, 0, 1872, 960], W = 4096, H = 2100, N = 4, sx = (MAP[2] * CELL) / W, sz = (MAP[3] * CELL) / H, [out, part] = process.argv.slice(2), job = (k) => new Promise((ok, no) => fork(process.argv[1], [out, k]).on('exit', (c) => (c ? no(new Error(`część ${k}`)) : ok())));
if (!part) {
  await Promise.all(Array.from({ length: N }, (_, k) => job(String(k)))); for (const n of 'hfg') writeFileSync(`${out}/${n}.f32`, Buffer.concat(Array.from({ length: N }, (_, k) => readFileSync(`${out}/${n}${k}.f32`))));
  writeFileSync(`${out}/meta.json`, JSON.stringify({ W, H, sx, sz, sea: AREA.sea, vs: AREA.vs })); await job('spots');
} else if (part === 'spots') {
  const { assets } = await import('../src/assets.js'); assets.alps = dem(); const { startSpots, relief } = await import('../src/massif.js'), L = startSpots(relief(), true);
  writeFileSync(new URL('../src/massif-spots.js', import.meta.url), `// Miejsca startu policzone z rzeźby przez tools/massif-bake.mjs: [u, v, kurs]. Nie zmieniaj ręcznie.\nexport const SPOT_AT = {\n${L.map((s) => `  ${JSON.stringify(`${s.kind}:${s.id}`)}: [${s.u.toFixed(4)}, ${s.v.toFixed(4)}, ${s.yaw.toFixed(3)}],`).join('\n')}\n};\n`); console.log('miejsca startu:', L.length);
} else {
  const R = new Relief(dem()), o = { full: true }, y0 = Math.floor((H * part) / N), n = Math.floor((H * (+part + 1)) / N) - y0, h = new Float32Array(W * n), F = new Float32Array(W * n), G = new Float32Array(W * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < W; x++) { const X = toX(MAP[0] + ((x + 0.5) / W) * MAP[2]), Z = toZ(MAP[1] + ((y0 + y + 0.5) / H) * MAP[3]), i = y * W + x; let s = 0, f = 0, g = 0; for (const [a, b] of [[-0.25, -0.25], [0.25, 0.25]]) { R.at(X + a * sx, Z + b * sz, o); s += o.h; f += o.f; g += o.groom; } h[i] = s / 2; F[i] = f / 2; G[i] = g / 2; }
  for (const [n, a] of [['h', h], ['f', F], ['g', G]]) writeFileSync(`${out}/${n}${part}.f32`, Buffer.from(a.buffer));
}
