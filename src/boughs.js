// Gałęzie drzew malowane w pamięci: jeden atlas z pięcioma polami (świerk, świerk pod czapą śniegu, limba, gałązka bez igieł, kora).
import * as THREE from 'three';
import { rng, lerp } from './util.js';

export const CELLS = 5, CELL = { spruce: 0, snowy: 1, pine: 2, twig: 3, bark: 4 };
const S = 512, TAU = Math.PI * 2;

/** Układ gałęzi: pęd główny od dołu (nasada) do góry (czubek) i boczne gałązki. Zwraca odcinki [x0, y0, x1, y1, grubość]. */
function shoots(r, { n = 15, spread = 0.43, ang = 0.95, sub = 5, tip = 0.05 }) {
  const L = [[256, 508, 256 + r.range(-6, 6), 18, 5]];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const t = (i + 0.35 + r() * 0.5) / n, y = lerp(494, 40, t), w = S * spread * (Math.sin(Math.min(1, t * 1.5 + 0.22) * 1.571) * Math.pow(1 - t, 0.72) + tip) * r.range(0.82, 1.1), a = ang * r.range(0.82, 1.15), x1 = 256 + s * w, y1 = y - w * Math.tan(1.571 - a) * 0.62; L.push([256, y, x1, y1, 3]);
    for (let k = 0; k < sub; k++) { const u = (k + 0.6) / sub, e = r.sign(), X = lerp(256, x1, u), Y = lerp(y, y1, u), l = w * 0.34 * (1 - u * 0.55) * r.range(0.7, 1.15), b = Math.atan2(y1 - y, x1 - 256) + e * r.range(0.5, 0.95); L.push([X, Y, X + Math.cos(b) * l, Y + Math.sin(b) * l, 2]); }
  }
  return L;
}
/** Igły wzdłuż pędów: ciemna masa pod spodem, jaśniejsze igły na wierzchu. */
function needles(g, r, L, { len = 13, step = 2.6, dark, light, mass = 9 }) {
  g.lineCap = 'round'; for (const [x0, y0, x1, y1, w] of L) { g.strokeStyle = dark; g.lineWidth = mass * (w > 4 ? 1.5 : 1); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  g.lineWidth = 1.7; for (const [x0, y0, x1, y1] of L) { const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); for (let q = 0; q < l + 2; q += step) { const t = Math.min(1, q / l), x = lerp(x0, x1, t), y = lerp(y0, y1, t); for (const s of [-1, 1]) { const b = a + s * r.range(0.45, 1.05), m = len * r.range(0.65, 1.15) * (1 - 0.35 * t); g.strokeStyle = light[(r() * light.length) | 0]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * m, y + Math.sin(b) * m); g.stroke(); } } }
}
/** Śnieg leży wzdłuż gałązek miękkimi wałkami: chłodny brzeg, biały środek. */
function snow(g, r, L, k, w0) {
  const P = []; for (const [x0, y0, x1, y1, w] of L) { if (r() > k) continue; const a = r() * 0.25, b = 0.62 + r() * 0.36, n = 6, l = []; for (let i = 0; i <= n; i++) { const t = lerp(a, b, i / n); l.push([lerp(x0, x1, t) + r.range(-1.5, 1.5), lerp(y0, y1, t) + r.range(-1.5, 1.5), (w > 4 ? 1.5 : 1) * w0 * Math.sin(lerp(0.35, 2.85, i / n)) * r.range(0.75, 1.2)]); } P.push(l); }
  for (const [c, m, dx, dy] of [['#8fa3ba', 1.14, 1.2, 2.2], ['#cfdbe8', 1, 0, 0.6], ['#f4f8fc', 0.72, -0.7, -1]]) { g.fillStyle = c; g.beginPath(); for (const l of P) for (let i = 0; i < l.length - 1; i++) for (let q = 0; q < 3; q++) { const t = q / 3, R = Math.max(0.5, lerp(l[i][2], l[i + 1][2], t) * m), x = lerp(l[i][0], l[i + 1][0], t) + dx, y = lerp(l[i][1], l[i + 1][1], t) + dy; g.moveTo(x + R, y); g.arc(x, y, R, 0, TAU); } g.fill(); }
}
const PAINT = [
  (g, r) => { const L = shoots(r, {}); needles(g, r, L, { dark: '#18251a', light: ['#2f4630', '#3b5637', '#274030', '#4a6540', '#35503a'] }); snow(g, r, L, 0.42, 5.2); },
  (g, r) => { const L = shoots(r, { n: 14, spread: 0.45, ang: 1.05 }); needles(g, r, L, { dark: '#17241b', light: ['#2c4230', '#375138', '#253c2f', '#415b3e'] }); snow(g, r, L, 0.86, 8.2); },
  (g, r) => { // limba: pęki długich igieł na końcach pędów
    const L = shoots(r, { n: 8, spread: 0.40, ang: 0.8, sub: 3, tip: 0.1 }); g.lineCap = 'round'; for (const [x0, y0, x1, y1, w] of L) { g.strokeStyle = '#3b2f26'; g.lineWidth = w + 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    const tuft = (x, y, a, R) => { for (let i = 0; i < 74; i++) { const b = a + (r() - 0.5) * 3.6, l = R * r.range(0.55, 1); g.strokeStyle = ['#223a2c', '#2f4c36', '#3d5f41', '#55764d', '#1a2c23'][(r() * 5) | 0]; g.lineWidth = 2.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(b) * l * 0.5, y + Math.sin(b) * l * 0.5, x + Math.cos(b + 0.12) * l, y + Math.sin(b + 0.12) * l); g.stroke(); } };
    const E = []; for (const [x0, y0, x1, y1] of L) { const a = Math.atan2(y1 - y0, x1 - x0); for (const t of [0.5, 0.78, 1]) { const x = lerp(x0, x1, t), y = lerp(y0, y1, t); tuft(x, y, a, 42); E.push([x, y, x + Math.cos(a) * 15, y + Math.sin(a) * 15, 2]); } } snow(g, r, E, 0.55, 10); },
  (g, r) => { // modrzew zimą: złotobrązowe gałązki z brodawkami krótkopędów
    const L = shoots(r, { n: 13, spread: 0.45, ang: 0.9, sub: 6, tip: 0.07 }); g.lineCap = 'round'; for (const [x0, y0, x1, y1, w] of L) { g.strokeStyle = w > 4 ? '#453b33' : r() < 0.5 ? '#5d5044' : '#6e5d4c'; g.lineWidth = w > 4 ? 10 : w + 3.4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); const l = Math.hypot(x1 - x0, y1 - y0); g.fillStyle = '#7c6850'; for (let q = 8; q < l; q += 9) { const t = q / l; g.beginPath(); g.arc(lerp(x0, x1, t) + r.range(-3, 3), lerp(y0, y1, t) + r.range(-3, 3), 3.1, 0, TAU); g.fill(); } } snow(g, r, L, 0.55, 4.6); },
  (g, r) => { // kora: pionowe spękania z nawianym śniegiem
    g.fillStyle = '#54483f'; g.fillRect(0, 0, S, S); for (let i = 0; i < 900; i++) { const x = r() * S, y = r() * S, l = r.range(16, 90); g.strokeStyle = ['#33291f', '#6d5f52', '#433830', '#7f7264', '#2a221c'][(r() * 5) | 0]; g.lineWidth = r.range(2, 8); g.globalAlpha = 0.55; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + r.range(-8, 8), y + l / 2, x + r.range(-5, 5), y + l); g.stroke(); } g.globalAlpha = 0.9; g.fillStyle = '#e9eff6'; for (let i = 0; i < 22; i++) { const x = r() * 90, y = r() * S; g.beginPath(); g.ellipse(x, y, r.range(6, 22), r.range(14, 60), 0, 0, TAU); g.fill(); } g.globalAlpha = 1; },
];
let atlas = null;
export function boughAtlas() {
  if (atlas) return atlas; const c = document.createElement('canvas'), D = new Uint8Array(S * CELLS * S * 4); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
  PAINT.forEach((f, k) => { // pod przezroczystymi miejscami zostaje średni kolor, żeby brzegi igieł nie miały ciemnej obwódki
    g.clearRect(0, 0, S, S); f(g, rng(77 + k * 31)); const d = g.getImageData(0, 0, S, S).data; let R = 0, G = 0, B = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; } R /= n; G /= n; B /= n;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, o = (y * S * CELLS + k * S + x) * 4, a = d[i + 3] / 255; D[o] = lerp(R, d[i], a); D[o + 1] = lerp(G, d[i + 1], a); D[o + 2] = lerp(B, d[i + 2], a); D[o + 3] = k === CELL.bark ? 255 : d[i + 3]; }
  });
  atlas = new THREE.DataTexture(D, S * CELLS, S, THREE.RGBAFormat); atlas.colorSpace = THREE.SRGBColorSpace; atlas.magFilter = THREE.LinearFilter; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.generateMipmaps = true; atlas.anisotropy = 8; atlas.needsUpdate = true; return atlas;
}
