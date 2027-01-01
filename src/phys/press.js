// PressController: pressy, buttery i manuale. Prawa gałka przytrzymana w przód albo w tył przenosi środek masy nad dzioby lub piętki,
// a wychylona przy tym w bok obraca narciarza na ugiętych nartach. Tu powstaje tylko zamiar: jak daleko wychylić ciało i jak szybko się obracać.
// Czy drugi koniec nart się uniesie i jak mocno się wygną, wynika z nacisku śniegu i sprężystości belki (ski.js), więc każde narty robią to inaczej.
import { clamp, lerp, sat, smooth, wrapPi } from '../util.js';
import { DT } from './body.js';
import { V } from './math.js';
import { TUNE } from './tune.js';

const _v = V();

export class PressController {
  constructor(r) { this.r = r; this.g = {}; this.reset(); }
  reset() { this.k = 0; this.near = 0; this.free = 1; this.old = 0; this.pitch = 0; this.live = this.trim = 0; this.rate = this.leg = 0; }

  /** Zamiar: `r.pr` od −1 (piętki) do 1 (dzioby), `r.prT` docelowe pochylenie środka masy, `r.but` udział obrotu i `r.butW` jego tempo. */
  intent(c) {
    const r = this.r, k = TUNE, W = r.world, m = Math.hypot(r.rx, r.ry), a = m > 0.05 ? m * smooth(0.3, 0.55, Math.abs(r.ry) / m) : 0; // gałka jest okrągła: po skosie liczy się całe jej wychylenie, więc butter jest tak samo głęboki jak press
    // skocznia pod nartami albo tuż przed nimi: ten sam ruch gałki to zamach do salta, więc ciężar zostaje nad butami. Boks i poręcz nie przeszkadzają
    if (this.k++ % 6 === 0) { let on = 0; if (r.g0.ramp && !r.g0.ramp.box && !r.g0.ramp.mound) on = 1; else if (c.sp > 4) { const p = r.B.com, v = r.B.cv; for (const t of [0.3, 0.65]) { const m = W.ground(p.x + v.x * t, p.z + v.z * t, this.g).ramp; if (m && !m.box && !m.mound) on = 1; } } this.near = on; }
    this.free += ((this.near ? 0 : 1) - this.free) * 0.03;
    if (r.gndT > 0.1) this.live = 1; else if (r.noT > 0.14 || r.air) this.live = 0; /* zacząć można tylko z oparciem na śniegu, ale chwilowe odciążenie nie przerywa pressu */
    const ok = this.live && r.popT > k.popT + 0.1 && !c.hold ? 1 : 0, want = ok * smooth(k.pr0, k.pr1, a) * Math.sign(r.ry) * lerp(k.prL, 1, r.crouch) * this.free * (1 - r.hock) * (1 - r.plow) * smooth(0.8, 2.5, c.sp) * (1 - smooth(0.1, 0.35, -(r.th - (c.dec || 0)) * Math.sign(r.ry))) ; // przejście z piętek na dzioby: najpierw ciało wraca nad buty, dopiero potem idzie dalej, inaczej zamach oderwałby je od śniegu
    const w = want * r.pr < 0 || Math.abs(want) < Math.abs(r.pr) ? k.prV1 : lerp(k.prV0, k.prV2, c.own); r.prV += (w * w * (want - r.pr) - 2 * w * r.prV) * DT; r.pr = clamp(r.pr + r.prV * DT, -1, 1); if (Math.abs(r.pr) < 0.002 && !want) r.pr = r.prV = 0; // ciężar przenosi się łagodnie: ciało ma bezwładność, więc szarpnięcie tylko by je podrzuciło
    const p = (c.pr = Math.abs(r.pr)), sg = Math.sign(r.pr), deep = smooth(0.4, 1, p), own = c.own * c.own, lean = lerp(lerp(sg > 0 ? k.prN0 : k.prB0, sg > 0 ? k.prN : k.prB, deep), lerp(sg > 0 ? k.prN2 : k.prB2, sg > 0 ? k.prN3 : k.prB3, deep), own) * smooth(0, 0.55, p); // bez asysty nic nie podtrzyma ciała za końcem nart, więc ciężar idzie tylko tam, skąd da się wrócić
    // narciarz czuje w butach, jak wysoko uniósł się drugi koniec nart, i przenosi ciężar odrobinę dalej albo bliżej; miękkie narty same dają się unieść wyżej
    const up = (1 - own) * smooth(0.35, 0.6, p) * lerp(k.prA0, k.prA1, deep) * lerp(1, clamp(1 / (sg > 0 ? r.k.flexF : r.k.flexR), 0.6, 1.4), 0.5); this.trim = p < 0.3 ? this.trim * 0.98 : clamp(this.trim + (up + this.pitch * sg) * k.prI * DT * (1 - smooth(0.06, 0.16, Math.abs(r.th - r.prT))), -0.25, k.prIm * (1 - own) + 0.01); r.prT = sg * (lean + this.trim * smooth(0.2, 0.5, p));
    this.leg = c.pr > this.leg ? c.pr : Math.max(c.pr, this.leg - DT * (ok && a > k.pr0 ? k.prHo : 20)); // między dziobami a piętkami nogi nie składają się i nie prostują od nowa, bo takie prostowanie byłoby wybiciem
    // obrót w butterze: im mocniej dociśnięty koniec nart, tym lżejszy drugi i tym swobodniej narty się obracają
    const on = smooth(0.3, 0.7, p) * smooth(0.25, 0.6, Math.abs(r.rx)); r.but += (on - r.but) * (on > r.but ? 0.05 : k.buE); r.butW = -r.rx * k.buW;
  }

  /** Narty podczas obrotu: nogi prowadzą je za tułowiem, a po puszczeniu gałki dokręcają do najbliższego kierunku jazdy: przodem albo tyłem. */
  turn(c) {
    const r = this.r, k = TUNE, p = c.pr,  tau = Math.atan2(r.vs, r.vf); // o ile narty są skręcone w lewo względem toru jazdy
    const half = Math.abs(tau) > Math.PI / 2 ? wrapPi(tau - Math.PI) : tau, home = clamp(-half * k.buH - r.psiV * k.buD * p, -k.buW, k.buW) * smooth(1.5, 4, c.sp);
    const w = lerp(home, r.butW, r.but); r.psiC = lerp(r.psiC, w, Math.max(smooth(0.1, 0.5, p), r.but)); c.psiW = w;
  }

  /** Zamach do obrotu: mięśnie tułowia i bioder odpychają się od nart (akcja i reakcja), a moment pędu całemu ciału daje dopiero tarcie śniegu pod nartami. */
  swing(c) {
    const r = this.r, k = TUNE, b = r.but * Math.min(1, c.pr * 2); if (b < 0.02 || r.load < 80) return; const B = r.B, I = B.momentum(r.n), m = Math.min(r.load, 1400) * k.buT * b, T = clamp((I * r.butW - B.L.dot(r.n)) * k.buG, -m, m); B.tag = 'mięśnie';
    _v.copy(r.n).multiplyScalar(T); B.torque(1, _v, 0.45); B.torque(0, _v, 0.55); B.torque(14, _v, -0.5); B.torque(15, _v, -0.5);
  }

  /** Pochylenie nart względem śniegu (rad, + dzioby w górę): do pozy nóg i do opisu triku. */
  measure() { const r = this.r; _v.set(0, 0, -1).applyQuaternion(r.B.q[11]); let s = Math.asin(clamp(_v.dot(r.n), -1, 1)); _v.set(0, 0, -1).applyQuaternion(r.B.q[12]); s = (s + Math.asin(clamp(_v.dot(r.n), -1, 1))) * 0.5; const q = this.pitch; this.pitch += (s - q) * 0.2; this.rate += ((this.pitch - q) / DT - this.rate) * 0.3; }

  /**
   * Nacisk w pressie: środek nacisku leży pod środkiem masy, a wychodzi przed niego albo za niego, gdy ciało ma zmienić pochylenie.
   * To zwykłe stanie na palcach albo na piętach, tylko że dźwignią jest cała narta.
   */
  cop(c, base) { const r = this.r, k = TUNE, p = Math.min(1, Math.abs(r.pr) * 2.2), h = r.hh; if (p < 0.01) return base; const e = r.th - c.dec - r.prT, x = h * (Math.sin(clamp(r.th - c.dec, -1.2, 1.2)) + k.prP * e + k.prD * r.thV); return lerp(base, clamp(x, k.prCb, k.prCf) * (1 - smooth(0.35, 0.65, -this.pitch * Math.sign(x))), p); } // narta uniesiona już bardzo wysoko: kostka odpuszcza, zanim narciarz przeleci przez jej koniec
}
