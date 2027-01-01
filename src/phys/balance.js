// RiderBalance: gdzie jest środek masy, gdzie śnieg naciska na narty i czy jedno leży nad drugim.
// Stąd bierze się przechył, błąd równowagi, nacisk na dzioby i piętki oraz decyzja, że równowagi nie da się już odzyskać.
import { clamp, lerp, sat, smooth } from '../util.js';
import { DT, G, TOTAL } from './body.js';
import { NS } from './skigeo.js';
import { V, Q } from './math.js';
import { TUNE } from './tune.js';

const _v = V(), _w = V(), _r = V(), _q = Q();

export class RiderBalance {
  constructor(r) { this.r = r; this.cop = V(); this.hull = []; this.margin = 0; this.lean = 0; this.torque = V(); this.pts = Array.from({ length: 2 * NS }, V); this.reset(); }
  reset() { this.margin = 0.1; this.err = 0; }

  /** Kierunek nart, prędkość wzdłuż i w poprzek, przechył i pochylenie środka masy względem podparcia. */
  sense(touch) {
    const r = this.r, B = r.B, [A, D] = r.ski, lo = A.load + D.load;
    // normalna i oś nart
    if (touch) _v.copy(A.n).multiplyScalar(A.load).addScaledVector(D.n, D.load).normalize(); else { r.world.ground(B.com.x, B.com.z, r.g); _v.set(r.g.nx, r.g.ny, r.g.nz); } r.n.lerp(_v, touch ? 0.09 : 0.04).normalize();
    _v.set(0, 0, -1).applyQuaternion(B.q[11]); _w.set(0, 0, -1).applyQuaternion(B.q[12]); _v.add(_w); _v.addScaledVector(r.n, -_v.dot(r.n)); if (_v.lengthSq() > 0.02) r.f.lerp(_v.normalize(), 0.5).normalize(); r.f.addScaledVector(r.n, -r.f.dot(r.n)).normalize(); r.s.crossVectors(r.f, r.n);
    _v.copy(B.cv).addScaledVector(r.n, -B.cv.dot(r.n)); r.sp = _v.length(); const vf = _v.dot(r.f); if (r.sp > 1.2) { r.t.copy(_v).divideScalar(r.sp); if (Math.abs(vf) > r.sp * 0.3) r.dir = Math.sign(vf); } else { r.dir = 1; r.t.copy(r.f); } r.vf = vf; r.vs = _v.dot(r.s);
    // podparcie to dociśnięta krawędź; przechył środka masy dodatni w lewo
    r.sup.copy(B.p[11]).add(B.p[12]).multiplyScalar(0.5).addScaledVector(r.s, -TUNE.supE * r.edS); r.edS += (clamp((A.edge * A.load + D.edge * D.load) / Math.max(200, lo) / 0.12, -1, 1) - r.edS) * 0.1;
    _r.copy(B.com).sub(r.sup); r.phi = Math.atan2(-_r.dot(r.s), Math.max(0.05, _r.dot(r.n))); r.th = Math.atan2(_r.dot(r.f), Math.max(0.05, _r.dot(r.n)));
    // prędkość przechyłu ze względnej prędkości środka masy i nart; układ nart sam się obraca, więc trzeba ją o to poprawić
    _v.copy(B.v[11]).add(B.v[12]).multiplyScalar(0.5); _w.copy(B.cv).sub(_v); const hh = (r.hh = Math.max(0.35, _r.length())), om = touch ? r.psiV : 0;
    r.aM += ((touch ? -(A.F.dot(r.s) + D.F.dot(r.s)) / TOTAL + G * r.s.y : 0) - r.aM) * 0.12; r.phiV += (-(_w.dot(r.s) + om * _r.dot(r.f)) / hh - r.phiV) * 0.25; r.thV += ((_w.dot(r.f) - om * _r.dot(r.s)) / hh - r.thV) * 0.25;
    // wysokość bioder i środka masy nad śniegiem; za progiem skoczni śnieg jest nagle kilka metrów niżej: nogi nie sięgają do niego, tylko puszczają
    let al = (A.alt + D.alt) * 0.5; al *= (1 - smooth(0.2, 0.45, al)) * (1 - Math.min(1, Math.abs(r.pr) * 2)); /* w pressie but wisi nad śniegiem na ugiętej narcie, więc liczy się sama długość nóg */ _w.copy(B.p[11]).add(B.p[12]).multiplyScalar(0.5); const base = _w.dot(r.n); r.hipS = B.p[0].dot(r.n) - base + al; r.hc = B.com.dot(r.n) - base + al; r.vn = B.cv.dot(r.n);
    r.kmin = 9; for (const e of [7, 8]) { _q.copy(B.q[e]).invert().multiply(B.q[e + 2]); r.kmin = Math.min(r.kmin, Math.abs(2 * Math.atan2(_q.x, _q.w))); } if (r.event === 'on') { r.Y = r.hc; r.Yv = 0; }
    r.psiV += ((B.o[11].dot(r.n) + B.o[12].dot(r.n)) * 0.5 - r.psiV) * 0.3; if (touch) r.Fs.lerp(_v.copy(A.F).add(D.F).divideScalar(TOTAL * G), 0.05); else r.Fs.lerp(r.n, 0.02);
  }
  /** Zakrzywienie podłoża: w dolince i na skoczni ciało waży więcej, więc do równowagi wystarcza mniejszy przechył. */
  curve() { const r = this.r, g = r.g0; _w.set(g.nx, g.ny, g.nz); r.world.ground(r.B.com.x, r.B.com.z, g); r.legs.look(); this.lost(); r.cent += (clamp((-r.sp * _w.sub(_v.set(g.nx, g.ny, g.nz)).negate().dot(r.t)) / DT, -20, 60) - r.cent) * TUNE.gR; }

  /**
   * Nacisk wzdłuż nart. Bliżej piętek, gdy ciało wychyla się w tył, bliżej dziobów, gdy w przód (kostki popychają środek masy z powrotem),
   * a krótkie przesunięcie służy skrętowi: siła boczna śniegu bliżej dziobów obraca narty w swoją stronę.
   */
  press(c, thr) {
    const r = this.r, k = TUNE, side = Math.abs(r.ski[0].F.dot(r.s) + r.ski[1].F.dot(r.s)), pre = (r.preH += ((r.hkOn && r.hock < 0.85 ? 1 - smooth(0.15, 0.5, side / Math.max(200, r.load)) : 0) - r.preH) * 0.06), lv = (r.lv = r.legs.level()), xs = (c.xs = r.th - lv - c.dec - k.hkT * pre - c.fa / Math.max(0.6, r.hh) - r.prT);
    const la = lv * c.own; // kostki trzymają tułów w poziomie nad garbem bez asysty; z nią robi to jej moment, a narty leżą spokojniej
    const pit = r.hh * la + 0.85 * (k.copP * (xs + lv - la) + lerp(k.copDa, k.copD, c.own) * r.thV) * lerp(1, k.hkP, Math.max(r.hock, r.low)); this.steer(c); const on = sat(r.load / 200); for (const e of [0, 1]) r.cops[e] = thr ? r.copT : r.weight.cop(c, clamp(pit + r.yc[e] * on * (1 - c.pr), -0.5, 0.42)); r.cop = lerp(r.cops[0], r.cops[1], r.share);
    const big = Math.max(Math.abs(c.e), Math.abs(xs) * 0.8); r.wob += (sat((big - 0.16) * 3.2) - r.wob) * 0.05; // traci równowagę: ręce szukają jej na boki
  }
  /**
   * Moment pędu całego ciała wokół pionu zmienia tylko śnieg: siła boczna przyłożona bliżej dziobów albo piętek. Każda stopa robi to osobno:
   * w skręcie obie siły pchają w tę samą stronę, a w pługu w przeciwne, więc jedna noga naciska dzioby, a druga piętki.
   */
  steer(c) { const r = this.r, k = TUNE, m = lerp(k.cYm * lerp(k.cYa, 1 - r.deep * k.pwC, c.own), k.hkC, Math.max(r.hock, r.low)); const I = r.B.momentum(r.n), w = lerp(r.psiV, r.B.L.dot(r.n) / I, k.cYL), S = -(r.ski[0].F.dot(r.s) + r.ski[1].F.dot(r.s)); for (const e of [0, 1]) { const Se = lerp(S, -2 * r.ski[e].F.dot(r.s), Math.max(k.cYs, r.plow)), q = Se / (150 + Math.abs(Se)); r.yc[e] += (clamp((c.psiL - w) * k.cY * q, -m, m) - r.yc[e]) * k.cYf; } }

  /** Równowagi nie da się już odzyskać: mięśnie puszczają. */
  lost() {
    const r = this.r; if (r.limp || r.held) return; let why = null; if (r.hit.trunk > 900) why = 'trunk'; else if (r.touch && !r.air) { if (Math.abs(r.phi) > 1.28 || Math.abs(r.err) > 1.05) why = 'side'; else if (Math.abs(r.th) > 1.15) why = r.th > 0 ? 'front' : 'back'; }
    r.lostT = why ? r.lostT + DT : Math.max(0, r.lostT - DT * 0.5); if (why && r.lostT > (why === 'trunk' ? 0.02 : 0.07)) { r.lost = why; r.fall(); }
  }

  /**
   * Pełny obraz równowagi: środek nacisku, obszar podparcia (wypukły obrys punktów kontaktu obu nart), miejsce, w które trafia środek masy
   * z uwzględnieniem jego prędkości, zapas do krawędzi obszaru (`margin`, m, ujemny: na zewnątrz), przechył i moment, którym śnieg prostuje ciało.
   */
  measure() {
    const r = this.r, B = r.B, C = this.cop.set(0, 0, 0), L = []; let N = 0, k = 0; this.torque.set(0, 0, 0);
    for (const S of r.ski) { for (let i = 0; i < NS; i++) { if (!S.on[i]) continue; C.addScaledVector(S.pt[i], S.FN[i]); N += S.FN[i]; const p = this.pts[k++]; _r.copy(S.pt[i]).sub(B.com); p.set(_r.dot(r.s), _r.dot(r.f), i); L.push(p); } this.torque.add(_v.copy(B.p[S.i]).sub(B.com).cross(S.F)); }
    if (!N) { this.margin = 0; this.hull = []; return this; } C.divideScalar(N);
    // rzut środka masy wzdłuż wypadkowej siły śniegu (w łuku nie jest to pion) z zapasem na prędkość względem nart
    _w.copy(r.Fs).normalize(); const h = Math.max(0.3, _r.copy(B.com).sub(C).dot(r.n)), w0 = Math.sqrt(h / G), fx = (-_w.dot(r.s) / Math.max(0.3, _w.dot(r.n))) * h, fy = (-_w.dot(r.f) / Math.max(0.3, _w.dot(r.n))) * h, x = fx - r.phiV * h * w0, y = fy + r.thV * h * w0; this.x = x; this.y = y;
    const H = (this.hull = outline(L)); let m = 9; if (H.length < 3) m = -Math.min(...H.map((p) => Math.hypot(p.x - x, p.y - y))); else for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length], ex = b.x - a.x, ey = b.y - a.y; m = Math.min(m, (ex * (y - a.y) - ey * (x - a.x)) / Math.max(1e-3, Math.hypot(ex, ey))); }
    this.margin = m; this.lean = Math.acos(clamp(_r.normalize().dot(r.n), -1, 1)); return this;
  }
}
/** Wypukły obrys punktów (przeciwnie do wskazówek zegara). */
function outline(L) { L.sort((a, b) => a.x - b.x || a.y - b.y); const half = (S) => { const o = []; for (const p of S) { while (o.length > 1 && (o[o.length - 1].x - o[o.length - 2].x) * (p.y - o[o.length - 2].y) - (o[o.length - 1].y - o[o.length - 2].y) * (p.x - o[o.length - 2].x) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return L.length < 3 ? L : half(L).concat(half([...L].reverse())); }
