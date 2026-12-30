// Świerki (gałęzie z teksturą + impostory w oddali) i skały.
import * as THREE from 'three';
import { rng, Noise, col, T, Geo, lerp } from './util.js';
import { shared } from './terrain.js';

function boughTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), r = rng(77);
  g.clearRect(0, 0, S, S); g.lineCap = 'round';
  // v = 0 u nasady gałęzi (dół), v = 1 na końcu (góra)
  const needle = (x, y, a, l, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
  const greens = ['#16281f', '#1d3527', '#264430', '#2f5239', '#122019'];
  const twig = (x, y, a, len) => {
    const n = Math.floor(len / 3);
    for (let i = 0; i < n; i++) {
      const t = i / n, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t, l = 15 * (1 - t * 0.55);
      for (const s of [-1, 1]) needle(px, py, a + s * (0.75 + r() * 0.35), l * (0.7 + r() * 0.5), r.pick(greens), 2.6);
    }
  };
  for (let i = 0; i < 15; i++) {
    const t = i / 15, y = S - 6 - t * (S - 40), len = (1 - Math.pow(t, 1.4) * 0.85) * 108 * (0.4 + 0.6 * Math.min(1, t * 5 + 0.35));
    twig(S / 2, y, -Math.PI / 2 - 0.95 + r() * 0.12, len); twig(S / 2, y, -Math.PI / 2 + 0.95 - r() * 0.12, len);
  }
  twig(S / 2, S - 4, -Math.PI / 2, S - 26);
  // czapy śniegu tylko tam, gdzie są igły
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 330; i++) {
    const t = r(), y = S - t * S, sp = (1 - t * 0.8) * 100, x = S / 2 + (r() - 0.5) * 2 * sp, R = 4 + r() * 13;
    const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(240,246,255,.95)'); q.addColorStop(0.65, 'rgba(226,236,250,.7)'); q.addColorStop(1, 'rgba(220,232,248,0)');
    g.fillStyle = q; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Świerk o wysokości 1: piętra zwisających gałęzi. */
function firGeometry(seed, slim, tiers, per, segs) {
  const r = rng(seed), P = [], N = [], U = [], C = [], I = [];
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), y = lerp(0.13, 0.93, Math.pow(t, 0.92)), R = slim * (Math.pow(1 - t, 0.82) * 0.94 + 0.06), n = Math.max(4, Math.round(per * (1 - t * 0.45)));
    const ph = r() * 6.28, sh = lerp(0.62, 1, t);
    for (let i = 0; i < n; i++) {
      const a = ph + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.35, l = R * (0.84 + r() * 0.3), w = Math.max(l * 0.98, 0.05), dx = Math.cos(a), dz = Math.sin(a), droop = l * (0.32 + r() * 0.26), y0 = y + 0.035 + (r() - 0.5) * 0.02;
      const b = P.length / 3;
      for (let s = 0; s <= segs; s++) {
        const v = s / segs, rr = l * v, yy = y0 - droop * v * v - 0.012 * v;
        for (const e of [-1, 1]) {
          const ww = w * 0.5;
          P.push(dx * rr - dz * e * ww, yy - Math.abs(e) * 0.018 * (1 - v), dz * rr + dx * e * ww);
          const nx = dx * 0.75 - dz * e * 0.35, ny = 0.75, nz = dz * 0.75 + dx * e * 0.35, L = Math.hypot(nx, ny, nz); N.push(nx / L, ny / L, nz / L);
          U.push(e * 0.5 + 0.5, v); const q = sh * lerp(0.5, 1.16, v); C.push(q, q, q);
        }
      }
      for (let s = 0; s < segs; s++) { const q = b + s * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  return g;
}
const trunkGeometry = () => new Geo().cyl(0.006, 0.02, 0.96, 0, 0.46, 0, 0x2b211b, { seg: 6 }).add(new THREE.ConeGeometry(0.085, 0.72, 7), { m: T(0, 0.52, 0), color: 0x0e1a14 }).build();

/** Wyłącza odwracanie normalnych na tylnych ścianach liści i dodaje kołysanie na wietrze. */
function foliage(mat, sway) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime; s.uniforms.uWind = shared.uWind;
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n float cd = length(vViewPosition); if (cd < 6.5 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > (cd - 2.2) / 4.3) discard;');
    if (sway) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float swp = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.11;
        float sw = (sin(uTime * 1.7 + swp) + 0.5 * sin(uTime * 3.9 + swp * 2.3 + position.y * 9.0)) * uWind * 0.018 * position.y * position.y;
        transformed.x += sw; transformed.z += sw * 0.6;
        #endif`);
  };
  mat.customProgramCacheKey = () => 'fol' + (sway ? 1 : 0);
  return mat;
}

export class Forest {
  constructor(renderer, quality) {
    const tex = boughTexture(), hi = quality !== 'low';
    this.kinds = [firGeometry(3, 0.235, hi ? 12 : 9, 8, hi ? 3 : 2), firGeometry(9, 0.3, hi ? 11 : 8, 9, hi ? 3 : 2), firGeometry(21, 0.18, hi ? 13 : 9, 7, hi ? 3 : 2)];
    this.trunk = trunkGeometry();
    this.mat = foliage(new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true }), true);
    this.trunkMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.makeImpostors(renderer, tex);
    this.nearDist = quality === 'low' ? 45 : quality === 'medium' ? 75 : quality === 'high' ? 110 : 160;
    this.chunks = []; this.group = new THREE.Group();
  }
  /** Renderuje świerki do tekstury, której używają drzewa w oddali. */
  makeImpostors(renderer, tex) {
    const W = 256, H = 384, n = this.kinds.length;
    const rt = new THREE.WebGLRenderTarget(W * n, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, n, 1.0, 0, -5, 5);
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true }), tm = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.kinds.forEach((g, i) => { const a = new THREE.Mesh(g, mat), b = new THREE.Mesh(this.trunk, tm); for (const m of [a, b]) { m.position.x = i + 0.5; m.scale.set(1.55, 1, 1.55); sc.add(m); } });
    const pc = renderer.getClearColor(new THREE.Color()).clone(), pa = renderer.getClearAlpha(), tmn = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x33453d, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam);
    renderer.setRenderTarget(null); renderer.setClearColor(pc, pa); renderer.toneMapping = tmn; mat.dispose(); tm.dispose();
    this.rt = rt;
    this.far = this.kinds.map((_, k) => {
      const P = [], N = [], U = [], I = [], w = 0.5 / 1.55;
      for (const a of [0.3, 0.3 + Math.PI / 2]) {
        const b = P.length / 3, x = Math.cos(a) * w, z = Math.sin(a) * w;
        P.push(-x, 0, -z, x, 0, z, -x, 1, -z, x, 1, z); U.push(k / n, 0, (k + 1) / n, 0, k / n, 1, (k + 1) / n, 1);
        for (const [sx, y] of [[-1, 0.55], [1, 0.55], [-1, 0.85], [1, 0.85]]) { const l = Math.hypot(x / w * sx * 0.6, y, z / w * sx * 0.6); N.push(x / w * sx * 0.6 / l, y / l, z / w * sx * 0.6 / l); }
        I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
      return g;
    });
    this.farMat = foliage(new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: 0.3, side: THREE.DoubleSide }), false);
  }
  /** trees: [{x,y,z,h,kind,rot,tint}] */
  populate(trees) {
    const map = new Map();
    for (const t of trees) { const k = `${Math.floor(-t.z / 60)}:${Math.floor(t.x / 90)}`; if (!map.has(k)) map.set(k, []); map.get(k).push(t); }
    const m = new THREE.Matrix4(), c = new THREE.Color();
    for (const list of map.values()) {
      const near = new THREE.Group(), far = new THREE.Group(), box = new THREE.Box3();
      for (const t of list) box.expandByPoint(_v.set(t.x, t.y, t.z));
      for (let k = 0; k < this.kinds.length; k++) {
        const L = list.filter((t) => t.kind === k); if (!L.length) continue;
        const A = new THREE.InstancedMesh(this.kinds[k], this.mat, L.length), B = new THREE.InstancedMesh(this.trunk, this.trunkMat, L.length), F = new THREE.InstancedMesh(this.far[k], this.farMat, L.length);
        L.forEach((t, i) => {
          m.copy(T(t.x, t.y - 0.25, t.z, 0, t.rot, 0, t.h * t.fat, t.h, t.h * t.fat)); A.setMatrixAt(i, m); B.setMatrixAt(i, m); F.setMatrixAt(i, m);
          c.setRGB(t.tint, t.tint, t.tint * 1.01); A.setColorAt(i, c); F.setColorAt(i, c);
        });
        A.castShadow = true; for (const q of [A, B, F]) { q.userData.shared = true; q.computeBoundingSphere(); }
        near.add(A, B); far.add(F);
      }
      near.visible = false; this.group.add(near, far);
      this.chunks.push({ near, far, box });
    }
  }
  update(p) {
    for (const c of this.chunks) { const n = c.box.distanceToPoint(p) < this.nearDist; if (n !== c.near.visible) { c.near.visible = n; c.far.visible = !n; } }
  }
  clear() { this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); this.group.clear(); this.chunks.length = 0; }
}
const _v = new THREE.Vector3();

/** Trzy warianty zaśnieżonych skał. */
export function rockGeometries() {
  return [1, 2, 3].map((s) => {
    const g = new THREE.IcosahedronGeometry(1, 4), N = new Noise(s * 31), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const f = 0.72 + 0.42 * N.ridged(v.x * 1.1 + s + v.z, v.y * 1.3 + v.z * 0.7, 4) + 0.12 * N.get(v.x * 4 + v.z * 3, v.y * 4);
      const q = Math.round((Math.atan2(v.z, v.x) + v.y) * 2.2) / 2.2, k = 1 + 0.1 * Math.sin(q * 9);
      v.multiplyScalar(f * k); v.y *= 0.82; p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    // Icosahedron nie ma indeksu: normalne są płaskie, co daje kanciastą skałę
    const c1 = col('#3b3a40'), c2 = col('#6b665f'), out = new Geo();
    out.add(g, { color: (x, y, z) => c1.clone().lerp(c2, 0.5 + 0.5 * N.get(x * 3 + z * 2, y * 5)), snow: 0.62 });
    return out.build();
  });
}
