// Tkanina: kurtka, rękawy i nogawki to siatka cząstek z masą połączonych więzami (Verlet + więzy położenia). Materiał nie rozciąga się,
// stawia opór ścinaniu i zginaniu, a poza szwami jest swobodny: ciągnie go grawitacja, własna bezwładność i powietrze.
// Zderza się z ciałem pod spodem, z udami, tułowiem, drugą nogą i śniegiem. Paski i ściągacze to osobne sznury z tą samą fizyką.
// Wynik (przesunięcie i siła fałd) trafia do małej tekstury, z której shader odkształca siatkę modelu.
import * as THREE from 'three';
import { clamp, sat, smooth, lerp } from './util.js';

const NU = 16, KB = 3; // cząstek w obwodzie, kości na cząstkę
/**
 * Panele: rzędy od przyszycia do wolnego brzegu. `t`: położenie rzędu (wysokość albo droga wzdłuż ręki), `out`: jak daleko materiał
 * może odejść od kroju, `inn`: ile luzu jest między ubraniem a ciałem (cm), `cut`: zapas materiału w obwodzie, `mem`: sztywność ocieplenia,
 * `D`: grubość kończyny, od której zależy częstość wirów powietrza.
 */
const PANELS = [
  { id: 'torso', D: 0.4, t: [1.42, 1.32, 1.22, 1.12, 1.03, 0.95, 0.89, 0.835], out: [0, 2, 3.5, 5, 7, 9, 11, 13], inn: [0, 0.8, 1.2, 1.4, 1.7, 2, 2.2, 2.2], cut: [1, 1.01, 1.015, 1.02, 1.03, 1.04, 1.05, 1.06], mem: [0, 700, 420, 300, 200, 140, 90, 70] },
  { id: 'armL', arm: -1, D: 0.13, t: [0, 0.09, 0.18, 0.26, 0.33, 0.4, 0.47, 0.55], out: [0, 2, 3.4, 4.4, 4.6, 2.6, 0.5, 0.2], inn: [0, 1, 1.6, 1.8, 1.8, 1.4, 0.8, 0.4], cut: [1, 1.03, 1.06, 1.08, 1.08, 1.07, 1.04, 1], mem: [0, 520, 260, 180, 160, 180, 260, 900] },
  { id: 'armR', arm: 1 },
  { id: 'legL', leg: -1, D: 0.2, t: [0.88, 0.78, 0.69, 0.6, 0.51, 0.42, 0.34, 0.26, 0.18], out: [0, 1.2, 3.4, 4.6, 5.4, 6, 6.6, 7, 7.4], inn: [0, 1.6, 2.4, 2.4, 1.6, 1.8, 1, 0.5, 0.5], cut: [1, 1.03, 1.05, 1.07, 1.08, 1.09, 1.1, 1.1, 1.1], mem: [0, 480, 260, 180, 170, 140, 110, 90, 80] },
  { id: 'legR', leg: 1 },
];
for (const [i, j] of [[2, 1], [4, 3]]) PANELS[i] = { ...PANELS[j], ...PANELS[i] };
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
export function buildCage(jacket, pants, boots = []) {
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
  // luz: odległość materiału od tego, co jest pod spodem (but w nogawce, spodnie pod kurtką)
  const under = new Float64Array(N), rad = new Float64Array(N), put = (P, x, y, z) => { locate(P, x, y, z, o); const v = rowOf(P, o.t), u = ((o.a / TAU + 1) % 1) * NU; if (Math.abs(o.t - P.t[Math.round(v)]) > 0.06) return; for (const c of [Math.floor(u), Math.floor(u) + 1]) { const k = (P.row + Math.round(v)) * NU + (c % NU); under[k] = Math.max(under[k], o.r); } };
  for (const g of boots) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) put(PANELS[p.getX(i) < 0 ? 3 : 4], p.getX(i), p.getY(i), p.getZ(i)); } { const p = pants.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.88) put(PANELS[0], p.getX(i), p.getY(i), p.getZ(i)); }
  for (const P of PANELS) for (let r = 0; r < P.n; r++) for (let c = 0; c < NU; c++) { const k = (P.row + r) * NU + c; locate(P, pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2], o); rad[k] = o.r; }
  return (CAGE = { pos, nor, bi, bw, under, rad });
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
        vec2 du = vec2(${(0.6 / NU).toFixed(5)}, 0.0), dv = vec2(0.0, ${(0.5 / NR).toFixed(5)}); vec3 Ou = (texture2D(uClT, aCl.xy + du).xyz - texture2D(uClT, aCl.xy - du).xyz) * w / (${(TAU * 1.2 / NU).toFixed(5)} * aCl.z), Ov = (texture2D(uClT, aCl.xy - dv).xyz - texture2D(uClT, aCl.xy + dv).xyz) * w / 0.088;
        transformed += o.xyz * w; if (rgn > 21.5) transformed += n0 * 0.008; if (abs(rgn - 1.0) < 0.5) transformed -= n0 * 0.02 * smoothstep(0.82, 0.88, position.y);
        vec3 nn = normalize(n0 - tu * clamp(dot(n0, Ou), -0.8, 0.8) - tv * clamp(dot(n0, Ov), -0.8, 0.8)); vNormal = normalize(normalMatrix * nn); float an = aCl.x * 6.28319; vFo = vec4(cos(an), sin(an), aCl.y * ${(NR * 0.088).toFixed(4)}, o.a * abs(aCl.w));
      } else if (rgn > 25.5 && rgn < 26.5) transformed += uPom * smoothstep(1.755, 1.815, position.y); else if (rgn > 19.5 && rgn < 20.5) transformed += uHair * pow(smoothstep(1.575, 1.27, position.y), 1.4);
    }`,
  fpars: `varying vec4 vFo;
    float fold(vec4 f){ return sin(f.z * 105.0 + 2.1 * sin(f.x * 2.7 + f.z * 17.0) + 1.7 * sin(f.y * 3.9 - f.z * 9.0)) * 0.6 + sin(f.z * 61.0 - f.x * 4.2 + 1.9 * sin(f.y * 2.3)) * 0.4; }`,
  fnormal: `if (vFo.w > 0.02) { float k = vFo.w * (1.0 - smoothstep(0.004, 0.018, fwidth(vFo.z))); if (k > 0.01) { float h0 = fold(vFo) * 0.0044 * k; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; vec3 gr = sign(det) * (dFdx(h0) * r1 + dFdy(h0) * r2); normal = normalize(abs(det) * normal - gr); } }`,
};

/** Krój: luz kurtki i spodni oraz dłuższy dół kurtki. Ten sam kod liczy kształt na ekranie i w mapie cienia. */
/** Narta wygina się tak samo jak belka w fizyce (phys/ski.js): `uFlexF`, `uFlexR` to jej krzywa. Zwraca podniesienie, nachylenie i skrócenie rzutu wzdłuż narty. */
export const SKI_GLSL = { vars: `uniform vec3 uFlexF[2]; uniform vec2 uFlexR[2]; uniform vec4 uTwist;
vec3 skiFlex(vec3 p) { bool f = p.z < 0.0, l = p.x < 0.0; float s = f ? -0.17 - p.z : p.z - 0.19; if (s <= 0.0) return vec3(0.0); float m = f ? 0.71 : 0.45, q = min(s, m); vec3 c = f ? (l ? uFlexF[0] : uFlexF[1]) : vec3(l ? uFlexR[0] : uFlexR[1], 0.0);
  float u = q * q * (c.x + q * (c.y + q * c.z)), d = q * (2.0 * c.x + q * (3.0 * c.y + 4.0 * q * c.z)), w = l ? (f ? uTwist.x : uTwist.y) : (f ? uTwist.z : uTwist.w); return vec3(u + d * (s - q) + (p.x + (l ? 0.1768 : -0.1768)) * w * min(1.0, s / m), f ? -d : d, d * d * s / 6.0); }\n`,
  normal: 'if (abs(rgn - 8.5) < 0.6) { float sl = skiFlex(position).y; objectNormal = normalize(vec3(objectNormal.x, objectNormal.y + sl * objectNormal.z, objectNormal.z - sl * objectNormal.y)); }', pos: 'if (abs(rgn - 8.5) < 0.6) { vec3 b = skiFlex(position); transformed.y += b.x; transformed.z -= sign(position.z) * b.z; }' };
export const FIT_GLSL = `if (rgn < 1.5 || abs(rgn - 24.0) < 0.5) { float fm = smoothstep(0.24, 0.42, position.y) * smoothstep(1.47, 1.36, position.y); transformed += objectNormal * (uBuild + (rgn < 0.5 ? uFit.x : rgn < 1.5 ? uFit.y * smoothstep(0.85, 0.67, position.y) : 0.0)) * fm; if (rgn < 0.5) { float hem = uFit.z * smoothstep(0.31, 0.27, abs(position.x)); transformed.y -= hem * smoothstep(1.04, 0.83, position.y); transformed.xz += normalize(objectNormal.xz + 1e-4) * hem * 0.75 * smoothstep(1.0, 0.84, position.y); } else if (rgn < 1.5) transformed -= objectNormal * uFit.z * 0.55 * smoothstep(0.72, 0.81, position.y); }`;

/** Wahadełko na jednym punkcie (pompon, włosy). */
class Tail {
  constructor(k, c, max, wind, g) { Object.assign(this, { k, c, max, wind, g }); this.x = new THREE.Vector3(); this.v = new THREE.Vector3(); }
  step(h, acc, air) { const { x, v } = this; v.addScaledVector(x, -this.k * h).addScaledVector(acc, -h).addScaledVector(air, this.wind * h); v.y -= this.g * h; v.multiplyScalar(Math.exp(-this.c * h)); x.addScaledVector(v, h); const l = x.length(); if (l > this.max) { x.multiplyScalar(this.max / l); const n = v.dot(x) / (this.max * this.max); if (n > 0) v.addScaledVector(x, -n); } }
}

/** Kapsuły ciała, z którymi zderza się materiał: [kość początku, kość końca, promień początku i końca]. */
export const CAPS = [[11, 13, 0.134, 0.102], [12, 14, 0.134, 0.102], [13, 15, 0.082, 0.078], [14, 16, 0.082, 0.078]], TORSO = [[2, 0.185, 0.128, -0.018, -0.3, 0.16], [0, 0.185, 0.145, -0.015, -0.12, 0.14]];
/** Które rzędy z czym się zderzają: dół kurtki z udami, a nogawka z drugą nogą. */
const HITS = [[0, 4, [0, 1]], [3, 2, [1, 3]], [4, 2, [0, 2]]];
/** Strojenie: napór (q, najwyżej qm), część stała i wirowa, sztywność ocieplenia, tłumienie. */
export const TUNEC = { q: 0.3, qm: 190, st: 0.2, fl: 0.9, mem: 1, dm: 0.55, dp: 1.6, dr: 0.02 };
/** Dokładność zależna od odległości kamery: krok symulacji, liczba powtórzeń więzów, zderzenia między częściami. */
export const CLOTH_LOD = [{ d: 11, h: 1 / 120, it: 2, hit: true }, { d: 26, h: 1 / 60, it: 2, hit: true }, { d: 48, h: 1 / 60, it: 1, hit: false }];

for (const P of PANELS) P.dm = P.mem.map((g) => TUNEC.dm * Math.sqrt(g * TUNEC.mem));

export class Cloth {
  /** `u`: uniformy materiału, `inv`: odwrotne macierze kości w pozie spoczynkowej, `cords`: paski i ściągacze. */
  constructor(cage, u, inv, cords = null) {
    const F = (n) => new Float64Array(n); Object.assign(this, { C: cage, u, inv, cords, x: F(N * 3), px: F(N * 3), A0: F(N * 3), A1: F(N * 3), Aw: F(N * 3), Dl: F(NU * 3), De: F(NU * 3), nrm: F(N * 3), nw: F(N * 3), M: F(19 * 12), fold: F(N), Q: F(N * 3), cap0: F(CAPS.length * 6), cap1: F(CAPS.length * 6), used: [...new Set([...cage.bi, 0, 2, 4, 11, 12, 13, 14, 15, 16])], fresh: true, time: Math.random() * 9, acc: 0, k: 1, ph: F(5), hits: 0 });
    for (const n of ['air', 'vel', 'v0', 'p0', 'a']) this[n] = new THREE.Vector3(); this.pom = new Tail(420, 7, 0.06, 1.6, 0); this.hair = new Tail(60, 4.5, 0.17, 3.2, 0);
    const out = (this.out = F(N)), inn = (this.inn = F(N)), mem = (this.mem = F(N)), D = cage.pos;
    for (const P of PANELS) for (let r = 0; r < P.n; r++) for (let c = 0; c < NU; c++) { const k = (P.row + r) * NU + c, gap = cage.under[k] ? cage.rad[k] - cage.under[k] - 0.007 : 9; out[k] = P.out[r] / 100; inn[k] = clamp(gap, -0.02, P.inn[r] / 100); /* ujemny luz: but jest grubszy niż nogawka, więc materiał musi się na nim rozepchnąć */ mem[k] = P.mem[r]; }
    // więzy: nić wzdłuż i w poprzek (nie rozciąga się), ścinanie po przekątnych i zginanie co drugi rząd
    const L = [], len = (a, b) => Math.hypot(D[a * 3] - D[b * 3], D[a * 3 + 1] - D[b * 3 + 1], D[a * 3 + 2] - D[b * 3 + 2]), add = (a, b, slack, k, lo) => { const l = len(a, b); if (l > 1e-4) L.push([a, b, l * slack, k, l * lo]); };
    for (const P of PANELS) for (let r = 1; r < P.n; r++) for (let c = 0; c < NU; c++) { const w = P.row + r, k = w * NU + c, e = w * NU + ((c + 1) % NU), m = Math.sqrt(P.cut[r]); add(k, e, P.cut[r], 1, 0.55); add(k - NU, k, 1.02, 1, 0.35); add(k - NU, e, 1.03 * m, 0.45, 0); add(e - NU, k, 1.03 * m, 0.45, 0); if (r > 1) add(k - 2 * NU, k, 1.05, 0, 0.72); if (c % 2 === r % 2) add(k, w * NU + ((c + 2) % NU), 1.2, 0, 0.8); }
    this.rest = F(N).fill(1); for (const P of PANELS) for (let r = 1; r < P.n; r++) for (let c = 0; c < NU; c++) { const k = (P.row + r) * NU + c; this.rest[k] = len(k - NU, k); }
    this.ca = Int32Array.from(L, (q) => q[0] * 3); this.cb = Int32Array.from(L, (q) => q[1] * 3); this.cl = Float64Array.from(L, (q) => q[2]); this.ck = Float64Array.from(L, (q) => q[3]); this.cm = Float64Array.from(L, (q) => q[4]); this.ce = F(L.length); this.hoop = F(NR); this.ring = []; L.forEach(([a, b, , k], j) => { if (k === 1 && Math.floor(a / NU) === Math.floor(b / NU)) this.ring.push([j, Math.floor(a / NU)]); }); this.wa = Float64Array.from(L, (q) => (out[q[0]] ? (out[q[1]] ? 0.5 : 1) : 0)); this.data = new Uint16Array(N * 4);
    this.tex = new THREE.DataTexture(this.data, NU, NR, THREE.RGBAFormat, THREE.HalfFloatType); Object.assign(this.tex, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true }); u.uClT.value = this.tex; u.uCl.value = 1;
  }
  /** Położenie kości i zaczepów materiału w świecie. */
  skin(bones, R, T) {
    const { M, C, A0, A1, nrm, cap0, cap1 } = this; m1.makeRotationFromQuaternion(R).setPosition(T);
    for (const b of this.used) { m2.compose(bones[b].position, bones[b].quaternion, ONE); m2.premultiply(m1); if (b === 0 || b === 2) (b ? this.B2 ||= new THREE.Matrix4() : this.B0 ||= new THREE.Matrix4()).copy(m2); m2.multiply(this.inv[b]); const e = m2.elements, k = b * 12; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) M[k + c * 3 + r] = e[c * 4 + r]; }
    A0.set(A1); cap0.set(cap1); CAPS.forEach(([a, b], i) => { _v.copy(bones[a].position); if (i < 2) _v.add(_a.set(0, 0, -0.022).applyQuaternion(bones[a].quaternion)); /* udo jest grubsze z przodu */ _v.applyMatrix4(m1).toArray(cap1, i * 6); _v.copy(bones[b].position); if (i > 1) _v.add(_a.set(0, 0.09, 0).applyQuaternion(bones[b - 2].quaternion)); _v.applyMatrix4(m1).toArray(cap1, i * 6 + 3); });
    const D = C.pos, Q = C.nor, bi = C.bi, bw = C.bw;
    for (let k = 0; k < N; k++) {
      const X = D[k * 3], Y = D[k * 3 + 1], Z = D[k * 3 + 2], nx = Q[k * 3], ny = Q[k * 3 + 1], nz = Q[k * 3 + 2]; let a = 0, b = 0, c = 0, u = 0, v = 0, w = 0;
      for (let j = 0; j < KB; j++) { const f = bw[k * KB + j]; if (f < 1e-3) continue; const m = bi[k * KB + j] * 12; a += f * (M[m] * X + M[m + 3] * Y + M[m + 6] * Z + M[m + 9]); b += f * (M[m + 1] * X + M[m + 4] * Y + M[m + 7] * Z + M[m + 10]); c += f * (M[m + 2] * X + M[m + 5] * Y + M[m + 8] * Z + M[m + 11]); u += f * (M[m] * nx + M[m + 3] * ny + M[m + 6] * nz); v += f * (M[m + 1] * nx + M[m + 4] * ny + M[m + 7] * nz); w += f * (M[m + 2] * nx + M[m + 5] * ny + M[m + 8] * nz); }
      const l = 1 / (Math.sqrt(u * u + v * v + w * w) || 1); A1[k * 3] = a; A1[k * 3 + 1] = b; A1[k * 3 + 2] = c; nrm[k * 3] = u * l; nrm[k * 3 + 1] = v * l; nrm[k * 3 + 2] = w * l;
    }
    this.Aw.set(A1); this.drape();
  }
  /**
   * Dół kurtki: przód idzie za uniesionym udem, a tył za miednicą, więc sam krój po kościach robi na boku ostry róg.
   * Materiał rozkłada tę różnicę na cały obwód. Wygładzane jest tylko odejście od miednicy, więc kurtka się przy tym nie kurczy.
   */
  drape() {
    const { M, C, A1, Dl, De } = this, D = C.pos, P = PANELS[0]; for (let r = 3; r < P.n; r++) {
      const w = P.row + r, s = [0.3, 0.45, 0.6, 0.72, 0.8][r - 3], o0 = w * NU * 3; for (let c = 0; c < NU; c++) { const i = o0 + c * 3, X = D[i], Y = D[i + 1], Z = D[i + 2]; for (let j = 0; j < 3; j++) { const m = M[j] * X + M[3 + j] * Y + M[6 + j] * Z + M[9 + j]; De[c * 3 + j] = m; Dl[c * 3 + j] = A1[i + j] - m; } }
      for (let q = 0; q < 4; q++) for (let j = 0; j < 3; j++) { const f = Dl[j]; let p = Dl[(NU - 1) * 3 + j]; for (let c = 0; c < NU; c++) { const v = Dl[c * 3 + j], n = c < NU - 1 ? Dl[c * 3 + 3 + j] : f; Dl[c * 3 + j] = v + s * ((p + n) * 0.5 - v) * 0.7; p = v; } }
      for (let c = 0; c < NU * 3; c++) A1[o0 + c] = De[c] + Dl[c];
    }
  }
  /**
   * `bones`: kości, `R`: obrót i `T`: położenie układu modelu w świecie, `wind`: wiatr w świecie, `dist`: odległość kamery,
   * `floor`: śnieg pod leżącym narciarzem jako {p, n}, `lo`: słabsze urządzenie.
   */
  step(dt, bones, R, T, wind, { dist = 0, floor = null, lo = false } = {}) {
    if (!(dt > 0)) return; let q = 0; while (q < 3 && dist > CLOTH_LOD[q].d) q++; if (lo && q < 1) q = 1; this.lod = q;
    this.k = clamp(this.k + (q > 2 ? -dt : dt) * 3, 0, 1); this.u.uCl.value = this.k; if (this.cords) this.cords.mesh.visible = this.k > 0.4; if (this.k <= 0) { this.fresh = true; return; } const Z = CLOTH_LOD[Math.min(q, 2)];
    this.skin(bones, R, T); const { x, px, A0, A1, nrm, nw, ca, cb, cl, ck, cm, ce, wa, out, inn, mem } = this, nc = ca.length;
    _h.copy(bones[4].position).applyMatrix4(m1); // głowa: ruch pompona i włosów
    if (this.fresh || Math.abs(A1[0] - A0[0]) + Math.abs(A1[1] - A0[1]) + Math.abs(A1[2] - A0[2]) > 2.5 + 60 * dt) { x.set(A1); px.set(A1); A0.set(A1); this.cap0.set(this.cap1); this.fresh = false; this.p0.copy(_h); this.v0.set(0, 0, 0); this.acc = 0; this.cords?.reset(); }
    _v.copy(_h).sub(this.p0).divideScalar(dt); this.p0.copy(_h); this.a.lerp(_a.copy(_v).sub(this.v0).divideScalar(dt).clampLength(0, 90), 0.5); this.v0.copy(_v); this.air.copy(wind).sub(_v);
    // zgięty łokieć albo kolano potrzebuje dłuższej drogi po zewnętrznej stronie: długość nici nigdy nie jest krótsza niż ciało pod nią
    for (let j = 0; j < nc; j++) { const a = ca[j], b = cb[j], l = cl[j], dx = A1[b] - A1[a], dy = A1[b + 1] - A1[a + 1], dz = A1[b + 2] - A1[a + 2], d2 = dx * dx + dy * dy + dz * dz; ce[j] = d2 > l * l ? Math.sqrt(d2) : l; }
    const hoop = this.hoop; hoop.fill(0); for (const [j, r] of this.ring) hoop[r] += ce[j];
    // normalne prawdziwej, odkształconej powierzchni: na nie działa powietrze
    for (const p of PANELS) for (let r = 1; r < p.n; r++) for (let c = 0; c < NU; c++) { const w = p.row + r, i = (w * NU + c) * 3, a = (w * NU + ((c + 1) % NU)) * 3, b = (w * NU + ((c + NU - 1) % NU)) * 3, d = r < p.n - 1 ? i + NU * 3 : i, u = i - NU * 3, ax = x[a] - x[b], ay = x[a + 1] - x[b + 1], az = x[a + 2] - x[b + 2], bx = x[d] - x[u], by = x[d + 1] - x[u + 1], bz = x[d + 2] - x[u + 2]; let X = ay * bz - az * by, Y = az * bx - ax * bz, V = ax * by - ay * bx; const s = X * nrm[i] + Y * nrm[i + 1] + V * nrm[i + 2] < 0 ? -1 : 1, l = s / (Math.sqrt(X * X + Y * Y + V * V) || 1); X *= l; Y *= l; V *= l; X = X * 0.6 + nrm[i] * 0.4; Y = Y * 0.6 + nrm[i + 1] * 0.4; V = V * 0.6 + nrm[i + 2] * 0.4; const m = 1 / (Math.sqrt(X * X + Y * Y + V * V) || 1); nw[i] = X * m; nw[i + 1] = Y * m; nw[i + 2] = V * m; }
    const n = clamp(Math.round((dt + this.acc) / Z.h), 1, 5); this.acc = clamp(dt + this.acc - n * Z.h, -Z.h, Z.h); const h = Math.min(dt / n, 1 / 45), hh = h * h, dp = Math.exp(-TUNEC.dp * h); this.hits = 0; const Q = this.Q, hi = 1 / h, di = 1 / dt; Q.set(A0);
    for (let s = 1; s <= n; s++) {
      const al = s / n; this.time += h;
      const { x: ux, y: uy, z: uz } = wind; for (let P = 0; P < 5; P++) {
        const p = PANELS[P], m0 = (p.row + p.n - 2) * NU * 3, W0 = Math.hypot(wind.x - (x[m0] - px[m0]) / h, wind.y - (x[m0 + 1] - px[m0 + 1]) / h, wind.z - (x[m0 + 2] - px[m0 + 2]) / h); this.ph[P] += h * Math.min(62, (TAU * 0.2 * W0) / p.D + 2); const om = this.ph[P]; // wiry za ciałem: częstość rośnie z prędkością i maleje z grubością
        for (let r = 1; r < p.n; r++) { const free = r / (p.n - 1), s1 = Math.sin(om - r * 1.1), c1 = Math.cos(om - r * 1.1), s2 = Math.sin(om * 0.61 - r * 1.7 + P), c2 = Math.cos(om * 0.61 - r * 1.7 + P); for (let c = 0; c < NU; c++) {
          const k = (p.row + r) * NU + c, i = k * 3, vx = (x[i] - px[i]) * hi, vy = (x[i + 1] - px[i + 1]) * hi, vz = (x[i + 2] - px[i + 2]) * hi, wx = ux - vx, wy = uy - vy, wz = uz - vz, W = Math.sqrt(wx * wx + wy * wy + wz * wz) + 1e-6, nx = nw[i], ny = nw[i + 1], nz = nw[i + 2], wn = (wx * nx + wy * ny + wz * nz) / W;
          // rozkład ciśnienia na opływanym ciele: od czoła dociska, na bokach zasysa najmocniej, z tyłu słabiej, ale tam szarpią wiry
          const cp = wn < 0 ? lerp(-0.62, 1, wn * wn) : lerp(-0.62, -0.34, wn), vort = (s1 * CO[c] + c1 * SI[c]) * 0.62 + (s2 * CO2[c] + c2 * SI2[c]) * 0.38, q0 = Math.min(TUNEC.qm, TUNEC.q * W * W), pr = q0 * ((-cp + 0.12 * free) * TUNEC.st + vort * TUNEC.fl * (0.3 + 0.7 * sat(wn + 0.5)) * (0.25 + 0.75 * free)), dr = TUNEC.dr * W;
          // ocieplenie i krój: miękka sprężyna przywraca kształt, więc po szarpnięciu materiał wraca płynnie
          const g = mem[k] * TUNEC.mem, ax0 = Q[i] - x[i], ay0 = Q[i + 1] - x[i + 1], az0 = Q[i + 2] - x[i + 2], bx = (A1[i] - A0[i]) * di, by = (A1[i + 1] - A0[i + 1]) * di, bz = (A1[i + 2] - A0[i + 2]) * di, dm = p.dm[r];
          px[i] = x[i]; px[i + 1] = x[i + 1]; px[i + 2] = x[i + 2]; x[i] += vx * h * dp + (nx * pr + wx * dr + ax0 * g + (bx - vx) * dm) * hh; x[i + 1] += vy * h * dp + (ny * pr + wy * dr - 9.81 + ay0 * g + (by - vy) * dm) * hh; x[i + 2] += vz * h * dp + (nz * pr + wz * dr + az0 * g + (bz - vz) * dm) * hh;
        } }
      }
      for (let i = 0; i < N * 3; i++) Q[i] = A0[i] + (A1[i] - A0[i]) * al; for (const p of PANELS) for (let i = p.row * NU * 3, e = i + NU * 3; i < e; i++) x[i] = Q[i]; // szew idzie z ciałem
      for (let q2 = 0; q2 < Z.it; q2++) {
        for (let w = 0; w < nc; w++) { const j = q2 & 1 ? nc - 1 - w : w, a = ca[j], b = cb[j], dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d2 = dx * dx + dy * dy + dz * dz, L = ce[j], lo2 = cm[j]; let g; if (d2 > L * L && ck[j]) { const d = Math.sqrt(d2); g = ((d - L) / d) * ck[j]; } else if (lo2 && d2 < lo2 * lo2) { const d = Math.sqrt(d2) + 1e-9; g = ((d - lo2) / d) * 0.12; } else continue; const wj = wa[j], ga = g * wj, gb = g * (1 - wj); x[a] += dx * ga; x[a + 1] += dy * ga; x[a + 2] += dz * ga; x[b] -= dx * gb; x[b + 1] -= dy * gb; x[b + 2] -= dz * gb; }
        // obwód: nić dookoła nie rozciąga się jako całość, więc napór powietrza nie nadmuchuje nogawki ani kurtki
        for (let r = 0; r < NR; r++) {
          if (!out[r * NU]) continue; const o0 = r * NU * 3, o1 = o0 + NU * 3; let l = 0, cx = 0, cy = 0, cz = 0; for (let i = o0, p = o1 - 3; i < o1; p = i, i += 3) { const a = x[i], b = x[i + 1], c = x[i + 2], da = a - x[p], db = b - x[p + 1], dc = c - x[p + 2]; l += Math.sqrt(da * da + db * db + dc * dc); cx += a; cy += b; cz += c; }
          const L = this.hoop[r]; if (l <= L) continue; const g = 1 - L / l; cx /= NU; cy /= NU; cz /= NU; for (let i = o0; i < o1; i += 3) { x[i] += (cx - x[i]) * g; x[i + 1] += (cy - x[i + 1]) * g; x[i + 2] += (cz - x[i + 2]) * g; }
        }
        // ciało pod spodem nie wpuszcza materiału do środka i hamuje go tarciem
        const last = q2 === Z.it - 1; for (let k = 0; k < N; k++) { const m = out[k]; if (!m) continue; const i = k * 3, a = Q[i], b = Q[i + 1], c = Q[i + 2]; let dx = x[i] - a, dy = x[i + 1] - b, dz = x[i + 2] - c; const nx = nrm[i], ny = nrm[i + 1], nz = nrm[i + 2], dn = dx * nx + dy * ny + dz * nz, lo2 = -inn[k]; let t = false; if (dn < lo2) { const e = lo2 - dn; dx += nx * e; dy += ny * e; dz += nz * e; t = true; } const l2 = dx * dx + dy * dy + dz * dz; if (l2 > m * m) { const e = m / Math.sqrt(l2); dx *= e; dy *= e; dz *= e; t = true; } if (!t) continue; x[i] = a + dx; x[i + 1] = b + dy; x[i + 2] = c + dz; if (last) { const f = 0.3, ux = (A1[i] - A0[i]) / n, uy = (A1[i + 1] - A0[i + 1]) / n, uz = (A1[i + 2] - A0[i + 2]) / n; px[i] += (x[i] - ux - px[i]) * f; px[i + 1] += (x[i + 1] - uy - px[i + 1]) * f; px[i + 2] += (x[i + 2] - uz - px[i + 2]) * f; } }
      }
      if (Z.hit) this.collide(al, floor); this.pom.step(h, this.a, this.air); this.hair.step(h, this.a, this.air); this.cords?.step(h, al, this, wind);
    }
    this.write();
  }
  /** Zderzenia między częściami: dół kurtki z udami, nogawki ze sobą, rękawy z tułowiem, wszystko ze śniegiem. */
  collide(al, floor) {
    const { x, px, cap0, cap1, nrm } = this; for (const [P, r0, list] of HITS) { const p = PANELS[P]; for (const ci of list) {
      const [, , ra, rb] = CAPS[ci], o6 = ci * 6, ax = lerp(cap0[o6], cap1[o6], al), ay = lerp(cap0[o6 + 1], cap1[o6 + 1], al), az = lerp(cap0[o6 + 2], cap1[o6 + 2], al), bx = lerp(cap0[o6 + 3], cap1[o6 + 3], al) - ax, by = lerp(cap0[o6 + 4], cap1[o6 + 4], al) - ay, bz = lerp(cap0[o6 + 5], cap1[o6 + 5], al) - az, L2 = bx * bx + by * by + bz * bz || 1, R = Math.max(ra, rb);
      for (let k = (p.row + r0) * NU, e = (p.row + p.n) * NU; k < e; k++) { const i = k * 3, dx = x[i] - ax, dy = x[i + 1] - ay, dz = x[i + 2] - az, t = clamp((dx * bx + dy * by + dz * bz) / L2, 0, 1), qx = dx - bx * t, qy = dy - by * t, qz = dz - bz * t, d2 = qx * qx + qy * qy + qz * qz; if (d2 > R * R) continue; const r = lerp(ra, rb, t), d = Math.sqrt(d2) + 1e-6; if (d >= r) continue; let nx = qx / d + nrm[i] * 0.35, ny = qy / d + nrm[i + 1] * 0.35, nz = qz / d + nrm[i + 2] * 0.35; const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), g = Math.min(r - d, 0.06); nx *= l; ny *= l; nz *= l; x[i] += nx * g; x[i + 1] += ny * g; x[i + 2] += nz * g; px[i] += nx * g * 0.85; px[i + 1] += ny * g * 0.85; px[i + 2] += nz * g * 0.85; this.hits++; }
    } }
    for (const P of [1, 2]) { const p = PANELS[P]; for (let k = (p.row + 3) * NU, e = (p.row + p.n) * NU; k < e; k++) this.trunk(x, px, k * 3, 0); }
    if (floor) { const { p: f, n } = floor, d0 = f.dot(n); for (let i = 0; i < N * 3; i += 3) { const d = x[i] * n.x + x[i + 1] * n.y + x[i + 2] * n.z - d0 - 0.006; if (d < 0 && d > -0.3) { x[i] -= n.x * d; x[i + 1] -= n.y * d; x[i + 2] -= n.z * d; px[i] += (x[i] - px[i]) * 0.5; px[i + 1] += (x[i + 1] - px[i + 1]) * 0.5; px[i + 2] += (x[i + 2] - px[i + 2]) * 0.5; } } }
  }
  /** Tułów jako dwa eliptyczne walce (klatka i biodra): wypycha punkt `i` na powierzchnię. */
  trunk(x, px, i, pad) {
    for (const [b, a, c, z0, lo, hi] of TORSO) { const e = (b ? this.B2 : this.B0).elements, dx = x[i] - e[12], dy = x[i + 1] - e[13], dz = x[i + 2] - e[14], Y = e[4] * dx + e[5] * dy + e[6] * dz; if (Y < lo || Y > hi) continue; const X = (e[0] * dx + e[1] * dy + e[2] * dz) / (a + pad), Z = (e[8] * dx + e[9] * dy + e[10] * dz - z0) / (c + pad), q = X * X + Z * Z; if (q >= 1 || q < 1e-6) continue; const g = Math.min(1 / Math.sqrt(q) - 1, 0.35), ux = X * g * (a + pad), uz = Z * g * (c + pad), mx = e[0] * ux + e[8] * uz, my = e[1] * ux + e[9] * uz, mz = e[2] * ux + e[10] * uz; x[i] += mx; x[i + 1] += my; x[i + 2] += mz; px[i] += mx * 0.85; px[i + 1] += my * 0.85; px[i + 2] += mz * 0.85; this.hits++; }
  }
  /** Przesunięcia w układzie modelu i fałdy ze zgniecenia materiału wzdłuż kończyny. */
  write() {
    const e = m1.elements, d = this.data, { x, Aw: A1, rest } = this; for (let P = 0; P < 5; P++) { const p = PANELS[P]; for (let r = 0; r < p.n; r++) for (let c = 0; c < NU; c++) {
      const k = (p.row + r) * NU + c, i = k * 3, dx = x[i] - A1[i], dy = x[i + 1] - A1[i + 1], dz = x[i + 2] - A1[i + 2]; let f = 0; if (r) { const j = i - NU * 3, a = x[j] - x[i], b = x[j + 1] - x[i + 1], q = x[j + 2] - x[i + 2]; f = 1 - Math.sqrt(a * a + b * b + q * q) / rest[k]; } if (r < p.n - 1) { const j = i + NU * 3, a = x[j] - x[i], b = x[j + 1] - x[i + 1], q = x[j + 2] - x[i + 2]; f = Math.max(f, 1 - Math.sqrt(a * a + b * b + q * q) / rest[k + NU]); }
      const g = (this.fold[k] += (smooth(0.05, 0.55, f) - this.fold[k]) * 0.35), t = k * 4; d[t] = half(e[0] * dx + e[1] * dy + e[2] * dz); d[t + 1] = half(e[4] * dx + e[5] * dy + e[6] * dz); d[t + 2] = half(e[8] * dx + e[9] * dy + e[10] * dz); d[t + 3] = half(g);
    } } this.tex.needsUpdate = true;
    const loc = (a, b) => b.set(e[0] * a.x + e[1] * a.y + e[2] * a.z, e[4] * a.x + e[5] * a.y + e[6] * a.z, e[8] * a.x + e[9] * a.y + e[10] * a.z); loc(this.pom.x, this.u.uPom.value); loc(this.hair.x, this.u.uHair.value); this.cords?.write(this);
  }
  dispose() { this.tex.dispose(); this.cords?.dispose(); }
}
const T4 = (f) => Float64Array.from({ length: NU }, (_, c) => f((c / NU) * TAU)), CO = T4((a) => Math.cos(a * 2)), SI = T4((a) => Math.sin(a * 2)), CO2 = T4((a) => Math.cos(a * 3 + 1)), SI2 = T4((a) => Math.sin(a * 3 + 1));
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), _h = new THREE.Vector3(), _v = new THREE.Vector3(), _a = new THREE.Vector3();

/**
 * Paski, ściągacze i karnet: sznury punktów (Verlet) przypięte do ciała albo do brzegu materiału. Rysuje je jedna mała wstążka na wszystkie.
 * Opis sznura: at – zaczep w modelu, bone – kość, n – liczba odcinków, len – długość, w – szerokości kolejnych punktów, c – kolor, m – bezwładność względem oporu powietrza.
 */
export class Cords {
  constructor(list, inv) {
    this.list = list.map((d) => { const n = d.w.length, r = { ...d, n, seg: d.len / (n - 1), x: new Float64Array(n * 3), px: new Float64Array(n * 3), a0: new THREE.Vector3(), a1: new THREE.Vector3(), out: new THREE.Vector3(...d.out).normalize() }; r.local = new THREE.Vector3(...d.at).applyMatrix4(inv[d.bone]); r.side = new THREE.Vector3(); return r; });
    let nv = 0; const I = []; for (const c of this.list) { c.v0 = nv; for (let i = 0; i < c.n - 1; i++) { const a = nv + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } nv += c.n * 2; }
    const g = new THREE.BufferGeometry(), C = new Float32Array(nv * 3); this.pos = new Float32Array(nv * 3); this.nor = new Float32Array(nv * 3); for (const c of this.list) for (let i = 0; i < c.n; i++) for (let s = 0; s < 2; s++) (c.c2 && c.w[i] > 0.03 ? c.c2 : c.c).toArray(C, (c.v0 + i * 2 + s) * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7, metalness: 0 })); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.fresh = true;
  }
  reset() { this.fresh = true; }
  step(h, al, K, wind) {
    if (!this.busy) { this.busy = true; for (const c of this.list) { c.a0.copy(c.a1); this.anchor(c, K); } if (this.fresh) for (const c of this.list) { c.a0.copy(c.a1); for (let i = 0; i < c.n; i++) { const v = i * 3; c.x[v] = c.px[v] = c.a1.x; c.x[v + 1] = c.px[v + 1] = c.a1.y - i * c.seg; c.x[v + 2] = c.px[v + 2] = c.a1.z; } } this.fresh = false; }
    const hh = h * h, dp = Math.exp(-1.2 * h), t = K.time; for (const c of this.list) {
      const { x, px, n, seg } = c; for (let i = 1; i < n; i++) { const v = i * 3, vx = (x[v] - px[v]) / h, vy = (x[v + 1] - px[v + 1]) / h, vz = (x[v + 2] - px[v + 2]) / h, wx = wind.x - vx, wy = wind.y - vy, wz = wind.z - vz, W = Math.sqrt(wx * wx + wy * wy + wz * wz), k = Math.min(9, c.drag * W), f = Math.sin(t * (9 + W * 1.6) - i * 1.3 + c.v0) * Math.min(60, 0.16 * W * W) * (i / n), s = c.side; px[v] = x[v]; px[v + 1] = x[v + 1]; px[v + 2] = x[v + 2]; x[v] += vx * h * dp + (wx * k + s.x * f) * hh; x[v + 1] += vy * h * dp + (wy * k - 9.81 + s.y * f) * hh; x[v + 2] += vz * h * dp + (wz * k + s.z * f) * hh; }
      if (c.hem !== undefined) { const i = c.hem * 3; x[0] = K.x[i]; x[1] = K.x[i + 1]; x[2] = K.x[i + 2]; } else { x[0] = lerp(c.a0.x, c.a1.x, al); x[1] = lerp(c.a0.y, c.a1.y, al); x[2] = lerp(c.a0.z, c.a1.z, al); }
      for (let q = 0; q < 4; q++) for (let i = 1; i < n; i++) { const a = i * 3 - 3, b = i * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, g = (d - seg) / d, w = i > 1 ? 0.5 : 0; x[a] += dx * g * w; x[a + 1] += dy * g * w; x[a + 2] += dz * g * w; x[b] -= dx * g * (1 - w); x[b + 1] -= dy * g * (1 - w); x[b + 2] -= dz * g * (1 - w); }
      for (let i = 1; i < n; i++) K.trunk(x, px, i * 3, c.pad ?? 0.03);
      if (c.hem !== undefined) { // przedmiot wiszący na kurtce leży na jej powierzchni, a nie w środku
        const q = K.x, m = K.nw, a = c.hem * 3, e = c.hem + NU < (PANELS[0].row + PANELS[0].n) * NU ? a + NU * 3 : a; for (let i = 1; i < n; i++) { const v = i * 3, t = e === a ? 0 : sat((i * seg) / (Math.hypot(q[e] - q[a], q[e + 1] - q[a + 1], q[e + 2] - q[a + 2]) || 1)), X = lerp(m[a], m[e], t), Y = lerp(m[a + 1], m[e + 1], t), Z = lerp(m[a + 2], m[e + 2], t), d = (x[v] - lerp(q[a], q[e], t)) * X + (x[v + 1] - lerp(q[a + 1], q[e + 1], t)) * Y + (x[v + 2] - lerp(q[a + 2], q[e + 2], t)) * Z - 0.012; if (d >= 0 || d < -0.2) continue; x[v] -= X * d; x[v + 1] -= Y * d; x[v + 2] -= Z * d; px[v] -= X * d * 0.8; px[v + 1] -= Y * d * 0.8; px[v + 2] -= Z * d * 0.8; }
      }
    }
  }
  anchor(c, K) { const M = K.M, b = c.bone * 12, p = c.at; c.a1.set(M[b] * p[0] + M[b + 3] * p[1] + M[b + 6] * p[2] + M[b + 9], M[b + 1] * p[0] + M[b + 4] * p[1] + M[b + 7] * p[2] + M[b + 10], M[b + 2] * p[0] + M[b + 5] * p[1] + M[b + 8] * p[2] + M[b + 11]); if (c.hem !== undefined) { const i = c.hem * 3; c.a1.set(K.x[i], K.x[i + 1], K.x[i + 2]); } const o = c.out; _v.set(M[b] * o.x + M[b + 3] * o.y + M[b + 6] * o.z, M[b + 1] * o.x + M[b + 4] * o.y + M[b + 7] * o.z, M[b + 2] * o.x + M[b + 5] * o.y + M[b + 8] * o.z).normalize(); c.side.copy(_v); }
  /** Wstążka: dwa wierzchołki na punkt, obrócona płasko do ciała. */
  write(K) {
    this.busy = false; this.mesh.quaternion.copy(this.mesh.parent.quaternion).invert(); const P = this.pos, Q = this.nor, O = this.mesh.parent.position; for (const c of this.list) for (let i = 0; i < c.n; i++) { const { x, n } = c, a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, v = i * 3; _v.set(x[b] - x[a], x[b + 1] - x[a + 1], x[b + 2] - x[a + 2]).normalize(); _a.crossVectors(_v, c.side); if (_a.lengthSq() < 1e-3) _a.set(1, 0, 0); _a.normalize(); _h.crossVectors(_a, _v); const w = c.w[i] / 2, k = (c.v0 + i * 2) * 3; for (let s = 0; s < 2; s++) { const q = k + s * 3, e = s ? w : -w; P[q] = x[v] + _a.x * e - O.x; P[q + 1] = x[v + 1] + _a.y * e - O.y; P[q + 2] = x[v + 2] + _a.z * e - O.z; Q[q] = _h.x; Q[q + 1] = _h.y; Q[q + 2] = _h.z; } }
    const g = this.mesh.geometry.attributes; g.position.needsUpdate = g.normal.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
/** Numer cząstki na dolnym brzegu kurtki najbliższej podanemu kątowi (0 – przód, 0,25 – prawy bok). */
export const hemAt = (turn) => (PANELS[0].row + PANELS[0].n - 1) * NU + (Math.round(turn * NU) % NU + NU) % NU;
