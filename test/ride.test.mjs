import test from 'node:test';
import assert from 'node:assert/strict';
import { slope, ride, DEG, FRAME } from './lab.mjs';

const heading = (P) => Math.atan2(P.vel.x, -P.vel.z) * DEG, square = (t, p) => { const s = Math.sin((t / p) * Math.PI); return Math.sign(s) * Math.min(1, Math.abs(s) * 4); };

/** Ustalony skręt przy stałym wychyleniu gałki: °/s i przechył. */
function turn(v, lx) { let a, b, lean = 0, n = 0; ride(slope(12), { v, T: 1.4, input: (t) => (t > 0.4 ? { lx } : {}), each: (t, P) => { if (t > 0.9) { a ??= [heading(P), t]; b = [heading(P), t]; lean += Math.abs(P.rider.phi) * DEG; n++; } } }); return { rate: (b[0] - a[0]) / (b[1] - a[1]), lean: lean / n }; }

test('carving: im dalej gałka, tym ciaśniejszy łuk', () => {
  for (const v of [7, 14, 22]) { let last = 0, lean = 0; for (const lx of [0.1, 0.25, 0.45, 0.65, 0.85, 1]) { const r = turn(v, lx); assert.ok(r.rate > last, `v${v} lx${lx}: ${r.rate.toFixed(1)}°/s nie jest większe od ${last.toFixed(1)}`); assert.ok(r.lean > lean, 'przechył rośnie razem ze skrętem'); last = r.rate; lean = r.lean; } assert.ok(lean > 45 && lean < 65, `pełny przechył ${lean.toFixed(0)}°`); }
});
test('carving: lewo i prawo są równe, a bez gałki narciarz jedzie prosto', () => {
  const r = turn(14, 0.8).rate, l = turn(14, -0.8).rate; assert.ok(Math.abs(r + l) < 1.5, `prawo ${r.toFixed(1)}, lewo ${l.toFixed(1)}`); assert.ok(Math.abs(turn(14, 0).rate) < 0.3);
});
test('reakcja: narty odpowiadają w 50 ms, tor w 100 ms', () => {
  let ski = null, tr = null, y0; ride(slope(13), { v: 14, T: 1.2, input: (t) => (t > 0.5 ? { lx: 1 } : {}), each: (t, P) => { const R = P.rider, e = Math.abs(R.ski[0].edge) + Math.abs(R.ski[1].edge), h = heading(P); if (t <= 0.5) { y0 = h; return; } const ms = (t - 0.5) * 1000; if (ski === null && (e > 0.06 || Math.abs(R.phi) > 0.02)) ski = ms; if (tr === null && Math.abs(h - y0) > 0.25) tr = ms; } });
  assert.ok(ski !== null && ski <= 60, `narty po ${ski} ms`); assert.ok(tr !== null && tr <= 120, `tor po ${tr} ms`);
});
test('skręty: slalom bez upadku, z asystą także bardzo szybki na pełnej gałce, a bez niej spokojniejszy', () => {
  const FAST = [[10, 0.9, 1], [15, 0.6, 1], [18, 1.8, 1], [12, 1.2, 1]], CALM = [[10, 1.4, 0.5], [12, 1.2, 0.7], [15, 1.2, 0.7], [18, 1.8, 0.4]];
  for (const assist of [true, false]) for (const [v, p, k] of assist ? FAST : CALM) {
    let turns = 0, last = 0, top = 0; const r = ride(slope(14), { v, T: 9, assist, jitter: true, input: (t) => ({ lx: t < 0.3 ? 0 : k * square(t, p) }), each: (t, P) => { const s = Math.sign(P.rider.phi); if (Math.abs(P.rider.phi) > 0.15 && s !== last) { turns++; last = s; } top = Math.max(top, Math.abs(P.rider.phi) * DEG); } });
    assert.deepEqual(r.falls, [], `v${v}, okres ${p} s, asysta ${assist}`); assert.ok(turns >= Math.floor(8.4 / p) - 1, `v${v}, okres ${p} s, asysta ${assist}: ${turns} zmian krawędzi`); assert.ok(top > (assist ? 20 : 14), 'narciarz naprawdę kładzie się w skręt');
  }
});
test('skręty: wolno jadący narciarz obraca się w miejscu w niecałą sekundę', () => {
  let t90 = null; const r = ride(slope(8), { v: 4, T: 2, input: (t) => (t > 0.3 ? { lx: 1 } : {}), each: (t, P) => { if (t90 === null && t > 0.3 && Math.abs(Math.atan2(-P.rider.f.x, -P.rider.f.z) * DEG) > 90) t90 = t - 0.3; } }); assert.ok(t90 !== null && t90 < 0.9, `90° po ${t90?.toFixed(2)} s`); assert.deepEqual(r.falls, []);
});
test('hamowanie: pług zwalnia, a hockey stop zatrzymuje', () => {
  const stop = (i, T) => ride(slope(10), { v: 12, T, input: (t) => (t > 0.3 ? i : {}) }), plow = stop({ ly: -1 }, 5), hockey = stop({ ly: -0.8, lx: 1 }, 3.5); assert.ok(plow.P.speed < 6, `pług ${plow.P.speed.toFixed(1)} m/s`); assert.ok(hockey.P.speed < 2.5, `hockey stop ${hockey.P.speed.toFixed(1)} m/s`); assert.deepEqual([...plow.falls, ...hockey.falls], []);
});
test('hamowanie: pług prowadzi prosto i skręca w stronę gałki, a narty nie podskakują', () => {
  const plow = (lx) => { let off = 0, n = 0; const r = ride(slope(10), { v: 10, T: 3.5, input: (t) => (t > 0.3 ? { ly: -1, lx } : {}), each: (t, P) => { if (t > 1) { n++; if (P.rider.ski[0].load + P.rider.ski[1].load < 60) off++; } } }); assert.deepEqual(r.falls, []); return { way: Math.atan2(r.P.vel.x, -r.P.vel.z) * DEG, off: off / n }; };
  const [L, C, R] = [plow(-0.5), plow(0), plow(0.5)]; assert.ok(Math.abs(C.way) < 5, `na wprost ${C.way.toFixed(0)}°`); assert.ok(R.way > 6 && L.way < -6, `w prawo ${R.way.toFixed(0)}°, w lewo ${L.way.toFixed(0)}°`); for (const x of [L, C, R]) assert.ok(x.off < 0.1, `${(x.off * 100).toFixed(0)}% czasu nad śniegiem`);
});
test('teren: garby, drobne nierówności i trawers bez upadku i bez szarpania ciałem', () => {
  for (const [name, W, v] of [['garby', slope(12, { bump: 0.12, wave: 7 }), 14], ['drobne', slope(12, { bump: 0.04, wave: 2.5 }), 12], ['trawers', slope(12, { cross: 0.25 }), 10]]) {
    let shake = 0, n = 0, p = null, q = null; const r = ride(W, { v, T: 8, input: (t) => ({ lx: Math.sin(t * 2) * 0.5 }), each: (t, P) => { const y = P.rider.B.v[1].y; if (p !== null && q !== null && t > 1) { shake += Math.abs(y - 2 * p + q) / FRAME; n++; } q = p; p = y; } }); assert.deepEqual(r.falls, [], name); assert.ok(shake / n < 14, `${name}: szarpanie tułowia ${(shake / n).toFixed(1)}`);
  }
});
test('hamowanie bokiem z głębokiego skrętu: narty stają w poprzek i nie obracają się dalej', () => {
  for (const assist of [0.33, 0.67]) { let bad = 0, n = 0; for (const inc of [3, 10]) for (const v of [12, 16]) for (const t0 of [0.6, 0.9]) for (const d of [1, -1]) {
    let top = 0, sum = null, prev; const r = ride(slope(inc), { v, assist, T: t0 + 4.5, input: (t) => (t < 0.3 ? {} : t < t0 ? { lx: d } : { lx: d, ly: -1 }), each: (t, P) => { const R = P.rider; if (t < t0 || R.sp < 2.5) return; const y = Math.atan2(R.vs, R.vf) * DEG; sum = sum === null ? y : sum + ((y - prev + 540) % 360) - 180; prev = y; top = Math.max(top, Math.abs(sum)); } });
    assert.deepEqual(r.falls, [], `stok ${inc}°, v${v}`); assert.ok(r.P.rider.sp < 2, `stok ${inc}°, v${v}: jedzie dalej`); n++; if (top > 110) bad++;
  } assert.ok(bad <= 1, `asysta ${assist}: za daleko ${bad} z ${n}`); }
});
