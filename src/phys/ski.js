// SkiPhysics: narta jako sprężysta belka. Środek trzyma but, a przód i tył to po kilka mas połączonych sztywnością zginania i skręcania.
// Promień skrętu nie jest nigdzie zadany: wynika z taliowania, ugięcia i kąta, pod jakim narta stoi na śniegu.
import * as THREE from 'three';
import { clamp } from '../util.js';
import { DT } from './body.js';
import { SNOW } from './snowsurface.js';
import { SKI, ZS, NS, ROCK } from './skigeo.js';
import { SkiContactSolver, POINTS } from './contact.js';

/** Odwrotność macierzy 2 × 2 albo 3 × 3. */
function inv(A) { const n = A.length, M = A.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]); for (let i = 0; i < n; i++) { const p = M[i][i]; for (let j = 0; j < 2 * n; j++) M[i][j] /= p; for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i]; for (let j = 0; j < 2 * n; j++) M[k][j] -= f * M[i][j]; } } return M.map((r) => r.slice(n)); }
/** Belka utwierdzona w bucie: `at` to numery przekrojów. Zwraca macierz sztywności, masy i podatność na skręcanie. */
function beam(at, z0) {
  const a = at.map((i) => Math.abs(ZS[i] - z0)), L = Math.max(...a), EI = (s) => SKI.EI + (SKI.EIt - SKI.EI) * (s / L), GJ = (s) => SKI.GJ + (SKI.GJt - SKI.GJ) * (s / L), N = 200;
  const F = a.map((p) => a.map((q) => { const e = Math.min(p, q); let s = 0; for (let k = 0; k < N; k++) { const x = ((k + 0.5) / N) * e; s += ((p - x) * (q - x)) / EI(x); } return (s * e) / N; })), T = a.map((p) => a.map((q) => { const e = Math.min(p, q); let s = 0; for (let k = 0; k < N; k++) s += 1 / GJ(((k + 0.5) / N) * e); return (s * e) / N; }));
  return { at, K: inv(F), T, m: at.map((i) => (i === 0 ? 0.14 : 0.24) * SKI.mass) };
}
export const BEAMS = [beam([2, 1, 0], SKI.clampF), beam([5, 6], SKI.clampR)];
const CURVE = BEAMS.map(({ at }, h) => inv(at.map((i) => { const s = Math.abs(ZS[i] - (h ? SKI.clampR : SKI.clampF)); return at.map((_, p) => s ** (p + 2)); })));

const V = () => new THREE.Vector3(), solver = new SkiContactSolver();

export class SkiPhysics {
  /** `i`: numer bryły narty. Tablice opisują siedem przekrojów i służą też podglądowi fizyki, śladom na śniegu i wyglądowi narty. */
  constructor(i) { const A = () => new Float64Array(NS), L = () => Array.from({ length: NS }, V); Object.assign(this, { i, slipS: A(), bend: A(), bv: A(), twist: A(), dip: A(), FN: A(), FS: A(), FD: A(), psi: A(), on: A(), FD0: A(), FY: A(), g: Array.from({ length: NS }, () => ({})), pt: L(), nn: L(), ll: L(), tt: L(), n: V(), F: V(), shape: new Float32Array(5), kF: 1, kR: 1 }); this.reset(); }
  reset() { for (const a of [this.slipS, this.bend, this.bv, this.twist, this.FN, this.FS, this.FD, this.on, this.dip, this.FD0, this.FY]) a.fill(0); Object.assign(this, { load: 0, loadS: 0, edge: 0, lat: 0, vLat: 0, vLong: 0, cop: 0, wall: 0, wallV: 0, sink: 0, alt: 0, pow: 0, box: null, side: false, front: 0, rear: 0, energy: 0 }); this.n.set(0, 1, 0); }

  /** Jeden krok: kontakt w przekrojach, ruch belki i siły przekazane na but. `k`: cechy nart, `sp`: prędkość jazdy. */
  apply(B, world, k, sp) {
    solver.begin(this, B); solver.float = k.float; solver.detect(this, world, sp); this.kF = k.flexF; this.kR = k.flexR; this.flex(BEAMS[0], k.flexF, k.damp); this.flex(BEAMS[1], k.flexR, k.damp); // nacisk śniegu i ugięcie liczone razem, niejawnie, więc sztywny śnieg nie rozchwieje narty
    solver.solve(this, k); this.warp(BEAMS[0], k.flexF); this.warp(BEAMS[1], k.flexR); this.front = this.bend[0]; this.rear = this.bend[NS - 1]; solver.deliver(this, B); return this.load;
  }
  /** Nachylenie wygiętej narty w przekroju `s`. */
  slope(s) { const b = this.bend, a = s === 0 ? 0 : s - 1, c1 = s === NS - 1 ? s : s + 1, u = (i) => ROCK[i] * (i ? 1 : 0.2) + b[i]; return (u(c1) - u(a)) / (ZS[c1] - ZS[a]); }
  /** Energia sprężysta zmagazynowana w ugiętej narcie (J): przy wybiciu wraca do narciarza. */
  spring() { let E = 0; BEAMS.forEach(({ at, K }, h) => { const q = 0.5 * (h ? this.kR : this.kF); for (let a = 0; a < at.length; a++) for (let d = 0; d < at.length; d++) E += q * K[a][d] * this.bend[at[a]] * this.bend[at[d]]; }); return E; }
  /** Kształt wygiętej narty dla obrazu: współczynniki krzywej przechodzącej dokładnie przez przekroje belki, przód s²(a + bs + cs²), tył s²(a + bs), gdzie s to odległość od buta. */
  curve() { const c = this.shape, u = this.bend; for (let a = 0; a < 3; a++) c[a] = CURVE[0][a][0] * u[2] + CURVE[0][a][1] * u[1] + CURVE[0][a][2] * u[0]; for (let a = 0; a < 2; a++) c[3 + a] = CURVE[1][a][0] * u[5] + CURVE[1][a][1] * u[6]; return c; }
  /** Drgania i ugięcie jednej połowy narty. `kf`: twardość tej połowy względem narty wzorcowej, `dz`: jak szybko gasną drgania. */
  flex(b, kf, dz) {
    const { at, K, m } = b, N = at.length, TH = 0.55, u = this.bend, w = this.bv, A = _A, R = _R, act = at.map((s) => POINTS[s].on), C = SKI.zeta * dz;
    for (let pass = 0; pass < 3; pass++) {
      for (let a = 0; a < N; a++) { const s = at[a], q0 = POINTS[s]; let rhs = (m[a] / DT) * w[s]; for (let d = 0; d < N; d++) { const kad = K[a][d] * kf, g = C * kad + TH * DT * kad; A[a][d] = TH * g; rhs -= kad * u[at[d]] + (1 - TH) * g * w[at[d]]; } A[a][a] += m[a] / DT; if (act[a]) { A[a][a] += q0.cy * q0.cy * (q0.cn + DT * q0.kn); rhs += q0.cy * q0.N0 + this.FY[s]; } R[a] = rhs; }
      for (let a = 0; a < N; a++) for (let e = a + 1; e < N; e++) { const h = A[e][a] / A[a][a]; for (let d = a; d < N; d++) A[e][d] -= h * A[a][d]; R[e] -= h * R[a]; } for (let a = N - 1; a >= 0; a--) { let x = R[a]; for (let d = a + 1; d < N; d++) x -= A[a][d] * _w[d]; _w[a] = x / A[a][a]; }
      let ok = true; for (let a = 0; a < N; a++) { const q0 = POINTS[at[a]]; if (!act[a]) { q0.N = 0; continue; } q0.N = q0.N0 - q0.cy * (q0.cn + DT * q0.kn) * _w[a]; if (q0.N < 0) { q0.N = 0; act[a] = false; ok = false; } else q0.N = Math.min(q0.N, SNOW.nMax); } if (ok) break;
    }
    for (let a = 0; a < N; a++) { let R0 = 0; for (let d = 0; d < N; d++) { const s = at[d], wm = TH * _w[d] + (1 - TH) * w[s]; R0 += kf * K[a][d] * (u[s] + TH * DT * wm + C * wm); } this.FD0[at[a]] = R0; }
    for (let a = 0; a < N; a++) { const s = at[a]; u[s] = clamp(u[s] + DT * (TH * _w[a] + (1 - TH) * w[s]), -0.14, 0.36); w[s] = clamp(_w[a], -8, 8); }
  }
  /** Skręcenie wzdłuż osi: dziób i piętka kładą się bardziej płasko niż środek pod butem. */
  warp(b, kf) { const { at, T: C } = b, soft = 1 / Math.sqrt(kf); for (let a = 0; a < at.length; a++) { let th = 0; for (let d = 0; d < at.length; d++) th += C[a][d] * POINTS[at[d]].roll; this.twist[at[a]] += (clamp(th * soft, -0.35, 0.35) - this.twist[at[a]]) * SKI.tors; } for (const s of at) this.FY[s] = POINTS[s].fx; }
}
const _A = [0, 1, 2].map(() => new Float64Array(3)), _R = new Float64Array(3), _w = new Float64Array(3);
