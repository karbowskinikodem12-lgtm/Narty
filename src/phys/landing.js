// LandingController: oderwanie i dotknięcie śniegu. Każda narta jest sprawdzana osobno, a ocena lądowania bierze się z liczb: prędkości w dół,
// ustawienia nart i ciała, obrotu i obciążenia nóg. Nic nie jest tu poprawiane ani przestawiane: uderzenie przyjmują śnieg, narty i nogi.
import { clamp, lerp, smooth } from '../util.js';
import { DT, G } from './body.js';
import { V, Q, PI, frame } from './math.js';
import { TUNE } from './tune.js';

const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _g = V(), _r = V(), _x = V(), _y = V(), _v = V(), _q = Q(), _q2 = Q();

export class LandingController {
  constructor(r) { this.r = r; this.next = { time: 9, h: 0, n: V().set(0, 1, 0) }; this.g = {}; this.reset(); }
  reset() { this.next.time = 9; this.k = 0; this.last = null; this.live = null; this.down = [0, 0]; }

  /** Czy narciarz jedzie, czy leci. Zdarzenia `off` i `on` trafiają do gry. */
  contact() {
    const r = this.r, [A, D] = r.ski, lo = A.load + D.load, up = r.popT > 0.08 && r.popT < 0.6 && r.vn > 0.35, touch = (r.touch = lo > (up ? 400 : 40)); // po wybiciu ciało już leci: muśnięcie śniegu piętką nie jest lądowaniem
    r.noT = touch ? 0 : r.noT + DT; r.gndT = touch ? r.gndT + DT : 0; const was = r.air;
    if (!r.air && r.noT > (Math.min(A.alt, D.alt) > 0.4 ? 0.008 : up ? 0.012 : r.hipS > r.reachY ? 0.045 : TUNE.noT)) r.air = true; else if (r.air && !up && (touch || (A.alt + D.alt < 0.06 && r.airT > 0.1 && r.vn < 0))) r.air = false; if (r.air) r.airT += DT; else if (!was) r.airT = 0;
    r.event = was !== r.air ? (r.air ? 'off' : 'on') : null; if (r.event) r.air3.set = false; if (r.event === 'on') { r.lastAir = r.airT; r.noT = 0; this.touchdown(); } this.follow(); return touch;
  }

  /** Stan w chwili dotknięcia: to z niego wynika, czy da się ustać. */
  touchdown() {
    const r = this.r, B = r.B, n = _a.set(r.g0.nx, r.g0.ny, r.g0.nz), A = r.air3, ski = r.ski.map((S) => { _v.set(0, 0, -1).applyQuaternion(B.q[S.i]); return { t: S.load > 0 ? 0 : null, pitch: Math.asin(clamp(_v.dot(n), -1, 1)), edge: Math.asin(clamp(_x.set(1, 0, 0).applyQuaternion(B.q[S.i]).dot(n), -1, 1)), peak: 0 }; });
    this.live = { t: 0, air: r.lastAir, vn: Math.max(0, -B.cv.dot(n)), vt: r.sp, tilt: Math.acos(clamp(A.u.dot(n), -1, 1)), gap: Math.abs(_b.copy(B.p[12]).sub(B.p[11]).dot(n)), spin: B.L.length() / Math.max(1, A.I), fore: r.th, side: r.phi, ski, squat: r.hc, peak: 0, legs: [0, 0] };
  }
  /** Przez pierwsze pół sekundy zapisuje, kiedy siadła druga narta, jak głęboko ugięły się nogi i z jaką siłą. */
  follow() {
    const L = this.live, r = this.r; if (!L) return; L.t += DT; r.ski.forEach((S, i) => { if (S.load > 40) L.ski[i].t ??= L.t; L.ski[i].peak = Math.max(L.ski[i].peak, S.load); L.legs[i] = Math.max(L.legs[i], r.legF[i]); }); L.squat = Math.min(L.squat, r.hc); L.peak = Math.max(L.peak, r.load);
    if (L.t > 0.5 || r.air) { L.one = L.ski.some((s) => s.t === null || s.t > 0.12); this.last = L; this.live = null; }
  }

  /** Prognoza lotu: czas do kontaktu i normalna zbocza w tym miejscu. */
  forecast() {
    const r = this.r, o = this.next, g = this.g; if ((this.k = (this.k || 0) + 1) % 8 && o.time < 9) { o.time -= DT; return o; } const p = r.B.com, v = r.B.cv; let t = 0;
    for (t = 0; t < 3; t += 0.06) { const y = p.y + v.y * t - 0.5 * G * t * t - 0.85; r.world.ground(p.x + v.x * t, p.z + v.z * t, g); if (t === 0) o.h = y - g.h; if (y <= g.h) break; } o.time = t; o.n.set(g.nx, g.ny, g.nz); return o;
  }

  /**
   * Przewiduje, dokąd ciało dokręci się samo, gdy zacznie się otwierać, i wybiera najbliższe temu ustawienie do lądowania (także tyłem).
   * Korzysta z tego tylko asysta. Obrót rozkłada na cały pozostały lot, więc narciarz płynie w powietrzu, a nie zatrzymuje się w miejscu.
   */
  plan(h) {
    const r = this.r, k = TUNE, A = r.air3, B = r.B, T = Math.max(0.1, h.time - 0.1), n = _a.copy(h.n); n.y += 0.12; n.normalize(); _b.copy(B.cv); _b.y -= G * h.time; _b.addScaledVector(n, -_b.dot(n)); if (_b.lengthSq() < 1) _b.copy(A.f).addScaledVector(n, -A.f.dot(n)); _b.normalize().applyAxisAngle(n, r.steerY); // skręcone narty (shifty) same wrócą, więc nie trzeba odwracać całego ciała
    const wl = A.w.length(), yaw = Math.abs(A.w.dot(A.u)) / Math.max(0.01, wl), tb = Math.min(T, (A.I * wl) / (2 * lerp(k.fbP, k.fbY, yaw))), lo = (A.I * wl * wl) / (2 * lerp(k.flP, k.flX, smooth(1, 0.6, h.time))) * 0.75; // krócej już się nie zatrzyma, nawet hamując całym ciałem
    const vo = (A.I * wl) / Math.max(A.I, lerp(17, 5.5, yaw)); _c.copy(A.w).multiplyScalar(Math.min(T, tb + lerp(k.flF, 0.08, yaw) * T)); /* rozpoczęte salto płynie dalej, śrubę łatwiej zatrzymać */ let best = 1e9; const wx = wl > 0.4 ? 1 / wl : 0, did = r.did.p || r.did.y;
    for (const sg of [1, -1]) {
      _d.copy(_b).multiplyScalar(sg); _x.crossVectors(_d, n); frame(_q, _x, n, _d).multiply(_q2.copy(A.q).invert()); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); const sn = Math.hypot(_q.x, _q.y, _q.z), ang = 2 * Math.atan2(sn, _q.w); if (sn < 1e-5) _y.copy(A.s); else _y.set(_q.x, _q.y, _q.z).divideScalar(sn);
      // dodatkowy pełny obrót idzie zawsze wokół osi, wokół której ciało już się kręci: oś małej poprawki jest przypadkowa i dałaby przewrót na bok
      if (wx) { _r.copy(A.w).multiplyScalar(wx).addScaledVector(A.f, -0.7 * wx * A.w.dot(A.f)); const g = smooth(0.4, 2.6, ang); _r.multiplyScalar(1 - g).addScaledVector(_y, (_y.dot(A.w) < 0 ? -1 : 1) * g).normalize(); }
      for (let m = 0; m < 4; m++) {
        if (m > 1 && !wx) break; _e.copy(_y).multiplyScalar(m & 1 ? ang - 2 * PI : ang); if (m > 1) _e.addScaledVector(_r, 2 * PI); const a = _e.length(), al = a > 1e-6 ? (_e.dot(A.w) * wx) / a : 1;
        const c = _e.distanceTo(_c) + (did && wx ? a * Math.sqrt(Math.max(0, 1 - al * al)) * 0.8 : 0) /* bez przewrotów w poprzek obecnego obrotu */ + (sg < 0 ? 0.25 : 0) + a * (did ? 0.04 : 2) + (did ? Math.max(0, -al * Math.min(1, wl * 2)) * Math.min(1.4, wl * 0.6) : 0) /* zawracanie rozpędzonego obrotu wygląda nienaturalnie */
          + (A.set ? Math.min(1.2, _e.distanceTo(A.goal)) : 0) /* raz wybranego celu trzyma się do końca */ + (did ? k.rU * Math.max(0, lo - a * al - 0.35) : 0) + k.rP * Math.max(0, a / Math.max(0.15, T) / (vo * k.rR + 1.3) - 1) /* tego otwarte ciało nie zdąży już dokręcić */;
        if (c < best) { best = c; A.want.copy(_e).divideScalar(Math.max(0.12, T * 0.6)); _g.copy(_e); A.left = a; }
      }
    }
    A.goal.copy(_g); A.set = true;
  }
}
