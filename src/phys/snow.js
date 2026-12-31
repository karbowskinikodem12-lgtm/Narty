// Kontakt nart ze śniegiem. Każda narta ma siedem przekrojów i dwie krawędzie; z docisku, przechylenia
// i poślizgu w tych punktach wynikają: ugięcie, prowadzenie po łuku, ześlizg, hamowanie i zapadanie w puchu.
import * as THREE from 'three';
import { clamp, sat, smooth, lerp } from '../util.js';
import { DT, NP } from './body.js';

// [z (− przód), połowa szerokości, podgięcie dziobu/piętki, sztywność zginania N/m]
const ST = [[-0.88, 0.05, 0.03, 5200], [-0.64, 0.052, 0, 12000], [-0.38, 0.045, 0, 40000], [-0.12, 0.042, 0, 1e6], [0.14, 0.042, 0, 1e6], [0.4, 0.045, 0, 36000], [0.64, 0.051, 0.002, 11000]], NS = ST.length;
/** Zerwanie krawędzi: im szybciej jedzie narta, tym większy poślizg boczny wytrzymuje rowek w śniegu. */
export const SNOW = { v0: 1.2, v1: 3.8, a0: 0.13, a1: 0.32, kin: 0.66, r0: 2.4, r1: 0.08, r2: 0.028, hd: 0.035, hc: 1.6, nc: 9000, dg: 0.35, dg0: 300, dg1: 1100, dg2: 0.7, dg3: 0.95, icP: 0.42, icK: 0.5, icS: 0.35, icG: 0.45, ruP: 0.1, ruG: 0.45 };
export const TIP = ST[0][0], TAIL = ST[NS - 1][0];
const V = () => new THREE.Vector3(), X = V(), Y = V(), Z = V(), c = V(), r = V(), v = V(), n = V(), t = V(), l = V(), F = V(), T = V(), f = V(), f0 = V(), _t = V();

const SIDE = 0.7; // szerokość skarpy z boku skoczni (tak samo rysowana w props.js)
/**
 * Bok i czoło skoczni to strome ściany. Punkt, któremu bliżej do ściany niż do wierzchu, jest wypychany prostopadle do niej,
 * a nie wyrzucany na górę. Zwraca głębokość wejścia (m, z zapasem `R`), kierunek trafia do `out`; 0 oznacza zwykły kontakt od góry.
 */
function wallOf(g, y, R, out) {
  const m = g.ramp; if (!m || m.mound || m.arc) return 0; const k = clamp(g.u / m.L, 0, 1), top = m.box ? g.add : m.H * k * k, w = Math.abs(g.v), up = g.h - g.add + top - y; if (top < 0.4 || up < 0.06) return 0;
  const sl = m.box ? 1e3 : top / SIDE, q = Math.hypot(sl, 1), over = up * g.ny + R, side = ((m.W / 2 - w) * sl + up) / q + R, face = m.L - g.u + R, pen = Math.min(side, face); if (pen <= 0 || (w < m.W / 2 && pen > over * 0.8)) return 0;
  if (side <= face) { const a = g.v < 0 ? -1 : 1; out.set((Math.cos(m.yaw) * a * sl) / q, 1 / q, (-Math.sin(m.yaw) * a * sl) / q); } else out.set(-Math.sin(m.yaw), 0, -Math.cos(m.yaw)); return pen;
}

/** Promień łuku (m) narty postawionej pionowo na krawędzi: im szybciej, tym słabiej zdąży się wygiąć. */
export const turnRadius = (sp) => SNOW.r0 + sp * SNOW.r1 + sp * sp * SNOW.r2;

export class Ski {
  constructor(i) { this.i = i; this.slipS = new Float64Array(NS); this.bend = new Float64Array(NS); this.g = Array.from({ length: NS }, () => ({})); this.load = 0; this.loadS = 0; this.edge = 0; this.lat = 0; this.vLat = 0; this.vLong = 0; this.cop = 0; this.n = V(); this.F = V(); this.wall = 0; this.sink = 0; this.alt = 0; this.box = null; this.front = 0; this.rear = 0; this.dip = new Float64Array(NS); }
  reset() { this.slipS.fill(0); this.bend.fill(0); this.load = this.loadS = this.lat = this.wall = this.cop = 0; this.n.set(0, 1, 0); }

  /** Siły śniegu działające na nartę w jednym kroku symulacji. `k`: cechy nart, `sp`: prędkość jazdy. */
  apply(B, world, k, sp) {
    const i = this.i, q = B.q[i], p = B.p[i], V0 = B.v[i], W = B.o[i]; X.set(1, 0, 0).applyQuaternion(q); Y.set(0, 1, 0).applyQuaternion(q); Z.set(0, 0, 1).applyQuaternion(q); F.set(0, 0, 0); T.set(0, 0, 0);
    let load = 0, latF = 0, cop = 0, sv = 0, sl = 0, sink = 0, wall = 0, box = null, e0 = 0, side = false; this.n.set(0, 0, 0);
    // promień skrętu: narta mocniej dociśnięta i wolniejsza wygina się w ciaśniejszy łuk
    const R = turnRadius(sp) / k.carve;
    for (let s = 0; s < NS; s++) {
      const [z, hw, rock, kb] = ST[s]; c.copy(p).addScaledVector(Z, z).addScaledVector(Y, rock + this.bend[s]); const g = world.ground(c.x, c.z, this.g[s]); n.set(g.nx, g.ny, g.nz);
      let gap = (g.h - c.y) * g.ny, bx = g.ramp?.box ? g.ramp : null;
      // bok boksu albo poręczy to ścianka: narta, która w nią wjedzie, jest odpychana w bok i dalej jedzie po śniegu obok
      if (bx && gap > 0.13) { r.copy(c).sub(p); v.crossVectors(W, r).add(V0); _t.set(Math.cos(bx.yaw), 0, -Math.sin(bx.yaw)).multiplyScalar(g.v < 0 ? -1 : 1); const N = clamp(16000 * (bx.W / 2 - Math.abs(g.v)) - 160 * v.dot(_t), 0, 1500); f.copy(_t).multiplyScalar(N); F.add(f); T.add(_t.crossVectors(r, f)); side = true; gap -= g.add * g.ny; bx = null; }
      const wp = bx || !g.ramp ? 0 : wallOf(g, c.y, 0, _t); if (wp) { wall = Math.max(wall, g.h - c.y); r.copy(c).sub(p); v.crossVectors(W, r).add(V0); const N = clamp(16000 * Math.min(wp, 0.12) - 160 * v.dot(_t), 0, 2500); f.copy(_t).multiplyScalar(N); F.add(f); T.add(_t.crossVectors(r, f)); side = true; this.slipS[s] = 0; this.bend[s] *= 0.93; continue; }
      if (s === 3) this.alt = clamp(-gap, -0.1, 3); if (gap < -0.12) { this.slipS[s] = 0; this.bend[s] *= 0.93; continue; } if (g.h - c.y > 0.42 && Y.y > 0.3) wall = Math.max(wall, g.h - c.y);
      r.copy(c).sub(p); v.crossVectors(W, r).add(V0); const vn = v.dot(n), tilt = X.dot(n), ic = g.ic || 0, ru = g.ru || 0, hard = bx ? 1 : 1 - 0.82 * (g.pw || 0), pow = 1 - hard; if (bx) box = bx;
      // śnieg (twardość) i narta (zginanie) pracują szeregowo; puch unosi mocniej przy większej prędkości
      const ks = (hard > 0.98 ? 9500 : lerp(60, 9500, hard * hard * hard)) * (1 + pow * Math.min(3, sp * sp / 160)), ke = (ks * kb) / (ks + kb), cd = (hard > 0.5 ? 95 : 60) * (ke / ks) * (ke / ks); let N = 0, roll = 0;
      for (const e of [-1, 1]) { const d = Math.min(0.3, gap - e * hw * tilt); if (d <= 0) continue; const u = Math.min(d / SNOW.hd, 5) * hard, w = Math.max(0, ke * d * (1 + u) - cd * vn * sat(d * 60) * (1 + SNOW.hc * u * 0.5)); N += w; roll += w * e * hw; }
      if (N <= 0) { this.slipS[s] = 0; this.bend[s] *= 0.93; continue; } N = Math.min(N, SNOW.nc); const bend = clamp((N / kb), 0, 0.16); this.bend[s] += (bend - this.bend[s]) * 0.25; sink = Math.max(sink, gap * pow);
      // styczna wygiętej narty: przód i tył skręcają do środka łuku
      const edge = Math.min(1, Math.abs(tilt)), dip = gap + hw * edge; if (dip > this.dip[s]) this.dip[s] = dip; /* najgłębsze zanurzenie od ostatniej klatki: z niego powstaje rowek */ const psi = clamp((tilt / R) * -z, -0.35, 0.35); f0.copy(Z).negate().addScaledVector(n, Z.dot(n)).normalize(); _t.crossVectors(n, f0); t.copy(f0).multiplyScalar(Math.cos(psi)).addScaledVector(_t, Math.sin(psi)); l.crossVectors(t, n);
      const vl = v.dot(t), vs = v.dot(l), al = Math.abs(vl), as = Math.abs(vs);
      // przyczepność boczna: płaska narta się ześlizguje, postawiona na krawędzi trzyma, a zerwana hamuje
      const box1 = bx, bite = smooth(0.02, 0.3, edge), peak = box1 ? 0.05 : (lerp(0.16, 2.8, bite) * k.grip * (1 - 0.35 * pow) * (1 - SNOW.icP * ic) * (1 - SNOW.ruP * ru) + 0.35 * pow), kin = box1 ? 0.05 : lerp(0.12, SNOW.kin, smooth(0.02, 0.5, edge)) * (1 - SNOW.icK * ic) + 0.3 * pow + SNOW.dg * smooth(SNOW.dg0, SNOW.dg1, N) * smooth(2, 6, as) * smooth(SNOW.dg2, SNOW.dg3, as / Math.hypot(as, al)) /* narta wbita bokiem przy twardym lądowaniu orze śnieg i hamuje stopy */, sl0 = 1 - SNOW.icS * ic, mu = lerp(peak, kin, Math.max(smooth(SNOW.v0 * sl0, SNOW.v1 * sl0, as), smooth(SNOW.a0 * sl0, SNOW.a1 * sl0, as / (al + 0.8))));
      const gr = 1 + 0.28 * clamp((z / 0.6) * clamp(vl, -1, 1), -1, 1); let y = this.slipS[s]; y += (vs - (al * y) / 0.9) * DT; let S = -gr * (9000 * y + 70 * vs); const lim = mu * N * gr; if (Math.abs(S) > lim) { S = Math.sign(S) * lim; y = clamp(-(S / gr + 70 * vs) / 9000, -0.05, 0.05); } this.slipS[s] = y;
      // poślizg wzdłuż narty: tarcie ślizgu i opór rozgarnianego puchu
      const D = -(Math.min(1, al * 6) * Math.sign(vl) * (box1 ? 0.045 : k.glide * (1 - SNOW.icG * ic) * (1 + SNOW.ruG * ru)) * N + pow * (2.6 + 12 * Math.max(0, gap)) * vl * 0.42);
      f.copy(n).multiplyScalar(N).addScaledVector(l, S).addScaledVector(t, D); F.add(f); T.add(_t.crossVectors(r, f)).addScaledVector(Z, 0); T.addScaledVector(_t.crossVectors(X, n), roll);
      load += N; latF += S; cop += N * -z; sv += vs * N; sl += vl * N; e0 += tilt * N; this.n.addScaledVector(n, N);
    }
    this.load = load; this.loadS += (load - this.loadS) * 0.12; this.lat = latF; this.wall = wall; this.sink = sink; this.box = box; this.F.copy(F); if (load > 1) { this.n.normalize(); this.cop = cop / load; this.vLat = sv / load; this.vLong = sl / load; this.edge = e0 / load; } else { this.n.set(0, 1, 0); this.vLat = this.vLong = 0; }
    this.front = this.bend[0]; this.rear = this.bend[NS - 1];
    if (load > 0 || side) { B.force(i, F); // siła w środku układu buta + moment, przeliczone na środek masy bryły
      const m = _t.set(0, 0.05, 0).applyQuaternion(q); T.sub(f.crossVectors(m, F)); B.torque(i, T); }
    return load;
  }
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
    n.set(-M.s * q, 0, -M.s * tx * q); v.crossVectors(B.o[i], r).add(B.v[i]); const vn = v.dot(n), big = i < 2, N = clamp((big ? 3200 : 1300) * out * (1 - 0.8 * clamp(vn * 2, 0, 1)) - (big ? 420 : 90) * vn, 0, big ? 6000 : 1800); v.addScaledVector(n, -vn); const sp = v.length(); F.copy(n).multiplyScalar(N); if (sp > 1e-3) F.addScaledVector(v, -Math.min(0.25 * N, sp * 60) / sp); B.force(i, F, c); if (big) trunk += N; if (out - R > deep) { deep = out - R; if (H) H.set(c.x, c.y, c.z, deep); }
  } }
  if (trunk > 2600) hit.trunk = Math.max(hit.trunk, trunk * 0.4); return deep;
}
void NP;
