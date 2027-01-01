// Inni narciarze: rekreacyjni, rywale w wyścigu i duch rekordu.
import * as THREE from 'three';
import { Skier, randomOutfit } from './skier.js';
import { rng, lerp, damp, clamp, sat, smooth } from './util.js';
import { Track } from './effects.js';

const _f = new THREE.Vector3(), _s = new THREE.Vector3(), _u = new THREE.Vector3(), _m = new THREE.Matrix4(), _b = new THREE.Vector3();
const _at = {};
export const RIVALS = ['M. Halny', 'K. Turnia', 'L. Śnieżyc', 'A. Zamieć', 'J. Perć'];

class Npc {
  constructor(world, seed, race = false) { this.world = world; this.r = rng(seed); this.sk = new Skier(randomOutfit(this.r, race), { lod: 1, cloth: world.quality !== 'low', cords: false }); this.g = {}; this.x = this.z = this.y = this.vy = 0; this.up = new THREE.Vector3(0, 1, 0); this.yaw = 0; this.lean = 0; this.air = false; this.ph = this.r() * 6.28; this.o = 0; this.skip = 0; this.fall = 0; this.path = null; }
  /** Stawia narciarza w punkcie toru, liczy kurs, pochylenie i ewentualny lot. */
  place(d, o, sp, dt, camPos, spray) {
    const c = this.path || this.world.course, q = c.at && c.at(d, o, _at), x = q ? q.x : c.x(d) + o, z = q ? q.z : -d, g = this.world.ground(x, z, this.g), dx = x - this.x, dz = z - this.z;
    if (dt > 0 && sp > 0.5 && Math.hypot(dx, dz) < 6) { const y = Math.atan2(-dx, -dz), t = clamp(Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw)), -1, 1), old = this.yaw; this.yaw += t * Math.min(1, dt * 9); this.lean = damp(this.lean, clamp(((this.yaw - old) / dt) * sp / 17, -0.8, 0.8), 5, dt); } else this.yaw = c.yaw(d);
    if (this.air) { this.vy -= 9.3 * dt; this.y += this.vy * dt; if (this.y <= g.h) { this.y = g.h; this.air = false; this.comp = 1; } }
    else { const v = dt > 0 ? (g.h - this.y) / dt : 0; if (dt > 0 && this.vyG !== undefined && this.y - g.h > 0.5 && sp > 5) { this.air = true; this.vy = clamp(this.vyG, -14, 9); this.y += this.vy * dt; } else { this.vyG = v; this.y = g.h; } }
    this.x = x; this.z = z; this.comp = damp(this.comp || 0, 0, 5, dt); this.up.lerp(_u.set(g.nx, g.ny, g.nz), Math.min(1, dt * 9 + (dt ? 0 : 1))).normalize();
    const r = this.sk.root, dist = Math.hypot(camPos.x - x, camPos.z - z); r.visible = dist < 420; this.sk.mesh.castShadow = dist < 70; if (!r.visible) return;
    r.position.set(x, this.y, z); _f.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); _f.addScaledVector(this.up, -_f.dot(this.up)).normalize(); _s.crossVectors(_f, this.up).normalize(); r.quaternion.setFromRotationMatrix(_m.makeBasis(_s, this.up, _b.copy(_f).negate()));
    this.sk.view.dist = dist < 18 ? 20 : 99; // tkanina tylko u narciarzy przejeżdżających tuż obok
    this.acc = (this.acc || 0) + dt; if (dist > 110 && this.skip++ % 3) return; const T = this.fall > 0; if (dist < 260) this.sk.pose(this.acc, { lean: this.lean, tuck: sat((sp - 17) / 8) * (1 - Math.abs(this.lean)), air: this.air ? 1 : 0, comp: this.comp, brake: this.brake || 0, push: sp > 0.3 && sp < 5 && !this.brake ? 1 : 0, cheer: this.cheer || 0, steer: this.lean, crash: T ? 0.8 : 0, limp: T ? 0.7 : 0 }, sp); this.acc = 0;
    if (spray && dist < 90 && !this.air && Math.abs(this.lean) > 0.25 && Math.random() < dt * 40) spray.emit(x + (Math.random() - 0.5), this.y + 0.1, z, _s.x * this.lean * 5 + (Math.random() - 0.5) * 2, 1 + Math.random() * 2, _s.z * this.lean * 5, 0.42, 0.8, 0.4);
  }
  dispose() { this.sk.dispose(); this.tr?.dispose(); }
}

export class Crowd {
  constructor(scene, world) { this.scene = scene; this.world = world; this.list = []; this.rivals = []; this.ghost = null; }
  clear() { for (const n of [...this.list, ...this.rivals]) n.dispose(); this.ghost?.sk.dispose(); this.list = []; this.rivals = []; this.ghost = null; }
  addLeisure(n, from = 0) {
    if (this.world.open) { for (let i = 0; i < n; i++) { const p = new Npc(this.world, 4518 * 31 + i * 7); this.scene.add(p.sk.root); if (i < 5) p.tr = new Track(this.scene, 220); p.wait = i * 0.25; p.sk.root.visible = false; p.x = p.z = 1e9; this.list.push(p); } return; }
    for (let i = 0; i < n; i++) { const p = new Npc(this.world, this.world.def.seed * 31 + i * 7); this.scene.add(p.sk.root); if (i < 5) p.tr = new Track(this.scene, 220); this.respawn(p, from + 30 + (i / n) * (this.world.course.len * 0.8)); this.list.push(p); }
  }
  respawn(p, d) { const w = this.world.course; p.path = p.r.pick(w.routes); p.d = clamp(d, 5, w.len - 20); p.base = p.r.range(-0.7, 0.7); p.amp = p.r.range(0.12, 0.42); p.wave = p.r.range(36, 62); p.v = p.r.range(6.5, 13.5) + w.def.steep * 0.12; p.sp = p.v; p.fall = 0; p.tr?.lift(); p.air = false; p.vyG = undefined; p.place(p.d, this.off(p), 0, 0, FAR); }
  off(p) { const w = (p.path || this.world.course).half(p.d) - 1.8; return clamp(p.base + Math.sin((p.d / p.wave) * 6.283 + p.ph) * p.amp, -0.95, 0.95) * w; }
  /** Rywale: profil czasu z fizyki stoku przeskalowany do czasu docelowego. */
  addRivals(times) {
    const c = this.course, N = Math.floor(c.len + 160), T = new Float32Array(N); let v = 1, t = 0;
    for (let d = 1; d < N; d++) { const a = 9.81 * c.slope(d) - 0.42 - v * v * 0.0031 - Math.abs(c.dx(d + 5) - c.dx(d - 5)) * v * 0.55 + (v < 8 ? 3 : 0) - (d > c.len + 20 ? 4.5 : 0); v = Math.max(1.5, Math.sqrt(Math.max(1, v * v + 2 * a))); t += 1 / v; T[d] = t; }
    this.prof = T; const tot = T[Math.floor(c.len)];
    times.forEach((time, i) => { const p = new Npc(this.world, 900 + this.world.def.seed + i * 13, !(this.world.track?.def || this.world.def).free); p.name = RIVALS[i]; p.path = this.world.track; p.k = time / tot; p.finish = time; p.lane = [-0.8, 0.52, -0.52, 0.8, -0.27][i % 5]; p.d = 0; p.sp = 0; p.amp = p.r.range(0.08, 0.2); p.wave = p.r.range(110, 170); p.tr = new Track(this.scene, 260); this.scene.add(p.sk.root); p.place(1, this.lane(p), 0, 0, FAR); this.rivals.push(p); });
  }
  lane(p) { const c = this.course, w = c.half(p.d) - 2, k = sat(p.d / 160), o = lerp(p.lane, p.lane * 0.45 + Math.sin((p.d / p.wave) * 6.283 + p.ph) * p.amp - clamp(c.dx(p.d + 25) - c.dx(p.d), -0.5, 0.5) * -0.8, k); return clamp(o, -0.9, 0.9) * w; }
  /** Tor, którym jadą rywale: linia zawodów w otwartym świecie albo cała pojedyncza trasa. */
  get course() { return this.world.track || this.world.course; }
  addGhost(cfg, data) { const sk = new Skier(cfg, { ghost: true }); this.scene.add(sk.root); this.ghost = { sk, data }; }
  /** Otwarty świat: narciarze jeżdżą trasami i parkami w okolicy gracza; z dala od tras jest pusto. */
  roam(dt, cam, spray) {
    const R = this.world.relief, at = this.focus || cam;
    for (const p of this.list) {
      const W = p.path, q = Math.hypot(p.x - at.x, p.z - at.z); if (W && p.d < W.len - 12 && q < 460) { if (p.fall > 0) { p.fall -= dt; p.sp = damp(p.sp, 0, 3, dt); } else p.sp = damp(p.sp, p.v * clamp(0.55 + W.slope(p.d) * 1.7, 0.45, 1.5) * (1 + Math.sin(p.d / 40 + p.ph) * 0.12), 0.8, dt); p.d += p.sp * 0.95 * dt; const o = this.off(p); p.place(p.d, o + this.dodge(W, p.d, o), p.sp, dt, cam, spray); this.trail(p); continue; }
      p.path = null; p.sk.root.visible = false; p.x = p.z = 1e9; p.tr?.lift(); if ((p.wait -= dt) > 0) continue; p.wait = 1 + p.r() * 2; const a = p.r() * 6.28, r = p.r.range(90, 330), n = R.near(at.x + Math.cos(a) * r, at.z + Math.sin(a) * r), w = n.way; if (!w || n.t > 70) continue; const s = n.s + p.r.range(-30, 30); if (s < 15 || s > w.len - 80) continue;
      const e = w.at(s, 0, _at); if (Math.hypot(e.x - at.x, e.z - at.z) < 70) continue; p.path = w; p.d = s; p.base = p.r.range(-0.7, 0.7); p.amp = p.r.range(0.12, 0.42); p.wave = p.r.range(36, 62); p.v = p.r.range(8, 14); p.sp = p.v; p.fall = 0; p.air = false; p.vyG = undefined; p.place(p.d, this.off(p), 0, 0, FAR);
    }
  }
  /** Omija elementy snowparku, po których jeździ gracz. */
  dodge(W, d, o) { if (W.kind !== 'park') return 0; for (const [s, c, type] of W.def.set) if (d > s - 22 && d < s + 30 && type !== 'pipe' && Math.abs(o - c) < 7) return (o < c ? -1 : 1) * (7 - Math.abs(o - c)) * smooth(s - 22, s - 4, d); return 0; }
  update(dt, t, playerD, cam, spray, racing) {
    if (this.world.open) this.roam(dt, cam, spray); else for (const p of this.list) {
      if (p.d > this.world.course.len + 25 || p.d < playerD - 170 || p.d > playerD + 620) { const ahead = playerD + p.r.range(180, 420); if (ahead < this.world.course.len - 60) this.respawn(p, ahead); else if (p.d > this.world.course.len + 25) this.respawn(p, p.r.range(10, Math.max(30, this.world.course.len * 0.4))); }
      if (p.fall > 0) { p.fall -= dt; p.sp = damp(p.sp, 0, 3, dt); } else p.sp = damp(p.sp, p.v * (0.8 + Math.sin(p.d / 40 + p.ph) * 0.12 + this.world.course.slope(p.d) * 0.9), 0.8, dt);
      p.d += p.sp * 0.92 * dt; p.place(p.d, this.off(p), p.sp, dt, cam, spray); this.trail(p);
    }
    for (const p of this.rivals) {
      if (racing) { const T = this.prof; let i = Math.floor(p.d); while (i < T.length - 2 && T[i + 1] * p.k < t) i++; const a = T[i] * p.k, b = T[i + 1] * p.k, d = Math.min(T.length - 2, i + sat((t - a) / (b - a))); p.sp = dt > 0 ? lerp(p.sp, (d - p.d) / dt, 0.2) : 0; p.d = d; p.brake = d > this.course.len + 30 && p.sp > 1 ? 1 : 0; p.cheer = d > this.course.len + 90 ? 1 : 0; }
      p.place(p.d, this.lane(p), p.sp, dt, cam, spray); this.trail(p);
    }
    if (this.ghost) { const { sk, data } = this.ghost, R = this.world.open ? this.world.relief : ZERO, i = t * 10, k = Math.floor(i); if (t < 0 || (k + 1) * 4 + 3 >= data.length) sk.root.visible = false; else { sk.root.visible = true; const f = i - k, a = k * 4, y = data[a + 3], yy = data[a + 7]; sk.root.position.set(lerp(data[a], data[a + 4], f) - R.ox, lerp(data[a + 1], data[a + 5], f), lerp(data[a + 2], data[a + 6], f) - R.oz); sk.root.rotation.set(-0.25, y + Math.atan2(Math.sin(yy - y), Math.cos(yy - y)) * f, 0, 'YXZ'); sk.pose(dt, { lean: clamp((yy - y) * 3, -0.7, 0.7), tuck: 0.6 }, 20); } }
  }
  trail(p) { if (!p.tr) return; if (p.air || p.sp < 0.5) return p.tr.lift(); const c = Math.cos(p.yaw), s = Math.sin(p.yaw); p.tr.add(p.x, p.y, p.z, c, 0, -s, 0.2 + Math.abs(p.lean) * 0.12, 0.7); }
  /** Miejsce gracza wśród rywali według dystansu. */
  position(d) { return 1 + this.rivals.filter((p) => p.d > d).length; }
  setLight(l) { for (const n of this.list) n.sk.setLight(l); for (const n of this.rivals) n.sk.setLight(l); }
}
const ZERO = { ox: 0, oz: 0 }, FAR = new THREE.Vector3(0, 1e5, 1e6);
