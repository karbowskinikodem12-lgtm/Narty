// Liczy mapy masywu z rzeźby (src/relief.js): normalne i cień (massif_n), las i trasy (massif_c) oraz obraz mapy do menu (massif_map).
// Użycie: node --import ./test/loader.mjs tools/massif-bake.mjs <katalog na surowe dane>, potem python3 tools/massif-bake.py <ten katalog>
import { writeFileSync } from 'node:fs';
import { Relief, toX, toZ, CELL } from '../src/relief.js';
import { demo as dem } from '../test/alps.mjs';
const MAP = [380, 188, 328, 408], W = 1536, H = 1920, out = process.argv[2], R = new Relief(dem()), o = { full: true }, h = new Float32Array(W * H), F = new Float32Array(W * H), G = new Float32Array(W * H), sx = (MAP[2] * CELL) / W, sz = (MAP[3] * CELL) / H;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = toX(MAP[0] + ((x + 0.5) / W) * MAP[2]), Z = toZ(MAP[1] + ((y + 0.5) / H) * MAP[3]), i = y * W + x; let s = 0, f = 0, g = 0; for (const [a, b] of [[-0.25, -0.25], [0.25, 0.25]]) { R.at(X + a * sx, Z + b * sz, o); s += o.h; f += o.f; g += o.groom; } h[i] = s / 2; F[i] = f / 2; G[i] = g / 2; }
for (const [n, a] of [['h', h], ['f', F], ['g', G]]) writeFileSync(`${out}/${n}.f32`, Buffer.from(a.buffer));
writeFileSync(`${out}/meta.json`, JSON.stringify({ W, H, sx, sz }));
