// Postać narciarza: jedna siatka ze szkieletem, pozy liczone proceduralnie (IK nóg i rąk).
import * as THREE from 'three';
import { Geo, T, col, lerp, sat, damp, clamp, smooth } from './util.js';
import { itemById, SKIN_TONES, HAIR_COLORS, BODY } from './data.js';
import { envTexture } from './sky.js';

const B = { pelvis: 0, chest: 1, head: 2, thighL: 3, thighR: 4, shinL: 5, shinR: 6, armL: 7, armR: 8, foreL: 9, foreR: 10, skiL: 11, skiR: 12, poleL: 13, poleR: 14 };
const BIND = [[0, 0.92, 0], [0, 1.05, 0], [0, 1.52, 0], [-0.1, 0.92, 0], [0.1, 0.92, 0], [-0.1, 0.5, 0], [0.1, 0.5, 0], [-0.2, 1.42, 0], [0.2, 1.42, 0], [-0.2, 1.14, 0], [0.2, 1.14, 0], [-0.1, 0, 0], [0.1, 0, 0], [-0.2, 0.86, 0], [0.2, 0.86, 0]].map((p) => new THREE.Vector3(...p));
const LA = 0.42, LB = 0.4, AA = 0.28, AB = 0.28;

/** Rura z pierścieni [y, rx, rz, dx, dz]; szew zszyty, więc normalne są gładkie. */
function tube(src, cx, seg = 14) {
  // zagęszczenie pierścieni (Catmull-Rom) daje obły kształt i ostre granice kolorów
  const rings = [], at = (i) => src[clamp(i, 0, src.length - 1)];
  for (let i = 0; i < src.length - 1; i++) { const n = Math.max(1, Math.round(Math.abs(src[i + 1][0] - src[i][0]) / 0.024)); for (let k = 0; k < n; k++) { const t = k / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); rings.push([0, 1, 2, 3, 4].map((j) => { const A = a[j] || 0, P1 = b[j] || 0, C = c[j] || 0, D = d[j] || 0; return j === 0 || n === 1 ? P1 + (C - P1) * t : P1 + 0.5 * t * (C - A + t * (2 * A - 5 * P1 + 4 * C - D + t * (3 * (P1 - C) + D - A))); })); } }
  rings.push([...src[src.length - 1]]);
  const P = [], I = [];
  for (const [y, rx, rz, dx = 0, dz = 0] of rings) for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2, w = 1 + 0.02 * Math.sin(y * 47 + i * 2.1) * Math.sin(y * 19 + i); P.push(cx + dx + Math.cos(a) * rx * w, y, dz + Math.sin(a) * rz * w); }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + ((i + 1) % seg), c = a + seg, d = b + seg; rings[0][0] < rings[1][0] ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

function skiGeometry(wide) {
  const N = 30, L0 = -1.02, L1 = 0.82, P = [], I = [], half = (t) => { const e = Math.min(1, Math.min(t / 0.05, (1 - t) / 0.09) + 0.05); return (0.062 + 0.026 * Math.pow(Math.abs(t - 0.52) * 2, 2)) * wide * Math.sqrt(sat(e)); };
  for (let i = 0; i <= N; i++) {
    const t = i / N, z = lerp(L0, L1, 1 - t), w = half(t), y = 0.012 + 0.17 * Math.pow(sat((t - 0.84) / 0.16), 1.9) + 0.045 * Math.pow(sat((0.07 - t) / 0.07), 1.6);
    P.push(-w, y, z, w, y, z, w, y + 0.022, z, -w, y + 0.022, z);
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c = a + 4, d = b + 4; I.push(a, b, c, b, d, c); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}

let ENV = null;
export class Skier {
  /** @param cfg {skis, helmets, suits, goggles, look} – identyfikatory z profilu lub gotowe kolory. */
  constructor(cfg, { ghost = false } = {}) {
    ENV ||= envTexture(); this.ghost = ghost;
    this.root = new THREE.Group(); this.pivot = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.pivot); this.pivot.add(this.rig); this.pivot.position.y = 0.9; this.rig.position.y = -0.9;
    this.bones = BIND.map((p) => { const b = new THREE.Bone(); b.position.copy(p); this.rig.add(b); return b; });
    this.skeleton = new THREE.Skeleton(this.bones, BIND.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
    this.cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, envMap: ENV, envMapIntensity: 0.25 });
    this.gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.15, envMap: ENV, envMapIntensity: 0.8 });
    if (ghost) for (const m of [this.cloth, this.gloss]) { m.transparent = true; m.opacity = 0.34; m.depthWrite = false; m.emissive = col('#2aa8ff'); m.emissiveIntensity = 0.5; }
    this.meshes = []; this.s = { lean: 0, tuck: 0, brake: 0, air: 0, comp: 0, spread: 0, grab: 0, hock: 0, hs: 1, push: 0, crash: 0, tuckAir: 0, look: 0, twist: 0, cheer: 0 }; this.phase = 0; this.t = Math.random() * 10; this.grabKind = 'mute';
    this.dress(cfg);
  }
  dress(cfg) {
    for (const m of this.meshes) { m.geometry.dispose(); m.removeFromParent(); } this.meshes = [];
    const su = cfg.suit || itemById('suits', cfg.suits), sk = cfg.ski || itemById('skis', cfg.skis), he = cfg.helmet || itemById('helmets', cfg.helmets), go = itemById('goggles', cfg.goggles), look = cfg.look || { skin: 1, hair: 'none', hairColor: 0, body: 'norm' };
    const k = (BODY.find((b) => b.id === look.body) || BODY[1]).k * (su.tight ? 0.9 : 1), skin = col(SKIN_TONES[look.skin] || SKIN_TONES[1]), hair = col(HAIR_COLORS[look.hairColor] || HAIR_COLORS[0]);
    const J = col(look.jacket || su.c[0]), A = col(su.c[1]), P = col(look.pants || su.c[2]), dark = col('#14171e');
    const g = new Geo(), s = new Geo(), b = (a, c, y, h = 0.08) => (x, Y) => [c, a, smooth(y - h, y + h, Y)];
    const jac = (x, y, z) => {
      const ax = Math.abs(x), front = z < 0;
      switch (su.kind) {
        case 'cross': return front && ax < 0.115 && y > 1.1 && y < 1.33 && (ax < 0.035 || Math.abs(y - 1.215) < 0.037) ? A : !front && ax < 0.12 && y > 1.08 && y < 1.36 && (ax < 0.04 || Math.abs(y - 1.22) < 0.04) ? A : J;
        case 'retro': return y > 1.36 ? A : y > 1.24 ? P : J;
        case 'race': return Math.abs(((y * 6.2 + x * 3.2) % 1 + 1) % 1 - 0.5) < 0.17 ? A : J;
        case 'neon': return Math.abs(y - 1.2 - ax * 0.55) < 0.024 || (ax < 0.013 && front) || Math.abs(y - 0.87) < 0.017 ? A : J;
        default: return y > 1.27 ? A : J;
      }
    };
    g.add(tube([[0.842, 0.165 * k, 0.13 * k], [0.85, 0.204 * k, 0.163 * k], [0.9, 0.203 * k, 0.16 * k], [0.98, 0.187 * k, 0.144 * k], [1.06, 0.18 * k, 0.138 * k], [1.14, 0.186 * k, 0.144 * k], [1.24, 0.2 * k, 0.152 * k], [1.33, 0.206 * k, 0.147 * k], [1.4, 0.192 * k, 0.13 * k], [1.45, 0.142 * k, 0.106], [1.485, 0.088, 0.086], [1.55, 0.082, 0.082], [1.565, 0.06, 0.06]], 0, 24), { color: (x, y, z) => (y > 1.475 ? dark : jac(x, y, z)), bone: (x, y) => [B.pelvis, B.chest, smooth(0.95, 1.13, y)] });
    if (su.pack) { const pc = col(su.pack); g.add(new THREE.CapsuleGeometry(0.115, 0.2, 4, 10), { m: T(0, 1.22, 0.19, 0, 0, 0, 1.15, 1, 0.72), color: (x, y) => (Math.abs(y - 1.2) < 0.02 ? dark : pc), bone: B.chest }); for (const q of [-1, 1]) g.box(0.035, 0.34, 0.02, q * 0.105, 1.26, -0.153 * k, dark, { bone: B.chest, rz: q * 0.12 }); }
    for (const q of [-1, 1]) {
      const L = q < 0, th = L ? B.thighL : B.thighR, sh = L ? B.shinL : B.shinR, ar = L ? B.armL : B.armR, fo = L ? B.foreL : B.foreR, si = L ? B.skiL : B.skiR, po = L ? B.poleL : B.poleR;
      const leg = (x, y) => (su.kind === 'neon' && Math.abs(x - q * 0.19 * k) < 0.024 ? A : su.kind === 'race' && Math.abs(((y * 6.2 - x * 3) % 1 + 1) % 1 - 0.5) < 0.15 ? A : su.kind === 'retro' && y < 0.32 ? J : P);
      g.add(tube([[0.99, 0.06, 0.08, -q * 0.02], [0.94, 0.103 * k, 0.118 * k, -q * 0.008], [0.86, 0.108 * k, 0.116 * k], [0.74, 0.098 * k, 0.103 * k], [0.6, 0.083 * k, 0.088 * k], [0.53, 0.078 * k, 0.084 * k, 0, -0.008], [0.47, 0.077 * k, 0.083 * k, 0, -0.008], [0.38, 0.078 * k, 0.084 * k], [0.28, 0.081 * k, 0.09 * k], [0.2, 0.088 * k, 0.1 * k], [0.165, 0.09 * k, 0.103 * k], [0.16, 0.06, 0.07]], q * 0.1, 16), { color: leg, bone: b(th, sh, 0.5, 0.075) });
      g.add(tube([[1.475, 0.03, 0.03, -q * 0.03], [1.455, 0.058 * k, 0.062 * k, -q * 0.012], [1.4, 0.073 * k, 0.076 * k], [1.3, 0.068 * k, 0.072 * k], [1.18, 0.063 * k, 0.068 * k], [1.12, 0.061 * k, 0.066 * k], [1.02, 0.058 * k, 0.062 * k], [0.93, 0.054 * k, 0.057 * k], [0.905, 0.056 * k, 0.059 * k], [0.9, 0.03, 0.03]], q * 0.2, 14), { color: (x, y) => (su.kind === 'block' ? (y > 1.27 ? A : J) : su.kind === 'retro' ? (y < 1.1 ? A : y < 1.2 ? P : J) : su.kind === 'neon' ? (Math.abs(y - 1.22) < 0.016 || y < 0.93 ? A : J) : su.kind === 'race' ? (Math.abs((y * 6.2) % 1 - 0.5) < 0.17 ? A : J) : J), bone: b(ar, fo, 1.14, 0.06) });
      g.add(new THREE.SphereGeometry(0.058, 12, 9), { m: T(q * 0.2, 0.855, -0.004, 0, 0, 0, 0.92, 1.12, 1.05), color: dark, bone: fo }).add(new THREE.SphereGeometry(0.026, 8, 6), { m: T(q * 0.2 - q * 0.042, 0.862, -0.03, 0.4, 0, 0, 1, 1.7, 1), color: dark, bone: fo });
      g.cyl(0.05, 0.057, 0.055, q * 0.2, 0.915, 0, A, { bone: fo, seg: 12 });
      // but: skorupa na narcie, cholewka na goleni
      s.add(new THREE.CapsuleGeometry(0.052, 0.17, 5, 12), { m: T(q * 0.1, 0.085, -0.03, Math.PI / 2, 0, 0, 1, 1, 1.05), color: dark, bone: si }).box(0.092, 0.03, 0.3, q * 0.1, 0.05, -0.015, dark, { bone: si }).box(0.075, 0.035, 0.09, q * 0.1, 0.045, -0.19, A, { bone: si }).box(0.075, 0.06, 0.08, q * 0.1, 0.058, 0.15, A, { bone: si });
      s.add(tube([[0.07, 0.056, 0.078, 0, 0.012], [0.13, 0.062, 0.086, 0, 0.01], [0.24, 0.068, 0.082, 0, 0.004], [0.3, 0.072, 0.084], [0.305, 0.05, 0.06]], q * 0.1, 14), { color: (x, y) => (Math.abs(y - 0.19) < 0.012 || Math.abs(y - 0.26) < 0.012 ? A : dark), bone: sh });
      const c0 = col(sk.c[0]), c1 = col(sk.c[1]), c2 = col(sk.c[2]), wide = 1.18 + (sk.st ? (sk.st[3] - 5) * 0.045 : 0);
      s.add(skiGeometry(wide), { m: T(q * 0.1, 0, 0), bone: si, color: (x, y, z, nx, ny) => { if (ny < -0.5) return c2; const u = z + (x - q * 0.1) * 1.6; return z < -0.62 ? c1 : Math.abs(u - 0.42) < 0.07 || Math.abs(u + 0.36) < 0.035 || Math.abs(u + 0.47) < 0.035 ? c1 : z > 0.68 ? c2 : c0; } });
      s.cyl(0.0085, 0.006, 1.12, q * 0.2, 0.36, 0, sk.c[2] === '#ffffff' ? '#c9ced6' : c0, { bone: po, seg: 6 }).cyl(0.019, 0.016, 0.13, q * 0.2, 0.885, 0, dark, { bone: po }).cyl(0.045, 0.045, 0.012, q * 0.2, -0.13, 0, c1, { bone: po, seg: 12 });
    }
    // głowa
    const H = B.head, hy = 1.655; g.add(new THREE.SphereGeometry(0.103, 20, 16), { m: T(0, hy - 0.005, -0.004, 0, 0, 0, 0.93, 1.13, 1), color: skin, bone: H }).add(new THREE.SphereGeometry(0.017, 8, 6), { m: T(0, hy - 0.035, -0.108, 0, 0, 0, 0.9, 1.2, 1), color: skin, bone: H }).add(new THREE.SphereGeometry(0.02, 8, 5), { m: T(0, hy - 0.072, -0.089, 0.3, 0, 0, 1.15, 0.24, 0.5), color: '#7c3a34', bone: H });
    s.add(new THREE.SphereGeometry(0.119, 28, 12, Math.PI * 1.13, Math.PI * 0.74, Math.PI * 0.345, Math.PI * 0.245), { m: T(0, hy + 0.004, -0.02, 0, 0, 0, 1, 1.05, 1.1), color: col(go.c), bone: H }).add(new THREE.SphereGeometry(0.1165, 28, 12, Math.PI * 1.1, Math.PI * 0.8, Math.PI * 0.315, Math.PI * 0.305), { m: T(0, hy + 0.004, -0.02, 0, 0, 0, 1, 1.05, 1.1), color: dark, bone: H });
    g.add(new THREE.TorusGeometry(0.1, 0.012, 6, 28), { m: T(0, hy + 0.015, 0.012, Math.PI / 2, 0, 0, 1.02, 1.02, 2), color: dark, bone: H });
    const hc = col(he.c[0]), h2 = col(he.c[1]), dome = (r, cut, fn, tgt, sy = 1.05) => tgt.add(new THREE.SphereGeometry(r, 28, 16, 0, Math.PI * 2, 0, cut), { m: T(0, hy + 0.018, 0.008, 0.16, 0, 0, 0.98, sy, 1.08), color: fn, bone: H });
    if (he.kind === 'beanie') { dome(0.121, Math.PI * 0.43, (x, y) => (y < hy + 0.065 ? h2 : Math.floor(y * 38) % 2 ? hc : h2), g, 1.16); g.add(new THREE.IcosahedronGeometry(0.045, 2), { m: T(0, hy + 0.185, 0.025), color: h2, bone: H }); }
    else {
      dome(0.134, Math.PI * 0.5, (x) => (he.kind === 'race' ? (Math.abs(x) < 0.026 ? h2 : hc) : Math.abs(Math.abs(x) - 0.07) < 0.012 ? h2 : hc), s);
      for (const q of [-1, 1]) s.add(new THREE.SphereGeometry(0.05, 12, 10), { m: T(q * 0.096, hy - 0.035, 0.018, 0, 0, 0, 0.6, 1.25, 1.1), color: he.kind === 'race' ? hc : dark, bone: H });
      if (he.kind === 'brim') s.add(new THREE.CylinderGeometry(0.125, 0.125, 0.012, 20, 1, false, Math.PI * 0.72, Math.PI * 0.56), { m: T(0, hy + 0.082, -0.03, -0.12, 0, 0, 1, 1, 1.25), color: h2, bone: H });
      if (he.kind === 'race') s.add(new THREE.TorusGeometry(0.098, 0.011, 6, 18, Math.PI * 0.95), { m: T(0, hy - 0.088, -0.02, -Math.PI / 2, 0, Math.PI * 0.025, 1, 1.15, 1), color: h2, bone: H });
      if (he.kind === 'mohawk') for (let i = 0; i < 8; i++) { const a = lerp(-0.75, 1.75, i / 7); s.add(new THREE.ConeGeometry(0.028, 0.12, 6), { m: T(0, hy + 0.02 + Math.cos(a) * 0.18, 0.008 + Math.sin(a) * 0.185, a, 0, 0, 0.5, 1, 1.25), color: h2, bone: H }); }
      if (he.metal) s.add(new THREE.ConeGeometry(0.03, 0.1, 4), { m: T(0, hy + 0.17, -0.02, -0.3), color: h2, bone: H });
    }
    if (look.hair === 'pony') g.add(tube([[1.66, 0.02, 0.02, 0, 0.13], [1.62, 0.034, 0.034, 0, 0.165], [1.52, 0.038, 0.034, 0, 0.18], [1.42, 0.028, 0.026, 0, 0.175], [1.35, 0.006, 0.006, 0, 0.17]], 0, 10), { color: hair, bone: H });
    if (look.hair === 'long') g.add(tube([[1.66, 0.098, 0.07, 0, 0.045], [1.58, 0.11, 0.072, 0, 0.062], [1.48, 0.12, 0.062, 0, 0.09], [1.38, 0.105, 0.045, 0, 0.115], [1.33, 0.04, 0.02, 0, 0.12]], 0, 14), { color: hair, bone: H });
    else if (look.hair === 'none') g.add(new THREE.SphereGeometry(0.104, 14, 8, 0, Math.PI, Math.PI * 0.4, Math.PI * 0.28), { m: T(0, hy - 0.004, 0.012, 0, 0, 0, 0.97, 1.1, 1), color: hair, bone: H });
    this.gloss.metalness = he.metal ? 0.65 : 0.15;
    for (const [geo, mat] of [[g, this.cloth], [s, this.gloss]]) { const m = new THREE.SkinnedMesh(geo.build(), mat); m.bind(this.skeleton, _I); m.castShadow = !this.ghost; m.receiveShadow = !this.ghost; m.frustumCulled = false; this.rig.add(m); this.meshes.push(m); }
  }
  setLight(l) { this.cloth.envMapIntensity = 0.25 * l; if (!this.ghost) this.gloss.envMapIntensity = 0.85 * l; }

  /**
   * Oblicza pozę. `i` to stan docelowy: lean, tuck, brake, air, comp, spread, grab, grabKind, push, crash, look, tuckAir, hock.
   */
  pose(dt, i, speed = 0) {
    const s = this.s, D = (k, v, r) => { s[k] = damp(s[k], v || 0, r, dt); };
    this.t += dt; D('lean', i.lean, 9); D('tuck', i.tuck, 5); D('brake', i.brake, 8); D('air', i.air, 9); D('comp', i.comp, i.comp > s.comp ? 30 : 7); D('spread', i.spread, 10); D('grab', i.grab, 11); D('push', i.push, 6); D('crash', i.crash, 14); D('look', i.look, 5); D('tuckAir', i.tuckAir, 9); D('hock', i.hock, 8); D('twist', i.twist, 8); D('cheer', i.cheer, 5);
    if (i.hockSide) s.hs = damp(s.hs, i.hockSide, 12, dt); if (i.grabKind) this.grabKind = i.grabKind;
    const { tuck, air, grab, comp, spread, push, crash, brake } = s, t = this.t; this.phase += dt * 4.6 * (push > 0.05 ? 1 : 0); const ph = Math.sin(this.phase), idle = sat(1 - speed / 3) * (1 - air);
    const lean = s.lean + s.hock * s.hs * 0.42, sh = Math.min(1, speed / 22) * (1 - air), jit = sh * 0.008;
    let hipH = 0.845 - tuck * 0.26 - comp * 0.33 - brake * 0.1 - air * 0.03 - push * (0.05 + 0.06 * ph) - sh * 0.05 + Math.sin(t * 31) * jit + idle * (0.045 + 0.006 * Math.sin(t * 2)); hipH = clamp(hipH, 0.4, 0.9);
    const hz = 0.07 + tuck * 0.13 + comp * 0.12 - push * 0.05; const cl = Math.cos(lean), sl = Math.sin(lean);
    _hip.set(-sl * hipH, cl * hipH, hz);
    const wob = crash;
    q(_pq, -0.18 - tuck * 0.55 - comp * 0.3 - push * (0.12 - 0.2 * ph) + air * s.tuckAir * -0.3, -lean * 0.12, lean * 0.62);
    const pitch = 0.42 + tuck * 0.78 + comp * 0.35 + push * (0.25 - 0.3 * ph) - air * 0.12 * (1 - s.tuckAir) + s.tuckAir * 0.55 - idle * 0.26 - brake * 0.1 + spread * -0.2 + grab * 0.28 - s.cheer * 0.35;
    q(_cq, -pitch + wob * 0.5 * Math.sin(t * 9), -lean * 0.28 - s.hock * s.hs * 0.75 + s.twist * 0.5, lean * 0.3 + wob * 0.4 * Math.sin(t * 8) + push * 0.02);
    _chest.set(0, 0.13, 0).applyQuaternion(_pq).add(_hip);
    set(this.bones[B.pelvis], _hip, _pq); set(this.bones[B.chest], _chest, _cq);
    _v.set(0, 0.47, 0).applyQuaternion(_cq).add(_chest); q(_q, -0.06 - tuck * 0.12 + Math.sin(t * 1.3) * 0.03 * idle - wob * 0.4, s.look * 0.6 - lean * 0.1 + Math.sin(t * 0.7) * 0.25 * idle, lean * 0.12); set(this.bones[B.head], _v, _q);
    // nogi
    for (const e of [-1, 1]) {
      const L = e < 0, w = 0.135 + brake * 0.1 + spread * 0.42 + sh * 0.025 + air * 0.01, inner = clamp(-e * lean, -1, 1);
      _foot.set(e * w - sl * 0.02, 0, -inner * 0.1); let roll = lean * 0.92, yaw = -e * brake * -0.34 * (1 - s.hock), pit = 0;
      if (air > 0.01) { _foot.y += air * (0.05 + s.tuckAir * 0.27 + grab * 0.22) + air * 0.02 * Math.sin(t * 6 + e); _foot.z += air * (e * 0.05 + spread * e * 0.1); pit = air * (0.12 + 0.06 * Math.sin(t * 3.1 + e) + spread * 0.1); roll += spread * e * 0.25 * -1; if (this.grabKind === 'tail') pit -= grab * 0.32; if (this.grabKind === 'nose' || this.grabKind === 'japan') pit += grab * 0.3; if (this.grabKind === 'japan' || this.grabKind === 'mute') yaw += grab * e * 0.22; }
      if (wob > 0.02) { _foot.y += wob * (0.2 + 0.25 * Math.sin(t * 8 + e * 2)); _foot.z += wob * 0.25 * Math.sin(t * 7 + e); yaw += wob * 0.7 * Math.sin(t * 5 + e * 1.3); pit += wob * 0.6 * Math.sin(t * 6.4 + e); }
      if (push > 0.02) _foot.z += e * push * 0.09 * Math.cos(this.phase * 0.5);
      q(_q, pit, yaw, roll); set(this.bones[L ? B.skiL : B.skiR], _foot, _q);
      _ank.set(0, 0.1, 0.02).applyQuaternion(_q).add(_foot); _v.set(e * 0.1, 0, 0).applyQuaternion(_pq).add(_hip); _pole.set(e * 0.14 - sl * 0.25, 0.1, -1);
      this.limb(this.bones[L ? B.thighL : B.thighR], this.bones[L ? B.shinL : B.shinR], _v, _ank, LA, LB, _pole);
      if (L) _footL.copy(_foot); else _footR.copy(_foot);
    }
    // ręce
    for (const e of [-1, 1]) {
      const L = e < 0; _sh.set(e * 0.2, 0.36, 0).applyQuaternion(_cq).add(_chest);
      _h.set(e * (0.36 + sh * 0.04), 0.17 + 0.03 * Math.sin(t * 2.6 + e), -0.42).lerp(_v.set(e * 0.30, -0.02, -0.12), idle * (1 - push) * 0.75).add(_hip); _h.x += -sl * 0.1 + lean * e * 0.02; _h.y += clamp(lean * e, -0.5, 0.5) * 0.16;
      _d.set(e * 0.16, -0.72, 0.68 - idle * 0.55); // kierunek kijka
      if (tuck > 0.01) { _h.lerp(_v.set(e * 0.085, 0.27, -0.66).add(_hip), tuck); _d.lerp(_v.set(e * 0.17, -0.1, 1), tuck); }
      if (push > 0.02) { _h.lerp(_v.set(e * 0.32, 0.16 + 0.24 * ph, -0.18 - 0.36 * ph).add(_hip), push); _d.lerp(_v.set(e * 0.05, -0.85, 0.35 + 0.35 * (1 - ph)), push); }
      if (brake > 0.02) _h.lerp(_v.set(e * 0.52, 0.2, -0.26).add(_hip), brake * 0.8);
      if (s.hock > 0.02) _h.lerp(_v.set(e * 0.5, 0.3 + e * s.hs * 0.12, -0.2).add(_hip), s.hock * 0.8);
      if (air > 0.02) { const f = 1 - s.tuckAir * 0.75; _h.lerp(_v.set(e * (0.28 + 0.34 * f), 0.18 + 0.32 * f + 0.05 * Math.sin(t * 5 + e), -0.22 - 0.1 * (1 - f)).add(_hip), air); _d.lerp(_v.set(e * 0.5, -0.65, 0.55), air); }
      if (spread > 0.02) { _h.lerp(_v.set(e * 0.68, 0.5, 0).add(_hip), spread); _d.lerp(_v.set(e * 0.9, 0.1, 0.4), spread); }
      if (grab > 0.02) {
        const K = this.grabKind, use = K === 'mute' ? !L : K === 'japan' ? L : K === 'nose' ? !L : K === 'tail' ? L : !L;
        if (use) { const F = K === 'mute' || K === 'japan' ? (K === 'mute' ? _footL : _footR) : L ? _footL : _footR; _v.copy(F); _v.y += 0.09; _v.z += K === 'nose' ? -0.42 : K === 'tail' ? 0.38 : K === 'japan' ? 0.12 : -0.12; _h.lerp(_v, grab); } else _h.lerp(_v.set(e * 0.55, 0.66, 0.12).add(_hip), grab);
      }
      if (s.cheer > 0.02) { _h.lerp(_v.set(e * 0.34, 0.95 + 0.06 * Math.sin(t * 9 + e), -0.1).add(_hip), s.cheer); _d.lerp(_v.set(e * 0.25, 0.9, 0.2), s.cheer); }
      if (wob > 0.02) _h.lerp(_v.set(e * 0.5 + 0.2 * Math.sin(t * 9), 0.4 + 0.4 * Math.sin(t * 10 + e * 2), 0.3 * Math.cos(t * 8 + e)).add(_hip), wob);
      _pole.set(e * 0.55, -0.55, 0.65); const fo = this.bones[L ? B.foreL : B.foreR]; this.limb(this.bones[L ? B.armL : B.armR], fo, _sh, _h, AA, AB, _pole);
      _v.set(0, -0.28, 0).applyQuaternion(fo.quaternion).add(fo.position); _q.setFromUnitVectors(_down, _d.normalize()); set(this.bones[L ? B.poleL : B.poleR], _v, _q);
    }
  }
  /** IK dwóch kości; cel poza zasięgiem jest przycinany. */
  limb(a, b, A, C, la, lb, pole) {
    const d = _t1.subVectors(C, A), L = clamp(d.length(), Math.abs(la - lb) + 0.02, la + lb - 0.004); d.normalize();
    const x = (la * la - lb * lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, la * la - x * x)), p = _t2.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    const M = _t3.copy(A).addScaledVector(d, x).addScaledVector(p, h), E = _t4.copy(A).addScaledVector(d, L);
    aim(a, A, M, p); aim(b, M, E, p);
  }
  dispose() { for (const m of this.meshes) m.geometry.dispose(); this.cloth.dispose(); this.gloss.dispose(); this.skeleton.dispose(); this.root.removeFromParent(); }
}
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _I = new THREE.Matrix4(), _hip = V(), _chest = V(), _foot = V(), _footL = V(), _footR = V(), _ank = V(), _v = V(), _pole = V(), _sh = V(), _h = V(), _d = V(), _t1 = V(), _t2 = V(), _t3 = V(), _t4 = V(), _x = V(), _y = V(), _z = V(), _down = new THREE.Vector3(0, -1, 0), _pq = Q(), _cq = Q(), _q = Q(), _eu = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4();
const q = (o, x, y, z) => o.setFromEuler(_eu.set(x, y, z, 'YXZ'));
const set = (b, p, r) => { b.position.copy(p); b.quaternion.copy(r); };
/** Ustawia kość tak, by jej oś −Y wskazywała z A do M, a przód (−Z) w stronę zgięcia. */
function aim(b, A, M, front) {
  _y.subVectors(A, M).normalize(); _z.copy(front).negate(); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z);
  b.position.copy(A); b.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
export function randomOutfit(r) {
  const c = ['#e4002b', '#1769d2', '#f4b400', '#2f8f5b', '#ff7a1a', '#7a4fd0', '#e9edf2', '#3cd3c5', '#22262f', '#ff5fa2'], a = r.pick(c); let b = r.pick(c); if (a === b) b = '#e9edf2';
  return { suit: { kind: r.pick(['block', 'block', 'race', 'neon', 'retro']), c: [a, b, r.pick(['#22262f', '#262c38', '#3a4252', '#1b2f57'])] }, ski: { c: [r.pick(c), r.pick(c), '#22262f'], st: [5, 5, 5, 5] }, helmet: { kind: r.pick(['classic', 'classic', 'race', 'beanie', 'brim']), c: [r.pick(c), '#e9edf2'] }, goggles: r.pick(['g0', 'g1', 'g2', 'g4']), look: { skin: r.int(0, 5), hair: r.pick(['none', 'none', 'pony', 'long']), hairColor: r.int(0, 4), body: r.pick(['slim', 'norm', 'big']) } };
}
