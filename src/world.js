// Składa cały świat jednej trasy i udostępnia zapytania fizyki.
import * as THREE from 'three';
import { Course, Terrain, snowMaterial, buildBackdrop, shared } from './terrain.js';
import { rockGeometries } from './flora.js';
import * as P from './props.js';
import { rng, Noise, lerp, clamp, disposeTree, sat } from './util.js';

const COUNTS = { low: 1500, medium: 2600, high: 4200, ultra: 6500 };
const HUTS = ['Schronisko Świstak', 'Bacówka pod Granią', 'Chata Zbója', 'Gorąca Czekolada', 'Schronisko Orlik', 'Szałas Mrozu'];
const tick = () => new Promise((r) => setTimeout(r));
let rocks = null;

export class World {
  constructor(scene, forest, quality) { this.scene = scene; this.forest = forest; this.quality = quality; this.group = null; this.cells = new Map(); this.ramps = []; this.t = 0; }

  async build(def, onProgress = () => {}) {
    this.dispose(); this.def = def; const q = this.quality; this.group = new THREE.Group(); this.scene.add(this.group);
    const course = (this.course = new Course(def)), T = (this.terrain = new Terrain(course, q)); onProgress(0.06, 'Rzeźbienie stoku'); await tick();
    for (let r = 0; r < T.nr; r += 90) { T.fillRows(r, r + 90); onProgress(0.06 + 0.34 * (r / T.nr), 'Rzeźbienie stoku'); await tick(); }
    T.computeNormals(); onProgress(0.44, 'Ratrakowanie trasy'); await tick();
    this.cells.clear(); const r = rng(def.seed + 1), N = new Noise(def.seed + 2);
    // rozmieszczenie
    this.liftSide = def.open ? -def.open : r.sign(); this.lift = new P.Lift(T, course, this.liftSide); this.group.add(this.lift.group); for (const o of this.lift.obst) this.obstacle({ ...o, msg: 'Słup wyciągu!' });
    this.huts = []; this.chimneys = []; const hutAt = [course.len + 72, course.len * 0.42, course.len * 0.72, 14];
    for (let i = 0; i < def.huts; i++) {
      const d = hutAt[i], side = i === 0 ? -this.liftSide : i % 2 ? this.liftSide : -this.liftSide, h = P.buildHut(def.seed + i, HUTS[(def.seed + i * 2) % HUTS.length]), o = side * (course.half(d) + 15), x = course.x(d) + o, z = -d;
      if (side === this.liftSide && Math.abs(x - this.lift.lx) < 13) { if (i !== 0) continue; }
      let y = 1e9; for (const [a, b] of [[-6, -5], [6, -5], [-6, 5], [6, 5], [0, 0]]) y = Math.min(y, T.height(x + a, z + b)); h.position.set(x, y + 0.7, z); h.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; h.updateMatrixWorld(); this.group.add(h);
      this.huts.push({ x, z, r: 11 }); this.obstacle({ x, z, r: h.userData.R, top: y + 9, msg: 'Schronisko!' }); this.chimneys.push(h.userData.chimney.clone().applyMatrix4(h.matrixWorld));
    }
    const lamps = []; for (let d = 30, s = 1; d < course.len + 60; d += 62, s = -s) { const x = course.x(d) + s * (course.half(d) + 3.6), z = -d; if (this.huts.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 2)) continue; lamps.push({ x, z, y: T.height(x, z), rot: course.yaw(d) + (s > 0 ? Math.PI / 2 : -Math.PI / 2) }); this.obstacle({ x, z, r: 0.25, top: T.height(x, z) + 9, msg: 'Latarnia!' }); const lx = x - s * 5; T.splat(T.lamp, lx, z, 34, (v, k) => v + Math.exp(-k * k * 4.2) * 0.95); }
    this.group.add(P.buildLamps(T, course, lamps)); this.lampPos = lamps;
    // drzewa
    const trees = [], max = Math.round(COUNTS[q] * clamp(def.trees, 0, 1.25)), g = {}; let tries = 0;
    while (trees.length < max && tries++ < max * 14) {
      const d = r.range(-170, course.len + 190), side = r.sign(), u = r(), t = 4.5 + Math.pow(u, 1.75) * 300, o = side * (course.half(d) + t), x = course.x(d) + o, z = -d; T.sample(x, z, g);
      if (g.ny < 0.74 || Math.abs(x - this.lift.lx) < 5.5 || (def.open === side && t > 60)) continue;
      const cl = N.fbm(x / 60, z / 60, 3) + (t < 40 ? 0.12 : 0); if (cl < lerp(0.14, -0.35, sat(def.trees)) + r() * 0.12) continue;
      if (this.huts.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 4) || (d > -25 && d < 6 && t < 9)) continue;
      if (this.near(x, z).some((q2) => Math.hypot(q2.x - x, q2.z - z) < 2.3 + t * 0.012)) continue;
      const h = r.range(5.5, 10) * (r() < 0.16 ? 0.5 : 1) * (1 + 0.35 * N.get(x / 90, z / 90)) + (t > 60 ? 2 : 0), tr = { x, y: g.h, z, h, fat: r.range(0.85, 1.12), kind: r() < 0.5 ? 0 : r() < 0.6 ? 1 : 2, rot: r() * 6.28, tint: r.range(0.78, 1.08) };
      trees.push(tr); this.obstacle({ x, z, r: 0.22 + h * 0.018, top: g.h + h * 0.9, tree: true, msg: 'Drzewo!' }); T.splat(T.ao, x, z, 2.2 + h * 0.13, (v, k) => v * lerp(0.62, 1, k));
    }
    onProgress(0.6, 'Sadzenie lasu'); await tick(); this.forest.populate(trees); this.scene.add(this.forest.group);
    // skały
    rocks ||= rockGeometries(); const L = [[], [], []], nr = Math.round(130 * def.rocks);
    for (let i = 0, a = 0; i < nr && a < nr * 8; a++) {
      const d = r.range(-60, course.len + 60), side = r.sign(), t = 5 + Math.pow(r(), 1.5) * 170, x = course.x(d) + side * (course.half(d) + t), z = -d, s = r.range(0.7, 2.2) * (t > 30 ? r.range(1, 3.2) : 1); if (Math.abs(x - this.lift.lx) < 6 + s || this.huts.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + s + 2) || lamps.some((h) => Math.hypot(h.x - x, h.z - z) < s + 3)) continue;
      T.sample(x, z, g); const sy = s * r.range(0.7, 1.25); L[i % 3].push(new THREE.Matrix4().compose(new THREE.Vector3(x, g.h + sy * 0.18, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-0.25, 0.25), r() * 6.28, r.range(-0.25, 0.25))), new THREE.Vector3(s * r.range(0.9, 1.4), sy, s))); this.obstacle({ x, z, r: s * 0.85, top: g.h + sy * 0.85, msg: 'Skała!' }); T.splat(T.ao, x, z, s * 1.9, (v, k) => v * lerp(0.6, 1, k)); i++;
    }
    L.forEach((list, k) => { if (!list.length) return; const m = new THREE.InstancedMesh(rocks[k], P.mats.vc, list.length); list.forEach((q3, i) => m.setMatrixAt(i, q3)); m.castShadow = m.receiveShadow = true; m.userData.shared = true; m.computeBoundingSphere(); this.group.add(m); });
    // teren
    this.snow = snowMaterial(); this.group.add(T.buildMeshes(this.snow)); onProgress(0.76, 'Układanie śniegu'); await tick();
    const bd = buildBackdrop(course, T); this.group.add(bd.mesh); onProgress(0.88, 'Wypiętrzanie szczytów'); await tick();
    // oznaczenia
    this.group.add(P.buildMarkers(T, course, def.color));
    this.group.add(P.buildArch(T, course, 9, 'START', def.name.toUpperCase(), def.color)); this.group.add(P.buildArch(T, course, course.len, 'META', 'EXTREME SKI RESORT', '#e4002b'));
    for (const [d, s] of [[9, -1], [9, 1], [course.len, -1], [course.len, 1]]) { const w = P.archHalf(course, d); this.obstacle({ x: course.x(d) + s * w, z: -d, r: 0.6, top: T.height(course.x(d) + s * w, -d) + 7, msg: 'Słup bramy!' }); }
    this.group.add(P.buildTrailSign(T, course.x(24) - this.liftSide * (course.half(24) + 3.2), -24, course.yaw(24) + this.liftSide * 0.35, def));
    const fl = [], cs = ['#e4002b', '#ffffff', def.color, '#f4b400']; for (const [d, k] of [[-6, 3], [course.len + 26, 5]]) for (let i = 0; i < k; i++) for (const s of [-1, 1]) { const x = course.x(d + i * 7) + s * (course.half(d + i * 7) + 3.5 + i * 0.6), z = -(d + i * 7); if (this.huts.some((h) => Math.hypot(h.x - x, h.z - z) < h.r)) continue; fl.push({ x, z, y: T.height(x, z), color: cs[(i + (s > 0 ? 2 : 0)) % 4] }); } this.group.add(P.buildFlags(fl));
    for (const s of [-1, 1]) { this.group.add(P.buildNet(T, course, course.len - 70, course.len + 58, s)); }
    for (let d = 40; d < course.len - 80; d += 10) { const c = (course.dx(d + 12) - course.dx(d - 12)) / 24; if (Math.abs(c) > 0.0042) { const s = c > 0 ? -1 : 1; this.group.add(P.buildNet(T, course, d - 24, d + 34, s, '#ff7a1a')); d += 80; } }
    const cr = []; for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, d = course.len + r.range(-34, 46), x = course.x(d) + s * (course.half(d) + r.range(3.4, 7.5)); if (this.huts.some((h) => Math.hypot(h.x - x, h.z + d) < h.r)) continue; cr.push({ x, z: -d, rot: s > 0 ? Math.PI / 2 : -Math.PI / 2 }); } this.group.add(P.buildCrowd(T, cr, def.seed));
    this.planRamps(); this.modeGroup = null; onProgress(0.95, 'Ostatnie poprawki'); await tick();
    this.group.traverse((o) => { if (!o.isInstancedMesh && !o.isSkinnedMesh) { o.updateMatrix(); } });
  }

  planRamps() {
    const { course, def } = this, mk = (n, seed, park) => {
      const r = rng(def.seed * 3 + seed), out = [], gap = (course.len - 230) / n;
      for (let i = 0; i < n; i++) {
        const d = 105 + gap * (i + r.range(0.15, 0.75)), roll = r() + def.bigness * 0.75 - 0.3, type = park && i % 4 === 2 ? 'box' : roll > 0.82 ? 'mega' : roll > 0.5 ? 'big' : roll > 0.18 ? 'med' : 'small', R = P.RAMP[type], room = Math.max(0, course.half(d) - R.W / 2 - 1.6), o = (i % 3 === 0 ? 0 : r.range(-1, 1)) * room;
        const q = { ...R, type, d, o, x: course.x(d) + o, z: -d, yaw: course.yaw(d + R.L / 2) }; if (!out.some((p) => Math.abs(p.d - d) < 20)) out.push(q);
      }
      return out;
    };
    const park = def.id === 'park'; this.rampSets = { freeride: mk(def.ramps, 5, park), race: mk(def.ramps, 5, park), trick: mk(def.parkRamps, 6, true), slalom: [] };
  }

  /** Elementy zależne od trybu: skocznie, bramki, kryształy, międzyczasy. */
  setMode(mode) {
    if (this.modeGroup) disposeTree(this.modeGroup);
    const G = (this.modeGroup = new THREE.Group()), { terrain: T, course } = this; this.group.add(G); this.mode = mode; this.gates = null; this.ramps = this.rampSets[mode]; this.rampIdx = new Map();
    for (const r of this.ramps) { P.buildRamp(T, r, this.snow, G); for (let k = Math.floor((r.d - 4) / 20); k <= Math.floor((r.d + r.L + 4) / 20); k++) { if (!this.rampIdx.has(k)) this.rampIdx.set(k, []); this.rampIdx.get(k).push(r); } }
    if (mode === 'slalom') { this.gates = new P.Gates(T, course, this.def.seed); G.add(this.gates.group); }
    if (mode === 'race') [0.25, 0.5, 0.75].forEach((k, i) => G.add(P.buildArch(T, course, course.len * k, `MIĘDZYCZAS ${i + 1}`, '', '#1769d2', course.half(course.len * k), false)));
    // kryształy: łagodne łuki na trasie i nagrody nad skoczniami
    const list = [], r = rng(this.def.seed + 17), step = mode === 'slalom' ? 0 : 95; if (step) for (let d = 70; d < course.len - 40; d += step) { const a = r.range(-0.6, 0.6), b = r.range(-0.6, 0.6); for (let i = 0; i < 5; i++) { const q = d + i * 7, o = lerp(a, b, i / 4) * course.half(q); if (this.ramps.some((p) => q > p.d - 5 && q < p.d + p.L + 8 && Math.abs(o - p.o) < p.W / 2 + 1.5)) continue; list.push({ x: course.x(q) + o, z: -q }); } }
    for (const p of this.ramps) if (!p.box) for (let i = 0; i < 3; i++) { const u = p.L + 5 + i * 4.5, s = Math.sin(p.yaw), c = Math.cos(p.yaw); list.push({ x: p.x - s * u, z: p.z - c * u, up: p.H + 2.2 + [0, 0.7, 0.6][i] }); }
    this.crystals = new P.Crystals(T, list, (x, z) => T.height(x, z)); G.add(this.crystals.mesh);
  }

  obstacle(o) { const x0 = Math.floor((o.x - o.r - 2) / 8), x1 = Math.floor((o.x + o.r + 2) / 8), z0 = Math.floor((o.z - o.r - 2) / 8), z1 = Math.floor((o.z + o.r + 2) / 8); for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i * 100003 + j; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = [])); c.push(o); } }
  near(x, z) { return this.cells.get(Math.floor(x / 8) * 100003 + Math.floor(z / 8)) || NONE; }

  rampAt(x, z, out) {
    const L = this.rampIdx?.get(Math.floor(-z / 20)); if (!L) return 0;
    for (const r of L) { const dx = x - r.x, dz = z - r.z, s = Math.sin(r.yaw), c = Math.cos(r.yaw), u = -s * dx - c * dz, v = c * dx - s * dz; if (u < 0 || u > r.L || Math.abs(v) > r.W / 2 + 0.7) continue; const h = P.rampProfile(r, u, v); if (h > 0) { if (out) { out.ramp = r; out.u = u; out.v = v; } return h; } }
    return 0;
  }
  /** Wysokość i normalna podłoża razem ze skoczniami. */
  ground(x, z, out) {
    this.terrain.sample(x, z, out); out.ramp = null; out.add = this.rampAt(x, z, out); out.w = this.course.half(-z);
    if (out.add > 0) {
      const r = out.ramp, e = 0.12; out.h += out.add; const p0 = P.rampProfile(r, Math.max(0, out.u - e), out.v), p1 = P.rampProfile(r, Math.min(r.L, out.u + e), out.v), g = (p1 - p0) / (Math.min(r.L, out.u + e) - Math.max(0, out.u - e)), s = Math.sin(r.yaw), c = Math.cos(r.yaw);
      // nachylenie skoczni dodane do gradientu terenu
      const gx = -out.nx / out.ny - s * g, gz = -out.nz / out.ny - c * g, L = Math.hypot(gx, 1, gz); out.nx = -gx / L; out.ny = 1 / L; out.nz = -gz / L;
    }
    return out;
  }
  height(x, z) { return this.terrain.height(x, z) + this.rampAt(x, z); }

  update(dt, focus, spray) {
    this.t += dt; this.lift?.update(dt); this.forest.update(focus); this.gates?.update(dt, this.t, this.terrain);
    if (spray) for (const c of this.chimneys) if (Math.abs(c.z - focus.z) < 260 && Math.random() < dt * 9) spray.emit(c.x, c.y, c.z, 0.5 + shared.uWind.value * 2, 3.8 + Math.random() * 1.6, 0.3, 1.3, 3.4, 0.24);
  }
  dispose() { if (this.modeGroup) { disposeTree(this.modeGroup); this.modeGroup = null; } if (this.group) disposeTree(this.group); this.forest.clear(); this.group = null; }
}
const NONE = [];
