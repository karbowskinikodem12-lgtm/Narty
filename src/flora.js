// Las: osiem rodzajów drzew z malowanych gałęzi i impostory w oddali. Do tego głazy.
import * as THREE from 'three';
import { rng, T, lerp } from './util.js';
import { boughAtlas, CELL, CELLS } from './boughs.js';
import { assets, model } from './assets.js';
import { shared } from './terrain.js';

/** Rodzaje drzew; kolejność jest numerem w polu `kind`. */
export const TREE = { spruce: 0, old: 1, spire: 2, larch: 3, pine: 4, dwarf: 5, snag: 6, young: 7 };
/** Drzewo o wysokości 1 składane z kart z gałęziami i pnia, wszystko w jednej geometrii. */
class TreeGeo {
  constructor(seed) { this.r = rng(seed); this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; }
  v(x, y, z, nx, ny, nz, u, v, c, cell) { const l = Math.hypot(nx, ny, nz) || 1; this.P.push(x, y, z); this.N.push(nx / l, ny / l, nz / l); this.U.push((cell + 0.006 + u * 0.988) / CELLS, v); this.C.push(c[0], c[1], c[2]); }
  /** Gałąź: karta od pnia na zewnątrz. a kurs, l długość, w szerokość, rise wznios, droop opadanie na końcu. */
  card(x, y, z, a, l, w, rise, droop, segs, cell, q, up = 0.75) {
    const dx = Math.cos(a), dz = Math.sin(a), b = this.P.length / 3; for (let s = 0; s <= segs; s++) { const v = s / segs, R = l * v, Y = y + rise * v - droop * v * v, k = q * lerp(0.46, 1.1, v); for (const e of [-1, 1]) this.v(x + dx * R - dz * e * w * 0.5, Y - 0.018 * (1 - v) * w * 4, z + dz * R + dx * e * w * 0.5, dx * 0.75 - dz * e * 0.35, up, dz * 0.75 + dx * e * 0.35, e * 0.5 + 0.5, 0.995 - v * 0.985, [k, k, k], cell); }
    for (let s = 0; s < segs; s++) { const k = b + s * 2; this.I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  /** Pień przez podane punkty [x, y, z, promień]. */
  trunk(L, q = 1, n = 6) { const b = this.P.length / 3; L.forEach(([x, y, z, R], i) => { for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); this.v(x + c * R, y, z + d * R, c, 0.12, d, k / n, 1 - (i / (L.length - 1)) * 0.98, [q, q, q], CELL.bark); } }); const m = n + 1; for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < n; k++) { const o = b + i * m + k; this.I.push(o, o + m, o + 1, o + 1, o + m, o + m + 1); } return this; }
  build() { const g = new THREE.BufferGeometry(); for (const [n, A, k] of [['position', this.P, 3], ['normal', this.N, 3], ['uv', this.U, 2], ['color', this.C, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(A, k)); g.setIndex(this.I); return g; }
}
/** Świerk: piętra zwisających gałęzi; przy pniu wisi drugi, niemal pionowy wieniec, który zasłania środek. */
function spruce(seed, { slim, tiers, per, segs, low = 0.13, snow = 0.5, droop = 1, pow = 0.82 }) {
  const g = new TreeGeo(seed), r = g.r; g.trunk([[0, 0, 0, 0.021], [0, 0.5, 0, 0.013], [0, 0.97, 0, 0.003]], 0.8);
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), y = lerp(low, 0.955, Math.pow(t, 0.92)), gap = r.range(0.88, 1.1), R = slim * (Math.pow(1 - t, pow) * 0.965 + 0.035) * gap, n = Math.max(4, Math.round(per * (1 - t * 0.45))), ph = r() * 6.28, sh = lerp(0.66, 1, t), inner = Math.max(4, Math.round(n * 0.62));
    for (let i = 0; i < n; i++) { const l = R * r.range(0.82, 1.16); g.card(0, y + 0.035 + r.range(-0.01, 0.01), 0, ph + (i / n) * Math.PI * 2 + r.range(-0.18, 0.18), l, Math.max(l * 1.06, 0.014), 0, l * r.range(0.42, 0.72) * droop, segs, r() < snow ? CELL.snowy : CELL.spruce, sh); }
    for (let i = 0; i < inner; i++) { const l = R * r.range(0.42, 0.54); g.card(0, y + 0.035, 0, ph + ((i + 0.5) / inner) * Math.PI * 2, l, Math.max(R * 0.95, 0.014), 0, 0.03 + 0.045 * (1 - t) + R * 0.45, 1, CELL.spruce, sh * 0.62); }
  }
  return g.build();
}
/** Modrzew zimą: prosty pień widać przez rzadkie, złotobrązowe gałęzie. */
function larch(seed, segs) {
  const g = new TreeGeo(seed), r = g.r; g.trunk([[0, 0, 0, 0.022], [0.004, 0.35, 0, 0.016], [-0.003, 0.7, 0.003, 0.009], [0, 0.99, 0, 0.002]], 1.05, 7);
  for (let k = 0; k < 15; k++) { const t = k / 14, y = lerp(0.2, 0.95, t), R = 0.235 * (Math.pow(1 - t, 0.7) * 0.93 + 0.05) * r.range(0.72, 1.15), n = t > 0.8 ? 3 : 5, ph = r() * 6.28; for (let i = 0; i < n; i++) { const l = R * r.range(0.7, 1.15); g.card(0, y, 0, ph + (i / n) * 6.283 + r.range(-0.35, 0.35), l, l * 0.92, l * 0.16, l * r.range(0.18, 0.42), segs, CELL.twig, 1.12, 0.9); } }
  return g.build();
}
/** Limba: gruby pień i kilka zaokrąglonych, nierównych koron. */
function pine(seed, segs) {
  const g = new TreeGeo(seed), r = g.r, K = [[0, 0.93, 0, 0.13], [0.07, 0.8, 0.03, 0.17], [-0.09, 0.7, -0.04, 0.18], [0.05, 0.58, -0.09, 0.2], [-0.03, 0.47, 0.1, 0.2], [0.1, 0.38, 0.04, 0.18], [-0.11, 0.33, 0.01, 0.17]]; g.trunk([[0, 0, 0, 0.034], [0.01, 0.25, 0.005, 0.026], [-0.01, 0.6, -0.005, 0.018], [0, 0.93, 0, 0.004]], 1, 7);
  for (const [x, y, z, R] of K) { const sh = lerp(0.72, 1.02, y); g.trunk([[0, y - 0.08, 0, 0.009], [x * 0.9, y - 0.01, z * 0.9, 0.004]], 0.8, 3); for (let k = 0; k < 3; k++) { const n = 6 - k, ph = r() * 6.28, el = [0.05, 0.55, 1.05][k]; for (let i = 0; i < n; i++) { const a = ph + (i / n) * 6.283 + r.range(-0.2, 0.2), l = R * r.range(0.8, 1.15); g.card(x, y - 0.02, z, a, l * Math.cos(el), l * 1.15, l * Math.sin(el), l * 0.22, segs, CELL.pine, sh, 0.8 + el * 0.4); } } }
  return g.build();
}
/** Kosodrzewina: niska kopuła gałęzi, które wychodzą wprost ze śniegu. */
function dwarf(seed, segs) {
  const g = new TreeGeo(seed), r = g.r; for (let k = 0; k < 4; k++) { const n = [8, 7, 5, 3][k], ph = r() * 6.28, el = [0.35, 0.75, 1.1, 1.4][k]; for (let i = 0; i < n; i++) { const a = ph + (i / n) * 6.283 + r.range(-0.25, 0.25), l = r.range(0.24, 0.31), o = 0.05 * (3 - k) / 3; g.card(Math.cos(a) * o, 0.02, Math.sin(a) * o, a, l * Math.cos(el * 0.8), 0.2, r.range(0.75, 1) * Math.sin(el), 0.14, segs, k > 1 && r() < 0.5 ? CELL.snowy : CELL.pine, lerp(0.7, 1.05, k / 3), 0.9); } } return g.build();
}
/** Martwy pień: połamany czubek i kilka kikutów. */
function snag(seed) {
  const g = new TreeGeo(seed), r = g.r; g.trunk([[0, 0, 0, 0.032], [0.012, 0.3, -0.006, 0.025], [0.03, 0.62, 0.01, 0.017], [0.022, 0.9, 0.022, 0.009], [0.03, 1, 0.02, 0.003]], 1.35, 7);
  for (let i = 0; i < 13; i++) { const y = r.range(0.3, 0.92), a = i * 2.4 + r(), l = r.range(0.06, 0.2) * (1.1 - y * 0.55), x = 0.03 * y, z = 0.01 * y; g.trunk([[x, y, z, 0.008], [x + Math.cos(a) * l, y + l * r.range(-0.15, 0.45), z + Math.sin(a) * l, 0.002]], 1.25, 3); if (r() < 0.45) g.card(x + Math.cos(a) * l * 0.4, y, z + Math.sin(a) * l * 0.4, a, l * 0.9, l * 0.8, l * 0.1, l * 0.1, 1, CELL.twig, 1, 0.9); }
  return g.build();
}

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
    const tex = boughAtlas(), hi = quality !== 'low', segs = hi ? 3 : 2, t = (n) => (hi ? n : Math.round(n * 0.66));
    this.kinds = [
      spruce(3, { slim: 0.225, tiers: t(17), per: 8, segs, snow: 0.45 }), spruce(9, { slim: 0.285, tiers: t(16), per: 9, segs, low: 0.08, snow: 0.8, droop: 1.25, pow: 0.7 }), spruce(21, { slim: 0.15, tiers: t(19), per: 7, segs, low: 0.06, snow: 0.55, droop: 1.3 }),
      larch(33, hi ? 2 : 1), pine(41, hi ? 2 : 1), dwarf(52, hi ? 2 : 1), snag(63), spruce(74, { slim: 0.31, tiers: t(9), per: 8, segs: 2, low: 0.05, snow: 1, pow: 0.9 }),
    ];
    this.mat = foliage(new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.38, side: THREE.DoubleSide, vertexColors: true }), true);
    this.makeImpostors(renderer, tex);
    this.nearDist = quality === 'low' ? 45 : quality === 'medium' ? 75 : quality === 'high' ? 110 : 160;
    this.chunks = []; this.blocks = []; this.group = new THREE.Group();
  }
  /** Renderuje świerki do tekstury, której używają drzewa w oddali. */
  makeImpostors(renderer, tex) {
    const W = 256, H = 512, n = this.kinds.length;
    const rt = new THREE.WebGLRenderTarget(W * n, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, n, 1.0, 0, -5, 5);
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
    this.kinds.forEach((g, i) => { const m = new THREE.Mesh(g, mat); m.position.x = i + 0.5; m.scale.set(1.5, 1, 1.5); sc.add(m); });
    const pc = renderer.getClearColor(new THREE.Color()).clone(), pa = renderer.getClearAlpha(), tmn = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x33453d, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam);
    renderer.setRenderTarget(null); renderer.setClearColor(pc, pa); renderer.toneMapping = tmn; mat.dispose();
    this.rt = rt;
    {
      const P = [], N = [], U = [], I = [], w = 0.5 / 1.5;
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
  nearMesh(list) { const near = new THREE.Group(); for (let k = 0; k < this.kinds.length; k++) { const L = list.filter((t) => t.kind === k); if (L.length) { const A = inst(this.kinds[k], this.mat, L, true); A.castShadow = true; near.add(A); } } return near; }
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
  const q = new THREE.InstancedMesh(g, mat, L.length); L.forEach((t, i) => { q.setMatrixAt(i, T(t.x, t.y - 0.25, t.z, 0, t.rot, 0, t.h * t.fat, t.h, t.h * t.fat)); if (tint) { const w = t.warm || 0; q.setColorAt(i, _c.setRGB(t.tint * (1 + w * 0.10), t.tint, t.tint * (1.01 - w * 0.12))); } });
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
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.85, vec3(0.935, 0.948, 0.965) * (0.93 + 0.12 * sT.b), cap); normal = normalize(mix(normal, normalize(vNormal), cap * 0.75));`);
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
