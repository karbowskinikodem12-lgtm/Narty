// Asysta: cztery poziomy na jednym silniku. Bez niej narciarz też słucha gałek przez cały lot, a z nią nic nie dzieje się samo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ASSIST } from '../src/data.js';
import { DEG, slope, track, ride, jump, pilot } from './lab.mjs';

const park = track('trickpark'), LEVELS = Object.values(ASSIST), OFF = ASSIST.off;
/** Skok z wejściem opisanym funkcją (czas od progu, gracz); zwraca zapis obrotów i ustawienia ciała. */
function fly(stick, assist, T = 1.2) {
  const log = [], r = jump(park, {}, 9, { assist, each: (t, P) => { const A = P.rider.air3; if (t < T) log.push({ t, spin: P.spin * DEG, flip: P.flip * DEG, wu: A.w.dot(A.u) * DEG, ws: A.w.dot(A.s) * DEG, tilt: Math.acos(Math.min(1, A.u.y)) * DEG }); } });
  if (!stick) return { log, r };
  const L = [], q = jump(park, (t) => stick(t), 9, { assist, each: (t, P) => { const A = P.rider.air3; if (t < T) L.push({ t, spin: P.spin * DEG, flip: P.flip * DEG, wu: A.w.dot(A.u) * DEG, ws: A.w.dot(A.s) * DEG, tilt: Math.acos(Math.min(1, A.u.y)) * DEG }); } }); return { log: L, r: q };
}
const at = (L, t) => L.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));

test('asysta: gałka obraca ciało tak samo szybko na każdym poziomie (jeden silnik)', () => {
  for (const stick of [{ rx: 1 }, { ry: -1 }]) { const W = LEVELS.map((a) => { const L = fly((t) => (t > 0.1 && t < 0.8 ? stick : {}), a, 1).log; return Math.max(...L.map((x) => Math.abs(stick.rx ? x.wu : x.ws))); }); assert.ok(Math.min(...W) > 300, `tempo ${W.map((x) => x.toFixed(0))}°/s`); assert.ok(Math.max(...W) / Math.min(...W) < 1.12, `tempo ${W.map((x) => x.toFixed(0))}°/s`); }
});
test('asysta: bez gałek nie robi żadnego triku', () => { for (const a of LEVELS) { const { log } = fly(null, a, 1.6), s = Math.max(...log.map((x) => Math.abs(x.spin))), f = Math.max(...log.map((x) => Math.abs(x.flip))); assert.ok(s < 40 && f < 60, `asysta ${a}: obrót ${s.toFixed(0)}°, salto ${f.toFixed(0)}°`); } });
test('asysta: na śniegu nie skręca za gracza', () => {
  for (const a of LEVELS) { const r = ride(slope(14), { v: 12, T: 5, assist: a }), x = Math.abs(r.P.pos.x); assert.ok(x < 1.5, `asysta ${a}: zjechał ${x.toFixed(1)} m w bok`); }
  const R = LEVELS.map((a) => { let h = 0; ride(slope(12), { v: 12, T: 2.5, assist: a, input: (t) => (t > 0.4 ? { lx: 0.7 } : {}), each: (t, P) => { h = Math.atan2(P.vel.x, -P.vel.z) * DEG; } }); return h; }); assert.ok(Math.min(...R) > 25, `każdy poziom skręca w stronę gałki: ${R.map((x) => x.toFixed(0))}°`); // z asystą ta sama gałka może położyć ciało głębiej, bo ma się czym podeprzeć, więc łuk jest ciaśniejszy, ale nigdy bez gałki
  assert.ok(Math.max(...R) < 80 && R.every((x, i) => !i || x > R[i - 1] - 3), `wyższy poziom tylko pogłębia ten sam skręt: ${R.map((x) => x.toFixed(0))}°`);
});
test('asysta OFF: w locie można zacząć obrót, zatrzymać go kontrą i poprawić go stuknięciem', () => {
  for (const [ax, w, ang] of [['rx', 'wu', 'spin'], ['ry', 'ws', 'flip']]) {
    const { log } = fly((t) => (t > 0.3 && t < 0.6 ? { [ax]: 1 } : t > 0.6 && t < 0.86 ? { [ax]: -1 } : {}), OFF, 1.3), go = Math.abs(at(log, 0.6)[w]), stop = Math.abs(at(log, 0.98)[w]); assert.ok(go > 150, `${ax}: rozpędzenie do ${go.toFixed(0)}°/s`); assert.ok(stop < go * 0.4, `${ax}: po kontrze ${stop.toFixed(0)}°/s`);
    const turn = (T) => { const L = fly((t) => (t > 0.3 && t < 0.3 + T ? { [ax]: 1 } : {}), OFF, 1.3).log; return Math.abs(at(L, 1.1)[ang] - at(L, 0.3)[ang]); }, z = turn(0), a = Math.abs(turn(0.13) - z), b = Math.abs(turn(0.28) - z); assert.ok(a > 5 && a < 60 && b > a * 1.8, `${ax}: stuknięcie ${a.toFixed(0)}°, dłużej ${b.toFixed(0)}°`);
  }
});
test('asysta OFF: lewa gałka szybciej prostuje przechylone ciało', () => {
  const lean = (fix) => { let side = 0; const L = fly((t) => { if (t < 0.25) return { lx: 1 }; return fix ? { lx: -1 } : {}; }, OFF, 0.9).log; side = Math.max(...L.filter((x) => x.t < 0.4).map((x) => x.tilt)); return [side, at(L, 0.7).tilt]; };
  const a = lean(false), b = lean(true); assert.ok(b[1] <= a[1] + 4, `bez gałki ${a[1].toFixed(0)}°, z gałką ${b[1].toFixed(0)}°`);
});

const GOALS = [{}, { y: 180 }, { y: 360 }, { y: -540 }, { p: 360 }, { p: -360 }];
/** Jaka część skoków się udaje. Dwanaście skoków to za mało, żeby ocenić jazdę bez asysty, więc tam liczy się więcej prędkości. */
const score = (a, skill, type, speeds = [15, 17]) => { let n = 0, m = 0; for (const g of GOALS) for (const v of speeds) { m++; const why = pilot(park, v, g, { assist: a, skill, type }); n += !why; if (process.env.V) console.log(a, v, g, skill, why); } return n / m; };
test('asysta: gracz, który steruje, ląduje także bez niej', () => { const MORE = [14.5, 15, 15.5, 16, 16.5, 17, 17.5], S = LEVELS.map((a) => score(a, true, null, a ? undefined : MORE)), B = score(OFF, true, 'big', MORE); assert.ok(B >= 0.75, `OFF na zwykłej skoczni ${(B * 100).toFixed(0)}%`); assert.ok(S[0] >= 0.5, `OFF na największej ${(S[0] * 100).toFixed(0)}%`); assert.ok(S[3] >= S[0] - 0.09 && S[3] >= 0.8, `poziomy ${S.map((x) => (x * 100).toFixed(0))}%`); });
test('asysta: im wyższy poziom, tym więcej wybacza', () => { const S = LEVELS.map((a) => score(a, false)); assert.ok(S[3] >= S[0] + 0.15, `gracz, który nie poprawia ustawienia: ${S.map((x) => (x * 100).toFixed(0))}%`); assert.ok(S[2] >= S[0] && S[3] >= S[1] - 0.09, `${S.map((x) => (x * 100).toFixed(0))}%`); });
