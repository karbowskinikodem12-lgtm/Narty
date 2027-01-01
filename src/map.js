// Mapa masywu: wybór miejsca startu na obrazie całego pasma. Obsługuje mysz, dotyk (także dwa palce) i klawiaturę.
import { relief, startSpots, safeSpot, spotAt } from './massif.js';
import { REGIONS, COLORS } from './massif-data.js';
import { MAP } from './terrain.js';
import { toU, toV, toX, toZ } from './relief.js';
import { profile } from './save.js';
import { mapImage } from './assets.js';
import { WEATHERS, TIMES } from './data.js';
import { clamp, lerp, smooth, fmtInt, sat } from './util.js';

const W = 4096, H = 2100, px = (x) => ((toU(x) - MAP[0]) / MAP[2]) * W, py = (z) => ((toV(z) - MAP[1]) / MAP[3]) * H, ux = (X) => toX(MAP[0] + (X / W) * MAP[2]), uz = (Y) => toZ(MAP[1] + (Y / H) * MAP[3]);
/** Rodzaje punktów: nazwa w filtrze, kolor i znak rysowany w kółku. */
export const KINDS = {
  piste: ['Trasy', '#1769d2', (c, r) => { c.moveTo(-r * 0.45, -r * 0.5); c.quadraticCurveTo(r * 0.9, -r * 0.1, -r * 0.1, r * 0.05); c.quadraticCurveTo(-r * 0.9, r * 0.25, r * 0.45, r * 0.55); }],
  park: ['Snowparki', '#f4b400', (c, r) => { c.moveTo(-r * 0.6, r * 0.4); c.quadraticCurveTo(r * 0.1, r * 0.4, r * 0.5, -r * 0.45); c.lineTo(r * 0.5, r * 0.4); c.closePath(); }],
  zone: ['Freeride', '#8fd8ff', (c, r) => { for (const a of [0, 1, 2]) { const k = (a * Math.PI) / 3; c.moveTo(Math.cos(k) * r * 0.6, Math.sin(k) * r * 0.6); c.lineTo(-Math.cos(k) * r * 0.6, -Math.sin(k) * r * 0.6); } }],
  chute: ['Żleby', '#ff7a5c', (c, r) => { c.moveTo(-r * 0.5, -r * 0.55); c.lineTo(-r * 0.12, r * 0.55); c.moveTo(r * 0.5, -r * 0.55); c.lineTo(r * 0.12, r * 0.55); }],
  peak: ['Szczyty', '#ffffff', (c, r) => { c.moveTo(-r * 0.62, r * 0.42); c.lineTo(0, -r * 0.58); c.lineTo(r * 0.62, r * 0.42); c.closePath(); }],
  lift: ['Wyciągi', '#b9c6d3', (c, r) => { c.moveTo(-r * 0.6, -r * 0.3); c.lineTo(r * 0.6, -r * 0.55); c.moveTo(0, -r * 0.42); c.lineTo(0, r * 0.1); c.moveTo(-r * 0.4, r * 0.1); c.lineTo(r * 0.4, r * 0.1); c.lineTo(r * 0.4, r * 0.5); }],
  village: ['Wioski', '#7fe3b4', (c, r) => { c.moveTo(-r * 0.5, r * 0.5); c.lineTo(-r * 0.5, -r * 0.05); c.lineTo(0, -r * 0.55); c.lineTo(r * 0.5, -r * 0.05); c.lineTo(r * 0.5, r * 0.5); c.closePath(); }],
};
const ORDER = ['lift', 'piste', 'park', 'zone', 'chute', 'peak', 'village'], ACC = { piste: 'Trasa', park: 'Snowpark', zone: 'Strefa freeride', chute: 'Ukryty żleb', peak: 'Szczyt', lift: 'Wyciąg', village: 'Wioska', free: 'Własny punkt' };
let IMG = null, SMALL = [];
/** Dwie pomniejszone kopie mapy: bez nich las widziany z daleka migocze drobnymi kropkami. */
function shrink(I) { SMALL = []; let a = I, w = W, h = H; for (let k = 0; k < 2; k++) { w >>= 1; h >>= 1; const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, w, h); SMALL.push(c); a = c; } }
const key = (s) => `${s.kind}:${s.id}`;

export class MapView {
  constructor(ui) { this.ui = ui; this.sel = null; this.region = null; this.hide = new Set(); this.opt = { weather: 'def', time: 'def' }; this.cam = null; }
  get spots() { return startSpots(); }
  /** Skala mapy w pikselach na kilometr: od niej zależy, ile szczegółów widać. */
  get km() { return (this.cam.s * W) / (MAP[2] * 0.0531072); }
  found(s) { return profile.d.found.includes(key(s)); }

  // ---------------------------------------------------------------- EKRAN
  html() {
    const n = this.spots.filter((s) => FIND.includes(s.kind)), f = n.filter((s) => this.found(s)).length, riding = this.ui.g.state !== 'menu';
    return `${this.ui.head('Freeride', `Wielkie Alpy. Odkryte miejsca: ${f} z ${n.length}`)}<div class="mapw"><div class="mapc rise"><canvas id="mapv" tabindex="0" role="application" aria-label="Mapa masywu. Przeciągnij, żeby przesunąć, kliknij miejsce startu. Strzałki przesuwają, plus i minus zmieniają skalę."></canvas>
      <div class="mapk" role="group" aria-label="Co pokazać na mapie">${ORDER.map((k) => `<button data-mk="${k}" aria-pressed="${!this.hide.has(k)}"><i style="--c:${KINDS[k][1]}"></i>${KINDS[k][0]}</button>`).join('')}</div>
      <div class="mapz"><button data-mz="1" aria-label="Przybliż">+</button><button data-mz="-1" aria-label="Oddal">−</button><button data-mz="0" aria-label="Cały masyw"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></button></div><div class="mapload" hidden><p></p><div class="bar"><i></i></div></div></div>
      <aside class="panel maps rise" style="--i:2"><div class="mlist" data-scroll></div><div class="msel"></div>${riding ? '' : '<button class="link" data-act="quick" data-v="freeride">Pojedyncze trasy</button>'}</aside></div>`;
  }
  mount(root) {
    this.root = root; this.cv = root.querySelector('#mapv'); this.c = this.cv.getContext('2d'); this.busy = false; this.ptr = new Map(); const R = relief();
    if (!IMG) mapImage().then((i) => { IMG = i; shrink(i); this.dirty = true; }).catch(() => this.ui.toast('Mapa', 'Nie udało się wczytać obrazu mapy')); if (!this.paths) this.trace(R);
    const V = this.cv, on = (t, e, f, o) => t.addEventListener(e, f, o); on(V, 'pointerdown', (e) => this.down(e)); on(V, 'pointermove', (e) => this.move(e)); for (const q of ['pointerup', 'pointercancel']) on(V, q, (e) => this.up(e, q)); on(V, 'pointerleave', () => { this.hover = null; this.dirty = true; }); on(V, 'wheel', (e) => { e.preventDefault(); e.stopPropagation(); this.zoomAt(e.offsetX, e.offsetY, Math.exp(-(e.deltaMode ? e.deltaY * 32 : e.deltaY) * 0.0016)); }, { passive: false }); on(V, 'keydown', (e) => this.keys(e)); on(V, 'dblclick', (e) => { e.preventDefault(); });
    on(root.querySelector('.mapw'), 'click', (e) => this.click(e)); on(root.querySelector('.maps'), 'change', (e) => { const k = e.target.dataset.mo; if (k) this.opt[k] = e.target.value; });
    const g = this.ui.g; this.me = g.run && g.world.open ? g.player.pos : null; if (!this.sel) this.sel = this.spots.find((s) => s.id === 'panorama' && s.kind === 'lift'); this.ro?.disconnect(); this.ro = new ResizeObserver(() => this.size()); this.ro.observe(V); this.size(); if (this.me) this.look(px(this.me.x), py(this.me.z), Math.max(this.fit * 3.2, 1.6)); this.list(); this.card(); this.dirty = true; cancelAnimationFrame(this.raf); const loop = (t) => { if (!V.isConnected) { this.ro.disconnect(); return; } this.raf = requestAnimationFrame(loop); this.step(t); }; this.raf = requestAnimationFrame(loop);
  }
  size() { const V = this.cv, r = V.getBoundingClientRect(); if (r.width < 2) return; const d = Math.min(2, devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.d = d; V.width = Math.round(r.width * d); V.height = Math.round(r.height * d); this.fit = Math.max(this.w / W, this.h / H) * (this.w > this.h * 1.1 ? 1 : 0.98); this.min = Math.min(this.w / W, this.h / H) * 0.96; if (!this.cam) { this.cam = { x: W * 0.52, y: H * 0.5, s: this.w > 700 ? this.min : this.fit }; } this.bound(); this.dirty = true; }
  bound() { const c = this.cam; c.s = clamp(c.s, this.min, 7); const a = this.w / 2 / c.s, b = this.h / 2 / c.s; c.x = a * 2 > W ? W / 2 : clamp(c.x, a, W - a); c.y = b * 2 > H ? H / 2 : clamp(c.y, b, H - b); }
  /** Przebiegi tras, wyciągów i stref oraz barwna plama każdego regionu. */
  trace(R) {
    const line = (X, Z, n, st = 1) => { const p = new Path2D(); for (let i = 0; i < n; i += st) (i ? p.lineTo(px(X[i]), py(Z[i])) : p.moveTo(px(X[i]), py(Z[i]))); return p; }; this.paths = { way: R.ways.map((w) => ({ w, p: line(w.X, w.Z, w.X.length) })), zone: R.zones.map((z) => { const p = new Path2D(); for (let i = 0; i < z.P.length; i += 2) (i ? p.lineTo(px(z.P[i]), py(z.P[i + 1])) : p.moveTo(px(z.P[i]), py(z.P[i + 1]))); return { z, p, r: (z.r / 53.1072 / MAP[2]) * W }; }), lift: R.lifts.map((l) => { const p = new Path2D(); p.moveTo(px(l.x0), py(l.z0)); p.lineTo(px(l.x1), py(l.z1)); return p; }) };
    const a = 234, b = 120, M = (this.mask = {}), id = new Uint8Array(a * b); for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) id[j * a + i] = REGIONS.findIndex((q) => q.id === R.region(ux(((i + 0.5) / a) * W), uz(((j + 0.5) / b) * H)).id);
    REGIONS.forEach((q, k) => { const c = document.createElement('canvas'); c.width = a; c.height = b; const x = c.getContext('2d'), I = x.createImageData(a, b), n = parseInt(q.color.slice(1), 16); for (let i = 0; i < a * b; i++) if (id[i] === k) { I.data[i * 4] = n >> 16; I.data[i * 4 + 1] = (n >> 8) & 255; I.data[i * 4 + 2] = n & 255; I.data[i * 4 + 3] = 255; } x.putImageData(I, 0, 0); M[q.id] = c; });
    this.names = REGIONS.map((q) => { let x = 0, y = 0, n = 0; const k = REGIONS.indexOf(q); for (let i = 0; i < a * b; i++) if (id[i] === k) { x += i % a; y += (i / a) | 0; n++; } return { q, n, x: ((x / n + 0.5) / a) * W, y: ((y / n + 0.5) / b) * H }; }).filter((t) => t.n).sort((t, u) => u.n - t.n);
  }

  // ---------------------------------------------------------------- STEROWANIE
  to(X, Y) { return [(X - this.w / 2) / this.cam.s + this.cam.x, (Y - this.h / 2) / this.cam.s + this.cam.y]; }
  at(x, y) { return [(x - this.cam.x) * this.cam.s + this.w / 2, (y - this.cam.y) * this.cam.s + this.h / 2]; }
  look(x, y, s = this.cam.s) { Object.assign(this.cam, { x, y, s }); this.fly = null; this.bound(); this.dirty = true; }
  flyTo(x, y, s, T = 0.55, done) { const c = this.cam; this.fly = { a: { ...c }, b: { x, y, s }, t: 0, T, done }; this.dirty = true; }
  zoomAt(X, Y, k) { if (this.busy) return; this.fly = null; const [x, y] = this.to(X, Y), c = this.cam, s = clamp(c.s * k, this.min, 7); c.x = x - (X - this.w / 2) / s; c.y = y - (Y - this.h / 2) / s; c.s = s; this.bound(); this.dirty = true; }
  down(e) { if (this.busy || e.button > 0) return; try { this.cv.setPointerCapture(e.pointerId); } catch {} this.fly = null; this.ptr.set(e.pointerId, [e.offsetX, e.offsetY]); if (this.ptr.size === 1) this.drag = { x: e.offsetX, y: e.offsetY, far: false }; else if (this.drag) this.drag.far = true; }
  move(e) {
    const p = this.ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') { const h = this.hit(e.offsetX, e.offsetY, 15); if (h !== this.hover) { this.hover = h; this.dirty = true; } this.cv.style.cursor = h ? 'pointer' : ''; } return; }
    const nx = e.offsetX, ny = e.offsetY, c = this.cam; if (this.ptr.size > 1) { const o = [...this.ptr].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(nx - o[0], ny - o[1]); this.zoomAt((nx + o[0]) / 2, (ny + o[1]) / 2, b / Math.max(20, a)); }
    if (this.drag && Math.hypot(nx - this.drag.x, ny - this.drag.y) > (e.pointerType === 'mouse' ? 4 : 9)) this.drag.far = true; if (this.drag?.far) { const k = 1 / this.ptr.size; c.x -= ((nx - p[0]) / c.s) * k; c.y -= ((ny - p[1]) / c.s) * k; this.bound(); } p[0] = nx; p[1] = ny; this.dirty = true;
  }
  up(e, t) { if (!this.ptr.delete(e.pointerId)) return; if (this.ptr.size || t === 'pointercancel' || !this.drag || this.drag.far) { if (!this.ptr.size) this.drag = null; return; } this.drag = null; const h = this.hit(e.offsetX, e.offsetY, e.pointerType === 'mouse' ? 16 : 26); this.ui.g.audio.click(); if (h) return this.pick(h); this.drop(...this.to(e.offsetX, e.offsetY)); }
  keys(e) { const s = 60, D = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.code]; if (D) { e.stopPropagation(); e.preventDefault(); this.look(this.cam.x + D[0] / this.cam.s, this.cam.y + D[1] / this.cam.s); } else if (e.key === '+' || e.key === '=') this.zoomAt(this.w / 2, this.h / 2, 1.35); else if (e.key === '-') this.zoomAt(this.w / 2, this.h / 2, 1 / 1.35); else if (e.code === 'Enter' && !e.repeat) { e.preventDefault(); this.drop(this.cam.x, this.cam.y); } }
  hit(X, Y, r) { let b = null, m = r; for (const s of this.spots) { if (!this.shown(s)) continue; const [x, y] = this.at(px(s.x), py(s.z)), d = Math.hypot(x - X, y - Y); if (d < m) { m = d; b = s; } } return b; }
  shown(s) { return !this.hide.has(s.kind) && (s === this.sel || this.region === s.region || this.km > 30 || s.kind === 'park' || (s.kind === 'peak' && s.start) || (s.kind === 'village' && this.km > 12) || ((s.kind === 'lift' || s.kind === 'piste') && this.km > 19)); }
  click(e) {
    const b = e.target.closest('button'); if (!b || this.busy) return; const D = b.dataset, a = this.ui.g.audio; if (D.mz !== undefined) { a.click(); return +D.mz ? this.flyTo(this.cam.x, this.cam.y, clamp(this.cam.s * (+D.mz > 0 ? 1.7 : 1 / 1.7), this.min, 7), 0.25) : this.flyTo(W / 2, H / 2, this.min, 0.5); }
    if (D.mk) { a.click(); this.hide.has(D.mk) ? this.hide.delete(D.mk) : this.hide.add(D.mk); b.setAttribute('aria-pressed', !this.hide.has(D.mk)); this.list(); this.dirty = true; return; }
    if (D.mr) { a.click(); this.region = this.region === D.mr ? null : D.mr; this.list(); if (this.region) { const n = this.names.find((q) => q.q.id === D.mr); this.flyTo(n.x, n.y, Math.max(this.fit * 1.75, (Math.min(this.w, this.h * 1.3) / 19 / W) * MAP[2] * 0.0531072)); } this.dirty = true; return; } if (D.ms) { a.click(); return this.pick(this.spots.find((s) => key(s) === D.ms)); } if (D.mgo !== undefined) { a.start(); a.click(); this.go(); }
  }
  pick(s) { this.sel = s; const [x, y] = this.at(px(s.x), py(s.z)), m = 70; if (x < m || y < m || x > this.w - m || y > this.h - m || this.km < 22) this.flyTo(px(s.x), py(s.z), Math.max(this.cam.s, (44 * this.cam.s) / this.km)); if (this.region !== s.region) { this.region = s.region; this.list(); } this.mark(); this.card(); this.dirty = true; }
  /** Dowolny punkt na mapie: start na najbliższym wolnym i w miarę płaskim miejscu. */
  drop(mx, my) {
    const R = relief(), x0 = ux(mx), z0 = uz(my); if (!R.inside(x0, z0, 120)) { this.ui.toast('Poza masywem', 'Wybierz miejsce bliżej środka mapy'); return; } const [x, z, yaw] = safeSpot(R, x0, z0), o = { full: true }; R.at(x, z, o); const { f: wood, g: steep } = o, q = R.near(x, z), w = q.way && q.t < 0 ? q.way : null, Z = R.zoneAt(x, z), near = this.spots.reduce((b, s) => { const d = Math.hypot(s.x - x, s.z - z); return d < b[1] ? [s, d] : b; }, [null, 1e9]);
    this.sel = spotAt(R, 'free', 'free', w ? w.name : Z ? Z.name : near[1] < 700 ? `Koło: ${near[0].name}` : R.region(x, z).name, x, z, w ? w.yaw(q.s) : yaw, `${w ? 'Na przygotowanej trasie' : wood > 0.25 ? 'W lesie' : 'Poza trasą'}, nachylenie ${Math.round((Math.atan(steep) * 180) / Math.PI)}°`); if (this.region !== this.sel.region) { this.region = this.sel.region; this.list(); } this.mark(); this.card(); this.dirty = true;
  }

  // ---------------------------------------------------------------- PANEL
  list() { const el = this.root.querySelector('.mlist'), T = el.scrollTop; el.innerHTML = REGIONS.map((q) => { const on = this.region === q.id, L = on ? this.spots.filter((s) => s.region === q.id && !this.hide.has(s.kind)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)) : []; return `<section class="${on ? 'on' : ''}"><button data-mr="${q.id}" aria-expanded="${on}"><i style="--c:${q.color}"></i><b>${q.name}</b><small>${q.diff}</small></button>${on ? `<p>${q.text}</p><div>${L.map((s) => `<button data-ms="${key(s)}" class="${this.sel && key(this.sel) === key(s) ? 'on' : ''}"><i style="--c:${this.color(s)}"></i><span>${s.name}</span><small>${FIND.includes(s.kind) && this.found(s) ? 'odkryte, ' : ''}${fmtInt(s.alt)} m</small></button>`).join('') || '<p>Wszystkie punkty tego regionu są ukryte w filtrach mapy.</p>'}</div>` : ''}</section>`; }).join(''); el.scrollTop = T; const o = el.querySelector('.on'); if (o && el.scrollHeight > el.clientHeight + 4) el.scrollTop += o.getBoundingClientRect().top - el.getBoundingClientRect().top; }
  mark() { for (const b of this.root.querySelectorAll('[data-ms]')) { const on = this.sel && b.dataset.ms === key(this.sel); b.classList.toggle('on', on); if (on) b.scrollIntoView({ block: 'nearest' }); } }
  color(s) { return s.kind === 'piste' ? COLORS[s.color][1] : KINDS[s.kind]?.[1] || '#8fd8ff'; }
  card() {
    const s = this.sel, el = this.root.querySelector('.msel'), q = REGIONS.find((r) => r.id === s.region), ride = this.ui.g.state !== 'menu', F = [s.len ? `Długość ${fmtInt(s.len)} m` : '', s.drop ? `Różnica ${fmtInt(s.drop)} m` : '', s.diff && s.kind !== 'piste' ? s.diff : ''].filter(Boolean), sel = (k, L, n) => `<label>${n}<select data-mo="${k}">${L.map(([v, t]) => `<option value="${v}" ${this.opt[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
    el.innerHTML = `<small>${ACC[s.kind]}${s.type ? `: ${s.type.toLowerCase()}` : ''}, ${q.name}</small><h2>${s.name}</h2><p>${fmtInt(s.alt)} m n.p.m. ${s.text}.${F.length ? ` ${F.join(', ')}.` : ''}</p>`.replace(/\.\./g, '.') + (ride ? '' : `<div class="mopt">${sel('weather', [['def', 'Domyślna'], ['dyn', 'Zmienna'], ...Object.entries(WEATHERS).map(([k, w]) => [k, w.name])], 'Pogoda')}${sel('time', [['def', 'Domyślna'], ...Object.entries(TIMES).map(([k, w]) => [k, w.name])], 'Pora dnia')}</div>`) + `<button class="cta" data-mgo>${ride ? 'Przenieś się tutaj' : 'Start stąd'}</button>`;
  }
  /** Start: mapa przybliża się do wybranego miejsca, w tym czasie powstaje świat, a potem kamera opada z góry za narciarza. */
  async go() {
    if (this.busy) return; this.busy = true; const s = this.sel, g = this.ui.g, o = this.opt, L = this.root.querySelector('.mapload'), bar = L.querySelector('i'), txt = L.querySelector('p'); this.root.classList.add('s-go'); L.hidden = false; txt.textContent = s.name; const t0 = performance.now(), fly = new Promise((r) => this.flyTo(px(s.x), py(s.z), 7, 1.15, r)), P = (k, t) => { bar.style.width = `${Math.round(k * 100)}%`; if (t) txt.textContent = t; };
    try {
      if (g.run && g.world.open && g.state !== 'menu') await g.jumpTo(s, P); else await g.start({ trail: 'massif', mode: 'freeride', spot: s, weather: o.weather === 'def' || o.weather === 'dyn' ? undefined : o.weather, hour: o.time === 'def' ? undefined : TIMES[o.time].hour, dynamic: o.weather === 'dyn' }, P);
      await Promise.race([fly, new Promise((r) => setTimeout(r, Math.max(0, 1300 - (performance.now() - t0))))]);
    } finally { this.busy = false; } this.ui.arrive(s);
  }

  // ---------------------------------------------------------------- RYSOWANIE
  step(now) {
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now; const f = this.fly; if (f) { f.t += dt / f.T; const k = smooth(0, 1, f.t), c = this.cam, s = Math.exp(lerp(Math.log(f.a.s), Math.log(f.b.s), k)), q = Math.abs(f.b.s / f.a.s - 1) < 0.02 ? k : sat((1 / f.a.s - 1 / s) / (1 / f.a.s - 1 / f.b.s)); c.s = s; c.x = lerp(f.a.x, f.b.x, q); c.y = lerp(f.a.y, f.b.y, q); this.bound(); this.dirty = true; if (f.t >= 1) { this.fly = null; f.done?.(); } }
    if (this.sel || this.me) this.pulse = (this.pulse || 0) + dt; if (this.dirty || (this.pulse * 20 | 0) !== this.pn) { this.pn = this.pulse * 20 | 0; this.dirty = false; if (this.cam) this.draw(); }
  }
  draw() {
    const c = this.c, K = this.cam, d = this.d, s = K.s, R = this.paths, on = (k) => !this.hide.has(k), lw = (v) => Math.max(v * 0.55, Math.min(v * 1.8, v * Math.sqrt(s / this.fit))) / s; c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#1a212c'; c.fillRect(0, 0, this.w, this.h); c.setTransform(d * s, 0, 0, d * s, d * (this.w / 2 - K.x * s), d * (this.h / 2 - K.y * s)); c.imageSmoothingEnabled = true; if (IMG) c.drawImage(s * d < 0.36 ? SMALL[1] : s * d < 0.7 ? SMALL[0] : IMG, 0, 0, W, H); c.strokeStyle = 'rgba(26,33,44,.11)'; for (let k = 2; k < 44; k += 3) { c.lineWidth = k / s; c.strokeRect(0, 0, W, H); } // miękki brzeg mapy
    if (this.region) { c.globalAlpha = 0.2; c.drawImage(this.mask[this.region], 0, 0, W, H); c.globalAlpha = 1; } c.lineCap = c.lineJoin = 'round';
    if (on('zone')) for (const { z, p, r } of R.zone) { const sel = this.sel?.kind === 'zone' && this.sel.id === z.id; c.strokeStyle = sel ? 'rgba(63,178,238,.5)' : 'rgba(63,178,238,.22)'; c.lineWidth = r * 1.7; c.stroke(p); }
    if (on('lift')) { c.setLineDash([lw(5), lw(3.4)]); for (const p of R.lift) { c.strokeStyle = '#20262f'; c.lineWidth = lw(1.9); c.stroke(p); } c.setLineDash([]); }
    for (const { w, p } of R.way) { if (!on(w.kind)) continue; const sel = this.sel?.kind === w.kind && this.sel.id === w.id; c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = lw(w.kind === 'chute' ? 3 : sel ? 8 : 5); if (w.kind === 'chute') c.setLineDash([lw(1), lw(5)]); c.stroke(p); c.strokeStyle = w.kind === 'piste' ? COLORS[w.def.color][1] : KINDS[w.kind][1]; c.lineWidth = lw(w.kind === 'park' ? 4.4 : w.kind === 'chute' ? 2.6 : sel ? 4.6 : 2.7); c.stroke(p); c.setLineDash([]); }
    c.setTransform(d, 0, 0, d, 0, 0); const used = [], F = '"Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const L = this.spots.filter((q) => this.shown(q) && q !== this.sel).map((q) => [q, ...this.at(px(q.x), py(q.z))]).filter(([, x, y]) => x > -30 && y > -30 && x < this.w + 30 && y < this.h + 30), r = clamp(6.5 + (this.km - 9) * 0.14, 6.5, 12); for (const [q, x, y] of L) this.pin(q, x, y, r, q === this.hover);
    for (const [, x, y] of L) used.push([x - r, y - r, x + r, y + r]); if (this.sel && !this.busy) { const [x, y] = this.at(px(this.sel.x), py(this.sel.z)); used.push([x - 50, y - 15, x + 50, y + 36]); }
    const Z = this.km; if (Z < 46) for (const n of this.names) { const [x0, y0] = this.at(n.x, n.y); let x = x0; const t = n.q.name.toUpperCase(); c.font = `italic 800 ${clamp(this.w / 46, 14, 21) + clamp((Z - 9) * 0.3, 0, 7)}px ${F}`; c.letterSpacing = '1px'; const q = c.measureText(t).width / 2; let y = y0, m = 1e9; if (x0 > 0 && x0 < this.w) x = clamp(x0, q + 5, Math.max(q + 5, this.w - q - 5)); for (const o of [0, -22, 22, -44, 44, -66, 66]) { let v = Math.abs(o) * 0.5; for (const u of used) v += (u[4] ? 30 : 1) * Math.max(0, Math.min(u[2], x + q) - Math.max(u[0], x - q)) * Math.max(0, Math.min(u[3], y0 + o + 13) - Math.max(u[1], y0 + o - 13)); if (v < m) { m = v; y = y0 + o; } } if (m > 2200 && this.region !== n.q.id) continue; c.lineWidth = 5; c.strokeStyle = 'rgba(7,9,13,.62)'; c.strokeText(t, x, y); c.fillStyle = this.region && this.region !== n.q.id ? 'rgba(255,255,255,.75)' : '#fff'; c.fillText(t, x, y); used.push([x - q, y - 13, x + q, y + 13, 1]); } c.letterSpacing = '0px';
    for (const [q, x, y] of L) if (q === this.hover || Z > 34 || this.region === q.region || (q.kind === 'peak' && q.start) || (q.kind === 'village' && Z > 16) || (q.kind === 'park' && Z > 14)) this.label(q.name, x, y, r, used, q === this.hover);
    if (this.sel && (this.sel.kind === 'free' || on(this.sel.kind) || this.busy)) { const [x, y] = this.at(px(this.sel.x), py(this.sel.z)), k = (this.pulse || 0) % 1.4 / 1.4; c.beginPath(); c.arc(x, y, 13 + k * 20, 0, 7); c.strokeStyle = `rgba(63,178,238,${0.9 * (1 - k)})`; c.lineWidth = 3; c.stroke(); this.pin(this.sel, x, y, 14, true); if (!this.busy) this.label(this.sel.name, x, y, 14, [], true); }
    if (this.me) { const [x, y] = this.at(px(this.me.x), py(this.me.z)), a = this.ui.g.player.yaw; c.save(); c.translate(x, y); c.rotate(Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI / 2); c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.fillStyle = '#e4002b'; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); c.fill(); c.restore(); }
  }
  pin(q, x, y, r, big) { const c = this.c, K = KINDS[q.kind], col = this.color(q), f = !FIND.includes(q.kind) || this.found(q); c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, r + 2, 0, 7); c.fillStyle = big ? '#fff' : 'rgba(7,9,13,.55)'; c.fill(); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = q.kind === 'piste' ? col : '#10151c'; c.fill(); c.strokeStyle = q.kind === 'piste' ? '#fff' : col; c.lineWidth = Math.max(1.6, r * 0.17); c.lineCap = c.lineJoin = 'round'; c.beginPath(); if (K) { K[2](c, r); if (q.kind === 'peak' && f) { c.fillStyle = col; c.fill(); } c.stroke(); } else { c.arc(0, 0, r * 0.35, 0, 7); c.fillStyle = col; c.fill(); } c.restore(); }
  label(t, x, y, r, used, force) { const c = this.c; c.font = `600 ${force ? 18 : 15}px "Barlow Condensed",sans-serif`; const w = c.measureText(t).width / 2 + 3; for (const [X, Y] of [[x, y + r + 11], [x, y - r - 11], [x + r + w + 3, y], [x - r - w - 3, y]]) { const b = [X - w, Y - 8, X + w, Y + 8]; if (!force && (b[0] < 2 || b[2] > this.w - 2 || used.some((u) => u[0] < b[2] && u[2] > b[0] && u[1] < b[3] && u[3] > b[1]))) continue; used.push(b); c.lineWidth = 4; c.strokeStyle = 'rgba(7,9,13,.8)'; c.lineJoin = 'round'; c.strokeText(t, X, Y); c.fillStyle = '#fff'; c.fillText(t, X, Y); return; } }
}
/** Te miejsca odkrywa się, dojeżdżając do nich. */
export const FIND = ['zone', 'chute', 'peak', 'park'];
