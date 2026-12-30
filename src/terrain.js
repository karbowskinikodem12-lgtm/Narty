// Trasa (linia, spadek, szerokość), siatka terenu, materiał śniegu i odległe góry.
import * as THREE from 'three';
import { Noise, rng, clamp, sat, lerp, smooth } from './util.js';

/** Uniformy wspólne dla materiałów reagujących na porę dnia i pogodę. */
export const shared = {
  uTime: { value: 0 }, uNight: { value: 0 }, uWind: { value: 0.3 },
  uLampCol: { value: new THREE.Color(1.0, 0.78, 0.5) },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunTint: { value: new THREE.Color(1, 0.8, 0.6) },
};

// Mgła atmosferyczna: zanik wykładniczy i cieplejsze zabarwienie w stronę słońca.
THREE.ShaderChunk.fog_fragment = /* glsl */`
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;

// ------------------------------------------------------------------ TRASA
export class Course {
  constructor(def) {
    this.def = def; this.len = def.len;
    this.noise = new Noise(def.seed); this.r = rng(def.seed * 7919);
    this.d0 = -240; this.d1 = def.len + 330;
    const n = this.d1 - this.d0 + 1, r = this.r;
    this.cx = new Float32Array(n); this.el = new Float32Array(n); this.hw = new Float32Array(n);
    const waves = def.curves.map(([a, l]) => [a, (Math.PI * 2) / l, r() * 6.28]);
    this.drops = [];
    for (let i = 0; i < def.drops; i++) this.drops.push(lerp(def.len * 0.2, def.len * 0.86, (i + 0.5 + r.range(-0.25, 0.25)) / def.drops));
    const N = this.noise, base = Math.tan((def.steep * Math.PI) / 180), vary = Math.tan((def.vary * Math.PI) / 180);
    let e = 0;
    const slopeAt = (d) => {
      if (d < -14) return lerp(0.05, 0.62, smooth(-14, -70, d));
      if (d < 12) return 0.05;
      let s = base + N.fbm(d / 210, 3.7, 3) * vary * 1.7 + Math.sin(d / 17 + N.get(d / 90, 9) * 3) * 0.018 * def.hills;
      for (const c of this.drops) { const u = d - c; s += -0.13 * smooth(-26, -8, u) * (1 - smooth(-6, 0, u)) + 0.42 * smooth(-3, 3, u) * (1 - smooth(12, 24, u)); }
      s = Math.max(0.07, s) * smooth(6, 60, d) + 0.05 * (1 - smooth(6, 60, d));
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
  }
  _at(arr, d) { const f = clamp(d - this.d0, 0, arr.length - 1.001), i = f | 0; return arr[i] + (arr[i + 1] - arr[i]) * (f - i); }
  x(d) { return this._at(this.cx, d); }
  y(d) { return this._at(this.el, d); }
  half(d) { return this._at(this.hw, d); }
  dx(d) { return (this.x(d + 1.5) - this.x(d - 1.5)) / 3; }
  slope(d) { return (this.y(d - 2) - this.y(d + 2)) / 4; }
  /** Kurs (yaw) stycznej do trasy; 0 = prosto w dół (−Z). */
  yaw(d) { return -Math.atan(this.dx(d)); }

  /** Pełna funkcja wysokości; `o` to odległość od osi trasy. */
  height(o, d) {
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

/** Materiał śniegu: sztruks z ratraka, zaspy, skały na stromiznach, iskrzenie, światło lamp. */
export function snowMaterial({ back = false, treeline = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNoise = { value: snowNoiseTexture() }; s.uniforms.uTreeline = { value: treeline };
    Object.assign(s.uniforms, { uNight: shared.uNight, uLampCol: shared.uLampCol });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aData; varying vec4 vData; varying vec3 vWP; varying vec3 vWN;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvData = aData; vWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        ${back ? '#define BACKDROP' : ''}
        uniform sampler2D uNoise; uniform float uNight, uTreeline; uniform vec3 uLampCol;
        varying vec4 vData; varying vec3 vWP; varying vec3 vWN;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float gRock; vec3 gN;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 P = vWP.xz; vec3 wn = normalize(vWN); float dist = length(vViewPosition);
        #ifdef BACKDROP
          vec4 t1 = texture2D(uNoise, P * 0.00042), t2 = texture2D(uNoise, P * 0.0021 + 0.3), t3 = texture2D(uNoise, vec2((P.x + P.y) * 0.6, vWP.y) * 0.0042);
          gRock = smoothstep(0.76, 0.55, wn.y + (t2.b - 0.5) * 0.34 + (t3.b - 0.5) * 0.30);
          vec3 snowC = vec3(0.88, 0.92, 0.985);
          vec3 rockC = mix(vec3(0.10, 0.11, 0.135), vec3(0.27, 0.27, 0.29), t3.b);
          diffuseColor.rgb = mix(snowC, rockC, gRock);
          float wood = smoothstep(uTreeline + 90.0, uTreeline - 120.0, vWP.y + (t2.b - 0.5) * 260.0) * smoothstep(0.30, 0.52, t1.b * 0.5 + t2.a * 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.085, 0.085) + t3.b * 0.09, wood * 0.88);
          vec2 g = (t1.rg * 2.0 - 1.0) * 0.55 + (t2.rg * 2.0 - 1.0) * (0.35 + gRock * 0.5) + (t3.rg * 2.0 - 1.0) * gRock * 0.6;
        #else
          float groom = vData.w;
          vec4 t1 = texture2D(uNoise, P * 0.35), t2 = texture2D(uNoise, P * 0.041), t3 = texture2D(uNoise, P * 0.0083 + 0.37);
          gRock = smoothstep(0.74, 0.60, wn.y + (t2.b - 0.5) * 0.26 + (t3.b - 0.5) * 0.16) * (1.0 - groom);
          float nearK = exp(-dist * 0.018);
          vec4 t4 = texture2D(uNoise, vec2((P.x + P.y) * 0.6, vWP.y) * 0.045), t5 = texture2D(uNoise, vec2((P.x - P.y) * 0.5, vWP.y * 1.6) * 0.012);
          vec3 snowC = vec3(0.885, 0.918, 0.965) * (0.95 + 0.07 * t3.b);
          vec3 rockC = mix(vec3(0.115, 0.115, 0.13), vec3(0.36, 0.34, 0.33), t4.b * 0.6 + t5.b * 0.4);
          rockC = mix(rockC, snowC, smoothstep(0.52, 0.64, t5.a * 0.5 + t4.b * 0.5) * 0.75);
          diffuseColor.rgb = mix(snowC, rockC, gRock) * vData.z;
          float ph = vData.x * 17.9; float fw = fwidth(ph);
          float cord = groom * (1.0 - smoothstep(0.7, 2.6, fw));
          diffuseColor.rgb *= 1.0 - cord * 0.055 * (0.5 - 0.5 * sin(ph));
          vec2 g = (t1.rg * 2.0 - 1.0) * nearK * mix(0.30, 0.13, groom) + (t2.rg * 2.0 - 1.0) * mix(0.34, 0.09, groom);
          g.x += cos(ph) * cord * 0.115;
          g += (t4.rg * 2.0 - 1.0 + t5.rg * 2.0 - 1.0) * gRock * 0.55;
        #endif
        gN = normalize(wn + vec3(g.x, 0.0, g.y));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.95, gRock);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `
        #ifndef BACKDROP
          vec3 V = normalize(vViewPosition);
          vec2 sc = P * 30.0; float sh = h21(floor(sc)); vec2 sf = fract(sc) - 0.5;
          float gl = step(0.93, sh) * smoothstep(0.965, 1.0, sin(sh * 6280.0 + dot(V, vec3(41.0, 23.0, 37.0))) * 0.5 + 0.5) * smoothstep(0.35, 0.05, length(sf));
          outgoingLight += reflectedLight.directDiffuse * gl * 7.0 * exp(-dist * 0.06) * (1.0 - gRock);
          outgoingLight += diffuseColor.rgb * uLampCol * min(vData.y, 1.1) * uNight * 0.5;
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'snow' + (back ? 'B' : 'T');
  return m;
}

// ------------------------------------------------------------------ SIATKA TERENU
export class Terrain {
  constructor(course, quality) {
    this.course = course; this.ds = quality === 'low' ? 3.2 : quality === 'medium' ? 2.6 : 2.1;
    const offs = [0], limit = 640; let step = quality === 'low' ? 2.1 : 1.6, o = 0;
    while (o < limit) { o += step; offs.push(o); if (o > 34) step = Math.min(step * 1.095, 44); }
    this.off = new Float32Array([...offs.slice(1).reverse().map((v) => -v), ...offs]);
    this.nc = this.off.length; this.nr = Math.floor((course.d1 - course.d0) / this.ds) + 1; this.max = this.off[this.nc - 1];
    // tablica do szybkiego wyszukiwania kolumny
    this.lutN = 2048; this.lut = new Uint16Array(this.lutN + 1);
    for (let i = 0, c = 0; i <= this.lutN; i++) { const v = -this.max + (i / this.lutN) * this.max * 2; while (c < this.nc - 2 && this.off[c + 1] <= v) c++; this.lut[i] = c; }
    const n = this.nc * this.nr;
    this.h = new Float32Array(n); this.nx = new Float32Array(n); this.ny = new Float32Array(n); this.nz = new Float32Array(n);
    this.lamp = new Float32Array(n); this.ao = new Float32Array(n).fill(1);
    this.cr = new Float32Array(this.nr);
    for (let r = 0; r < this.nr; r++) this.cr[r] = course.x(this.d(r));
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
    out.h = h[i] * a + h[i + 1] * b + h[j] * e + h[j + 1] * f;
    const N = (A) => A[i] * a + A[i + 1] * b + A[j] * e + A[j + 1] * f;
    const X = N(this.nx), Y = N(this.ny), Z = N(this.nz), L = Math.hypot(X, Y, Z) || 1;
    out.nx = X / L; out.ny = Y / L; out.nz = Z / L; out.o = o; out.d = -z;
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
  buildMeshes(material) {
    const { nc, nr, off, cr, h } = this, rows = 44;
    for (let s = 0; s < nr - 1; s += rows) {
      const e = Math.min(nr - 1, s + rows), R = e - s + 1, n = R * nc;
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), D = new Float32Array(n * 4);
      for (let r = s, k = 0; r <= e; r++) {
        const z = -this.d(r), w = this.course.half(-z), fade = smooth(-30, -8, -z) * (1 - smooth(this.course.len + 60, this.course.len + 130, -z));
        for (let c = 0; c < nc; c++, k++) {
          const i = r * nc + c, edge = c === 0 || c === nc - 1;
          P[k * 3] = cr[r] + off[c]; P[k * 3 + 1] = h[i] - (edge ? 60 : 0); P[k * 3 + 2] = z;
          N[k * 3] = this.nx[i]; N[k * 3 + 1] = this.ny[i]; N[k * 3 + 2] = this.nz[i];
          D[k * 4] = off[c]; D[k * 4 + 1] = this.lamp[i]; D[k * 4 + 2] = this.ao[i]; D[k * 4 + 3] = sat((w + 0.8 - Math.abs(off[c])) / 1.6) * fade;
        }
      }
      const I = new Uint32Array((R - 1) * (nc - 1) * 6);
      for (let r = 0, q = 0; r < R - 1; r++) for (let c = 0; c < nc - 1; c++) { const a = r * nc + c, b = a + 1, d = a + nc, f = d + 1; I[q++] = a; I[q++] = b; I[q++] = d; I[q++] = b; I[q++] = f; I[q++] = d; }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aData', new THREE.BufferAttribute(D, 4));
      g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, material); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    }
    return this.group;
  }
}
const _tmp = {};

// ------------------------------------------------------------------ ODLEGŁE GÓRY
export function buildBackdrop(course, terrain) {
  const N = new Noise(course.def.seed + 500), { len } = course, endY = course.y(len + 60);
  const floor = endY - 190, cz = -len * 0.5, x0 = 610, zN = 215, zF = len + 300;
  const A = 260, R = 78, P = new Float32Array(A * R * 3), D = new Float32Array(A * R * 4), I = [];
  const height = (x, z) => {
    const d = -z, dx = Math.max(0, Math.abs(x) - x0), dz = Math.max(0, -zN - d, d - zF), q = Math.hypot(dx, dz);
    const inside = q <= 0;
    const ed = clamp(d, course.d0 + 2, course.d1 - 2);
    const edge = terrain.height(clamp(x, course.x(ed) - 600, course.x(ed) + 600), -ed) - 30;
    const m = N.ridged(x / 2300 + 7, z / 2300, 6), big = 0.5 + 0.5 * N.fbm(x / 5200, z / 5200, 2);
    // w dół doliny otwieramy widok, po bokach i z tyłu piętrzą się szczyty
    const ahead = smooth(0.55, 0.95, d / (Math.hypot(x, d - len * 0.3) + 1));
    const amp = lerp(1750, 1250, ahead) * smooth(lerp(0, 900, ahead), lerp(2600, 4200, ahead), q) * (0.55 + 0.8 * big);
    const mount = floor + N.fbm(x / 700, z / 700, 4) * 90 * smooth(0, 500, q) + Math.pow(m, 1.35) * amp;
    if (inside) return edge - 45;
    return lerp(edge, mount, smooth(0, lerp(1500, 420, ahead), q));
  };
  for (let r = 0, k = 0; r < R; r++) {
    const rad = 420 + Math.pow(r / (R - 1), 1.55) * 10600;
    for (let a = 0; a < A; a++, k++) {
      const t = (a / (A - 1)) * Math.PI * 2, x = Math.cos(t) * rad, z = cz + Math.sin(t) * rad * (rad < 3000 ? lerp(1.0 + len / 1600, 1, smooth(400, 3000, rad)) : 1);
      P[k * 3] = x; P[k * 3 + 1] = height(x, z); P[k * 3 + 2] = z; D[k * 4 + 2] = 1;
    }
  }
  for (let r = 0; r < R - 1; r++) for (let a = 0; a < A - 1; a++) { const i = r * A + a; I.push(i, i + 1, i + A, i + 1, i + A + 1, i + A); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aData', new THREE.BufferAttribute(D, 4)); g.setIndex(I); g.computeVertexNormals();
  // zszycie szwu normalnych
  const nn = g.attributes.normal; for (let r = 0; r < R; r++) { const i = r * A, j = i + A - 1; nn.setXYZ(j, nn.getX(i), nn.getY(i), nn.getZ(i)); }
  const m = new THREE.Mesh(g, snowMaterial({ back: true, treeline: floor + 330 }));
  m.material.side = THREE.FrontSide; m.matrixAutoUpdate = false; m.frustumCulled = false;
  return { mesh: m, floor };
}
