// Mapy wysokości gór dla testów w Node: te same liczby co assets/*_h.webp (1/4 m), bez potrzeby dekodowania obrazu.
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
const AREA = { massif: ['./alps.bin.gz', 1872, 960], oberland: ['./oberland.bin.gz', 800, 608] };
export function demo(id = 'massif') { const [f, w, n] = AREA[id], b = gunzipSync(readFileSync(new URL(f, import.meta.url))), k = w * n, h = new Float32Array(k); for (let y = 0; y < n; y++) { let s = 0; for (let x = 0; x < w; x++) { const i = y * w + x; s = (s + b[i] + b[k + i] * 256) & 65535; h[i] = s / 4; } } return { h, w, n }; }
