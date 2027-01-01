// Sędzia pressów, manuali i butterów. Niczym nie steruje: patrzy na fizykę (ugięcie i nacisk nart, obrót względem toru jazdy, równowagę)
// i dopiero z tego nazywa oraz punktuje to, co narciarz naprawdę zrobił. Uniesienie drugiego końca nart musi być prawdziwe, samo wychylenie gałki nie wystarcza.
import { clamp, sat, wrapPi } from './util.js';
import { DT } from './phys/body.js';

const PI = Math.PI;
/** Punkty: za sam element, za sekundę trzymania i za obrót (indeks to liczba połówek obrotu). */
export const BUTTER_PTS = { manual: [50, 90], press: [90, 150], butter: [160, 130], turn: [0, 320, 640, 980, 1350, 1750], link: 90, pop: 110, to: 180, box: 1.4 };
/** Od jakiego obrotu zalicza się kolejna połówka: trochę przed pełnymi 180°, bo narty same dokręcają się do kierunku jazdy. */
const halves = (rot) => Math.floor((Math.abs(rot) + PI / 6) / PI);

export class PressJudge {
  constructor(p) { this.p = p; this.reset(); }
  reset() { this.e = null; this.was = null; this.up = 0; this.since = 9; this.liveT = 0; }
  get on() { return !!this.e; }

  /** Czy drugi koniec obu nart nie niesie ciężaru: piętki przy pressie na dziobach, dzioby przy pressie na piętkach. */
  free(side) { let far = 0, all = 0; for (const S of this.p.rider.ski) { far += side > 0 ? S.FN[5] + S.FN[6] : S.FN[0] + S.FN[1]; all += S.load; } return all > 60 && far < all * 0.06; }

  step(h = DT) {
    const R = this.p.rider, pr = R.pr, side = Math.sign(pr); this.since += h; let e = this.e;
    if (e && (R.air || side !== e.side || Math.abs(pr) < 0.2)) { this.close(R.air); e = null; } if (R.air || Math.abs(pr) < 0.3) { this.up = 0; return; }
    const free = this.free(side), tau = Math.atan2(R.vs, R.vf);
    if (!e) { this.up = free ? this.up + h : 0; if (this.up < 0.1) return; e = this.e = { side, t: this.up, all: this.up, deep: 0, bend: 0, rot: 0, tau, wob: 0, off: 0, sw: R.dir < 0, box: 0, link: !!this.was && !this.was.air && this.since < 1 && this.was.side !== side }; /* przejście z jednego końca nart na drugi bez przerwy w jeździe */ }
    e.all += h; if (free) { e.t += h; e.off = 0; } else if ((e.off += h) > 0.35 && !R.but) return this.close(false); /* drugi koniec nart wrócił na śnieg */
    if (R.sp > 1.5) e.rot += wrapPi(tau - e.tau); e.tau = tau; e.deep = Math.max(e.deep, Math.abs(pr)); e.bend = Math.max(e.bend, (e.side > 0 ? R.ski[0].front + R.ski[1].front : R.ski[0].rear + R.ski[1].rear) / 2);
    e.wob += h * (sat((Math.abs(R.phi) - 0.14) * 4) + sat((Math.abs(R.thV) - 0.5) * 0.8) * 0.5); if (R.ski[0].box || R.ski[1].box) e.box += h;
    if ((this.liveT += h) > 0.05) { this.liveT = 0; const T = this.rate(e); if (e.t > T.min) this.p.cb.trickLive?.({ title: T.title, pts: T.pts, n: 1 }); }
  }

  /** Nazwa i punkty elementu: rodzaj, czas trzymania, obrót i płynność (bez podpierania się drugim końcem nart i bez chwiania). */
  rate(e) {
    const P = BUTTER_PTS, n = Math.min(halves(e.rot), P.turn.length - 1), spin = Math.abs(e.rot) > PI / 3, kind = spin ? 'butter' : e.deep > 0.72 ? 'press' : 'manual', nose = e.side > 0;
    const flow = clamp(1 - (1 - e.t / e.all) * 1.6 - (e.wob / e.all) * 1.1, 0, 1), name = spin ? `${nose ? 'Nose' : 'Tail'} Butter${n ? ` ${n * 180}` : ''}` : kind === 'press' ? `${nose ? 'Nose' : 'Tail'} Press` : nose ? 'Nose Manual' : 'Manual', box = e.box > e.all * 0.5;
    return { title: `${e.sw ? 'Switch ' : ''}${box ? 'Box ' : ''}${name}`, kind, nose, turn: spin ? n * 180 : 0, flow, min: spin || kind === 'press' ? 0.35 : 0.6, pts: (P[kind][0] + P[kind][1] * Math.min(e.t, 4) + (spin ? P.turn[n] : 0)) * (0.7 + 0.55 * flow) * (box ? P.box : 1) * (e.sw ? 1.15 : 1) };
  }

  /** Koniec elementu. `air`: narciarz wybił się prosto z ugiętych nart, więc następny skok zaczyna się z buttera. */
  close(air) {
    const e = this.e; this.e = null; this.up = 0; if (!e) return; const T = this.rate(e), link = e.link; this.was = null; if (e.t < T.min) { this.p.cb.trickLive?.(null); return; }
    this.was = { side: e.side, title: T.title, kind: T.kind, air }; this.since = 0;
    this.p.award(T.title, T.pts + (link ? BUTTER_PTS.link : 0), { key: T.title, n: 1, real: true, deg: 0, flips: 0, back: 0, front: 0, grabs: [], press: T.kind, nose: T.nose, turn: T.turn, held: e.t, flow: T.flow, bend: e.bend, link });
  }
  /** Z czego narciarz się wybił: element zakończony tuż przed oderwaniem od śniegu. */
  launch() { if (this.e) this.close(true); return this.was && this.since < 0.35 ? this.was : null; }
}
