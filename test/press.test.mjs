// Elastyczność nart, pressy, manuale i buttery: ugięcie z nacisku, powrót do kształtu, obrót na ugiętych nartach, wybicie i punktacja.
import test from 'node:test';
import assert from 'node:assert/strict';
import { slope, ride, DEG } from './lab.mjs';
import { SHOP, SKI_CATS, skiFlex } from '../src/gear.js';
import { MISSIONS } from '../src/data.js';
import { BEAMS, SkiPhysics } from '../src/phys/ski.js';
import { ZS, SKI } from '../src/phys/skigeo.js';

/** Przejazd po równym stoku z miernikiem ugięcia (cm) i uniesienia drugiego końca nart (cm). */
function go(input, { ski = 's0', v = 11, T = 4, deg = 10, snow = {}, assist = 0.67, each } = {}) {
  const M = { front: 0, rear: 0, liftT: 0, liftN: 0, rest: 0, peak: 0, air: 0, turn: 0, edge: 0 }; let yaw = null;
  const r = ride(slope(deg, snow), { v, T, assist, setup: (P) => { P.setSkis(ski); P.place(0, 0, 0, v); }, input, each: (t, P) => {
    const R = P.rider, [A, B] = R.ski, lift = (i) => Math.min(...R.ski.map((S) => (S.pt[i].y - S.g[i].h) * 100)); if (yaw !== null) M.turn += ((P.yaw * DEG - yaw + 540) % 360) - 180; yaw = P.yaw * DEG;
    if (!R.air && Math.abs(R.pr) > 0.5) { M.front = Math.max(M.front, (A.front + B.front) * 50); M.rear = Math.max(M.rear, (A.rear + B.rear) * 50); if (R.pr > 0) M.liftT = Math.max(M.liftT, lift(6)); else M.liftN = Math.max(M.liftN, lift(0)); }
    if (R.air) { M.air = Math.max(M.air, R.airT); M.peak = Math.max(M.peak, P.peak * 100); } M.rest = Math.max(Math.abs(A.front), Math.abs(A.rear)) * 100; each?.(t, P);
  } }); return { ...M, falls: r.falls, tricks: r.tricks, P: r.P, names: r.tricks.map((t) => t.title) };
}
const press = (ry, a = 0.6, b = 2.2, crouch = 1) => (t) => (t > a && t < b ? { ry, crouch } : t >= b && t < b + 0.5 ? { crouch: crouch * 0.85 } : {});

test('elastyczność: każda kategoria nart ma inną twardość dziobów i piętek', () => {
  const m = Object.fromEntries(Object.keys(SKI_CATS).map((c) => { const L = SHOP.skis.filter((s) => s.cat === c).map(skiFlex), a = (k) => L.reduce((x, f) => x + f[k], 0) / L.length; return [c, [a('front'), a('rear')]]; }));
  assert.ok(m.freestyle[0] < m.powder[0] && m.powder[0] < m.allmtn[0] && m.allmtn[0] < m.freeride[0] && m.freeride[0] < m.carving[0], JSON.stringify(m)); assert.ok(m.powder[1] > m.powder[0] * 1.3 && m.freeride[1] > m.freeride[0]);
  for (const s of SHOP.skis) for (const n of skiFlex(s).n) assert.ok(Number.isInteger(n) && n >= 1 && n <= 10, s.id); assert.deepEqual([skiFlex(SHOP.skis[0]).front, skiFlex(SHOP.skis[0]).rear], [1, 1]);
});
test('model 3D: krzywa narty przechodzi dokładnie przez przekroje belki z fizyki', () => {
  const S = new SkiPhysics(11); S.bend.set([0.11, 0.05, 0.012, 0, 0, 0.02, 0.07]); const c = S.curve(), f = (s) => s * s * (c[0] + s * (c[1] + s * c[2])), r = (s) => s * s * (c[3] + s * c[4]);
  for (const i of [0, 1, 2]) assert.ok(Math.abs(f(SKI.clampF - ZS[i]) - S.bend[i]) < 1e-5); for (const i of [5, 6]) assert.ok(Math.abs(r(ZS[i] - SKI.clampR) - S.bend[i]) < 1e-5); assert.equal(f(0), 0); assert.equal(BEAMS.length, 2);
});
test('uginanie: zależy od nacisku, prędkości i rodzaju nart, a po puszczeniu narta wraca do kształtu', () => {
  const soft = go(press(1), { ski: 's3' }), mid = go(press(1)), hard = go(press(1), { ski: 's6' }), light = go(press(1, 0.6, 2.2, 0)), free = go(() => ({})); for (const r of [soft, mid, hard, light, free]) assert.deepEqual(r.falls, []);
  assert.ok(soft.front > mid.front * 1.15 && mid.front > hard.front * 1.3, `freestyle ${soft.front.toFixed(1)}, wypożyczane ${mid.front.toFixed(1)}, zjazdowe ${hard.front.toFixed(1)} cm`); assert.ok(mid.front > light.front * 1.1, `mocny ${mid.front.toFixed(1)}, lekki ${light.front.toFixed(1)} cm`);
  for (const r of [soft, mid, hard]) assert.ok(r.rest < 3, `po puszczeniu zostaje ${r.rest.toFixed(1)} cm`);
  const bumps = (v) => { let m = 0; go(() => ({}), { v, T: 2.5, snow: { bump: 0.03, wave: 5 }, each: (t, P) => { if (t > 0.5 && !P.crashed) m = Math.max(m, ...P.rider.ski.map((S) => Math.abs(S.front) + Math.abs(S.rear))); } }); return m * 100; }, a = bumps(6), b = bumps(20); assert.ok(b > a * 1.5, `na muldach 6 m/s ${a.toFixed(1)}, 20 m/s ${b.toFixed(1)} cm`);
});
for (const [side, ry] of [['dzioby', 1], ['piętki', -1]]) test(`press na ${side}: drugi koniec nart odrywa się od śniegu, a narciarz nie upada`, () => {
  for (const ski of ['s0', 's3', 's4', 'r4', 's6']) { const r = go(press(ry), { ski }); assert.deepEqual(r.falls, [], ski); const up = ry > 0 ? r.liftT : r.liftN; assert.ok(up > 8, `${ski}: ${up.toFixed(1)} cm`); assert.ok(r.names.some((n) => n === (ry > 0 ? 'Nose Press' : 'Tail Press')), `${ski}: ${r.names}`); assert.ok(Math.abs(r.turn) < 15, `${ski}: skręt ${r.turn.toFixed(0)}°`); }
});
test('manual: bez przysiadu press jest lżejszy i trwa, dopóki trzyma się gałkę', () => { const r = go((t) => (t > 0.5 && t < 3.2 ? { ry: -1 } : {}), { T: 4.5 }); assert.deepEqual(r.falls, []); assert.equal(r.names[0], 'Manual'); assert.ok(r.tricks[0].held > 2, `${r.tricks[0].held}`); });
/** Butter: obrót trzymany aż do `goal` stopni, a potem spokojne wyjście. */
const butter = (ry, rx, goal, o = {}) => { let a = 0, y = null, end = null; return go((t) => { if (t < 0.6) return {}; if (end === null && Math.abs(a) > goal) end = t; if (end === null) return t > 4.5 ? {} : { ry, crouch: 1, rx: t > 0.9 ? rx : 0 }; return o.pop ? (t - end < 0.3 ? { ry, rx } : {}) : t - end < 0.25 ? { ry, crouch: 1 } : { crouch: 0.5 }; }, { T: 7, ...o, each: (t, P) => { const q = P.yaw * DEG; if (y !== null) a += ((q - y + 540) % 360) - 180; y = q; } }); };
for (const assist of [0.67, 0.34]) test(`butter 180 w obie strony na dziobach i piętkach, asysta ${assist}`, () => {
  for (const ry of [1, -1]) for (const rx of [1, -1]) { const r = butter(ry, rx, 150, { assist }), want = `${ry > 0 ? 'Nose' : 'Tail'} Butter 180`; assert.deepEqual(r.falls, [], want); assert.ok(r.names.includes(want), `${want}: ${r.names}`); assert.equal(Math.sign(r.turn), -rx, 'obrót w stronę gałki'); assert.ok(Math.abs(Math.abs(r.turn) - 180) < 25, `obrót ${r.turn.toFixed(0)}°`); assert.equal(r.P.rider.dir, -1, 'dalej jedzie tyłem'); }
});
test('okrągła gałka telefonu i pada: po skosie press jest tak samo głęboki, a samo wychylenie w bok go nie włącza', () => {
  let on = 1, off = 0; for (const ry of [1, -1]) { const r = butter(ry * 0.6, 0.8, 150); assert.deepEqual(r.falls, []); assert.ok(r.names.some((n) => n.endsWith('Butter 180')), `${ry}: ${r.names}`); go((t) => (t > 0.6 ? { ry: ry * 0.6, rx: t > 0.9 ? 0.8 : 0, crouch: 1 } : {}), { T: 1.6, each: (t, P) => { if (t > 1.3) on = Math.min(on, Math.abs(P.rider.pr)); } }); }
  go((t) => (t > 0.5 ? { rx: 0.95, ry: 0.25, crouch: 1 } : {}), { T: 2, each: (t, P) => { off = Math.max(off, Math.abs(P.rider.pr)); } }); assert.ok(on > 0.85, `po skosie ${on.toFixed(2)}`); assert.ok(off < 0.1, `w bok ${off.toFixed(2)}`);
});
test('butter 360: pełne koło i dalej jazda przodem', () => { for (const ry of [1, -1]) { const r = butter(ry, 1, 325); assert.deepEqual(r.falls, []); assert.ok(r.names.some((n) => n.endsWith('Butter 360')), `${r.names}`); assert.equal(r.P.rider.dir, 1); } });
test('wybicie: ugięte narty oddają energię, a gałka trzymana po wybiciu nie zaczyna salta', () => {
  const pop = (ry, keep) => (t) => (t < 0.6 ? {} : t < 1.8 ? { ry, crouch: 1 } : t < 1.8 + keep ? { ry } : {}); const soft = go(pop(1, 0), { ski: 's3' }), hard = go(pop(1, 0), { ski: 's6' }); assert.ok(soft.peak > hard.peak * 1.5 && soft.peak > 40, `miękkie ${soft.peak.toFixed(0)}, twarde ${hard.peak.toFixed(0)} cm`);
  for (const ry of [1, -1]) for (const keep of [0, 0.34, 1]) { const r = go(pop(ry, keep), { T: 3.4 }); assert.deepEqual(r.falls, [], `${ry} ${keep}`); assert.ok(r.names.includes(ry > 0 ? 'Nollie' : 'Ollie'), `${ry} ${keep}: ${r.names}`); }
});
test('butter przechodzi w skok', () => { let n = 0; for (const ry of [1, -1]) for (const rx of [1, -1]) for (const v of [9, 13]) { const r = butter(ry, rx, 150, { pop: true, ski: 's3', v }); if (!r.falls.length && r.air > 0.2) n++; } assert.ok(n >= 6, `udane ${n} z 8`); });
test('dynamiczne przejścia: piętki, dzioby, piętki bez oderwania nart od śniegu', () => { let n = 0; for (const ski of ['s0', 's3', 's6']) for (const v of [8, 11, 15]) { let air = 0; const r = go((t) => (t < 0.6 ? {} : t < 1.8 ? { ry: -1, crouch: 1 } : t < 3.2 ? { ry: 1, crouch: 1 } : t < 4.5 ? { ry: -1, crouch: 1 } : {}), { ski, v, T: 5, each: (t, P) => { if (t > 1.8 && t < 4.4) air = Math.max(air, P.rider.airT); } }); if (!r.falls.length && air < 0.05 && r.names.slice(0, 3).join() === 'Tail Press,Nose Press,Tail Press' && r.tricks[1].link && r.tricks[2].link) n++; } assert.ok(n >= 8, `udane ${n} z 9`); });
test('combo: dzioby, piętki i wybicie łączą się w jedną serię, a licznik czeka w czasie pressu', () => {
  const r = go((t) => (t < 0.6 ? {} : t < 1.8 ? { ry: 1, crouch: 1 } : t < 3.2 ? { ry: -1, crouch: 1 } : {}), { T: 4.6 }); assert.deepEqual(r.falls, []); assert.deepEqual(r.names.slice(0, 2), ['Nose Press', 'Tail Press']); assert.ok(r.tricks[1].link, 'przejście bez przerwy'); assert.ok(r.tricks.at(-1).mult >= 1.5); assert.equal(new Set(r.tricks.map((t) => t.chain)).size, 1);
  let low = 9; go((t) => (t < 0.5 ? {} : t < 1.5 ? { ry: 1, crouch: 1 } : { ry: -1 }), { T: 6, each: (t, P) => { if (t > 2.5 && P.judge.on) low = Math.min(low, P.comboT); } }); assert.ok(low > 4, `licznik ${low}`);
});
test('punkty: dłużej znaczy więcej, a obrót jest wart więcej niż sam press', () => {
  const a = go(press(-1, 0.6, 1.5)).tricks[0], b = go(press(-1, 0.6, 3), { T: 5 }).tricks[0], c = butter(1, 1, 150).tricks.find((t) => t.turn === 180), d = butter(1, 1, 325).tricks.find((t) => t.turn === 360); assert.ok(b.pts > a.pts * 1.4, `${a.pts}, ${b.pts}`); assert.ok(c.pts > b.pts && d.pts > c.pts * 1.3, `${c.pts}, ${d.pts}`);
  const m = (id) => MISSIONS.find((q) => q.id === id).trick; assert.ok(m('m17')(c) && m('m18')(d) && !m('m1')(d), 'butter 360 nie zalicza obrotu w powietrzu');
});
test('zwykła jazda, hamowanie i najazd na skocznię nie włączają pressów', () => {
  for (const f of [(t) => ({ lx: Math.sin(t * 2) * 0.8 }), (t) => ({ ly: -1, lx: t > 2 ? 1 : 0 }), (t) => ({ crouch: t % 2 > 1 ? 1 : 0 }), () => ({ ly: 1 })]) { const r = go(f, { T: 5 }); assert.ok(!r.tricks.some((t) => t.press), `${r.names}`); }
  let top = 0; ride(slope(13, { ramp: 'big', at: 40 }), { v: 17, T: 3, input: (t, P) => { const u = -P.rider.B.com.z - 40; return u > -3 && u < 12 ? { ry: -1 } : { crouch: u > -12 ? 1 : 0 }; }, each: (t, P) => { const u = -P.rider.B.com.z - 40; if (u > 0 && !P.rider.air && !P.crashed && u < 9) top = Math.max(top, Math.abs(P.rider.pr)); } }); assert.ok(top < 0.25, `press na skoczni ${top.toFixed(2)}`);
});
