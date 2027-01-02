// Postać narciarza: model z Blendera (skóra na szkielecie), stroje w shaderze i proceduralna animacja całego ciała.
import * as THREE from 'three';
import { catchShadow } from './shadow.js';
import { col, lerp, sat, damp, clamp, smooth } from './util.js';
import { shared } from './terrain.js';
import { SKIN_TONES, HAIR_COLORS, BODY } from './data.js';
import { SHOP, SLOTS, itemById } from './gear.js';
import { ATLAS, ZONES, paintAtlas } from './art.js';
import { skiParts, hoodPart, cargoPart } from './gear3d.js';
import { envTexture } from './sky.js';
import { assets } from './assets.js';
import { Cloth, Cords, hemAt, CLOTH_GLSL, FIT_GLSL, SKI_GLSL, buildCage, clothAttribute, clothUniforms } from './cloth.js';

const NAMES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'skiL', 'skiR', 'poleL', 'poleR'];
export const BONE = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const RG = { jacket: 0, pants: 1, gaiter: 2, skin: 3, glove: 4, gloveAcc: 5, boot: 6, bootAcc: 7, ski: 8, skiEdge: 9, binding: 10, pole: 11, grip: 12, basket: 13, helmet: 14, helmetAcc: 15, pad: 16, lens: 17, frame: 18, strap: 19, hair: 20, pack: 21, packAcc: 22, sole: 23, suit: 24, knit: 25, knitAcc: 26, cuff: 27, hood: 28 }, NR = 29;
const COM = 0.92, LA = 0.4243, LB = 0.3925, AA = 0.3175, AB = 0.2485; // długości kości
const ZU = (n) => { const r = ZONES[n].r; return `vec4(${[r[0] / ATLAS.w, r[1] / ATLAS.h, r[2] / ATLAS.w, r[3] / ATLAS.h].map((v) => v.toFixed(6)).join(', ')})`; }; // strefa tekstury w shaderze

// ---------------------------------------------------------------- CZĘŚCI MODELU
let PARTS = null, INV = null, ENV = null;
function parts() {
  if (PARTS) return PARTS; const g = assets.glb.skier, J = g.parser.json; PARTS = new Map(); g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => { if (!o.isMesh) return; const a = g.parser.associations.get(o), d = J.meshes[a.meshes]; PARTS.set(d.name, { geo: o.geometry, region: d.extras.region }); if (!INV) INV = o.skeleton.boneInverses.map((m) => m.clone()); });
  for (const l of ['', '@1']) { flare(l); pit(l); wear(l); hinge(l); } return PARTS;
}
/** Plecak i szelki leżą na kurtce: przejmują jej wagi kości, więc idą za plecami, a nie za jedną kością. */
function wear(l) {
  const J = PARTS.get('jacket' + l).geo.attributes, jp = J.position, W = new Float64Array(19);
  for (const n of ['pack.body', 'pack.pocket', 'pack.straps']) {
    const part = PARTS.get(n + l); if (!part) continue; const strap = n === 'pack.straps', a = part.geo.attributes, p = a.position, m = p.count, si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4), near = strap ? new Int32Array(m) : null;
    for (let i = 0; i < m; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); W.fill(0); let best = 1e9;
      for (let j = 0; j < jp.count; j++) { const Z = jp.getZ(j); if (!strap && Z < 0.05) continue; const dx = jp.getX(j) - x * (strap ? 1 : 0.7), dy = jp.getY(j) - y, dz = strap ? Z - z : 0, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; if (near) near[i] = j; } if (d > (strap ? 0.004 : 0.02)) continue; const g = Math.exp(-d / (strap ? 0.0004 : 0.003)); for (let c = 0; c < 4; c++) W[J.skinIndex.getComponent(j, c)] += J.skinWeight.getComponent(j, c) * g; }
      const q = [...W].map((w, k) => [w, k]).sort((u, v) => v[0] - u[0]).slice(0, 4), s = q.reduce((u, v) => u + v[0], 0); if (!s) { si[i * 4] = 2; sw[i * 4] = 255; continue; } let left = 255; for (let c = 3; c >= 0; c--) { const w = c ? Math.round((q[c][0] / s) * 255) : left; si[i * 4 + c] = q[c][1]; sw[i * 4 + c] = w; left -= w; }
    }
    PARTS.set(n + l, { ...part, si, sw, near });
  }
}
/**
 * Tułów kurtki: boki pod pachą należą do tułowia, a wagi kości zmieniają się łagodnie wzdłuż obwodu.
 * Bez tego łokieć i udo ciągnęłyby pojedyncze wierzchołki i robiły ostre rogi.
 */
function pit(l) {
  const a = PARTS.get('jacket' + l).geo.attributes, p = a.position, si = a.skinIndex, sw = a.skinWeight, S = [0.179, 1.399, 0.031], E = [0.315, 1.113, 0], W = [0.401, 0.896, -0.083], L = [], q = new Float64Array(19);
  const far = (x, y, z, A, B) => { const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], t = clamp(((x - A[0]) * u[0] + (y - A[1]) * u[1] + (z - A[2]) * u[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2), 0, 1); return Math.hypot(x - A[0] - u[0] * t, y - A[1] - u[1] * t, z - A[2] - u[2] * t); };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), X = Math.abs(x), d = Math.min(far(X, y, z, S, E), far(X, y, z, E, W)); if (y > 1.3 || d < 0.085) continue; const k = smooth(1.26, 1.12, y) * smooth(0.082, 0.125, d), w = new Float64Array(19);
    for (let j = 0; j < 4; j++) { const b = si.getComponent(i, j); w[b] += sw.getComponent(i, j) * (b >= 5 && b <= 8 ? 1 - k : 1); } L.push({ i, x, y, z, w, g: smooth(1.24, 1.12, y) * smooth(0.085, 0.11, d) });
  }
  for (const v of L) {
    if (v.g <= 0) continue; q.fill(0); let n = 0; for (const u of L) { const d2 = (u.x - v.x) ** 2 + (u.z - v.z) ** 2 + (u.y - v.y) ** 2 * 1.5; if (d2 > 0.02) continue; const e = Math.exp(-d2 / 0.0042); n += e; for (let b = 0; b < 19; b++) q[b] += u.w[b] * e; }
    const w = [...q].map((e, b) => [lerp(v.w[b], e / n, v.g), b]).sort((c, e) => e[0] - c[0]).slice(0, 4), s = w.reduce((c, e) => c + e[0], 0); let left = 255; for (let j = 3; j >= 0; j--) { const e = j ? Math.round((w[j][0] / s) * 255) : left; left -= e; si.setComponent(v.i, j, w[j][1]); sw.setComponent(v.i, j, e / 255); }
  }
}
/** Luźniejszy, freestyle'owy krój nogawek: dół jest dłuższy i szerszy, więc nogawka zakrywa but i ma z czego falować. */
function flare(l) {
  const p = PARTS.get('pants' + l).geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = smooth(0.44, 0.2, y); if (k <= 0) continue; const s = Math.sign(x), t = clamp((0.476 - y) / 0.306, 0, 1), cx = s * lerp(0.144, 0.177, t), cz = lerp(0.012, 0.045, t), g = 1 + 0.13 * k; p.setXYZ(i, cx + (x - cx) * g, y - 0.038 * smooth(0.34, 0.17, y), cz + (z - cz) * g); } p.needsUpdate = true;
}
/**
 * But narciarski ma zawias w kostce: dolna skorupa jest wpięta w wiązanie i idzie z nartą, a cholewka obejmuje łydkę i pochyla się razem z nią.
 * Pomiędzy nimi skorupa ugina się płynnie, więc noga nigdy nie wychodzi z buta.
 */
function hinge(l) {
  for (const n of ['boot.shell', 'boot.cuff', 'boot.strap', 'boot.buckle']) for (const e of [0, 1]) {
    const k = n + 'LR'[e] + l, part = PARTS.get(k); if (!part) continue; const p = part.geo.attributes.position, m = p.count, si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4);
    for (let i = 0; i < m; i++) { const w = Math.round(smooth(0.085, 0.2, p.getY(i)) * 255); si[i * 4] = 13 + e; si[i * 4 + 1] = 15 + e; sw[i * 4] = w; sw[i * 4 + 1] = 255 - w; }
    PARTS.set(k, { ...part, si, sw });
  }
}
/** Skleja wybrane części w jedną siatkę, dzięki czemu cała postać to jedno wywołanie rysowania. */
function merge(list, cloth) {
  let nv = 0, ni = 0; for (const p of list) { nv += p.geo.attributes.position.count; ni += p.geo.index.count; }
  const A = { position: new Float32Array(nv * 3), normal: new Int8Array(nv * 4), uv: new Uint16Array(nv * 2), skinIndex: new Uint8Array(nv * 4), skinWeight: new Uint8Array(nv * 4), rgn: new Float32Array(nv) }, I = new Uint32Array(ni), C = cloth ? new Float32Array(nv * 4) : null; let v = 0, k = 0;
  const pack = list.some((p) => p.region === RG.pack); let vj = 0, vp = 0;
  for (const { geo, region, si, sw, near, on } of list) {
    const a = geo.attributes, n = a.position.count, N = a.normal; A.position.set(a.position.array, v * 3);
    const src = N.isInterleavedBufferAttribute ? N.data.array : N.array, st = N.isInterleavedBufferAttribute ? N.data.stride : N.itemSize; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) A.normal[(v + i) * 4 + c] = src[i * st + c];
    A.uv.set(a.uv.array, v * 2); A.skinIndex.set(si || a.skinIndex.array, v * 4); A.skinWeight.set(sw || a.skinWeight.array, v * 4); A.rgn.fill(region, v, v + n);
    if (cloth && region < 2 && !near) clothAttribute(geo, region, C, v); if (cloth && region === 1 && !near) vp = v;
    if (cloth && region === RG.hood) for (let i = 0; i < n; i++) C[(v + i) * 4 + 2] = 1; if (cloth && !region) { vj = v; if (pack) for (let i = 0; i < n; i++) if (a.position.getZ(i) > 0.06 && Math.abs(a.position.getX(i)) < 0.16 && a.position.getY(i) > 1.02) C[(v + i) * 4 + 3] *= 0.2; } // plecak dociska kurtkę
    if (cloth && near) for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) C[(v + i) * 4 + c] = C[((on ? vp : vj) + near[i]) * 4 + c];
    const ix = geo.index.array; for (let i = 0; i < ix.length; i++) I[k++] = ix[i] + v; v += n;
  }
  const g = new THREE.BufferGeometry(), B = (n, s, norm) => g.setAttribute(n, new THREE.BufferAttribute(A[n], s, norm)); B('position', 3); B('normal', 4, true); B('uv', 2, true); B('skinIndex', 4); B('skinWeight', 4, true); B('rgn', 1); if (C) g.setAttribute('aCl', new THREE.BufferAttribute(C, 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}

// ---------------------------------------------------------------- MATERIAŁ
/** Alfa 0 w obrazie zaznacza narciarza: rozmycie ruchu (effects.js) zostawia ostre ręce, kijki i narty. */
function still(m) { const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f?.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = 0.0;'); }; return m; }
function skierMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, envMap: (ENV ||= envTexture()), envMapIntensity: 0.6, normalMap: assets.tex.skier, normalScale: new THREE.Vector2(1, -1), side: THREE.DoubleSide, shadowSide: THREE.BackSide }); // podwinięty materiał ma też spód: podszewkę
  const u = (m.userData.u = { uPal: { value: Array.from({ length: NR }, () => new THREE.Color()) }, uMat: { value: Array.from({ length: NR }, () => new THREE.Vector2(0.75, 0)) }, uArt: { value: null }, uL2: { value: new THREE.Color() }, uFit: { value: new THREE.Vector4() }, uBuild: { value: 0 }, uFlexF: { value: [0, 1].map(() => new THREE.Vector3()) }, uFlexR: { value: [0, 1].map(() => new THREE.Vector2()) }, uTwist: { value: new THREE.Vector4(0, 0, 0, 0) }, ...clothUniforms() });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rgn; varying float vR; varying vec3 vB, vBN; uniform float uBuild; uniform vec4 uFit;\n' + SKI_GLSL.vars + CLOTH_GLSL.vpars).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + SKI_GLSL.normal).replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + CLOTH_GLSL.vmain)
      .replace('#include <begin_vertex>', `vR = rgn; vB = position; vBN = normal; vec3 transformed = vec3(position);
        ${FIT_GLSL}
        ${SKI_GLSL.pos}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        ${CLOTH_GLSL.fpars}
        varying float vR; varying vec3 vB, vBN; uniform vec3 uPal[${NR}], uL2; uniform vec2 uMat[${NR}]; uniform sampler2D uArt; uniform vec4 uFit; vec2 gRM; float gAO;
        float line(float d, float w){ float f = fwidth(d); return 1.0 - smoothstep(w, w + max(f, 0.0012), abs(d)); }
        float band(float d, float w){ float f = fwidth(d) * 0.75 + 0.0008; return 1.0 - smoothstep(w - f, w + f, abs(d)); }
        float edge(float d){ float f = fwidth(d) * 0.75 + 0.0008; return smoothstep(-f, f, d); }
        /** Przeszycia puchówki: wzdłuż tułowia i w poprzek rękawów. */
        float puffAt(vec3 p){ float ax = abs(p.x), arm = step(0.212 + clamp((1.27 - p.y) * 0.28, 0.0, 0.085), ax), q = mix(p.y / 0.072, ((ax - 0.2) * 0.38 + (1.42 - p.y) * 0.92) / 0.066, arm); return pow(abs(sin(q * 3.14159)), 0.55); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        int R = int(vR + 0.5); vec3 tx = texture2D(normalMap, vNormalMapUv).rgb; gAO = tx.b; vec3 base = uPal[R]; gRM = uMat[R]; vec3 p = vB, bn = normalize(vBN); float ax = abs(p.x), fr = step(bn.z, 0.0);
        // strefa grafiki i współrzędne w niej: z rzutu pozy bazowej, więc wzór nie zależy od gęstości siatki
        vec2 au = vec2(0.5); vec4 ar = vec4(0.0); bool tr = R == 24 && p.y < 0.935;
        if ((R == 0 || R == 24) && !tr) { au = vec2((p.x + 0.45) / 0.9, (1.57 - p.y) / 0.76); ar = fr > 0.5 ? ${ZU('JF')} : ${ZU('JB')}; }
        else if (R == 1 || tr) { // nogawka rozwinięta jak walec: wzór nie rozciąga się na boku nogi
          float k1 = clamp((0.92 - p.y) / 0.444, 0.0, 1.0), k2 = clamp((0.476 - p.y) / 0.306, 0.0, 1.0), cx = p.y > 0.476 ? mix(0.105, 0.144, k1) : mix(0.144, 0.177, k2), cz = mix(0.012, 0.045, k2), d = ax - cx, th = atan(d, abs(p.z - cz) + 1e-4) * 0.0828, x1 = cx + (d > 0.0 ? th : mix(d, th, smoothstep(0.86, 0.74, p.y)));
          au = vec2(sign(p.x) * x1 / 0.64 + 0.5, (1.08 - p.y) / 1.0); ar = fr > 0.5 ? ${ZU('PF')} : ${ZU('PB')}; }
        else if (R == 8 && abs(bn.y) > 0.38) { float L = step(p.x, 0.0); au = vec2((p.x - mix(0.1768, -0.1768, L)) / 0.17 + 0.5, (p.z + 1.0) / 1.85); ar = bn.y > 0.0 ? (L > 0.5 ? ${ZU('SL')} : ${ZU('SR')}) : (L > 0.5 ? ${ZU('BL')} : ${ZU('BR')}); }
        else if (R == 14 || R == 25) { vec3 hn = (p - vec3(0.0, 1.652, -0.038)) * vec3(73.7, 61.0, 49.6); if (hn.y > 0.7 * length(hn)) { // czubek kasku z gładkiej elipsoidy, więc granica nie zależy od otworów i przetłoczeń
          au = vec2((p.x + 0.13) / 0.26, (p.z + 0.18) / 0.35); ar = ${ZU('HT')}; } else { au = vec2(atan(ax, -p.z - 0.03) / 3.14159, (1.84 - p.y) / 0.3); ar = p.x < 0.0 ? ${ZU('HL')} : ${ZU('HR')}; } }
        else if (R == 19) { au = vec2(atan(ax, -p.z - 0.03) / 3.14159, (1.68 - p.y) / 0.06); ar = ${ZU('T')}; }
        else if (R == 4) { vec3 q = vec3(ax, p.yz) - vec3(0.401, 0.896, -0.083); au = vec2(dot(q, vec3(0.123, -0.311, 0.943)) / 0.2 + 0.5, (dot(q, vec3(0.347, -0.875, -0.335)) + 0.176) / 0.356); ar = ${ZU('G')}; }
        else if (R == 6) { au = vec2((p.z + 0.165) / 0.3, (0.305 - p.y) / 0.3); ar = ${ZU('F')}; }
        vec2 gx = dFdx(au) * ar.zw, gy = dFdy(au) * ar.zw; if (ar.z > 0.0) base = textureGrad(uArt, ar.xy + clamp(au, 0.002, 0.998) * ar.zw, gx, gy).rgb;
        if (R == 0) { if (p.y > 1.475) base = uPal[2]; else {
          float torso = fr * step(ax, 0.2), seam = max(line(p.x, 0.0035) * fr * step(0.87, p.y), max(line(p.y - 1.0 - ax * 0.55, 0.0022) * torso * step(0.07, ax) * step(ax, 0.145), line(p.y - 1.27 + p.x * 0.3, 0.0022) * fr * step(0.05, p.x) * step(p.x, 0.12)));
          base *= 1.0 - 0.72 * seam; if (uFit.w > 0.0) base *= mix(0.62, 1.04, puffAt(p)); } }
        else if (R == 1) base *= 1.0 - 0.6 * line(p.y - 0.80 + ax * 0.3, 0.002) * step(p.z, 0.0) * step(0.09, ax);
        else if (R == 24) { base *= 1.0 - 0.7 * line(p.x, 0.003) * step(p.z, 0.0); if (p.y > 1.45) base = uPal[2]; }
        else if (R == 17) base = mix(base, uL2, smoothstep(1.668, 1.612, p.y));
        else if (R == 8 && ar.z == 0.0) base = uPal[9];
        else if (R == 9) { base = vec3(0.56, 0.58, 0.6); gRM = vec2(0.28, 0.9); }
        if (!gl_FrontFacing && (R < 2 || R == 28)) base = base * 0.3 + 0.018;
        diffuseColor.rgb = base * mix(1.0, gAO, 0.8);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gRM.y;')
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN = vec3(tx.rg * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale; normal = normalize(tbn * mapN); ${CLOTH_GLSL.fnormal}
        if (uFit.w > 0.0 && R == 0 && vB.y < 1.47) { float h0 = puffAt(vB) * uFit.w; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dFdx(h0) * r1 + dFdy(h0) * r2)); }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(0.55, 1.0, gAO); reflectedLight.indirectSpecular *= gAO;');
  };
  m.customProgramCacheKey = () => 'skier'; return still(catchShadow(m));
}

const arts = new Map();
/** Tekstura stroju. Ta sama kombinacja przedmiotów i kolorów jest malowana raz, a znika, gdy nikt jej już nie nosi. */
function artTexture(gear, over, width) {
  const key = [width, ...Object.keys(gear).map((k) => gear[k].id + (over[k] || ''))].join('|'); let a = arts.get(key); if (!a) { const t = new THREE.CanvasTexture(paintAtlas(gear, over, width)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; arts.set(key, (a = { t, n: 0, key })); } a.n++; return a;
}
function dropArt(a) { if (a && --a.n <= 0) { a.t.dispose(); arts.delete(a.key); } }

export class Skier {
  /** Szerokość tekstury stroju: gracz i pozostali narciarze. Ustawia ją gra zależnie od jakości grafiki. */
  static size = { me: 2048, npc: 1024 };
  /** @param cfg {skis, jackets, pants, helmets, goggles, gloves, boots, look}: identyfikatory z profilu. */
  constructor(cfg, { ghost = false, lod = 0, cloth = false, cords = true } = {}) {
    parts(); this.width = lod || ghost ? Skier.size.npc : Skier.size.me; this.soft = cloth; this.trim = cords; this.view = { dist: 0, floor: null, lo: false }; this.ghost = ghost; this.lod = lod; this.root = new THREE.Group(); this.root.updateMatrixWorld = function (f) { if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, f); }; this.pivot = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.pivot); this.pivot.add(this.rig); this.pivot.position.y = COM; this.rig.position.y = -COM;
    this.bones = NAMES.map((n) => { const b = new THREE.Bone(); b.name = n; this.rig.add(b); return b; }); this.skeleton = new THREE.Skeleton(this.bones, INV.map((m) => m.clone())); this.mat = skierMaterial();
    if (ghost) Object.assign(this.mat, { transparent: true, opacity: 0.32, depthWrite: false, emissive: col('#2aa8ff'), emissiveIntensity: 0.5 });
    this.s = { lean: 0, steer: 0, tuck: 0, brake: 0, air: 0, comp: 0, pre: 0, spread: 0, grab: 0, hock: 0, hs: 1, push: 0, crash: 0, limp: 0, tuckAir: 0, look: 0, twist: 0, flipDir: 0, cheer: 0, wob: 0, wd: 1, reach: 0, getup: 0, sit: 0, take: 0, cross: 0, ball: 0 }; this.phase = Math.random() * 6; this.t = Math.random() * 10; this.grabKind = 'mute';
    this.hand = [new Spring(), new Spring()]; this.pdir = [new THREE.Vector3(0, -1, 0.4), new THREE.Vector3(0, -1, 0.4)]; this.hip = new Spring(); this.acc = new THREE.Vector3(); this.pv = new THREE.Vector3(); this.pp = null; this.dress(cfg);
  }
  dress(cfg) {
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
    const G = Object.fromEntries(SLOTS.map(([c]) => [c, itemById(c, cfg[c])])), { jackets: ja, pants: pa, skis: sk, helmets: he, goggles: go, gloves: gl, boots: bo } = G, look = cfg.look || { skin: 1, hair: 'none', hairColor: 0, body: 'norm' }, full = !!ja.full, over = { jackets: look.jacket, pants: look.pants, skis: look.ski, helmets: look.helmet };
    const u = this.mat.userData.u, k = (BODY.find((b) => b.id === look.body) || BODY[1]).k, P = u.uPal.value, M = u.uMat.value, dark = col('#14171e'), J = col(look.jacket || ja.c[0]), lens = col(look.lens || go.c[0]), gear = look.gear ? col(look.gear) : null, light = (c) => c.r + c.g + c.b > 1.5, neck = light(J) ? dark : J.clone().multiplyScalar(0.55), old = this.art;
    this.art = artTexture(G, over, this.width); dropArt(old); u.uArt.value = this.art.t; u.uBuild.value = (k - 1) * 0.16; u.uFit.value.set(full ? 0 : (ja.fit || 0) / 1000, full ? 0 : (pa.fit || 0) / 1000, !full && ja.fit >= 16 ? 0.042 : 0, !full && ja.puff ? 0.011 : 0); u.uL2.value.copy(look.lens ? lens : col(go.c[1])).lerp(col('#000000'), 0.12);
    const set = (n, c, r = 0.78, m = 0) => { P[RG[n]].copy(c instanceof THREE.Color ? c : col(c)); M[RG[n]].set(r, m); }, yoke = ja.art.find((a) => a[0] === 'yoke');
    set('jacket', J, ja.puff ? 0.5 : 0.7); set('pants', pa.c[0], 0.76); set('gaiter', neck, 0.9); set('skin', SKIN_TONES[look.skin] || SKIN_TONES[1], 0.55); set('glove', gl.c[0], 0.62); set('gloveAcc', gear || gl.c[1], 0.6); set('boot', bo.c[0], 0.3); set('bootAcc', gear || bo.c[1], 0.35); set('ski', sk.c[0], 0.2, 0.05); set('skiEdge', sk.c[sk.cat === 'carving' ? 1 : 2] || sk.c[1], 0.4); set('binding', '#1a1d23', 0.38, 0.2); set('pole', gear || (light(col(sk.c[1])) ? '#aab1bb' : sk.c[1]), 0.3, 0.55); set('grip', '#15171c', 0.7); set('basket', gear || sk.c[1], 0.45);
    set('helmet', he.c[0], he.metal ? 0.22 : 0.3, he.metal ? 0.85 : 0); set('helmetAcc', he.c[1], 0.4, 0); set('pad', '#1b1e25', 0.9); set('lens', lens.clone().lerp(col('#000000'), 0.12), 0.07, 0.78); set('frame', go.c[2], 0.45); set('strap', go.c[3], 0.8); set('hair', HAIR_COLORS[look.hairColor] || HAIR_COLORS[0], 0.55); set('pack', ja.pack || '#333333', 0.75); set('packAcc', dark, 0.8); set('sole', '#101216', 0.8); set('suit', J, 0.42); set('knit', he.c[0], 0.95); set('knitAcc', he.c[1], 0.95); set('cuff', dark, 0.8); set('hood', yoke ? ja.c[yoke[2]] : J, ja.puff ? 0.5 : 0.72);
    const kind = he.kind || 'classic', want = (n) => {
      if (n.startsWith('ski.board')) return false; if (n === 'suit') return full; if (n === 'jacket' || n === 'pants') return !full; if (n.startsWith('pack')) return !!ja.pack; if (n.startsWith('hair_')) return n === `hair_${look.hair || 'none'}`;
      if (n.startsWith('beanie')) return kind === 'beanie'; if (n.startsWith('race')) return kind === 'race'; if (n === 'helmet.shell') return kind !== 'beanie' && kind !== 'race'; if (n.startsWith('helmet')) return kind !== 'beanie' && !(kind === 'race' && n === 'helmet.shell'); if (n.startsWith('brim')) return kind === 'brim'; if (n.startsWith('mohawk')) return kind === 'mohawk'; return true;
    };
    const L = []; for (const [n, p] of parts()) { const l = n.endsWith('@1'), b = l ? n.slice(0, -2) : n; if (l === !!this.lod && want(b)) L.push(p); }
    const lo = this.lod ? '@1' : ''; L.push(...skiParts(sk.shape, this.lod)); if (ja.hood && !full) L.push({ ...hoodPart(this.lod), region: RG.hood }); if (pa.cargo && !full) L.push(cargoPart(PARTS.get('pants' + lo), this.lod));
    const soft = this.soft && !full; this.cloth?.dispose(); this.cloth = soft ? new Cloth(buildCage(PARTS.get('jacket').geo, PARTS.get('pants').geo, ['L', 'R'].flatMap((e) => ['boot.shell', 'boot.cuff', 'boot.strap', 'boot.buckle'].map((n) => PARTS.get(n + e).geo))), u, INV, this.trim ? this.cords(ja, gear || col(ja.c[1])) : null) : null; if (this.cloth?.cords) this.root.add(this.cloth.cords.mesh); if (!soft) u.uCl.value = 0;
    const m = (this.mesh = new THREE.SkinnedMesh(merge(L, soft), this.mat)); m.bind(this.skeleton, _I); m.castShadow = !this.ghost; m.receiveShadow = !this.ghost; m.frustumCulled = false; this.rig.add(m); this.meshes = [m];
  }
  /** Luźne elementy stroju: ściągacze kurtki, końcówki pasków plecaka i karnet przy kieszeni. */
  cords(su, c) {
    const dark = col('#14171e'), L = []; for (const s of [-1, 1]) L.push({ at: [s * 0.2, 0.835, 0], bone: 0, hem: hemAt(s * 0.19), out: [s, 0, -0.2], len: 0.075, w: [0.006, 0.006, 0.006, 0.006, 0.013], c: dark, drag: 0.3 });
    if (su.pack) for (const s of [-1, 1]) L.push({ at: [s * 0.137, 1.13, 0.2], bone: 2, out: [s, 0, 0.1], len: 0.21, w: [0.02, 0.02, 0.02, 0.02, 0.02, 0.02], c, drag: 0.5, pad: 0.02 });
    L.push({ at: [-0.19, 0.89, -0.08], bone: 0, hem: hemAt(-0.19) - 16, out: [-1, 0, -0.35], len: 0.125, w: [0.008, 0.008, 0.052, 0.052, 0.052], c: dark, c2: col('#f2b632'), drag: 0.3 }); const K = new Cords(L, INV); still(K.mesh.material); return K;
  }
  /** Ubranie goni ciało: krok symulacji tkaniny po ustawieniu kości. `dist`: odległość kamery, `floor`: śnieg pod leżącym narciarzem. */
  drape(dt) {
    const C = this.cloth; if (!C) return; const r = this.root, p = this.pivot; _q.multiplyQuaternions(r.quaternion, p.quaternion); _v.copy(this.rig.position).applyQuaternion(p.quaternion).add(p.position).applyQuaternion(r.quaternion).add(r.position); C.step(dt, this.bones, _q, _v, _t1.set(shared.uWind.value * 5, 0, shared.uWind.value * 2), this.view);
  }
  setLight(l) { this.mat.envMapIntensity = 0.62 * l; }

  /**
   * Oblicza pozę całego ciała. `i` to stan docelowy: lean, tuck, brake, air, comp, pre, spread, grab, grabKind, push, crash, limp,
   * look, tuckAir, twist, flipDir, hock, wob, reach, getup, sit, cheer.
   */
  pose(dt, i, speed = 0) {
    const s = this.s, D = (k, r, v = i[k]) => { s[k] = damp(s[k], v || 0, r, dt); }; this.t += dt; const t = this.t;
    D('lean', 11); D('steer', 14); D('tuck', 7); D('brake', 9); D('air', 11); D('comp', i.comp > s.comp ? 32 : 6.5); D('pre', 16); D('spread', 10); D('grab', 11); D('push', 6); D('crash', 14); D('limp', 5); D('tuckAir', 9); D('look', 8); D('twist', 9); D('flipDir', 8); D('hock', 9); D('cheer', 5); D('wob', 12); D('reach', 10); D('getup', 9); D('sit', 5); D('cross', 11); D('ball', 7); D('take', 12, i.air && (i.airT ?? 1) < 0.28 ? 1 : 0);
    if (i.hockSide) s.hs = damp(s.hs, i.hockSide, 12, dt); if (i.wobDir) s.wd = damp(s.wd, i.wobDir, 10, dt); if (i.grabKind) this.grabKind = i.grabKind;
    // bezwładność: przyspieszenie postaci odchyla ręce i ugina nogi
    if (this.pp && dt > 0.001 && !i.sit) { _v.copy(this.root.position).sub(this.pp).divideScalar(dt); if (_v.lengthSq() < 4000) { _t1.copy(_v).sub(this.pv).divideScalar(dt); _t1.applyQuaternion(_q.copy(this.root.quaternion).invert()).clampLength(0, 30); this.acc.lerp(_t1, 1 - Math.exp(-9 * dt)); } this.pv.copy(_v); } (this.pp ||= new THREE.Vector3()).copy(this.root.position); const ac = this.acc, gr = (1 - s.air) * (1 - s.crash);
    const { tuck, air, grab, comp, spread, push, crash, brake, pre, reach, getup, sit, wob, take, cross } = s, ta = s.tuckAir * air * (1 + s.ball * 0.22), limp = s.limp * crash, fl = crash * (1 - s.limp); this.phase += dt * 4.6 * (push > 0.05 ? 1 : 0); const ph = Math.sin(this.phase), idle = sat(1 - speed / 3) * (1 - air) * (1 - crash) * (1 - sit), breathe = Math.sin(t * 1.9);
    const lean = s.lean + s.hock * s.hs * 0.46 + wob * s.wd * 0.34 * Math.sin(t * 7.3), al = Math.abs(lean), run = Math.min(1, speed / 22) * (1 - air) * (1 - sit), ws = wob * Math.sin(t * 9.1);
    // ------------------------------------------------ biodra
    let H = 0.835 - tuck * 0.27 - comp * 0.33 - pre * 0.25 - brake * 0.1 - push * (0.05 + 0.06 * ph) - run * 0.055 - getup * 0.32 - wob * 0.12 + idle * (0.055 + 0.004 * breathe) + take * 0.07 + reach * 0.04 + al * 0.035;
    H += clamp(-ac.y * 0.0045, -0.09, 0.05) * gr + Math.sin(t * 27) * run * 0.004; H = clamp(H, 0.4, 0.915); H = lerp(H, 0.56, sit);
    let hz = 0.05 + tuck * 0.15 + (comp + pre + getup) * 0.13 - push * 0.05 - take * 0.05 + clamp(ac.z * 0.004, -0.05, 0.05) * gr; hz = lerp(hz, 0.22, sit); const cl = Math.cos(lean), sl = Math.sin(lean);
    this.hip.to(_v.set(-sl * H + ws * 0.05, cl * H, hz), dt, 420, 36); const hip = this.hip.p;
    // ------------------------------------------------ tułów: miednica → lędźwie → klatka → szyja → głowa
    const arch = s.flipDir * ta; // >0 salto w tył
    q(_pq, -0.16 - tuck * 0.5 - (comp + pre) * 0.3 - getup * 0.4 - push * (0.12 - 0.2 * ph) - ta * 0.28 + take * 0.16 + sit * 0.22 + limp * 0.1, -lean * 0.16 + s.steer * 0.1 * gr + ws * 0.15, lean * 0.6);
    let pitch = 0.46 + tuck * 0.8 + comp * 0.42 + pre * 0.4 + push * (0.25 - 0.3 * ph) - air * 0.16 * (1 - ta) + ta * lerp(0.75, 0.5, sat(arch)) - idle * 0.3 - brake * 0.08 - spread * 0.25 - cross * 0.2 + s.ball * 0.25 + grab * (this.grabKind === 'japan' ? 0.05 : this.grabKind === 'tail' ? 0.18 : 0.38) - s.cheer * 0.35 - take * 0.34 + reach * 0.16 * (1 - ta) + getup * 0.5 - sit * 0.42 - limp * 0.3 + clamp(-ac.z * 0.012, -0.15, 0.2) * gr;
    q(_cq, -pitch + fl * 0.35 * Math.sin(t * 9), -lean * 0.32 - s.hock * s.hs * 0.85 + s.twist * 0.55 + ws * 0.35, lean * 0.2 + fl * 0.4 * Math.sin(t * 8) - ws * 0.4 + limp * 0.2); _sq.slerpQuaternions(_pq, _cq, 0.5);
    this.put(0, hip, _pq); _p.set(0, 0.125, 0).applyQuaternion(_pq).add(hip); this.put(1, _p, _sq); _chest.set(0, 0.156, 0.01).applyQuaternion(_sq).add(_p); this.put(2, _chest, _cq); _p.set(0, 0.239, 0.021).applyQuaternion(_cq).add(_chest);
    q(_hq, -0.05 - tuck * 0.1 + Math.sin(t * 1.3) * 0.03 * idle - fl * 0.4 - ta * 0.5 * sat(-arch) + sat(arch) * 0.62 - reach * 0.32 - comp * 0.1 - grab * 0.25 - limp * 0.3, s.look * 0.62 - lean * 0.06 + s.twist * 0.35 + Math.sin(t * 0.7) * 0.28 * idle * (1 - s.cheer), lean * 0.1 - ws * 0.2); _q.slerpQuaternions(_cq, _hq, 0.5); this.put(3, _p, _q); _v.set(0, 0.104, -0.041).applyQuaternion(_q).add(_p); this.put(4, _v, _hq);
    // ------------------------------------------------ nogi (IK do butów na nartach)
    for (const e of [-1, 1]) {
      const L = e < 0, w = 0.15 + brake * 0.12 + spread * 0.42 + run * 0.03 + al * 0.045 + wob * 0.07 + pre * 0.02 - tuck * 0.02, inner = clamp(-e * lean, -1, 1); let roll = lean * 0.95, yaw = e * brake * 0.36 * (1 - s.hock), pit = 0;
      _foot.set(e * w - sl * 0.03, 0, -inner * 0.13 + ws * e * 0.09);
      if (wob > 0.02) { _foot.y += wob * 0.10 * sat(Math.sin(t * 7 + e * 1.6)); roll += wob * e * 0.16 * Math.sin(t * 8.3); yaw += wob * e * 0.1 * Math.sin(t * 6.1); }
      if (air > 0.01) {
        _foot.y += air * (0.03 + ta * 0.31 + grab * 0.25 - reach * 0.03) + air * 0.018 * Math.sin(t * 5 + e); _foot.z += air * (e * 0.03 * (1 - ta) + spread * e * 0.12 - ta * 0.05); pit = air * (0.14 * (1 - reach) + 0.05 * Math.sin(t * 3.1 + e) + spread * 0.12 - ta * 0.16 - take * 0.2); roll -= spread * e * 0.28; _foot.x += (e * 0.03 - ta * e * 0.04) * air;
        if (this.grabKind === 'indy') { roll += grab * 0.34; _foot.x += grab * 0.1; _foot.z += grab * 0.12; } if (this.grabKind === 'safety') { roll -= grab * 0.3; _foot.x -= grab * 0.08; } if (this.grabKind === 'japan') { _foot.z += grab * 0.2; _foot.y += grab * 0.05; }
        if (cross > 0.01) { _foot.x -= e * cross * 0.27; _foot.y += cross * (L ? 0.17 : 0.03); _foot.z += cross * (L ? -0.05 : 0.06); yaw += e * cross * 0.62; pit += cross * 0.12; }
        if (this.grabKind === 'tail') pit -= grab * 0.36; if (this.grabKind === 'nose' || this.grabKind === 'japan') pit += grab * 0.34; if (this.grabKind === 'japan' || this.grabKind === 'mute') yaw += grab * e * -0.24;
      }
      if (fl > 0.02) { _foot.y += fl * (0.2 + 0.25 * Math.sin(t * 8 + e * 2)); _foot.z += fl * 0.25 * Math.sin(t * 7 + e); _foot.x += fl * e * 0.12; yaw += fl * 0.7 * Math.sin(t * 5 + e * 1.3); pit += fl * 0.6 * Math.sin(t * 6.4 + e); }
      if (limp > 0.02) { _foot.lerp(_v.set(e * 0.34, L ? 0.12 : 0.26, L ? -0.16 : 0.2), limp); yaw += limp * (L ? 0.5 : -0.65); pit += limp * (L ? 0.18 : -0.24); roll += limp * e * -0.35; }
      if (push > 0.02) _foot.z += e * push * 0.1 * Math.cos(this.phase * 0.5); if (getup > 0.02) { yaw -= e * getup * 0.2; _foot.x += e * getup * 0.05; }
      if (sit > 0.01) { _foot.lerp(_v.set(e * 0.17, 0.0 + 0.012 * Math.sin(t * 1.3 + e), -0.2), sit); pit = lerp(pit, 0.05 + 0.03 * Math.sin(t * 1.1 + e * 2), sit); roll *= 1 - sit; yaw *= 1 - sit; }
      q(_q, pit, yaw, roll); this.put(L ? 15 : 16, _foot, _q); _ank.set(0, 0.135, 0.03).applyQuaternion(_q).add(_foot); _v.set(e * 0.096, -0.036, 0).applyQuaternion(_pq).add(hip); _pole.set(e * (0.16 + spread * 0.4) - sl * 0.3 - inner * e * 0.15, 0.08 + sit * 0.8, -1).applyQuaternion(_q2.slerpQuaternions(_I4, _q, 0.4));
      this.limb(this.bones[L ? 11 : 12], this.bones[L ? 13 : 14], _v, _ank, LA, LB, _pole); (L ? _footL : _footR).copy(_foot);
    }
    // ------------------------------------------------ ręce i kijki
    for (const e of [-1, 1]) {
      const L = e < 0, n = L ? 0 : 1, turnIn = -e * lean; // >0 ręka po wewnętrznej stronie skrętu
      _sh.set(e * 0.179, 0.182, 0.021).applyQuaternion(_cq).add(_chest);
      _h.set(e * (0.37 + run * 0.05 + al * 0.05), 0.21 + 0.012 * Math.sin(t * 2.6 + e), -0.43).lerp(_v.set(e * 0.31, 0.02 + 0.008 * breathe, -0.14), idle * (1 - push) * 0.85).add(hip); _h.x += -sl * 0.1; _h.y += clamp(-turnIn, -0.7, 0.7) * 0.13; _h.z += turnIn * 0.05;
      _d.set(e * 0.2, -0.72, 0.62 - idle * 0.5); _d.x -= sl * 0.2;
      // wbicie kijka po wewnętrznej przy zmianie krawędzi
      const plant = sat(turnIn * s.steer * -e * 3) * run * sat(1 - al * 2.2); if (plant > 0.02) { _h.y -= plant * 0.1; _h.z -= plant * 0.12; _d.lerp(_v.set(e * 0.2, -1, -0.15), plant); }
      if (tuck > 0.01) { _h.lerp(_v.set(e * 0.1, 0.3, -0.56).add(hip), tuck); _d.lerp(_v.set(e * 0.2, -0.16, 1), tuck); }
      if (push > 0.02) { _h.lerp(_v.set(e * 0.33, 0.18 + 0.24 * ph, -0.18 - 0.34 * ph).add(hip), push); _d.lerp(_v.set(e * 0.05, -0.85, 0.35 + 0.35 * (1 - ph)), push); }
      if (brake > 0.02) _h.lerp(_v.set(e * 0.5, 0.2, -0.3).add(hip), brake * 0.8); if (s.hock > 0.02) _h.lerp(_v.set(e * 0.5, 0.3 + e * s.hs * 0.14, -0.22).add(hip), s.hock * 0.8); if (pre > 0.02) { _h.lerp(_v.set(e * 0.42, 0.05, 0.12).add(hip), pre * 0.9); _d.lerp(_v.set(e * 0.3, -0.5, 0.9), pre); }
      if (air > 0.02) {
        const tw = Math.abs(s.twist), f = 1 - Math.max(ta * 0.8, tw * 0.6); _h.lerp(_v.set(e * (0.24 + 0.36 * f), 0.12 + 0.36 * f + 0.03 * Math.sin(t * 5 + e) + take * 0.28, -0.3 - 0.06 * f - take * 0.12 + e * s.twist * 0.14).add(hip), air); _d.lerp(_v.set(e * 0.45, -0.7, 0.5 + ta * 0.3), air);
        if (reach > 0.02) { _h.lerp(_v.set(e * 0.55, 0.3, -0.42).add(hip), reach * 0.9); _d.lerp(_v.set(e * 0.4, -0.7, 0.6), reach); }
      }
      if (spread > 0.02) { _h.lerp(_v.set(e * 0.68, 0.52, 0.0).add(hip), spread); _d.lerp(_v.set(e * 0.9, 0.1, 0.4), spread); }
      if (grab > 0.02) {
        const K = this.grabKind, use = K === 'mute' || K === 'nose' || K === 'indy' ? !L : L;
        if (use) { const F = K === 'mute' || K === 'japan' ? (K === 'mute' ? _footL : _footR) : L ? _footL : _footR; _v.copy(F); _v.y += 0.1; _v.z += K === 'nose' ? -0.42 : K === 'tail' ? 0.38 : K === 'japan' ? 0.14 : K === 'indy' ? 0.16 : K === 'safety' ? 0.02 : -0.12; if (K === 'indy' || K === 'safety') _v.x += e * 0.06; _h.lerp(_v, grab); } else { _h.lerp(_v.set(e * 0.62, 0.52, -0.1).add(hip), grab); _d.lerp(_v.set(e * 0.7, 0.3, 0.6), grab); }
      }
      if (cross > 0.02) { _h.lerp(_v.set(e * 0.62, 0.36 + e * 0.12, 0.06).add(hip), cross); _d.lerp(_v.set(e * 0.9, -0.15, 0.5), cross); }
      if (wob > 0.02) { _h.lerp(_v.set(e * (0.58 + 0.1 * Math.sin(t * 8)), 0.42 + 0.3 * Math.sin(t * 9.1 + e * 1.9), -0.12 + 0.22 * Math.cos(t * 7.4 + e)).add(hip), wob * 0.95); _d.lerp(_v.set(e * 0.8, -0.3 + 0.4 * Math.sin(t * 8 + e), 0.4), wob); }
      if (s.cheer > 0.02) { _h.lerp(_v.set(e * 0.36, 0.98 + 0.06 * Math.sin(t * 9 + e), -0.1).add(hip), s.cheer); _d.lerp(_v.set(e * 0.25, 0.9, 0.2), s.cheer); }
      if (fl > 0.02) _h.lerp(_v.set(e * 0.5 + 0.2 * Math.sin(t * 9), 0.4 + 0.4 * Math.sin(t * 10 + e * 2), 0.3 * Math.cos(t * 8 + e)).add(hip), fl); if (limp > 0.02) { _h.lerp(_v.set(e * 0.55, L ? 0.55 : 0.2, L ? -0.2 : -0.05).add(hip), limp); _d.lerp(_v.set(e * 0.8, 0.1, 0.6), limp); }
      if (getup > 0.02) { _h.lerp(_v.set(e * 0.36, -0.1 + 0.14 * (1 - getup), -0.34).add(hip), getup * 0.9); _d.lerp(_v.set(e * 0.12, -1, 0.1), getup); }
      if (sit > 0.01) { _h.lerp(_v.set(e * 0.24, 0.13, -0.42).add(hip), sit); _d.lerp(_v.set(e * 0.12, -0.35, -0.95), sit); }
      const lag = (1 - tuck * 0.6) * (1 - sit) * gr; _h.x += clamp(-ac.x * 0.006, -0.08, 0.08) * lag; _h.y += clamp(-ac.y * 0.006, -0.1, 0.12) * lag; _h.z += clamp(-ac.z * 0.006, -0.08, 0.08) * lag;
      const sp = this.hand[n]; sp.to(_h, dt, 340, 27); _pole.set(e * 0.7, -0.55 + air * 0.2, 0.62); this.limb(this.bones[L ? 5 : 6], this.bones[L ? 7 : 8], _sh, sp.p, AA, AB, _pole); this.wrist(n, _d, dt);
    }
    this.drape(dt);
  }
  /** Dłoń: oś kijka = −Y dłoni, a przegub zgina się tylko w granicach anatomii. `d`: kierunek, w który ma opadać kijek. */
  wrist(n, d, dt) {
    const e = n ? 1 : -1, fo = this.bones[7 + n], pd = this.pdir[n].lerp(d.normalize(), 1 - Math.exp(-13 * dt)).normalize();
    _z.set(0, 1, 0).applyQuaternion(fo.quaternion); _t1.copy(pd).negate(); const dot = clamp(_t1.dot(_z), -1, 1); _t2.copy(_t1).addScaledVector(_z, -dot); if (_t2.lengthSq() < 1e-4) _t2.set(0, 0, 1).applyQuaternion(fo.quaternion); _t2.normalize(); const lim = 0.62 - 0.47 * (this.pw?.[n] || 0) /* w widoku z głowy nadgarstek jest prosty, więc mankiet leży na rękawie */, c = clamp(dot, -lim, lim); _y.copy(_t2).multiplyScalar(Math.sqrt(1 - c * c)).addScaledVector(_z, c); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z); _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    _v.set(0, -AB, 0).applyQuaternion(fo.quaternion).add(fo.position); this.put(9 + n, _v, _q); _p.set(-e * 0.022, 0, -0.082).applyQuaternion(_q).add(_v); this.put(17 + n, _p, _q);
  }
  /** Kształt nart wprost z fizyki; bez argumentów narty są proste. */
  flex(c, w) { const u = this.mat.userData.u; for (const e of [0, 1]) { if (c) { u.uFlexF.value[e].fromArray(c[e]); u.uFlexR.value[e].fromArray(c[e], 3); } else { u.uFlexF.value[e].set(0, 0, 0); u.uFlexR.value[e].set(0, 0); } } if (w) u.uTwist.value.set(...w); else u.uTwist.value.set(0, 0, 0, 0); }
  /**
   * Poza wprost z symulacji: bryły (położenia `p` i obroty `q` w świecie) prowadzą kości; tylko szyja leży pośrodku między klatką a głową.
   * `i`: at – punkt odniesienia, s/n/f – układ jazdy, air, crouch, push, ph, limp, flex i twist – wygięcie i skręcenie nart.
   */
  phys(dt, p, q, i) {
    this.root.position.copy(i.at); this.root.quaternion.identity(); this.pivot.quaternion.identity(); this.pivot.position.set(0, COM, 0); const L = (k, j) => this.put(k, _v.copy(p[j]).sub(i.at), q[j]);
    L(0, 0); L(2, 1); L(4, 2); for (const e of [0, 1]) { L(5 + e, 3 + e); L(7 + e, 5 + e); L(11 + e, 7 + e); L(13 + e, 9 + e); L(15 + e, 11 + e); }
    L(1, 13); this.put(3, _v.set(0, 0.239, 0.021).applyQuaternion(q[1]).add(p[1]).sub(i.at), _q.slerpQuaternions(q[1], q[2], 0.5));
    this.reachOut(dt, p, q, i);
    for (const e of [0, 1]) {
      const s = e ? 1 : -1, c = i.crouch; if (i.air || i.limp) _d.set(s * (i.limp ? 0.8 : 0.45), i.limp ? 0.1 : -0.7, 0.55).applyQuaternion(q[1]);
      else { const x = lerp(0.2, 0.28, c) * s, y = lerp(-0.72, -0.4, c), z = lerp(0.62, 0.95, c), P = i.push; _d.copy(i.s).multiplyScalar(lerp(x, s * 0.05, P)).addScaledVector(i.n, lerp(y, -0.85, P)).addScaledVector(i.f, -lerp(z, 0.35 + 0.35 * (1 - i.ph), P)); }
      this.wrist(e, _d, dt);
    }
    this.flex(i.flex, i.twist); this.drape(dt);
  }
  /**
   * Widok z głowy: ręce jadą z przodu, na wysokości piersi, jak u zawodnika, więc rękawice i kijki są w kadrze. To tylko poza obrazu: fizyka rąk się nie zmienia,
   * a jej ruch przechodzi dalej (część położenia i bezwładność sprężyny). Chwyt narty, odpychanie się i upadek pokazują prawdziwe ręce.
   */
  reachOut(dt, p, q, i) {
    const V = this.view, W = (this.pw ||= [0, 0]); if (!V.pov && W[0] + W[1] < 0.01) { W[0] = W[1] = 0; return; } _rn.addVectors(p[11], p[12]).multiplyScalar(-0.5).add(p[1]).normalize(); if (!i.air && !i.limp) _rn.lerp(i.n, 0.75).normalize(); _rf.set(0, 0, -1).applyQuaternion(q[1]); _rf.addScaledVector(_rn, -_rf.dot(_rn)).normalize(); _rs.crossVectors(_rf, _rn); // góra, przód i bok
    for (const e of [0, 1]) {
      const s = e ? 1 : -1, on = V.pov && !i.limp && !i.hold?.[e] ? V.pov * (1 - 0.85 * i.push) * (i.air ? 0.7 : 0.88) : 0, S = this.hand[e]; W[e] = damp(W[e], on, on < W[e] ? 11 : 6, dt); if (W[e] < 0.01) { S.on = false; continue; }
      const A = this.bones[5 + e], F = this.bones[7 + e], t = POV_HAND; _ra.copy(A.position); _rt.copy(_ra).addScaledVector(_rf, t[0] - 0.05 * i.crouch).addScaledVector(_rs, s * (V.slim ? 0.05 : t[1])).addScaledVector(_rn, t[2]); S.to(_rt, dt, 300, 24);
      _rh.set(0, -AB, 0).applyQuaternion(F.quaternion).add(F.position).lerp(S.p, W[e]); _rt.copy(_rs).multiplyScalar(s * 0.75).addScaledVector(_rn, -0.65).addScaledVector(_rf, -0.3); this.limb(A, F, _ra, _rh, AA, AB, _rt);
    }
  }
  put(k, p, r) { const b = this.bones[k]; b.position.copy(p); b.quaternion.copy(r); }
  /** IK dwóch kości; cel poza zasięgiem jest przycinany. */
  limb(a, b, A, C, la, lb, pole) {
    const d = _t1.subVectors(C, A), L = clamp(d.length(), Math.abs(la - lb) + 0.03, la + lb - 0.004); d.normalize();
    const x = (la * la - lb * lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, la * la - x * x)), p = _t2.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(), M = _t3.copy(A).addScaledVector(d, x).addScaledVector(p, h), E = _t4.copy(A).addScaledVector(d, L); aim(a, A, M, p); aim(b, M, E, p);
  }
  dispose() { dropArt(this.art); this.art = null; this.cloth?.dispose(); this.mesh.geometry.dispose(); this.mat.dispose(); this.skeleton.dispose(); this.root.removeFromParent(); }
}
/** Sprężyna z tłumieniem: ruch dobiega do celu z naturalnym opóźnieniem i lekkim przeniesieniem. */
class Spring {
  constructor() { this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.on = false; }
  to(t, dt, k, c) { if (!this.on || dt > 0.06) { this.p.copy(t); this.v.set(0, 0, 0); this.on = true; return; } const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v.addScaledVector(_t1.subVectors(t, this.p), k * h).multiplyScalar(Math.exp(-c * h)); this.p.addScaledVector(this.v, h); } if (_t1.subVectors(this.p, t).lengthSq() > 0.12) this.p.copy(t).addScaledVector(_t1.normalize(), 0.34); }
}
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _I = new THREE.Matrix4(), _I4 = Q(), _p = V(), _chest = V(), _foot = V(), _footL = V(), _footR = V(), _ank = V(), _v = V(), _pole = V(), _sh = V(), _h = V(), _d = V(), _t1 = V(), _t2 = V(), _t3 = V(), _t4 = V(), _x = V(), _y = V(), _z = V(), _pq = Q(), _cq = Q(), _sq = Q(), _hq = Q(), _q = Q(), _q2 = Q(), _eu = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4();
/** Dłoń w POV względem barku: w przód, na zewnątrz i w górę (m). */
const POV_HAND = [0.48, 0.14, -0.03], _rn = V(), _rf = V(), _rs = V(), _ra = V(), _rh = V(), _rt = V();
const q = (o, x, y, z) => o.setFromEuler(_eu.set(x, y, z, 'YXZ'));
/** Ustawia kość tak, by jej oś −Y wskazywała z A do M, a przód (−Z) w stronę zgięcia. */
function aim(b, A, M, front) { _y.subVectors(A, M).normalize(); _z.copy(front).negate(); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z); b.position.copy(A); b.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
/** Strój przypadkowego narciarza z tej samej kolekcji, co w sklepie. Zawodnicy noszą kombinezony i narty carvingowe. */
export function randomOutfit(r, race = false) {
  const any = (cat, f = () => true) => r.pick(SHOP[cat].filter((i) => !i.sec && f(i))).id, style = r.pick(['freestyle', 'freeride', undefined]), same = (i) => i.style === style, suit = race && r() < 0.7;
  return { skis: any('skis', (i) => (race ? i.cat === 'carving' : style === 'freestyle' ? i.cat === 'freestyle' : i.cat !== 'freestyle')), jackets: any('jackets', (i) => (suit ? i.full : !i.full && same(i))), pants: any('pants', same), helmets: any('helmets', (i) => (suit ? i.kind === 'race' : same(i))), goggles: any('goggles'), gloves: any('gloves'), boots: any('boots', (i) => !race || i.style !== 'freestyle'), look: { skin: r.int(0, 5), hair: r.pick(['none', 'none', 'pony', 'long']), hairColor: r.int(0, 4), body: r.pick(['slim', 'norm', 'big']) } };
}
