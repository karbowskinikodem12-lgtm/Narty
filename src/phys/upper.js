// UpperBodyPhysics: prawa gałka. Skręca i pochyla tułów względem bioder, prowadzi ręce, a przy wybiciu bierze z ruchu tułowia
// moment pędu, z jakim narciarz opuści śnieg. Ciało porusza się dopiero dzięki mięśniom i reakcji śniegu.
import { clamp, lerp, sat, smooth } from '../util.js';
import { DT } from './body.js';
import { V } from './math.js';
import { TUNE } from './tune.js';

const _v = V(), _a = V(), _b = V();

export class UpperBodyPhysics {
  constructor(r) { this.r = r; this.reset(); }
  reset() { this.t = 0; }

  /** Tułów na śniegu: pozycja zjazdowa, kijki, pochylenie i skręt. Wpisuje cele do `o` (poza). */
  ground(c, o) {
    const r = this.r, k = TUNE, { sp, d, trav } = c;
    // pozycja zjazdowa: przy prędkości gałka nóg do przodu składa sylwetkę i zmniejsza opór powietrza
    const aero = sat((r.ly - 0.25) * 1.6) * smooth(8.5, 13, sp) * (1 - r.crouch) * (1 - 0.7 * smooth(0.2, 0.8, Math.abs(r.phi))); r.aero += (aero - r.aero) * 0.03;
    // odpychanie kijkami przy małej prędkości: siła, z jaką kijek wbity w śnieg pcha ciało przez ramiona
    const push = sat(r.ly) * smooth(8.5, 6, sp) * (1 - r.crouch), ph = (c.ph = Math.sin((r.pushP += DT * 5.2))); r.push += (push - r.push) * 0.05; if (r.push > 0.05 && !c.hold) { _v.copy(r.f).multiplyScalar(r.push * 300 * Math.max(0, ph + 0.35) * (1 - sp / 11)); r.B.tag = 'kijki'; r.B.force(1, _v); r.B.tag = 'mięśnie'; }
    // tułów zostaje zwrócony w kierunku jazdy, a obracają się pod nim nogi
    r.sep += (clamp(-trav - clamp(r.psiC * 0.2, -0.6, 0.6) * k.sepT * r.hock, -1.3, 1.3) * lerp(k.sepK, k.sepH, r.hock) * smooth(1.5, 4, sp) - r.sep) * k.sepF;
    // wbicie kijka: dłoń po stronie nowego skrętu idzie do przodu
    const pv = r.phiRV; for (const i of [0, 1]) { const on = c.back === 1 && Math.abs(pv) > 0.8 && Math.sign(-pv) === (i ? 1 : -1) ? sat(Math.abs(pv) * 0.4) : 0; r.plant[i] += (on - r.plant[i]) * (on > r.plant[i] ? 0.12 : 0.02); } r.bob += (clamp(r.vn * 0.06, -0.08, 0.08) - r.bob) * 0.06;
    // wybicie: narciarz zna próg skoczni, więc zamach zaczęty za wcześnie czeka, a pełny ruch tułowia przypada na ostatnią chwilę na śniegu; podczas zwykłej jazdy tułów rusza się spokojniej i mniej
    const m = r.g0.ramp, lip = m && !m.box ? smooth(k.tkA, k.tkB, (m.L - r.g0.u) / Math.max(3, sp)) : 0; r.toss = r.popT < 0.3 ? 1 : lip * k.tkW; const am = lerp(k.toG, 1, r.toss), v = lerp(k.pvG, k.pvM, r.toss);
    // prawa gałka; gdy ciężar jest już za piętkami albo przed dziobami, narciarz nie wychyla się dalej
    const bend = r.ry * am * (1 - lerp(0.5, 0.9, r.assist) * (1 - r.ext) * sat((r.th * Math.sign(r.ry) - 0.14) * 5)), base = lerp(lerp(k.pit0 + sat((sp - 8) / 18) * 0.12, k.tkP, r.aero), k.pit1, r.crouch) - r.plow * 0.12 + r.push * (0.2 - 0.25 * ph), pit = base + (bend > 0 ? bend * 0.62 : bend * 1.15) - r.ext * 0.3, pel = k.pel0 + r.crouch * 0.2 + (bend > 0 ? bend * 0.3 : bend * 0.55) - r.ext * 0.1, pw = Math.min(1, c.pr * 1.6) * (1 - r.ext); /* press: nad dziobami biodra idą do przodu i ciało się prostuje, nad piętkami narciarz siada, a tułów i ręce zostają z przodu */
    r.pitC = this.lead(r.pitC, lerp(pit, r.pr > 0 ? k.prUn : k.prUb, pw), 0.14, v); r.pelC = this.lead(r.pelC, lerp(pel, r.pr > 0 ? k.prHn : k.prHb, pw), 0.14, v); r.tw = this.lead(r.tw, -r.rx * 1.05 * lerp(k.twG, 1, r.toss), 0.13, v * 1.5);
    Object.assign(o, { pel: [r.pelC, r.tw * 0.18 + r.sep * k.sepP, r.phi * k.pelR], chest: [r.pitC, r.tw + r.sep - r.phiR * k.chY, r.phi * k.chR - c.one * 0.1], head: [(r.look = this.lead(r.look, 0.12, 0.07)), -r.lx * 0.35 * d + r.tw * 0.35, r.phiR * 0.15], hand: this.arms(r.phiR, ph, r.wob) });
  }
  /** Cel tułowia dochodzi do gałki płynnie i nie szybciej, niż potrafią go prowadzić mięśnie pleców i brzucha. */
  lead(x, to, g, v = TUNE.pvM) { const m = v * DT; return (x ?? to) + clamp((to - (x ?? to)) * g, -m, m); }
  /** Cele dłoni względem bioder: prowadzenie kijków, zamach przy wybiciu, łapanie równowagi. */
  arms(lean, ph, wb) {
    const r = this.r, c = r.crouch * (1 - r.ext), t = (this.t += DT);
    return [-1, 1].map((s, i) => {
      const inn = clamp(-s * lean, -0.8, 0.8), pl = r.plant[i], q = Math.sin(t * 1.9 + i * 0.9) * 0.5 + Math.sin(t * 3.1 + i * 2.3) * 0.5; let x = 0.42 + Math.abs(lean) * 0.06 + q * 0.012, y = 0.19 - inn * 0.1 + q * 0.014 - r.bob * 0.5, z = -0.4 - inn * 0.05;
      const to = (w, a, b, e) => { if (a !== null) x = lerp(x, a, w); if (b !== null) y = lerp(y, b, w); if (e !== null) z = lerp(z, e, w); };
      if (pl > 0.02) to(pl, 0.36, 0.24, -0.56); if (r.aero > 0.02) to(r.aero, 0.17, 0.12, -0.5); if (c > 0.02) to(c, 0.34, 0.06, -0.1); if (r.ext > 0.02) to(r.ext, 0.42, 0.62, -0.42); if (r.push > 0.03) to(r.push, null, 0.16 + 0.24 * ph, -0.18 - 0.32 * ph);
      if (r.plow > 0.03) x = lerp(x, 0.48, r.plow * 0.7); if (r.hock > 0.03) to(r.hock, 0.5, 0.32, null); if (wb > 0.03) to(wb, 0.6, 0.42 + 0.3 * Math.sin(t * 11 + i * 2.1), -0.15 + 0.2 * Math.cos(t * 9 + i)); return [x, y, z];
    });
  }
  /**
   * Wybicie: dopóki narty mają oparcie, narciarz reguluje moment pędu, z jakim opuści śnieg.
   * Pochylenie tułowia dociska dzioby albo piętki, a skręt tułowia opiera się na krawędziach.
   */
  takeoff(ld) {
    const r = this.r, w = r.toss; r.wind = 0; if (w < 0.02 || (ld < 0.05 && r.popT > 0.2)) return 0; const B = r.B, k = TUNE; B.momentum();
    // bez gałki: tyle obrotu w przód, ile zajmie dopasowanie się do stoku za skocznią
    const g = (this.g ||= {}); r.world.ground(B.com.x + B.cv.x * 1.1, B.com.z + B.cv.z * 1.1, g); _a.set(g.nx, g.ny, g.nz); const turn = Math.asin(clamp(_b.crossVectors(r.n, _a).dot(r.s), -1, 1)), ry = Math.abs(r.ry) > 0.2 ? r.ry : 0, rx = Math.abs(r.rx) > 0.2 ? r.rx : 0;
    const zam = 1 - k.snap * (1 - r.snap) * 0.6, leg = 1 + k.legY * clamp(r.lx * Math.sign(rx), -1, 1), N = Math.max(200, r.load), eP = -ry * k.LP * w * zam * r.trick + (ry ? 0 : turn * 9) - B.L.dot(r.s), eY = -rx * k.LY * w * zam * leg * r.trick - B.L.dot(r.n), eR = -B.L.dot(r.f); r.copT = clamp(r.hc * Math.tan(clamp(r.th, -0.9, 0.9)) + (eP * k.thK) / N, -0.6, 0.6);
    // mięśnie tułowia i bioder odpychają się od nart (akcja i reakcja), a moment pędu daje dopiero śnieg: nacisk bliżej dziobów albo piętek i boczne oparcie krawędzi
    const cap = Math.min(N, 3200) * ld, my = cap * k.thY; r.wind = Math.abs(rx) * w; // do śruby narciarz odpycha się od wewnętrznych krawędzi obu nart (edges.each)
    // im szybciej mięsień się skraca, tym mniejszą ma siłę, więc tułów nie rozpędza się bez końca
    const hill = (x, ax) => x * (1 - smooth(k.fv0, k.fv1, B.o[1].dot(ax) * Math.sign(x)));
    _v.copy(r.n).multiplyScalar(hill(clamp(eY * k.thG * 1.5, -my, my), r.n)).addScaledVector(r.s, hill(clamp(eP * k.thG, -cap * k.thP, cap * k.thP), r.s)).addScaledVector(r.f, rx || ry ? clamp(eR * 6, -cap * 0.04, cap * 0.04) : 0); B.torque(1, _v, 0.45); B.torque(0, _v, 0.55); B.torque(14, _v, -0.5); B.torque(15, _v, -0.5); return 1;
  }
}
