// Upadek i wstawanie. Mięśnie puszczają, ciało przewraca się i sunie siłami symulacji, a potem wstaje, podpierając się rękami.
import { lerp, smooth, clamp } from '../util.js';
import { DT, G, TOTAL } from './body.js';
import { V, Q, frame } from './math.js';
import { stance } from './pose.js';
import { TUNE } from './tune.js';

const _v = V(), _w = V(), _q = Q(), _qr = Q(), _fq = Q();

export class FallController {
  constructor(r) { this.r = r; }
  standing() { return _v.set(0, 1, 0).applyQuaternion(this.r.B.q[0]).dot(this.r.n) > 0.4; }
  /** Ciało, które jeszcze stoi, najpierw się kładzie (`tumble`), a potem mięśnie tylko lekko hamują stawy. */
  start(hit) {
    const r = this.r, k = TUNE, side = Math.abs(r.phi) > 0.04 ? -Math.sign(r.phi) : Math.abs(r.lx) > 0.1 ? Math.sign(r.lx) : r.th * r.vs < 0 ? -1 : 1; r.limp = true; r.B.release(0); r.B.release(1);
    r.tum = hit || r.air || !this.standing() ? null : { t: 0, s: side, h: r.hipT, f: r.lost === 'front' ? k.tuF : r.lost === 'back' ? -k.tuB : 0 }; r.B.setTone(r.tum ? k.tuT : 0.05, r.tum ? k.tuL : 0.05);
  }
  /**
   * Narciarz, który traci równowagę na stojąco, nie zawisa zgięty nad nartami: kolana się uginają, a biodra uciekają w bok poza narty, więc ciężar ciała je przewraca.
   * Pracują tylko mięśnie, bez żadnej siły z zewnątrz. Gdy tułów dotknie śniegu albo ciało już się przewraca, mięśnie puszczają.
   */
  tumble() {
    const r = this.r, T = r.tum, k = TUNE, a = smooth(0, k.tuS, (T.t += DT)); if (T.t > 1.6 || r.air || r.hit.trunk > 60 || !this.standing()) { r.tum = null; r.B.setTone(0.05, 0.05); return; }
    stance(r, { hx: T.s * k.tuX * a, y: lerp(T.h, k.tuH, a), leg: 0.8, w: 0.19, fore: T.f * a, edge: [0, 0], yaw: [0, 0], knee: 0.1, pel: [0.35, 0, -T.s * k.tuR * a], chest: [0.8, -T.s * 0.3 * a, -T.s * k.tuC * a], head: [-0.1, 0, 0], hand: [[0.42 + (T.s < 0 ? 0.2 : 0) * a, 0.1, -0.4], [0.42 + (T.s > 0 ? 0.2 : 0) * a, 0.1, -0.4]] }); r.joints.drive();
  }
  /** Początek podnoszenia się: mięśnie stopniowo wracają do pracy, a ciało wstaje siłami, bez przestawiania brył. */
  getUp(yaw) { const r = this.r; r.tum = null; r.B.release(0); r.B.release(1); for (const J of r.B.all) { J.pq = J.wv = null; J.pa = undefined; J.w = J.ball ? [0, 0, 0] : 0; } r.rise = { t: 0, ok: 0, yaw, k: 0, free: 0 }; r.offZ = 0; }
  heading(yaw, h) { const r = this.r; r.n.set(h.nx, h.ny, h.nz); r.f.set(-Math.sin(yaw), 0, -Math.cos(yaw)); r.f.addScaledVector(r.n, -r.f.dot(r.n)).normalize(); r.s.crossVectors(r.f, r.n); }
  /**
   * Nogi i tułów układają się mięśniami w pozycję stojącą, podparcie rękami unosi biodra i prostuje sylwetkę,
   * a narty obracają się płasko na śnieg. Zderzenia, granice stawów i śnieg działają przy tym cały czas.
   */
  rising() {
    const r = this.r, B = r.B, U = r.rise, g = r.world.ground(B.p[0].x, B.p[0].z, r.g), k = smooth(0.05, 0.5, (U.t += DT)); if (++U.k % 8 === 1) B.setTone(lerp(0.05, 1, k)); this.heading(U.yaw, g);
    stance(r, { hx: 0, leg: lerp(0.5, 0.72, smooth(0.35, 0.9, U.t)), edge: [0, 0], yaw: [0, 0], w: 0.18, fore: 0, chest: [lerp(1.1, 0.6, k), 0, 0], pel: [0.25, 0, 0], hand: [[0.36, 0.05, -0.36], [0.36, 0.05, -0.36]] }); r.joints.drive();
    const fq = frame(_fq, r.s, r.n, r.f), up = (g.h - B.p[0].y) * g.ny, flat = (i) => smooth(0.35, 0.85, _v.set(0, 1, 0).applyQuaternion(B.q[i]).dot(r.n)), load = (r.load * (flat(11) + flat(12)) / 2 + r.hit.trunk * 0.6) || 0, want = r.hipT + 0.05 + 0.12 * smooth(0.1, 0.35, U.t) * (1 - smooth(0.45, 0.8, U.t)), v = B.cv.dot(r.n); let bad = 0;
    B.tag = 'ręce'; // podparcie rękami: unosi tyle, ile nie niosą jeszcze same nogi (narty leżące na boku to nie stanie, trzeba je odciążyć, żeby mogły się obrócić), i wyhamowuje resztkę ześlizgu
    const a = clamp(60 * (want + up) - 13 * v, -14, 14) * k, F = Math.max(0, TOTAL * (G * r.n.y + a) - load) * k * (1 - U.free); _v.copy(r.n).multiplyScalar(F); _w.copy(B.cv).addScaledVector(r.n, -v).multiplyScalar(-TOTAL * 5 * k).clampLength(0, 900); _v.add(_w).multiplyScalar(0.5); B.force(0, _v); B.force(1, _v);
    for (const [i, I, w, m] of [[0, 3.5, 11, 260], [1, 5, 11, 320], [11, 0.63, 16, 110], [12, 0.63, 16, 110]]) { _q.copy(fq).multiply(r.tq[i]).multiply(_qr.copy(B.q[i]).invert()); const c = _q.w < 0 ? -2 : 2; _v.set(_q.x * c, _q.y * c, _q.z * c); bad = Math.max(bad, _v.length()); _v.multiplyScalar(I * w * w).addScaledVector(B.o[i], -1.9 * I * w).clampLength(0, m * k); B.torque(i, _v); }
    if (U.t > 0.5 && bad < 0.45 && Math.abs(want + up) < 0.16) U.free = Math.min(1, U.free + DT * 4); // ciało stoi: ręce puszczają, a ciężar przejmują nogi
    U.ok = U.free > 0.5 && (r.load > 250 || U.free === 1) ? U.ok + DT : 0; if (U.ok > 0.05) { const { lx, ly } = r; r.reset(); r.lx = lx; r.ly = ly; this.heading(U.yaw, r.world.ground(B.com.x, B.com.z, r.g0)); r.t.copy(r.f); r.rise = null; }
  }
}
