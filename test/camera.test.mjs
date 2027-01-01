// Kamera przy dużej prędkości: nie przenosi na obraz nierówności śniegu, a na równym stoku, garbach i w locie nie zostaje w tyle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { slope, track, jump, ride, DEG, FRAME, V } from './lab.mjs';
import { Game } from '../src/game.js';
import { CameraRig, TPP, SHOTS, viewOf } from '../src/camera.js';
import { profile, CAM_DEFAULTS } from '../src/save.js';
import { BONE } from '../src/skier.js';

/** Jazda po stoku z falami; zwraca odchyłkę (cm) narciarza i punktu kamery od równej linii stoku. */
function run(deg, opt, v, T = 4) {
  const w = slope(deg, opt), s = Math.tan(deg / DEG), g = { g: { world: { terrain: { height: (x, z) => w.ground(x, z, {}).h } } }, T: {} }, a = [], b = []; let n = 0;
  ride(w, { v, T, assist: 0.67, each: (t, P) => { g.g.player = P; const A = CameraRig.prototype.anchor.call(g, 1 / 60, n++ === 0, Math.hypot(P.vel.x, P.vel.z)); if (t > 1) { a.push((P.pos.y - P.pos.z * s) * 100); b.push((A.y - P.pos.z * s) * 100); } } });
// tylko drgania: odchyłka od średniej z pół sekundy
  const rms = (L) => { let e = 0, n = 0; for (let i = 15; i < L.length - 15; i++) { let m = 0; for (let j = -15; j <= 15; j++) m += L[i + j] / 31; e += (L[i] - m) ** 2; n++; } return Math.sqrt(e / n); }; return { rider: rms(a), cam: rms(b), gap: Math.max(...a.map((q, i) => Math.abs(q - b[i]))) };
}
test('kamera: fale śniegu przy 90–130 km/h prawie znikają z obrazu', () => { for (const [wave, bump] of [[6, 0.03], [9, 0.05], [13, 0.08]]) for (const v of [25, 35]) { const r = run(24, { bump, wave }, v); assert.ok(r.cam < r.rider * 0.4, `fala ${wave} m, ${v} m/s: narciarz ${r.rider.toFixed(1)} cm, kamera ${r.cam.toFixed(1)} cm`); } });
test('kamera: na równym stoku trzyma się dokładnie narciarza', () => { const r = run(24, {}, 30); assert.ok(r.gap < 0.5, `${r.gap.toFixed(2)} cm`); });

// ---------------------------------------------------------------- CAŁA KAMERA BEZ GRAFIKI
const S = profile.d.settings, set = (o = {}) => Object.assign(S, CAM_DEFAULTS, { camera: 'chase', camTp: 'chase', filmShot: 'auto', speedFx: true }, o);
/** Ten sam kod kamery co w grze, podpięty do gracza bez modelu. `step` liczy jedną klatkę i zwraca kamerę. */
function rig(w, deg) {
  const world = w.height ? w : { height: (x, z) => w.ground(x, z, {}).h, near: () => [], course: { slope: () => Math.tan(deg / DEG) }, terrain: { height: (x, z) => w.ground(x, z, {}).h } };
  const g = { world, time: 0, punch: 0, state: 'ride', camYaw: 0, orb: { y: 0, p: 0, t: 0 }, input: { look: { x: 0, y: 0, held: false } }, feel: { a: 0, l: 0, sp: 0, yaw: 0 }, spray: { emit() {} }, passed: new Map(), camera: { aspect: 16 / 9 }, skier: { bones: [] } };
  g.skier.bones[BONE.head] = { getWorldPosition: (v) => v.copy(g.player.P[2]) }; const r = (g.rig = new CameraRig(g)); let first = true;
  r.step = (P, dt = FRAME) => { g.player = P; g.time += dt; Game.prototype.rush.call(g, dt, P, 1); r.ride(dt, first); first = false; return r; }; return r;
}
const dir = (q) => V(0, 0, -1).applyQuaternion(q), up = (q) => V(0, 1, 0).applyQuaternion(q), fin = (r) => [...r.pos.toArray(), ...r.q.toArray(), r.fov].every(Number.isFinite), ang = (a, b) => Math.acos(Math.min(1, Math.abs(a.dot(b)))) * 2 * DEG;
/** Drżenie obrazu (stopnie): obrót kamery między klatkami po odjęciu płynnego ruchu. */
const shiver = (L) => { let e = 0, n = 0; for (let i = 2; i < L.length; i++) { const a = L[i - 2].clone().invert().multiply(L[i - 1]), b = L[i - 1].clone().invert().multiply(L[i]); e += ang(a, b) ** 2; n++; } return Math.sqrt(e / n); };
const go = (cam, deg, opt, v, T, input = () => ({}), each = () => {}) => { set(cam); const w = slope(deg, opt), r = rig(w, deg), Q = []; ride(w, { v, T, assist: 0.67, input, each: (t, P) => { r.step(P); assert.ok(fin(r), 'kamera ma poprawne liczby'); Q.push(r.q.clone()); each(t, P, r); } }); return { r, Q }; };

test('POV: przy 110 km/h po nierównym stoku obraz nie telepie, a suwak drgań naprawdę działa', () => {
  const m = (cam) => shiver(go({ camera: 'fpp', ...cam }, 24, { bump: 0.05, wave: 9 }, 30, 4).Q.slice(60)), base = m({}), none = m({ camShake: 0 }), lots = m({ camShake: 2, camStab: 0 });
  assert.ok(base < 0.06, `drżenie ${base.toFixed(3)}° na klatkę`); assert.ok(none <= base && lots > base * 1.5, `0%: ${none.toFixed(3)}, 100%: ${base.toFixed(3)}, 200% bez stabilizacji: ${lots.toFixed(3)}`); assert.ok(lots < 0.5, `nawet maksimum jest do zniesienia: ${lots.toFixed(3)}`);
});
test('POV: w skręcie patrzy tam, dokąd jadą narty, i kładzie horyzont do środka łuku', () => {
  for (const s of [-1, 1]) { const roll = (cam) => { let m = 0, far = 0, n = 0; go({ camera: 'fpp', ...cam }, 16, {}, 15, 3.2, (t) => ({ lx: t > 0.8 ? s * 0.55 : 0 }), (t, P, r) => { if (t < 1.6 || P.crashed) return; const d = dir(r.q), a = Math.atan2(-d.x, -d.z), b = Math.atan2(-P.vel.x, -P.vel.z), side = V(1, 0, 0).applyQuaternion(r.q).y; far = Math.max(far, Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * DEG); m += Math.asin(side) * DEG; n++; }); return [m / n, far]; }, [a, far] = roll({}), [z] = roll({ camTilt: 0 }), [b] = roll({ camTilt: 2 });
    assert.ok(far < 22, `wzrok odjeżdża od kierunku jazdy o ${far.toFixed(0)}°`); assert.ok(-a * s > 1 && Math.abs(a) < 12, `skręt ${s}: przechył ${a.toFixed(1)}°`); assert.ok(Math.abs(z) < 0.8 && Math.abs(b) > Math.abs(a) * 1.5, `przechylenie 0% ${z.toFixed(1)}°, 200% ${b.toFixed(1)}°`); }
});
test('POV: obiektyw jest na wysokości głowy, a pole widzenia rośnie z prędkością', () => {
  const at = (v) => { let f = 0, h = 0, n = 0; go({ camera: 'fpp' }, 20, {}, v, 1.4, () => ({}), (t, P, r) => { if (t > 0.9) { f += r.fov; h += r.pos.distanceTo(P.P[2]); n++; } }); return [f / n, h / n]; }, [f1, h1] = at(6), [f2, h2] = at(32);
  assert.ok(f2 > f1 + 4 && f2 < 105, `${f1.toFixed(0)}° → ${f2.toFixed(0)}°`); for (const h of [h1, h2]) assert.ok(h > 0.08 && h < 0.4, `obiektyw ${h.toFixed(2)} m od środka głowy`);
});
const park = track('trickpark', 'trick');
/** Skok z kamerą: największy obrót widoku względem patrzenia przed siebie w locie i to, co z niego zostało po lądowaniu. */
function trick(cam, stick, hold) { set(cam); const r = rig(park), o = { off: 0, tilt: 1, left: 0, nod: 0, r }; const j = jump(park, stick, hold, { each: (t, P) => { r.step(P); assert.ok(fin(r)); o.off = Math.max(o.off, 2 * Math.acos(Math.min(1, Math.abs(r.H.off.w))) * DEG); o.tilt = Math.min(o.tilt, up(r.q).y); } });
  assert.equal(j.fall, null, String(j.fall)); let last = null; r.land(6); for (let i = 0; i < 150; i++) { j.P.update(FRAME, { lx: 0, ly: 0, rx: 0, ry: 0, crouch: 0, grabL: 0, grabR: 0, jumpPressed: false }); if (j.P.air || j.P.crashed) break; r.step(j.P); o.nod = Math.min(o.nod, r.H.nod.x); const q = 2 * Math.acos(Math.min(1, Math.abs(r.H.off.w))) * DEG; if (last !== null) o.jump = Math.max(o.jump || 0, last - q); last = q; if (i > 70) o.left = Math.max(o.left, q); } return o; }
test('POV: salto i obrót widać z głowy, a po lądowaniu wzrok wraca na trasę', () => {
  for (const [n, st, h] of [['backflip', { ry: -1 }, 0.3], ['360', { rx: 1 }, 0.3]]) { const o = trick({ camera: 'fpp' }, st, h); assert.ok(o.off > 120, `${n}: widok obrócił się tylko o ${o.off.toFixed(0)}°`); assert.ok(o.left < 4, `${n}: 1,2 s po lądowaniu zostało ${o.left.toFixed(1)}°`); assert.ok((o.jump || 0) < 9, `${n}: skok obrazu ${o.jump?.toFixed(1)}° w klatce`); assert.ok(o.nod < -0.01 && o.nod > -0.16, `${n}: kiwnięcie ${(o.nod * DEG).toFixed(1)}°`); }
  const b = trick({ camera: 'fpp' }, { ry: -1 }, 0.3); assert.ok(b.tilt < -0.5, 'w salcie widać świat do góry nogami');
});
test('POV: „Stały horyzont” nie przewraca obrazu w trikach', () => { for (const [st, h] of [[{ ry: -1 }, 0.3], [{ rx: 1 }, 0.3]]) { const o = trick({ camera: 'fpp', povTrick: 'soft' }, st, h); assert.ok(o.tilt > 0.5, `horyzont ${o.tilt.toFixed(2)}`); assert.ok(o.off < 3, `obrót ${o.off.toFixed(0)}°`); } });

test('TPP: odległość i wysokość z ustawień, kamera nad śniegiem, narciarz w kadrze', () => {
  const m = (cam) => { let d = 0, h = 0, n = 0; go(cam, 18, {}, 14, 2.4, (t) => ({ lx: t > 1 ? 0.4 : 0 }), (t, P, r) => { const e = r.pos.y - r.pos.z * Math.tan(18 / DEG); assert.ok(e > 0.25, `kamera pod śniegiem: ${e.toFixed(2)}`); const c = V(P.pos.x, P.pos.y + 1, P.pos.z).sub(r.pos).normalize(); assert.ok(c.angleTo(dir(r.q)) * DEG < 26, 'narciarz poza kadrem'); if (t > 1.5) { d += r.pos.distanceTo(P.pos); h += e - (P.pos.y - P.pos.z * Math.tan(18 / DEG)); n++; } }); return [d / n, h / n]; };
  const a = m({}), far = m({ camDist: 2 }), near = m({ camDist: 0.6 }), high = m({ camHeight: 2 }); assert.ok(far[0] > a[0] * 1.6 && near[0] < a[0] * 0.8, `odległość ${near[0].toFixed(1)} / ${a[0].toFixed(1)} / ${far[0].toFixed(1)} m`); assert.ok(high[1] > a[1] + 1.2, `wysokość ${a[1].toFixed(1)} → ${high[1].toFixed(1)} m`); for (const k of Object.keys(TPP)) m({ camera: k });
});
test('TPP: skok z kamerą zza pleców pokazuje narciarza i miejsce lądowania', () => { set(); const r = rig(park); let bad = 0, n = 0; const j = jump(park, { rx: 1 }, 0.3, { each: (t, P) => { r.step(P); assert.ok(fin(r)); const c = V(P.pos.x, P.pos.y + 0.9, P.pos.z).sub(r.pos); if (c.normalize().angleTo(dir(r.q)) * DEG > r.fov * 0.5) bad++; n++; } }); assert.equal(j.fall, null); assert.ok(n > 40 && bad === 0, `${bad} z ${n} klatek bez narciarza`); });
test('film: reżyser zmienia ujęcia, każde pokazuje narciarza, a stałe ujęcie zostaje wybrane', () => {
  const seen = new Set(); let cuts = 0; go({ camera: 'film' }, 12, {}, 12, 26, (t) => ({ lx: Math.sin(t) * 0.35 }), (t, P, r) => { seen.add(r.F.shot); if (r.cut && t > 0.1) cuts++; const c = V(P.pos.x, P.pos.y + 0.95, P.pos.z).sub(r.pos), d = c.length(); assert.ok(d > 1.5 && d < 60, `${r.F.shot}: ${d.toFixed(1)} m`); assert.ok(c.normalize().angleTo(dir(r.q)) * DEG < 26, `${r.F.shot}: narciarz poza kadrem`); });
  assert.ok(seen.size >= 4 && cuts >= 3 && cuts < 14, `ujęcia ${[...seen]} (${cuts} cięć)`); for (const k of Object.keys(SHOTS)) if (k !== 'auto') { const s = new Set(); go({ camera: 'film', filmShot: k }, 12, {}, 12, 3, () => ({}), (t, P, r) => s.add(r.F.shot)); assert.deepEqual([...s], [k]); }
});
test('film: skok daje osobne ujęcie', () => { set({ camera: 'film' }); const r = rig(park), s = new Set(); r.F.t = 5; jump(park, {}, 0, { each: (t, P) => { r.step(P); s.add(r.F.shot); } }); assert.ok(s.has('air'), [...s].join()); });
test('przełączanie: POV → zza pleców → film, z pamięcią ostatniego widoku', () => {
  set({ camera: 'far' }); const r = rig(slope(10), 10), was = []; for (let i = 0; i < 4; i++) { r.swap(); was.push(S.camera); } assert.deepEqual(was, ['film', 'fpp', 'far', 'film']); r.swap('pov'); assert.equal(viewOf(S.camera), 'pov'); r.variant(); assert.equal(S.povTrick, 'soft'); r.swap('tpp'); r.variant(); assert.equal(S.camera, 'close'); set();
});
test('kamery nie zmieniają fizyki: ten sam przejazd kończy się w tym samym miejscu', () => { const end = (camera) => { let p; go({ camera }, 20, { bump: 0.04, wave: 7 }, 18, 3, (t) => ({ lx: Math.sin(t * 2) * 0.5 }), (t, P) => { p = P.pos.toArray(); }); return p; }; const a = end('chase'); for (const c of ['fpp', 'film']) assert.deepEqual(end(c), a); });
