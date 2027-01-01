// Liczy mapy gór z rzeźby (src/relief.js) dla każdego regionu: normalne i cień (*_n), las i trasy (*_c) oraz obraz mapy do menu (*_map), a także miejsca startu (src/massif-spots.js).
// Użycie: node --import ./test/loader.mjs tools/massif-bake.mjs <katalog na surowe dane> massif|oberland, potem python3 tools/massif-bake.py <ten katalog> <region>. Same miejsca startu w obu regionach: zamiast regionu podaj `spots`, a same miniatury torów: `tracks`.
import { writeFileSync, readFileSync } from 'node:fs';
import { fork } from 'node:child_process';
import { toX, toZ, CELL } from '../src/relief.js';
import { AREA, AREAS, useArea } from '../src/massif-data.js';
import { assets } from '../src/assets.js';
import { startSpots, relief } from '../src/massif.js';
import { demo as dem } from '../test/alps.mjs';
const [out, id, part] = process.argv.slice(2), N = 4, job = (...a) => new Promise((ok, no) => fork(process.argv[1], [out, ...a]).on('exit', (c) => (c ? no(new Error(a.join(' '))) : ok())));
const size = () => ({ W: Math.round((AREA.w * 4096) / 1872 / 2) * 2, H: Math.round((AREA.h * 2100) / 960 / 2) * 2 });
if (id === 'spots') {
  if (!part) {
    const A = Object.keys(AREAS); await Promise.all(A.map((a) => job('spots', a))); const L = A.map((a) => `  ${a}: {\n${JSON.parse(readFileSync(`${out}/spots_${a}.json`)).map(([k, u, v, y]) => `    ${JSON.stringify(k)}: [${u}, ${v}, ${y}],`).join('\n')}\n  },`);
    writeFileSync(new URL('../src/massif-spots.js', import.meta.url), `// Miejsca startu policzone z rzeźby przez tools/massif-bake.mjs: [u, v, kurs]. Nie zmieniaj ręcznie.\nexport const SPOT_AT = {\n${L.join('\n')}\n};\n`);
  } else { assets.dem[part] = dem(part); const L = startSpots(relief(part), true); writeFileSync(`${out}/spots_${part}.json`, JSON.stringify(L.map((s) => [`${s.kind}:${s.id}`, +s.u.toFixed(4), +s.v.toFixed(4), +s.yaw.toFixed(3)]))); console.log(part, 'miejsca startu:', L.length); }
} else if (id === 'tracks') { // długość, spadek i miniatury torów zawodów
  const { TRACKS, SECRET_TRACKS } = await import('../src/tracks.js'), { trackLen } = await import('../src/track.js'), { wayStart } = await import('../src/massif.js'), L = [];
  for (const a of Object.keys(AREAS)) { assets.dem[a] = dem(a); const R = relief(a); for (const t of [...TRACKS, ...SECRET_TRACKS]) if (t.area === a) {
    const w = R.ways.find((q) => q.id === t.way), from = w.kind === 'park' ? 3 : wayStart(w), len = trackLen(w, from, 'race', t.to), n = 48, X = [], Y = [], H = []; for (let i = 0; i <= n; i++) { const p = w.at(from + (len * i) / n); X.push(-p.x); Y.push(-p.z); H.push(w.y(from + (len * i) / n)); }
    const x0 = Math.min(...X), y0 = Math.min(...Y), k = Math.min(88 / (Math.max(...X) - x0 || 1), 106 / (Math.max(...Y) - y0 || 1)), ox = 60 - ((Math.max(...X) - x0) * k) / 2, oy = 65 - ((Math.max(...Y) - y0) * k) / 2, f = (v) => v.toFixed(1); L.push(`  ${t.way}: { len: ${len}, drop: ${Math.round(H[0] - H[n])}, P: '${X.map((v, i) => `${f(ox + (v - x0) * k)},${f(oy + (Y[i] - y0) * k)}`).join(' ')}', E: '${H.map((v, i) => `${f(126 + (i / n) * 106)},${f(26 + ((H[0] - v) / (H[0] - H[n])) * 74)}`).join(' ')}' },`); } }
  writeFileSync(new URL('../src/track-maps.js', import.meta.url), `// Długość, spadek i miniatury torów zawodów, policzone przez tools/massif-bake.mjs (tracks). Nie zmieniaj ręcznie.\nexport const TRACK_MAPS = {\n${L.join('\n')}\n};\n`); console.log('tory:', L.length);
} else if (!part) {
  useArea(id); const { W, H } = size(); await Promise.all(Array.from({ length: N }, (_, k) => job(id, String(k)))); for (const n of 'hfg') writeFileSync(`${out}/${n}.f32`, Buffer.concat(Array.from({ length: N }, (_, k) => readFileSync(`${out}/${n}${k}.f32`))));
  writeFileSync(`${out}/meta.json`, JSON.stringify({ W, H, sx: (AREA.w * CELL) / W, sz: (AREA.h * CELL) / H, sea: AREA.sea, vs: AREA.vs }));
} else {
  assets.dem[id] = dem(id); const R = relief(id), { W, H } = size(), sx = (AREA.w * CELL) / W, sz = (AREA.h * CELL) / H, o = { full: true }, y0 = Math.floor((H * part) / N), n = Math.floor((H * (+part + 1)) / N) - y0, h = new Float32Array(W * n), F = new Float32Array(W * n), G = new Float32Array(W * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < W; x++) { const X = toX(((x + 0.5) / W) * AREA.w), Z = toZ(((y0 + y + 0.5) / H) * AREA.h), i = y * W + x; let s = 0, f = 0, g = 0; for (const [a, b] of [[-0.25, -0.25], [0.25, 0.25]]) { R.at(X + a * sx, Z + b * sz, o); s += o.h; f += o.f; g += o.groom; } h[i] = s / 2; F[i] = f / 2; G[i] = g / 2; }
  for (const [n, a] of [['h', h], ['f', F], ['g', G]]) writeFileSync(`${out}/${n}${part}.f32`, Buffer.from(a.buffer));
}
