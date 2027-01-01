// Trasa (linia, spadek, szerokość), siatka terenu, materiał śniegu i odległe góry.
import * as THREE from 'three';
import { Noise, rng, clamp, sat, lerp, smooth } from './util.js';
import { assets } from './assets.js';
import { bumpAt } from './snowmap.js';
import { AREA } from './massif-data.js';

/** Uniformy wspólne dla materiałów reagujących na porę dnia i pogodę. */
export const shared = {
  uTime: { value: 0 }, uNight: { value: 0 }, uWind: { value: 0.3 },
  uLampCol: { value: new THREE.Color(1.0, 0.78, 0.5) },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunTint: { value: new THREE.Color(1, 0.8, 0.6) },
  // kolor nieba u góry i przy horyzoncie, światło odbite od śniegu, tangens wysokości słońca
  uSkyT: { value: new THREE.Color() }, uSkyH: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() }, uSunTan: { value: 1 }, uLitDir: { value: new THREE.Vector3(0, 1, 0) },
};

// Mgła atmosferyczna: równomierna oraz górska, która gęstnieje w dół doliny, rozjaśniona w stronę słońca.
/** Wspólne dla wszystkich materiałów. h: gęstość na dnie doliny, zanik z wysokością (1/m), wysokość dna, siła poświaty. */
export const fogU = { fogSun: { value: { x: 0, y: 0, z: 0 } }, fogDir: { value: { x: 0, y: 1, z: 0 } }, fogH: { value: { x: 0, y: 0.007, z: 0, w: 0 } } };
for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms.fogColor) Object.assign(THREE.ShaderLib[k].uniforms, fogU);
const FC = THREE.ShaderChunk; FC.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth, vFogK; varying vec3 vFogP; uniform vec4 fogH;\n#endif'; FC.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogP = mvPosition.xyz * mat3( viewMatrix ); vFogK = fogH.x * exp(-(cameraPosition.y - fogH.z) * fogH.y);\n#endif';
FC.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
  uniform vec3 fogColor, fogSun, fogDir; uniform vec4 fogH; varying float vFogDepth, vFogK; varying vec3 vFogP;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear, fogFar;
  #endif
  vec4 airFog(vec3 p) { // droga światła przez powietrze, które jest tym gęstsze, im niżej
    float d = length(p), x = clamp(p.y * fogH.y, -30.0, 30.0), k = abs(x) < 0.001 ? 1.0 : (1.0 - exp(-x)) / x, o = vFogK * k * d;
    #ifdef FOG_EXP2
      o += fogDensity * d;
    #endif
    float s = max(dot(p / max(d, 0.01), fogDir), 0.0); s *= s; float s4 = s * s; return vec4(fogColor + fogSun * (0.35 * s + s4 * s4 * s4) * fogH.w, 1.0 - exp(-o)); }
#endif`;
FC.fog_fragment = '#ifdef USE_FOG\n { vec4 fg = airFog( vFogP ); gl_FragColor.rgb = mix( gl_FragColor.rgb, fg.rgb, fg.a ); }\n#endif';

// ------------------------------------------------------------------ TRASA
/** Oś jednej trasy: przebieg, wysokość i szerokość w funkcji odległości d. */
class Path {
  constructor(len, d0, cx, el, hw) { Object.assign(this, { len, d0, cx, el, hw }); }
  _at(arr, d) { const f = clamp(d - this.d0, 0, arr.length - 1.001), i = f | 0; return arr[i] + (arr[i + 1] - arr[i]) * (f - i); }
  x(d) { return this._at(this.cx, d); }
  y(d) { return this._at(this.el, d); }
  half(d) { return this._at(this.hw, d); }
  dx(d) { return (this.x(d + 1.5) - this.x(d - 1.5)) / 3; }
  slope(d) { return (this.y(d - 2) - this.y(d + 2)) / 4; }
  /** Kurs (yaw) stycznej do trasy; 0 = prosto w dół (−Z). */
  yaw(d) { return -Math.atan(this.dx(d)); }
}
export class Course extends Path {
  constructor(def) {
    const d0 = -240, d1 = def.len + 330, n = d1 - d0 + 1; super(def.len, d0, new Float32Array(n), new Float32Array(n), new Float32Array(n));
    this.def = def; this.d1 = d1; this.noise = new Noise(def.seed); const r = (this.r = rng(def.seed * 7919)); this.pads = [];
    const waves = def.curves.map(([a, l]) => [a, (Math.PI * 2) / l, r() * 6.28]);
    this.drops = [];
    for (let i = 0; i < def.drops; i++) this.drops.push(lerp(def.len * 0.2, def.len * 0.86, (i + 0.5 + r.range(-0.25, 0.25)) / def.drops));
    const N = this.noise, base = Math.tan((def.steep * Math.PI) / 180), vary = Math.tan((def.vary * Math.PI) / 180), alp = !!def.resort;
    let e = 0;
    const slopeAt = (d) => {
      if (d < -14) return alp ? lerp(0.05, 0.8, smooth(-46, -130, d)) : lerp(0.05, 0.62, smooth(-14, -70, d));
      if (d < 12) return 0.05;
      let s = base + N.fbm(d / 210, 3.7, 3) * vary * 1.7 + Math.sin(d / 17 + N.get(d / 90, 9) * 3) * 0.018 * def.hills;
      for (const c of this.drops) { const u = d - c; s += -0.13 * smooth(-26, -8, u) * (1 - smooth(-6, 0, u)) + 0.42 * smooth(-3, 3, u) * (1 - smooth(12, 24, u)); }
      s = Math.max(0.07, s) * smooth(6, 60, d) + 0.05 * (1 - smooth(6, 60, d));
      if (alp) { s = lerp(s, 0.02, smooth(def.len - 45, def.len + 40, d)); return lerp(s, 0.16, smooth(def.len + 210, def.len + 300, d)); }
      s = lerp(s, 0.015, smooth(def.len - 25, def.len + 45, d));
      s = lerp(s, -0.07, smooth(def.len + 50, def.len + 120, d));
      return lerp(s, 0.75, smooth(def.len + 165, def.len + 240, d));
    };
    // wysokość 0 w miejscu startu (d = 0)
    for (let i = 0; i < n; i++) {
      const d = this.d0 + i, env = smooth(0, 150, d) * (1 - smooth(def.len - 150, def.len - 10, d));
      let x = 0; for (const [a, k, p] of waves) x += Math.sin(d * k + p) * a;
      this.cx[i] = x * env;
      this.hw[i] = (def.width + N.fbm(d / 120, 21, 2) * def.width * 0.35) * (1 + 0.35 * (1 - smooth(0, 80, d)) + 0.45 * smooth(def.len - 60, def.len + 30, d));
      this.el[i] = -e; e += slopeAt(d + 0.5);
    }
    const zero = this.el[-this.d0]; for (let i = 0; i < n; i++) this.el[i] -= zero;
    // osie siatki terenu; w kurorcie dochodzą dwie boczne trasy na tym samym zboczu
    this.main = new Path(def.len, d0, this.cx, this.el, this.hw); this.routes = [this]; if (alp) this.sideTrails(def, N);
  }
  sideTrails(def, N) {
    const n = this.cx.length, L = def.len, mk = (side, half, off, bump) => {
      const cx = new Float32Array(n), el = new Float32Array(n), hw = new Float32Array(n);
      for (let i = 0; i < n; i++) { const d = this.d0 + i, k = smooth(70, 250, d) * (1 - smooth(L - 270, L - 60, d)), w = smooth(60, 170, d) * (1 - smooth(L - 170, L - 40, d)); cx[i] = this.cx[i] + side * off(d) * k; el[i] = this.el[i] + bump(d) * smooth(190, 290, d) * (1 - smooth(L - 330, L - 230, d)); hw[i] = lerp(this.hw[i], half + N.fbm(d / 80, 60 + side, 2) * half * 0.4, w); }
      return new Path(L, this.d0, cx, el, hw);
    };
    const cliffs = [430, 640, 850], step = (d) => cliffs.reduce((s, c) => s + 2.6 * smooth(-34, -7, d - c) * (1 - smooth(-3, 7, d - c)), 0);
    const L1 = mk(-1, 9.5, (d) => 98 + 12 * Math.sin(d / 74) + 6 * Math.sin(d / 31 + 1), (d) => 2.4 * Math.sin(d / 41) + 0.8 * Math.sin(d / 15)), R1 = mk(1, 10.5, (d) => 104 + 9 * Math.sin(d / 88 + 2), (d) => step(d) + 1.8 * Math.sin(d / 60));
    this.routes = [this.main, L1, R1]; const a = this.routes[def.route || 0]; this.cx = a.cx; this.el = a.el; this.hw = a.hw;
  }
  /** Trasa, której krawędź jest najbliżej punktu. */
  closest(x, d) { if (this.routes.length < 2) return this; let b = null, m = 1e9; for (const r of this.routes) { const t = Math.abs(x - r.x(d)) - r.half(d); if (t < m) { m = t; b = r; } } return b; }

  /** Pełna funkcja wysokości; `o` to odległość od osi głównej trasy. */
  height(o, d) {
    let h = this.routes.length > 1 ? this.alpine(o, d) : this.classic(o, d); const x = this.main.x(d) + o;
    for (const p of this.pads) { const q = Math.hypot(x - p.x, d - p.d); if (q < p.r + p.f) h = lerp(p.h + (p.k || 0) * (d - p.d), h, smooth(p.r, p.r + p.f, q)); }
    return h;
  }
  classic(o, d) {
    const def = this.def, N = this.noise, x = this.x(d) + o, a = Math.abs(o), w = this.half(d), side = o < 0 ? -1 : 1;
    let h = this.y(d);
    const curv = clamp((this.dx(d + 6) - this.dx(d - 6)) / 12 * 16, -0.1, 0.1);
    h -= curv * clamp(o, -w - 12, w + 12);
    h += N.fbm(x / 24, d / 24, 2) * 0.32 * def.hills * smooth(-5, 40, d) * (1 - smooth(def.len - 40, def.len, d));
    const t = a - w;
    if (t > 0) {
      h += 0.75 * smooth(0, 5, t) * (1 - 0.45 * smooth(6, 16, t));
      const far = sat(t / 60), up = def.valley * (0.75 + 0.5 * N.fbm(d / 340, side * 7.3, 2));
      h += up * Math.pow(t / 100, 1.42) * 24;
      h += N.fbm(x / 78, d / 78, 4) * 13 * def.hills * far;
      h += N.fbm(x / 19 + 40, d / 19, 3) * 2.1 * smooth(3, 26, t);
      h += (N.ridged(x / 330, d / 330, 4) - 0.35) * 80 * smooth(130, 520, t) * (0.7 + def.hills * 0.4);
      if (def.open === side) { const k = smooth(62, 330, t); h -= k * (up * Math.pow(t / 100, 1.42) * 24 + 190 * k); }
    }
    return h;
  }
  /** Zbocze kurortu: trzy trasy, zalesione grzbiety między nimi, skały po prawej i płaska dolina na dole. */
  alpine(o, d) {
    const N = this.noise, x = this.main.x(d) + o, L = this.def.len; let sw = 0, sh = 0, t = 1e9;
    for (const r of this.routes) { const ox = x - r.x(d), w = r.half(d), q = Math.abs(ox) - w, k = Math.exp(-Math.max(0, q) / 13), curv = clamp((r.dx(d + 6) - r.dx(d - 6)) / 12 * 16, -0.1, 0.1); sw += k; sh += k * (r.y(d) - curv * clamp(ox, -w - 10, w + 10)); if (q < t) t = q; }
    let h = sw > 1e-5 ? sh / sw : this.main.y(d); h = lerp(h, this.main.y(d), smooth(20, 60, t)); const flat = smooth(L - 60, L + 30, d);
    h += N.fbm(x / 24, d / 24, 2) * 0.26 * smooth(-5, 40, d) * (1 - flat);
    if (t > 0) {
      const v = 1 - flat * (1 - smooth(95, 190, Math.abs(x)) * 0.9), out = smooth(24, 110, t), rk = smooth(40, 130, x) * smooth(260, 420, d) * (1 - smooth(980, 1100, d));
      h += 0.7 * smooth(0, 5, t) * (1 - 0.4 * smooth(6, 16, t)) * (1 - flat);
      h += (this.def.valley * Math.pow(t / 100, 1.45) * 25 + 3.2 * smooth(5, 30, t)) * v + N.fbm(x / 74, d / 74, 4) * 11 * smooth(4, 60, t) * v + N.fbm(x / 19 + 40, d / 19, 3) * 1.9 * smooth(3, 24, t) * v;
      h += (N.ridged(x / 62 + 9, d / 62, 4) - 0.3) * 13 * smooth(3, 34, t) * rk; // skalna brama przy Felsentor
      h += (N.ridged(x / 340, d / 340, 4) - 0.35) * 70 * out * smooth(110, 480, t) * lerp(0.25, 1, v); h -= smooth(-60, -10, d) * (1 - smooth(20, 75, d)) * (1 - smooth(70, 130, Math.abs(x))) * Math.max(0, h - this.main.y(d)) * 0.92; // plateau stacji górnej
    }
    return h;
  }
}

// ------------------------------------------------------------------ TEKSTURA SZUMU
let noiseTex = null;
export function snowNoiseTexture() {
  if (noiseTex) return noiseTex;
  const S = 512, H = new Float32Array(S * S), r = rng(5);
  const lattice = (per) => {
    const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = r();
    return (x, y) => {
      const u = (x / S) * per, v = (y / S) * per, xi = Math.floor(u), yi = Math.floor(v), fx = u - xi, fy = v - yi;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), at = (a, b) => g[((b + per) % per) * per + ((a + per) % per)];
      return lerp(lerp(at(xi, yi), at(xi + 1, yi), sx), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), sx), sy);
    };
  };
  const oct = [[6, 0.5], [13, 0.28], [29, 0.17], [61, 0.1], [127, 0.055], [251, 0.03]].map(([p, a]) => [lattice(p), a]);
  const lo = [lattice(3), lattice(8), lattice(20)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0; for (const [f, a] of oct) s += f(x, y) * a; H[y * S + x] = s; }
  const D = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, dx = H[y * S + ((x + 1) % S)] - H[y * S + ((x + S - 1) % S)], dy = H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x];
    D[i * 4] = clamp(128 - dx * 900, 0, 255); D[i * 4 + 1] = clamp(128 - dy * 900, 0, 255);
    D[i * 4 + 2] = clamp(((H[i] / 1.135 - 0.5) * 1.9 + 0.5) * 255, 0, 255);
    D[i * 4 + 3] = clamp(((lo[0](x, y) * 0.5 + lo[1](x, y) * 0.33 + lo[2](x, y) * 0.17 - 0.5) * 1.6 + 0.5) * 255, 0, 255);
  }
  noiseTex = new THREE.DataTexture(D, S, S, THREE.RGBAFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.anisotropy = 8; noiseTex.needsUpdate = true;
  return noiseTex;
}

/** Skała z trzech rzutów tekstury: xyz = zaburzenie normalnej, w = jasność. */
export const GLSL_ROCK = `vec4 rockTri(vec3 p, vec3 n, float k){ vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; vec3 a = texture2D(uRockT, vec2(p.z, -p.y) * k).rgb, b = texture2D(uRockT, vec2(p.x, -p.y) * k + 0.37).rgb, c = texture2D(uRockT, p.xz * k + 0.71).rgb;
  vec3 g = vec3(0.0, a.g * 2.0 - 1.0, a.r * 2.0 - 1.0) * w.x + vec3(b.r * 2.0 - 1.0, b.g * 2.0 - 1.0, 0.0) * w.z + vec3(c.r * 2.0 - 1.0, 0.0, 1.0 - c.g * 2.0) * w.y; return vec4(g, a.b * w.x + b.b * w.z + c.b * w.y); }
  // barwa skały: szary gnejs, cieplejsze i rdzawe partie, ciemne zacieki w szczelinach, warstwy biegnące przez ścianę
  vec3 rockTone(vec3 p, float fine, float coarse, float zone, float band){ float k = clamp(fine * 0.75 + (coarse - 0.5) * 0.55 + 0.12, 0.0, 1.0); vec3 a = mix(vec3(0.085, 0.088, 0.100), vec3(0.420, 0.410, 0.405), k), b = mix(vec3(0.094, 0.082, 0.076), vec3(0.440, 0.395, 0.360), k); vec3 c = mix(a, b, 0.85 * smoothstep(0.46, 0.76, zone)); float ly = 0.5 + 0.5 * sin(p.y * 0.115 + band * 9.0 + (p.x + p.z) * 0.012); return c * (0.80 + 0.34 * smoothstep(0.15, 0.85, ly)) * (0.86 + 0.28 * coarse); }`;

/** Odległe góry: prawdziwa rzeźba Alp z mapą normalnych, śniegiem, skałą i lasami w dolinach. */
function alpsMaterial(A, treeline) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNoise: { value: snowNoiseTexture() }, uRockT: { value: assets.tex.rock }, uMN: { value: assets.tex.massifN }, uA: { value: new THREE.Vector2(A.ax, A.ay) }, uR: { value: new THREE.Vector2(A.rx, A.ry) }, uTree: { value: treeline } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aData; varying float vK; varying vec3 vWP; varying vec3 vWN;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvK = aData.y; vWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uNoise, uRockT, uMN; uniform vec2 uA, uR; uniform float uTree; varying float vK; varying vec3 vWP; varying vec3 vWN; ${GLSL_ROCK} float gRock; vec3 gN;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 P = vWP.xz, px = uA + (uR * P.x + vec2(uR.y, -uR.x) * -P.y) / 26.5536; vec3 an = texture2D(uMN, (px * 0.5 + vec2(959.75, -0.25)) / vec2(1872.0, 960.0)).rgb; vec2 e = 1.0 - an.rg * 2.0; vec3 dn = normalize(vec3(dot(e, uR), sqrt(max(0.02, 1.0 - dot(e, e))) * 1.35, -dot(e, vec2(uR.y, -uR.x))));
        vec3 wn = normalize(mix(normalize(vWN), dn, vK)); vec4 t1 = texture2D(uNoise, P * 0.00115), t2 = texture2D(uNoise, P * 0.0062 + 0.3); vec3 det = vec3(0.0), rockC = vec3(0.0); float slp = wn.y + (t2.b - 0.5) * 0.22;
        float wood = smoothstep(uTree + 70.0, uTree - 90.0, vWP.y + (t1.b - 0.5) * 330.0 + (t2.b - 0.5) * 120.0) * smoothstep(0.34, 0.46, t1.a * 0.55 + t2.b * 0.45) * smoothstep(0.62, 0.74, wn.y); gRock = 0.0;
        if (slp < 0.95 || wood > 0.0) { // faktura skał tylko tam, gdzie może się pokazać
        vec4 rk = rockTri(vWP, wn, 0.0042), rf = rockTri(vWP, wn, 0.021); det = rk.xyz * 0.42 + rf.xyz * 0.28 * exp(-length(vViewPosition) * 0.00035);
        gRock = smoothstep(0.80, 0.62, slp + (rk.w - 0.5) * 0.30); float ledge = smoothstep(0.66, 0.86, normalize(wn + det * 0.9).y); gRock *= 1.0 - ledge * 0.85;
        // śnieżne żleby i półki na wielkich ścianach
        vec2 aw = abs(normalize(vWN).xz) + 0.001; aw /= aw.x + aw.y; float yy = vWP.y * 0.00042, gl = texture2D(uNoise, vec2(P.y * 0.0021 + t1.b * 0.05, yy)).b * aw.x + texture2D(uNoise, vec2(P.x * 0.0021 + t1.b * 0.05, yy + 0.4)).b * aw.y;
        float bd = texture2D(uNoise, vec2(t1.b * 0.3 + (P.x + P.y) * 0.0002, vWP.y * 0.0034 + t2.b * 0.12)).b; gRock *= 1.0 - 0.88 * max(smoothstep(0.50, 0.60, gl + (t2.b - 0.5) * 0.25), 0.8 * smoothstep(0.56, 0.66, bd + (rf.w - 0.5) * 0.3));
        rockC = rockTone(vWP * 0.5, rk.w, rf.w, t1.a, t2.b); }
        vec3 snowC = vec3(0.940, 0.952, 0.968) * (0.985 + 0.03 * t2.b); diffuseColor.rgb = mix(snowC, rockC, gRock) * mix(0.72, 1.0, an.b);
        if (wood > 0.0) { float crown = texture2D(uNoise, vec2(P.x, P.y + vWP.y) * 0.052).b * 0.6 + texture2D(uNoise, P * 0.017).b * 0.4; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.030, 0.052, 0.055), vec3(0.19, 0.24, 0.27), smoothstep(0.42, 0.78, crown)), wood * 0.94); } gRock = max(gRock, wood * 0.8);
        gN = normalize(wn + det * gRock * (1.0 - wood) + vec3(t2.r - 0.5, 0.0, t2.g - 0.5) * (0.22 + wood * 0.9));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);');
  };
  m.customProgramCacheKey = () => 'alps'; return m;
}

// ------------------------------------------------------------------ MASYW: WYGLĄD Z DALEKA
/** Zakres map masywu w komórkach mapy wysokości: [u0, v0, szerokość, wysokość]. */
export const MAP = [0, 0, 1872, 960];
/** Dalekie zbocza masywu: z bliska normalne z samej siatki, dalej normalne i cień z map policzonych z tej samej rzeźby, po której się jeździ, oraz prawdziwy zasięg lasów. Za brzegiem mapa odbija się jak w lustrze. */
export const GLSL_FAR = `uniform sampler2D uMN, uMC; uniform vec4 uMR; uniform vec2 uNear; vec3 fN, fC; float fRock;
  float fh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030) + 0.137); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float fvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), f.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + vec2(1.0, 1.0)), f.x), f.y); }
  vec2 massifUV(vec2 P){ return (uMR.xy - P / 53.1072) * uMR.zw; }
  vec3 massifN(vec2 P, out float ao){ vec2 m = mod(massifUV(P), 2.0), f = step(1.0, m); vec3 a = texture2D(uMN, mix(m, 2.0 - m, f)).rgb; vec2 q = (a.rg * 2.0 - 1.0) * (1.0 - 2.0 * f); ao = a.b; return vec3(q.x, sqrt(max(0.01, 1.0 - dot(q, q))), q.y); }
  void farLook(vec3 W, vec3 vn, float dist){
    vec2 P = W.xz; float ao; vec3 wn = massifN(P, ao); wn = normalize(mix(vn, wn, smoothstep(uNear.x, uNear.y, dist))); vec4 t1 = texture2D(uNoise, P * 0.00115), t2 = texture2D(uNoise, P * 0.0062 + 0.3), mc = texture2D(uMC, massifUV(P)); vec3 det = vec3(0.0), rockC = vec3(0.0); float ny = wn.y / sqrt(wn.y * wn.y + (1.0 - wn.y * wn.y) * 0.5487), slp = ny + (t2.b - 0.5) * 0.16;
    vec2 cq = vec2(P.x, P.y + W.y * 0.7); float px = dist * 0.0013, crown = 0.5; if (mc.r > 0.01) crown = mix(fvn(mat2(0.80, 0.60, -0.60, 0.80) * cq * 0.19), 0.5, smoothstep(1.2, 5.0, px)) * 0.46 + mix(fvn(mat2(0.39, -0.92, 0.92, 0.39) * cq * 0.071), 0.5, smoothstep(4.0, 15.0, px)) * 0.32 + fvn(P * 0.021) * 0.22; float dens = mc.r + (t2.b - 0.5) * 0.55 * step(0.02, mc.r) + (t1.b - 0.5) * 0.35 * step(0.02, mc.r), wood = smoothstep(0.0, 0.24, dens * 1.5 - 0.14 - crown * mix(1.0, 0.55, smoothstep(3500.0, 9000.0, dist))) * smoothstep(0.50, 0.66, ny + (crown - 0.5) * 0.2); fRock = 0.0;
    if (slp < 0.92) { vec4 rk = rockTri(W, wn, 0.0042), rf = rockTri(W, wn, 0.021); det = rk.xyz * 0.42 + rf.xyz * 0.30 * exp(-dist * 0.00035); fRock = smoothstep(0.81, 0.63, slp + (rk.w - 0.5) * 0.30); float ledge = smoothstep(0.56, 0.78, normalize(wn + det * 0.9).y); fRock *= 1.0 - ledge * 0.85;
      vec2 aw = abs(normalize(wn).xz) + 0.001; aw /= aw.x + aw.y; float yy = W.y * 0.00042, gl = texture2D(uNoise, vec2(P.y * 0.0021 + t1.b * 0.05, yy)).b * aw.x + texture2D(uNoise, vec2(P.x * 0.0021 + t1.b * 0.05, yy + 0.4)).b * aw.y; fRock *= 1.0 - 0.75 * smoothstep(0.52, 0.62, gl + (t2.b - 0.5) * 0.25);
      rockC = rockTone(W * 0.5, rk.w, rf.w, t1.a, t2.b); }
    vec3 snowC = vec3(0.940, 0.952, 0.968) * (0.985 + 0.03 * t2.b); snowC = mix(snowC, vec3(0.885, 0.915, 0.945), mc.g * 0.9); fC = mix(snowC, rockC, fRock) * mix(vec3(0.76, 0.80, 0.87), vec3(1.0), ao);
    if (wood > 0.0) { vec3 tc = mix(vec3(0.016, 0.030, 0.022), vec3(0.085, 0.118, 0.088), smoothstep(0.26, 0.74, crown)) * (0.75 + 0.7 * t1.a); tc = mix(tc, vec3(0.62, 0.68, 0.74), smoothstep(0.58, 0.84, crown) * 0.50); fC = mix(fC, tc, wood * 0.95); } fRock = max(fRock, wood * 0.8);
    fN = normalize(wn + det * fRock * (1.0 - wood) + vec3(t2.r - 0.5, 0.0, t2.g - 0.5) * (0.16 + wood * 0.9)); }`;
export const farUniforms = () => ({ uMN: { value: assets.tex.massifN }, uMC: { value: assets.tex.massifC }, uMR: farMap, uNear: farNear });
/** `farMap`: położenie map względem punktu zero świata; `farNear`: odległości, między którymi normalne z siatki ustępują mapie. */
const farMap = { value: new THREE.Vector4() }, farNear = { value: new THREE.Vector2() };
export function placeFar(r0, r1) { farMap.value.set(AREA.uc - MAP[0], AREA.vc - MAP[1], 1 / MAP[2], 1 / MAP[3]); farNear.value.set(r0, r1); }
export function massifFar(range, near) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNoise: { value: snowNoiseTexture() }, uRockT: { value: assets.tex.rock }, uRange: { value: range } }, farUniforms());
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${near ? 'attribute vec4 aMorph;' : 'attribute float aMorph;'} uniform float uRange; varying vec3 vWP, vWN;`).replace('#include <beginnormal_vertex>', `float mk = clamp((distance(cameraPosition, (modelMatrix * vec4(position, 1.0)).xyz) / uRange - 0.80) * 6.0, 0.0, 1.0); vec3 objectNormal = ${near ? 'normalize(mix(normal, aMorph.yzw, mk))' : 'vec3(0.0, 1.0, 0.0)'}; vWN = objectNormal;`).replace('#include <begin_vertex>', `vec3 transformed = position; transformed.y += aMorph${near ? '.x' : ''} * mk;`).replace('#include <fog_vertex>', '#include <fog_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uNoise, uRockT; varying vec3 vWP, vWN; ${GLSL_ROCK} ${GLSL_FAR}`).replace('#include <color_fragment>', '#include <color_fragment>\nfarLook(vWP, normalize(vWN), length(vViewPosition)); diffuseColor.rgb = fC;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(fN, 0.0)).xyz);');
  };
  m.customProgramCacheKey = () => `massifFar${near ? 1 : 0}`; return m;
}

// ------------------------------------------------------------------ SIATKA TERENU
export class Terrain {
  constructor(course, quality) {
    this.course = course; this.ds = quality === 'low' ? 3.2 : quality === 'medium' ? 2.6 : 2.1;
    const offs = [0], limit = 640; let step = quality === 'low' ? 2.1 : 1.6, o = 0;
    const alp = course.routes.length > 1, fine = quality === 'low' ? 4.2 : quality === 'medium' ? 3 : 2.3;
    while (o < limit) { o += step; offs.push(o); if (o > 34) step = alp && o < 128 ? Math.min(fine, step * 1.05) : Math.min(step * 1.095, 44); }
    this.off = new Float32Array([...offs.slice(1).reverse().map((v) => -v), ...offs]);
    this.nc = this.off.length; this.nr = Math.floor((course.d1 - course.d0) / this.ds) + 1; this.max = this.off[this.nc - 1];
    // tablica do szybkiego wyszukiwania kolumny
    this.lutN = 2048; this.lut = new Uint16Array(this.lutN + 1);
    for (let i = 0, c = 0; i <= this.lutN; i++) { const v = -this.max + (i / this.lutN) * this.max * 2; while (c < this.nc - 2 && this.off[c + 1] <= v) c++; this.lut[i] = c; }
    const n = this.nc * this.nr;
    this.h = new Float32Array(n); this.nx = new Float32Array(n); this.ny = new Float32Array(n); this.nz = new Float32Array(n);
    this.lamp = new Float32Array(n); this.ao = new Float32Array(n).fill(1);
    this.cr = new Float32Array(this.nr);
    for (let r = 0; r < this.nr; r++) this.cr[r] = course.main.x(this.d(r));
    this.group = new THREE.Group();
  }
  d(r) { return this.course.d0 + r * this.ds; }
  fillRows(a, b) {
    for (let r = a; r < Math.min(b, this.nr); r++) { const d = this.d(r); for (let c = 0; c < this.nc; c++) this.h[r * this.nc + c] = this.course.height(this.off[c], d); }
  }
  computeNormals() {
    const { nc, nr, off, cr, h, ds } = this;
    for (let r = 0; r < nr; r++) {
      const r0 = Math.max(0, r - 1), r1 = Math.min(nr - 1, r + 1);
      for (let c = 0; c < nc; c++) {
        const c0 = Math.max(0, c - 1), c1 = Math.min(nc - 1, c + 1), i = r * nc + c;
        const ax = off[c1] - off[c0], ay = h[r * nc + c1] - h[r * nc + c0];
        const bx = cr[r1] - cr[r0], by = h[r1 * nc + c] - h[r0 * nc + c], bz = -(r1 - r0) * ds;
        // a × b, gdzie a = (ax, ay, 0), b = (bx, by, bz)
        let X = ay * bz, Y = -ax * bz, Z = ax * by - ay * bx; const L = Math.hypot(X, Y, Z);
        this.nx[i] = X / L; this.ny[i] = Y / L; this.nz[i] = Z / L;
      }
    }
  }
  /** Próbka terenu zgodna z widoczną siatką. */
  sample(x, z, out) {
    const { nc, nr, off, cr, h } = this, fr = clamp((-z - this.course.d0) / this.ds, 0, nr - 1.001), r = fr | 0, t = fr - r;
    const o = x - (cr[r] + (cr[r + 1] - cr[r]) * t), oc = clamp(o, -this.max, this.max - 0.01);
    let c = this.lut[((oc + this.max) / (this.max * 2) * this.lutN) | 0]; while (c < nc - 2 && off[c + 1] <= oc) c++;
    const u = (oc - off[c]) / (off[c + 1] - off[c]), i = r * nc + c, j = i + nc;
    const a = (1 - u) * (1 - t), b = u * (1 - t), e = (1 - u) * t, f = u * t;
    // wysokość liczona na tych samych trójkątach, które widać: narta styka się dokładnie z rysowanym śniegiem
    out.h = u + t <= 1 ? h[i] + u * (h[i + 1] - h[i]) + t * (h[j] - h[i]) : h[j + 1] + (1 - u) * (h[j] - h[j + 1]) + (1 - t) * (h[i + 1] - h[j + 1]);
    const N = (A) => A[i] * a + A[i + 1] * b + A[j] * e + A[j + 1] * f;
    const X = N(this.nx), Y = N(this.ny), Z = N(this.nz), L = Math.hypot(X, Y, Z) || 1;
    out.nx = X / L; out.ny = Y / L; out.nz = Z / L; out.o = o; out.d = -z;
    if (this.pw) { out.pw = N(this.pw); out.ic = N(this.ic); out.ru = N(this.ru); if (out.ru > 0.02) { bumpAt(x, z, out.ru, _bump); out.h += _bump.b; const gx = -out.nx / out.ny + _bump.bx, gz = -out.nz / out.ny + _bump.bz, l = Math.hypot(gx, 1, gz); out.nx = -gx / l; out.ny = 1 / l; out.nz = -gz / l; } } else out.pw = out.ic = out.ru = 0;
    return out;
  }
  height(x, z) { return this.sample(x, z, _tmp).h; }
  /** Dodaje do pola (światło lamp, cień pod drzewem) plamę o promieniu R. */
  splat(field, x, z, R, fn) {
    const { nc, nr, off, cr } = this, d = -z, r0 = Math.max(0, Math.ceil((d - R - this.course.d0) / this.ds)), r1 = Math.min(nr - 1, Math.floor((d + R - this.course.d0) / this.ds));
    for (let r = r0; r <= r1; r++) {
      const dz = this.d(r) - d, o = x - cr[r]; if (Math.abs(o) > this.max) continue;
      let c = this.lut[clamp(((o - R + this.max) / (this.max * 2) * this.lutN) | 0, 0, this.lutN)];
      for (; c < nc && off[c] < o + R; c++) { const dx = off[c] - o, q = Math.hypot(dx, dz); if (q < R) field[r * nc + c] = fn(field[r * nc + c], q / R); }
    }
  }
  /** Ile nieba widać z każdego punktu (1 = całe): zagłębienia i podnóża ścian są ciemniejsze i dostają światło odbite. */
  visibility() {
    const { nc, nr, off, h, ds } = this, V = new Float32Array(nc * nr).fill(1), S = [1, 2, 4, 8];
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      const i = r * nc + c, g = (x, y) => h[clamp(r + y, 0, nr - 1) * nc + clamp(c + x, 0, nc - 1)], sx = (g(1, 0) - g(-1, 0)) / (off[Math.min(nc - 1, c + 1)] - off[Math.max(0, c - 1)]), sy = (g(0, 1) - g(0, -1)) / (2 * ds); let sum = 0;
      for (const [x, y] of DIRS) { let m = 0; for (const s of S) { const a = c + x * s, b = r + y * s; if (a < 0 || b < 0 || a >= nc || b >= nr) break; const dx = off[a] - off[c], dy = y * s * ds, t = (h[b * nc + a] - h[i] - sx * dx - sy * dy) / Math.hypot(dx, dy); if (t > m) m = t; } sum += 1 / (1 + m * m * 2.2); }
      V[i] = sum / DIRS.length;
    }
    return V;
  }
  /** Wyłącza prostokąt komórek [r0..r1] × [c0..c1], w których rysuje się gęsta siatka, i przywraca poprzedni. */
  hide(r0, r1, c0, c1) {
    const { nc } = this, ed = (r, c, on) => { const s = (r / ROWS) | 0, m = this.chunks[s], g = m.geometry.index, k = ((r - s * ROWS) * (nc - 1) + c) * 6, a = (r - s * ROWS) * nc + c, A = g.array; if (on) { A[k] = a; A[k + 1] = a + 1; A[k + 2] = a + nc; A[k + 3] = a + 1; A[k + 4] = a + nc + 1; A[k + 5] = a + nc; } else A.fill(a, k, k + 6); m.userData.lo = Math.min(m.userData.lo, k); m.userData.hi = Math.max(m.userData.hi, k + 6); }, H = this.hid;
    if (H) for (let r = H[0]; r <= H[1]; r++) for (let c = H[2]; c <= H[3]; c++) if (r < r0 || r > r1 || c < c0 || c > c1) ed(r, c, true);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!H || r < H[0] || r > H[1] || c < H[2] || c > H[3]) ed(r, c, false);
    this.hid = [r0, r1, c0, c1]; for (const m of this.chunks) { const u = m.userData; if (u.hi > u.lo) { const g = m.geometry.index; g.clearUpdateRanges(); g.addUpdateRange(u.lo, u.hi - u.lo); g.needsUpdate = true; u.lo = 1e9; u.hi = 0; } }
  }
  buildMeshes(material) {
    const { nc, nr, off, cr, h } = this, rows = ROWS, vis = this.visibility(), GD = (this.gData = new Float32Array(nc * nr * 4)), GT = (this.gType = new Float32Array(nc * nr * 4)); this.chunks = []; this.hid = null;
    for (let s = 0; s < nr - 1; s += rows) {
      const e = Math.min(nr - 1, s + rows), R = e - s + 1, n = R * nc;
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), D = new Float32Array(n * 4), Y = new Float32Array(n * 4);
      for (let r = s, k = 0; r <= e; r++) {
        const z = -this.d(r), R3 = this.course.routes.map((q) => [q.x(-z) - cr[r], q.half(-z)]), alp = R3.length > 1, fade = smooth(-30, -8, -z) * (1 - smooth(this.course.len + 60, this.course.len + 130, -z));
        for (let c = 0; c < nc; c++, k++) {
          const i = r * nc + c, edge = c === 0 || c === nc - 1;
          P[k * 3] = cr[r] + off[c]; P[k * 3 + 1] = h[i] - (edge ? 60 : 0); P[k * 3 + 2] = z;
          N[k * 3] = this.nx[i]; N[k * 3 + 1] = this.ny[i]; N[k * 3 + 2] = this.nz[i];
          let bo = off[c], bt = 1e9, bw = 0; for (const [x, w] of R3) { const q = Math.abs(off[c] - x) - w; if (q < bt) { bt = q; bo = off[c] - x; bw = w; } } const e = alp && Math.abs(off[c]) > 34 ? 2.4 : 0.8;
          D[k * 4] = bo; D[k * 4 + 1] = this.lamp[i]; D[k * 4 + 2] = this.ao[i]; D[k * 4 + 3] = sat((bw + e - Math.abs(bo)) / (2 * e)) * fade; Y[k * 4] = this.pw?.[i] || 0; Y[k * 4 + 1] = this.ic?.[i] || 0; Y[k * 4 + 2] = this.ru?.[i] || 0; Y[k * 4 + 3] = vis[i]; for (let q = 0; q < 4; q++) { GD[i * 4 + q] = D[k * 4 + q]; GT[i * 4 + q] = Y[k * 4 + q]; }
        }
      }
      const I = new Uint32Array((R - 1) * (nc - 1) * 6);
      for (let r = 0, q = 0; r < R - 1; r++) for (let c = 0; c < nc - 1; c++) { const a = r * nc + c, b = a + 1, d = a + nc, f = d + 1; I[q++] = a; I[q++] = b; I[q++] = d; I[q++] = b; I[q++] = f; I[q++] = d; }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aData', new THREE.BufferAttribute(D, 4)); g.setAttribute('aType', new THREE.BufferAttribute(Y, 4));
      g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, material); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.renderOrder = 1;
      mesh.userData.lo = 1e9; mesh.userData.hi = 0; this.chunks.push(mesh); this.group.add(mesh);
    }
    return this.group;
  }
}
const _tmp = {}, _bump = {}, ROWS = 44, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

// ------------------------------------------------------------------ ODLEGŁE GÓRY
/** Panorama z prawdziwego modelu terenu Alp, płynnie zszyta z krawędzią stoku. */
export function buildBackdrop(course, terrain, quality) {
  const { len, def } = course, [mx, my, deg, h0] = def.alps, th = (deg * Math.PI) / 180, rx = Math.cos(th), ry = Math.sin(th), ax = mx - 352, ay = my - 232, D = assets.near;
  // prawo = (cos, sin), przód = (sin, −cos) w układzie mapy (y rośnie na południe)
  const dem = (x, d) => { const u = clamp((ax + (rx * x + ry * d) / 26.5536) / 2 - 0.25, 0, D.n - 1.01), v = clamp((ay + (ry * x - rx * d) / 26.5536) / 2 - 0.25, 0, D.n - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * D.n + i; return lerp(lerp(D.h[k], D.h[k + 1], a), lerp(D.h[k + D.n], D.h[k + D.n + 1], a), b) - h0 - (def.fall || 0) * smooth(-900, len + 900, d); }; // fall: dolina opada razem z trasą
  const hi = quality === 'high' || quality === 'ultra', A = hi ? 560 : 340, R = hi ? 128 : 88, P = new Float32Array(A * R * 3), Q = new Float32Array(A * R * 4), I = [], cd = len * 0.45, N = new Noise(def.seed + 500);
  for (let r = 0, k = 0; r < R; r++) {
    const rad = 430 + Math.pow(r / (R - 1), 1.7) * 16200;
    for (let a = 0; a < A; a++, k++) {
      const u = (a / (A - 1)) * Math.PI * 2, t = u + 0.52 * Math.sin(u), el = 1 + (len / 1250) * (1 - smooth(400, 3200, rad)), x = -Math.sin(t) * rad, d = cd - Math.cos(t) * rad * el; // gęściej z przodu
      const q = Math.hypot(Math.max(0, Math.abs(x) - 600), Math.max(0, -215 - d, d - len - 300)), ed = clamp(d, course.d0 + 2, course.d1 - 2), cx = course.main.x(ed), e = terrain.height(clamp(x, cx - 600, cx + 600), -ed), w = smooth(0, 1050, q);
      P[k * 3] = x; P[k * 3 + 1] = q <= 0 ? e - 45 : lerp(e - 28 * (1 - smooth(0, 80, q)) + N.fbm(x / 210, d / 210, 3) * 36 * smooth(0, 200, q) * (1 - w), dem(x, d), w); P[k * 3 + 2] = -d; Q[k * 4 + 1] = smooth(0.55, 1, w);
    }
  }
  for (let r = 0; r < R - 1; r++) for (let a = 0; a < A - 1; a++) { const i = r * A + a; I.push(i, i + 1, i + A, i + 1, i + A + 1, i + A); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aData', new THREE.BufferAttribute(Q, 4)); g.setIndex(I); g.computeVertexNormals();
  if (g.attributes.normal.getY(A * 3 + 5) < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } g.computeVertexNormals(); }
  const nn = g.attributes.normal; for (let r = 0; r < R; r++) { const i = r * A, j = i + A - 1; nn.setXYZ(j, nn.getX(i), nn.getY(i), nn.getZ(i)); }
  // wycinki pierścieni na wspólnych wierzchołkach: góry za plecami kamery odpadają; rysowane po stoku, który zasłania ich dużą część
  const G = new THREE.Group(), mat = alpsMaterial({ ax, ay, rx, ry }, course.y(len) + (def.treeline ?? 190)), S = 10, C = [0, 0.45, 1].map((f) => Math.round(f * (R - 1))), full = g.index.array, V = new THREE.Vector3();
  for (let c = 0; c < C.length - 1; c++) for (let s = 0; s < S; s++) {
    const a0 = Math.floor((s * (A - 1)) / S), a1 = Math.floor(((s + 1) * (A - 1)) / S), r0 = C[c], r1 = C[c + 1], ix = new Uint32Array((r1 - r0) * (a1 - a0) * 6), box = new THREE.Box3(), q = new THREE.BufferGeometry(); let n = 0;
    for (let r = r0; r < r1; r++) { const f = (r * (A - 1) + a0) * 6, L = (a1 - a0) * 6; ix.set(full.subarray ? full.subarray(f, f + L) : full.slice(f, f + L), n); n += L; }
    for (let r = r0; r <= r1; r++) for (let a = a0; a <= a1; a++) box.expandByPoint(V.fromArray(P, (r * A + a) * 3));
    for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(ix, 1)); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(q, mat); m.renderOrder = 2; G.add(m);
  }
  return { mesh: G, dem };
}
