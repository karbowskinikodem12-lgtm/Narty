// Masyw: jeden otwarty świat 99 × 51 km. Składa teren z kafli, las, skały, snowparki, wyciągi i zabudowę, a wszystko poza rzeźbą powstaje dopiero w pobliżu narciarza.
import * as THREE from 'three';
import { World } from './world.js';
import { Track } from './track.js';
import { Relief, toX, toZ, toU, toV } from './relief.js';
import { SPOT_AT } from './massif-spots.js';
import { Tiles, Patch } from './tiles.js';
import { snowMaterial } from './snow.js';
import { rockGeometries, rockGeometriesFar, rockMaterial, treeU, TREE } from './flora.js';
import { bake, place } from './crags.js';
import { shared } from './terrain.js';
import { assets, loadArea } from './assets.js';
import * as P from './props.js';
import { AREA, altitude, useArea, COLORS, SUMMIT_STARTS } from './massif-data.js';
import { rng, T as M4, clamp, sat, lerp, smooth, disposeTree, freeze } from './util.js';

const CH = 64, SB = 256, CELLT = 7.1, tick = () => new Promise((r) => setTimeout(r)), _o = { full: true }, _v = new THREE.Vector3(), _p = {}, NONE = [];
const RELIEF = {};
/** Rzeźba bieżącego regionu: jedna na całą grę, korzysta z niej świat i mapa wyboru startu. Podany region staje się bieżący. */
export function relief(id = AREA.id) { if (useArea(id) || !RELIEF[id]) { if (RELIEF[id]) RELIEF[id].enter(); else RELIEF[id] = new Relief(assets.dem[id]); SPOTS[id]?.forEach(settle); } return RELIEF[id]; }

/** Zjazd z punktu wzdłuż spadku: zwraca kurs startowy i ocenę (im niżej, tym lepiej). Narty muszą od razu stać w linii spadku, a stok nie może zaraz wypłaszczyć się ani przechodzić w urwisko. */
function runout(R, x, z) {
  const G = (X, Z, d) => { const a = (R.height(X + d, Z) - R.height(X - d, Z)) / (2 * d), b = (R.height(X, Z + d) - R.height(X, Z - d)) / (2 * d); return [a, b, Math.hypot(a, b)]; }, n = G(x, z, 1.6), w = G(x, z, 6), W = (v) => Math.max(0, 0.2 - v) * 7 + Math.max(0, v - 0.66) * 3; if (w[2] < 0.06) return [0, 9];
  const yaw = Math.atan2(w[0], w[1]), off = 1 - (n[0] * w[0] + n[1] * w[1]) / (n[2] * w[2] + 1e-6); let q = W(w[2]) * 1.5 + off * 6, dx = -w[0] / w[2], dz = -w[1] / w[2], y = R.height(x, z), X = x, Z = z; for (let i = 0; i < 7; i++) { X += dx * 9; Z += dz * 9; const g = G(X, Z, 4), h = R.height(X, Z), k = (y - h) / 9; q += W(k) * (i < 3 ? 1 : 0.5); y = h; dx = dx * 0.5 - (g[0] / (g[2] + 1e-6)) * 0.5; dz = dz * 0.5 - (g[1] / (g[2] + 1e-6)) * 0.5; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; } return [yaw, q];
}
/** Wolne miejsce w pobliżu punktu, z którego da się od razu zjechać: bez drzew, skał, budynków i skoczni. Zwraca [x, z, kurs]. */
export function safeSpot(R, x, z, rough = 1) {
  let best = null, m = 1e9; for (let k = 0; k < 130; k++) {
    const r = Math.sqrt(k) * 6, a = k * 2.4, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (!R.inside(X, Z, 20)) continue; const o = R.at(X, Z, _o); let s = Math.max(0, o.g - 0.74 * rough) * 5 + o.f * 2 + r * 0.006; if (R.q.ch && Math.abs(R.q.ce) < 2) s += 1; if (s >= m) continue; if (R.huts.some((q) => Math.hypot(q.x - X, q.z - Z) < q.r + 8)) continue; if (R.lifts.some((l) => Math.hypot(l.x0 - X, l.z0 - Z) < 11 || Math.hypot(l.x1 - X, l.z1 - Z) < 11)) continue; if (rocky(R, X, Z)) s += 2; if (o.alt < 2350 && o.f > 0.02) s += 0.6;
    if (s >= m) continue; const [yaw, q] = runout(R, X, Z); s += q; if (s < m) { m = s; best = [X, Z, yaw]; } if (s < 0.06) break; } return best || [x, z, R.down(x, z)];
}
/** Czy w polu 64 × 64 m wylosowano w tym miejscu skałę (te same liczby, których użyje las i skały). */
function rocky(R, x, z) { const C = R.rocks, ci = Math.floor(x / CH), cj = Math.floor(-z / CH); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = (ci + i) * 8192 + cj + j; let L = C.get(k); if (!L) { if (C.size > 400) C.clear(); C.set(k, (L = rockSpots(R, ci + i, cj + j))); } for (const o of L) if (Math.hypot(o.x - x, o.z - z) < o.s + 3.5) return true; } return false; }
function rockSpots(R, ci, cj) {
  const r = rng(((ci + R.ox / CH) * 374761393) ^ ((cj - R.oz / CH) * 668265263) ^ 1409), x0 = ci * CH, d0 = cj * CH; R.base(x0 + CH / 2, -d0 - CH / 2); const g0 = Math.hypot(R.bx, R.bz) / AREA.vs, q = R.zoneAt(x0 + CH / 2, -d0 - CH / 2), rk = q?.feat.rock || 0, n = Math.floor(0.35 + 5 * smooth(0.45, 0.85, g0) + rk * 3.5 + r() * 1.4), L = [];
  for (let i = 0; i < n; i++) { const x = x0 + r() * CH, z = -d0 - r() * CH, s = r.range(0.7, 2.1) * (r() < 0.3 ? r.range(1, 2.6) : 1), e = { x, z, s, sy: s * r.range(0.8, 1.3), ry: r() * 6.28, t1: r.range(-0.2, 0.2) }, flat = r() < 0.6, o = R.at(x, z, _o), ch = R.q.ch && R.q.ce < 1.5 + s; if (o.t < 6 + s || ch || (o.g < 0.3 && flat) || o.g > 1.3 || R.q.lift < 200) continue; e.h = o.h; L.push(e); } return L;
}
/** Formacje skalne i lodowe w polu 64 × 64 m: iglice na graniach, płyty i turnie na stromym, seraki na załamaniach lodowca. Każda grupa ma jedną dużą i kilka mniejszych brył, jak w naturze. */
function cragSpots(R, ci, cj, busy) {
  const r = rng(((ci + R.ox / CH) * 374761393) ^ ((cj - R.oz / CH) * 668265263) ^ 5501), L = [], x = ci * CH + r() * CH, z = -cj * CH - r() * CH, p = r(), h0 = R.base(x, z), g0 = Math.hypot(R.bx, R.bz) / AREA.vs, fx = R.bx, fz = R.bz, A = altitude(h0); if (A < 1750 || g0 > 1.5) return L;
  const d = 45, cv = (R.base(x + d, z) + R.base(x - d, z) + R.base(x, z + d) + R.base(x, z - d) - 4 * h0) / d, rk = R.zoneAt(x, z)?.feat.rock || 0, o = R.at(x, z, _o), ser = o.ser || 0, yaw = Math.atan2(fx, fz); let kind = null;
  if (ser > 0.12 && p < 0.85) kind = 'ice'; else if (cv < -0.42 && g0 > 0.3 && A > 2050 && p < 0.62 + rk * 0.2) kind = 'ridge'; else if (g0 > 0.5 && p < 0.30 + 0.35 * smooth(0.55, 0.85, g0) + rk * 0.25) kind = 'face'; else if (g0 > 0.16 && p > 0.955) kind = 'lone'; else if (g0 > 0.24 && g0 < 0.62 && p > 0.935) kind = 'arch'; if (!kind) return L;
  const put = (name, X, Z, h, w, a, t = 0) => { const q = R.at(X, Z, _o), S = name === 'arch' ? w : h * w * 0.9 + 1; if (q.t < 15 + S || !q.open || q.g > 1.15 || R.q.lift < (12 + S) ** 2 || (R.q.ch && R.q.ce < 5 + S) || q.pk > 0.01 || busy(X, Z, 34)) return; L.push(place(name, X, q.h - (name === 'arch' ? 0.5 : h * 0.03 + q.g * h * w * 0.14), Z, h, w, a, t)); };
  if (kind === 'arch') { put('arch', x, z, r.range(8, 12), r.range(9, 13), yaw + r.range(-0.25, 0.25)); return L; }
  const n = kind === 'ice' ? r.int(3, 7) : kind === 'lone' ? r.int(1, 2) : r.int(2, 5), H = kind === 'ridge' ? r.range(6, 15) : kind === 'ice' ? r.range(3.2, 7.5) : kind === 'face' ? r.range(4, 10) : r.range(2.5, 6);
  for (let i = 0; i < n; i++) { const a = r() * 6.28, q = i ? H * r.range(0.45, 1.25) + 1.5 : 0, k = i ? r.range(0.3, 0.72) : 1, c = Math.cos(yaw), s = Math.sin(yaw), u = Math.cos(a) * q * 1.35, v = Math.sin(a) * q * 0.6, X = x + c * u + s * v, Z = z - s * u + c * v; put(kind === 'ice' ? (r() < 0.6 ? 'serac' : 'serac2') : kind === 'ridge' ? r.pick(['spire', 'spire2', 'spire', 'tower']) : kind === 'face' ? r.pick(['slab', 'tower', 'fin', 'tower']) : r.pick(['tower', 'slab']), X, Z, H * k, r.range(0.85, 1.25), kind === 'ice' ? r() * 6.28 : yaw + r.range(-0.5, 0.5), r.range(-0.1, 0.1)); }
  return L;
}
/** Czy punkt leży przy miejscu startu albo na pierwszych 60 m zjazdu z niego (tam nie stawiamy skał). */
function onLine(a, x, z, r, far = 60) { const X = x - a.x, Z = z - a.z; if (X * X + Z * Z > (far + 11) ** 2) return false; const u = -X * Math.sin(a.yaw) - Z * Math.cos(a.yaw), v = Math.abs(X * Math.cos(a.yaw) - Z * Math.sin(a.yaw)); return X * X + Z * Z < (9 + r) ** 2 || (u > 0 && u < far && v < 4 + r + u * 0.06); }
/** Pierwsze miejsce na trasie, z którego narty same ruszają: już wyrównane i z równym spadkiem przed sobą. */
export function wayStart(w) { const R = relief(); if (w.start) return w.start; for (const [lim, k, far] of [[0.07, 1, 420], [0.12, 1, 420], [0.26, 0.75, 420], [0.26, 0.5, 900], [0.14, 0.4, 2100], [0.4, 0.4, 2100]]) for (let s = 3; s < Math.min(far, w.len * 0.5); s += 3) { const p = w.at(s), c = Math.cos(p.yaw), n = Math.sin(p.yaw), h = (d, o) => R.height(p.x - n * d + c * o, p.z - c * d - n * o), y = h(0, 0); if (Math.abs(h(0, 4) - h(0, -4)) / 8 < lim && Math.abs(h(0, 1.2) - h(0, -1.2)) / 2.4 < lim && y - h(2, 0) > 0.42 * k && h(-1.5, 0) > y && y - h(8, 0) > 1.9 * k && y - h(20, 0) > 5 * k && w.y(s + 6) - w.y(s + 60) > 13 * k) return (w.start = s); } return (w.start = 10); }
/** Opis miejsca startu. Położenie na mapie (u, v) jest stałe; x i z liczą się od bieżącego punktu zero. */
export function spotAt(R, kind, id, name, x, z, yaw, text, extra = {}) { const o = R.at(x, z, _o); return { kind, id, name, x, z, u: toU(x), v: toV(z), yaw, text, alt: Math.round(altitude(o.h)), region: R.region(x, z).id, ...extra }; }
/** Przelicza miejsce na współrzędne bieżącego świata. */
const settle = (s) => { if (s.u !== undefined) { s.x = toX(s.u); s.z = toZ(s.v); } return s; };
/** Kurs na starcie trasy: prosto w dół zbocza, ale najwyżej 30° od osi. Ustawiony w poprzek narciarz po kilku metrach by się zatrzymał. */
function aim(R, x, z, yaw) { const d = 4, a = Math.atan2(R.height(x + d, z) - R.height(x - d, z), R.height(x, z + d) - R.height(x, z - d)) - yaw, k = Math.atan2(Math.sin(a), Math.cos(a)); return yaw + Math.max(-0.52, Math.min(0.52, k)); }
/** Wszystkie punkty startu na mapie. Gotowe położenia są w massif-spots.js, bo szukanie zjazdu z 200 miejsc trwałoby na telefonie kilka sekund; `search` liczy je od nowa. */
const SPOTS = {};
export function startSpots(R = relief(), search = false) {
  if (SPOTS[R.area] && !search) return SPOTS[R.area]; const L = [], known = (kind, id, f) => { const a = !search && SPOT_AT[R.area]?.[`${kind}:${id}`]; return a ? [toX(a[0]), toZ(a[1]), a[2]] : f(); }, add = (kind, id, name, [x, z, yaw], text, extra) => L.push(spotAt(R, kind, id, name, x, z, yaw, text, extra));
  for (const l of R.lifts) add('lift', l.id, `Wyciąg ${l.name}`, known('lift', l.id, () => { const q = R.near(l.x0, l.z0), W = q.way?.kind === 'piste' && q.t < 60 && q.s < 160 ? q.way : null; if (!W) return safeSpot(R, l.x0 - Math.sin(l.yaw) * 20, l.z0 - Math.cos(l.yaw) * 20); const p = W.at(Math.max(wayStart(W), q.s), -W.wid * 0.45); return [p.x, p.z, aim(R, p.x, p.z, p.yaw)]; }), 'Górna stacja wyciągu');
  for (const w of R.ways) if (w.kind !== 'line') {
    const P = known(w.kind, w.id, () => { const p = w.at(w.kind === 'park' || w.kind === 'secret' ? 3 : wayStart(w), 0); return [p.x, p.z, w.kind === 'piste' ? aim(R, p.x, p.z, p.yaw) : p.yaw]; }), E = { len: Math.round(w.len), drop: Math.round((w.y(0) - w.y(w.len)) / AREA.vs) };
    if (w.kind === 'chute') add('chute', w.id, w.name, P, 'Ukryty żleb między skałami', E); else if (w.kind === 'secret') add('secret', w.id, w.name, P, w.def.text, { ...E, diff: w.def.diff, type: w.def.type }); else add(w.kind, w.id, w.name, P, w.kind === 'park' ? w.def.text : `${COLORS[w.def.color][0]} trasa`, { ...E, color: w.def.color, diff: w.def.diff });
  }
  for (const q of R.zones) add('zone', q.id, q.name, known('zone', q.id, () => { let a = q.P[0], b = q.P[1]; if (q.feat.tree) for (let i = 0; i < 30 && altitude(R.base(a, b)) > 2230; i++) { const t = (i / 30) * (q.P.length / 2 - 1), k = Math.floor(t) * 2; a = lerp(q.P[k], q.P[k + 2], t % 1); b = lerp(q.P[k + 1], q.P[k + 3], t % 1); } return safeSpot(R, a, b); }), q.text, { diff: q.diff, type: q.kind });
  for (const p of R.peaks) add('peak', p.name, p.name, known('peak', p.name, () => { const e = R.down(p.x, p.z); return safeSpot(R, p.x - Math.sin(e) * 14, p.z - Math.cos(e) * 14, 1.25); }), 'Szczyt', { start: SUMMIT_STARTS.includes(p.name), top: p.alt });
  for (const V of R.villages) add('village', V.name, V.name, known('village', V.name, () => safeSpot(R, toX(V.at[0]), toZ(V.at[1]))), 'Wioska w dolinie');
  return search ? L : (SPOTS[R.area] = L);
}
/** Przenosi punkt zero świata w okolicę miejsca startu. */
export function rebase(R, s) { if (s.u !== undefined && R.rebase(s.u, s.v)) { R.rocks.clear(); SPOTS[R.area]?.forEach(settle); } return settle(s); }

/** Wyciąg krzesełkowy ustawiony pod dowolnym kątem: wewnątrz pracuje ten sam wyciąg co na innych trasach. */
class SlantLift {
  constructor(T, l, far) {
    const c = Math.cos(l.yaw), s = Math.sin(l.yaw), W = (this.W = (x, z) => [l.x0 + c * x + s * z, l.z0 - s * x + c * z]), t = { height: (x, z) => T.height(...W(x, z)) }, away = { x: () => 1e6, half: () => 0 }; this.l = l; this.c = c; this.s = s; this.name = l.name;
    const L = (this.in = new P.Lift(t, { x: () => 0, half: () => 0, len: l.len, closest: () => away }, 1, { x: 0, top: 0, bottom: l.len })); L.far = far; this.group = new THREE.Group(); this.group.add(L.group, P.buildBoarding(t, L)); this.group.position.set(l.x0, 0, l.z0); this.group.rotation.y = l.yaw;
    this.obst = L.obst.map((o) => { const [x, z] = W(o.x, o.z); return { ...o, x, z, msg: 'Wyciąg!' }; }); const b = W(L.boardAt.x, L.boardAt.z + 2), e = W(L.exitAt.x, L.exitAt.z); this.boardAt = { x: b[0], z: b[1] - 2 }; this.exitAt = { x: e[0], z: e[1] }; this.up = L.up; this.total = L.total; this.e = new THREE.Vector3(); this.lx = 1e9;
  }
  get boost() { return this.in.boost; } set boost(v) { this.in.boost = v; } get hide() { return this.in.hide; } set hide(v) { this.in.hide = v; }
  board() { return this.in.board(); }
  chair(i, pos, dir) { const k = this.in.chair(i, pos, dir), [x, z] = this.W(pos.x, pos.z), dx = dir.x, dz = dir.z; pos.x = x; pos.z = z; dir.x = this.c * dx + this.s * dz; dir.z = -this.s * dx + this.c * dz; return k; }
  update(dt, eye) { const l = this.l, x = eye.x - l.x0, z = eye.z - l.z0; this.in.update(dt, this.e.set(this.c * x - this.s * z, eye.y, this.s * x + this.c * z)); }
}
const IDLE = { boost: 0, hide: -1, held: false, far: true, boardAt: { x: 1e9, z: 1e9 }, exitAt: { x: 0, z: 0 }, up: 1, total: 1, update() {}, board: () => 0, lx: 1e9 };

export class Massif extends World {
  constructor(scene, forest, quality) { super(scene, forest, quality); this.open = true; this.rockR = { low: 45, medium: 70, high: 100 }[quality] || 135; this.near0 = quality === 'low' ? 250 : quality === 'medium' ? 390 : quality === 'high' ? 640 : 800; }
  async build(def, onProgress = () => {}, at = null) {
    this.dispose(); this.def = def; this.cells.clear(); this.nets = null; this.gates = null; this.mist = null; this.models = []; this.chimneys = []; this.lampPos = []; this.huts = []; const q = this.quality; onProgress(0.04, 'Wypiętrzanie masywu'); await tick();
    await loadArea(def.area || 'massif'); const R = (this.relief = relief(def.area || 'massif')); at ||= this.want ? this.trackSpot(R, this.want[0]) : startSpots(R)[0]; rebase(R, at); onProgress(0.12, 'Wypiętrzanie masywu'); await tick(); this.track = null; this.trackSites = []; this.group = new THREE.Group(); this.scene.add(this.group); const T = (this.terrain = this.tiles = new Tiles(R, q, !!this.field)); this.scene.add(T.group); this.snow = snowMaterial({ field: !!this.field });
    let low = 1e9; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) low = Math.min(low, R.base(at.x + i * 900, at.z + j * 900)); this.course = { def, len: 1e9, d0: -1e9, d1: 1e9, routes: [1], x: () => 0, y: () => low + 60, half: () => 30, yaw: () => 0, dx: () => 0, slope: () => 0.25, closest() { return this; } }; this.lift = IDLE; this.lifts = []; this.sb = new Map(); this.ch = new Map(); this.sites = []; this.hash = new Map(); this.siteT = 0; this.ramps = []; this.rampSets = {}; treeU.uTreeD.value = this.near0; this.scene.add(this.forest.group); this.plan(); this.lay();
    await this.moveTo(at, (k) => onProgress(0.15 + k * 0.8, k < 0.5 ? 'Rzeźbienie zboczy' : 'Sadzenie lasu'));
  }
  /** Przygotowuje okolicę punktu, zanim pojawi się tam narciarz. Dalekie miejsce dostaje nowy świat z punktem zero w pobliżu (`keep`: bez tego, na przykład na szczycie wyciągu). */
  async moveTo(s, onProgress = () => {}, keep = false) {
    const R = relief(this.relief.area); settle(s); if (!keep && Math.hypot(s.x, s.z) > 9000) return this.build(this.def, onProgress, s);
    const eye = _v.set(s.x, R.height(s.x, s.z) + 4, s.z).clone(); this.home = { x: s.x, z: s.z, u: s.u, v: s.v, yaw: s.yaw }; for (const [a, b] of CORNERS) this.tiles.ensure(s.x + a * 45, s.z + b * 45);
    await this.tiles.prime(eye, tick, (k) => onProgress(k * 0.6)); for (let i = 0; i < 400 && this.woods(eye, 24); i++) { onProgress(0.6 + 0.3 * sat(i / 30)); await tick(); } this.siteT = 0; for (let i = 0; i < 60 && this.stream(eye); i++) { onProgress(0.9 + 0.1 * sat(i / 20)); await tick(); }
    if (this.field && !this.patch) { this.patch = new Patch(this.tiles); this.patch.move(s.x, s.z); this.field.attach(this.patch, { far: this.tiles.range[2] }); } this.follow(s.x, s.z); onProgress(1);
  }
  /** Spadek w kierunku jazdy, wygładzony: według niego ustawia się kamera. */
  pitch(x, z, yaw) { const R = this.relief, s = Math.sin(yaw), c = Math.cos(yaw), a = this.tiles.height(x, z), b = R.height(x - s * 26, z - c * 26), e = R.height(x - s * 12, z - c * 12); return clamp((a - b) / 26 * 0.6 + (a - e) / 12 * 0.4, -0.35, 1.15); }
  setMode(mode) { this.mode = mode; }
  /** Czy region jest już zbudowany i wystarczy się w nim przenieść. */
  ready(area) { return !!this.group && this.relief?.area === area; }
  follow(x, z) { if (!this.patch) return; const m = this.patch.move(x, z); if (m) this.field.shift(m); }

  // ---------------------------------------------------------------- ROZKŁAD OBIEKTÓW
  plan() {
    const R = this.relief; this.parks = [];
    for (const w of R.ways) if (w.kind === 'park') {
      const list = w.def.set.map((q) => this.ramp(w, q));
      this.parks.push({ w, list }); const m = w.at(w.len / 2); this.sites.push({ x: m.x, z: m.z, R: w.len / 2, make: (g, S) => this.park(w, list, g, S) });
    }
    for (const w of R.ways) if (w.kind === 'piste') for (let s = 0; s < w.len - 60; s += 480) { const e = Math.min(w.len, s + 480), m = w.at((s + e) / 2); this.sites.push({ x: m.x, z: m.z, R: 250, make: (g, S) => this.piste(w, s, e, g, S) }); }
    for (const w of R.ways) if (w.kind === 'chute') { const p = w.at(0); this.sites.push({ x: p.x, z: p.z, R: 20, make: (g) => this.board(g, p.x + Math.cos(p.yaw) * (w.wid + 3), p.z - Math.sin(p.yaw) * (w.wid + 3), p.yaw, w.name.toUpperCase(), 'ukryty żleb') }); }
    for (const w of R.ways) if (w.kind === 'secret') { for (const q of w.def.set) this.ramp(w, q); for (let s = 0; s < w.len - 60; s += 480) { const e = w.len - s < 540 ? w.len : s + 480, m = w.at((s + e) / 2); this.sites.push({ x: m.x, z: m.z, R: 260, make: (g, S) => this.secret(w, s, e, g, S) }); if (e === w.len) break; } }
    for (const q of R.zones) { const s = startSpots(R).find((a) => a.kind === 'zone' && a.id === q.id), c = Math.cos(s.yaw), n = Math.sin(s.yaw); this.sites.push({ x: s.x, z: s.z, R: 20, make: (g) => this.board(g, s.x + c * 7 - n * 9, s.z - n * 7 - c * 9, s.yaw, q.name.toUpperCase(), `${q.kind} · ${q.diff}`) }); }
    for (const p of R.peaks) this.sites.push({ x: p.x, z: p.z, R: 10, make: (g) => this.summit(p, g) });
    for (const l of R.lifts) this.sites.push({ x: l.x1, z: l.z1, x2: l.x0, z2: l.z0, R: 20, make: (g, S) => { const L = new SlantLift(this.tiles, l, this.quality === 'low' ? 400 : this.quality === 'medium' ? 520 : 700); g.add(L.group); S.lift = L; this.lifts.push(L); for (const o of L.obst) this.pin(o, S); this.lamp(L.W(7, l.len + 6), l.yaw, g, S); this.lamp(L.W(-7, -5), l.yaw, g, S); if (this.quality !== 'low') { const c = []; for (let i = 0; i < 7; i++) { const [x, z] = L.W(9 + (i % 4) * 2.1, l.len + 2 + i * 1.4); c.push({ x, z, rot: i * 1.7 }); } g.add(P.buildCrowd(this.tiles, c, l.id.length * 31)); } } });
    const big = R.huts.filter((h) => h.name), vil = R.villages.map((V) => { const X = toX(V.at[0]), Z = toZ(V.at[1]); return { V, X, Z, L: R.huts.filter((h) => !h.name && Math.hypot(h.x - X, h.z - Z) < V.r + 60) }; }); for (const h of big) this.sites.push({ x: h.x, z: h.z, R: 20, make: (g, S) => this.houses([h], g, S) }); for (const v of vil) this.sites.push({ x: v.X, z: v.Z, R: v.V.r, make: (g, S) => { this.houses(v.L, g, S); for (const h of v.L.filter((_, i) => i % 2 === 0)) this.lamp([h.x + Math.cos(h.yaw) * 9 + Math.sin(h.yaw) * 6, h.z - Math.sin(h.yaw) * 9 + Math.cos(h.yaw) * 6], h.yaw, g, S); } });
    this.crystals = { collect: (p) => { let out = NONE; for (const s of this.sites) if (s.cr && Math.hypot(s.x - p.x, s.z - p.z) < s.R + 60) { const g = s.cr.collect(p); if (g.length) out = out.length ? out.concat(g) : g; } return out; }, reset: () => { for (const s of this.sites) s.cr?.reset(); } };
  }
  /** Skocznia, rail albo box z listy [s, o, rodzaj, obrót] w układzie trasy. */
  ramp(w, [d, o, type, rot = 0]) { const p = w.at(d, o), r = { ...P.RAMP[type], type, d, o, x: p.x, z: p.z, yaw: p.yaw + rot, park: w.id }; this.ramps.push(r); const s = Math.sin(r.yaw), c = Math.cos(r.yaw), K = new Set(); for (let u = -1; u <= r.L + 1.5; u += 2.5) for (let v = -r.W / 2 - 1; v <= r.W / 2 + 1; v += Math.min(2.5, r.W / 2)) K.add(hk(r.x - s * u + c * v, r.z - c * u - s * v)); for (const k of K) { if (!this.hash.has(k)) this.hash.set(k, []); this.hash.get(k).push(r); } return r; }
  face(x, z, yaw) { return { x: () => x, yaw: () => yaw, half: () => 10 }; }
  pin(o, S) { this.obstacle(o); (S.obst ||= []).push(o); }
  lamp([x, z], rot, g, S) { const y = this.tiles.height(x, z), l = { x, y, z, rot }; if (this.near(x, z).some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.6)) return; (S.lamps ||= []).push(l); this.lampPos.push(l); g.add(P.buildLamps(this.tiles, null, [l])); this.pin({ x, z, r: 0.25, top: y + 9, msg: 'Latarnia!' }, S); }
  /** Drewniana tablica na dwóch słupkach. */
  board(g, x, z, yaw, text, sub) { const y = this.tiles.height(x, z), s = P.buildSign(text, 4.2, 0.95, sub); s.position.set(x, y + 2.3, z); s.rotation.y = yaw; g.add(s, P.buildPosts(x, y, z, yaw, 1.7)); }
  park(w, list, g, S) {
    const T = this.tiles, D = w.def, hi = this.quality !== 'low'; for (const r of list) P.buildRamp(T, r, this.snow, g); const p = w.at(27); g.add(P.buildArch(T, this.face(p.x, p.z, p.yaw), -p.z, D.name.toUpperCase(), `${D.diff} · ${Math.round(w.len)} m`, '#15181f', Math.min(17, w.wid * 0.6))); for (const s of [-1, 1]) { const q = w.at(27, s * Math.min(17, w.wid * 0.6)); this.pin({ x: q.x, z: q.z, r: 0.6, top: T.height(q.x, q.z) + 7, msg: 'Słup bramy!' }, S); }
    const L = [], F = [], C = ['#e4002b', '#ffffff', '#1769d2', '#f4b400']; for (let d = 30; d < w.len; d += 26) for (const s of [-1, 1]) { const q = w.at(d, s * (w.wid + 1.2)); L.push(M4(q.x, T.height(q.x, q.z), q.z, 0, q.yaw, s * -0.05)); if (d % 130 < 26) { const f = w.at(d + 10, s * (w.wid + 4)); F.push({ x: f.x, z: f.z, y: T.height(f.x, f.z), color: C[(F.length + (d / 26) | 0) % 4] }); } } g.add(P.poles(L, '#7cc7f2'), P.buildFlags(F)); for (let d = 90, s = 1; d < w.len && hi; d += 120, s = -s) { const q = w.at(d, s * (w.wid + 6)); this.lamp([q.x, q.z], q.yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2), g, S); }
    const c = []; for (const r of list) if (!r.box && !r.mound) for (let i = 0; i < 3; i++) { const u = r.L + 5 + i * 4.5, s = Math.sin(r.yaw), k = Math.cos(r.yaw); c.push({ x: r.x - s * u, z: r.z - k * u, up: r.H + 2.2 + [0, 0.7, 0.6][i] }); } else if (r.box && !r.arc) for (let i = 0; i < 2; i++) { const u = r.L * (0.45 + i * 0.35); c.push({ x: r.x - Math.sin(r.yaw) * u, z: r.z - Math.cos(r.yaw) * u, up: r.H + 1.1 }); } S.cr = new P.Crystals(T, c, (x, z) => T.height(x, z)); g.add(S.cr.mesh);
  }
  piste(w, a, b, g, S) {
    const T = this.tiles, col = COLORS[w.def.color][1], L = [], c = []; for (let s = Math.max(26, a); s < b; s += 26) for (const e of [-1, 1]) { const q = w.at(s, e * (w.half(s) + 1.4)), n = this.relief.near(q.x, q.z); if (n.way !== w && n.t < 1) continue; L.push(M4(q.x, T.height(q.x, q.z), q.z, 0, q.yaw, e * -0.05)); } if (L.length) g.add(P.poles(L, col));
    const r = rng(a * 7 + w.id.length * 131); for (let s = a + 90; s < b - 50; s += 180) { const u = r.range(-0.55, 0.55), v = r.range(-0.55, 0.55); for (let i = 0; i < 5; i++) { const q = w.at(s + i * 7, lerp(u, v, i / 4) * w.half(s)); c.push({ x: q.x, z: q.z }); } } if (c.length) { S.cr = new P.Crystals(T, c, (x, z) => T.height(x, z)); g.add(S.cr.mesh); }
    if (!a) { const a0 = wayStart(w) + 24, p = w.at(a0), q = w.at(a0 + 6, w.half(a0) + 3.5); g.add(P.buildArch(T, this.face(p.x, p.z, p.yaw), -p.z, w.name.toUpperCase(), '', col, Math.min(15, w.half(a0) * 0.95), false)); g.add(P.buildTrailSign(T, q.x, q.z, q.yaw - 0.35, { color: col, name: w.name, diff: COLORS[w.def.color][0], len: Math.round(w.len) })); }
  }
  /** Sekretna trasa: ognisko i kopczyk przy wejściu (jedyny znak w terenie), skalne bramy, głazy, pnie i kryształy po drodze, a na końcu skrzynia. */
  secret(w, a, b, g, S) {
    const T = this.tiles, D = w.def, inn = (s) => s >= a && s < b, c = [], crag = [], put = (name, p, h, k, yaw, sink) => { const q = place(name, p.x, T.height(p.x, p.z) - sink, p.z, h, k, yaw); crag.push(q.e); for (const o of q.obst) this.pin(o, S); };
    for (const s of D.gates) if (inn(s)) { const p = w.at(s); put('arch', p, 9.5, D.half * 1.75, p.yaw, 0.5); } D.rocks.forEach(([s, o], i) => { if (inn(s)) { const p = w.at(s, o); put(i % 2 ? 'slab' : 'tower', p, 2.3 + (i % 3) * 0.5, 0.72, p.yaw + i, 0.3); } }); if (crag.length) { const o = new THREE.Vector3(crag[0].x, T.height(crag[0].x, crag[0].z), crag[0].z); g.add(bake(crag, this.quality !== 'low', o)); }
    for (const s of this.ramps) if (s.park === w.id && inn(s.d)) P.buildRamp(T, s, this.snow, g);
    for (const k of w.kicks) if (inn(k.s)) for (let i = 0; i < 4; i++) { const p = w.at(k.s + 4 + i * 4.5, k.o); c.push({ x: p.x, z: p.z, up: k.H * 0.8 + 1.6 + [0, 0.9, 0.9, 0.2][i] }); } const r = rng(a * 11 + w.id.length * 97); for (let s = a + 70; s < b - 40; s += 130) if (!w.kicks.some((k) => Math.abs(k.s - s) < 46)) for (let i = 0; i < 4; i++) { const p = w.at(s + i * 6, r.range(-0.3, 0.3) * D.half); c.push({ x: p.x, z: p.z }); } if (c.length) { S.cr = new P.Crystals(T, c, (x, z) => T.height(x, z)); g.add(S.cr.mesh); }
    if (!a) { const p = w.at(9, D.half + 2.6), y = T.height(p.x, p.z), q = w.at(6, D.half + 5), v = new THREE.Vector3(q.x, T.height(q.x, q.z) + 0.5, q.z); g.add(P.buildCairn(p.x, y, p.z, p.yaw), P.buildCampfire(q.x, v.y - 0.5, q.z)); this.pin({ x: p.x, z: p.z, r: 0.8, top: y + 1.5, msg: 'Kopczyk!' }, S); this.pin({ x: q.x, z: q.z, r: 0.7, top: y + 0.6, msg: 'Ognisko!' }, S); this.chimneys.push(v); (S.smoke ||= []).push(v); }
    if (b === w.len) { const p = w.at(w.len - 14, D.half * 0.55), y = T.height(p.x, p.z), e = w.at(w.len - 10), s = P.buildSign(D.name.toUpperCase(), 4.2, 0.95, `koniec trasy, ${Math.round(w.len)} m`), h = (S.chest = P.buildChest(p.x, y, p.z, p.yaw + Math.PI)); g.add(h); this.pin({ x: p.x, z: p.z, r: 0.9, top: y + 1, msg: 'Skrzynia!' }, S); const n = w.at(w.len - 8, -D.half - 2), yn = T.height(n.x, n.z); s.position.set(n.x, yn + 2.3, n.z); s.rotation.y = e.yaw; g.add(s, P.buildPosts(n.x, yn, n.z, e.yaw, 1.7)); this.lamp([w.at(w.len - 16, D.half + 2).x, w.at(w.len - 16, D.half + 2).z], e.yaw, g, S); }
  }
  /** Otwiera skrzynię na końcu sekretnej trasy i zwraca jej położenie. */
  openChest(w) { const p = w.at(w.len - 14); for (const s of this.sites) if (s.chest && Math.hypot(s.chest.position.x - p.x, s.chest.position.z - p.z) < 40) { s.chest.open(); return s.chest.position; } return null; }

  // ---------------------------------------------------------------- ZAWODY
  /** Punkt startu toru, niezależny od bieżącego punktu zero. */
  trackSpot(R, def) { const w = R.ways.find((q) => q.id === def.way), from = def.from ?? (w.kind === 'park' ? 3 : wayStart(w)), p = w.at(from + 1); w.from = from; return spotAt(R, 'track', def.id, def.name, p.x, p.z, aim(R, p.x, p.z, p.yaw), ''); }
  /** Rozstawia tor zawodów z `this.want` ([opis, tryb]) albo zdejmuje poprzedni: start, punkty pomiaru, oznaczenia, bramki i metę. */
  lay() {
    const [def, mode] = this.want || NONE; if (this.track && this.track.def === def && this.track.mode === mode) { this.track.reset(); return; } for (const s of this.trackSites || NONE) { const i = this.sites.indexOf(s); if (i < 0) continue; if (s.group) this.raze(s); this.sites.splice(i, 1); } this.trackSites = []; if (this.gates) { disposeTree(this.gates.group); this.gates = null; } this.track = null; if (!def) return;
    const R = this.relief, w = R.ways.find((q) => q.id === def.way); if (w.from === undefined) this.trackSpot(R, def); const t = (this.track = new Track(w, def, mode, w.from)), T = this.tiles, col = def.color, add = (d, r, make) => { const p = t.at(d), s = { x: p.x, z: p.z, R: r, make }; this.sites.push(s); this.trackSites.push(s); };
    const arch = (d, text, sub, c, solid, h) => add(d, 20, (g, S) => { const p = t.at(d), H = Math.min(solid ? 15 : 19, h); g.add(P.buildArch(T, this.face(p.x, p.z, p.yaw), -p.z, text, sub, c, H, solid)); if (solid) for (const s of [-1, 1]) { const q = t.at(d, s * H); this.pin({ x: q.x, z: q.z, r: 0.6, top: T.height(q.x, q.z) + 7, msg: 'Słup bramy!' }, S); } });
    arch(9, 'START', def.name.toUpperCase(), '#15181f', true, t.half(9) + 1); arch(t.len, 'META', def.name.toUpperCase(), '#e4002b', true, t.half(t.len) + 2); if (mode === 'race') t.cps.forEach((d, i) => arch(d, `${i + 1}`, `do mety ${Math.round(t.len - d)} m`, col, false, t.half(d) + 1.5));
    add(t.len + 14, 30, (g) => { const L = [], F = [], C = ['#e4002b', '#ffffff', '#1769d2', '#f4b400']; for (const s of [-1, 1]) for (let i = 0; i < (this.quality === 'low' ? 4 : 10); i++) { const q = t.at(t.len - 8 + i * 2.6, s * (t.half(t.len) + 3.4 + (i % 3) * 1.3)); L.push({ x: q.x, z: q.z, rot: q.yaw + s * Math.PI * 0.5 }); if (i < 4) { const f = t.at(t.len - 14 + i * 9, s * (t.half(t.len) + 2.4)); F.push({ x: f.x, z: f.z, y: T.height(f.x, f.z), color: C[(i + (s > 0 ? 1 : 0)) % 4] }); } } g.add(P.buildCrowd(T, L, def.id.length * 53), P.buildFlags(F)); });
    if (t.wild) for (let a = 20; a < t.len - 20; a += 420) add(a + 210, 220, (g) => { const L = []; for (let d = a; d < Math.min(a + 420, t.len - 10); d += 35) for (const s of [-1, 1]) { const q = t.at(d, s * (t.half(d) + 1)); L.push(M4(q.x, T.height(q.x, q.z), q.z, 0, q.yaw, s * -0.05)); } g.add(P.poles(L, col)); });
    if (mode === 'slalom') { this.gates = new P.Gates(T, t, def.id.length * 37); this.group.add(this.gates.group); }
  }
  summit(p, g) { const y = this.tiles.height(p.x, p.z), yaw = this.relief.down(p.x, p.z); g.add(P.buildCross(p.x, y, p.z, yaw)); const s = P.buildSign(p.name.toUpperCase(), 2.2, 0.55, `${p.alt} m`); s.position.set(p.x, y + 1.5, p.z); s.rotation.y = yaw; s.translateZ(0.25); g.add(s); }
  houses(L, g, S) {
    const T = this.tiles, sets = {}; for (const h of L) { const y = T.height(h.x, h.z) - 0.05, m = M4(h.x, y, h.z, 0, h.yaw, 0); (sets[h.model] ||= []).push({ m }); this.pin({ x: h.x, z: h.z, r: 5.4, top: y + 7, msg: 'Domek!' }, S); const c = new THREE.Vector3(...{ chalet_a: [1.6, 9.6, 1.2], chalet_b: [1.8, 10.1, 1.2], chalet_c: [1.4, 8.2, 1] }[h.model]).applyMatrix4(m); this.chimneys.push(c); (S.smoke ||= []).push(c); if (h.name) { const s = P.buildSign(h.name, 4, 0.75); s.applyMatrix4(m.clone().multiply(M4(0, 3.35, 6.05))); g.add(s); } }
    for (const n in sets) { const o = new P.Models(n, sets[n], { near: this.quality === 'low' ? 30 : this.quality === 'medium' ? 55 : 110 }); this.models.push(o); (S.models ||= []).push(o); g.add(o.group); }
  }

  // ---------------------------------------------------------------- DOCZYTYWANIE
  /** Buduje najwyżej jeden obiekt z pobliża i usuwa dalekie; zwraca true, gdy coś jeszcze czeka. */
  stream(p) {
    let b = null, m = 950; for (const s of this.sites) { let d = Math.hypot(s.x - p.x, s.z - p.z); if (s.x2 !== undefined) { const dx = s.x2 - s.x, dz = s.z2 - s.z, t = sat(((p.x - s.x) * dx + (p.z - s.z) * dz) / (dx * dx + dz * dz)); d = Math.hypot(p.x - s.x - dx * t, p.z - s.z - dz * t); } d -= s.R; s.d = d; if (!s.group && d < m) { m = d; b = s; } else if (s.group && d > 1400 && !s.lift?.held) this.raze(s); }
    if (!b) return false; const g = (b.group = new THREE.Group()); b.make(g, b); freeze(g); this.group.add(g); g.updateMatrixWorld(true); if (b.cr) b.cr.mesh.matrixWorldNeedsUpdate = true; this.pick(p); return true;
  }
  raze(s) { disposeTree(s.group); s.group = s.cr = null; if (s.obst) this.unpin(s.obst); s.obst = s.chest = null; for (const l of s.lamps || NONE) this.lampPos.splice(this.lampPos.indexOf(l), 1); for (const c of s.smoke || NONE) this.chimneys.splice(this.chimneys.indexOf(c), 1); for (const o of s.models || NONE) this.models.splice(this.models.indexOf(o), 1); if (s.lift) { this.lifts.splice(this.lifts.indexOf(s.lift), 1); if (this.lift === s.lift) this.lift = IDLE; } s.lamps = s.smoke = s.models = s.lift = null; }
  unpin(L) { const S = new Set(L), K = new Set(); for (const o of L) for (let i = Math.floor((o.x - o.r - 2) / 8); i <= Math.floor((o.x + o.r + 2) / 8); i++) for (let j = Math.floor((o.z - o.r - 2) / 8); j <= Math.floor((o.z + o.r + 2) / 8); j++) K.add(i * 100003 + j); for (const k of K) { const c = this.cells.get(k); if (!c) continue; const n = c.filter((o) => !S.has(o)); if (n.length) this.cells.set(k, n); else this.cells.delete(k); } }
  /** Wyciąg, do którego najbliżej: on obsługuje wsiadanie. */
  pick(p) { if (this.lift.held) return; let b = IDLE, m = 1e9; for (const L of this.lifts) { const d = Math.hypot(L.boardAt.x - p.x, L.boardAt.z - p.z); if (d < m) { m = d; b = L; } } this.lift = b; }

  /** Drzewa i skały w polu 64 × 64 m: zawsze takie same dla danego miejsca. */
  grow(ci, cj) {
    const k = ci * 8192 + cj, c = this.ch.get(k); if (c) return c; const R = this.relief, r = rng(((ci + R.ox / CH) * 374761393) ^ ((cj - R.oz / CH) * 668265263) ^ 977), x0 = ci * CH, d0 = cj * CH, trees = [], rocks = [], obst = [], mid = altitude(R.base(x0 + CH / 2, -d0 - CH / 2)), busy = (x, z, m) => this.rampsNear(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < q.L + m);
    const plant = (x, z, o, h, kind, u, e, fat = 1) => { trees.push({ x, y: o.h, z, h, fat: (0.85 + e * 0.27) * fat, kind, rot: u * 50, tint: 0.80 + 0.30 * e, warm: ((u * 977) % 1) * 2 - 1 }); obst.push(kind === TREE.dwarf ? { x, z, r: 0.5 + h * fat * 0.16, top: o.h + h * 0.55, tree: true, msg: 'Kosodrzewina!' } : { x, z, r: 0.22 + h * 0.018 * (kind === TREE.pine ? 1.6 : 1), top: o.h + h * 0.9, tree: true, msg: 'Drzewo!' }); };
    // las: w dolinie świerki, wyżej modrzewie i limby w osobnych kępach, na górnej granicy drzewa niższe i rzadsze
    if (mid < 2520) for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = x0 + (i + r.range(0.12, 0.88)) * CELLT, z = -d0 - (j + r.range(0.12, 0.88)) * CELLT, u = r(), a = r(), b = r(), e = r(), o = R.at(x, z, _o); if (o.f <= 0.04 || u > o.f * 1.5 * smooth(-0.12, 0.42, R.N.get((x + R.ox) / 31 + 15, (z + R.oz) / 31 + 4) + (o.f - 0.42) * 0.75)) continue; const edge = smooth(0.1, 0.7, o.f), up = smooth(1750, 2150, o.alt), N = R.N, st = N.get((x + R.ox) / 170 + 33, (z + R.oz) / 170) + 0.5 + up * 0.22, pn = N.get((x + R.ox) / 140 + 71, (z + R.oz) / 140 + 5) + 0.5 + up * 0.25;
      const kind = b < 0.03 ? TREE.snag : b < 0.16 ? TREE.young : st > 0.78 && b < 0.82 ? TREE.larch : pn > 0.86 && b < 0.8 ? TREE.pine : b < 0.48 ? TREE.spruce : b < 0.68 ? TREE.old : TREE.spire, h = (5.5 + 7.5 * a * a + (kind === TREE.spire ? 1.5 : 0)) * (kind === TREE.young ? 0.34 : kind === TREE.snag ? 0.75 : kind === TREE.pine ? 0.82 : 1) * lerp(0.62, 1.15, edge) * (1 - 0.36 * smooth(1950, 2300, o.alt)); plant(x, z, o, h, kind, u, e); }
    // ponad lasem: samotne limby, modrzewie i suche pnie, a przy nich kosodrzewina
    { const q = rng(((ci + R.ox / CH) * 374761393) ^ ((cj - R.oz / CH) * 668265263) ^ 2213); if (mid > 1950 && mid < 2760 && q() < 0.62 * (1 - smooth(2420, 2760, mid))) { const X = x0 + q() * CH, Z = -d0 - q() * CH, n = q.int(1, 6), W = q() < 0.5; for (let i = 0; i < n; i++) { const a = q() * 6.28, l = i ? 3 + q() * 13 : 0, x = X + Math.cos(a) * l, z = Z + Math.sin(a) * l, u = q(), e = q(), o = R.at(x, z, _o); if (o.f > 0.04 || o.t < 9 || !o.open || o.pk > 0.01 || o.g > 1.1 || R.q.lift < 130 || (R.q.ch && R.q.ce < 5) || busy(x, z, 26) || startSpots(R).some((t) => onLine(t, x, z, 2))) continue; const hi = 1 - 0.45 * smooth(2150, 2700, o.alt); if (i && u < 0.62) plant(x, z, o, q.range(0.9, 2.1) * hi, TREE.dwarf, u, e, q.range(2.0, 3.1)); else plant(x, z, o, q.range(4.2, 8.5) * hi, u > 0.93 ? TREE.snag : W ? TREE.pine : q() < 0.5 ? TREE.larch : TREE.spire, u, e, W ? 1.1 : 0.95); } } }
    for (const e of rockSpots(R, ci, cj)) { if (busy(e.x, e.z, 30) || startSpots(R).some((a) => onLine(a, e.x, e.z, e.s))) continue; rocks.push(M4(e.x, e.h - e.sy * 0.16, e.z, e.t1, e.ry, -e.t1, e.s * 1.1, e.sy, e.s)); obst.push({ x: e.x, z: e.z, r: e.s * 0.95, top: e.h + e.sy * 0.92, msg: 'Skała!' }); }
    const crags = []; for (const { e, obst: O } of cragSpots(R, ci, cj, busy)) { if (startSpots(R).some((a) => onLine(a, e.x, e.z, e.R + 4, 190)) || O.some((q) => obst.some((t) => t.tree && Math.hypot(t.x - q.x, t.z - q.z) < q.r + 1))) continue; crags.push(e); obst.push(...O); }
    const out = { k, trees, rocks, crags, obst, reg: false }; this.ch.set(k, out); return out;
  }
  root(c) { if (!c.reg) { c.reg = true; for (const o of c.obst) this.obstacle(o); } }
  /** Las wokół punktu, po kawałku; zwraca true, gdy jest jeszcze co sadzić. */
  woods(p, ms) {
    const R = this.near0 + 30, end = performance.now() + ms, a0 = Math.floor((p.x - R) / SB), a1 = Math.floor((p.x + R) / SB), b0 = Math.floor((-p.z - R) / SB), b1 = Math.floor((-p.z + R) / SB), far = (i, j, r) => Math.hypot(Math.max(i * SB - p.x, 0, p.x - (i + 1) * SB), Math.max(j * SB + p.z, 0, -p.z - (j + 1) * SB)) > r; let L = [];
    for (let i = a0; i <= a1; i++) for (let j = b0; j <= b1; j++) { const k = i * 8192 + j, s = this.sb.get(k); if (s?.done || far(i, j, R)) continue; L.push([Math.hypot((i + 0.5) * SB - p.x, (j + 0.5) * SB + p.z), i, j, k]); }
    for (const [k, s] of this.sb) if (far(s.i, s.j, R + 150)) { if (s.block) this.forest.dropBlock(s.block); if (s.mesh) for (const q of s.mesh) { q.removeFromParent(); q.dispose(); } for (const q of s.cm || NONE) if (q) { q.removeFromParent(); q.geometry.dispose(); } const O = []; for (const c of s.c) { if (c.reg) O.push(...c.obst); this.ch.delete(c.k); } if (O.length) this.unpin(O); this.sb.delete(k); }
    if (!L.length) return false; L.sort((a, b) => a[0] - b[0]);
    for (const [, i, j, k] of L) {
      let s = this.sb.get(k); if (!s) this.sb.set(k, (s = { i, j, c: [], done: false })); while (s.c.length < 16) { const n = s.c.length; s.c.push(this.grow(i * 4 + (n & 3), j * 4 + (n >> 2))); if (performance.now() > end) return true; } for (const c of s.c) this.root(c);
      if (s.c.some((c) => c.trees.length)) s.block = this.forest.addBlock(s.c.map((c) => c.trees)); const rocks = s.c.flatMap((c) => c.rocks); if (rocks.length) { const v = (i * 7 + j * 3 + 300) % 3; s.rocks = rocks; s.mesh = [rockGeometriesFar()[v], rockGeometries()[v]].map((g) => { const q = new THREE.InstancedMesh(g, rockMaterial(), rocks.length); rocks.forEach((m, n) => q.setMatrixAt(n, m)); q.castShadow = q.receiveShadow = true; q.userData.shared = true; q.computeBoundingSphere(); q.matrixAutoUpdate = false; this.group.add(q); return q; }); this.sift(s, p); } const crags = s.c.flatMap((c) => c.crags); if (crags.length) { s.crags = crags; s.o = new THREE.Vector3((i + 0.5) * SB, crags[0].m.elements[13], -(j + 0.5) * SB); s.cm = [bake(crags, false, s.o), null]; this.group.add(s.cm[0]); this.carve(s, p); } s.done = true; if (performance.now() > end) return true;
    }
    return false;
  }

  /** Formacje w pobliżu dostają pełną rzeźbę; cały kwartał zmienia się naraz. */
  carve(s, p) { const d = Math.min(...s.crags.map((e) => Math.hypot(e.x - p.x, e.z - p.z) - e.R)), R = this.rockR * 1.5; if (d < R && !s.cm[1]) { s.cm[1] = bake(s.crags, true, s.o); this.group.add(s.cm[1]); } else if (d > R + 40 && s.cm[1]) { s.cm[1].removeFromParent(); s.cm[1].geometry.dispose(); s.cm[1] = null; } s.cm[0].visible = !s.cm[1]; if (s.cm[1]) s.cm[1].updateMatrixWorld(true); }
  /** Bliskie skały mają pełny model, a dalekie lżejszy. */
  sift(s, p) {
    const [lo, hi] = s.mesh, R = this.rockR, out = Math.hypot(Math.max(s.i * SB - p.x, 0, p.x - (s.i + 1) * SB), Math.max(s.j * SB + p.z, 0, -p.z - (s.j + 1) * SB)) > R + 8; if (out && s.nearN === 0) return;
    let a = 0, b = 0; for (const m of s.rocks) { const e = m.elements; if (!out && Math.hypot(e[12] - p.x, e[14] - p.z) < R + e[5] * 4) hi.setMatrixAt(b++, m); else lo.setMatrixAt(a++, m); }
    s.nearN = b; lo.count = a; hi.count = b; lo.visible = a > 0; hi.visible = b > 0; lo.instanceMatrix.needsUpdate = hi.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- ZAPYTANIA FIZYKI
  rampsNear(x, z) { return this.hash.get(hk(x, z)) || NONE; }
  ground(x, z, out) { this.tiles.sample(x, z, out); out.ramp = null; out.w = 30; out.add = this.rampAt(x, z, out); if (out.add > 0) this.tilt(out); return out; }
  height(x, z) { return this.tiles.height(x, z) + this.rampAt(x, z); }
  /** Najbliższe miejsce, w którym da się stanąć: z dala od przeszkód i nie na urwisku. */
  free(x, z) { let b = [x, z], m = 1e9; for (let k = 0; k < 120; k++) { const r = Math.sqrt(k) * 1.7, a = k * 2.4, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, g = this.tiles.sample(X, Z, _p), hit = this.near(X, Z).some((o) => Math.hypot(o.x - X, o.z - Z) < o.r + 1.4) || this.rampAt(X, Z) > 0, s = (hit ? 5 : 0) + Math.max(0, 0.8 - g.ny) * 6 + r * 0.03; if (s < m) { m = s; b = [X, Z]; } if (!hit && g.ny > 0.8) break; } return b; }

  update(dt, focus, spray, eye = focus) {
    this.t += dt; const T = this.tiles; for (const [a, b] of CORNERS) T.ensure(focus.x + a * 40, focus.z + b * 40); T.update(eye, this.quality === 'low' ? 2.5 : 3.5); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) this.root(this.grow(Math.floor(focus.x / CH) + i, Math.floor(-focus.z / CH) + j)); this.woods(focus, 1.6); if (Math.hypot(focus.x - (this.siftX ?? 1e9), focus.z - this.siftZ) > 9) { this.siftX = focus.x; this.siftZ = focus.z; for (const s of this.sb.values()) { if (s.mesh) this.sift(s, focus); if (s.cm) this.carve(s, focus); } } if ((this.siteT -= dt) <= 0) this.siteT = this.stream(focus) ? 0.05 : 0.5;
    this.gates?.update(dt, this.t, this); if (((this.n = (this.n || 0) + 1) & 15) === 0) this.pick(focus); for (const L of this.lifts) if (!L.held) L.update(dt, focus); this.forest.update(focus); for (const m of this.models) m.update(focus);
    if (this.field && this.patch) { this.follow(focus.x, focus.z); const on = eye.distanceTo(focus) < T.range[0] * 0.45; if (on !== !this.field.off) { this.field.off = !on; if (on) this.field.key = ''; else this.patch.show(); } }
    if (spray) for (const c of this.chimneys) if (Math.hypot(c.z - focus.z, c.x - focus.x) < 260 && Math.random() < dt * 9) spray.emit(c.x, c.y, c.z, 0.5 + shared.uWind.value * 2, 3.8 + Math.random() * 1.6, 0.3, 1.3, 3.4, 0.24);
  }
  dispose() { this.field?.detach(); if (this.field) this.field.off = false; if (this.sites) for (const s of this.sites) if (s.group) this.raze(s); if (this.sb) for (const s of this.sb.values()) { s.mesh?.forEach((q) => q.dispose()); s.cm?.forEach((q) => q?.geometry.dispose()); } this.sb = this.ch = null; this.tiles?.dispose(); this.tiles = this.patch = null; if (this.group) disposeTree(this.group); this.forest.clear(); this.group = null; treeU.uTreeD.value = 1e9; }
}
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]], hk = (x, z) => Math.floor(x / 24) * 100003 + Math.floor(z / 24);
