// Otwarty teren: drzewo kwadratowych kafli, gęstych przy narciarzu i coraz rzadszych w oddali. Kafle powstają po kawałku w wolnym czasie klatki
// i płynnie przechodzą jeden w drugi, więc świat 99 × 51 km nie ma ekranów wczytywania ani skoków siatki.
import * as THREE from 'three';
import { sat, clamp, lerp } from './util.js';
import { bumpAt } from './snowmap.js';
import { snowMaterial } from './snow.js';
import { massifFar, placeFar } from './terrain.js';

export const DS = 2; // najdrobniejsza siatka (m): po tych samych trójkątach jeździ fizyka
const TOP = 7, SNOW = 2, NEAR = 4, B = 2, _o = { full: true }, _h = { full: false }, _b = {}, _v = new THREE.Vector3();
const key = (L, i, j) => (L * 4096 + i + 2048) * 4096 + j + 2048;

export class Tiles {
  constructor(relief, quality, field) {
    this.R = relief; this.q = quality; const N = (this.N = quality === 'ultra' ? 64 : quality === 'high' ? 48 : 32), K = quality === 'ultra' ? 2.1 : quality === 'high' ? 1.9 : 1.6; this.S0 = N * DS; this.range = Array.from({ length: TOP + 1 }, (_, L) => K * this.S0 * 2 ** L);
    this.map = new Map(); this.group = new THREE.Group(); this.queue = []; this.frame = 0; this.max = quality === 'ultra' ? 420 : quality === 'high' ? 380 : 300; this.holes = null; this.last = null; this.nc = N + 1; this.cost = 1;
    const far = this.range[SNOW]; placeFar(this.range[NEAR] * 0.62, this.range[NEAR] * 0.92); this.mats = this.range.map((r, L) => (L <= SNOW ? snowMaterial({ field, open: { range: r, far } }) : massifFar(r, L <= NEAR)));
    // wspólny spis trójkątów; brzeg kafla ma opuszczoną falbankę, która zakrywa szczeliny między różnymi gęstościami
    const m = N + 1, I = []; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const a = r * m + c; I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
    const E = []; for (let c = 0; c < N; c++) E.push([c, 0, c + 1, 0]); for (let r = 0; r < N; r++) E.push([N, r, N, r + 1]); for (let c = N; c > 0; c--) E.push([c, N, c - 1, N]); for (let r = N; r > 0; r--) E.push([0, r, 0, r - 1]);
    this.rim = E.map(([c, r]) => r * m + c); const w = m * m, n = E.length; E.forEach(([c, r, c1, r1], k) => { const a = r * m + c, b = r1 * m + c1, A = w + k, Q = w + ((k + 1) % n); I.push(a, A, b, b, A, Q); }); this.verts = w + n; this.index = new THREE.BufferAttribute(new Uint16Array(I), 1);
  }
  get(L, i, j) {
    const k = key(L, i, j); let t = this.map.get(k); if (!t) { const S = this.S0 * 2 ** L, x = i * S, d = j * S; t = { L, i, j, k, x, d, S, ready: false, row: 0, seen: this.frame, lo: -2500, hi: 3600, mesh: null, h: null }; const p = L < TOP && this.map.get(key(L + 1, i >> 1, j >> 1)); if (p?.ready) { t.lo = p.lo - 30; t.hi = p.hi + 30; } this.map.set(k, t); } return t;
  }
  dist(t, p) { const x = Math.max(t.x - p.x, 0, p.x - t.x - t.S), z = Math.max(t.d + p.z, 0, -p.z - t.d - t.S), y = Math.max(t.lo - p.y, 0, p.y - t.hi); return Math.sqrt(x * x + y * y + z * z); }

  /** Liczy kolejne wiersze kafla; zwraca true, gdy jest gotowy. */
  work(t, until) {
    const { N } = this, M = N + 1 + 2 * B, ds = DS * 2 ** t.L, R = this.R, fine = t.L <= SNOW; if (!t.H) { t.H = new Float32Array(M * M); if (fine) { t.D = new Float32Array((N + 1) * (N + 1) * 4); t.Y = new Float32Array((N + 1) * (N + 1) * 4); } }
    for (; t.row < M; t.row++) {
      if (until && (t.row & 3) === 0 && performance.now() > until) return false; const r = t.row - B, z = -(t.d + r * ds), inR = r >= 0 && r <= N;
      for (let c = -B; c <= N + B; c++) {
        const x = t.x + c * ds, i = t.row * M + c + B; if (t.L >= 5) { t.H[i] = R.base(x, z); continue; } if (!fine || !inR || c < 0 || c > N) { t.H[i] = R.at(x, z, _h).h; continue; }
        const o = R.at(x, z, _o), k = (r * (N + 1) + c) * 4; t.H[i] = o.h; t.D[k] = o.o; t.D[k + 1] = o.s; t.D[k + 2] = 1 - 0.34 * o.f; t.D[k + 3] = o.groom; t.Y[k] = o.pw; t.Y[k + 1] = o.ic; t.Y[k + 2] = o.ru; t.Y[k + 3] = 1;
      }
    }
    this.finish(t, M, ds); return true;
  }
  finish(t, M, ds) {
    const { N, verts } = this, m = N + 1, w = m * m, H = t.H, fine = t.L <= SNOW, norm = t.L <= NEAR, P = new Float32Array(verts * 3), A = new Float32Array(verts * 4), nr = new Float32Array(w * 3), h = new Float32Array(w), at = (c, r) => H[(r + B) * M + c + B]; let lo = 1e9, hi = -1e9;
    const nrm = (c, r, s, out, k) => { const x = at(c - s, r) - at(c + s, r), z = at(c, r + s) - at(c, r - s), y = 2 * s * ds, l = 1 / Math.sqrt(x * x + y * y + z * z); out[k] = x * l; out[k + 1] = y * l; out[k + 2] = z * l; };
    for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) { const k = r * m + c, y = at(c, r); h[k] = y; if (y < lo) lo = y; if (y > hi) hi = y; P[k * 3] = c * ds; P[k * 3 + 1] = y; P[k * 3 + 2] = -r * ds; if (norm) nrm(c, r, 1, nr, k * 3); }
    // kształt, do którego kafel zmierza na granicy swojego zasięgu: dokładnie ten, który ma rzadszy sąsiad
    const C = new Float32Array(w * 3); if (norm) for (let r = 0; r < m; r += 2) for (let c = 0; c < m; c += 2) nrm(c, r, 2, C, (r * m + c) * 3); const q = [0, 0, 0];
    for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) {
      const k = r * m + c, oc = c & 1, or = r & 1; let a = k, b = k, y = h[k]; if (oc && or) { a = (r - 1) * m + c + 1; b = (r + 1) * m + c - 1; } else if (oc) { a = k - 1; b = k + 1; } else if (or) { a = k - m; b = k + m; } if (oc || or) y = (h[a] + h[b]) / 2; if (t.L === 4) { const f = (i) => this.R.base(t.x + (i % m) * ds, -(t.d + ((i / m) | 0) * ds)); y = (f(a) + f(b)) / 2; }
      A[k * 4] = y - h[k]; if (norm) { for (let i = 0; i < 3; i++) q[i] = C[a * 3 + i] + C[b * 3 + i]; const l = 1 / Math.hypot(q[0], q[1], q[2]); for (let i = 0; i < 3; i++) A[k * 4 + 1 + i] = q[i] * l; }
    }
    const drop = ds * 0.8 + 0.4, full = (S, n) => { const Z = new S.constructor(verts * n); Z.set(S); this.rim.forEach((k, i) => { for (let e = 0; e < n; e++) Z[(w + i) * n + e] = S[k * n + e]; }); return Z; }; this.rim.forEach((k, i) => { const e = (w + i) * 3; P[e] = P[k * 3]; P[e + 1] = P[k * 3 + 1] - drop; P[e + 2] = P[k * 3 + 2]; A.copyWithin((w + i) * 4, k * 4, k * 4 + 4); });
    const g = (t.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    if (norm) { const nn = new Int16Array(w * 4); for (let i = 0; i < w; i++) for (let e = 0; e < 3; e++) nn[i * 4 + e] = nr[i * 3 + e] * 32767; g.setAttribute('normal', new THREE.BufferAttribute(full(nn, 4), 4, true)); g.setAttribute('aMorph', new THREE.BufferAttribute(A, 4)); }
    if (fine) { g.setAttribute('aData', new THREE.BufferAttribute(full(t.D, 4), 4)); const yy = new Uint8Array(w * 4); for (let i = 0; i < w * 4; i++) yy[i] = clamp(t.Y[i], 0, 1) * 255; g.setAttribute('aType', new THREE.BufferAttribute(full(yy, 4), 4, true)); }
    else if (!norm) { const mm = new Float32Array(verts); for (let i = 0; i < verts; i++) mm[i] = A[i * 4]; g.setAttribute('aMorph', new THREE.BufferAttribute(mm, 1)); }
    g.setIndex(this.index); g.boundingBox = new THREE.Box3(new THREE.Vector3(0, lo - drop, -t.S), new THREE.Vector3(t.S, hi, 0)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = (t.mesh = new THREE.Mesh(g, this.mats[t.L])); mesh.position.set(t.x, 0, -t.d); mesh.updateMatrix(); mesh.matrixWorld.copy(mesh.matrix); mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false; mesh.receiveShadow = fine; mesh.visible = false; mesh.renderOrder = fine ? 1 : 2; mesh.userData.shared = true; this.group.add(mesh);
    t.lo = lo; t.hi = hi; t.ready = true; t.H = null; if (t.L === 0) { t.h = h; t.n = nr; } else t.D = t.Y = null;
  }
  ensure(x, z) { const t = this.get(0, Math.floor(x / this.S0), Math.floor(-z / this.S0)); t.seen = this.frame; if (!t.ready) this.work(t, 0); return t; }

  /** Wybiera kafle do narysowania z tego miejsca i dosypuje brakujące; `ms`: ile czasu wolno zużyć w tej klatce. */
  update(p, ms = 3) {
    this.frame++; const Q = this.queue; Q.length = 0; const T = this.S0 * 2 ** TOP, n = 2, ci = Math.round(p.x / T), cj = Math.round(-p.z / T), draw = (this.draw ||= []), old = draw.slice(); draw.length = 0; this.miss = 0;
    const need = (t, d) => { t.seen = this.frame; if (!t.ready) { t.pri = d / this.range[t.L] - t.L * 0.02; Q.push(t); } return t.ready; };
    const go = (t) => {
      const d = this.dist(t, p); if (!need(t, d)) { this.miss++; return; } const r = t.L && this.range[t.L - 1];
      if (r && d < r * 1.2) { const c = (t.c ||= [0, 1, 2, 3].map((k) => this.get(t.L - 1, t.i * 2 + (k & 1), t.j * 2 + (k >> 1)))); let ok = true; for (let k = 0; k < 4; k++) { if (this.map.get(c[k].k) !== c[k]) c[k] = this.get(t.L - 1, t.i * 2 + (k & 1), t.j * 2 + (k >> 1)); if (!need(c[k], this.dist(c[k], p))) ok = false; } if (d < r) { if (ok) { for (const q of c) go(q); return; } this.miss++; } }
      draw.push(t);
    };
    for (let i = ci - n; i < ci + n; i++) for (let j = cj - n; j < cj + n; j++) go(this.get(TOP, i, j));
    for (const t of old) if (t.seen !== this.frame || !draw.includes(t)) t.mesh.visible = false; for (const t of draw) t.mesh.visible = true;
    if (Q.length) { Q.sort((a, b) => a.pri - b.pri); const end = performance.now() + ms; for (const t of Q) { if (!this.work(t, end) || performance.now() > end) break; } }
    if (this.map.size > this.max) { const L = [...this.map.values()].filter((t) => t.seen < this.frame - 30 && !(t.L === 0 && t === this.last)).sort((a, b) => a.seen - b.seen); for (const t of L.slice(0, Math.min(L.length, this.map.size - this.max))) this.drop(t); }
  }
  /** Dogenerowuje wszystko, co widać z punktu `p`. */
  async prime(p, tick, onProgress) { let top = 0; for (let k = 0; k < 400; k++) { this.update(p, 26); const left = this.queue.filter((t) => !t.ready).length; top = Math.max(top, left + this.map.size); if (!left && !this.miss) break; onProgress?.(1 - (left + 1) / (left + 30)); await tick(); } }
  /** Usuwa kafel; wspólny spis trójkątów zostaje. */
  drop(t) { if (t.mesh) { t.mesh.removeFromParent(); t.geo.index = t.ix || null; t.geo.dispose(); } this.map.delete(t.k); if (this.last === t) this.last = null; }

  /** Próbka terenu zgodna z widoczną siatką. */
  sample(x, z, out) {
    const { N, S0 } = this, d = -z; let t = this.last; if (!t || x < t.x || d < t.d || x >= t.x + S0 || d >= t.d + S0) { t = this.map.get(key(0, Math.floor(x / S0), Math.floor(d / S0))); if (!t || !t.ready) return this.direct(x, z, out); this.last = t; }
    const fc = (x - t.x) / DS, fr = (d - t.d) / DS, c = Math.min(fc | 0, N - 1), r = Math.min(fr | 0, N - 1), u = fc - c, v = fr - r, m = N + 1, i = r * m + c, j = i + m, h = t.h, n = t.n, Y = t.Y, D = t.D, a = (1 - u) * (1 - v), b = u * (1 - v), e = (1 - u) * v, f = u * v;
    out.h = u + v <= 1 ? h[i] + u * (h[i + 1] - h[i]) + v * (h[j] - h[i]) : h[j + 1] + (1 - u) * (h[j] - h[j + 1]) + (1 - v) * (h[i + 1] - h[j + 1]);
    const G = (A, s, o) => A[i * s + o] * a + A[(i + 1) * s + o] * b + A[j * s + o] * e + A[(j + 1) * s + o] * f, X = G(n, 3, 0), y = G(n, 3, 1), Z = G(n, 3, 2), l = 1 / Math.sqrt(X * X + y * y + Z * Z); out.nx = X * l; out.ny = y * l; out.nz = Z * l; out.d = d; out.o = D[i * 4]; out.groom = G(D, 4, 3); out.pw = G(Y, 4, 0); out.ic = G(Y, 4, 1); out.ru = G(Y, 4, 2);
    if (out.ru > 0.02) { bumpAt(x, z, out.ru, _b); out.h += _b.b; const gx = -out.nx / out.ny + _b.bx, gz = -out.nz / out.ny + _b.bz, q = Math.hypot(gx, 1, gz); out.nx = -gx / q; out.ny = 1 / q; out.nz = -gz / q; } return out;
  }
  /** Ta sama próbka policzona wprost z rzeźby, dla miejsc bez gotowego kafla (dalecy narciarze, budowanie obiektów). */
  direct(x, z, out) {
    const R = this.R, d = -z, c = Math.floor(x / DS), r = Math.floor(d / DS), u = x / DS - c, v = d / DS - r, H = (i, j) => R.at((c + i) * DS, -(r + j) * DS, _h).h; if (u + v <= 1) { const a = H(0, 0), b = H(1, 0), e = H(0, 1); out.h = a + u * (b - a) + v * (e - a); } else { const f = H(1, 1), e = H(0, 1), b = H(1, 0); out.h = f + (1 - u) * (e - f) + (1 - v) * (b - f); }
    const gx = (R.at(x + 2, z, _h).h - R.at(x - 2, z, _h).h) / 4, gz = (R.at(x, z + 2, _h).h - R.at(x, z - 2, _h).h) / 4, l = 1 / Math.sqrt(1 + gx * gx + gz * gz); out.nx = -gx * l; out.ny = l; out.nz = -gz * l; out.d = d; const q = R.at(x, z, _o); out.o = q.o; out.groom = q.groom; out.pw = q.pw; out.ic = q.ic; out.ru = q.ru; return out;
  }
  height(x, z) { const S0 = this.S0, t = this.map.get(key(0, Math.floor(x / S0), Math.floor(-z / S0))); if (t?.ready) return this.sample(x, z, _b2).h; const d = -z, R = this.R, c = Math.floor(x / DS), r = Math.floor(d / DS), u = x / DS - c, v = d / DS - r, H = (i, j) => R.at((c + i) * DS, -(r + j) * DS, _h).h; if (u + v <= 1) { const a = H(0, 0); return a + u * (H(1, 0) - a) + v * (H(0, 1) - a); } const f = H(1, 1); return f + (1 - u) * (H(0, 1) - f) + (1 - v) * (H(1, 0) - f); }
  splat() {}

  /** Wyłącza w najgęstszych kaflach prostokąt komórek, w którym rysuje się odkształcalny śnieg. Współrzędne są globalne: wiersz = odległość / 2 m, kolumna = x / 2 m. */
  hide(H) {
    const { N } = this, was = this.cut || new Map(), now = new Map();
    if (H) for (let j = Math.floor(H[0] / N); j <= Math.floor(H[1] / N); j++) for (let i = Math.floor(H[2] / N); i <= Math.floor(H[3] / N); i++) {
      const t = this.map.get(key(0, i, j)); if (!t?.ready) continue; const r0 = Math.max(0, H[0] - j * N), r1 = Math.min(N - 1, H[1] - j * N), c0 = Math.max(0, H[2] - i * N), c1 = Math.min(N - 1, H[3] - i * N), q = [r0, r1, c0, c1], o = was.get(t), A = (t.ix ||= new THREE.BufferAttribute(this.index.array.slice(), 1)).array, F = this.index.array; let lo = 1e9, hi = 0;
      const ed = (r, c, on) => { const k = (r * N + c) * 6; if (on) A.set(F.subarray(k, k + 6), k); else A.fill(F[k], k, k + 6); if (k < lo) lo = k; if (k + 6 > hi) hi = k + 6; };
      if (o) for (let r = o[0]; r <= o[1]; r++) for (let c = o[2]; c <= o[3]; c++) if (r < r0 || r > r1 || c < c0 || c > c1) ed(r, c, true);
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!o || r < o[0] || r > o[1] || c < o[2] || c > o[3]) ed(r, c, false);
      t.ix.clearUpdateRanges(); if (hi > lo) { t.ix.addUpdateRange(lo, hi - lo); t.ix.needsUpdate = true; } if (t.geo.index !== t.ix) t.geo.setIndex(t.ix); now.set(t, q);
    }
    for (const t of was.keys()) if (!now.has(t)) { t.ix = null; if (this.map.get(t.k) === t) t.geo.setIndex(this.index); } this.cut = now;
  }
  dispose() { for (const t of [...this.map.values()]) this.drop(t); for (const m of this.mats) m.dispose(); this.group.removeFromParent(); this.cut = null; }
}
const _b2 = {};

/** Wędrujący wycinek terenu 192 × 192 m w układzie, którego używa pole odkształceń śniegu. */
export class Patch {
  constructor(tiles) {
    this.T = tiles; const n = (this.nc = this.nr = 97), k = n * n; this.ds = DS; this.off = new Float32Array(n); this.cr = new Float32Array(n); this.h = new Float32Array(k); this.nx = new Float32Array(k); this.nz = new Float32Array(k); this.ru = new Float32Array(k); this.gData = new Float32Array(k * 4); this.gType = new Float32Array(k * 4); this.course = { d0: 0 }; this.ci = this.ri = null;
  }
  d(r) { return this.course.d0 + r * DS; }
  /** Przenosi wycinek, gdy narciarz zbliża się do jego brzegu; zwraca przesunięcie w komórkach albo null. */
  move(x, z) {
    const c = Math.round(x / DS) - 48, r = Math.round(-z / DS) - 48; if (this.ci !== null && Math.abs(c - this.ci) < 26 && Math.abs(r - this.ri) < 26) return null; const was = [this.ci, this.ri], { nc } = this, T = this.T, N = T.N, m = N + 1; this.ci = c; this.ri = r; this.course.d0 = r * DS; for (let i = 0; i < nc; i++) this.off[i] = (c + i) * DS;
    for (let j = 0; j < nc; j++) for (let i = 0; i < nc; i++) { const gc = c + i, gr = r + j, ti = Math.floor(gc / N), tj = Math.floor(gr / N); let t = this._t; if (!t || t.i !== ti || t.j !== tj) t = this._t = T.ensure(gc * DS + 0.5, -gr * DS - 0.5); const s = (gr - tj * N) * m + gc - ti * N, k = j * nc + i; this.h[k] = t.h[s]; this.nx[k] = t.n[s * 3]; this.nz[k] = t.n[s * 3 + 2]; this.ru[k] = t.Y[s * 4 + 2]; for (let e = 0; e < 4; e++) { this.gData[k * 4 + e] = t.D[s * 4 + e]; this.gType[k * 4 + e] = t.Y[s * 4 + e]; } } this._t = null;
    return was[0] === null ? [1e9, 1e9] : [c - was[0], r - was[1]];
  }
  hide(r0, r1, c0, c1) { this.T.hide([r0 + this.ri, r1 + this.ri, c0 + this.ci, c1 + this.ci]); }
  show() { this.T.hide(null); }
}
