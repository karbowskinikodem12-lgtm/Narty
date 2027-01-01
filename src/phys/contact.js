// SkiContactSolver: styk nart ze śniegiem. Każda narta ma siedem przekrojów (dziób, dwa z przodu, dwa pod butem, dwa z tyłu),
// a w każdym lewą i prawą krawędź. Dla każdego punktu solver zna miejsce, normalną, zagłębienie, prędkość względną, nacisk i tarcie.
// Tu jest też kontakt samego ciała ze śniegiem przy upadku i z siatką ochronną.
import * as THREE from 'three';
import { clamp, smooth } from '../util.js';
import { DT } from './body.js';
import { SNOW, snowAt, pressure, grip, plough, glide } from './snowsurface.js';
import { ZS, NS, HW, DW, ROCK, TIP, TAIL } from './skigeo.js';

const V = () => new THREE.Vector3(), X = V(), Y = V(), Z = V(), c = V(), r = V(), v = V(), n = V(), t = V(), l = V(), F = V(), T = V(), f = V(), f0 = V(), _t = V(), P1 = {}, P2 = {};
/** Robocze dane siedmiu punktów kontaktu; korzysta z nich też belka narty. */
export const POINTS = Array.from({ length: NS }, () => ({ on: false, n: V(), r: V(), v: V(), snow: {}, N0: 0, kn: 0, cn: 0, cy: 1, N: 0, fx: 0, tilt: 0, roll: 0, gap: 0, share: 0 }));

const SIDE = 0.7; // szerokość skarpy z boku skoczni (tak samo rysowana w props.js)
/** Bok i czoło skoczni to strome ściany: punkt bliżej ściany niż wierzchu jest wypychany prostopadle do niej, a nie na górę. */
export function wallOf(g, y, R, out) {
  const m = g.ramp; if (!m || m.mound || m.arc) return 0; const k = clamp(g.u / m.L, 0, 1), top = m.box ? g.add : m.H * k * k, w = Math.abs(g.v), up = g.h - g.add + top - y; if (top < 0.4 || up < 0.06) return 0;
  const sl = m.box ? 1e3 : top / SIDE, q = Math.hypot(sl, 1), over = up * g.ny + R, side = ((m.W / 2 - w) * sl + up) / q + R, face = m.L - g.u + R, pen = Math.min(side, face); if (pen <= 0 || (w < m.W / 2 && pen > over * 0.8)) return 0;
  if (side <= face) { const a = g.v < 0 ? -1 : 1; out.set((Math.cos(m.yaw) * a * sl) / q, 1 / q, (-Math.sin(m.yaw) * a * sl) / q); } else out.set(-Math.sin(m.yaw), 0, -Math.cos(m.yaw)); return pen;
}

/** Szeroka narta ma większą powierzchnię, więc ten sam puch ugina się pod nią mniej. Na twardym śniegu szerokość nie zmienia nacisku. */
const floated = (snow, k) => { snow.k *= 1 + snow.pow * (k - 1); return snow; };

export class SkiContactSolver {
  float = 1;
  /** Układ narty `S` w tym kroku; od nowa liczy sumę sił (F) i momentów (T) względem środka układu buta. */
  begin(S, B) { const i = S.i, q = B.q[i]; this.q = q; this.p = B.p[i]; this.V0 = B.v[i]; this.W = B.o[i]; X.set(1, 0, 0).applyQuaternion(q); Y.set(0, 1, 0).applyQuaternion(q); Z.set(0, 0, 1).applyQuaternion(q); F.set(0, 0, 0); T.set(0, 0, 0); S.box = null; S.wall = S.wallV = 0; S.side = false; S.sink = 0; }
  push() { F.add(f); T.add(_t.crossVectors(r, f)); }

  /** 1. Gdzie narta dotyka śniegu: zagłębienie obu krawędzi, prędkość względna i nacisk bez uwzględnienia ruchu belki. */
  detect(S, world, sp) {
    for (let s = 0; s < NS; s++) {
      const P = POINTS[s]; P.on = false; P.N = P.fx = P.roll = 0; c.copy(this.p).addScaledVector(Z, ZS[s]).addScaledVector(Y, ROCK[s] + S.bend[s]); const g = world.ground(c.x, c.z, S.g[s]); n.set(g.nx, g.ny, g.nz); r.copy(c).sub(this.p); v.crossVectors(this.W, r).add(this.V0).addScaledVector(Y, S.bv[s]);
      let gap = (g.h - c.y) * g.ny, bx = g.ramp?.box ? g.ramp : null; S.pt[s].copy(c); S.nn[s].copy(n);
      // bok boksu albo poręczy to ścianka: narta, która w nią wjedzie, jest odpychana w bok i dalej jedzie po śniegu obok
      if (bx && gap > 0.13) { _t.set(Math.cos(bx.yaw), 0, -Math.sin(bx.yaw)).multiplyScalar(g.v < 0 ? -1 : 1); f.copy(_t).multiplyScalar(clamp(16000 * (bx.W / 2 - Math.abs(g.v)) - 160 * v.dot(_t), 0, 1500)); this.push(); S.side = true; gap -= g.add * g.ny; bx = null; }
      const wp = bx || !g.ramp ? 0 : wallOf(g, c.y, 0, _t); if (wp) { S.wall = Math.max(S.wall, g.h - c.y); if (_t.y > 0) S.wallV = Math.max(S.wallV, -v.dot(_t)); /* tylko boki: czoło progu muskają piętki przy wybiciu */ f.copy(_t).multiplyScalar(clamp(16000 * Math.min(wp, 0.12) - 160 * v.dot(_t), 0, 2500)); this.push(); S.side = true; continue; }
      if (s === 3) S.alt = clamp(-gap, -0.1, 3); if (gap < -0.12) continue; if (g.h - c.y > 0.42 && Y.y > 0.3) S.wall = Math.max(S.wall, g.h - c.y);
      const cy = Y.dot(n), tilt = clamp(X.dot(n) + S.twist[s] * cy, -1, 1), snow = floated(snowAt(g, bx, sp, P.snow), this.float), vb = v.dot(n) - S.bv[s] * cy, h = HW[s] * tilt; pressure(snow, gap + h, vb, P1); pressure(snow, gap - h, vb, P2); // lewa i prawa krawędź
      if (P1.N + P2.N <= 0 && gap < -0.03) continue; if (bx) S.box = bx;
      P.on = true; P.gap = gap; P.cy = cy; P.tilt = tilt; P.N0 = P1.N + P2.N; P.kn = P1.kn + P2.kn; P.cn = P1.cn + P2.cn; P.share = (P2.N - P1.N) / Math.max(1, P1.N + P2.N); P.n.copy(n); P.r.copy(r); P.v.copy(v);
    }
    for (const s of [3, 4]) { const P = POINTS[s]; if (P.on) P.N = clamp(P.N0, 0, SNOW.nMax); } // pod butem narta się nie ugina
  }

  /** 2. Tarcie w płaszczyźnie śniegu, zawsze ograniczone naciskiem, i siły, które trafiają na but. Bez kontaktu nie ma tarcia. */
  solve(S, k) {
    let load = 0, lat = 0, cop = 0, sv = 0, sl = 0, e0 = 0, pw = 0; S.n.set(0, 0, 0);
    for (let s = 0; s < NS; s++) {
      const P = POINTS[s], N = P.N, mid = s === 3 || s === 4; S.FN[s] = N; S.on[s] = N > 0 ? 1 : 0;
      if (N <= 0) { S.slipS[s] *= 0.8; S.FS[s] = S.FD[s] = 0; if (!mid) { f.copy(Y).multiplyScalar(S.FD0[s]); r.copy(Z).multiplyScalar(ZS[s]); this.push(); } continue; } // bez śniegu działa tylko sprężystość odbijającej narty
      const { snow, tilt, cy } = P, z = ZS[s], ed = Math.asin(Math.min(1, Math.abs(tilt))); n.copy(P.n); r.copy(P.r); v.copy(P.v);
      S.sink = Math.max(S.sink, P.gap * snow.pow); const dip = P.gap + HW[s] * Math.abs(tilt); if (dip > S.dip[s]) S.dip[s] = dip; // najgłębsze zanurzenie od ostatniej klatki: z niego powstaje rowek
      // linia dociśniętej krawędzi w płaszczyźnie śniegu: taliowanie i ugięcie razem, tym wyraźniej, im więcej nacisku niesie jedna krawędź
      const bite = clamp(-P.share * Math.sign(tilt), 0, 1), psi = -(DW[s] * cy * Math.sign(tilt) + S.slope(s) * tilt) * bite; S.psi[s] = psi;
      f0.copy(Z).negate().addScaledVector(n, Z.dot(n)).normalize(); _t.crossVectors(n, f0); t.copy(f0).multiplyScalar(Math.cos(psi)).addScaledVector(_t, Math.sin(psi)); l.crossVectors(t, n); S.ll[s].copy(l); S.tt[s].copy(t);
      const vl = v.dot(t), vs = v.dot(l), al = Math.abs(vl); grip(snow, ed, vs * tilt >= 0, k); const lim = plough(snow, Math.abs(vs) / (al + 0.8)) * N;
      // boczna siła rowka: sprężysta do granicy tarcia, potem narta się ześlizguje
      let y = S.slipS[s]; y += (vs - (al * y) / SNOW.relax) * DT; let Sd = -(SNOW.ks * y + SNOW.cs * vs); if (Math.abs(Sd) > lim) { Sd = Math.sign(Sd) * lim; y = clamp(-(Sd + SNOW.cs * vs) / SNOW.ks, -0.05, 0.05); } S.slipS[s] = y;
      const D = -(Math.min(1, al * 6) * Math.sign(vl) * (glide(snow, k) + (k.heap || 0) * (1 - 0.5 * snow.ic)) * N + snow.pow * (1.1 + 5 * Math.max(0, P.gap)) * (1 - 0.3 * smooth(8, 20, al)) * vl * 0.42 / k.float); S.FS[s] = Sd; S.FD[s] = D;
      f.copy(n).multiplyScalar(N).addScaledVector(l, Sd).addScaledVector(t, D); const roll = P.share * N * HW[s]; P.roll = roll * cy; load += N; lat += Sd; cop += N * -z; sv += vs * N; sl += vl * N; e0 += tilt * N; pw += snow.pow * N; S.n.addScaledVector(n, N);
      if (!mid) { P.fx = f.dot(Y) - N * cy; f.addScaledVector(Y, -f.dot(Y) + S.FD0[s]); } // część prostopadła do narty przechodzi przez belkę, reszta prosto na but
      this.push(); T.addScaledVector(_t.crossVectors(X, n), roll);
    }
    S.load = load; S.lat = lat; S.loadS += (load - S.loadS) * 0.12; S.F.copy(F); if (load > 1) { S.n.normalize(); S.cop = cop / load; S.vLat = sv / load; S.vLong = sl / load; S.edge = e0 / load; S.pow = pw / load; } else { S.n.set(0, 1, 0); S.vLat = S.vLong = 0; }
  }
  /** 3. Siła i moment na but, przeliczone na środek masy bryły. */
  deliver(S, B) { if (F.lengthSq() <= 1e-6 && !S.side) return; B.force(S.i, F); const m = _t.set(0, 0.05, 0).applyQuaternion(this.q); T.sub(f.crossVectors(m, F)); B.torque(S.i, T); }
}

// punkty ciała, które przy upadku ryją w śniegu: [część, promień, środek]
const SKIN = [[0, 0.15, [0, 0, 0.02]], [1, 0.16, [-0.09, 0.12, 0]], [1, 0.16, [0.09, 0.12, 0]], [2, 0.14, [0, 0.05, 0]], [3, 0.06, [0, -0.3, 0]], [4, 0.06, [0, -0.3, 0]], [5, 0.055, [0, -0.27, 0]], [6, 0.055, [0, -0.27, 0]], [7, 0.075, [0, -0.41, 0]], [8, 0.075, [0, -0.41, 0]]], g0 = {};
/** Kontakt ciała ze śniegiem; zwraca siłę uderzenia tułowia i głowy. */
export function bodyContact(B, world, hit) {
  hit.trunk = hit.limb = 0; hit.at ||= SKIN.map(() => ({ x: 0, z: 0, r: 0, d: 0, on: false })); let q = -1; for (const [i, R, a] of SKIN) {
    const mark = hit.at[++q]; mark.on = false;
    r.set(a[0], a[1], a[2]).applyQuaternion(B.q[i]); c.copy(B.p[i]).add(r); const g = world.ground(c.x, c.z, g0), d = (g.h - c.y) * g.ny + R; if (d <= 0) continue; const wp = g.ramp ? wallOf(g, c.y, R, n) : 0;
    if (wp) { v.crossVectors(B.o[i], r).add(B.v[i]); const vn = v.dot(n), big = i < 3, N = clamp((big ? 26000 : 12000) * Math.min(wp, 0.25) * (1 - 0.75 * clamp(vn * 2.5, 0, 1)) - (big ? 520 : 100) * vn, 0, big ? 9000 : 2200); v.addScaledVector(n, -vn); const sp = v.length(); F.copy(n).multiplyScalar(N); if (sp > 1e-3) F.addScaledVector(v, -Math.min(0.4 * N, sp * (big ? 300 : 40)) / sp); B.force(i, F, c); if (big) hit.trunk += N; else hit.limb += N; continue; }
    Object.assign(mark, { on: true, x: c.x, z: c.z, d, r: Math.sqrt(Math.max(0.0009, R * R - Math.max(0, R - d) ** 2)) }); n.set(g.nx, g.ny, g.nz); v.crossVectors(B.o[i], r).add(B.v[i]); const vn = v.dot(n), big = i < 3, soft = 1 - 0.78 * (g.pw || 0);
    // ubity już śnieg nie odpycha jak sprężyna: przy unoszeniu ciała nacisk szybko znika, więc upadek nie odbija
    const N = clamp((big ? 26000 : 12000) * soft * Math.min(d, 0.25) * (1 - 0.75 * clamp(vn * 2.5, 0, 1)) - (big ? 520 : 100) * vn, 0, big ? 9000 : 2200); v.addScaledVector(n, -vn); const sp = v.length(), fr = Math.min((0.6 + 0.35 * (1 - soft)) * (1 - 0.55 * (g.ic || 0)) * N, sp * (big ? 900 : 90)); F.copy(n).multiplyScalar(N); if (sp > 1e-3) F.addScaledVector(v, -fr / sp); B.force(i, F, c); if (big) hit.trunk += N; else hit.limb += N;
  }
  return hit;
}
// punkty, którymi ciało i narty opierają się o siatkę: [część, promień, miejsce]
const MESH = [[0, 0.15, [0, 0, 0]], [1, 0.17, [0, 0.05, 0]], [2, 0.13, [0, 0.05, 0]], [5, 0.05, [0, -0.25, 0]], [6, 0.05, [0, -0.25, 0]], [9, 0.07, [0, 0, 0]], [10, 0.07, [0, 0, 0]], ...[11, 12].flatMap((i) => [[i, 0.02, [0, 0.03, TIP]], [i, 0.06, [0, 0.1, 0]], [i, 0.02, [0, 0.03, TAIL]]])];
/** Siatka ochronna: miękka, mocno tłumiona przegroda, która wyhamowuje narciarza w bok i nie wyrzuca go z powrotem. `hit` (x, y, z, głębokość) trafia do obrazu siatki. */
export function netContact(B, world, hit, H) {
  const L = world.nets; if (!L) return; const k = world.course, dd = -B.p[0].z; let deep = 0, trunk = 0;
  for (const M of L) { if (dd < M.d0 - 2 || dd > M.d1 + 2 || M.s * (B.p[0].x - k.x(dd)) < k.half(dd) - 0.5) continue; for (const [i, R, a] of MESH) {
    r.set(a[0], a[1], a[2]).applyQuaternion(B.q[i]); c.copy(B.p[i]).add(r); const d = -c.z; if (d < M.d0 || d > M.d1) continue; const tx = k.dx(d), q = 1 / Math.hypot(1, tx), out = (M.s * (c.x - k.x(d)) - k.half(d) - 2.2) * q + R; if (out <= 0 || out > 1.8 || c.y - world.terrain.height(c.x, c.z) > 1.75 + R) continue;
    n.set(-M.s * q, 0, -M.s * tx * q); v.crossVectors(B.o[i], r).add(B.v[i]); const vn = v.dot(n), big = i < 2, hard = smooth(3, 9, -vn), N = clamp((big ? 3000 + 1200 * hard : 1500) * out * (1 - 0.8 * clamp(vn * 2, 0, 1)) - (big ? 320 + 220 * hard : 105) * vn, 0, big ? 5200 + 2300 * hard : 2200); v.addScaledVector(n, -vn); const sp = v.length(); F.copy(n).multiplyScalar(N); if (sp > 1e-3) F.addScaledVector(v, -Math.min(0.25 * N, sp * 60) / sp); B.force(i, F, c); if (big) trunk += N; if (out - R > deep) { deep = out - R; if (H) H.set(c.x, c.y, c.z, deep); }
  } }
  if (trunk > 2600) hit.trunk = Math.max(hit.trunk, trunk * 0.4); return deep;
}
