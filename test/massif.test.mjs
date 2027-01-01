import test from 'node:test';
import assert from 'node:assert/strict';
import { massif, roam } from './lab.mjs';
import { startSpots, wayStart } from '../src/massif.js';
import { toU, toV, toX, toZ } from '../src/relief.js';
import { altitude } from '../src/massif-data.js';
import { ASSIST } from '../src/data.js';

const w = await massif(), R = w.relief, S = startSpots(), clip = (x) => Math.max(-1, Math.min(1, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ways = (k) => R.ways.filter((q) => q.kind === k);
/** Przenosi punkt zero świata na środek trasy lub parku. */
const visit = (id, s, kind = 'piste') => { const k = R.ways.find((q) => q.id === id && q.kind === kind), c = k.at(s ?? k.len / 2); w.go({ u: toU(c.x), v: toV(c.z) }); return k; };
const ramps = (id) => { const k = visit(id, undefined, 'park'), c = k.at(k.len / 2); w.around(c.x, c.z); return w.ramps.filter((r) => Math.hypot(r.x - c.x, r.z - c.z) < k.len / 2 + 30); };

test('mapa: 211 miejsc startu w co najmniej 22 z 24 regionów, każde na terenie Alp i z opisem', () => {
  assert.equal(S.length, 211); assert.ok(new Set(S.map((s) => s.region)).size >= 22); assert.equal(new Set(S.map((s) => s.kind + s.id)).size, 211);
  for (const s of S) { assert.ok(R.inside(s.x, s.z), s.name); assert.ok(s.name && s.text && s.alt > 600, s.name); }
});
test('szczyty: prawdziwe góry mają w grze prawdziwą wysokość', () => {
  const A = { 'Mont Blanc': 4806, 'Aiguille du Midi': 3842, 'Grandes Jorasses': 4208, 'Grand Combin': 4314, Matterhorn: 4478, Weisshorn: 4506, 'Dent Blanche': 4357, Dufourspitze: 4634, Dom: 4545 };
  for (const n in A) { const p = R.peaks.find((q) => q.name.startsWith(n)); assert.ok(p, n); assert.ok(Math.abs(p.alt - A[n]) < 6, `${n}: podpis ${p.alt}`); w.go({ u: toU(p.x), v: toV(p.z) }); let top = -1e9; for (let a = -120; a <= 120; a += 8) for (let b = -120; b <= 120; b += 8) top = Math.max(top, altitude(R.base(p.x + a, p.z + b))); assert.ok(Math.abs(top - A[n]) < 45, `${n}: teren ${top.toFixed(0)} m`); }
  assert.ok(R.peaks.length >= 40);
});
test('teren: żadnych kolców, a wysokość pod nartami zgadza się z rzeźbą także po przeniesieniu punktu zero', () => {
  let worst = 0; for (let u = 20; u < 1850; u += 4) for (let v = 20; v < 940; v += 4) { const x = toX(u), z = toZ(v), d = Math.abs(R.height(x, z) - R.base(x, z)); assert.ok(Number.isFinite(d)); worst = Math.max(worst, d); } assert.ok(worst < 60, `odstępstwo ${worst.toFixed(0)} m`);
  for (const s of S.filter((_, i) => i % 10 === 0)) { const far = R.height(s.x, s.z); w.go(s); w.around(s.x, s.z); assert.ok(Math.abs(far - R.height(s.x, s.z)) < 0.05, `${s.name}: ${far} i ${R.height(s.x, s.z)} po przeniesieniu`); assert.ok(Math.abs(w.tiles.height(s.x, s.z) - R.height(s.x, s.z)) < 0.35, `${s.name}: ${w.tiles.height(s.x, s.z)} i ${R.height(s.x, s.z)}`); }
});
test('proporcje: co najmniej 70% oznaczonego terenu narciarskiego leży poza trasami i parkami', () => {
  let pre = 0, all = 0; for (let u = 4; u < 1868; u += 2.1) for (let v = 4; v < 956; v += 2.1) { const x = toX(u), z = toZ(v); if (!R.inside(x, z)) continue; const q = R.near(x, z), on = q.way && q.t < 0 && q.way.kind !== 'chute', free = (q.ch && q.ce < 0) || R.zoneAt(x, z); if (on) pre++; if (on || free) all++; }
  assert.ok(pre / all < 0.3, `przygotowane ${(pre / all * 100).toFixed(1)}%`); assert.ok(pre > 0);
});
test('trasy: żadna nie ma długiego podejścia, a z miejsca startu narty same ruszają', () => {
  for (const k of ways('piste')) { let up = 0; for (let s = wayStart(k); s < k.len - 10; s += 10) up = k.y(s + 10) > k.y(s) + 0.02 ? up + 10 : 0; assert.ok(up < 60, `${k.id}: ${up} m pod górę`); }
});
for (const part of [0, 1, 2]) test(`start ${part + 1}/3: po 9 sekundach bez ruszania gałek narciarz jedzie w dół i nie leży po pierwszych metrach`, () => {
  for (const s of S.filter((_, i) => i % 18 === part * 6)) { let y; const o = roam(w, s, { T: 9, assist: ASSIST.medium, each: (t, P) => { y = P.pos.y; return Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < 30; } }), m = Math.hypot(o.P.pos.x - s.x, o.P.pos.z - s.z); assert.ok(m > 5, `${s.kind} ${s.name}: ${m.toFixed(1)} m`); assert.ok(y < R.height(s.x, s.z) + 0.2, `${s.name}: pod górę`); assert.ok(!o.falls.length, `${s.kind} ${s.name}: ${o.falls}`); }
});
for (const id of ['kociol', 'mtblanc', 'brevent']) test(`przejazd trasą ${id}: kilometr stromizny na samym pługu, bez upadku i bez zjechania z trasy`, () => {
  const k = R.ways.find((q) => q.id === id && q.kind === 'piste'), s0 = wayStart(k); visit(id, s0); const q0 = k.at(s0); let s = s0; const o = roam(w, q0, { T: 110, assist: ASSIST.medium, input: (P) => { let b = s, bd = 1e9; for (let a = s - 8; a < s + 24; a += 2) { const c = k.at(a), d = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (d < bd) { bd = d; b = a; } } s = b; assert.ok(bd < k.half(s) + 2, `${s}: ${bd.toFixed(0)} m od osi`); const e = k.at(s + 10 + P.speed * 1.1), h = P.speed > 2 ? Math.atan2(-P.vel.x, -P.vel.z) : P.yaw, d = wrap(h - Math.atan2(P.pos.x - e.x, P.pos.z - e.z)), slow = P.speed > 21 && Math.abs(d) < 0.3; return { lx: slow ? Math.max(-0.1, Math.min(0.1, d * 0.5)) : clip(d * 2.2), ly: slow ? -1 : P.speed < 3 ? 1 : 0 }; }, each: () => s < s0 + 1000 }); assert.ok(s >= s0 + 1000, `dojechał do ${s}`); assert.equal(o.falls.length, 0, o.falls.join());
});
for (const id of ways('park').map((k) => k.id)) test(`snowpark ${id}: po jednym elemencie każdego rodzaju da się przejechać, skocznie wynoszą, a rail trzyma`, () => {
  const seen = new Set(); for (const r of ramps(id)) { if (seen.has(r.type) || r.pipe || seen.size > 7) continue; seen.add(r.type); const a = Math.sin(r.yaw), b = Math.cos(r.yaw), back = r.box ? 9 : 16, v = { small: 9, med: 12, big: 14, mega: 17, giant: 19, hip: 14, quarter: 11 }[r.type] || 9; let air = 0, mx = 0, gr = 0;
    const o = roam(w, { x: r.x + a * back, z: r.z + b * back, yaw: r.yaw }, { T: 3.6, v, assist: ASSIST.medium, input: (P) => { const u = (r.x - P.pos.x) * a + (r.z - P.pos.z) * b; return r.box && u < 3.4 && u > 1.2 ? { crouch: 1 } : {}; }, each: (t, P) => { air = P.air ? air + 1 / 60 : 0; mx = Math.max(mx, air); if (P.grind) gr += 1 / 60; } });
    assert.equal(o.falls.length, 0, `${r.type} ${r.d}/${r.o}: ${o.falls}`); if (r.box) assert.ok(gr > 0.4, `${r.type}: slajd ${gr.toFixed(2)} s`); else if (!r.mound) assert.ok(mx > 0.6, `${r.type}: lot ${mx.toFixed(2)} s`); } assert.ok(seen.size >= ({ xxl: 4, gouter: 3 }[id] || 5), [...seen].join());
});
test('halfpipe: narciarz jeździ od ściany do ściany, wylatuje nad krawędź i wraca do rynny', () => {
  const r = ramps('pipe').find((q) => q.pipe), a = Math.sin(r.yaw), b = Math.cos(r.yaw); let side = 1, was = false, airs = 0, u = 0, v = 0, deck = 0;
  const o = roam(w, { x: r.x + a * 8, z: r.z + b * 8, yaw: r.yaw }, { T: 20, v: 16, assist: ASSIST.medium, input: (P) => { const X = P.pos.x - r.x, Z = P.pos.z - r.z; u = -X * a - Z * b; v = X * b - Z * a; if (v * side > (P.air ? 7 : 9.6)) side = -side; return { lx: clip((wrap(P.yaw - r.yaw) + side * 0.85) * 1.5) }; }, each: (t, P) => { if (P.air && !was && P.pos.y - R.height(P.pos.x, P.pos.z) > 3.5) airs++; was = P.air; if (Math.abs(v) > 13 && u > 20 && u < 170) deck++; return u < 184; } });
  assert.ok(airs >= 3, `wylotów ${airs}`); assert.equal(deck, 0); assert.equal(o.falls.length, 0, o.falls.join()); assert.ok(u > 180, `dojechał do ${u.toFixed(0)} m`);
});
