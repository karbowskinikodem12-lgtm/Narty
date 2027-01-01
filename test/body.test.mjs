// Ciało na obrazie, klatka po klatce: stawy, przenikanie części ciała, przeskoki, upadki i wstawanie bez przestawiania narciarza.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIM } from '../src/phys/body.js';
import { DEG, V, slope, track, ride, ghost } from './lab.mjs';

const NAMES = ['miednica', 'klatka', 'głowa', 'ramię L', 'ramię P', 'przedramię L', 'przedramię P', 'udo L', 'udo P', 'goleń L', 'goleń P', 'narta L', 'narta P', 'kręgosłup', 'stopa L', 'stopa P'];
const at = (S, i, a) => V(...a).applyQuaternion(S.q[i]).add(S.p[i]), side = (e, a) => [e ? a[0] : -a[0], a[1], a[2]];
/** Najmniejsza odległość dwóch odcinków. */
function apart(a, b, c, d) {
  const u = b.clone().sub(a), v = d.clone().sub(c), w = a.clone().sub(c), A = u.dot(u), B = u.dot(v), C = v.dot(v), E = u.dot(w), F = v.dot(w), X = A * C - B * B, sat = (x) => Math.min(1, Math.max(0, x));
  let s = X < 1e-9 ? 0 : sat((B * F - C * E) / X); const t = sat((B * s + F) / C); s = sat((B * t - E) / A); return w.addScaledVector(u, s).addScaledVector(v, -t).length();
}
/** Połączenia: [część, część, punkt na pierwszej, punkt na drugiej]. */
const JOINTS = [[0, 13, DIM.lumP, DIM.lumS || [0, 0, 0]], [13, 1, DIM.thoS, DIM.thoC], [1, 2, DIM.neckC, DIM.neckH]], O = [0, 0, 0]; for (const e of [0, 1]) JOINTS.push([1, 3 + e, side(e, DIM.shoulder), O], [3 + e, 5 + e, [0, -DIM.arm, 0], O], [0, 7 + e, side(e, DIM.hip), O], [7 + e, 9 + e, [0, -DIM.thigh, 0], O], [9 + e, 14 + e, [0, -DIM.shin, 0], DIM.ankle], [14 + e, 11 + e, O, O]);
/** Wnętrze części ciała: odcinek i promień (cm od środka do skóry). */
const CORE = { 0: [[0, -0.03, 0], [0, 0.05, 0], 0.13], 1: [[0, 0.02, 0], [0, 0.15, 0], 0.13], 2: [[0, 0.03, 0], [0, 0.08, 0], 0.105] }; for (const e of [0, 1]) Object.assign(CORE, { [3 + e]: [[0, -0.12, 0], [0, -0.29, 0], 0.042], [5 + e]: [[0, -0.03, 0], [0, -0.29, 0], 0.036], [7 + e]: [[0, -0.08, 0], [0, -0.36, 0], 0.07], [9 + e]: [[0, -0.05, 0], [0, -0.32, 0], 0.055] });
const PAIRS = [[7, 8], [9, 10], [5, 6]]; for (const e of [0, 1]) PAIRS.push([3 + e, 1], [3 + e, 2], [5 + e, 0], [5 + e, 1], [5 + e, 2], [5 + e, 7], [5 + e, 8], [5 + e, 9], [5 + e, 10], [7 + e, 1], [7 + e, 2], [9 + e, 1], [9 + e, 2], [9 + e, 8 - e]);

/** Przejazd z miernikiem: rozsunięcie stawów i przenikanie (cm), przeskok położenia (cm) i kąta (°) na klatkę. */
function meter(world, input, { v = 12, T = 6, assist = true, setup } = {}) {
  const M = { gap: 0, pen: 0, where: '', jump: 0, turn: 0, fallen: 0, moved: [], up: null }; let cur = null, prev = null, t0 = null; const skier = ghost((p, q) => { cur = { p: p.map((x) => x.clone()), q: q.map((x) => x.clone()) }; });
  const r = ride(world, { T, skier, assist, input, jitter: true, setup: (P) => { P.cb.recover = (m) => M.moved.push(m); P.place(0, 0, 0, v); setup?.(P); }, each: (t, P, dt) => {
    if (!cur) return; const B = P.rider.B; cur.v = B.v.map((x) => x.clone()); if (P.crashed) { M.fallen++; t0 ??= t; } else if (t0 !== null && !P.rider.rise && P.rider.load > 200) M.up ??= t - t0;
    for (const [a, b, x, y] of JOINTS) M.gap = Math.max(M.gap, at(cur, a, x).distanceTo(at(cur, b, y)) * 100);
    for (const [a, b] of PAIRS) { const [a0, a1, ra] = CORE[a], [b0, b1, rb] = CORE[b], d = (ra + rb - apart(at(cur, a, a0), at(cur, a, a1), at(cur, b, b0), at(cur, b, b1))) * 100; if (d > M.pen) { M.pen = d; M.where = `${NAMES[a]}–${NAMES[b]} w ${t.toFixed(1)} s`; } }
    if (prev) for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13]) { M.jump = Math.max(M.jump, cur.p[i].clone().sub(prev.p[i]).addScaledVector(cur.v[i], -dt / 2).addScaledVector(prev.v[i], -dt / 2).length() * 100); M.turn = Math.max(M.turn, (prev.q[i].angleTo(cur.q[i]) * DEG) / dt / 60); }
    prev = cur; cur = null; M.y = P.rider.B.p[0].y;
  } });
  return Object.assign(M, { falls: r.falls, P: r.P, say: `rozsunięcie ${M.gap.toFixed(2)} cm, przenikanie ${M.pen.toFixed(1)} cm (${M.where}), przeskok ${M.jump.toFixed(1)} cm, kąt ${M.turn.toFixed(0)}°, upadki ${r.falls}` });
}
const fly = (stick, hold) => (t, P) => { const u = -P.rider.B.com.z - 40, L = P.world.ramp.L; return P.rider.air && u > L - 1 ? (P.rider.airT < hold ? stick : {}) : u > -12 && u < L - 2.8 ? { crouch: 1 } : u > L - 3.2 && u < L + 4 ? stick : {}; };
const trip = (how, when) => (P) => { const up = P.update.bind(P); let t = 0, done = false; P.update = (dt, i) => { t += dt; if (t > when && !done) { done = true; P.rider.lost = how; P.rider.fall(); } up(dt, i); }; };

const big = slope(13, { ramp: 'big', at: 40 }), AIR = { 'skok': {}, 'backflip': { ry: -1 }, 'frontflip': { ry: 1 }, 'obrót': { rx: 1 }, 'chwyt Safety': { grabL: 1 }, 'chwyt Mute': { grabR: 1, lx: -1 }, 'chwyt Japan': { grabR: 1, lx: -1, ly: -1 }, 'Tail z obrotem': { grabR: 1, ly: -1, rx: 1 }, 'Spread Eagle': { grabL: 1, grabR: 1 }, 'nogi w bok': { lx: -1 } };
for (const assist of [false, true]) test(`ciało w locie: stawy trzymają, a ręce i nogi nie przechodzą przez tułów (asysta ${assist ? 'HIGH' : 'OFF'})`, () => {
  for (const [name, stick] of Object.entries(AIR)) { const M = meter(big, fly(stick, stick.ry || stick.rx ? 0.35 : 0.8), { v: 18, T: 5, assist }); assert.ok(M.gap < 1, `${name}: ${M.say}`); assert.ok(M.pen < 2.5, `${name}: ${M.say}`); assert.ok(M.jump < 12, `${name}: ${M.say}`); assert.ok(M.turn < 30, `${name}: ${M.say}`); }
});
const FALL = { 'na wprost, twardy śnieg': [slope(14), 'front', 18], 'w tył': [slope(14), 'back', 14], 'na bok, puch': [slope(16, { pw: 1 }), 'side', 16], 'na lodzie': [slope(18, { ic: 1 }), 'side', 20], 'na muldach': [slope(14, { ru: 1 }), 'front', 14], 'przy małej prędkości': [slope(8), 'back', 4] };
for (const [name, [world, how, v]] of Object.entries(FALL)) test(`upadek ${name}: ciało zachowuje się jak ciało, a narciarz wstaje tam, gdzie leży`, () => {
  const M = meter(world, () => ({}), { v, T: 8, setup: trip(how, 0.6) }); assert.ok(M.fallen > 20, 'był upadek'); assert.ok(M.gap < 1.5, M.say); assert.ok(M.pen < 5, M.say); assert.ok(M.jump < 15, `przeskok: ${M.say}`); assert.ok(M.turn < 50, `szarpnięcie: ${M.say}`);
  assert.deepEqual(M.moved, [false], 'wstał sam, bez przestawiania na trasę'); assert.ok(M.up !== null && M.up < 6, `wstał po ${M.up} s`);
});
test('upadek pod skocznią: bok skoczni zatrzymuje ciało, a nie wyrzuca go w powietrze', () => {
  const world = track('alp3', 'freeride'), g = {}; for (const r of world.ramps.filter((q) => !q.box && !q.mound && q.H > 1.8).slice(0, 4)) for (const k of [-1, 1]) {
    const c = Math.cos(r.yaw), s = Math.sin(r.yaw), u = r.L * 0.7, w = (r.W / 2 + 3) * k; let top = 0;
    const M = meter(world, (t, P) => { const p = P.rider.B.p[0]; if (P.crashed) { world.ground(p.x, p.z, g); top = Math.max(top, p.y - g.h + g.add); } return {}; }, { T: 7, setup: (P) => { P.place(r.x - s * u + c * w, r.z - c * u - s * w, r.yaw + k * 1.2, 9); trip('front', 0.1)(P); } });
    assert.ok(M.fallen > 20 && top < 1.7, `skocznia ${r.d.toFixed(0)} m: ciało uniosło się ${top.toFixed(1)} m nad stok`); assert.ok(M.jump < 15, M.say); assert.deepEqual(M.moved, [false]);
  }
});
test('upadek na stojąco: ciało naprawdę się kładzie, a nie zawisa zgięte nad nartami', () => {
  for (const how of ['front', 'back', 'side', 'hit']) for (const v of [4, 12, 20]) { let t0 = null, lie = null; ride(slope(14), { v, T: 4, setup: (P) => { P.place(0, 0, 0, v); trip(how, 0.8)(P); }, each: (t, P) => { if (!P.crashed) return; t0 ??= t; if (P.rider.hit.trunk > 50) { lie = t - t0; return false; } } }); assert.ok(lie !== null && lie < 1.2, `${how}, ${v} m/s: tułów na śniegu po ${lie?.toFixed(2)} s`); }
});
test('siatka ochronna zatrzymuje ciało i narty, a otarcie o nią nie przewraca', () => {
  const world = track('lodowiec', 'freeride'), c = world.course, n = world.nets.find((q) => q.d0 > 20 && q.d0 < 200), d = (n.d0 + n.d1) / 2 - 12;
  for (const [angle, v] of [[8, 12], [35, 14], [60, 10], [35, 24]]) { let out = 0, bend = 0; const r = ride(world, { T: 3.5, setup: (P) => P.place(c.x(d) + n.s * (c.half(d) - 2.5), -d, c.yaw(d) - (n.s * angle) / DEG, v), each: (t, P) => { bend = Math.max(bend, P.rider.netIn); for (const q of P.rider.B.p) { if (-q.z > n.d1) return false; out = Math.max(out, n.s * (q.x - c.x(-q.z)) - c.half(-q.z) - 2.2); } } }); assert.ok(out < 0.9, `${angle}°, ${v} m/s: ${out.toFixed(2)} m za siatką`); if (angle > 30) assert.ok(bend > 0.1, 'siatka się ugina'); else assert.deepEqual(r.falls, []); }
});
test('upadek: narty stykają się ze sobą, ale w siebie nie wchodzą', () => {
  for (const [stick, hold] of [[{ ry: -1 }, 0.75], [{ rx: 1 }, 0.25], [{ ry: -1 }, 9]]) { let deep = 0; ride(big, { v: 18, T: 7, assist: false, input: fly(stick, hold), each: (t, P) => { const { w, b } = P.rider.B; for (let i = 0; i < b[11].numColliders(); i++) for (let j = 0; j < b[12].numColliders(); j++) w.contactPair(b[11].collider(i), b[12].collider(j), (m) => { for (let k = 0; k < m.numContacts(); k++) deep = Math.max(deep, -m.contactDist(k) * 100); }); } }); assert.ok(deep < 1.5 /* chwilowy szczyt twardego zderzenia bezwładnych nóg */, `narta w narcie ${deep.toFixed(2)} cm`); }
});
