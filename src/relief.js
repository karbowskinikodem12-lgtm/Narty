// Rzeźba masywu: jedna funkcja wysokości dla całego świata. Kształt gór pochodzi z prawdziwej mapy Alp (53 m na komórkę) i jest podciągnięty w górę (AREA.vs),
// a wszystko, po czym czuć jazdę (fale, żebra skalne, progi, muldy, nawiane skocznie), dokłada się na niej z szumu o stałym ziarnie.
// Z tej samej funkcji korzystają siatka terenu, fizyka, las, mapa i testy, dlatego nic się nie rozjeżdża.
import { Noise, clamp, sat, lerp, smooth, rng } from './util.js';
import { AREA, altitude, REGIONS, PISTES, PARKS, LIFTS, ZONES, CHUTES, LINES, PEAKS, HUTS, VILLAGES } from './massif-data.js';
import { SECRETS } from './secrets.js';

export const CELL = 53.1072;
/** Mapa ↔ świat: północ leży po stronie +Z, więc słońce świeci od południa (−Z), jak w prawdziwych Alpach. */
export const toX = (u) => (AREA.uc - u) * CELL, toZ = (v) => (AREA.vc - v) * CELL; // według regionu bieżącego
export const toU = (x) => AREA.uc - x / CELL, toV = (z) => AREA.vc - z / CELL;
export const STEP = 6;
const HC = 64, FADE = 14, ZC = 256, KC = 96, GRID = 768; // GRID: wspólna wielokrotność wszystkich kratek
const key = (i, j) => (i + 4096) * 8192 + j + 4096;
/** Jak daleko punkt leży od łamanej [x0, z0, x1, z1…]. */
const poly = (P, x, z) => { let m = 1e9; for (let i = 0; i + 3 < P.length; i += 2) { const dx = P[i + 2] - P[i], dz = P[i + 3] - P[i + 1], t = sat(((x - P[i]) * dx + (z - P[i + 1]) * dz) / (dx * dx + dz * dz || 1)), q = Math.hypot(x - P[i] - dx * t, z - P[i + 1] - dz * t); if (q < m) m = q; } return m; };

/** Przygotowana trasa, park albo żleb: oś w terenie z własnym profilem wysokości. Odległość `s` liczy się wzdłuż osi, `o` w prawo od niej. */
export class Way {
  constructor(def, kind, P, wid) { Object.assign(this, { def, kind, wild: kind !== 'piste' && kind !== 'park', id: def.id, name: def.name, wid, X: P.map((p) => p[0]), Z: P.map((p) => p[1]), n: P.length }); this.len = (this.n - 1) * STEP; }
  /** Połowa szerokości w danym miejscu. */
  half(s) { const f = clamp(s / STEP, 0, this.n - 1.001), i = f | 0; return this.hw[i] + (this.hw[i + 1] - this.hw[i]) * (f - i); }
  at(s, o = 0, out = {}) { const f = clamp(s / STEP, 0, this.n - 1.001), i = f | 0, t = f - i, { X, Z } = this, yaw = this.yaw(s); out.x = X[i] + (X[i + 1] - X[i]) * t + Math.cos(yaw) * o; out.z = Z[i] + (Z[i + 1] - Z[i]) * t - Math.sin(yaw) * o; out.yaw = yaw; return out; }
  yaw(s) { const a = clamp(Math.floor(s / STEP - 1), 0, this.n - 1), b = Math.min(this.n - 1, a + 3); return Math.atan2(-(this.X[b] - this.X[a]), -(this.Z[b] - this.Z[a])); }
  y(s) { const f = clamp(s / STEP, 0, this.n - 1.001), i = f | 0; return this.Y[i] + (this.Y[i + 1] - this.Y[i]) * (f - i); }
  slope(s) { return (this.y(s - 6) - this.y(s + 6)) / 12; }
}
const spline = (C) => { // krzywa Catmulla-Roma przez punkty mapy, podzielona na równe odcinki
  const P = [], n = C.length, g = (i) => C[clamp(i, 0, n - 1)]; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 12; k++) { const t = k / 12, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); P.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } P.push(C[n - 1]);
  const out = [P[0]]; let left = STEP, p = P[0]; for (let i = 1; i < P.length; ) { const q = P[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l >= left) { const t = left / l; p = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; out.push(p); left = STEP; } else { left -= l; p = q; i++; } } return out;
};

export class Relief {
  constructor(alps) {
    this.area = AREA.id; this.UC = this.uc = AREA.uc; this.VC = this.vc = AREA.vc; this.box = { ...AREA }; this.rocks = new Map(); this.regions = [...REGIONS]; this.villages = [...VILLAGES]; this.D = alps; this.N = new Noise(4518); this.cells = new Map(); this.E = []; this.zc = new Map(); this.ox = this.oz = 0; this.kick = new Map(); this.pads = new Map(); this.padL = []; this.b = this.bx = this.bz = 0; this.q = { K: 0, h: 0, t: 1e9, o: 0, s: 0, w: 0, way: null, lift: 1e9 }; this.J = []; this.W = []; this.ways = [];
    this.zones = ZONES.map((z) => { const P = []; for (let i = 0; i < z.pts.length; i += 2) P.push(toX(z.pts[i]), toZ(z.pts[i + 1])); return { ...z, P }; });
    for (const z of this.zones) { const R = z.r + 130, X = z.P.filter((_, i) => i % 2 === 0), Z = z.P.filter((_, i) => i % 2); for (let i = Math.floor((Math.min(...X) - R) / ZC); i <= Math.floor((Math.max(...X) + R) / ZC); i++) for (let j = Math.floor((Math.min(...Z) - R) / ZC); j <= Math.floor((Math.max(...Z) + R) / ZC); j++) { const k = key(i, j); if (!this.zc.has(k)) this.zc.set(k, []); this.zc.get(k).push(z); } }
    for (const p of PISTES) { const C = []; for (let i = 0; i < p.pts.length; i += 2) C.push([toX(p.pts[i]), toZ(p.pts[i + 1])]); this.way(new Way(p, 'piste', spline(C), p.half)); }
    for (const p of PARKS) { const a = (p.dir * Math.PI) / 180, x = toX(p.at[0]), z = toZ(p.at[1]), C = []; for (let s = 0; s <= p.len + 0.01; s += STEP) C.push([x - Math.cos(a) * s, z - Math.sin(a) * s]); this.way(new Way(p, 'park', C, p.half)); }
    for (const c of CHUTES) this.way(new Way(c, 'chute', this.descend(toX(c.at[0]), toZ(c.at[1]), c.len), c.half));
    for (const c of SECRETS) if (c.area === this.area) { const w = this.way(new Way(c, 'secret', this.descend(toX(c.at[0]), toZ(c.at[1]), c.len), c.half)); w.kicks = (c.kicks || []).map(([s, o, H, drop = 0]) => ({ s, o, H, drop, L: drop ? 20 : 9 + H * 2.6, W: drop ? 60 : 3.4 + H })); }
    for (const c of LINES) { const C = []; for (let i = 0; i < c.pts.length; i += 2) C.push([toX(c.pts[i]), toZ(c.pts[i + 1])]); this.way(new Way(c, 'line', spline(C), c.half)); }
    this.lifts = LIFTS.map((l) => ({ ...l, x0: toX(l.top[0]), z0: toZ(l.top[1]), x1: toX(l.bottom[0]), z1: toZ(l.bottom[1]) }));
    for (const l of this.lifts) { const L = Math.hypot(l.x1 - l.x0, l.z1 - l.z0), n = Math.ceil(L / 24); l.len = L; l.yaw = Math.atan2(-(l.x1 - l.x0), -(l.z1 - l.z0)); for (let i = 0; i < n; i++) this.put([l, -1, lerp(l.x0, l.x1, i / n), lerp(l.z0, l.z1, i / n), lerp(l.x0, l.x1, (i + 1) / n), lerp(l.z0, l.z1, (i + 1) / n)], 24); this.pad(l.x0, l.z0, 12, 12); this.pad(l.x1, l.z1, 12, 12); }
    this.huts = this.houses(); this.peaks = PEAKS.map(([name, u, v, alt]) => { let m = -1e9, a = 0, b = 0; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const h = this.base(toX(u + i / 3), toZ(v + j / 3)); if (h > m) { m = h; a = toX(u + i / 3); b = toZ(v + j / 3); } } return { name, x: a, z: b, alt }; });
  }
  /** Przenosi punkt (0, 0) świata w okolicę miejsca na mapie. Fizyka i grafika liczą w 32 bitach, więc 50 km od zera narty by drgały. Rzeźba, las i skały zostają dokładnie te same. */
  rebase(u, v) {
    const ox = Math.round(((this.UC - u) * CELL) / GRID) * GRID, oz = Math.round(((this.VC - v) * CELL) / GRID) * GRID, dx = ox - this.ox, dz = oz - this.oz; if (!dx && !dz) return false; this.ox = ox; this.oz = oz; this.enter();
    for (const e of this.E) { e[2] -= dx; e[3] -= dz; e[4] -= dx; e[5] -= dz; } for (const w of this.ways) for (let i = 0; i < w.n; i++) { w.X[i] -= dx; w.Z[i] -= dz; } for (const q of this.zones) for (let i = 0; i < q.P.length; i += 2) { q.P[i] -= dx; q.P[i + 1] -= dz; }
    for (const l of this.lifts) { l.x0 -= dx; l.x1 -= dx; l.z0 -= dz; l.z1 -= dz; } for (const L of [this.padL, this.huts, this.peaks]) for (const p of L) { p.x -= dx; p.z -= dz; } this.kick.clear(); return true;
  }
  /** Ustawia przelicznik mapa ↔ świat według tego regionu. */
  enter() { this.uc = this.UC - this.ox / CELL; this.vc = this.VC - this.oz / CELL; if (AREA.id === this.area) { AREA.uc = this.uc; AREA.vc = this.vc; } }
  /** Numer kratki o boku `c`, niezależny od położenia punktu zero. */
  cell(x, z, c) { return key(Math.floor((x + this.ox) / c), Math.floor((z + this.oz) / c)); }

  /** Mapa wysokości wygładzona splajnem trzeciego stopnia; zapisuje też spadek. Poza krawędzią odbija się jak w lustrze. */
  base(x, z) {
    const { h, w, n } = this.D, u = this.uc - x / CELL, v = this.vc - z / CELL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const a2 = a * a, a3 = a2 * a, b2 = b * b, b3 = b2 * b, X = WX, Y = WY, dX = DX, dY = DY;
    X[0] = (1 - 3 * a + 3 * a2 - a3) / 6; X[1] = (4 - 6 * a2 + 3 * a3) / 6; X[2] = (1 + 3 * a + 3 * a2 - 3 * a3) / 6; X[3] = a3 / 6; dX[0] = (-1 + 2 * a - a2) / 2; dX[1] = (-4 * a + 3 * a2) / 2; dX[2] = (1 + 2 * a - 3 * a2) / 2; dX[3] = a2 / 2;
    Y[0] = (1 - 3 * b + 3 * b2 - b3) / 6; Y[1] = (4 - 6 * b2 + 3 * b3) / 6; Y[2] = (1 + 3 * b + 3 * b2 - 3 * b3) / 6; Y[3] = b3 / 6; dY[0] = (-1 + 2 * b - b2) / 2; dY[1] = (-4 * b + 3 * b2) / 2; dY[2] = (1 + 2 * b - 3 * b2) / 2; dY[3] = b2 / 2;
    let s = 0, su = 0, sv = 0; const inn = i > 0 && j > 0 && i < w - 2 && j < n - 2;
    for (let q = 0; q < 4; q++) {
      let r = j + q - 1; if (!inn) { const m = 2 * n - 2; r = ((r % m) + m) % m; if (r >= n) r = m - r; } let p0, p1, p2, p3; const o = r * w;
      if (inn) { p0 = h[o + i - 1]; p1 = h[o + i]; p2 = h[o + i + 1]; p3 = h[o + i + 2]; } else { const m = 2 * w - 2, f = (c) => { c = ((c % m) + m) % m; return h[o + (c >= w ? m - c : c)]; }; p0 = f(i - 1); p1 = f(i); p2 = f(i + 1); p3 = f(i + 2); }
      const e = p0 * X[0] + p1 * X[1] + p2 * X[2] + p3 * X[3]; s += e * Y[q]; sv += e * dY[q]; su += (p0 * dX[0] + p1 * dX[1] + p2 * dX[2] + p3 * dX[3]) * Y[q];
    }
    this.bx = -su * VK; this.bz = -sv * VK; return (this.b = (s - AREA.sea) * VS);
  }

  put(e, R) { const [, , x0, z0, x1, z1] = e; this.E.push(e); for (let i = Math.floor((Math.min(x0, x1) - R) / HC); i <= Math.floor((Math.max(x0, x1) + R) / HC); i++) for (let j = Math.floor((Math.min(z0, z1) - R) / HC); j <= Math.floor((Math.max(z0, z1) + R) / HC); j++) { const k = key(i, j); let c = this.cells.get(k); if (!c) this.cells.set(k, (c = [])); c.push(e); } }
  /** Dokłada trasę: profil wysokości bez podejść, pochylenie w bok i spis odcinków w pobliżu każdego miejsca. */
  way(w) {
    const { X, Z, n } = w, Y = new Float64Array(n), T = (w.T = new Float32Array(n)), park = w.kind === 'park', chute = w.kind === 'chute' || w.kind === 'secret' || w.kind === 'line', R = park ? 14 : w.kind === 'chute' ? 3 : 8, wob = w.id.length * 17.3 + w.wid;
    for (let i = 0; i < n; i++) { Y[i] = this.base(X[i], Z[i]); const yaw = w.yaw(i * STEP), c = this.bx * Math.cos(yaw) - this.bz * Math.sin(yaw); T[i] = park || chute ? 0 : clamp(c * 0.3, -0.13, 0.13); }
    const lo = Float64Array.from(Y), hi = Float64Array.from(Y), m = (w.kind === 'piste' ? 0.045 : 0.02) * STEP; for (let i = 1; i < n; i++) lo[i] = Math.min(lo[i], lo[i - 1] - m); for (let i = n - 2; i >= 0; i--) hi[i] = Math.max(hi[i], hi[i + 1] + m); for (let i = 0; i < n; i++) Y[i] = (lo[i] + hi[i]) / 2;
    if (w.kind === 'piste' || w.kind === 'line') { // ściana na trasie dostaje najwyżej ok. 34°: pół skarpy jest ścięte, a pół podsypane; linia freeride może być bardziej stroma
      const C = Float64Array.from(Y), F = Float64Array.from(Y), wild = w.kind === 'line', t = (wild ? 0.92 : 0.67) * STEP, lim = wild ? 16 : 42; for (let i = n - 2; i >= 0; i--) C[i] = Math.min(C[i], C[i + 1] + t); for (let i = 1; i < n; i++) F[i] = Math.max(F[i], F[i - 1] - t); for (let i = 0; i < n; i++) Y[i] += clamp((C[i] + F[i]) / 2 - Y[i], -lim, lim);
    }
    for (let p = 0; p < 2; p++) { const S = Float64Array.from(Y), Q = Float32Array.from(T); for (let i = 0; i < n; i++) { const r = Math.min(R, i, n - 1 - i); let s = 0, q = 0; for (let k = -r; k <= r; k++) { s += S[i + k]; q += Q[i + k]; } Y[i] = s / (2 * r + 1); T[i] = q / (2 * r + 1); } }
    w.Y = Y; if (!park) for (let i = 0; i < n; i++) { const e = smooth(0, 40, i) * smooth(0, 40, n - 1 - i), s = i * STEP; Y[i] += chute ? (w.kind === 'line' ? 0 : w.kind === 'secret' ? -1.5 : -2.2) * e : (this.N.fbm(s / 62, wob, 2) * 1.5 + this.N.get(s / 21, wob + 9) * 0.28) * e; }
    w.hw = new Float32Array(n); for (let i = 0; i < n; i++) w.hw[i] = park ? w.wid : w.wid * (1 + (chute ? 0.3 : 0.45) * this.N.fbm(i / 19, wob + 31, 2));
    for (let i = 0; i < n - 1; i++) this.put([w, i, X[i], Z[i], X[i + 1], Z[i + 1]], w.wid * 1.25 + (chute ? 34 : park ? 30 : FADE + 12)); this.ways.push(w); return w;
  }
  /** Linia spadku od danego miejsca: tędy prowadzą ukryte żleby. */
  descend(x, z, len) { const P = [[x, z]]; this.base(x, z); let dx = -this.bx, dz = -this.bz; for (let s = 0; s < len; s += STEP) { this.base(x, z); const g = Math.hypot(this.bx, this.bz) || 1, l = Math.hypot(dx, dz) || 1; dx = (dx / l) * 0.93 - (this.bx / g) * 0.07; dz = (dz / l) * 0.93 - (this.bz / g) * 0.07; const q = Math.hypot(dx, dz), w = 0.35 * Math.sin(s / 46 + x), ux = dx / q, uz = dz / q; x += (ux - uz * w) * STEP / Math.hypot(1, w); z += (uz + ux * w) * STEP / Math.hypot(1, w); P.push([x, z]); } return P; }

  /** Najbliższa trasa: siła wyrównania (K), wysokość po wyrównaniu, położenie na trasie i odległość od jej krawędzi. */
  near(x, z) {
    const q = this.q; q.K = 0; q.t = 1e9; q.way = null; q.lift = 1e9; q.ch = null; const C = this.cells.get(this.cell(x, z, HC)); if (!C) return q; const J = this.J, W = this.W; let m = 0;
    for (let i = 0; i < C.length; i++) {
      const e = C[i], x0 = e[2], z0 = e[3], dx = e[4] - x0, dz = e[5] - z0, px = x - x0, pz = z - z0, L2 = dx * dx + dz * dz; let t = (px * dx + pz * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - dx * t, ez = pz - dz * t, d2 = ex * ex + ez * ez;
      if (e[1] < 0) { if (d2 < q.lift) q.lift = d2; continue; } let k = 0; while (k < m && W[k] !== e[0]) k++; if (k === m) { W[m++] = e[0]; (J[k] ||= {}).d = 1e18; } const r = J[k]; if (d2 < r.d) { r.d = d2; r.i = e[1]; r.t = t; r.side = (dx * ez - dz * ex) < 0 ? 1 : -1; }
    }
    let sw = 0, sh = 0;
    for (let k = 0; k < m; k++) {
      const r = J[k], w = W[k], i = r.i, t = r.t, a = Math.sqrt(r.d), o = a * -r.side, hw = w.hw[i] + (w.hw[i + 1] - w.hw[i]) * t, e = a - hw; if (w.wild) { if (!q.ch || e < q.ce) { q.ch = w; q.ce = e; q.co = o; q.cs = (i + t) * STEP; q.cy = w.Y[i] + (w.Y[i + 1] - w.Y[i]) * t; q.ca = a; q.cw = hw; } continue; }
      const fade = w.kind === 'park' ? 26 : FADE, K = 1 - smooth(0, fade, e), y = w.Y[i] + (w.Y[i + 1] - w.Y[i]) * t + clamp(o, -hw - 9, hw + 9) * (w.T[i] + (w.T[i + 1] - w.T[i]) * t); if (K > q.K) q.K = K; const g = K * (0.04 + sat(-e / hw)) * (w.kind === 'park' ? 3 : 1); sw += g; sh += g * y;
      if (e < q.t) { q.t = e; q.o = o; q.s = (i + t) * STEP; q.w = hw; q.way = w; }
    }
    if (sw > 0) q.h = sh / sw; return q;
  }
  pad(x, z, r, f) { const h = this.at(x, z, _o).h, p = { x, z, r, f, h }, R = r + f; this.padL.push(p); for (let i = Math.floor((x - R) / HC); i <= Math.floor((x + R) / HC); i++) for (let j = Math.floor((z - R) / HC); j <= Math.floor((z + R) / HC); j++) { const k = key(i, j); if (!this.pads.has(k)) this.pads.set(k, []); this.pads.get(k).push(p); } return p; }
  /** Domy: pojedyncze schroniska i wioski ułożone wzdłuż uliczek, zawsze obok tras. */
  houses() {
    const r = rng(91), L = [], ok = (x, z, R) => { const q = this.near(x, z); return q.t > R && q.lift > (R + 9) ** 2 && L.every((h) => Math.hypot(h.x - x, h.z - z) > h.r + R + 3); }, add = (x, z, yaw, model, name = null, rr = 8) => { this.pad(x, z, rr + 0.5, 8); L.push({ x, z, yaw, model, name, r: rr }); };
    for (const [name, u, v] of HUTS) { let x = toX(u), z = toZ(v); for (let a = 0; a < 400 && !ok(x, z, 9); a++) { const q = a * 0.7, R = 4 + a * 0.5; x = toX(u) + Math.cos(q) * R; z = toZ(v) + Math.sin(q) * R; } this.base(x, z); add(x, z, Math.atan2(-this.bx, -this.bz), ['chalet_b', 'chalet_a', 'chalet_c'][L.length % 3], name); }
    for (const V of VILLAGES) { const X = toX(V.at[0]), Z = toZ(V.at[1]); let n = 0; for (let a = 0; a < 900 && n < V.n; a++) { const q = r() * 6.28, R = 18 + Math.sqrt(r()) * V.r, x = X + Math.cos(q) * R, z = Z + Math.sin(q) * R; if (!ok(x, z, 9)) continue; this.base(x, z); if (Math.hypot(this.bx, this.bz) > 0.42) continue; add(x, z, Math.round((Math.atan2(-this.bx, -this.bz) + r.range(-0.4, 0.4)) * 4) / 4, ['chalet_a', 'chalet_b', 'chalet_c'][n % 3]); n++; } }
    return L;
  }

  /** Nawiana śniegiem naturalna skocznia w kratce 96 m albo brak. */
  kicker(i, j) {
    const k = key(i, j); let c = this.kick.get(k); if (c !== undefined) return c; c = null; const r = rng((i * 73856093) ^ (j * 19349663)), x = (i + r.range(0.3, 0.7)) * KC - this.ox, z = (j + r.range(0.3, 0.7)) * KC - this.oz, p = r(); let boost = 0;
    const Zs = this.zc.get(this.cell(x, z, ZC)); if (Zs) for (const q of Zs) if (q.feat.kick && poly(q.P, x, z) < q.r) boost = Math.max(boost, q.feat.kick);
    if (p < 0.15 + 0.75 * boost) { this.base(x, z); const g = Math.hypot(this.bx, this.bz), q = this.near(x, z); if (g > 0.17 && g < 0.74 && q.t > 26 && q.lift > 400 && !q.ch) { const H = r.range(1.3, 2.3) + boost * r.range(0.2, 1.2); c = { x, z, sx: -this.bx / g, sz: -this.bz / g, H, L: 9 + H * 2.6, W: r.range(4, 7.5) }; } }
    this.kick.set(k, c); return c;
  }

  /** Wszystko o punkcie: wysokość (h), rodzaj śniegu, las, położenie względem trasy. */
  at(x, z, out) {
    const N = this.N, X = x + this.ox, Z = z + this.oz, kc = this.kicker(Math.floor(X / KC), Math.floor(Z / KC)), b = this.base(x, z), bx = this.bx, bz = this.bz, gg = Math.sqrt(bx * bx + bz * bz), g = gg / VS, q = this.near(x, z), K = q.K, alt = altitude(b); // g: nachylenie prawdziwych gór, według niego układają się skały, las i lód; gg: to, po którym się jedzie
    let mog = 0, rock = 0, pow = 0, wood = 0, h = b, ser = 0;
    const Zs = this.zc.get(this.cell(x, z, ZC)); if (Zs) for (let i = 0; i < Zs.length; i++) { const Q = Zs[i], F = Q.feat; if (!F.mogul && !F.rock && !F.pow && !F.tree) continue; const k = 1 - smooth(Q.r - 90, Q.r + 110, poly(Q.P, x, z)); if (k > 0) { mog = Math.max(mog, k * (F.mogul || 0)); rock = Math.max(rock, k * (F.rock || 0)); pow = Math.max(pow, k * (F.pow || 0)); wood = Math.max(wood, k * (F.tree || 0)); } }
    const mild = smooth(0.03, 0.2, gg), ice = smooth(2700, 2950, alt) * (1 - smooth(0.34, 0.5, g)), steep = smooth(0.5, 0.82, g + rock * 0.1), wl = N.get(X / 260 + 5, Z / 260) + 0.5; let open = 1;
    if (K < 1) {
      // fale i fałdy terenu, łagodniejsze na lodowcu
      let d = N.fbm(X / 118, Z / 118, 2) * 9 * (0.3 + 0.7 * mild) * (1 - 0.35 * ice) + N.get(X / 37 + 40, Z / 37) * 2.1 * mild * (1 - 0.5 * ice) + N.get(X / 13, Z / 13 + 70) * 0.34 * mild;
      if (ice > 0) { const s = smooth(0.58, 0.8, N.get(X / 210 + 90, Z / 210) + 0.5); ser = s * ice * smooth(0.1, 0.24, g); if (s > 0) d += s * ice * (1 - Math.abs(N.get(X / 31 + 7, Z / 31)) * 2) * 2.6 * smooth(0.1, 0.24, g); } // zmarszczki seraków
      if (steep > 0) {
        d += (N.ridged(X / 92 + 3, Z / 92, 2) - 0.42) * 17 * steep * (1 + 0.4 * rock); // skalne żebra i rynny między nimi
        const m = smooth(0.5, 0.68, N.get(X / 210 + 20, Z / 210 + 11) + 0.5 + rock * 0.12) * steep * smooth(0.3, 0.55, N.get(X / 47 + 3, Z / 47 + 81) + 0.62); if (m > 0) { const P = 34, f = (b + d) / P + N.get(X / 120, Z / 120 + 33) * 1.3, e = Math.floor(f), u = f - e; d += (e + smooth(0.3, 0.64, u) - f) * P * 0.56 * m; } // progi skalne
      }
      const mm = Math.max(mog, smooth(0.66, 0.8, N.get(X / 230 + 60, Z / 230 + 8) + 0.5)) * smooth(0.2, 0.3, g) * (1 - smooth(0.56, 0.72, g)); if (mm > 0) { const wx = N.get(X / 45, Z / 45) * 2.4, wz = N.get(X / 45 + 19, Z / 45) * 2.4; d += mm * 0.52 * Math.sin(X * 0.72 + wx) * Math.sin(Z * 0.72 + wz); } // muldy co ok. 9 m
      const c = kc; if (c) { const dx = x - c.x, dz = z - c.z, u = dx * c.sx + dz * c.sz, v = Math.abs(dz * c.sx - dx * c.sz); if (u > -c.L && u < 4 && v < c.W + 3.5) { const k = u < 0 ? (1 + u / c.L) ** 2 : 1 - smooth(0, 3.6, u); d += c.H * k * (1 - smooth(c.W * 0.55, c.W + 3.5, v)); } if (u > -32 && u < 55 && v < c.W + 7) open = 0; }
      h = b + d;
      if (q.ch && q.ch.kind !== 'chute') { const w = q.ch, e = q.ce; if (e < 7) open = 0; if (w.kind === 'line') h = lerp(h, q.cy + (h - b) * 0.3, 0.8 * (1 - smooth(0, 22, e)) * smooth(0, 60, q.cs) * smooth(0, 60, w.len - q.cs)); if (w.kind === 'secret') { const en = smooth(0, 60, q.cs) * smooth(0, 80, w.len - q.cs); h += 2.6 * smooth(1, 7, e) * (1 - smooth(12, 26, e)) * en * smooth(0.2, 0.45, g); h = lerp(h, q.cy + (q.ca / q.cw) ** 2 * 1.1, (1 - smooth(-2, 9, e)) * en); for (const k of w.kicks) { const u = q.cs - k.s, v = Math.abs(q.co - k.o); if (u < -k.L || u > 4 || v > k.W + 3) continue; h += k.H * (u < 0 ? (k.drop ? smooth(-k.L, -3, u) : (1 + u / k.L) ** 2) : 1 - smooth(0, k.drop ? 2 : 3.6, u)) * (k.drop ? 1 - smooth(0, 10, e) : 1 - smooth(k.W * 0.55, k.W + 3, v)); } } } // sekretna trasa: płytka rynna w terenie, z nawianymi skoczniami i progami; linia zawodów tylko łagodzi progi i fałdy
      else if (q.ch) { const e = q.ce, en = smooth(0, 70, q.cs) * smooth(0, 90, q.ch.len - q.cs); if (en > 0) { const fl = q.cy + (q.ca / q.cw) ** 2 * 0.9, k = (1 - smooth(-1, 7, e)) * en; h += 7.5 * smooth(1, 8, e) * (1 - smooth(15, 32, e)) * en * smooth(0.3, 0.55, g); h = lerp(h, fl, k); if (e < 9) open = 0; } } // żleb: równe dno, ściany po bokach
    }
    if (K > 0) h = lerp(h, q.h, K) + (K < 1 ? 0.5 * smooth(0, 5, q.t) * (1 - smooth(7, 14, q.t)) : 0);
    const Ps = this.pads.get(this.cell(x, z, HC)); let pk = 0; if (Ps) for (const p of Ps) { const e = Math.hypot(x - p.x, z - p.z); if (e < p.r + p.f) { const k = 1 - smooth(p.r, p.r + p.f, e); h = lerp(h, p.h, k); pk = Math.max(pk, k); } }
    out.h = h; if (!out.full) return out; out.ser = ser; out.open = open; out.pk = pk;
    // rodzaje śniegu: na trasie jak na innych trasach gry, poza nią puch, przewiany firn na wysokości i zlodzone płaty na stromym
    const t = q.t, way = q.way, on = t < 0, park = on && way.kind === 'park';
    if (on) {
      const n1 = N.fbm(X / 29, Z / 29, 2) + 0.5, n2 = N.fbm(X / 24 + 31, Z / 24 + 7, 2) + 0.5, n3 = N.fbm(X / 17 + 77, Z / 17, 2) + 0.5, e = smooth(-q.w * 0.5, 0, t), cm = park ? 0 : 1, p = 0.7 * smooth(0.62, 0.78, n1 + e * 0.16) * cm, a = smooth(0.66, 0.8, n2 + smooth(0.28, 0.46, g) * 0.1 ) * cm * (1 - Math.min(1, p * 2)) * (1 - 0.72 * smooth(0.34, 0.56, gg)) /* im stromiej, tym mniej lodu: inaczej nie dałoby się tam zahamować */; out.pw = p; out.ic = a; out.ru = smooth(0.58, 0.76, n3 + 0.1 * e) * cm * (1 - a) * (1 - p);
      out.groom = sat((1.2 - t) / 2.4) * (1 - pk * 0.5); out.o = q.o; out.s = q.s;
    } else {
      const wind = smooth(0.62, 0.82, N.fbm(X / 150 + 12, Z / 150, 2) + 0.5 + smooth(2500, 3700, alt) * 0.1) * (1 - pow), icy = smooth(0.74, 0.88, N.fbm(X / 70 + 50, Z / 70 + 4, 2) + 0.5 + smooth(0.5, 0.9, g) * 0.1) * smooth(2600, 3300, alt) * (1 - pow);
      out.ic = icy * sat(t / 4); out.pw = Math.max(0, sat(t / 3) * (1 - 0.6 * wind) - out.ic); out.ru = mm0(t) * smooth(0.45, 0.62, N.fbm(X / 9 + 60, Z / 13, 2) + 0.5) + 0.25 * wind * (1 - out.ic); out.groom = sat((1.2 - t) / 2.4); if (t < 12) { out.o = q.o; out.s = q.s; } else { out.o = x; out.s = z; }
    }
    // las: granica na ok. 2150 m, gęstszy w dolinach i w strefach leśnych, rzednie w polany
    let f = 0; if (alt < 2420 && t > 5 && pk < 0.01 && open && q.lift > 110) { f = smooth(0.34, 0.72, 0.62 + N.fbm(X / 560 + 9, Z / 560, 2) * 1.15 + N.fbm(X / 118, Z / 118 + 31, 2) * 0.7 + wood * 0.3 + 0.16 * smooth(2100, 1700, alt)) * (1 - smooth(2060, 2290, alt + (wl - 0.5) * 240 - wood * 130)) * (1 - smooth(0.85, 1.05, g)) * smooth(5, 14, t); } out.f = f; out.g = gg; out.alt = alt; out.t = t; out.w = q.w; out.way = way; return out;
  }
  height(x, z) { _o.full = false; return this.at(x, z, _o).h; }
  /** Kurs prosto w dół stoku. */
  down(x, z) { this.base(x, z); return Math.atan2(this.bx, this.bz); }
  region(x, z) { const u = this.uc - x / CELL, v = this.vc - z / CELL; let m = 1e9, r = this.regions[0]; for (const R of this.regions) for (const [a, b] of R.at) { const d = (a - u) ** 2 + (b - v) ** 2; if (d < m) { m = d; r = R; } } return r; }
  inside(x, z, pad = 0) { const u = this.uc - x / CELL, v = this.vc - z / CELL, p = pad / CELL, B = this.box; return u > B.u0 + p && u < B.u1 - p && v > B.v0 + p && v < B.v1 - p; }
  zoneAt(x, z) { const Zs = this.zc.get(this.cell(x, z, ZC)); if (Zs) for (const q of Zs) if (poly(q.P, x, z) < q.r) return q; return null; }
}
const VS = AREA.vs, VK = VS / CELL, mm0 = (t) => 0.45 * (1 - smooth(1, 7, t));
const WX = new Float64Array(4), WY = new Float64Array(4), DX = new Float64Array(4), DY = new Float64Array(4), _o = { full: false };
export const polyDist = poly;
