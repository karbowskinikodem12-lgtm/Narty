// Przebieg rozgrywki: zjazd, zasady trybów, kamera, efekty i nagrody.
import * as THREE from 'three';
import { World } from './world.js';
import { Massif, startSpots } from './massif.js';
import { Player } from './player.js';
import { Skier, BONE } from './skier.js';
import { PhysicsView } from './debug.js';
import { Demo } from './demo.js';
import { Crowd } from './npc.js';
import { Forest } from './flora.js';
import { NET } from './props.js';
import { Environment } from './sky.js';
import { Spray, Snowfall, Track, View } from './effects.js';
import { ASSIST, trailById, eventTarget, medalOf, medalTargets, WEATHERS, MISSIONS, MODES, PARK_ZONES } from './data.js';
import { SnowField } from './snow.js';
import { SkierShadow } from './shadow.js';
import { profile } from './save.js';
import { clamp, lerp, damp, sat, smooth, wrapPi, fmtTime, fmtInt } from './util.js';

const _w = new THREE.Color(), V = () => new THREE.Vector3(), _a = V(), _b = V(), _c = V(), _t = V(), _t0 = V(), _t1 = V(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _m0 = new THREE.Matrix4();
const TRICK_TIME = 120, FREE = (m) => m === 'freeride' || m === 'park';
export const CAMERAS = { chase: ['Pościgowa', 5.9, 2.25], far: ['Daleka', 9.6, 3.7], close: ['Bliska', 4.0, 1.7], low: ['Niska', 4.7, 0.85], fpp: ['Z oczu narciarza', 5.9, 2.25] };

export class Game {
  constructor(canvas, input, audio, ui) {
    this.input = input; this.audio = audio; this.ui = ui; const S = profile.d.settings;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: S.quality === 'low', powerPreference: 'high-performance' }); this.renderer.debug.checkShaderErrors = /[?&]debug/.test(location.search); this.renderer.shadowMap.enabled = S.quality !== 'low'; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, 0.35, 26000); this.view = new View(this.renderer, this.scene, this.camera);
    this.state = 'boot'; this.time = 0; this.feel = { a: 0, l: 0, sp: 0, yaw: 0, pass: null }; this.passed = new WeakMap(); this.drop = null; this.camYaw = 0; this.camPos = V(); this.camLook = V(); this.shake = 0; this.menuView = 'main'; this.spin = 0; this.fps = 60; this.slow = 0; this.fast = 0; this.ts = 1; this.vo = { x: 0, y: 0 }; this.orb = { y: 0, p: 0, t: 0 }; this.cam = { d: 5.9, h: 2.25, fp: 0, sl: 0 }; this.punch = 0;
    this.setup(S.quality);
  }
  setup(q) {
    this.quality = q; Skier.size = q === 'low' ? { me: 1024, npc: 512 } : { me: q === 'ultra' && this.renderer.capabilities.maxTextureSize >= 8192 ? 4096 : 2048, npc: q === 'medium' ? 512 : 1024 }; this.prt = [null, null]; this.prb = []; this.renderer.shadowMap.enabled = q !== 'low'; this.view.setQuality(q);
    this.env = new Environment(this.scene, q); this.forest = new Forest(this.renderer, q); this.alps = new World(this.scene, this.forest, q); this.massif = new Massif(this.scene, this.forest, q); this.world = this.alps; this.field = this.alps.field = this.massif.field = q === 'low' ? null : new SnowField(this.renderer, this.scene, q); this.shade = q === 'low' ? null : new SkierShadow(this.renderer, q); this.spray = new Spray(this.scene, q === 'low' ? 700 : q === 'medium' ? 1500 : 3000); this.snow = new Snowfall(this.scene, q === 'low' ? 1500 : q === 'medium' ? 3500 : 7000);
    this.tracks = [new Track(this.scene, 900), new Track(this.scene, 900)]; this.crowd = new Crowd(this.scene, this.world); this.skier = new Skier(this.outfit(), { cloth: true }); this.scene.add(this.skier.root); this.physics ||= new PhysicsView(this.scene, document.body);
    this.demo = new Demo(this); this.applyInput(); this.pl = q === 'low' ? [] : [0, 1].map(() => { const l = new THREE.PointLight(0xffd09a, 0, 42, 1.4); this.scene.add(l); return l; });
  }
  outfit() { const e = profile.d.equip; return { ...e, look: profile.d.look }; }
  /** Przenosi ustawienia sterowania z profilu do gałek i gracza. */
  applyInput() { const S = profile.d.settings; Object.assign(this.input.opt, { deadzone: S.deadzone, curve: S.stickCurve, stickMode: S.stickMode, stickSide: S.stickSide, stickSize: S.stickSize }); if (this.player && this.state !== 'menu') { this.player.assist = ASSIST[S.assist] ?? ASSIST.medium; this.player.sens = S.sens; this.player.trickSens = S.trickSens; } }
  /** Podgląd fizyki: tylko podczas jazdy, bo rysuje wprost dane symulacji. */
  physicsView(on = !profile.d.settings.physView) { profile.d.settings.physView = on; profile.save(); return on; }
  redress(cfg) { this.skier.dress(cfg || this.outfit()); }

  /** Przełącza między pojedynczymi trasami a otwartym masywem; oba światy korzystają z tego samego lasu, śniegu i narciarza. */
  use(w) { if (this.world === w) return; if (this.world.group) this.world.dispose(); this.world = this.crowd.world = w; if (this.player) this.player.world = w; }
  async loadTrail(id, progress, at, mode = 'race') {
    const t = trailById(id), M = this.massif; this.loadingTrail = true; this.crowd.clear(); if (t.area) M.want = t.way ? [t, mode] : null; if (t.area && this.world === M && M.ready(t.area)) { M.lay(); await M.moveTo(t.way ? M.trackSpot(M.relief, t) : at, progress); } else { this.use(t.area ? M : this.alps); await this.world.build(t.way ? trailById(t.area) : t, progress, t.way ? null : at); } this.trail = t; this.env.thin = this.world.open ? 0.42 : 1; this.fogLevel(); this.world.setMode('freeride'); this.modeSet = 'freeride';
    this.player ||= new Player(this.world, this.skier, this.callbacks()); this.player.spawn(0, 0); for (const t of this.tracks) t.clear(); this.loadingTrail = false; this.camYaw = 0; await this.warm();
  }
  /** Kompiluje shadery w tle, dla tego samego celu renderowania, w którym będą użyte: bez zacięć w pierwszych klatkach. */
  async warm() { this.env.update(0, this.player.pos, this.camera); this.forest.update(this.player.pos); const R = this.renderer; R.setRenderTarget(this.view.composer?.renderTarget1 || null); const p = R.compileAsync(this.scene, this.camera); R.setRenderTarget(null); await Promise.race([p, new Promise((r) => setTimeout(r, 9000))]); }
  /** Poziom, poniżej którego zalega mgła: dno najbliższej doliny. */
  fogLevel() { this.env.valley = this.world.course.y(this.world.course.len) - 6; }
  get free() { return FREE(this.run?.mode); }
  /** Położenie gracza na trasie i jej długość: na pojedynczej trasie wzdłuż osi świata, na torze zawodów wzdłuż jego linii. */
  get dist() { return this.world.track ? this.world.track.d : -this.player.pos.z; }
  get len() { return this.world.track ? this.world.track.len : this.trail.len; }
  /** Swobodna jazda po otwartym świecie, bez toru zawodów. */
  get roaming() { return this.world.open && !this.world.track; }

  showMenu(view = 'main') {
    const still = view === 'shop'; if (this.state !== 'menu') { this.run = null; this.state = 'menu'; this.input.enabled = false; this.ts = 1; this.leaveLift(); this.crowd.clear(); if (this.world.open) { this.world.want = null; this.world.lay(); } this.crowd.addLeisure(Math.min(8, this.trail.npc), 10); this.env.speed = 0; this.env.dynamic = false; this.env.set(this.trail.hour, this.trail.weather); if (this.modeSet !== 'freeride') { this.world.setMode('freeride'); this.modeSet = 'freeride'; } for (const t of this.tracks) t.clear(); this.audio.playSong('menu'); this.redress(); this.view.blur = this.view.streak = 0; this.menuView = null; }
    if (still !== (this.menuView === 'shop') || !this.menuView) { this.camSnap = true; if (still) { this.player.spawn(this.trail.resort ? 4 : 58, 0); this.player.yaw += 1.95; this.player.park('still'); this.player.present(0.016); this.spin = 0; } else this.demo.start(); }
    this.menuView = view;
  }

  // ---------------------------------------------------------------- START PRZEJAZDU
  async start(cfg, progress) {
    this.state = 'loading'; this.input.enabled = false; this.audio.playSong(null); const trail = trailById(cfg.trail); if (this.trail !== trail || trail.way) await this.loadTrail(cfg.trail, progress, cfg.spot, cfg.mode); else if (cfg.spot) { await this.world.moveTo(cfg.spot, progress); this.fogLevel(); }
    this.cfg = cfg; if (this.modeSet !== cfg.mode) { this.world.setMode(cfg.mode); this.modeSet = cfg.mode; }
    this.env.set(cfg.hour ?? trail.hour, cfg.weather ?? trail.weather); this.env.speed = FREE(cfg.mode) ? 1 / 38 : 1 / 240; this.env.dynamic = cfg.mode === 'freeride' && !!cfg.dynamic; this.env.nextChange = 50; this.redress(); this.begin();
  }
  begin() {
    const { mode, trail: tid } = this.cfg, t = this.trail, P = this.player, S = profile.d.settings; this.crowd.clear(); this.world.gates?.reset(); this.world.crystals.reset(); for (const k of this.tracks) k.clear(); this.field?.clear();
    P.setSkis(profile.d.equip.skis, profile.perks); this.env.clear = P.perk.fog; P.assist = ASSIST[S.assist] ?? ASSIST.medium; P.sens = S.sens; P.trickSens = S.trickSens; P.cheer = 0; this.leaveLift(); this.ts = 1; const z0 = mode === 'park' ? PARK_ZONES[this.cfg.zone || 0].d - 50 : FREE(mode) ? 1 : 0.5; P.spawn(z0, 0);
    this.drop = this.cfg.spot && !this.cfg.spot.used ? { t: 0 } : null; if (this.cfg.spot) this.cfg.spot = { ...this.cfg.spot, used: true };
    for (const k of this.tracks) k.lift(); const target = this.cfg.event ? eventTarget(this.cfg.event) : t.gold[mode];
    this.world.track?.reset(); this.run = { mode, target, cps: this.world.track ? this.world.track.cps : [0.25, 0.5, 0.75].map((k) => this.world.course.len * k), solo: !!this.cfg.event?.solo, t: 0, score: 0, crystals: 0, tricks: 0, best: null, bestTrick: 0, bestName: '', gate: 0, missed: 0, hit: 0, pen: 0, split: 0, splits: [], rec: [], recT: 0, top: 0, dist: 0, laps: 0, crashes: 0, clean: true, flips: 0, over: false, endT: 0, pos: 1, lastD: 0, airSum: 0, bestCombo: 0, bestComboPts: 0, bestJump: 0, bestHeight: 0, slides: 0, lifts: 0, slowT: 0, stopT: 0, zone: this.cfg.zone || 0 };
    this.record = profile.best(mode, tid);
    if (mode === 'race') { if (!this.cfg.event?.solo) this.crowd.addRivals([target * 0.985, target * 1.05, target * 1.12, target * 1.2, target * 1.31]); const gh = profile.d.ghosts[tid]; if (gh) this.crowd.addGhost(this.outfit(), gh); }
    else this.crowd.addLeisure(FREE(mode) ? t.npc : Math.round(t.npc * (mode === 'slalom' ? 0 : 0.35)), 60);
    this.count = FREE(mode) ? 0.6 : 3.8; this.lastBeep = 4; this.state = 'countdown'; this.input.clear(); this.input.enabled = FREE(mode); this.orb.y = this.orb.p = 0; this.camYaw = P.yaw; this.camSnap = true; this.shake = 0; this.audio.playSong('ride'); this.ui.rideStart(this);
  }
  restart() { if (!this.run || !['ride', 'countdown', 'paused', 'results', 'finish'].includes(this.state)) return; this.ui.hideOverlays(); if (!this.world.open) return this.begin(); this.state = 'loading'; const s = this.world.track ? this.world.trackSpot(this.world.relief, this.trail) : this.cfg.spot || this.world.home; this.ui.fade(() => this.world.moveTo(s).then(() => { if (this.state === 'loading') this.begin(); })); }
  /** Przenosi trwający przejazd w inne miejsce masywu: wynik i odkrycia zostają. */
  async jumpTo(s, progress) {
    const P = this.player, r = this.run; this.state = 'loading'; P.bank(); this.leaveLift(); await this.world.moveTo(s, progress); this.fogLevel(); if (this.run !== r) return; this.cfg = { ...this.cfg, spot: s }; P.place(s.x, s.z, s.yaw, 0); for (const t of this.tracks) t.clear(); this.field?.clear(); this.crowd.clear(); this.crowd.addLeisure(this.trail.npc, 60);
    r.lifting = false; r.seenD = r.dist; this.input.clear(); this.input.enabled = true; this.orb.y = this.orb.p = 0; this.camYaw = P.yaw; this.camSnap = true; this.count = 0.3; this.state = 'countdown'; this.drop = { t: 0 };
  }
  pause() { if (this.state === 'ride' || this.state === 'countdown') { this.prev = this.state; this.state = 'paused'; this.input.enabled = false; this.ui.showPause(true); } else if (this.state === 'paused') this.resume(); }
  resume() { if (this.state !== 'paused') return; this.state = this.prev; this.input.clear(); this.input.enabled = this.prev === 'ride' || FREE(this.cfg.mode); this.ui.showPause(false); }
  /** Zakończenie z menu pauzy. Swobodna jazda zapisuje dorobek, pozostałe tryby przepadają. */
  quit() { this.player.bank(); if (FREE(this.cfg.mode) && this.run.dist > 60) { if (this.run.onLift) { this.leaveLift(); this.player.spawn(1, 0); } this.player.finished = true; this.state = 'finish'; this.finish(true); } else { this.commitStats(false); profile.save(); this.ui.toMenu(); } }

  callbacks() {
    const menu = () => this.state === 'menu', st = profile.d.stats, live = () => (this.run && !this.run.over ? this.run : null);
    return {
      jump: () => { this.spray.burst(this.player.pos, 14, 2.6, 0.35, this.player.g); if (!menu()) { this.audio.jump(); this.ui.grabTip(); } },
      land: (v) => { this.spray.burst(this.player.pos, Math.min(90, 14 + v * 7), 2 + v * 0.36, 0.5, this.player.g); if (menu()) return; this.audio.land(v); if (profile.d.settings.shake) this.shake = Math.max(this.shake, sat((v - 5) / 12) * 0.6); },
      air: (t, dist, h) => { const r = live(); if (!r) return; r.airSum += t; r.bestJump = Math.max(r.bestJump, dist); r.bestHeight = Math.max(r.bestHeight, h); st.maxAir = Math.max(st.maxAir, t); this.ui.trickLive(null); if (dist > 40 && dist > st.bestJump) this.ui.toast('Rekord skoku', `${Math.round(dist)} m`); if (dist > st.bestJump) { st.bestJump = Math.round(dist * 10) / 10; st.bestHeight = Math.max(st.bestHeight, Math.round(h * 10) / 10); } },
      trickLive: (T) => { if (!menu()) this.ui.trickLive(T); },
      grind: (t) => { if (!menu()) this.ui.trickLive({ title: `${this.player.slideR?.label || 'Box'} Slide`, pts: 130 + t * 320 }); },
      trick: (t) => {
        const r = live(); if (!r) return; if (t.real) { r.tricks++; st.maxSpin = Math.max(st.maxSpin, t.deg || 0); r.flips += t.flips || 0; if (t.slide) r.slides++; if (t.grabs?.length) st.grabs++; }
        if (t.real && t.pts > r.bestTrick) { r.bestTrick = t.pts; r.bestName = t.title; } if (t.real && t.pts > st.bestTrick) { st.bestTrick = t.pts; st.bestTrickName = t.title; } if (t.real) profile.top('trick', t.pts, t.title);
        st.maxCombo = Math.max(st.maxCombo, t.mult); this.audio.trick(Math.min(8, t.chain.n)); this.ui.trickDone(t); if (t.pts >= 1000) { this.ui.big(t.title, t.pts); this.punch = 1; } if (t.real) this.missions((m) => m.trick?.(t));
      },
      bank: (b) => { const r = live(); if (!r) return; r.score += b.total; if (b.n > r.bestCombo) r.bestCombo = b.n; r.bestComboPts = Math.max(r.bestComboPts, b.total); if (b.n > st.bestCombo) st.bestCombo = b.n; if (b.total > st.bestComboPts) st.bestComboPts = b.total; if (b.n > 1) profile.top('combo', b.n, b.list.slice(-6).join(' → ')); this.ui.bank(b); if (b.n > 1) this.audio.bank?.(b.n); this.missions((m) => m.combo && b.n >= m.combo); },
      nearMiss: () => { const r = live(); if (!r) return; r.score += 50; this.ui.pop('Tuż obok drzewa', '+50'); },
      unsteady: () => { if (!menu()) this.ui.pop('Złap równowagę', 'Nie skręcaj ostro', 'warn'); },
      crash: (why, sp, lost) => { this.spray.burst(this.player.pos, 100, 5, 0.75, this.player.g); if (menu()) return; this.audio.crash(); if (profile.d.settings.shake) this.shake = 1; this.view.hurt = 0.5; if (this.run) this.run.crashes++; this.ui.trickLive(null); this.ui.lost(why, lost); },
      recover: (moved) => { for (const t of this.tracks) t.lift(); if (moved) { this.camSnap = true; this.ui.pop('Powrót na trasę', 'narciarz utknął i nie mógł wstać'); } },
    };
  }
  /** Wyzwania trikowe zalicza dowolny przejazd. */
  missions(test) { for (const m of MISSIONS) if (!profile.d.missions.includes(m.id) && test(m)) { const r = profile.completeMission(m); this.audio.buy(); this.ui.missionDone(m); if (r) this.ui.levelToasts(r); } }

  // ---------------------------------------------------------------- PĘTLA
  update(raw) {
    const dt = Math.min(raw, 0.05); this.perf(raw); if (!this.trail || this.loadingTrail || this.state === 'loading') return; this.time += dt;
    const P = this.player, inp = this.input.read(raw), cam = this.camera; let g = dt;
    if (this.state !== 'paused') {
      if (this.state === 'menu') { if (this.menuView === 'shop') { P.present(dt); } else { g = dt * this.ts; this.ts = damp(this.ts, this.demo.step(g), 7, dt); P.update(g, this.demo.input()); } this.crowd.update(g, 0, -P.pos.z, cam.position, this.spray, false); }
      else { this.ts = damp(this.ts, this.slowmo(dt) ? 0.4 : 1, 9, dt); if (this.ts > 0.985) this.ts = 1; g = dt * this.ts; this.ride(g, inp); }
      if (this.env.dynamic && this.state === 'ride') { const w = this.env.autoWeather(dt); if (w) this.ui.toast('Zmiana pogody', w); }
      this.world.update(g, P.pos, this.spray, this.state === 'menu' ? undefined : cam.position); this.effects(g); if (this.field) { _a.subVectors(cam.position, P.pos).setY(0); const l = _a.length() || 1; this.field.update(P.pos.x, P.pos.z, _a.x / l * Math.min(1, l / 5), _a.z / l * Math.min(1, l / 5)); } this.env.update(g, P.pos, cam); this.spray.u.uUp.value.set(P.g?.nx || 0, P.g?.ny || 1, P.g?.nz || 0); this.spray.update(g, this.env, this.view.px); this.snow.update(g, this.env, cam, this.view.px); Track.light(this.env); this.skier.setLight(this.env.light); this.crowd.setLight(this.env.light); this.lights(); if (this.world.mist) this.world.mist.userData.mat.color.copy(this.scene.fog.color).lerp(_w.setScalar(this.env.light), 0.4);
    }
    this.input.look = inp.cam;
    this.moveCamera(this.state === 'paused' ? 0 : dt); this.view.hurt = damp(this.view.hurt, 0, 5, dt); this.view.exposure = lerp(1.1, 1.5, this.env.night);
    const riding = this.state === 'ride' || this.state === 'finish'; this.audio.update(raw, { riding: riding && !P.crashed, air: P.air, g: P.g, speed: this.state === 'paused' || this.state === 'menu' ? 0 : P.speed, edge: Math.abs(P.edge), slip: Math.min(1, Math.abs(P.slip)), brake: P.brakeK * sat(P.speed / 5), wind: this.env.w.wind, night: this.env.night, crowd: this.state === 'menu' || this.state === 'paused' ? 0 : smooth(170, 20, this.world.open ? Math.hypot(P.pos.x - this.world.lift.boardAt.x, P.pos.z - this.world.lift.boardAt.z) + 30 : Math.abs(-P.pos.z - this.trail.len)), accel: this.feel.a, turn: this.feel.l, pass: this.feel.pass }); this.feel.pass = null;
    { const R = P.rider, H = NET.hit.value; if (R.netIn > 0.01) { const w = H.w; H.copy(R.net); H.w = lerp(w, R.netIn + 0.08, 0.6); } else H.w = damp(H.w, 0, 9, dt); } { const on = !!profile.d.settings.physView && (this.state === 'ride' || this.state === 'countdown' || this.state === 'paused' && !this.run?.over); if (on !== this.physics.on) this.physics.set(on, P); if (this.state !== 'paused') this.physics.update(P, dt); } this.field?.cull(cam); this.shadeSkier(); this.shadeWorld(); this.view.render(dt);
  }

  /** Zwolnione tempo: duże triki w locie, najwyżej sekunda na skok, nigdy w wyścigu i slalomie. */
  slowmo(dt) {
    const P = this.player, r = this.run; if (!r || !P.air) { if (r) r.slowT = 0; return false; } if (!profile.d.settings.slowmo || r.mode === 'race' || r.mode === 'slalom' || P.pos.y - P.g.h < 1.2 || r.slowT > 1.0) return false;
    if (P.airT > 0.35 && P.describe(true).pts >= 780) { r.slowT += dt; return true; } return false;
  }
  ride(dt, inp) {
    const r = this.run, P = this.player, c = this.world.course, m = r.mode; if (r.onLift) return this.liftRide(dt, inp);
    if (this.state === 'countdown') {
      this.count -= dt; if (!FREE(m)) { const n = Math.ceil(this.count - 0.8); if (n !== this.lastBeep && n >= 0 && n <= 3) { this.lastBeep = n; this.ui.count(n ? String(n) : 'START!'); this.audio.beep(!n); if (!n) this.count = 0; } }
      if (this.count <= 0) { this.state = 'ride'; this.input.enabled = true; if (FREE(m)) this.ui.count(''); }
    }
    const go = (this.state !== 'countdown' || FREE(m)) && !this.drop; P.update(dt, go ? inp : { hold: 1, rx: inp.rx, ry: inp.ry, crouch: inp.crouch });
    this.skier.view.dist = this.camera.position.distanceTo(P.pos) * (this.camera.fov / 60); this.skier.view.lo = this.quality === 'low';
    const T = this.world.track; T?.follow(P.pos.x, P.pos.z); this.crowd.focus = P.pos; this.crowd.update(dt, this.state === 'countdown' ? -1 : r.t + (r.over ? r.endT : 0), this.dist, this.camera.position, this.spray, go); this.bump();
    const d = this.dist; if (this.state === 'countdown') { this.ui.hud(this); return; }
    if (!r.over) {
      r.t += dt; r.dist += P.speed * dt; if (!P.air) r.top = Math.max(r.top, P.kmh); else r.top = Math.max(r.top, Math.min(P.kmh, r.top + dt * 20));
      const got = this.world.crystals.collect(P.pos); for (let i = 0; i < got.length; i++) { this.audio.crystal(r.crystals++); r.score += 25; } if (got.length) this.ui.crystal(r.crystals);
      if (m === 'race') { this.recordGhost(dt); r.pos = this.crowd.position(d); while (r.split < r.cps.length && d >= r.cps[r.split]) { if (T) this.checkpoint(r, T); r.splits.push(r.t); const old = profile.d.splits[this.cfg.trail]?.[r.split]; this.ui.split(r.split + 1, r.t, old != null ? r.t - old : null); this.audio.gate(true); r.split++; } }
      if (m === 'slalom') this.slalom(r, d); if (T) this.onTrack(dt, r, P, T);
      const oob = Math.abs(P.g.o) > (this.trail.resort ? 230 : 420) || (this.trail.open && Math.sign(P.g.o) === this.trail.open && P.pos.y < c.y(d) - 85) || d < -90 || d > c.len + (this.trail.resort ? 235 : 215); if (oob && !P.crashed && !this.world.open) { P.recover(); P.spawn(clamp(d, 2, c.len + 60), 0); this.camSnap = true; this.ui.pop('Poza terenem ośrodka', 'Powrót na trasę', 'bad'); }
      if (m === 'park') { let z = 0; PARK_ZONES.forEach((q, i) => { if (d > q.d - 55) z = i; }); if (z !== r.zone) { r.zone = z; this.ui.zone(PARK_ZONES[z]); } }
      if (this.roaming) this.roam(dt); if (FREE(m)) this.liftCheck(dt, d, c);
      else if (d >= (T ? T.len : c.len) && !P.crashed) { if (T && Math.abs(T.o) > T.half(d) + T.slack) { r.pen += 5; this.ui.pop('Meta z boku', '+5 s', 'bad'); } this.end(true); } else if (m === 'trick' && r.t >= TRICK_TIME) { r.t = TRICK_TIME; this.end(false); }
    } else { r.endT += dt; if (r.endT > (r.crossed ? 2.6 : 1.6) && this.state === 'finish' && !r.shown) this.finish(false); if (r.shown) P.cheer = r.medal > 0 ? 1 : 0; }
    r.lastD = d; this.ui.hud(this);
  }
  slalom(r, d) {
    const G = this.world.gates, P = this.player; let g;
    while ((g = G.list[r.gate]) && d >= g.d) { const k = sat((g.d - r.lastD) / Math.max(0.01, d - r.lastD)), x = P.pos.x - P.vel.x * 0.016 * (1 - k), o = this.world.track ? Math.abs(this.world.track.o - g.o) : Math.abs(x - g.x); if (o < g.half + 0.35) { r.hit++; this.audio.gate(true); this.ui.gate(r.hit, r.missed, true); } else { r.missed++; r.pen += 2; r.clean = false; this.audio.gate(false); this.ui.gate(r.hit, r.missed, false); } r.gate++; G.next = r.gate; }
    for (const i of [r.gate - 1, r.gate]) if (i >= 0 && G.list[i]) for (const e of [0, 1]) { const p = G.pos[i * 2 + e]; if (Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 0.62 && P.pos.y < p.y + 1.8 && Math.abs(G.bend[i * 2 + e]) < 0.2) { G.hit(i * 2 + e, P.speed); this.audio.pole(); this.spray.burst(p, 6, 2, 0.3); } }
  }
  recordGhost(dt) { const r = this.run, P = this.player; r.recT -= dt; if (r.recT <= 0) { r.recT += 0.1; const f = (v) => Math.round(v * 100) / 100; const R = this.world.open ? this.world.relief : null; r.rec.push(f(P.pos.x + (R ? R.ox : 0)), f(P.pos.y), f(P.pos.z + (R ? R.oz : 0)), f(P.yaw)); } }
  /** Punkt kontrolny toru: trzeba przejechać w bramie albo tuż obok niej, inaczej rośnie kara. */
  checkpoint(r, T) { const d = r.cps[r.split]; if (Math.abs(T.o) < T.half(d) + T.slack) return; r.pen += 5; r.missed++; r.clean = false; this.ui.pop(`Ominięty punkt ${r.split + 1}`, '+5 s', 'bad'); }
  /** Zasady toru w otwartym terenie: po upadku albo zbłądzeniu narciarz wraca na trasę w tym samym miejscu, nigdy na początek. */
  onTrack(dt, r, P, T) {
    if (r.lifting) return; const o = Math.abs(T.o), h = T.half(T.d); if (P.crashed || P.rider.rise) r.fell = true; else if (r.fell) { r.fell = false; if (o > h + 5) return this.backOn(r, P, T, 'Powrót na trasę'); }
    r.stopT = P.speed < 1.2 && !P.air && r.t > 4 ? r.stopT + dt : 0; if (r.stopT > 4) { r.stopT = 0; if (o > h) return this.backOn(r, P, T, 'Powrót na trasę'); } if (o > 240 && !P.air && !P.crashed) this.backOn(r, P, T, 'Za daleko od trasy');
  }
  backOn(r, P, T, why) { r.lifting = true; this.ui.fade(() => { if (this.run !== r) return; const d = clamp(T.d, 2, T.len - 5), p = T.at(d); P.place(p.x, p.z, p.yaw, 3); P.safeT = 1.5; T.follow(p.x, p.z); for (const t of this.tracks) t.lift(); this.camSnap = true; this.input.clear(); r.lifting = false; this.ui.pop(why, 'Jedź dalej'); }); }
  /** Zderzenia z innymi narciarzami. */
  bump() {
    const P = this.player; if (P.crashed || P.safeT > 0 || this.state === 'countdown') return;
    for (const n of [...this.crowd.list, ...this.crowd.rivals]) { const dx = P.pos.x - n.x, dz = P.pos.z - n.z, q = Math.hypot(dx, dz); if (q > 0.85 || Math.abs(P.pos.y - n.y) > 1.3) continue; const rel = P.speed - n.sp; const ux = dx / (q || 1), uz = dz / (q || 1), rival = this.crowd.rivals.includes(n); P.shove(rival ? 0.985 : 0.85, ux * 1.6, uz * 0.6); P.safeT = 0.25; if (rival) continue; n.fall = 2.2; if (Math.abs(rel) > 6) P.crash('Zderzenie z narciarzem!'); }
  }
  /** Wsiadanie: wjazd w krąg przy stacji albo dłuższy postój w dolinie. */
  liftCheck(dt, d, c) {
    const r = this.run, P = this.player, L = this.world.lift, b = L.boardAt, near = Math.hypot(P.pos.x - b.x, P.pos.z - b.z - 2) < 4.6; if (P.air || P.crashed || r.lifting) { r.stopT = 0; return; }
    if (near && P.speed < 16) return this.board(false); if (this.world.open) return; r.stopT = d > c.len + 20 && P.speed < 1.5 ? r.stopT + dt : 0; if (r.stopT > 5 || (!this.trail.resort && d > c.len + 135)) { r.stopT = 0; this.board(true); }
  }
  board(fade) {
    const r = this.run, P = this.player; P.bank(); r.lifting = true; const go = () => { const L = this.world.lift, i = L.board(); P.park('seat'); r.onLift = { i, t: fade ? 9 : 0, x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw }; r.lifts++; for (const t of this.tracks) t.lift(); if (fade) this.camSnap = true; this.ui.lift(true); };
    if (fade) this.ui.fade(go); else go();
  }
  leaveLift() { const L = this.world.lift; if (L) { L.hide = -1; L.boost = 0; L.held = false; } if (this.player) this.player.seat = false; if (this.run) this.run.onLift = null; this.ui.lift?.(false); }
  liftRide(dt, inp) {
    const r = this.run, P = this.player, L = this.world.lift, o = r.onLift; o.t += dt; L.boost = damp(L.boost, o.leaving ? 0 : 16, 0.8, dt); L.held = true; L.update(dt, this.player.pos); const s = L.chair(o.i, _a, _b), k = smooth(0, 0.9, o.t), yaw = Math.atan2(-_b.x, -_b.z);
    P.pos.set(lerp(o.x, _a.x, k), lerp(o.y, _a.y, k) + Math.sin(k * Math.PI) * 0.2, lerp(o.z, _a.z, k)); P.yaw = o.yaw + wrapPi(yaw - o.yaw) * k; P.up.set(Math.sin(this.time * 0.9) * 0.02, 1, Math.sin(this.time * 1.3) * 0.025).normalize(); P.speed = 0; P.present(dt); this.crowd.update(dt, r.t, -P.pos.z, this.camera.position, this.spray, true); this.ui.hud(this);
    if (!o.leaving && (inp.jumpPressed || (s > L.up - 7 && s < L.total - 60))) { o.leaving = true; this.ui.fade(() => { if (this.run !== r) return; this.leaveLift(); this.topOfLift(); }); }
  }
  topOfLift() {
    const r = this.run, P = this.player, L = this.world.lift, c = this.world.course; if (this.world.open) return this.topOpen(r, P); if (this.trail.resort) { const e = L.exitAt; P.place(e.x - 5, e.z, Math.atan2(-(c.x(34) - e.x + 5), 34 + e.z), 5); } else P.spawn(1, 0);
    r.laps++; profile.d.stats.runs++; r.zone = 0; for (const t of this.tracks) t.clear(); this.world.crystals.reset(); this.camSnap = true; r.lifting = false; this.input.clear(); this.ui.toast('Szczyt', `Zjazd nr ${r.laps + 1}`);
  }
  /** Otwarty świat: górna stacja, kurs w dół stoku albo wzdłuż najbliższej trasy. */
  topOpen(r, P) { const W = this.world, l = W.lift.l || {}, s = startSpots().find((q) => q.kind === 'lift' && q.id === l.id); r.laps++; profile.d.stats.runs++; if (!s) { r.lifting = false; return; } W.moveTo(s, undefined, true).then(() => { if (this.run !== r) return; P.place(s.x, s.z, s.yaw, 3); for (const t of this.tracks) t.clear(); this.camSnap = true; this.input.clear(); r.lifting = false; this.ui.toast('Szczyt', `${s.name.replace('Wyciąg ', '')}, ${s.alt} m`); }); }
  /** Zasady otwartego świata: granica masywu i punkt kontrolny na wypadek awarii symulacji. */
  roam(dt) {
    const r = this.run, P = this.player, W = this.world; if (!W.relief.inside(P.pos.x, P.pos.z) && !r.lifting) { r.lifting = true; P.bank(); this.ui.pop('Koniec masywu', 'Powrót na ostatni punkt', 'bad'); this.ui.fade(() => { if (this.run !== r) return; P.spawn(0, 0); this.camSnap = true; r.lifting = false; }); return; }
    this.discover(dt, r, P, W); if ((r.homeT = (r.homeT || 0) + dt) > 4 && !P.air && !P.crashed && P.g.ny > 0.85 && W.relief.inside(P.pos.x, P.pos.z, 60)) { r.homeT = 0; W.home = { x: P.pos.x, z: P.pos.z, yaw: P.yaw }; }
  }
  /** Odkrycia: szczyt, strefa freeride, żleb, snowpark albo sekretna trasa zalicza się, gdy gracz naprawdę tam dojedzie. */
  discover(dt, r, P, W) {
    if ((r.seeT = (r.seeT || 0) - dt) > 0) return; r.seeT = 0.3; if (r.dist - (r.seenD || 0) < 60 || P.crashed) return; const R = W.relief, x = P.pos.x, z = P.pos.z, q = R.near(x, z), c = q.ch && q.ce < 1 ? q.ch : null, w = c?.kind === 'chute' ? c : q.way && q.t < 0 && q.way.kind === 'park' ? q.way : null, p = R.peaks.find((k) => Math.hypot(k.x - x, k.z - z) < 28);
    this.secrets(r, x, z, R, c?.kind === 'secret' ? c : null, q.cs); const Z = R.zoneAt(x, z);
    for (const [kind, id, name, what, n] of [w && [w.kind, w.id, w.name, w.kind === 'park' ? 'Snowpark' : 'Ukryty żleb', w.kind === 'park' ? 60 : 150], p && ['peak', p.name, p.name, 'Szczyt', 120], Z && ['zone', Z.id, Z.name, 'Strefa freeride', 80]].filter(Boolean)) if (this.find(`${kind}:${id}`, n)) this.ui.toast(`Odkryto: ${name}`, `${what}, +${n} monet`);
  }
  /** Zapisuje odkrycie z nagrodą; zwraca false, gdy miejsce było już znane. */
  find(key, coins, xp = 0) { const F = profile.d.found; if (F.includes(key)) return false; F.push(key); profile.d.coins += coins; const up = xp ? profile.addXp(xp) : null; this.seen(profile.checkAchievements(), up); profile.save(); this.audio.gate(true); return true; }
  seen(ach, up) { for (const a of ach) this.ui.toast(`Osiągnięcie: ${a.name}`, `+${a.coins} monet`); if (up) this.ui.levelToasts(up); }
  /** Sekretne trasy: najpierw trop w okolicy, potem odkrycie po wjechaniu na trasę, a na końcu skrzynia za cały przejazd. */
  secrets(r, x, z, R, w, s) {
    const D = profile.d; let near = null; for (const k of R.ways) if (k.kind === 'secret') { const d = Math.hypot(k.X[1] - x, k.Z[1] - z); if (d > 900 * (1 + (this.player.perk?.clue || 0))) continue; const known = D.found.includes(`secret:${k.id}`); if (!known && !D.clues.includes(k.id)) { D.clues.push(k.id); profile.save(); this.audio.beep(false); this.ui.toast('Masz trop', 'W pobliżu jest ukryta trasa. Szukaj dymu ogniska'); } if (!known && (!near || d < near.d)) near = { d }; }
    r.near = near && near.d < 620 ? Math.round(near.d / 10) * 10 : 0; const c = r.sec; if (!w) { if (c && (c.out = (c.out || 0) + 1) > 14) r.sec = null; return; } if (!c || c.w !== w) { r.sec = { w, a: s, t: r.t, falls: r.crashes }; return; } c.out = 0;
    const S = w.def; if (s - c.a > 45 && this.find(`secret:${S.id}`, S.coins, S.coins)) { this.audio.fanfare?.(1); this.ui.found(S); } if (c.a > 110 || c.done || s < w.len - 24) return; c.done = true; const t = r.t - c.t, old = D.secrets[S.id], first = !old; D.secrets[S.id] = { t: first ? t : Math.min(t, old.t), n: (old?.n || 0) + 1 }; const q = this.world.openChest(w); if (q) this.spray.burst(_t.set(q.x, q.y + 0.8, q.z), 30, 4, 0.4);
    const prize = first ? S.coins : 40; D.coins += prize; r.score += 250; this.seen(profile.checkAchievements(), profile.addXp(first ? S.coins * 0.8 : 30)); profile.save(); this.audio.fanfare?.(first ? 3 : 2); this.ui.toast(first ? `Skrzynia: ${S.name}` : S.name, `${fmtTime(t)}${!first && t < old.t ? ', nowy rekord' : ''}, +${prize} monet`);
  }
  /** Trening: powrót na początek ostatniej strefy bez kończenia sesji. */
  rewind() { const r = this.run; if (!r || r.mode !== 'park' || r.onLift || r.lifting || this.state !== 'ride') return; r.lifting = true; this.player.bank(); this.ui.fade(() => { if (this.run !== r) return; this.player.spawn(PARK_ZONES[r.zone].d - 50, 0); for (const t of this.tracks) t.clear(); this.input.clear(); this.camSnap = true; r.lifting = false; }); }

  end(crossed) { const r = this.run; if (!this.player.crashed) this.player.bank(); r.over = true; r.crossed = crossed; this.state = 'finish'; this.player.finished = true; this.input.enabled = false; if (r.mode === 'race') r.pos = 1 + this.crowd.rivals.filter((p) => p.finish < r.t + r.pen).length; this.audio.beep(true); this.ui.count(crossed ? 'META!' : 'KONIEC CZASU'); this.ui.trickLive(''); if (crossed) for (let i = 0; i < 3; i++) setTimeout(() => this.world.group && this.spray.burst(_t.set(this.player.pos.x + (i - 1) * 5, this.player.pos.y + 1, this.player.pos.z - 6), 40, 5, 0.6), i * 180); }

  commitStats(done) { const s = profile.d.stats, r = this.run; if (!r || r.saved) return; r.saved = true; s.km += r.dist / 1000; s.topSpeed = Math.max(s.topSpeed, Math.floor(r.top)); s.tricks += r.tricks; s.flips += r.flips; s.crystals += r.crystals; s.crashes += r.crashes; s.points += r.score; s.airTime += r.airSum; s.gates += r.hit; s.slides += r.slides; s.lifts += r.lifts; s.bestScore = Math.max(s.bestScore, r.score); profile.top('score', r.score, `${MODES[r.mode].name}, ${this.trail.name}`); if (done) s.runs++; }

  finish(quit) {
    const r = this.run, { mode, trail: tid, event } = this.cfg, s = profile.d.stats; r.shown = true; const val = mode === 'race' || mode === 'slalom' ? r.t + r.pen : r.score, medal = FREE(mode) ? 0 : medalOf(mode, this.trail, val, r.target); r.medal = medal;
    this.commitStats(!quit); const rec = profile.submit(mode, tid, val), isRec = rec.first || rec.better;
    if (mode === 'race' && isRec) { profile.d.ghosts[tid] = r.rec; profile.d.splits[tid] = r.splits; }
    if (medal) s.medals++; if (medal === 3) s.golds++; if (mode === 'slalom' && r.missed === 0) s.cleanSlaloms++; if (mode === 'race' && r.pos === 1 && !r.solo) s.wins++;
    const rows = [], add = (n, c, x) => { if (c || x) rows.push([n, Math.round(c), Math.round(x)]); }; add(`Kryształy × ${r.crystals}`, r.crystals * 4, r.crystals * 2); add('Dystans', r.dist / 35, r.dist / 22); add('Punkty za triki', Math.min(900, r.score / 45), Math.min(1400, r.score / 28)); if (medal) add(['', 'Brązowy medal', 'Srebrny medal', 'Złoty medal'][medal], [0, 60, 120, 220][medal], [0, 60, 120, 200][medal]); if (isRec && !FREE(mode)) add('Nowy rekord', 60, 50); if (mode === 'race' && r.pos === 1 && !r.solo) add('Zwycięstwo', 100, 60);
    let newStars = 0; if (event) { const old = profile.d.career[event.id] || 0; newStars = Math.max(0, medal - old); if (newStars) { profile.d.career[event.id] = medal; add(`Kariera: +${newStars} ★`, newStars * 150, newStars * 90); } }
    { const K = profile.perks, c = rows.reduce((a, x) => a + x[1], 0) * K.coin, x = rows.reduce((a, q) => a + q[2], 0) * K.xp; if (c >= 1 || x >= 1) add('Premia z wyposażenia', c, x); }
    const coins = rows.reduce((a, x) => a + x[1], 0), xp = rows.reduce((a, x) => a + x[2], 0), before = { level: profile.level, k: profile.levelProgress.k }; profile.d.coins += coins; const up = profile.addXp(xp), ach = profile.checkAchievements(); profile.save();
    this.state = 'results'; this.input.enabled = false; if (medal) this.audio.fanfare(medal); this.ui.results({ mode, val, medal, rec, isRec, run: r, rows, coins, xp, before, up, ach, event, newStars, targets: FREE(mode) ? null : medalTargets(mode, this.trail, r.target), trail: this.trail, quit });
  }

  // ---------------------------------------------------------------- EFEKTY I KAMERA
  effects(dt) {
    const P = this.player, sp = P.speed, q = this.skier; q.root.updateMatrixWorld(true);
    // ślady i śnieg spod nart wynikają z rzeczywistego docisku, krawędzi i poślizgu każdej narty osobno
    const fine = !P.seat && !P.still && !P.crashed, bones = [q.bones[BONE.skiL], q.bones[BONE.skiR]], h = sp > 1 ? Math.atan2(-P.vel.x, -P.vel.z) : P.yaw, low = this.quality === 'low' ? 0.4 : 1; _a.set(Math.cos(h), 0, -Math.sin(h));
    bones.forEach((b, i) => {
      const T = this.tracks[i], S = P.rider.ski[i], w = sat(S.load / 350); b.getWorldPosition(_b); if (!fine || w < 0.05 || S.box) this.prt[i] = null; if (!fine || sp < 0.4 || w < 0.05 || S.box) { T.lift(); return; }
      this.press(i, b, S, w); _c.set(0, 0, -1).applyQuaternion(b.quaternion); const across = Math.abs(_c.x * _a.x + _c.z * _a.z), y = this.world.height(_b.x, _b.z); T.add(_b.x, y, _b.z, _a.x, (this.world.height(_b.x + _a.x * 0.3, _b.z + _a.z * 0.3) - y) / 0.3, _a.z, 0.085 + across * 0.85 + Math.abs(S.edge) * 0.03, 0.95); if (this.field) T.own(); if (sp < 3) return;
      const slip = Math.abs(S.vLat), amt = (slip * 0.13 + Math.abs(S.edge) * 0.75 * sat((sp - 4) / 14) + across * 1.1) * Math.min(1.8, S.load / 600) * sat((sp - 3) / 8), n = amt * 190 * dt * low, side = slip > 0.6 ? Math.sign(S.vLat) : S.edge > 0 ? 1 : -1; let k = Math.min(24, Math.floor(n) + (Math.random() < n % 1 ? 1 : 0));
      while (k-- > 0) { _b.set((Math.random() - 0.5) * 0.12, 0.02, (Math.random() - 0.35) * 1.4).applyMatrix4(b.matrixWorld); const f = 0.35 + Math.random() * 0.4, u = side * (1.2 + Math.random() * 3.4) * (0.5 + amt * 0.5); this.spray.chip(P.g, _b.x, _b.y, _b.z, P.vel.x * f + _a.x * u, P.vel.y * f + 0.8 + Math.random() * 3 * Math.min(1.4, amt), P.vel.z * f + _a.z * u, 0.2 + Math.random() * 0.45 * Math.min(1.5, amt), Math.min(1.5, amt)); }
      // narta płynąca w puchu rozgarnia go dziobem i ciągnie za sobą smugę
      const deep = Math.min(0.16, S.sink) * (P.g.pw || 0); let q = deep * sp * 60 * dt * low; for (q = Math.floor(q) + (Math.random() < q % 1 ? 1 : 0); q > 0; q--) { const e = Math.random() < 0.5 ? -1 : 1; _b.set(e * 0.06, 0.03, -0.75 + Math.random() * 1.3).applyMatrix4(b.matrixWorld); const f = 0.3 + Math.random() * 0.35; this.spray.emit(_b.x, _b.y, _b.z, P.vel.x * f + _a.x * e * (0.4 + Math.random() * 1.3), P.vel.y * f + 0.5 + Math.random() * 1.7, P.vel.z * f + _a.z * e, 0.16 + Math.random() * 0.36, 0.45 + Math.random() * 0.7, 0.22); }
    });
    if (fine && !P.air && sp > 3) { const wn = sp * 0.55 * dt * low * (1 - 0.8 * (P.g.ic || 0)); if (Math.random() < wn) { _b.set((Math.random() - 0.5) * 0.4, 0.05, 0.8).applyQuaternion(bones[0].quaternion).add(P.pos); this.spray.emit(_b.x, _b.y, _b.z, P.vel.x * 0.25 + (Math.random() - 0.5) * 2, 0.5 + Math.random(), P.vel.z * 0.25, 0.4, 0.8, 0.2); } }
    // wiatr niesie po stoku drobny śnieg
    { const w = this.env.w.wind; if (w > 0.25 && Math.random() < (w - 0.2) * 34 * dt * low) { const a = this.camYaw + (Math.random() - 0.5) * 1.5, l = 4 + Math.random() * 26, x = P.pos.x - Math.sin(a) * l, z = P.pos.z - Math.cos(a) * l; this.spray.emit(x, this.world.height(x, z) + 0.08, z, 3 + w * 9, 0.15, w * 2.4, 0.9 + Math.random() * 1.4, 1.3 + Math.random(), 0.13 * Math.min(1, w)); } }
    this.dents(P); if (this.field && this.field.c) { const D = (this.trkD ||= (x, z) => { const g = this.world.ground(x, z, (this.gT ||= {})); return (0.009 + 0.085 * (g.pw || 0)) * (1 - 0.7 * (g.ic || 0)); }); for (const t of this.tracks) t.imprint(this.field, D, false); for (const n of this.crowd.list) n.tr?.imprint(this.field, D, true); for (const n of this.crowd.rivals) n.tr?.imprint(this.field, D, true); } if (P.crashed && sp > 2 && Math.random() < dt * 60) this.spray.burst(P.pos, 3, 3, 0.6, P.g);
    this.rush(dt, P, low);
    const F = profile.d.settings.speedFx && this.state !== 'menu' && this.state !== 'results' ? 1 : 0; this.punch = damp(this.punch, 0, 2.4, dt); this.view.blur = damp(this.view.blur, F * (Math.pow(sat((sp - 11) / 27), 1.3) * 0.055 + this.punch * 0.05), 5, dt); this.view.streak = damp(this.view.streak, F * (sat((sp - 21) / 18) * 0.5), 6, dt);
  }
  /** Otoczenie reaguje na prędkość: drobiny lodu w powietrzu dają odniesienie dla oka, zawieja idzie za nartami, a mijane drzewa sypią śniegiem i świszczą. */
  rush(dt, P, low) {
    const F = this.feel, sp = P.speed, yaw = sp > 2 ? Math.atan2(-P.vel.x, -P.vel.z) : P.yaw, on = (this.state === 'ride' || this.state === 'finish') && !P.seat && !P.crashed && dt > 0; if (!on) { F.a = damp(F.a, 0, 4, dt); F.l = damp(F.l, 0, 4, dt); F.sp = sp; F.yaw = yaw; return; }
    F.a = damp(F.a, clamp((sp - F.sp) / dt, -12, 9), 3, dt); F.l = damp(F.l, P.air ? 0 : clamp((wrapPi(yaw - F.yaw) / dt) * sp, -16, 16), 4, dt); F.sp = sp; F.yaw = yaw; if (!profile.d.settings.speedFx) return; const s = Math.sin(yaw), c = Math.cos(yaw), k = sat((sp - 9) / 22);
    for (let n = k * sp * 2.3 * dt * low + Math.random(); n >= 1; n--) { const l = 14 + Math.random() * 26, v = (Math.random() - 0.5) * 15, x = P.pos.x - s * l + c * v, z = P.pos.z - c * l - s * v, h = Math.max(this.world.height(x, z), P.pos.y - (P.g.h < P.pos.y - 3 ? 3 : 1)) + 0.25 + Math.random() * 3.6; this.spray.emit(x, h, z, 0, -0.15, 0, 0.035 + Math.random() * 0.03, 1.1 + l / sp, 0.55 * k); }
    if (!P.air && sp > 12) for (let n = k * 42 * dt * low + Math.random(); n >= 1; n--) { const l = 0.6 + Math.random() * 1.6, v = (Math.random() - 0.5) * 1.7, x = P.pos.x + s * l + c * v, z = P.pos.z + c * l - s * v; this.spray.emit(x, this.world.height(x, z) + 0.06, z, P.vel.x * 0.42 + c * v * 1.6, P.vel.y * 0.42 + 0.5 + Math.random() * 1.1 * k, P.vel.z * 0.42 - s * v * 1.6, 0.3 + 0.5 * k, 0.55 + Math.random() * 0.7, 0.13 + 0.12 * k); }
    if (sp > 11) for (const o of this.world.near(P.pos.x, P.pos.z)) { const dx = o.x - P.pos.x, dz = o.z - P.pos.z, q = Math.hypot(dx, dz); if (q > o.r + 3.1 || o.top < P.pos.y || this.passed.get(o) > this.time) continue; this.passed.set(o, this.time + 3); F.pass = { pan: clamp((dx * c - dz * s) / 2, -1, 1), k: sat((sp - 8) / 20) * (1 - 0.5 * q / (o.r + 3.1)) }; if (!o.tree) continue; for (let i = 0; i < 16 * low; i++) { const a = Math.random() * 6.28, e = 0.5 + Math.random() * 0.9, y = P.pos.y + 1 + Math.random() * 3.5; this.spray.emit(o.x + Math.cos(a) * e, y, o.z + Math.sin(a) * e, P.vel.x * 0.12 + Math.cos(a), -0.4, P.vel.z * 0.12 + Math.sin(a), 0.3 + Math.random() * 0.3, 0.9 + Math.random() * 0.8, 0.4); } }
  }
  /** Duża mapa cieni (las, budynki) prawie się nie zmienia, więc odświeżamy ją co drugą klatkę; co klatkę, gdy blisko jadą inni albo obraz przeskoczył. */
  shadeWorld() {
    const S = this.renderer.shadowMap, p = this.player.pos, o = (this.shadeAt ||= new THREE.Vector3(1e9, 0, 0)); S.autoUpdate = false; this.shadeN = (this.shadeN || 0) ^ 1; let now = this.shadeN || o.distanceToSquared(p) > 9 || this.state === 'menu';
    if (!now) for (const n of this.crowd.list) if (Math.abs(n.z - p.z) < 45 && Math.abs(n.x - p.x) < 45) { now = true; break; } if (now) { S.needsUpdate = true; o.copy(p); }
  }
  /** Cień narciarza ze słońca albo z księżyca, słabszy, gdy chmury rozpraszają światło. */
  shadeSkier() { if (!this.shade) return; const s = this.env.sun; if (s.intensity < 0.05 || !this.skier.root.visible) { this.shade.off(); return; } _t.copy(this.player.pos); _t.y += 0.75; this.shade.update(this.skier.root, _t, 0.95); }
  /** Odcisk narty w śniegu: rowek jest tak głęboki, jak naprawdę zanurzyła się narta, a szeroki na tyle, na ile zamiata bokiem. */
  press(i, b, S, w) {
    if (!this.field) return; const M = b.matrixWorld, A = _t0.set(0, 0, 0.66).applyMatrix4(M), B = _t1.set(0, 0, -0.84).applyMatrix4(M), p = this.prt[i], g = S.g[3], ic = g.ic || 0, pw = g.pw || 0, ru = g.ru || 0, edge = Math.min(1, Math.abs(S.edge)), D = S.dip;
    const L = Math.hypot(B.x - A.x, B.z - A.z) || 1, rx = -(B.z - A.z) / L, rz = (B.x - A.x) / L, mv = p ? ((A.x + B.x - p[0] - p[2]) * rx + (A.z + B.z - p[1] - p[3]) * rz) / 2 : 0, n = Math.max(1, Math.min(14, Math.ceil(Math.abs(mv) / 0.05))), skid = sat(Math.abs(mv) / 0.09);
    const hard = (0.004 + 0.006 * ru) * (1 - 0.7 * ic) * (1 + skid), dA = Math.max(D[4], D[5], D[6] * 0.8) * (1 - 0.5 * ic) + hard, dB = Math.max(D[1], D[2]) * (1 - 0.5 * ic) + hard, d = (dA + dB) / 2, half = lerp(lerp(0.054, 0.036, edge * (1 - skid)), 0.07 + d * 0.3, pw) * (1 - 0.6 * ic * (1 - skid)), gh = lerp(d * 0.55 + skid * 0.016, d * 0.2 + skid * 0.03, pw) * (1 - 0.9 * ic), sh = S.edge < 0 ? 0.03 * edge : -0.03 * edge; // krawędź, na której stoi narta
    for (let k = 1; k <= n; k++) { const t = p ? k / n : 1, f = (j, v) => (p ? lerp(p[j], v, t) : v), ox = rx * sh, oz = rz * sh; this.field.add(f(0, A.x) + ox, f(1, A.z) + oz, f(2, B.x) + ox, f(3, B.z) + oz, half, dA, { d2: dB, g: gh * w, gw: 0.035 + d * 0.8 + skid * 0.05, side: Math.sign(mv) * skid * 0.85, pack: 1 - 0.7 * ic - 0.25 * pw, deb: Math.max(skid * 0.7, ic * edge * 0.8), soft: lerp(0.25, 0.75, Math.max(pw, skid * 0.6)) }); }
    (this.prt[i] ||= [0, 0, 0, 0]).splice(0, 4, A.x, A.z, B.x, B.z); D.fill(0);
  }
  /** Zagłębienia po ciele, które leży albo ślizga się po śniegu. */
  dents(P) {
    const L = P.rider.hit?.at; if (!this.field || !L) return; const on = P.crashed || P.rider.rise;
    L.forEach((m, k) => { const p = this.prb[k]; if (!on || !m.on) { this.prb[k] = null; return; } const g = P.g, d = m.d * lerp(1, 1.7, g.pw || 0) + 0.012, q = p && Math.hypot(m.x - p[0], m.z - p[1]) < 1.5 ? p : [m.x, m.z]; this.field.add(q[0], q[1], m.x, m.z, m.r + 0.02, d, { g: d * 0.45, gw: 0.05 + d * 0.7, pack: 0.6, deb: 0.7, soft: 0.95 }); this.prb[k] = [m.x, m.z]; });
  }
  lights() {
    const n = this.env.night, P = this.player;
    if (!this.pl.length) return; const L = this.world.lampPos; if (this.world.open) { let a = null, b = null, m = 6400, k = 6400; if (n > 0.02) for (const l of L) { const q = (l.x - P.pos.x) ** 2 + (l.z - P.pos.z) ** 2; if (q < m) { b = a; k = m; a = l; m = q; } else if (q < k) { b = l; k = q; } } [a, b].forEach((l, i) => { const p = this.pl[i]; p.intensity = l ? n * 60 : 0; if (l) p.position.set(l.x, l.y + 8.6, l.z); }); return; } let i = 0; const d = -P.pos.z + 12; while (i < L.length - 1 && -L[i].z < d) i++; [L[Math.max(0, i - 1)], L[i]].forEach((l, k) => { const p = this.pl[k]; p.intensity = n * 60; if (l) p.position.set(l.x, l.y + 8.6, l.z); });
  }
  cycleCamera() { const L = Object.keys(CAMERAS), S = profile.d.settings; S.camera = L[(L.indexOf(S.camera) + 1) % L.length]; profile.save(); this.orb.y = this.orb.p = 0; this.ui.toast('Kamera', CAMERAS[S.camera][0]); }
  /**
   * Punkt, za którym jedzie kamera. Oko, tak jak u prawdziwego narciarza, nie skacze po każdej nierówności: z terenu przed nartami i za nimi liczymy
   * wygładzoną linię stoku i zdejmujemy z położenia to, co wystaje ponad nią. Ruch po samym stoku, garbach i w locie zostaje bez opóźnienia.
   */
  anchor(dt, snap, hs) {
    const P = this.player, A = (this.anc ||= new THREE.Vector3()), T = this.cam, W = this.world.tiles || this.world.terrain; let want = 0; // sam teren, bez skoczni: najazd i próg mają być czuć if (snap) T.dh = 0;
    if (!P.crashed && !P.seat && P.airT < 0.06 && hs > 3) { const L = clamp(hs * 0.6, 3, 20), ux = (P.vel.x / hs) * L, uz = (P.vel.z / hs) * L, h0 = W.height(P.pos.x, P.pos.z); let S = 2 * h0, w = 2; for (let i = 1; i < 7; i++) { const q = 1 + Math.cos((Math.PI * i) / 7), u = i / 7; S += q * (W.height(P.pos.x + ux * u, P.pos.z + uz * u) + W.height(P.pos.x - ux * u, P.pos.z - uz * u)); w += 2 * q; } const r = P.pos.y - P.g.h; T.ride = snap || T.ride === undefined ? r : damp(T.ride, r, 2.5, dt); want = h0 - S / w + r - T.ride; /* razem z drobnym ruchem ciała nad śniegiem */ want *= 1 - smooth(0.5, 1.3, Math.abs(want)); } else T.ride = undefined;
    const m = (P.airT > 0.06 || P.crashed ? 0.9 : 2.5) * dt; T.dh = (T.dh || 0) + clamp(want - (T.dh || 0), -m, m); A.copy(P.pos); A.y -= T.dh; return A;
  }
  moveCamera(dt) {
    const c = this.camera, P = this.player, S = profile.d.settings, W = innerWidth, H = innerHeight, asp = W / H, wide = asp > 1.05; let fov = 60, snap = this.camSnap, vx = 0, vy = 0, demo = false; this.camSnap = false; const T = this.cam;
    if (this.state === 'menu') {
      if (this.menuView === 'shop') { const a = Math.PI + 1.95 + 0.45 + this.spin, [fy, fq, fc] = { skis: [0.3, 0.78, 1.35], jackets: [1.15, 0.72, 0.4], pants: [0.62, 0.72, 0.55], helmets: [1.6, 0.42, 0.2], goggles: [1.6, 0.36, 0.1], gloves: [1.02, 0.55, 0.35], boots: [0.22, 0.46, 0.55] }[this.gearView] || [0.93, 1, 0.37], q = (wide ? 3.7 : 5.6) * fq; fov = 40; vx = wide ? -0.2 : 0; vy = wide ? 0 : 0.165; _a.set(P.pos.x + Math.sin(a) * q, P.pos.y + fy + fc, P.pos.z + Math.cos(a) * q); _b.copy(P.pos); _b.y += fy; _a.y = Math.max(_a.y, this.world.height(_a.x, _a.z) + 0.6); if (snap) { this.camPos.copy(_a); this.camLook.copy(_b); } else { this.camPos.lerp(_a, 1 - Math.exp(-6 * dt)); this.camLook.lerp(_b, 1 - Math.exp(-6 * dt)); } }
      else { demo = true; this.demo.camera(dt); this.camPos.copy(this.demo.pos); this.camLook.copy(this.demo.look); fov = this.demo.fov; vx = wide ? -0.13 : 0; vy = wide ? 0.03 : 0.16; }
    } else if (this.state === 'results' || (this.run?.over && this.run.endT > 0.9)) {
      const a = P.yaw + Math.PI + 0.7 + this.time * 0.12; vx = this.state === 'results' && wide ? -0.2 : 0; vy = this.state === 'results' && !wide ? 0.2 : 0; _a.set(P.pos.x + Math.sin(a) * 6.5, P.pos.y + 2, P.pos.z + Math.cos(a) * 6.5); _a.y = Math.max(_a.y, this.world.height(_a.x, _a.z) + 0.9); _b.copy(P.pos); _b.y += 1; if (snap) { this.camPos.copy(_a); this.camLook.copy(_b); } this.camPos.lerp(_a, 1 - Math.exp(-2.2 * dt)); this.camLook.lerp(_b, 1 - Math.exp(-3 * dt)); fov = 52;
    } else {
      const sp = P.speed, seat = P.seat, hs = Math.hypot(P.vel.x, P.vel.z), A = this.anchor(dt, snap, hs), K = this.input.look, o = this.orb, M = CAMERAS[S.camera] || CAMERAS.chase, D = (k, v, r) => { T[k] = snap ? v : damp(T[k], v, r, dt); };
      // obrót kamery palcem, myszą (PPM) albo prawą gałką; sam wraca za narciarza
      if (K && (K.x || K.y || K.held)) { o.y -= K.x * 0.0052; o.p = clamp(o.p + K.y * 0.0035, -0.45, 0.75); o.t = 1.1; } else if ((o.t -= dt) < 0 && !seat) { o.y = damp(wrapPi(o.y), 0, 2.6, dt); o.p = damp(o.p, 0, 2.6, dt); } if (snap) o.y = o.p = 0;
      const head = seat ? P.yaw + 2.45 : hs > 3 && !P.crashed ? Math.atan2(-P.vel.x, -P.vel.z) : P.crashed ? this.camYaw : P.yaw; this.camYaw = snap ? head : this.camYaw + wrapPi(head - this.camYaw) * (1 - Math.exp(-(P.air ? 1.8 : seat ? 1.6 : 6.8) * dt));
      const sl = seat ? 0 : (this.world.open ? -this.world.pitch(P.pos.x, P.pos.z, this.camYaw) : -this.world.course.slope(-P.pos.z)) * 0.78; D('sl', sl, 2.5); D('air', P.air ? sat(P.airT * 1.6) : 0, P.air ? 5 : 2.2);
      const fx = S.speedFx && !seat ? 1 : 0, Fe = this.feel; D('d', ((seat ? 4.6 : M[1]) * S.camDist + T.air * 0.35) * (1 - fx * 0.13 * sat(sp / 34)) + sp * (fx ? 0.01 : 0.018) + fx * clamp(Fe.a * 0.1, -0.45, 0.75), 4.5); D('roll', fx * !P.crashed * clamp(Fe.l * 0.0052, -0.062, 0.062), 3.2); D('lead', fx * clamp(-Fe.l * 0.07, -0.95, 0.95), 3); D('h', (seat ? 1.9 : M[2]) * S.camHeight + T.air * 0.5, 4.5); D('fp', S.camera === 'fpp' && !P.crashed && !seat && P.getup <= 0 ? 1 : 0, 6); if (S.camera !== 'fpp' && T.fp < 0.02) T.fp = 0; if (S.camera === 'fpp' && T.fp > 0.985) T.fp = 1;
      const yaw = this.camYaw + o.y, pit = o.p, cp = Math.cos(pit); _c.set(-Math.sin(yaw) * cp, T.sl - Math.sin(pit), -Math.cos(yaw) * cp).normalize(); fov = 56 + (fx ? Math.pow(sat(sp / 36), 1.25) * 18 + clamp(Fe.a * 0.35, -1.5, 2.5) : sat(sp / 38) * 11) - this.punch * 5;
      const dist = T.d; _a.copy(A).addScaledVector(_c, -dist); _a.y += T.h; _b.copy(A).addScaledVector(_c, (seat ? 0 : 4.2 + sp * 0.07) * (1 - T.air * 0.85) * Math.cos(o.y)); _b.x += Math.cos(yaw) * T.lead; _b.z -= Math.sin(yaw) * T.lead; _b.y += lerp(1.2, 0.95, T.air);
      // teren między kamerą a narciarzem nie może go zasłonić
      let up = 0; for (const k of [1, 0.75, 0.5]) { const x = lerp(A.x, _a.x, k), z = lerp(A.z, _a.z, k), y = lerp(A.y + 1, _a.y, k), g = this.world.height(x, z) + lerp(0.5, 1.0, k); if (g > y) up = Math.max(up, (g - y) / k); } _a.y += up;
      for (const q of this.world.near(_a.x, _a.z)) if (!q.tree && (q.r > 1.4 || q.tall) && _a.y < q.top + 0.6) { const l = Math.hypot(q.x - _a.x, q.z - _a.z), m = q.r + 0.6; if (l >= m) continue; if (!q.tall || q.top - _a.y < 2) _a.y = q.top + 0.6; else { _a.x = q.x + (_a.x - q.x) * m / (l || 1); _a.z = q.z + (_a.z - q.z) * m / (l || 1); } }
      if (snap || !this.camOff) { this.camOff = _a.clone().sub(A); this.camLO = _b.clone().sub(A); } else { const k = 1 - Math.exp(-9 * dt); this.camOff.lerp(_t.subVectors(_a, A), k); this.camLO.lerp(_t.subVectors(_b, A), k); }
      // bezwładność w pionie: przy wybiciu narciarz wyskakuje w kadrze, a przy lądowaniu kamera siada za nim, zamiast stanąć w miejscu
      const vy = dt > 0 && T.py !== undefined ? clamp((A.y - T.py) / dt, -60, 60) : P.vel.y; if (dt > 0) { T.py = A.y; if (snap || seat || P.crashed) { T.vy = vy; T.sag = snap ? 0 : (T.sag || 0) * Math.exp(-6 * dt); } else { T.vy = damp(T.vy, vy, 10, dt); T.sag = clamp((T.sag + (T.vy - vy) * dt) * Math.exp(-6 * dt), -0.4, 0.4); } }
      this.camPos.addVectors(A, this.camOff); this.camLook.addVectors(A, this.camLO); if (T.sag) { this.camPos.y += T.sag; this.camLook.y += T.sag * 0.8; } const g2 = this.world.height(this.camPos.x, this.camPos.z), need = Math.max(0, g2 + 0.65 - this.camPos.y); T.lift = snap ? need : damp(T.lift || 0, need, need > (T.lift || 0) ? 18 : 4, dt); this.camPos.y = Math.max(this.camPos.y + T.lift, g2 + 0.4);
      if (T.fp > 0) { const f = smooth(0, 1, T.fp); this.skier.bones[BONE.head].getWorldPosition(_a); _a.sub(A); const H = (this.camHd ||= _a.clone()); if (snap || T.fp < 0.02) H.copy(_a); else H.lerp(_a, 1 - Math.exp(-9 * dt)); _a.addVectors(A, H).addScaledVector(P.up, 0.12).addScaledVector(_c, 0.16); _b.copy(_a).addScaledVector(_c, 10); _b.y -= 0.6; this.camPos.lerp(_a, f); this.camLook.lerp(_b, f); fov += 12 * f; }
    }
    if (asp < 1 && !demo) fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1.45, 1 / Math.pow(asp, 0.55))) * 180) / Math.PI; else if (demo && asp < 1) fov *= 1.12;
    const V = this.vo, kv = snap ? 1 : 1 - Math.exp(-5 * dt); V.x += (vx - V.x) * kv; V.y += (vy - V.y) * kv; if (Math.abs(V.x) + Math.abs(V.y) > 0.002) c.setViewOffset(W, H, V.x * W, V.y * H, W, H); else if (c.view?.enabled) c.clearViewOffset();
    c.fov = snap || demo ? fov : damp(c.fov, fov, 4, dt); c.updateProjectionMatrix();
    c.position.copy(this.camPos); this.shake = damp(this.shake, 0, 4.5, dt); const k = this.shake * 0.13, t = this.time * 21; /* tylko uderzenia: cały kadr przesuwa się razem, bez obracania */ if (k > 0.0005) { const x = Math.sin(t * 1.1) * k, y = Math.sin(t * 1.5 + 2) * k; c.position.x += x; c.position.y += y; this.camLook.x += x; this.camLook.y += y; } c.up.set(0, 1, 0); c.lookAt(this.camLook); if (T.roll && this.state !== 'menu' && this.state !== 'results') c.rotateZ(T.roll); if (this.drop) this.swoop(dt, c);
    this.skier.bones[BONE.head].scale.setScalar(T.fp > 0.6 && (this.state === 'ride' || this.state === 'countdown') ? 0.001 : 1); c.updateMatrixWorld();
  }
  /** Dolot z mapy: widok z góry, północ u góry ekranu jak na mapie, płynnie przechodzi w kamerę za narciarzem. */
  swoop(dt, c) {
    const q = this.drop, P = this.player.pos; q.t += dt / 2.5; if (q.t >= 1 || this.state === 'menu' || this.state === 'results') { this.drop = null; return; } const k = smooth(0, 1, q.t), h = 950 * Math.exp(-k * 7) * (1 - k), m = smooth(0.12, 0.95, k);
    _t0.copy(c.position); c.position.set(lerp(P.x, _t0.x, m), Math.max(_t0.y, P.y) * 1 + h + (1 - m) * 6, lerp(P.z, _t0.z, m)); _q1.copy(c.quaternion); _q0.setFromRotationMatrix(_m0.makeBasis(_t1.set(-1, 0, 0), _a.set(0, 0, 1), _b.set(0, 1, 0))); c.quaternion.slerpQuaternions(_q0, _q1, m); c.fov = lerp(60, c.fov, m); c.updateProjectionMatrix();
  }
  /** Dopasowuje rozdzielczość do wydajności urządzenia. */
  perf(raw) {
    if (raw > 0.25) return; this.fps = damp(this.fps, 1 / Math.max(raw, 0.001), 1.6, raw); if (!profile.d.settings.dynamic || this.loadingTrail) { if (this.view.scale !== 1 && !profile.d.settings.dynamic) { this.view.scale = 1; this.view.resize(); } return; }
    if (this.fps < 45) { this.slow += raw; this.fast = 0; } else if (this.fps > 57) { this.fast += raw; this.slow = 0; } else this.slow = this.fast = 0;
    if (this.slow > 1.6 && this.view.scale > 0.5) { this.view.scale = Math.max(0.5, this.view.scale * 0.84); this.slow = 0; this.view.resize(); } else if (this.fast > 9 && this.view.scale < 1) { this.view.scale = Math.min(1, this.view.scale * 1.1); this.fast = 0; this.view.resize(); }
  }
}
export const helpers = { fmtTime, fmtInt, WEATHERS, TRICK_TIME };
