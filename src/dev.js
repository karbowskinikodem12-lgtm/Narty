// Autopilot do testów i strojenia czasów: import('/src/dev.js') w konsoli.
import { clamp, wrapPi } from './util.js';
export function autopilot(game, { trick = false, skill = 1, boost = true } = {}) {
  return () => {
    const P = game.player, c = game.world.course, d = -P.pos.z, sp = P.speed, G = game.run?.mode === 'slalom' ? game.world.gates.list : null; let td = d + 9 + sp * 0.62, to = 0;
    if (G) { const g = G.find((q) => q.d > d + 1), n = g && G[G.indexOf(g) + 1]; if (g) { td = g.d; to = g.o; if (n && g.d - d < 5) { td = n.d; to = n.o; } } }
    else if (trick) { const r = game.world.ramps.find((q) => q.d + q.L > d + 1 && q.d < d + 90); if (r) { td = Math.max(d + 6, Math.min(r.d + r.L, d + 9 + sp * 0.6)); to = r.o * clamp(1 - (r.d - d) / 120, 0.5, 1); if (r.d - d < 45) to = r.o; } }
    const x = c.x(td) + to, want = Math.atan2(-(x - P.pos.x), td - d), e = wrapPi(want - P.yaw), bend = Math.abs(c.dx(d + 40) - c.dx(d)), slowG = G && sp > 21 * skill;
    const u = P.g.ramp, lip = u && !u.box && P.g.u > u.L - 2.2; return { steer: clamp(e * 3.2, -1, 1), accel: true, up: false, brake: slowG || bend * sp > 17 * skill ? 1 : 0, jump: false, jumpPressed: trick && lip, boost: boost && !P.air && sp < 26, q: trick && P.air && P.airT < P.dbgAir, e: trick && P.air && P.airT > 0.1 && P.airT < 0.75 && P.g.h < P.pos.y - 2.5 };
  };
}
/** Symuluje cały przejazd bez rysowania i zwraca wynik. */
export async function simulate(game, cfg, opt = {}) {
  const R = game.view.render, T = game.ui; game.view.render = () => {}; await game.start(cfg, () => {}); const read = game.input.read; game.input.read = autopilot(game, opt); game.player.dbgAir = opt.spin ?? 0.5; let n = 0; const log = [];
  while (!game.run.shown && n++ < 60 * 240 && (!opt.until || !opt.until(game))) { game.update(1 / 60); if (opt.trace && n % opt.trace === 0) log.push([Math.round(-game.player.pos.z), Math.round(game.player.kmh), +game.player.g.o.toFixed(1), game.player.air ? 'A' : game.player.crashed ? 'X' : 'g']); }
  game.input.read = read; game.view.render = R; const r = game.run; void T; return { t: +r.t.toFixed(2), pen: r.pen, score: r.score, top: Math.round(r.top), crashes: r.crashes, hit: r.hit, missed: r.missed, tricks: r.tricks, best: r.bestName, pos: r.pos, medal: r.medal, crystals: r.crystals, d: Math.round(-game.player.pos.z), state: game.state, log };
}
