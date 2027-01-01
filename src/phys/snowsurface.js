// SnowSurfacePhysics: jaki jest śnieg pod danym punktem narty. Twardość, tłumienie i tarcie zależą od rodzaju śniegu
// i od tego, jak narta stoi: płasko, na krawędzi czy bokiem do kierunku ruchu.
import { lerp, sat, smooth } from '../util.js';

/** Stałe śniegu. ic: lód, ru: rozjeżdżony, pw: puch. */
export const SNOW = {
  k: 9500, kPow: 250, hd: 0.035, hMax: 5, hc: 1.6, c: 95, cPow: 60, nMax: 9000, // sprężystość (N/m na krawędź), utwardzanie z głębokością, tłumienie
  mu0: 0.1, dl: 0.13, muMax: 2.4, back: 0.35, low: 0.7, at: 0.35, // tarcie boczne: płaska narta, zapas ponad kąt krawędzi, granica wytrzymałości śniegu, krawędź odwrotna; w ruchu: część oporu od razu, reszta przy kącie `at` (rad)
  ks: 9000, cs: 70, relax: 0.9, // sztywność rowka w bok, tłumienie, droga, na której rowek się odnawia
  icP: 0.42, icG: 0.45, icS: 0.15, ruP: 0.1, ruG: 0.45, // o ile lód i rozjeżdżony śnieg zmieniają przyczepność i poślizg
};

/** Własności śniegu w punkcie podłoża `g`; wynik trafia do `o`, żeby nie tworzyć obiektów w każdym kroku. */
export function snowAt(g, box, sp, o) {
  o.ic = g.ic || 0; o.ru = g.ru || 0; o.hard = box ? 1 : 1 - 0.82 * (g.pw || 0); o.pow = 1 - o.hard; o.box = box;
  o.k = (o.hard > 0.98 ? SNOW.k : lerp(SNOW.kPow, SNOW.k, o.hard ** 3)) * (1 + o.pow * Math.min(3, (sp * sp) / 160)); // puch unosi mocniej przy większej prędkości
  o.c = o.hard > 0.5 ? SNOW.c : SNOW.cPow; return o;
}
/** Nacisk śniegu na krawędź zagłębioną na `d`, gdy zbliża się z prędkością −vn. Zapisuje siłę, sztywność i tłumienie. */
export function pressure(s, d, vn, o) {
  if (d <= 0) { o.N = o.kn = o.cn = 0; return o; } d = Math.min(d, 0.3); const u = Math.min(d / SNOW.hd, SNOW.hMax) * s.hard;
  o.cn = s.c * sat(d * 60) * (1 + SNOW.hc * u * 0.5); o.kn = s.k * (1 + 2 * u); o.N = Math.max(0, s.k * d * (1 + u) - o.cn * vn); return o;
}
/**
 * Największa siła boczna w stosunku do nacisku. Narta trzyma, dopóki wypadkowa siła celuje w jej spód, czyli mniej więcej do kąta,
 * pod jakim stoi na krawędzi; przy większym pochyleniu siły wyskakuje z rowka. `hold`: czy ślizga się w stronę, w którą opiera ją śnieg.
 */
export function grip(s, edge, hold, k) {
  if (s.box) { s.peak = 0.05; return s; } const t = Math.tan(Math.min(edge + SNOW.dl * (1 - 0.6 * s.ic) * smooth(0.01, 0.08, edge), 1.25)), full = Math.min(SNOW.muMax, SNOW.mu0 + (hold ? t : t * SNOW.back));
  s.peak = full * k.grip * (1 - SNOW.icP * s.ic) * (1 - SNOW.ruP * s.ru) + 0.3 * s.pow; return s;
}
/** Opór boczny w ruchu: rośnie z kątem natarcia `a` (rad), bo narta ustawiona bardziej w poprzek orze więcej śniegu. Lodu nie da się orać: krawędź tylko po nim drapie. */
export const plough = (s, a) => s.peak * (SNOW.low + (1 - SNOW.low - SNOW.icS * s.ic) * smooth(0, SNOW.at, a));
/** Opór wzdłuż narty: tarcie ślizgu i rozgarnianie puchu. */
export const glide = (s, k) => (s.box ? 0.045 : k.glide * (1 - SNOW.icG * s.ic) * (1 + SNOW.ruG * s.ru));
/** Odwrotność prawa tarcia: przy jakim kącie krawędzi ześlizgująca się narta (kąt natarcia `a`) daje siłę boczną `q` nacisku. */
export const holding = (q, a) => Math.atan(Math.max(0, q / (SNOW.low + (1 - SNOW.low) * smooth(0, SNOW.at, a)) - SNOW.mu0)) - SNOW.dl;
