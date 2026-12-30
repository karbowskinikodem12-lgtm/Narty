// Fizyka jazdy, skoki, triki, upadki i kolizje gracza.
import * as THREE from 'three';
import { clamp, lerp, sat, damp, smooth, wrapPi } from './util.js';
import { itemById } from './data.js';

const G = 9.81, PI = Math.PI, TAU = PI * 2;
const GRABS = { none: ['mute', 'Mute Grab'], left: ['safety', 'Safety Grab'], right: ['japan', 'Japan Grab'], up: ['nose', 'Nose Grab'], down: ['tail', 'Tail Grab'] };
const V = () => new THREE.Vector3();
const _n = V(), _f = V(), _s = V(), _a = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();

export class Player {
  constructor(world, skier, cb) {
    this.world = world; this.skier = skier; this.cb = cb; this.pos = V(); this.vel = V(); this.up = new THREE.Vector3(0, 1, 0); this.g = {}; this.assist = true; this.sens = 1;
    this.setSkis('s0'); this.spawn(0, 0);
  }
  setSkis(id) {
    const [v, t, j, s] = itemById('skis', id).st;
    this.k = { drag: lerp(1.16, 0.80, (v - 1) / 9), glide: lerp(0.052, 0.03, (v - 1) / 9), turn: lerp(0.86, 1.2, (t - 1) / 9), grip: lerp(0.84, 1.24, (t * 0.6 + s * 0.4 - 1) / 9), jump: lerp(0.88, 1.28, (j - 1) / 9), spin: lerp(0.92, 1.14, (j - 1) / 9), stab: lerp(0.82, 1.32, (s - 1) / 9) };
  }
  spawn(d, o, speed = 0) {
    const c = this.world.course; this.pos.set(c.x(d) + o, 0, -d); this.world.ground(this.pos.x, this.pos.z, this.g); this.pos.y = this.g.h; this.vel.set(0, 0, 0); this.yaw = c.yaw(d); this.up.set(this.g.nx, this.g.ny, this.g.nz);
    if (speed) this.vel.set(-Math.sin(this.yaw) * speed, 0, -Math.cos(this.yaw) * speed);
    this.air = false; this.airT = 0; this.steer = 0; this.boost = 1; this.boosting = false; this.crashT = 0; this.crashed = false; this.safeT = 0; this.combo = 1; this.comboT = 0; this.last = []; this.spin = this.flip = this.spinV = this.flipV = 0; this.visSpin = 0; this.grabT = 0; this.grabbing = null; this.spreadT = 0; this.comp = 0; this.slip = 0; this.edge = 0; this.jumpBuf = 0; this.coyote = 0; this.tumble = 0; this.brakeK = 0; this.near = new Map(); this.landT = 9; this.grind = 0; this.onBox = false; this.peak = 0; this.takeoffY = 0; this.lift = false; this.cork = false; this.hockSide = 1; this.speed = speed; this.tuck = 0; this.push = 0; this.finished = false; this.jumpHeld = false; this.grabReady = false;
  }
  get kmh() { return this.speed * 3.6; }

  update(dt, inp) {
    dt = Math.min(dt, 0.06); const n = Math.max(1, Math.ceil(dt / 0.0085)), h = dt / n;
    this.steer = damp(this.steer, inp.steer * this.sens, Math.abs(inp.steer) > Math.abs(this.steer) ? 6.5 : 9, dt);
    if (inp.jumpPressed) this.jumpBuf = 0.16;
    this.safeT -= dt; this.landT += dt;
    if (this.comboT > 0 && !this.air) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 1; this.last = []; this.cb.combo?.(1); } }
    for (let i = 0; i < n; i++) { if (this.crashed) this.stepCrash(h); else if (this.air) this.stepAir(h, inp); else this.stepGround(h, inp); this.jumpBuf -= h; if (!this.crashed) this.collide(); }
    this.speed = this.vel.length(); this.comp = damp(this.comp, 0, 5, dt); this.visSpin = damp(this.visSpin, 0, 7, dt); if (Math.abs(this.visSpin) < 0.01) this.visSpin = 0;
    if (!this.air && !this.crashed && !this.boosting) this.boost = Math.min(1, this.boost + dt * (0.045 + 0.05 * sat(Math.abs(this.edge) * 1.5) * sat(this.speed / 15)));
    this.present(dt, inp);
  }

  stepGround(dt, inp) {
    const g = this.world.ground(this.pos.x, this.pos.z, this.g), k = this.k, v = this.vel; _n.set(g.nx, g.ny, g.nz);
    const sp = v.length(), fin = this.finished, brake = fin ? 1 : inp.brake, st = fin ? this.steer * 0.4 : this.steer;
    this.onBox = g.ramp?.box && g.add > 0.2;
    // skręt: im szybciej, tym większy promień
    let rate = st * lerp(2.5, 0.92, smooth(2, 36, sp)) * k.turn * (1 + 0.3 * brake) * (this.onBox ? 0.25 : 1); this.yaw += rate * dt;
    _f.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); _f.addScaledVector(_n, -_f.dot(_n)).normalize(); _s.crossVectors(_f, _n); // w prawo
    // grawitacja wzdłuż stoku
    v.y -= G * dt; v.addScaledVector(_n, -v.dot(_n));
    const vf = v.dot(_f), vs = v.dot(_s), slip = sp > 0.6 ? Math.atan2(vs, vf) : 0; this.slip = slip;
    const load = 1 + sat((g.curv || 0) * sp * sp * 0.05), grip = 17.5 * k.grip * (1 - 0.42 * brake) * load, fwdSpeed = Math.max(sp, 2.5);
    if (Math.abs(slip) < PI * 0.6) {
      // krawędź prowadzi: obrót wektora prędkości w stronę nart, nadmiar to ześlizg
      const max = (grip / fwdSpeed) * dt, rot = clamp(slip * Math.min(1, dt * 14), -max, max), c = Math.cos(rot), s = Math.sin(rot);
      const a = v.dot(_f), b = v.dot(_s); v.copy(_f).multiplyScalar(a * c + b * s).addScaledVector(_s, b * c - a * s);
    } else v.addScaledVector(_s, -vs * Math.min(1, dt * 3));
    let dec = k.glide * G * _n.y + Math.abs(Math.sin(slip)) * 6.2 + Math.abs(rate) * sp * 0.022;
    this.tuck = !brake && inp.accel && sp > 7 ? 1 : 0; dec += sp * sp * 0.0036 * k.drag * (this.tuck ? 0.62 : 1) * (1 + 0.25 * brake);
    dec += brake * (6.4 + (fin ? 3 : 0)) * k.stab * sat(sp / 1.5);
    const off = Math.abs(g.o) - g.w; if (off > 1) dec += 0.65 * sat(off / 6) / k.stab * sat(sp / 6); // głęboki śnieg poza trasą
    const L = v.length(); if (L > 0.001) v.multiplyScalar(Math.max(0, L - dec * dt) / L);
    // odpychanie kijkami przy małej prędkości
    this.push = 0; if (inp.accel && !brake && !fin && sp < 8.5) { v.addScaledVector(_f, 3.6 * (1 - sp / 11) * dt); this.push = 1; }
    this.boosting = !fin && inp.boost && this.boost > 0.01 && !brake && (this.boosting || this.boost > 0.08);
    if (this.boosting) { v.addScaledVector(_f, 8.2 * dt); this.boost = Math.max(0, this.boost - dt * 0.3); }
    // samoczynne prostowanie nart do kierunku jazdy
    if (Math.abs(inp.steer) < 0.1 && sp > 3 && !brake) this.yaw += clamp(-slip, -0.7, 0.7) * dt * 1.6;
    if (sp < 1.6 && !inp.steer && !brake && !fin) { const want = Math.atan2(_n.x, _n.z) + PI; if (_n.y < 0.985) this.yaw += clamp(wrapPi(want - this.yaw), -1, 1) * dt * 0.9; }
    this.edge = clamp(rate * sp / 24, -1, 1); this.brakeK = brake;
    const py = this.pos.y; this.pos.addScaledVector(v, dt);
    const g2 = this.world.ground(this.pos.x, this.pos.z, this.g), gap = this.pos.y - g2.h;
    if (g2.h - py > 0.75 + sp * dt * 1.2) { // ściana (np. tył skoczni)
      this.pos.addScaledVector(v, -dt * 1.5); if (sp > 7) return this.crash('Uderzenie w skocznię!'); v.multiplyScalar(-0.25); this.world.ground(this.pos.x, this.pos.z, this.g); this.pos.y = this.g.h; return;
    }
    if (this.jumpBuf > 0 && !fin) return this.jump(g);
    if (gap > 0.1 + sp * 0.0022) { this.takeoff(false); return; }
    this.pos.y = g2.h; this.up.lerp(_a.set(g2.nx, g2.ny, g2.nz), 1 - Math.exp(-11 * dt)).normalize();
    if (this.onBox) { this.grind += dt; if (this.grind > 0.25) this.cb.grind?.(this.grind); } else if (this.grind > 0) this.endGrind();
  }
  endGrind() { const t = this.grind; this.grind = 0; if (t > 0.3) this.award([`Box Slide ${t.toFixed(1)} s`], Math.round(120 + t * 260), 'box'); }

  jump(g) {
    this.jumpBuf = 0; let p = 4.1 * this.k.jump; const r = g.ramp; if (r && !r.box) { const u = g.u / r.L; if (u > 0.55) { p *= 1 + 0.4 * (u - 0.55) / 0.45; this.pop = u > 0.78; } }
    _n.set(g.nx, g.ny, g.nz); this.vel.addScaledVector(_n, p * 0.75); this.vel.y += p * 0.35; this.pos.y += 0.12; this.takeoff(true);
  }
  takeoff(jumped) {
    if (this.grind > 0) this.endGrind();
    this.air = true; this.airT = 0; this.spin = this.flip = this.spinV = this.flipV = 0; this.grabT = this.spreadT = 0; this.grabbing = null; this.grabs = {}; this.cork = false; this.takeoffY = this.pos.y; this.peak = 0; this.lift = jumped; this.push = 0; this.grabReady = false; this.boosting = false; this.cb.jump?.(jumped, this.speed); this.trickLive = false;
  }

  stepAir(dt, inp) {
    this.airT += dt; const v = this.vel; v.y -= G * 0.94 * dt; const L = v.length(); v.multiplyScalar(1 - Math.min(0.5, L * 0.0011 * dt));
    // obroty: Q – spin, E – salto, razem – cork
    const spinning = inp.q, flipping = inp.e, maxS = 7.6 * this.k.spin, maxF = 6.3 * this.k.spin;
    if (spinning) { const dir = Math.abs(this.spinV) > 1 ? Math.sign(this.spinV) : inp.steer < -0.3 ? -1 : 1; this.spinV = clamp(this.spinV + dir * 34 * dt, -maxS, maxS); }
    else this.spinV = this.settle(this.spin, this.spinV, PI, dt, maxS);
    if (flipping) { const dir = Math.abs(this.flipV) > 1 ? Math.sign(this.flipV) : inp.accel && !inp.brake ? -1 : 1; this.flipV = clamp(this.flipV + dir * 30 * dt, -maxF, maxF); }
    else this.flipV = this.settle(this.flip, this.flipV, TAU, dt, maxF);
    if (spinning && flipping && Math.abs(this.spin) + Math.abs(this.flip) > 1) this.cork = true;
    this.spin += this.spinV * dt; this.flip += this.flipV * dt;
    if (!spinning) this.yaw += this.steer * 0.55 * dt; _f.set(-v.z, 0, v.x).normalize(); v.addScaledVector(_f, -this.steer * 1.6 * dt);
    if (!inp.jump) this.grabReady = true;
    if (inp.jump && this.grabReady && this.airT > 0.12) { if (!this.grabbing) this.grabbing = inp.steer > 0.4 ? 'left' : inp.steer < -0.4 ? 'right' : inp.brake ? 'down' : inp.up ? 'up' : 'none'; this.grabT += dt; this.grabs[this.grabbing] = (this.grabs[this.grabbing] || 0) + dt; } else this.grabbing = null;
    this.spreading = inp.boost && !this.grabbing; if (this.spreading) this.spreadT += dt;
    this.pos.addScaledVector(v, dt); this.peak = Math.max(this.peak, this.pos.y - this.world.ground(this.pos.x, this.pos.z, this.g).h);
    const g = this.g; _a.set(g.nx, g.ny, g.nz); _a.y += 0.35; this.up.lerp(_a.normalize(), 1 - Math.exp(-2.2 * dt)).normalize();
    if (Math.abs(this.spin) > 1 || Math.abs(this.flip) > 1 || this.grabT > 0.15 || this.spreadT > 0.2) { this.trickLive = true; this.cb.trickLive?.(this.describe(true).names.join(' + ')); }
    if (this.pos.y <= g.h) this.land(g);
  }
  /** Po puszczeniu klawisza dociąga obrót do najbliższej bezpiecznej pozycji. */
  settle(a, v, step, dt, max) {
    if (!this.assist) return v * Math.exp(-1.2 * dt);
    if (Math.abs(a) < 0.02 && Math.abs(v) < 0.1) return v * 0.9;
    const dir = Math.abs(v) > 0.8 ? Math.sign(v) : 0, target = Math.round(a / step + dir * 0.24) * step; return clamp(v + ((target - a) * 46 - v * 11.5) * dt, -max * 1.15, max * 1.15);
  }

  describe(live) {
    const names = [], half = Math.round(Math.abs(this.spin) / PI), deg = live ? Math.floor((Math.abs(this.spin) + 0.5) / PI) * 180 : half * 180, fl = live ? Math.floor((Math.abs(this.flip) + 0.9) / TAU) : Math.round(Math.abs(this.flip) / TAU); let pts = 0; const front = this.flip < 0, mul = ['', '', 'Double ', 'Triple ', 'Quad '][Math.min(fl, 4)];
    const SP = [0, 90, 280, 460, 720, 1050, 1450, 1950, 2600];
    if (fl && deg >= 360 && this.cork) { names.push(`${mul}Cork ${deg}`); pts += SP[Math.min(half, 8)] + 560 * fl * fl; }
    else { if (fl) { names.push(`${mul}${front ? 'Frontflip' : 'Backflip'}`); pts += 480 * fl + 340 * (fl - 1) * fl; } if (deg) { names.push(`${this.spin < 0 ? 'Right ' : ''}${deg}`); pts += SP[Math.min(half, 8)]; } }
    for (const k in this.grabs) if (this.grabs[k] > 0.18) { names.push(GRABS[k][1]); pts += 110 + this.grabs[k] * 190; }
    if (this.spreadT > 0.25) { names.push('Spread Eagle'); pts += 80 + this.spreadT * 120; }
    return { names, pts, deg, flips: fl };
  }

  land(g) {
    const v = this.vel; _n.set(g.nx, g.ny, g.nz); this.pos.y = g.h; const vn = -v.dot(_n), errF = Math.abs(wrapPi(this.flip)), rs = Math.round(this.spin / PI) * PI, errS = Math.abs(this.spin - rs), tol = (this.assist ? 1.15 : 0.8) * lerp(0.92, 1.1, sat(this.k.stab - 0.4));
    this.air = false; this.coyote = 0; const T = this.describe(false), air = this.airT; this.cb.air?.(air);
    v.addScaledVector(_n, vn > 0 ? vn : 0); this.comp = sat(vn / 11); this.landT = 0;
    if (errF > tol || errS > 1.12 || vn > 19 * this.k.stab) { if (this.safeT <= 0) { this.cb.land?.(vn, true); this.trickLive = false; return this.crash(errF > tol ? 'Za mało obrotu!' : errS > 1.12 ? 'Krzywe lądowanie!' : 'Za twarde lądowanie!'); } }
    const sw = Math.round(this.spin / PI) % 2 !== 0; this.visSpin = wrapPi(this.spin); const err = Math.max(errF, errS), perfect = err < 0.3 && vn < 12; if (err > 0.6) v.multiplyScalar(0.85);
    const hv = Math.atan2(-v.x, -v.z); if (v.length() > 3) this.yaw = hv + clamp(wrapPi(this.yaw - hv), -0.35, 0.35);
    this.cb.land?.(vn, false);
    const names = T.names; let pts = T.pts; if (air > 0.9) pts += (air - 0.6) * 90;
    if (names.length || air > 1.3) {
      if (!names.length) names.push(this.pop ? 'Czysty wyskok' : 'Długi lot'); if (sw) { names.push('Switch'); pts *= 1.15; } if (this.pop) pts += 60;
      this.award(names, pts * (perfect ? 1.25 : err > 0.6 ? 0.7 : 1), names.filter((n) => n !== 'Switch').join('+'), { perfect, sketchy: err > 0.6, air, deg: T.deg, flips: T.flips, real: T.names.length > 0 });
    }
    this.pop = false; this.trickLive = false; this.spin = this.flip = 0; if (this.jumpBuf > 0) { this.jump(g); }
  }
  /** Punkty z mnożnikiem serii; powtarzany trik jest wart coraz mniej. */
  award(names, pts, key, x = {}) {
    const rep = this.last.filter((k) => k === key).length, pen = Math.pow(0.6, rep); this.last.push(key); if (this.last.length > 6) this.last.shift();
    const m = this.combo, total = Math.round((pts * pen * m) / 10) * 10; if (!rep || key === 'box') this.combo = Math.min(5, this.combo + 1); this.comboT = 9; this.boost = Math.min(1, this.boost + 0.12 + pts / 3500);
    this.cb.trick?.({ names, total, mult: m, repeat: rep > 0, ...x }); this.cb.combo?.(this.combo);
  }

  collide() {
    if (this.safeT > 0) return; const p = this.pos, sp = this.vel.length();
    for (const o of this.world.near(p.x, p.z)) {
      if (p.y > o.top || p.y + 1.6 < (o.bottom ?? -1e9)) continue; const dx = p.x - o.x, dz = p.z - o.z, q = Math.hypot(dx, dz), R = o.r + 0.3;
      if (q < R) {
        const nx = dx / (q || 1), nz = dz / (q || 1), vn = -(this.vel.x * nx + this.vel.z * nz); p.x = o.x + nx * R; p.z = o.z + nz * R;
        if (vn > 5.5 * this.k.stab) { this.vel.x += nx * vn * 1.35; this.vel.z += nz * vn * 1.35; this.vel.multiplyScalar(0.45); return this.crash(o.msg || 'Drzewo!'); }
        if (vn > 0) { this.vel.x += nx * vn; this.vel.z += nz * vn; this.vel.multiplyScalar(0.985); }
      } else if (o.tree && q < R + 1.5 && sp > 14) { const t = this.near.get(o); if (!t || performance.now() - t > 5000) { this.near.set(o, performance.now()); this.cb.nearMiss?.(); } }
    }
  }
  crash(why) {
    if (this.crashed) return; this.crashed = true; this.crashT = 0; this.air = false; this.grind = 0; this.combo = 1; this.comboT = 0; this.last = []; this.tumbleV = 5 + this.vel.length() * 0.28; this.tumble = this.flip; this.crashY = 0; this.boosting = false; this.cb.crash?.(why, this.vel.length()); this.cb.combo?.(1);
  }
  stepCrash(dt) {
    this.crashT += dt; const v = this.vel; v.y -= G * dt; this.pos.addScaledVector(v, dt); const g = this.world.ground(this.pos.x, this.pos.z, this.g);
    if (this.pos.y <= g.h) { this.pos.y = g.h; _n.set(g.nx, g.ny, g.nz); const vn = v.dot(_n); if (vn < 0) v.addScaledVector(_n, -vn * (vn < -4 ? 1.35 : 1)); const L = v.length(); v.multiplyScalar(Math.max(0, L - 8.5 * dt) / (L || 1)); this.tumbleV *= 1 - 1.2 * dt; }
    this.up.lerp(_a.set(g.nx, g.ny, g.nz), dt * 5).normalize(); this.tumble += this.tumbleV * dt * sat(v.length() / 3); this.spin += dt * this.tumbleV * 0.25 * sat(v.length() / 4);
    if ((this.crashT > 1.5 && v.length() < 2) || this.crashT > 3.4) this.recover();
  }
  recover() {
    const c = this.world.course, d = clamp(-this.pos.z, 4, c.len + 100), w = c.half(d), o = clamp(this.pos.x - c.x(d), -w * 0.75, w * 0.75);
    const off = Math.abs(this.pos.x - c.x(d)) > w * 0.75 + 4 || this.world.near(this.pos.x, this.pos.z).some((q) => Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < q.r + 2.5);
    if (off) { this.pos.x = c.x(d) + o; this.pos.z = -d; } this.world.ground(this.pos.x, this.pos.z, this.g); this.pos.y = this.g.h; this.vel.set(0, 0, 0); this.yaw = c.yaw(d); this.crashed = false; this.safeT = 1.8; this.spin = this.flip = this.tumble = 0; this.visSpin = 0; this.boost = Math.max(this.boost, 0.35); this.cb.recover?.(off);
  }

  /** Ustawia model i pozę zgodnie ze stanem. */
  present(dt, inp) {
    const sk = this.skier, r = sk.root; r.position.copy(this.pos); _f.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); _f.addScaledVector(this.up, -_f.dot(this.up)).normalize(); _s.crossVectors(_f, this.up).normalize(); _m.makeBasis(_s, this.up, _a.copy(_f).negate()); r.quaternion.setFromRotationMatrix(_m);
    const hard = this.brakeK * smooth(5, 11, this.speed) * (this.air || this.crashed ? 0 : 1); if (hard > 0.3 && Math.abs(this.steer) > 0.15) this.hockSide = Math.sign(this.steer); this.hockA = damp(this.hockA || 0, hard * this.hockSide * 1.15, 9, dt);
    const spin = this.air || this.crashed ? this.spin : this.visSpin, flip = this.crashed ? this.tumble : this.air ? this.flip : 0; _q.setFromEuler(_e.set(flip, 0, 0)); _q2.setFromEuler(_e.set(0, spin + this.hockA + (this.air || this.crashed ? 0 : clamp(this.slip, -0.5, 0.5) * 0.35), 0)); const cork = this.air && this.cork ? 0.55 : 0; sk.pivot.quaternion.copy(_q2).multiply(_q); if (cork) sk.pivot.quaternion.multiply(_q.setFromEuler(_e.set(0, 0, cork * Math.sin(Math.min(this.airT * 3, PI / 2))))); sk.pivot.position.y = lerp(0.9, 0.42, this.crashed ? sat(this.crashT * 3) : 0);
    const rot = sat((Math.abs(this.flipV) + Math.abs(this.spinV) * 0.35) / 5), wind = this.air && this.airT < 0.25 ? 1 : 0;
    sk.pose(dt, { lean: this.air || this.crashed ? this.steer * 0.12 : clamp(this.edge * 1.02 + this.steer * 0.12, -0.92, 0.92), tuck: this.air || this.crashed ? 0 : this.tuck * (1 - Math.abs(this.steer) * 0.65) + (this.boosting ? 0.35 : 0), brake: this.air || this.crashed ? 0 : this.brakeK * (1 - hard), air: this.air ? 1 : 0, comp: this.air ? 0 : this.comp, spread: this.air && this.spreading ? 1 : 0, grab: this.air && this.grabbing ? 1 : 0, grabKind: this.grabbing ? GRABS[this.grabbing][0] : null, push: this.push * (this.air ? 0 : 1), crash: this.crashed ? sat(this.speed / 5 + 0.15) : 0, look: this.steer * 0.7, tuckAir: this.air ? Math.max(rot * (this.flipV ? 1 : 0.4), this.grabbing ? 0.5 : 0) : 0, hock: hard, hockSide: this.hockSide, twist: wind ? inp.steer * 0.5 : this.spinV * 0.06 * (this.air ? 1 : 0), cheer: this.finished && this.speed < 3 ? this.cheer || 0 : 0 }, this.speed);
  }
}
