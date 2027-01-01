// Narty na obrazie, klatka po klatce: połączenie z butem, wbijanie w śnieg, zderzenia, teleportacje i drgania.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DIM } from '../src/phys/body.js';
import { DEG, V, slope, ride, ghost } from './lab.mjs';

/** Punkty spodu narty: położenie wzdłuż i podgięcie dziobu albo piętki. */
const SOLE = [[-0.88, 0.03], [-0.64, 0], [-0.38, 0], [-0.12, 0], [0.14, 0], [0.4, 0], [0.64, 0.002]], axis = (q, x, y, z) => V(x, y, z).applyQuaternion(q);
/** Najmniejsza odległość dwóch odcinków. */
function apart(a, b, c, d) {
  const u = b.clone().sub(a), v = d.clone().sub(c), w = a.clone().sub(c), A = u.dot(u), B = u.dot(v), C = v.dot(v), E = u.dot(w), F = v.dot(w), X = A * C - B * B, sat = (x) => Math.min(1, Math.max(0, x));
  let s = X < 1e-9 ? 0 : sat((B * F - C * E) / X); const t = sat((B * s + F) / C); s = sat((B * t - E) / A); return w.addScaledVector(u, s).addScaledVector(v, -t).length();
}
/** Przejazd z miernikiem; wartości w centymetrach i stopniach. */
function meter(world, input, { v = 12, T = 6 } = {}) {
  const M = { n: 0, gap: 0, deep: 0, cross: 0, body: 0, jumpCm: 0, turn: 0, shake: 0, wide: 0, falls: 0 }, g = {}; let cur = null, prev = null, bend = null, now = null; const hist = [[], []];
  const skier = ghost((P, Q, i) => { cur = { p: P.map((x) => x.clone()), q: Q.map((x) => x.clone()), v: now && [11, 12].map((k) => now.B.v[k].clone()) }; bend = i.bend; });
  const r = ride(world, { v, T, skier, input, jitter: true, each: (t, P, dt) => {
    now = P.rider; if (!cur || P.crashed) return; const { p, q } = cur, R = P.rider, ski = []; M.n++;
    for (const e of [0, 1]) {
      const k = 11 + e, up = axis(q[k], 0, 1, 0), back = axis(q[k], 0, 0, 1);
      SOLE.forEach(([z, rise], j) => { const b = j === 0 ? bend[e * 2] : j === 6 ? bend[e * 2 + 1] : j === 1 ? bend[e * 2] * 0.5 : 0, c = p[k].clone().addScaledVector(back, z).addScaledVector(up, rise + b); world.ground(c.x, c.z, g); M.deep = Math.max(M.deep, (g.h - c.y) * g.ny * 100); });
      M.gap = Math.max(M.gap, axis(q[k], ...DIM.ankle).add(p[k]).distanceTo(axis(q[9 + e], 0, -DIM.shin, 0).add(p[9 + e])) * 100);
      ski.push([p[k].clone().addScaledVector(back, -0.9), p[k].clone().addScaledVector(back, 0.7)]);
      const H = hist[e]; H.push(q[k]); if (H.length > 5) H.shift();
      if (H.length === 5) { // drganie: kierunek obrotu zmienia się w każdej z trzech kolejnych klatek
        const J = [1, 2, 3].map((j) => { const d = H[j - 1].clone().slerp(H[j + 1], 0.5).invert().multiply(H[j]), s = (d.w < 0 ? -2 : 2) * DEG; return [d.x * s, d.y * s, d.z * s]; });
        if ([0, 1, 2].some((c) => J[0][c] * J[1][c] < 0 && J[1][c] * J[2][c] < 0 && Math.min(...J.map((x) => Math.abs(x[c]))) > 0.4)) M.shake++;
      }
      if (prev) { M.jumpCm = Math.max(M.jumpCm, p[k].clone().sub(prev.p[k]).addScaledVector(R.B.v[k], -dt / 2).addScaledVector(prev.v?.[e] || R.B.v[k], -dt / 2).length() * 100); M.turn = Math.max(M.turn, (prev.q[k].angleTo(q[k]) * DEG) / dt / 60); }
    }
    if (apart(...ski[0], ...ski[1]) < 0.085) M.cross++;
    for (const e of [0, 1]) { const o = 1 - e, knee = p[9 + o], foot = axis(q[9 + o], 0, -0.36, 0).add(knee); if (Math.min(apart(...ski[e], knee, foot) - 0.06, apart(...ski[e], p[7 + o], knee) - 0.075, apart(...ski[e], p[0], p[1]) - 0.14, apart(...ski[e], p[2], p[2].clone().add(V(0, 0.01))) - 0.13) < -0.01) M.body++; }
    if (!R.air) M.wide = Math.max(M.wide, p[11].distanceTo(p[12]) * 100); prev = cur;
  } });
  M.falls = r.falls; return M;
}
const wave = (t, p) => { const s = Math.sin((t / p) * Math.PI); return Math.sign(s) * Math.min(1, Math.abs(s) * 4); };
const fly = (stick, hold) => (t, P) => { const u = -P.rider.B.com.z - 40, L = P.world.ramp.L; return P.rider.air && u > L - 1 ? (P.rider.airT < hold ? stick : {}) : u > -12 && u < L - 2.8 ? { crouch: 1 } : u > L - 3.2 && u < L + 4 ? stick : {}; };
const RUNS = {
  'jazda na wprost': [slope(14), () => ({}), { v: 12 }],
  'slalom': [slope(14), (t) => ({ lx: t < 0.3 ? 0 : wave(t, 0.9) }), { v: 10 }],
  'szybkie zmiany krawędzi': [slope(14), (t) => ({ lx: t < 0.3 ? 0 : wave(t, 0.6) }), { v: 15 }],
  'carving': [slope(14), (t) => ({ lx: t < 0.3 ? 0 : wave(t, 1.8) }), { v: 18 }],
  'garby': [slope(12, { bump: 0.12, wave: 7 }), (t) => ({ lx: Math.sin(t * 2) * 0.5 }), { v: 14 }],
  'pług i hockey stop': [slope(14), (t) => (t % 4 < 2 ? { ly: -1 } : t % 4 < 3 ? { ly: -0.8, lx: 1 } : {}), { v: 13 }],
  'skok': [slope(13, { ramp: 'mega', at: 40 }), fly({}, 0), { v: 20 }],
  'backflip': [slope(13, { ramp: 'big', at: 40 }), fly({ ry: -1 }, 0.6), { v: 18 }],
  'chwyt z obrotem': [slope(13, { ramp: 'mega', at: 40 }), fly({ rx: 1, grabR: 1, ly: -1 }, 0.8), { v: 19 }],
  'shifty': [slope(13, { ramp: 'mega', at: 40 }), fly({ lx: -1 }, 1), { v: 19 }],
};
for (const [name, [world, input, opt]] of Object.entries(RUNS)) test(`narty: ${name}`, () => {
  const M = meter(world, input, opt), braking = name.includes('pług'), say = JSON.stringify(M, (k, x) => (typeof x === 'number' ? +x.toFixed(2) : x));
  assert.deepEqual(M.falls, [], say); assert.ok(M.gap < 0.5, `but odkleja się od nogi: ${say}`); assert.ok(M.deep < 10, `narta wchodzi w śnieg: ${say}`);
  assert.ok(M.body === 0, `narta przenika ciało: ${say}`); assert.ok(M.cross / M.n < (braking ? 0.08 : 0.01), `narty wchodzą na siebie: ${say}`);
  assert.ok(M.jumpCm < 12, `narta przeskakuje: ${say}`); assert.ok(M.turn < 18, `narta gwałtownie zmienia kąt: ${say}`); assert.ok(M.shake / M.n < (name === 'garby' ? 0.06 : 0.03), `narty drgają: ${say}`); if (!braking) assert.ok(M.wide < 75, `nogi się rozjeżdżają: ${say}`);
});
// Na wysokich garbach jeden przejazd to przypadek (narta raz trafi w zbocze, raz w grzbiet), dlatego liczy się średnia z ośmiu
test('narty: garby, średnio z ośmiu przejazdów bez drgań', () => {
  let shake = 0, n = 0; for (const [bump, v] of [[0.06, 14], [0.09, 12], [0.12, 12], [0.12, 14]]) for (const g of [0.3, 0.5]) { const M = meter(slope(12, { bump, wave: 7 }), (t) => ({ lx: Math.sin(t * 2) * g }), { v }); assert.deepEqual(M.falls, []); shake += M.shake; n += M.n; }
  assert.ok(shake / n < 0.025, `drgania w ${((shake / n) * 100).toFixed(1)}% klatek`);
});
