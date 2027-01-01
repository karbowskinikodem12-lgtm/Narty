// Autopilot do testów i strojenia czasów: import('/src/dev.js') w konsoli.
import { clamp, wrapPi } from './util.js';
import { idle } from './input.js';
const TAU = Math.PI * 2;
/**
 * Jedzie wychyleniami gałek, tak jak gracz: patrzy na punkt trasy przed sobą, hamuje przed ciasnym łukiem, a na skoczni kuca i wybija się przy krawędzi.
 * `plan`: lista trików [salta (+tył/−przód), półobroty (+prawo/−lewo), wejście lotu, np. { grabR: 1, ly: -1 }], robionych po kolei.
 */
export function autopilot(game, { trick = false, skill = 1, vmax = 27, plan = [[0, 2, null], [1, 0, null], [0, 2, { grabR: 1, ly: -1 }], [0, 1, { grabL: 1 }]] } = {}) {
  let n = 0, was = false;
  return () => {
    const P = game.player, R = P.rider, W = game.world, c = W.course, d = -P.pos.z, v = P.speed, i = idle(), G = game.run?.mode === 'slalom' ? W.gates.list : null, [f, s, g] = plan[n % plan.length];
    if (R.air) { was = true; if (trick) stunt(R, P, i, f, s, g); return i; } if (was) { was = false; if (R.lastAir > 0.6) n++; }
    if (P.crashed) { i.ly = 1; return i; } let td = d + clamp(v * 1.3, 9, 40), to = 0;
    if (G) return slalom(P, c, G, d, v, i, skill);
    const r = trick && W.ramps.find((q) => q.d + q.L > d + 1 && q.d < d + 95 && !q.mound && !q.box); if (r) { td = r.d - d > 26 ? d + (r.d - d) * 0.7 : r.d + r.L; to = r.o * (r.d - d > 26 ? clamp(1.25 - (r.d - d) / 95, 0.3, 1) : 1); }
    const e = wrapPi(Math.atan2(c.x(td) + to - P.pos.x, td - d) - Math.atan2(P.vel.x, -P.vel.z)), near = r && r.d - d < 22, slow = (Math.abs(e) > 0.55 && v > 12 * skill) || v > vmax * skill;
    i.lx = clamp(e * (near ? 3.6 : 2.6), -1, 1); i.ly = slow ? -0.8 : v < 6 ? 1 : 0; if (slow) i.lx = clamp(e * 3, -1, 1);
    if (near && r.H > 0.8) { const u = d - r.d; i.crouch = u > -13 && u < r.L - 2.8 ? 1 : 0; if (u >= r.L - 3.2 - v * 0.14) { i.ry = -Math.sign(f); i.rx = Math.sign(s); if (f && s) i.rx *= 0.85; } } return i;
  };
}
/** Slalom: gładki tor przez środki bramek, zwalnianie pługiem przed ciasnym łukiem i skręt proporcjonalny do potrzebnej krzywizny. */
function slalom(P, c, G, d, v, i, skill) {
  const path = (s) => { const k = G.findIndex((q) => q.d > s), b = G[k], a = G[k - 1] || { d: 0, o: 0 }; if (!b) return G[G.length - 1].o * 0.5; return a.o + (b.o - a.o) * (0.5 - Math.cos(((s - a.d) / (b.d - a.d)) * Math.PI) / 2); }, X = (s) => c.x(s) + path(s);
  const cur = (s, h = 5) => (X(s + h) - 2 * X(s) + X(s - h)) / (h * h) / (1 + ((X(s + h) - X(s - h)) / (2 * h)) ** 2) ** 1.5; let vm = 23; for (let s = d; s < d + v * 2.8; s += 4) vm = Math.min(vm, Math.sqrt((4 * skill) / Math.max(Math.abs(cur(s)), 0.004)) + Math.max(0, s - d - v * 0.3) * 0.08);
  const D = clamp(v * 1.1, 6, 28), e = wrapPi(Math.atan2(X(d + D) - P.pos.x, D) - Math.atan2(P.vel.x, -P.vel.z)); i.lx = clamp((((2 * Math.sin(e)) / D) * 0.85 + cur(d + v * 0.45) * 0.35) * v * v * 0.115 + e * 0.3, -1, 1); i.vm = vm;
  if (v > vm) { const k = clamp((v - vm) * 0.45, 0.2, 1); if (Math.abs(i.lx) < 0.15) i.ly = -k; else i.ly = -(0.5 + k * 0.25); } else if (v < 7) i.ly = 1; return i;
}
/** Tor w otwartym świecie: patrzy na oś przed sobą (albo na środek bramki), zwalnia przed łukiem i na zbyt dużej prędkości. */
export function trackPilot(T, P, { gates = null, vmax = T.wild ? 21 : 31, skill = 1 } = {}) {
  T.follow(P.pos.x, P.pos.z); const d = T.d, v = P.speed, i = idle(); if (P.rider.air) return i; if (P.crashed) { i.ly = 1; return i; } const off = (s) => { if (!gates) return 0; const k = gates.findIndex((q) => q.d > s), b = gates[k], a = gates[k - 1] || { d: 0, o: 0 }; if (!b) return gates[gates.length - 1].o * 0.5; return a.o + (b.o - a.o) * (0.5 - Math.cos(((s - a.d) / (b.d - a.d)) * Math.PI) / 2); };
  const cur = (s) => (T.dx(s + 9) - T.dx(s - 9)) / 18 + (off(s + 5) - 2 * off(s) + off(s - 5)) / 25; let vm = vmax; for (let s = d; s < d + v * 2.6; s += 5) vm = Math.min(vm, Math.sqrt((5.2 * skill) / Math.max(Math.abs(cur(s)), 0.004)) + Math.max(0, s - d - v * 0.3) * 0.09);
  const D = clamp(v * (gates ? 0.95 : 1.15), 7, 34), q = T.at(d + D, off(d + D)), e = wrapPi(Math.atan2(-P.vel.x, -P.vel.z) - Math.atan2(-(q.x - P.pos.x), -(q.z - P.pos.z))); i.lx = clamp((((2 * Math.sin(e)) / D) * 0.85 + cur(d + v * 0.45) * 0.35) * v * v * 0.115 + e * 0.3, -1, 1);
  if (v > vm) { const k = clamp((v - vm) * 0.4, 0.2, 1); if (Math.abs(i.lx) < 0.15 && v < 20) i.ly = -k; else { i.ly = -(0.5 + k * 0.4); if (v > vm + 3) i.lx = clamp(i.lx * 1.4 || 0.4, -1, 1); } } else if (v < 7) i.ly = 1; return i;
}
/** Lot: trzyma gałkę, dopóki do celu zostaje więcej, niż ciało dokręci samo, a potem puszcza i pozwala się wyrównać do lądowania. */
export function stunt(R, P, i, f, s, g) {
  const t = R.land.time, nf = Math.abs(f) * TAU, ns = Math.abs(s) * Math.PI; if (P.airT < 0.06) R.apGo = t > 0.35 + 0.6 * Math.abs(f) + 0.17 * Math.abs(s); /* z krótkiego podskoku nie rzuca się salta */ const go = R.apGo && t > 0.3, I = R.air3.I, cf = Math.min(t, (I * Math.abs(P.flipV)) / 280 + 0.05), cs = Math.min(t, (I * Math.abs(P.spinV)) / 140 + 0.05); /* tyle ciało dokręci samo po puszczeniu gałki */
  if (go && f && Math.abs(P.flip) + Math.abs(P.flipV) * cf < nf - 0.9) i.ry = -Math.sign(f); if (go && s && Math.abs(P.spin) + Math.abs(P.spinV) * cs < ns - 0.6) i.rx = Math.sign(s); if ((i.ry && Math.abs(f) > 1) || (i.rx && Math.abs(s) > 3)) i.crouch = 1; if (g && R.apGo && t > 0.4 && P.airT > 0.15) Object.assign(i, g);
}
/** Symuluje cały przejazd bez rysowania i zwraca wynik. */
export async function simulate(game, cfg, opt = {}) {
  const R = game.view.render; game.view.render = () => {}; await game.start(cfg, () => {}); const read = game.input.read; game.input.read = autopilot(game, opt); let n = 0; const log = [], why = {}, crash = game.player.cb.crash; game.player.cb.crash = (w, ...a) => { why[w] = (why[w] || 0) + 1; crash(w, ...a); };
  while (!game.run.shown && n++ < 60 * (opt.max || 240) && (!opt.until || !opt.until(game))) { game.update(1 / 60); if (opt.trace && n % opt.trace === 0) log.push([Math.round(-game.player.pos.z), Math.round(game.player.kmh), +game.player.g.o.toFixed(1), game.player.air ? 'A' : game.player.crashed ? 'X' : 'g']); }
  game.input.read = read; game.player.cb.crash = crash; game.view.render = R; const r = game.run;
  return { t: +r.t.toFixed(2), pen: r.pen, score: r.score, top: Math.round(r.top), crashes: r.crashes, why, hit: r.hit, missed: r.missed, tricks: r.tricks, best: r.bestName, bestPts: r.bestTrick, combo: r.bestCombo, jump: Math.round(r.bestJump), pos: r.pos, medal: r.medal, crystals: r.crystals, d: Math.round(-game.player.pos.z), state: game.state, log };
}
