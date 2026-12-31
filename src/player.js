// Fizyka gracza: jazda na krawędziach, wybicie, obroty 3D w locie, lądowanie, równowaga, upadki i kolizje.
import * as THREE from 'three';
import { clamp, lerp, sat, damp, smooth, wrapPi } from './util.js';
import { itemById, GRABS, SPIN_PTS } from './data.js';

const G = 9.81, PI = Math.PI, TAU = PI * 2, COM = 0.92; // COM: wysokość środka ciężkości nad nartami
const CHAIN_T = 5.5;
/** Mnożnik kombinacji: każdy kolejny element dokłada połówkę. */
const SOFT = 7; // m/s prostopadle do stoku
export const comboMult = (n) => Math.min(8, 1 + Math.max(0, n - 1) * 0.5);
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion();
const _n = V(), _f = V(), _s = V(), _a = V(), _b = V(), _w = V(), _m = new THREE.Matrix4(), _q = Qn(), _q2 = Qn(), _q3 = Qn(), I = Qn();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
/** Tłumi składową „krzywego” wychylenia, żeby czyste salto nie zamieniało się w śrubę. */
const axial = (a, b) => { const k = Math.max(0, Math.abs(a) - 0.2 * Math.abs(b)) / (1 - 0.2 * Math.abs(b)); return Math.sign(a) * Math.min(1, k); };

export class Player {
  constructor(world, skier, cb) {
    this.world = world; this.skier = skier; this.cb = cb; this.pos = V(); this.vel = V(); this.up = new THREE.Vector3(0, 1, 0); this.g = {}; this.assist = true; this.sens = 1; this.trickSens = 1;
    this.rootQ = Qn(); this.body = Qn(); this.res = Qn(); this.crashQ = Qn(); this.crashW = V(); this.setSkis('s0'); this.spawn(0, 0);
  }
  setSkis(id) {
    const [v, t, j, s] = itemById('skis', id).st;
    this.k = { drag: lerp(1.16, 0.80, (v - 1) / 9), glide: lerp(0.052, 0.03, (v - 1) / 9), turn: lerp(0.88, 1.2, (t - 1) / 9), grip: lerp(0.86, 1.24, (t * 0.6 + s * 0.4 - 1) / 9), jump: lerp(0.9, 1.28, (j - 1) / 9), spin: lerp(0.94, 1.14, (j - 1) / 9), stab: lerp(0.84, 1.3, (s - 1) / 9) };
  }
  spawn(d, o, speed = 0) { const c = this.world.course; this.place(c.x(d) + o, -d, c.yaw(d), speed); }
  place(x, z, yaw, speed = 0) {
    this.pos.set(x, 0, z); this.world.ground(x, z, this.g); this.pos.y = this.g.h; this.vel.set(0, 0, 0); this.yaw = yaw; this.up.set(this.g.nx, this.g.ny, this.g.nz);
    if (speed) this.vel.set(-Math.sin(this.yaw) * speed, 0, -Math.cos(this.yaw) * speed);
    Object.assign(this, { air: false, airT: 0, steer: 0, boost: 1, boosting: false, crashT: 0, crashed: false, getup: 0, safeT: 0, combo: 1, comboT: 0, chain: null, last: [], spin: 0, flip: 0, tilt: 0, spinV: 0, flipV: 0, grabT: 0, grabbing: null, grabs: {}, spreading: false, crossing: false, seat: false, comp: 0, slip: 0, edge: 0, jumpBuf: 0, brakeK: 0, landT: 9, grind: 0, onBox: false, peak: 0, speed, tuck: 0, push: 0, finished: false, grabReady: false, preload: false, preK: 0, wob: 0, wobDir: 1, unsteady: 0, latch: { x: 0, y: 0 }, segs: [], lift: 0, hockSide: 1, hockA: 0, pop: false, trickLive: false, near: new Map(), sx: 0, sy: 0 });
    this.res.identity(); this.frame();
  }
  get kmh() { return this.speed * 3.6; }

  update(dt, inp) {
    dt = Math.min(dt, 0.06); const n = Math.max(1, Math.ceil(dt / 0.0085)), h = dt / n;
    // odpowiedź na gałkę: ok. 50 ms do pełnego skrętu, jeszcze szybciej przy puszczeniu
    const want = clamp(-inp.x * this.sens, -1, 1); this.steer = damp(this.steer, want, Math.abs(want) < Math.abs(this.steer) ? 24 : 19, dt); if (Math.abs(this.steer) < 0.002) this.steer = 0;
    if (inp.jumpPressed) this.jumpBuf = 0.16;
    this.safeT -= dt; this.landT += dt; this.wob = damp(this.wob, 0, this.wob > 0.5 ? 1.5 : 2.6, dt); this.unsteady = Math.max(0, this.unsteady - dt);
    if (this.chain && !this.air && !this.crashed && this.grind <= 0 && (this.comboT -= dt) <= 0) this.bank();
    for (let i = 0; i < n; i++) { if (this.crashed) this.stepCrash(h, inp); else if (this.air) this.stepAir(h, inp); else this.stepGround(h, inp); this.jumpBuf -= h; if (!this.crashed) this.collide(); }
    this.speed = this.vel.length(); this.comp = damp(this.comp, 0, 4.6, dt); this.preK = damp(this.preK, this.preload ? 1 : 0, 14, dt);
    if (!this.air && !this.crashed && !this.boosting) this.boost = Math.min(1, this.boost + dt * (0.045 + 0.05 * sat(Math.abs(this.edge) * 1.5) * sat(this.speed / 15)));
    this.present(dt, inp);
  }

  // ---------------------------------------------------------------- JAZDA
  stepGround(dt, inp) {
    const g = this.world.ground(this.pos.x, this.pos.z, this.g), k = this.k, v = this.vel; _n.set(g.nx, g.ny, g.nz);
    const sp = v.length(), fin = this.finished, r = g.ramp, onRamp = !!r && !r.box, lip = onRamp && g.u > r.L * 0.4;
    // gałka do siebie na końcu skoczni to przygotowanie do salta, nie hamowanie
    const brake = fin ? 1 : lip ? 0 : sat(-inp.y), up = fin ? 0 : sat(inp.y), st = (fin ? this.steer * 0.4 : this.steer) * (1 - 0.45 * this.wob);
    this.onBox = !!r?.box && g.add > 0.2; if (this.onBox) { this.slideR = r; this.u1 = g.u; if (this.grind <= 0) this.u0 = g.u; if (r.rail) { const c = Math.cos(r.yaw), s = Math.sin(r.yaw), k = Math.min(1, dt * 7) * (1 - 0.75 * Math.abs(this.steer)), l = v.x * c - v.z * s; this.pos.x -= g.v * k * c; this.pos.z += g.v * k * s; v.x -= l * k * c; v.z += l * k * s; this.yaw += wrapPi(r.yaw - this.yaw) * k * 0.6; } } if (this.getup > 0) this.getup -= dt;
    // skręt: wychylenie gałki wprost ustala prędkość obrotu nart; bez wychylenia narty jadą prosto
    let rate = st * lerp(2.35, 0.84, smooth(2, 33, sp)) * k.turn * (1 + 0.45 * brake) * (this.onBox ? 0.25 : lip ? 0.55 : 1);
    if (rate * this.slip > 0) rate *= 1 - smooth(brake > 0.3 ? 0.9 : 0.3, brake > 0.3 ? 1.35 : 0.62, Math.abs(this.slip)); // narty nie wyprzedzają toru jazdy bez końca
    this.yaw += rate * dt;
    _f.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); _f.addScaledVector(_n, -_f.dot(_n)).normalize(); _s.crossVectors(_f, _n); // w prawo
    const vn = v.dot(_n); this.lift = damp(this.lift, vn / Math.max(dt, 1e-4), 22, dt); // przyspieszenie potrzebne, by trzymać się podłoża
    v.y -= G * dt; v.addScaledVector(_n, -v.dot(_n));
    const vf = v.dot(_f), vs = v.dot(_s), slip = sp > 0.6 ? Math.atan2(vs, vf) : 0; this.slip = slip;
    const load = 1 + sat(-this.lift * 0.02), grip = 18 * k.grip * (1 - 0.42 * brake) * load * (1 - 0.35 * this.wob), fwd = Math.max(sp, 2.5);
    if (Math.abs(slip) < PI * 0.6) { // krawędź prowadzi: obrót wektora prędkości w stronę nart, nadmiar to ześlizg
      const max = (grip / fwd) * dt, rot = clamp(slip * Math.min(1, dt * 15), -max, max), c = Math.cos(rot), s = Math.sin(rot), a = v.dot(_f), b = v.dot(_s); v.copy(_f).multiplyScalar(a * c + b * s).addScaledVector(_s, b * c - a * s);
    } else v.addScaledVector(_s, -vs * Math.min(1, dt * 3));
    let dec = k.glide * G * _n.y + Math.abs(Math.sin(slip)) * 6.2 + Math.abs(rate) * sp * 0.022;
    this.tuck = sp > 5 ? up : 0; dec += sp * sp * 0.0036 * k.drag * (1 - 0.4 * this.tuck) * (1 + 0.25 * brake);
    dec += brake * (6.6 + (fin ? 3 : 0)) * k.stab * sat(sp / 1.5);
    const off = Math.abs(g.o) - g.w; if (off > 1) dec += 0.65 * sat(off / 6) / k.stab * sat(sp / 6); // głęboki śnieg poza trasą
    const L = v.length(); if (L > 0.001) v.multiplyScalar(Math.max(0, L - dec * dt) / L);
    this.push = 0; if (up > 0.1 && !fin && sp < 8.5) { v.addScaledVector(_f, 3.8 * up * (1 - sp / 11) * dt); this.push = up; } // odepchnięcia kijkami
    this.boosting = !fin && inp.boost && this.boost > 0.01 && brake < 0.3 && (this.boosting || this.boost > 0.08);
    if (this.boosting) { v.addScaledVector(_f, 8.2 * dt); this.boost = Math.max(0, this.boost - dt * 0.3); }
    this.edge = clamp(rate * sp / 22, -1, 1); this.brakeK = brake;
    // chwiejne lądowanie: zbyt ostry ruch w stronę przechyłu kończy się upadkiem
    if (this.unsteady > 0 && sp > 6 && (this.steer * this.wobDir > 0.8 || brake > 0.85)) { this.unsteady = 0; return this.crash('Utrata równowagi!', 'side', this.wobDir); }
    const py = this.pos.y; this.pos.addScaledVector(v, dt);
    const g2 = this.world.ground(this.pos.x, this.pos.z, this.g), gap = this.pos.y - g2.h;
    if (g2.h - py > 0.75 + sp * dt * 1.2) { // ściana (np. tył skoczni)
      this.pos.addScaledVector(v, -dt * 1.5); if (sp > 7) return this.crash('Uderzenie w skocznię!', 'front'); v.multiplyScalar(-0.25); this.world.ground(this.pos.x, this.pos.z, this.g); this.pos.y = this.g.h; return;
    }
    // skok: na skoczni wciśnięcie ugina nogi, a wybicie następuje dokładnie na krawędzi
    if (this.jumpBuf > 0 && !fin) { if (onRamp && g.u > r.L * 0.12) { this.preload = true; this.pop = g.u > r.L * 0.72; this.jumpBuf = 0; } else return this.jump(g, false); }
    if (gap > 0.1 + sp * 0.0022) { if (this.preload) return this.jump(g, true); return this.takeoff(onRamp, inp); }
    if (!onRamp && !this.onBox && sp > 9 && this.lift > G * _n.y + 7.5) { this.pos.y = Math.max(this.pos.y, g2.h + 0.02); return this.takeoff(false, inp); } // garb wyrzuca w powietrze
    if (this.preload && !onRamp) { this.preload = false; return this.jump(g, false); }
    this.pos.y = g2.h; this.up.lerp(_a.set(g2.nx, g2.ny, g2.nz), 1 - Math.exp(-13 * dt)).normalize();
    if (this.onBox) { this.grind += dt; if (this.grind > 0.25) this.cb.grind?.(this.grind); } else if (this.grind > 0) this.endGrind();
  }
  endGrind() { const t = this.grind, r = this.slideR, part = (this.u1 - this.u0) / r.L; this.grind = 0; if (t > 0.25 && part > 0.2) this.award(`${r.label || 'Box'} Slide`, 130 + t * 320 + (part > 0.7 ? 120 : 0), { key: 'slide' + (r.label || ''), n: 1, slide: part, real: true, deg: 0, flips: 0, back: 0, front: 0, grabs: [] }); }

  jump(g, ramp) {
    this.jumpBuf = 0; this.preload = false; let p = 4.2 * this.k.jump; if (ramp) p *= this.pop ? 1.3 : 1.1; else this.pop = false;
    _n.set(g.nx, g.ny, g.nz); this.vel.addScaledVector(_n, p * 0.72); this.vel.y += p * 0.36; this.pos.y += 0.05; this.takeoff(true);
  }
  takeoff(live, inp) {
    if (this.grind > 0) this.endGrind();
    Object.assign(this, { air: true, airT: 0, spin: 0, flip: 0, tilt: 0, spinV: 0, flipV: 0, grabT: 0, grabbing: null, grabs: {}, neutral: 0, boostN: 0, boostWas: true, spreading: false, crossing: false, peak: 0, push: 0, grabReady: false, boosting: false, trickLive: false, preload: false, corkT: 0, lift: 0, unsteady: 0 });
    // nogi i sprężystość nart tłumią bardzo mocne wybicie: lot zostaje długi, ale tor jest naturalny, a lądowanie do ustania
    const sl = this.world.course.slope(-this.pos.z), q = Math.hypot(1, sl), vp = (this.vel.y - this.vel.z * sl) / q; if (vp > SOFT) { const cut = (vp - SOFT) * 0.52; this.vel.y -= cut / q; this.vel.z += (cut * sl) / q; }
    this.segs = []; this.f0 = this.s0 = 0; this.live = live; this.x0 = this.pos.x; this.z0 = this.pos.z;
    // Gałka trzymana od siebie (zjazd) nie odpala salta: trzeba ją puścić i pchnąć jeszcze raz albo mocniej.
    // Na zwykłym garbie nie liczy się też trzymany skręt.
    this.latch = { x: live ? 0 : inp?.x || 0, y: live ? Math.max(0, this.lastY || 0) : inp?.y || 0 }; this.cb.jump?.(live, this.speed);
  }

  // ---------------------------------------------------------------- LOT I OBROTY
  /** Zwalnia oś zablokowaną przy wybiciu, gdy gracz ją puści, odwróci albo wyraźnie dociśnie. */
  freed(axis, v) { const l = this.latch[axis]; if (!l) return v; if (Math.abs(v) < 0.22 || v * l < 0 || Math.abs(v) > Math.abs(l) + 0.2) { this.latch[axis] = 0; return v * l < 0 || Math.abs(v) >= 0.22 ? v : 0; } this.latch[axis] = l; return 0; }

  stepAir(dt, inp) {
    this.airT += dt; const v = this.vel, k = this.k; v.y -= G * dt; const L = v.length(); v.multiplyScalar(1 - Math.min(0.5, L * 0.0011 * dt));
    // gałka → docelowa prędkość kątowa; moment obrotowy jest ograniczony, więc rotacja narasta płynnie
    const rx = this.freed('x', inp.x), ry = this.freed('y', inp.y), ix = axial(rx, ry), iy = axial(ry, rx); this.sx = ix; this.sy = iy;
    const maxS = 10.4 * k.spin * this.trickSens, maxF = 8.2 * k.spin * this.trickSens;
    this.spinV = ix ? this.torque(this.spinV, -ix * maxS, 52, dt) : this.settle(this.spin, this.spinV, PI, maxS, dt);
    this.flipV = iy ? this.torque(this.flipV, -iy * maxF, 44, dt) : this.settle(this.flip, this.flipV, TAU, maxF, dt);
    const both = Math.abs(ix) > 0.15 && Math.abs(iy) > 0.15; if (both) this.corkT += dt; this.tilt = damp(this.tilt, both ? Math.sign(this.spinV || 1) * 0.42 * Math.min(Math.abs(ix), Math.abs(iy)) * 1.4 : 0, both ? 4 : 6.5, dt);
    this.spin += this.spinV * dt; this.flip += this.flipV * dt; this.track();
    if (this.latch.x) { this.yaw += this.steer * 0.5 * dt; _a.set(-v.z, 0, v.x).normalize(); v.addScaledVector(_a, -this.steer * 1.2 * dt); }
    if (!inp.jump) this.grabReady = true;
    if (inp.jump && this.grabReady && this.airT > 0.1) { if (!this.grabbing) this.grabbing = this.pickGrab(inp); this.grabT += dt; this.hold(this.grabbing, dt); } else this.grabbing = null;
    // TURBO w powietrzu: przytrzymane to Spread Eagle, a puszczone i wciśnięte drugi raz to skrzyżowane narty
    if (inp.boost && !this.boostWas) this.boostN++; this.boostWas = inp.boost; const fig = inp.boost && this.boostN > 0 && !this.grabbing; this.crossing = fig && this.boostN % 2 === 0; this.spreading = fig && !this.crossing; if (fig) this.hold(this.crossing ? 'cross' : 'spread', dt);
    this.pos.addScaledVector(v, dt); const g = this.world.ground(this.pos.x, this.pos.z, this.g); this.peak = Math.max(this.peak, this.pos.y - g.h);
    // tułów ustawia się powoli do zbocza, na którym narciarz wyląduje
    _a.set(g.nx, g.ny, g.nz); _a.y += 0.25; this.up.lerp(_a.normalize(), 1 - Math.exp(-2.4 * dt)).normalize();
    if (Math.abs(this.spin) > 1 || Math.abs(this.flip) > 1 || this.segs.length || this.grabbing || fig || this.trickLive) { this.trickLive = true; this.cb.trickLive?.(this.describe(true)); }
    // kontakt: stojąc dotykają narty, w przechyle bok, a głową w dół – kask
    this.frame(); _b.copy(Y).applyQuaternion(this.body); _n.set(g.nx, g.ny, g.nz); const c = _b.dot(_n), R = c > 0 ? lerp(0.38, COM, c) : lerp(0.38, 0.8, -c); if (this.pos.y + COM - R <= g.h && v.dot(_n) < 1.5) this.land(g);
  }
  pickGrab({ x, y }) { if (Math.hypot(x, y) < 0.4) return this.neutral++ % 2 ? 'indy' : 'mute'; if (y < -0.3 && Math.abs(x) > 0.3) return 'indy'; return Math.abs(x) > Math.abs(y) ? (x < 0 ? 'safety' : 'japan') : y > 0 ? 'nose' : 'tail'; }
  hold(k, dt) { this.grabs[k] = (this.grabs[k] || 0) + dt; }
  torque(v, target, acc, dt) { const a = acc * (v * target < 0 ? 1.6 : 1) * dt; return v + clamp(target - v, -a, a); }
  /** Gałka w środku: rotacja hamuje i ciało wraca do najbliższej pozycji do lądowania. */
  settle(a, v, step, max, dt) {
    if (!this.assist) return v * Math.exp(-5.5 * dt);
    const t = Math.round((a + v * 0.17) / step) * step; return clamp(v + ((t - a) * 62 - v * 15.5) * dt, -max * 1.1, max * 1.1);
  }
  /** Zapamiętuje ukończone obroty, także gdy w jednym skoku kierunek się zmienia. */
  track() {
    for (const [a, v, s, step] of [['flip', this.flipV, 'f0', TAU], ['spin', this.spinV, 's0', PI]]) {
      const d = this[a] - this[s]; if (d * v < 0 && Math.abs(v) > 1.2 && Math.abs(d) > step * 0.82) { const n = Math.round(Math.abs(d) / step); this.segs.push([a, Math.sign(d), n]); this[s] += Math.sign(d) * n * step; }
    }
  }
  describe(live) {
    const sum = { 'flip1': 0, 'flip-1': 0, 'spin1': 0, 'spin-1': 0 }; for (const [a, d, n] of this.segs) sum[a + d] += n;
    const cnt = (d, step) => (live ? Math.floor((Math.abs(d) + (step === TAU ? 0.9 : 0.5)) / step) : Math.round(Math.abs(d) / step)), df = this.flip - (this.f0 || 0), ds = this.spin - (this.s0 || 0); sum['flip' + (df < 0 ? -1 : 1)] += cnt(df, TAU); sum['spin' + (ds < 0 ? -1 : 1)] += cnt(ds, PI);
    const mul = ['', '', 'Double ', 'Triple ', 'Quad '], back = sum.flip1, front = sum['flip-1'], flips = back + front, L = sum.spin1, Rt = sum['spin-1'], deg = Math.max(L, Rt) * 180, fl = [], sp = []; let pts = 0;
    if (back) { fl.push(mul[Math.min(back, 4)] + 'Backflip'); pts += 500 * back + 350 * (back - 1) * back; } if (front) { fl.push(mul[Math.min(front, 4)] + 'Frontflip'); pts += 520 * front + 360 * (front - 1) * front; }
    for (const c of [Rt, L]) if (c) { sp.push(String(c * 180)); pts += SPIN_PTS[Math.min(c, SPIN_PTS.length - 1)]; }
    if (flips && deg >= 180) pts += 260 * flips * Math.min(2, deg / 360);
    const grabs = Object.keys(this.grabs).filter((k) => this.grabs[k] > (k === 'spread' ? 0.3 : 0.16)), gn = grabs.map((k) => GRABS[k].name); for (const k of grabs) pts += GRABS[k].pts + Math.min(1.6, this.grabs[k]) * 130;
    // nazwa: „Backflip 360”, „720 Tail Grab”, „Double Backflip + Mute Grab”
    const head = fl.length ? [[fl[0], sp[0]].filter(Boolean).join(' '), ...fl.slice(1), ...sp.slice(1)] : sp.length ? [[sp[0], gn.shift()].filter(Boolean).join(' '), ...sp.slice(1)] : [], names = [...head, ...gn];
    return { title: names.join(' + '), names, pts, deg, flips, back, front, grabs, n: fl.length + sp.length + grabs.length };
  }

  // ---------------------------------------------------------------- LĄDOWANIE
  land(g) {
    const v = this.vel; _n.set(g.nx, g.ny, g.nz); const vn = Math.max(0, -v.dot(_n)), k = this.k, tol = (this.assist ? 1.12 : 0.86) * lerp(0.92, 1.1, sat(k.stab - 0.4));
    // rzeczywiste ustawienie ciała względem zbocza i kierunku jazdy
    const up = _b.copy(Y).applyQuaternion(this.body), tilt = Math.acos(clamp(up.dot(_n), -1, 1)); _f.copy(v).addScaledVector(_n, -v.dot(_n)); const sp = _f.length(); if (sp > 1) _f.normalize(); else _f.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); _s.crossVectors(_f, _n);
    const fore = up.dot(_f), side = up.dot(_s); _a.copy(Z).negate().applyQuaternion(this.body); _a.addScaledVector(_n, -_a.dot(_n)); const head = _a.lengthSq() > 0.02 ? Math.atan2(-_a.dot(_s), _a.dot(_f)) : 0, sw = Math.abs(head) > PI / 2, off = sw ? PI - Math.abs(head) : Math.abs(head);
    const T = this.describe(false), air = this.airT, yawSki = _a.lengthSq() > 0.02 ? Math.atan2(-_a.x, -_a.z) : this.yaw; this.air = false; this.landT = 0; this.trickLive = false;
    this.pos.y = Math.max(this.pos.y, g.h); if (tilt < 1.2) this.pos.y = g.h; this.comp = Math.max(this.comp, sat(vn / 10.5)); this.pop2 = this.pop; this.pop = false;
    const bad = tilt > 0.92 * tol ? 'tilt' : off > 1.02 * tol && sp > 4 ? 'head' : vn > 19.5 * k.stab ? 'hard' : null;
    const dist = Math.hypot(this.pos.x - this.x0, this.pos.z - this.z0); this.cb.air?.(air, bad ? 0 : dist, bad ? 0 : this.peak);
    if (bad && this.safeT <= 0) {
      v.addScaledVector(_n, vn); this.cb.land?.(vn, true); const back = this.flipV > 0 || (Math.abs(this.flipV) < 0.5 && fore < 0);
      if (bad === 'tilt') return Math.abs(side) > Math.abs(fore) * 1.3 ? this.crash('Lądowanie na boku!', 'side', -Math.sign(side) || 1) : fore < 0 ? this.crash(back ? 'Za mało obrotu!' : 'Za dużo obrotu!', 'back') : this.crash(back ? 'Za dużo obrotu!' : 'Za mało obrotu!', 'front');
      return bad === 'head' ? this.crash('Narty w poprzek!', 'side', Math.sign(head) || 1) : this.crash('Za twarde lądowanie!', 'hard');
    }
    v.addScaledVector(_n, vn);
    // resztka obrotu znika płynnie już po dotknięciu śniegu (bez przeskoku modelu)
    _q.copy(this.body); this.yaw = sw ? yawSki + PI : yawSki; if (sp > 3) { const hv = Math.atan2(-_f.x, -_f.z); this.yaw = hv + clamp(wrapPi(this.yaw - hv), -0.5, 0.5); } this.up.lerp(_n, 0.7).normalize(); this.spin = this.flip = this.tilt = this.spinV = this.flipV = 0; this.frame(); this.res.copy(this.rootQ).invert().multiply(_q);
    const wob = Math.max(smooth(0.3, 0.9, tilt), smooth(0.35, 1.0, off), smooth(10, 18, vn / k.stab) * 0.85), perfect = wob < 0.06 && vn < 12.5; this.wob = Math.max(this.wob, wob); this.wobDir = Math.sign(side || head || 1); if (wob > 0.12) v.multiplyScalar(1 - 0.22 * wob); if (wob > 0.55) { this.unsteady = 0.85; this.cb.unsteady?.(); }
    this.cb.land?.(vn, false); const real = T.n > 0; let pts = T.pts; if (air > 0.9) pts += (air - 0.6) * 90;
    if (real || air > 1.3) {
      if (!real) T.title = this.pop2 ? 'Czysty wyskok' : 'Długi lot'; if (sw) { T.title = `Switch ${T.title}`; pts *= 1.15; } if (this.pop2) pts += 60;
      this.award(T.title, pts * (perfect ? 1.25 : wob > 0.4 ? 0.7 : 1), { ...T, key: T.title, perfect, sketchy: wob > 0.4, air, dist, real });
    }
    if (this.jumpBuf > 0) this.jump(g, false);
  }
  /**
   * Dokłada trik do bieżącej kombinacji. Punkty trafiają na konto dopiero, gdy seria skończy się bez upadku;
   * powtarzany trik jest wart coraz mniej i nie podnosi mnożnika.
   */
  award(title, pts, x) {
    const rep = this.last.filter((k) => k === x.key).length; this.last.push(x.key); if (this.last.length > 8) this.last.shift(); pts = Math.round((pts * Math.pow(0.6, rep)) / 10) * 10;
    const C = (this.chain ||= { pot: 0, n: 0, list: [] }); C.pot += pts; C.list.push(title); if (!rep && x.real) C.n += x.n; this.combo = comboMult(C.n); this.comboT = CHAIN_T; this.boost = Math.min(1, this.boost + 0.12 + pts / 3500);
    this.cb.trick?.({ ...x, title, pts, repeat: rep > 0, mult: this.combo, chain: C });
  }
  /** Czyste zakończenie serii: punkty × mnożnik trafiają do wyniku. */
  bank() { const C = this.chain; this.chain = null; this.comboT = 0; if (!C) return; const mult = this.combo; this.combo = 1; this.last = []; this.cb.bank?.({ total: Math.round((C.pot * mult) / 10) * 10, pot: C.pot, mult, n: C.n, list: C.list }); }

  // ---------------------------------------------------------------- KOLIZJE I UPADEK
  collide() {
    if (this.safeT > 0) return; const p = this.pos, sp = this.vel.length();
    for (const o of this.world.near(p.x, p.z)) {
      if (p.y > o.top || p.y + 1.6 < (o.bottom ?? -1e9)) continue; const dx = p.x - o.x, dz = p.z - o.z, q = Math.hypot(dx, dz), R = o.r + 0.3;
      if (q < R) {
        const nx = dx / (q || 1), nz = dz / (q || 1), vn = -(this.vel.x * nx + this.vel.z * nz); p.x = o.x + nx * R; p.z = o.z + nz * R;
        if (vn > 5.5 * this.k.stab) { this.vel.x += nx * vn * 1.35; this.vel.z += nz * vn * 1.35; this.vel.multiplyScalar(0.45); return this.crash(o.msg || 'Drzewo!', 'back'); }
        if (vn > 0) { this.vel.x += nx * vn; this.vel.z += nz * vn; this.vel.multiplyScalar(0.985); if (vn > 2) { this.wob = Math.max(this.wob, 0.45); this.wobDir = Math.sign(nx * Math.cos(this.yaw) - nz * Math.sin(this.yaw)) || 1; } }
      } else if (o.tree && q < R + 1.5 && sp > 14) { const t = this.near.get(o); if (!t || performance.now() - t > 5000) { this.near.set(o, performance.now()); this.cb.nearMiss?.(); } }
    }
  }
  /** kind: front – przez dzioby, back – na plecy, side – przez krawędź, hard – złożenie nóg. */
  crash(why, kind = 'front', dir = 1) {
    if (this.crashed) return; this.frame(); this.crashQ.copy(this.body); const sp = this.vel.length(); _f.copy(this.vel).setY(0); if (_f.lengthSq() < 0.1) _f.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); _f.normalize(); _s.crossVectors(_f, Y);
    // pęd: reszta obrotu z powietrza i wywrócenie zależne od rodzaju upadku
    this.crashW.copy(_s).multiplyScalar(kind === 'front' ? -(3.5 + sp * 0.17) : kind === 'back' ? 2.4 : kind === 'hard' ? 1.2 : 0); if (kind === 'side') this.crashW.addScaledVector(_f, dir * (3.2 + sp * 0.1)).addScaledVector(Y, dir * 1.5);
    if (this.air || this.spinV || this.flipV) this.crashW.addScaledVector(_s, this.flipV * 0.5).addScaledVector(Y, this.spinV * 0.4);
    Object.assign(this, { crashed: true, crashT: 0, kind, air: false, grind: 0, boosting: false, preload: false, unsteady: 0, wob: 0, spin: 0, flip: 0, tilt: 0, spinV: 0, flipV: 0, jumpBuf: 0, crashH: this.pos.y + COM - this.world.ground(this.pos.x, this.pos.z, this.g).h }); const C = this.chain, lost = C ? Math.round((C.pot * this.combo) / 10) * 10 : 0; this.chain = null; this.combo = 1; this.comboT = 0; this.last = []; this.cb.crash?.(why, sp, lost);
  }
  stepCrash(dt, inp) {
    this.crashT += dt; const v = this.vel, W = this.crashW; v.y -= G * dt; this.pos.addScaledVector(v, dt); const g = this.world.ground(this.pos.x, this.pos.z, this.g); _n.set(g.nx, g.ny, g.nz); _b.copy(Y).applyQuaternion(this.crashQ); const c = Math.abs(_b.dot(_n)), touch = this.pos.y <= g.h + 0.02;
    if (this.pos.y <= g.h) {
      this.pos.y = g.h; const vn = v.dot(_n); if (vn < 0) v.addScaledVector(_n, -vn * (vn < -4 ? 1.3 : 1)); const L = v.length(); v.multiplyScalar(Math.max(0, L - (this.kind === 'back' ? 7 : 8.6) * dt) / (L || 1));
    }
    const sp = v.length(); if (touch) {
      // koziołkowanie, dopóki jest prędkość, potem ciało kładzie się na śniegu
      _f.copy(v).normalize(); _w.crossVectors(_n, _f).multiplyScalar({ front: 1, side: 0.75, back: 0.12, hard: 0.25 }[this.kind] * smooth(4, 13, sp) * Math.min(7.5, sp * 0.45)); const a = 1 - Math.exp(-(sp > 5 ? 2.4 : 6) * dt); W.lerp(_w, a);
      if (sp < 9) { _a.copy(_b).addScaledVector(_n, -_b.dot(_n)); if (_a.lengthSq() < 0.01) _a.copy(_f).negate(); _a.normalize(); W.addScaledVector(_w.crossVectors(_b, _a), 22 * dt * smooth(9, 3, sp)); W.multiplyScalar(Math.exp(-3.5 * dt)); }
    }
    const wl = W.length(); if (wl > 1e-4) this.crashQ.premultiply(_q.setFromAxisAngle(_a.copy(W).divideScalar(wl), wl * dt)).normalize();
    this.crashH = damp(this.crashH, lerp(0.24, 0.8, c), touch ? 12 : 4, dt); this.up.lerp(_n, dt * 5).normalize();
    const early = this.crashT > 0.9 && sp < 5 && (Math.hypot(inp.x, inp.y) > 0.5 || inp.jump); if (early || (this.crashT > 1.5 && sp < 1.6) || this.crashT > 3.2) this.recover();
  }
  recover() {
    const c = this.world.course.closest(this.pos.x, -this.pos.z), d = clamp(-this.pos.z, 4, this.world.course.len + 100), w = c.half(d), o = clamp(this.pos.x - c.x(d), -w * 0.75, w * 0.75), was = this.crashed; if (was) { _q3.copy(this.crashQ); }
    const off = (d < this.world.course.len + 10 && Math.abs(this.pos.x - c.x(d)) > w * 0.75 + 4) || this.world.near(this.pos.x, this.pos.z).some((q) => Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < q.r + 2.5);
    if (off) { this.pos.x = c.x(d) + o; this.pos.z = -d; } this.world.ground(this.pos.x, this.pos.z, this.g); this.pos.y = this.g.h; this.vel.set(0, 0, 0); this.up.set(this.g.nx, this.g.ny, this.g.nz); this.yaw = c.yaw(d); Object.assign(this, { crashed: false, air: false, safeT: 1.8, spin: 0, flip: 0, tilt: 0, spinV: 0, flipV: 0, slip: 0, edge: 0, boost: Math.max(this.boost, 0.35) });
    this.frame(); if (was && !off) { this.res.copy(this.rootQ).invert().multiply(_q3); this.getup = 0.9; } else this.res.identity(); this.cb.recover?.(off);
  }

  // ---------------------------------------------------------------- ORIENTACJA I POZA
  /** Układ nart (kurs + zbocze) oraz pełna orientacja ciała w przestrzeni. */
  frame() {
    _a.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); _a.addScaledVector(this.up, -_a.dot(this.up)).normalize(); _w.crossVectors(_a, this.up).normalize(); _m.makeBasis(_w, this.up, _a.clone().negate()); this.rootQ.setFromRotationMatrix(_m);
    // salto wokół osi poprzecznej toru lotu, obrót wokół własnej osi ciała, przechył w korku
    if (this.air) this.body.copy(this.rootQ).multiply(_q.setFromAxisAngle(X, this.flip)).multiply(_q.setFromAxisAngle(Z, this.tilt)).multiply(_q.setFromAxisAngle(Y, this.spin)).multiply(this.res); else this.body.copy(this.rootQ).multiply(this.res); return this.body;
  }
  present(dt, inp) {
    this.lastY = inp.y; const sk = this.skier, r = sk.root, gnd = !this.air && !this.crashed; this.res.slerp(I, 1 - Math.exp(-(this.air ? 5 : this.getup > 0 ? 4.6 : 9) * dt)); this.frame(); r.position.copy(this.pos); r.quaternion.copy(this.rootQ);
    const hard = this.brakeK * smooth(5, 11, this.speed) * (gnd ? 1 : 0); if (hard > 0.3 && Math.abs(this.steer) > 0.15) this.hockSide = Math.sign(this.steer); this.hockA = damp(this.hockA, hard * this.hockSide * 1.1, 9, dt);
    if (this.crashed) { sk.pivot.quaternion.copy(this.rootQ).invert().multiply(this.crashQ); sk.pivot.position.y = this.crashH; }
    else { sk.pivot.quaternion.copy(this.rootQ).invert().multiply(this.body); if (gnd) sk.pivot.quaternion.multiply(_q.setFromAxisAngle(Y, this.hockA + clamp(this.slip, -0.5, 0.5) * 0.3)); const lie = 1 - Math.abs(_b.copy(Y).applyQuaternion(sk.pivot.quaternion).y); sk.pivot.position.y = damp(sk.pivot.position.y, gnd ? lerp(COM, 0.3, lie * (this.getup > 0 ? 1 : 0.3)) : COM, this.getup > 0 ? 12 : 30, dt); }
    const rot = this.air ? sat(Math.abs(this.flipV) / 6) : 0, tw = this.air ? sat(Math.abs(this.spinV) / 9) : 0; let near = 0; if (this.air && this.vel.y < 0) near = sat(1 - (this.pos.y - this.g.h) / Math.max(1.2, -this.vel.y * 0.45)) * (1 - rot);
    sk.pose(dt, { lean: gnd ? clamp(this.edge * 1.0 + this.steer * 0.14, -0.95, 0.95) : 0, steer: gnd ? this.steer : 0, tuck: gnd ? this.tuck * (1 - Math.abs(this.steer) * 0.6) + (this.boosting ? 0.35 : 0) : 0, brake: gnd ? this.brakeK * (1 - hard) : 0, air: this.air ? 1 : 0, airT: this.airT, comp: gnd ? this.comp : 0, pre: this.preK, spread: this.air && this.spreading ? 1 : 0, grab: this.air && this.grabbing ? 1 : 0, grabKind: this.grabbing, cross: this.air && this.crossing ? 1 : 0, ball: this.air ? sat((Math.abs(this.flipV) - 6.2) / 2) : 0, sit: this.seat ? 1 : 0, push: gnd ? this.push : 0, crash: this.crashed ? sat(this.speed / 6 + 0.35) : 0, limp: this.crashed ? smooth(0.5, 1.4, this.crashT) : 0, look: this.air ? clamp(-this.sx, -1, 1) : this.steer, tuckAir: Math.max(rot, this.grabbing ? 0.55 : 0), twist: tw * Math.sign(this.spinV), flipDir: Math.sign(this.flipV), hock: hard, hockSide: this.hockSide, cheer: this.finished && this.speed < 3 ? this.cheer || 0 : 0, wob: gnd ? this.wob : 0, wobDir: this.wobDir, reach: near, getup: this.getup > 0 ? sat(this.getup / 0.9) : 0 }, this.speed);
  }
}
