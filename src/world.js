// Składa cały świat jednej trasy i udostępnia zapytania fizyki.
import * as THREE from 'three';
import { Course, Terrain, buildBackdrop, shared } from './terrain.js';
import { snowMaterial } from './snow.js';
import { rockGeometries, rockMaterial, TREE } from './flora.js';
import { bake, place } from './crags.js';
import * as P from './props.js';
import { PARK_ZONES } from './data.js';
import { layoutSnow } from './snowmap.js';
import { rng, Noise, T as M4, lerp, clamp, smooth, disposeTree, freeze, sat } from './util.js';

const COUNTS = { low: 1500, medium: 2600, high: 4200, ultra: 6500 };
const HUTS = ['Schronisko Świstak', 'Bacówka pod Granią', 'Chata Zbója', 'Gorąca Czekolada', 'Schronisko Orlik', 'Szałas Mrozu'];
const tick = () => new Promise((r) => setTimeout(r));
/** Gatunek drzewa: kępy modrzewi i limb w świerkowym lesie. */
const species = (u, k) => (u < 0.02 ? TREE.snag : u < 0.14 ? TREE.young : k > 0.80 && u < 0.8 ? TREE.larch : k < 0.16 && u < 0.7 ? TREE.pine : u < 0.45 ? TREE.spruce : u < 0.66 ? TREE.old : TREE.spire);

export class World {
  constructor(scene, forest, quality) { this.scene = scene; this.forest = forest; this.quality = quality; this.group = null; this.cells = new Map(); this.ramps = []; this.t = 0; }

  async build(def, onProgress = () => {}) {
    this.dispose(); this.def = def; const q = this.quality; this.group = new THREE.Group(); this.scene.add(this.group);
    const course = (this.course = new Course(def)), r = rng(def.seed + 1), N = new Noise(def.seed + 2), alp = !!def.resort, L0 = course.len; this.cells.clear(); this.models = [];
    // miejsca pod budynki wyrównujemy, zanim powstanie teren
    this.liftSide = def.open ? -def.open : alp ? 1 : r.sign(); const S = this.liftSide, pad = (x, d, rad, f, k = 0) => { const m = course.main; course.pads.push({ x, d, r: rad, f, k, h: course.height(x - m.x(d), d) }); }, big = [];
    let ext = 0; for (let d = -34; d < L0 + 78; d += 10) ext = Math.max(ext, S * course.x(d) + course.half(d) + 17);
    const lift = alp ? { x: 52, top: -24, bottom: L0 + 34 } : { x: S * ext, top: -34, bottom: L0 + 78 }; pad(lift.x, lift.bottom, 11, 9); pad(lift.x, lift.top, 11, 9);
    if (alp) { big.push(['restaurant', -50, L0 + 40, 0, 17]); const C = ['chalet_a', 'chalet_b', 'chalet_c']; [[-104, 58], [-132, 96], [-96, 112], [-58, 104], [-24, 136], [-122, 152], [-72, 160], [8, 178], [116, 62], [136, 104], [126, 150], [58, 178]].forEach(([x, d], i) => big.push([C[i % 3], x, L0 + d, r.range(-0.5, 0.5) + (i % 5 === 3 ? 1.2 : 0), 8])); }
    else { const at = [L0 + 72, L0 * 0.42, L0 * 0.72, 14]; for (let i = 0; i < def.huts; i++) { const d = at[i], side = i === 0 ? -S : i % 2 ? S : -S, x = course.x(d) + side * (course.half(d) + 15); if (Math.abs(x - lift.x) < 15) continue; big.push([['chalet_b', 'chalet_a', 'chalet_c'][i % 3], x, d, side > 0 ? -Math.PI / 2 : Math.PI / 2, 8.5, HUTS[(def.seed + i * 2) % HUTS.length]]); } }
    for (const [, x, d, , q] of big) pad(x, d, q - 1.5, 7);
    const T = (this.terrain = new Terrain(course, q)); onProgress(0.06, 'Rzeźbienie stoku'); await tick();
    for (let r2 = 0; r2 < T.nr; r2 += 90) { T.fillRows(r2, r2 + 90); onProgress(0.06 + 0.34 * (r2 / T.nr), 'Rzeźbienie stoku'); await tick(); }
    T.computeNormals(); onProgress(0.44, 'Ratrakowanie trasy'); await tick();
    // wyciąg i budynki
    this.lift = new P.Lift(T, course, S, lift); this.lift.far = q === 'low' ? 400 : q === 'medium' ? 520 : 700; this.group.add(this.lift.group); for (const o of this.lift.obst) this.obstacle({ ...o, msg: 'Wyciąg!' });
    this.huts = [{ x: lift.x, z: -lift.bottom, r: 11 }, { x: lift.x, z: -lift.top, r: 11 }]; this.chimneys = []; const sets = {};
    for (const [n, x, d, ry, q2, name] of big) {
      const y = T.height(x, -d) - 0.05, m = M4(x, y, -d, 0, ry, 0); (sets[n] ||= []).push({ m }); this.huts.push({ x, z: -d, r: n === 'restaurant' ? 19 : 9.5 }); const at = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(m);
      for (const [lx, lz, R] of n === 'restaurant' ? [[-4.5, -1, 5.6], [4.5, -1, 5.6], [-5, 9, 4], [4, 10, 5]] : [[0, 0, 5.4]]) { const p = at(lx, 0, lz); this.obstacle({ x: p.x, z: p.z, r: R, top: y + (lz > 5 ? 1.6 : 7), msg: n === 'restaurant' ? 'Restauracja!' : 'Domek!' }); }
      this.chimneys.push(at(...{ chalet_a: [1.6, 9.6, 1.2], chalet_b: [1.8, 10.1, 1.2], chalet_c: [1.4, 8.2, 1], restaurant: [3.4, 11.6, 0] }[n])); T.splat(T.ao, x, -d, 9, (v, k) => v * lerp(0.72, 1, smooth(0.55, 1, k)));
      if (name || n === 'restaurant') { const s = P.buildSign(name || 'BERGRESTAURANT', name ? 4 : 6.4, name ? 0.75 : 0.95, name ? '' : 'Kleinalp · 2 195 m'); s.applyMatrix4(m.clone().multiply(M4(0, name ? 3.35 : 4.0, name ? 6.05 : 7.45))); this.group.add(s); }
    }
    for (const n in sets) { const o = new P.Models(n, sets[n], { near: q === 'low' ? 30 : q === 'medium' ? 55 : 110 }); this.models.push(o); this.group.add(o.group); }
    if (alp) this.village(T, L0, r, q);
    const lamps = [], lampAt = (x, z, rot, s) => { if (this.huts.some((h) => Math.hypot(h.x - x, h.z - z) < h.r)) return; lamps.push({ x, z, y: T.height(x, z), rot }); this.obstacle({ x, z, r: 0.25, top: T.height(x, z) + 9, msg: 'Latarnia!' }); T.splat(T.lamp, x - s * 5, z, 34, (v, k) => v + Math.exp(-k * k * 4.2) * 0.95); };
    for (let d = 30, s = 1; d < L0 + 60; d += 62, s = -s) lampAt(course.x(d) + s * (course.half(d) + 3.6), -d, course.yaw(d) + (s > 0 ? Math.PI / 2 : -Math.PI / 2), s); if (alp) for (const [x, d] of [[24, 92], [-20, 112], [-80, 134], [104, 98], [100, 134], [-84, 84]]) lampAt(x, -(L0 + d), 0, 0);
    this.group.add(P.buildLamps(T, course, lamps)); this.lampPos = lamps; const lamps_ = lamps, lx = this.lift.lx, g = {};
    // drzewa
    const trees = [], max = Math.round(COUNTS[q] * clamp(def.trees, 0, 1.25) * (alp ? 1.3 : 1)); let tries = 0;
    while (trees.length < max && tries++ < max * 24) {
      const d = r.range(alp ? -230 : -170, course.len + (alp ? 300 : 190)), side = r.sign(), u = r(); let t = 4.5 + Math.pow(u, 1.75) * 300, x = course.x(d) + side * (course.half(d) + t); const z = -d;
      if (alp) { x = side * (18 + Math.pow(u, 1.7) * 330); const c = course.closest(x, d); t = Math.abs(x - c.x(d)) - c.half(d); if (t < 3.6 || (d > course.len - 50 && d < course.len + 205 && Math.abs(x) < 158 && (d < course.len + 48 || (x > -70 && x < 110) || r() > 0.35 || ROADS.some((R) => R.some(([a, b], i) => i && segDist(x, d - L0, R[i - 1], R[i]) < 7.5)))) || (d < 40 && d > -75 && Math.abs(x) < 74)) continue; }
      T.sample(x, z, g); if (g.ny < 0.74 || Math.abs(x - lx) < 6 || (def.open === side && t > 60)) continue;
      const cl = N.fbm(x / 60, z / 60, 3) + (t < 40 ? 0.12 : 0) + (alp ? (d > course.len - 60 ? 0.05 : x < -34 && x > -200 ? 0.2 : x > 60 && x < 170 ? 0.02 : -0.1) : 0); if (cl < (alp ? 0.06 : lerp(0.14, -0.35, sat(def.trees))) + r() * 0.12) continue;
      if (this.huts.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 4) || (d > -25 && d < 6 && t < 9)) continue;
      if (this.near(x, z).some((q2) => Math.hypot(q2.x - x, q2.z - z) < 2.3 + t * 0.012)) continue;
      const h = r.range(5.5, 10) * (r() < 0.16 ? 0.5 : 1) * (1 + 0.35 * N.get(x / 90, z / 90)) + (t > 60 ? 2 : 0), tr = { x, y: g.h, z, h, fat: r.range(0.85, 1.12), kind: species(r(), N.get(x / 130 + 40, z / 130) + 0.5), rot: r() * 6.28, tint: r.range(0.80, 1.10), warm: r.range(-1, 1) }; if (tr.kind === TREE.young) tr.h *= 0.4;
      trees.push(tr); this.obstacle({ x, z, r: 0.22 + h * 0.018, top: g.h + h * 0.9, tree: true, msg: 'Drzewo!' }); T.splat(T.ao, x, z, 2.2 + h * 0.13, (v, k) => v * lerp(0.62, 1, k));
    }
    onProgress(0.6, 'Sadzenie lasu'); await tick(); this.forest.populate(trees); this.scene.add(this.forest.group);
    // skały
    const RG = rockGeometries(), L = [[], [], []], nr = Math.round(130 * def.rocks), rock = (x, z, s, sink = 0.12) => { T.sample(x, z, g); const sy = s * r.range(0.8, 1.3); L[r.int(0, 2)].push(M4(x, g.h - sy * sink, z, r.range(-0.2, 0.2), r() * 6.28, r.range(-0.2, 0.2), s * r.range(0.9, 1.3), sy, s)); this.obstacle({ x, z, r: s * 0.95, top: g.h + sy * 0.95, msg: 'Skała!' }); T.splat(T.ao, x, z, s * 2, (v, k) => v * lerp(0.6, 1, k)); };
    for (let i = 0, a = 0; i < nr && a < nr * 8; a++) {
      const d = r.range(-60, course.len + (alp ? -80 : 60)), side = r.sign(), rt = r.pick(course.routes), t = 5 + Math.pow(r(), 1.5) * (alp ? 60 : 170), x = rt.x(d) + side * (rt.half(d) + t), z = -d, s = r.range(0.7, 2.2) * (t > 30 ? r.range(1, 3) : 1), c = course.closest(x, d); if ((alp && d < 45 && Math.abs(x) < 80) || Math.abs(x - c.x(d)) - c.half(d) < 3 + s * 0.8 || Math.abs(x - lx) < 6 + s || this.huts.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + s + 2) || lamps_.some((h) => Math.hypot(h.x - x, h.z - z) < s + 3)) continue; rock(x, z, s); i++;
    }
    if (alp) { const R = course.routes[2]; for (let d = 300; d < 960; d += r.range(9, 17)) for (const e of [-1, 1]) if (r() < 0.75) { const s = r.range(1.4, 4.2); rock(R.x(d) + e * (R.half(d) + s * 1.1 + r.range(1.6, 5)), -d, s, 0.2); } }
    if (def.training) for (let i = 0; i < 16; i++) { const d = 530 + i * 13, e = i % 2 ? 1 : -1; rock(course.x(d) + e * (course.half(d) - r.range(0.5, 4)), -d, r.range(0.8, 1.7), 0.15); }
    L.forEach((all, k) => { const bins = {}; for (const q3 of all) (bins[Math.floor(-q3.elements[14] / 150)] ||= []).push(q3); for (const list of Object.values(bins)) { const m = new THREE.InstancedMesh(RG[k], rockMaterial(), list.length); list.forEach((q3, i) => m.setMatrixAt(i, q3)); m.castShadow = m.receiveShadow = true; m.userData.shared = true; m.computeBoundingSphere(); this.group.add(m); } });
    // iglice, turnie i płyty: pojedyncze grupy na zboczach z dala od trasy
    const crag = [], q9 = rng(def.seed + 77); for (let i = 0, a = 0; i < Math.round(def.rocks * 9) + 2 && a < 90; a++) {
      const d = q9.range(60, course.len - 40), side = q9.sign(), rt = q9.pick(course.routes), x0 = rt.x(d) + side * (rt.half(d) + q9.range(20, alp ? 90 : 190)); let k = 0;
      for (let j = 0, n = q9.int(2, 4); j < n; j++) { const H = q9.range(4, 9.5) * (j ? 0.6 : 1), x = x0 + (j ? q9.range(-8, 8) : 0), z = -d + (j ? q9.range(-8, 8) : 0), name = q9.pick(['spire', 'tower', 'slab', 'spire2', 'fin', 'tower']), R9 = H * 1.1, c = course.closest(x, -z); T.sample(x, z, g); if (Math.abs(x - c.x(-z)) - c.half(-z) < 9 + R9 || Math.abs(x - lx) < 9 + R9 || this.huts.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + R9 + 4) || lamps_.some((h) => Math.hypot(h.x - x, h.z - z) < R9 + 4) || g.ny < 0.6) continue; const f = place(name, x, g.h - H * 0.08, z, H, q9.range(0.85, 1.2), q9() * 6.28, q9.range(-0.1, 0.1)); if (f.obst.some((o) => this.near(o.x, o.z).some((t) => Math.hypot(t.x - o.x, t.z - o.z) < o.r + t.r + 1))) continue; crag.push(f.e); for (const o of f.obst) this.obstacle(o); T.splat(T.ao, x, z, R9 * 1.4, (v, k2) => v * lerp(0.72, 1, k2)); k++; } if (k) i++;
    }
    for (let b = 0; b < course.len; b += 400) { const S9 = crag.filter((e) => -e.z >= b && -e.z < b + 400); if (S9.length) this.group.add(bake(S9, q !== 'low', new THREE.Vector3(S9[0].x, S9[0].m.elements[13], S9[0].z))); }
    // teren
    this.planRamps(); layoutSnow(T, course, def, Object.values(this.rampSets).flat()); this.snow = snowMaterial({ field: !!this.field }); this.group.add(T.buildMeshes(this.snow)); this.field?.attach(T); onProgress(0.76, 'Układanie śniegu'); await tick();
    const bd = buildBackdrop(course, T, q); this.group.add(bd.mesh); this.mist = P.buildMist(course, bd.dem); this.group.add(this.mist); onProgress(0.88, 'Wypiętrzanie szczytów'); await tick();
    // oznaczenia
    this.routesDone(T, course, def);
    this.group.add(P.buildArch(T, course, 9, def.training ? 'TRICK PARK' : 'START', def.training ? 'BEZ PRESJI CZASU' : def.name.toUpperCase(), def.training ? '#15181f' : def.color)); this.group.add(P.buildArch(T, course, course.len, def.training ? 'KONIEC PARKU' : 'META', 'PEAKLINE', '#12161d'));
    for (const [d, s] of [[9, -1], [9, 1], [course.len, -1], [course.len, 1]]) { const w = P.archHalf(course, d); this.obstacle({ x: course.x(d) + s * w, z: -d, r: 0.6, top: T.height(course.x(d) + s * w, -d) + 7, msg: 'Słup bramy!' }); }
    this.group.add(P.buildTrailSign(T, course.x(24) - this.liftSide * (course.half(24) + 3.2), -24, course.yaw(24) + this.liftSide * 0.35, def));
    const fl = [], cs = ['#e4002b', '#ffffff', def.color, '#f4b400']; for (const [d, k] of [[-6, 3], [course.len + 26, 5]]) for (let i = 0; i < k; i++) for (const s of [-1, 1]) { const x = course.x(d + i * 7) + s * (course.half(d + i * 7) + 3.5 + i * 0.6), z = -(d + i * 7); if (this.huts.some((h) => Math.hypot(h.x - x, h.z - z) < h.r)) continue; fl.push({ x, z, y: T.height(x, z), color: cs[(i + (s > 0 ? 2 : 0)) % 4] }); } this.group.add(P.buildFlags(fl));
    this.planNets(); for (const n of this.nets) this.group.add(P.buildNet(T, course, n.d0, n.d1, n.s, n.color));
    const cr = []; const nc = q === 'low' ? 24 : q === 'medium' ? 40 : 64; for (let i = 0; i < nc; i++) { const s = i % 4 < 2 ? 1 : -1, d = course.len + r.range(-34, 46), x = course.x(d) + s * (course.half(d) + r.range(3.4, 7.5)); if (this.huts.some((h) => Math.hypot(h.x - x, h.z + d) < h.r)) continue; cr.push({ x, z: -d, rot: s > 0 ? Math.PI / 2 : -Math.PI / 2 }); } if (alp) for (let i = 0; i < 12; i++) cr.push({ x: r.range(38, 72), z: -(L0 + r.range(8, 22)), rot: r() * 6.28 }); const B = this.lift.boardAt; if (!def.training) this.group.add(P.buildCrowd(T, cr.filter((p) => Math.hypot(p.x - B.x, p.z - B.z - 2) > 8 && !(Math.abs(p.x - B.x) < 5 && p.z > B.z)), def.seed));
    this.modeGroup = null; freeze(this.group, [this.lift.group, this.mist]); onProgress(0.95, 'Ostatnie poprawki'); await tick();
    this.group.traverse((o) => { if (!o.isInstancedMesh && !o.isSkinnedMesh) { o.updateMatrix(); } });
  }

  planRamps() {
    const { course, def } = this, mk = (n, seed, park) => {
      const r = rng(def.seed * 3 + seed), out = [], gap = (course.len - 230) / n;
      for (let i = 0; i < n; i++) {
        const d = 105 + gap * (i + r.range(0.15, 0.75)), roll = r() + def.bigness * 0.75 - 0.3, type = park && i % 4 === 2 ? 'box' : roll > 0.82 ? 'mega' : roll > 0.5 ? 'big' : roll > 0.18 ? 'med' : 'small', R = P.RAMP[type], room = Math.max(0, course.half(d) - R.W / 2 - 1.6), o = (i % 3 === 0 ? 0 : r.range(-1, 1)) * room;
        const q = { ...R, type, d, o, x: course.x(d) + o, z: -d, yaw: course.yaw(d + R.L / 2) }; if (course.routes.length > 1 && Math.abs(course.x(d) - this.lift.lx) < 16) continue; if (!out.some((p) => Math.abs(p.d - d) < 20)) out.push(q);
      }
      return out;
    };
    if (def.training) { const L = PARK_SET.map(([d, o, type]) => ({ ...P.RAMP[type], type, d, o, x: course.x(d) + o, z: -d, yaw: course.yaw(d + P.RAMP[type].L / 2) })); this.rampSets = { freeride: L, race: L, trick: L, park: L, slalom: [] }; return; }
    const park = def.id === 'park'; this.rampSets = { freeride: mk(def.ramps, 5, park), race: mk(def.ramps, 5, park), trick: mk(def.parkRamps, 6, true), slalom: [] };
  }

  /** Tyczki, drogowskazy i banery stref. */
  routesDone(T, course, def) {
    const G = this.group, C = ['#d81f2a', '#1769d2', '#15181f'], names = ['Gipfelpiste', 'Waldweg', 'Felsentor'];
    if (!def.resort) G.add(P.buildMarkers(T, course, def.color, course)); else course.routes.forEach((r, i) => { const p = i ? r : course.main; G.add(P.buildMarkers(T, course, C[i], p, i ? 200 : 26, i ? course.len - 210 : course.len)); });
    if (def.resort) for (const [x, d, yaw, arms] of [[-27, 62, 0.5, [[names[1], C[1], 0], [names[0], C[0], 1]]], [28, 66, -0.5, [[names[2], C[2], 1], [names[0], C[0], 0]]], [38, course.len + 8, 0, [['Sessellift', '#e4b400', 1], ['Restaurant', '#e4b400', 0]]], [-24, course.len + 60, 0, [['Parkplatz', '#e4b400', 1], ['Dorf Kleinalp', '#e4b400', 0]]]]) { G.add(P.buildWayPost(x, T.height(x, -d), -d, yaw, arms)); this.obstacle({ x, z: -d, r: 0.2, top: T.height(x, -d) + 3.5, msg: 'Drogowskaz!' }); }
    if (def.training) for (const z of PARK_ZONES) G.add(P.buildArch(T, course, z.d + 12, z.name.toUpperCase(), '', '#1b2430', course.half(z.d + 12) * 0.98, false));
  }
  /** Dolina kurortu: parking z samochodami, droga, ławki, stojaki na narty, ratrak i armatki. */
  village(T, L0, r, q) {
    const G = this.group, add = (n, list, o) => { const m = new P.Models(n, list, o); this.models.push(m); G.add(m.group); }, at = (x, d, ry, s = 1) => M4(x, T.height(x, -d), -d, 0, ry, 0, s), stop = (x, d, R, msg) => this.obstacle({ x, z: -d, r: R, top: T.height(x, -d) + 1.7, msg });
    G.add(P.buildLot(T, 28, 104, L0 + 92, L0 + 134), ...ROADS.map((R) => P.buildRoad(T, R.map(([x, d]) => [x, L0 + d]), 5.5)));
    const cars = [[], []], paint = ['#8f1620', '#1b3f6e', '#c9cdd2', '#e8eaec', '#15181d', '#4b525b', '#2d5140', '#9a5a1c', '#6d7f92']; for (const [d, f] of [[100, 1], [116, -1], [126, 1]]) for (let x = 34; x < 100; x += 3.15) if (r() < 0.55) { const X = x + r.range(-0.12, 0.12), D = L0 + d + r.range(-0.4, 0.4); cars[r() < 0.5 ? 0 : 1].push({ m: at(X, D, (f * Math.PI) / 2 + r.range(-0.03, 0.03)), color: r.pick(paint) }); stop(X, D, 1.5, 'Samochód!'); }
    cars.forEach((l, i) => l.length && add(i ? 'car_b' : 'car_a', l, { near: q === 'low' ? 12 : q === 'medium' ? 20 : 34 }));
    add('rack', [[-34, 20], [-37.6, 20], [-62, 21], [40, 14], [43.6, 14]].map(([x, d]) => (stop(x, L0 + d, 1, 'Stojak!'), { m: at(x, L0 + d, 0) }))); add('bench', [[-30, 30, -1.2], [-68, 30, 1.2], [44, 20, 0], [70, 18, -0.4], [-20, 120, 0.6]].map(([x, d, a]) => ({ m: at(x, L0 + d, a) })));
    add('groomer', [{ m: at(26, L0 + 66, 2.4) }, { m: at(32, L0 + 72, 2.7) }]); stop(26, L0 + 66, 2.4, 'Ratrak!'); stop(32, L0 + 72, 2.4, 'Ratrak!');
    const can = []; for (const d of [330, 700, 1010, L0 - 40]) { const c = this.course.main, s = d % 20 ? 1 : -1, x = c.x(d) + s * (c.half(d) + 4); can.push({ m: at(x, d, s * 1.2) }); stop(x, d, 0.7, 'Armatka!'); } add('cannon', can);
    const s = P.buildSign('P', 1.1, 1.1); s.position.set(27, T.height(27, -(L0 + 92)) + 2.3, -(L0 + 91)); G.add(s);
  }

  /** Elementy zależne od trybu: skocznie, bramki, kryształy, międzyczasy. */
  setMode(mode) {
    if (this.modeGroup) disposeTree(this.modeGroup);
    const G = (this.modeGroup = new THREE.Group()), { terrain: T, course } = this; this.group.add(G); this.mode = mode; this.gates = null; this.ramps = this.rampSets[mode]; this.rampIdx = new Map();
    for (const r of this.ramps) { P.buildRamp(T, r, this.snow, G); for (let k = Math.floor((r.d - 4) / 20); k <= Math.floor((r.d + r.L + 4) / 20); k++) { if (!this.rampIdx.has(k)) this.rampIdx.set(k, []); this.rampIdx.get(k).push(r); } }
    if (mode === 'freeride' || mode === 'park') G.add(P.buildBoarding(T, this.lift));
    if (mode === 'slalom') { this.gates = new P.Gates(T, course, this.def.seed); G.add(this.gates.group); }
    if (mode === 'race') [0.25, 0.5, 0.75].forEach((k, i) => G.add(P.buildArch(T, course, course.len * k, `MIĘDZYCZAS ${i + 1}`, '', '#1769d2', course.half(course.len * k), false)));
    // kryształy: łagodne łuki na trasie i nagrody nad skoczniami
    const list = [], r = rng(this.def.seed + 17), step = mode === 'slalom' ? 0 : 95; if (step) for (let d = 70; d < course.len - 40; d += step) { const a = r.range(-0.6, 0.6), b = r.range(-0.6, 0.6); for (let i = 0; i < 5; i++) { const q = d + i * 7, o = lerp(a, b, i / 4) * course.half(q); if (this.ramps.some((p) => q > p.d - 5 && q < p.d + p.L + 8 && Math.abs(o - p.o) < p.W / 2 + 1.5)) continue; list.push({ x: course.x(q) + o, z: -q }); } }
    for (const p of this.ramps) if (!p.box && !p.mound) for (let i = 0; i < 3; i++) { const u = p.L + 5 + i * 4.5, s = Math.sin(p.yaw), c = Math.cos(p.yaw); list.push({ x: p.x - s * u, z: p.z - c * u, up: p.H + 2.2 + [0, 0.7, 0.6][i] }); }
    this.crystals = new P.Crystals(T, list, (x, z) => T.height(x, z)); G.add(this.crystals.mesh);
  }

  obstacle(o) { const x0 = Math.floor((o.x - o.r - 2) / 8), x1 = Math.floor((o.x + o.r + 2) / 8), z0 = Math.floor((o.z - o.r - 2) / 8), z1 = Math.floor((o.z + o.r + 2) / 8); for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i * 100003 + j; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = [])); c.push(o); } }
  near(x, z) { return this.cells.get(Math.floor(x / 8) * 100003 + Math.floor(z / 8)) || NONE; }

  rampsNear(x, z) { return this.rampIdx?.get(Math.floor(-z / 20)); }
  rampAt(x, z, out) {
    const L = this.rampsNear(x, z); if (!L) return 0;
    for (const r of L) { const dx = x - r.x, dz = z - r.z, s = Math.sin(r.yaw), c = Math.cos(r.yaw), u = -s * dx - c * dz, v = c * dx - s * dz; if (u < 0 || u > r.L || Math.abs(v) > r.W / 2 + 0.7) continue; const h = P.rampProfile(r, u, v); if (h > 0) { if (out) { out.ramp = r; out.u = u; out.v = v; } return h; } }
    return 0;
  }
  /** Wysokość i normalna podłoża razem ze skoczniami. */
  ground(x, z, out) {
    this.terrain.sample(x, z, out); out.ramp = null; out.add = this.rampAt(x, z, out); const c = this.course; if (c.routes.length > 1) { const q = c.closest(x, -z); out.o = x - q.x(-z); out.w = q.half(-z); } else out.w = c.half(-z);
    if (out.add > 0) this.tilt(out); return out;
  }
  /** Dokłada skocznię do podłoża: wysokość i nachylenie. */
  tilt(out) {
      const r = out.ramp, e = 0.12; out.pw = out.ic = out.ru = 0; out.h += out.add + (r.box ? 0 : Math.min(out.add, 0.015)); const p0 = P.rampProfile(r, Math.max(0, out.u - e), out.v), p1 = P.rampProfile(r, Math.min(r.L, out.u + e), out.v), g = (p1 - p0) / (Math.min(r.L, out.u + e) - Math.max(0, out.u - e)), s = Math.sin(r.yaw), c = Math.cos(r.yaw);
      // nachylenie skoczni dodane do gradientu terenu
      // bok skoczni i garbu też ma swój spadek: narta zsuwa się po nim, zamiast być wyrzucana w górę
      const q = r.box ? 0 : clamp((P.rampProfile(r, out.u, out.v + 0.06) - P.rampProfile(r, out.u, out.v - 0.06)) / 0.12, r.steep ? -3 : -0.25, r.steep ? 3 : 0.25), gx = -out.nx / out.ny - s * g + c * q, gz = -out.nz / out.ny - c * g - s * q, L = Math.hypot(gx, 1, gz); out.nx = -gx / L; out.ny = 1 / L; out.nz = -gz / L;
  }
  height(x, z) { return this.terrain.height(x, z) + this.rampAt(x, z); }
/** Siatki ochronne: przy mecie i po zewnętrznej ostrych zakrętów. Ten sam spis służy do rysowania i do zderzeń. */
  planNets() {
    const c = this.course, L = (this.nets = []); if (!this.def.resort) for (const s of [-1, 1]) L.push({ d0: c.len - 70, d1: c.len + 58, s });
    for (let d = 40; d < c.len - 80; d += 10) { const k = (c.dx(d + 12) - c.dx(d - 12)) / 24; if (Math.abs(k) > 0.0042) { L.push({ d0: d - 24, d1: d + 34, s: k > 0 ? -1 : 1, color: '#ff7a1a' }); d += 80; } }
  }

  update(dt, focus, spray) {
    this.t += dt; if (!this.lift.held) this.lift.update(dt, focus); this.forest.update(focus); for (const m of this.models) m.update(focus); if (this.mist) for (const s of this.mist.children) { s.position.x += s.userData.v * dt; if (s.position.x > 4500) s.position.x = -4500; } this.gates?.update(dt, this.t, this.terrain);
    if (spray) for (const c of this.chimneys) if (Math.abs(c.z - focus.z) < 260 && Math.random() < dt * 9) spray.emit(c.x, c.y, c.z, 0.5 + shared.uWind.value * 2, 3.8 + Math.random() * 1.6, 0.3, 1.3, 3.4, 0.24);
  }
  dispose() { this.field?.detach(); if (this.modeGroup) { disposeTree(this.modeGroup); this.modeGroup = null; } if (this.group) disposeTree(this.group); this.forest.clear(); this.group = null; }
}
const NONE = [];
/** Trick Park: [odległość, bok, rodzaj]. Strefy opisuje PARK_ZONES. */
const PARK_SET = [
  [95, -10, 'small'], [95, 9, 'small'], [135, 0, 'small'], [172, -11, 'med'], [172, 10, 'small'], [218, 0, 'med'],
  [312, -10, 'box'], [312, 10, 'rail'], [345, 0, 'box'], [378, -11, 'rainbow'], [378, 11, 'log'], [410, 0, 'rail'], [442, -10, 'box'], [442, 10, 'rail'], [474, 0, 'log'],
  [556, 0, 'roller'], [568, 0, 'roller'], [580, 0, 'roller'], [614, -9, 'mound'], [614, 11, 'log'], [640, 8, 'mound'], [664, -12, 'mound'], [664, 4, 'mound'], [694, -10, 'log'], [712, 7, 'spine'],
  [800, 0, 'big'], [800, -18, 'med'], [884, -9, 'mega'], [884, 12, 'big'], [976, 6, 'mega'], [976, -14, 'big'], [1068, 0, 'mega'],
  [1172, -13, 'med'], [1172, 3, 'rail'], [1172, 16, 'small'], [1212, 0, 'rainbow'], [1212, 15, 'box'], [1250, -11, 'big'], [1250, 11, 'mound'], [1292, 3, 'box'], [1324, -13, 'med'], [1324, 12, 'spine'], [1360, 0, 'log'], [1360, 15, 'med'],
];
/** Drogi w dolinie: [x, odległość za metą]. */
const ROADS = [[[64, 128], [40, 150], [-4, 154], [-44, 134], [-84, 134], [-112, 124], [-114, 80], [-80, 62]], [[10, 154], [30, 196], [22, 250], [-14, 318]]];
const segDist = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = sat(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
