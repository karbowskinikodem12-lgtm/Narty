// Lądowania: czyste się układa, niedokręcone albo bokiem kończy się upadkiem, a asysta pomaga, lecz nie ratuje wszystkiego.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEG, REST, V, slope, track, ride, jump } from './lab.mjs';

const park = track('trickpark');
/** Zrzut z wysokości `h` w zadanym ustawieniu: pochylenie w bok, obrót nart i obrót w osi salta (stopnie). */
function drop({ side = 0, yaw = 0, pitch = 0, h = 1.2, v = 12, assist = true }) {
  let low = 9, bounce = 0, landed = null, settle = null; const world = slope(14);
  const r = ride(world, { T: 3, assist, setup: (P) => { P.place(0, 0, 0, v); const B = P.rider.B, c = B.com.clone(), q = P.rider.tq[0].clone().identity(); q.setFromAxisAngle(V(0, 1), yaw / DEG).multiply(q.clone().setFromAxisAngle(V(1), pitch / DEG)).multiply(q.clone().setFromAxisAngle(V(0, 0, 1), side / DEG)); B.p.forEach((p, i) => { p.sub(c).applyQuaternion(q).add(c).add(V(0, h)); B.q[i].premultiply(q); B.b[i].setTranslation(p, true); B.b[i].setRotation(B.q[i], true); }); },
    each: (t, P) => { const R = P.rider; if (!R.air && t > 0.1) landed ??= t; if (landed !== null) { low = Math.min(low, R.hipS); if (R.air && t > landed + 0.12) bounce++; if (settle === null && t > landed + 0.1 && Math.abs(R.vn) < 0.4 && !R.air) settle = t - landed; } } });
  return { fall: r.falls[0] ?? null, landed, low, bounce, settle };
}
test('lądowanie: na wprost ugina nogi tym mocniej, im wyższy zrzut, nie odbija się i szybko się uspokaja', () => {
  const R = [0.6, 1.2, 2, 3, 5].map((h) => [h, drop({ h })]); for (const [h, r] of R) { assert.equal(r.fall, null, `z ${h} m: ${r.fall}`); assert.ok(r.landed !== null); assert.ok(r.bounce < 8, `z ${h} m odbicie przez ${r.bounce} klatek`); assert.ok(r.settle < 0.4, `uspokojenie po ${r.settle?.toFixed(2)} s`); }
  for (let i = 1; i < R.length; i++) assert.ok(R[i][1].low < R[i - 1][1].low, 'większa wysokość, głębsze ugięcie'); assert.ok(R[4][1].low < R[0][1].low - 0.1);
});
test('lądowanie: małe błędy narciarz poprawia sam, także bez asysty', () => {
  for (const assist of [true, false]) for (const e of [{ side: 10 }, { side: -10 }, { yaw: 12 }, { yaw: -12 }, { pitch: 12 }, { pitch: -12 }]) assert.equal(drop({ ...e, h: 0.8, assist }).fall, null, `${JSON.stringify(e)}, asysta ${assist}`);
});
test('lądowanie: bez asysty na boku, na plecach i na głowie zawsze jest upadkiem', () => { for (const e of [{ side: 80 }, { side: -80 }, { pitch: 100 }, { pitch: -100 }, { pitch: 180 }]) assert.notEqual(drop({ ...e, h: 0.8, assist: false }).fall, null, JSON.stringify(e)); });
test('lądowanie: niedokręcone salto kończy się upadkiem', () => { const r = jump(park, (t) => (t < 0.35 ? { ry: -1 } : { ry: 1 }), 9, { assist: false }); assert.notEqual(r.fall, null, r.title); });
test('lądowanie: tyłem po 180 jest czyste i jazda trwa dalej', () => {
  const r = jump(park, { rx: 1 }, 0.1); assert.equal(r.fall, null); assert.equal(r.trick.deg, 180, r.title);
  for (let i = 0; i < 120; i++) r.P.update(1 / 60, REST); assert.ok(!r.P.crashed && r.P.speed > 8, `prędkość ${r.P.speed.toFixed(1)}`); assert.equal(r.P.rider.dir, -1, 'narciarz jedzie tyłem');
});
