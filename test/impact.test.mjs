// Uderzenia w kamienie, drzewa i słupy: przy prędkości kończą się upadkiem, a narciarz nie odskakuje od nich jak od trampoliny.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slope, ride, DEG } from './lab.mjs';
import { RAMP } from '../src/props.js';

const TAN = Math.tan(20 / DEG), THINGS = { głaz: [1.2, 1.6], 'niski kamień': [0.9, 0.5], kamyk: [0.5, 0.3], drzewo: [0.32, 9], skała: [3.5, 5] };
/** Przejazd przez przeszkodę: `k` to miejsce trafienia (0 środek, 1 sam brzeg), `v` prędkość. */
function hit(name, v, k, { dz = -24, dy = 0, T = 3.2 } = {}) {
  const [r, H] = THINGS[name], w = slope(20), o = { x: k * (r + 0.25), z: dz, r, top: dz * TAN + H, tree: name === 'drzewo', msg: name }; w.near = () => [o]; let up = 0, back = 0, low = 1e9;
  const res = ride(w, { v, T, assist: 0.67, setup: (P) => { P.place(0, 0, 0, v); if (dy) { const B = P.rider.B; for (const b of B.b) { const t = b.translation(); b.setTranslation({ x: t.x, y: t.y + dy, z: t.z }, true); } B.read(); B.keep(); } }, each: (t, P) => { const c = P.rider.B.com; if (P.crashed) { up = Math.max(up, c.y - c.z * TAN - 0.9); low = Math.min(low, c.z); back = Math.max(back, c.z - low); } } });
  return { ...res, up, back, o };
}
test('przy jeździe ponad 45 km/h każde trafienie w przeszkodę kończy się upadkiem', () => {
  for (const name of Object.keys(THINGS)) for (const v of [13, 22, 32]) for (const k of [0, 0.5, 0.8]) { const r = hit(name, v, k); assert.ok(r.falls.length, `${name}, ${v} m/s, miejsce ${k}: brak upadku`); assert.equal(r.falls[0], name); }
});
test('po uderzeniu ciało nie odbija się ani w górę, ani do tyłu', () => {
  for (const name of Object.keys(THINGS)) for (const v of [13, 22, 32]) for (const k of [0, 0.5, 0.8]) { const r = hit(name, v, k); assert.ok(r.up < 1.0, `${name}, ${v} m/s, ${k}: wyrzut ${r.up.toFixed(2)} m`); assert.ok(r.back < 1.2, `${name}, ${v} m/s, ${k}: odrzut ${r.back.toFixed(1)} m`); }
});
test('o kamyk narciarz się potyka i sunie dalej, a na skale się zatrzymuje', () => { const far = (n) => { const r = hit(n, 22, 0); return r.o.z - r.P.pos.z; }; assert.ok(far('kamyk') > 15, `kamyk: ${far('kamyk').toFixed(1)} m`); assert.ok(far('skała') < 1, `skała: ${far('skała').toFixed(1)} m`); });
test('przejazd obok przeszkody i skok nad niskim kamieniem niczego nie wywraca', () => {
  for (const name of Object.keys(THINGS)) for (const v of [13, 32]) { const r = hit(name, v, 1.25); assert.deepEqual(r.falls, [], `${name}, ${v} m/s`); }
  const r = hit('kamyk', 18, 0, { dz: -7, dy: 1.7, T: 1.1 }); assert.deepEqual(r.falls, []);
});
test('lekkie otarcie przy bardzo małej prędkości da się ustać', () => { const r = hit('drzewo', 2, 0.9, { dz: -2.2, T: 1.4 }); assert.deepEqual(r.falls, []); });
test('po upadku przy skale narciarz wstaje i stojąc obok niej, nie przewraca się drugi raz', () => { for (const n of ['skała', 'głaz', 'drzewo']) { const r = hit(n, 14, 0.3, { T: 14 }); assert.equal(r.falls.length, 1, `${n}: upadków ${r.falls.length}`); assert.ok(!r.P.crashed && !r.P.rider.rise, `${n}: nie wstał`); } });
test('wjazd z boku w skocznię, boks albo poręcz to upadek, a najazd na wprost jest czysty', () => {
  for (const k of ['small', 'med', 'box', 'rail']) for (const v of [13, 20]) { const q = RAMP[k], side = (yaw, x0) => ride(slope(14, { ramp: k, at: 60 }), { v, T: 2.4, assist: 0.67, setup: (P) => P.place(x0, yaw ? -(60 + q.L * 0.75 - (x0 - q.W / 2) / Math.tan(yaw)) : -50, yaw, v) }).falls; assert.ok(side(0.9, q.W / 2 + 5).length, `${k}, ${v} m/s z boku: brak upadku`); assert.deepEqual(side(0, 0), [], `${k}, ${v} m/s na wprost`); }
});
