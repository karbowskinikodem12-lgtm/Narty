// Poza docelowa: gdzie mają być części ciała względem nart. Sama niczego nie porusza, bo to tylko cel dla mięśni (JointController).
import { clamp } from '../util.js';
import { DIM, P, NP, TOTAL, MASS } from './body.js';
import { V, Q, I4, euler, limb } from './math.js';

const _v = V(), _w = V(), _r = V(), _d = V(), _e = V(), _q = Q();

/**
 * Buduje pozę w układzie nart (x w prawo, y od śniegu, −z do przodu) i zapisuje ją w tp/tq.
 * `hx`: boczne położenie bioder względem środka między nartami, `leg`: długość nogi zewnętrznej (biodro–kostka).
 * `hx0`: to samo położenie bez poprawek równowagi; z niego wynika wysokość, więc dopychanie bioder w bok nie uginałoby nóg.
 * W osi przód–tył biodra przesuwają się tak, by środek masy pozy wypadł w miejscu `fore` przed butami.
 */
export function stance(r, o) {
  const { tp, tq } = r, hip = tp[P.pelvis]; euler(tq[0], -o.pel[0], o.pel[1], o.pel[2]); euler(tq[1], -o.chest[0], o.chest[1], o.chest[2]); euler(tq[2], -(o.head?.[0] ?? 0.1), o.head?.[1] ?? 0, o.head?.[2] ?? 0);
  for (const e of [0, 1]) { const s = e ? 1 : -1, F = tp[11 + e]; F.set(s * o.w + (o.foot?.[e][0] || 0), o.foot?.[e][1] || 0, o.foot?.[e][2] || 0); euler(tq[11 + e], o.pit?.[e] || 0, o.yaw[e], o.edge[e]); tp[14 + e].copy(F); tq[14 + e].copy(tq[11 + e]); }
  // wysokość bioder wynika z długości nogi zewnętrznej (przy jeździe na wprost obie są równe)
  let y = 9; for (const e of [0, 1]) { if (o.free === e) continue; const s = e ? 1 : -1, A = _d.set(s * DIM.hip[0], DIM.hip[1], 0).applyQuaternion(tq[0]), K = _e.fromArray(DIM.ankle).applyQuaternion(tq[11 + e]).add(tp[11 + e]), dx = (o.hx0 ?? o.hx) + A.x - K.x, dz = r.offZ + A.z - K.z; y = Math.min(y, K.y - A.y + Math.sqrt(Math.max(0.04, o.leg * o.leg - dx * dx - dz * dz))); }
  r.yLeg = y; r.reachY = y + 0.8 - o.leg; r.hipT = (o.y ? Math.min(y, o.y) : y) - (o.dip || 0); hip.set(o.hx, r.hipT, r.offZ);
  // kręgosłup dzieli zgięcie po połowie między odcinek lędźwiowy a piersiowy
  tq[13].slerpQuaternions(tq[0], tq[1], 0.5); tp[13].fromArray(DIM.lumP).applyQuaternion(tq[0]).add(hip); _v.fromArray(DIM.thoS).applyQuaternion(tq[13]).add(tp[13]); tp[1].fromArray(DIM.thoC).negate().applyQuaternion(tq[1]).add(_v); _v.fromArray(DIM.neckC).applyQuaternion(tq[1]).add(tp[1]); tp[2].fromArray(DIM.neckH).negate().applyQuaternion(tq[2]).add(_v);
  for (const e of [0, 1]) {
    const s = e ? 1 : -1, F = tp[11 + e], q = tq[11 + e], A = _d.set(s * DIM.hip[0], DIM.hip[1], 0).applyQuaternion(tq[0]).add(hip), K = _e.fromArray(DIM.ankle).applyQuaternion(q).add(F), pole = _w.set(s * (o.knee ?? 0.1), 0, -1).applyQuaternion(_q.copy(tq[0]).slerp(q, 0.65));
    limb(tq[7 + e], tq[9 + e], A, K, DIM.thigh, DIM.shin, pole, _r); tp[7 + e].copy(A); tp[9 + e].copy(_r);
    const S = _d.set(s * DIM.shoulder[0], DIM.shoulder[1], DIM.shoulder[2]).applyQuaternion(tq[1]).add(tp[1]), h = o.hand?.[e], T = _e.set(s * (h ? h[0] : 0.38), h ? h[1] : 0.2, h ? h[2] : -0.42);
    if (!h?.[3]) T.applyQuaternion(euler(_q, 0, o.chest[1] * 0.8, o.chest[2] * 0.8)).add(hip); else T.applyQuaternion(tq[1]).add(tp[1]);
    limb(tq[3 + e], tq[5 + e], S, T, DIM.arm, DIM.fore + 0.04, _w.set(s * 0.8, -0.6, 0.6).applyQuaternion(_q.copy(tq[1]).slerp(I4, 0.4)), _r); tp[3 + e].copy(S); tp[5 + e].copy(_r);
  }
  const C = r.tcom.set(0, 0, 0); for (let i = 0; i < NP; i++) C.addScaledVector(_v.fromArray(MASS[i][1]).applyQuaternion(tq[i]).add(tp[i]), MASS[i][0]); C.divideScalar(TOTAL); r.offZ = clamp(r.offZ + clamp((o.fore || 0) - C.z, -0.4, 0.4) * 0.12, -0.35 - 0.2 * Math.max(0, r.pr), 0.45 + 0.15 * Math.max(0, -r.pr));
}
