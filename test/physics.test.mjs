// Testy A–P: każdy sprawdza stabilność obliczeń i to, czy narciarz słucha gracza. Bez losowości, więc wynik jest zawsze taki sam.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DEG, V, slope, track, ride, jump, pilot } from './lab.mjs';
import { MASS, TOTAL, G, DIM } from '../src/phys/body.js';

const LEVELS = { OFF: 0, LOW: 0.33, MEDIUM: 0.67, HIGH: 1 }, park = track('trickpark', 'trick'), on = (s, t0 = 0.3) => (t) => (t > t0 ? s : {}), wave = (t, p) => { const s = Math.sin((t / p) * Math.PI); return Math.sign(s) * Math.min(1, Math.abs(s) * 4); }, mean = (L) => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length);
const head = (P) => Math.atan2(P.vel.x, -P.vel.z) * DEG;
/** Miernik stabilności: stawy i wiązania trzymają, nic nie przeskakuje, a siły spoza śniegu, ciężaru i powietrza są policzone. */
function watch(P) {
  const R = P.rider, B = R.B, M = { gap: 0, bind: 0, jerk: 0, spin: 0, ext: 0, extT: 0, aid: 0, n: 0, lift: 0 }, v0 = V(), a = V(), b = V(), st = B.step.bind(B); B.log = [];
  B.step = () => {
    const S = {}; for (const L of B.log) { const s = (S[L.tag] ||= { f: V(), t: V() }); if (L.t) s.t.add(L.t); if (L.f) { const c = L.at || V(...MASS[L.i][1]).applyQuaternion(B.q[L.i]).add(B.p[L.i]); s.f.add(L.f); s.t.add(c.clone().sub(B.com).cross(L.f)); } } B.log.length = 0;
    const m = S['mięśnie']; if (m) { M.ext = Math.max(M.ext, m.f.length()); M.extT = Math.max(M.extT, m.t.length()); } if (S.asysta) M.aid = Math.max(M.aid, S.asysta.t.length() + S.asysta.f.length()); const F = V(0, -TOTAL * G, 0); for (const k in S) F.add(S[k].f); v0.copy(B.cv); st(); M.n++;
    assert.ok(Number.isFinite(B.com.x + B.L.x + R.phi), 'wynik nie jest liczbą'); M.jerk = Math.max(M.jerk, a.copy(B.cv).sub(v0).addScaledVector(F, -1 / 240 / TOTAL).length()); // zmiana pędu musi wynikać z sił
    for (const e of [0, 1]) { M.bind = Math.max(M.bind, B.p[14 + e].distanceTo(B.p[11 + e])); a.set(...DIM.ankle).applyQuaternion(B.q[14 + e]).add(B.p[14 + e]); b.set(0, -DIM.shin, 0).applyQuaternion(B.q[9 + e]).add(B.p[9 + e]); M.gap = Math.max(M.gap, a.distanceTo(b)); } for (const o of B.o) M.spin = Math.max(M.spin, o.length());
  }; return M;
}
/** Jazda z miernikiem; `see(t, R, P)` zbiera to, czego potrzebuje dany test. */
function go(world, input, { v = 12, T = 5, assist = 0, setup, see } = {}) {
  let M; const r = ride(world, { v, T, assist, input, setup: (P) => { P.place(0, 0, 0, v); setup?.(P); M = watch(P); }, each: (t, P) => (P.crashed ? false : see?.(t, P.rider, P)) }); M.falls = r.falls; M.P = r.P; M.R = r.P.rider;
  const s = JSON.stringify({ ...M, P: 0, R: 0 }); assert.ok(M.gap < 0.006, `but odchodzi od nogi: ${s}`); assert.ok(M.bind < 0.003, `narta odchodzi od buta: ${s}`); assert.ok(M.jerk < 0.02, `ciało przyspiesza bez siły: ${s}`); assert.ok(M.ext < 1 && M.extT < 2, `mięśnie pchają z zewnątrz: ${s}`); if (!assist) assert.equal(M.aid, 0, 'OFF nie może dodawać sił'); return M;
}
const stays = (M, n = '') => assert.deepEqual(M.falls, [], n);

test('A. płasko: narciarz ślizga się prosto i zwalnia tylko od tarcia i powietrza', () => {
  const M = go(slope(0), () => ({}), { v: 12, T: 5 }); stays(M); const a = (12 - M.R.sp) / 5; assert.ok(a > 0.3 && a < 0.9, `opóźnienie ${a.toFixed(2)} m/s²`); assert.ok(Math.abs(head(M.P)) < 2, `kurs ${head(M.P).toFixed(1)}°`);
});
test('B. łagodny stok: prędkość wynika z nachylenia, tarcia i powietrza, a nie z gałki', () => {
  const v = [0, 1].map(() => { const M = go(slope(6), () => ({ ly: 0 }), { v: 9, T: 6 }); stays(M); return M.R.sp; }); assert.equal(v[0], v[1], 'ten sam przejazd daje ten sam wynik');
  const free = 9 + 6 * (G * Math.sin(6 / DEG) - 0.036 * G); assert.ok(v[0] > 9.5 && v[0] < free, `prędkość ${v[0].toFixed(1)} m/s, bez powietrza byłoby ${free.toFixed(1)}`);
});
test('C. stromy stok: rozpędza się mocno, stoi stabilnie i nie ma sztucznej granicy prędkości', () => {
  const M = go(slope(26), () => ({}), { v: 10, T: 7 }); stays(M); assert.ok(M.R.sp > 24, `prędkość ${M.R.sp.toFixed(1)} m/s`); const D = go(slope(26), on({ ly: 1 }), { v: 10, T: 7 }); stays(D); assert.ok(D.R.sp > M.R.sp + 1, `pozycja zjazdowa jest szybsza: ${D.R.sp.toFixed(1)} i ${M.R.sp.toFixed(1)}`);
});
test('D. skręt w lewo i w prawo: tak samo, w stronę gałki, także bez asysty', () => {
  for (const assist of [0, 0.67]) { const h = [-1, 1].map((s) => { const M = go(slope(12), on({ lx: 0.6 * s }), { v: 13, T: 2.6, assist }); stays(M, `asysta ${assist}, strona ${s}`); return head(M.P) * s; }); assert.ok(h[0] > 25 && h[1] > 25, `skręt ${h.map((x) => x.toFixed(0))}°`); assert.ok(Math.abs(h[0] - h[1]) < 6, `lewo i prawo ${h.map((x) => x.toFixed(0))}°`); }
});
test('E. carving: krawędzie prowadzą, ciało leży do środka, narta zewnętrzna niesie więcej, a promień zależy od kąta krawędzi', () => {
  const run = (lx) => { const L = { slip: [], edge: [], load: [], r: [], phi: [] }; const M = go(slope(10), on({ lx }), { v: 17, T: 2.7, see: (t, R) => { if (t < 1.7) return; L.slip.push(Math.abs(Math.atan2(R.vs, R.vf)) * DEG); L.edge.push(-mean(R.ski.map((S) => Math.asin(Math.max(-1, Math.min(1, S.edge))))) * DEG); L.load.push(R.ski[0].load / Math.max(1, R.load)); L.r.push(R.sp ** 2 / Math.max(0.1, Math.abs(R.aM))); L.phi.push(-R.phi * DEG); } }); stays(M, `gałka ${lx}`); return Object.fromEntries(Object.entries(L).map(([k, x]) => [k, mean(x)])); };
  const a = run(0.35), b = run(0.9), s = JSON.stringify({ a, b }); assert.ok(a.edge > 3 && b.edge > a.edge + 8, `mocniejsza gałka stawia narty na większej krawędzi: ${s}`); assert.ok(b.phi > a.phi + 8, `ciało: ${s}`); assert.ok(b.load > 0.52, `ciężar na zewnętrznej (lewej) narcie: ${s}`); assert.ok(b.slip < 9, `ześlizg: ${s}`); assert.ok(b.r < a.r * 0.8, `promień maleje z kątem: ${s}`);
});
test('F. kontrolowany ześlizg: narta puszczona bokiem zwalnia płynnie, a siła boczna nie przekracza tarcia', () => {
  let worst = 0, side = 0, step = 0, last = null; const M = go(slope(12), on({ lx: 1, ly: -0.7 }), { v: 13, T: 2.4, assist: 0.67, see: (t, R) => { side = Math.max(side, Math.abs(Math.atan2(R.vs, Math.abs(R.vf))) * DEG); for (const S of R.ski) for (let i = 0; i < 7; i++) { if (!S.on[i]) assert.equal(S.FS[i], 0, 'tarcie bez kontaktu'); else worst = Math.max(worst, Math.abs(S.FS[i]) / Math.max(1, S.FN[i])); } if (last !== null) step = Math.max(step, Math.abs(R.sp - last)); last = R.sp; } });
  stays(M); assert.ok(side > 45, `narty stanęły w poprzek na ${side.toFixed(0)}°`); assert.ok(worst < 3, `siła boczna do ${worst.toFixed(2)} nacisku`); assert.ok(step < 0.6, `skok prędkości ${step.toFixed(2)} m/s w jednej klatce`); assert.ok(M.R.sp < 11, `zwolnił do ${M.R.sp.toFixed(1)} m/s`);
});
test('G. hamowanie: pług zwalnia, a hockey stop zatrzymuje', () => {
  for (const assist of [0, 0.67]) { const M = go(slope(9), on({ ly: -1 }), { v: 10, T: 5, assist }); stays(M, `pług, asysta ${assist}`); assert.ok(M.R.sp < 5, `pług, asysta ${assist}: ${M.R.sp.toFixed(1)} m/s`); } const H = go(slope(12), on({ ly: -1, lx: 1 }), { v: 13, T: 4.5, assist: 0.67 }); stays(H); assert.ok(H.R.sp < 2, `hockey stop: ${H.R.sp.toFixed(1)} m/s`);
});
// Bez asysty garby są niższe: na dwudziestocentymetrowych przy 13 m/s narty odrywają się od śniegu na każdym i zwykle kończy się to upadkiem
test('H. nierówny śnieg: nogi zbierają muldy, a głowa jedzie spokojnie; bez asysty na niższych garbach', () => {
  for (const [assist, bump, v] of [[0, 0.05, 11], [0.67, 0.1, 13]]) { const h = [], k = []; const w = slope(12, { bump, wave: 7 }), M = go(w, (t) => ({ lx: 0.3 * Math.sin(t * 1.5) }), { v, T: 5, assist, see: (t, R) => { h.push(R.B.v[2].dot(R.n)); k.push(R.hc); } }); stays(M, `asysta ${assist}`); assert.ok(Math.max(...k) - Math.min(...k) > (assist ? 0.08 : 0.05), 'nogi pracują'); assert.ok(Math.max(...h.map(Math.abs)) < 2.4, `głowa ${Math.max(...h.map(Math.abs)).toFixed(1)} m/s`); }
});
test('I. wybicie ze skoczni: prędkość i obrót przechodzą w lot bez skoku, a guzik w powietrzu nie daje impulsu', () => {
  let dv = 0, dL = 0, E = 0; const w = slope(12, { ramp: 'big', at: 40 }), run = (inp) => { let top = 0, prev = null; const M = go(w, inp, { v: 16, T: 5, assist: 0, setup: (P) => { const R = P.rider, B = R.B, s = R.step.bind(R); R.step = (i) => { E = Math.max(E, R.ski[0].spring() + R.ski[1].spring()); B.momentum(); const v = B.cv.clone(), L = B.L.clone(), was = R.air; s(i); if (R.event === 'off' && R.airT < 0.02) { B.momentum(); dv = Math.max(dv, B.cv.distanceTo(v)); dL = Math.max(dL, B.L.distanceTo(L)); } prev = was; }; }, see: (t, R, P) => { if (-P.pos.z > 40) top = Math.max(top, P.pos.y - w.ground(P.pos.x, P.pos.z, {}).h); if (-P.pos.z > 62 && !R.air) return false; } }); void prev; return top; };
  const u = (P) => -P.rider.B.com.z - 40, L = w.ramp.L, none = run(() => ({})), pop = run((t, P) => ({ crouch: u(P) > -14 && u(P) < L - 2.6 ? 1 : 0 })), late = run((t, P) => ({ crouch: P.rider.air && P.rider.airT > 0.15 && P.rider.airT < 0.4 ? 1 : 0 }));
  assert.ok(dv < 0.35, `prędkość zmienia się o ${dv.toFixed(2)} m/s w jednym kroku`); assert.ok(dL < 6, `moment pędu zmienia się o ${dL.toFixed(1)}`); assert.ok(none > 0.8, `sam najazd: ${none.toFixed(2)} m`); assert.ok(pop > none + 0.25, `z odbiciem ${pop.toFixed(2)} m, bez ${none.toFixed(2)} m`); assert.ok(late < none + 0.12, `przysiad dopiero w locie: ${late.toFixed(2)} m, bez niego ${none.toFixed(2)} m`); assert.ok(E > 8, `ugięte narty zebrały ${E.toFixed(1)} J`);
});
for (const [k, name, stick, hold, want] of [['J', 'backflip', { ry: -1 }, 0.55, 'Backflip'], ['K', 'frontflip', { ry: 1 }, 0.55, 'Frontflip'], ['L', 'obrót w poziomie', { rx: 1 }, 0.5, /^(360|540)/]]) test(`${k}. ${name}: zaczyna go gałka, a po puszczeniu ląduje; bez asysty robi go gracz, który sam wyrównuje`, () => {
  const r = jump(park, stick, hold); assert.equal(r.fall, null); assert.match(r.title || '', want instanceof RegExp ? want : new RegExp(want)); const n = [15, 15.5, 16, 16.5, 17, 17.5, 18].filter((v) => pilot(park, v, stick.rx ? { y: -360 * Math.sign(stick.rx) * -1 } : { p: 360 * -Math.sign(stick.ry) * -1 }, { assist: 0, type: 'big' }) === null).length; assert.ok(n >= 5, `bez asysty ustał ${n} z 7`);
});
/** Zrzut na stok z wysokości `h` z przechyłem ciała w bok `roll` (stopnie). */
function drop(h, roll, assist, v = 11) {
  const w = slope(12); return go(w, () => ({}), { v, T: 2.6, assist, setup: (P) => { const R = P.rider, B = R.B, q = new THREE.Quaternion().setFromAxisAngle(R.f, roll / DEG), c = B.p[0].clone(); const pos = B.p.map((p) => p.clone().sub(c).applyQuaternion(q).add(c).addScaledVector(R.n, h)), quat = B.q.map((x) => q.clone().multiply(x)); B.teleport(pos, quat, B.cv.clone()); R.air = true; } });
}
test('M. lądowanie na dwie narty: obie siadają razem, nogi się uginają, a prędkość zostaje', () => {
  for (const assist of [0, 0.67]) { const M = drop(1.1, 0, assist), L = M.R.landing.last; stays(M, `asysta ${assist}`); assert.ok(L && !L.one, JSON.stringify(L)); assert.ok(L.squat < 0.79, `przysiad do ${L.squat.toFixed(2)} m`); assert.ok(M.R.sp > 10, `prędkość ${M.R.sp.toFixed(1)}`); }
});
test('N. lądowanie na jedną nartę: solver widzi to osobno dla każdej narty, a duży błąd kończy się upadkiem', () => {
  const M = drop(0.9, 24, 0), L = M.R.landing.last; stays(M); assert.ok(L.gap > 0.05 || L.one, `druga narta niżej: ${JSON.stringify(L)}`); assert.ok(Math.abs(L.ski[0].peak - L.ski[1].peak) > 150, 'obciążenia nart są różne'); const n = [50, -50, 60, -60, 70, -70].filter((a) => drop(1.6, a, 0).falls.length).length; assert.ok(n >= 5, `z przechyłem 50–70° bez asysty przewraca się prawie zawsze: ${n} z 6`);
});
test('O. równowaga: po szturchnięciu narciarz odzyskuje ją sam, a po mocnym uderzeniu się przewraca', () => {
  const hit = (imp) => { let k = 0; return go(slope(10), () => ({}), { v: 12, T: 4, setup: (P) => { const R = P.rider, s = R.step.bind(R); R.step = (i) => { if (++k > 240 && k <= 264) { R.B.tag = 'upadek'; R.B.force(1, V(imp * 10, 0, 0)); } s(i); }; } }); };
  for (const i of [25, -25]) { const M = hit(i); stays(M, `${i} N·s`); assert.ok(Math.abs(M.R.phi) < 0.12, `przechył po 3 s: ${(M.R.phi * DEG).toFixed(0)}°`); const b = M.R.balance.measure(); assert.ok(b.margin > 0, `środek masy nad nartami: ${(b.margin * 100).toFixed(0)} cm`); } assert.ok(hit(420).falls.length, 'uderzenia 420 N·s nie da się ustać');
});
test('O. równowaga: gracz ratuje się lewą gałką w stronę, w którą leci, a zła gałka szkodzi', () => {
  const push = (I, lx, side, v) => { let k = 0; return go(slope(11), (t) => (t > 1.25 && t < 1.95 ? { lx: lx * side } : {}), { v, T: 4, setup: (P) => { const R = P.rider, s = R.step.bind(R); R.step = (i) => { if (++k > 240 && k <= 264) { R.B.tag = 'upadek'; R.B.force(1, V(I * 10 * side, 0, 0)); } s(i); }; } }).falls.length; };
  const falls = (lx) => [11, 13, 15].reduce((n, v) => n + [90, 120, 150, 180].reduce((m, I) => m + push(I, lx, 1, v) + push(I, lx, -1, v), 0), 0), save = falls(0.5), none = falls(0), bad = falls(-0.5); assert.ok(save <= none + 1 && bad >= save + 3, `upadki na 24 próby: z ratowaniem ${save}, bez gałki ${none}, w złą stronę ${bad}`);
});
test('P. poziomy asysty: ten sam silnik, OFF bez żadnej siły z zewnątrz, a wyższy poziom pomaga mocniej', () => {
  const S = Object.entries(LEVELS).map(([n, assist]) => { const M = go(slope(13), (t) => ({ lx: t < 0.3 ? 0 : 0.8 * wave(t - 0.3, 1.2) }), { v: 13, T: 6, assist }); stays(M, n); return M.aid; }); assert.equal(S[0], 0); assert.ok(S[1] > 20 && S[2] > S[1] && S[3] > S[2], `największa pomoc: ${S.map((x) => x.toFixed(0))}`);
  for (const [n, assist] of Object.entries(LEVELS)) { const M = go(slope(10), () => ({}), { v: 13, T: 5, assist }); stays(M, n); assert.ok(Math.abs(head(M.P)) < 3, `${n}: bez gałek jedzie prosto, ${head(M.P).toFixed(1)}°`); }
});
