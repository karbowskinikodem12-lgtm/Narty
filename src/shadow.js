// Ostry cień narciarza: własna, gęsta mapa cienia tuż wokół niego. Przy nartach cień jest wyraźny, a dalej od ciała rozmywa się jak w słońcu.
import * as THREE from 'three';
import { shared } from './terrain.js';
import { CLOTH_GLSL } from './cloth.js';

const SIZE = 4, DEEP = 60, BACK = 6, v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const U = { uSkM: { value: new THREE.Matrix4() }, uSkD: { value: null }, uSkP: { value: new THREE.Vector4(0, 0, 0, 0) } }; // teksel, włączony, natężenie

THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
  #ifdef NEAR_SHADOW
  if (uSkP.y > 0.5) directLight.color *= skShadow(cameraPosition - vViewPosition * mat3(viewMatrix), geometryNormal * mat3(viewMatrix));
  #endif`);
const GLSL = `#define NEAR_SHADOW
  uniform mat4 uSkM; uniform highp sampler2D uSkD; uniform vec4 uSkP;
  float skShadow(vec3 p, vec3 n) {
    vec3 q = (uSkM * vec4(p + n * 0.012, 1.0)).xyz; vec2 e = abs(q.xy - 0.5); if (max(e.x, e.y) > 0.49 || q.z > 1.0 || q.z < 0.0) return 1.0; float z = q.z - ${(0.008 / DEEP).toFixed(6)};
    float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, b = 0.0, k = 0.0;
    for (int i = 0; i < 5; i++) { float t = a + float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 5.0) * ${(0.085 / SIZE).toFixed(5)}, d = texture2D(uSkD, q.xy + r * vec2(cos(t), sin(t))).r; if (d < z) { b += d; k += 1.0; } }
    if (k < 0.5) return 1.0; float w = clamp((z - b / k) * ${(DEEP * 0.05 / SIZE).toFixed(5)}, uSkP.x * 0.9, ${(0.085 / SIZE).toFixed(5)}), s = 0.0;
    for (int i = 0; i < 8; i++) { float t = a + float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 8.0) * w; s += step(z, texture2D(uSkD, q.xy + r * vec2(cos(t), sin(t))).r); }
    return mix(1.0, s * 0.125, uSkP.z);
  }
`;
/** Dodaje do materiału odbieranie tego cienia (wywoływane w onBeforeCompile). */
export function nearShadow(s) { Object.assign(s.uniforms, U); s.fragmentShader = GLSL + s.fragmentShader; }
/** To samo dla materiału bez własnego shadera. */
export function catchShadow(m) { const f = m.onBeforeCompile, k = m.customProgramCacheKey?.bind(m); m.onBeforeCompile = (s, r) => { f?.call(m, s, r); nearShadow(s); }; m.customProgramCacheKey = () => (k ? k() : '') + '|ns'; return m; }

export class SkierShadow {
  constructor(renderer, quality) {
    this.r = renderer; const n = quality === 'medium' ? 512 : 1024; this.rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.rt.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
    this.cam = new THREE.OrthographicCamera(-SIZE / 2, SIZE / 2, SIZE / 2, -SIZE / 2, 0.1, DEEP); this.n = n; this.L = []; this.mat = new Map(); this.B = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); U.uSkD.value = this.rt.depthTexture;
  }
  /** Materiał zapisujący samą głębię, z tym samym ruchem tkaniny i ugięciem nart co na ekranie. */
  depth(m) {
    let d = this.mat.get(m); if (d) return d; d = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, fog: false }); const u = m.userData.u;
    if (u) { d.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rgn; varying vec3 vNormal; uniform vec4 uBend, uTwist; uniform float uBuild;\n' + CLOTH_GLSL.vpars).replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + CLOTH_GLSL.vmain).replace('#include <begin_vertex>', `#include <begin_vertex>
        if (rgn < 0.5 || abs(rgn - 1.0) < 0.5 || abs(rgn - 24.0) < 0.5) transformed += objectNormal * uBuild * smoothstep(0.24, 0.42, position.y) * smoothstep(1.47, 1.36, position.y);
        if (abs(rgn - 8.5) < 0.6) { vec2 b = position.x < 0.0 ? uBend.xy : uBend.zw; vec2 w = position.x < 0.0 ? uTwist.xy : uTwist.zw; float e = pow(smoothstep(0.12, 0.9, abs(position.z)), 1.3); transformed.y += ((position.z < 0.0 ? b.x : b.y) + (position.x - (position.x < 0.0 ? -0.1768 : 0.1768)) * (position.z < 0.0 ? w.x : w.y)) * e; }`); }; d.customProgramCacheKey = () => 'skierDepth'; }
    this.mat.set(m, d); return d;
  }
  /** `on`: czy słońce (albo księżyc) daje wyraźny cień. */
  update(root, at, power) {
    const L = this.L, r = this.r; U.uSkP.value.set(1 / this.n, 1, power, 0); L.length = 0; root.traverse((o) => { if (o.isMesh && (o.castShadow || o.userData.nearCast)) { o.userData.nearCast = true; o.castShadow = false; L.push(o, o.material); o.material = this.depth(o.material); } });
    const c = this.cam, d = shared.uLitDir.value; c.up.copy(Math.abs(d.y) > 0.98 ? v.set(1, 0, 0) : UP); c.position.copy(at).addScaledVector(d, BACK); c.lookAt(at); c.updateMatrixWorld();
    U.uSkM.value.multiplyMatrices(this.B, c.projectionMatrix).multiply(c.matrixWorldInverse);
    const old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, ac = r.autoClear; r.shadowMap.autoUpdate = false; r.autoClear = true; r.setRenderTarget(this.rt); r.render(root, c); r.setRenderTarget(old); r.shadowMap.autoUpdate = sh; r.autoClear = ac; for (let i = 0; i < L.length; i += 2) L[i].material = L[i + 1];
  }
  off() { U.uSkP.value.y = 0; }
  dispose() { this.off(); this.rt.depthTexture.dispose(); this.rt.dispose(); for (const m of this.mat.values()) m.dispose(); this.mat.clear(); }
}
