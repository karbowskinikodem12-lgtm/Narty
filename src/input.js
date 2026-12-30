// Klawiatura, ekran dotykowy i pad.
import { clamp } from './util.js';

const MAP = { KeyW: 'accel', ArrowUp: 'accel', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'boost', ShiftRight: 'boost', KeyQ: 'q', KeyE: 'e' };

export class Input {
  constructor(root) {
    this.k = {}; this.t = { steer: 0, accel: 0, brake: 0, jump: 0, boost: 0, q: 0, e: 0 }; this.jumpEdge = false; this.on = {}; this.enabled = false; this.isTouch = matchMedia('(pointer: coarse)').matches; this.gpPrev = [];
    addEventListener('keydown', (e) => {
      if (e.target.matches?.('input, textarea, select')) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.on.pause?.(); return; }
      if (!this.enabled) return; const a = MAP[e.code]; if (a) { e.preventDefault(); if (a === 'jump' && !this.k.jump) this.jumpEdge = true; this.k[a] = 1; }
      if (e.code === 'KeyR' && !e.repeat) this.on.restart?.(); if (e.code === 'KeyC' && !e.repeat) this.on.camera?.();
    });
    addEventListener('keyup', (e) => { const a = MAP[e.code]; if (a) this.k[a] = 0; }); addEventListener('blur', () => this.clear());
    this.bindTouch(root);
  }
  clear() { this.k = {}; for (const a in this.t) this.t[a] = 0; this.jumpEdge = false; }
  bindTouch(root) {
    const stick = root.querySelector('#stick'), knob = root.querySelector('#knob'); let id = null, cx = 0, cy = 0;
    const move = (e) => { const R = stick.offsetWidth * 0.36, dx = clamp((e.clientX - cx) / R, -1, 1), dy = clamp((e.clientY - cy) / R, -1, 1); knob.style.transform = `translate(${dx * R}px, ${dy * R}px)`; const x = Math.abs(dx) < 0.12 ? 0 : dx; this.t.steer = -Math.sign(x) * Math.pow(Math.abs(x), 1.25); this.t.brake = dy > 0.55 ? 1 : 0; this.t.accel = dy < 0.4 ? 1 : 0; };
    const end = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; this.t.steer = 0; this.t.brake = 0; this.t.accel = 0; };
    stick.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; stick.setPointerCapture(id); const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e); }); stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); }); stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    root.querySelectorAll('[data-key]').forEach((b) => { const a = b.dataset.key, up = () => { this.t[a] = 0; b.classList.remove('on'); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (a === 'jump') this.jumpEdge = true; this.t[a] = 1; b.classList.add('on'); }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  pad() {
    const g = navigator.getGamepads?.()[0]; if (!g) { this.g = null; return; } const b = (i) => g.buttons[i]?.pressed, x = g.axes[0] || 0, P = this.gpPrev; this.g = { steer: b(14) ? 1 : b(15) ? -1 : Math.abs(x) > 0.14 ? -x : 0, accel: b(12) || (g.buttons[7]?.value || 0) > 0.2 || g.axes[1] < -0.5, brake: b(13) || (g.buttons[6]?.value || 0) > 0.2 || g.axes[1] > 0.6, jump: b(0), boost: b(1), q: b(4) || b(2), e: b(5) || b(3) };
    if (this.enabled && b(0) && !P[0]) this.jumpEdge = true; if (b(9) && !P[9]) this.on.pause?.(); if (this.enabled && b(8) && !P[8]) this.on.restart?.(); this.gpPrev = g.buttons.map((q) => q.pressed);
  }
  /** Zbiera stan z wszystkich źródeł dla bieżącej klatki. */
  read() {
    this.pad(); const k = this.k, t = this.t, g = this.g || {}, on = this.enabled, any = (a) => !!(on && (k[a] || t[a] || g[a])), j = on && this.jumpEdge; this.jumpEdge = false;
    return { steer: on ? clamp((k.left || 0) - (k.right || 0) + t.steer + (g.steer || 0), -1, 1) : 0, accel: any('accel'), up: !!(on && k.accel), brake: any('brake') ? 1 : 0, jump: any('jump'), jumpPressed: j, boost: any('boost'), q: any('q'), e: any('e') };
  }
}
