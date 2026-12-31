// Rodzaje śniegu na trasie. Jedna mapa zasila fizykę nart, wygląd śniegu, pył spod nart i dźwięk:
// puch (pw), lód (ic) i śnieg rozjeżdżony (ru); reszta to śnieg ubity przez ratrak.
import { Noise, rng, lerp, sat, smooth, clamp } from './util.js';

/** Grudy rozjeżdżonego śniegu: kafelek 8 × 8 m z wysokością i spadkiem. Tę samą powierzchnię czuje narta i rysuje karta graficzna. */
export const BUMP = { n: 128, size: 8, amp: 0.022, h: null };
{
  const n = BUMP.n, H = (BUMP.h = new Float32Array(n * n)), r = rng(77), oct = [[5, 0.6], [9, 0.28], [17, 0.12]].map(([p, a]) => { const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = r(); return { p, a, g }; });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let s = 0; for (const { p, a, g } of oct) { const u = (x / n) * p, v = (y / n) * p, i = u | 0, j = v | 0, f = u - i, e = v - j, fx = f * f * (3 - 2 * f), fy = e * e * (3 - 2 * e), at = (c, d) => g[(d % p) * p + (c % p)]; s += a * lerp(lerp(at(i, j), at(i + 1, j), fx), lerp(at(i, j + 1), at(i + 1, j + 1), fx), fy); }
    H[y * n + x] = clamp((s - 0.5) * 3.2, -1, 1);
  }
}
/** Wysokość grud (m) w punkcie i spadek w osiach x, z; `k`: jak bardzo śnieg jest rozjeżdżony. */
export function bumpAt(x, z, k, out) {
  const n = BUMP.n, q = n / BUMP.size, H = BUMP.h; let u = x * q, v = z * q; const i0 = Math.floor(u), j0 = Math.floor(v); u -= i0; v -= j0;
  const i = i0 & (n - 1), j = j0 & (n - 1), i1 = (i + 1) & (n - 1), j1 = (j + 1) & (n - 1), a = H[j * n + i], b = H[j * n + i1], c = H[j1 * n + i], d = H[j1 * n + i1], s = k * BUMP.amp;
  out.b = s * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v); out.bx = s * q * (b - a + (a - b - c + d) * v); out.bz = s * q * (c - a + (a - b - c + d) * u); return out;
}

/** Płaty danego śniegu: `k` decyduje, jak dużą część trasy zajmują. */
const lay = (k, v) => (k ? smooth(lerp(0.79, 0.55, k), lerp(0.92, 0.68, k), v) : 0);
/** Układa rodzaje śniegu na siatce terenu. `ramps`: wszystkie skocznie trasy; najazdy i lądowania są zawsze ubite. */
export function layoutSnow(T, course, def, ramps) {
  const { nc, nr, off, cr } = T, n = nc * nr, N = new Noise(def.seed + 900), [kp, ki, kr] = def.snow || [0.4, 0.3, 0.4], L = course.len, base = Math.tan((def.steep * Math.PI) / 180), pw = (T.pw = new Float32Array(n)), ic = (T.ic = new Float32Array(n)), ru = (T.ru = new Float32Array(n));
  for (let r = 0; r < nr; r++) {
    const d = T.d(r), z = -d, routes = course.routes.map((q) => [q.x(d), q.half(d), q.slope(d)]), run = smooth(20, 70, d) * (1 - smooth(L - 70, L - 20, d)), near = ramps.filter((q) => d > q.d - 42 && d < q.d + q.L + 62);
    for (let c = 0; c < nc; c++) {
      const i = r * nc + c, x = cr[r] + off[c]; if (Math.abs(off[c]) > 260) { pw[i] = 1; continue; }
      let t = 1e9, w = 1, s = base; for (const [rx, h, sl] of routes) { const q = Math.abs(x - rx) - h; if (q < t) { t = q; w = h; s = sl; } }
      // obok trasy leży puch; tuż przy krawędzi rozrzucają go narty innych
      const out = sat(t / 3); if (out > 0) { pw[i] = out; ru[i] = kr * 0.5 * (1 - smooth(1, 6, t)) * smooth(0.45, 0.62, N.fbm(x / 9 + 60, d / 13, 2) + 0.5); if (out === 1) continue; }
      let calm = run; for (const q of near) { const sn = Math.sin(q.yaw), cs = Math.cos(q.yaw), dx = x - q.x, dz = z - q.z, u = -sn * dx - cs * dz, v = Math.abs(cs * dx - sn * dz) - q.W / 2; calm *= 1 - (1 - smooth(1.5, 6, v)) * smooth(-40, -28, u) * (1 - smooth(q.L + 44, q.L + 60, u)); }
      const e = smooth(-w * 0.5, 0, t), inn = 1 - out, n1 = N.fbm(x / 17, d / 42, 3) + 0.5, n2 = N.fbm(x / 10 + 31, d / 30 + 7, 3) + 0.5, n3 = N.fbm(x / 13 + 77, d / 21 + 3, 3) + 0.5, steep = smooth(base * 0.85, base * 1.35, s);
      const p = 0.72 * lay(kp, n1 + e * 0.2) * calm * inn, a = lay(ki, n2 + steep * 0.1 - e * 0.1) * calm * inn * (1 - Math.min(1, p * 2)), b = lay(kr, n3 + 0.1 * smooth(L * 0.3, L, d) + 0.08 * e) * calm * inn * (1 - a) * (1 - p);
      pw[i] = Math.max(pw[i], p); ic[i] = a; ru[i] = Math.max(ru[i], b);
    }
  }
}
/** Nazwa rodzaju śniegu w punkcie podłoża (do dźwięku i testów). */
export const snowKind = (g) => (g.pw > 0.45 ? 'powder' : g.ic > 0.5 ? 'ice' : g.ru > 0.5 ? 'rough' : 'packed');
