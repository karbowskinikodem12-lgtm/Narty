// Narciarz: zamienia wychylenia gałek na cele dla mięśni, a równowagę utrzymuje przez ustawienie nart pod ciałem.
// Nic tu nie przesuwa ani nie obraca postaci wprost: porusza nią śnieg, grawitacja i praca mięśni.
import * as THREE from 'three';
import { clamp, lerp, sat, smooth, wrapPi } from '../util.js';
import { Body, DT, G, DIM, P, NP, TOTAL } from './body.js';
import { Ski, bodyContact, netContact, turnRadius } from './snow.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), PI = Math.PI;
const _g = V(), _v = V(), _w = V(), _r = V(), _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _x = V(), _y = V(), _z = V(), _q = Q(), _q2 = Q(), _qr = Q(), _eu = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
const euler = (o, x, y, z) => o.setFromEuler(_eu.set(x, y, z, 'YXZ'));
const COMS = [[0, 0.03, 0], [0, 0.05, 0], [0, 0.03, 0], [0, -0.14, 0], [0, -0.14, 0], [0, -0.17, 0], [0, -0.17, 0], [0, -0.19, 0], [0, -0.19, 0], [0, -0.17, 0], [0, -0.17, 0], [0, 0.05, 0], [0, 0.05, 0]], MS = [12, 27, 5.5, 2.3, 2.3, 2.2, 2.2, 8.8, 8.8, 3.6, 3.6, 5.2, 5.2];

/** Ustawia bryłę wzdłuż odcinka A→M, przodem w stronę zgięcia. */
function along(q, A, M, front) { _y.subVectors(A, M).normalize(); _z.copy(front).negate(); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z); q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
/** Dwie kości między A i C (kolano lub łokieć wskazuje `pole`). */
function limb(q1, q2, A, C, la, lb, pole, mid) {
  const d = _a.subVectors(C, A), L = clamp(d.length(), Math.abs(la - lb) + 0.05, la + lb - 0.003); d.normalize(); const x = (la * la - lb * lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, la * la - x * x)), p = _b.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); mid.copy(A).addScaledVector(d, x).addScaledVector(p, h); _c.copy(A).addScaledVector(d, L); along(q1, A, mid, p); along(q2, mid, _c, p);
}

/** Wzmocnienia sterowania dobrane w symulacji (test/lab.mjs). */
export const TUNE = { tuT: 0.5, tuL: 0.47, tuX: 0.3, tuH: 0.16, tuS: 0.26, tuR: 0.42, tuC: 0.95, tuF: 0.15, tuB: 0.05, crA: 0.15, crB: 0.45, crY: 0.6, crZ: 0.05, pvR: 1.8, pv0: 4, pv1: 9, pvT: 0.8, pvK: 0.8, pvE: 0.8, pvA: 0.15, pvB: 0.45, rR: 0.8, rP: 8, rU: 3, flX: 480, flF: 0.25, yT: 420, yA: -0.02, yB: 0.02, yN: 0.16, gpv: 0.1, fbP: 140, fbY: 70, fbR: 150, flP: 260, flY: 150, flT: 0.75, sh: 0.62, shT: 0.55, snap: 0.35, legY: 0.22, thYs: 0.3, near: 0.5, popV: 3, popV0: 0.3, popG: 45, popA: 45, popD: 5, pS: 26, pSm: 700, pF: 22, pFm: 400, pN: 32, pNm: 700, pY: 30, pYm: 180, pP: 22, pA: 0, plO: 0.6, kN: 1, cn0: 2, cn1: 7, rpT: 0, abV: 25, abM: 25, abS: 0.5, abA: 0.35, grF: 0.85, grS: 0.4, airL: 0.61, tkL: 0.58, tkP: 0.86, pcB: 600, pcK: 1700, pcD: 400, wP: 6.6, wY: 9, kP: 9, kY: 12, cP: 190, cY: 90, cA: 350, axU: 30, axD: 9, xW: 1, xK: 0.1, xKp: 1, xKy: 0, xKr: 1, xN: 0.3, xF: 0.7, hxK: 0.66, hxC: 0.05, yFF: 0.6, L0: 0.75, Lv: 0.03, Ls: 0.04, Lc: 0.44, pit0: 0.5, pit1: 0.98, pel0: 0.16, xR0: 0.5, xR1: 2, xD: 0.15, xA: 0.3, xH: 0.1, psS: 0.8, psR: 0.06, yK: 160, yM: 130, stY: 0.12, inR: 45, noT: 0.1, sl0: 0.1, sl1: 0.3, slA: 0.7, slT: 0.06, plW: 0.36, pl0: 0.18, pl1: 0.38, plM: 0.1, hkV: 1, skE: 1, skL: 0.25, skH: 0.6, skA: 0.75, sp0: 0.15, spK: 5, addF: 0, addD: 100, addM: 500, gLo: 1, gHi: 4, gR: 0.04, gPop: 15, trK: 5, psA: 0.05, resc: 1, psM: 1.2, legA: 140, aimK: 9, hipFF: false, legP: 1.003, legD: 35.517, assist: 1000, fast: 75.532, fastD: 13.724, edgeP: 36.516, edgeD: 7, edgeC: 3, hipK: 0.207, hipD: -0.039, stHi: 0.12, stLo: 0.55, legW: 8.155, legZ: 1.756, rise: 1.2, riseT: 0.8, nMin: -0.3, accMax: 24, rateMax: 5, w0: 9, share: 1.283, shareD: 0.283, boost: 7, up: 0.335, aMax: 1.4, footK: 1.238, edgeF: 0.234, pelR: 0.75, chR: 0.595, copP: 3, copD: 0.661, thP: 0.22, thY: 0.043, thK: 12.569, thG: 23.966, popT: 0.153, LP: 85, LY: 46, raw: 0.9, resc0: 0.25, vA0: 0.8, vA1: 4.2, aK: 1, ckP: 40, ckY: 20, ckR: 45, lxR: 250, crv: 1.4, tp0: 0.2, tp1: 0.05, tp2: 0.42, plY: 0.6, plE: 0.5, plL: 1, plR: 0.8, plA: 3, plK: 0.8, plG: 0.15, plS: 1, plP: 1, plT: 6, plC: 100 };

// pozy chwytów prawą ręką, w których dłoń rzeczywiście dosięga narty (lewa to odbicie lustrzane)
export const GRIP = {
  own: { z: 0, leg: 0.34, pit: 1.5, pel: 0.41, tw: -0.02, rl: 0, fz: -0.05, pp: 0.3, up: 0.04 }, mute: { z: -0.22, leg: 0.36, pit: 1.5, pel: 0.21, tw: 0.67, rl: -0.02, fz: -0.1, pp: 0.25, up: 0.06, opp: 1 }, japan: { z: 0.09, leg: 0.35, pit: 1.24, pel: 0, tw: 1, rl: 0.08, fz: -0.06, pp: -0.72, up: 0.075, opp: 1 },
  nose: { z: -0.42, leg: 0.35, pit: 1.31, pel: 0.1, tw: 0.16, rl: 0, fz: -0.23, pp: 0.65, up: 0.01 }, tail: { z: 0.48, leg: 0.4, pit: 1.24, pel: 0.15, tw: -0.39, rl: -0.02, fz: 0.05, pp: -0.79, up: 0 },
};

export class Rider {
  constructor(world) {
    this.world = world; this.B = new Body(); this.ski = [new Ski(P.skiL), new Ski(P.skiR)]; this.k = { grip: 1, turn: 1, carve: 1, glide: 0.036, drag: 1, power: 1, stab: 1 }; this.assist = 1; this.sens = 1; this.trick = 1; this.hit = { trunk: 0, limb: 0 };
    this.tp = Array.from({ length: NP }, V); this.tq = Array.from({ length: NP }, Q); this.tcom = V(); this.n = V(); this.f = V(); this.s = V(); this.t = V(); this.sup = V(); this.Fs = V(); this.g = {}; this.g0 = {}; this.cq = Q(); this.Tq = Q(); this.legF = [400, 400]; this.air3 = { u: V(), f: V(), s: V(), w: V(), want: V(), q: Q(), I: 12, left: 0, goal: V(), set: false }; this.reset();
  }
  reset() {
    Object.assign(this, { snap: 0, shift: 0, piv: 0, rise: null, tum: null, slide: 0, low: 0, cross: 0, abs: 0, aero: 0, plant: [0, 0], bob: 0, actT: 0, holdP: 0, holdY: 0, cent: 0, phi: 0, phiV: 0, phiR: 0, phiRV: 0, th: 0, thV: 0, edgeC: 0, dir: 1, air: false, airT: 0, gndT: 0, noT: 0, load: 0, sp: 0, crouch: 0, H: 0.64, offZ: 0, tw: 0, tp0: 0.75, tr: 0, lx: 0, lxV: 0, ly: 0, rx: 0, ry: 0, plow: 0, hock: 0, hockS: 1, yawT: 0, reach: [0, 0], lift: [0, 0], push: 0, pushP: 0, limp: false, wob: 0, spread: 0, tuckA: 0, steerY: 0, hkOn: false, plI: 0, plU: 0, psiV: 0, aLat: 0, ext: 0, popT: 9, legV: 0, bal: 0, err: 0, heldT: 0, want: [0, 0], cop: 0, hh: 0.85, aM: 0, psiC: 0, rollT: 0, hipS: 0.8, hc: 0.8, Y: 0.8, Yv: 0, vn: 0, share: 0.5, kmin: 1, legF: [430, 430], yLeg: 0.8, hipT: 0.8, reachY: 0.9, crossA: 0, open: 0, lost: null, lostT: 0, did: { p: 0, y: 0 }, thr: 0, copT: 0, rollC: 0, footZ: 0, ppC: 0.05, gk: null });
    this.n.set(0, 1, 0); this.f.set(0, 0, -1); this.Fs.set(0, 1, 0); for (const s of this.ski) s.reset(); this.B.setTone(1);
  }
  /** Stawia narciarza na śniegu w pozycji zjazdowej. */
  place(x, z, yaw, speed = 0) {
    this.reset(); const W = this.world, g = W.ground(x, z, this.g); W.ground(x, z, this.g0); this.n.set(g.nx, g.ny, g.nz); this.f.set(-Math.sin(yaw), 0, -Math.cos(yaw)).addScaledVector(this.n, Math.sin(yaw) * this.n.x + Math.cos(yaw) * this.n.z).normalize(); this.s.crossVectors(this.f, this.n);
    for (let i = 0; i < 60; i++) this.stance({ hx: 0, leg: this.H, edge: [0, 0], yaw: [0, 0], w: 0.175, chest: [0.75, 0, 0], pel: [0.25, 0, 0] }); const fq = _q2.setFromRotationMatrix(_m.makeBasis(this.s, this.n, _v.copy(this.f).negate())).clone(), o = _w.set(x, g.h, z).addScaledVector(this.n, 0.045).clone();
    this.B.teleport(this.tp.map((p) => p.clone().applyQuaternion(fq).add(o)), this.tq.map((q) => fq.clone().multiply(q)), _v.copy(this.f).multiplyScalar(speed)); this.drive(); this.sp = speed; this.t.copy(this.f);
  }

  /**
   * Buduje docelową pozę w układzie nart (x w prawo, y od śniegu, −z do przodu) i zapisuje ją w tp/tq.
   * `hx`: boczne położenie bioder względem środka między nartami, `leg`: długość nogi zewnętrznej (biodro–kostka).
   * W osi przód–tył biodra przesuwają się tak, by środek masy pozy wypadł w miejscu `fore` przed butami.
   */
  stance(o) {
    const { tp, tq } = this, hip = tp[P.pelvis]; euler(tq[0], -o.pel[0], o.pel[1], o.pel[2]); euler(tq[1], -o.chest[0], o.chest[1], o.chest[2]); euler(tq[2], -(o.head?.[0] ?? 0.1), o.head?.[1] ?? 0, o.head?.[2] ?? 0);
    for (const e of [0, 1]) { const s = e ? 1 : -1, F = tp[11 + e]; F.set(s * o.w + (o.foot?.[e][0] || 0), o.foot?.[e][1] || 0, o.foot?.[e][2] || 0); euler(tq[11 + e], o.pit?.[e] || 0, o.yaw[e], o.edge[e]); }
    // wysokość bioder wynika z długości nogi zewnętrznej (przy jeździe na wprost obie są równe)
    let y = 9; for (const e of [0, 1]) { if (o.free === e) continue; const s = e ? 1 : -1, A = _d.set(s * DIM.hip[0], DIM.hip[1], 0).applyQuaternion(tq[0]), K = _e.fromArray(DIM.ankle).applyQuaternion(tq[11 + e]).add(tp[11 + e]), dx = o.hx + A.x - K.x, dz = this.offZ + A.z - K.z; y = Math.min(y, K.y - A.y + Math.sqrt(Math.max(0.04, o.leg * o.leg - dx * dx - dz * dz))); }
    this.yLeg = y; this.reachY = y + 0.8 - o.leg; this.hipT = o.y ? Math.min(y, o.y) : y; hip.set(o.hx, this.hipT, this.offZ);
    _v.fromArray(DIM.waistP).applyQuaternion(tq[0]).add(hip); tp[1].fromArray(DIM.waistC).negate().applyQuaternion(tq[1]).add(_v); _v.fromArray(DIM.neckC).applyQuaternion(tq[1]).add(tp[1]); tp[2].fromArray(DIM.neckH).negate().applyQuaternion(tq[2]).add(_v);
    for (const e of [0, 1]) {
      const s = e ? 1 : -1, F = tp[11 + e], q = tq[11 + e], A = _d.set(s * DIM.hip[0], DIM.hip[1], 0).applyQuaternion(tq[0]).add(hip), K = _e.fromArray(DIM.ankle).applyQuaternion(q).add(F), pole = _w.set(s * (o.knee ?? 0.1), 0, -1).applyQuaternion(_q2.copy(tq[0]).slerp(q, 0.65));
      limb(tq[7 + e], tq[9 + e], A, K, DIM.thigh, DIM.shin, pole, _r); tp[7 + e].copy(A); tp[9 + e].copy(_r);
      const S = _d.set(s * DIM.shoulder[0], DIM.shoulder[1], DIM.shoulder[2]).applyQuaternion(tq[1]).add(tp[1]), h = o.hand?.[e], T = _e.set(s * (h ? h[0] : 0.38), h ? h[1] : 0.2, h ? h[2] : -0.42);
      if (!h?.[3]) T.applyQuaternion(euler(_q2, 0, o.chest[1] * 0.8, o.chest[2] * 0.8)).add(hip); else T.applyQuaternion(tq[1]).add(tp[1]);
      limb(tq[3 + e], tq[5 + e], S, T, DIM.arm, DIM.fore + 0.04, _w.set(s * 0.8, -0.6, 0.6).applyQuaternion(_q2.copy(tq[1]).slerp(I4, 0.4)), _r); tp[3 + e].copy(S); tp[5 + e].copy(_r);
    }
    const C = this.tcom.set(0, 0, 0); for (let i = 0; i < NP; i++) C.addScaledVector(_v.fromArray(COMS[i]).applyQuaternion(tq[i]).add(tp[i]), MS[i]); C.divideScalar(TOTAL); this.offZ = clamp(this.offZ + clamp((o.fore || 0) - C.z, -0.4, 0.4) * 0.12, -0.35, 0.45);
  }
  /** Przekazuje pozę mięśniom jako kąty w stawach. */
  drive() {
    const { tq } = this, B = this.B, J = B.j, rel = (a, b) => _q.copy(tq[a]).invert().multiply(tq[b]), ang = (q) => wrapPi(2 * Math.atan2(q.x, q.w));
    const X = (k) => 1 - this.cross * (1 - k); B.aim(J.waist, rel(0, 1), true, X(TUNE.xW)); B.aim(J.neck, rel(1, 2)); for (const e of [0, 1]) { B.aim(J.shoulder[e], rel(1, 3 + e)); B.bend(J.elbow[e], ang(rel(3 + e, 5 + e))); B.aim(J.hip[e], rel(0, 7 + e), TUNE.hipFF || this.air || this.popT < TUNE.popT, X(TUNE.xH)); this.knee(e, ang(rel(7 + e, 9 + e)), ang); (J.ankle[e].kx ||= [1, 0, 1])[0] = TUNE.xKp; J.ankle[e].kx[1] = TUNE.xKy; J.ankle[e].kx[2] = TUNE.xKr; B.aim(J.ankle[e], this.foot(e, rel(9 + e, 11 + e)), this.air, X(TUNE.xK)); }
  }
  /** Kolano: dociśnięta noga pcha zadaną siłą (kopiuje teren i amortyzuje), a uniesiona idzie do pozycji z pozy. */
  knee(e, want, ang) {
    const B = this.B, J = B.j.knee[e], F = this.legF[e]; if (this.air || this.limp || F < 0) { B.bend(J, want); return; }
    const cur = ang(_q.copy(B.q[7 + e]).invert().multiply(B.q[9 + e])), k = -cur, arm = (DIM.thigh * DIM.shin * Math.sin(clamp(k, 0.03, 2.6))) / Math.sqrt(DIM.thigh ** 2 + DIM.shin ** 2 + 2 * DIM.thigh * DIM.shin * Math.cos(k)), on = sat(this.ski[e].loadS / 90 + 0.12 + TUNE.kN * (1 - smooth(0.02, 0.1, this.ski[e].alt))) /* narta tuż nad śniegiem: noga dalej ją dociska, więc kopiuje nierówności */, soft = 1 - this.cross * (1 - TUNE.xD), tau = Math.min(F * arm, J.f * 0.95);
    const ks = J.s * (1 - this.cross * (1 - TUNE.xN)); J.pa = undefined; J.w = 0; J.j.configureMotor(lerp(want, lerp(cur, want, TUNE.legP) + tau / ks, on), 0, ks, lerp(J.d * 0.5, this.popT < TUNE.popT ? TUNE.popD : TUNE.legD, on) * soft);
  }
  /** Siła nóg: utrzymuje środek masy na zadanej wysokości nad śniegiem i dzieli ciężar między narty. */
  legs(lean, e, ev, one, boost, gn) {
    const B = this.B, n = this.n, yT = this.tcom.y + (this.yLeg - this.hipT), Y0 = this.Y; this.Y = boost ? yT : clamp(yT, this.Y - 5 * DT, this.Y + lerp(TUNE.rise, TUNE.riseT, sat(Math.abs(this.phiRV) / 1.5)) * DT); this.Yv += (clamp((this.Y - Y0) / DT, -3, 1.5) - this.Yv) * 0.1; const vn = this.vn - this.Yv * TUNE.yFF, w = TUNE.legW, A = boost ? gn + clamp((TUNE.popV * this.k.power * lerp(TUNE.popV0, 1, this.popK || 0) - this.vn) * TUNE.popG, 0, TUNE.popA) * sat((this.kmin - 0.12) * 6) : clamp(gn + w * w * (this.Y - this.hc) - TUNE.legZ * w * vn, TUNE.nMin * gn, TUNE.legA); let tot = (A * (1 - this.cross * TUNE.xA) * TOTAL * 0.94) / Math.max(0.55, Math.cos(this.phi));
    // gdy dzioby minęły już próg skoczni, docisk samych piętek tylko obracałby w przód, więc nogi odpuszczają
    if (this.thr) { const [L, R] = this.ski, c = (L.cop * L.load + R.cop * R.load) / Math.max(1, L.load + R.load); tot *= 1 - 0.85 * sat((Math.abs(c - this.copT) - 0.16) * 6); }
    let r = clamp(0.5 + clamp(this.phi, -0.7, 0.7) * 0.22 + clamp(e * TUNE.share + ev * TUNE.shareD, -0.3, 0.3), 0.08, 0.92); if (one > 0.3) r = lerp(r, 0, sat(one * 2 - 0.6)); else if (one < -0.3) r = lerp(r, 1, sat(-one * 2 - 0.6)); this.share += (r - this.share) * 0.12; this.legF[1] = one > 0.5 ? -1 : tot * this.share; this.legF[0] = one < -0.5 ? -1 : tot * (1 - this.share); void n; void B;
  }
  /** Stopa sama szuka zadanej krawędzi: kostka i kolano poprawiają przechył narty względem rzeczywistej goleni. */
  foot(e, q) {
    if (this.air || this.limp) return q; const B = this.B, S = this.ski[e], E = _eu.setFromQuaternion(_q2.copy(B.q[9 + e]).invert().multiply(B.q[11 + e]), 'YXZ'), z = E.z, x = E.x, tilt = Math.asin(clamp(_v.set(1, 0, 0).applyQuaternion(B.q[11 + e]).dot(this.n), -1, 1));
    _eu.setFromQuaternion(q, 'YXZ'); _eu.z = clamp(z + (this.want[e] - tilt) * TUNE.footK, -0.6, 0.6); if (S.load > 20) _eu.x = clamp(x - (this.thr && S.cop < -0.24 ? S.load * S.cop * 0.5 : S.load * this.cop) / 1300, -0.75, 0.75); return q.setFromEuler(_eu);
  }

  /** Jeden krok symulacji (1/240 s). */
  /**
   * Zbieranie nogami: przy zmianie krawędzi ciało nie wyskakuje w górę, tylko przechodzi nisko nad nartami, a te zostają na śniegu.
   * Działa tylko tuż nad śniegiem i nigdy po wybiciu, więc nie przytrzymuje narciarza na progu skoczni ani na uskoku.
   */
  absorb() {
    const B = this.B, [A, D] = this.ski; if (this.limp || !TUNE.abV || this.popT < 0.45 || this.crouch > 0.3) { this.abs = 0; return; }
    const w = Math.max(this.cross, smooth(0.5, 1.8, Math.abs(this.phiRV)), this.air ? 0 : TUNE.abS * smooth(0.2, 0.6, Math.abs(this.lx))); this.abs = Math.max(w, this.abs - DT * 5);
    const alt = Math.min(A.alt, D.alt), k = this.abs * (1 - smooth(0.1, TUNE.abA, alt)); if (k < 0.02) return;
    const F = clamp(B.cv.dot(this.n) * TUNE.abV, 0, TUNE.abM) * k * TOTAL; _v.copy(this.n).multiplyScalar(-F * 0.5); B.force(0, _v); B.force(1, _v);
  }
  /**
   * Obie nogi pracują razem: przywodziciele i rotatory bioder trzymają rozstaw, wysunięcie i równoległość nart, a lekką nartę
   * dosuwają do śniegu. To siły wewnętrzne – zawsze parami, przeciwne – więc nie pchają ani nie podnoszą narciarza.
   */
  pair() {
    const B = this.B, k = TUNE, S = this.ski, air = this.air, gr = this.reach[0] > 0.3 || this.reach[1] > 0.3; if (this.limp || (air && (gr || !k.pA))) return; const on = air ? k.pA : 1; let s = this.s, n = this.n, f = this.f; if (air) { const A = this.air3; s = A.s; n = A.u; f = A.f; }
    const T = _r.copy(this.tp[12]).sub(this.tp[11]), d = _v.copy(B.p[12]).sub(B.p[11]), w = _w.copy(B.v[12]).sub(B.v[11]), m = 3.6, F = _z.set(0, 0, 0), pull = (u, want, om, max) => F.addScaledVector(u, clamp(m * om * (om * (want - d.dot(u)) - 1.8 * w.dot(u)), -max, max) * on);
    pull(s, T.x, k.pS, k.pSm); pull(f, -T.z, k.pF, k.pFm); let lite = 0; if (!air) for (const e of [0, 1]) { const L = this.lift[e] ? 0 : sat(1 - S[e].load / 120) * sat(S[1 - e].loadS / 200) * (1 - sat(this.one * 3)); if (L < 0.02) continue; lite = Math.max(lite, L); const v = _x.copy(B.v[11 + e]).dot(n), N = clamp(m * k.pN * (k.pN * clamp(S[e].alt, 0, 0.4) + 1.8 * v), 0, k.pNm) * L; F.addScaledVector(n, e ? -N : N); } else pull(n, T.y, k.pF, k.pFm);
    B.force(12, F); B.force(11, F.negate());
    // równoległość: skręt zawsze, a pochylenie dziobów tylko dla narty, której nie prowadzi już śnieg
    _q.copy(this.tq[11]).invert().multiply(this.tq[12]); _q2.copy(B.q[11]).multiply(_q); _q.copy(B.q[12]).multiply(_q2.invert()); const g = _q.w < 0 ? -2 : 2; _x.set(_q.x * g, _q.y * g, _q.z * g); _y.copy(B.o[12]).sub(B.o[11]); const I = 0.32, tq = (u, om, max) => clamp(I * om * (-om * _x.dot(u) - 1.8 * _y.dot(u)), -max, max) * on;
    const y = tq(n, k.pY * (1 + this.plow * k.plP), k.pYm * (1 + this.plow)), p = tq(s, k.pP, k.pYm) * (air ? 1 : lite); _e.copy(n).multiplyScalar(y).addScaledVector(s, p); B.torque(12, _e); B.torque(11, _e.negate());
  }
  step(inp) {
    const B = this.B, [A, D] = this.ski, W = this.world; this.sense(inp);
    if (this.rise) this.rising(); else if (this.tum) this.tumble(); else if (!this.limp) { if (this.air) this.airPose(); else this.groundPose(inp); this.drive(); }
    this.absorb(); this.pair(); this.grips();
    const K = this.k, g0 = K.grip; K.grip *= 1 - (1 - TUNE.gpv) * this.piv; /* odciążone narty dają się obrócić na progu */ const la = A.apply(B, W, K, this.sp), lb = D.apply(B, W, K, this.sp); K.grip = g0; this.piv = 0; this.load = la + lb; bodyContact(B, W, this.hit); this.netIn = netContact(B, W, this.hit, (this.net ||= new THREE.Vector4())) || 0; this.drag(); B.obstacles(W.near(B.p[0].x, B.p[0].z)); B.step();
  }
  drag() { const v = this.B.cv, s = v.length(); if (s < 0.5) return; const tall = clamp((this.H - 0.4) / 0.25, 0, 1), cda = this.limp ? 0.5 : lerp(0.2, 0.52, this.air ? 0.6 : tall) * this.k.drag; _v.copy(v).multiplyScalar(-0.5 * 1.1 * cda * s * 0.5); this.B.force(1, _v); this.B.force(0, _v); }

  /** Odczyt stanu: podparcie, przechył, kierunek jazdy, chwila oderwania i lądowania. */
  sense(inp) {
    const B = this.B, [A, D] = this.ski, lo = A.load + D.load, up = this.popT > 0.08 && this.popT < 0.6 && this.vn > 0.35, touch = lo > (up ? 400 : 40); /* po wybiciu ciało już leci: muśnięcie śniegu piętką nie jest lądowaniem */ this.noT = touch ? 0 : this.noT + DT; this.gndT = touch ? this.gndT + DT : 0; const was = this.air; if (!this.air && this.noT > (Math.min(A.alt, D.alt) > 0.4 ? 0.008 : up ? 0.012 : this.hipS > this.reachY ? 0.045 : TUNE.noT)) this.air = true; else if (this.air && !up && (touch || (A.alt + D.alt < 0.06 && this.airT > 0.1 && this.vn < 0))) this.air = false; if (this.air) this.airT += DT; else if (!was) this.airT = 0;
    this.event = was !== this.air ? (this.air ? 'off' : 'on') : null; if (this.event) this.air3.set = false; if (this.event === 'on') { this.lastAir = this.airT; this.noT = 0; }
    // normalna i oś nart
    if (touch) _v.copy(A.n).multiplyScalar(A.load).addScaledVector(D.n, D.load).normalize(); else { W0(this.world, B.com, this.g); _v.set(this.g.nx, this.g.ny, this.g.nz); } this.n.lerp(_v, touch ? 0.09 : 0.04).normalize();
    _v.set(0, 0, -1).applyQuaternion(B.q[11]); _w.set(0, 0, -1).applyQuaternion(B.q[12]); _v.add(_w); _v.addScaledVector(this.n, -_v.dot(this.n)); if (_v.lengthSq() > 0.02) this.f.lerp(_v.normalize(), 0.5).normalize(); this.f.addScaledVector(this.n, -this.f.dot(this.n)).normalize(); this.s.crossVectors(this.f, this.n);
    _v.copy(B.cv).addScaledVector(this.n, -B.cv.dot(this.n)); this.sp = _v.length(); const vf = _v.dot(this.f); if (this.sp > 1.2) { this.t.copy(_v).divideScalar(this.sp); if (Math.abs(vf) > this.sp * 0.3) this.dir = Math.sign(vf); } else { this.dir = 1; this.t.copy(this.f); } this.vf = vf; this.vs = _v.dot(this.s);
    // podparcie i przechył środka masy (dodatni w lewo)
    this.sup.copy(B.p[11]).add(B.p[12]).multiplyScalar(0.5).addScaledVector(this.s, 0.09 * Math.sin(this.phiR));
    _r.copy(B.com).sub(this.sup); const phi = Math.atan2(-_r.dot(this.s), Math.max(0.05, _r.dot(this.n))), th = Math.atan2(_r.dot(this.f), Math.max(0.05, _r.dot(this.n))); this.rN = _r.dot(this.n) / _r.length();
    // prędkość przechyłu ze względnej prędkości środka masy i nart
    _v.copy(B.v[11]).add(B.v[12]).multiplyScalar(0.5); _w.copy(B.cv).sub(_v); const hh = (this.hh = Math.max(0.35, _r.length())); this.aM += ((touch ? -(A.F.dot(this.s) + D.F.dot(this.s)) / TOTAL + G * this.s.y : 0) - this.aM) * 0.12; const om = touch ? this.psiV : 0; /* układ nart sam się obraca, więc prędkość względną trzeba o to poprawić */ this.phiV += (-(_w.dot(this.s) + om * _r.dot(this.f)) / hh - this.phiV) * 0.25; this.thV += ((_w.dot(this.f) - om * _r.dot(this.s)) / hh - this.thV) * 0.25; this.phi = phi; this.th = th; if (this.landed) { this.landed = false; this.phiR = clamp(phi, -0.8, 0.8); this.phiRV = 0; this.phiV = 0; this.thV = 0; }
    // wysokość bioder i środka masy nad śniegiem
    let al = (A.alt + D.alt) * 0.5; al *= 1 - smooth(0.2, 0.45, al); /* za progiem skoczni śnieg jest nagle kilka metrów niżej: nogi nie sięgają do niego, tylko puszczają */ _w.copy(B.p[11]).add(B.p[12]).multiplyScalar(0.5); const base = _w.dot(this.n); this.hipS = B.p[0].dot(this.n) - base + al; this.hc = B.com.dot(this.n) - base + al; this.vn = B.cv.dot(this.n); this.kmin = 9; for (const e of [7, 8]) { _q.copy(B.q[e]).invert().multiply(B.q[e + 2]); this.kmin = Math.min(this.kmin, Math.abs(2 * Math.atan2(_q.x, _q.w))); } if (this.event === 'on') this.Y = this.hc;
    this.psiV = this.psiV + ((B.o[11].dot(this.n) + B.o[12].dot(this.n)) * 0.5 - this.psiV) * 0.3; if (touch) this.Fs.lerp(_v.copy(A.F).add(D.F).divideScalar(TOTAL * G), 0.05); else this.Fs.lerp(this.n, 0.02);
    _w.set(this.g0.nx, this.g0.ny, this.g0.nz); this.world.ground(B.com.x, B.com.z, this.g0); this.balance(touch);
    // zakrzywienie podłoża: w dolince i na skoczni ciało waży więcej, więc do równowagi wystarcza mniejszy przechył
    this.cent += (clamp((-this.sp * _w.sub(_v.set(this.g0.nx, this.g0.ny, this.g0.nz)).negate().dot(this.t)) / DT, -20, 60) - this.cent) * TUNE.gR;
    // gałki: krótka reakcja mięśni (ok. 20 ms), bez dodatkowego opóźnienia
    if (!this.air) { this.holdP = Math.abs(this.ry) > 0.1 ? Math.sign(this.ry) : 0; this.holdY = Math.abs(this.rx) > 0.1 ? Math.sign(this.rx) : 0; } if (this.air || this.popT < 0.3) { if (Math.abs(this.ry) > 0.12) this.did.p += DT; if (Math.abs(this.rx) > 0.12) this.did.y += DT; } else if (this.gndT > 0.2) this.did.p = this.did.y = 0;
    const m = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * DT)); const lx0 = this.lx; this.lx = m(this.lx, clamp((inp.lx || 0) * this.sens, -1, 1), TUNE.inR); this.lxV += ((this.lx - lx0) / DT - this.lxV) * 0.2; this.ly = m(this.ly, inp.ly || 0, 36); const rx0 = this.rx, ry0 = this.ry; this.rx = m(this.rx, inp.rx || 0, 40); this.ry = m(this.ry, inp.ry || 0, 40); this.snap = Math.max(this.snap * (1 - DT / 0.3), sat(Math.hypot(this.rx - rx0, this.ry - ry0) / DT / 9)); /* jak szybko poszła gałka tułowia: gwałtowny zamach daje więcej pędu niż powolny */
    const c = inp.crouch || 0, c0 = this.crouch; this.crouch = m(c0, c, c > c0 ? 14 : 45); if (c < c0 - 0.15 && c < 0.2 && c0 > 0.2 && this.popT > 0.3 && !this.air) { this.popT = 0; this.popK = c0; } else this.popT += DT; for (const e of [0, 1]) { const on = e ? inp.grabR : inp.grabL; this.reach[e] = m(this.reach[e], on ? 1 : 0, on || !this.air ? 17 : 11); /* po puszczeniu narty ciało otwiera się łagodnie */ }
  }

  groundPose(inp) {
    const B = this.B, sp = this.sp, d = this.dir, g0 = Math.max(4, G * this.n.y), gn = clamp(g0 + this.cent + this.ext * TUNE.gPop, g0 * TUNE.gLo, g0 * TUNE.gHi), gl = G * this.s.y, hold = inp.hold ? 1 : 0, k = this.k;
    // ---- hamowanie: pług, a z wychyleniem w bok hamowanie w poprzek stoku
    const br = sat(-this.ly) * (1 - this.ext), fast = smooth(9, 15, sp) * TUNE.hkV, side = smooth(lerp(0.35, 0.12, fast), lerp(0.8, 0.42, fast), Math.abs(this.lx)); /* albo pług, albo hamowanie bokiem: w pół drogi jedna narta stałaby w poprzek, a druga na wprost */ this.hkOn = br > 0.05 && side > (this.hkOn ? 0.15 : 0.5); const wantH = this.hkOn ? br * lerp(0.6, 1, side) * smooth(3, 6, sp) : 0, turn = this.hock > 0.2 && !this.hockF && this.lx * this.hockS > 0.1; /* gałka poszła w drugą stronę: narty najpierw wracają na wprost, a potem ustawiają się odwrotnie */ this.hock += ((turn ? 0 : wantH) - this.hock) * (turn ? 0.07 : 0.035); if (this.hock < 0.2) { this.hockF = false; if (wantH > 0.1) this.hockS = -Math.sign(this.lx); } else if (d !== this.dirH) { this.hockS *= -1; this.hockF = true; } this.dirH = d; // jazda tyłem: narty przechodzą przez poprzek i wracają przodem
    // rozjeżdżające się nogi: mięśnie przywodzące ściągają stopy (siła wewnętrzna, parami), a pług się zwęża, zanim zrobi się szpagat
    const sep = _v.copy(B.p[12]).sub(B.p[11]).dot(this.s), ex = sep - 2 * (0.175 + this.plow * TUNE.plW) - (this.one || 0) * 0.3; this.split = sat((ex - TUNE.sp0) * TUNE.spK); if (ex > 0.04 && TUNE.addF) { const v = _w.copy(B.v[12]).sub(B.v[11]).dot(this.s); _v.copy(this.s).multiplyScalar(clamp(TUNE.addF * (ex - 0.04) + TUNE.addD * v, 0, TUNE.addM)); B.force(11, _v); B.force(12, _v.negate()); }
    this.plow += (br * (1 - this.hock) * lerp(0.35, 1, smooth(1.5, 5, sp)) * (1 - this.split) - this.plow) * (this.split > 0.3 ? 0.09 : 0.05);
    // ---- skręt: gałka zadaje przyspieszenie boczne, a z niego wynika pochylenie, przy którym siły się równoważą
    // narty zaczynają się ześlizgiwać w szybkim łuku: narciarz to czuje i prostuje się, zamiast kłaść się dalej bez podparcia
    const so = this.vf * d > 1 ? Math.max(0, Math.atan2(this.vs, this.vf * d) * d * -Math.sign(this.phi)) : 0, slW = smooth(TUNE.sl0, TUNE.sl1, so) * (1 - this.hock) * (1 - this.plow) * smooth(0.25, 0.6, Math.abs(this.phi)); this.slide += (slW - this.slide) * (slW > this.slide ? TUNE.slT : 0.01);
    const kick = this.g0.ramp && !this.g0.ramp.box && this.g0.u > -1 ? 1 : 0, aMax = (1 - kick * TUNE.rpT) * (1 - this.slide * TUNE.slA) * Math.min(Math.min(g0, gn) * TUNE.aMax * k.turn, sp * lerp(1.75, 1.15, sat(sp / 20))) * smooth(0.3, 2.5, sp), a = -this.lx * aMax * d * (1 - this.hock) * (1 - TUNE.plL * this.plow), w0 = TUNE.w0, want = Math.atan((lerp(a, clamp(this.aM, -9, 9), this.hock) - gl) / gn);
    const acc = clamp(w0 * w0 * (want - this.phiR) - 2 * w0 * this.phiRV, -TUNE.accMax, TUNE.accMax); this.phiRV = clamp(this.phiRV + acc * DT, -TUNE.rateMax, TUNE.rateMax); this.phiR += this.phiRV * DT; { /* przejście z krawędzi na krawędź: nogi miękną i się uginają, więc narty przechodzą pod ciałem, a ciało nie jest wybijane w górę */ const back = this.phiR * this.phiRV < 0 ? 1 : 1 - smooth(0.12, 0.5, Math.abs(this.phiR)); const x = smooth(TUNE.xR0, TUNE.xR1, Math.abs(this.phiRV)) * back * (1 - this.hock) * (1 - smooth(TUNE.cn0, TUNE.cn1, this.cent)); /* na najeździe skoczni śnieg dociska, więc nogi muszą zostać twarde */ this.cross += (x - this.cross) * (x < this.cross ? 0.3 : 0.12); /* wbicie kijka: dłoń po stronie nowego skrętu idzie do przodu */ const v = this.phiRV; for (const i of [0, 1]) { const on = back === 1 && Math.abs(v) > 0.8 && Math.sign(-v) === (i ? 1 : -1) ? sat(Math.abs(v) * 0.4) : 0; this.plant[i] += (on - this.plant[i]) * (on > this.plant[i] ? 0.12 : 0.02); } this.bob += (clamp(this.vn * 0.06, -0.08, 0.08) - this.bob) * 0.06; } const hk = lerp(this.hock, 1, TUNE.skE) * this.hockS * d, lean = this.phiR, trav = Math.atan2(this.vs, this.vf * d) * d; /* o ile narty są skręcone w lewo względem toru jazdy */
    // ---- równowaga boczna: krawędzie dobierają łuk tak, by siła odśrodkowa podtrzymywała pochylone ciało
    const e = lean - this.phi, ev = this.phiRV - this.phiV, h = 1.02 * Math.max(0.5, this.hh), cp = Math.max(0.35, Math.cos(this.phi)); this.err = e;
    const aC = gl + (gn * Math.sin(this.phi) - h * clamp(acc * 0.5 + TUNE.edgeP * e + TUNE.edgeD * ev, -TUNE.edgeC, TUNE.edgeC)) / cp; const aE = aC + clamp((a - aC) * 0.8, -TUNE.boost, TUNE.boost) * (1 - this.hock); this.aLat = aE;
    const R = turnRadius(sp) / k.carve, slow = 1 - smooth(2.5, 6, sp); let edge = Math.asin(clamp((aE / Math.max(9, sp * sp)) * R, -0.95, 0.95)) * (1 - slow * 0.6);
    // krawędź musi też wystarczyć na utrzymanie siły bocznej (trawers), inaczej narta zjeżdża bokiem
    const nd = Math.min(1.6, Math.abs(Math.tan(this.phi))), hold0 = Math.sign(this.phi) * (0.02 + 0.2 * nd) * sat(nd * 8); if (Math.sign(edge) !== Math.sign(hold0) || Math.abs(edge) < Math.abs(hold0)) edge = lerp(edge, hold0, 0.75);
    edge = lerp(edge, hk * lerp(0.1, 0.62, smooth(TUNE.skL, TUNE.skH, Math.abs(trav))) - e * 0.9 * smooth(0.5, 1, Math.abs(trav)), this.hock); const ahead = -trav * Math.sign(this.lx); edge *= 1 - TUNE.pvE * this.low * (1 - this.hock) * (1 - smooth(TUNE.pvA, TUNE.pvB, ahead)); /* najpierw płaska narta obraca się lekko, potem krawędź łapie śnieg i zabiera ciało w nowym kierunku */ edge *= 1 - TUNE.xF * this.cross * (this.phiR * this.phiRV < 0 ? 1 : 0); this.edgeC += (edge - this.edgeC) * TUNE.edgeF; const ed = clamp(this.edgeC, this.phi - 0.42 - this.hock * 0.2, this.phi + 0.42 + this.hock * 0.2), pw = this.plow * TUNE.plE; /* pług: narty najpierw rozchylają się płasko, a krawędzie dostają dopiero, gdy już się zsuwają; inaczej pojechałyby po szynie do środka */ _v.set(0, 0, -d).applyQuaternion(B.q[11]).sub(_x.set(0, 0, -d).applyQuaternion(B.q[12])); const open = smooth(TUNE.pl0 * this.plow, TUNE.pl1 * this.plow + 0.01, _v.dot(_w.crossVectors(this.t, this.n)) * 0.5 * d); this.open += (open - this.open) * 0.06;
    { /* skręt w pługu: pracuje narta zewnętrzna, a wewnętrzna się kładzie; bez gałki narciarz pilnuje kierunku, bo sam pług jest chwiejny */ const er = -this.lx * TUNE.plA * d - this.aM; this.plI = this.plow > 0.05 ? clamp(this.plI + er * DT * TUNE.plK, -0.9, 0.9) : 0; this.plU = clamp(er * TUNE.plG + this.plI, -1, 1); }
    for (const q of [0, 1]) { const side = (q ? 1 : -1) * this.plU, own = smooth(0, 0.03 + TUNE.pl0 * this.plow, (q ? -1 : 1) * d * _v.set(0, 0, -d).applyQuaternion(B.q[11 + q]).dot(_w)); /* narta skręcona w stronę jazdy złapałaby zewnętrzną krawędź */ this.want[q] = ed + (q ? pw : -pw) * (1 + (side > 0 ? 0.35 : 0.85) * side) * lerp(TUNE.plM, 1, sp > TUNE.plS ? open * own : 1); }
    // skręt nóg: różnica między zadanym a rzeczywistym obrotem nart
    const lo = 1 - smooth(TUNE.pv0, TUNE.pv1, sp); this.low += (lo * Math.abs(this.lx) - this.low) * 0.1; const piv = -this.lx * Math.abs(this.lx) * TUNE.pvR * d * lo * smooth(0.5, 1.5, sp) * (1 - smooth(TUNE.pvT * 0.5, TUNE.pvT, ahead)); /* przy małej prędkości nogi po prostu obracają narty, a te podążają za nimi zsuwem */ const aS = lerp(aE, a, TUNE.psS), dir1 = -this.lxV * TUNE.psR * d * smooth(2, 6, sp); /* narty idą za gałką od razu, a ciało dogania je przechyłem */ this.psiC = (sp > 1 ? (aS * d) / Math.max(2.2, sp) + dir1 + piv - this.lx * this.plow * TUNE.plR * d + clamp((aE - this.aM) * TUNE.psA, -TUNE.psM, TUNE.psM) * smooth(6, 12, sp) * sat(Math.abs(this.phiR) * 5) * d - clamp(trav, -0.7, 0.7) * smooth(0.06, 0.25, Math.abs(trav)) * TUNE.trK * sat(sp / 4) * (1 - lo * TUNE.pvK * Math.abs(this.lx)) : -this.lx * 0.9 * d) * (1 - this.hock); this.psiC = lerp(this.psiC, -this.lx * 0.9 * d - clamp(trav, -0.5, 0.5) * TUNE.plT, this.plow * (1 - this.hock)); const pe = clamp((this.psiC - this.psiV) * 0.12, -0.35, 0.35); this.steerY += (pe - this.steerY) * TUNE.stY;
    // hamowanie w poprzek: nogi obracają obie narty pod ciałem, aż staną niemal prostopadle do toru jazdy
    let yawH = 0; if (this.hock > 0.02) { const off = clamp(this.hockS * (d < 0 ? 1.9 : lerp(TUNE.skA, 1.25, smooth(0.3, 0.95, this.hock))) - trav, -1.2, 1.2) * smooth(0.6, 3, sp); yawH = clamp(off, -0.5, 0.5) * this.hock; this.psiC = lerp(this.psiC, clamp(off * 6, -4.5, 4.5), this.hock); }
    // ---- nogi: ugięcie, wybicie, amortyzacja; w łuku noga zewnętrzna się prostuje, a wewnętrzna mocno zgina
    const ext = this.popT < TUNE.popT ? 1 : 0; this.ext += (ext - this.ext) * 0.2; const sl = Math.abs(Math.sin(this.phi)), Lt = ext ? 0.808 : lerp(lerp(TUNE.L0 - sat((sp - 8) / 18) * TUNE.Lv + sl * TUNE.Ls, TUNE.tkL, this.aero), TUNE.Lc + sl * 0.12, this.crouch) - this.plow * 0.02; this.H += (Math.min(Lt, ext ? 0.808 : 0.785) - this.H) * (1 - Math.exp(-(ext ? 60 : 10) * DT));
    // ---- pozycja zjazdowa: przy prędkości gałka do przodu składa sylwetkę i zmniejsza opór powietrza
    const aero = sat((this.ly - 0.25) * 1.6) * smooth(8.5, 13, sp) * (1 - this.crouch) * (1 - 0.7 * smooth(0.2, 0.8, Math.abs(this.phi))); this.aero += (aero - this.aero) * 0.03;
    // ---- odpychanie kijkami przy małej prędkości
    const push = sat(this.ly) * smooth(8.5, 6, sp) * (1 - this.crouch); this.push += (push - this.push) * 0.05; this.pushP += DT * 5.2; const ph = Math.sin(this.pushP); if (this.push > 0.05 && !hold) { _v.copy(this.f).multiplyScalar(this.push * 300 * Math.max(0, ph + 0.35) * (1 - sp / 11)); B.force(1, _v); }
    // ---- tułów: prawa gałka skręca go i pochyla względem bioder
    const bend = this.ry * (1 - lerp(0.5, 0.9, this.assist) * (1 - this.ext) * sat((this.th * Math.sign(this.ry) - 0.14) * 5)) /* ciężar jest już za piętkami albo przed dziobami: narciarz nie wychyla się dalej */, base = lerp(lerp(TUNE.pit0 + sat((sp - 8) / 18) * 0.12, TUNE.tkP, this.aero), TUNE.pit1, this.crouch) - this.plow * 0.12 + this.push * (0.2 - 0.25 * ph), pit = base + (bend > 0 ? bend * 0.62 : bend * 1.15) - this.ext * 0.3, pel = TUNE.pel0 + this.crouch * 0.2 + (bend > 0 ? bend * 0.3 : bend * 0.55) - this.ext * 0.1;
    this.pitC = (this.pitC ?? pit) + (pit - (this.pitC ?? pit)) * 0.14; this.pelC = (this.pelC ?? pel) + (pel - (this.pelC ?? pel)) * 0.14; this.tw += (-this.rx * 1.05 - this.tw) * 0.13;
    const lift = [this.reach[0] * (this.reach[1] < 0.5 ? 1 : 0), this.reach[1] * (this.reach[0] < 0.5 ? 1 : 0)], one = lift[1] - lift[0]; this.one = Math.abs(one); // jazda na jednej narcie: przycisk dłoni na śniegu unosi nogę
    const w = 0.175 + this.plow * TUNE.plW * lerp(1, this.open, TUNE.plO) + this.wob * 0.05, py = Math.min(this.plow * TUNE.plY, Math.asin(clamp((w - 0.055) / 0.9, 0, 0.6))) * d /* dzioby zbliżają się, ale się nie krzyżują */, sh = -one * 0.1, lead = clamp(this.phi, -0.9, 0.9) * 0.12 * d;
    const dec = clamp(Math.atan2(this.Fs.dot(this.f), Math.max(0.3, this.Fs.dot(this.n))), -0.5, 0.35), fore = -Math.tan(dec) * 0.85 - (this.ly > 0 ? this.ly * 0.05 : 0);
    // biodra: noga nie narzuca pochylenia (robi to jazda), tylko dopycha w stronę równowagi
    _r.copy(B.p[11]).add(B.p[12]).multiplyScalar(0.5); const h0 = -Math.sin(lean) * TUNE.hxK, hm = clamp(_w.copy(B.p[0]).sub(_r).dot(this.s), h0 - TUNE.hxC, h0 + TUNE.hxC), hx = lerp(hm, h0, lerp(TUNE.stLo, TUNE.stHi, smooth(2, 9, sp))) - clamp(TUNE.hipK * e + TUNE.hipD * ev, -0.06, 0.06) + one * 0.1;
    this.stance({ hx, y: this.hipS, leg: this.H, free: one > 0.3 ? 1 : one < -0.3 ? 0 : -1, fore: clamp(fore, -0.35, 0.4), w, edge: this.want, yaw: [this.steerY + yawH - py, this.steerY + yawH + py], foot: [[one < 0 ? 0 : -one * 0.12, lift[0] * 0.2, -lead], [one > 0 ? 0 : -one * 0.12, lift[1] * 0.2, lead]], knee: 0.12 - this.plow * 0.5, pel: [this.pelC, this.tw * 0.18, this.phi * TUNE.pelR], chest: [this.pitC, this.tw - lean * 0.12, this.phi * TUNE.chR + sh], head: [0.12, -this.lx * 0.35 * d + this.tw * 0.35, lean * 0.15], hand: this.arms(lean, ph, this.wob) });
    const anch = Math.max(hold, br * (1 - smooth(1.4, 3.2, sp))); if (anch > 0.02) for (const e of [0, 1]) { const S = this.ski[e]; _v.copy(B.v[11 + e]); _v.addScaledVector(this.n, -_v.dot(this.n)).addScaledVector(this.f, -this.f.y * 0.05).multiplyScalar(-1500).clampLength(0, S.load * 0.7 * anch); B.force(11 + e, _v); }
    this.legs(lean, e, ev, one, ext, g0); this.support(acc, e, ev, dec, hold, gn, gl);
  }
  /** Cele dłoni względem bioder: prowadzenie kijków, zamach przy wybiciu, łapanie równowagi. */
  arms(lean, ph, wb) {
    const c = this.crouch * (1 - this.ext), t = performanceT(this); return [-1, 1].map((s, i) => { const inn = clamp(-s * lean, -0.8, 0.8), pl = this.plant[i], q = Math.sin(t * 1.9 + i * 0.9) * 0.5 + Math.sin(t * 3.1 + i * 2.3) * 0.5; let x = 0.42 + Math.abs(lean) * 0.06 + q * 0.012, y = 0.19 - inn * 0.1 + q * 0.014 - this.bob * 0.5, z = -0.4 - inn * 0.05; if (pl > 0.02) { x = lerp(x, 0.36, pl); y = lerp(y, 0.24, pl); z = lerp(z, -0.56, pl); } if (this.aero > 0.02) { x = lerp(x, 0.17, this.aero); y = lerp(y, 0.12, this.aero); z = lerp(z, -0.5, this.aero); } if (c > 0.02) { x = lerp(x, 0.34, c); y = lerp(y, 0.06, c); z = lerp(z, -0.1, c); } if (this.ext > 0.02) { x = lerp(x, 0.42, this.ext); y = lerp(y, 0.62, this.ext); z = lerp(z, -0.42, this.ext); } if (this.push > 0.03) { y = lerp(y, 0.16 + 0.24 * ph, this.push); z = lerp(z, -0.18 - 0.32 * ph, this.push); } if (this.plow > 0.03) x = lerp(x, 0.48, this.plow * 0.7); if (this.hock > 0.03) { x = lerp(x, 0.5, this.hock); y = lerp(y, 0.32, this.hock); } if (wb > 0.03) { x = lerp(x, 0.6, wb); y = lerp(y, 0.42 + 0.3 * Math.sin(t * 11 + i * 2.1), wb); z = lerp(z, -0.15 + 0.2 * Math.cos(t * 9 + i), wb); } return [x, y, z]; });
  }
  /**
   * Równowaga: ograniczony moment, który uzupełnia to, czego nie zapewniły siły śniegu. Działa zawsze, a asysta tylko dokłada mu zapasu.
   * W ustalonym łuku jest bliski zera; przy zbyt dużym błędzie nie wystarcza i narciarz się przewraca.
   */
  support(acc, e, ev, dec, hold, gn, gl) {
    const B = this.B, a = this.assist, ld = sat(this.load / (TOTAL * G * 0.4)), c = lerp(TUNE.raw, 1, a) * this.k.stab * ld * (hold ? 1.6 : 1), h = this.hh, I = TOTAL * h * h + 11;
    const free = TOTAL * h * ((gn * Math.sin(this.phi)) + (gl - this.aM) * Math.cos(this.phi)), rc = TUNE.assist * c * (1 + TUNE.resc * lerp(TUNE.resc0, 1, a) * sat((Math.abs(e) - 0.08) * 6)), roll = clamp(I * (acc + TUNE.fast * e + TUNE.fastD * ev) - free, -rc, rc);
    // siła, z jaką stopy mogą pchnąć dzioby albo piętki, rośnie z dociskiem (twarde lądowanie)
    const pc = (TUNE.pcB + 0.07 * Math.min(9000, this.load)) * c, thr = (this.thr = this.throwing(ld)), xs = this.th - dec; this.cop = thr ? this.copT : clamp(0.85 * (TUNE.copP * xs + TUNE.copD * this.thV), -0.5, 0.42); const pitch = (1 - thr) * clamp(-xs * TUNE.pcK - this.thV * TUNE.pcD, -pc, pc), yc = (TUNE.yM + 60 * this.hock + TUNE.plC * this.plow) * c, yaw = clamp((this.psiC - this.psiV) * TUNE.yK, -yc, yc);
    // para sił ciało–narty: przechyla całą sylwetkę bez skręcania bioder i bez wybijania w górę
    const Fr = roll / Math.max(0.5, h); _v.copy(this.s).multiplyScalar(-Fr); B.force(0, _w.copy(_v).multiplyScalar(TUNE.up)); B.force(1, _w.copy(_v).multiplyScalar(1 - TUNE.up)); _v.multiplyScalar(-0.5); B.force(11, _v); B.force(12, _v);
    _v.copy(this.s).multiplyScalar(-pitch); B.torque(1, _v, 0.5); B.torque(0, _v, 0.5); this.bal = c > 0 ? Math.abs(roll) / (TUNE.assist * c) : 0; this.rollT = roll;
    // biodra podążają za nartami
    const yp = clamp((this.psiV - B.o[0].dot(this.n)) * 20, -40, 40) * ld; B.torque(0, _w.copy(this.n).multiplyScalar(yp)); B.torque(11, _w.copy(this.n).multiplyScalar((yaw - yp) * 0.5)); B.torque(12, _w);
    const big = Math.max(Math.abs(e), Math.abs(xs) * 0.8); this.wob += (sat((big - 0.16) * 3.2) - this.wob) * 0.05;
  }

  // ---------------------------------------------------------------- LOT
  /**
   * W powietrzu nie ma podparcia, więc moment pędu się zachowuje. Mięśnie zmieniają tylko kształt ciała:
   * skulenie przyspiesza obrót, wyprostowanie go zwalnia, a ruch tułowia i nóg przestawia narty względem ciała.
   */
  airPose() {
    const g1 = Math.max(this.reach[0], this.reach[1]), a = this.assist, h = (this.land = B0(this)), k = TUNE, A = this.air3; this.frame3(); const act = Math.hypot(this.rx, this.ry) > 0.3; this.actT = act ? (this.actT || 0) + DT : 0; /* najpierw zamach tułowiem, a zaraz potem ciało się grupuje */ const go = smooth(0.1, 0.34, this.actT), grp = go * Math.max(Math.abs(this.ry) * TUNE.grF, Math.abs(this.rx) * TUNE.grS);
    this.ext += ((this.popT < 0.2 ? 1 : 0) - this.ext) * 0.12; this.phiR *= 0.97; this.phiRV *= 0.95; this.edgeC *= 0.96; this.plow *= 0.97; this.hock *= 0.95; this.push *= 0.95;
    // cel: najbliższe ustawienie do lądowania w kierunku, w którym ciało już się obraca
    let auto = 0; if (act) A.set = false; if (a) { this.aim3(h); if (!act) auto = a * clamp((A.want.length() / Math.max(0.6, A.w.length()) - 1.02) * 2.2, -1, 0.4); }
    // tuż przed ziemią nogi sięgają do śniegu, o ile gracz sam nimi nie pracuje; asysta robi to także w trakcie ruchu
    const idle = 1 - sat(Math.max(Math.abs(this.rx), Math.abs(this.ry), Math.abs(this.lx), Math.abs(this.ly), this.crouch, g1) * 1.5 - 0.15), near = sat((TUNE.near - h.time) / 0.36) * Math.max(idle, a * 0.6), tk = clamp(Math.max(this.crouch, g1 * 0.85, auto, grp) + Math.min(0, auto) * (g1 > 0.3 ? 0 : 1), 0, 1); this.tuckA += (tk * (1 - 0.85 * near) - this.tuckA) * 0.065; const T = this.tuckA;
    this.H += (lerp(TUNE.airL + near * 0.1 + this.ext * 0.12, 0.36, T) - this.H) * 0.1;
    // prawa gałka rzuca tułowiem, lewa ustawia narty: przód–tył pochyla dzioby, na boki rozkłada albo krzyżuje nogi
    const b = this.ry * (1 - 0.75 * go), op = 1 - near; let pit = lerp(0.42, 1.12, T) + (b > 0 ? b * 0.7 : b * 0.85) * op - this.ext * 0.2, pel = 0.16 + T * 0.24 + (b > 0 ? b * 0.25 : b * 0.4) * op, tw = -this.rx * 1.05 * op, roll = 0, z = -this.ly * 0.22 * op, pp = 0.05 + this.ly * 0.5 * op, leg = this.H; const up = [0, 0];
    // chwyt: ciało układa się tak, żeby dłoń dosięgła wybranego miejsca na narcie
    const both = Math.min(this.reach[0], this.reach[1]), e = this.reach[1] >= this.reach[0] ? 1 : 0, gr = (this.reach[e] - both) * op; if (gr > 0.02) { if (!this.B.hands[e] || !this.gk) this.gk = this.kind(e); const G0 = GRIP[this.gk], m = e ? 1 : -1; pit = lerp(pit, G0.pit, gr); pel = lerp(pel, G0.pel, gr); tw = lerp(tw, G0.tw * m, gr); roll = G0.rl * m * gr; z = lerp(z, G0.fz, gr); pp = lerp(pp, G0.pp, gr); leg = lerp(leg, G0.leg, gr); up[G0.opp ? 1 - e : e] = G0.up * gr; }
    this.pitC ??= pit; this.pelC ??= pel; this.pitC += (pit - this.pitC) * 0.09; this.pelC += (pel - this.pelC) * 0.09; this.tw += (tw - this.tw) * 0.1; this.rollC += (roll - this.rollC) * 0.09; this.footZ += (z - this.footZ) * 0.09; this.ppC += (pp - this.ppC) * 0.09;
    // obie ręce naraz: sylwetka się otwiera (Spread Eagle), a z nogami w bok narty się krzyżują
    const wide = both * op, cr = smooth(0.35, 0.6, Math.abs(this.lx)) * wide; this.spread += (wide - cr - this.spread) * 0.07; this.crossA += (cr - this.crossA) * 0.07; const S = smooth(0.25, 0.95, this.spread), X = smooth(0.25, 0.95, this.crossA);
    // gałka nóg skręca narty względem tułowia, a tułów oddaje ruch w drugą stronę (shifty): moment pędu się przy tym nie zmienia
    this.shift += (-this.lx * op * (1 - gr) * (1 - both) - this.shift) * 0.09; this.steerY = this.shift * TUNE.sh; const twS = this.tw - this.shift * TUNE.shT * (1 - 0.7 * sat(Math.abs(this.rx) * 2));
    const w = 0.17 + S * 0.4 - X * 0.1, yL = this.steerY + S * 0.3 - X * 0.42, yR = this.steerY - S * 0.3 + X * 0.42, fz = this.footZ;
    this.stance({ hx: 0, leg, w, edge: [this.edgeC, this.edgeC], yaw: [yL, yR], pit: [this.ppC, this.ppC], foot: [[0, up[0], fz + X * 0.05], [0, up[1] + X * 0.12, fz - X * 0.05]], knee: 0.12 + S * 0.1, pel: [this.pelC, twS * 0.25, 0], chest: [this.pitC, twS, this.rollC], head: [b < -0.2 ? -0.5 : 0.1, clamp(-this.rx, -1, 1) * 0.7, 0], hand: this.airArms(T, S) });
    this.airControl(h); if (a) this.airAid(h);
  }
  /** Rodzaj chwytu wynika z lewej gałki: przód – dziób, tył – piętka, w stronę drugiej nogi – druga narta. */
  kind(e) { const a = this.ly, x = this.lx, s = e ? 1 : -1; if (Math.abs(x) > 0.4 && Math.sign(x) !== s) return a < -0.25 ? 'japan' : 'mute'; return a > 0.4 ? 'nose' : a < -0.4 ? 'tail' : 'own'; }
  airArms(T, S) { return [-1, 1].map((s, i) => { const r = this.reach[i], tw = Math.min(1, Math.abs(this.tw) * 1.2); let x = lerp(0.46 + S * 0.12, 0.27, Math.max(T * 0.9, tw * 0.6 * (1 - S))), y = lerp(0.08 + S * 0.24, 0.02, T) + this.ext * 0.2, z = lerp(-0.34 + S * 0.12, -0.36, T); if (r > 0.02) { const p = this.grabPoint(i, _r); _v.copy(p).sub(this.B.p[1]).applyQuaternion(_q.copy(this.B.q[1]).invert());
      // chwyt na krzyż: dłoń najpierw okrąża kolana od przodu, a dopiero potem schodzi do narty po drugiej stronie
      if (!this.B.hands[i] && GRIP[this.gk]?.opp) { const c = this.B.hand(i, _w).sub(this.B.p[1]).applyQuaternion(_q), k = smooth(TUNE.crA, TUNE.crB, s * (c.x - _v.x)); _v.y += TUNE.crY * k; _v.z += TUNE.crZ * k; }
      return [s * _v.x, _v.y, _v.z, 1]; } return [x, y, z]; }); }
  /** Punkt na narcie, po który sięga dłoń. */
  grabPoint(e, out) { const h = this.B.hands[e], G0 = GRIP[(this.gk && this.reach[e] >= this.reach[1 - e] && this.gk) || this.kind(e)], ski = h ? h.ski : G0.opp ? 1 - e : e; return out.set((ski ? 1 : -1) * 0.05, 0, h ? h.z : G0.z).applyQuaternion(this.B.q[11 + ski]).add(this.B.p[11 + ski]); }
  /** Dłoń, która dosięgła narty, zaciska się na niej (prawdziwy staw), a puszczenie przycisku ją zwalnia. */
  grips() {
    const B = this.B; for (const e of [0, 1]) { const want = this.air && !this.limp && this.reach[e] > 0.5 && this.reach[1 - e] < 0.5; if (!want) { if (B.hands[e]) B.release(e); continue; } if (B.hands[e]) continue; const p = this.grabPoint(e, _r); if (B.hand(e, _w).distanceTo(p) < 0.15) { const g = GRIP[this.gk || 'own']; B.hold(e, g.opp ? 1 - e : e, p); B.hands[e].kind = this.gk; } }
    if (this.reach[0] < 0.1 && this.reach[1] < 0.1) this.gk = null;
  }
  /** Układ całego ciała w locie, moment pędu i chwilowa prędkość obrotu. */
  frame3() {
    const B = this.B, A = this.air3; A.u.copy(B.com).sub(_v.copy(B.p[11]).add(B.p[12]).multiplyScalar(0.5)).normalize(); _w.set(0, 0, -1).applyQuaternion(B.q[11]).add(_x.set(0, 0, -1).applyQuaternion(B.q[12])).add(_x.set(0, 0, -1).applyQuaternion(B.q[0])); _w.addScaledVector(A.u, -_w.dot(A.u)).normalize(); A.f.copy(_w); A.s.crossVectors(A.f, A.u);
    A.q.setFromRotationMatrix(_m.makeBasis(A.s, A.u, _v.copy(A.f).negate())); B.momentum(); const L = B.L.length(); A.I = L > 0.01 ? B.momentum(_d.copy(B.L).divideScalar(L)) : 12; A.w.copy(B.L).divideScalar(A.I);
  }
  /**
   * Przewiduje, dokąd ciało dokręci się samo, gdy zacznie się otwierać, i wybiera najbliższe temu ustawienie do lądowania (także tyłem).
   * Obrót rozkłada na cały pozostały lot, więc narciarz płynie w powietrzu, a nie zatrzymuje się w miejscu.
   */
  aim3(h) {
    const A = this.air3, B = this.B, T = Math.max(0.1, h.time - 0.1), n = _a.copy(h.n); n.y += 0.12; n.normalize(); _b.copy(B.cv); _b.y -= G * h.time; _b.addScaledVector(n, -_b.dot(n)); if (_b.lengthSq() < 1) _b.copy(A.f).addScaledVector(n, -A.f.dot(n)); _b.normalize().applyAxisAngle(n, this.steerY); /* skręcone narty (shifty) same wrócą, więc nie trzeba odwracać całego ciała */
    const wl = A.w.length(), yaw = Math.abs(A.w.dot(A.u)) / Math.max(0.01, wl), tb = Math.min(T, (A.I * wl) / (2 * lerp(TUNE.fbP, TUNE.fbY, yaw))); const lo = (A.I * wl * wl) / (2 * lerp(TUNE.flP, TUNE.flX, smooth(1, 0.6, h.time))) * 0.75; /* krócej już się nie zatrzyma, nawet hamując całym ciałem */ const vo = (A.I * wl) / Math.max(A.I, lerp(17, 5.5, yaw)); _c.copy(A.w).multiplyScalar(Math.min(T, tb + lerp(TUNE.flF, 0.08, yaw) * T)); /* rozpoczęte salto płynie dalej, śrubę łatwiej zatrzymać */ let best = 1e9; const wx = wl > 0.4 ? 1 / wl : 0; const did = this.did.p || this.did.y;
    for (const sg of [1, -1]) {
      _d.copy(_b).multiplyScalar(sg); _x.crossVectors(_d, n); _q.setFromRotationMatrix(_m.makeBasis(_x, n, _v.copy(_d).negate())).multiply(_q2.copy(A.q).invert()); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); const sn = Math.hypot(_q.x, _q.y, _q.z), ang = 2 * Math.atan2(sn, _q.w); if (sn < 1e-5) _y.copy(A.s); else _y.set(_q.x, _q.y, _q.z).divideScalar(sn);
      // dodatkowy pełny obrót idzie zawsze wokół osi, wokół której ciało już się kręci: oś małej poprawki jest przypadkowa i dałaby przewrót na bok
      if (wx) { _r.copy(A.w).multiplyScalar(wx).addScaledVector(A.f, -0.7 * wx * A.w.dot(A.f)); const g = smooth(0.4, 2.6, ang); _r.multiplyScalar(1 - g).addScaledVector(_y, (_y.dot(A.w) < 0 ? -1 : 1) * g).normalize(); }
      for (let m = 0; m < 4; m++) {
        if (m > 1 && !wx) break; _e.copy(_y).multiplyScalar(m & 1 ? ang - 2 * PI : ang); if (m > 1) _e.addScaledVector(_r, 2 * PI); const a = _e.length(), al = a > 1e-6 ? (_e.dot(A.w) * wx) / a : 1;
        const c = _e.distanceTo(_c) + (did && wx ? a * Math.sqrt(Math.max(0, 1 - al * al)) * 0.8 : 0) /* bez przewrotów w poprzek obecnego obrotu */ + (sg < 0 ? 0.25 : 0) + a * (did ? 0.04 : 2) + (did ? Math.max(0, -al * Math.min(1, wl * 2)) * Math.min(1.4, wl * 0.6) : 0) /* zawracanie rozpędzonego obrotu wygląda nienaturalnie */ + (A.set ? Math.min(1.2, _e.distanceTo(A.goal)) : 0) /* raz wybranego celu trzyma się do końca */ + (did ? TUNE.rU * Math.max(0, lo - a * al - 0.35) : 0) + TUNE.rP * Math.max(0, a / Math.max(0.15, T) / (vo * TUNE.rR + 1.3) - 1) /* tego otwarte ciało nie zdąży już dokręcić */;
        if (c < best) { best = c; A.want.copy(_e).divideScalar(Math.max(0.12, T * 0.6)); _g.copy(_e); A.left = a; }
      }
    }
    A.goal.copy(_g); A.set = true;
  }
  /**
   * Praca ciała w powietrzu, taka sama przy każdym poziomie asysty. Prawa gałka zadaje tempo obrotu: rozpędza go, podtrzymuje,
   * a wychylona w drugą stronę hamuje. Po puszczeniu ciało się otwiera i obrót powoli gaśnie. Na bok ciało samo trzyma pion, a lewa gałka przechyla nogi i prostuje je szybciej.
   */
  airControl(h) {
    const A = this.air3, k = TUNE, I = A.I, ws = A.w.dot(A.s), wu = A.w.dot(A.u), wf = A.w.dot(A.f), P = smooth(0.06, 0.2, Math.abs(this.ry)), Y = smooth(0.06, 0.2, Math.abs(this.rx)), tuck = (1 + 0.25 * this.crouch) * this.trick, cu = (v, t) => Math.sign(v) * Math.abs(v) ** k.crv * lerp(k.tp0, 1, smooth(k.tp1, k.tp2, t)); /* mały ruch albo krótkie stuknięcie to drobna poprawka, a przytrzymanie to pełne tempo */ const held = (h, v, w) => (Math.abs(v) < 0.1 || v * h < 0 || w * v > 0.4 ? 0 : h + Math.sign(v) * DT); this.holdP = held(this.holdP, this.ry, ws); this.holdY = held(this.holdY, this.rx, wu); /* kontra najpierw zatrzymuje obrót, a dopiero dłużej trzymana odwraca jego kierunek */
    // pędu z wybicia w tę samą stronę gałka nie hamuje, chyba że gracz wyraźnie ją cofnie
    const push = (w, want) => (want - w) * (w * want > 0 && Math.abs(w) > Math.abs(want) ? 0.25 : 1); _e.copy(h.n); _e.y += 0.12; _e.normalize(); _d.crossVectors(A.u, _e); const up = smooth(0.1, 0.5, A.u.dot(_e)), tS = _d.dot(A.s), tF = _d.dot(A.f);
    // przy samej śrubie ciało trzyma pion, a przy samym salcie nie zbacza na boki; bez gałek mięśnie tylko łagodnie wygaszają ruch
    const x = lerp(lerp(clamp(-ws * I * 3, -k.ckP, k.ckP), clamp((tS * k.axU * up - ws * k.axD) * I * 0.6, -k.cP, k.cP), Y), clamp(push(ws, -cu(this.ry, Math.abs(this.holdP)) * k.wP * tuck) * k.kP * I, -k.cP, k.cP), P);
    const y = lerp(lerp(clamp(-wu * 4 * 3, -k.ckY, k.ckY), clamp(-wu * I * 2, -k.cY, k.cY), P), clamp(push(wu, -cu(this.rx, Math.abs(this.holdY)) * k.wY * tuck) * k.kY * 4, -k.cY, k.cY), Y);
    const lx = Math.max(0, this.lx * Math.sign(tF)) * up, cr = k.ckR + k.lxR * lx, z = lerp(lerp(clamp((tF * k.axU * up - wf * k.axD) * I * 0.6, -cr, cr), clamp((tF * k.axU * up - wf * k.axD) * I * 0.6, -k.cA * 0.8, k.cA * 0.8), Y), clamp(-wf * I * 6, -k.cA * 0.8, k.cA * 0.8), P);
    this.twist3(x, y, z);
  }
  /** Moment mięśni w układzie ciała (salto, śruba, przewrót na bok), dzielony między miednicę a klatkę. */
  twist3(x, y, z) { const A = this.air3; _z.copy(A.s).multiplyScalar(x).addScaledVector(A.u, y).addScaledVector(A.f, z); this.B.torque(0, _z, 0.5); this.B.torque(1, _z, 0.5); }
  /**
   * Asysta w locie: dodatkowy, ograniczony moment, proporcjonalny do poziomu asysty. Tylko hamuje obrót albo poprawia ustawienie do lądowania;
   * nigdy nie rozpędza ciała ponad to, co zrobił gracz, i ustępuje, gdy gracz sam pracuje gałką w danej osi.
   */
  airAid(h) {
    const A = this.air3, k = TUNE, a = this.assist * k.aK, I = A.I, v = lerp(k.vA0, k.vA1, this.assist), end = smooth(k.flT, 0.3, h.time), P = 1 - smooth(0.06, 0.2, Math.abs(this.ry)), Y = 1 - smooth(0.06, 0.2, Math.abs(this.rx));
    const ax = (u, inr, lo, hi, on) => { if (on < 0.01) return 0; const w = A.w.dot(u), g = A.goal.dot(u), want = clamp(A.want.dot(u), Math.min(-v, w), Math.max(v, w)), m = Math.abs(g), stop = w * g > 0 ? (inr * w * w) / (2 * Math.max(0.2, m)) : Math.abs(w) * inr * 6; /* im mniej miejsca na wyhamowanie, tym mocniej */ const cap = clamp(stop * 1.15, lo, hi) * a; return clamp((want - w) * inr * k.aimK, -cap, cap) * on; };
    this.twist3(ax(A.s, I, lerp(k.fbP, k.flP, end), lerp(k.flP, k.flX, smooth(1, 0.6, h.time)), P), ax(A.u, Math.min(I, 6), lerp(k.fbY, k.flY, end), k.flY, Y), ax(A.f, I, lerp(k.fbR, k.flP, end), k.flX, Math.min(P, Y)));
  }
  /**
   * Wybicie: dopóki narty mają oparcie, narciarz reguluje moment pędu, z jakim opuści śnieg.
   * Pochylenie tułowia dociska dzioby albo piętki, a skręt tułowia opiera się na krawędziach.
   */
  throwing(ld) {
    const r = this.g0.ramp, lip = r && !r.box && this.g0.u > r.L * 0.7, w = this.popT < 0.3 ? 1 : lip ? 0.8 : 0; if (!w || (ld < 0.05 && this.popT > 0.2)) return 0; const B = this.B, k = TUNE; B.momentum();
    // bez gałki: tyle obrotu w przód, ile zajmie dopasowanie się do stoku za skocznią
    this.world.ground(B.com.x + B.cv.x * 1.1, B.com.z + B.cv.z * 1.1, this._t0 ||= {}); _a.set(this._t0.nx, this._t0.ny, this._t0.nz); const turn = Math.asin(clamp(_b.crossVectors(this.n, _a).dot(this.s), -1, 1)), ry = Math.abs(this.ry) > 0.2 ? this.ry : 0, rx = Math.abs(this.rx) > 0.2 ? this.rx : 0;
    const zam = 1 - k.snap * (1 - this.snap) * 0.6, leg = 1 + k.legY * clamp(this.lx * Math.sign(rx), -1, 1), N = Math.max(200, this.load), eP = -ry * k.LP * w * zam * this.trick + (ry ? 0 : turn * 9) - B.L.dot(this.s), eY = -rx * k.LY * w * zam * leg * this.trick - B.L.dot(this.n), eR = -B.L.dot(this.f); this.copT = clamp(this.hc * Math.tan(clamp(this.th, -0.9, 0.9)) + (eP * k.thK) / N, -0.6, 0.6);
    const cap = Math.min(N, 3200) * ld, pv = rx && this.popT < 0.3 ? smooth(k.yA, k.yB, this.popT) : 0, my = Math.max(cap * k.thY, pv * Math.min(k.yT, this.load * k.yN)), ty = clamp(eY * k.thG * 1.5, -my, my), ys = rx ? k.thYs : 0; this.piv = Math.max(this.piv, pv * Math.min(1, Math.abs(rx) * 1.3)); /* skręt przechodzi też na nogi: narty zaczynają się obracać już na progu */ if (ys) { _w.copy(this.n).multiplyScalar(ty * ys * 0.5); B.torque(11, _w); B.torque(12, _w); } _v.copy(this.n).multiplyScalar(ty * (1 - ys)).addScaledVector(this.s, clamp(eP * k.thG, -cap * k.thP, cap * k.thP)).addScaledVector(this.f, rx || ry ? clamp(eR * 6, -cap * 0.04, cap * 0.04) : 0); B.torque(1, _v, 0.45); B.torque(0, _v, 0.55); return 1;
  }

  /** Sprawdza, czy równowaga jest jeszcze do odzyskania; jeśli nie, mięśnie puszczają. */
  balance(touch) {
    if (this.limp || this.held) return; let why = null; if (this.hit.trunk > 900) why = 'trunk'; else if (touch && !this.air) { if (Math.abs(this.phi) > 1.28 || Math.abs(this.err) > 1.05) why = 'side'; else if (Math.abs(this.th) > 1.15) why = this.th > 0 ? 'front' : 'back'; }
    this.lostT = why ? this.lostT + DT : Math.max(0, this.lostT - DT * 0.5); if (why && this.lostT > (why === 'trunk' ? 0.02 : 0.07)) { this.lost = why; this.fall(); }
  }
  /** Początek podnoszenia się: mięśnie stopniowo wracają do pracy, a ciało wstaje siłami, bez przestawiania brył. */
  getUp(yaw) { this.tum = null; this.B.release(0); this.B.release(1); for (const J of this.B.all) { J.pq = J.wv = null; J.pa = undefined; J.w = J.ball ? [0, 0, 0] : 0; } this.rise = { t: 0, ok: 0, yaw, k: 0, free: 0 }; this.offZ = 0; }
  /**
   * Wstawanie w symulacji. Nogi i tułów układają się mięśniami w pozycję stojącą, podparcie rękami unosi biodra i prostuje sylwetkę,
   * a narty obracają się płasko na śnieg. Zderzenia, granice stawów i śnieg działają przy tym cały czas.
   */
  rising() {
    const B = this.B, U = this.rise, g = this.world.ground(B.p[0].x, B.p[0].z, this.g), k = smooth(0.05, 0.5, (U.t += DT)); if (++U.k % 8 === 1) B.setTone(lerp(0.05, 1, k)); this.n.set(g.nx, g.ny, g.nz); this.f.set(-Math.sin(U.yaw), 0, -Math.cos(U.yaw)); this.f.addScaledVector(this.n, -this.f.dot(this.n)).normalize(); this.s.crossVectors(this.f, this.n);
    this.stance({ hx: 0, leg: lerp(0.5, 0.72, smooth(0.35, 0.9, U.t)), edge: [0, 0], yaw: [0, 0], w: 0.18, fore: 0, chest: [lerp(1.1, 0.6, k), 0, 0], pel: [0.25, 0, 0], hand: [[0.36, 0.05, -0.36], [0.36, 0.05, -0.36]] }); this.drive();
    const fq = _q2.setFromRotationMatrix(_m.makeBasis(this.s, this.n, _v.copy(this.f).negate())).clone(), up = (g.h - B.p[0].y) * g.ny, flat = (i) => smooth(0.35, 0.85, _v.set(0, 1, 0).applyQuaternion(B.q[i]).dot(this.n)), load = (this.load * (flat(11) + flat(12)) / 2 + this.hit.trunk * 0.6) || 0, want = this.hipT + 0.05 + 0.12 * smooth(0.1, 0.35, U.t) * (1 - smooth(0.45, 0.8, U.t)), v = B.cv.dot(this.n); let bad = 0;
    // podparcie rękami: unosi tyle, ile nie niosą jeszcze same nogi (narty leżące na boku to nie stanie, trzeba je odciążyć, żeby mogły się obrócić), i wyhamowuje resztkę ześlizgu
    const a = clamp(60 * (want + up) - 13 * v, -14, 14) * k, F = Math.max(0, TOTAL * (G * this.n.y + a) - load) * k * (1 - U.free); _v.copy(this.n).multiplyScalar(F); _w.copy(B.cv).addScaledVector(this.n, -v).multiplyScalar(-TOTAL * 5 * k).clampLength(0, 900); _v.add(_w).multiplyScalar(0.5); B.force(0, _v); B.force(1, _v);
    for (const [i, I, w, m] of [[0, 3.5, 11, 260], [1, 5, 11, 320], [11, 0.63, 16, 110], [12, 0.63, 16, 110]]) { _q.copy(fq).multiply(this.tq[i]).multiply(_qr.copy(B.q[i]).invert()); const c = _q.w < 0 ? -2 : 2; _v.set(_q.x * c, _q.y * c, _q.z * c); bad = Math.max(bad, _v.length()); _v.multiplyScalar(I * w * w).addScaledVector(B.o[i], -1.9 * I * w).clampLength(0, m * k); B.torque(i, _v); }
    if (U.t > 0.5 && bad < 0.45 && Math.abs(want + up) < 0.16) U.free = Math.min(1, U.free + DT * 4); /* ciało stoi: ręce puszczają, a ciężar przejmują nogi */ U.ok = U.free > 0.5 && (this.load > 250 || U.free === 1) ? U.ok + DT : 0; if (U.ok > 0.05) { const { lx, ly } = this; this.reset(); this.lx = lx; this.ly = ly; const h = this.world.ground(B.com.x, B.com.z, this.g0); this.n.set(h.nx, h.ny, h.nz); this.f.set(-Math.sin(U.yaw), 0, -Math.cos(U.yaw)).addScaledVector(this.n, 0); this.f.addScaledVector(this.n, -this.f.dot(this.n)).normalize(); this.s.crossVectors(this.f, this.n); this.t.copy(this.f); this.rise = null; }
  }
  /** Upadek: ciało, które jeszcze stoi, najpierw się kładzie (`tumble`), a potem mięśnie tylko lekko hamują stawy. */
  fall() {
    this.limp = true; this.B.release(0); this.B.release(1); const k = TUNE, side = Math.abs(this.phi) > 0.04 ? -Math.sign(this.phi) : Math.abs(this.lx) > 0.1 ? Math.sign(this.lx) : this.th * this.vs < 0 ? -1 : 1;
    this.tum = this.air || !this.standing() ? null : { t: 0, s: side, h: this.hipT, f: this.lost === 'front' ? k.tuF : this.lost === 'back' ? -k.tuB : 0 }; this.B.setTone(this.tum ? k.tuT : 0.05, this.tum ? k.tuL : 0.05);
  }
  standing() { return _v.set(0, 1, 0).applyQuaternion(this.B.q[0]).dot(this.n) > 0.4; }
  /**
   * Narciarz, który traci równowagę na stojąco, nie zawisa zgięty nad nartami: kolana się uginają, a biodra uciekają w bok poza narty, więc ciężar ciała je przewraca.
   * Pracują tylko mięśnie, bez żadnej siły z zewnątrz. Gdy tułów dotknie śniegu albo ciało już się przewraca, mięśnie puszczają.
   */
  tumble() {
    const T = this.tum, k = TUNE, a = smooth(0, k.tuS, (T.t += DT)); if (T.t > 1.6 || this.air || this.hit.trunk > 60 || !this.standing()) { this.tum = null; this.B.setTone(0.05, 0.05); return; }
    this.stance({ hx: T.s * k.tuX * a, y: lerp(T.h, k.tuH, a), leg: 0.8, w: 0.19, fore: T.f * a, edge: [0, 0], yaw: [0, 0], knee: 0.1, pel: [0.35, 0, -T.s * k.tuR * a], chest: [0.8, -T.s * 0.3 * a, -T.s * k.tuC * a], head: [-0.1, 0, 0], hand: [[0.42 + (T.s < 0 ? 0.2 : 0) * a, 0.1, -0.4], [0.42 + (T.s > 0 ? 0.2 : 0) * a, 0.1, -0.4]] }); this.drive();
  }
}
const I4 = Q(); const W0 = (w, p, g) => w.ground(p.x, p.z, g); const performanceT = (r) => (r.clock = (r.clock || 0) + DT);
/** Prognoza lądowania: czas do kontaktu i normalna zbocza w tym miejscu. */
const B0 = (r, now) => { const B = r.B, o = (r._h ||= { time: 9, h: 0, n: new THREE.Vector3(0, 1, 0) }); if ((r._k = (r._k || 0) + 1) % 8 && o.time < 9 && !now) { o.time -= DT; return o; } const p = B.com, v = B.cv; let t = 0; const g = r._g || (r._g = {}); for (t = 0; t < 3; t += 0.06) { const x = p.x + v.x * t, z = p.z + v.z * t, y = p.y + v.y * t - 0.5 * G * t * t - 0.85; r.world.ground(x, z, g); if (t === 0) o.h = y - g.h; if (y <= g.h) break; } o.time = t; o.n.set(g.nx, g.ny, g.nz); return o; };

