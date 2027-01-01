// Stanowisko pomiarowe: stok testowy, prawdziwe trasy bez grafiki i narciarz prowadzony tym samym kodem co w grze.
import * as THREE from 'three';
import { initPhysics } from '../src/phys/body.js';
import { Player } from '../src/player.js';
import { World } from '../src/world.js';
import { Course, Terrain } from '../src/terrain.js';
import { rampProfile, RAMP } from '../src/props.js';
import { layoutSnow, bumpAt } from '../src/snowmap.js';
import { trailById } from '../src/data.js';

await initPhysics();
export const DEG = 180 / Math.PI, FRAME = 1 / 60, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NONE = [], _b = {}, course = { x: () => 0, yaw: () => 0, len: 1e9, half: () => 100, slope: () => -0.2, closest: () => course, routes: [1] };

/** Równy stok o nachyleniu `deg`; opcje: garby (`bump`, `wave`), pochylenie w bok (`cross`), skocznia (`ramp`, `at`), rodzaj śniegu (`pw` puch, `ic` lód, `ru` rozjeżdżony). */
export function slope(deg, opt = {}) {
  const s = Math.tan(deg / DEG), at = opt.at || 60, r = opt.ramp ? { ...RAMP[opt.ramp], d: at, x: 0, z: -at, yaw: 0, o: 0 } : null;
  return { course, ramp: r, near: () => NONE, rampAt: () => 0, ground(x, z, o) {
    let h = z * s, gx = 0, gz = s; if (opt.bump) { const k = (2 * Math.PI) / opt.wave; h += opt.bump * Math.sin(z * k); gz += opt.bump * k * Math.cos(z * k); } if (opt.cross) { h += x * opt.cross; gx += opt.cross; }
    if (opt.ru) { bumpAt(x, z, opt.ru, _b); h += _b.b; gx += _b.bx; gz += _b.bz; } o.ramp = null; o.add = 0; o.pw = opt.pw || 0; o.ic = opt.ic || 0; o.ru = opt.ru || 0;
    if (r) { const u = r.z - z; if (u >= 0 && u <= r.L && Math.abs(x) < r.W / 2 + 0.7) { const a = rampProfile(r, u, x); if (a > 0) { const u0 = Math.max(0, u - 0.12), u1 = Math.min(r.L, u + 0.12); Object.assign(o, { ramp: r, u, v: x, add: a }); h += a; gz -= (rampProfile(r, u1, x) - rampProfile(r, u0, x)) / (u1 - u0); if (!r.box) gx += (rampProfile(r, u, x + 0.06) - rampProfile(r, u, x - 0.06)) / 0.12; } } }
    const L = Math.hypot(gx, 1, gz); return Object.assign(o, { h, nx: -gx / L, ny: 1 / L, nz: -gz / L, o: x, w: 200, d: -z });
  } };
}
/** Prawdziwa trasa z gry: ten sam teren i te same skocznie, bez rysowania. */
export function track(id, mode = 'trick') {
  const def = trailById(id), w = new World({ add() {} }, {}, 'medium'); w.def = def; w.course = new Course(def); w.terrain = new Terrain(w.course, 'medium'); w.terrain.fillRows(0, 1e9); w.terrain.computeNormals(); w.lift = { lx: def.resort ? 52 : 999 }; w.planRamps(); layoutSnow(w.terrain, w.course, def, Object.values(w.rampSets).flat()); w.planNets(); w.ramps = w.rampSets[mode]; w.rampIdx = new Map();
  for (const r of w.ramps) for (let k = Math.floor((r.d - 4) / 20); k <= Math.floor((r.d + r.L + 4) / 20); k++) (w.rampIdx.get(k) || w.rampIdx.set(k, []).get(k)).push(r); return w;
}
/** Model bez grafiki; `see` dostaje w każdej klatce położenia i obroty 16 części ciała, dokładnie takie, jakie rysuje gra. */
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
    input: (t, P) => { const u = -P.pos.z - ramp.d, tz = off !== null ? t - off : -(ramp.L + 0.5 - u) / Math.max(5, P.rider.sp); const st = tz > -before && tz < hold ? (typeof stick === 'function' ? stick(tz) : stick) : {}; return { ...st, crouch: off !== null ? st.crouch || 0 : tz < -0.14 && tz > -1.1 ? crouch : 0 }; },
    each: (t, P) => { const R = P.rider; if (off === null && R.air && -P.pos.z - ramp.d > ramp.L - 2.5) off = t; if (off === null) return; if (R.air) { spin = P.spin * DEG; flip = P.flip * DEG; air = t - off; if (t - off > hold + 0.1) roll = Math.max(roll, Math.abs(R.air3.w.dot(R.air3.f)) * DEG); each?.(t - off, P); } return !((P.crashed || r0(P)) && t - off > 0.4) && t - off < 6; } });
  function r0(P) { return !P.rider.air && !P.pend && off !== null; }
  return { title: r.tricks.at(-1)?.title ?? null, trick: r.tricks.at(-1), fall: r.falls[0] ?? null, spin, flip, air, roll, P: r.P };
}

/**
 * Gracz o ludzkim refleksie skacze ze skoczni i steruje samymi gałkami: widzi ciało z opóźnieniem 0,2 s i ustawia je do lądowania.
 * `y`, `p`: zamierzony obrót i salto w stopniach, `type`: rodzaj skoczni (bez niego największa na trasie). `skill: false` to gracz, który puszcza gałki po rozkręceniu i niczego nie poprawia.
 */
export function pilot(world, v, { y = 0, p = 0 }, { assist = 0, skill = true, lag = 0.2, type = null } = {}) {
  const ramp = world.ramps.filter((r) => !r.box && !r.mound && (!type || r.type === type)).sort((a, b) => b.H - a.H)[0], see = [], sy = Math.sign(y), sp = Math.sign(p), clip = (x, m) => Math.max(-m, Math.min(m, x)); let off = null, down = null, pu, doneY = false, doneP = false;
  const r = ride(world, { T: 9, assist, setup: (P) => { P.spawn(1, 0); for (let i = 0; i < 30; i++) P.update(FRAME, REST); P.place(ramp.x, -(ramp.d - 24), ramp.yaw, v); },
    each: (t, P) => { if (off === null && P.rider.air && -P.pos.z - ramp.d > ramp.L - 2.5) off = t; if (P.crashed && off !== null) return false; down = off !== null && !P.rider.air && t > off + 0.3 ? down ?? t : null; if (down !== null && t - down > 1.5) return false; }, // skok kończy się 1,5 s po lądowaniu: dalej na trasie stoją już następne skocznie
    input: (t, P) => {
      const R = P.rider, A = R.air3, u = -P.pos.z - ramp.d, tz = off !== null ? t - off : -(ramp.L + 0.5 - u) / Math.max(5, R.sp); if (off === null) return { crouch: tz < -0.14 && tz > -1.1 ? 1 : 0, rx: tz > -0.35 ? -sy : 0, ry: tz > -0.35 ? -sp : 0 };
      const n = R.land?.n || R.n, pe = Math.atan2(V().crossVectors(A.u, n).dot(A.s), A.u.dot(n)) * DEG; pu = pu === undefined ? pe : pu + ((((pe - pu + 540) % 360) + 360) % 360) - 180;
      see.push({ t: tz, pu, spin: P.spin * DEG, flip: P.flip * DEG, wy: P.spinV * DEG, wp: A.w.dot(A.s) * DEG, tl: R.land?.time ?? 1, u: A.u.clone(), f: A.f.clone(), s: A.s.clone(), n: n.clone(), cv: R.B.cv.clone() });
      const q = see.findLast((h) => h.t <= tz - lag) || see[0], age = tz - q.t, tl = Math.max(0.12, q.tl - age);
      if (!skill) { doneY ||= Math.abs(y) - sy * (q.spin + q.wy * 0.45) < 40; doneP ||= Math.abs(p) - sp * (q.flip + q.wp * 0.45) < 60; return { rx: doneY ? 0 : -sy, ry: doneP ? 0 : -sp }; }
      if (tl < 0.13) return {}; // tuż przed ziemią puszcza gałki
      const go = q.cv.clone(); go.y -= 9.81 * tl; go.addScaledVector(q.n, -go.dot(q.n)).normalize(); let head = Math.atan2(V().crossVectors(q.f, go).dot(q.n), q.f.dot(go)) * DEG; if (Math.abs(y) % 360 === 180) head = ((head + 360) % 360) - 180;
      let ey = y - q.spin, ep = p + q.pu; if (Math.abs(ey) < 100 && q.u.dot(q.n) > 0.4) ey = head; if (Math.abs(ep) < 100 || !p) ep = Math.atan2(V().crossVectors(q.u, q.n).dot(q.s), q.u.dot(q.n)) * DEG; ey -= q.wy * age; ep -= q.wp * age;
      const st = (e, w, m) => { if (Math.abs(e) < 9 && Math.abs(w) < 40) return 0; const want = clip(e / Math.max(0.18, tl * 0.75), m), c = clip(want / m + ((want - w) / m) * 0.5, 1); return Math.sign(c) * Math.abs(c) ** (1 / 1.4); }, lean = Math.atan2(V().crossVectors(q.u, q.n).dot(q.f), q.u.dot(q.n)) * DEG, fast = Math.abs(q.wy) > 200;
      return { rx: -st(ey, q.wy, 520) || 0, ry: fast && !p ? 0 : -st(ep, q.wp, 380) || 0, lx: fast || Math.abs(lean) < 8 || q.u.dot(q.n) < 0.3 ? 0 : clip(lean / 25, 1) };
    } });
  return r.falls[0] ?? null;
}

/** Otwarty masyw bez rysowania: ta sama rzeźba, kafle, drzewa, skały i skocznie co w grze. */
export async function massif(area = 'massif') {
  const { Massif, relief, rebase } = await import('../src/massif.js'), { Tiles } = await import('../src/tiles.js'), { assets } = await import('../src/assets.js'), { demo } = await import('./alps.mjs'); assets.dem[area] = demo(area);
  const w = new Massif({ add() {} }, { addBlock() {}, dropBlock() {}, update() {} }, 'low'); w.relief = relief(area); const fresh = () => { w.cells.clear(); w.tiles = w.terrain = new Tiles(w.relief, 'low', false); Object.assign(w, { nets: null, gates: null, lift: { boardAt: {} }, lifts: [], sb: new Map(), ch: new Map(), sites: [], hash: new Map(), ramps: [], lampPos: [], chimneys: [], models: [], track: null, trackSites: [] }); w.plan(); w.lay(); }; w.course = { x: () => 0, y: () => 0, half: () => 30, yaw: () => 0, dx: () => 0, slope: () => 0.25, len: 1e9, routes: [1], closest() { return this; } }; fresh();
  /** Przenosi punkt zero świata do miejsca startu, tak jak gra przed każdym dalekim skokiem. */
  w.go = (s) => { const { ox, oz } = w.relief; rebase(w.relief, s); if (ox !== w.relief.ox || oz !== w.relief.oz) fresh(); return s; };
  /** Doczytuje okolicę punktu tak jak gra w każdej klatce. */
  w.around = (x, z) => { for (const a of [-40, 40]) for (const b of [-40, 40]) w.tiles.ensure(x + a, z + b); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) w.root(w.grow(Math.floor(x / 64) + i, Math.floor(-z / 64) + j)); }; return w;
}
/** Narciarz w masywie: `input(P, t)` steruje, `each(t, P)` mierzy. */
export function roam(w, s, { T = 10, v = 0, input = () => ({}), each, assist = 2 } = {}) {
  if (s.u !== undefined) w.go(s); w.home = s; w.around(s.x, s.z); const log = [], P = new Player(w, ghost(), { crash: (why) => log.push(why), air() {}, trick() {} }); P.assist = assist; P.place(s.x, s.z, s.yaw, v); let t = 0; while (t < T) { w.around(P.pos.x, P.pos.z); P.update(FRAME, { ...REST, ...input(P, t) }); t += FRAME; if (each && each(t, P) === false) break; } return { P, falls: log, t };
}
