// Śnieg spod nart, padający śnieg, ślady nart i obróbka obrazu.
import * as THREE from 'three';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { shared } from './terrain.js';
import { ShaderPass } from '../vendor/addons/postprocessing/ShaderPass.js';

const PDOT = 'float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, r);';

/** Cząsteczki liczone na GPU; CPU zapisuje tylko moment narodzin. */
export class Spray {
  constructor(scene, max) {
    this.max = max; this.i = 0; this.t = 0; this.dirty = [max, 0];
    const g = (this.g = new THREE.BufferGeometry()), A = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.p = A('position', 3); this.v = A('aVel', 3); this.m = A('aMeta', 4); // narodziny, życie, rozmiar, krycie
    for (let i = 0; i < max; i++) this.m.setXYZW(i, -100, 1, 0, 0);
    this.u = { uT: { value: 0 }, uCol: { value: new THREE.Color(1, 1, 1) }, uPx: { value: 500 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, toneMapped: true,
      vertexShader: `attribute vec3 aVel; attribute vec4 aMeta; uniform float uT, uPx; varying float vA; varying float vF; uniform float fogDensity;
        void main(){ float t = uT - aMeta.x, k = t / aMeta.y; vec3 p = position;
          if (k < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
          float dr = (1.0 - exp(-t * 2.2)) / 2.2; p += aVel * dr; p.y -= 2.6 * t * t * (1.0 - 0.35 * k);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(aMeta.z * (0.45 + k * 1.9) * uPx / -mv.z, 170.0);
          vA = aMeta.w * (1.0 - k) * min(1.0, k * 14.0) * smoothstep(0.4, 1.8, -mv.z); vF = exp(-fogDensity * -mv.z); }`,
      fragmentShader: `uniform vec3 uCol, fogColor; varying float vA; varying float vF; void main(){ ${PDOT} if (a * vA < 0.004) discard; gl_FragColor = vec4(mix(fogColor, uCol * (0.9 + 0.2 * (0.5 - gl_PointCoord.y)), vF), a * vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` });
    this.o = new THREE.Points(g, this.mat); this.o.frustumCulled = false; this.o.renderOrder = 5; scene.add(this.o);
  }
  emit(x, y, z, vx, vy, vz, size, life, alpha) {
    const i = this.i; this.i = (i + 1) % this.max; this.p.setXYZ(i, x, y, z); this.v.setXYZ(i, vx, vy, vz); this.m.setXYZW(i, this.t, life, size, alpha);
    if (i < this.dirty[0]) this.dirty[0] = i; if (i > this.dirty[1]) this.dirty[1] = i;
  }
  /** Chmura śniegu (upadek, lądowanie). */
  burst(p, n, power, size = 0.5) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = power * (0.3 + Math.random()); this.emit(p.x + Math.cos(a) * 0.5, p.y + 0.1, p.z + Math.sin(a) * 0.5, Math.cos(a) * s, Math.random() * power * 0.9 + 0.5, Math.sin(a) * s, size * (0.6 + Math.random()), 0.7 + Math.random() * 0.9, 0.6); } }
  update(dt, env, h) {
    this.t += dt; this.u.uT.value = this.t; this.u.uPx.value = h;
    const c = this.u.uCol.value, a = env.hemi, s = env.sun; c.setRGB(a.color.r * a.intensity * 0.42 + s.color.r * s.intensity * 0.17, a.color.g * a.intensity * 0.42 + s.color.g * s.intensity * 0.17, a.color.b * a.intensity * 0.42 + s.color.b * s.intensity * 0.17);
    if (env.night > 0.4) c.lerp(_warm, 0.3 * env.night);
    this.u.fogColor.value.copy(env.scene.fog.color); this.u.fogDensity.value = env.scene.fog.density;
    if (this.dirty[1] >= this.dirty[0]) { for (const b of [this.p, this.v, this.m]) { b.clearUpdateRanges(); b.addUpdateRange(this.dirty[0] * b.itemSize, (this.dirty[1] - this.dirty[0] + 1) * b.itemSize); b.needsUpdate = true; } this.dirty = [this.max, 0]; }
  }
}
const _warm = new THREE.Color(0.85, 0.7, 0.5);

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

/** Ślad nart: wstęga na śniegu z rowkiem i rantem cieniowanymi według kierunku słońca. */
export class Track {
  constructor(scene, max = 700) {
    this.max = max; this.n = 0; this.head = 0; const g = (this.g = new THREE.BufferGeometry()); this.P = new Float32Array(max * 6); this.A = new Float32Array(max * 8); // u, krycie, wektor w bok
    this.pa = new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage); this.aa = new THREE.BufferAttribute(this.A, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pa); g.setAttribute('aT', this.aa);
    const I = new Uint32Array(max * 6); for (let i = 0; i < max; i++) { const a = i * 2, b = ((i + 1) % max) * 2; I.set([a, a + 1, b, a + 1, b + 1, b], i * 6); } g.setIndex(new THREE.BufferAttribute(I, 1));
    this.mesh = new THREE.Mesh(g, Track.material()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh); this.last = new THREE.Vector3(1e9, 0, 0); this.gap = true;
  }
  static material() {
    return (Track.m ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide, uniforms: (Track.u = { uSh: { value: new THREE.Color(0.3, 0.4, 0.6) }, uLi: { value: new THREE.Color(1, 1, 1) }, uFog: { value: 0 }, uSun: shared.uSunDir }),
      vertexShader: 'attribute vec4 aT; varying vec4 vT; varying float vZ; varying vec2 vP; void main(){ vT = aT; vP = position.xz; vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec4 vT; varying float vZ; varying vec2 vP; uniform vec3 uSh, uLi, uSun; uniform float uFog; float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){ float n = (h2(floor(vP * 42.0)) - 0.5) * 0.10, u = clamp(vT.x + n * step(0.02, vT.x) * step(vT.x, 0.98), 0.0, 1.0);
        float dn = smoothstep(0.14, 0.24, u) * (1.0 - smoothstep(0.28, 0.38, u)), upw = smoothstep(0.62, 0.72, u) * (1.0 - smoothstep(0.76, 0.86, u)), rL = smoothstep(0.0, 0.07, u) * (1.0 - smoothstep(0.09, 0.16, u)), rR = smoothstep(0.84, 0.90, u) * (1.0 - smoothstep(0.93, 1.0, u)), floorK = smoothstep(0.24, 0.38, u) * (1.0 - smoothstep(0.62, 0.74, u));
        float sl = upw - dn + rL * 0.6 - rR * 0.6, li = -sl * dot(normalize(vT.zw + 1e-5), uSun.xz) * 1.5; float shade = clamp(0.62 + li - floorK * 0.30 + (rL + rR) * 0.24, 0.0, 1.0), cov = max(max(dn, upw), max(floorK * 0.8, max(rL, rR) * 0.75));
        float a = cov * 0.62 * vT.y * exp(-vZ * (0.010 + uFog)); if (a < 0.005) discard; gl_FragColor = vec4(mix(uSh, uLi, shade), a);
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
  lift() { if (this.gap) return; const i = (this.head + this.max - 1) % this.max; this.A[i * 8 + 1] = this.A[i * 8 + 5] = 0; this.aa.needsUpdate = true; this.gap = true; }
  clear() { this.A.fill(0); this.aa.needsUpdate = true; this.gap = true; }
  dispose() { this.mesh.removeFromParent(); this.g.dispose(); }
}

// ------------------------------------------------------------------ OBRÓBKA OBRAZU
const FINAL = {
  uniforms: { tDiffuse: { value: null }, uExp: { value: 1 }, uBlur: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1.7 }, uVig: { value: 0.32 }, uHurt: { value: 0 }, uFrost: { value: 0 }, uCenter: { value: new THREE.Vector2(0.5, 0.5) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uExp, uBlur, uTime, uAspect, uVig, uHurt, uFrost; uniform vec2 uCenter;
    float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
    vec3 aces(vec3 c){ mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602); c = A * (c / 0.6); c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); return clamp(B * c, 0.0, 1.0); }
    void main(){
      vec2 d = vUv - uCenter; float r = length(d * vec2(uAspect, 1.0)); vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (uBlur > 0.004) { float k = uBlur * smoothstep(0.22, 0.95, r); float j = h2(vUv * 917.0 + uTime) * 0.6; vec3 s = c; for (int i = 1; i < 10; i++) s += texture2D(tDiffuse, vUv - d * k * (float(i) - j) / 9.0).rgb; c = s / 10.0; }
      if (uFrost > 0.01) { float a = atan(d.y, d.x); float st = n2(vec2(a * 38.0, uTime * 9.0 + r * 1.5)); c += vec3(0.8, 0.88, 1.0) * smoothstep(0.86, 1.0, st) * smoothstep(0.38, 1.0, r) * uFrost * 0.35; }
      c = aces(c * uExp);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.10); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
      c *= 1.0 - uVig * smoothstep(0.45, 1.25, r); c = mix(c, vec3(1.0), uHurt);
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      c += (h2(vUv * 1733.0 + uTime) - 0.5) / 255.0;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export class View {
  constructor(renderer, scene, camera) {
    this.r = renderer; this.scene = scene; this.camera = camera; this.composer = null; this.exposure = 0.92; this.blur = 0; this.hurt = 0; this.streak = 0; this.scale = 1;
  }
  setQuality(q) {
    this.q = q; if (this.composer) { this.bloom.dispose(); this.final.dispose(); this.composer.dispose(); this.composer = null; }
    if (q !== 'low') {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q === 'medium' ? 2 : 4 }); this.composer = new EffectComposer(this.r, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 1.35); this.composer.addPass(this.bloom); this.final = new ShaderPass(FINAL); this.composer.addPass(this.final);
      this.r.toneMapping = THREE.NoToneMapping;
    } else { this.r.toneMapping = THREE.ACESFilmicToneMapping; }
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
    if (this.composer) { const u = this.final.uniforms; u.uExp.value = this.exposure; u.uBlur.value = this.blur; u.uHurt.value = this.hurt; u.uFrost.value = this.streak; u.uTime.value = (u.uTime.value + dt) % 10; u.uAspect.value = this.camera.aspect; this.composer.render(dt); } else this.r.render(this.scene, this.camera);
  }
}
