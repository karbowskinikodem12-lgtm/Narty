// LegPhysics: siła nóg. Nogi utrzymują środek masy na zadanej wysokości, dzielą ciężar między narty, zbierają muldy, wybijają się
// i amortyzują lądowanie. Działają tylko siłami wewnętrznymi (stawy i pary sił między nogami), więc ciało unosi wyłącznie nacisk śniegu.
import { clamp, lerp, sat, smooth } from '../util.js';
import { DT, TOTAL } from './body.js';
import { V, Q } from './math.js';
import { TUNE } from './tune.js';

const _v = V(), _w = V(), _r = V(), _x = V(), _y = V(), _z = V(), _e = V(), _q = Q(), _q2 = Q();

export class LegPhysics {
  constructor(r) { this.r = r; this.reset(); }
  /** `dh`: o ile śnieg pod narciarzem wystaje ponad wygładzoną linię terenu, `dv`: różnica prędkości pionowej względem niej. */
  reset() { this.b = this.w = this.tb = this.tw = this.hi = this.tdv0 = 0; this.k = 0; this.ds = this.tds = this.dh = this.dv = this.am = this.tdh = this.tdv = this.tam = 0; this.g = {}; }
  /** Narciarz widzi teren przed sobą, więc nogi zbierają muldy, a ciało jedzie po linii wygładzonej z kilku punktów wzdłuż toru jazdy. */
  look() {
    const r = this.r, W = r.world, c = r.B.com, vx = r.B.cv.x, vz = r.B.cv.z, vh = Math.hypot(vx, vz), g = this.g;
    if (this.k++ % 4 === 0) {
      let dh = 0, dv = 0, am = 0, ds = 0, b_ = 0, w_ = 0; if (vh > 3 && !r.air && !(r.g0.ramp && r.g0.u > -3)) {
        const st = clamp(vh * TUNE.lkT, 1, 3), ux = (vx / vh) * st, uz = (vz / vh) * st; let S = 0, Sx = 0, h0 = 0, h1 = 0, hm = 0, off = 0; for (let i = -2; i <= 2; i++) { W.ground(c.x + vx * this.hi * TUNE.lkL + ux * i, c.z + vz * this.hi * TUNE.lkL + uz * i, g); if (g.ramp) off = 1; const h = g.h; S += h; Sx += h * i; if (i === 0) hm = h; if (i === -1) h0 = h; if (i === 1) h1 = h; }
        const b = Sx / 10 / st, bl = (h1 - h0) / (2 * st), ny = r.n.y; dh = off ? 0 : (hm - S / 5) * ny; dv = off ? 0 : clamp((bl - b) * vh * ny, -2.5, 2.5); const w = 1 - smooth(0.16, 0.3, Math.abs(dh)); dh *= w; dv *= w; b_ = b; w_ = off ? 0 : w; am = Math.abs(dh); ds = off ? 0 : (-(r.n.x * vx + r.n.z * vz) / vh / ny - b) * w;
      }
      this.tb = b_; this.tw = w_; this.tdh = dh; this.tdv0 = dv; this.tam = am; this.tds = ds; this.hx = vh > 1 ? vx / vh : 0; this.hz = vh > 1 ? vz / vh : 0;
    }
    // przy dużej prędkości nachylenie pod nartami bierzemy wprost z nart (`r.n`), a nie z próbek co 3 m: spóźniona poprawka wzmacniałaby nierówności
    this.hi = smooth(TUNE.lkA, TUNE.lkB, vh); this.w += (this.tw - this.w) * 0.2; this.b = this.w > 0.02 ? this.b + (this.tb - this.b) * 0.2 : this.tb; if (this.hi > 0) this.tdv = lerp(this.tdv0, clamp((-(r.n.x * vx + r.n.z * vz) / r.n.y - this.b * vh) * r.n.y, -2.5, 2.5) * this.w, this.hi); else this.tdv = this.tdv0;
    this.ds += (this.tds - this.ds) * 0.2; this.dh += (this.tdh - this.dh) * 0.2; this.dv += (this.tdv - this.dv) * lerp(0.2, 1, this.hi); this.am += (this.tam - this.am) * (this.tam > this.am ? 0.05 : 0.006);
  }

  /** O ile biodra mają zejść niżej nad garbem (m): cała noga, a nie tylko kolano, składa się na czas. */
  dip() { return this.dh * this.hi; }

  /** Ciało trzyma się średniego nachylenia stoku, a za garbem obracają się tylko narty: o tyle ma być pochylone względem śniegu pod nartami. */
  level() { const n = this.r.n, f = this.r.f, a = this.ds * TUNE.lkP; if (!a) return 0; const x = n.x / n.y + a * this.hx, z = n.z / n.y + a * this.hz; return clamp(Math.atan2(x * f.x + f.y + z * f.z, x * n.x + n.y + z * n.z), -0.25, 0.25); }

  /** Długość nóg: ugięcie, wybicie, amortyzacja; w łuku noga zewnętrzna się prostuje, a wewnętrzna mocno zgina. */
  height(c) {
    const r = this.r, k = TUNE, ext = (c.ext = r.popT < k.popT ? 1 : 0), sl = Math.abs(Math.sin(r.phi)), pw = Math.min(1, Math.max(c.pr, r.weight.leg) * 1.6), pl = (r.pr > 0 ? k.prLn : k.prLb) - r.crouch * k.prLc; r.ext += (ext - r.ext) * 0.2; // w pressie nogi są dłuższe: przy mocno zgiętych goleń oparłaby się o but i sama cofnęła ciężar
    const L = ext ? 0.808 : lerp( lerp(lerp(k.L0 - sat((c.sp - 8) / 18) * k.Lv + sl * k.Ls, k.tkL, r.aero), k.Lc + sl * 0.12, r.crouch) - r.plow * 0.02 - (r.ly > 0 ? r.ly * k.knF * (1 - r.aero) * (1 - r.crouch) : 0), pl, pw); r.H += (Math.min(L, ext ? 0.808 : 0.785) - r.H) * (1 - Math.exp(-(ext ? 60 : 10) * DT));
  }

  /** Siła obu nóg i jej podział: przeniesienie ciężaru na jedną nartę przesuwa punkt podparcia i prostuje albo kładzie ciało. */
  push(c) {
    const r = this.r, k = TUNE, B = r.B, { e, ev, one, g0: gn, ext } = c, yT = r.tcom.y + (r.yLeg - r.hipT), Y0 = r.Y, up = lerp(k.rise, k.riseT, sat(Math.abs(r.phiRV) / 1.5)); // wysokość ciała zmienia się płynnie: z ograniczonym przyspieszeniem, więc nacisk na śnieg nie skacze
    let aY = 0; if (ext) { r.Y = yT; r.Yv += (clamp((r.Y - Y0) / DT, -3, 1.5) - r.Yv) * 0.1; } else { const v0 = r.Yv; r.Yv = clamp(v0 + clamp(k.yW * (k.yW * (yT - Y0) - 2 * v0), -k.yAd, k.yAu) * DT, -5, up); aY = (r.Yv - v0) / DT; r.Y = Y0 + r.Yv * DT; }
    if (!ext && r.gndT < 0.5 && r.Y > r.hc + k.yLg) { r.Y = r.hc + k.yLg; r.Yv = Math.min(r.Yv, Math.max(0, r.vn)); aY = 0; } // po mocnym ugięciu nogi prostują się powoli od miejsca, w którym są, zamiast wybijać ciało w górę
    const on = k.lkK * (1 - r.crouch * 0.5), vn = r.vn + this.dv * on - r.Yv * k.yFF, w = k.legW;
    const A = ext ? gn + clamp((k.popV * r.k.power * lerp(k.popV0, 1, r.popK || 0) - r.vn) * k.popG, 0, k.popA) * sat((r.kmin - 0.12) * 6) : clamp(gn + aY * k.yFA * smooth(0.25, 0.7, r.gndT) + w * w * (r.Y - k.lkY * Math.min(0.12, this.am) - r.hc - this.dh * on) - k.legZ * w * vn - k.prU * Math.max(0, r.vn - k.prUv) * Math.min(1, r.weight.leg * 2), k.nMin * gn, k.legA); let tot = (A * (1 - r.cross * k.xA) * TOTAL * 0.94) / Math.max(0.55, Math.cos(r.phi));
    // gdy dzioby minęły już próg skoczni, docisk samych piętek tylko obracałby w przód, więc nogi odpuszczają
    if (r.thr) { const [L, D] = r.ski, cp = (L.cop * L.load + D.cop * D.load) / Math.max(1, L.load + D.load); tot *= 1 - 0.85 * sat((Math.abs(cp - r.copT) - 0.16) * 6) * (1 - k.prX * Math.min(1, c.pr * 2)); }
    const wide = 0.35 / Math.max(0.3, _v.copy(B.p[12]).sub(B.p[11]).length()); let q = clamp(0.5 + clamp(r.phi, -0.7, 0.7) * k.sh0 + ((c.acc * c.le) / Math.max(4, c.gn)) * k.shF * wide * 2.86 + clamp((e * k.share + ev * k.shareD) * lerp(1, k.stS, c.str) * lerp(1, k.plSh, r.plow) * wide, -k.shM, k.shM), 0.04, 0.96); if (one > 0.3) q = lerp(q, 0, sat(one * 2 - 0.6)); else if (one < -0.3) q = lerp(q, 1, sat(-one * 2 - 0.6));
    if (c.pr && !one) q = lerp(q, 0.5, k.prS * Math.min(1, c.pr * 1.5)); r.share += (q - r.share) * 0.12; tot = Math.max(0, tot); r.legF[1] = one > 0.5 ? -1 : tot * r.share; r.legF[0] = one < -0.5 ? -1 : tot * (1 - r.share); // −1 znaczy: noga uniesiona, prowadzona położeniem
  }

  /**
   * Obie nogi pracują razem: przywodziciele i rotatory bioder trzymają rozstaw, wysunięcie i równoległość nart, a lekką nartę
   * dosuwają do śniegu. To siły wewnętrzne – zawsze parami, przeciwne – więc nie pchają ani nie podnoszą narciarza.
   */
  pair() {
    const r = this.r; if (r.limp || r.air) return; const B = r.B, k = TUNE, S = r.ski, { s, n, f } = r, T = _r.copy(r.tp[12]).sub(r.tp[11]), d = _v.copy(B.p[12]).sub(B.p[11]), w = _w.copy(B.v[12]).sub(B.v[11]), m = 3.6, F = _z.set(0, 0, 0);
    const pull = (u, want, om, max) => F.addScaledVector(u, clamp(m * om * (om * (want - d.dot(u)) - 1.8 * w.dot(u)), -max, max)); pull(s, T.x, k.pS, k.pSm); pull(f, -T.z, k.pF, k.pFm); let lite = 0;
    for (const e of [0, 1]) { const L = sat(1 - S[e].load / 120) * sat(S[1 - e].loadS / 200) * (1 - sat(r.one * 3)); if (L < 0.02) continue; lite = Math.max(lite, L); const N = clamp(m * k.pN * (k.pN * clamp(S[e].alt, 0, 0.4) + 1.8 * _x.copy(B.v[11 + e]).dot(n)), 0, k.pNm) * L; F.addScaledVector(n, e ? -N : N); }
    B.force(15, F, B.p[15]); _y.copy(d).cross(F).multiplyScalar(-0.5); B.torque(0, _y, 2); B.force(14, F.negate(), B.p[14]); // siły na stopach nie leżą na jednej linii, więc powstałą parę przejmują biodra: moment pędu ciała się nie zmienia
    // równoległość: skręt zawsze, a pochylenie dziobów tylko dla narty, której nie prowadzi już śnieg
    _q.copy(r.tq[11]).invert().multiply(r.tq[12]); _q2.copy(B.q[11]).multiply(_q); _q.copy(B.q[12]).multiply(_q2.invert()); const g = _q.w < 0 ? -2 : 2; _x.set(_q.x * g, _q.y * g, _q.z * g); _y.copy(B.o[12]).sub(B.o[11]); const I = 0.32, tq = (u, om, max) => clamp(I * om * (-om * _x.dot(u) - 1.8 * _y.dot(u)), -max, max);
    _e.copy(n).multiplyScalar(tq(n, k.pY * (1 + r.plow * k.plP), k.pYm * (1 + r.plow))).addScaledVector(s, tq(s, k.pP, k.pYm) * lite); B.torque(15, _e); B.torque(14, _e.negate());
  }

  /** Postój i sam koniec hamowania: krawędzie wbite w śnieg trzymają narty; siła nie przekracza tarcia, jakie daje nacisk. */
  anchor(c) {
    const r = this.r, B = r.B, a = Math.max(c.hold, c.br * (1 - smooth(1.4, 3.2, c.sp))); if (a <= 0.02) return; B.tag = 'śnieg';
    for (const e of [0, 1]) { _v.copy(B.v[11 + e]); _v.addScaledVector(r.n, -_v.dot(r.n)).addScaledVector(r.f, -r.f.y * 0.05).multiplyScalar(-1500).clampLength(0, r.ski[e].load * 0.7 * a); B.force(11 + e, _v); } B.tag = 'mięśnie';
  }
}
