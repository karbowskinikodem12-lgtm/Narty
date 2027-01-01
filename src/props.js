// Budynki kurortu, wyciąg krzesełkowy, skocznie, raile, bramy, bramki, lampy, flagi, tablice, kibice.
import * as THREE from 'three';
import { Geo, T, col, rng, textTexture, lerp, smooth, clamp, sat } from './util.js';
import { shared } from './terrain.js';
import { assets, model } from './assets.js';
import { envTexture } from './sky.js';
import { catchShadow } from './shadow.js';
import { rockGeometries, rockMaterial } from './flora.js';

const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const mats = {
  vc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 }),
  glow: new THREE.MeshStandardMaterial({ color: 0x2b2a28, emissive: 0xffb45e, emissiveIntensity: 0, roughness: 0.4 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xe8eef5, emissive: 0xffe2b0, emissiveIntensity: 0, roughness: 0.4 }),
  cable: new THREE.LineBasicMaterial({ color: 0x1d222b }),
};
catchShadow(mats.vc); catchShadow(mats.metal); // cień narciarza pada też na boxy i poręcze
/** Okna i lampy zapalają się po zmroku. */
export function setNight(n) { mats.glow.emissiveIntensity = n * 2.6; mats.lamp.emissiveIntensity = n * 7; if (RM) { RM.glass.emissiveIntensity = n * 1.5; RM.lamp.emissiveIntensity = 0.15 + n * 5; for (const k in RM) if (RM[k].envMap) RM[k].envMapIntensity = RM[k].userData.env * (1 - n * 0.88); } }

const shadow = (m) => { m.castShadow = true; m.receiveShadow = true; m.userData.sharedMat = true; return m; };

// ------------------------------------------------------------------ MODELE Z BLENDERA
let RM = null;
/** Materiały modeli: kolor wierzchołka niesie barwę i zapieczone cieniowanie (zapis pierwiastkowy). */
function resortMats() {
  if (RM) return RM; const env = envTexture(), tx = assets.tex, mk = (o, e = 0) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...(e ? { envMap: env, envMapIntensity: e } : {}), ...o }); m.userData.env = e; m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )\nvColor.rgb *= 3.0 * color.rgb;\n#endif'); }; m.customProgramCacheKey = () => 'rm'; return m; };
  RM = {
    wood: mk({ map: tx.wood, normalMap: tx.woodN, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.8, color: 0xffffff }), stone: mk({ normalMap: tx.rock, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.95 }), snow: mk({ normalMap: tx.snow, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.8 }),
    glass: mk({ color: 0x18222e, roughness: 0.06, metalness: 0.6, emissive: 0xffb45e, emissiveIntensity: 0 }, 1.0), paint: mk({ roughness: 0.55 }), metal: mk({ roughness: 0.38, metalness: 0.55 }, 0.7), carpaint: mk({ roughness: 0.22, metalness: 0.25 }, 0.75), lamp: mk({ roughness: 0.15, emissive: 0xfff0d0, emissiveIntensity: 0.15 }, 0.8),
  };
  for (const k of ['snow', 'stone']) { const m = RM[k], f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 0.0); mapN.xy *= normalScale; mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); normal = normalize( tbn * mapN );').replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= ${k === 'stone' ? '0.35 + 1.3' : '0.82 + 0.3'} * texture2D(normalMap, vNormalMapUv).b;`); }; m.customProgramCacheKey = () => `rm${k}`; }
  return RM;
}
/**
 * Zestaw egzemplarzy jednego modelu. Bliskie rysuje w pełnej jakości, dalekie w uproszczonej (`nazwa@1`).
 * list: [{m: Matrix4, color?}]
 */
export class Models {
  constructor(name, list, { near = 0, shadow = true } = {}) {
    this.list = list; this.near = near * near; this.far = /^car_/.test(name) ? 640 * 640 : Infinity; this.group = new THREE.Group(); this.key = ''; const M = resortMats(), n = list.length, mk = (parts, id) => parts.map((p) => { const o = new THREE.InstancedMesh(p.geometry, M[p.material], n); o.castShadow = shadow && p.material !== 'glass'; o.receiveShadow = true; o.userData.shared = true; o.userData.tint = p.material === 'carpaint'; o.visible = false; o.name = `${name}${id}`; this.group.add(o); return o; });
    this.hi = mk(model(name), ''); this.lo = near ? mk(model(`${name}@1`), '@1') : null; this.p = list.map((l) => _v.setFromMatrixPosition(l.m).clone()); this.update(near ? null : _v);
  }
  update(p) {
    if (this.lo && p) { let k = ''; for (const q of this.p) { const e = q.distanceToSquared(p); k += e < this.near ? 1 : e < this.far ? 0 : 2; } if (k === this.key) return; this.key = k; } else if (this.key === 'all') return; else if (!this.lo) this.key = 'all'; else if (!p) this.key = '0'.repeat(this.p.length);
    const put = (set, on) => { for (const o of set) { let c = 0; this.list.forEach((l, i) => { if (on(i)) { o.setMatrixAt(c, l.m); if (o.userData.tint) o.setColorAt(c, _c.set(l.color || '#ffffff')); c++; } }); o.count = c; o.visible = c > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; if (c) { o.computeBoundingSphere(); o.computeBoundingBox?.(); } } };
    if (!this.lo) put(this.hi, () => true); else { put(this.hi, (i) => this.key[i] === '1'); put(this.lo, (i) => this.key[i] === '0'); }
  }
}
const _c = new THREE.Color();

/** Drewniany szyld z nazwą. */
export function buildSign(text, w = 4.4, h = 0.95, sub = '') {
  const tex = textTexture(1024, Math.round((1024 * h) / w), (c, W, H) => { c.fillStyle = '#3a2415'; c.fillRect(0, 0, W, H); for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(${i % 2 ? '20,10,4' : '150,100,60'},.10)`; c.fillRect(0, (i * 37) % H, W, 2); } c.strokeStyle = '#d8b98a'; c.lineWidth = 8; c.strokeRect(12, 12, W - 24, H - 24); c.fillStyle = '#f6ead6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${H * (sub ? 0.42 : 0.58)}px ${FONT}`; c.fillText(text, W / 2, H * (sub ? 0.4 : 0.54), W - 80); if (sub) { c.font = `500 ${H * 0.2}px ${FONT}`; c.fillText(sub, W / 2, H * 0.74, W - 80); } });
  const g = new THREE.Group(), b = shadow(new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.09), mats.wood ||= new THREE.MeshStandardMaterial({ color: 0x3a2415, roughness: 0.85 }))), f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })); f.position.z = 0.05; g.add(b, f); return g;
}
/** Żółte szwajcarskie drogowskazy na słupie. */
export function buildWayPost(x, y, z, yaw, arms) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; g.add(new Models('signpost', [{ m: new THREE.Matrix4() }]).group);
  arms.forEach(([name, color, right], i) => {
    const w = 1.65, h = 0.36, s = new THREE.Shape(); s.moveTo(0, -h / 2); s.lineTo(w - 0.2, -h / 2); s.lineTo(w, 0); s.lineTo(w - 0.2, h / 2); s.lineTo(0, h / 2); const G = new THREE.ShapeGeometry(s), uv = G.attributes.uv, P = G.attributes.position; for (let k = 0; k < uv.count; k++) uv.setXY(k, right ? P.getX(k) / w : 1 - P.getX(k) / w, P.getY(k) / h + 0.5);
    const tex = textTexture(512, 112, (c, W, H) => { c.fillStyle = color; c.fillRect(0, 0, W, H); const L = right ? 24 : 78; c.fillStyle = '#fff'; c.font = `700 66px ${FONT}`; c.textBaseline = 'middle'; c.fillText(name, L, H / 2 + 4, W - 110); }), m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide })); if (!right) m.scale.x = -1; m.position.set(right ? 0.06 : -0.06, 3.05 - i * 0.44, 0.13); m.castShadow = true; g.add(m);
  });
  return g;
}

// ------------------------------------------------------------------ WYCIĄG
const LX = 2.35, SEAT = -3.12;
/** Kolej krzesełkowa: stacje, słupy z krążkami, liny i krzesełka jadące po prawdziwej pętli. */
export class Lift {
  constructor(terrain, course, side, { x, top = -34, bottom = course.len + 78 } = {}) {
    this.far = 600; this.group = new THREE.Group(); this.obst = []; const S = side, n = Math.max(6, Math.round((bottom - top) / 95));
    // prosta linia omijająca trasę: największe wychylenie toru + zapas
    let ext = 0; for (let d = top; d < bottom; d += 10) ext = Math.max(ext, S * course.x(d) + course.half(d) + 17); this.lx = x ?? S * ext; this.dTop = top; this.dBot = bottom;
    const pts = [], heads = [], tubes = [], yS = (d) => terrain.height(this.lx, -d), D = [], HH = [];
    for (let i = 0; i <= n; i++) {
      let d = lerp(top, bottom, i / n); const st = i === 0 || i === n; if (!st) for (const q of [0, 14, -14, 26, -26, 38, -38, 50]) { const c = course.closest(this.lx, d + q); if (Math.abs(this.lx - c.x(d + q)) > c.half(d + q) + 2) { d += q; break; } }
      D.push(d); HH.push(yS(d) + (st ? 3.7 : 10.5));
    }
    // lina musi przejść wysoko nad garbami, więc niskie przęsła podnoszą swoje słupy
    for (let it = 0; it < 6; it++) for (let i = 0; i < n; i++) for (let k = 1; k < 12; k++) { const t = k / 12, near = Math.min(i === 0 ? t : 1, i === n - 1 ? 1 - t : 1), miss = yS(lerp(D[i], D[i + 1], t)) + 3.1 + lerp(1.2, 3.8, sat(near * 2)) - (lerp(HH[i], HH[i + 1], t) - Math.sin(t * Math.PI) * 2.2); if (miss > 0) { if (i > 0) HH[i] += miss * (i === n - 1 ? 1 / (1 - t) : 1); if (i < n - 1) HH[i + 1] += miss * (i === 0 ? 1 / t : 1); } }
    for (let i = 0; i <= n; i++) {
      const d = D[i], y = yS(d), st = i === 0 || i === n, H = HH[i] - y; pts.push(new THREE.Vector3(this.lx, y + H, -d));
      if (!st) { heads.push({ m: T(this.lx, y + H, -d) }); tubes.push({ m: T(this.lx, y - 2.5, -d, 0, 0, 0, 1, H + 2, 1) }); this.obst.push({ x: this.lx, z: -d, r: 0.55, top: y + H }); }
    }
    // stacja dolna otwarta w górę stoku (+Z), górna w dół
    const pb = pts[n], pt = pts[0]; this.stations = new Models('station', [{ m: T(pb.x, pb.y - 4.6, pb.z) }, { m: T(pt.x, pt.y - 4.6, pt.z, 0, Math.PI, 0) }]); this.group.add(this.stations.group, new Models('pylon_head', heads).group, new Models('pylon_tube', tubes).group);
    for (const p of [pb, pt]) { const s = p === pb ? 1 : -1; for (const [ox, oz, r] of [[0, -3.6, 2.1], [6.4 * s, 0, 2.1]]) this.obst.push({ x: p.x + ox, z: p.z + oz * s, r, top: p.y + 3 }); }
    this.boardAt = { x: pb.x + LX, z: pb.z + 5 }; this.exitAt = { x: pt.x, z: pt.z - 8 }; this.wheels = [pb, pt].map((p) => { const w = new Models('bullwheel', [{ m: new THREE.Matrix4() }]).group; w.position.set(p.x, p.y + 0.12, p.z - (p === pb ? 2 : -2)); this.group.add(w); return w; });
    // pętla liny: w górę po prawej (patrząc w dolinę: +X), półkole wokół koła, w dół po lewej
    const line = []; for (let i = 0; i < n; i++) for (let k = 0; k < 14; k++) { const t = k / 14, p = pts[i].clone().lerp(pts[i + 1], t); p.y -= Math.sin(t * Math.PI) * 2.2; line.push(p); } line.push(pts[n].clone());
    const loop = [], arc = (p, a0, zc) => { for (let k = 1; k < 10; k++) { const a = a0 + (k / 10) * Math.PI; loop.push(new THREE.Vector3(p.x + Math.cos(a) * LX, p.y, zc + Math.sin(a) * LX)); } };
    for (let i = line.length - 1; i >= 0; i--) loop.push(line[i].clone().setX(line[i].x + LX)); arc(pt, 0, pt.z + 2); for (const p of line) loop.push(p.clone().setX(p.x - LX)); arc(pb, Math.PI, pb.z - 2);
    this.loop = loop; const L = (this.len = new Float32Array(loop.length + 1)); for (let i = 0; i < loop.length; i++) L[i + 1] = L[i] + loop[i].distanceTo(loop[(i + 1) % loop.length]); this.total = L[loop.length]; this.up = L[line.length - 1];
    const cab = new THREE.BufferGeometry().setFromPoints([...loop, loop[0]]), l = new THREE.Line(cab, mats.cable); l.userData.sharedMat = true; this.group.add(l);
    this.count = Math.round(this.total / 26); this.gap = this.total / this.count; this.phase = 0; this.v = 4.6; this.boost = 0; this.hide = -1;
    this.chairs = new Models('chair', Array.from({ length: this.count }, () => ({ m: new THREE.Matrix4() }))).group.children; const r = rng(7), col_ = ['#1769d2', '#f4b400', '#2f8f5b', '#e4002b', '#7a4fd0', '#e9edf2', '#ff7a1a', '#22262f'];
    this.seats = []; for (let i = 0; i < this.count; i++) for (const s of [-0.62, 0, 0.62]) if (r() < 0.36) this.seats.push({ i, s, c: new THREE.Color(r.pick(col_)) }); this.people = this.seats.length ? new Models('person_sit', this.seats.map(() => ({ m: new THREE.Matrix4(), color: '#ffffff' }))).group.children : [];
    this.chairs = [...this.chairs]; this.people = [...this.people]; for (const m of [...this.chairs, ...this.people]) { m.frustumCulled = false; this.group.add(m); m.onBeforeShadow = () => { m.userData.all = m.count; m.count = m.userData.near; }; m.onAfterShadow = () => { m.count = m.userData.all; }; } this.update(0);
  }
  /** Punkt na linie dla przebytej drogi s i kierunek ruchu. */
  at(s, out, dir) { const L = this.len, n = this.loop.length; s = ((s % this.total) + this.total) % this.total; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= s) a = m; else b = m; } const p = this.loop[a], q = this.loop[(a + 1) % n], t = (s - L[a]) / Math.max(1e-4, L[a + 1] - L[a]); out.lerpVectors(p, q, t); dir?.subVectors(q, p).setY(0).normalize(); return out; }
  /** Najbliższe krzesełko podjeżdżające na stację dolną. */
  board() { let b = 0, m = 1e9; for (let i = 0; i < this.count; i++) { const s = (this.phase + i * this.gap) % this.total, q = Math.abs(s - 5); if (q < m) { m = q; b = i; } } this.hide = b; return b; }
  chair(i, pos, dir) { const s = (this.phase + i * this.gap) % this.total; this.at(s, pos, dir); pos.y += SEAT; return s; }
  update(dt, eye) {
    this.phase = (this.phase + dt * (this.v + this.boost)) % this.total; const m = _m;
    if (!this.rot) this.rot = []; let nc = 0, np = 0, sc = 0, sp = 0; const fp = this.far * 0.5, SH = 250 * 250; // rysowane są tylko krzesełka i pasażerowie w pobliżu gracza, a cień rzucają te, których cień może tu sięgnąć (stoją na początku)
    for (let i = 0; i < this.count; i++) { this.at(this.phase + i * this.gap, _v, _d); const y = Math.atan2(_d.x, _d.z); const q = eye ? _v.distanceToSquared(eye) : 0; this.rot[i] = [y, _v.x, _v.y, _v.z, q]; }
    for (const near of [true, false]) { for (const [y, X, Y_, Z_, q] of this.rot) { if (q < SH !== near || q > this.far * this.far) continue; m.makeRotationY(y).setPosition(X, Y_, Z_); for (const c of this.chairs) c.setMatrixAt(nc, m); nc++; } if (near) sc = nc; }
    for (const near of [true, false]) { for (const p of this.seats) { const [y, X, Y_, Z_, q] = this.rot[p.i], up = (this.phase + p.i * this.gap) % this.total < this.up - 6; if (!up || p.i === this.hide || q < SH !== near || q > fp * fp) continue; m.makeRotationY(y + Math.PI); m.setPosition(X + Math.cos(y) * p.s, Y_ + SEAT, Z_ - Math.sin(y) * p.s); for (const c of this.people) { c.setMatrixAt(np, m); if (c.instanceColor) c.setColorAt(np, p.c); } np++; } if (near) sp = np; }
    for (const c of this.chairs) { c.count = nc; c.userData.near = sc; c.visible = nc > 0; c.instanceMatrix.needsUpdate = true; } for (const c of this.people) { c.count = np; c.userData.near = sp; c.visible = np > 0; c.instanceMatrix.needsUpdate = true; if (c.instanceColor) c.instanceColor.needsUpdate = true; } for (const w of this.wheels) w.rotation.y += (dt * (this.v + this.boost)) / LX;
  }
}
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _d = new THREE.Vector3();

// ------------------------------------------------------------------ SKOCZNIE
export const RAMP = {
  small: { L: 6.5, H: 1.2, W: 5 }, med: { L: 9.5, H: 2.0, W: 6 }, big: { L: 13, H: 3.1, W: 7.5 }, mega: { L: 17, H: 4.5, W: 9 },
  box: { L: 15, H: 0.62, W: 1.7, box: true, label: 'Box' }, rail: { L: 14, H: 0.72, W: 1.0, box: true, rail: true, label: 'Rail' }, log: { L: 12, H: 0.68, W: 1.1, box: true, rail: true, log: true, label: 'Log' }, rainbow: { L: 13, H: 1.5, W: 1.0, box: true, rail: true, arc: true, label: 'Rainbow' },
  giant: { L: 22, H: 5.8, W: 11 }, hip: { L: 32, H: 3.2, W: 17, mound: true, hip: 12 }, quarter: { L: 17, H: 3.6, W: 18, mound: true, steep: true, quarter: true }, pipe: { L: 190, H: 5, W: 43, mound: true, steep: true, pipe: true },
  mound: { L: 11, H: 1.25, W: 10, mound: true }, roller: { L: 9, H: 0.95, W: 22, mound: true }, spine: { L: 16, H: 2.3, W: 8, mound: true, kick: true },
};
const EDGE = 0.7, PIPE = { flat: 3.5, R: 8, w: 7.42 };
/** Wysokość konstrukcji nad terenem w układzie lokalnym (u wzdłuż, v w poprzek). */
export function rampProfile(r, u, v) {
  if (u < 0 || u > r.L) return 0;
  const a = Math.abs(v) - r.W / 2;
  if (r.pipe) { const q = Math.abs(v), E = smooth(0, 24, u) * (1 - smooth(r.L - 16, r.L, u)); if (q <= PIPE.flat) return 0; const w = q - PIPE.flat; return E * (w < PIPE.w ? PIPE.R - Math.sqrt(PIPE.R * PIPE.R - w * w) : q < 13.1 ? r.H : r.H * (1 - sat((q - 13.1) / 8.4))); }
  if (r.quarter) { const w = 1 - smooth(-0.1, 0.7, a), R = 7.2; return w * (u < 6.235 ? R - Math.sqrt(R * R - u * u) : u < 8.6 ? r.H : r.H * (1 - sat((u - 8.6) / 8.3))); }
  if (r.hip) { const k = Math.min(1, u / r.hip), t = Math.max(0, u - r.hip) / (r.L - r.hip), c = sat(-a / (r.W / 2)); return u <= r.hip ? r.H * k * k * (1 - smooth(-r.W * 0.22, 0.7, a)) : (r.H - 0.45) * Math.pow(1 - t, 0.9) * smooth(0, 0.72, c) * (1 - 0.25 * smooth(0.72, 1, c)); } // wybicie, a za nim grzbiet z lądowaniem na obie strony
  if (r.mound) { const w = 1 - smooth(-r.W * 0.32, 0.7, a), k = u / r.L; return w * r.H * (r.kick ? smooth(0, 0.78, k) * (1 - 0.35 * smooth(0.8, 1, k)) : 0.5 - 0.5 * Math.cos(k * Math.PI * 2)); }
  if (r.arc) return a > 0 ? 0 : 0.35 * smooth(0, 1.6, u) * (1 - smooth(r.L - 0.8, r.L, u) * 0.4) + (r.H - 0.35) * Math.sin((u / r.L) * Math.PI);
  if (r.box) return a > 0 ? 0 : r.H * smooth(0, 2.6, u);
  if (a > EDGE) return 0;
  return r.H * Math.pow(u / r.L, 2) * (a > 0 ? 1 - a / EDGE : 1);
}
/** Rodzaj śniegu na ukształtowanych elementach: ubity, z pełnym widokiem nieba. */
const packed = (n) => { const a = new Float32Array(n * 4); for (let i = 3; i < a.length; i += 4) a[i] = 1; return new THREE.BufferAttribute(a, 4); };
export function buildRamp(terrain, r, snowMat, group) {
  const c = Math.cos(r.yaw), s = Math.sin(r.yaw);
  // przód = (−sin, −cos), bok w prawo = (cos, −sin)
  const W = (u, v) => [r.x - s * u + c * v, r.z - c * u - s * v];
  if (r.rail) return buildRail(terrain, r, W, group, snowMat);
  if (r.box) {
    const g = new Geo(), n = 10;
    for (let i = 0; i < n; i++) {
      const u0 = (i / n) * r.L, u1 = ((i + 1) / n) * r.L, q = (u, v, e) => { const [x, z] = W(u, v); return new THREE.Vector3(x, terrain.height(x, z) + rampProfile(r, u, 0) + e, z); };
      const quad = (a, b, d, e, C) => { const k = new THREE.BufferGeometry().setFromPoints([a, b, d, b, e, d]); k.computeVertexNormals(); g.add(k, { color: C }); };
      const w = r.W / 2; quad(q(u0, -w, 0), q(u0, w, 0), q(u1, -w, 0), q(u1, w, 0), i % 2 ? '#ff7a1a' : '#f5f7fa');
      const dn = (p) => p.clone().setY(p.y - 1.4);
      quad(dn(q(u0, -w, 0)), q(u0, -w, 0), dn(q(u1, -w, 0)), q(u1, -w, 0), '#1b2f57'); quad(q(u0, w, 0), dn(q(u0, w, 0)), q(u1, w, 0), dn(q(u1, w, 0)), '#1b2f57');
      if (i === n - 1) quad(q(u1, -w, 0), q(u1, w, 0), dn(q(u1, -w, 0)), dn(q(u1, w, 0)), '#1b2f57');
      for (const e of [-w, w]) { const a = q(u0, e, 0.03), b = q(u1, e, 0.03); g.bar(a.toArray(), b.toArray(), 0.045, '#c9ced6'); }
    }
    group.add(shadow(new THREE.Mesh(g.build(), mats.metal))); return;
  }
  const arc = Array.from({ length: 11 }, (_, i) => i / 10), us = r.pipe ? [...arc.map((k) => k * 24), ...Array.from({ length: 30 }, (_, i) => 24 + ((i + 1) / 30) * (r.L - 40)), ...arc.slice(1).map((k) => r.L - 16 + k * 16)] : r.quarter ? [...arc.map((k) => Math.sin(k * 1.047) * 7.2), 7.4, 8.6, 11.4, 14.2, 17] : r.hip ? [...arc.map((k) => k * r.hip), r.hip + 0.3, ...arc.slice(1).map((k) => r.hip + 0.3 + k * (r.L - r.hip - 0.3))] : Array.from({ length: 21 }, (_, i) => (i / 20) * r.L), nu = us.length - 1, side = r.pipe ? [...arc.map((k) => PIPE.flat + Math.sin(k * 1.19) * (PIPE.w / Math.sin(1.19))), 12, 13.1, 16, 19, 21.5, 22.2] : null, vs = r.pipe ? [...side.slice().reverse().map((v) => -v), ...side] : r.mound ? Array.from({ length: 15 }, (_, i) => (i / 7 - 1) * (r.W / 2 + EDGE)) : [-r.W / 2 - EDGE, -r.W / 2, -r.W / 4, 0, r.W / 4, r.W / 2, r.W / 2 + EDGE], P = [], D = [], I = [], m = vs.length;
  for (let i = 0; i <= nu; i++) for (const v of vs) { const u = us[i], [x, z] = W(u, v); P.push(x, terrain.height(x, z) + rampProfile(r, u, v) - (Math.abs(v) > r.W / 2 || (r.mound && !r.kick && (i === 0 || i === nu)) ? 0.25 : -0.02), z); D.push(v, 0, 1, 1); }
  for (let i = 0; i < nu; i++) for (let k = 0; k < m - 1; k++) { if (r.pipe && k === m / 2 - 1) continue; const a = i * m + k; I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } // dno rynny to zwykły śnieg, na którym zostają ślady
  const b = P.length / 3; // czoło skoczni
  vs.forEach((v, k) => { const i = nu * m + k; P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); D.push(0, 0, 0.9, 1); });
  vs.forEach((v) => { const [x, z] = W(r.L + 0.35, v); P.push(x, terrain.height(x, z) - 0.4, z); D.push(0, 0, 0.8, 1); });
  for (let k = 0; k < m - 1; k++) I.push(b + k, b + k + 1, b + k + m, b + k + 1, b + k + m + 1, b + k + m);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aData', new THREE.Float32BufferAttribute(D, 4)); g.setAttribute('aType', packed(P.length / 3)); g.setIndex(I); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, snowMat); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.sharedMat = true; group.add(mesh); if (r.pipe) { const L = new Geo(), at = (u, v) => { const [x, z] = W(u, v); return [x, terrain.height(x, z) + rampProfile(r, u, v) + 0.05, z]; }; for (const s of [-1, 1]) for (let u = 24; u < r.L - 18; u += 6) L.bar(at(u, s * 11.05), at(u + 6, s * 11.05), 0.05, '#1c62d6', { seg: 4 }); group.add(shadow(new THREE.Mesh(L.build(), mats.vc))); } if (r.quarter) { const L = new Geo(), at = (v) => { const [x, z] = W(6.3, v); return [x, terrain.height(x, z) + r.H + 0.05, z]; }; for (let v = -r.W / 2; v < r.W / 2 - 1; v += 3) L.bar(at(v), at(v + 3), 0.05, '#e4002b', { seg: 4 }); group.add(shadow(new THREE.Mesh(L.build(), mats.vc))); } if (r.mound) return;
  // niebieskie linie bezpieczeństwa i chorągiewki
  const L = new Geo(), at = (u, v, e = 0.05) => { const [x, z] = W(u, v); return [x, terrain.height(x, z) + rampProfile(r, Math.min(u, r.L), v) + e, z]; }, blue = '#1c62d6';
  const strip = (u0, u1, v0, v1, k) => { for (let i = 0; i < k; i++) { const a = lerp(u0, u1, i / k), e = lerp(u0, u1, (i + 1) / k), q = [at(a, v0), at(a, v1), at(e, v0), at(a, v1), at(e, v1), at(e, v0)].map((p) => new THREE.Vector3(...p)); const kk = new THREE.BufferGeometry().setFromPoints(q); kk.computeVertexNormals(); L.add(kk, { color: blue }); } };
  strip(r.L - 0.45, r.L - 0.12, -r.W / 2, r.W / 2, 1); strip(r.L * 0.25, r.L - 0.12, -r.W / 2 + 0.05, -r.W / 2 + 0.25, 12); strip(r.L * 0.25, r.L - 0.12, r.W / 2 - 0.25, r.W / 2 - 0.05, 12);
  for (const v of [-1, 1]) { const p = at(r.L - 0.3, v * (r.W / 2 + 0.35), -0.6), q = [p[0], p[1] + 2.9, p[2]]; L.bar(p, q, 0.045, '#e4002b'); const f = new THREE.PlaneGeometry(0.75, 1.5); L.add(f, { m: T(q[0] + v * 0.4, q[1] - 0.8, q[2], 0, r.yaw, 0), color: r.H > 3 ? '#e4002b' : '#ff7a1a' }); L.add(f, { m: T(q[0] + v * 0.4, q[1] - 0.8, q[2] - 0.01, 0, r.yaw + Math.PI, 0), color: r.H > 3 ? '#e4002b' : '#ff7a1a' }); }
  group.add(shadow(new THREE.Mesh(L.build(), mats.vc)));
}

/** Poręcz stalowa, tęcza albo pień świerka na śnieżnym najeździe. */
function buildRail(terrain, r, W, group, snowMat) {
  const g = new Geo(), n = r.arc ? 26 : 12, at = (u, v, e) => { const [x, z] = W(u, v); return [x, terrain.height(x, z) + rampProfile(r, u, 0) + e, z]; }, u0 = 1.6, R = r.log ? 0.24 : 0.075;
  for (let i = 0; i < n; i++) { const a = lerp(u0, r.L, i / n), b = lerp(u0, r.L, (i + 1) / n); if (r.log) g.bar(at(a, 0, -R), at(b, 0, -R), R * (1 - i * 0.012), i % 2 ? '#4a3524' : '#543c28', { seg: 12 }).bar(at(a, 0, -0.06), at(b, 0, -0.06), 0.13, 0xf1f5fb, { seg: 8 }); else for (const e of [-0.13, 0.13]) g.bar(at(a, e, -R), at(b, e, -R), R, r.arc ? ['#8fd3ff', '#e9edf2'][i % 2] : '#e9b400', { seg: 8 }); }
  for (let i = 0; i <= (r.log ? 2 : 4); i++) { const u = lerp(u0 + 0.6, r.L - 0.4, i / (r.log ? 2 : 4)), t = at(u, 0, -0.14), [x, z] = W(u, 0), y = terrain.height(x, z) - 0.6; if (r.log) { g.bar([t[0] + 0.5, y, t[2]], [t[0] - 0.22, t[1] + 0.08, t[2]], 0.08, '#3d2a1b').bar([t[0] - 0.5, y, t[2]], [t[0] + 0.22, t[1] + 0.08, t[2]], 0.08, '#3d2a1b'); } else g.bar([x, y, z], t, 0.06, '#3a4048'); }
  if (r.log) for (let i = 0; i < 7; i++) { const u = lerp(3, r.L - 1, i / 7), a = at(u, 0, -R), s = i % 2 ? 1 : -1; g.bar(a, [a[0] + s * (0.45 + (i % 3) * 0.12), a[1] - 0.1, a[2] - 0.2], 0.035, '#3d2a1b'); }
  group.add(shadow(new THREE.Mesh(g.build(), r.log ? mats.vc : mats.metal)));
  const P = [], D = [], I = [], vs = [-1.1, -0.5, 0, 0.5, 1.1]; for (let i = 0; i <= 5; i++) vs.forEach((v) => { const u = (i / 5) * 2.0, [x, z] = W(u, v); P.push(x, terrain.height(x, z) + (Math.abs(v) > 1 ? -0.2 : r.H * (r.arc ? 0.3 : 0.98) * smooth(0, 2.4, u)), z); D.push(v, 0, 1, 1); }); for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k; I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('aData', new THREE.Float32BufferAttribute(D, 4)); q.setAttribute('aType', packed(P.length / 3)); q.setIndex(I); q.computeVertexNormals(); const m = new THREE.Mesh(q, snowMat); m.castShadow = m.receiveShadow = true; m.userData.sharedMat = true; group.add(m);
}

// ------------------------------------------------------------------ BRAMY, TABLICE, FLAGI
export const archHalf = (course, d) => Math.min(course.half(d) * 0.95, 17);
export function buildArch(terrain, course, d, text, sub, color, half, solid = true) {
  const x = course.x(d), z = -d, g = new Geo(), grp = new THREE.Group(), w = half ?? archHalf(course, d), yaw = course.yaw(d);
  const lx = (v) => [x + Math.cos(yaw) * v, z - Math.sin(yaw) * v], yL = terrain.height(...lx(-w)), yR = terrain.height(...lx(w)), top = Math.max(yL, yR, terrain.height(x, z)) + (solid ? 6.6 : 5.2);
  for (const [v, y] of [[-w, yL], [w, yR]]) { const [px, pz] = lx(v), H = top + 1.3 - y + 1.5; if (solid) { g.box(0.9, H, 0.9, px, y - 1.5 + H / 2, pz, '#15181f', { ry: yaw }); g.box(1.6, 1, 1.6, px, y + 0.2, pz, color, { ry: yaw }); } else g.cyl(0.09, 0.12, H, px, y - 1.5 + H / 2, pz, '#e9edf2'); }
  g.box(w * 2 + (solid ? 1 : 0), solid ? 0.25 : 0.12, solid ? 0.9 : 0.2, x, top + 1.3, z, solid ? 0xf1f5fb : '#e9edf2', { ry: yaw });
  grp.add(shadow(new THREE.Mesh(g.build(), mats.vc)));
  const H = solid ? 2.8 : 1.3, tw = 2048, th = Math.max(64, Math.round((tw * H) / (w * 2)));
  const tex = textTexture(tw, th, (c) => {
    c.fillStyle = color; c.fillRect(0, 0, tw, th);
    if (solid) { const q = th / 4; for (const ex of [0, tw - q * 6]) for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#15181f' : '#ffffff'; c.fillRect(ex + i * q, j * q, q + 1, q + 1); } }
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `italic 800 ${th * (sub ? 0.6 : 0.78)}px ${FONT}`; c.fillText(text, tw / 2, th * (sub ? 0.38 : 0.54)); if (sub) { c.font = `600 ${th * 0.24}px ${FONT}`; c.fillText(sub, tw / 2, th * 0.82); }
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 });
  for (const s of [0, Math.PI]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, H), mat); p.position.set(x, top, z); p.rotation.y = yaw + s; p.translateZ(solid ? 0.35 : 0.06); p.castShadow = s === 0; grp.add(p); }
  return grp;
}

export function buildTrailSign(terrain, x, z, yaw, def) {
  const y = terrain.height(x, z), g = new Geo(), grp = new THREE.Group();
  for (const s of [-1, 1]) g.box(0.16, 4.4, 0.16, x + Math.cos(yaw) * s * 1.5, y + 1.2, z - Math.sin(yaw) * s * 1.5, '#5b371e');
  g.box(3.7, 0.22, 0.4, x, y + 3.45, z, 0xf1f5fb, { ry: yaw }); g.box(3.6, 1.9, 0.12, x, y + 2.4, z, '#3a2415', { ry: yaw }); grp.add(shadow(new THREE.Mesh(g.build(), mats.vc)));
  const tex = textTexture(512, 270, (c, w, h) => { c.fillStyle = '#f7f9fc'; c.fillRect(0, 0, w, h); c.fillStyle = def.color; c.beginPath(); c.arc(74, h / 2, 48, 0, 7); c.fill(); c.fillStyle = '#15181f'; c.textBaseline = 'middle'; c.font = `700 62px ${FONT}`; c.fillText(def.name, 144, 104, 350); c.font = `500 40px ${FONT}`; c.fillText(`${def.diff} · ${def.len} m`, 144, 168, 350); });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.75), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); p.position.set(x, y + 2.4, z); p.rotation.y = yaw; p.translateZ(0.08); grp.add(p);
  return grp;
}

/** Tyczki wyznaczające brzegi trasy. */
export function buildMarkers(terrain, course, color, path = course, a = 26, b = course.len) {
  const L = []; for (let d = a; d < b; d += 26) for (const s of [-1, 1]) { const x = path.x(d) + s * (path.half(d) + 1.4), z = -d; if (course.routes.length > 1 && course.closest(x, d) !== path && course.closest(x, d) !== course && path !== course.main) continue; const c = course.closest(x, d); if (Math.abs(x - c.x(d)) < c.half(d) + 0.6) continue; L.push(T(x, terrain.height(x, z), z, 0, path.yaw(d), s * -0.05)); }
  return poles(L, color);
}
/** Tyczki w podanych miejscach. */
export function poles(L, color) {
  const g = new Geo(); g.cyl(0.035, 0.035, 2.4, 0, 0.9, 0, '#ff7a1a', { seg: 6 }); g.cyl(0.24, 0.24, 0.04, 0, 1.95, 0, color, { seg: 18, rx: Math.PI / 2 }); g.cyl(0.29, 0.29, 0.03, 0, 1.95, 0, '#ffffff', { seg: 18, rx: Math.PI / 2 });
  const m = new THREE.InstancedMesh(g.build(), mats.vc, L.length); L.forEach((q, i) => m.setMatrixAt(i, q)); m.userData.sharedMat = true; m.computeBoundingSphere(); return m;
}

/** Słupki pod tablicę. */
export function buildPosts(x, y, z, yaw, half) { const g = new Geo(); for (const s of [-1, 1]) g.cyl(0.07, 0.08, 4, x + Math.cos(yaw) * s * half, y + 0.9, z - Math.sin(yaw) * s * half, '#5b371e'); return shadow(new THREE.Mesh(g.build(), mats.vc)); }
/** Drewniany krzyż na szczycie, podparty stosem kamieni. */
export function buildCross(x, y, z, yaw) { const g = new Geo(); g.box(0.2, 4.6, 0.2, x, y + 2.1, z, '#6b4426', { ry: yaw }).box(1.9, 0.18, 0.18, x, y + 3.5, z, '#6b4426', { ry: yaw }); const r = rng(Math.round(x)); for (let i = 0; i < 9; i++) { const a = r() * 6.28, q = r.range(0.2, 0.9); g.add(new THREE.IcosahedronGeometry(r.range(0.25, 0.45), 0), { m: T(x + Math.cos(a) * q, y + 0.1 + (0.9 - q) * 0.5, z + Math.sin(a) * q, a, a, 0), color: i % 2 ? '#6e6a68' : '#8a8684', snow: 0.75 }); } const m = new THREE.Mesh(g.build(), mats.vc); return shadow(m); }

/** Łopoczące flagi. */
export function buildFlags(list) {
  const g = new THREE.PlaneGeometry(2.1, 1.25, 14, 4); g.translate(1.05, 0, 0);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  mat.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.uniforms.uWind = shared.uWind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;').replace('#include <begin_vertex>', `vec3 transformed = position; float fp = instanceMatrix[3].x + instanceMatrix[3].z; float fk = position.x * (0.12 + uWind * 0.2); transformed.z += sin(position.x * 3.4 - uTime * (5.0 + uWind * 7.0) + fp) * fk; transformed.y -= position.x * position.x * 0.12 * (1.0 - uWind);`); };
  const F = new THREE.InstancedMesh(g, mat, list.length), pg = new Geo().cyl(0.05, 0.07, 7.6, 0, 2.9, 0, '#dfe5ec').add(new THREE.SphereGeometry(0.11, 8, 6), { m: T(0, 6.75, 0), color: '#f4b400' }).build(), P = new THREE.InstancedMesh(pg, mats.metal, list.length);
  list.forEach((f, i) => { P.setMatrixAt(i, T(f.x, f.y, f.z)); F.setMatrixAt(i, T(f.x, f.y + 6, f.z, 0, f.rot || 0, 0)); F.setColorAt(i, col(f.color)); });
  P.castShadow = F.castShadow = true; P.userData.sharedMat = true; F.computeBoundingSphere(); P.computeBoundingSphere();
  const grp = new THREE.Group(); grp.add(F, P); return grp;
}

export function buildLamps(terrain, course, list) {
  const g = new Geo().cyl(0.09, 0.15, 10, 0, 4, 0, '#56606d', { seg: 7 }).bar([0, 8.8, 0], [0, 9.3, -2.2], 0.07, '#56606d').box(1.1, 0.35, 0.7, 0, 9.3, -2.3, '#30363f', { rx: 0.35 }).box(1.1, 0.12, 0.75, 0, 9.55, -2.25, 0xf1f5fb, { rx: 0.35 }).build();
  const h = new THREE.BoxGeometry(0.95, 0.1, 0.55), A = new THREE.InstancedMesh(g, mats.metal, list.length), B = new THREE.InstancedMesh(h, mats.lamp, list.length);
  list.forEach((l, i) => { const m = T(l.x, l.y, l.z, 0, l.rot, 0); A.setMatrixAt(i, m); B.setMatrixAt(i, m.clone().multiply(T(0, 9.1, -2.36, 0.35))); });
  A.castShadow = true; const grp = new THREE.Group(); for (const m of [A, B]) { m.userData.sharedMat = true; m.computeBoundingSphere(); grp.add(m); } return grp;
}

/** Siatka stoi `NET.out` metrów za brzegiem trasy; `NET.hit`: gdzie (x, y, z) i jak głęboko (m) ktoś ją właśnie wypycha. */
export const NET = { out: 2.2, top: 1.7, hit: { value: new THREE.Vector4(0, 0, 0, 0) } };
/** Siatka ochronna wzdłuż brzegu; ugina się tam, gdzie wpadło ciało. */
export function buildNet(terrain, course, d0, d1, side, color = '#e4002b') {
  const P = [], U = [], I = [], O = [], ny = 4, step = 0.8, row = ny + 1; let k = 0;
  for (let d = d0; d <= d1 + 0.01; d += step, k++) { const x = course.x(d) + side * (course.half(d) + NET.out), y = terrain.height(x, -d), tx = course.dx(d), l = Math.hypot(1, tx); for (let j = 0; j <= ny; j++) { const v = j / ny; P.push(x, y - 0.1 + (NET.top + 0.1) * v, -d); U.push(d / 1.4, v * 1.25); O.push(side / l, v, (side * tx) / l); if (k && j < ny) { const a = (k - 1) * row + j, b = k * row + j; I.push(a, a + 1, b, a + 1, b + 1, b); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('aOut', new THREE.Float32BufferAttribute(O, 3)); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const tex = textTexture(128, 128, (c, w) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, w); c.strokeStyle = '#fff'; c.lineWidth = 6; for (let i = -w; i <= w * 2; i += 21.333) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + w, w); c.moveTo(i, 0); c.lineTo(i - w, w); c.stroke(); } c.fillStyle = '#fff'; c.fillRect(0, 0, w, 11); });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ color, alphaMap: tex, transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9 }); m.customProgramCacheKey = () => 'net';
  m.onBeforeCompile = (s) => { s.uniforms.uHit = NET.hit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uHit; attribute vec3 aOut;').replace('#include <begin_vertex>', 'vec3 transformed = position; { vec3 hd = position - uHit.xyz; float hq = dot(hd.xz, hd.xz) * 0.55 + hd.y * hd.y * 0.35; transformed.xz += aOut.xz * uHit.w * exp(-hq) * smoothstep(0.0, 0.25, aOut.y); }'); };
  return new THREE.Mesh(g, m);
}

/** Kibice przy mecie; kołyszą się i podskakują w shaderze. */
export function buildCrowd(terrain, spots, seed) {
  const M = resortMats(), g = new THREE.Group(), r = rng(seed), C = ['#e4002b', '#1769d2', '#f4b400', '#2f8f5b', '#ff7a1a', '#7a4fd0', '#e9edf2', '#3cd3c5', '#22262f'];
  for (const [name, keep, k] of [['person_cheer', (i) => i % 2 === 0, 1], ['person_stand', (i) => i % 2 === 1, 0.35]]) {
    const L = spots.filter((_, i) => keep(i)); if (!L.length) continue; const mm = L.map((p) => T(p.x, terrain.height(p.x, p.z) - 0.04, p.z, 0, p.rot + Math.PI + r.range(-0.4, 0.4), 0, r.range(0.92, 1.04))), cc = L.map(() => col(r.pick(C)));
    for (const p of model(name)) { const mat = M[p.material].clone(); mat.onBeforeCompile = (s) => { M[p.material].onBeforeCompile(s); s.uniforms.uTime = shared.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `vec3 transformed = position; float cp = instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.1; transformed.y += max(0.0, sin(uTime * (4.0 + fract(cp) * 3.0) + cp)) * 0.12 * ${k.toFixed(2)}; transformed.x += sin(uTime * 2.4 + cp) * 0.05 * position.y * position.y * 0.5;`); }; mat.customProgramCacheKey = () => `cr${name}`; const m = new THREE.InstancedMesh(p.geometry, mat, L.length); mm.forEach((q, i) => { m.setMatrixAt(i, q); if (p.material === 'carpaint') m.setColorAt(i, cc[i]); }); m.castShadow = true; m.userData.shared = true; m.computeBoundingSphere(); g.add(m); }
  }
  return g;
}

// ------------------------------------------------------------------ BRAMKI SLALOMU
export class Gates {
  constructor(terrain, course, seed) {
    const r = rng(seed + 99), L = []; let side = r.sign(), d = 75, i = 0;
    const steep = (q) => clamp((Math.atan((course.y(q - 30) - course.y(q + 60)) / 90) * 57.3 - 13) / 11, 0, 2.2); // im stromiej, tym szybciej: bramki rzadziej i bliżej środka
    while (d < course.len - 45) { const w = course.half(d), k = steep(d), amp = Math.min(w - 4.5, lerp(4.6, 6.8, r()) * Math.max(0.34, 1 - k * 0.45)); L.push({ d, o: side * amp * (i % 7 === 6 ? 0.15 : 1), half: 2.9 + k * 0.45, red: i % 2 === 0, state: 0 }); side = -side; d += lerp(43, 51, r()) + k * 30 + Math.max(0, k - 0.7) * 26; i++; }
    this.list = L; this.group = new THREE.Group();
    const pole = new Geo().cyl(0.045, 0.045, 2.3, 0, 1.05, 0, 0xffffff, { seg: 8 }).cyl(0.06, 0.06, 0.25, 0, 0.1, 0, 0x22262f, { seg: 8 }).build();
    const n = L.length * 2, mk = () => { const q = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }); q.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.55;'); }; return q; };
    this.poles = new THREE.InstancedMesh(pole, mk(), n);
    const flag = new Geo().box(0.85, 0.75, 0.03, 0, 1.55, 0, 0xffffff).build(); this.flags = new THREE.InstancedMesh(flag, mk(), n);
    this.bend = new Float32Array(n); this.vel = new Float32Array(n); this.pos = [];
    L.forEach((g, k) => {
      const q = course.at ? course.at(g.d, g.o) : { x: course.x(g.d) + g.o, z: -g.d }; g.yaw = course.yaw(g.d); g.x = q.x; g.z = q.z; const c = Math.cos(g.yaw), s = Math.sin(g.yaw);
      for (const e of [0, 1]) { const v = (e ? 1 : -1) * g.half, x = g.x + c * v, z = g.z - s * v, id = k * 2 + e; this.pos.push({ x, y: terrain.height(x, z), z, yaw: g.yaw, v: e ? 1 : -1 }); const C = col(g.red ? '#e4002b' : '#1769d2'); this.poles.setColorAt(id, C); this.flags.setColorAt(id, C); this.place(id); }
    });
    for (const m of [this.poles, this.flags]) { m.castShadow = true; m.frustumCulled = false; this.group.add(m); }
    // strzałka nad kolejną bramką
    const a = new Geo().add(new THREE.ConeGeometry(0.5, 0.9, 4), { m: T(0, 0, 0, Math.PI), color: 0xffffff }).build();
    this.arrow = new THREE.Mesh(a, new THREE.MeshBasicMaterial({ color: 0xffd23f })); this.group.add(this.arrow); this.next = 0;
  }
  place(i) { const p = this.pos[i], m = T(p.x, p.y, p.z, -this.bend[i], p.yaw, 0); this.poles.setMatrixAt(i, m); this.flags.setMatrixAt(i, m); }
  reset() { this.next = 0; this.list.forEach((g) => (g.state = 0)); this.bend.fill(0); this.vel.fill(0); for (let i = 0; i < this.pos.length; i++) this.place(i); this.poles.instanceMatrix.needsUpdate = this.flags.instanceMatrix.needsUpdate = true; }
  hit(i, v) { this.vel[i] = Math.min(14, 3 + v * 0.45); }
  update(dt, t, terrain) {
    let dirty = false;
    for (let i = 0; i < this.bend.length; i++) if (this.vel[i] || Math.abs(this.bend[i]) > 0.002) { this.vel[i] += (-60 * this.bend[i] - 5 * this.vel[i]) * dt; this.bend[i] = clamp(this.bend[i] + this.vel[i] * dt, -1.4, 1.45); if (Math.abs(this.bend[i]) < 0.003 && Math.abs(this.vel[i]) < 0.03) this.bend[i] = this.vel[i] = 0; this.place(i); dirty = true; }
    if (dirty) this.poles.instanceMatrix.needsUpdate = this.flags.instanceMatrix.needsUpdate = true;
    const g = this.list[this.next]; this.arrow.visible = !!g; if (g) this.arrow.position.set(g.x, terrain.height(g.x, g.z) + 3.4 + Math.sin(t * 5) * 0.25, g.z), this.arrow.rotation.y = t * 2;
  }
}

// ------------------------------------------------------------------ SEKRETNE TRASY
/** Kopczyk z kamieni i skrzyżowane stare narty z czerwoną wstążką: wejście na sekretną trasę. */
export function buildCairn(x, y, z, yaw) {
  const g = new Geo(), r = rng(Math.round(x * 3 + z)); let h = -0.15; for (let i = 0; i < 7; i++) { const s = 0.62 - i * 0.075, a = r() * 6.28; g.add(new THREE.DodecahedronGeometry(s, 0), { m: T(x + Math.cos(a) * 0.06 * i, y + h + s * 0.42, z + Math.sin(a) * 0.06 * i, r() * 0.3, a, r() * 0.3, 1, 0.55, 0.92), color: i % 2 ? '#6f7076' : '#87888c', snow: i > 4 ? 0.6 : 2 }); h += s * 0.66; }
  const c = Math.cos(yaw), s = Math.sin(yaw), G = new Geo(); for (const k of [-1, 1]) { const m = T(x + c * k * 0.34, y + 0.85, z - s * k * 0.34, 0, yaw, 0).multiply(T(0, 0, -0.62, -0.12, 0, k * 0.34)); G.add(new THREE.BoxGeometry(0.085, 2.3, 0.022), { m, color: k > 0 ? '#8d5a2b' : '#7a4a22' }); G.add(new THREE.BoxGeometry(0.1, 0.2, 0.06), { m: m.clone().multiply(T(0, -0.1, 0.03)), color: '#2b2622' }); }
  G.add(new THREE.BoxGeometry(0.62, 0.11, 0.05), { m: T(x - s * 0.66, y + 1.28, z - c * 0.66, 0, yaw, 0.1), color: '#e4002b' }); G.add(new THREE.BoxGeometry(0.1, 0.62, 0.03), { m: T(x - s * 0.7 + c * 0.16, y + 0.98, z - c * 0.7 - s * 0.16, 0, yaw, 0.16), color: '#c40024' });
  const o = new THREE.Group(); o.add(shadow(new THREE.Mesh(g.build(), mats.vc)), shadow(new THREE.Mesh(G.build(), mats.vc))); return o;
}
/** Małe ognisko: krąg kamieni, polana i żar. Dym dokłada świat, tak jak z kominów. */
export function buildCampfire(x, y, z) {
  const g = new Geo(); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; g.add(new THREE.DodecahedronGeometry(0.17, 0), { m: T(x + Math.cos(a) * 0.55, y + 0.06, z + Math.sin(a) * 0.55, a, a * 2, 0), color: '#6b6c72' }); } for (let i = 0; i < 4; i++) g.add(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 7), { m: T(x, y + 0.16, z, 1.25, i * 0.79, 0), color: '#4a2f1b' });
  const o = new THREE.Group(), e = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 7), new THREE.MeshBasicMaterial({ color: 0xff8a2e })); e.position.set(x, y + 0.34, z); o.add(shadow(new THREE.Mesh(g.build(), mats.vc)), e); return o;
}
/** Okuta skrzynia z wiekiem na zawiasach; `open()` podnosi wieko i odsłania kryształy. */
export function buildChest(x, y, z, yaw) {
  const o = new THREE.Group(), lid = new THREE.Group(), b = new Geo(), l = new Geo(), W = '#7a4a22', D = '#5d3616', M = '#d9a53a'; o.position.set(x, y, z); o.rotation.y = yaw;
  b.box(1.3, 0.62, 0.1, 0, 0.31, 0.37, W).box(1.3, 0.62, 0.1, 0, 0.31, -0.37, D).box(0.1, 0.62, 0.74, -0.6, 0.31, 0, W).box(0.1, 0.62, 0.74, 0.6, 0.31, 0, W).box(1.2, 0.08, 0.7, 0, 0.05, 0, D); for (const k of [-0.42, 0.42]) b.box(0.1, 0.64, 0.86, k, 0.31, 0, M); b.box(0.2, 0.22, 0.06, 0, 0.5, 0.44, M);
  l.add(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 16, 1, false, 0, Math.PI), { m: T(0, 0, 0.42, 0, 0, Math.PI / 2).multiply(T(0, 0, 0, 0, Math.PI, 0)), color: W }); for (const k of [-0.42, 0.42]) l.add(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 16, 1, false, 0, Math.PI), { m: T(k, 0, 0.42, 0, 0, Math.PI / 2).multiply(T(0, 0, 0, 0, Math.PI, 0)), color: M });
  lid.position.set(0, 0.62, -0.42); lid.add(shadow(new THREE.Mesh(l.build(), mats.vc))); const gem = new Geo(); for (let i = 0; i < 9; i++) gem.add(new THREE.OctahedronGeometry(0.15), { m: T(-0.42 + (i % 5) * 0.21, 0.44 + (i % 2) * 0.1, i < 5 ? -0.12 : 0.14, i, i * 2, 0), color: 0xffffff }); const c = new THREE.Mesh(gem.build(), new THREE.MeshStandardMaterial({ color: 0x35c8ff, emissive: 0x1590e0, emissiveIntensity: 1.1, roughness: 0.1 }));
  o.add(shadow(new THREE.Mesh(b.build(), mats.vc)), lid, c); let on = false; o.open = () => { if (on) return; on = true; const t0 = performance.now(), f = () => { const k = Math.min(1, (performance.now() - t0) / 700); lid.rotation.x = -1.9 * k * (2 - k); lid.updateMatrix(); lid.updateMatrixWorld(true); if (k < 1 && o.parent) requestAnimationFrame(f); }; f(); }; return o;
}

// ------------------------------------------------------------------ KRYSZTAŁY
export class Crystals {
  constructor(terrain, list, groundAt) {
    const g = new Geo().add(new THREE.OctahedronGeometry(0.42), { m: T(0, 0, 0, 0, 0, 0, 0.75, 1.25, 0.75), color: 0xffffff }).build();
    const mat = new THREE.MeshStandardMaterial({ color: 0x35c8ff, emissive: 0x1590e0, emissiveIntensity: 0.9, roughness: 0.08, metalness: 0.1 });
    mat.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; mat3 spin(float a){ float c = cos(a), s = sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }').replace('#include <beginnormal_vertex>', 'float cph = uTime * 2.2 + instanceMatrix[3].z * 0.3; vec3 objectNormal = spin(cph) * normal;').replace('#include <begin_vertex>', 'vec3 transformed = spin(cph) * position; transformed.y += sin(cph) * 0.14;'); };
    this.list = list.map((c) => ({ ...c, y: groundAt(c.x, c.z) + (c.up || 1.0), got: false }));
    this.mesh = new THREE.InstancedMesh(g, mat, Math.max(1, list.length)); this.mesh.castShadow = false; this.reset();
  }
  reset() { this.list.forEach((c, i) => { c.got = false; this.mesh.setMatrixAt(i, T(c.x, c.y, c.z)); }); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.computeBoundingSphere(); }
  /** Zbiera kryształy w zasięgu; zwraca ich pozycje. */
  collect(p) {
    const out = [];
    for (let i = 0; i < this.list.length; i++) { const c = this.list[i]; if (c.got || Math.abs(c.z - p.z) > 2.4) continue; const dx = c.x - p.x, dy = c.y - p.y - 0.9, dz = c.z - p.z; if (dx * dx + dy * dy * 0.6 + dz * dz < 4.4) { c.got = true; this.mesh.setMatrixAt(i, T(0, -9999, 0)); out.push(c); } }
    if (out.length) this.mesh.instanceMatrix.needsUpdate = true;
    return out;
  }
}

// ------------------------------------------------------------------ KURORT
/** Odśnieżona droga i parking: ubity śnieg z prześwitami asfaltu. */
export function buildRoad(terrain, pts, width) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, d]) => new THREE.Vector3(x, 0, -d))), n = Math.round(c.getLength() / 2), P = [], U = [], I = [], m = 7, tg = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); c.getTangentAt(i / n, tg); for (let k = 0; k < m; k++) { const v = (k / (m - 1) - 0.5) * width, x = q.x - tg.z * v, z = q.z + tg.x * v; P.push(x, terrain.height(x, z) + (k === 0 || k === m - 1 ? 0.0 : 0.05), z); U.push(k / (m - 1), (i * 2) / 8); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k; I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
  return ground(P, U, I);
}
export function buildLot(terrain, x0, x1, d0, d1) {
  const P = [], U = [], I = [], a = Math.ceil((x1 - x0) / 2.5), b = Math.ceil((d1 - d0) / 2.5); for (let i = 0; i <= b; i++) for (let k = 0; k <= a; k++) { const x = lerp(x0, x1, k / a), d = lerp(d0, d1, i / b); P.push(x, terrain.height(x, -d) + 0.05, -d); U.push(0.5, d / 8); }
  for (let i = 0; i < b; i++) for (let k = 0; k < a; k++) { const q = i * (a + 1) + k; I.push(q, q + 1, q + a + 1, q + 1, q + a + 2, q + a + 1); } return ground(P, U, I, [x0, x1, -d1, -d0]);
}
function ground(P, U, I, box) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(8) < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } g.computeVertexNormals(); }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.defines = { USE_UV: '' };
  m.onBeforeCompile = (s) => { s.uniforms.uSnowT = { value: assets.tex.snow }; s.uniforms.uBox = { value: new THREE.Vector4(...(box || [-1e5, 1e5, -1e5, 1e5])) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSnowT; uniform vec4 uBox; varying vec3 vRP;').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 a = texture2D(uSnowT, vRP.xz * 0.31).rgb, b = texture2D(uSnowT, vRP.zx * 0.047).rgb; float ru = ${box ? '0.5 + 0.5 * sin(vRP.x * 2.05)' : 'smoothstep(0.10, 0.0, abs(abs(vUv.x - 0.5) - 0.19))'};
      float bare = smoothstep(0.62, 0.95, ru * 0.42 + b.b * 0.55 + (a.b - 0.5) * 0.35); vec3 ice = vec3(0.70, 0.73, 0.78) * (0.8 + 0.35 * a.b); diffuseColor.rgb = mix(ice, vec3(0.075, 0.078, 0.085) * (0.7 + 0.6 * a.b), bare * 0.82);
      float ed = ${box ? 'min(min(vRP.x - uBox.x, uBox.y - vRP.x), min(vRP.z - uBox.z, uBox.w - vRP.z)) / 2.2' : 'min(vUv.x, 1.0 - vUv.x) * 7.0'}; diffuseColor.a = smoothstep(0.0, 1.0, ed + (a.b - 0.5) * 0.9) * 0.96;`); };
  m.customProgramCacheKey = () => (box ? 'lot' : 'road'); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 0; return o;
}
/** Pasma delikatnej mgły wiszące między szczytami. */
export function buildMist(course, dem) {
  const tex = textTexture(256, 128, (c) => { const r = rng(9); for (let i = 0; i < 70; i++) { const x = 128 + (r() + r() - 1) * 105, y = 64 + (r() + r() - 1) * 34, R = 10 + r() * 26, q = c.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 256, 128); } });
  const g = new THREE.Group(), r = rng(course.def.seed + 5), mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.5, fog: false }); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + r.range(-0.15, 0.15), R = r.range(1500, 4200), x = Math.sin(a) * R, d = course.len * 0.5 + Math.cos(a) * R, w = r.range(900, 2200), s = new THREE.Sprite(mat); s.position.set(x, Math.max(dem(x, d), course.y(course.len)) + r.range(60, 220), -d); s.scale.set(w, w * r.range(0.14, 0.24), 1); s.userData.v = r.range(2, 6); g.add(s); }
  g.userData.mat = mat; return g;
}
/** Świecący krąg i tablica w miejscu wsiadania na wyciąg. */
export function buildBoarding(terrain, lift) {
  const { x, z } = lift.boardAt, g = new THREE.Group(), y = terrain.height(x, z), mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: shared.uTime }, vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vU; uniform float uTime; void main(){ float r = length(vU), a = smoothstep(0.07, 0.0, abs(r - 0.9)) * 0.9 + smoothstep(0.12, 0.0, abs(r - fract(uTime * 0.45) * 0.9)) * 0.45 * (1.0 - r) + 0.10 * step(r, 0.9); gl_FragColor = vec4(0.35, 0.78, 1.0, a); }' });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.22, z + 2); m.renderOrder = 4; g.add(m); const s = buildSign('SESSELLIFT', 3.6, 0.8, 'wjedź w krąg, aby wsiąść'); s.position.set(x + 5.4, y + 2.6, z + 3); s.rotation.y = -0.25; g.add(s); const p = shadow(new THREE.Mesh(new Geo().cyl(0.07, 0.07, 3.4, -1.5, 0, -0.07, '#5b371e').cyl(0.07, 0.07, 3.4, 1.5, 0, -0.07, '#5b371e').build(), mats.vc)); p.position.copy(s.position); p.position.y -= 1; p.rotation.y = -0.25; g.add(p); return g;
}
