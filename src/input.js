// Sterowanie dwiema gałkami: lewa to nogi i narty, prawa to tułów. Do tego przysiad z wybiciem i dwie ręce do chwytów.
// Te same sygnały dają: ekran dotykowy, pad oraz klawiatura z myszą. Żaden z nich nie uruchamia gotowego triku.
import { clamp } from './util.js';

const KEYS = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', ArrowUp: 'tup', ArrowDown: 'tdown', ArrowLeft: 'tleft', ArrowRight: 'tright', Space: 'crouch', KeyQ: 'handL', KeyE: 'handR' };
/** Na dotyku puszczenie prawej gałki to wybicie, więc jej ostatnie wychylenie działa jeszcze przez wyprost nóg. */
const THROW = 0.34;

/**
 * Surowe wychylenie → wychylenie po strefie martwej i krzywej czułości.
 * Strefa jest promieniowa (kierunek się nie zmienia), a wynik rośnie płynnie od zera.
 */
export function shapeStick(x, y, dead = 0.06, curve = 1.18) {
  const m = Math.hypot(x, y); if (m <= dead) return { x: 0, y: 0 };
  const k = Math.pow(Math.min(1, (m - dead) / (0.97 - dead)), curve) / m; return { x: x * k, y: y * k };
}
/** Pusty zestaw sygnałów: gra podaje go, gdy gracz nie ma kontroli. */
export const idle = () => ({ lx: 0, ly: 0, rx: 0, ry: 0, crouch: 0, grabL: 0, grabR: 0, jumpPressed: false, cam: { x: 0, y: 0, held: false } });

/** Jedna gałka na ekranie: pływająca (pojawia się pod palcem) albo stała. */
class Stick {
  constructor(el, opt) { this.el = el; this.knob = el.querySelector('i'); this.opt = opt; this.id = null; this.x = this.y = this.cx = this.cy = 0; }
  get R() { return this.el.offsetWidth * 0.36 || 50; }
  move0() { const h = this.el.offsetWidth / 2, s = this.el.style; s.left = `${this.cx - h}px`; s.top = `${this.cy - h}px`; }
  grab(e) {
    const fixed = this.opt.stickMode === 'fixed' && e.pointerType !== 'mouse', r = this.el.getBoundingClientRect(); this.id = e.pointerId; this.el.classList.add('on');
    if (fixed) { this.cx = r.left + r.width / 2; this.cy = r.top + r.height / 2; } else { const h = this.el.offsetWidth * 0.35; this.cx = clamp(e.clientX, h, innerWidth - h); this.cy = clamp(e.clientY, h, innerHeight - h); Object.assign(this.el.style, { right: 'auto', bottom: 'auto' }); this.move0(); }
    this.to(e.clientX, e.clientY);
  }
  to(x, y) {
    const R = this.R; let dx = x - this.cx, dy = y - this.cy; const d = Math.hypot(dx, dy);
    if (d > R) { if (this.opt.stickMode !== 'fixed') { const k = (d - R) / d; this.cx += dx * k; this.cy += dy * k; this.move0(); } dx *= R / d; dy *= R / d; } // podstawa jedzie za palcem, więc zmiana kierunku działa od razu
    this.x = dx / R; this.y = -dy / R; this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  free() { if (this.id === null && !this.x && !this.y) return; this.id = null; this.x = this.y = 0; this.knob.style.transform = ''; this.el.classList.remove('on'); for (const k of ['left', 'top', 'right', 'bottom']) this.el.style[k] = ''; }
}

export class Input {
  constructor(root) {
    this.opt = { deadzone: 0.06, curve: 1.18, stickMode: 'float', stickSide: 'left', stickSize: 1 }; this.on = {}; this.enabled = false; this.isTouch = matchMedia('(pointer: coarse)').matches; this.usedTouch = this.isTouch; this.gpPrev = [];
    this.k = {}; this.kl = { x: 0, y: 0 }; this.kt = { x: 0, y: 0 }; this.edge = false; this.cam = { id: null, x: 0, y: 0, dx: 0, dy: 0 }; this.btn = { handL: null, handR: null }; this.throw = { x: 0, y: 0, t: 0 }; this.touchTorso = false;
    addEventListener('keydown', (e) => {
      if (e.target.matches?.('input, textarea, select')) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.on.pause?.(); return; }
      if (!this.enabled) return; const a = KEYS[e.code]; if (a) { e.preventDefault(); if (a === 'crouch' && !this.k.crouch) this.edge = true; this.k[a] = 1; }
      if (e.repeat) return; if (e.code === 'KeyR') this.on.restart?.(); if (e.code === 'KeyC') this.on.camera?.(); if (e.code === 'KeyV') this.on.variant?.(); const n = { Digit1: 'pov', Digit2: 'tpp', Digit3: 'film' }[e.code]; if (n) this.on.camera?.(n); if (e.code === 'KeyT') this.on.rewind?.(); if (e.code === 'KeyF') this.on.physics?.(); if (e.code === 'KeyM') this.on.map?.();
    });
    addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.k[a] = 0; });
    this.bind(root);
    // nic nie może zostać wciśnięte po utracie okna
    addEventListener('blur', () => this.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
  }
  clear() { this.k = {}; this.kl = { x: 0, y: 0 }; this.kt = { x: 0, y: 0 }; this.edge = false; this.throw.t = 0; this.drop(); }
  /** Puszcza wszystko, co trzymały palce i mysz. */
  drop() { this.legs.free(); this.torso.free(); this.touchTorso = false; this.cam.id = null; this.cam.dx = this.cam.dy = 0; for (const a in this.btn) { this.btn[a] = null; this.el[a].classList.remove('on'); } }

  bind(root) {
    const $ = (s) => root.querySelector(s), zone = $('#zone'); this.legs = new Stick($('#stick'), this.opt); this.torso = new Stick($('#stick2'), this.opt); this.el = { handL: $('[data-key=handL]'), handR: $('[data-key=handR]') };
    zone.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return; e.preventDefault(); const mouse = e.pointerType === 'mouse'; if (!mouse) this.usedTouch = true;
      const s = mouse ? (e.button === 0 ? this.torso : null) : e.clientX < innerWidth / 2 === (this.opt.stickSide !== 'right') ? this.legs : this.torso;
      if (s && s.id === null) { s.grab(e); if (s === this.torso && !mouse) { this.touchTorso = true; this.throw.t = 0; this.edge = true; } } else if (this.cam.id === null) Object.assign(this.cam, { id: e.pointerId, x: e.clientX, y: e.clientY });
    });
    // Ruch i puszczenie łapiemy na oknie, więc palec może wyjechać poza gałkę.
    addEventListener('pointermove', (e) => {
      const s = e.pointerId === this.legs.id ? this.legs : e.pointerId === this.torso.id ? this.torso : null, c = this.cam;
      if (s) { const l = e.getCoalescedEvents?.(), q = l?.length ? l[l.length - 1] : e; s.to(q.clientX, q.clientY); } else if (e.pointerId === c.id) { c.dx += e.clientX - c.x; c.dy += e.clientY - c.y; c.x = e.clientX; c.y = e.clientY; }
    }, { passive: true });
    const up = (e, cancel) => {
      if (e.pointerId === this.legs.id) this.legs.free(); if (e.pointerId === this.cam.id) this.cam.id = null;
      if (e.pointerId === this.torso.id) { if (this.touchTorso && !cancel) this.throw = { x: this.torso.x, y: this.torso.y, t: THROW }; this.touchTorso = false; this.torso.free(); }
      for (const a in this.btn) if (this.btn[a] === e.pointerId) { this.btn[a] = null; this.el[a].classList.remove('on'); }
    };
    addEventListener('pointerup', (e) => up(e, false)); addEventListener('pointercancel', (e) => up(e, true));
    // zabezpieczenie: brak palców na ekranie = nic nie jest wciśnięte
    const none = (e) => { if (!e.touches.length) this.drop(); }; addEventListener('touchend', none); addEventListener('touchcancel', none);
    zone.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    // jeden kciuk wystarcza na obie ręce: środek między przyciskami wciska L i P, a przesunięcie palca zmienia rękę
    const pads = $('#pads'), hold = (e) => { const r = pads.getBoundingClientRect(), x = (e.clientX - r.left) / (r.width || 1); for (const a of ['handL', 'handR']) { const p = a === 'handL' ? x < 0.6 : x > 0.4; if (p && this.btn[a] === null) { this.btn[a] = e.pointerId; this.el[a].classList.add('on'); } else if (!p && this.btn[a] === e.pointerId) { this.btn[a] = null; this.el[a].classList.remove('on'); } } };
    pads.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!this.enabled) return; this.usedTouch = true; hold(e); });
    addEventListener('pointermove', (e) => { if (this.btn.handL === e.pointerId || this.btn.handR === e.pointerId) hold(e); }, { passive: true });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  pad() {
    const g = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected); if (!g) { this.gp = null; return; }
    const b = (i) => !!g.buttons[i]?.pressed, v = (i) => g.buttons[i]?.value || (b(i) ? 1 : 0), P = this.gpPrev, a = (i) => g.axes[i] || 0, hit = (i) => b(i) && !P[i], c = Math.max(v(0), v(7) > 0.08 ? v(7) : 0);
    this.gp = { l: { x: a(0), y: -a(1) }, t: { x: a(2), y: -a(3) }, crouch: c, handL: b(4) || v(6) > 0.4, handR: b(5), cx: (b(15) ? 1 : 0) - (b(14) ? 1 : 0), cy: (b(13) ? 1 : 0) - (b(12) ? 1 : 0) };
    if (this.enabled) { if (c > 0.3 && !(this.gpC > 0.3)) this.edge = true; if (hit(8)) this.on.restart?.(); if (hit(3)) this.on.camera?.(); if (hit(11)) this.on.variant?.(); } if (hit(9)) this.on.pause?.(); this.gpC = c; this.gpPrev = g.buttons.map((q) => q.pressed);
  }
  /** Klawisze udają gałkę: reakcja jest natychmiastowa, a wychylenie rośnie z czasem przytrzymania, więc stuknięcie daje łagodny ruch. */
  keys(dt) {
    const k = this.k, go = (c, t, r) => { if (t === 0) return Math.abs(c) < 0.05 ? 0 : c * Math.exp(-22 * dt); if (c * t < 0) c = 0; if (Math.abs(c) < 0.5 * Math.abs(t)) c = 0.5 * t; return c + (t - c) * (1 - Math.exp(-r * dt)); };
    for (const [s, r, a, b, c, d] of [[this.kl, 10, 'left', 'right', 'down', 'up'], [this.kt, 18, 'tleft', 'tright', 'tdown', 'tup']]) { let x = (k[b] || 0) - (k[a] || 0), y = (k[d] || 0) - (k[c] || 0); s.x = go(s.x, x, r); s.y = go(s.y, y, r); }
  }
  /**
   * Sygnały w tej klatce, każdy proporcjonalny do wychylenia:
   * lx, ly – nogi i narty (y: −1 do siebie … 1 od siebie), rx, ry – tułów, crouch – głębokość przysiadu (puszczenie to wybicie), grabL, grabR – ręce.
   */
  read(dt = 0.016) {
    this.pad(); this.keys(dt); const g = this.gp || {}, d = this.opt.deadzone, cv = this.opt.curve, jumpPressed = this.enabled && this.edge, C = this.cam, T = this.throw, dir = Math.hypot(g.cx || 0, g.cy || 0); this.edge = false;
    const cam = { x: C.dx + (g.cx || 0) * 420 * dt, y: C.dy + (g.cy || 0) * 260 * dt, held: C.id !== null || dir > 0 }; C.dx = C.dy = 0; if (!this.enabled) return idle(); T.t -= dt;
    // wygrywa źródło z największym wychyleniem
    const best = (...c) => c.reduce((a, q) => (Math.hypot(q.x, q.y) > Math.hypot(a.x, a.y) ? q : a)), gp = (s) => (s ? shapeStick(s.x, s.y, Math.max(d, 0.08), cv) : { x: 0, y: 0 }), sw = this.opt.stickSide === 'right', t = this.torso, thrown = T.t > 0 && t.id === null;
    const l = best(shapeStick(this.legs.x, this.legs.y, d, cv), gp(sw ? g.t : g.l), this.kl), u = best(thrown ? shapeStick(T.x, T.y, d, cv) : shapeStick(t.x, t.y, d, cv), gp(sw ? g.l : g.t), this.kt), on = (a) => (this.k[a] || this.btn[a] !== null || g[a] ? 1 : 0), q = (v) => clamp(v, -1, 1);
    return { lx: q(l.x), ly: q(l.y), rx: q(u.x), ry: q(u.y), crouch: Math.max(this.k.crouch || 0, this.touchTorso ? 1 : 0, g.crouch || 0), grabL: on('handL'), grabR: on('handR'), jumpPressed, cam };
  }
}
