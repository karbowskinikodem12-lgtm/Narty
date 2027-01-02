// Siatki sprzętu liczone w grze: każda para nart ma własną długość, taliowanie, dziób, piętkę, wygięcie i przekrój, a kurtki i spodnie dostają kaptury i kieszenie.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './util.js';
import { halfWidth } from './art.js';

const CX = 0.1768, BASE = -0.047, FLAT = [0.1702, 0.511]; // środek narty w pozie bazowej, poziom ślizgu i gładkie miejsce na mapie normalnych
const SKI = 8, EDGE = 9;
/** Skleja dane w geometrię w tym samym układzie, co części z Blendera (normalne w bajtach, uv w 16 bitach). */
function pack(P, N, I, region, extra = {}) {
  const g = new THREE.BufferGeometry(), n = P.length / 3, nb = new Int8Array(n * 4), uv = new Uint16Array(n * 2); for (let i = 0; i < n; i++) { const L = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) nb[i * 4 + c] = Math.round((N[i * 3 + c] / L) * 127); uv[i * 2] = FLAT[0] * 65535; uv[i * 2 + 1] = FLAT[1] * 65535; }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nb, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); return { geo: g, region, ...extra };
}
const rigid = (n, bone) => { const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 255; } return { si, sw }; };

/** Wygięcie narty: wysokość ślizgu nad śniegiem w punkcie `z`. Dziób i piętka zaczynają się podnosić tym wcześniej, im mocniej są wygięte. */
export function rocker(S, z) {
  const F = S[0], T = S[1], tr = S[5] / 115, ta = S[6] / 110, lf = 0.16 + tr * 0.85, lt = 0.06 + ta * 1.15, a = clamp((-z - (F - lf)) / lf, 0, 1), b = clamp((z - (T - lt)) / lt, 0, 1); return tr * a ** 2.3 + ta * b ** 2.2;
}
/** Wysokość wierzchu narty nad ślizgiem: [u od −1 do 1 w poprzek] → grubość dla danego przekroju. */
const PROFILE = {
  flat: [[-1, 0], [-0.94, 1], [0.94, 1], [1, 0]], dome: [[-1, 0], [-0.9, 0.52], [-0.5, 0.9], [0, 1.08], [0.5, 0.9], [0.9, 0.52], [1, 0]], rail: [[-1, 0], [-0.92, 0.5], [-0.6, 0.62], [-0.44, 1.12], [-0.2, 1.12], [-0.06, 0.74], [0.06, 0.74], [0.2, 1.12], [0.44, 1.12], [0.6, 0.62], [0.92, 0.5], [1, 0]],
  channel: [[-1, 0], [-0.93, 0.72], [-0.62, 1], [-0.3, 1], [-0.16, 0.56], [0.16, 0.56], [0.3, 1], [0.62, 1], [0.93, 0.72], [1, 0]], race: [[-1, 0], [-0.97, 0.62], [-0.72, 0.74], [-0.56, 1.25], [0.56, 1.25], [0.72, 0.74], [0.97, 0.62], [1, 0]],
};
const boards = new Map();
/** Para nart dla kształtu z gear.js: [dwie części na każdą nartę: wierzch ze ślizgiem i stalowe krawędzie]. */
export function skiParts(shape, lod) {
  const key = shape.join() + lod; if (boards.has(key)) return boards.get(key); const [F, T, , , , , , , ke, prof] = shape, out = [], Z = [], m = lod ? 20 : 56, R = PROFILE[prof].filter((p, i, a) => !lod || a.length < 6 || i % 2 === 0 || i === a.length - 1);
  for (let i = 0; i <= m; i++) { const t = i / m, e = t < 0.5 ? 0.5 * (2 * t) ** 1.55 : 1 - 0.5 * (2 - 2 * t) ** 1.55; Z.push(lerp(-F, T, e)); } // gęściej przy końcach
  const notch = ke === 'swallow' ? 0.11 : 0, hw = Z.map((z) => Math.max(0.0015, halfWidth(shape, clamp(z, -F + 0.001, T - 0.001) * 1000) / 1000)), yb = Z.map((z) => rocker(shape, z)), thick = (z) => lerp(0.0068, 0.0208, smooth(z < 0 ? F : T, 0.12, Math.abs(z)) ** 0.8) * (prof === 'race' ? 1.08 : 1), th = Z.map(thick);
  const zAt = (i, u) => Z[i] - notch * (1 - Math.abs(u)) * smooth(T - 0.3, T, Z[i]); const slope = Z.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(m, i + 1); return (yb[b] - yb[a]) / (Z[b] - Z[a]); });
  for (const side of [-1, 1]) {
    const bone = side < 0 ? 15 : 16, P = [], N = [], I = [], E = [], En = [], Ei = [];
    /** Pas wzdłuż narty: kolumny [u, wysokość nad ślizgiem, normalna x, normalna y]. */
    const strip = (cols, p, n, ix) => { const b = p.length / 3, c = cols.length; for (let i = 0; i <= m; i++) for (const [u, h, nx, ny] of cols) { const y = typeof h === 'function' ? h(i) : h; p.push(side * CX + u * hw[i], BASE + yb[i] + y, zAt(i, u)); n.push(nx, ny, -ny * slope[i]); } for (let i = 0; i < m; i++) for (let j = 0; j < c - 1; j++) { const a = b + i * c + j, d = a + c; ix.push(a, d, a + 1, a + 1, d, d + 1); } };
    strip([[1, 0, 0, -1], [0.5, 0, 0, -1], [0, 0, 0, -1], [-0.5, 0, 0, -1], [-1, 0, 0, -1]], P, N, I); // ślizg
    for (const s of [-1, 1]) { const c = [[s, 0, s, -0.25], [s, 0.0034, s, 0.1]]; strip(s < 0 ? c : c.slice().reverse(), E, En, Ei); const d = [[s, 0.0034, s, 0.12], [s * 0.985, (i) => Math.max(0.0036, th[i] * 0.55), s, 0.3]]; strip(s < 0 ? d : d.slice().reverse(), P, N, I); } // krawędzie i ścianki
    const top = R.map(([u, h], k) => { const A = R[Math.max(0, k - 1)], B = R[Math.min(R.length - 1, k + 1)], du = (B[0] - A[0]) * 0.045, dh = (B[1] - A[1]) * 0.009, L = Math.hypot(du, dh) || 1; return [u * 0.985, (i) => Math.max(0.0037, th[i] * (0.55 + 0.45 * h)), -dh / L, Math.max(0.42, du / L)]; }); strip(top, P, N, I);
    for (const [i, s] of [[0, -1], [m, 1]]) { const b = P.length / 3, c = 5; for (const h of [0, 1]) for (let j = 0; j < c; j++) { const u = lerp(-1, 1, j / (c - 1)); P.push(side * CX + u * hw[i], BASE + yb[i] + (h ? th[i] * 0.95 : 0), zAt(i, u)); N.push(0, 0.1, s); } for (let j = 0; j < c - 1; j++) I.push(b + j, b + j + c, b + j + 1, b + j + 1, b + j + c, b + j + c + 1); } // zamknięcie końców
    if (!lod) for (const [z0, z1, s] of [[-F + 0.004, -F + 0.046, -1], [T - 0.030, T - 0.003, 1]]) { // metalowe ochraniacze dziobu i piętki, zwężane ku środkowi narty
      if (s > 0 && notch) continue; const b = E.length / 3, n = 5, c = 6; for (let i = 0; i <= n; i++) for (let j = 0; j <= c; j++) { const k = i / n, z = lerp(z0, z1, k), w = halfWidth(shape, z * 1000) / 1000, u = lerp(-1, 1, j / c), in_ = s < 0 ? k : 1 - k, rim = i === 0 || i === n || j === 0 || j === c, d = rocker(shape, z + 1e-3) - rocker(shape, z - 1e-3); E.push(side * CX + u * w * lerp(0.9, 0.42, in_ ** 1.6), BASE + rocker(shape, z) + thick(z) * 1.02 + (rim ? -0.0012 : 0.0013), z); En.push(rim ? u * 0.5 : 0, 1, -d / 2e-3); }
      for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) { const q = b + i * (c + 1) + j, d = q + c + 1; Ei.push(q, d, q + 1, q + 1, d, d + 1); }
    }
    out.push(pack(P, N, I, SKI, rigid(P.length / 3, bone)), pack(E, En, Ei, EDGE, rigid(E.length / 3, bone)));
  }
  if (boards.size > 24) boards.clear(); boards.set(key, out); return out;
}

/** Siatka z siatki punktów `f(u, v)`, zamkniętej w v; normalne z sąsiadów, skierowane na zewnątrz. */
function sweep(f, nu, nv, closed = true) {
  const P = [], N = [], I = [], p = (i, j) => f(i / nu, j / nv); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = p(i, j), e = 1e-3, b = f(Math.min(1, i / nu + e), j / nv), b0 = f(Math.max(0, i / nu - e), j / nv), c = f(i / nu, j / nv + e), c0 = f(i / nu, j / nv - e), u = b.map((x, k) => x - b0[k]), v = c.map((x, k) => x - c0[k]); P.push(...a); N.push(v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]); if (i < nu && j < nv) { const q = i * (nv + 1) + j; I.push(q, q + 1, q + nv + 1, q + 1, q + nv + 2, q + nv + 1); } }
  return { P, N, I };
}
const extras = new Map();
/** Kaptur leżący na karku: wałek wokół szyi, który z tyłu rozszerza się w worek. Idzie razem z klatką piersiową. */
export function hoodPart(lod) {
  const k = 'hood' + lod; if (extras.has(k)) return extras.get(k); const T = Math.PI * 2;
  const { P, N, I } = sweep((u, v) => { const a = lerp(-1.95, 1.95, u), b = (1 + Math.cos(a)) / 2, back = b ** 1.4, end = smooth(1.95, 1.45, Math.abs(a)), q = v * T, r1 = lerp(0.014, 0.05, back) * (0.25 + 0.75 * end), r2 = lerp(0.024, 0.082, back) * (0.3 + 0.7 * end), wob = 1 + 0.07 * Math.sin(q * 3 + a * 2) * back, R = lerp(0.084, 0.1, back) + Math.cos(q) * r1 * wob, y = 1.498 - back * 0.045 + Math.sin(q) * r2 * wob - Math.max(0, Math.cos(q)) * 0.022 * back; return [Math.sin(a) * (R + 0.012), y - Math.abs(Math.sin(a)) * 0.014, -0.004 + Math.cos(a) * (R + 0.018 * back) * 0.98]; }, lod ? 12 : 26, lod ? 7 : 14);
  const part = pack(P, N, I, 0, { ...rigid(P.length / 3, 2), hood: true }); extras.set(k, part); return part;
}
/** Kieszenie cargo na udach: poduszka z klapą dociśnięta do nogawki, z wagami i ruchem materiału najbliższego miejsca spodni. */
export function cargoPart(pants, lod) {
  const k = 'cargo' + lod; if (extras.has(k)) return extras.get(k); const a = pants.geo.attributes, pp = a.position, P = [], N = [], I = [], near = [], nu = lod ? 3 : 7, nv = lod ? 4 : 9;
  for (const s of [-1, 1]) {
    const b = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, an = lerp(-0.62, 0.62, u), y = lerp(0.755, 0.585, v), cy = (0.9 - y) * 0.11, x0 = s * (0.112 + cy * 0.4), dx = Math.cos(an) * s, dz = Math.sin(an); let best = 1e9, n = 0, rs = 0, ws = 0;
      for (let q = 0; q < pp.count; q++) { const X = pp.getX(q) - x0, Z = pp.getZ(q) - 0.012, L = Math.hypot(X, Z), e = (1 - (X * dx + Z * dz) / (L || 1)) * 0.05 + Math.abs(pp.getY(q) - y) * 0.6; if (X * s <= 0) continue; if (e < best) { best = e; n = q; } if (e < 0.04) { const g = Math.exp(-((e / 0.011) ** 2)); rs += L * g; ws += g; } }
      const r = ws > 1e-6 ? rs / ws : Math.hypot(pp.getX(n) - x0, pp.getZ(n) - 0.012), rim = Math.min(1, Math.min(u, 1 - u) * 5, Math.min(v, 1 - v) * 6), lift = 0.003 + 0.017 * rim ** 0.5 + (v < 0.34 ? 0.005 * rim : 0) - (v > 0.34 && v < 0.45 ? 0.004 * rim : 0), R = r + lift; P.push(x0 + dx * R, y, 0.012 + dz * R); N.push(dx, (v - 0.5) * -0.8 * (1 - rim), dz + (u - 0.5) * 1.6 * (1 - rim)); near.push(n);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = b + j * (nu + 1) + i, d = q + nu + 1; s < 0 ? I.push(q, d, q + 1, q + 1, d, d + 1) : I.push(q, q + 1, d, q + 1, d + 1, d); }
  }
  const n = P.length / 3, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), J = a.skinIndex, W = a.skinWeight; for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { si[i * 4 + c] = J.getComponent(near[i], c); sw[i * 4 + c] = Math.round(W.getComponent(near[i], c) * 255); }
  const part = pack(P, N, I, 1, { si, sw, near: Int32Array.from(near), on: 1 }); extras.set(k, part); return part;
}
