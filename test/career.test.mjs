import test from 'node:test';
import assert from 'node:assert/strict';
import { massif, roam } from './lab.mjs';
import { SECRETS, SECRET_COINS } from '../src/secrets.js';
import { ASSIST, TRACKS, SECRET_TRACKS, CAREER, CAREER_EVENTS, CAREER_MAPS, MODES, trailById, medalTargets } from '../src/data.js';
import { toU, toV } from '../src/relief.js';
import { relief, startSpots, wayStart } from '../src/massif.js';

const W = { massif: await massif('massif'), oberland: await massif('oberland') };
test('kariera: nowa mapa ma własne rozdziały, a każde zawody prowadzą na istniejący tor', () => {
  assert.ok(CAREER_MAPS.some((m) => m.id === 'oberland')); assert.equal(new Set(CAREER_EVENTS.map((e) => e.id)).size, CAREER_EVENTS.length);
  const E = CAREER_EVENTS.filter((e) => CAREER[e.chapter].map === 'oberland'); assert.ok(E.length >= 20, `${E.length}`); const kinds = new Set(E.map((e) => e.mode)); for (const k of ['race', 'slalom', 'trick']) assert.ok(kinds.has(k), k); assert.ok(E.some((e) => e.solo) && E.some((e) => trailById(e.trail).free));
  for (const e of CAREER_EVENTS) { const t = trailById(e.trail); assert.ok(t, e.id); assert.ok(MODES[e.mode], e.id); const g = medalTargets(e.mode, t); assert.ok(g, e.id); if (t.gold) assert.ok(t.gold[e.mode] > 0, `${e.id}: brak czasu ${e.mode}`); }
});
test('tory: każdy leży na trasie swojego regionu, ma start wyżej niż metę i sensowną długość', () => {
  for (const t of [...TRACKS, ...SECRET_TRACKS]) { const R = W[t.area].relief, k = R.ways.find((q) => q.id === t.way); assert.ok(k, t.id); const a = k.at(4), b = k.at(Math.min(k.len - 4, t.to || 1e9)); assert.ok(R.height(a.x, a.z) - R.height(b.x, b.z) > 20, t.id); assert.ok(k.len > 250, `${t.id}: ${k.len}`); }
  assert.ok(TRACKS.filter((t) => t.free).length >= 9); assert.ok(new Set(TRACKS.map((t) => t.diff)).size >= 8);
});
test('sekrety: co najmniej 30 tras w obu regionach, każda ma wejście, nagrodę i przeszkody', () => {
  assert.ok(SECRETS.length >= 30); assert.equal(new Set(SECRETS.map((s) => s.area + s.id)).size, SECRETS.length); for (const a of ['massif', 'oberland']) assert.ok(SECRETS.filter((s) => s.area === a).length >= 10, a);
  for (const s of SECRETS) { const k = W[s.area].relief.ways.find((q) => q.kind === 'secret' && q.id === s.id); assert.ok(k, s.id); assert.equal(s.coins, SECRET_COINS[s.diff]); assert.ok(s.kicks.length + s.gates.length + s.rocks.length + s.set.length >= 3, s.id); const n = Math.round(k.len / 20); let up = 0, pre = 1e9; for (let i = 0; i <= n; i++) { const c = k.at((k.len * i) / n), h = W[s.area].relief.height(c.x, c.z); up = Math.max(up, h - pre); pre = h; } assert.ok(up < 4, `${s.id}: podejście ${up.toFixed(1)} m`); }
});
test('sekrety: na liście startów nie ma ich przed odkryciem, bo są osobnym rodzajem miejsca', () => { const S = startSpots(); for (const s of SECRETS) { const q = S.find((x) => x.kind === 'secret' && x.id === s.id); if (q) assert.ok(q.name && q.text, s.id); } assert.ok(S.some((x) => x.kind === 'secret')); });
const clip = (x, m = 1) => Math.max(-m, Math.min(m, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Prosty kierowca: patrzy kawałek przed siebie na linię i hamuje, gdy robi się za szybko. Zwraca przejechane metry. */
function drive(q, far, T = 60) {
  relief(q.area); const w = W[q.area], k = w.relief.ways.find((z) => z.kind === 'secret' && z.id === q.id), m = k.at(k.len / 2); w.go({ u: toU(m.x), v: toV(m.z) }); const s0 = wayStart(k); let s = s0;
  const o = roam(w, k.at(s0), { T, assist: ASSIST.medium, each: () => s - s0 < far, input: (P) => {
    let b = s, bd = 1e9; for (let a = s - 8; a < s + 24; a += 2) { const c = k.at(a), d = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (d < bd) { bd = d; b = a; } } s = b; const e = k.at(s + 8 + P.speed * 0.8), h = P.speed > 2 ? Math.atan2(-P.vel.x, -P.vel.z) : P.yaw, d = wrap(h - Math.atan2(P.pos.x - e.x, P.pos.z - e.z)), slow = P.speed > 13 && Math.abs(d) < 0.3;
    return { lx: slow ? clip(d * 0.5, 0.1) : clip(d * 2.2), ly: slow ? -1 : P.speed < 3 ? 1 : 0 }; } });
  return { m: s - s0, falls: o.falls, t: o.t };
}
for (const [n, L] of [0, 1, 2].map((i) => [i + 1, SECRETS.filter((_, j) => j % 3 === i)])) test(`sekretne trasy ${n}/3: każdą da się zjechać od wejścia co najmniej 300 metrów`, () => {
  for (const q of L) { const r = drive(q, 300); assert.ok(r.m >= 300, `${q.area} ${q.id}: ${r.m.toFixed(0)} m w ${r.t.toFixed(0)} s, upadki: ${r.falls}`); }
});
