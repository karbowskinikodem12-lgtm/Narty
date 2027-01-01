// Śnieg na ekranie: materiał z czterema rodzajami powierzchni oraz pole odkształceń, w którym narty i ciało zostawiają prawdziwe rowki i zagłębienia.
import * as THREE from 'three';
import { assets } from './assets.js';
import { BUMP } from './snowmap.js';
import { shared, snowNoiseTexture, GLSL_ROCK, GLSL_FAR, farUniforms } from './terrain.js';
import { nearShadow } from './shadow.js';
import { clamp, rng, smooth } from './util.js';

const tile = (D, w, h, aniso = 8) => { const t = new THREE.DataTexture(D, w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
/** Grudy rozjeżdżonego śniegu, te same, po których jadą narty: r = wysokość, gb = spadek. */
let bumpTex = null; const BG = 9; // największy spadek kafelka (1/m) przy amplitudzie 1
function bumpTexture() {
  if (bumpTex) return bumpTex; const n = BUMP.n, H = BUMP.h, D = new Uint8Array(n * n * 4), q = n / BUMP.size / 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, a = (H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)]) * q, b = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * q; D.set([(H[i] * 0.5 + 0.5) * 255, clamp(a / BG * 0.5 + 0.5, 0, 1) * 255, clamp(b / BG * 0.5 + 0.5, 0, 1) * 255, 255], i * 4); }
  return (bumpTex = tile(D, n, n));
}
/** Ślady innych narciarzy na trasie: kafelek 20 × 20 m, rg = spadek, b = wysokość, a = starcie sztruksu. */
let trackTex = null; export const TRK = 20;
function trackTexture() {
  if (trackTex) return trackTex; const n = 1024, px = TRK / n, H = new Float32Array(n * n), M = new Float32Array(n * n), r = rng(41);
  for (let j = 0; j < 22; j++) {
    const k = r() < 0.55 ? 1 : 2, A = (k === 1 ? r.range(0.5, 2.6) : r.range(0.2, 1.1)) * r.sign(), f = r() * 6.28, x0 = r() * TRK, gap = r.range(0.12, 0.2), carve = r() < 0.4, w0 = r.range(0.022, 0.034), dp = r.range(0.006, 0.013);
    for (let y = 0; y < n; y++) {
      const t = (y / n) * Math.PI * 2 * k + f, xc = x0 + A * Math.sin(t), c = Math.abs(Math.sin(t)), side = Math.sign(-Math.sin(t) * A), skid = carve ? 0 : smooth(0.35, 1, c) * 0.13;
      for (const e of [-1, 1]) {
        const x = xc + e * gap, w = w0 + skid, a = Math.floor((x - w - 0.05) / px), b = Math.ceil((x + w + 0.05) / px), wob = 0.8 + 0.4 * r();
        for (let i = a; i <= b; i++) { const q = (i * px - x) / w, u = Math.abs(q), at = y * n + (((i % n) + n) % n); if (u < 1) { const z = -dp * (1 - smooth(0.6, 1, u)) * (skid ? 0.7 : 1); H[at] = Math.min(H[at] > 0 ? H[at] * 0.2 : H[at], z); M[at] = Math.max(M[at], 0.65 + 0.35 * (1 - u)); } else { const v = (u - 1) * w, z = dp * wob * (q * side > 0 ? 0.9 + skid * 5 : 0.35) * smooth(0.05, 0.015, v) * smooth(0, 0.012, v); if (z > H[at] && H[at] > -0.003) H[at] = z; } }
      }
    }
  }
  const D = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, a = (H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)]) / (2 * px), b = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) / (2 * px); D[i * 4] = clamp(a * 0.9 + 0.5, 0, 1) * 255; D[i * 4 + 1] = clamp(b * 0.9 + 0.5, 0, 1) * 255; D[i * 4 + 2] = clamp(H[i] / 0.05 + 0.5, 0, 1) * 255; D[i * 4 + 3] = M[i] * 255; }
  return (trackTex = tile(D, n, n, 12));
}

/** Pole odkształceń: okno `W` metrów wokół narciarza, zawijane jak kafelek, więc przesuwa się bez kopiowania. */
export const FIELD = { W: 26, D: 0.34, G: 0.16 }; // największa głębokość rowka i wysokość odsypu (m)
export const fieldU = { uDef: { value: null }, uDefC: { value: new THREE.Vector4(1e6, 1e6, 0, 0) }, uDefPx: { value: 1 / 1024 } };
const GLSL_FIELD = `uniform sampler2D uDef; uniform vec4 uDefC; uniform float uDefPx;
  float defW(vec2 p){ vec2 q = abs(p - uDefC.xy); return 1.0 - smoothstep(uDefC.z - 1.6, uDefC.z - 0.1, max(q.x, q.y)); }
  float defH(vec2 p){ vec4 t = texture2D(uDef, p / ${FIELD.W.toFixed(1)}); return mix(t.g, -t.r, smoothstep(0.0, 0.012, t.r)); }`;

/** Materiał śniegu. `fine`: zagęszczona siatka wokół narciarza, w której rowki i grudy są prawdziwą geometrią. */
export function snowMaterial({ field = false, fine = null, open = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNoise: { value: snowNoiseTexture() }, uSnowT: { value: assets.tex.snow }, uRockT: { value: assets.tex.rock }, uTrackT: { value: trackTexture() }, uBumpT: { value: bumpTexture() }, uNight: shared.uNight, uLampCol: shared.uLampCol, uSkyT: shared.uSkyT, uSkyH: shared.uSkyH, uBounce: shared.uBounce, uLitDir: shared.uLitDir, uSunTan: shared.uSunTan }, field ? fieldU : null, fine, open ? farUniforms() : null); if (open) { s.uniforms.uRange = { value: open.range || 1 }; s.uniforms.uFarK = { value: new THREE.Vector2(open.far * 0.58, open.far * 0.93) }; }
    const def = `#define LAMPK ${open ? '0.0' : 'min(vData.y, 1.1)'}\n` + (field ? '#define SNOW_FIELD\n' : '') + (open ? '#define OPEN\n' : ''); s.vertexShader = def + s.vertexShader.replace('#include <common>', `#include <common>
      varying vec4 vData, vType; varying vec3 vWP, vWN; ${fine ? `attribute vec4 aCell; attribute vec3 aRow; uniform highp sampler2D uTA, uTB, uTC; uniform float uDs, uK; uniform vec4 uBox; uniform sampler2D uBumpT; ${GLSL_FIELD}
      #define XZ(q) vec2(mix(aCell.x, aCell.y, (q).y) + mix(aCell.z, aCell.w, (q).x), aRow.z - (q).y * uDs)
      float disp(vec2 p, float ru){ return defH(p) + (texture2D(uBumpT, p / ${BUMP.size.toFixed(1)} + ${(0.5 / BUMP.n).toFixed(6)}).r * 2.0 - 1.0) * ${BUMP.amp} * ru; }` : `attribute vec4 aData, aType; ${open ? 'attribute vec4 aMorph; uniform float uRange; float mk;' : ''}`}`)
      .replace('#include <uv_vertex>', !fine ? '#include <uv_vertex>' : `#include <uv_vertex>
      ivec2 ce = ivec2(aRow.xy + 0.5); vec2 q = position.xy; vec4 a0 = texelFetch(uTA, ce, 0), a1 = texelFetch(uTA, ce + ivec2(1, 0), 0), a2 = texelFetch(uTA, ce + ivec2(0, 1), 0), a3 = texelFetch(uTA, ce + ivec2(1, 1), 0);
      float bh = q.x + q.y <= 1.0 ? a0.x + q.x * (a1.x - a0.x) + q.y * (a2.x - a0.x) : a3.x + (1.0 - q.x) * (a2.x - a3.x) + (1.0 - q.y) * (a1.x - a3.x);
      #define CELL(T) mix(mix(texelFetch(T, ce, 0), texelFetch(T, ce + ivec2(1, 0), 0), q.x), mix(texelFetch(T, ce + ivec2(0, 1), 0), texelFetch(T, ce + ivec2(1, 1), 0), q.x), q.y)
      vec4 fA = mix(mix(a0, a1, q.x), mix(a2, a3, q.x), q.y), fD = CELL(uTB), fT = CELL(uTC); vec3 fn = normalize(vec3(fA.y, sqrt(max(0.05, 1.0 - fA.y * fA.y - fA.z * fA.z)), fA.z));
      vec3 fp = vec3(XZ(q).x, bh, XZ(q).y); float fw = 1.0 - smoothstep(uDefC.w - 1.8, uDefC.w - 0.3, length(fp.xz - uDefC.xy)), fd = disp(fp.xz, fT.z);
      if (uBox.w > 0.0) { // brzeg najgęstszej siatki trafia dokładnie w krawędzie rzadszej, więc nie ma szczelin
        vec2 gc = aRow.xy + q, m = min(gc - uBox.xy, uBox.zw - gc); float e = min(m.x, m.y); if (e < 0.4) { vec2 g = q * uK, i = min(floor(g), vec2(uK - 1.0)), f = g - i; float d1 = disp(XZ((i + vec2(1.0, 0.0)) / uK), fT.z), d2 = disp(XZ((i + vec2(0.0, 1.0)) / uK), fT.z), d0 = f.x + f.y <= 1.0 ? disp(XZ(i / uK), fT.z) : disp(XZ((i + 1.0) / uK), fT.z), c = f.x + f.y <= 1.0 ? d0 + f.x * (d1 - d0) + f.y * (d2 - d0) : d0 + (1.0 - f.x) * (d2 - d0) + (1.0 - f.y) * (d1 - d0); fd = mix(c, fd, smoothstep(0.0, 0.4, e)); } }
      fp.y += fw * fd;`)
      .replace('#include <beginnormal_vertex>', fine ? 'vec3 objectNormal = fn;' : open ? 'mk = clamp((distance(cameraPosition, (modelMatrix * vec4(position, 1.0)).xyz) / uRange - 0.80) * 6.0, 0.0, 1.0); vec3 objectNormal = normalize(mix(normal.xyz, aMorph.yzw, mk));' : '#include <beginnormal_vertex>').replace('#include <begin_vertex>', fine ? 'vec3 transformed = fp;' : open ? 'vec3 transformed = position; transformed.y += aMorph.x * mk;' : '#include <begin_vertex>')
      .replace('#include <fog_vertex>', `#include <fog_vertex>\n${fine ? 'vData = fD; vType = fT; vWP = fp; vWN = fn;' : 'vData = aData; vType = aType; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = mat3(modelMatrix) * objectNormal;'}`);
    s.fragmentShader = def + s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uNoise, uSnowT, uRockT, uTrackT, uBumpT; uniform float uNight, uSunTan; uniform vec3 uLampCol, uSkyT, uSkyH, uBounce, uLitDir; varying vec4 vData, vType; varying vec3 vWP, vWN; ${GLSL_ROCK} ${field ? GLSL_FIELD : ''} ${open ? GLSL_FAR + 'uniform vec2 uFarK;' : ''}
        float gRock, gIce, gPow, gPack, gCut, gShade, gDeep; vec3 gN;
        vec3 h33(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
        // iskry: kryształki o losowym ustawieniu, które odbijają słońce prosto do oka
        float glint(vec2 p, vec3 n, vec3 h, float e){ vec2 c = floor(p), f = fract(p) - 0.5; vec3 r = h33(c); vec3 k = normalize(n + (vec3(r.x, r.z, r.y) - 0.5) * vec3(1.5, 0.5, 1.5)); return smoothstep(e, 1.0, dot(k, h)) * step(0.55, r.z) * smoothstep(0.42, 0.12, length(f - (r.xy - 0.5) * 0.5)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 P = vWP.xz; vec3 wn = normalize(vWN); float dist = length(vViewPosition), groom = vData.w, vis = vType.w; vec2 ac = vec2(1.0, 0.0), al = vec2(0.0, 1.0), tuv = vec2(vData.x, vWP.z), iuv = vec2(vData.x, vWP.z);
        #ifdef OPEN
        vis *= mix(0.55, 1.0, texture2D(uMN, massifUV(P)).b); tuv = vData.xy; iuv = P; if (groom > 0.02) { vec2 px = dFdx(P), py = dFdy(P); float ox = dFdx(vData.x), oy = dFdy(vData.x); ac = vec2(py.y * ox - px.y * oy, px.x * oy - py.x * ox) * sign(px.x * py.y - px.y * py.x); ac = dot(ac, ac) > 1e-14 ? normalize(ac) : vec2(1.0, 0.0); al = vec2(ac.y, -ac.x); }
        #endif
        vec4 t2 = texture2D(uNoise, P * 0.041), t3 = texture2D(uNoise, P * 0.0083 + 0.37);
        float nearK = exp(-dist * 0.03) * smoothstep(100.0, 70.0, dist), midK = exp(-dist * 0.007), brk = (t2.b - 0.5) * 0.7;
        // granice rodzajów śniegu są poszarpane, a nie równe
        gPow = smoothstep(0.12, 0.62, vType.x + brk * 0.5 * step(0.02, vType.x)); gIce = smoothstep(0.25, 0.75, vType.y + brk * step(0.02, vType.y)) * (1.0 - gPow); float rough = smoothstep(0.2, 0.7, vType.z + brk * 0.8 * step(0.02, vType.z)) * (1.0 - gIce); gPack = groom * (1.0 - gPow) * (1.0 - gIce) * (1.0 - rough); gCut = 0.0; gShade = 1.0; gDeep = 0.0;
        vec3 s1 = vec3(0.5); if (dist < 100.0) s1 = texture2D(uSnowT, P * 0.43).rgb; vec3 s2 = texture2D(uSnowT, P.yx * 0.093 + 0.31).rgb;
        #ifdef OPEN
        float upY = wn.y / sqrt(wn.y * wn.y + (1.0 - wn.y * wn.y) * 0.5487); // nachylenie prawdziwych gór, bez przewyższenia
        #else
        float upY = wn.y;
        #endif
        gRock = smoothstep(0.75, 0.60, upY + (t2.b - 0.5) * 0.24 + (t3.b - 0.5) * 0.16) * (1.0 - groom);
        vec2 n1 = vec2(s1.r * 2.0 - 1.0, 1.0 - s1.g * 2.0), n2 = vec2(1.0 - s2.g * 2.0, s2.r * 2.0 - 1.0), nT = t2.rg * 2.0 - 1.0;
        float soft = max(gPow, 1.0 - groom) * (1.0 - 0.42 * gPow);
        // drobna faktura: puch jest miękki i falisty, ubity śnieg równy, rozjeżdżony grudkowaty, a lód gładki
        vec2 g = n1 * nearK * (0.24 * soft * (1.0 - rough) + 0.34 * rough + 0.07 * gPack + 0.03 * gIce) + n2 * midK * (0.13 * soft + 0.16 * rough + 0.04 * gPack + 0.04 * gIce) + nT * (0.10 * soft + 0.10 * rough + 0.045 * gPack + 0.04 * gIce);
        // kolor śniegu jest czysto biały; różnice rysuje światło, a nie przyciemniona tekstura
        vec3 snowC = mix(vec3(0.905, 0.922, 0.940), vec3(0.945, 0.955, 0.968), max(gPow, soft)); snowC = mix(snowC, vec3(0.880, 0.900, 0.925), rough);
        snowC *= mix(1.0, 0.93 + 0.13 * s1.b, nearK * max(soft, rough)) * mix(1.0, 0.97 + 0.06 * s2.b, midK * max(soft, rough));
        if (dist < 7.0) { vec3 s0 = texture2D(uSnowT, P.yx * 2.3 + 0.17).rgb; float k = (1.0 - smoothstep(2.5, 7.0, dist)) * (1.0 - gIce); g += vec2(1.0 - s0.g * 2.0, s0.r * 2.0 - 1.0) * k * 0.20; snowC *= mix(1.0, 0.94 + 0.10 * s0.b, k); }
        float wild = 1.0 - groom, woods = clamp((1.0 - vData.z) * 2.9, 0.0, 1.0) * wild;
        if (wild > 0.01 && dist < 420.0) {
          // głęboki śnieg poza trasą: miękkie poduchy i drobne fale nawiane przez wiatr w poprzek stoku
          float fk0 = (1.0 - smoothstep(180.0, 420.0, dist)) * wild; vec2 q1 = mat2(0.83, 0.56, -0.56, 0.83) * P; vec4 pl = texture2D(uNoise, q1 * 0.0135 + 0.61); g += (pl.rg * 2.0 - 1.0) * mat2(0.83, -0.56, 0.56, 0.83) * 0.26 * fk0 * (1.0 - rough);
          float wv = smoothstep(0.52, 0.78, t3.b + (t2.a - 0.5) * 0.3) * (1.0 - smoothstep(45.0, 110.0, dist)); if (wv > 0.0) { float ph = q1.x * 2.6 + (pl.b - 0.5) * 16.0 + (t2.b - 0.5) * 5.0, aa = 1.0 - smoothstep(0.9, 2.6, fwidth(ph)); g += vec2(0.83, -0.56) * cos(ph) * (0.6 + 0.4 * cos(ph * 2.0 + 1.1)) * 0.11 * wv * aa * fk0 * (1.0 - gIce); }
          // stromizna: rynienki i osuwiska po śniegu, który zjeżdża w dół ściany
          float st = smoothstep(0.84, 0.70, upY) * fk0; if (st > 0.0) { vec2 aw = abs(wn.xz) + 0.001; aw /= aw.x + aw.y; vec4 ra = texture2D(uNoise, vec2(P.y * 0.085 + t2.b * 0.02, vWP.y * 0.0062)), rb = texture2D(uNoise, vec2(P.x * 0.085 + t2.b * 0.02, vWP.y * 0.0062 + 0.4)); g += vec2(rb.r * 2.0 - 1.0, 0.0) * aw.y * 0.30 * st - vec2(0.0, ra.r * 2.0 - 1.0) * -aw.x * 0.30 * st; }
          // las: dziobate zagłębienia po czapach śniegu, które spadły z gałęzi
          if (woods > 0.02 && dist < 70.0) { float wk = woods * (1.0 - smoothstep(35.0, 70.0, dist)); vec2 wc = P * 0.9, wi = floor(wc), wf = fract(wc) - 0.5; vec3 wr = h33(wi); vec2 wd = wf - (wr.xy - 0.5) * 0.5; float wq = length(wd) / (0.13 + 0.16 * wr.z), wh = step(0.45, wr.z) * smoothstep(1.25, 0.55, wq) * smoothstep(0.05, 0.6, wq); g -= wd / max(length(wd), 0.02) * wh * 0.42 * wk; snowC *= 1.0 - 0.05 * wk * step(0.45, wr.z) * smoothstep(1.0, 0.2, wq); }
        }
        if (groom > 0.02) {
          // sztruks po ratraku: drobny prążek z bliska, pasy z daleka, szwy między przejazdami i ślady innych narciarzy
          float wear = smoothstep(0.30, 0.62, t3.a + (t2.b - 0.5) * 0.4); vec4 tr = vec4(0.502, 0.502, 0.5, 0.0); if (dist < 170.0) tr = mix(texture2D(uTrackT, tuv / ${TRK.toFixed(1)}), tr, smoothstep(120.0, 170.0, dist)); float tk = groom * (1.0 - gPow) * mix(0.35, 1.0, wear), cl = gPack * (1.0 - min(1.0, tr.a * 1.4 * tk)) * mix(1.0, 0.35, wear);
          float ph = vData.x * 62.8, pf = vData.x * 17.9, c1 = cl * (1.0 - smoothstep(0.8, 2.4, fwidth(ph))), c2 = cl * (1.0 - smoothstep(0.7, 2.6, fwidth(pf))), sm = abs(fract(vData.x / 4.7 + 0.5) - 0.5) * 4.7, sw = max(fwidth(vData.x), 0.05);
          g += ac * (cos(ph) * c1 * 0.58 + cos(pf) * c2 * 0.16); snowC *= 1.0 - (c1 * 0.085 * (0.5 - 0.5 * sin(ph)) + c2 * 0.04 * (0.5 - 0.5 * sin(pf))) * vec3(1.0, 0.72, 0.42);
          // pasy po kolejnych przejazdach ratraka: jeden w górę, drugi w dół, więc inaczej łapią światło
          snowC *= 1.0 - 0.030 * gPack * step(0.5, fract(vData.x / 9.4)) * (1.0 - smoothstep(500.0, 900.0, dist));
          g -= ac * sign(fract(vData.x / 4.7 + 0.5) - 0.5) * smoothstep(sw * 2.0, sw * 0.4, sm) * gPack * 0.22 * min(1.0, 0.1 / sw);
          g -= (ac * (tr.r - 0.502) + al * (tr.g - 0.502)) * 2.2 * tk * mix(1.0, 0.45, gIce); snowC *= 1.0 - tr.a * tk * vec3(0.055, 0.035, 0.018); gCut = tr.a * tk * 0.5;
        }
        if (rough > 0.01) { vec3 b = texture2D(uBumpT, P / ${BUMP.size.toFixed(1)} + ${(0.5 / BUMP.n).toFixed(6)}).rgb, b2 = texture2D(uBumpT, P.yx / 2.9 + 0.3).rgb; g -= ((b.gb - 0.5) * ${(2 * BG * BUMP.amp).toFixed(4)} + (b2.bg - 0.5) * 0.55 * midK) * rough; snowC *= mix(1.0, 0.92 + 0.14 * mix(b.r, b2.r, 0.6), rough); }
        if (gIce > 0.01) { // lód: ciemniejszy, gładki, z jaśniejszymi żyłkami i rysami od krawędzi
          vec4 v1 = texture2D(uNoise, P * 0.19), v2 = texture2D(uNoise, iuv * vec2(1.9, 0.11)); float vein = smoothstep(0.62, 0.80, v1.b), scr = smoothstep(0.66, 0.78, v2.b) * midK;
          vec3 iceC = mix(vec3(0.58, 0.700, 0.785), vec3(0.73, 0.815, 0.875), t2.b * 0.7 + v1.a * 0.3); iceC = mix(iceC, vec3(0.86, 0.91, 0.95), max(vein * 0.5, scr * 0.55)); snowC = mix(snowC, iceC, gIce * 0.88); g += (v2.rg - 0.5) * vec2(0.5, 0.06) * scr * gIce + (v1.rg - 0.5) * 0.12 * gIce; gCut += scr * gIce * 0.4;
        }
        #ifdef SNOW_FIELD
        float dw = defW(P);
        if (dw > 0.001) {
          vec4 df = texture2D(uDef, P / ${FIELD.W.toFixed(1)});
          float e = uDefPx * ${(FIELD.W * 1.4).toFixed(1)}, h0 = mix(df.g, -df.r, smoothstep(0.0, 0.012, df.r)); vec2 dg = vec2(defH(P + vec2(e, 0.0)) - h0, defH(P + vec2(0.0, e)) - h0) / e * dw; float cut = smoothstep(0.0, 0.012, df.r) * dw, deb = df.a * dw;
          g = g * (1.0 - cut * 0.72 * df.b) - dg * 1.15; g += (n1 * 0.9 + n2 * 0.5) * deb * 0.55; gCut = max(gCut, cut * df.b);
          // dno rowka widzi mniej nieba, a światło przechodzi przez ścianki i jest niebieskie
          float dp = min(1.0, df.r * 5.5) * cut; gDeep = dp; snowC *= mix(vec3(1.0), vec3(0.72, 0.87, 0.985), dp); vis *= 1.0 - 0.62 * dp; snowC = mix(snowC, vec3(0.90, 0.92, 0.95), deb * gIce * 0.8);
          if (df.r > 0.004 && uSunTan < 8.0) { float sh = 0.0; vec2 sd = normalize(uLitDir.xz + 1e-5); for (int i = 1; i < 6; i++) { float l = 0.030 * float(i) * (0.7 + 0.34 * float(i)); sh = max(sh, (defH(P + sd * l) - h0 - l * uSunTan) / (0.012 + l * 0.10)); } gShade = 1.0 - clamp(sh, 0.0, 1.0) * 0.86 * dw; }
        }
        #endif
        vec3 rockG = vec3(0.0);
        if (gRock > 0.01) {
          vec4 rk = rockTri(vWP, wn, 0.135), rf = rockTri(vWP, wn, 0.024); rockG = rk.xyz * 0.95 + rf.xyz * 0.8; vec4 t5 = texture2D(uNoise, vec2((P.x - P.y) * 0.5, vWP.y * 1.6) * 0.012);
          vec3 rockC = rockTone(vWP, rk.w, rf.w, t3.a, t5.b);
          float cap = smoothstep(0.60, 0.80, normalize(wn + rockG * 0.8).y + (t5.a - 0.5) * 0.35); gRock *= 1.0 - cap; diffuseColor.rgb = mix(snowC, rockC, gRock);
        } else diffuseColor.rgb = snowC;
        gN = normalize(wn + vec3(g.x, 0.0, g.y) * (1.0 - gRock) + rockG * gRock);
        #ifdef OPEN
        float fk = smoothstep(uFarK.x, uFarK.y, dist); if (fk > 0.0) { farLook(vWP, wn, dist); gN = normalize(mix(gN, fN, fk)); diffuseColor.rgb = mix(diffuseColor.rgb, fC, fk); gRock = mix(gRock, fRock, fk); gPow *= 1.0 - fk; gPack *= 1.0 - fk; gIce *= 1.0 - fk; }
        #endif`)
      // światło wnika w śnieg i wychodzi obok, dlatego granica cienia na puchu jest miękka i lekko chłodna
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Snow(const in IncidentLight L, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 gc, const in PhysicalMaterial mt, inout ReflectedLight rl) {
          RE_Direct_Physical(L, gp, gn, gv, gc, mt, rl); float c = dot(gn, L.direction), k = (0.16 + 0.30 * gPow) * (1.0 - gRock) * (1.0 - gIce), w = max(0.0, (c + k) / ((1.0 + k) * (1.0 + k))) - max(0.0, c); rl.directDiffuse += L.color * BRDF_Lambert(mt.diffuseColor) * w * mix(vec3(1.0), vec3(0.80, 0.93, 1.08), step(0.0, w)); }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Snow`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(mix(0.86, 0.60, gPack), 0.50, gCut), 0.27, gIce); roughnessFactor = mix(roughnessFactor, 0.92, gRock);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `
        vec3 Vw = normalize(cameraPosition - vWP), Hw = normalize(Vw + uLitDir); float day = 1.0 - uNight, sn = 1.0 - gRock, occ = vData.z * vis;
        // światło nieba przysłania rzeźba terenu, a w zagłębieniach oddaje je oświetlony śnieg obok
        vec3 dir = (reflectedLight.directDiffuse + reflectedLight.directSpecular * (1.0 + 0.9 * gPack + 1.5 * gIce)) * gShade;
        outgoingLight = dir * mix(0.55 + 0.45 * vData.z, 1.0, 0.5) + reflectedLight.indirectDiffuse * occ + diffuseColor.rgb * uBounce * mix(vec3(1.0), vec3(0.42, 0.62, 0.92), gDeep) * (1.0 - vis * mix(1.0, vData.z, 0.5)) * sn;
        // połysk ubitego śniegu i odbicie nieba w lodzie
        float fr = 0.02 + 0.98 * pow(1.0 - clamp(dot(gN, Vw), 0.0, 1.0), 5.0); vec3 Rw = reflect(-Vw, normalize(mix(wn, gN, 0.6))); vec3 sky = mix(uSkyH, uSkyT, sqrt(clamp(Rw.y, 0.0, 1.0))); outgoingLight += sky * fr * (0.95 * gIce + 0.42 * gPack + 0.24 * gCut + 0.09) * occ * sn;
        // iskrzenie: dwa rozmiary kryształków, dobrane do odległości
        if (day > 0.1 && dist < 80.0 && gIce < 0.9) { float lv = max(0.0, log2(dist * 0.30)), l0 = floor(lv), s0 = 96.0 / exp2(l0); float gl = mix(glint(P * s0, gN, Hw, 0.9955), glint(P * s0 * 0.5 + 7.3, gN, Hw, 0.9955), lv - l0); outgoingLight += reflectedLight.directDiffuse * gShade * gl * mix(8.0, 15.0, gPow) * (1.0 - gIce) * exp(-dist * 0.032) * sn; }
        outgoingLight += diffuseColor.rgb * uLampCol * LAMPK * uNight * 0.62 * pow(clamp(dot(gN, vec3(0.31, 0.93, 0.19)), 0.0, 1.0), 2.5);
        #include <opaque_fragment>`);
  };
  const build = m.onBeforeCompile; m.onBeforeCompile = (s) => { build(s); nearShadow(s); }; const key = `snow${field ? 'F' : ''}${fine ? 'P' : ''}${open ? 'O' : ''}`; m.customProgramCacheKey = () => key; return m;
}

/**
 * Odkształcalny śnieg: rysuje w teksturze rowki, odsypy i zagłębienia z położenia, nacisku i zapadnięcia nart oraz ciała,
 * a wokół narciarza zagęszcza siatkę terenu, żeby były prawdziwą rzeźbą, w której narta naprawdę się chowa.
 */
export class SnowField {
  constructor(renderer, scene, quality) {
    this.r = renderer; this.scene = scene; const q = quality; this.res = q === 'medium' ? 768 : q === 'ultra' ? 1536 : 1024; this.K = q === 'medium' ? 9 : q === 'ultra' ? 18 : 12; this.R = q === 'medium' ? 6.5 : q === 'ultra' ? 10 : 7.5; this.R1 = q === 'medium' ? 1.8 : 2.8; this.at = new THREE.Vector3(); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sp = new THREE.Sphere(); this.max = 160; this.n = 0; this.nc = 0; this.c = null; this.key = '';
    const rt = (this.rt = new THREE.WebGLRenderTarget(this.res, this.res, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); fieldU.uDef.value = rt.texture; fieldU.uDefPx.value = 1 / this.res;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.st = new THREE.Scene(); const P = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), I = [0, 1, 2, 0, 2, 3];
    const mk = (names, max, mat) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); const A = names.map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.st.add(m); return { g, A, m }; };
    // świeżo odsłonięty pasek okna jest czysty, a nowe ślady tylko pogłębiają stare
    this.wipe = mk(['aR'], 8, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'attribute vec4 aR; void main(){ gl_Position = vec4(mix(aR.xy, aR.zw, position.xy * 0.5 + 0.5) * 2.0 - 1.0, 0.0, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }' }));
    this.stamp = mk(['aS', 'aB', 'aC', 'aD'], this.max, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `attribute vec4 aS, aB, aC, aD; varying float vD; varying vec2 vM; varying vec4 vS, vB, vC; void main(){ vec2 a = aS.xy, b = aS.zw, d = b - a; float l = length(d); d = l > 1e-4 ? d / l : vec2(1.0, 0.0); vec2 n = vec2(-d.y, d.x); float w = aB.x + aC.x; vM = mix(a - d * w, b + d * w, position.x * 0.5 + 0.5) + n * position.y * w; vS = aS; vB = aB; vC = aC; vD = aD.x; gl_Position = vec4(vM / ${FIELD.W.toFixed(1)} * 2.0 - 1.0, 0.0, 1.0); }`,
      fragmentShader: `varying float vD; varying vec2 vM; varying vec4 vS, vB, vC;
        float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
        // aB: połowa szerokości, głębokość, odsyp, ubicie; aC: szerokość odsypu, strona odsypu, okruchy, miękkość brzegu
        void main(){ vec2 a = vS.xy, d = vS.zw - a; float ll = dot(d, d), t = ll > 1e-8 ? clamp(dot(vM - a, d) / ll, 0.0, 1.0) : 0.0; vec2 q = vM - a - d * t; float r = length(q), l = sqrt(ll), sd = ll > 1e-8 ? sign(dot(q, vec2(-d.y, d.x))) : 0.0;
          float nz = n2(vM * 31.0) * 0.6 + n2(vM * 74.0) * 0.4, e = r / vB.x + (nz - 0.5) * 0.22 * vC.w, tip = ll > 1e-8 && vC.w < 0.9 ? smoothstep(0.0, 0.16, min(t, 1.0 - t) * l + 0.05) : 1.0;
          float in1 = (1.0 - smoothstep(1.0 - 0.75 * vC.w - 0.12, 1.0, e)) * tip, x = (r - vB.x) / vC.x, side = sd == 0.0 || vC.y == 0.0 ? 1.0 : 1.0 + sd * vC.y, rg = smoothstep(-0.25, 0.22, x) * smoothstep(1.0, 0.30, x) * (0.45 + 0.9 * nz) * side * tip;
          gl_FragColor = vec4(mix(vB.y, vD, t) * in1, vB.z * max(rg, 0.0), vB.w * in1, vC.z * max(in1 * 0.5, max(rg, 0.0) * step(0.34, nz))); }` }));
    this.mesh = null;
  }
  /** Buduje dane siatki dla nowej trasy. */
  attach(T, open = null) {
    this.detach(); this.T = T; this.open = open; const { nc, nr } = T, tex = (D) => { const t = new THREE.DataTexture(D, nc, nr, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }, n = nc * nr, A = new Float32Array(n * 4), B = T.gData, C = T.gType;
    for (let i = 0; i < n; i++) { A[i * 4] = T.h[i]; A[i * 4 + 1] = T.nx[i]; A[i * 4 + 2] = T.nz[i]; A[i * 4 + 3] = 1; } this.tex = [tex(A), tex(B), tex(C)];
    const U0 = { uTA: { value: this.tex[0] }, uTB: { value: this.tex[1] }, uTC: { value: this.tex[2] }, uDs: { value: T.ds }, uK: { value: this.K } }; this.lod = [this.grid(this.K, 420, { ...U0, uBox: { value: new THREE.Vector4(0, 0, 0, 0) } }), this.grid(this.K * 3, 24, { ...U0, uBox: { value: new THREE.Vector4(0, 0, 0, 1) } }), this.grid(1, 420, { ...U0, uBox: { value: new THREE.Vector4(0, 0, 0, 0) } })]; this.mesh = this.lod[0].mesh;
    // gładka komórka bez śladów wygląda tak samo z dwóch trójkątów, więc zagęszczamy tylko te z grudami (2) albo odciskiem (1)
    this.mark = new Uint8Array(n); this.lumps(); this.key = ''; this.c = null;
  }
  lumps() { const T = this.T, { nc, nr } = T, M = this.mark; for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) { const i = r * nc + c; if (Math.max(T.ru[i], T.ru[i + 1], T.ru[i + nc], T.ru[i + nc + 1]) > 0.002) M[i] |= 2; } }
  /** Wycinek terenu przesunął się o [dc, dr] komórek: nowe dane, a zaznaczone ślady jadą razem z nim. */
  shift([dc, dr]) {
    const T = this.T, { nc, nr } = T, M = this.mark, O = M.slice(), A = this.tex[0].image.data; M.fill(0); for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) { const q = r + dr, p = c + dc; if (q >= 0 && p >= 0 && q < nr && p < nc) M[r * nc + c] = O[q * nc + p] & 1; }
    for (let i = 0; i < nc * nr; i++) { A[i * 4] = T.h[i]; A[i * 4 + 1] = T.nx[i]; A[i * 4 + 2] = T.nz[i]; } for (const t of this.tex) t.needsUpdate = true; this.lumps(); this.key = '';
  }
  /** Siatka K × K na każdą komórkę terenu; `max`: ile komórek naraz. */
  grid(K, max, u) {
    const V = new Float32Array((K + 1) * (K + 1) * 3), I = new Uint16Array(K * K * 6); let k = 0, w = 0; for (let y = 0; y <= K; y++) for (let x = 0; x <= K; x++, k += 3) { V[k] = x / K; V[k + 1] = y / K; }
    for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { const a = y * (K + 1) + x, b = a + 1, c = a + K + 1, d = c + 1; I[w++] = a; I[w++] = b; I[w++] = c; I[w++] = b; I[w++] = d; I[w++] = c; }
    const g = new THREE.InstancedBufferGeometry(), at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; g.setAttribute('position', new THREE.BufferAttribute(V, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.instanceCount = 0;
    const cell = at('aCell', 4), row = at('aRow', 3), mesh = new THREE.Mesh(g, snowMaterial({ field: true, fine: u, open: this.open })); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.renderOrder = 1; this.scene.add(mesh); return { mesh, g, cell, row, max, u, n: 0 };
  }
  detach() { if (!this.mesh) return; for (const l of this.lod) { l.mesh.removeFromParent(); l.g.dispose(); l.mesh.material.dispose(); } for (const t of this.tex) t.dispose(); this.mesh = null; this.T = null; }
  dispose() { this.detach(); this.rt.dispose(); this.wipe.g.dispose(); this.wipe.m.material.dispose(); this.stamp.g.dispose(); this.stamp.m.material.dispose(); fieldU.uDef.value = null; fieldU.uDefC.value.set(1e6, 1e6, 0, 0); }
  /** Czyści wszystkie ślady (nowy przejazd). */
  clear() { this.c = null; this.n = 0; this.smooth(); }
  smooth() { const M = this.mark; if (M) for (let i = 0; i < M.length; i++) M[i] &= 2; }
  /** Zaznacza komórki, w których odcisk zmienił kształt śniegu. */
  touch(x0, x1, z0, z1) {
    const T = this.T, { nc, nr, off, cr, ds } = T, r0 = clamp(Math.floor((-z1 - T.course.d0) / ds), 0, nr - 2), r1 = clamp(Math.floor((-z0 - T.course.d0) / ds), 0, nr - 2);
    for (let r = r0; r <= r1; r++) { const a = x0 - Math.max(cr[r], cr[r + 1]), b = x1 - Math.min(cr[r], cr[r + 1]); let lo = 0, hi = nc - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (off[m] <= a) lo = m; else hi = m; } for (let c = lo; c < nc - 1 && off[c] <= b; c++) this.mark[r * nc + c] |= 1; }
  }
  /** Odcisk od punktu A do B (świat x, z): `w` połowa szerokości, `d` głębokość (na końcu `d2`), `g` wysokość odsypu, `gw` jego szerokość, `side` strona, `pack` ubicie, `deb` okruchy, `soft` miękkość brzegu. */
  add(ax, az, bx, bz, w, d, { d2 = d, g = 0, gw = 0.06, side = 0, pack = 1, deb = 0, soft = 0.3 } = {}) {
    const W = FIELD.W, m = w + gw, ox = Math.floor(((ax + bx) / 2) / W) * W, oz = Math.floor(((az + bz) / 2) / W) * W, x0 = Math.min(ax, bx) - m - ox, x1 = Math.max(ax, bx) + m - ox, z0 = Math.min(az, bz) - m - oz, z1 = Math.max(az, bz) + m - oz, [S, B, C, E] = this.stamp.A, e = 2 * W / this.res; if (this.T) this.touch(x0 + ox - e, x1 + ox + e, z0 + oz - e, z1 + oz + e);
    for (let i = x0 < 0 ? -1 : 0; i <= (x1 > W ? 1 : 0); i++) for (let j = z0 < 0 ? -1 : 0; j <= (z1 > W ? 1 : 0); j++) { if (this.n >= this.max) return false; const k = this.n++, dx = -ox - i * W, dz = -oz - j * W; S.setXYZW(k, ax + dx, az + dz, bx + dx, bz + dz); B.setXYZW(k, w, Math.min(d, FIELD.D), Math.min(g, FIELD.G), pack); C.setXYZW(k, gw, side, deb, soft); E.setX(k, Math.min(d2, FIELD.D)); }
    return true;
  }
  /** Przesuwa okno i siatkę za narciarzem i nanosi zebrane odciski. `back`: kierunek kamery, tam widać więcej śladów. */
  update(x, z, bx, bz) {
    if (!this.mesh) return; const W = FIELD.W, N = this.res, e = W / N, cx = Math.round((x + bx * 3) / e), cz = Math.round((z + bz * 3) / e), H = N / 2, R = this.wipe.A[0]; let k = 0;
    const strip = (a, b, ax) => { /* kolumny (albo wiersze) teksli od a do b */ for (let i = a; i < b; ) { const u = ((i % N) + N) % N, len = Math.min(b - i, N - u); if (ax) R.setXYZW(k++, u / N, 0, (u + len) / N, 1); else R.setXYZW(k++, 0, u / N, 1, (u + len) / N); i += len; } };
    if (!this.c || Math.abs(cx - this.c[0]) >= N || Math.abs(cz - this.c[1]) >= N) R.setXYZW(k++, 0, 0, 1, 1); else { const [ox, oz] = this.c; if (cx > ox) strip(ox + H, cx + H, true); else if (cx < ox) strip(cx - H, ox - H, true); if (cz > oz) strip(oz + H, cz + H, false); else if (cz < oz) strip(cz - H, oz - H, false); }
    this.c = [cx, cz]; fieldU.uDefC.value.set(cx * e, cz * e, W / 2, this.R);
    if (k || this.n) {
      this.wipe.g.instanceCount = k; this.wipe.m.visible = k > 0; R.needsUpdate = k > 0; this.stamp.g.instanceCount = this.n; this.stamp.m.visible = this.n > 0; for (const a of this.stamp.A) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = this.n > 0; }
      const r = this.r, old = r.getRenderTarget(), ac = r.autoClear, sh = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.render(this.st, this.cam); r.setRenderTarget(old); r.autoClear = ac; r.shadowMap.autoUpdate = sh; this.n = 0;
    }
    this.at.set(x + bx * 1.8, 0, z + bz * 1.8); this.cells(cx * e, cz * e);
  }
  /** Komórki terenu zastąpione gęstą siatką; w zwykłej siatce są w tym czasie wyłączone. */
  cells(x, z) {
    const T = this.T, { nc, nr, off, cr, ds } = T, d = -z, span = (R, px, pd) => { const r0 = clamp(Math.floor((pd - R - T.course.d0) / ds), 0, nr - 2), r1 = clamp(Math.floor((pd + R - T.course.d0) / ds), 0, nr - 2), o = px - cr[(r0 + r1) >> 1]; let c0 = 0, c1 = nc - 2; while (c0 < nc - 2 && off[c0 + 1] < o - R) c0++; while (c1 > c0 && off[c1] > o + R) c1--; return [r0, r1, c0, c1]; };
    const B = this.lod[1], A = this.lod[0], a = span(this.R + 1, x, d), b = span(this.R1, this.at.x, -this.at.z); while ((a[1] - a[0] + 1) * (a[3] - a[2] + 1) > A.max) a[3]--; while ((b[1] - b[0] + 1) * (b[3] - b[2] + 1) > B.max) b[3]--; const key = a + '|' + b; if (key !== this.key) { this.key = key; B.u.uBox.value.set(b[2], b[0], b[3] + 1, b[1] + 1); if (!this.off) T.hide(...a); }
    this.box = [a, b];
  }
  /** Rysujemy tylko komórki, które widzi kamera; wołane po jej ustawieniu, tuż przed rysowaniem, żeby przy zmianie ujęcia nie było dziury w śniegu. */
  cull(cam) {
    if (!this.mesh || !this.box) return; if (this.off) { for (const l of this.lod) l.mesh.visible = false; return; } const T = this.T, { nc, cr, off, ds } = T, [A, B, C] = this.lod, M = this.mark, [a, b] = this.box; cam.updateMatrixWorld();
    A.n = B.n = C.n = 0; const inB = (r, c) => r >= b[0] && r <= b[1] && c >= b[2] && c <= b[3], F = this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), S = this.sp;
    for (let r = a[0]; r <= a[1]; r++) for (let c = a[2]; c <= a[3]; c++) { S.center.set((cr[r] + cr[r + 1] + off[c] + off[c + 1]) / 2, T.h[r * nc + c], -T.d(r) - ds / 2); S.radius = 3.6; if (!F.intersectsSphere(S)) continue; const l = !M[r * nc + c] ? C : inB(r, c) ? B : A, k = l.n++; l.cell.setXYZW(k, cr[r], cr[r + 1], off[c], off[c + 1]); l.row.setXYZ(k, c, r, -T.d(r)); }
    for (const l of this.lod) { for (const t of [l.cell, l.row]) { t.clearUpdateRanges(); t.addUpdateRange(0, l.n * t.itemSize); t.needsUpdate = l.n > 0; } l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; }
  }
}
