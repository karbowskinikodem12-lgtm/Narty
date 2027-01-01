// SkiEdgeController: pod jakim kątem postawić narty. Z potrzebnej siły bocznej liczy kąt krawędzi, przy którym śnieg ją da,
// a promień łuku wychodzi z geometrii narty (taliowanie, ugięcie) i tego kąta. Kąt realizują kostki i kolana (JointController.foot).
import { clamp, lerp, smooth } from '../util.js';
import { DT } from './body.js';
import { RADIUS } from './skigeo.js';
import { holding } from './snowsurface.js';
import { V } from './math.js';
import { TUNE } from './tune.js';

const _v = V(), _w = V(), _x = V();

export class SkiEdgeController {
  constructor(r) { this.r = r; }
  solve(c) {
    const r = this.r, k = TUNE, { sp, d, gn, gl, e, ev, le, acc, trav } = c, cp = Math.max(0.35, Math.cos(r.phi));
    // siła odśrodkowa ma podtrzymywać pochylone ciało, a jej nadmiar albo brak prostuje je lub kładzie
    const aC = gl + (gn * Math.sin(r.phi) - le * (acc * k.eFF + clamp(k.edgeP * e + k.edgeD * ev, -k.edgeC, k.edgeC))) / cp, top = gn * Math.tan(Math.min(1.25, Math.abs(r.phi) + k.ang + 0.1)), aE = (c.aE = gl + clamp(aC - gl, -top, top) + c.lead), aF = (c.aF = aE - gl); r.aLat = aE;
    // narta już się ześlizguje: siła wynika wprost z prawa tarcia śniegu, więc kąt krawędzi to jego odwrotność
    // narta trzyma, dopóki siła celuje w jej spód (`hold`), a łuk wycina wtedy, gdy kąt pasuje do promienia: cos(kąta) = R / R narty
    const slow = 1 - smooth(2.5, 6, sp), need = Math.atan(Math.abs(aF) / gn), beta = trav * d * Math.sign(aF), skid = smooth(k.kd0, k.kd1, beta), hold = Math.max(0, lerp(need - k.eD, holding(Math.abs(aF) / gn / r.k.grip, beta) + k.kdA, skid)), rho = (sp * sp) / ((RADIUS / r.k.carve) * Math.max(0.5, Math.abs(aE))), geo = rho < 1 ? Math.acos(rho) : 0;
    let edge = Math.sign(aF) * clamp(Math.max(hold, Math.min(geo, hold + k.eG), k.eF * Math.min(1, need / 0.1)) /* mała korekta równowagi: lekko postawiona krawędź, bo płaska narta prawie nie daje siły w bok */, 0, 1.2) * smooth(0, 0.06, need) * (1 - slow * k.eS); if (aF * r.phiR < 0 && r.phiR * c.want > 0) edge *= 1 - smooth(k.fl0, k.fl1, Math.abs(c.want)) * smooth(k.fl3, k.fl2, -r.phi * Math.sign(r.phiR)); /* ale nie wtedy, gdy ciało przewraca się w drugą stronę: narty muszą pod nie wjechać */ // początek skrętu: płaskie narty, bo postawione na złej krawędzi pojechałyby w przeciwną stronę
    const ahead = (c.ahead = -trav * Math.sign(r.lx)); edge *= 1 - k.pvE * r.low * (1 - r.hock) * (1 - smooth(lerp(k.pvA, k.pvAo, c.own), lerp(k.pvB, k.pvBo, c.own), ahead)); /* najpierw płaska narta obraca się lekko, potem krawędź łapie śnieg i zabiera ciało w nowym kierunku */ edge *= 1 - lerp(k.xFa, k.xF, c.own) * r.cross * (r.phiR * r.phiRV < 0 ? 1 : 0);
    const m = k.hkE * r.hock * (1 - smooth(0.6, 1.1, Math.abs(trav))); if (m > 0.005 && edge * r.hockS * d < m) edge = r.hockS * d * m; r.edgeC += (edge - r.edgeC) * k.edgeF; const out = lerp(k.ang, k.pwN, r.plow) + r.hock * k.hkN, flat = Math.max(out, lerp(k.angF, k.pwN, r.plow)); this.each(c, clamp(r.edgeC, r.phi - (r.phi > 0 ? flat : out), r.phi + (r.phi > 0 ? out : flat))); // kostki i kolana kładą nartę bardziej płasko niż ciało, a na większą krawędź tylko trochę
  }
  /** Osobny kąt dla każdej narty: w skręcie oba podobne, w pługu przeciwne. */
  each(c, ed) {
    const r = this.r, B = r.B, k = TUNE, { d, sp } = c, pw = r.plow * lerp(k.plEa, k.plE, c.own), tw = r.wind * k.thE;
    // pług: narty najpierw rozchylają się płasko, a krawędzie dostają dopiero, gdy już się zsuwają; inaczej pojechałyby po szynie do środka
    _v.set(0, 0, -d).applyQuaternion(B.q[11]).sub(_x.set(0, 0, -d).applyQuaternion(B.q[12])); const open = smooth(k.pl0 * r.plow, k.pl1 * r.plow + 0.01, _v.dot(_w.crossVectors(r.t, r.n)) * 0.5 * d); r.open += (open - r.open) * 0.06;
    // skręt w pługu: pracuje narta zewnętrzna, a wewnętrzna się kładzie; bez gałki narciarz pilnuje kierunku, bo sam pług jest chwiejny
    const er = -r.lx * k.plA * d - r.aM - clamp(c.trav, -0.6, 0.6) * k.plX; r.plI = r.plow > 0.05 ? clamp(r.plI + er * DT * k.plK, -0.9, 0.9) : 0; r.plU = clamp(er * k.plG + r.plI, -1, 1);
    for (const q of [0, 1]) { const side = (q ? 1 : -1) * r.plU, own = smooth(0, 0.03 + k.pl0 * r.plow, (q ? -1 : 1) * d * _v.set(0, 0, -d).applyQuaternion(B.q[11 + q]).dot(_w)); /* narta skręcona w stronę jazdy złapałaby zewnętrzną krawędź */ r.want[q] = ed + (q ? pw : -pw) * (1 + (side > 0 ? 0.35 : 0.85) * side) * lerp(k.plM, 1, sp > k.plS ? open * own : 1) + (q ? tw : -tw); } if (c.pr > 0.01) { const m = lerp(1, lerp(k.prE, 1, c.own * c.own), Math.min(1, c.pr * 1.5)); r.want[0] *= m; r.want[1] *= m; } // w pressie narty leżą płasko: dociśnięty sam dziób na krawędzi od razu skręciłby całego narciarza
  }
}
