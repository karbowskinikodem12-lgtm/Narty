// Rodzaje śniegu: puch, śnieg ubity, lód i śnieg rozjeżdżony mają inne tarcie, trzymanie krawędzi i zapadanie nart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRAILS, PARK } from '../src/data.js';
import { snowKind } from '../src/snowmap.js';
import { DEG, slope, track, ride } from './lab.mjs';

const KINDS = { puch: { pw: 1 }, ubity: {}, lód: { ic: 1 }, rozjeżdżony: { ru: 1 } }, each = (f) => Object.fromEntries(Object.entries(KINDS).map(([k, o]) => [k, f(o, k)])), show = (r) => Object.entries(r).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ');
test('śnieg: na lodzie jedzie się najszybciej, w puchu najwolniej', () => { const v = each((o) => ride(slope(12, o), { v: 12, T: 5 }).P.speed); assert.ok(v.lód > v.ubity && v.ubity > v.rozjeżdżony && v.rozjeżdżony > v.puch, show(v)); assert.ok(v.puch > 6, `w puchu da się jechać: ${show(v)}`); });
test('śnieg: narty zapadają się w puchu, a na ubitym i na lodzie nie', () => { const s = each((o) => { let m = 0, n = 0; ride(slope(14, o), { v: 12, T: 3, each: (t, P) => { if (t > 1) { m += P.rider.ski[0].sink + P.rider.ski[1].sink; n += 2; } } }); return (m / n) * 100; }); assert.ok(s.puch > 3.5 && s.puch < 30, `cm: ${show(s)}`); assert.ok(s.ubity < 1 && s.lód < 1, show(s)); });
test('śnieg: na lodzie krawędź trzyma słabiej, a hamowanie bokiem trwa dłużej', () => {
  const turn = each((o) => { let h = 0; ride(slope(10, o), { v: 13, T: 2.2, input: () => ({ lx: 1 }), each: (t, P) => { h = Math.atan2(P.vel.x, -P.vel.z) * DEG; } }); return h; }); assert.ok(turn.lód < turn.ubity * 0.95, `kurs po 2,2 s: ${show(turn)}`); assert.ok(turn.lód > 25, `na lodzie da się skręcać: ${show(turn)}`);
  const stop = each((o) => { let d = 0; ride(slope(10, o), { v: 13, T: 9, input: (t) => (t > 0.3 ? { ly: -1, lx: 1 } : {}), each: (t, P) => { d = -P.pos.z; if (t > 0.5 && P.speed < 1.2) return false; } }); return d; }); assert.ok(stop.lód > stop.ubity * 1.1, `droga hamowania: ${show(stop)}`);
});
test('śnieg: na każdym rodzaju da się jechać slalomem bez upadku, z asystą na pełnej gałce, a bez niej delikatnie', () => { for (const [k, o] of Object.entries(KINDS)) for (const assist of [0, 1]) { const g = assist || 0.4, r = ride(slope(13, o), { v: 11, T: 8, assist, input: (t) => ({ lx: Math.sin(t * 2.6) > 0 ? g : -g }) }); assert.deepEqual(r.falls, [], `${k}, asysta ${assist}`); } });
test('śnieg: rozjeżdżony trzęsie nartami, ale nie ciałem', () => { const shake = (o) => { let p = 0, m = 0, n = 0; ride(slope(13, o), { v: 14, T: 4, each: (t, P) => { const v = P.rider.B.v[1].dot(P.rider.n); if (t > 1) { m += Math.abs(v - p); n++; } p = v; } }); return (m / n) * 60; }; const a = shake({}), b = shake({ ru: 1 }); assert.ok(b > a, `${a.toFixed(2)} → ${b.toFixed(2)}`); assert.ok(b < 6, `przyspieszenie tułowia ${b.toFixed(1)} m/s²`); });
test('śnieg: każda trasa ma wszystkie rodzaje, a najazdy i skocznie są ubite', () => {
  for (const def of [...TRAILS, PARK]) { const w = track(def.id), c = w.course, g = {}, seen = {}; let n = 0; for (let d = 30; d < c.len - 30; d += 3) for (let o = -1.3; o <= 1.3; o += 0.1) { w.ground(c.x(d) + o * c.half(d), -d, g); seen[snowKind(g)] = (seen[snowKind(g)] || 0) + 1; n++; } for (const k of ['powder', 'packed', 'rough', ...(def.snow[1] ? ['ice'] : [])]) assert.ok(seen[k] / n > 0.008, `${def.id}: ${k} ${((seen[k] || 0) / n * 100).toFixed(1)}%`);
    for (const r of w.ramps) for (const u of [-20, -8, -2, r.L * 0.5, r.L + 12, r.L + 30]) { const x = r.x - Math.sin(r.yaw) * u, z = r.z - Math.cos(r.yaw) * u; w.ground(x, z, g); if (Math.abs(g.o) < g.w - 1 && g.d < c.len - 30) assert.ok(g.ic < 0.12 && g.ru < 0.12, `${def.id}: skocznia ${r.type} na ${r.d.toFixed(0)} m, punkt ${u} m: lód ${g.ic.toFixed(2)}, rozjeżdżony ${g.ru.toFixed(2)}`); } }
});
