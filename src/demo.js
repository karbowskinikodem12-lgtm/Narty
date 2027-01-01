// Tło menu: prawdziwy zjazd z trikiem, prowadzony automatycznie i filmowany z kilku ujęć w zwolnionym tempie.
import * as THREE from 'three';
import { clamp, wrapPi, sat, smooth, damp, lerp } from './util.js';
import { idle } from './input.js';
import { stunt } from './dev.js';
import { ASSIST } from './data.js';

// [salta w tył(+)/przód(−), obroty w pół-obrotach, wejście gałek i rąk w locie]
const TRICKS = [[1, 0, null], [0, 2, { grabR: 1, ly: -1 }], [0, 0, { grabL: 1, lx: 1 }], [0, 3, null], [-1, 0, null], [0, 2, { grabR: 1 }], [0, 0, { grabL: 1, grabR: 1 }], [2, 0, null]];
const SHOTS = ['orbit', 'valley', 'side', 'orbit', 'low'];
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class Demo {
  constructor(game) { this.g = game; this.n = 0; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.fov = 45; }
  start() {
    const w = this.g.world, P = this.g.player, c = w.course, L = w.ramps.filter((r) => !r.box && !r.mound && r.H > 1.5 && r.d > 90 && r.d < c.len - 220), r = (this.r = (L.length ? L : w.ramps)[this.n % Math.max(1, L.length)]);
    if (w.open) { this.r = null; P.spawn(0, 0); P.park('still'); P.present(0.016); this.t = 0; this.snap = true; for (const t of this.g.tracks) t.lift(); return; } // masyw: narciarz patrzy na góry
    if (!r) { P.spawn(60, 0); this.t = 0; return; }
    this.trick = TRICKS[this.n % TRICKS.length]; this.shot = SHOTS[this.n % SHOTS.length]; this.n++; const d = r.d - 46; P.setSkis('s3'); P.assist = ASSIST.high; P.sens = P.trickSens = 1; P.finished = false;
    P.place(lerp(c.x(d), r.x, 0.8), -d, Math.atan2(-(r.x - lerp(c.x(d), r.x, 0.8)), 46), 15.5); this.t = 0; this.landed = 0; this.snap = true; for (const t of this.g.tracks) t.lift();
  }
  /** Te same sygnały, które daje gracz: skręt do skoczni, przysiad, wybicie z zamachem tułowia i praca w locie. */
  input() {
    const P = this.g.player, R = P.rider, r = this.r, d = -P.pos.z, i = idle(); if (!r) return i; const [f, s, g] = this.trick; if (R.air) { stunt(R, P, i, f, s, g); return i; }
    const u = d - r.d, past = u > r.L + 1, td = past ? d + 24 : r.d + r.L, x = past ? this.g.world.course.x(d + 24) : r.x; i.lx = clamp(wrapPi(Math.atan2(x - P.pos.x, td - d) - Math.atan2(P.vel.x, -P.vel.z)) * (past ? 1.6 : 3.4), -1, 1);
    if (!past) { i.crouch = u > -14 && u < r.L - 2.8 ? 1 : 0; if (u > r.L - 6) { i.ry = -Math.sign(f); i.rx = Math.sign(s); } } return i;
  }
  /** Zwraca skalę czasu i przechodzi do kolejnego ujęcia. */
  step(dt) {
    const P = this.g.player; this.t += dt; if (this.g.world.open) return 1; if (!P.air && this.t > 1 && -P.pos.z > this.r?.d + this.r?.L) this.landed += dt;
    if (this.landed > 2.0 || this.t > 13 || !this.r) { this.landed = -9; this.g.ui.cut(() => { if (this.g.state === 'menu') this.start(); }); }
    return P.air ? lerp(1, 0.4, smooth(0.02, 0.22, P.airT)) : this.landed > 0 ? 0.75 : 1;
  }
  camera(dt) {
    const P = this.g.player, r = this.r, w = this.g.world, t = this.g.time; if (w.open) { const a = P.yaw + Math.PI + 0.5 + Math.sin(this.t * 0.05) * 0.5; this.pos.set(P.pos.x + Math.sin(a) * 8.5, P.pos.y + 2.4, P.pos.z + Math.cos(a) * 8.5); this.pos.y = Math.max(this.pos.y, w.height(this.pos.x, this.pos.z) + 1.2); this.look.copy(P.pos); this.look.y += 1.5; this.fov = 50; return; } if (!r) return; const s = Math.sin(r.yaw), c = Math.cos(r.yaw), at = (u, v, h) => { const x = r.x - s * u + c * v, z = r.z - c * u - s * v; return _a.set(x, w.height(x, z) + h, z); }, e = r.o > 0 ? -1 : 1; let fov = 44;
    if (this.shot === 'valley') { at(r.L - 5.5 + sat(this.t / 6) * 2, e * (r.W / 2 + 2.6), r.H + 0.9); fov = 50; }
    else if (this.shot === 'side') { at(r.L + 9, e * 11.5, 2.4); fov = 46; }
    else if (this.shot === 'low') { at(r.L + 27, e * 5, 1.1); fov = 36; }
    else { const h = Math.atan2(-P.vel.x, -P.vel.z), a = h + e * (1.15 - this.t * 0.3), q = 5.8; _a.set(P.pos.x + Math.sin(a) * q, P.pos.y + 0.75, P.pos.z + Math.cos(a) * q); _a.y = Math.max(_a.y, w.height(_a.x, _a.z) + 0.7); _b.y += 0.5; fov = 54; }
    _b.copy(P.pos); _b.y += 0.85; if (this.shot !== 'orbit') _b.addScaledVector(P.vel, 0.05); const q = _a.distanceTo(_b); if (this.shot !== 'orbit') fov = clamp(fov * (15 / Math.max(9, q)) ** 0.45, 26, 56);
    if (this.snap) { this.pos.copy(_a); this.look.copy(_b); this.fov = fov; this.snap = false; } else { const k = 1 - Math.exp(-(this.shot === 'orbit' ? 7 : 3) * dt); if (this.shot === 'orbit') { const m = _b.clone().sub(this.lastB || _b); this.pos.add(m); this.look.add(m); } this.pos.lerp(_a, k); this.look.lerp(_b, 1 - Math.exp(-16 * dt)); this.fov = damp(this.fov, fov, 2.5, dt); }
    (this.lastB ||= new THREE.Vector3()).copy(_b); this.pos.x += Math.sin(t * 0.7) * 0.003; this.pos.y += Math.sin(t * 0.93) * 0.003;
  }
}
