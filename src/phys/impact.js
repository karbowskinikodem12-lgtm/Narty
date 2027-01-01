// ImpactPhysics: uderzenie w skałę, drzewo, słup i inne twarde przeszkody. Samo zatrzymanie brył liczy silnik zderzeń, a tutaj jest to, czego on nie wie:
// jak mocne było uderzenie (z prędkości sprzed zderzenia, zanim przeszkoda ją zmieniła), czy da się po nim ustać i ile energii pochłania ciało.
import * as THREE from 'three';
import { clamp, lerp, sat } from '../util.js';
import { DT, P } from './body.js';

const V = () => new THREE.Vector3(), c = V(), h = V(), d = V();
// punkty, którymi można zahaczyć o przeszkodę: [część, promień, miejsce, czy to narta]
const SKIS = [-0.88, -0.5, -0.1, 0.3, 0.64], BODY = [[P.pelvis, 0.15, [0, 0, 0]], [P.chest, 0.17, [0, 0.05, 0]], [P.head, 0.14, [0, 0.04, 0]], ...[0, 1].flatMap((e) => [[P.thighL + e, 0.08, [0, -0.21, 0]], [P.shinL + e, 0.07, [0, -0.14, 0]], [P.footL + e, 0.07, [0, 0.13, 0.03]]])];
const POINTS = [...BODY.map((q) => [...q, false]), ...[P.skiL, P.skiR].flatMap((i) => SKIS.map((z) => [i, 0.05, [0, 0.011, z], true]))];
const KEEP = 0.35; // jak długo po zderzeniu ciało jeszcze tłumi odbicie (s)

export class ImpactPhysics {
  constructor(r) { this.r = r; this.v = V(); this.n = V(); this.up = V(); this.reset(); }
  reset() { this.v.set(0, 0, 0); this.age = 0; this.t = 9; this.on = false; this.hit = null; this.vn = 0; this.sev = 0; this.big = 1; this.hard = 0; }
  /** Uderzenie kończy się upadkiem. */
  crash() { this.hard = DT; }

  /** Po każdym kroku: szuka najmocniejszego zderzenia. Zwraca przeszkodę, po której nie da się ustać, albo null. */
  check(list) {
    const r = this.r, B = r.B, a = B.p[0], v = this.v; this.t += DT; if (this.t > KEEP) { this.hit = null; this.hard = 0; } let best = 0, at = null, bn = 0, bs = 0;
    for (const o of list) {
      if (a.y - 1.2 > o.top || Math.hypot(a.x - o.x, a.z - o.z) > o.r + 1.7) continue;
      for (const [i, R, q, ski] of POINTS) {
        c.set(q[0], q[1], q[2]).applyQuaternion(B.q[i]).add(B.p[i]); const step = o.top - c.y; if (step < (ski ? 0.07 : -R * 0.5)) continue; // nad przeszkodą albo na jej wierzchu
        const dx = c.x - o.x, dz = c.z - o.z, l = Math.hypot(dx, dz); if (l > o.r + R + 0.04) continue; if (l > 0.05) h.set(dx / l, 0, dz / l); else h.set(-v.x, 0, -v.z).normalize();
        // im szybciej, tym lżejsze zahaczenie wystarcza, żeby się wywrócić; niski kamień pod samą nartą wybacza trochę więcej
        const vn = -v.dot(h), k = sat((v.length() - 4) / 12), lim = (ski ? lerp(3.4, 1.5, k) * (step < 0.2 ? 1.5 : 1) : lerp(2.6, 1.1, k)) * r.k.stab, s = vn / lim; if (vn > 0.3 && s > best) { best = s; at = o; bn = vn; bs = step; d.copy(h); }
      }
    }
    if (!at) { this.on = false; this.age = 0; if (this.t > 0.12) v.copy(B.cv); return null; } if ((this.age += DT) > 0.2) { v.copy(B.cv); this.sev = 0; } // dłuższe opieranie się o przeszkodę to już nie uderzenie
    if (!this.hit || best > this.sev) { this.n.copy(d); this.vn = bn; this.sev = best; this.big = clamp(bs, 0.1, 1); this.up.copy(r.n); } this.hit = at; this.t = 0; this.on = true; return best > 1 ? at : null;
  }
  /** Ciało, śnieg i sprzęt pochłaniają uderzenie: narciarz nie odskakuje od przeszkody ani nie wylatuje z niej w górę. */
  absorb() {
    if (!this.hit || this.t > KEEP) return; const B = this.r.B, v = B.cv, n = this.n, sp = this.v.length(); const e = v.dot(n) - Math.min(0.5, this.vn * 0.1); if (e > 0) B.nudge(n, -e * 0.5);
    const top = Math.max(0, this.v.dot(this.up)) + (this.hard ? Math.min(1.8, sp * 0.1) : 0.5), u = v.dot(this.up) - top; if (u > 0) B.nudge(this.up, -u * 0.5);
    if (this.hard && this.hard < 0.14) { this.hard += DT; B.nudge(v, -5.5 * DT * this.big * clamp(this.vn / 9, 0.15, 1)); } // część pędu idzie w samo uderzenie: o kamyk można się potknąć, a na skale zostaje prawie cały
  }
}
