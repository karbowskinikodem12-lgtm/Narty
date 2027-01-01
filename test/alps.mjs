// Mapa wysokości Alp dla testów w Node: te same liczby co assets/alps_h.webp (1/8 m), bez potrzeby dekodowania obrazu.
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
export function demo() { const b = gunzipSync(readFileSync(new URL('./alps.bin.gz', import.meta.url))), d = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = 768, h = new Float32Array(n * n); for (let y = 0; y < n; y++) { let s = 0; for (let x = 0; x < n; x++) { s += d[y * n + x]; h[y * n + x] = 300 + s / 8; } } return { h, n, res: 53.1072 }; }
