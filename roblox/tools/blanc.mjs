// Wycinek otwartego świata przenoszony do Robloxa: masyw Mont Blanc z Chamonix, Argentière, Vallée Blanche i Courmayeur. Współrzędne [u, v] jak w src/massif-data.js.
import * as M from '../../src/massif-data.js'; import { SECRETS } from '../../src/secrets.js'; import { Relief, toU, toV, toX, toZ } from '../../src/relief.js'; import { startSpots, relief } from '../../src/massif.js'; import { assets } from '../../src/assets.js'; import { demo } from '../../test/alps.mjs';
/** `box`: gdzie wolno jeździć, `dem`: jaki kawałek mapy wysokości trafia do gry (z zapasem na widok), `at`: punkt zero świata. */
export const BLANC = { box: [44, 410, 446, 906], dem: [0, 330, 572, 960], at: [232, 655] };
const [u0, v0, u1, v1] = BLANC.box, inn = (u, v) => u > u0 && v > v0 && u < u1 && v < v1, all = (P) => P.every((_, i) => i % 2 || inn(P[i], P[i + 1]));
export function blanc() {
  const reg = new Set(['montblanc', 'blanche', 'chamonix', 'argentiere', 'courmayeur']);
  return { AREA: { ...M.AREA, u0, v0, u1, v1 }, REGIONS: M.REGIONS.filter((r) => reg.has(r.id) || r.at.some((a) => inn(...a))), PISTES: M.PISTES.filter((p) => all(p.pts)), PARKS: M.PARKS.filter((p) => inn(...p.at)), LIFTS: M.LIFTS.filter((l) => inn(...l.top) && inn(...l.bottom)), ZONES: M.ZONES.filter((z) => all(z.pts)), CHUTES: M.CHUTES.filter((c) => inn(...c.at)), LINES: [], PEAKS: M.PEAKS.filter((p) => inn(p[1], p[2])), HUTS: M.HUTS.filter((p) => inn(p[1], p[2])), VILLAGES: M.VILLAGES.filter((p) => inn(...p.at)), COLORS: M.COLORS, SUMMIT_STARTS: M.SUMMIT_STARTS, SECRETS: SECRETS.filter((s) => s.area === 'massif' && inn(...s.at)) };
}
const lit = (v) => (v === null || v === undefined ? 'nil' : typeof v === 'string' ? JSON.stringify(v).replace(/\\u([0-9a-f]{4})/g, '\\u{$1}') : typeof v !== 'object' ? String(v) : Array.isArray(v) ? `A({${v.map((x, i) => (i ? '' : '[0] = ') + lit(x)).join(', ')}${v.length ? ', ' : ''}length = ${v.length}})` : `{${Object.entries(v).filter(([, x]) => x !== undefined && typeof x !== 'function').map(([k, x]) => `[${JSON.stringify(k)}] = ${lit(x)}`).join(', ')}}`);
/** Domy w tych samych miejscach co w przeglądarce, przed przesunięciem punktu zero. */
function houses() { const R = new Relief(demo('massif')); return R.huts.filter((h) => inn(toU(h.x), toV(h.z))).map((h) => [h.x, h.z, h.yaw, h.model, h.name]); }
/** Mapa wysokości wycinka w ćwiartkach metra. */
export function dem() { const D = demo('massif'), [a, b, c, d] = BLANC.dem, w = c - a, n = d - b, h = new Int16Array(w * n); for (let v = 0; v < n; v++) for (let u = 0; u < w; u++) h[v * w + u] = Math.round(D.h[(v + b) * D.w + u + a] * 4); return { h, w, n, u0: a, v0: b }; }
/** Miejsca startu w wycinku, we współrzędnych świata z punktem zero w `at`. */
function spots() {
  assets.dem.massif = demo('massif'); const R = relief('massif'); R.rebase(...BLANC.at); const L = startSpots(R).map((s) => ({ ...s, x: toX(s.u), z: toZ(s.v) })), ok = new Set(['argentiere', 'blanche', 'montblanc', 'chamonix', 'courmayeur']);
  return L.filter((s) => inn(s.u, s.v)).map(({ u, v, ...s }) => ({ ...s, x: +s.x.toFixed(2), z: +s.z.toFixed(2), region: ok.has(s.region) ? s.region : 'montblanc' }));
}
/** Dane wycinka jako moduł Luau; zastępuje massif-data i secrets. */
export function data() { const D = blanc(); return `-- Dane masywu Mont Blanc wycięte z src/massif-data.js i src/secrets.js przez roblox/tools/blanc.mjs. Nie poprawiaj ręcznie.\nlocal A = require(script.Parent.JS).arr\nlocal M = {}\n${Object.entries(D).map(([k, v]) => `M.${k} = ${lit(v)}`).join('\n')}\nM.HOUSES = {${houses().map((h) => `{ ${h.map(lit).join(', ')} }`).join(', ')}}\nM.SPOTS = {\n${spots().map((s) => '\t' + lit(s)).join(',\n')}\n}\nM.AT = { ${BLANC.at.join(', ')} }\nfunction M.altitude(y) return y / M.AREA.vs + M.AREA.sea end\nreturn M\n`; }
