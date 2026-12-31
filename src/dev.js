// Autopilot do testów i strojenia czasów: import('/src/dev.js') w konsoli.
import { clamp, wrapPi } from './util.js';
const cam = { x: 0, y: 0, held: false };
/** Jedzie środkiem trasy albo na skocznie. `plan`: lista trików [salta (+tył/−przód), półobroty, chwyt [x, y] | null], robionych po kolei. */
export function autopilot(game, { trick = false, skill = 1, boost = true, plan = [[0, 2, null], [1, 0, null], [0, 2, [0, -1]], [0, 1, [1, 0]]] } = {}) {
  let n = -1, was = false;
  return () => {
    const P = game.player, c = game.world.course, d = -P.pos.z, sp = P.speed, m = game.run?.mode, G = m === 'slalom' ? game.world.gates.list : null; let td = d + 9 + sp * 0.62, to = 0;
    if (P.air && !was) n++; was = P.air;
    if (P.air) {
      const i = { x: 0, y: 0, jump: false, jumpPressed: false, boost: false, cam }, h = P.pos.y - P.g.h; if (!trick || P.airT < 0.06) return i; const [f, s, g] = plan[n % plan.length], T = Math.PI, left = (P.vel.y + Math.sqrt(Math.max(0, P.vel.y ** 2 + 2 * 9.81 * Math.max(0, h)))) / 9.81;
      if (left < 0.28) return i; const need = (left > 0.5 || P.flip || P.spin);
      if (need && f && Math.abs(P.flip) < (Math.abs(f) * 2 - 0.55) * T && (P.flip || left > 0.8 * Math.abs(f))) i.y = -Math.sign(f); if (need && s && Math.abs(P.spin) < (s - 0.5) * T && (P.spin || left > 0.28 * s)) i.x = 1;
      if (g && left > 0.45 && P.airT > 0.15) { i.jump = true; if (!P.grabbing) { i.x = g[0]; i.y = g[1]; } } return i;
    }
    if (G) { const g = G.find((q) => q.d > d + 1), k = g && G[G.indexOf(g) + 1]; if (g) { td = g.d; to = g.o; if (k && g.d - d < 5) { td = k.d; to = k.o; } } }
    else if (trick) { const r = game.world.ramps.find((q) => q.d + q.L > d + 1 && q.d < d + 90 && !q.mound); if (r) { td = Math.max(d + 6, Math.min(r.d + r.L, d + 9 + sp * 0.6)); to = r.o * clamp(1 - (r.d - d) / 120, 0.5, 1); if (r.d - d < 45) to = r.o; } }
    const x = c.x(td) + to, e = wrapPi(Math.atan2(-(x - P.pos.x), td - d) - P.yaw), bend = Math.abs(c.dx(d + 40) - c.dx(d)), slow = (G && sp > 21 * skill) || bend * sp > 17 * skill, u = P.g.ramp, lip = u && !u.box && !u.mound && P.g.u > u.L - 2.4;
    return { x: clamp(-e * 3.2, -1, 1), y: slow ? -1 : 1, jump: false, jumpPressed: !!(trick && lip), boost: boost && !slow && sp < 26, cam };
  };
}
/** Symuluje cały przejazd bez rysowania i zwraca wynik. */
export async function simulate(game, cfg, opt = {}) {
  const R = game.view.render; game.view.render = () => {}; await game.start(cfg, () => {}); const read = game.input.read; game.input.read = autopilot(game, opt); let n = 0; const log = [], why = {}, crash = game.player.cb.crash; game.player.cb.crash = (w, ...a) => { why[w] = (why[w] || 0) + 1; crash(w, ...a); };
  while (!game.run.shown && n++ < 60 * (opt.max || 240) && (!opt.until || !opt.until(game))) { game.update(1 / 60); if (opt.trace && n % opt.trace === 0) log.push([Math.round(-game.player.pos.z), Math.round(game.player.kmh), +game.player.g.o.toFixed(1), game.player.air ? 'A' : game.player.crashed ? 'X' : 'g']); }
  game.input.read = read; game.player.cb.crash = crash; game.view.render = R; const r = game.run;
  return { t: +r.t.toFixed(2), pen: r.pen, score: r.score, top: Math.round(r.top), crashes: r.crashes, why, hit: r.hit, missed: r.missed, tricks: r.tricks, best: r.bestName, bestPts: r.bestTrick, combo: r.bestCombo, jump: Math.round(r.bestJump), pos: r.pos, medal: r.medal, crystals: r.crystals, d: Math.round(-game.player.pos.z), state: game.state, log };
}
