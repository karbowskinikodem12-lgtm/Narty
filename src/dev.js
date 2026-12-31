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
    if (G) { const k = G.findIndex((q) => q.d > d + 2.5), q = G[k], m = G[k + 1]; if (q) { td = Math.max(q.d, d + 5); to = q.o; if (m && q.d - d < v * 0.55) { const w = 1 - (q.d - d) / (v * 0.55); td = q.d + (m.d - q.d) * w; to = q.o + (m.o - q.o) * w; } } }
    const r = trick && W.ramps.find((q) => q.d + q.L > d + 1 && q.d < d + 95 && !q.mound && !q.box); if (r) { td = r.d - d > 26 ? d + (r.d - d) * 0.7 : r.d + r.L; to = r.o * (r.d - d > 26 ? clamp(1.25 - (r.d - d) / 95, 0.3, 1) : 1); }
    const e = wrapPi(Math.atan2(c.x(td) + to - P.pos.x, td - d) - Math.atan2(P.vel.x, -P.vel.z)), near = r && r.d - d < 22, slow = (Math.abs(e) > 0.55 && v > 12 * skill) || v > vmax * skill;
    i.lx = clamp(e * (near ? 3.6 : 2.6), -1, 1); i.ly = slow ? -0.8 : v < 6 ? 1 : 0; if (slow) i.lx = clamp(e * 3, -1, 1);
    if (near && r.H > 0.8) { const u = d - r.d; i.crouch = u > -13 && u < r.L - 2.8 ? 1 : 0; if (u >= r.L - 3.2 - v * 0.14) { i.ry = -Math.sign(f); i.rx = Math.sign(s); if (f && s) i.rx *= 0.85; } } return i;
  };
}
/** Lot: trzyma wychylenie tułowia, dopóki brakuje obrotu, a potem puszcza gałki i czeka na śnieg. */
export function stunt(R, P, i, f, s, g) {
  const t = R.land.time, nf = Math.abs(f) * TAU, ns = Math.abs(s) * Math.PI, pred = Math.abs(P.flip) + Math.abs(P.flipV) * t, ps = Math.abs(P.spin) + Math.abs(P.spinV) * t; const go = t > 0.55;
  if (go && f && pred < nf - 0.5) { i.ry = -Math.sign(f); i.crouch = 1; } if (go && s && ps < ns - 0.4) { i.rx = Math.sign(s); i.crouch = 1; } if (g && t > 0.4 && P.airT > 0.15) Object.assign(i, g);
}
/** Symuluje cały przejazd bez rysowania i zwraca wynik. */
export async function simulate(game, cfg, opt = {}) {
  const R = game.view.render; game.view.render = () => {}; await game.start(cfg, () => {}); const read = game.input.read; game.input.read = autopilot(game, opt); let n = 0; const log = [], why = {}, crash = game.player.cb.crash; game.player.cb.crash = (w, ...a) => { why[w] = (why[w] || 0) + 1; crash(w, ...a); };
  while (!game.run.shown && n++ < 60 * (opt.max || 240) && (!opt.until || !opt.until(game))) { game.update(1 / 60); if (opt.trace && n % opt.trace === 0) log.push([Math.round(-game.player.pos.z), Math.round(game.player.kmh), +game.player.g.o.toFixed(1), game.player.air ? 'A' : game.player.crashed ? 'X' : 'g']); }
  game.input.read = read; game.player.cb.crash = crash; game.view.render = R; const r = game.run;
  return { t: +r.t.toFixed(2), pen: r.pen, score: r.score, top: Math.round(r.top), crashes: r.crashes, why, hit: r.hit, missed: r.missed, tricks: r.tricks, best: r.bestName, bestPts: r.bestTrick, combo: r.bestCombo, jump: Math.round(r.bestJump), pos: r.pos, medal: r.medal, crystals: r.crystals, d: Math.round(-game.player.pos.z), state: game.state, log };
}
