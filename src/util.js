// Matematyka, szum, losowość z ziarnem i budowniczy geometrii.
import * as THREE from 'three';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Wygładzanie niezależne od liczby klatek. */
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapPi = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const DEG = Math.PI / 180;

export function rng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.int = (lo, hi) => Math.floor(lo + r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  return r;
}

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Szum gradientowy 2D (Perlin) z ziarnem. */
export class Noise {
  constructor(seed) {
    const r = rng(seed), p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    this.p = new Uint8Array(512);
    for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
    this.gx = new Float32Array(256); this.gy = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const a = (i / 256) * Math.PI * 2; this.gx[i] = Math.cos(a); this.gy[i] = Math.sin(a); }
  }
  get(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, p = this.p;
    const X = xi & 255, Y = yi & 255;
    const a = p[p[X] + Y], b = p[p[X + 1] + Y], c = p[p[X] + Y + 1], d = p[p[X + 1] + Y + 1];
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const gx = this.gx, gy = this.gy;
    const n0 = gx[a] * fx + gy[a] * fy, n1 = gx[b] * (fx - 1) + gy[b] * fy;
    const n2 = gx[c] * fx + gy[c] * (fy - 1), n3 = gx[d] * (fx - 1) + gy[d] * (fy - 1);
    return (n0 + (n1 - n0) * u + (n2 + (n3 - n2) * u - n0 - (n1 - n0) * u) * v) * 1.5;
  }
  fbm(x, y, o = 4) {
    let s = 0, a = 0.5, n = 0;
    for (let i = 0; i < o; i++) { s += this.get(x, y) * a; n += a; a *= 0.5; x = x * 2.03 + 17.3; y = y * 2.03 - 9.1; }
    return s / n;
  }
  /** Ostre grzbiety górskie, 0..1. */
  ridged(x, y, o = 5) {
    let s = 0, a = 0.5, n = 0, w = 1;
    for (let i = 0; i < o; i++) {
      let v = 1 - Math.abs(this.get(x, y)) * 1.25; v = v < 0 ? 0 : v * v;
      s += v * a * w; n += a; w = sat(v * 1.6); a *= 0.5; x = x * 2.07 + 31.7; y = y * 2.07 + 11.9;
    }
    return s / n;
  }
}

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** Macierz transformacji: pozycja, obrót (rad), skala. */
export function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

export const col = (h) => new THREE.Color(h);
const SNOW = new THREE.Color(0xf2f6fc);

/** Skleja wiele brył w jedną geometrię z kolorami wierzchołków (mniej wywołań rysowania). */
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.si = []; this.sw = []; this.skinned = false; }
  /**
   * @param opt.m macierz, opt.color kolor lub funkcja (x,y,z,nx,ny,nz)=>Color,
   * @param opt.snow próg normalnej, powyżej którego powierzchnia jest zaśnieżona
   * @param opt.bone indeks kości lub funkcja (x,y,z)=>[a,b,wagaB]
   */
  add(geom, { m = null, color = 0xffffff, snow = 2, bone = null } = {}) {
    const pos = geom.attributes.position, nor = geom.attributes.normal, base = this.p.length / 3;
    const nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    const fn = typeof color === 'function' ? color : null, c0 = fn ? null : new THREE.Color(color);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
      if (m) { v.applyMatrix4(m); n.applyMatrix3(nm).normalize(); }
      this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z);
      const c = n.y > snow ? SNOW : fn ? fn(v.x, v.y, v.z, n.x, n.y, n.z) : c0;
      this.c.push(c.r, c.g, c.b);
      if (bone !== null) {
        this.skinned = true;
        const b = typeof bone === 'function' ? bone(v.x, v.y, v.z) : [bone, bone, 0];
        this.si.push(b[0], b[1], 0, 0); this.sw.push(1 - b[2], b[2], 0, 0);
      }
    }
    const flip = m && m.determinant() < 0;
    const push = (a, b, c) => (flip ? this.i.push(base + a, base + c, base + b) : this.i.push(base + a, base + b, base + c));
    if (geom.index) { const x = geom.index.array; for (let i = 0; i < x.length; i += 3) push(x[i], x[i + 1], x[i + 2]); }
    else for (let i = 0; i < pos.count; i += 3) push(i, i + 1, i + 2);
    return this;
  }
  box(w, h, d, x, y, z, color, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), { m: T(x, y, z, o.rx, o.ry, o.rz), color, ...o }); }
  cyl(r0, r1, h, x, y, z, color, o = {}) { return this.add(new THREE.CylinderGeometry(r0, r1, h, o.seg || 8, 1, !!o.open), { m: T(x, y, z, o.rx, o.ry, o.rz), color, ...o }); }
  /** Walec pomiędzy dwoma punktami. */
  bar(a, b, r, color, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r, r, L, o.seg || 6), { m, color, ...o });
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.skinned) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    }
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

/** Tekstura z napisem (tablice, banery, bramy). */
export function textTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Zwalnia pamięć GPU całej gałęzi sceny. */
/** Zamraża nieruchome obiekty: macierze liczą się raz, a nie w każdej klatce. `skip`: gałęzie, które się ruszają. */
export function freeze(o, skip = []) { if (skip.includes(o)) return; o.updateMatrix(); o.matrixAutoUpdate = false; for (const c of o.children) freeze(c, skip); }
export function disposeTree(o) {
  o.traverse((m) => {
    if (m.geometry && !m.userData.shared) m.geometry.dispose();
    if (m.material && !m.userData.shared && !m.userData.sharedMat) for (const x of [].concat(m.material)) { x.map?.dispose(); x.alphaMap?.dispose(); x.dispose(); }
    if (m.isInstancedMesh) m.dispose();
  });
  o.removeFromParent();
}

export const fmtTime = (s) => {
  if (s == null || !isFinite(s)) return '--:--.--';
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(2)}`;
};
export const fmtInt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
