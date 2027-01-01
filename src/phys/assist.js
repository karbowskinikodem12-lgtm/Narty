// AssistanceController: jedyne miejsce, w którym działa na narciarza pomoc z zewnątrz. OFF wychodzi od razu i nie dodaje żadnej siły ani momentu,
// a LOW, MEDIUM i HIGH dokładają coraz większy, ale zawsze ograniczony moment stabilizujący do tej samej symulacji.
// Asysta nie zaczyna trików ani skrętów i nie zmienia kierunku jazdy: dąży tylko do stanu, który zadały gałki.
import { clamp, lerp, sat, smooth } from '../util.js';
import { G, TOTAL } from './body.js';
import { V } from './math.js';
import { TUNE } from './tune.js';

const _v = V(), _w = V();

export class AssistanceController {
  constructor(r) { this.r = r; this.roll = this.pitch = this.yaw = this.spin = 0; }

  /** Na śniegu: moment, który uzupełnia to, czego nie zapewniły siły śniegu. Przy zbyt dużym błędzie nie wystarcza i narciarz się przewraca. */
  ground(c) {
    this.roll = this.pitch = this.yaw = this.spin = 0; const r = this.r, a = r.assist; r.bal = 0; if (!a) return; const B = r.B; B.tag = 'asysta'; const k = TUNE, { acc, e, ev, gn, gl, xs, hold } = c, ld = sat(r.load / (TOTAL * G * 0.4)), q = a * r.k.stab * ld * (hold ? 1 + 0.6 * a : 1), h = r.hh, I = TOTAL * h * h + 11;
    const free = TOTAL * h * (gn * Math.sin(r.phi) + (gl - r.aM) * Math.cos(r.phi)), rc = k.assist * q * (1 + k.resc * lerp(k.resc0, 1, a) * sat((Math.abs(e) - 0.08) * 6)), roll = (this.roll = clamp(I * (acc + k.fast * e + k.fastD * ev) - free, -rc, rc));
    const pc = (k.pcB + 0.07 * Math.min(9000, r.load)) * q, pitch = (this.pitch = r.thr ? 0 : clamp(-xs * k.pcK - r.thV * k.pcD, -pc, pc)), yc = (k.yM + 60 * r.hock + k.plC * r.plow) * q, yaw = (this.yaw = clamp((r.psiC - r.psiV) * k.yK, -yc, yc));
    // para sił ciało–narty: przechyla całą sylwetkę bez skręcania bioder i bez wybijania w górę
    _v.copy(r.s).multiplyScalar(-roll / Math.max(0.5, h)); B.force(0, _w.copy(_v).multiplyScalar(k.up)); B.force(1, _w.copy(_v).multiplyScalar(1 - k.up)); _v.multiplyScalar(-0.5); B.force(11, _v); B.force(12, _v);
    // w pressie ciało jest daleko przed butami albo za nimi, więc ta sama para sił skręcałaby narciarza: moment wokół pionu trzeba odjąć
    if (r.pr) { const F = roll / Math.max(0.5, h), a = (k.up * _w.subVectors(B.p[0], r.sup).dot(r.f) + (1 - k.up) * _w.subVectors(B.p[1], r.sup).dot(r.f)) * F; B.torque(0, _w.copy(r.n).multiplyScalar(-a)); }
    _v.copy(r.s).multiplyScalar(-pitch); B.torque(1, _v, 0.5); B.torque(0, _v, 0.5); r.bal = Math.abs(roll) / (k.assist * q || 1);
    const yp = clamp((r.psiV - B.o[0].dot(r.n)) * 20, -40, 40) * q; B.torque(0, _w.copy(r.n).multiplyScalar(yp)); B.torque(11, _w.copy(r.n).multiplyScalar((yaw - yp) * 0.5)); B.torque(12, _w); // biodra podążają za nartami
  }

  /** W locie: tylko hamuje obrót albo poprawia ustawienie do lądowania i ustępuje, gdy gracz sam pracuje gałką w danej osi. */
  air(h) {
    const r = this.r, a = r.assist; this.roll = this.pitch = this.yaw = this.spin = 0; if (!a) return; r.B.tag = 'asysta'; const A = r.air3, k = TUNE, I = A.I, v = lerp(k.vA0, k.vA1, a), end = smooth(k.flT, 0.3, h.time), P = 1 - smooth(0.06, 0.2, Math.abs(r.ry)), Y = 1 - smooth(0.06, 0.2, Math.abs(r.rx));
    const ax = (u, inr, lo, hi, on) => { if (on < 0.01) return 0; const w = A.w.dot(u), g = A.goal.dot(u), want = clamp(A.want.dot(u), Math.min(-v, w), Math.max(v, w)), stop = w * g > 0 ? (inr * w * w) / (2 * Math.max(0.2, Math.abs(g))) : Math.abs(w) * inr * 6, cap = clamp(stop * 1.15, lo, hi) * a; return clamp((want - w) * inr * k.aimK, -cap, cap) * on; }; // im mniej miejsca na wyhamowanie, tym mocniej
    r.flight.twist((this.pitch = ax(A.s, I, lerp(k.fbP, k.flP, end), lerp(k.flP, k.flX, smooth(1, 0.6, h.time)), P)), (this.spin = ax(A.u, Math.min(I, 6), lerp(k.fbY, k.flY, end), k.flY, Y)), (this.roll = ax(A.f, I, lerp(k.fbR, k.flP, end), k.flX, Math.min(P, Y))));
  }
}
