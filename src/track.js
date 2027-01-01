// Tor zawodów poprowadzony trasą albo linią freeride otwartego świata. Ma te same metody co tory pojedynczych tras (at, half, yaw, slope, dx),
// więc rywale, bramki i łuki nie wiedzą, na którym świecie stoją. Położenie gracza na torze to rzut na oś: `d` wzdłuż, `o` w prawo.
import { clamp } from './util.js';
import { STEP } from './relief.js';

/** Zapas za metą, na którym rywale i gracz hamują, oraz długość slalomu. */
const RUNOUT = 110, SLALOM = 1500;
export const trackLen = (way, from, mode, to = 1e9) => Math.round(Math.min(way.len - RUNOUT, to, mode === 'slalom' ? from + SLALOM : 1e9) - from);

export class Track {
  constructor(way, def, mode, from) {
    Object.assign(this, { way, def, mode, from, wild: way.wild, len: trackLen(way, from, mode, def.to) }); this.routes = [this]; this.slack = way.wild ? 8 : 14;
    const A = (this.A = new Float32Array(way.n)); let p = way.yaw(0); for (let i = 0; i < way.n; i++) { const y = way.yaw(i * STEP); p += Math.atan2(Math.sin(y - p), Math.cos(y - p)); A[i] = p; } // kurs bez skoku o pełny obrót
    const n = clamp(Math.round(this.len / 450), 3, 9) - 1; this.cps = Array.from({ length: n }, (_, i) => Math.round((this.len * (i + 1)) / (n + 1))); this.reset();
  }
  reset() { this.d = 1; this.o = 0; this.i = Math.floor(this.from / STEP); }
  at(d, o = 0, out = {}) { return this.way.at(this.from + d, o, out); }
  yaw(d) { return this.way.yaw(this.from + d); }
  y(d) { return this.way.y(this.from + d); }
  slope(d) { return this.way.slope(this.from + d); }
  half(d) { const h = this.way.half(this.from + d); return this.wild ? Math.max(8.5, h) : h; }
  /** Skręt osi: rośnie w prawo, tak jak nachylenie x(d) na pojedynczych trasach. */
  dx(d) { const f = clamp((this.from + d) / STEP, 0, this.way.n - 1.001), i = f | 0; return -(this.A[i] + (this.A[i + 1] - this.A[i]) * (f - i)); }
  /** Rzut punktu na oś. Szuka w pobliżu poprzedniego miejsca, a po przeniesieniu narciarza na całej długości. */
  follow(x, z) {
    const { X, Z, n } = this.way, scan = (a, b) => { let m = 1e18, I = a, T = 0; for (let i = a; i <= b; i++) { const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], t = clamp(((x - X[i]) * dx + (z - Z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1), q = (x - X[i] - dx * t) ** 2 + (z - Z[i] - dz * t) ** 2; if (q < m) { m = q; I = i; T = t; } } return [m, I, T]; };
    let r = scan(Math.max(0, this.i - 10), Math.min(n - 2, this.i + 16)); if (r[0] > 4900) r = scan(Math.floor(this.from / STEP), n - 2); const [, i, t] = r, dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], l = Math.hypot(dx, dz) || 1;
    this.i = i; this.d = (i + t) * STEP - this.from; this.o = ((z - Z[i]) * dx - (x - X[i]) * dz) / l; return this;
  }
}
