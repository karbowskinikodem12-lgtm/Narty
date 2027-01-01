// RiderController: gałki. Każda oś ma własną krzywą, szybkość narastania i powrotu, więc puszczona gałka nie zatrzymuje ciała w miejscu,
// a jedynie zmienia cel dla mięśni; reszta to bezwładność. Tu nic nie dostaje prędkości ani obrotu wprost z gałki.
import { clamp, sat } from '../util.js';
import { DT } from './body.js';
import { RESPONSE } from './tune.js';

/** Krzywa reakcji: znak · |wychylenie|^wykładnik. */
export const respond = (x, exp) => Math.sign(x) * Math.abs(x) ** exp;
const near = (a, b, rate) => a + (b - a) * (1 - Math.exp(-rate * DT));

export class RiderController {
  constructor(r) { this.r = r; this.rate = { rx: 0, ry: 0 }; }
  /** Oś `a` w stronę wychylenia `v`: inne tempo przy wychylaniu, inne przy powrocie do środka. */
  axis(a, v) { const r = this.r, o = RESPONSE[a], x = r[a]; r[a] = near(x, v, Math.abs(v) < Math.abs(x) && v * x >= 0 ? o.back : o.rise); return (r[a] - x) / DT; }
  read(inp) {
    const r = this.r; for (const [a, h] of [['ry', 'holdP'], ['rx', 'holdY']]) if (!r.air) r[h] = Math.abs(r[a]) > 0.1 ? Math.sign(r[a]) : 0;
    if (r.air || r.popT < 0.3) { if (Math.abs(r.ry) > 0.12) r.did.p += DT; if (Math.abs(r.rx) > 0.12) r.did.y += DT; } else if (r.gndT > 0.2) r.did.p = r.did.y = 0;
    r.lxV += (this.axis('lx', clamp((inp.lx || 0) * r.sens, -1, 1)) - r.lxV) * 0.2; this.axis('ly', inp.ly || 0); const vx = this.axis('rx', inp.rx || 0), vy = this.axis('ry', inp.ry || 0);
    r.snap = Math.max(r.snap * (1 - DT / 0.3), sat(Math.hypot(vx, vy) / 9)); // jak szybko poszła gałka tułowia: gwałtowny zamach daje więcej pędu niż powolny
    const c = inp.crouch || 0, c0 = r.crouch; r.crouch = near(c0, c, c > c0 ? 14 : 45); if (c < c0 - 0.15 && c < 0.2 && c0 > 0.2 && r.popT > 0.3 && !r.air) { r.popT = 0; r.popK = c0; } else r.popT += DT;
    for (const e of [0, 1]) { const on = e ? inp.grabR : inp.grabL; r.reach[e] = near(r.reach[e], on ? 1 : 0, on || !r.air ? 17 : 11); } // po puszczeniu narty ciało otwiera się łagodnie
  }
}
