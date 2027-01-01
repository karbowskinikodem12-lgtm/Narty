import test from 'node:test';
import assert from 'node:assert/strict';
import { slope, track, jump, ride, DEG, FRAME, V } from './lab.mjs';

const park = track('trickpark', 'trick'), turns = (t) => +(t?.match(/\d+(?=\s|$)/)?.[0] ?? 0);

test('skok: głębszy przysiad daje mocniejsze wybicie', () => {
  let last = 0; for (const c of [0.3, 0.6, 1]) { let up = 0, t0 = null; const r = ride(slope(4), { v: 10, T: 2.6, input: (t) => ({ crouch: t > 0.4 && t < 1.2 ? c : 0 }), each: (t, P) => { if (t > 1.2 && t < 1.7) up = Math.max(up, P.rider.B.cv.dot(P.rider.n)); if (t > 1.2 && t0 === null && P.rider.air) t0 = t - 1.2; } }); assert.ok(up > last + 0.3, `przysiad ${c}: ${up.toFixed(2)} m/s`); assert.ok(t0 !== null && t0 < 0.2, `oderwanie po ${t0?.toFixed(3)} s`); assert.deepEqual(r.falls, []); last = up; }
});
test('skok: bez gałek narciarz leci spokojnie i ląduje', () => { const r = jump(park, {}, 0); assert.equal(r.fall, null); assert.ok(r.air > 1.2, `lot ${r.air.toFixed(1)} s`); assert.ok(Math.abs(r.spin) < 20 && Math.abs(r.flip) < 60); });
test('rotacja: 180, 360, 540, 720, 900 i 1080 wynikają z czasu trzymania gałki', () => {
  const got = []; let last = 0; for (const hold of [0.1, 0.3, 0.5, 0.7, 0.9, 1.1, 1.4, 1.8]) { const r = jump(park, { rx: 1 }, hold); assert.equal(r.fall, null, `${hold} s: ${r.fall}`); const n = turns(r.title); assert.ok(n >= last, `${hold} s dało ${n} po ${last}`); assert.ok(Math.abs(Math.abs(r.spin) - n) < 30, `obrót ${r.spin.toFixed(0)}° nazwany ${n}`); got.push(n); last = n; }
  for (const n of [180, 360, 540, 720, 900, 1080]) assert.ok(got.includes(n), `brak ${n}: ${got}`);
});
test('rotacja: słabszy ruch gałki daje wolniejszy obrót, a w lewo i w prawo jest tak samo', () => {
  const peak = (rx) => { let w = 0; const r = jump(park, { rx }, 0.7, { each: (t, P) => { if (t < 0.7) w = Math.max(w, Math.abs(P.spinV) * DEG); } }); assert.equal(r.fall, null); return w; }, a = peak(0.4), b = peak(0.7), c = peak(1), d = peak(-1); assert.ok(a < b && b < c, [a, b, c].map((x) => x.toFixed(0)).join(' < ')); assert.ok(Math.abs(c - d) < c * 0.12, `prawo ${c.toFixed(0)}, lewo ${d.toFixed(0)}`);
});
test('backflip: szerokie okno puszczenia gałki, pojedynczy i podwójny', () => {
  for (const hold of [0.1, 0.3, 0.5]) { const r = jump(park, { ry: -1 }, hold); assert.equal(r.fall, null, `${hold} s`); assert.equal(r.trick.back, 1, r.title); assert.ok(r.roll < 90, `przewrót na bok ${r.roll.toFixed(0)}°/s`); }
  const r = jump(park, { ry: -1 }, 1.2); assert.equal(r.fall, null); assert.equal(r.trick.back, 2, r.title);
});
test('frontflip: pojedynczy i podwójny', () => {
  for (const [hold, n] of [[0.1, 1], [0.3, 1], [0.7, 2], [1.1, 2]]) { const r = jump(park, { ry: 1 }, hold); assert.equal(r.fall, null, `${hold} s`); assert.equal(r.trick.front, n, r.title); assert.ok(r.roll < 90, `przewrót na bok ${r.roll.toFixed(0)}°/s`); }
});
// Przy pojedynczej prędkości pełny obrót może akurat wypaść na śniegu, dlatego liczy się sześć prędkości
test('salto trzymane do samej ziemi kończy się upadkiem, a nie cudem', () => { const R = [15, 16, 17, 18, 19, 20].map((v) => { const r = jump(park, { ry: -1 }, 9, { v }); return r.fall ? 'upadek' : r.title; }); assert.ok(R.filter((x) => x === 'upadek').length >= 4, R.join(', ')); });
test('kombinacja: salto razem z obrotem', () => { const r = jump(park, { ry: -1, rx: 1 }, 1); assert.equal(r.fall, null); assert.ok(r.trick.back >= 1 && r.trick.deg >= 180, r.title); });
test('graby: chwyt zależy od ręki i ustawienia nóg', () => {
  const G = { indy: { grabR: 1 }, safety: { grabL: 1 }, mute: { grabR: 1, lx: -1 }, japan: { grabR: 1, lx: -1, ly: -1 }, tail: { grabR: 1, ly: -1 }, nose: { grabR: 1, ly: 1 }, spread: { grabL: 1, grabR: 1 }, cross: { grabL: 1, grabR: 1, lx: 1 } };
  for (const [id, stick] of Object.entries(G)) { const r = jump(park, (t) => (t > 0.15 ? stick : {}), 1.2); assert.equal(r.fall, null, `${id}: ${r.fall}`); assert.ok(r.trick?.grabs.includes(id), `${id}: ${r.title}`); }
  const r = jump(park, (t) => (t < 0.35 ? { rx: 1 } : t > 0.45 ? { grabR: 1, ly: -1 } : {}), 1.3); assert.equal(r.fall, null); assert.ok(r.trick.deg >= 180 && r.trick.grabs.includes('tail'), `obrót z chwytem: ${r.title}`);
});
test('nogi w locie: shifty skręca narty, tułów kontruje, a całe ciało się nie obraca', () => {
  let ski = 0; const r = jump(park, { lx: 1 }, 1, { before: 0, each: (t, P) => { const f = V(0, 0, -1).applyQuaternion(P.rider.B.q[11]); ski = Math.max(ski, Math.abs(Math.atan2(f.x, -f.z) * DEG)); } }); assert.equal(r.fall, null); assert.ok(ski > 30, `narty ${ski.toFixed(0)}°`); assert.ok(Math.abs(r.spin) < 60, `ciało ${r.spin.toFixed(0)}°`);
});
test('fizyka lotu: skulone ciało obraca się szybciej, a po puszczeniu gałki obrót gaśnie płynnie', () => {
  const run = (crouch) => { const w = []; jump(park, (t) => (t < 0.7 ? { ry: -1, crouch: t > 0 ? crouch : 0 } : {}), 9, { assist: false, each: (t, P) => { if (!P.crashed) w.push([t, P.rider.air3.w.dot(P.rider.air3.s) * DEG]); } }); return w; }, at = (w, t) => w.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a))[1];
  const a = run(0), b = run(1), top = (w) => Math.max(...w.map((x) => x[1])); assert.ok(top(b) > top(a) * 1.08, `otwarte ${top(a).toFixed(0)}°/s, skulone ${top(b).toFixed(0)}°/s`);
  assert.ok(at(a, 0.8) > at(a, 0.7) * 0.6, 'obrót nie staje w miejscu'); assert.ok(at(a, 1.3) < at(a, 0.7) * 0.55, `${at(a, 0.7).toFixed(0)} → ${at(a, 1.3).toFixed(0)}°/s`);
});
