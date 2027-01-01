// JointController: mięśnie. Każdy staw ma kąt docelowy, sztywność, tłumienie i największy moment, a silnik stawu liczy
// moment = sztywność · błąd kąta − tłumienie · prędkość kątowa, przycięty do największego (regulator PD, w solverze niejawnie, więc stabilnie).
// Położeń ani obrotów brył nikt tu nie ustawia. Osobne parametry stawów są w MUSCLE (body.js).
import * as THREE from 'three';
import { clamp, lerp, sat, smooth, wrapPi } from '../util.js';
import { HZ, DIM, AX } from './body.js';
import { TUNE } from './tune.js';

const ALL = [1, 1, 1], _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _t = new THREE.Quaternion(), _v = new THREE.Vector3(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
const hinge = (q) => wrapPi(2 * Math.atan2(q.x, q.w));

export class JointController {
  constructor(r) { this.r = r; }
  /** Kąt docelowy stawu kulistego: obrót względem bryły nadrzędnej. `ff`: mięsień zna też prędkość celu, `soft`: rozluźnienie. */
  aim(J, q, ff = true, soft = 1) {
    if (J.L) { // mięsień nie ciągnie poza zakres stawu, więc nie siłuje się z więzadłami
      if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const L = J.L, x = clamp(q.x, L[0][0], L[0][1]), y = clamp(q.y, L[1][0], L[1][1]), z = clamp(q.z, L[2][0], L[2][1]); if (x !== q.x || y !== q.y || z !== q.z) q.set(x, y, z, Math.sqrt(Math.max(0.05, 1 - x * x - y * y - z * z))).normalize();
    }
    J.j.setFrameX1(q); const K = J.kx || ALL; if (Math.abs(soft - (J.k ?? 1)) > 0.03 || (soft === 1 && J.k < 1)) { J.k = soft; for (let i = 0; i < 3; i++) { const u = 1 - (1 - soft) * K[i]; J.j.configureMotor(AX[i], 0, J.wv?.[i] ?? 0, J.s * u, J.d * u); } } if (!ff) return;
    const p = J.pq || (J.pq = new THREE.Quaternion().copy(q)), w = J.w || (J.w = [0, 0, 0]); _q.copy(p).invert().multiply(q); p.copy(q); const s = (_q.w < 0 ? -2 : 2) * HZ, d = [_q.x * s, _q.y * s, _q.z * s];
    for (let i = 0; i < 3; i++) { const v = w[i] + (clamp(d[i], -14, 14) - w[i]) * 0.35; if (Math.abs(v - (J.wv?.[i] ?? 0)) > 0.04) { (J.wv ||= [0, 0, 0])[i] = v; const u = 1 - (1 - (J.k ?? 1)) * K[i]; J.j.configureMotor(AX[i], 0, v, J.s * u, J.d * u); } w[i] = v; }
  }
  /** Szyja prowadzi głowę płynnie i z ograniczoną prędkością, także wtedy, gdy tułów nagle zmienia cel. */
  gaze(q) { const g = this.look || (this.look = q.clone()), a = g.angleTo(q); return a > 1e-4 ? _t.copy(g.slerp(q, Math.min(TUNE.nkF, (TUNE.nkV / HZ) / a))) : _t.copy(g); }
  /** Kąt docelowy zawiasu (kolano, łokieć) w radianach. */
  bend(J, a) { const v = (J.w = (J.w || 0) + (clamp((a - (J.pa ?? a)) * HZ, -14, 14) - (J.w || 0)) * 0.35); J.pa = a; J.j.configureMotor(a, v, J.s, J.d); }

  /** Zamienia pozę docelową na kąty wszystkich stawów. Kolana i kostki pracują inaczej, gdy narta stoi na śniegu. */
  drive() {
    const r = this.r, { tq } = r, J = r.B.j, k = TUNE, rel = (a, b) => _t.copy(tq[a]).invert().multiply(tq[b]), loose = (x) => 1 - r.cross * (1 - x);
    this.aim(J.lumbar, rel(0, 13)); this.aim(J.thorax, rel(13, 1)); this.aim(J.neck, this.gaze(rel(1, 2)));
    for (const e of [0, 1]) {
      this.aim(J.shoulder[e], rel(1, 3 + e)); this.bend(J.elbow[e], hinge(rel(3 + e, 5 + e))); this.aim(J.hip[e], rel(0, 7 + e), true, loose(k.xH));
      this.knee(e, hinge(rel(7 + e, 9 + e))); (J.ankle[e].kx ||= [1, 0, 1])[0] = k.xKp; /* w przód i w tył kostka pracuje cały czas: tym narciarz przenosi nacisk na dzioby i piętki */ this.aim(J.ankle[e], this.foot(e, rel(9 + e, 11 + e)), r.air, loose(k.xK));
    }
  }
  /** Kolano: dociśnięta noga pcha zadaną siłą (kopiuje teren i amortyzuje), a uniesiona idzie do kąta z pozy. */
  knee(e, want) {
    const r = this.r, B = r.B, J = B.j.knee[e], F = r.legF[e], k = TUNE; if (r.air || r.limp || F < 0) { this.bend(J, want); return; }
    const cur = this.angle(J), a = -cur, arm = (DIM.thigh * DIM.shin * Math.sin(clamp(a, 0.03, 2.6))) / Math.sqrt(DIM.thigh ** 2 + DIM.shin ** 2 + 2 * DIM.thigh * DIM.shin * Math.cos(a)); // ramię siły: noga zgięta potrzebuje większego momentu
    const on = sat(r.ski[e].loadS / 90 + 0.12 + 1 - smooth(0.02, 0.1, r.ski[e].alt)) /* narta tuż nad śniegiem: noga dalej ją dociska, więc kopiuje nierówności */, tau = Math.min(F * arm, J.f * 0.95), ks = J.s * (1 - r.cross * (1 - k.xN));
    J.pa = undefined; J.w = 0; J.j.configureMotor(lerp(want, lerp(cur, want, lerp(lerp(k.legP, k.hkL, r.hock), k.pwL, r.plow)) + tau / ks, on), 0, ks, lerp(J.d * 0.5, r.popT < k.popT ? k.popD : k.legD, on) * (1 - r.cross * (1 - k.xD)));
  }
  /** Stopa sama szuka zadanej krawędzi, a nacisk przenosi na dzioby albo piętki: kostka poprawia ustawienie narty względem rzeczywistej goleni. */
  foot(e, q) {
    const r = this.r, k = TUNE; if (r.air || r.limp) return q; const B = r.B, S = r.ski[e], E = _eu.setFromQuaternion(_q2.copy(B.q[9 + e]).invert().multiply(B.q[11 + e]), 'YXZ'), z = E.z, x = E.x, tilt = Math.asin(clamp(_v.set(1, 0, 0).applyQuaternion(B.q[11 + e]).dot(r.n), -1, 1));
    _eu.setFromQuaternion(q, 'YXZ'); _eu.z = clamp(z + (r.want[e] - tilt) * TUNE.footK, -0.6, 0.6); const wt = S.load > 20 ? 1 : 0, w = (r.footW[e] += (wt - r.footW[e]) * (wt ? k.ftU : k.ftD)); /* lekka narta: kostka po prostu trzyma pozę. Przejście jest płynne, bo nagłe szarpało nartą przy każdym muśnięciu śniegu */ _eu.x = lerp(_eu.x, clamp(x - ((r.thr && S.cop < -0.24 && !r.pr ? S.load * S.cop * 0.5 : S.load * r.cops[e]) + r.weight.rate * TUNE.prW * Math.min(1, Math.abs(r.pr) * 2)) / 1300, -0.75, 0.75), w); return q.setFromEuler(_eu);
  }

  // ---- odczyt stanu stawów (podgląd fizyki i testy)
  /** Bieżący kąt: zawias w radianach ze znakiem, staw kulisty jako kąt od celu. */
  angle(J) { const B = this.r.B; return hinge(_q.copy(B.q[J.a]).invert().multiply(B.q[J.b])); }
  /** Staw w liczbach: kąt, cel, prędkość kątowa, moment mięśnia i jego granica. */
  state(J, o = {}) {
    const B = this.r.B; _q.copy(B.q[J.a]).invert().multiply(B.q[J.b]); o.angle = 2 * Math.acos(clamp(Math.abs(_q.w), 0, 1)); o.max = J.f; o.stiffness = J.s; o.damping = J.d; o.speed = _v.copy(B.o[J.b]).sub(B.o[J.a]).length(); return o;
  }
}
