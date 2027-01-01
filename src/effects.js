// Śnieg spod nart, padający śnieg, ślady nart i obróbka obrazu.
import * as THREE from 'three';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { shared, fogU, snowNoiseTexture } from './terrain.js';
import { fieldU } from './snow.js';
import { ShaderPass } from '../vendor/addons/postprocessing/ShaderPass.js';

const PDOT = 'float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, r);';

/** Śnieg wyrzucany w powietrze, liczony na GPU; CPU zapisuje tylko moment narodzin. Rodzaje: 0 – pył i puch, 1 – grudki, 2 – okruchy lodu. */
export class Spray {
  constructor(scene, max) {
    this.max = max; this.i = 0; this.t = 0; this.dirty = [max, 0];
    const g = (this.g = new THREE.BufferGeometry()), A = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.p = A('position', 3); this.v = A('aVel', 4); this.m = A('aMeta', 4); // prędkość i rodzaj; narodziny, życie, rozmiar, krycie
    for (let i = 0; i < max; i++) this.m.setXYZW(i, -100, 1, 0, 0);
    this.u = { uT: { value: 0 }, uAmb: { value: new THREE.Color(1, 1, 1) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uPx: { value: 500 }, uNoise: { value: snowNoiseTexture() }, uWind: shared.uWind, uDir: shared.uLitDir, uUp: { value: new THREE.Vector3(0, 1, 0) }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, ...fogU };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, toneMapped: true, fog: true,
      vertexShader: `attribute vec4 aVel; attribute vec4 aMeta; uniform float uT, uPx, uWind; uniform vec3 uDir, uUp; varying float vA, vZ, vH; varying vec3 vQ, vN; varying vec4 vR; varying vec3 vL; varying float vB, vS; 
#include <fog_pars_vertex>

        void main(){ float t = uT - aMeta.x, k = t / aMeta.y, kd = aVel.w; vec3 p = position;
          if (k < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
          float s = fract(sin(dot(position.xz, vec2(12.9898, 78.233)) + aMeta.x) * 43758.5453), c = kd < 0.5 ? 2.6 : 0.35, dr = (1.0 - exp(-t * c)) / c;
          // pył hamuje w powietrzu i odpływa z wiatrem, a grudki i lód lecą po łuku
          p += aVel.xyz * dr; p.y -= kd < 0.5 ? 1.5 * t * t * (1.0 - 0.45 * k) : 4.6 * t * t; if (kd < 0.5) { p.x += uWind * 1.9 * t * t; p += vec3(sin(t * 2.3 + s * 40.0), 0.4 * sin(t * 1.9 + s * 17.0), cos(t * 2.1 + s * 29.0)) * 0.10 * t; }
          vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition; float z = -mvPosition.z, sz = kd < 0.5 ? aMeta.z * (0.35 + 1.9 * sqrt(k)) : aMeta.z * (1.0 - 0.35 * k); gl_PointSize = min(sz * uPx / z, kd < 0.5 ? 210.0 : 60.0);
          vZ = z; vH = min(0.6 * sz, 0.45 * z); if (kd < 0.5) { sz = min(sz, 210.0 * z / uPx); vec4 n = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + vH, 1.0); gl_Position.z = n.z / n.w * gl_Position.w; vN = (viewMatrix * vec4(uUp, 0.0)).xyz; vQ = vec3(mvPosition.xy, dot((viewMatrix * vec4(position - uUp * 0.07, 1.0)).xyz, vN)); } else { vN = vec3(0.0); vQ = vec3(0.0); } vS = sz * 0.5; // chmurka ma objętość, więc nie urywa się równo na śniegu
          vA = aMeta.w * min(1.0, k * 18.0) * (kd < 0.5 ? pow(1.0 - k, 1.25) * smoothstep(0.35, 2.2, z) * min(1.0, 1.1 / (0.35 + sz)) : smoothstep(1.0, 0.75, k) * smoothstep(0.3, 0.9, z)); vR = vec4(s * 6.28 + t * (s - 0.5) * (kd < 0.5 ? 1.2 : 9.0), s, fract(s * 7.31), kd);
          vL = (viewMatrix * vec4(uDir, 0.0)).xyz; vB = pow(max(dot(normalize(mvPosition.xyz), vL), 0.0), 5.0); 
#include <fog_vertex>
 }`,
      fragmentShader: `uniform vec3 uAmb, uSunC; uniform sampler2D uNoise; varying float vA, vZ, vH; varying vec3 vQ, vN; varying vec4 vR; varying vec3 vL; varying float vB, vS; 
#include <fog_pars_fragment>

        void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; float c = cos(vR.x), s = sin(vR.x), r = length(q); vec2 w = mat2(c, s, -s, c) * q; float a; vec3 n;
          if (vR.w < 0.5) { vec4 t = texture2D(uNoise, w * 0.085 + vR.yz), t2 = texture2D(uNoise, w * 0.23 + vR.zy); float d = t.b * 0.7 + t2.b * 0.3; a = smoothstep(1.0, 0.25, r + (0.5 - d) * 1.5) * smoothstep(0.14, 0.50, d) * smoothstep(1.0, 0.62, r); // przy samym śniegu chmurka rzednie, zamiast się o niego ucinać
            vec3 D = vec3(vQ.xy + q * vS, -vZ) / vZ; float down = dot(D, vN); if (down < -1e-4) a *= smoothstep(-vH, 0.35 * vS, vQ.z / down - vZ); n = normalize(vec3(q * 0.8 + (t.rg - 0.5) * mat2(c, s, -s, c) * 1.4, 0.75)); }
          else { float e = 0.70 + 0.22 * sin(atan(w.y, w.x) * 3.0 + vR.y * 20.0) + 0.1 * sin(atan(w.y, w.x) * 7.0 + vR.z * 30.0); if (vR.w > 1.5) e *= 0.62 + 0.38 * abs(w.x); a = smoothstep(e, e - 0.22, r); n = normalize(vec3(q + vec2(sin(w.x * 9.0), cos(w.y * 8.0)) * 0.25, 0.7)); }
          a *= vA; if (a < 0.004) discard; float l = dot(n, vL); // pył prześwieca pod słońce, a grudki mają jasną i ciemną stronę
          vec3 col = uAmb * (0.88 + 0.12 * n.y) + uSunC * (vR.w < 0.5 ? 0.52 + 0.55 * max(0.0, l * 0.5 + 0.5) + 1.6 * vB : 0.34 + 0.95 * max(0.0, l * 0.8 + 0.2)); if (vR.w > 1.5) col += uSunC * pow(max(0.0, n.z * 0.5 + l * 0.5), 18.0) * 1.6;
          gl_FragColor = vec4(col, a); 
#include <fog_fragment>

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` });
    this.o = new THREE.Points(g, this.mat); this.o.frustumCulled = false; this.o.renderOrder = 5; scene.add(this.o);
  }
  emit(x, y, z, vx, vy, vz, size, life, alpha, kind = 0) {
    const i = this.i; this.i = (i + 1) % this.max; this.p.setXYZ(i, x, y, z); this.v.setXYZW(i, vx, vy, vz, kind); this.m.setXYZW(i, this.t, life, size, alpha);
    if (i < this.dirty[0]) this.dirty[0] = i; if (i > this.dirty[1]) this.dirty[1] = i;
  }
  /** Kawałek śniegu wyrwany z podłoża `g`: puch się kłębi, rozjeżdżony śnieg sypie grudkami, a lód drobnym okruchem. */
  chip(g, x, y, z, vx, vy, vz, size, power) {
    const pw = g?.pw || 0, ic = g?.ic || 0, ru = g?.ru || 0, r = Math.random(), k = r < ic * 0.75 ? 2 : r < ic * 0.75 + (0.34 + 0.3 * ru) * (1 - 0.72 * pw) * (1 - ic) ? 1 : 0;
    if (k === 0) this.emit(x, y, z, vx, vy, vz, size * (0.8 + 0.6 * pw) * (1 - 0.5 * ic), 0.35 + Math.random() * (0.4 + 0.7 * pw), (0.28 - 0.06 * pw) * (1 - 0.6 * ic), 0);
    else { const q = Math.random(); this.emit(x, y, z, vx * 1.15, vy * 1.15 + 0.4 * power, vz * 1.15, k === 2 ? 0.012 + 0.018 * q : 0.02 + (0.035 + 0.05 * ru) * q * q, 0.35 + Math.random() * 0.45, 0.95, k); }
  }
  /** Chmura śniegu (upadek, lądowanie). */
  burst(p, n, power, size = 0.5, g = null) { n *= 1 + 0.6 * (g?.pw || 0); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = power * (0.3 + Math.random()), c = Math.cos(a), q = Math.sin(a), l = 0.15 + Math.random() * 0.4; this.chip(g, p.x + c * l, p.y + 0.05, p.z + q * l, c * s, Math.random() * power * 0.8 + 0.4, q * s, size * (0.5 + Math.random()), 1); } }
  update(dt, env, h) {
    this.t += dt; this.u.uT.value = this.t; this.u.uPx.value = h; const a = env.hemi, s = env.sun; this.u.uAmb.value.copy(a.color).multiplyScalar(a.intensity * 0.46); this.u.uSunC.value.copy(s.color).multiplyScalar(s.intensity * 0.31);
    if (this.dirty[1] >= this.dirty[0]) { for (const b of [this.p, this.v, this.m]) { b.addUpdateRange(this.dirty[0] * b.itemSize, (this.dirty[1] - this.dirty[0] + 1) * b.itemSize); b.needsUpdate = true; } this.dirty = [this.max, 0]; }
  }
}

/** Padający śnieg w pudełku wokół kamery. */
export class Snowfall {
  constructor(scene, max) {
    const g = new THREE.BufferGeometry(), P = new Float32Array(max * 3); for (let i = 0; i < P.length; i++) P[i] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.max = max; this.off = new THREE.Vector3();
    this.u = { uOff: { value: this.off }, uCam: { value: new THREE.Vector3() }, uPx: { value: 500 }, uCol: { value: new THREE.Color(1, 1, 1) }, uA: { value: 1 } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'uniform vec3 uOff, uCam; uniform float uPx; varying float vA; void main(){ vec3 B = vec3(44.0, 30.0, 44.0); vec3 s = position * B + uOff * (0.8 + 0.4 * fract(position.x * 7.0)); vec3 p = mod(s - uCam + B * 0.5, B) - B * 0.5; vec4 mv = viewMatrix * vec4(p + uCam, 1.0); gl_Position = projectionMatrix * mv; float sz = 0.045 + 0.05 * fract(position.z * 13.0); gl_PointSize = clamp(sz * uPx / -mv.z, 1.0, 26.0); vA = smoothstep(22.0, 12.0, length(p)) * smoothstep(0.4, 2.0, -mv.z); }',
      fragmentShader: `uniform vec3 uCol; uniform float uA; varying float vA; void main(){ ${PDOT} gl_FragColor = vec4(uCol, a * vA * uA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` });
    this.o = new THREE.Points(g, mat); this.o.frustumCulled = false; this.o.renderOrder = 6; scene.add(this.o);
  }
  update(dt, env, cam, h) {
    const w = env.w; this.off.y -= dt * (1.6 + w.wind * 2.2); this.off.x += dt * w.wind * 7; this.off.z += dt * w.wind * 2.5;
    this.o.visible = w.snow > 0.01; this.o.geometry.setDrawRange(0, Math.floor(this.max * Math.min(1, w.snow))); this.u.uCam.value.copy(cam.position); this.u.uPx.value = h; this.u.uA.value = 0.85;
    this.u.uCol.value.copy(env.scene.fog.color).lerp(_white, 0.55 * env.light);
  }
}
const _white = new THREE.Color(1.1, 1.1, 1.15);

/** Pęd powietrza: drobiny śniegu stoją w świecie, a przy dużej prędkości rozciągają się w smugi wzdłuż ruchu. Mijają kamerę z prawdziwą paralaksą, więc nie są nakładką na ekran. */
export class Gust {
  constructor(scene, max) {
    const g = new THREE.BufferGeometry(), P = new Float32Array(max * 12), E = new Float32Array(max * 8), I = new Uint16Array(max * 6);
    for (let i = 0; i < max; i++) { const a = [Math.random(), Math.random(), Math.random()], v = i * 4; for (let k = 0; k < 4; k++) { P.set(a, (v + k) * 3); E[(v + k) * 2] = k >> 1; E[(v + k) * 2 + 1] = k & 1 ? 1 : -1; } I.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aE', new THREE.BufferAttribute(E, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); this.max = max;
    this.u = { uMid: { value: new THREE.Vector3() }, uRun: { value: new THREE.Vector3() }, uOff: { value: new THREE.Vector3() }, uRes: { value: new THREE.Vector2(1, 1) }, uCol: { value: new THREE.Color(1, 1, 1) }, uA: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `uniform vec3 uMid, uRun, uOff; uniform vec2 uRes; attribute vec2 aE; varying vec3 vK; varying float vUp;
        void main(){ vec3 B = vec3(15.0, 8.0, 20.0), p = mod(position * B + uOff * (0.7 + 0.6 * fract(position.y * 9.0)) - uMid + B * 0.5, B) - B * 0.5 + uMid; float e = fract(position.x * 17.0);
          vec4 a = viewMatrix * vec4(p, 1.0), b = viewMatrix * vec4(p + uRun * (0.6 + 0.8 * e), 1.0); float n = min(-a.z, -b.z); if (n < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec4 A = projectionMatrix * a, C = projectionMatrix * b; vec2 d = (C.xy / C.w - A.xy / A.w) * uRes; float l = length(d); d = l > 0.5 ? d / l : vec2(0.0, 1.0); vec4 o = aE.x > 0.5 ? C : A;
          float w = max(1.0, (0.005 + 0.009 * e) * projectionMatrix[1][1] * uRes.y / o.w); o.xy += vec2(-d.y, d.x) * aE.y * w / uRes * o.w; gl_Position = o;
          vK = vec3(aE, smoothstep(0.5, 1.6, n) * smoothstep(14.0, 7.0, length(a.xyz)) * (0.35 + 0.65 * e)); vUp = smoothstep(-0.10, 0.12, (p.y - cameraPosition.y) / max(1.0, length(p - cameraPosition))); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uA; varying vec3 vK; varying float vUp;
        void main(){ float s = 1.0 - vK.y * vK.y; float a = vK.z * uA * s * smoothstep(0.0, 0.25, vK.x) * smoothstep(1.0, 0.45, vK.x); gl_FragColor = vec4(uCol * mix(vec3(0.40, 0.50, 0.68), vec3(1.15), vUp), a * mix(0.60, 0.95, vUp)); // na śniegu smugi są odrobinę ciemniejsze, na niebie białe
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` });
    this.o = new THREE.Mesh(g, mat); this.o.frustumCulled = false; this.o.renderOrder = 7; this.o.visible = false; scene.add(this.o);
  }
  /** k: siła 0–1, vel: prędkość kamery. Smuga ma długość drogi przebytej w czasie otwarcia migawki. */
  update(dt, k, vel, env, cam, h) {
    this.o.visible = k > 0.02; if (!this.o.visible) return; const u = this.u, w = env.w.wind; u.uOff.value.x += dt * w * 5; u.uOff.value.y -= dt * 0.6; u.uOff.value.z += dt * w * 2;
    u.uMid.value.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(6.0).add(cam.position); u.uRun.value.copy(vel).multiplyScalar(0.034); u.uRes.value.set(h * cam.aspect / 2, h / 2); u.uA.value = k; u.uCol.value.copy(env.scene.fog.color).lerp(_white, 0.6 * env.light);
  }
}

/** Ślad nart: wstęga na śniegu z rowkiem i rantem cieniowanymi według kierunku słońca. */
export class Track {
  constructor(scene, max = 700) {
    this.max = max; this.n = 0; this.head = 0; const g = (this.g = new THREE.BufferGeometry()); this.P = new Float32Array(max * 6); this.A = new Float32Array(max * 8); // u, krycie, wektor w bok
    this.pa = new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage); this.aa = new THREE.BufferAttribute(this.A, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pa); g.setAttribute('aT', this.aa);
    const I = new Uint32Array(max * 6); for (let i = 0; i < max; i++) { const a = i * 2, b = ((i + 1) % max) * 2; I.set([a, a + 1, b, a + 1, b + 1, b], i * 6); } g.setIndex(new THREE.BufferAttribute(I, 1));
    this.mesh = new THREE.Mesh(g, Track.material()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh); this.last = new THREE.Vector3(1e9, 0, 0); this.gap = true;
  }
  static material() {
    return (Track.m ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide, uniforms: (Track.u = { uSh: { value: new THREE.Color(0.3, 0.4, 0.6) }, uLi: { value: new THREE.Color(1, 1, 1) }, uFog: { value: 0 }, uSun: shared.uSunDir, uDefC: fieldU.uDefC }),
      vertexShader: 'attribute vec4 aT; varying vec4 vT; varying float vZ; varying vec2 vP; void main(){ vT = aT; vP = position.xz; vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec4 vT; varying float vZ; varying vec2 vP; uniform vec3 uSh, uLi, uSun; uniform vec4 uDefC; uniform float uFog; float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){ float n = (h2(floor(vP * 42.0)) - 0.5) * 0.10, u = clamp(vT.x + n * step(0.02, vT.x) * step(vT.x, 0.98), 0.0, 1.0);
        float dn = smoothstep(0.14, 0.24, u) * (1.0 - smoothstep(0.28, 0.38, u)), upw = smoothstep(0.62, 0.72, u) * (1.0 - smoothstep(0.76, 0.86, u)), rL = smoothstep(0.0, 0.07, u) * (1.0 - smoothstep(0.09, 0.16, u)), rR = smoothstep(0.84, 0.90, u) * (1.0 - smoothstep(0.93, 1.0, u)), floorK = smoothstep(0.24, 0.38, u) * (1.0 - smoothstep(0.62, 0.74, u));
        float sl = upw - dn + rL * 0.6 - rR * 0.6, li = -sl * dot(normalize(vT.zw + 1e-5), uSun.xz) * 1.5; float shade = clamp(0.62 + li - floorK * 0.30 + (rL + rR) * 0.24, 0.0, 1.0), cov = max(max(dn, upw), max(floorK * 0.8, max(rL, rR) * 0.75));
        vec2 w = abs(vP - uDefC.xy); float a = cov * 0.62 * vT.y * exp(-vZ * (0.010 + uFog)) * smoothstep(uDefC.z - 1.6, uDefC.z - 0.1, max(w.x, w.y)); if (a < 0.005) discard; gl_FragColor = vec4(mix(uSh, uLi, shade), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` }));
  }
  static light(env) { if (!Track.u) return; const a = env.hemi, s = env.sun; Track.u.uSh.value.copy(a.color).multiplyScalar(a.intensity * 0.17); Track.u.uLi.value.setRGB(0.32 * (a.color.r * a.intensity * 0.7 + s.color.r * s.intensity * 0.32), 0.32 * (a.color.g * a.intensity * 0.7 + s.color.g * s.intensity * 0.32), 0.32 * (a.color.b * a.intensity * 0.7 + s.color.b * s.intensity * 0.32)); Track.u.uFog.value = env.scene.fog.density; }
  /** Dodaje punkt śladu; sx, sz to wektor w bok, w to połowa szerokości. */
  add(x, y, z, sx, sy, sz, w, alpha) {
    const dx = x - this.last.x, dz = z - this.last.z; if (!this.gap && dx * dx + dz * dz < 0.2) return;
    const i = this.head, k = i * 6, a = this.gap ? 0 : alpha; this.gap = false; this.last.set(x, y, z);
    this.P.set([x - sx * w, y - sy * w + 0.03, z - sz * w, x + sx * w, y + sy * w + 0.03, z + sz * w], k); this.A.set([0, a, sx, sz, 1, a, sx, sz], i * 8);
    const nx = (i + 1) % this.max; this.A[nx * 8 + 1] = this.A[nx * 8 + 5] = 0; // przerwa między głową a ogonem bufora
    this.P.copyWithin(nx * 6, k, k + 6); this.head = nx; this.pa.needsUpdate = this.aa.needsUpdate = true;
  }
  /** Ślad, do którego podjeżdża narciarz, staje się prawdziwym rowkiem w polu odkształceń; dalej zostaje wstęgą. `two`: ślad obu nart naraz. */
  imprint(field, depth, two) {
    const c = fieldU.uDefC.value, H = c.z - 0.4, { P, A, max } = this, S = (this.seen ||= new Uint8Array(max)), mid = (i, a, o) => { const k = i * 6; a.x = (P[k] + P[k + 3]) / 2 + (P[k + 3] - P[k]) * o; a.z = (P[k + 2] + P[k + 5]) / 2 + (P[k + 5] - P[k + 2]) * o; return a; };
    for (let i = 0; i < max; i++) {
      const j = i ? i - 1 : max - 1; if (!A[i * 8 + 1] || i === this.head) { S[i] = 0; continue; } mid(i, _i, 0); if (Math.abs(_i.x - c.x) > H || Math.abs(_i.z - c.y) > H) { S[i] = 0; continue; } if (S[i]) continue; S[i] = 1; if (j === this.head) continue; mid(j, _j, 0); if (Math.hypot(_i.x - _j.x, _i.z - _j.z) > 3) continue;
      const d = depth(_i.x, _i.z), w = Math.hypot(P[i * 6 + 3] - P[i * 6], P[i * 6 + 5] - P[i * 6 + 2]) / 2; for (const o of two ? [-0.24, 0.24] : [0]) { mid(i, _i, o); mid(j, _j, o); if (!field.add(_j.x, _j.z, _i.x, _i.z, two ? 0.05 : Math.max(0.045, w * 0.55), d, { g: d * 0.5, gw: 0.04 + d * 0.7 })) { S[i] = 0; return; } }
    }
  }
  /** Punkt dodany tuż pod narciarzem jest już wyciśnięty w śniegu. */
  own() { (this.seen ||= new Uint8Array(this.max))[(this.head + this.max - 1) % this.max] = 1; }
  lift() { if (this.gap) return; const i = (this.head + this.max - 1) % this.max; this.A[i * 8 + 1] = this.A[i * 8 + 5] = 0; this.aa.needsUpdate = true; this.gap = true; }
  clear() { this.A.fill(0); this.aa.needsUpdate = true; this.gap = true; }
  dispose() { this.mesh.removeFromParent(); this.g.dispose(); }
}

const _i = { x: 0, z: 0 }, _j = { x: 0, z: 0 };
// ------------------------------------------------------------------ OBRÓBKA OBRAZU
const FINAL = {
  uniforms: { tDiffuse: { value: null }, uExp: { value: 1 }, uBlur: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1.7 }, uVig: { value: 0.22 }, uHurt: { value: 0 }, uFrost: { value: 0 }, uCenter: { value: new THREE.Vector2(0.5, 0.5) }, tDepth: { value: null }, uRe: { value: new THREE.Matrix4() }, uShut: { value: 0 }, uLens: { value: 0 }, uWet: { value: 0 }, uPx: { value: new THREE.Vector2(0.001, 0.001) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uExp, uBlur, uTime, uAspect, uVig, uHurt, uFrost, uShut, uLens, uWet; uniform vec2 uCenter, uPx; uniform highp sampler2D tDepth; uniform mat4 uRe;
    float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
    // łagodna krzywa: biel śniegu zostaje biała, a kolory nie szarzeją; tylko najjaśniejsze miejsca są ściskane
    vec3 tone(vec3 c){ c *= 0.98 + 0.02 * c; float m = min(c.r, min(c.g, c.b)), o = m < 0.08 ? m - 6.25 * m * m : 0.04; c -= o * 0.9; float p = max(c.r, max(c.g, c.b)), s = 0.70; if (p < s) return c; float d = 1.0 - s, n = 1.0 - d * d / (p + d - s); c *= n / p; float g = 1.0 - 1.0 / (0.20 * (p - n) + 1.0); return mix(c, vec3(n), g); }
    // szeroki obiektyw: środek bliżej, brzegi ściśnięte jak w kamerze sportowej; rogi zostają w rogach, więc nie ma czarnych brzegów
    vec2 lens(vec2 u){ vec2 e = u - 0.5, a = e * vec2(uAspect, 1.0); return 0.5 + e * (1.0 + uLens * dot(a, a) / (0.25 * (uAspect * uAspect + 1.0))) / (1.0 + uLens); }
    // krople i grudki śniegu na szkle: każda ma własne miejsce, wielkość i chwilę, w której znika
    vec3 drops(vec2 u){ vec3 o = vec3(0.0); for (int k = 0; k < 2; k++) { float n = k == 0 ? 3.2 : 8.0; vec2 p = u * vec2(uAspect, 1.0) * n + float(k) * 7.3, i = floor(p), f = fract(p) - 0.5; float a = h2(i + 3.1), b = h2(i * 1.7 + 9.2), s = mix(0.07, 0.30, pow(h2(i + 5.7), 1.6)); if (a > uWet * 0.42) continue; f -= (vec2(b, h2(i * 2.3)) - 0.5) * (1.0 - 2.1 * s); float t = atan(f.y, f.x), w = s * (1.0 + 0.07 * sin(t * 2.0 + b * 6.0) + 0.035 * sin(t * 3.0 + a * 40.0)), l = length(f) / w, m = smoothstep(1.0, 0.86, l) * smoothstep(0.0, 0.12, uWet * 0.42 - a); o.xy -= f * m * (0.9 - 0.5 * l * l) / n * 1.5; o.z += m * (0.10 + 0.5 * smoothstep(0.55, 1.0, l) * (0.4 + 0.6 * smoothstep(-0.4, 0.8, f.y / w))); } return o; }
    void main(){
      vec2 q = vUv; vec3 wet = vec3(0.0); if (uLens > 0.0) q = lens(vUv); if (uWet > 0.01) { wet = drops(vUv); q += wet.xy; }
      vec2 d = vUv - uCenter; float r = length(d * vec2(uAspect, 1.0)); vec4 c0 = texture2D(tDiffuse, q); vec3 c = c0.rgb;
      // rozmycie ruchu: z głębi wiadomo, gdzie ten sam punkt był klatkę wcześniej. Śnieg tuż przy nartach ucieka w smugi, a góry i własne ręce (alfa 0) zostają ostre
      if (uShut > 0.0 && c0.a > 0.5) {
        vec4 a = uRe * vec4(vec3(q, texture2D(tDepth, q).r) * 2.0 - 1.0, 1.0); vec2 v = a.w > 0.0 ? (q - a.xy / a.w * 0.5 - 0.5) * uShut : vec2(0.0); float l = length(v * vec2(uAspect, 1.0)); v *= min(1.0, 0.042 / max(l, 1e-5));
        if (l > uPx.y) { float j = h2(vUv * 917.0) - 0.5, n = 1.0; vec3 s = c; for (int i = 0; i < BLUR_N; i++) { vec4 t = texture2D(tDiffuse, q + v * ((float(i) + 0.5 + j) / float(BLUR_N) - 0.5)); float w = step(0.5, t.a); s += t.rgb * w; n += w; } c = s / n; }
      }
      #if BLUR_N > 6
      if (uLens > 0.0) { vec2 e = d * dot(d, d) * uLens * 0.011; vec2 m = c.rb * 0.22; c.rb += clamp(vec2(texture2D(tDiffuse, q + e).r, texture2D(tDiffuse, q - e).b) - c0.rb, -m, m); } // ślad barwnej obwódki przy brzegach
      #endif
      c = mix(c, c * 0.8 + vec3(0.30), wet.z);
      if (uBlur > 0.004) { float k = uBlur * smoothstep(0.22, 0.95, r); float j = h2(vUv * 917.0) * 0.6; vec3 s = c; for (int i = 1; i < 10; i++) s += texture2D(tDiffuse, q - d * k * (float(i) - j) / 9.0).rgb; c = s / 10.0; }
      if (uFrost > 0.01) { float a = atan(d.y, d.x); float st = n2(vec2(a * 38.0, uTime * 3.0 + r * 1.5)); c += vec3(0.8, 0.88, 1.0) * smoothstep(0.86, 1.0, st) * smoothstep(0.38, 1.0, r) * uFrost * 0.22; }
      c = tone(c * uExp);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.06); c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
      c *= 1.0 - uVig * smoothstep(0.45, 1.25, r); c = mix(c, vec3(1.0), uHurt);
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      c += (h2(vUv * 1733.0 + uTime) - 0.5) / 255.0;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export class View {
  constructor(renderer, scene, camera) {
    this.r = renderer; this.scene = scene; this.camera = camera; this.composer = null; this.exposure = 0.92; this.blur = 0; this.hurt = 0; this.streak = 0; this.scale = 1; this.shut = 0; this.lens = 0; this.pov = 0; this.wet = 0; this.cut = true; this.was = new THREE.Matrix4(); this.now = new THREE.Matrix4();
  }
  setQuality(q) {
    this.q = q; if (this.composer) { this.bloom.dispose(); this.final.dispose(); this.composer.dispose(); this.composer = null; }
    if (q !== 'low') {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q === 'medium' ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.composer = new EffectComposer(this.r, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.24, 0.50, 2.1); { const m = this.bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace('float v = luminance(', 'texel.rgb *= min(1.0, 14.0 / max(0.001, max(texel.r, max(texel.g, texel.b))));\nfloat v = luminance('); } // pojedynczy odblask nie może rozświetlić połowy ekranu
      Object.assign(this.bloom.blendMaterial, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); // poświata bez zmian, ale nie rusza kanału alfa, w którym zaznaczony jest narciarz
      this.composer.addPass(this.bloom); FINAL.defines = { BLUR_N: q === 'medium' ? 6 : q === 'high' ? 8 : 12 }; this.final = new ShaderPass(FINAL); this.composer.addPass(this.final);
      this.r.toneMapping = THREE.NoToneMapping;
    } else { this.r.toneMapping = THREE.NeutralToneMapping; }
    this.resize();
  }
  maxRatio() { return Math.min(devicePixelRatio || 1, this.q === 'low' ? 1 : this.q === 'medium' ? 1.35 : this.q === 'high' ? 1.75 : 2.5); }
  resize() {
    const w = innerWidth, h = innerHeight, pr = this.maxRatio() * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.px = h * pr;
    if (this.composer) { this.composer.setPixelRatio(pr); this.composer.setSize(w, h); }
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  render(dt) {
    this.r.toneMappingExposure = this.exposure;
    if (this.composer) { const u = this.final.uniforms; u.uExp.value = this.exposure; u.uBlur.value = this.blur; u.uHurt.value = this.hurt; u.uFrost.value = this.streak; u.uTime.value = (u.uTime.value + dt) % 10; u.uAspect.value = this.camera.aspect;
      const C = this.camera; this.now.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse); u.uShut.value = this.cut || dt <= 0 ? 0 : this.shut / Math.max(dt, 0.004); u.uRe.value.copy(this.now).invert().premultiply(this.was); this.was.copy(this.now); this.cut = false; u.tDepth.value = this.composer.readBuffer.depthTexture; u.uLens.value = this.lens; u.uWet.value = this.pov ? this.wet : 0; u.uPx.value.set(1 / (this.px * C.aspect), 1 / this.px); u.uVig.value = 0.22 + 0.12 * this.pov * (this.lens > 0 ? 1 : 0);
      this.composer.render(dt); } else this.r.render(this.scene, this.camera);
  }
}
