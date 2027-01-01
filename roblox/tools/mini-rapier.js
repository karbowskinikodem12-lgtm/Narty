// Zastępstwo Rapiera dla wersji Roblox: tylko to, czego używa ciało narciarza, z tymi samymi wzorami co Rapier 0.36 (mięśnie jako niejawne silniki PD, stawy, granice, styki).
// Ten plik służy do sprawdzenia modelu testami gry w Node; Body.luau to jego odpowiednik. But i narta są tu jedną bryłą, a każdy staw rozwiązywany jest od razu w całości.
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.sqrt(dot(a, a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), arr = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]), obj = (v) => ({ x: v[0], y: v[1], z: v[2] });
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qc = (q) => [-q[0], -q[1], -q[2], q[3]];
const cols = ([x, y, z, w]) => [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]];
const rot = (R, v) => [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]], tm = rot;
const inv3 = (a, b, c, d, e, f) => { // odwrotność macierzy symetrycznej [[a,b,c],[b,d,e],[c,e,f]], kolumnami
  const A = d * f - e * e, B = c * e - b * f, C = b * e - c * d, k = 1 / (a * A + b * B + c * C); return [[A * k, B * k, C * k], [B * k, (a * f - c * c) * k, (b * c - a * e) * k], [C * k, (b * c - a * e) * k, (a * d - b * b) * k]]; };

/** Fizyczna bryła; `Body` to jej widok (but i narta dzielą jedną). */
class Solid { constructor() { this.parts = []; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.x = [0, 0, 0]; }
  build() {
    let m = 0, c = [0, 0, 0]; for (const p of this.parts) { m += p.m; c = add(c, mul(p.c, p.m)); } c = mul(c, 1 / m); const I = [0, 0, 0, 0, 0, 0];
    for (const p of this.parts) { const d = sub(p.c, c), q = dot(d, d); I[0] += p.I[0] + p.m * (q - d[0] * d[0]); I[3] += p.I[1] + p.m * (q - d[1] * d[1]); I[5] += p.I[2] + p.m * (q - d[2] * d[2]); I[1] -= p.m * d[0] * d[1]; I[2] -= p.m * d[0] * d[2]; I[4] -= p.m * d[1] * d[2]; }
    this.im = 1 / m; this.c = c; this.J = inv3(...I); this.sync();
  }
  sync() { const R = (this.R = cols(this.q)), J = this.J, W = [0, 1, 2].map((k) => rot(R, J[k])); /* R·J, potem razy Rᵀ */ this.ii = [0, 1, 2].map((k) => add(add(mul(W[0], R[0][k]), mul(W[1], R[1][k])), mul(W[2], R[2][k]))); }
  org() { return sub(this.x, rot(this.R, this.c)); }
}
class Body {
  constructor(d) { this.m = d.m; this.c = d.c; this.I = d.I; this.s = new Solid(); this.s.parts.push(this); this.s.build(); } /** Położenie i prędkość wspólnej bryły ustawia tylko jej pierwsza część (but), narta idzie za nim. */ get own() { return this.s.parts[this.s.parts.length - 1] === this; }
  com() { return add(this.s.x, rot(this.s.R, sub(this.c, this.s.c))); }
  translation() { return obj(this.s.org()); } rotation() { const q = this.s.q; return { x: q[0], y: q[1], z: q[2], w: q[3] }; }
  linvel() { return obj(add(this.s.v, cross(this.s.w, sub(this.com(), this.s.x)))); } angvel() { return obj(this.s.w); }
  setTranslation(p) { if (this.own) this.s.x = add(arr(p), rot(this.s.R, this.s.c)); } setRotation(q) { if (!this.own) return; const o = this.s.org(), l = Math.hypot(q.x, q.y, q.z, q.w); this.s.q = [q.x / l, q.y / l, q.z / l, q.w / l]; this.s.sync(); this.s.x = add(o, rot(this.s.R, this.s.c)); }
  setLinvel(v) { if (this.own) this.s.v = arr(v); } setAngvel(w) { if (this.own) this.s.w = arr(w); }
  applyImpulseAtPoint(J, p) { const s = this.s; J = arr(J); s.v = add(s.v, mul(J, s.im)); s.w = add(s.w, tm(s.ii, cross(sub(arr(p), s.x), J))); }
  applyImpulse(J) { this.applyImpulseAtPoint(J, this.com()); } applyTorqueImpulse(T) { this.s.w = add(this.s.w, tm(this.s.ii, arr(T))); }
}
class Joint {
  constructor(t, d, a, b) { Object.assign(this, { t, a, b, q1: [0, 0, 0, 1], M: [0, 1, 2].map(() => ({ t: 0, v: 0, s: 0, d: 0, f: 0 })), L: [null, null, null] }); this.A = d.a; this.B = d.b; this.handle = this; this.rawSet = { jointSetLimits: (h, k, lo, hi) => this.lim(k - 3, lo, hi) }; }
  lim(k, lo, hi) { this.L[k] = { c: Math.cos((lo + hi) / 4), s: Math.sin((lo + hi) / 4), h: (hi - lo) / 2 }; } setLimits(lo, hi) { this.lim(0, lo, hi); }
  anchor1() { return obj(this.A); } anchor2() { return obj(this.B); } configureMotorModel() {}
  setFrameX1(q) { this.q1 = [q.x, q.y, q.z, q.w]; }
  configureMotor(...x) { if (this.t === 'hinge') x = [3, ...x]; const m = this.M[x[0] - 3]; m.t = x[1]; m.v = x[2]; m.s = x[3]; m.d = x[4]; } setMotorMaxForce(...x) { if (this.t === 'hinge') x = [3, ...x]; this.M[x[0] - 3].f = x[1]; }
}

const MAXC = 3, soft = (f, z, dt) => { const w = f * 2 * Math.PI, e = w / (dt * w + 2 * z), i = 1 / (dt * e) - 1; return [e, 1 / (1 + (i * i) / ((1 + i) * 4 * z * z))]; };
class World {
  constructor(g) { this.g = arr(g); this.timestep = 1 / 60; this.integrationParameters = {}; this.B = []; this.J = []; this.C = []; this.pairs = null; this.cache = new Map(); }
  createRigidBody(d) { const b = new Body(d); b.id = this.B.length; this.B.push(b); return b; }
  createCollider(d, b) { const c = { ...d, b: b || null, id: World.n = (World.n || 0) + 1 }; this.C.push(c); this.pairs = null; return c; } removeCollider(c) { this.C.splice(this.C.indexOf(c), 1); this.pairs = null; for (const k of this.cache.keys()) if (k.startsWith(c.id + ':') || k.includes(':' + c.id + ':')) this.cache.delete(k); }
  createImpulseJoint(d, a, b) {
    if (d.t === 'fixed') { const s = b.s; s.parts.push(...a.s.parts); a.s = s; s.build(); this.S = null; return { fixed: true }; }
    const j = new Joint(d.t, d, a, b); if (d.t === 'spring') Object.assign(j, { rest: d.rest, k: d.k, c: d.c }); this.J.push(j); return j; }
  removeImpulseJoint(j) { const i = this.J.indexOf(j); if (i >= 0) this.J.splice(i, 1); }

  step() {
    const n = World.SUB || 6, dt = this.timestep / n, S = [...new Set(this.B.map((b) => b.s))], iters = World.IT || 2, gv = mul(this.g, dt), K = this.contacts(dt);
    for (let sub_ = 0; sub_ < n; sub_++) {
      for (const s of S) s.v = add(s.v, gv); const R = this.J.map((j) => this.build(j, dt)); for (const c of K) this.prepare(c, dt);
      for (let i = 0; i < iters; i++) { for (const r of R) this.solve(r, true); for (const c of K) this.touch(c, true); }
      for (const s of S) { s.x = add(s.x, mul(s.v, dt)); const q = s.q, w = s.w, d = qm([w[0] * dt * 0.5, w[1] * dt * 0.5, w[2] * dt * 0.5, 0], q), r = [q[0] + d[0], q[1] + d[1], q[2] + d[2], q[3] + d[3]], l = Math.hypot(...r); s.q = r.map((v) => v / l); s.R = cols(s.q); }
      for (const r of R) this.solve(r, false); for (const c of K) this.touch(c, false);
    }
    for (const s of S) s.sync();
  }
  /** Wiersze jednego stawu: silniki PD, więz kulisty (macierz 3×3), osie zawiasu, granice kątów. */
  build(j, dt) {
    const a = j.a.s, b = j.b.s, r = { a, b, m: [], l: [] }, q1 = qm(a.q, j.q1), R = cols(q1), e = qm(qc(q1), b.q); if (e[3] < 0) for (let i = 0; i < 4; i++) e[i] = -e[i];
    const r1 = rot(a.R, sub(j.A, a.c)), r2 = rot(b.R, sub(j.B, b.c)), p = sub(add(b.x, r2), add(a.x, r1)), ang = (ax) => { const u = tm(a.ii, ax), w = tm(b.ii, ax); return { ax, u, w, k: dot(ax, u) + dot(ax, w), imp: 0 }; };
    if (j.t === 'spring') { const d = len(p) || 1e-9, n = mul(p, 1 / d), x1 = cross(r1, n), x2 = cross(r2, n), u = tm(a.ii, x1), w = tm(b.ii, x2), g = 1 / (dt * (dt * j.k + j.c)); r.s = { n, x1, x2, u, w, g, inv: 1 / (a.im + b.im + dot(u, x1) + dot(w, x2) + g), rhs: (d - j.rest) * (j.k / (dt * j.k + j.c)), imp: 0 }; return r; }
    if (j.t !== 'free') for (const i of j.t === 'hinge' ? [0] : [0, 1, 2]) { const M = j.M[i]; if (M.s <= 0 && M.d <= 0) continue; const o = ang(R[i]), h = dt * M.s + M.d; let x = 2 * Math.asin(clamp(e[i], -1, 1)) - M.t; x -= 2 * Math.PI * Math.round(x / (2 * Math.PI)); o.g = 1 / (dt * h); o.inv = 1 / (o.k + o.g); o.rhs = (x * M.s) / h - M.v; o.max = M.f * dt; r.m.push(o); }
    const E = 1 / dt;
    if (j.t !== 'free') {
      let K = null; if (j.t === 'hinge') { // dwie osie zablokowane: najpierw obrót, potem punkt w układzie, w którym tych osi już nie ma
        r.h = [1, 2].map((i) => { const c = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; return c && { ...ang(DIFF(q1, b.q, i, e)), e: e[i] * E }; }); const [A, B] = r.h, f = dot(A.ax, tm(a.ii, B.ax)) + dot(A.ax, tm(b.ii, B.ax)), D = A.k * B.k - f * f; r.hi = [B.k / D, -f / D, A.k / D]; }
      const im = a.im + b.im, C = (rr, ii) => { const c = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((x) => cross(tm(ii, cross(rr, x)), rr)); return c; }, k1 = C(r1, a.ii), k2 = C(r2, b.ii); K = [im + k1[0][0] + k2[0][0], k1[0][1] + k2[0][1], k1[0][2] + k2[0][2], im + k1[1][1] + k2[1][1], k1[1][2] + k2[1][2], im + k1[2][2] + k2[2][2]];
      r.r1 = r1; r.r2 = r2; r.K = inv3(...K); r.p = mul(p, E);
    }
    for (let i = 0; i < 3; i++) { const L = j.L[i]; if (!L) continue; const x = e[i], w = e[3]; let h = Math.atan2(L.c * x - L.s * w, L.c * w + L.s * x); if (Math.abs(h) > Math.PI / 2) h -= Math.sign(h) * Math.PI; h *= 2; if (Math.abs(h) < L.h) continue; const o = ang(R[i]); o.inv = 1 / o.k; o.side = Math.sign(h); o.rhs = clamp((h - o.side * L.h) * E, -MAXC, MAXC); r.l.push(o); }
    return r;
  }
  solve(r, bias) {
    const { a, b } = r;
    if (r.s) { const s = r.s, d = dot(s.n, sub(b.v, a.v)) + dot(s.x2, b.w) - dot(s.x1, a.w), q = s.inv * (d + s.rhs - s.g * s.imp); s.imp += q; a.v = add(a.v, mul(s.n, q * a.im)); a.w = add(a.w, mul(s.u, q)); b.v = sub(b.v, mul(s.n, q * b.im)); b.w = sub(b.w, mul(s.w, q)); return; }
    for (const o of r.m) { const d = dot(o.ax, sub(b.w, a.w)), t = clamp(o.imp + o.inv * (d + o.rhs - o.g * o.imp), -o.max, o.max), q = t - o.imp; o.imp = t; a.w = add(a.w, mul(o.u, q)); b.w = sub(b.w, mul(o.w, q)); }
    for (let pass = r.h ? World.HP || 2 : 1; pass > 0; pass--) {
      if (r.h) { const [A, B] = r.h, w = sub(b.w, a.w), x = dot(A.ax, w) + (bias ? A.e : 0), y = dot(B.ax, w) + (bias ? B.e : 0), I = r.hi, s = I[0] * x + I[1] * y, t = I[1] * x + I[2] * y; a.w = add(a.w, add(mul(A.u, s), mul(B.u, t))); b.w = sub(b.w, add(mul(A.w, s), mul(B.w, t))); }
      if (r.K) { let d = sub(add(b.v, cross(b.w, r.r2)), add(a.v, cross(a.w, r.r1))); if (bias) d = add(d, r.p); const J = tm(r.K, d); a.v = add(a.v, mul(J, a.im)); a.w = add(a.w, tm(a.ii, cross(r.r1, J))); b.v = sub(b.v, mul(J, b.im)); b.w = sub(b.w, tm(b.ii, cross(r.r2, J))); }
    }
    for (const o of r.l) { const d = dot(o.ax, sub(b.w, a.w)) + (bias ? o.rhs : 0); let t = o.imp + o.inv * d; t = o.side > 0 ? Math.max(0, t) : Math.min(0, t); const q = t - o.imp; o.imp = t; a.w = add(a.w, mul(o.u, q)); b.w = sub(b.w, mul(o.w, q)); }
  }

  // ---------------------------------------------------------------- STYKI: części ciała między sobą i z przeszkodami
  contacts(dt) {
    const out = [], C = this.C; if (!this.pairs) { this.pairs = []; for (let i = 0; i < C.length; i++) for (let k = i + 1; k < C.length; k++) { const a = C[i], b = C[k]; if (!a.b && !b.b) continue; if (a.b && b.b && a.b.s === b.b.s) continue; if ((a.g >>> 16) & b.g & 0xffff && (b.g >>> 16) & a.g & 0xffff) this.pairs.push(a.b ? [a, b] : [b, a]); } }
    for (const c of C) { const s = c.b && c.b.s; if (s) { const at = (v) => add(s.x, rot(s.R, sub(v, s.c))); c.w = at(c.c); c.ax = s.R[c.axis]; } else c.w = c.c; }
    for (const [a, b] of this.pairs) { if (b.cyl ? Math.hypot(a.w[0] - b.w[0], a.w[2] - b.w[2]) > a.R + b.r + 0.1 : len(sub(a.w, b.w)) > a.R + b.R + 0.03) continue; for (const q of b.cyl ? post(a, b) : a.half || b.half ? plank(a, b) : caps(a, b)) { if (q.d > 0.02) continue; const key = a.id + ':' + b.id + ':' + q.k, old = this.cache.get(key); out.push({ ...q, a: a.b.s, b: b.b && b.b.s, mu: Math.sqrt(0) || (a.f + b.f) / 2, key, imp: old ? old.imp : 0, ft: [0, 0] }); } }
    this.cache.clear(); for (const c of out) { this.cache.set(c.key, c); const [e, m] = soft(c.b ? 30 : 60, 10, dt); c.e = e; c.soft = m; c.la = rot([[c.a.R[0][0], c.a.R[1][0], c.a.R[2][0]], [c.a.R[0][1], c.a.R[1][1], c.a.R[2][1]], [c.a.R[0][2], c.a.R[1][2], c.a.R[2][2]]], sub(c.p, c.a.x)); c.x0 = c.a.x; c.y0 = c.b && c.b.x; const t = Math.abs(c.n[0]) > 0.7 ? [0, 1, 0] : [1, 0, 0]; c.t1 = cross(c.n, t); c.t1 = mul(c.t1, 1 / len(c.t1)); c.t2 = cross(c.n, c.t1); } return out;
  }
  /** `n` wskazuje od b do a. */
  prepare(c, dt) {
    const { a, b } = c, r1 = sub(c.p, c.x0), r2 = b && sub(c.p, c.y0); c.r1 = r1; c.r2 = r2; const k = (n) => { const x = cross(r1, n), u = tm(a.ii, x); let m = a.im + dot(u, x), y = null, w = null; if (b) { y = cross(r2, n); w = tm(b.ii, y); m += b.im + dot(w, y); } return { n, x, u, y, w, inv: 1 / m }; };
    if (!c.N) { c.N = k(c.n); c.T = [k(c.t1), k(c.t2)]; } const mv = b ? sub(sub(a.x, c.x0), sub(b.x, c.y0)) : sub(a.x, c.x0), d = c.d + dot(mv, c.n); c.rhs0 = Math.max(0, d) / dt; c.rhs = c.rhs0 + clamp((d + 0.005) * c.e, -MAXC, 0); this.hit(c, c.N, c.imp);
  }
  hit(c, k, q) { const { a, b } = c; a.v = add(a.v, mul(k.n, q * a.im)); a.w = add(a.w, mul(k.u, q)); if (b) { b.v = sub(b.v, mul(k.n, q * b.im)); b.w = sub(b.w, mul(k.w, q)); } }
  rel(c, k) { const { a, b } = c; let d = dot(k.n, a.v) + dot(k.x, a.w); if (b) d -= dot(k.n, b.v) + dot(k.y, b.w); return d; }
  touch(c, bias) {
    if (!bias) c.T.forEach((k, i) => { const m = c.mu * c.imp, t = clamp(c.ft[i] - k.inv * this.rel(c, k), -m, m); this.hit(c, k, t - c.ft[i]); c.ft[i] = t; });
    const s = bias ? c.soft : 1, t = Math.max(0, s * (c.imp - c.N.inv * (this.rel(c, c.N) + (bias ? c.rhs : c.rhs0)))); this.hit(c, c.N, t - c.imp); c.imp = t;
  }
}
/** Wiersz Jacobiego blokady osi zawiasu: pochodna części urojonej obrotu względnego po prędkości kątowej. */
function DIFF(q1, q2, i, e) { // e = conj(q1)·q2; de = ½·conj(q1)·ω·q2
  const o = [0, 0, 0], s = Math.sign(q1[0] * q2[0] + q1[1] * q2[1] + q1[2] * q2[2] + q1[3] * q2[3]) || 1; for (let k = 0; k < 3; k++) { const w = [0, 0, 0, 0]; w[k] = 0.5 * s; o[k] = qm(qm(qc(q1), w), q2)[i]; } return o;
}
/** Najbliższe punkty dwóch odcinków (środek, oś, połowa długości). */
function near(a, ha, b, hb) { const d = sub(a.w, b.w), e = dot(a.ax, b.ax), f = dot(d, a.ax), g = dot(d, b.ax), D = 1 - e * e; let s = D > 1e-5 ? clamp((e * g - f) / D, -ha, ha) : 0, t = clamp(g + e * s, -hb, hb); s = clamp(e * t - f, -ha, ha); return [add(a.w, mul(a.ax, s)), add(b.w, mul(b.ax, t)), s, t]; }
function caps(a, b) { const [p, q] = near(a, a.h, b, b.h), d = sub(p, q), l = len(d); if (l < 1e-6) return []; const n = mul(d, 1 / l); return [{ k: 0, n, d: l - a.r - b.r, p: add(q, mul(n, b.r + (l - a.r - b.r) / 2)) }]; }
/** Narta jako długie płaskie pudełko: promień zależy od kierunku, więc liczy się szerokość i grubość. */
function plank(a, b) {
  const H = (c) => (c.half ? c.half[2] : c.h), sup = (c, n) => (c.half ? Math.abs(dot(c.b.s.R[0], n)) * c.half[0] + Math.abs(dot(c.b.s.R[1], n)) * c.half[1] : c.r), out = [], ends = [], ha = H(a), hb = H(b), e = dot(a.ax, b.ax);
  // osie rozdzielające: boki i wierzchy obu brył
  const [p0, q0, s0] = near(a, ha, b, hb); let N = [sub(p0, q0)]; for (const c of [a, b]) if (c.half) N.push(c.b.s.R[0], c.b.s.R[1]); let best = -1e9, n = null, dd = sub(p0, q0); for (let v of N) { const l = len(v); if (l < 1e-5) continue; v = mul(v, 1 / l); let g = dot(dd, v); if (g < 0) { v = mul(v, -1); g = -g; } const sep = g - sup(a, v) - sup(b, v); if (sep > best) { best = sep; n = v; } } if (!n) return out;
  ends.push([s0, 0]); if (a.half && b.half && Math.abs(e) > 0.9) { const off = dot(sub(b.w, a.w), a.ax), lo = Math.max(-ha, off - hb), hi = Math.min(ha, off + hb); if (hi > lo) ends.splice(0, 1, [lo, 1], [hi, 2]); }
  for (const [s, k] of ends) { const p = add(a.w, mul(a.ax, s)), t = clamp(dot(sub(p, b.w), b.ax), -hb, hb), q = add(b.w, mul(b.ax, t)), d = dot(sub(p, q), n) - sup(a, n) - sup(b, n); out.push({ k, n, d, p: add(q, mul(n, sup(b, n) + d / 2)) }); } return out;
}
/** Przeszkoda: pionowy walec. Styka się z nim koniec i najbliższy punkt kapsuły. */
function post(a, c) {
  const h = a.half ? a.half[2] : a.h, r = a.half ? 0.03 : a.r, out = [], top = c.w[1] + c.hh, hx = a.ax[0], hz = a.ax[2], q = hx * hx + hz * hz, s = q > 1e-6 ? clamp(-((a.w[0] - c.w[0]) * hx + (a.w[2] - c.w[2]) * hz) / q, -h, h) : 0;
  for (const [t, k] of [[-h, 0], [h, 1], [s, 2]]) { const p = add(a.w, mul(a.ax, t)), dx = p[0] - c.w[0], dz = p[2] - c.w[2], l = Math.hypot(dx, dz) || 1e-6, side = l - c.r, up = p[1] - top; let n, d; if (up > 0 && side > 0) { const g = Math.hypot(up, side); n = [(dx / l) * (side / g), up / g, (dz / l) * (side / g)]; d = g - r; } else if (up > side) { n = [0, 1, 0]; d = up - r; } else { n = [dx / l, 0, dz / l]; d = side - r; } out.push({ k, n, d, p: sub(p, mul(n, r)) }); } return out;
}

const V3 = (v) => (Array.isArray(v) ? v : arr(v));
const col = (o) => ({ c: [0, 0, 0], f: 0.5, g: 0xffffffff, ...o, setTranslation(x, y, z) { this.c = [x, y, z]; return this; }, setDensity() { return this; }, setFriction(f) { this.f = f; return this; }, setRestitution() { return this; }, setRestitutionCombineRule() { return this; }, setCollisionGroups(g) { this.g = g; return this; } });
const RAPIER = {
  init: async () => {}, World, CoefficientCombineRule: { Min: 1 }, MotorModel: { ForceBased: 1 }, SphericalImpulseJoint: class { configureMotorModel() {} },
  RigidBodyDesc: { dynamic: () => ({ setAdditionalMassProperties(m, c, I) { this.m = m; this.c = arr(c); this.I = arr(I); return this; }, setCanSleep() { return this; }, setLinearDamping() { return this; }, setAngularDamping() { return this; } }) },
  ColliderDesc: { capsule: (h, r) => col({ h, r, R: h + r, axis: 1 }), cuboid: (x, y, z) => col({ half: [x, y, z], R: Math.hypot(x, y, z), axis: 2 }), cylinder: (hh, r) => col({ cyl: true, hh, r, R: 1e9 }) },
  JointData: { spherical: (a, b) => ({ t: 'ball', a: V3(a), b: V3(b) }), revolute: (a, b) => ({ t: 'hinge', a: V3(a), b: V3(b) }), fixed: () => ({ t: 'fixed' }), generic: (a, b) => ({ t: 'free', a: V3(a), b: V3(b) }), spring: (rest, k, c, a, b) => ({ t: 'spring', rest, k, c, a: V3(a), b: V3(b) }) },
};
// body.js przepina metody silników z prototypu stawu kulistego; tutaj każdy staw ma już własne
for (const f of ['configureMotorModel', 'configureMotor', 'setMotorMaxForce']) RAPIER.SphericalImpulseJoint.prototype[f] = Joint.prototype[f];
if (process.env.SUB) World.SUB = +process.env.SUB; if (process.env.IT) World.IT = +process.env.IT;
export default RAPIER;
