// Budynki, wyciąg krzesełkowy, skocznie, bramy, bramki, lampy, flagi, tablice, kibice.
import * as THREE from 'three';
import { Geo, T, col, rng, textTexture, lerp, smooth, clamp } from './util.js';
import { shared } from './terrain.js';

const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const mats = {
  vc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 }),
  glow: new THREE.MeshStandardMaterial({ color: 0x2b2a28, emissive: 0xffb45e, emissiveIntensity: 0, roughness: 0.4 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xe8eef5, emissive: 0xffe2b0, emissiveIntensity: 0, roughness: 0.4 }),
  cable: new THREE.LineBasicMaterial({ color: 0x1d222b }),
};
/** Okna i lampy zapalają się po zmroku. */
export function setNight(n) { mats.glow.emissiveIntensity = n * 2.6; mats.lamp.emissiveIntensity = n * 7; }

const shadow = (m) => { m.castShadow = true; m.receiveShadow = true; m.userData.sharedMat = true; return m; };

// ------------------------------------------------------------------ SCHRONISKO
export function buildHut(seed, name) {
  const r = rng(seed), g = new Geo(), glow = new Geo(), W = r.range(9, 13), D = r.range(7, 9), H = r.range(3, 3.8), base = 1.3;
  const wood = ['#6a4124', '#7b4d2c', '#5b371e', '#855634'], dark = '#3a2415';
  // kamienna podmurówka zagłębiona w stoku
  g.box(W + 0.5, base + 4, D + 0.5, 0, base / 2 - 2, 0, (x, y, z) => col('#6d6a68').multiplyScalar(0.8 + 0.35 * Math.abs(Math.sin(x * 3.1 + y * 5 + z * 2.3))));
  const n = 11, lh = H / n;
  for (let i = 0; i < n; i++) {
    const y = base + lh * (i + 0.5), c = r.pick(wood), R = lh * 0.56;
    for (const s of [-1, 1]) { g.cyl(R, R, W + 0.7, 0, y, (s * D) / 2, c, { rz: Math.PI / 2, seg: 7 }); g.cyl(R, R, D + 0.7, (s * W) / 2, y + lh * 0.25, 0, r.pick(wood), { rx: Math.PI / 2, seg: 7 }); }
  }
  // dach: deski + gruba warstwa śniegu
  const pitch = 0.72, rl = (D / 2 + 1.5) / Math.cos(pitch), ry = base + H, top = ry + (D / 2 + 0.1) * Math.tan(pitch);
  for (const s of [-1, 1]) {
    const cy = top - (rl / 2) * Math.sin(pitch), cz = s * (rl / 2) * Math.cos(pitch);
    g.box(W + 2.2, 0.2, rl, 0, cy, cz, dark, { rx: s * pitch });
    const sg = new THREE.BoxGeometry(W + 2.3, 0.62, rl + 0.25, 14, 1, 8), p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0) p.setY(i, p.getY(i) + 0.14 * Math.sin(p.getX(i) * 1.1 + seed) * Math.cos(p.getZ(i) * 0.9) - (Math.abs(p.getX(i)) > W / 2 + 1 || Math.abs(p.getZ(i)) > rl / 2 ? 0.22 : 0)); }
    sg.computeVertexNormals(); g.add(sg, { m: T(0, cy + 0.42 * Math.cos(pitch), cz + s * 0.42 * Math.sin(pitch), s * pitch), color: 0xf1f5fb });
    // szczyt ściany
    const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, (D / 2) * Math.tan(pitch))]);
    g.add(new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false }), { m: T(s * (W / 2 - (s > 0 ? 0.1 : -0.1)), ry, 0, 0, Math.PI / 2, 0), color: '#6a4124' });
    for (let i = 0; i < 16; i++) { const L = r.range(0.2, 0.8), ex = r.range(-W / 2 - 0.9, W / 2 + 0.9); g.add(new THREE.ConeGeometry(0.05, L, 5), { m: T(ex, top - rl * Math.sin(pitch) - L / 2 + 0.05, s * rl * Math.cos(pitch), Math.PI), color: 0xd4e6f7 }); }
  }
  g.box(1.1, 2.6, 1.1, W * 0.26, top + 0.1, D * 0.12, '#75706c'); g.box(1.4, 0.35, 1.4, W * 0.26, top + 1.5, D * 0.12, 0xf1f5fb);
  // okna, drzwi, taras od strony stoku
  const win = (x, y, z, ry_) => { const m = (a, b, c, o, C) => (C ? glow : g).add(new THREE.BoxGeometry(a, b, c), { m: T(x, y, z, 0, ry_, 0).multiply(T(...o)), color: C || '#e7dccb' }); m(1.5, 1.3, 0.1, [0, 0, 0.22]); m(1.24, 1.04, 0.1, [0, 0, 0.26], '#ffffff'); m(0.07, 1.1, 0.12, [0, 0, 0.28]); m(1.3, 0.07, 0.12, [0, 0, 0.28]); for (const s of [-1, 1]) m(0.5, 1.4, 0.08, [s * 1.05, 0, 0.24], null); };
  for (const x of [-0.34, 0.34]) { win(x * W, base + H * 0.52, D / 2, 0); win(x * W, base + H * 0.52, -D / 2, Math.PI); }
  for (const s of [-1, 1]) win((s * W) / 2, base + H * 0.52, 0, (s * Math.PI) / 2);
  g.box(1.3, 2.2, 0.2, 0, base + 1.1, D / 2 + 0.24, '#8f2f22');
  g.box(W + 1, 0.2, 3.4, 0, base - 0.1, D / 2 + 1.8, '#8a6442');
  for (let i = 0; i <= 8; i++) { const x = lerp(-W / 2 - 0.4, W / 2 + 0.4, i / 8); if (Math.abs(x) > 0.9) g.box(0.12, 1.1, 0.12, x, base + 0.5, D / 2 + 3.4, dark); g.box(0.2, 4, 0.2, x, base - 2.1, D / 2 + 3.3, dark); }
  for (const s of [-1, 1]) { g.box(W / 2 - 0.4, 0.12, 0.16, s * (W / 4 + 0.65), base + 1.05, D / 2 + 3.4, dark); }
  const grp = new THREE.Group(); grp.add(shadow(new THREE.Mesh(g.build(), mats.vc))); const gm = new THREE.Mesh(glow.build(), mats.glow); gm.userData.sharedMat = true; grp.add(gm);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.95), new THREE.MeshStandardMaterial({ roughness: 0.8, map: textTexture(512, 110, (c, w, h) => { c.fillStyle = '#3a2415'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d8b98a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#f6ead6'; c.font = `700 62px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, w / 2, h / 2 + 4, w - 40); }) }));
  sign.position.set(0, base + H + 0.55, D / 2 + 0.4); grp.add(sign);
  grp.userData = { chimney: new THREE.Vector3(W * 0.26, top + 1.9, D * 0.12), R: Math.max(W, D) * 0.55 };
  return grp;
}

// ------------------------------------------------------------------ WYCIĄG
export class Lift {
  constructor(terrain, course, side) {
    this.group = new THREE.Group(); this.obst = [];
    const g = new Geo(), pts = [], a = -34, b = course.len + 78, n = Math.round((b - a) / 105), S = side;
    // prosta linia omijająca trasę: największe wychylenie toru + zapas
    let ext = 0; for (let d = a; d < b; d += 10) ext = Math.max(ext, S * course.x(d) + course.half(d) + 17); this.lx = S * ext;
    for (let i = 0; i <= n; i++) {
      const d = lerp(a, b, i / n), x = this.lx, z = -d, y = terrain.height(x, z), H = i === 0 || i === n ? 5.5 : 11.5;
      pts.push(new THREE.Vector3(x, y + H, z));
      if (i > 0 && i < n) {
        g.cyl(0.28, 0.42, H + 3, x, y + H / 2 - 1.5, z, '#8b949f', { seg: 10 }); g.box(5.6, 0.35, 0.4, x, y + H + 0.1, z, '#8b949f'); g.box(5.6, 0.12, 0.5, x, y + H + 0.33, z, 0xf1f5fb);
        for (const s of [-1, 1]) { g.box(0.35, 0.5, 2.4, x + s * 2.4, y + H + 0.05, z, '#30363f'); }
        g.box(0.9, 1.1, 0.06, x, y + 3.2, z + 0.42, '#f4b400'); this.obst.push({ x, z, r: 0.6, top: y + H });
      }
    }
    for (const i of [0, n]) {
      const p = pts[i], y = p.y - 5.5;
      g.box(9, 0.5, 13, p.x, y + 7.2, p.z, '#c3262e'); g.box(9.3, 0.5, 13.3, p.x, y + 7.65, p.z, 0xf1f5fb); g.box(9, 1.1, 0.2, p.x, y + 6.6, p.z + 6.5, '#f5f7fa'); g.box(9, 1.1, 0.2, p.x, y + 6.6, p.z - 6.5, '#f5f7fa');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(0.4, 9.5, 0.4, p.x + sx * 4, y + 2.4, p.z + sz * 5.6, '#4a525e');
      g.cyl(2.45, 2.45, 0.4, p.x, y + 5.3, p.z, '#f4b400', { seg: 28 }); g.cyl(0.4, 0.5, 9, p.x, y + 2, p.z, '#4a525e');
      g.box(3, 3.4, 3.4, p.x + S * 7, y + 1.2, p.z, '#5f7389'); g.box(3.5, 0.4, 3.9, p.x + S * 7, y + 3.1, p.z, 0xf1f5fb); g.box(0.05, 1.1, 2.2, p.x + S * 5.45, y + 1.9, p.z, '#1a2634');
      this.obst.push({ x: p.x, z: p.z, r: 4.6, top: y + 8 });
    }
    this.group.add(shadow(new THREE.Mesh(g.build(), mats.metal)));
    // liny z lekkim zwisem
    const path = []; for (let i = 0; i < n; i++) for (let k = 0; k < 12; k++) { const t = k / 12, p = pts[i].clone().lerp(pts[i + 1], t); p.y -= Math.sin(t * Math.PI) * 2.4; path.push(p); } path.push(pts[n].clone());
    this.path = path;
    for (const s of [-1, 1]) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.map((p) => p.clone().setX(p.x + s * 2.4))), mats.cable); l.userData.sharedMat = true; this.group.add(l); }
    // krzesełka
    const c = new Geo();
    c.bar([0, 0, 0], [0.5, -0.9, 0], 0.035, '#30363f').bar([0.5, -0.9, 0], [0.5, -2.1, 0], 0.035, '#30363f').bar([0.5, -2.1, 0], [0, -2.5, 0], 0.035, '#30363f');
    c.box(2.1, 0.08, 0.55, 0, -3.1, -0.15, '#22262f').box(2.1, 0.7, 0.07, 0, -2.75, 0.16, '#c3262e', { rx: 0.15 }).bar([-1, -2.5, 0.1], [1, -2.5, 0.1], 0.03, '#30363f').bar([-1, -2.85, -0.5], [1, -2.85, -0.5], 0.03, '#8b949f');
    const people = new Geo(), r = rng(4);
    for (const x of [-0.6, 0.1, 0.65]) { const j = r.pick(['#1769d2', '#f4b400', '#2f8f5b', '#e4002b', '#7a4fd0']); people.add(new THREE.CapsuleGeometry(0.17, 0.38, 3, 8), { m: T(x, -2.72, -0.05), color: j }).add(new THREE.SphereGeometry(0.13, 8, 6), { m: T(x, -2.32, -0.06), color: '#22262f' }); for (const q of [-0.09, 0.09]) people.bar([x + q, -3, -0.1], [x + q, -3, -0.5], 0.075, '#262c38').bar([x + q, -3, -0.5], [x + q, -3.45, -0.55], 0.065, '#262c38'); people.box(0.09, 0.03, 1.6, x - 0.08, -3.5, -0.6, j).box(0.09, 0.03, 1.6, x + 0.08, -3.5, -0.6, j); }
    this.count = Math.max(16, Math.round((path.length * 9) / 26) * 2);
    this.chairs = new THREE.InstancedMesh(c.build(), mats.metal, this.count); this.people = new THREE.InstancedMesh(people.build(), mats.vc, this.count);
    for (const m of [this.chairs, this.people]) { m.frustumCulled = false; m.userData.sharedMat = true; m.castShadow = true; this.group.add(m); }
    this.phase = 0;
  }
  update(dt) {
    this.phase += (dt * 4.2) / 9; const L = this.path.length - 1, m = _m, half = this.count / 2;
    for (let i = 0; i < this.count; i++) {
      const up = i < half, f = (((i % half) / half) * L + this.phase) % L, t = up ? L - f : f, k = Math.min(L - 1, t | 0), p = _v.lerpVectors(this.path[k], this.path[k + 1], t - k);
      m.makeRotationY(up ? 0 : Math.PI); m.setPosition(p.x + (up ? 2.4 : -2.4), p.y, p.z); this.chairs.setMatrixAt(i, m);
      if (!up || (i * 7) % 5 === 0) m.makeScale(0, 0, 0); this.people.setMatrixAt(i, m);
    }
    this.chairs.instanceMatrix.needsUpdate = this.people.instanceMatrix.needsUpdate = true;
  }
}
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();

// ------------------------------------------------------------------ SKOCZNIE
export const RAMP = {
  small: { L: 6.5, H: 1.2, W: 5 }, med: { L: 9.5, H: 2.0, W: 6 }, big: { L: 13, H: 3.1, W: 7.5 }, mega: { L: 17, H: 4.5, W: 9 },
  box: { L: 15, H: 0.62, W: 1.7, box: true },
};
const EDGE = 0.7;
/** Wysokość konstrukcji nad terenem w układzie lokalnym (u wzdłuż, v w poprzek). */
export function rampProfile(r, u, v) {
  if (u < 0 || u > r.L) return 0;
  const a = Math.abs(v) - r.W / 2;
  if (r.box) return a > 0 ? 0 : r.H * smooth(0, 2.6, u);
  if (a > EDGE) return 0;
  return r.H * Math.pow(u / r.L, 2) * (a > 0 ? 1 - a / EDGE : 1);
}
export function buildRamp(terrain, r, snowMat, group) {
  const c = Math.cos(r.yaw), s = Math.sin(r.yaw);
  // przód = (−sin, −cos), bok w prawo = (cos, −sin)
  const W = (u, v) => [r.x - s * u + c * v, r.z - c * u - s * v];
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
  const nu = 20, vs = [-r.W / 2 - EDGE, -r.W / 2, -r.W / 4, 0, r.W / 4, r.W / 2, r.W / 2 + EDGE], P = [], D = [], I = [], m = vs.length;
  for (let i = 0; i <= nu; i++) for (const v of vs) { const u = (i / nu) * r.L, [x, z] = W(u, v); P.push(x, terrain.height(x, z) + rampProfile(r, u, v) - (Math.abs(v) > r.W / 2 ? 0.25 : -0.02), z); D.push(v, 0, 1, 1); }
  for (let i = 0; i < nu; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k; I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
  const b = P.length / 3; // czoło skoczni
  vs.forEach((v, k) => { const i = nu * m + k; P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); D.push(0, 0, 0.8, 0); });
  vs.forEach((v) => { const [x, z] = W(r.L + 0.35, v); P.push(x, terrain.height(x, z) - 0.4, z); D.push(0, 0, 0.7, 0); });
  for (let k = 0; k < m - 1; k++) I.push(b + k, b + k + 1, b + k + m, b + k + 1, b + k + m + 1, b + k + m);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aData', new THREE.Float32BufferAttribute(D, 4)); g.setIndex(I); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, snowMat); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.sharedMat = true; group.add(mesh);
  // niebieskie linie bezpieczeństwa i chorągiewki
  const L = new Geo(), at = (u, v, e = 0.05) => { const [x, z] = W(u, v); return [x, terrain.height(x, z) + rampProfile(r, Math.min(u, r.L), v) + e, z]; }, blue = '#1c62d6';
  const strip = (u0, u1, v0, v1, k) => { for (let i = 0; i < k; i++) { const a = lerp(u0, u1, i / k), e = lerp(u0, u1, (i + 1) / k), q = [at(a, v0), at(a, v1), at(e, v0), at(a, v1), at(e, v1), at(e, v0)].map((p) => new THREE.Vector3(...p)); const kk = new THREE.BufferGeometry().setFromPoints(q); kk.computeVertexNormals(); L.add(kk, { color: blue }); } };
  strip(r.L - 0.45, r.L - 0.12, -r.W / 2, r.W / 2, 1); strip(r.L * 0.25, r.L - 0.12, -r.W / 2 + 0.05, -r.W / 2 + 0.25, 12); strip(r.L * 0.25, r.L - 0.12, r.W / 2 - 0.25, r.W / 2 - 0.05, 12);
  for (const v of [-1, 1]) { const p = at(r.L - 0.3, v * (r.W / 2 + 0.35), -0.6), q = [p[0], p[1] + 2.9, p[2]]; L.bar(p, q, 0.045, '#e4002b'); const f = new THREE.PlaneGeometry(0.75, 1.5); L.add(f, { m: T(q[0] + v * 0.4, q[1] - 0.8, q[2], 0, r.yaw, 0), color: r.H > 3 ? '#e4002b' : '#ff7a1a' }); L.add(f, { m: T(q[0] + v * 0.4, q[1] - 0.8, q[2] - 0.01, 0, r.yaw + Math.PI, 0), color: r.H > 3 ? '#e4002b' : '#ff7a1a' }); }
  group.add(shadow(new THREE.Mesh(L.build(), mats.vc)));
}

// ------------------------------------------------------------------ BRAMY, TABLICE, FLAGI
export const archHalf = (course, d) => Math.min(course.half(d) * 0.95, 17);
export function buildArch(terrain, course, d, text, sub, color, half, solid = true) {
  const x = course.x(d), z = -d, g = new Geo(), grp = new THREE.Group(), w = half ?? archHalf(course, d), yaw = course.yaw(d);
  const yL = terrain.height(x - w, z), yR = terrain.height(x + w, z), top = Math.max(yL, yR, terrain.height(x, z)) + (solid ? 6.6 : 5.2);
  const lx = (v) => [x + Math.cos(yaw) * v, z - Math.sin(yaw) * v];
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
export function buildMarkers(terrain, course, color) {
  const g = new Geo(); g.cyl(0.035, 0.035, 2.4, 0, 0.9, 0, '#ff7a1a', { seg: 6 }); g.cyl(0.24, 0.24, 0.04, 0, 1.95, 0, color, { seg: 18, rx: Math.PI / 2 }); g.cyl(0.29, 0.29, 0.03, 0, 1.95, 0, '#ffffff', { seg: 18, rx: Math.PI / 2 });
  const L = []; for (let d = 26; d < course.len; d += 26) for (const s of [-1, 1]) { const x = course.x(d) + s * (course.half(d) + 1.4), z = -d; L.push(T(x, terrain.height(x, z), z, 0, course.yaw(d), s * -0.05)); }
  const m = new THREE.InstancedMesh(g.build(), mats.vc, L.length); L.forEach((q, i) => m.setMatrixAt(i, q)); m.userData.sharedMat = true; m.computeBoundingSphere(); return m;
}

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

/** Siatka ochronna wzdłuż brzegu. */
export function buildNet(terrain, course, d0, d1, side, color = '#e4002b') {
  const P = [], U = [], I = []; let k = 0;
  for (let d = d0; d <= d1; d += 2.5, k++) { const x = course.x(d) + side * (course.half(d) + 2.2), y = terrain.height(x, -d); P.push(x, y - 0.1, -d, x, y + 1.7, -d); U.push(d / 1.4, 0, d / 1.4, 1.25); if (k) I.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2 - 1, k * 2 + 1, k * 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const tex = textTexture(128, 128, (c, w) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, w); c.strokeStyle = '#fff'; c.lineWidth = 6; for (let i = -w; i <= w * 2; i += 21.333) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + w, w); c.moveTo(i, 0); c.lineTo(i - w, w); c.stroke(); } c.fillStyle = '#fff'; c.fillRect(0, 0, w, 11); });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, alphaMap: tex, transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9 }));
}

/** Kibice przy mecie; kołyszą się i podskakują w shaderze. */
export function buildCrowd(terrain, spots, seed) {
  const g = new Geo(); g.add(new THREE.CapsuleGeometry(0.2, 0.5, 3, 8), { m: T(0, 1.05, 0), color: 0xffffff }).add(new THREE.SphereGeometry(0.14, 10, 8), { m: T(0, 1.62, 0), color: 0xe8bd9a }).add(new THREE.SphereGeometry(0.155, 10, 6, 0, 6.3, 0, 1.4), { m: T(0, 1.65, 0), color: 0x9aa4b2 });
  for (const s of [-1, 1]) g.bar([s * 0.09, 0, 0], [s * 0.1, 0.8, 0], 0.08, 0x2a303c).bar([s * 0.2, 1.36, 0], [s * 0.38, 1.85, -0.1], 0.055, 0xffffff);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  mat.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', 'vec3 transformed = position; float cp = instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.1; transformed.y += max(0.0, sin(uTime * (5.0 + fract(cp) * 3.0) + cp)) * 0.16; transformed.x += sin(uTime * 3.0 + cp) * 0.06 * position.y;'); };
  const m = new THREE.InstancedMesh(g.build(), mat, spots.length), r = rng(seed);
  spots.forEach((p, i) => { const s = r.range(0.88, 1.08); m.setMatrixAt(i, T(p.x, terrain.height(p.x, p.z) - 0.05, p.z, 0, p.rot + r.range(-0.4, 0.4), 0, s)); m.setColorAt(i, col(r.pick(['#e4002b', '#1769d2', '#f4b400', '#2f8f5b', '#ff7a1a', '#7a4fd0', '#e9edf2', '#3cd3c5']))); });
  m.castShadow = true; m.computeBoundingSphere(); return m;
}

// ------------------------------------------------------------------ BRAMKI SLALOMU
export class Gates {
  constructor(terrain, course, seed) {
    const r = rng(seed + 99), L = []; let side = r.sign(), d = 75, i = 0;
    const tight = clamp((course.def.steep - 12) / 12, 0, 1);
    while (d < course.len - 45) { const w = course.half(d), amp = Math.min(w - 4.5, lerp(6.5, 9.5, r())); L.push({ d, o: side * amp * (i % 7 === 6 ? 0.15 : 1), half: 2.6, red: i % 2 === 0, state: 0 }); side = -side; d += lerp(34, 42, r()) + tight * 9; i++; }
    this.list = L; this.group = new THREE.Group();
    const pole = new Geo().cyl(0.045, 0.045, 2.3, 0, 1.05, 0, 0xffffff, { seg: 8 }).cyl(0.06, 0.06, 0.25, 0, 0.1, 0, 0x22262f, { seg: 8 }).build();
    const n = L.length * 2, mk = () => { const q = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }); q.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.55;'); }; return q; };
    this.poles = new THREE.InstancedMesh(pole, mk(), n);
    const flag = new Geo().box(0.85, 0.75, 0.03, 0, 1.55, 0, 0xffffff).build(); this.flags = new THREE.InstancedMesh(flag, mk(), n);
    this.bend = new Float32Array(n); this.vel = new Float32Array(n); this.pos = [];
    L.forEach((g, k) => {
      g.yaw = course.yaw(g.d); g.x = course.x(g.d) + g.o; g.z = -g.d; const c = Math.cos(g.yaw), s = Math.sin(g.yaw);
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
