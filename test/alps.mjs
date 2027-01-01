// Mapa wysokości gór dla testów w Node: te same liczby co assets/alps_h.webp (1/4 m), bez potrzeby dekodowania obrazu.
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
export function demo() { const b = gunzipSync(readFileSync(new URL('./alps.bin.gz', import.meta.url))), w = 1872, n = 960, k = w * n, h = new Float32Array(k); for (let y = 0; y < n; y++) { let s = 0; for (let x = 0; x < w; x++) { const i = y * w + x; s = (s + b[i] + b[k + i] * 256) & 65535; h[i] = s / 4; } } return { h, w, n }; }
