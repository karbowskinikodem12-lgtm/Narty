// AirPhysics: lot. Ciało zachowuje prędkość i moment pędu z chwili oderwania; skulenie przyspiesza obrót, a wyprostowanie go zwalnia.
// Prawa gałka daje kontrolowany, ograniczony moment tułowia, lewa ustawia nogi i narty. Żaden obrót nie zaczyna się sam.
import { clamp, lerp, sat, smooth } from '../util.js';
import { DT } from './body.js';
import { V, Q, frame } from './math.js';
import { stance } from './pose.js';
import { GRIP } from './grips.js';
import { TUNE, AIR } from './tune.js';

const _v = V(), _w = V(), _r = V(), _x = V(), _z = V(), _d = V(), _e = V(), _q = Q();

export class AirPhysics {
  constructor(r) { this.r = r; }
  pose() {
    const r = this.r, k = TUNE, g1 = Math.max(r.reach[0], r.reach[1]), a = r.assist, h = (r.land = r.landing.forecast()), A = r.air3; this.frame(); const act = Math.hypot(r.rx, r.ry) > 0.3; r.actT = act ? (r.actT || 0) + DT : 0; // najpierw zamach tułowiem, a zaraz potem ciało się grupuje
    const go = smooth(0.1, 0.34, r.actT), grp = go * Math.max(Math.abs(r.ry) * k.grF, Math.abs(r.rx) * k.grS); r.ext += ((r.popT < 0.2 ? 1 : 0) - r.ext) * 0.12; r.phiR *= 0.97; r.phiRV *= 0.95; r.edgeC *= 0.96; r.plow *= 0.97; r.hock *= 0.95; r.push *= 0.95;
    let auto = 0; if (act) A.set = false; if (a) { r.landing.plan(h); if (!act) auto = a * clamp((A.want.length() / Math.max(0.6, A.w.length()) - 1.02) * 2.2, -1, k.auT); }
    // tuż przed ziemią nogi sięgają do śniegu, o ile gracz sam nimi nie pracuje; asysta robi to także w trakcie ruchu
    const idle = 1 - sat(Math.max(Math.abs(r.rx), Math.abs(r.ry), Math.abs(r.lx), Math.abs(r.ly), r.crouch, g1) * 1.5 - 0.15), near = sat((k.near - h.time) / 0.36) * Math.max(idle, a * 0.6), tk = clamp(Math.max(r.crouch, g1 * 0.85, auto, grp) + Math.min(0, auto) * (g1 > 0.3 ? 0 : 1), 0, 1); r.tuckA += (tk * (1 - 0.85 * near) - r.tuckA) * 0.065; const T = r.tuckA; r.H += (lerp(k.airL + near * 0.1 + r.ext * 0.12, 0.36, T) - r.H) * 0.1;
    // prawa gałka rzuca tułowiem, lewa ustawia narty: przód–tył pochyla dzioby, na boki rozkłada albo krzyżuje nogi
    const b = r.ry * (1 - 0.75 * go), op = 1 - near; let pit = lerp(0.42, 1.12, T) + (b > 0 ? b * 0.7 : b * 0.85) * op - r.ext * 0.2, pel = 0.16 + T * 0.24 + (b > 0 ? b * 0.25 : b * 0.4) * op, tw = -r.rx * 1.05 * op, roll = 0, z = -r.ly * AIR.skiReach * op, pp = 0.05 + r.ly * AIR.skiPitch * op, leg = r.H; const up = [0, 0];
    // tuż przed ziemią nogi, w granicach zasięgu bioder i kostek, ustawiają narty pod środkiem masy i równolegle do stoku; tułów zostaje taki, jak ustawił go gracz
    const tl = Math.atan2(_v.crossVectors(A.u, h.n).dot(A.s), Math.max(0.3, A.u.dot(h.n))), rz = near * smooth(k.lzX, k.lzM, Math.abs(tl)), lz = clamp(tl, -k.lzM, k.lzM) * rz; r.legA += (lz - r.legA) * 0.12; pp += r.legA * k.lzP;
    // chwyt: ciało układa się tak, żeby dłoń dosięgła wybranego miejsca na narcie
    const both = Math.min(r.reach[0], r.reach[1]), e = r.reach[1] >= r.reach[0] ? 1 : 0, gr = (r.reach[e] - both) * op; if (gr > 0.02) { if (!r.B.hands[e] || !r.gk) r.gk = this.kind(e); const G0 = GRIP[r.gk], m = e ? 1 : -1; pit = lerp(pit, G0.pit, gr); pel = lerp(pel, G0.pel, gr); tw = lerp(tw, G0.tw * m, gr); roll = G0.rl * m * gr; z = lerp(z, G0.fz, gr); pp = lerp(pp, G0.pp, gr); leg = lerp(leg, G0.leg, gr); up[G0.opp ? 1 - e : e] = G0.up * gr; }
    r.pitC = r.upper.lead(r.pitC, pit, 0.09); r.pelC = r.upper.lead(r.pelC, pel, 0.09); r.tw += (tw - r.tw) * 0.1; r.rollC += (roll - r.rollC) * 0.09; r.footZ += (z - r.footZ) * 0.09; r.ppC += (pp - r.ppC) * 0.09;
    // obie ręce naraz: sylwetka się otwiera (Spread Eagle), a z nogami w bok narty się krzyżują
    const wide = both * op, cr = smooth(0.35, 0.6, Math.abs(r.lx)) * wide; r.spread += (wide - cr - r.spread) * 0.07; r.crossA += (cr - r.crossA) * 0.07; const S = smooth(0.25, 0.95, r.spread), X = smooth(0.25, 0.95, r.crossA);
    // gałka nóg skręca narty względem tułowia, a tułów oddaje ruch w drugą stronę (shifty): moment pędu się przy tym nie zmienia
    r.shift += (-r.lx * op * (1 - gr) * (1 - both) - r.shift) * 0.09; r.steerY = r.shift * AIR.skiYaw; const twS = r.tw - r.shift * k.shT * (1 - 0.7 * sat(Math.abs(r.rx) * 2));
    const w = 0.17 + S * 0.4 - X * 0.1, yL = r.steerY + S * 0.3 - X * 0.42, yR = r.steerY - S * 0.3 + X * 0.42, fz = r.footZ;
    stance(r, { hx: 0, fore: (r.legA * k.lzF + k.lzB * near) * 0.8, leg, w, edge: [r.edgeC, r.edgeC], yaw: [yL, yR], pit: [r.ppC, r.ppC], foot: [[0, up[0], fz + X * 0.05], [0, up[1] + X * 0.12, fz - X * 0.05]], knee: 0.12 + S * 0.1, pel: [r.pelC, twS * 0.25, 0], chest: [r.pitC, twS, r.rollC], head: [(r.look = r.upper.lead(r.look, b < -0.2 ? -0.5 : 0.1, 0.07)), clamp(-r.rx, -1, 1) * 0.7, 0], hand: this.arms(T, S) });
    this.control(h);
  }

  // ---- chwyty
  /** Rodzaj chwytu wynika z lewej gałki: przód – dziób, tył – piętka, w stronę drugiej nogi – druga narta. */
  kind(e) { const a = this.r.ly, x = this.r.lx, s = e ? 1 : -1; if (Math.abs(x) > 0.4 && Math.sign(x) !== s) return a < -0.25 ? 'japan' : 'mute'; return a > 0.4 ? 'nose' : a < -0.4 ? 'tail' : 'own'; }
  arms(T, S) {
    const r = this.r, B = r.B; return [-1, 1].map((s, i) => {
      const tw = Math.min(1, Math.abs(r.tw) * 1.2); if (r.reach[i] <= 0.02) return [lerp(0.46 + S * 0.12, 0.27, Math.max(T * 0.9, tw * 0.6 * (1 - S))), lerp(0.08 + S * 0.24, 0.02, T) + r.ext * 0.2, lerp(-0.34 + S * 0.12, -0.36, T)];
      _v.copy(this.point(i, _r)).sub(B.p[1]).applyQuaternion(_q.copy(B.q[1]).invert());
      // chwyt na krzyż: dłoń najpierw okrąża kolana od przodu, a dopiero potem schodzi do narty po drugiej stronie
      if (!B.hands[i] && GRIP[r.gk]?.opp) { const c = B.hand(i, _w).sub(B.p[1]).applyQuaternion(_q), k = smooth(TUNE.crA, TUNE.crB, s * (c.x - _v.x)); _v.y += TUNE.crY * k; _v.z += TUNE.crZ * k; } return [s * _v.x, _v.y, _v.z, 1];
    });
  }
  /** Punkt na narcie, po który sięga dłoń. */
  point(e, out) { const r = this.r, B = r.B, h = B.hands[e], G0 = GRIP[(r.gk && r.reach[e] >= r.reach[1 - e] && r.gk) || this.kind(e)], ski = h ? h.ski : G0.opp ? 1 - e : e; return out.set((ski ? 1 : -1) * 0.05, 0, h ? h.z : G0.z).applyQuaternion(B.q[11 + ski]).add(B.p[11 + ski]); }
  /** Dłoń, która dosięgła narty, zaciska się na niej (prawdziwy staw), a puszczenie przycisku ją zwalnia. */
  grips() {
    const r = this.r, B = r.B; for (const e of [0, 1]) { const want = r.air && !r.limp && r.reach[e] > 0.5 && r.reach[1 - e] < 0.5; if (!want) { if (B.hands[e]) B.release(e); continue; } if (B.hands[e]) continue; const p = this.point(e, _r); if (B.hand(e, _w).distanceTo(p) < 0.15) { const g = GRIP[r.gk || 'own']; B.hold(e, g.opp ? 1 - e : e, p); B.hands[e].kind = r.gk; } }
    if (r.reach[0] < 0.1 && r.reach[1] < 0.1) r.gk = null;
  }

  // ---- obrót
  /** Układ całego ciała w locie, moment pędu i chwilowa prędkość obrotu. */
  frame() {
    const B = this.r.B, A = this.r.air3; A.u.copy(B.com).sub(_v.copy(B.p[11]).add(B.p[12]).multiplyScalar(0.5)).normalize(); _w.set(0, 0, -1).applyQuaternion(B.q[11]).add(_x.set(0, 0, -1).applyQuaternion(B.q[12])).add(_x.set(0, 0, -1).applyQuaternion(B.q[0])); _w.addScaledVector(A.u, -_w.dot(A.u)).normalize(); A.f.copy(_w); A.s.crossVectors(A.f, A.u);
    frame(A.q, A.s, A.u, A.f); B.momentum(); const L = B.L.length(); A.I = L > 0.01 ? B.momentum(_d.copy(B.L).divideScalar(L)) : 12; A.w.copy(B.L).divideScalar(A.I);
  }
  /**
   * Prawa gałka zadaje tempo obrotu: rozpędza go, podtrzymuje, a wychylona w drugą stronę hamuje. Po puszczeniu ciało się otwiera i obrót powoli gaśnie.
   * Na bok ciało samo trzyma pion, a lewa gałka przechyla nogi i prostuje je szybciej. Tak samo przy każdym poziomie asysty.
   */
  control(h) {
    const r = this.r, A = r.air3, k = TUNE, a = AIR, I = A.I, ws = A.w.dot(A.s), wu = A.w.dot(A.u), wf = A.w.dot(A.f), P = smooth(0.06, 0.2, Math.abs(r.ry)), Y = smooth(0.06, 0.2, Math.abs(r.rx)), tuck = (1 + 0.25 * r.crouch) * r.trick;
    const cu = (v, t) => Math.sign(v) * Math.abs(v) ** a.curve * lerp(k.tp0, 1, smooth(k.tp1, k.tp2, t)); // mały ruch albo krótkie stuknięcie to drobna poprawka, a przytrzymanie to pełne tempo
    const held = (q, v, w) => (Math.abs(v) < 0.1 || v * q < 0 || w * v > 0.4 ? 0 : q + Math.sign(v) * DT); r.holdP = held(r.holdP, r.ry, ws); r.holdY = held(r.holdY, r.rx, wu); // kontra najpierw zatrzymuje obrót, a dopiero dłużej trzymana odwraca jego kierunek
    // pędu z wybicia w tę samą stronę gałka nie hamuje, chyba że gracz wyraźnie ją cofnie
    const push = (w, want) => (want - w) * (w * want > 0 && Math.abs(w) > Math.abs(want) ? 0.25 : 1); _e.copy(h.n); _e.y += 0.12; _e.normalize(); _d.crossVectors(A.u, _e); const up = smooth(0.1, 0.5, A.u.dot(_e)), tS = _d.dot(A.s), tF = _d.dot(A.f), fT = a.torso.flip, sT = a.torso.spin, rT = a.torso.roll;
    // przy samej śrubie ciało trzyma pion, a przy samym salcie nie zbacza na boki; bez gałek mięśnie tylko łagodnie wygaszają ruch
    const x = lerp(lerp(clamp(-ws * I * 3, -a.damping.flip, a.damping.flip), clamp((tS * k.axU * up - ws * k.axD) * I * 0.6, -fT, fT), Y), clamp(push(ws, -cu(r.ry, Math.abs(r.holdP)) * a.rate.flip * tuck) * a.response.flip * I, -fT, fT), P);
    const y = lerp(lerp(clamp(-wu * 4 * 3, -a.damping.spin, a.damping.spin), clamp(-wu * I * 2, -sT, sT), P), clamp(push(wu, -cu(r.rx, Math.abs(r.holdY)) * a.rate.spin * tuck) * a.response.spin * 4, -sT, sT), Y);
    const lx = Math.max(0, r.lx * Math.sign(tF)) * up, cr = a.damping.roll + a.legs * lx, z = lerp(lerp(clamp((tF * k.axU * up - wf * k.axD) * I * 0.6, -cr, cr), clamp((tF * k.axU * up - wf * k.axD) * I * 0.6, -rT, rT), Y), clamp(-wf * I * 6, -rT, rT), P); this.twist(x, y, z);
  }
  /** Moment tułowia w układzie ciała (salto, śruba, przewrót na bok), dzielony między miednicę a klatkę. */
  twist(x, y, z) { const A = this.r.air3, B = this.r.B, tag = B.tag; if (tag === 'mięśnie') B.tag = 'obrót'; _z.copy(A.s).multiplyScalar(x).addScaledVector(A.u, y).addScaledVector(A.f, z); B.torque(0, _z, 0.5); B.torque(1, _z, 0.5); B.tag = tag; }
}
