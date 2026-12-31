// Dźwięk w całości syntezowany w Web Audio: śnieg, wiatr, efekty i generatywna muzyka.
import { sat, lerp } from './util.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const SONGS = {
  menu: { bpm: 84, chords: [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [53, 60, 65, 69, 72], [48, 55, 60, 64, 67]], arp: [0, 2, 3, 4, 3, 2, 4, 3], drums: 0.35, bright: 1500 },
  ride: { bpm: 124, chords: [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 55, 60, 64, 67], [43, 50, 55, 59, 62]], arp: [0, 2, 4, 3, 2, 4, 1, 3], drums: 1, bright: 2600 },
};

export class Audio {
  constructor() { this.ctx = null; this.vol = { master: 0.8, music: 0.5, sfx: 0.9 }; this.song = null; this.hidden = false; }
  /** Wymaga gestu użytkownika. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = (this.ctx = new AC()); this.master = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; this.master.connect(comp).connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master); this.mus = c.createGain(); this.mus.connect(this.master);
    const len = c.sampleRate * 3, b = (this.noise = c.createBuffer(1, len, c.sampleRate)), d = b.getChannelData(0); let p = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; p = 0.97 * p + 0.03 * w; d[i] = w * 0.45 + p * 2.2; } for (let i = 0; i < 4000; i++) d[i] = lerp(d[len - 4000 + i], d[i], i / 4000);
    // pogłos górski
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate); for (let k = 0; k < 2; k++) { const e = ir.getChannelData(k); for (let i = 0; i < e.length; i++) e[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / e.length, 3.2); } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.3; this.rev.connect(rg).connect(this.master);
    this.glide = this.loop('bandpass', 700, 0.6); this.carve = this.loop('bandpass', 2300, 1.1); this.wind = this.loop('lowpass', 420, 0.8); this.amb = this.loop('bandpass', 260, 1.6); this.crowdN = this.loop('bandpass', 950, 0.9);
    this.lfo = 0; this.applyVolume(); this.next = c.currentTime + 0.1; this.step = 0; this.eagle = 12;
  }
  loop(type, f, q) { const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.9 + Math.random() * 0.2; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.sfx); s.start(0, Math.random() * 2); return { g: g.gain, f: fl.frequency }; }
  setVolume(v) { this.vol = { ...this.vol, ...v }; this.applyVolume(); }
  applyVolume() { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.vol.master, t, 0.05); this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05); this.mus.gain.setTargetAtTime(this.vol.music * 0.5, t, 0.1); }
  pauseAll(h) { this.hidden = h; if (this.ctx) h ? this.ctx.suspend() : this.ctx.resume(); }
  playSong(n) { if (this.song !== n) { this.song = n; this.step = 0; if (this.ctx) this.next = Math.max(this.next, this.ctx.currentTime + 0.05); } }

  /** Ciągłe warstwy zależne od jazdy. */
  update(dt, s) {
    if (!this.ctx) return; const t = this.ctx.currentTime, S = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k), sp = sat(s.speed / 36); this.lfo += dt;
    const g = s.riding && !s.air, k = s.g || {}, pw = k.pw || 0, ic = k.ic || 0, ru = k.ru || 0; /* puch szumi nisko i miękko, lód syczy wysoko, a rozjeżdżony śnieg chrzęści nierówno */ S(this.glide.g, g ? Math.pow(sp, 0.7) * 0.34 * (1 - 0.25 * pw + 0.3 * ic) * (1 + ru * 0.7 * Math.sin(this.lfo * (19 + sp * 30)) * Math.sin(this.lfo * 7.3)) : 0, 0.05); S(this.glide.f, (380 + sp * 1300) * (1 - 0.5 * pw + 0.9 * ic));
    const c = g ? sat(s.edge * 1.1 + s.slip * 2.2 + s.brake * 1.3) * sat(s.speed / 9) : 0; S(this.carve.g, c * 0.5 * (1 - 0.55 * pw + 0.35 * ic), 0.045); S(this.carve.f, (1500 + s.edge * 1500 + s.brake * 700) * (1 - 0.6 * pw + 0.7 * ic));
    S(this.wind.g, Math.pow(sp, 1.8) * (s.air ? 1.1 : 0.75), 0.1); S(this.wind.f, 260 + sp * 1000);
    S(this.amb.g, 0.05 + s.wind * 0.3 * (0.7 + 0.3 * Math.sin(this.lfo * 0.5)), 0.4); S(this.amb.f, 220 + s.wind * 260 + 90 * Math.sin(this.lfo * 0.31) + 50 * Math.sin(this.lfo * 0.83), 0.4); S(this.crowdN.g, s.crowd * 0.2 * (0.8 + 0.2 * Math.sin(this.lfo * 5)), 0.25);
    this.eagle -= dt; if (this.eagle < 0) { this.eagle = 16 + Math.random() * 26; if (s.wind < 0.6 && s.night < 0.5) this.cry(); else if (s.night > 0.5 && s.wind < 0.6) this.owl(); }
    this.schedule();
  }
  tone(f, dur, { type = 'sine', vol = 0.2, to = null, at = 0, out = this.sfx, a = 0.005, rev = 0 } = {}) { if (!this.ctx) return; const c = this.ctx, t = Math.max(c.currentTime, at || c.currentTime), o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rev); } o.start(t); o.stop(t + dur + 0.05); }
  hiss(dur, f, { vol = 0.4, to = null, q = 0.8, type = 'bandpass', at = 0, out = this.sfx, a = 0.004 } = {}) { if (!this.ctx) return; const c = this.ctx, t = Math.max(c.currentTime, at || c.currentTime), s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl).connect(g).connect(out); s.start(t, Math.random() * 2, dur + 0.1); }
  jump() { this.hiss(0.32, 500, { to: 2600, vol: 0.5 }); this.tone(160, 0.16, { to: 260, vol: 0.12 }); }
  land(v) { const k = sat(v / 12); this.tone(110, 0.22 + k * 0.1, { to: 42, vol: 0.25 + k * 0.55 }); this.hiss(0.28 + k * 0.3, 900, { to: 300, vol: 0.3 + k * 0.7, type: 'lowpass' }); }
  crash() { this.tone(90, 0.5, { to: 30, vol: 0.8, type: 'triangle' }); this.hiss(0.9, 1600, { to: 200, vol: 1.1, type: 'lowpass' }); for (let i = 0; i < 4; i++) this.hiss(0.12, 700 + Math.random() * 1500, { vol: 0.5, at: this.ctx ? this.ctx.currentTime + 0.12 + i * 0.13 : 0 }); }
  crystal(n = 0) { const f = midi(84 + [0, 2, 4, 7, 9][n % 5]); this.tone(f, 0.35, { vol: 0.13, rev: 0.4 }); this.tone(f * 2.01, 0.22, { vol: 0.05 }); }
  gate(ok) { if (ok) this.tone(880, 0.14, { vol: 0.14, type: 'triangle', to: 1320 }); else this.tone(220, 0.35, { vol: 0.2, type: 'sawtooth', to: 130 }); }
  pole() { this.tone(420, 0.09, { type: 'square', vol: 0.08, to: 180 }); this.hiss(0.08, 2600, { vol: 0.4 }); }
  trick(m) { if (!this.ctx) return; const t = this.ctx.currentTime; [0, 4, 7, 12].slice(0, 2 + Math.min(2, m)).forEach((n, i) => this.tone(midi(69 + n + m * 2), 0.3, { at: t + i * 0.06, vol: 0.13, type: 'triangle', rev: 0.4 })); }
  bank(n) { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < Math.min(6, n + 1); i++) this.tone(midi(72 + [0, 4, 7, 11, 14, 16][i]), 0.5, { at: t + i * 0.05, vol: 0.1, type: 'triangle', rev: 0.6 }); }
  swoosh() { this.hiss(0.22, 900, { to: 3200, vol: 0.12 }); }
  click() { this.tone(620, 0.06, { vol: 0.09, type: 'triangle', to: 480 }); } hover() { this.tone(900, 0.03, { vol: 0.025, type: 'triangle' }); }
  deny() { this.tone(180, 0.2, { vol: 0.14, type: 'square', to: 120 }); }
  buy() { if (this.ctx) [76, 81, 88].forEach((n, i) => this.tone(midi(n), 0.3, { at: this.ctx.currentTime + i * 0.07, vol: 0.14, type: 'triangle', rev: 0.3 })); }
  beep(go) { this.tone(go ? 1046 : 523, go ? 0.7 : 0.22, { vol: 0.24, type: 'square' }); }
  fanfare(m) { if (this.ctx) [[60, 64, 67], [64, 67, 72], [67, 72, 76, 79]].slice(0, 1 + Math.max(0, m - 1)).forEach((ch, i) => ch.forEach((n) => this.tone(midi(n + 5), i === m - 1 ? 1.4 : 0.35, { at: this.ctx.currentTime + i * 0.24, vol: 0.1, type: 'sawtooth', a: 0.02, rev: 0.5 }))); }
  cry() { const t = this.ctx?.currentTime; for (let i = 0; i < 3; i++) this.tone(2300 - i * 120, 0.42, { at: t + i * 0.34, to: 1500, vol: 0.018, rev: 1.6, a: 0.05 }); }
  owl() { const t = this.ctx?.currentTime; [0, 0.55, 0.8].forEach((d, i) => this.tone(390, i ? 0.22 : 0.4, { at: t + d, to: 340, vol: 0.03, rev: 1.6, a: 0.05 })); }

  /** Sekwencer: pady, bas, arpeggio i perkusja z wyprzedzeniem 0,2 s. */
  schedule() {
    const c = this.ctx, s = SONGS[this.song]; if (!s || this.vol.music < 0.01) { this.next = Math.max(this.next, c.currentTime); return; }
    const six = 60 / s.bpm / 4; if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.2) {
      const n = this.step, bar = Math.floor(n / 16), k = n % 16, ch = s.chords[bar % 4], t = this.next, o = this.mus, sec = Math.floor(bar / 8) % 4;
      if (k === 0) for (const m of ch.slice(1)) this.pad(midi(m), six * 16, t, s.bright);
      if (sec !== 0 || this.song === 'ride') { if (k % 4 === 0 || (k === 10 && this.song === 'ride')) this.tone(midi(ch[0] - 12), six * 3.2, { type: 'triangle', vol: 0.32, at: t, out: o }); }
      if (k % 2 === 0) { const a = ch[s.arp[(k / 2 + bar) % 8]] + (sec > 1 && k % 8 === 4 ? 24 : 12); this.tone(midi(a), six * 3, { type: this.song === 'ride' ? 'sawtooth' : 'triangle', vol: this.song === 'ride' ? 0.035 : 0.075, at: t, out: o, rev: 0.25 }); }
      if (s.drums && (sec > 0 || this.song === 'ride')) { const D = s.drums; if (k === 0 || k === 8 || (this.song === 'ride' && k % 4 === 0)) this.tone(130, 0.2, { to: 42, vol: 0.55 * D, at: t, out: o }); if (k === 4 || k === 12) this.hiss(0.17, 1900, { vol: 0.42 * D, at: t, out: o }); if (k % 2 === 0) this.hiss(0.045, 8200, { vol: (k % 4 === 2 ? 0.3 : 0.14) * D, at: t, type: 'highpass', out: o }); }
      if (sec === 3 && k % 8 === 0) this.tone(midi(ch[(bar + k / 8) % 3 + 2] + 12), six * 7, { type: 'sine', vol: 0.09, at: t, out: o, a: 0.04, rev: 0.7 });
      this.next += six; this.step++;
    }
  }
  pad(f, dur, t, br) { const c = this.ctx, g = c.createGain(), fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(br * 0.4, t); fl.frequency.linearRampToValueAtTime(br, t + dur * 0.5); fl.frequency.linearRampToValueAtTime(br * 0.4, t + dur * 1.1); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.038, t + dur * 0.25); g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.15); fl.connect(g).connect(this.mus); for (const d of [-6, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(fl); o.start(t); o.stop(t + dur * 1.2); } }
}
