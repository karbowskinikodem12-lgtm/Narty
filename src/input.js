// Sterowanie: jeden analogowy joystick (dotyk, mysz, pad, klawiatura), skok, turbo i obrót kamery.
import { clamp } from './util.js';

const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'boost', ShiftRight: 'boost' };

/**
 * Surowe wychylenie → wychylenie po strefie martwej i krzywej czułości.
 * Strefa jest promieniowa (kierunek się nie zmienia), a wynik rośnie płynnie od zera.
 */
export function shapeStick(x, y, dead = 0.12, curve = 1.35) {
  const m = Math.hypot(x, y); if (m <= dead) return { x: 0, y: 0 };
  const k = Math.pow(Math.min(1, (m - dead) / (0.97 - dead)), curve) / m; return { x: x * k, y: y * k };
}

export class Input {
  constructor(root) {
    this.opt = { deadzone: 0.12, stickMode: 'float', stickSide: 'left', stickSize: 1 };
    this.k = {}; this.kx = 0; this.ky = 0; this.jumpEdge = false; this.on = {}; this.enabled = false; this.isTouch = matchMedia('(pointer: coarse)').matches; this.gpPrev = [];
    this.st = { id: null, x: 0, y: 0, cx: 0, cy: 0 }; this.cam = { id: null, x: 0, y: 0, dx: 0, dy: 0 }; this.btn = { jump: null, boost: null }; this.usedTouch = this.isTouch;
    addEventListener('keydown', (e) => {
      if (e.target.matches?.('input, textarea, select')) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.on.pause?.(); return; }
      if (!this.enabled) return; const a = KEYS[e.code]; if (a) { e.preventDefault(); if (a === 'jump' && !this.k.jump) this.jumpEdge = true; this.k[a] = 1; }
      if (e.code === 'KeyR' && !e.repeat) this.on.restart?.(); if (e.code === 'KeyC' && !e.repeat) this.on.camera?.(); if (e.code === 'KeyT' && !e.repeat) this.on.rewind?.();
    });
    addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.k[a] = 0; });
    this.bind(root);
    // nic nie może zostać wciśnięte po utracie okna
    addEventListener('blur', () => this.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
  }
  clear() { this.k = {}; this.kx = this.ky = 0; this.jumpEdge = false; this.releaseStick(); this.cam.id = null; this.cam.dx = this.cam.dy = 0; for (const a in this.btn) { this.btn[a] = null; this.el?.[a]?.classList.remove('on'); } }

  bind(root) {
    const $ = (s) => root.querySelector(s), zone = (this.zone = $('#zone')), stick = (this.stick = $('#stick')); this.knob = $('#knob'); this.el = { jump: $('[data-key=jump]'), boost: $('[data-key=boost]') };
    zone.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return; e.preventDefault(); const mouse = e.pointerType === 'mouse', left = this.opt.stickSide !== 'right', half = left ? e.clientX < innerWidth * 0.55 : e.clientX > innerWidth * 0.45; if (!mouse) this.usedTouch = true;
      if (mouse ? e.button === 0 : half) { if (this.st.id === null) this.grabStick(e); } else if (this.cam.id === null) { this.cam.id = e.pointerId; this.cam.x = e.clientX; this.cam.y = e.clientY; }
    });
    // Ruch i puszczenie łapiemy na oknie, więc palec może wyjechać poza joystick.
    const move = (e) => {
      if (e.pointerId === this.st.id) { const c = e.getCoalescedEvents?.(), q = c?.length ? c[c.length - 1] : e; this.moveStick(q.clientX, q.clientY); }
      else if (e.pointerId === this.cam.id) { this.cam.dx += e.clientX - this.cam.x; this.cam.dy += e.clientY - this.cam.y; this.cam.x = e.clientX; this.cam.y = e.clientY; }
    };
    const up = (e) => { if (e.pointerId === this.st.id) this.releaseStick(); if (e.pointerId === this.cam.id) this.cam.id = null; for (const a in this.btn) if (this.btn[a] === e.pointerId) { this.btn[a] = null; this.el[a].classList.remove('on'); } };
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    // zabezpieczenie: brak palców na ekranie = nic nie jest wciśnięte
    const none = (e) => { if (!e.touches.length) { this.releaseStick(); this.cam.id = null; for (const a in this.btn) { this.btn[a] = null; this.el[a].classList.remove('on'); } } }; addEventListener('touchend', none); addEventListener('touchcancel', none);
    zone.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    for (const a of ['jump', 'boost']) this.el[a].addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!this.enabled) return; this.usedTouch = true; this.btn[a] = e.pointerId; this.el[a].classList.add('on'); if (a === 'jump') this.jumpEdge = true; });
    root.addEventListener('contextmenu', (e) => e.preventDefault()); void stick;
  }
  get radius() { return this.stick.offsetWidth * 0.36 || 50; }
  grabStick(e) {
    const s = this.st, r = this.stick.getBoundingClientRect(), mouse = e.pointerType === 'mouse', fixed = this.opt.stickMode === 'fixed' && !mouse; s.id = e.pointerId;
    if (fixed) { s.cx = r.left + r.width / 2; s.cy = r.top + r.height / 2; } else { const h = this.stick.offsetWidth / 2; s.cx = clamp(e.clientX, h * 0.7, innerWidth - h * 0.7); s.cy = clamp(e.clientY, h * 0.7, innerHeight - h * 0.7); Object.assign(this.stick.style, { left: `${s.cx - h}px`, top: `${s.cy - h}px`, right: 'auto', bottom: 'auto' }); }
    this.stick.classList.add('on'); this.moveStick(e.clientX, e.clientY);
  }
  moveStick(x, y) {
    const s = this.st, R = this.radius; let dx = x - s.cx, dy = y - s.cy; const d = Math.hypot(dx, dy);
    if (d > R) { // podstawa jedzie za palcem, dzięki czemu zmiana kierunku działa od razu
      if (this.opt.stickMode !== 'fixed') { const k = (d - R) / d; s.cx += dx * k; s.cy += dy * k; const h = this.stick.offsetWidth / 2; this.stick.style.left = `${s.cx - h}px`; this.stick.style.top = `${s.cy - h}px`; }
      dx *= R / d; dy *= R / d;
    }
    s.x = dx / R; s.y = -dy / R; this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  releaseStick() { const s = this.st; if (s.id === null && !s.x && !s.y) return; s.id = null; s.x = s.y = 0; this.knob.style.transform = ''; this.stick.classList.remove('on'); for (const k of ['left', 'top', 'right', 'bottom']) this.stick.style[k] = ''; }

  pad() {
    const g = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected); if (!g) { this.gp = null; return; }
    const b = (i) => !!g.buttons[i]?.pressed, v = (i) => g.buttons[i]?.value || 0, P = this.gpPrev; let x = g.axes[0] || 0, y = -(g.axes[1] || 0);
    if (b(14)) x = -1; if (b(15)) x = 1; if (b(12) || v(7) > 0.1) y = Math.max(y, b(12) ? 1 : v(7)); if (b(13) || v(6) > 0.1) y = Math.min(y, b(13) ? -1 : -v(6));
    this.gp = { x, y, cx: g.axes[2] || 0, cy: g.axes[3] || 0, jump: b(0), boost: b(1) || b(2) || b(5) };
    if (this.enabled && b(0) && !P[0]) this.jumpEdge = true; if (b(9) && !P[9]) this.on.pause?.(); if (this.enabled && b(8) && !P[8]) this.on.restart?.(); if (this.enabled && (b(3) && !P[3])) this.on.camera?.(); this.gpPrev = g.buttons.map((q) => q.pressed);
  }
  /** Klawisze udają gałkę: natychmiastowa reakcja, a pełne wychylenie po ok. 0,1 s. */
  keys(dt) {
    const k = this.k; let tx = (k.right || 0) - (k.left || 0), ty = (k.up || 0) - (k.down || 0); if (tx && ty) { tx *= 0.7071; ty *= 0.7071; }
    const go = (c, t) => { if (t === 0) return Math.abs(c) < 0.05 ? 0 : c * Math.exp(-26 * dt); if (c * t < 0) c = 0; if (Math.abs(c) < 0.4 * Math.abs(t)) c = 0.4 * t; return c + (t - c) * (1 - Math.exp(-15 * dt)); };
    this.kx = go(this.kx, tx); this.ky = go(this.ky, ty);
  }
  /**
   * Stan sterowania w tej klatce.
   * x: −1 lewo … 1 prawo, y: −1 do siebie … 1 od siebie (po strefie martwej i krzywej).
   */
  read(dt = 0.016) {
    this.pad(); this.keys(dt); const g = this.gp || {}, d = this.opt.deadzone, jp = this.enabled && this.jumpEdge; this.jumpEdge = false;
    const cam = { x: this.cam.dx + (g.cx && Math.abs(g.cx) > 0.15 ? g.cx * 620 * dt : 0), y: this.cam.dy + (g.cy && Math.abs(g.cy) > 0.15 ? g.cy * 420 * dt : 0), held: this.cam.id !== null || Math.hypot(g.cx || 0, g.cy || 0) > 0.2 }; this.cam.dx = this.cam.dy = 0;
    if (!this.enabled) return { x: 0, y: 0, jump: false, jumpPressed: false, boost: false, cam: { x: 0, y: 0, held: false } };
    // wygrywa źródło z największym wychyleniem
    const c = [shapeStick(this.st.x, this.st.y, d), shapeStick(g.x || 0, g.y || 0, Math.max(d, 0.08)), { x: this.kx, y: this.ky }]; let s = c[0]; for (const q of c) if (Math.hypot(q.x, q.y) > Math.hypot(s.x, s.y)) s = q;
    return { x: clamp(s.x, -1, 1), y: clamp(s.y, -1, 1), jump: !!(this.k.jump || this.btn.jump !== null || g.jump), jumpPressed: jp, boost: !!(this.k.boost || this.btn.boost !== null || g.boost), cam };
  }
}
