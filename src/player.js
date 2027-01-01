// Gracz: spina fizycznego narciarza (src/phys) z grą. Nazywa i punktuje to, co ciało naprawdę zrobiło,
// pilnuje kombinacji, upadków i podnoszenia się, a szkielet postaci ustawia wprost z symulacji.
import * as THREE from 'three';
import { clamp, lerp, smooth, wrapPi } from './util.js';
import { itemById, skiFlex, GRABS, SPIN_PTS } from './data.js';
import { Rider } from './phys/rider.js';
import { DT, NP, placeParts } from './phys/body.js';
import { PressJudge, BUTTER_PTS } from './butter.js';

const PI = Math.PI, TAU = PI * 2, CHAIN_T = 5.5, GETUP = 0.95;
/** Mnożnik kombinacji: każdy kolejny element dokłada połówkę. */
export const comboMult = (n) => Math.min(8, 1 + Math.max(0, n - 1) * 0.5);
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion(), _a = V(), _b = V(), _w = V(), _m = new THREE.Matrix4();
const LOST = { side: 'Utrata równowagi!', front: 'Przez dzioby!', back: 'Na plecy!', trunk: 'Utrata równowagi!' };

export class Player {
  constructor(world, skier, cb) {
    this.world = world; this.skier = skier; this.cb = cb; this.pos = V(); this.vel = V(); this.up = new THREE.Vector3(0, 1, 0); this.g = {}; this.assist = 0.67; this.sens = 1; this.trickSens = 1; this.cheer = 0;
    this.rider = new Rider(world); this.judge = new PressJudge(this); this.off = V(); this.s0 = V(); this.rootQ = Qn(); this.P = Array.from({ length: NP }, V); this.Q = Array.from({ length: NP }, Qn); this.setSkis('s0'); this.spawn(0, 0);
  }
  /** Cechy nart ze sklepu zmieniają prawdziwe parametry: opór, poślizg, krawędź, promień łuku, siłę wybicia i stabilność. */
  setSkis(id, perk = {}) {
    const it = itemById('skis', id), [v, t, j, s, f] = it.st, F = skiFlex(it), k = (a, b, x) => lerp(a, b, (x - 1) / 9); this.perk = perk;
    Object.assign(this.rider.k, { drag: k(1.16, 0.8, v), glide: k(0.05, 0.026, v), turn: k(0.92, 1.1, t), carve: k(0.92, 1.18, t), grip: k(0.9, 1.2, t * 0.6 + s * 0.4), power: k(0.88, 1.12, j) * (1 + (perk.pop || 0)), stab: k(0.88, 1.25, s), float: k(0.68, 1.4, f), flexF: F.front, flexR: F.rear, damp: F.damp }); this.rider.k.grip *= 1 + (perk.edge || 0);
  }
  spawn(d, o, speed = 0) { const w = this.world; if (w.open) return this.place(w.home.x, w.home.z, w.home.yaw, speed); const c = this.world.course; this.place(c.x(d) + o, -d, c.yaw(d), speed); }
  place(x, z, yaw, speed = 0) {
    this.rider.world = this.world; this.rider.place(x, z, yaw, speed); this.acc = 0; this.clear(speed, yaw);
    this.sync(1); this.off.copy(this.want()); this.sync(1);
  }
  /** Czyści stan gry (triki, kombinacja, upadek) bez dotykania ciała. */
  clear(speed, yaw) {
    Object.assign(this, { air: false, airT: 0, crashed: false, crashT: 0, getup: 0, safeT: 0, landT: 9, combo: 1, comboT: 0, chain: null, last: [], flip: 0, spin: 0, flipV: 0, spinV: 0, segs: [], f0: 0, sp0: 0, grabs: {}, grabbing: null, peak: 0, trickLive: false, told: false, pend: null, grind: 0, slideR: null, u0: 0, u1: 0, seat: false, still: false, finished: false, unsteady: 0, from: null, near: new Map(), side: 1, steer: 0, edge: 0, slip: 0, brakeK: 0, push: 0, speed, yaw }); this.judge.reset();
  }
  get kmh() { return this.speed * 3.6; }

  update(dt, inp) {
    dt = Math.min(dt, 0.06); const R = this.rider; R.assist = +this.assist || 0; R.sens = this.sens; R.trick = this.trickSens; R.cheer = this.finished && this.speed < 3 ? this.cheer || 0 : 0;
    this.safeT -= dt; this.landT += dt; this.getup = R.rise ? GETUP : 0; this.unsteady = Math.max(0, this.unsteady - dt);
    if (this.chain && !this.air && !this.crashed && !this.pend && this.grind <= 0 && !this.judge.on && (this.comboT -= dt) <= 0) this.bank();
    const i = this.orders(inp); this.acc += dt; let n = 0; while (this.acc >= DT && n++ < 18) { this.acc -= DT; R.step(i); if (!Number.isFinite(R.B.com.x + R.sp)) { this.spawn(clamp(-this.pos.z, 2, this.world.course.len), 0); break; } this.after(DT, inp); } if (n > 18) this.acc = 0;
    this.sync(dt); this.present(dt);
  }
  /** Za metą narciarz sam hamuje w poprzek stoku, a tuż po podniesieniu się nie reaguje jeszcze na pełne wychylenia. */
  orders(inp) {
    if (this.finished) { const f = this.speed > 5; if (!f) return { ly: -1, hold: this.speed < 2.5 }; if (Math.abs(this.rider.hock) < 0.1) this.side = this.g.o > 0 ? -1 : 1; return { lx: this.side, ly: -1 }; }
    if (this.rider.rise) return { hold: inp.hold }; return inp;
  }

  // ---------------------------------------------------------------- PO KAŻDYM KROKU SYMULACJI
  after(h, inp) {
    const R = this.rider, B = R.B; if (this.crashed) { this.crashT += h; const sp = B.cv.length(), act = Math.hypot(inp.lx || 0, inp.ly || 0) > 0.5 || inp.crouch; if ((this.crashT > 0.9 && sp < 5 && act) || (this.crashT > 1.5 && sp < 1.6) || this.crashT > 3.4) this.recover(); return; }
    if (R.rise) { if (R.rise.t > 3.2) this.recover(true); return; }
    this.bumpT = Math.max(0, (this.bumpT || 0) - h); if (Math.max(R.ski[0].load, R.ski[1].load) > 2600 && [11, 12].some((k) => this.world.rampAt(B.p[k].x, B.p[k].z) + this.world.rampAt(B.p[k].x, B.p[k].z - 0.8) > 0.12)) this.bumpT = 0.7; // zahaczenie o bok skoczni
    if (R.limp) return this.crash(this.reason());
    if (R.event === 'off') this.takeoff(); else if (R.event === 'on') this.touch();
    if (R.air) this.fly(h); else this.airT = 0; if (!this.finished) this.judge.step(h); this.air = R.air && this.airT > 0.09;
    // lądowanie liczy się dopiero wtedy, gdy narciarz naprawdę je ustoi
    const p = this.pend; if (p) { p.t += h; p.err = Math.max(p.err, Math.abs(R.err), Math.abs(R.th) * 0.8); if (p.err > 0.55 && !p.told && p.air > 0.5) { p.told = true; this.unsteady = 0.8; this.cb.unsteady?.(); } if (p.t > (p.err > 0.4 ? 0.75 : 0.45) || (this.air && this.airT > 0.3)) this.settle(); }
    const box = R.ski[0].box || R.ski[1].box; if (box && !R.air) { const u = R.g0.ramp === box ? R.g0.u : this.u1; if (this.grind <= 0) { this.u0 = u; this.slideR = box; } this.u1 = u; this.grind += h; this.lostBox = 0; if (this.grind > 0.25) this.cb.grind?.(this.grind); } else if (this.grind > 0 && (this.lostBox = (this.lostBox || 0) + h) > 0.07) this.endGrind();
    if (this.safeT <= 0) { const wall = Math.max(R.ski[0].wall, R.ski[1].wall); const side = Math.max(R.ski[0].wallV, R.ski[1].wallV) / (lerp(4.5, 2.6, clamp((R.sp - 5) / 11, 0, 1)) * R.k.stab); const r = R.g0.ramp, beside = !r || Math.abs(R.g0.v) > r.W / 2; /* wjazd w bok skoczni albo boksu z zewnątrz */ if ((wall > 0.8 && R.sp > 7) || (beside && (wall > 0.3 ? side > 1 : side > 1.3 && R.gndT > 0.15))) return this.crash('Uderzenie w skocznię!'); } this.obstacles(B, R);
  }
  /** Uderzenie w drzewo, skałę czy słup (phys/impact.js) i przejazd tuż obok drzewa. */
  obstacles(B, R) {
    const p = B.com, L = this.world.near(p.x, p.z), o = R.impact.check(L); if (o && (this.safeT <= 0 || R.sp > 5)) { R.impact.crash(); return this.crash(o.msg || 'Drzewo!', true); } if (R.impact.on && R.impact.sev > 0.5) this.unsteady = 0.6;
    if (R.sp > 14 && !R.impact.hit) for (const o of L) { if (!o.tree || p.y - 0.5 > o.top) continue; const q = Math.hypot(p.x - o.x, p.z - o.z); if (q > o.r + 1.76) continue; const t = this.near.get(o); if (!t || performance.now() - t > 5000) { this.near.set(o, performance.now()); this.cb.nearMiss?.(); } }
  }

  // ---------------------------------------------------------------- LOT: pomiar tego, co robi ciało
  /** Halfpipe: pomoc prowadzi lot tak, żeby narciarz wrócił na ścianę, z której wyleciał, a nie na koronę. Bez asysty nie działa. */
  keep(h, B) {
    const r = this.tube; if (!this.inPipe(r, B.com)) return; const k = Math.sign(this.pv), q = Math.abs(this.pv); if (q < 8) return; const c = Math.cos(r.yaw) * k, s = -Math.sin(r.yaw) * k, v = B.cv, dy = B.com.y - 0.9 - (this.world.height(r.x - Math.sin(r.yaw) * this.pu, r.z - Math.cos(r.yaw) * this.pu) + r.H - 0.6), t = Math.max(0.12, (v.y + Math.sqrt(Math.max(0, v.y * v.y + 19.6 * dy))) / 9.8), out = v.x * c + v.z * s, a = clamp(((10.1 - q) / t - out) * 7, -16, 16) * Math.min(1, this.assist * 1.2);
    B.tag = 'asysta'; B.shove(c * a, s * a);
  }
  takeoff() { const R = this.rider; if (this.pend) this.settle(); this.from = this.judge.launch(); this.yaw0 = Math.atan2(-R.f.x, -R.f.z); const tr = Math.atan2(-R.t.x, -R.t.z), pre = wrapPi(this.yaw0 - tr - (R.dir < 0 ? PI : 0)); Object.assign(this, { flip: 0, spin: 0, head: Math.abs(pre) < 1 ? pre : 0, twist: 0, inv: false, flipV: 0, spinV: 0, segs: [], f0: 0, sp0: 0, grabs: {}, grabbing: null, peak: 0, told: false, trickLive: false, popped: R.popT < 0.5, dir0: R.dir, x0: R.B.com.x, z0: R.B.com.z, tube: this.assist ? this.world.ramps?.find((r) => r.pipe && this.inPipe(r, R.B.com)) : null }); this.s0.copy(R.s); }
  inPipe(r, p) { const X = p.x - r.x, Z = p.z - r.z, s = Math.sin(r.yaw), c = Math.cos(r.yaw); this.pu = -X * s - Z * c; this.pv = X * c - Z * s; return this.pu > 10 && this.pu < r.L - 8 && Math.abs(this.pv) < 15; }
  fly(h) {
    const R = this.rider, A = R.air3, B = R.B; this.airT = R.airT; if (this.airT > 0.09 && !this.told) { this.told = true; if (this.grind > 0) this.endGrind(); this.cb.jump?.(this.popped, this.speed); } if (this.tube) this.keep(h, B); if (this.airT < 0.03) return;
    // obrót wokół osi poprzecznej z chwili wybicia to salto, a wokół osi ciała – śruba
    this.flipV = A.w.dot(this.s0); this.spinV = A.w.dot(A.u); this.flip += this.flipV * h; this.twist += this.spinV * h; if (A.u.y < 0.2) this.inv = true;
    // bez salta śrubę wyznacza kurs nart i bioder (także w pochyleniu), a do góry nogami – skręt wokół osi ciała
    const yaw = Math.atan2(-A.f.x, -A.f.z); this.head += wrapPi(yaw - this.yaw0); this.yaw0 = yaw; this.spin = this.inv ? this.twist : this.head; this.track(); this.peak = Math.max(this.peak, B.com.y - 0.85 - R.g0.h);
    this.grabbing = null; for (const e of [0, 1]) { const H = B.hands[e]; if (H) { this.grabbing = H.kind || 'own'; if (H.kind === 'own') this.grabbing = e ? 'indy' : 'safety'; } }
    if (!this.grabbing) { // figury bez chwytu poznaje po rzeczywistym rozstawie i skrzyżowaniu nart
      _a.subVectors(B.p[12], B.p[11]); const wide = _a.length(); _a.set(0, 0, -1).applyQuaternion(B.q[11]); _b.set(0, 0, -1).applyQuaternion(B.q[12]); const cr = _w.crossVectors(_a, _b).dot(A.u); if (wide > 0.78) this.grabbing = 'spread'; else if (cr > 0.45) this.grabbing = 'cross';
    }
    if (this.grabbing) this.grabs[this.grabbing] = (this.grabs[this.grabbing] || 0) + h;
    if (Math.abs(this.spin) > 1 || Math.abs(this.flip) > 1.2 || this.segs.length || this.grabbing || this.trickLive) { this.trickLive = true; if ((this.liveT = (this.liveT || 0) + h) > 0.05) { this.liveT = 0; this.cb.trickLive?.(this.describe(true)); } }
  }
  /** Zapamiętuje ukończone obroty, także gdy w jednym skoku kierunek się zmienia. */
  track() { for (const [a, v, s, step] of [['flip', this.flipV, 'f0', TAU], ['spin', this.spinV, 'sp0', PI]]) { const d = this[a] - this[s]; if (d * v < 0 && Math.abs(v) > 1.4 && Math.abs(d) > step * 0.85) { const n = Math.round(Math.abs(d) / step); this.segs.push([a, Math.sign(d), n]); this[s] += Math.sign(d) * n * step; } } }
  /** `half`: czy narty wylądowały odwrócone względem wybicia – rozstrzyga między parzystą a nieparzystą liczbą półobrotów. */
  describe(live, half) {
    const sum = { 'flip1': 0, 'flip-1': 0, 'spin1': 0, 'spin-1': 0 }; for (const [a, d, n] of this.segs) sum[`${a}${d}`] += n; const odd = this.segs.reduce((a, s) => a + (s[0] === 'spin' ? s[2] : 0), 0);
    const df = this.flip - this.f0, ds = this.spin - this.sp0, F = Math.abs(df) / TAU, S = Math.abs(ds) / PI; let nf = live ? Math.floor(F + 0.12) : Math.round(F), ns = live ? Math.floor(S + 0.2) : Math.round(S); if (!live && half != null && S > 0.45 && (ns + odd) % 2 !== (half ? 1 : 0)) ns = S > ns ? ns + 1 : ns - 1;
    if (!live && !nf && !this.segs.length && this.inv && F > 0.38) nf = 1; /* głowa była w dole, a narciarz wylądował na nartach: to był pełny obrót przez głowę, także skośny */ sum['flip' + (df < 0 ? -1 : 1)] += nf; sum['spin' + (ds < 0 ? -1 : 1)] += Math.max(0, ns);
    const mul = ['', '', 'Double ', 'Triple ', 'Quad '], back = sum.flip1, front = sum['flip-1'], flips = back + front, L = sum.spin1, Rt = sum['spin-1'], deg = Math.max(L, Rt) * 180, fl = [], sp = []; let pts = 0;
    if (back) { fl.push(mul[Math.min(back, 4)] + 'Backflip'); pts += 500 * back + 350 * (back - 1) * back; } if (front) { fl.push(mul[Math.min(front, 4)] + 'Frontflip'); pts += 520 * front + 360 * (front - 1) * front; }
    for (const c of [Rt, L]) if (c) { sp.push(String(c * 180)); pts += SPIN_PTS[Math.min(c, SPIN_PTS.length - 1)]; }
    if (flips && deg >= 180) pts += 260 * flips * Math.min(2, deg / 360);
    const grabs = Object.keys(this.grabs).filter((k) => GRABS[k] && this.grabs[k] > (k === 'spread' || k === 'cross' ? 0.25 : 0.14)), gn = grabs.map((k) => GRABS[k].name); for (const k of grabs) pts += GRABS[k].pts + Math.min(1.6, this.grabs[k]) * 130;
    // nazwa: „Backflip 360”, „720 Tail Grab”, „Double Backflip + Mute Grab”
    const head = fl.length ? [[fl[0], sp[0]].filter(Boolean).join(' '), ...fl.slice(1), ...sp.slice(1)] : sp.length ? [[sp[0], gn.shift()].filter(Boolean).join(' '), ...sp.slice(1)] : [], names = [...head, ...gn];
    return { title: names.join(' + '), names, pts, deg, flips, back, front, grabs, n: fl.length + sp.length + grabs.length };
  }

  // ---------------------------------------------------------------- LĄDOWANIE
  /** Dotknięcie śniegu: zapisuje, jak ciało i narty były ustawione. O tym, czy narciarz ustoi, rozstrzyga fizyka. */
  touch() {
    const R = this.rider, B = R.B, air = R.lastAir || 0, vn = Math.max(0, -R.vn); if (!this.told || air < 0.18) { this.trickLive = false; return; } this.landT = 0; _a.set(R.g0.nx, R.g0.ny, R.g0.nz);
    const tilt = Math.acos(clamp(R.air3.u.dot(_a), -1, 1)), off = Math.abs(Math.atan2(R.vs, Math.abs(R.vf))), T = this.describe(false, R.dir !== this.dir0); this.cb.land?.(vn, false);
    this.pend = { T, t: 0, err: 0, air, tilt, off: R.sp > 3 ? off : 0, vn, sw: this.dir0 < 0, from: this.from, dist: Math.hypot(B.com.x - this.x0, B.com.z - this.z0), peak: this.peak, pop: this.popped, side: R.air3.u.dot(R.s), flip: this.flip }; this.trickLive = false;
    // ciało niemal równolegle do śniegu: z tego nie da się już wstać na narty
    if (tilt > 1 && air > 0.35 && !R.limp) { R.lost = Math.abs(R.air3.u.dot(R.s)) > 0.6 ? 'side' : R.air3.u.dot(R.f) > 0 ? 'front' : 'back'; R.fall(); }
  }
  settle() {
    const p = this.pend, T = p.T, k = this.rider.k; this.pend = null; const L = this.rider.landing.last, late = L && p.air > 0.35 ? Math.abs((L.ski[0].t ?? 0.5) - (L.ski[1].t ?? 0.5)) : 0; /* każda narta osobno: jedna usiadła później niż druga */ const wob = Math.max(smooth(0.1, 0.4, late) * 0.6, smooth(0.3, 0.8, p.tilt), smooth(0.35, 0.95, p.off), smooth(10.5, 17, p.vn / k.stab) * 0.85, smooth(0.3, 0.8, p.err)), perfect = wob < 0.08; this.cb.air?.(p.air, p.dist, p.peak);
    const real = T.n > 0; let pts = T.pts; if (p.air > 0.9) pts += (p.air - 0.6) * 90; const f = p.from; if (!real && p.air <= 1.3 && !f) return;
    if (f && !real) { const nose = f.side > 0; return this.award(nose ? 'Nollie' : 'Ollie', (BUTTER_PTS.pop + Math.min(3, p.peak) * 140) * (perfect ? 1.25 : 1), { ...T, key: 'pop' + nose, n: 1, perfect, sketchy: wob > 0.5, air: p.air, dist: p.dist, real: true, pop: nose ? 'nose' : 'tail' }); } /* wybicie z dziobów albo z piętek */
    if (!real) T.title = p.pop ? 'Czysty wyskok' : 'Długi lot'; if (p.sw) { T.title = `Switch ${T.title}`; pts *= 1.15; } if (f) { T.title = `${f.kind === 'butter' ? 'Butter' : f.kind === 'press' ? 'Press' : 'Manual'} to ${T.title}`; pts += BUTTER_PTS.to; } if (p.pop) pts += 60;
    this.award(T.title, pts * (perfect ? 1.25 : wob > 0.5 ? 0.7 : 1), { ...T, key: T.title, perfect, sketchy: wob > 0.5, air: p.air, dist: p.dist, real, from: f?.kind || null });
  }
  endGrind() { const t = this.grind, r = this.slideR, part = (this.u1 - this.u0) / r.L; this.grind = 0; if (t > 0.25 && part > 0.2 && !this.crashed) this.award(`${r.label || 'Box'} Slide`, 130 + t * 320 + (part > 0.7 ? 120 : 0), { key: 'slide' + (r.label || ''), n: 1, slide: part, real: true, deg: 0, flips: 0, back: 0, front: 0, grabs: [] }); }
  /**
   * Dokłada trik do bieżącej kombinacji. Punkty trafiają na konto dopiero, gdy seria skończy się bez upadku;
   * powtarzany trik jest wart coraz mniej i nie podnosi mnożnika.
   */
  award(title, pts, x) {
    const rep = this.last.filter((k) => k === x.key).length; this.last.push(x.key); if (this.last.length > 8) this.last.shift(); pts = Math.round((pts * (1 + (this.perk?.trick || 0)) * Math.pow(0.6, rep)) / 10) * 10;
    const C = (this.chain ||= { pot: 0, n: 0, list: [] }); C.pot += pts; C.list.push(title); if (!rep && x.real) C.n += x.n; this.combo = comboMult(C.n); this.comboT = CHAIN_T;
    this.cb.trick?.({ ...x, title, pts, repeat: rep > 0, mult: this.combo, chain: C });
  }
  /** Czyste zakończenie serii: punkty × mnożnik trafiają do wyniku. */
  bank() { if (this.pend && !this.crashed) this.settle(); const C = this.chain; this.chain = null; this.comboT = 0; if (!C) return; const mult = this.combo; this.combo = 1; this.last = []; this.cb.bank?.({ total: Math.round((C.pot * mult) / 10) * 10, pot: C.pot, mult, n: C.n, list: C.list }); }

  // ---------------------------------------------------------------- UPADEK I PODNOSZENIE SIĘ
  /** Dlaczego ciało straciło równowagę: ze stanu w chwili lądowania albo z kierunku przewrócenia. */
  reason() {
    const p = this.pend, R = this.rider; if (R.air || (p && p.t < 1.2)) {
      const flip = p ? p.flip : this.flip, tilt = p ? p.tilt : Math.acos(clamp(R.air3.u.y, -1, 1)); if (tilt > 0.5 && Math.abs(flip) > 0.7) { const n = Math.max(1, Math.round(Math.abs(flip) / TAU)); return Math.abs(flip) < n * TAU ? 'Za mało obrotu!' : 'Za dużo obrotu!'; }
      if (p && p.off > 0.6) return 'Narty w poprzek!'; if (tilt > 0.5) return 'Lądowanie na boku!'; if (p && p.vn > 9.5) return 'Za twarde lądowanie!';
    }
    return (this.bumpT > 0 && !this.pend && R.lost !== 'front' && R.lost !== 'back' ? 'Uderzenie w skocznię!' : LOST[R.lost]) || LOST.side;
  }
  crash(why, hit = false) {
    if (this.crashed) return; this.judge.reset(); const R = this.rider, sp = R.B.cv.length(), air = this.pend?.air || (this.air ? this.airT : 0); if (!R.limp) { R.lost = 'hit'; R.fall(hit); } if (air) this.cb.air?.(air, 0, 0);
    const C = this.chain, lost = C ? Math.round((C.pot * this.combo) / 10) * 10 : 0; Object.assign(this, { crashed: true, crashT: 0, air: false, airT: 0, grind: 0, pend: null, unsteady: 0, trickLive: false, chain: null, combo: 1, comboT: 0, last: [], flipV: 0, spinV: 0 }); this.cb.crash?.(why, sp, lost);
  }
  /** Narciarz wstaje tam, gdzie leży. `force`: ostatnia deska ratunku, gdy jest zaklinowany i sam nie wstał; dopiero wtedy gra odstawia go na trasę. */
  recover(force = false) {
    if (this.world.open) return this.recoverOpen(force); const B = this.rider.B, c = this.world.course.closest(B.com.x, -B.com.z), d = clamp(-B.com.z, 4, this.world.course.len + 100), w = c.half(d), was = this.crashed || !!this.rider.rise, x = B.com.x, z = B.com.z, yaw = this.clearWay(x, z, c.yaw(d)), sp = clamp(-B.cv.x * Math.sin(yaw) - B.cv.z * Math.cos(yaw), 0, 4), keep = { near: this.near, cheer: this.cheer };
    if (was && !force) { this.clear(sp, yaw); Object.assign(this, keep, { safeT: 3, getup: GETUP }); this.rider.getUp(yaw); return this.cb.recover?.(false); } // wstaje sam, w symulacji
    const gx = this.world.near(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 1.2) || Math.abs(x - c.x(d)) > w ? c.x(d) + clamp(x - c.x(d), -w * 0.75, w * 0.75) : x; this.place(gx, z, yaw, 0); Object.assign(this, keep, { safeT: 1.8 }); this.cb.recover?.(true);
  }
  /** W otwartym terenie wstaje twarzą w dół stoku, a zaklinowany trafia na najbliższe wolne i w miarę płaskie miejsce. */
  recoverOpen(force) {
    const W = this.world, B = this.rider.B, was = this.crashed || !!this.rider.rise, x = B.com.x, z = B.com.z, sp0 = Math.hypot(B.cv.x, B.cv.z), yaw = this.clearWay(x, z, sp0 > 2 ? Math.atan2(-B.cv.x, -B.cv.z) : W.relief.down(x, z)), sp = clamp(-B.cv.x * Math.sin(yaw) - B.cv.z * Math.cos(yaw), 0, 4), keep = { near: this.near, cheer: this.cheer };
    if (was && !force) { this.clear(sp, yaw); Object.assign(this, keep, { safeT: 3, getup: GETUP }); this.rider.getUp(yaw); return this.cb.recover?.(false); }
    const [a, b] = W.free(x, z); this.place(a, b, this.clearWay(a, b, W.relief.down(a, b)), 0); Object.assign(this, keep, { safeT: 1.8 }); this.cb.recover?.(true);
  }
  /** Kierunek wstawania: wzdłuż trasy, a gdy tuż przed nartami stoi drzewo albo słupek, najbliższy wolny w bok. */
  clearWay(x, z, yaw) {
    const L = this.world.near(x, z).filter((q) => Math.hypot(q.x - x, q.z - z) < q.r + 5); if (!L.length) return yaw;
    for (const a of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35]) { const fx = -Math.sin(yaw + a), fz = -Math.cos(yaw + a); if (!L.some((q) => { const u = (q.x - x) * fx + (q.z - z) * fz; return u > -0.8 && Math.abs((q.x - x) * fz - (q.z - z) * fx) < q.r + 0.75; })) return yaw + a; }
    return yaw;
  }
  /** Zderzenie z innym narciarzem: zmiana prędkości całego ciała. */
  shove(k, dx, dz) { for (const b of this.rider.B.b) { const v = b.linvel(); b.setLinvel({ x: v.x * k + dx, y: v.y * k, z: v.z * k + dz }, true); } this.rider.B.read(); }
  /** Krzesełko wyciągu i przebieralnia: postać w zwykłej pozie, bez symulacji. */
  park(kind) { Object.assign(this, { seat: kind === 'seat', still: kind === 'still', air: false, crashed: false, getup: 0, pend: null, grind: 0, speed: 0, edge: 0, steer: 0, brakeK: 0, push: 0, slip: 0 }); this.vel.set(0, 0, 0); }

  // ---------------------------------------------------------------- STAN DLA GRY I OBRAZ
  /** Przesunięcie od środka masy do punktu, który śledzą kamera i zasady gry (na śniegu: miejsce między nartami). */
  want() { const R = this.rider, B = R.B; if (this.crashed) return _a.set(0, -0.35, 0); if (R.air) return _a.set(0, -0.86, 0); return _a.copy(B.p[11]).add(B.p[12]).multiplyScalar(0.5).addScaledVector(R.n, -0.045).sub(B.com); }
  sync(dt) {
    const R = this.rider, B = R.B; this.off.lerp(this.want(), 1 - Math.exp(-(this.crashed || R.rise ? 7 : R.air ? 6 : 24) * dt)); this.pos.copy(B.com).addScaledVector(B.cv, this.acc - DT).add(this.off); this.vel.copy(B.cv); this.speed = B.cv.length(); if (!R.air && !this.crashed) this.yaw = Math.atan2(-R.f.x, -R.f.z);
    this.world.ground(this.pos.x, this.pos.z, this.g); const on = !R.air && !this.crashed; this.up.lerp(on ? R.n : UP, 1 - Math.exp(-8 * dt)).normalize(); this.edge = on ? clamp(R.phi, -1, 1) : 0; this.slip = on && this.speed > 1 ? clamp(Math.atan2(R.vs, Math.abs(R.vf)), -1.5, 1.5) : 0; this.brakeK = on ? Math.max(R.plow, R.hock) : 0; this.push = on ? R.push : 0; this.steer = -R.lx;
  }
  present(dt) {
    const sk = this.skier; if (this.seat || this.still) { // zwykła poza: siedzenie i przymierzalnia
      _a.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); _a.addScaledVector(this.up, -_a.dot(this.up)).normalize(); _w.crossVectors(_a, this.up).normalize(); this.rootQ.setFromRotationMatrix(_m.makeBasis(_w, this.up, _a.negate())); sk.root.position.copy(this.pos); sk.root.quaternion.copy(this.rootQ); sk.pivot.quaternion.identity(); sk.pivot.position.set(0, 0.92, 0); sk.flex?.();
      return sk.pose(dt, { sit: this.seat ? 1 : 0 }, 0);
    }
    const R = this.rider, B = R.B, k = clamp(this.acc / DT, 0, 1), { P, Q } = this; for (let i = 0; i < NP; i++) { P[i].lerpVectors(B.pp[i], B.p[i], k); Q[i].slerpQuaternions(B.pq[i], B.q[i], k); }
    const [L, D] = R.ski, F = sk.view; if (F) { F.floor = this.crashed || R.rise ? (this.floor ||= { p: new THREE.Vector3(), n: new THREE.Vector3() }) : null; if (F.floor) { const g = this.world.ground(P[0].x, P[0].z, this.gF ||= {}); F.floor.p.set(P[0].x, g.h, P[0].z); F.floor.n.set(g.nx, g.ny, g.nz); } } sk.phys(dt, P, Q, { at: this.pos, s: R.s, n: R.n, f: R.f, air: R.air, limp: this.crashed || !!R.rise, crouch: R.crouch * (1 - R.ext), push: R.push, hold: [!!B.hands[0], !!B.hands[1]], ph: Math.sin(R.pushP), bend: [L.front, L.rear, D.front, D.rear], flex: [L.curve(), D.curve()], twist: [L.twist[0], L.twist[6], D.twist[0], D.twist[6]] });
  }
}
const UP = new THREE.Vector3(0, 1, 0), _q = Qn();
