// Kamera przy dużej prędkości: nie przenosi na obraz nierówności śniegu, a na równym stoku, garbach i w locie nie zostaje w tyle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slope, ride, DEG } from './lab.mjs';
import { Game } from '../src/game.js';

/** Jazda po stoku z falami; zwraca odchyłkę (cm) narciarza i punktu kamery od równej linii stoku. */
function run(deg, opt, v, T = 4) {
  const w = slope(deg, opt), s = Math.tan(deg / DEG), g = { world: { terrain: { height: (x, z) => w.ground(x, z, {}).h } }, cam: {} }, a = [], b = []; let n = 0;
  ride(w, { v, T, assist: 0.67, each: (t, P) => { g.player = P; const A = Game.prototype.anchor.call(g, 1 / 60, n++ === 0, Math.hypot(P.vel.x, P.vel.z)); if (t > 1) { a.push((P.pos.y - P.pos.z * s) * 100); b.push((A.y - P.pos.z * s) * 100); } } });
// tylko drgania: odchyłka od średniej z pół sekundy
  const rms = (L) => { let e = 0, n = 0; for (let i = 15; i < L.length - 15; i++) { let m = 0; for (let j = -15; j <= 15; j++) m += L[i + j] / 31; e += (L[i] - m) ** 2; n++; } return Math.sqrt(e / n); }; return { rider: rms(a), cam: rms(b), gap: Math.max(...a.map((q, i) => Math.abs(q - b[i]))) };
}
test('kamera: fale śniegu przy 90–130 km/h prawie znikają z obrazu', () => { for (const [wave, bump] of [[6, 0.03], [9, 0.05], [13, 0.08]]) for (const v of [25, 35]) { const r = run(24, { bump, wave }, v); assert.ok(r.cam < r.rider * 0.4, `fala ${wave} m, ${v} m/s: narciarz ${r.rider.toFixed(1)} cm, kamera ${r.cam.toFixed(1)} cm`); } });
test('kamera: na równym stoku trzyma się dokładnie narciarza', () => { const r = run(24, {}, 30); assert.ok(r.gap < 0.5, `${r.gap.toFixed(2)} cm`); });
