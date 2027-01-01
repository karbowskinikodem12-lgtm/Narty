// Świerki (gałęzie z tekstury wyrenderowanej w Blenderze + impostory w oddali) i skały.
import * as THREE from 'three';
import { rng, T, Geo, lerp } from './util.js';
import { assets, model } from './assets.js';
import { shared } from './terrain.js';

/** Świerk o wysokości 1: piętra zwisających gałęzi. */
function firGeometry(seed, slim, tiers, per, outer) {
  const r = rng(seed), P = [], N = [], U = [], C = [], I = [];
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), y = lerp(0.13, 0.955, Math.pow(t, 0.92)), R = slim * (Math.pow(1 - t, 0.82) * 0.965 + 0.035), n = Math.max(4, Math.round(per * (1 - t * 0.45)));
    const ph = r() * 6.28, sh = lerp(0.62, 1, t);
    // przy pniu wisi drugi, niemal pionowy wieniec gałązek: zasłania środek drzewa
    const inner = Math.max(4, Math.round(n * 0.62)), all = n + inner;
    for (let i = 0; i < all; i++) {
      const inn = i >= n, a = ph + (inn ? ((i - n + 0.5) / inner) * Math.PI * 2 : (i / n) * Math.PI * 2 + (r() - 0.5) * 0.35), l = R * (inn ? 0.42 + r() * 0.12 : 0.84 + r() * 0.3), w = Math.max(inn ? R * 0.95 : l * 1.06, 0.014), va = r() < 0.5 ? 0 : 0.5, dx = Math.cos(a), dz = Math.sin(a), droop = inn ? 0.03 + 0.045 * (1 - t) + R * 0.45 : l * (0.42 + r() * 0.3), y0 = y + 0.035 + (r() - 0.5) * 0.02, segs = inn ? 1 : outer;
      const b = P.length / 3;
      for (let s = 0; s <= segs; s++) {
        const v = s / segs, rr = l * v, yy = y0 - droop * v * v - 0.012 * v;
        for (const e of [-1, 1]) {
          const ww = w * 0.5;
          P.push(dx * rr - dz * e * ww, yy - Math.abs(e) * 0.018 * (1 - v), dz * rr + dx * e * ww);
          const nx = dx * 0.75 - dz * e * 0.35, ny = 0.75, nz = dz * 0.75 + dx * e * 0.35, L = Math.hypot(nx, ny, nz); N.push(nx / L, ny / L, nz / L);
          U.push(va + 0.004 + (e * 0.5 + 0.5) * 0.492, 0.995 - v * 0.985); const q = sh * lerp(0.42, 1.12, v) * (inn ? 0.62 : 1); C.push(q, q, q);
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
const trunkGeometry = () => new Geo().cyl(0.006, 0.02, 0.96, 0, 0.46, 0, 0x2b211b, { seg: 6 }).add(new THREE.ConeGeometry(0.03, 0.74, 6), { m: T(0, 0.52, 0), color: 0x14201a }).build();

/** Zasięg rysowania lasu w otwartym świecie: na jego granicy drzewa płynnie maleją, a dalej las jest kolorem zbocza. */
export const treeU = { uTreeD: { value: 1e9 } };
/** Wyłącza odwracanie normalnych na tylnych ścianach liści i dodaje kołysanie na wietrze. */
function foliage(mat, sway, atlas = 0) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime; s.uniforms.uWind = shared.uWind;
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n float cd = length(vViewPosition); if (cd < 7.5 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) > (cd - 5.0) / 2.5) discard;');
    if (sway) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float swp = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.11;
        float sw = (sin(uTime * 1.7 + swp) + 0.5 * sin(uTime * 3.9 + swp * 2.3 + position.y * 9.0)) * uWind * 0.018 * position.y * position.y;
        transformed.x += sw; transformed.z += sw * 0.6;
        #endif`);
    if (atlas) s.uniforms.uTreeD = treeU.uTreeD; if (atlas) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; uniform float uTreeD;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= 1.0 - smoothstep(0.86, 1.0, distance(cameraPosition.xz, instanceMatrix[3].xz) / uTreeD);').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.x += aKind * ${(1 / atlas).toFixed(6)};`);
  };
  mat.customProgramCacheKey = () => 'fol' + (sway ? 1 : 0) + (atlas ? 'a' + atlas : '');
  return mat;
}

export class Forest {
  constructor(renderer, quality) {
    const tex = assets.tex.bough, hi = quality !== 'low';
    this.kinds = [firGeometry(3, 0.225, hi ? 17 : 11, 8, hi ? 3 : 2), firGeometry(9, 0.285, hi ? 15 : 10, 9, hi ? 3 : 2), firGeometry(21, 0.17, hi ? 18 : 11, 7, hi ? 3 : 2)];
    this.trunk = trunkGeometry();
    this.mat = foliage(new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.38, side: THREE.DoubleSide, vertexColors: true }), true);
    this.trunkMat = foliage(new THREE.MeshLambertMaterial({ vertexColors: true }), false);
    this.makeImpostors(renderer, tex);
    this.nearDist = quality === 'low' ? 45 : quality === 'medium' ? 75 : quality === 'high' ? 110 : 160;
    this.chunks = []; this.blocks = []; this.group = new THREE.Group();
  }
  /** Renderuje świerki do tekstury, której używają drzewa w oddali. */
  makeImpostors(renderer, tex) {
    const W = 320, H = 512, n = this.kinds.length;
    const rt = new THREE.WebGLRenderTarget(W * n, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, n, 1.0, 0, -5, 5);
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true }), tm = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.kinds.forEach((g, i) => { const a = new THREE.Mesh(g, mat), b = new THREE.Mesh(this.trunk, tm); for (const m of [a, b]) { m.position.x = i + 0.5; m.scale.set(1.55, 1, 1.55); sc.add(m); } });
    const pc = renderer.getClearColor(new THREE.Color()).clone(), pa = renderer.getClearAlpha(), tmn = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x33453d, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam);
    renderer.setRenderTarget(null); renderer.setClearColor(pc, pa); renderer.toneMapping = tmn; mat.dispose(); tm.dispose();
    this.rt = rt;
    {
      const P = [], N = [], U = [], I = [], w = 0.5 / 1.55;
      for (const a of [0.3, 0.3 + Math.PI / 2]) {
        const b = P.length / 3, x = Math.cos(a) * w, z = Math.sin(a) * w;
        P.push(-x, 0, -z, x, 0, z, -x, 1, -z, x, 1, z); U.push(0, 0, 1 / n, 0, 0, 1, 1 / n, 1);
        for (const [sx, y] of [[-1, 0.55], [1, 0.55], [-1, 0.85], [1, 0.85]]) { const l = Math.hypot(x / w * sx * 0.6, y, z / w * sx * 0.6); N.push(x / w * sx * 0.6 / l, y / l, z / w * sx * 0.6 / l); }
        I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
      this.far = g;
    }
    this.farMat = foliage(new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: 0.3, side: THREE.DoubleSide }), false, n);
  }
  /** trees: [{x,y,z,h,kind,rot,tint}]. Bliskie drzewa stoją w małych polach, dalekie w dużych blokach: jeden blok to jedno wywołanie rysowania. */
  populate(trees) {
    const map = new Map(), blocks = new Map();
    for (const t of trees) { const k = `${Math.floor(-t.z / 60)}:${Math.floor(t.x / 90)}`; if (!map.has(k)) map.set(k, []); map.get(k).push(t); }
    for (const [key, list] of map) {
      const near = this.nearMesh(list), box = new THREE.Box3(); for (const t of list) box.expandByPoint(_v.set(t.x, t.y, t.z)); near.visible = false; this.group.add(near);
      const [a, b] = key.split(':').map(Number), bk = `${Math.floor(a / 4)}:${Math.floor(b / 2)}`; if (!blocks.has(bk)) blocks.set(bk, { chunks: [], dirty: false }); const B = blocks.get(bk), ch = { near, box, list, B }; B.chunks.push(ch); this.chunks.push(ch);
    }
    for (const B of blocks.values()) {
      const L = B.chunks.flatMap((q) => q.list), g = this.far.clone(), q = (B.mesh = inst(g, this.farMat, L, true)); let i = 0;
      g.setAttribute('aKind', new THREE.InstancedBufferAttribute(Float32Array.from(L, (t) => t.kind), 1)); for (const h of B.chunks) { h.at = i; i += h.list.length; }
      B.all = [q.instanceMatrix.array.slice(), q.instanceColor.array.slice(), g.attributes.aKind.array.slice()]; B.att = [q.instanceMatrix, q.instanceColor, g.attributes.aKind]; this.group.add(q); this.blocks.push(B);
    }
    const G = this.group; delete G.updateMatrixWorld; G.updateMatrixWorld(true); G.updateMatrixWorld = () => {}; // las stoi w miejscu
  }
  /** Dosadza blok lasu (listy drzew z kolejnych pól); drzewa z bliska powstają dopiero, gdy są potrzebne. */
  addBlock(lists) {
    const B = { chunks: [], dirty: false }, L = lists.flat(), g = this.far.clone(), q = (B.mesh = inst(g, this.farMat, L, true)); let i = 0; for (const list of lists) { if (!list.length) continue; const box = new THREE.Box3(); for (const t of list) box.expandByPoint(_v.set(t.x, t.y, t.z)); const ch = { near: null, on: false, box, list, B, at: i }; i += list.length; B.chunks.push(ch); this.chunks.push(ch); }
    g.setAttribute('aKind', new THREE.InstancedBufferAttribute(Float32Array.from(L, (t) => t.kind), 1)); B.all = [q.instanceMatrix.array.slice(), q.instanceColor.array.slice(), g.attributes.aKind.array.slice()]; B.att = [q.instanceMatrix, q.instanceColor, g.attributes.aKind]; this.group.add(q); this.blocks.push(B); this.group.updateMatrixWorld = () => {}; return B;
  }
  dropBlock(B) { for (const c of B.chunks) { this.closeUp(c, false); this.chunks.splice(this.chunks.indexOf(c), 1); } B.mesh.removeFromParent(); B.mesh.dispose(); B.mesh.geometry.dispose(); this.blocks.splice(this.blocks.indexOf(B), 1); }
  closeUp(c, on) { if (on) { c.near = this.nearMesh(c.list); this.group.add(c.near); } else if (c.near) { for (const m of c.near.children) m.dispose(); c.near.removeFromParent(); c.near = null; } }
  nearMesh(list) { const near = new THREE.Group(); for (let k = 0; k < this.kinds.length; k++) { const L = list.filter((t) => t.kind === k); if (L.length) { const A = inst(this.kinds[k], this.mat, L, true); A.castShadow = true; near.add(A); } } near.add(inst(this.trunk, this.trunkMat, list, false)); return near; }
  update(p) {
    for (const c of this.chunks) if (c.on !== undefined) { const d = c.box.distanceToPoint(p), n = c.on ? d < this.nearDist + 8 : d < this.nearDist; if (n !== c.on) { c.on = n; this.closeUp(c, n); c.B.dirty = true; } } else { const n = c.box.distanceToPoint(p) < this.nearDist; if (n !== c.near.visible) { c.near.visible = n; c.B.dirty = true; } }
    for (const B of this.blocks) if (B.dirty) { // dalekie drzewa bloku bez tych pól, które rysują się już z bliska
      B.dirty = false; let n = 0; for (const c of B.chunks) if (!(c.on ?? c.near.visible)) { const k = c.list.length; B.att.forEach((a, j) => { const s = a.itemSize; a.array.set(B.all[j].subarray(c.at * s, (c.at + k) * s), n * s); }); n += k; }
      B.mesh.count = n; B.mesh.visible = n > 0; for (const a of B.att) a.needsUpdate = true;
    }
  }
  clear() { this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); for (const B of this.blocks) B.mesh.geometry.dispose(); this.group.clear(); this.chunks.length = this.blocks.length = 0; }
}
const _v = new THREE.Vector3(), _c = new THREE.Color();
function inst(g, mat, L, tint) {
  const q = new THREE.InstancedMesh(g, mat, L.length); L.forEach((t, i) => { q.setMatrixAt(i, T(t.x, t.y - 0.25, t.z, 0, t.rot, 0, t.h * t.fat, t.h, t.h * t.fat)); if (tint) q.setColorAt(i, _c.setRGB(t.tint, t.tint, t.tint * 1.01)); });
  q.userData.shared = true; q.computeBoundingSphere(); q.matrixAutoUpdate = false; return q;
}

let rockMat = null;
/** Skały z fotogrametrii (CC0) z czapą śniegu układaną według prawdziwej normalnej. */
export function rockMaterial() {
  if (rockMat) return rockMat; const m = (rockMat = new THREE.MeshStandardMaterial({ map: assets.tex.boulder, normalMap: assets.tex.boulderN, roughness: 0.92 }));
  m.onBeforeCompile = (s) => {
    s.uniforms.uSnowT = { value: assets.tex.snow };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP; varying vec3 vRN;').replace('#include <fog_vertex>', '#include <fog_vertex>\nmat4 rm = modelMatrix;\n#ifdef USE_INSTANCING\nrm = rm * instanceMatrix;\n#endif\nvRP = (rm * vec4(position, 1.0)).xyz; vRN = mat3(rm) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSnowT; varying vec3 vRP; varying vec3 vRN;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 wN = inverseTransformDirection(normal, viewMatrix), sT = texture2D(uSnowT, vRP.xz * 0.5).rgb; float cap = smoothstep(0.50, 0.74, wN.y * 0.6 + normalize(vRN).y * 0.5 + (sT.b - 0.5) * 0.25);
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.85, vec3(0.88, 0.915, 0.965) * (0.86 + 0.24 * sT.b), cap); normal = normalize(mix(normal, normalize(vNormal), cap * 0.75));`);
  };
  m.customProgramCacheKey = () => 'rock'; return m;
}
export const rockGeometries = () => [0, 1, 2].map((i) => model(`rock${i}`)[0].geometry);
/** Lżejsza skała na większą odległość: wierzchołki z jednej kostki siatki zlewają się w jeden, a szwy tekstury zostają na miejscu. */
let farRocks = null;
export const rockGeometriesFar = () => (farRocks ||= rockGeometries().map((g) => thin(g, 7)));
function thin(g, n) {
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index, cell = new Map(), vert = new Map(), to = [], out = [], v = new THREE.Vector3(); g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3()), m = Math.max(s.x, s.y, s.z) / n;
  for (let i = 0; i < P.count; i++) {
    const k = ['x', 'y', 'z'].map((a) => Math.round((P['get' + a.toUpperCase()](i) - b.min[a]) / m)).join(), c = cell.get(k) || { p: new THREE.Vector3(), n: new THREE.Vector3(), c: 0, k }; cell.set(k, c); c.p.add(v.fromBufferAttribute(P, i)); c.n.add(v.fromBufferAttribute(N, i)); c.c++;
    const q = U ? `${k}|${Math.round(U.getX(i) * 6)}|${Math.round(U.getY(i) * 6)}` : k; let e = vert.get(q); if (!e) { vert.set(q, (e = { i: vert.size, c, u: 0, v: 0, m: 0 })); } if (U) { e.u += U.getX(i); e.v += U.getY(i); } e.m++; to.push(e);
  }
  const E = [...vert.values()], a = (f, w) => new THREE.BufferAttribute(new Float32Array(E.flatMap(f)), w), G = new THREE.BufferGeometry(); for (const c of cell.values()) { c.p.multiplyScalar(1 / c.c); c.n.normalize(); }
  for (let i = 0; i < I.count; i += 3) { const [x, y, z] = [0, 1, 2].map((j) => to[I.getX(i + j)]); if (x.c !== y.c && y.c !== z.c && z.c !== x.c) out.push(x.i, y.i, z.i); }
  G.setAttribute('position', a((e) => e.c.p.toArray(), 3)); G.setAttribute('normal', a((e) => e.c.n.toArray(), 3)); if (U) G.setAttribute('uv', a((e) => [e.u / e.m, e.v / e.m], 2)); G.setIndex(out); G.computeBoundingSphere(); return G;
}
