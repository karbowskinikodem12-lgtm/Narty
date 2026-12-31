// Fizyka ubrań: kurtka, rękawy i nogawki to siatka cząstek z masą, która goni ciało. Działają na nią bezwładność, grawitacja,
// napór powietrza i trzepotanie, a trzymają ją szwy, nierozciągliwość materiału i kolizja z ciałem pod spodem.
// Wynik (przesunięcie i siła fałd) trafia do małej tekstury, z której shader odkształca siatkę modelu.
import * as THREE from 'three';
import { clamp, sat, smooth, lerp } from './util.js';

const NU = 12, H = 1 / 120, KB = 3; // cząstek w obwodzie, krok symulacji, kości na cząstkę
/**
 * Panele: rzędy od przyszycia do wolnego brzegu. `t`: położenie rzędu (wysokość albo droga wzdłuż ręki),
 * `out` i `inn`: ile centymetrów materiał może odstać od ciała i do niego przylgnąć, `m`: luz szwu.
 */
const PANELS = [
  { id: 'torso', t: [1.4, 1.27, 1.15, 1.03, 0.93, 0.84], out: [0, 0.8, 1.8, 3.2, 5, 7], inn: [0, 0.4, 0.8, 0.8, 0.4, 0.2] },
  { id: 'armL', arm: -1, t: [0, 0.13, 0.25, 0.35, 0.45, 0.55], out: [0, 1.6, 2.6, 2.8, 2.2, 0.4], inn: [0, 0.7, 1, 1, 0.8, 0.2] },
  { id: 'armR', arm: 1, t: [0, 0.13, 0.25, 0.35, 0.45, 0.55], out: [0, 1.6, 2.6, 2.8, 2.2, 0.4], inn: [0, 0.7, 1, 1, 0.8, 0.2] },
  { id: 'legL', leg: -1, t: [0.88, 0.75, 0.62, 0.5, 0.39, 0.28, 0.18], out: [0, 1.4, 2.6, 3, 3.6, 4.2, 4.6], inn: [0, 0.8, 1.4, 1.2, 1, 0.1, 0] },
  { id: 'legR', leg: 1, t: [0.88, 0.75, 0.62, 0.5, 0.39, 0.28, 0.18], out: [0, 1.4, 2.6, 3, 3.6, 4.2, 4.6], inn: [0, 0.8, 1.4, 1.2, 1, 0.1, 0] },
];
let NR = 0; for (const p of PANELS) { p.row = NR; p.n = p.t.length; NR += p.n; }
const N = NR * NU, TAU = Math.PI * 2, S0 = [0.179, 1.399, 0.031], E0 = [0.315, 1.113, 0], W0 = [0.401, 0.896, -0.083], L0 = [[0.096, 0.9, 0], [0.144, 0.476, 0.012], [0.177, 0.17, 0.045]];
const L1 = Math.hypot(E0[0] - S0[0], E0[1] - S0[1], E0[2] - S0[2]), L2 = Math.hypot(W0[0] - E0[0], W0[1] - E0[1], W0[2] - E0[2]);

/** Współrzędne punktu modelu na panelu: kąt wokół osi, droga wzdłuż niej i promień. */
function locate(P, x, y, z, o) {
  let cx = 0, cz = 0, t = y;
  if (P.arm) {
    const s = P.arm, a = [(S0[0]) * s, S0[1], S0[2]], b = [E0[0] * s, E0[1], E0[2]], c = [W0[0] * s, W0[1], W0[2]], u1 = [(b[0] - a[0]) / L1, (b[1] - a[1]) / L1, (b[2] - a[2]) / L1], u2 = [(c[0] - b[0]) / L2, (c[1] - b[1]) / L2, (c[2] - b[2]) / L2];
    const t1 = (x - a[0]) * u1[0] + (y - a[1]) * u1[1] + (z - a[2]) * u1[2], t2 = (x - b[0]) * u2[0] + (y - b[1]) * u2[1] + (z - b[2]) * u2[2], low = t1 > L1 && t2 > 0, u = low ? u2 : u1, q = low ? t2 : t1, g = low ? b : a; t = low ? L1 + t2 : Math.min(t1, L1);
    const dx = x - g[0] - u[0] * q, dy = y - g[1] - u[1] * q, dz = z - g[2] - u[2] * q, k = u[2], l = Math.sqrt(1 - k * k), e2 = [(u[0] * k) / l, (u[1] * k) / l, (k * k - 1) / l], e1 = [-(e2[1] * u[2] - e2[2] * u[1]), -(e2[2] * u[0] - e2[0] * u[2]), -(e2[0] * u[1] - e2[1] * u[0])]; // przód rękawa i kierunek w bok
    o.a = Math.atan2(dx * e1[0] + dy * e1[1] + dz * e1[2], dx * e2[0] + dy * e2[1] + dz * e2[2]); o.r = Math.hypot(dx, dy, dz); o.nx = dx / (o.r || 1); o.ny = dy / (o.r || 1); o.nz = dz / (o.r || 1); o.t = t; return o;
  }
  if (P.leg) { const s = P.leg, i = y > L0[1][1] ? 0 : 1, a = L0[i], b = L0[i + 1], k = clamp((a[1] - y) / (a[1] - b[1]), 0, 1); cx = lerp(a[0], b[0], k) * s; cz = lerp(a[2], b[2], k); }
  const dx = x - cx, dz = z - cz; o.a = Math.atan2(dx, -dz); o.r = Math.hypot(dx, dz); o.nx = dx / (o.r || 1); o.ny = 0; o.nz = dz / (o.r || 1); o.t = t; return o;
}
/** Ułamkowy numer rzędu dla położenia t. */
function rowOf(P, t) { const d = P.t[1] < P.t[0] ? -1 : 1; for (let i = 0; i < P.n - 1; i++) if ((P.t[i + 1] - t) * d >= 0) return i + clamp((t - P.t[i]) / (P.t[i + 1] - P.t[i]), 0, 1); return P.n - 1; }

const o = {}; let CAGE = null;
/** Klatka cząstek liczona raz z siatki stroju: punkt zaczepienia, normalna i wagi kości. */
export function buildCage(jacket, pants) {
  if (CAGE) return CAGE; const pos = new Float64Array(N * 3), nor = new Float64Array(N * 3), W = new Float64Array(N * 19), sum = new Float64Array(N);
  eachVertex(jacket, 0, (P, i, x, y, z, a) => add(P, x, y, z, a, i)); eachVertex(pants, 1, (P, i, x, y, z, a) => add(P, x, y, z, a, i));
  function add(P, x, y, z, a, i) {
    locate(P, x, y, z, o); const u = ((o.a / TAU + 1) % 1) * NU, v = rowOf(P, o.t), nx = o.nx, ny = o.ny, nz = o.nz, si = a.skinIndex, sw = a.skinWeight;
    for (let r = Math.max(0, Math.floor(v) - 0); r <= Math.min(P.n - 1, Math.floor(v) + 1); r++) for (let c = Math.floor(u); c <= Math.floor(u) + 1; c++) {
      const w = (1 - Math.abs(v - r)) * (1 - Math.abs(u - c)); if (w <= 0.02) continue; const k = (P.row + r) * NU + (c % NU), w2 = w * w; sum[k] += w2; pos[k * 3] += x * w2; pos[k * 3 + 1] += y * w2; pos[k * 3 + 2] += z * w2; nor[k * 3] += nx * w2; nor[k * 3 + 1] += ny * w2; nor[k * 3 + 2] += nz * w2;
      for (let j = 0; j < 4; j++) W[k * 19 + si.getComponent(i, j)] += sw.getComponent(i, j) * w2;
    }
  }
  const bi = new Uint8Array(N * KB), bw = new Float64Array(N * KB);
  for (let k = 0; k < N; k++) {
    if (!sum[k]) { const row = Math.floor(k / NU), n = [1, NU - 1, 2, NU - 2, 3, NU - 3].map((d) => row * NU + ((k + d) % NU)).find((q) => sum[q]) ?? k - NU; for (const [A, m] of [[pos, 3], [nor, 3], [W, 19]]) for (let j = 0; j < m; j++) A[k * m + j] = A[n * m + j]; sum[k] = sum[n] || 1; }
  }
  for (let k = 0; k < N; k++) {
    for (let j = 0; j < 3; j++) pos[k * 3 + j] /= sum[k]; const l = Math.hypot(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]) || 1; for (let j = 0; j < 3; j++) nor[k * 3 + j] /= l;
    const q = [...W.subarray(k * 19, k * 19 + 19)].map((w, i) => [w, i]).sort((a, b) => b[0] - a[0]).slice(0, KB), s = q.reduce((a, b) => a + b[0], 0) || 1; q.forEach(([w, i], j) => { bi[k * KB + j] = i; bw[k * KB + j] = w / s; });
  }
  return (CAGE = { pos, nor, bi, bw });
}
/** Do którego panelu należy wierzchołek stroju; rękaw albo tułów rozstrzygają wagi kości. */
function panelOf(kind, i, x, a) {
  let arm = 0, leg = 0; for (let j = 0; j < 4; j++) { const b = a.skinIndex.getComponent(i, j), w = a.skinWeight.getComponent(i, j); if (b >= 5 && b <= 8) arm += w; else if (b >= 11 && b <= 14) leg += w; }
  o.arm = arm; o.leg = leg; return kind === 0 ? (arm > 0.5 ? PANELS[x < 0 ? 1 : 2] : PANELS[0]) : PANELS[x < 0 ? 3 : 4];
}
function eachVertex(geo, kind, f) { const a = geo.attributes, p = a.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); f(panelOf(kind, i, x, a), i, x, p.getY(i), p.getZ(i), a); } }
/** Atrybut wierzchołków: kolumna, rząd, promień i waga (ujemna dla rękawów). */
export function clothAttribute(geo, kind, out, at) {
  eachVertex(geo, kind, (P, i, x, y, z) => {
    const arm = o.arm; locate(P, x, y, z, o); const v = rowOf(P, o.t); let w = 1;
    if (kind === 0) w = P.arm ? smooth(0.03, 0.16, o.t) : 1 - smooth(0.05, 0.5, arm); else w = smooth(0.9, 0.78, y) * smooth(0.0, 0.05, Math.abs(x));
    const k = (at + i) * 4; out[k] = o.a / TAU + 0.5 / NU + 1; out[k + 1] = (P.row + v + 0.5) / NR; out[k + 2] = Math.max(0.04, o.r); out[k + 3] = P.arm ? -Math.max(w, 1e-3) : Math.max(w, 1e-3);
  });
}

let ZERO = null; const half = (THREE.DataUtils || {}).toHalfFloat;
export const clothUniforms = () => ({ uCl: { value: 0 }, uClT: { value: (ZERO ||= Object.assign(new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType), { needsUpdate: true })) }, uPom: { value: new THREE.Vector3() }, uHair: { value: new THREE.Vector3() } });
/** Fragmenty shadera: odkształcenie wierzchołków po kościach, poprawka normalnych i fałdy tam, gdzie materiał się zgniata. */
export const CLOTH_GLSL = {
  vpars: `attribute vec4 aCl; varying vec4 vFo; uniform float uCl; uniform sampler2D uClT; uniform vec3 uPom, uHair;`,
  vmain: `vFo = vec4(0.0);
    if (uCl > 0.0) {
      if (rgn < 1.5 || (rgn > 21.5 && rgn < 22.5 && aCl.w != 0.0)) {
        float w = abs(aCl.w) * uCl; vec4 o = texture2D(uClT, aCl.xy); vec3 up = normalize((skinMatrix * vec4(aCl.w < 0.0 ? vec3(-sign(position.x) * 0.43, 0.9, 0.1) : vec3(0.0, 1.0, 0.0), 0.0)).xyz), n0 = normalize(objectNormal), tu = normalize(cross(n0, up)), tv = cross(tu, n0);
        vec2 du = vec2(${(0.6 / NU).toFixed(5)}, 0.0), dv = vec2(0.0, ${(0.5 / NR).toFixed(5)}); vec3 Ou = (texture2D(uClT, aCl.xy + du).xyz - texture2D(uClT, aCl.xy - du).xyz) * w / (${(TAU * 1.2 / NU).toFixed(5)} * aCl.z), Ov = (texture2D(uClT, aCl.xy - dv).xyz - texture2D(uClT, aCl.xy + dv).xyz) * w / 0.11;
        transformed += o.xyz * w; if (rgn > 21.5) transformed += n0 * 0.008; if (abs(rgn - 1.0) < 0.5) transformed -= n0 * 0.02 * smoothstep(0.82, 0.88, position.y);
        vec3 nn = normalize(n0 - tu * clamp(dot(n0, Ou), -0.8, 0.8) - tv * clamp(dot(n0, Ov), -0.8, 0.8)); vNormal = normalize(normalMatrix * nn); float an = aCl.x * 6.28319; vFo = vec4(cos(an), sin(an), aCl.y * ${(NR * 0.115).toFixed(4)}, o.a * abs(aCl.w));
      } else if (rgn > 25.5 && rgn < 26.5) transformed += uPom * smoothstep(1.755, 1.815, position.y); else if (rgn > 19.5 && rgn < 20.5) transformed += uHair * pow(smoothstep(1.575, 1.27, position.y), 1.4);
    }`,
  fpars: `varying vec4 vFo;
    float fold(vec4 f){ return sin(f.z * 105.0 + 2.1 * sin(f.x * 2.7 + f.z * 17.0) + 1.7 * sin(f.y * 3.9 - f.z * 9.0)) * 0.6 + sin(f.z * 61.0 - f.x * 4.2 + 1.9 * sin(f.y * 2.3)) * 0.4; }`,
  fnormal: `if (vFo.w > 0.02) { float k = vFo.w * (1.0 - smoothstep(0.004, 0.018, fwidth(vFo.z))); if (k > 0.01) { float h0 = fold(vFo) * 0.0062 * k; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; vec3 gr = sign(det) * (dFdx(h0) * r1 + dFdy(h0) * r2); normal = normalize(abs(det) * normal - gr); } }`,
};

/** Wahadełko na jednym punkcie (pompon, włosy). */
class Tail {
  constructor(k, c, max, wind, g) { Object.assign(this, { k, c, max, wind, g }); this.x = new THREE.Vector3(); this.v = new THREE.Vector3(); }
  step(h, acc, air) { const { x, v } = this; v.addScaledVector(x, -this.k * h).addScaledVector(acc, -h).addScaledVector(air, this.wind * h); v.y -= this.g * h; v.multiplyScalar(Math.exp(-this.c * h)); x.addScaledVector(v, h); const l = x.length(); if (l > this.max) { x.multiplyScalar(this.max / l); const n = v.dot(x) / (this.max * this.max); if (n > 0) v.addScaledVector(x, -n); } }
}

export class Cloth {
  /** `u`: uniformy materiału, `inv`: odwrotne macierze kości w pozie spoczynkowej. */
  constructor(cage, u, inv) {
    this.C = cage; this.u = u; this.inv = inv; this.x = new Float64Array(N * 3); this.px = new Float64Array(N * 3); this.A0 = new Float64Array(N * 3); this.A1 = new Float64Array(N * 3); this.nrm = new Float64Array(N * 3); this.M = new Float64Array(19 * 12); this.used = [...new Set(cage.bi)]; this.fresh = true; this.time = Math.random() * 9; this.acc = 0; this.air = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.v0 = new THREE.Vector3(); this.p0 = new THREE.Vector3(); this.a = new THREE.Vector3(); this.pom = new Tail(420, 7, 0.06, 1.6, 0); this.hair = new Tail(60, 4.5, 0.17, 3.2, 0); this.fold = new Float64Array(N);
    const out = (this.out = new Float64Array(N)), inn = (this.inn = new Float64Array(N)), D = cage.pos; for (const P of PANELS) for (let r = 0; r < P.n; r++) for (let c = 0; c < NU; c++) { const k = (P.row + r) * NU + c; out[k] = P.out[r] / 100; inn[k] = P.inn[r] / 100; }
    // więzy nierozciągliwości: wzdłuż rzędu i między rzędami
    const L = []; const add = (a, b) => L.push([a, b, Math.hypot(D[a * 3] - D[b * 3], D[a * 3 + 1] - D[b * 3 + 1], D[a * 3 + 2] - D[b * 3 + 2])]); for (const P of PANELS) for (let r = 1; r < P.n; r++) for (let c = 0; c < NU; c++) { const k = (P.row + r) * NU + c; add(k, (P.row + r) * NU + ((c + 1) % NU)); add(k - NU, k); }
    this.ca = Int32Array.from(L, (q) => q[0]); this.cb = Int32Array.from(L, (q) => q[1]); this.cl = Float64Array.from(L, (q) => q[2]); this.data = new Uint16Array(N * 4);
    this.tex = new THREE.DataTexture(this.data, NU, NR, THREE.RGBAFormat, THREE.HalfFloatType); Object.assign(this.tex, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true }); u.uClT.value = this.tex; u.uCl.value = 1;
  }
  /** `bones`: kości, `R`: obrót i `T`: położenie układu modelu w świecie, `wind`: wiatr w świecie. */
  step(dt, bones, R, T, wind) {
    if (!(dt > 0)) return; const { M, C, x, px, A0, A1, nrm } = this; m1.makeRotationFromQuaternion(R).setPosition(T);
    for (const b of this.used) { m2.compose(bones[b].position, bones[b].quaternion, ONE).multiply(this.inv[b]).premultiply(m1); const e = m2.elements, k = b * 12; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) M[k + c * 3 + r] = e[c * 4 + r]; }
    A0.set(A1); const D = C.pos, Q = C.nor, bi = C.bi, bw = C.bw;
    for (let k = 0; k < N; k++) {
      const X = D[k * 3], Y = D[k * 3 + 1], Z = D[k * 3 + 2], nx = Q[k * 3], ny = Q[k * 3 + 1], nz = Q[k * 3 + 2]; let a = 0, b = 0, c = 0, u = 0, v = 0, w = 0;
      for (let j = 0; j < KB; j++) { const f = bw[k * KB + j]; if (f < 1e-3) continue; const m = bi[k * KB + j] * 12; a += f * (M[m] * X + M[m + 3] * Y + M[m + 6] * Z + M[m + 9]); b += f * (M[m + 1] * X + M[m + 4] * Y + M[m + 7] * Z + M[m + 10]); c += f * (M[m + 2] * X + M[m + 5] * Y + M[m + 8] * Z + M[m + 11]); u += f * (M[m] * nx + M[m + 3] * ny + M[m + 6] * nz); v += f * (M[m + 1] * nx + M[m + 4] * ny + M[m + 7] * nz); w += f * (M[m + 2] * nx + M[m + 5] * ny + M[m + 8] * nz); }
      const l = 1 / (Math.hypot(u, v, w) || 1); A1[k * 3] = a; A1[k * 3 + 1] = b; A1[k * 3 + 2] = c; nrm[k * 3] = u * l; nrm[k * 3 + 1] = v * l; nrm[k * 3 + 2] = w * l;
    }
    const h0 = bones[4].position; _h.copy(h0).applyMatrix4(m1); // głowa: ruch pompona i włosów
    if (this.fresh || Math.abs(A1[0] - A0[0]) + Math.abs(A1[1] - A0[1]) + Math.abs(A1[2] - A0[2]) > 2.5 + 60 * dt) { x.set(A1); px.set(A1); A0.set(A1); this.fresh = false; this.p0.copy(_h); this.v0.set(0, 0, 0); this.acc = 0; }
    _v.copy(_h).sub(this.p0).divideScalar(dt); this.p0.copy(_h); this.a.lerp(_a.copy(_v).sub(this.v0).divideScalar(dt).clampLength(0, 90), 0.5); this.v0.copy(_v); this.air.copy(wind).sub(_v);
    const n = clamp(Math.round((dt + this.acc) / H), 1, 5); this.acc = clamp(dt + this.acc - n * H, -H, H); const h = Math.min(dt / n, 1 / 60), hh = h * h, { ca, cb, cl, out, inn } = this, nc = ca.length;
    for (let s = 1; s <= n; s++) {
      const al = s / n; this.time += h; const tm = this.time;
      for (let P = 0; P < 5; P++) { const p = PANELS[P]; for (let r = 1; r < p.n; r++) for (let c = 0; c < NU; c++) {
        const k = (p.row + r) * NU + c, i = k * 3, vx = (x[i] - px[i]) / h, vy = (x[i + 1] - px[i + 1]) / h, vz = (x[i + 2] - px[i + 2]) / h, wx = wind.x - vx, wy = wind.y - vy, wz = wind.z - vz, W = Math.sqrt(wx * wx + wy * wy + wz * wz), nx = nrm[i], ny = nrm[i + 1], nz = nrm[i + 2], wn = wx * nx + wy * ny + wz * nz;
        // napór: od strony wiatru dociska, po zawietrznej odrywa; luźny brzeg łapie powietrze i trzepocze falą biegnącą z prądem
        const lee = W > 0.1 ? wn / W : 0, free = r / (p.n - 1), om = 16 + W * 1.5, f = Math.sin(om * tm - r * 1.7 + c * 0.9 + P * 2.1) * 0.6 + Math.sin(om * 1.63 * tm - r * 2.4 - c * 1.3 + P) * 0.4, pr = Math.min(150, 0.2 * W * W) * (lee * 0.75 + 0.18 * free + f * (0.22 + 0.5 * sat(lee + 0.35)) * (0.35 + 0.65 * free));
        const dr = 0.12 * W, ax = nx * pr + wx * dr, ay = ny * pr + wy * dr - 9.81, az = nz * pr + wz * dr, dp = 1 - 2.2 * h; px[i] = x[i]; px[i + 1] = x[i + 1]; px[i + 2] = x[i + 2]; x[i] += vx * h * dp + ax * hh; x[i + 1] += vy * h * dp + ay * hh; x[i + 2] += vz * h * dp + az * hh;
      } }
      for (let q = 0; q < 2; q++) {
        for (let j = 0; j < nc; j++) { const a = ca[j] * 3, b = cb[j] * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d2 = dx * dx + dy * dy + dz * dz, L = cl[j] * 1.03; if (d2 <= L * L) continue; const d = Math.sqrt(d2), g = ((d - L) / d) * (out[ca[j]] ? 0.5 : 1), g2 = out[ca[j]] ? g : (d - L) / d; if (out[ca[j]]) { x[a] += dx * g; x[a + 1] += dy * g; x[a + 2] += dz * g; } x[b] -= dx * g2; x[b + 1] -= dy * g2; x[b + 2] -= dz * g2; }
        // szew trzyma w zasięgu luzu, a ciało pod spodem nie pozwala wejść do środka
        for (let k = 0; k < N; k++) { const i = k * 3, a = lerp(A0[i], A1[i], al), b = lerp(A0[i + 1], A1[i + 1], al), c = lerp(A0[i + 2], A1[i + 2], al), m = out[k]; if (!m) { x[i] = a; x[i + 1] = b; x[i + 2] = c; continue; } let dx = x[i] - a, dy = x[i + 1] - b, dz = x[i + 2] - c; const nx = nrm[i], ny = nrm[i + 1], nz = nrm[i + 2], dn = dx * nx + dy * ny + dz * nz, lo = -inn[k]; if (dn < lo) { const e = lo - dn; dx += nx * e; dy += ny * e; dz += nz * e; } const l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l > m) { const e = m / l; dx *= e; dy *= e; dz *= e; } x[i] = a + dx; x[i + 1] = b + dy; x[i + 2] = c + dz; }
      }
      this.pom.step(h, this.a, this.air); this.hair.step(h, this.a, this.air);
    }
    // przesunięcia w układzie modelu i fałdy ze zgniecenia materiału wzdłuż kończyny
    const e = m1.elements, d = this.data; for (let P = 0; P < 5; P++) { const p = PANELS[P]; for (let r = 0; r < p.n; r++) for (let c = 0; c < NU; c++) {
      const k = (p.row + r) * NU + c, i = k * 3, dx = x[i] - A1[i], dy = x[i + 1] - A1[i + 1], dz = x[i + 2] - A1[i + 2]; let f = 0; for (const q of [k - NU, k + NU]) { const row = Math.floor(q / NU); if (row < p.row || row >= p.row + p.n) continue; const j = q * 3, L = Math.hypot(D[j] - D[i], D[j + 1] - D[i + 1], D[j + 2] - D[i + 2]); f = Math.max(f, 1 - Math.hypot(x[j] - x[i], x[j + 1] - x[i + 1], x[j + 2] - x[i + 2]) / L); }
      const g = (this.fold[k] += (smooth(0.02, 0.38, f) - this.fold[k]) * 0.35), t = k * 4; d[t] = half(e[0] * dx + e[1] * dy + e[2] * dz); d[t + 1] = half(e[4] * dx + e[5] * dy + e[6] * dz); d[t + 2] = half(e[8] * dx + e[9] * dy + e[10] * dz); d[t + 3] = half(g);
    } } this.tex.needsUpdate = true;
    const loc = (a, b) => b.set(e[0] * a.x + e[1] * a.y + e[2] * a.z, e[4] * a.x + e[5] * a.y + e[6] * a.z, e[8] * a.x + e[9] * a.y + e[10] * a.z); loc(this.pom.x, this.u.uPom.value); loc(this.hair.x, this.u.uHair.value);
  }
  dispose() { this.tex.dispose(); }
}
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), _h = new THREE.Vector3(), _v = new THREE.Vector3(), _a = new THREE.Vector3();
