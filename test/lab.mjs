// Stanowisko pomiarowe: stok testowy, prawdziwe trasy bez grafiki i narciarz prowadzony tym samym kodem co w grze.
import * as THREE from 'three';
import { initPhysics } from '../src/phys/body.js';
import { Player } from '../src/player.js';
import { World } from '../src/world.js';
import { Course, Terrain } from '../src/terrain.js';
import { rampProfile, RAMP } from '../src/props.js';
import { trailById } from '../src/data.js';

await initPhysics();
export const DEG = 180 / Math.PI, FRAME = 1 / 60, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NONE = [], course = { x: () => 0, yaw: () => 0, len: 1e9, half: () => 100, slope: () => -0.2, closest: () => course, routes: [1] };

/** Równy stok o nachyleniu `deg`; opcje: garby (`bump`, `wave`), pochylenie w bok (`cross`), skocznia (`ramp`, `at`). */
export function slope(deg, opt = {}) {
  const s = Math.tan(deg / DEG), at = opt.at || 60, r = opt.ramp ? { ...RAMP[opt.ramp], d: at, x: 0, z: -at, yaw: 0, o: 0 } : null;
  return { course, ramp: r, near: () => NONE, rampAt: () => 0, ground(x, z, o) {
    let h = z * s, gx = 0, gz = s; if (opt.bump) { const k = (2 * Math.PI) / opt.wave; h += opt.bump * Math.sin(z * k); gz += opt.bump * k * Math.cos(z * k); } if (opt.cross) { h += x * opt.cross; gx += opt.cross; }
    o.ramp = null; o.add = 0;
    if (r) { const u = r.z - z; if (u >= 0 && u <= r.L && Math.abs(x) < r.W / 2 + 0.7) { const a = rampProfile(r, u, x); if (a > 0) { const u0 = Math.max(0, u - 0.12), u1 = Math.min(r.L, u + 0.12); Object.assign(o, { ramp: r, u, v: x, add: a }); h += a; gz -= (rampProfile(r, u1, x) - rampProfile(r, u0, x)) / (u1 - u0); if (!r.box) gx += (rampProfile(r, u, x + 0.06) - rampProfile(r, u, x - 0.06)) / 0.12; } } }
    const L = Math.hypot(gx, 1, gz); return Object.assign(o, { h, nx: -gx / L, ny: 1 / L, nz: -gz / L, o: x, w: 200, d: -z });
  } };
}
/** Prawdziwa trasa z gry: ten sam teren i te same skocznie, bez rysowania. */
export function track(id, mode = 'trick') {
  const def = trailById(id), w = new World({ add() {} }, {}, 'medium'); w.def = def; w.course = new Course(def); w.terrain = new Terrain(w.course, 'medium'); w.terrain.fillRows(0, 1e9); w.terrain.computeNormals(); w.lift = { lx: def.resort ? 52 : 999 }; w.planRamps(); w.ramps = w.rampSets[mode]; w.rampIdx = new Map();
  for (const r of w.ramps) for (let k = Math.floor((r.d - 4) / 20); k <= Math.floor((r.d + r.L + 4) / 20); k++) (w.rampIdx.get(k) || w.rampIdx.set(k, []).get(k)).push(r); return w;
}
/** Model bez grafiki; `see` dostaje w każdej klatce położenia i obroty 13 części ciała, dokładnie takie, jakie rysuje gra. */
export const ghost = (see) => ({ root: new THREE.Object3D(), pivot: new THREE.Object3D(), mat: { userData: { u: { uBend: { value: new THREE.Vector4() } } } }, pose() {}, phys(dt, P, Q, i) { see?.(P, Q, i); } });
export const REST = { lx: 0, ly: 0, rx: 0, ry: 0, crouch: 0, grabL: 0, grabR: 0, jumpPressed: false };

/** Jazda: `input(t, player)` podaje gałki, `each(t, player)` mierzy. Zwraca gracza i listę zdarzeń. */
export function ride(world, { v = 12, T = 6, input = () => ({}), each, skier = ghost(), setup, assist = true, jitter = false } = {}) {
  const log = [], P = new Player(world, skier, { crash: (why) => log.push({ crash: why }), trick: (t) => log.push({ trick: t }), air() {} }); P.assist = assist; if (setup) setup(P); else P.place(0, 0, 0, v);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let t = 0; while (t < T) { const dt = FRAME * (jitter ? 0.875 + 0.25 * rnd() : 1); P.update(dt, { ...REST, ...input(t, P) }); t += dt; if (each && each(t, P, dt) === false) break; }
  return { P, log, falls: log.filter((e) => e.crash).map((e) => e.crash), tricks: log.filter((e) => e.trick).map((e) => e.trick) };
}
/**
 * Skok z największej skoczni trasy: przysiad na rozbiegu, puszczenie na progu, a gałka `stick` wychylona przez `hold` sekund lotu.
 * Zwraca nazwę triku albo powód upadku oraz przebieg lotu.
 */
export function jump(world, stick, hold, { v = 17, crouch = 1, before = 0.4, assist = true, each } = {}) {
  const ramp = world.ramps.filter((r) => !r.box && !r.mound).sort((a, b) => b.H - a.H)[0]; let off = null, spin = 0, flip = 0, air = 0, roll = 0;
  const r = ride(world, { T: 10, assist, setup: (P) => { P.spawn(1, 0); for (let i = 0; i < 30; i++) P.update(FRAME, REST); P.place(ramp.x, -(ramp.d - 24), ramp.yaw, v); },
    input: (t, P) => { const u = -P.pos.z - ramp.d, tz = off !== null ? t - off : -(ramp.L + 0.5 - u) / Math.max(5, P.rider.sp); return { ...(tz > -before && tz < hold ? (typeof stick === 'function' ? stick(tz) : stick) : null), crouch: off === null && tz < -0.14 && tz > -1.1 ? crouch : 0 }; },
    each: (t, P) => { const R = P.rider; if (off === null && R.air && -P.pos.z - ramp.d > ramp.L - 2.5) off = t; if (off === null) return; if (R.air) { spin = P.spin * DEG; flip = P.flip * DEG; air = t - off; if (t - off > hold + 0.1) roll = Math.max(roll, Math.abs(R.air3.w.dot(R.air3.f)) * DEG); each?.(t - off, P); } return !((P.crashed || r0(P)) && t - off > 0.4) && t - off < 6; } });
  function r0(P) { return !P.rider.air && !P.pend && off !== null; }
  return { title: r.tricks.at(-1)?.title ?? null, trick: r.tricks.at(-1), fall: r.falls[0] ?? null, spin, flip, air, roll, P: r.P };
}
