// Podgląd fizyki (Settings → Podgląd fizyki albo klawisz F). Rysuje wprost to, co liczy symulacja: bryły, stawy i ich osie, środek masy i nacisku,
// obszar podparcia, punkty styku każdej narty, siły śniegu, prędkości, krawędzie, ugięcie i skręcenie nart oraz siły działające na ciało.
// Niczego nie zmienia w jeździe: czyta gotowe tablice, a zapis sił w `RiderPhysics` włącza się tylko razem z podglądem.
import * as THREE from 'three';
import { HULL, SKIBOX, NP, TOTAL, G } from './phys/body.js';
import { NS, ZS } from './phys/skigeo.js';

const DEG = 180 / Math.PI, MAX = 5200, V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), d = V(), u = V(), w = V(), o = V(), sh = V();
const C = { hull: [0.45, 0.85, 1], core: [0.25, 0.45, 0.6], joint: [1, 0.85, 0.25], ax: [[1, 0.3, 0.3], [0.35, 1, 0.4], [0.4, 0.55, 1]], com: [1, 1, 1], cop: [1, 0.35, 0.9], sup: [1, 0.35, 0.9], vel: [0.2, 1, 0.9], n: [0.7, 0.7, 0.7], N: [0.3, 1, 0.35], S: [1, 0.55, 0.1], D: [1, 0.2, 0.2], edge: [1, 1, 0.3], ski: [1, 1, 1], g: [0.6, 0.6, 1], aid: [1, 0.1, 0.6], air: [0.5, 0.9, 1], arm: [1, 0.75, 0.4] };
/** Warstwy podglądu: klucz i nazwa przycisku. */
export const LAYERS = [['hull', 'Bryły'], ['joint', 'Stawy'], ['bal', 'Równowaga'], ['ski', 'Styk nart'], ['force', 'Siły']];
const FCOL = { asysta: 'aid', powietrze: 'air', kijki: 'arm', ręce: 'arm', upadek: 'D', obrót: 'cop' };

export class PhysicsView {
  constructor(scene, root) {
    this.on = false; this.show = Object.fromEntries(LAYERS.map(([k]) => [k, true])); this.pos = new Float32Array(MAX * 6); this.col = new Float32Array(MAX * 6); this.n = 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, transparent: true, opacity: 0.95, fog: false, toneMapped: false })); this.lines.frustumCulled = false; this.lines.renderOrder = 50; this.lines.visible = false; scene.add(this.lines);
    const e = (this.el = document.createElement('div')); e.id = 'phys'; e.hidden = true; e.innerHTML = `<div class="pl">${LAYERS.map(([k, n]) => `<button type="button" data-layer="${k}" aria-pressed="true">${n}</button>`).join('')}</div><canvas width="620" height="250" role="img" aria-label="Nacisk i siła boczna w punktach styku lewej i prawej narty"></canvas><dl></dl>`; root.append(e);
    e.addEventListener('click', (ev) => { const B = ev.target.closest('[data-layer]'); if (!B) return; const k = B.dataset.layer; this.show[k] = !this.show[k]; B.setAttribute('aria-pressed', this.show[k]); }); this.cv = e.querySelector('canvas'); this.tx = e.querySelector('dl'); this.tick = 0;
  }
  set(on, player) { this.on = on; this.lines.visible = on; this.el.hidden = !on; if (player) player.rider.B.log = on ? [] : null; }

  // ---- rysowanie odcinków
  line(p, r, k, k2 = k) { if (this.n >= MAX) return; const i = this.n++ * 6, P = this.pos, K = this.col; P[i] = p.x; P[i + 1] = p.y; P[i + 2] = p.z; P[i + 3] = r.x; P[i + 4] = r.y; P[i + 5] = r.z; K[i] = k[0]; K[i + 1] = k[1]; K[i + 2] = k[2]; K[i + 3] = k2[0]; K[i + 4] = k2[1]; K[i + 5] = k2[2]; }
  arrow(p, v, k, s = 1) { const L = v.length() * s; if (L < 0.004) return; a.copy(p).addScaledVector(v, s); this.line(p, a, k); b.copy(v).normalize(); c.set(b.y, b.z, b.x).cross(b).normalize(); const h = Math.min(0.05, L * 0.3); for (const m of [-1, 1]) { d.copy(a).addScaledVector(b, -h).addScaledVector(c, m * h * 0.6); this.line(a, d, k); } }
  cross(p, r, k) { for (const e of AXES) { a.copy(p).addScaledVector(e, -r); b.copy(p).addScaledVector(e, r); this.line(a, b, k); } }
  ring(p, x, y, r, k, n = 14, from = 0, to = 2 * Math.PI) { for (let i = 0; i <= n; i++) { const t = from + ((to - from) * i) / n; b.copy(p).addScaledVector(x, Math.cos(t) * r).addScaledVector(y, Math.sin(t) * r); if (i) this.line(a, b, k); a.copy(b); } }
  /** Kapsuła wzdłuż osi y bryły. */
  capsule(p, rot, at, h, r, k) { u.set(1, 0, 0).applyQuaternion(rot); w.set(0, 0, 1).applyQuaternion(rot); o.set(0, 1, 0).applyQuaternion(rot); const m = c0.fromArray(at).applyQuaternion(rot).add(p); for (const s of [-1, 1]) { e0.copy(m).addScaledVector(o, s * h); this.ring(e0, u, w, r, k); for (const x of [u, w]) { f0.copy(o).multiplyScalar(s); this.ring(e0, x, f0, r, k, 6, 0, Math.PI); } } for (const x of [u, w]) for (const s of [-1, 1]) { a.copy(m).addScaledVector(o, h).addScaledVector(x, s * r); b.copy(m).addScaledVector(o, -h).addScaledVector(x, s * r); this.line(a, b, k); } }
  box(p, rot, at, H, k) { const m = c0.fromArray(at).applyQuaternion(rot).add(p), E = [0, 1, 2].map((i) => AXES[i].clone().applyQuaternion(rot).multiplyScalar(H[i])), P = (x, y, z, out) => out.copy(m).addScaledVector(E[0], x).addScaledVector(E[1], y).addScaledVector(E[2], z); for (const [i, j, l] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) for (const t of [-1, 1]) { const g = [0, 0, 0]; g[j] = s; g[l] = t; g[i] = -1; P(...g, a); g[i] = 1; P(...g, b); this.line(a, b, k); } }

  /** Co klatkę: wszystkie warstwy w położeniu, w jakim gra rysuje właśnie narciarza. */
  update(P, dt) {
    if (!this.on) return; const R = P.rider, B = R.B, S = this.show; this.n = 0; if (!B.log) B.log = []; const live = !P.seat && !P.still; this.lines.visible = live; if (!live) return; sh.copy(P.P[0]).sub(B.p[0]); const M = R.balance.measure(); // rysowana klatka leży między dwoma krokami symulacji
    if (S.hull) { HULL.forEach(([i, h, r, at], j) => this.capsule(P.P[i], P.Q[i], at, h, r, j < 11 ? C.hull : C.core)); for (const e of [0, 1]) { this.box(P.P[11 + e], P.Q[11 + e], SKIBOX.at, SKIBOX.half, C.hull); this.capsule(P.P[14 + e], P.Q[14 + e], SKIBOX.boot, SKIBOX.bootH, SKIBOX.bootR, C.hull); } }
    if (S.joint) for (const J of B.all) { const an = J.j.anchor2(), p = e1.set(an.x, an.y, an.z).applyQuaternion(P.Q[J.b]).add(P.P[J.b]); this.cross(p, 0.025, C.joint); for (let i = 0; i < (J.ball ? 3 : 1); i++) { b.copy(AXES[i]).applyQuaternion(P.Q[J.a]); a.copy(p).addScaledVector(b, 0.11); this.line(p, a, C.ax[i]); } }
    if (S.bal) this.balance(P, R, B, M); if (S.ski) for (const s of R.ski) this.ski(s, P.Q[s.i]); if (S.force) this.forces(P, B); B.log.length = 0;
    const g = this.lines.geometry; g.setDrawRange(0, this.n * 2); for (const k of ['position', 'color']) { const A = g.attributes[k]; A.clearUpdateRanges(); A.addUpdateRange(0, this.n * 6); A.needsUpdate = true; } if ((this.tick += dt) > 0.1) { this.tick = 0; this.panel(R, B, M); }
  }
  /** Środek masy i jego prędkość, środek nacisku, obszar podparcia i miejsce, w które celuje środek masy. */
  balance(P, R, B, M) {
    const m = e1.copy(B.com).add(sh); this.cross(m, 0.07, C.com); this.ring(m, R.s, R.n, 0.06, C.com); this.arrow(m, B.cv, C.vel, 0.08); B.momentum(); this.arrow(m, B.L, C.ax[2], 0.015); if (R.air || !M.hull.length) return; const cp = e2.copy(M.cop).add(sh); this.cross(cp, 0.05, C.cop); this.line(m, cp, C.com, C.cop); this.arrow(m, u.copy(M.torque), C.aid, 0.0012);
    const h = B.com.dot(R.n) - M.cop.dot(R.n) - 0.01, at = (x, y, out) => out.copy(m).addScaledVector(R.s, x).addScaledVector(R.f, y).addScaledVector(R.n, -h), H = M.hull; for (let i = 0; i < H.length; i++) { at(H[i].x, H[i].y, a); at(H[(i + 1) % H.length].x, H[(i + 1) % H.length].y, b); this.line(a, b, C.sup); } at(M.x, M.y, e3); this.ring(e3, R.s, R.f, 0.03, M.margin > 0 ? C.N : C.D);
  }
  /** Jedna narta: linia ugiętej narty, kreski krawędzi (z kątem i skręceniem) i siły w każdym punkcie styku. */
  ski(S, Qs) {
    const X = V3[0].set(1, 0, 0).applyQuaternion(Qs), Y = V3[1].set(0, 1, 0).applyQuaternion(Qs); for (let i = 0; i < NS; i++) {
      const p = e1.copy(S.pt[i]).add(sh); if (i) this.line(e2, p, C.ski); e2.copy(p); u.copy(X).addScaledVector(Y, S.twist[i]).normalize(); a.copy(p).addScaledVector(u, -0.055); b.copy(p).addScaledVector(u, 0.055); const t = S.edge; this.line(a, b, t > 0.02 ? C.edge : C.ski, t < -0.02 ? C.edge : C.ski); // żółty koniec: dociśnięta krawędź
      a.copy(p).addScaledVector(S.nn[i], 0.07); this.line(p, a, C.n); if (!S.on[i]) continue; this.arrow(p, w.copy(S.nn[i]).multiplyScalar(S.FN[i]), C.N, 0.0009); this.arrow(p, w.copy(S.ll[i]).multiplyScalar(S.FS[i]), C.S, 0.0009); this.arrow(p, w.copy(S.tt[i]).multiplyScalar(S.FD[i]), C.D, 0.004);
    }
  }
  /** Siły przyłożone do brył w ostatnich krokach: ciężar, śnieg, powietrze, kijki i asysta (różowa; przy OFF nie ma jej wcale). */
  forces(P, B) {
    const F = (this.F ||= new Map()); for (const x of F.values()) x.f.set(0, 0, 0), x.t.set(0, 0, 0); let k = 0, last = -1; for (const L of B.log) { if (L.step !== last) { last = L.step; k++; } const id = L.tag + L.i; let x = F.get(id); if (!x) F.set(id, (x = { tag: L.tag, i: L.i, f: V(), t: V() })); if (L.f) x.f.add(L.f); if (L.t) x.t.add(L.t); }
    for (let i = 0; i < NP; i++) { w.set(0, -B.mass(i) * G, 0); this.arrow(P.P[i], w, C.g, 0.0009); } if (!k) return; for (const x of F.values()) { if (x.tag === 'mięśnie') continue; const K = C[FCOL[x.tag] || 'N']; w.copy(x.f).divideScalar(k); this.arrow(P.P[x.i], w, K, 0.0009); w.copy(x.t).divideScalar(k); if (w.length() > 1) this.arrow(P.P[x.i], w, K, 0.002); }
  }
  /** Mapa nacisku obu nart i liczby. */
  panel(R, B, M) {
    const x = this.cv.getContext('2d'), W = this.cv.width, H = this.cv.height; x.clearRect(0, 0, W, H); x.font = '600 25px "Barlow Condensed", sans-serif'; R.ski.forEach((S, e) => {
      const X0 = e * W * 0.5 + 12, L = W * 0.5 - 24, at = (i) => X0 + ((ZS[i] - ZS[0]) / (ZS[NS - 1] - ZS[0])) * L, y0 = 150; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i < NS; i++) x[i ? 'lineTo' : 'moveTo'](at(i), y0 - S.bend[i] * 420); x.stroke();
      for (let i = 0; i < NS; i++) { x.fillStyle = S.on[i] ? '#4dff59' : '#667'; x.fillRect(at(i) - 5, y0, 10, Math.min(98, S.FN[i] * 0.22) + 2); x.fillStyle = '#ff8c1a'; x.fillRect(at(i) - 3, y0 - 12, 6, -Math.min(75, Math.abs(S.FS[i]) * 0.22)); } x.fillStyle = '#fff'; x.font = '600 25px "Barlow Condensed", sans-serif'; x.fillText(`${e ? 'Prawa' : 'Lewa'}: ${(S.load / 9.81).toFixed(0)} kg, krawędź ${(Math.asin(S.edge) * DEG).toFixed(0)}°`, X0, 24);
      x.font = '500 22px "Barlow Condensed", sans-serif'; x.fillText(`skręcenie: dziób ${(S.twist[0] * DEG).toFixed(1)}°  piętka ${(S.twist[NS - 1] * DEG).toFixed(1)}°`, X0, 52); });
    const f = (v, n = 0) => (+v.toFixed(n) < 0 ? '−' : '') + Math.abs(v).toFixed(n), sl = R.sp > 1 ? Math.atan2(R.vs, Math.abs(R.vf)) * DEG : 0, E = R.ski.map((s) => s.spring()), A = R.aid;
    const T = [['Prędkość', `${f(R.sp * 3.6)} km/h, ześlizg ${f(sl)}°`], ['Przechył', `${f(R.phi * DEG)}°, cel ${f(R.phiR * DEG)}°, przód ${f(R.th * DEG)}°`], ['Równowaga', R.air ? 'lot' : `zapas ${f(M.margin * 100)} cm, moment ${f(M.torque.length())} Nm`], ['Narty', `dziób ${f(R.ski[0].bend[0] * 1000)} i ${f(R.ski[1].bend[0] * 1000)} mm, ${f(E[0] + E[1], 1)} J`], ['Śnieg', `${f(R.load / (TOTAL * G), 2)} ciężaru, w bok ${f((R.ski[0].lat + R.ski[1].lat) / TOTAL, 1)} m/s²`]];
    if (R.air) T.push(['Lot', `${R.airT.toFixed(1)} s, ${f(R.air3.w.length() * DEG)}°/s, pęd ${f(B.L.length())}`]); else T.push(['Kolana', `${R.B.j.knee.map((J) => f(Math.abs(R.joints.angle(J)) * DEG) + '°').join(' i ')}, siła ${R.legF.map((v) => f(Math.max(0, v))).join(' i ')} N`]); const Q = R.landing.last; if (Q && Q.air > 0.2) T.push(['Lądowanie', `${f(Q.vn, 1)} m/s w dół, ${f(Q.tilt * DEG)}°, narty co ${f(Math.abs((Q.ski[0].t ?? 0.5) - (Q.ski[1].t ?? 0.5)) * 1000)} ms, ${f(Q.peak / (TOTAL * G), 1)} ciężaru`]); T.push(['Asysta', R.assist ? `${f(A.roll)}, ${f(A.pitch)}, ${f(R.air ? A.spin : A.yaw)} Nm` : 'OFF: nic z zewnątrz']);
    this.tx.innerHTML = T.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  }
}
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], c0 = V(), e0 = V(), e1 = V(), e2 = V(), e3 = V(), f0 = V(), V3 = [V(), V()];
