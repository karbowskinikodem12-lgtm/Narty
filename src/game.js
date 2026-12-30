// Przebieg rozgrywki: zjazd, zasady trybów, kamera, efekty i nagrody.
import * as THREE from 'three';
import { World } from './world.js';
import { Player } from './player.js';
import { Skier } from './skier.js';
import { Crowd } from './npc.js';
import { Forest } from './flora.js';
import { Environment } from './sky.js';
import { Spray, Snowfall, Track, View } from './effects.js';
import { trailById, eventTarget, medalOf, medalTargets, WEATHERS } from './data.js';
import { profile } from './save.js';
import { clamp, lerp, damp, sat, smooth, wrapPi, fmtTime, fmtInt } from './util.js';

const V = () => new THREE.Vector3(), _a = V(), _b = V(), _c = V(), _t = V();
const TRICK_TIME = 120;

export class Game {
  constructor(canvas, input, audio, ui) {
    this.input = input; this.audio = audio; this.ui = ui; const S = profile.d.settings;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: S.quality === 'low', powerPreference: 'high-performance' }); this.renderer.shadowMap.enabled = S.quality !== 'low'; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, 0.35, 14000); this.view = new View(this.renderer, this.scene, this.camera);
    this.state = 'boot'; this.time = 0; this.camYaw = 0; this.camPos = V(); this.camLook = V(); this.shake = 0; this.menuView = 'main'; this.spin = 0; this.fps = 60; this.slow = 0; this.fast = 0;
    this.setup(S.quality);
  }
  setup(q) {
    this.quality = q; this.renderer.shadowMap.enabled = q !== 'low'; this.view.setQuality(q);
    this.env = new Environment(this.scene, q); this.forest = new Forest(this.renderer, q); this.world = new World(this.scene, this.forest, q); this.spray = new Spray(this.scene, q === 'low' ? 700 : q === 'medium' ? 1500 : 3000); this.snow = new Snowfall(this.scene, q === 'low' ? 1500 : q === 'medium' ? 3500 : 7000);
    this.tracks = [new Track(this.scene, 900), new Track(this.scene, 900)]; this.crowd = new Crowd(this.scene, this.world); this.skier = new Skier(this.outfit()); this.scene.add(this.skier.root);
    this.head = new THREE.SpotLight(0xfff1d8, 0, 75, 0.52, 0.65, 1.3); this.scene.add(this.head, this.head.target); this.pl = q === 'low' ? [] : [0, 1].map(() => { const l = new THREE.PointLight(0xffd09a, 0, 42, 1.4); this.scene.add(l); return l; });
  }
  outfit() { const e = profile.d.equip; return { ...e, look: profile.d.look }; }
  redress(cfg) { this.skier.dress(cfg || this.outfit()); }

  async loadTrail(id, progress) {
    this.loadingTrail = true; this.crowd.clear(); await this.world.build(trailById(id), progress); this.trail = trailById(id); this.world.setMode('freeride'); this.modeSet = 'freeride';
    this.player ||= new Player(this.world, this.skier, this.callbacks()); this.player.spawn(0, 0); for (const t of this.tracks) t.clear(); this.loadingTrail = false; this.camYaw = 0; this.warm();
  }
  /** Kompiluje shadery przed pokazaniem sceny, żeby uniknąć przycięcia na starcie. */
  warm() { this.env.update(0, this.player.pos, this.camera); this.forest.update(this.player.pos); this.renderer.compile(this.scene, this.camera); }

  showMenu(view = 'main') {
    if (this.state !== 'menu') { this.run = null; this.state = 'menu'; this.input.enabled = false; this.crowd.clear(); this.crowd.addLeisure(Math.min(6, this.trail.npc), 10); this.env.speed = 0; this.env.dynamic = false; this.env.set(this.trail.hour, this.trail.weather); this.player.spawn(58, 0); this.player.yaw += 1.95; for (const t of this.tracks) t.clear(); this.audio.playSong('menu'); this.camSnap = true; this.redress(); this.view.blur = this.view.streak = 0; }
    this.menuView = view;
  }

  // ---------------------------------------------------------------- START PRZEJAZDU
  async start(cfg, progress) {
    this.state = 'loading'; this.input.enabled = false; this.audio.playSong(null); const trail = trailById(cfg.trail); if (this.trail !== trail) await this.loadTrail(cfg.trail, progress);
    this.cfg = cfg; if (this.modeSet !== cfg.mode) { this.world.setMode(cfg.mode); this.modeSet = cfg.mode; }
    this.env.set(cfg.hour ?? trail.hour, cfg.weather ?? trail.weather); this.env.speed = cfg.mode === 'freeride' ? 1 / 38 : 1 / 240; this.env.dynamic = cfg.mode === 'freeride' && !!cfg.dynamic; this.env.nextChange = 50; this.redress(); this.begin();
  }
  begin() {
    const { mode, trail: tid } = this.cfg, t = this.trail, P = this.player, S = profile.d.settings; this.crowd.clear(); this.world.gates?.reset(); this.world.crystals.reset(); for (const k of this.tracks) k.clear();
    P.setSkis(profile.d.equip.skis); P.assist = S.assist; P.sens = S.sens; P.cheer = 0; P.spawn(mode === 'freeride' ? 1 : 0.5, 0);
    const target = this.cfg.event ? eventTarget(this.cfg.event) : t.gold[mode];
    this.run = { mode, target, t: 0, score: 0, crystals: 0, tricks: 0, best: null, bestTrick: 0, bestName: '', gate: 0, missed: 0, hit: 0, pen: 0, split: 0, splits: [], rec: [], recT: 0, top: 0, dist: 0, laps: 0, crashes: 0, clean: true, flips: 0, over: false, endT: 0, pos: 1, lastD: 0, airSum: 0, combo: 1 };
    this.record = profile.best(mode, tid);
    if (mode === 'race') { this.crowd.addRivals([target * 0.985, target * 1.05, target * 1.12, target * 1.2, target * 1.31]); const gh = profile.d.ghosts[tid]; if (gh) this.crowd.addGhost(this.outfit(), gh); }
    else this.crowd.addLeisure(mode === 'freeride' ? t.npc : Math.round(t.npc * (mode === 'slalom' ? 0 : 0.35)), 60);
    this.count = mode === 'freeride' ? 0.6 : 3.8; this.lastBeep = 4; this.state = 'countdown'; this.input.clear(); this.input.enabled = mode === 'freeride'; this.camYaw = P.yaw; this.camSnap = true; this.shake = 0; this.audio.playSong('ride'); this.ui.rideStart(this);
  }
  restart() { if (!this.run || !['ride', 'countdown', 'paused', 'results', 'finish'].includes(this.state)) return; this.ui.hideOverlays(); this.begin(); }
  pause() { if (this.state === 'ride' || this.state === 'countdown') { this.prev = this.state; this.state = 'paused'; this.input.enabled = false; this.ui.showPause(true); } else if (this.state === 'paused') this.resume(); }
  resume() { if (this.state !== 'paused') return; this.state = this.prev; this.input.clear(); this.input.enabled = this.prev === 'ride' || this.cfg.mode === 'freeride'; this.ui.showPause(false); }
  /** Zakończenie z menu pauzy. Swobodna jazda zapisuje dorobek, pozostałe tryby przepadają. */
  quit() { if (this.cfg.mode === 'freeride' && this.run.dist > 60) { this.state = 'finish'; this.finish(true); } else { this.commitStats(false); profile.save(); this.ui.toMenu(); } }

  callbacks() {
    return {
      jump: () => { this.audio.jump(); this.spray.burst(this.player.pos, 14, 2.6, 0.35); },
      land: (v) => { this.audio.land(v); this.spray.burst(this.player.pos, Math.min(60, 10 + v * 4), 2 + v * 0.34, 0.5); if (profile.d.settings.shake) this.shake = Math.max(this.shake, sat(v / 14) * 0.5); },
      air: (t) => { if (this.run) { this.run.airSum += t; profile.d.stats.maxAir = Math.max(profile.d.stats.maxAir, t); } this.ui.trickLive(''); },
      trickLive: (s) => this.ui.trickLive(s),
      grind: (t) => this.ui.trickLive(`Box Slide ${t.toFixed(1)} s`),
      trick: (t) => { const r = this.run; if (!r || r.over) return; r.score += t.total; if (t.real) { r.tricks++; profile.d.stats.maxSpin = Math.max(profile.d.stats.maxSpin, t.deg || 0); r.flips += t.flips || 0; } if (t.total > r.bestTrick) { r.bestTrick = t.total; r.bestName = t.names.join(' + '); } profile.d.stats.maxCombo = Math.max(profile.d.stats.maxCombo, this.player.combo); this.audio.trick(this.player.combo); this.ui.trickDone(t); },
      combo: (c) => this.ui.combo(c),
      nearMiss: () => { const r = this.run; if (!r || r.over) return; r.score += 50; this.ui.pop('Tuż obok drzewa', '+50'); },
      crash: (why) => { this.audio.crash(); this.spray.burst(this.player.pos, 90, 6, 0.75); if (profile.d.settings.shake) this.shake = 1; this.view.hurt = 0.5; if (this.run) { this.run.crashes++; } this.ui.trickLive(''); this.ui.pop(why, 'Upadek', 'bad'); },
      recover: () => { this.camSnap = false; for (const t of this.tracks) t.lift(); },
    };
  }

  // ---------------------------------------------------------------- PĘTLA
  update(raw) {
    const dt = Math.min(raw, 0.05); this.perf(raw); if (!this.trail || this.loadingTrail || this.state === 'loading') return; this.time += dt;
    const P = this.player, inp = this.input.read(), cam = this.camera;
    if (this.state !== 'paused') {
      if (this.state === 'menu') { P.vel.set(0, 0, 0); P.present(dt, inp); this.crowd.update(dt, 0, 60, cam.position, null, false); }
      else this.ride(dt, inp);
      if (this.env.dynamic && this.state === 'ride') { const w = this.env.autoWeather(dt); if (w) this.ui.toast('Zmiana pogody', w); }
      this.world.update(dt, P.pos, this.spray); this.effects(dt); this.env.update(dt, P.pos, cam); this.spray.update(dt, this.env, this.view.px); this.snow.update(dt, this.env, cam, this.view.px); Track.light(this.env); this.skier.setLight(this.env.light); this.crowd.setLight(this.env.light); this.lights();
    }
    this.moveCamera(this.state === 'paused' ? 0 : dt); this.view.hurt = damp(this.view.hurt, 0, 5, dt); this.view.exposure = lerp(0.86, 1.2, this.env.night);
    const riding = this.state === 'ride' || this.state === 'finish'; this.audio.update(raw, { riding: riding && !P.crashed, air: P.air, speed: this.state === 'paused' || this.state === 'menu' ? 0 : P.speed, edge: Math.abs(P.edge), slip: Math.min(1, Math.abs(P.slip)), brake: P.brakeK * sat(P.speed / 5), wind: this.env.w.wind, night: this.env.night, crowd: this.state === 'menu' || this.state === 'paused' ? 0 : smooth(170, 20, Math.abs(-P.pos.z - this.trail.len)) });
    this.view.render(dt);
  }

  ride(dt, inp) {
    const r = this.run, P = this.player, c = this.world.course, m = r.mode;
    if (this.state === 'countdown') {
      this.count -= dt; if (m !== 'freeride') { const n = Math.ceil(this.count - 0.8); if (n !== this.lastBeep && n >= 0 && n <= 3) { this.lastBeep = n; this.ui.count(n ? String(n) : 'START!'); this.audio.beep(!n); if (!n) this.count = 0; } }
      if (this.count <= 0) { this.state = 'ride'; this.input.enabled = true; if (m === 'freeride') this.ui.count(''); }
    }
    const go = this.state !== 'countdown' || m === 'freeride'; if (go) P.update(dt, inp); else { P.present(dt, inp); }
    this.crowd.update(dt, this.state === 'countdown' ? -1 : r.t + (r.over ? r.endT : 0), -P.pos.z, this.camera.position, this.spray, go); this.bump();
    const d = -P.pos.z; if (this.state === 'countdown') { this.ui.hud(this); return; }
    if (!r.over) {
      r.t += dt; r.dist += P.speed * dt; if (!P.air) r.top = Math.max(r.top, P.kmh); else r.top = Math.max(r.top, Math.min(P.kmh, r.top + dt * 20));
      const got = this.world.crystals.collect(P.pos); for (let i = 0; i < got.length; i++) { this.audio.crystal(r.crystals++); r.score += 25; } if (got.length) this.ui.crystal(r.crystals);
      if (m === 'race') { this.recordGhost(dt); r.pos = this.crowd.position(d); const k = [0.25, 0.5, 0.75][r.split]; if (k && d >= c.len * k) { r.splits.push(r.t); const old = profile.d.splits[this.cfg.trail]?.[r.split]; this.ui.split(r.split + 1, r.t, old != null ? r.t - old : null); this.audio.gate(true); r.split++; } }
      if (m === 'slalom') this.slalom(r, d);
      const oob = Math.abs(P.g.o) > 420 || (this.trail.open && Math.sign(P.g.o) === this.trail.open && P.pos.y < c.y(d) - 85) || d < -90 || d > c.len + 215; if (oob && !P.crashed) { P.recover(); P.spawn(clamp(d, 2, c.len + 60), 0); this.camSnap = true; this.ui.pop('Poza terenem ośrodka', 'Powrót na trasę', 'bad'); }
      if (m === 'freeride') { if (d > c.len + 40 && (P.speed < 3 || d > c.len + 110)) this.lap(); }
      else if (d >= c.len && !P.crashed) this.end(true); else if (m === 'trick' && r.t >= TRICK_TIME) { r.t = TRICK_TIME; this.end(false); }
    } else { r.endT += dt; if (r.endT > (r.crossed ? 2.6 : 1.6) && this.state === 'finish' && !r.shown) this.finish(false); if (r.shown) P.cheer = r.medal > 0 ? 1 : 0; }
    r.lastD = d; this.ui.hud(this);
  }
  slalom(r, d) {
    const G = this.world.gates, P = this.player; let g;
    while ((g = G.list[r.gate]) && d >= g.d) { const k = sat((g.d - r.lastD) / Math.max(0.01, d - r.lastD)), x = P.pos.x - P.vel.x * 0.016 * (1 - k), o = Math.abs(x - g.x); if (o < g.half + 0.35) { r.hit++; this.audio.gate(true); this.ui.gate(r.hit, r.missed, true); } else { r.missed++; r.pen += 2; r.clean = false; this.audio.gate(false); this.ui.gate(r.hit, r.missed, false); } r.gate++; G.next = r.gate; }
    for (const i of [r.gate - 1, r.gate]) if (i >= 0 && G.list[i]) for (const e of [0, 1]) { const p = G.pos[i * 2 + e]; if (Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 0.62 && P.pos.y < p.y + 1.8 && Math.abs(G.bend[i * 2 + e]) < 0.2) { G.hit(i * 2 + e, P.speed); this.audio.pole(); this.spray.burst(p, 6, 2, 0.3); } }
  }
  recordGhost(dt) { const r = this.run, P = this.player; r.recT -= dt; if (r.recT <= 0) { r.recT += 0.1; const f = (v) => Math.round(v * 100) / 100; r.rec.push(f(P.pos.x), f(P.pos.y), f(P.pos.z), f(P.yaw)); } }
  /** Zderzenia z innymi narciarzami. */
  bump() {
    const P = this.player; if (P.crashed || P.safeT > 0 || this.state === 'countdown') return;
    for (const n of [...this.crowd.list, ...this.crowd.rivals]) { const dx = P.pos.x - n.x, dz = P.pos.z - n.z, q = Math.hypot(dx, dz); if (q > 0.85 || Math.abs(P.pos.y - n.y) > 1.3) continue; const rel = P.speed - n.sp; P.pos.x += (dx / (q || 1)) * (0.9 - q); P.vel.x += (dx / (q || 1)) * 2.5; if (this.crowd.rivals.includes(n)) { P.vel.multiplyScalar(0.985); continue; } n.fall = 2.2; if (Math.abs(rel) > 9) P.crash('Zderzenie z narciarzem!'); else P.vel.multiplyScalar(0.8); }
  }
  /** Swobodna jazda: wyciąg na szczyt. */
  lap() { const r = this.run; if (r.lifting) return; r.lifting = true; r.laps++; profile.d.stats.runs++; this.ui.fade(() => { this.player.spawn(1, 0); for (const t of this.tracks) t.clear(); this.world.crystals.reset(); this.camSnap = true; r.lifting = false; this.ui.toast('Wyciąg na szczyt', `Zjazd nr ${r.laps + 1}`); }); }

  end(crossed) { const r = this.run; r.over = true; r.crossed = crossed; this.state = 'finish'; this.player.finished = true; this.input.enabled = false; if (r.mode === 'race') r.pos = 1 + this.crowd.rivals.filter((p) => p.finish < r.t).length; this.audio.beep(true); this.ui.count(crossed ? 'META!' : 'KONIEC CZASU'); this.ui.trickLive(''); if (crossed) for (let i = 0; i < 3; i++) setTimeout(() => this.world.group && this.spray.burst(_t.set(this.player.pos.x + (i - 1) * 5, this.player.pos.y + 1, this.player.pos.z - 6), 40, 5, 0.6), i * 180); }

  commitStats(done) { const s = profile.d.stats, r = this.run; if (!r || r.saved) return; r.saved = true; s.km += r.dist / 1000; s.topSpeed = Math.max(s.topSpeed, Math.floor(r.top)); s.tricks += r.tricks; s.flips += r.flips; s.crystals += r.crystals; s.crashes += r.crashes; s.points += r.score; s.airTime += r.airSum; s.gates += r.hit; if (done) s.runs++; }

  finish(quit) {
    const r = this.run, { mode, trail: tid, event } = this.cfg, s = profile.d.stats; r.shown = true; const val = mode === 'race' ? r.t : mode === 'slalom' ? r.t + r.pen : r.score, medal = mode === 'freeride' ? 0 : medalOf(mode, this.trail, val, r.target); r.medal = medal;
    this.commitStats(!quit); const rec = mode === 'freeride' ? profile.submit('freeride', tid, val) : profile.submit(mode, tid, val), isRec = rec.first || rec.better;
    if (mode === 'race' && isRec) { profile.d.ghosts[tid] = r.rec; profile.d.splits[tid] = r.splits; }
    if (medal) s.medals++; if (medal === 3) s.golds++; if (mode === 'slalom' && r.missed === 0) s.cleanSlaloms++; if (mode === 'race' && r.pos === 1) s.wins++;
    const rows = [], add = (n, c, x) => { if (c || x) rows.push([n, Math.round(c), Math.round(x)]); }; add(`Kryształy × ${r.crystals}`, r.crystals * 4, r.crystals * 2); add('Dystans', r.dist / 35, r.dist / 22); add('Punkty za triki', r.score / 45, r.score / 28); if (medal) add(['', 'Brązowy medal', 'Srebrny medal', 'Złoty medal'][medal], [0, 60, 120, 220][medal], [0, 60, 120, 200][medal]); if (isRec && mode !== 'freeride') add('Nowy rekord', 60, 50); if (mode === 'race' && r.pos === 1) add('Zwycięstwo', 100, 60);
    let newStars = 0; if (event) { const old = profile.d.career[event.id] || 0; newStars = Math.max(0, medal - old); if (newStars) { profile.d.career[event.id] = medal; add(`Kariera: +${newStars} ★`, newStars * 150, newStars * 90); } }
    const coins = rows.reduce((a, x) => a + x[1], 0), xp = rows.reduce((a, x) => a + x[2], 0), before = { level: profile.level, k: profile.levelProgress.k }; profile.d.coins += coins; const up = profile.addXp(xp), ach = profile.checkAchievements(); profile.save();
    this.state = 'results'; this.input.enabled = false; if (medal) this.audio.fanfare(medal); this.ui.results({ mode, val, medal, rec, isRec, run: r, rows, coins, xp, before, up, ach, event, newStars, targets: mode === 'freeride' ? null : medalTargets(mode, this.trail, r.target), trail: this.trail, quit });
  }

  // ---------------------------------------------------------------- EFEKTY I KAMERA
  effects(dt) {
    const P = this.player, sp = P.speed, q = this.skier; q.root.updateMatrixWorld(true);
    const fine = this.state !== 'menu' && !P.air && !P.crashed, bones = [q.bones[11], q.bones[12]]; _a.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw)); // w prawo
    const slip = Math.min(1, Math.abs(P.slip) * 1.4), skid = sat(slip + P.brakeK * 0.8) * sat(sp / 4);
    bones.forEach((b, i) => { const T = this.tracks[i]; b.getWorldPosition(_b); if (!fine || sp < 0.4) { T.lift(); return; } const y = this.world.height(_b.x, _b.z); T.add(_b.x, y, _b.z, _a.x, (this.world.height(_b.x + _a.x * 0.3, _b.z + _a.z * 0.3) - y) / 0.3, _a.z, 0.12 + skid * 0.42, 0.95); });
    if (fine && sp > 3) {
      const e = P.edge, amt = (Math.abs(e) * 1.1 + slip * 1.5 + P.brakeK * 1.7) * sat((sp - 3) / 12), n = amt * 190 * dt * (this.quality === 'low' ? 0.4 : 1), side = Math.abs(P.slip) > 0.05 ? Math.sign(P.slip) : e > 0 ? 1 : -1; let k = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      while (k-- > 0) { const b = bones[Math.random() < 0.5 ? 0 : 1]; _b.set((Math.random() - 0.5) * 0.15, 0.03, (Math.random() - 0.35) * 1.3).applyMatrix4(b.matrixWorld); const f = 0.35 + Math.random() * 0.4, u = side * (1.5 + Math.random() * 3.6) * (0.5 + amt * 0.5); this.spray.emit(_b.x, _b.y, _b.z, P.vel.x * f + _a.x * u, P.vel.y * f + 1.2 + Math.random() * 3.2 * Math.min(1.4, amt), P.vel.z * f + _a.z * u, 0.26 + Math.random() * 0.5 * Math.min(1.5, amt), 0.5 + Math.random() * 0.7, 0.42); }
      const off = Math.abs(P.g.o) - P.g.w > 2, wn = (sp * (off ? 2.6 : 0.7)) * dt; if (Math.random() < wn) { _b.set((Math.random() - 0.5) * 0.4, 0.05, 0.8); q.root.localToWorld(_b); this.spray.emit(_b.x, _b.y, _b.z, P.vel.x * 0.25 + (Math.random() - 0.5) * 2, 0.8 + Math.random() * (off ? 2.6 : 1), P.vel.z * 0.25, off ? 0.75 : 0.45, 0.9, off ? 0.45 : 0.22); }
    }
    if (P.crashed && sp > 2 && Math.random() < dt * 60) this.spray.burst(P.pos, 3, 3, 0.6);
    const F = profile.d.settings.speedFx && this.state !== 'menu' && this.state !== 'results' ? 1 : 0; this.view.blur = damp(this.view.blur, F * (sat((sp - 14) / 26) * 0.055 + (P.boosting ? 0.045 : 0)), 5, dt); this.view.streak = damp(this.view.streak, F * (sat((sp - 25) / 16) * 0.4 + (P.boosting ? 0.55 : 0)), 6, dt);
  }
  lights() {
    const n = this.env.night, P = this.player; this.head.intensity = n * 95; if (n > 0.01) { _a.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); this.head.position.copy(P.pos).addScaledVector(P.up, 1.9); this.head.target.position.copy(P.pos).addScaledVector(_a, 15); this.head.target.position.y -= this.world.course.slope(-P.pos.z) * 15 - 0.4; this.head.target.updateMatrixWorld(); }
    if (!this.pl.length) return; const L = this.world.lampPos; let i = 0; const d = -P.pos.z + 12; while (i < L.length - 1 && -L[i].z < d) i++; [L[Math.max(0, i - 1)], L[i]].forEach((l, k) => { const p = this.pl[k]; p.intensity = n * 60; if (l) p.position.set(l.x, l.y + 8.6, l.z); });
  }
  cycleCamera() { const L = ['chase', 'far', 'close', 'fpp'], s = profile.d.settings; s.camera = L[(L.indexOf(s.camera) + 1) % L.length]; profile.save(); this.camSnap = true; this.ui.toast('Kamera', { chase: 'Pościgowa', far: 'Daleka', close: 'Bliska', fpp: 'Z oczu narciarza' }[s.camera]); }
  moveCamera(dt) {
    const c = this.camera, P = this.player, S = profile.d.settings, asp = c.aspect; let fov = 60, snap = this.camSnap; this.camSnap = false;
    if (this.state === 'menu') {
      const v = this.menuView, wide = asp > 1.05, t = this.time; let ang, dist, h, ty, off;
      if (v === 'shop') { ang = Math.PI + 1.95 + 0.45 + this.spin; dist = wide ? 3.7 : 5.6; h = 1.35; ty = wide ? 0.95 : -0.3; off = wide ? -0.95 * Math.min(1.25, asp / 1.6) : 0; fov = 42; } else { ang = 0.42 + Math.sin(t * 0.09) * 0.14; dist = wide ? 5.4 : 6.6; h = 1.75 + Math.sin(t * 0.13) * 0.15; ty = wide ? 1.55 : 2.3; off = wide ? -0.35 : 0; fov = 52; }
      _a.set(P.pos.x + Math.sin(ang) * dist, P.pos.y + h, P.pos.z + Math.cos(ang) * dist); _c.set(Math.cos(ang), 0, -Math.sin(ang)); _b.copy(P.pos).addScaledVector(_c, off); _b.y += ty; _a.y = Math.max(_a.y, this.world.height(_a.x, _a.z) + 0.6);
      if (snap) { this.camPos.copy(_a); this.camLook.copy(_b); } else { this.camPos.lerp(_a, 1 - Math.exp(-3.2 * dt)); this.camLook.lerp(_b, 1 - Math.exp(-3.2 * dt)); }
    } else if (this.state === 'results' || (this.run?.over && this.run.endT > 0.9)) {
      const a = P.yaw + Math.PI + 0.7 + this.time * 0.12, wide = asp > 1.05; _a.set(P.pos.x + Math.sin(a) * 6.5, P.pos.y + 2, P.pos.z + Math.cos(a) * 6.5); _a.y = Math.max(_a.y, this.world.height(_a.x, _a.z) + 0.9); _b.copy(P.pos); _b.y += wide ? 1.2 : 0; if (wide) _b.addScaledVector(_c.set(Math.cos(a), 0, -Math.sin(a)), -1.7); if (snap) { this.camPos.copy(_a); this.camLook.copy(_b); } this.camPos.lerp(_a, 1 - Math.exp(-2.2 * dt)); this.camLook.lerp(_b, 1 - Math.exp(-3 * dt)); fov = 52;
    } else {
      const sp = P.speed, mode = S.camera, hs = Math.hypot(P.vel.x, P.vel.z), vy = hs > 3 && !P.crashed ? Math.atan2(-P.vel.x, -P.vel.z) : P.crashed ? this.camYaw : P.yaw; this.camYaw = snap ? P.yaw : this.camYaw + wrapPi(vy - this.camYaw) * (1 - Math.exp(-(P.air ? 2 : 4.6) * dt));
      const sl = -(this.world.course.slope(-P.pos.z)) * 0.8; this.camSl = snap ? sl : damp(this.camSl ?? sl, sl, 2.5, dt); _c.set(-Math.sin(this.camYaw), this.camSl, -Math.cos(this.camYaw)).normalize(); fov = 60 + sat(sp / 38) * 20 + (P.boosting ? 7 : 0);
      if (mode === 'fpp' && !P.crashed) { _a.set(0, 1.62, -0.12).applyMatrix4(this.skier.root.matrixWorld); this.skier.bones[2].getWorldPosition(_a); _a.addScaledVector(P.up, 0.2).addScaledVector(_c, 0.2); this.camPos.copy(_a); this.camLook.copy(_a).addScaledVector(_c, 10); this.camLook.y -= 0.6; fov += 10; }
      else {
        const [D, H] = mode === 'far' ? [9.5, 3.7] : mode === 'close' ? [3.9, 1.75] : [5.9, 2.35], dist = D + sp * 0.035 + (P.air ? Math.min(2.4, P.airT * 1.7) : 0), hh = H + (P.air ? Math.min(1, P.airT) : 0);
        _a.copy(P.pos).addScaledVector(_c, -dist); _a.y += hh; const gy = this.world.height(_a.x, _a.z) + 1.15; if (_a.y < gy) _a.y = gy; _b.copy(P.pos).addScaledVector(_c, 4.5 + sp * 0.08); _b.y += 1.25; if (P.air) _b.lerp(_t.copy(P.pos).setY(P.pos.y + 1), Math.min(0.6, P.airT * 0.7));
        if (snap) { this.camOff = _a.clone().sub(P.pos); this.camLO = _b.clone().sub(P.pos); } else { const k = 1 - Math.exp(-8 * dt); this.camOff.lerp(_t.subVectors(_a, P.pos), k); this.camLO.lerp(_t.subVectors(_b, P.pos), k); } this.camPos.addVectors(P.pos, this.camOff); this.camLook.addVectors(P.pos, this.camLO); const g2 = this.world.height(this.camPos.x, this.camPos.z) + 0.7; if (this.camPos.y < g2) this.camPos.y = g2;
      }
    }
    if (asp < 1) fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1.45, 1 / Math.pow(asp, 0.55))) * 180) / Math.PI;
    if (Math.abs(c.fov - fov) > 0.05) { c.fov = snap ? fov : damp(c.fov, fov, 4, dt); c.updateProjectionMatrix(); }
    c.position.copy(this.camPos); this.shake = damp(this.shake, 0, 4.5, dt); const rumble = this.state === 'ride' && S.shake && !P.air ? sat((P.speed - 20) / 24) * 0.02 : 0, k = this.shake * 0.28 + rumble, t = this.time * 38; if (k > 0.0005) { c.position.x += Math.sin(t * 1.1) * k; c.position.y += Math.sin(t * 1.7 + 2) * k; } c.up.set(0, 1, 0); c.lookAt(this.camLook); if (this.state === 'ride') { this.roll = damp(this.roll || 0, P.air || P.crashed ? 0 : P.edge * 0.06, 4, dt); c.rotateZ(this.roll); }
    const fpp = S.camera === 'fpp' && (this.state === 'ride' || this.state === 'countdown') && !P.crashed; this.skier.bones[2].scale.setScalar(fpp ? 0.001 : 1); c.updateMatrixWorld();
  }
  /** Dopasowuje rozdzielczość do wydajności urządzenia. */
  perf(raw) {
    if (raw > 0.25) return; this.fps = damp(this.fps, 1 / Math.max(raw, 0.001), 1.6, raw); if (!profile.d.settings.dynamic || this.loadingTrail) { if (this.view.scale !== 1 && !profile.d.settings.dynamic) { this.view.scale = 1; this.view.resize(); } return; }
    if (this.fps < 45) { this.slow += raw; this.fast = 0; } else if (this.fps > 57) { this.fast += raw; this.slow = 0; } else this.slow = this.fast = 0;
    if (this.slow > 1.6 && this.view.scale > 0.5) { this.view.scale = Math.max(0.5, this.view.scale * 0.84); this.slow = 0; this.view.resize(); } else if (this.fast > 9 && this.view.scale < 1) { this.view.scale = Math.min(1, this.view.scale * 1.1); this.fast = 0; this.view.resize(); }
  }
}
export const helpers = { fmtTime, fmtInt, WEATHERS, TRICK_TIME };
