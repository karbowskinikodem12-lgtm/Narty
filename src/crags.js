// Formacje skalne i lodowe: iglice, turnie, płyty, grzebienie, skalne bramy i seraki. Kształty powstają z płaszczyzn spękań i szumu, a skała i śnieg na nich są tym samym materiałem co na zboczach.
import * as THREE from 'three';
import { rng, lerp, smooth, clamp, T as M4 } from './util.js';
import { assets } from './assets.js';
import { GLSL_ROCK, snowNoiseTexture } from './terrain.js';

const hash = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ s; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise3(x, y, z, s) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), h = (i, j, k) => hash(X + i, Y + j, Z + k, s); return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), a), lerp(h(0, 1, 0), h(1, 1, 0), a), b), lerp(lerp(h(0, 0, 1), h(1, 0, 1), a), lerp(h(0, 1, 1), h(1, 1, 1), a), b), c) * 2 - 1; }

/** Bryła jednostkowa: stoi na y = 0 (korzeń sięga do −0,35), wierzchołek w y = 1. `top`: jak bardzo zwęża się ku górze, `lay`: liczba warstw, `step`: cofnięcie warstw, `crack`: głębokość pionowych spękań. */
const SHAPES = {
  spire: { sx: 0.34, sz: 0.29, sides: 6, lay: 8, top: 0.10, step: 0.20, crack: 0.16, lean: 0.10 }, spire2: { sx: 0.27, sz: 0.36, sides: 5, lay: 7, top: 0.14, step: 0.24, crack: 0.18, lean: -0.13 },
  tower: { sx: 0.50, sz: 0.43, sides: 6, lay: 6, top: 0.46, step: 0.22, crack: 0.15, lean: 0.06 }, slab: { sx: 1.10, sz: 0.36, sides: 7, lay: 5, top: 0.42, step: 0.18, crack: 0.12, lean: 0.34, jag: 0.35 },
  fin: { sx: 1.65, sz: 0.27, sides: 8, lay: 6, top: 0.34, step: 0.20, crack: 0.22, lean: 0.10, jag: 0.62 }, serac: { sx: 0.60, sz: 0.52, sides: 5, lay: 3, top: 0.72, step: 0.10, crack: 0.10, lean: 0.08, ice: 1 }, serac2: { sx: 0.92, sz: 0.46, sides: 4, lay: 2, top: 0.66, step: 0.12, crack: 0.14, lean: 0.20, ice: 1, jag: 0.25 },
};
export const FORMS = Object.keys(SHAPES);

/** Trójkąty z ostrymi krawędziami: skała łapie światło płaszczyznami, a `soft` zaokrągla lód. */
function finish(V, I, ice, soft = 0.3) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); const S = g.attributes.normal.array, P = new Float32Array(I.length * 3), N = new Float32Array(I.length * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), key = new Map();
  for (let i = 0; i < V.length; i += 3) { const k = `${Math.round(V[i] * 1e4)},${Math.round(V[i + 1] * 1e4)},${Math.round(V[i + 2] * 1e4)}`, o = key.get(k); if (o === undefined) key.set(k, i); else for (let e = 0; e < 3; e++) { S[o + e] += S[i + e]; } } for (let i = 0; i < V.length; i += 3) { const o = key.get(`${Math.round(V[i] * 1e4)},${Math.round(V[i + 1] * 1e4)},${Math.round(V[i + 2] * 1e4)}`), l = Math.hypot(S[o], S[o + 1], S[o + 2]) || 1; if (o !== i) for (let e = 0; e < 3; e++) S[i + e] = S[o + e] / l; }
  for (let i = 0; i < I.length; i += 3) { a.fromArray(V, I[i] * 3); b.fromArray(V, I[i + 1] * 3); c.fromArray(V, I[i + 2] * 3); q.subVectors(b, a).cross(c.sub(a)).normalize(); for (let k = 0; k < 3; k++) { const o = (i + k) * 3, v = I[i + k] * 3; for (let e = 0; e < 3; e++) { P[o + e] = V[v + e]; N[o + e] = lerp(q.getComponent(e), S[v + e], soft); } const l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1; N[o] /= l; N[o + 1] /= l; N[o + 2] /= l; } }
  return { p: P, n: N, ice };
}
function solid(name, rows, cols) {
  const S = SHAPES[name], id = FORMS.indexOf(name), r = rng(id * 97 + 23), seed = id * 1009 + 5, V = [], I = [], L = Array.from({ length: S.lay + 1 }, (_, k) => ({ x: r.range(-1, 1) * S.step * 0.35, z: r.range(-1, 1) * S.step * 0.35, s: 1 + r.range(-1, 0.5) * S.step, d: Array.from({ length: S.sides }, () => r.range(0.80, 1.05)) })), A = Array.from({ length: S.sides }, (_, k) => ((k + r.range(-0.22, 0.22)) / S.sides) * 6.283);
  const at = (k, a) => { let m = 1.25; for (let i = 0; i < S.sides; i++) { const c = Math.cos(a - A[i]); if (c > 0.15) m = Math.min(m, L[k].d[i] / c); } return m * L[k].s; }, n = cols + 1;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const cap = j === rows, h = cap ? 1 : lerp(-0.35, 1, Math.pow(j / (rows - 1), 0.94)), a = ((i % cols) / cols) * 6.2832, c = Math.cos(a), d = Math.sin(a), f = clamp(h, 0, 0.9999) * S.lay, k = Math.floor(f), u = smooth(0.72, 1, f - k); let R = lerp(at(k, a), at(k + 1, a), u); // warstwa kończy się krótką półką
    const ox = lerp(L[k].x, L[k + 1].x, u), oz = lerp(L[k].z, L[k + 1].z, u), hh = clamp(h, 0, 1), w = lerp(1, S.top, Math.pow(hh, 0.85)) * (1 + 0.28 * smooth(0.2, -0.35, h)); R *= 1 - S.crack * Math.max(0, 1 - Math.abs(noise3(c * 2.6 + 4, hh * 0.9 + id, d * 2.6, seed)) * 3.2) + 0.09 * noise3(c * 3.1, h * 6, d * 3.1, seed + 1) + 0.05 * noise3(c * 7, h * 14, d * 7, seed + 2); R *= w; if (cap) R *= 0.02;
    let y = h; if (S.jag && h > 0) y = h * (1 - S.jag * clamp(0.5 + 0.9 * noise3(c * R * 2.3 + 9, 0.5, 2, seed + 3), 0, 1) * smooth(0.1, 0.5, Math.abs(c * R))); if (cap || j === rows - 1) y += 0.02 * noise3(c * 3, 7, d * 3, seed + 4); const t = Math.max(0, h); V.push((c * R + ox) * S.sx + S.lean * t * t, y, (d * R + oz) * S.sz + S.lean * 0.35 * t * t);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * n + i, b = a + n; if ((i + j) & 1) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, b, b + 1, a, b + 1, a + 1); } return finish(V, I, S.ice || 0, S.ice ? 0.55 : 0.25);
}
/** Skalna brama: prześwit ma szerokość 2 (x od −1 do 1), a łuk wysokość ok. 1,45; jedzie się wzdłuż osi z. */
function arch(seg, ring) {
  const V = [], I = [], n = ring + 1; for (let i = 0; i <= seg; i++) { const t = i / seg, a = Math.PI * (1.16 - 1.32 * t), ca = Math.cos(a), sa = Math.sin(a), cx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.72) * 1.34, cy = sa > 0 ? Math.pow(sa, 0.8) * 1.16 : sa * 1.1, R = 0.25 + 0.24 * Math.abs(ca) ** 3, st = 1 + 0.16 * (noise3(Math.floor(t * 11) * 1.7, 2, 3, 77)); for (let j = 0; j <= ring; j++) { const b = ((j % ring) / ring) * 6.2832, u = Math.cos(b), w = Math.sin(b), q = R * st * (1 + 0.42 * noise3(cx * 2.2 + u * 0.8, cy * 2.2, w * 0.8 + 5, 71) + 0.22 * noise3(cx * 6 + u * 2, cy * 6, w * 2, 72)) * Math.min(1.16, 0.84 / Math.max(Math.abs(u), Math.abs(w * 0.9))); V.push(cx + ca * u * q, cy + sa * u * q, w * q); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < ring; j++) { const a = i * n + j, b = a + n; I.push(a, a + 1, b, a + 1, b + 1, b); } return finish(V, I, 0, 0.25);
}
const made = new Map();
/** Gotowa bryła; `near`: pełna szczegółowość. */
export function form(name, near) { const k = name + (near ? 1 : 0); if (!made.has(k)) made.set(k, name === 'arch' ? arch(near ? 46 : 18, near ? 18 : 9) : near ? solid(name, 30, SHAPES[name].jag ? 42 : 30) : solid(name, 11, SHAPES[name].jag ? 15 : 11)); return made.get(k); }

/** Skleja formacje jednego kwartału w jedną siatkę: jedno wywołanie rysowania. L: [{form, m}], o: początek układu siatki. */
export function bake(L, near, o) {
  let nv = 0; const F = L.map((e) => form(e.form, near)); for (const f of F) nv += f.p.length / 3; const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), K = new Float32Array(nv), v = new THREE.Vector3(), nm = new THREE.Matrix3(); let a = 0;
  F.forEach((f, q) => { const m = L[q].m; nm.getNormalMatrix(m); const n = f.p.length / 3; for (let i = 0; i < n; i++) { v.fromArray(f.p, i * 3).applyMatrix4(m); P[(a + i) * 3] = v.x - o.x; P[(a + i) * 3 + 1] = v.y - o.y; P[(a + i) * 3 + 2] = v.z - o.z; v.fromArray(f.n, i * 3).applyMatrix3(nm).normalize().toArray(N, (a + i) * 3); K[a + i] = f.ice; } a += n; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aIce', new THREE.BufferAttribute(K, 1)); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, cragMaterial()); mesh.position.copy(o); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.sharedMat = true; mesh.updateMatrix(); mesh.matrixAutoUpdate = false; return mesh;
}
let mat = null;
export function cragMaterial() {
  if (mat) return mat; const m = (mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 }));
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSnowT: { value: assets.tex.snow }, uRockT: { value: assets.tex.rock }, uNoise: { value: snowNoiseTexture() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aIce; varying float vIce; varying vec3 vRP, vRN;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvRP = (modelMatrix * vec4(position, 1.0)).xyz; vRN = mat3(modelMatrix) * normal; vIce = aIce;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uSnowT, uRockT, uNoise; varying float vIce; varying vec3 vRP, vRN; float gCap; ${GLSL_ROCK}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wn = normalize(vRN); float dist = length(vViewPosition); vec4 rk = rockTri(vRP, wn, 0.135), rf = rockTri(vRP, wn, 0.024), rd = dist < 26.0 ? rockTri(vRP, wn, 0.62) : vec4(0.0, 0.0, 0.0, 0.5); vec4 t3 = texture2D(uNoise, vRP.xz * 0.0083 + 0.37), t5 = texture2D(uNoise, vec2((vRP.x - vRP.z) * 0.5, vRP.y * 1.6) * 0.012); vec3 sT = texture2D(uSnowT, vRP.xz * 0.43).rgb;
        vec3 det = rk.xyz * 0.95 + rf.xyz * 0.6 + rd.xyz * 0.45 * smoothstep(26.0, 12.0, dist); vec3 body = rockTone(vRP, rk.w + (rd.w - 0.5) * 0.35, rf.w, t3.a, t5.b);
        // lód: niebieski w szczelinach, biały i zmatowiały na wystawionych krawędziach, z warstwami kolejnych zim
        float ly = 0.5 + 0.5 * sin(vRP.y * 2.1 + t5.b * 7.0 + rf.w * 3.0), edge = smoothstep(0.30, 0.75, rk.w * 0.55 + ly * 0.30 + wn.y * 0.35); vec3 ice = mix(vec3(0.34, 0.63, 0.79), vec3(0.82, 0.915, 0.955), edge); body = mix(body, ice, vIce); det *= mix(1.0, 0.38, vIce);
        gCap = smoothstep(0.50, 0.72, wn.y * 0.72 + normalize(wn + det * 0.7).y * 0.35 + (sT.b - 0.5) * 0.20); vec3 gR = normalize(wn + det * (1.0 - gCap)); diffuseColor.rgb = mix(body, vec3(0.935, 0.948, 0.965) * (0.95 + 0.08 * sT.b), gCap);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.94, 0.30, vIce), 0.85, gCap);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gR, 0.0)).xyz);');
  };
  m.customProgramCacheKey = () => 'crag'; return m;
}

/** Ustawienie jednej formacji: `h` wysokość nad śniegiem, `w` szerokość względem wysokości. Zwraca też walec kolizji. */
export function place(name, x, y, z, h, w, yaw, tilt = 0) {
  if (name === 'arch') { const c = Math.cos(yaw), s = Math.sin(yaw), g = w / 2; return { e: { form: 'arch', x, z, R: g * 1.6, m: M4(x, y, z, 0, yaw, 0, g, h / 1.45, g) }, obst: [-1, 1].map((k) => ({ x: x + c * k * g * 1.3, z: z - s * k * g * 1.3, r: g * 0.36, top: y + h * 0.9, msg: 'Skalna brama!', tall: true })) }; }
  const S = SHAPES[name], R = h * w, a = Math.cos(yaw), b = Math.sin(yaw), long = S.sx / S.sz > 1.9, e = { form: name, x, z, R: R * Math.max(S.sx, S.sz), m: M4(x, y, z, tilt, yaw, 0, R, h, R) }, msg = S.ice ? 'Serak!' : 'Skała!', o = [];
  if (!long) o.push({ x: x + S.lean * 0.3 * R * a, z: z - S.lean * 0.3 * R * b, r: R * (S.sx + S.sz) * 0.44, top: y + h * 0.9, msg, tall: h > 4 }); else for (const k of [-0.55, 0, 0.55]) o.push({ x: x + a * k * S.sx * R, z: z - b * k * S.sx * R, r: R * S.sz * 1.05, top: y + h * (k ? 0.62 : 0.85), msg, tall: h > 4 }); return { e, obst: o };
}
