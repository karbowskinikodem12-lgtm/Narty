// PEAKLINE: menu, sklep, wygląd, kariera, wyzwania, ranking, HUD, wyniki i powiadomienia.
import { TRAILS, MODES, WEATHERS, TIMES, CAREER, CHAPTER_STARS, CAREER_EVENTS, SHOP, ACHIEVEMENTS, MEDALS, SKIN_TONES, HAIR, HAIR_COLORS, BODY, GEAR_COLORS, MISSIONS, RANKS, TRICK_BOOK, PARK_ZONES, trailById, itemById, eventTarget, medalOf, medalTargets } from './data.js';
import { profile } from './save.js';
import { Course } from './terrain.js';
import { fmtTime, fmtInt, esc, clamp, sat } from './util.js';

const FREE = (m) => m === 'freeride' || m === 'park';
const LOGO = (tag = '') => `<div class="logo ${tag}" role="img" aria-label="PEAKLINE. Find your line. Own the mountain."><svg class="mark" viewBox="0 0 132 80" aria-hidden="true"><use href="#pk-mark"/></svg><span class="word" aria-hidden="true">PE<svg viewBox="0 0 56 70"><use href="#pk-a"/></svg>KLINE</span><em aria-hidden="true">FIND YOUR LINE. OWN THE MOUNTAIN.</em></div>`;
/** Odznaka rangi: tyle szczytów, ile stopni. */
const badge = (i) => `<span class="badge r${i}" aria-hidden="true"><svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="3.2">${Array.from({ length: Math.min(4, i + 1) }, (_, k) => { const n = Math.min(4, i + 1), y = 15 + (n - 1) * 3 - k * 6; return `<path d="M5 ${y + 5} 15 ${y - 5} 25 ${y + 5}"/>`; }).join('')}${i === 4 ? '<circle cx="15" cy="27" r="1.6" fill="currentColor" stroke="none"/>' : ''}</svg></span>`;
const ICON = {
  freeride: '<path d="M8 78 44 14l14 24 10-14 34 54"/><path d="M44 14c4 30 26 22 22 44-2 10-10 14-12 20"/>', race: '<path d="M14 80V14h46l-6 14 6 14H14M66 24h36v32H60"/>', trick: '<path d="M8 76c30 0 42-8 52-30"/><circle cx="82" cy="30" r="16"/><path d="m92 14 8 8-10 4"/>',
  slalom: '<path d="M28 12v30M28 14h16v14H28M82 38v30M82 40h16v14H82M54 4c-34 26 46 40 8 78"/>', park: '<path d="M4 78h26c14 0 22-6 28-22v22M70 78V52h36v26M66 52h44"/>', career: '<path d="M36 12h40v22c0 16-10 24-20 24s-20-8-20-24zM36 18H20c0 16 6 22 18 24M76 18h16c0 16-6 22-18 24M56 58v14M38 78h36"/>',
};
const $ = (s, r = document) => r.querySelector(s);
const val = (mode, v) => (v == null ? '--' : mode === 'race' || mode === 'slalom' ? fmtTime(v) : fmtInt(v));
const stars = (n) => `<span class="stars" aria-label="${n} z 3 gwiazdek">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
const medal = (m) => `<i class="medal m${m}" title="${MEDALS[m]}"></i>`;
const maps = {};
/** Miniatura trasy rysowana z prawdziwych danych toru: przebieg i profil wysokości. */
function trailMap(t) {
  if (maps[t.id]) return maps[t.id]; const c = new Course(t), P = [], E = [], O = [], n = 70; let m = 1; for (const r of c.routes) for (let i = 0; i <= n; i++) m = Math.max(m, Math.abs(r.x((i / n) * t.len)));
  const y1 = c.y(t.len); for (let i = 0; i <= n; i++) { const d = (i / n) * t.len; P.push(`${(60 + (c.x(d) / m) * 26).toFixed(1)},${(12 + (i / n) * 106).toFixed(1)}`); E.push(`${(126 + (i / n) * 106).toFixed(1)},${(26 + (c.y(d) / y1) * 74).toFixed(1)}`); }
  for (const r of c.routes) if (c.routes.length > 1) O.push(`<polyline class="run-o" points="${Array.from({ length: n + 1 }, (_, i) => `${(60 + (r.x((i / n) * t.len) / m) * 26).toFixed(1)},${(12 + (i / n) * 106).toFixed(1)}`).join(' ')}"/>`); return (maps[t.id] = { drop: Math.round(-y1), svg: `<svg viewBox="0 0 240 130" aria-hidden="true"><polygon class="prof" points="126,118 ${E.join(' ')} 232,118"/><polyline class="edge" points="${E.join(' ')}"/>${O.join('')}<polyline class="run-b" points="${P.join(' ')}"/><polyline class="run" points="${P.join(' ')}"/><circle cx="60" cy="12" r="4"/><circle cx="60" cy="118" r="4"/></svg>` });
}

export class UI {
  constructor() {
    this.root = $('#ui'); this.screen = ''; this.sel = { mode: 'freeride', trail: 'alp1', weather: 'def', time: 'def' }; this.shopCat = 'skis'; this.lookCat = 'suits'; this.shown = 0; this.tryOn = null; this.cache = {}; this.toastQ = []; 
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; this.g.audio.start(); this.act(b.dataset.act, b.dataset.v); });
    document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && e.target.closest?.('#ui button') && !e.target.closest('button').contains(e.relatedTarget)) this.g?.audio.hover(); });
    this.root.addEventListener('input', (e) => this.onInput(e)); this.root.addEventListener('change', (e) => this.onInput(e));
    addEventListener('keydown', (e) => this.keyNav(e)); addEventListener('wheel', (e) => this.wheel(e), { passive: true }); this.dragShop();
  }
  attach(game) { this.g = game; this.applyControls(); }
  /** Ustawienia joysticka: rozmiar, strona i tryb trafiają do CSS oraz modułu sterowania. */
  applyControls() { const S = profile.d.settings; document.documentElement.style.setProperty('--ss', S.stickSize); document.body.classList.toggle('right', S.stickSide === 'right'); this.g.applyInput(); this.touchMode(); }

  /** Kółko myszy przewija menu z każdego miejsca ekranu, a listy poziome także w bok. */
  wheel(e) {
    if (e.ctrlKey || e.shiftKey || !this.screen) return; const d = e.deltaMode ? e.deltaY * 32 : e.deltaY, can = (q) => /auto|scroll/.test(getComputedStyle(q).overflowY) && q.scrollHeight > q.clientHeight + 2; if (!d || Math.abs(e.deltaX) > Math.abs(d)) return;
    for (let q = e.target; q && q !== document.body; q = q.parentElement) if (can(q)) return;
    const L = [...this.root.querySelectorAll('[data-scroll]')], v = L.filter(can).pop(); if (v) return void (v.scrollTop += d); const h = e.target.closest?.('[data-scroll], .tabs'); if (h && h.scrollWidth > h.clientWidth + 2) h.scrollLeft += d;
  }
  keyNav(e) {
    if (this.screen === 'title') { if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); this.g.audio.start(); this.show('main'); } return; }
    if (!this.screen || !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.code) || e.target.matches?.('input, select')) return;
    const L = [...this.root.querySelectorAll('button:not(:disabled), input, select')].filter((b) => b.offsetParent); if (!L.length) return; e.preventDefault(); const a = document.activeElement, i = L.indexOf(a); if (i < 0) return L[0].focus();
    const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, D = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code]; let best = null, bs = 1e9;
    for (const b of L) { if (b === a) continue; const q = b.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy, f = dx * D[0] + dy * D[1], s = Math.abs(dx * D[1]) + Math.abs(dy * D[0]); if (f < 4) continue; const k = f + s * 2.4; if (k < bs) { bs = k; best = b; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else if (D[1]) this.root.scrollBy({ top: D[1] * 140, behavior: 'smooth' });
  }
  back() { if (this.modal) return this.closeModal(); if (this.g.state === 'paused') { if (this.screen !== 'pauseScreen' && this.g.introHelp !== true) return this.showPause(true); return this.g.resume(); } if (this.g.state !== 'menu') return; if (this.screen === 'trails') this.show(this.sel.from || 'play'); else if (this.screen === 'park' && this.sel.from === 'play') { this.sel.from = 'main'; this.show('play'); } else if (this.screen !== 'main' && this.screen !== 'title') this.show('main'); }

  // ---------------------------------------------------------------- AKCJE
  act(a, v) {
    const g = this.g, au = g.audio; if (a !== 'buy') au.click();
    switch (a) {
      case 'go': if (v === 'park') this.sel.from = this.screen === 'play' ? 'play' : 'main'; return this.show(v); case 'back': return this.back();
      case 'mode': this.sel.mode = v; this.sel.from = 'play'; return this.show('trails'); case 'quick': this.sel.mode = v; this.sel.from = 'main'; return this.show('trails');
      case 'trail': this.sel.trail = v; return this.refresh('trails'); case 'weather': this.sel.weather = v; return this.refresh('trails'); case 'time': this.sel.time = v; return this.refresh('trails');
      case 'startrun': { const s = this.sel; return this.launch({ mode: s.mode, trail: s.trail, weather: s.weather === 'def' || s.weather === 'dyn' ? undefined : s.weather, hour: s.time === 'def' ? undefined : TIMES[s.time].hour, dynamic: s.weather === 'dyn' }); }
      case 'event': { const e = CAREER_EVENTS.find((x) => x.id === v); return this.launch({ mode: e.mode, trail: e.trail, weather: e.weather, hour: e.hour, event: e }); }
      case 'zone': return this.launch({ mode: 'park', trail: 'trickpark', zone: +v }); case 'mission': profile.d.mission = v; profile.save(); return this.refresh('challenges'); case 'rewind': return g.rewind();
      case 'cat': this.shopCat = v; this.tryOn = null; g.redress(); return this.refresh('shop'); case 'lcat': this.lookCat = v; return this.refresh('customize'); case 'wear': { const [c, id] = v.split(':'); profile.buyOrEquip(c, id); g.redress(); return this.refresh('customize'); } case 'item': return this.pick(v); case 'buy': return this.buy();
      case 'look': { const [k, x] = v.split(':'); profile.d.look[k] = isNaN(x) || x === '' ? x : +x; if (x === 'null') profile.d.look[k] = null; profile.save(); g.redress(); return this.refresh('customize'); }
      case 'claim': { const r = profile.claimDaily(v); if (r) { au.buy(); this.toast('Wyzwanie ukończone', `+${r.coins} monet`); this.levelToasts(r); } return this.refresh(this.screen); }
      case 'set': { const [k, x] = v.split(':'); this.setting(k, x === 'true' ? true : x === 'false' ? false : x); return this.refresh('settings'); }
      case 'resetask': return this.confirm('Usunąć cały postęp?', 'Znikną monety, wyposażenie, rekordy, kariera i osiągnięcia. Tego nie da się cofnąć.', 'Usuń postęp', () => { profile.reset(); g.redress(); this.show('main'); this.toast('Postęp usunięty', 'Zaczynasz od nowa'); });
      case 'yes': { const f = this.modal; this.modalNo = null; this.closeModal(); return f?.(); } case 'no': return this.closeModal();
      case 'pause': return g.pause(); case 'resume': g.introHelp = false; return g.resume(); case 'restart': return g.restart(); case 'again': return g.restart(); case 'camera': return g.cycleCamera(); case 'quit': return g.quit(); case 'menu': return this.toMenu(v);
      case 'next': return this.act('event', v); case 'full': if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.()?.catch(() => this.toast('Pełny ekran', 'Ta przeglądarka go nie udostępnia')); return; case 'enter': return this.show('main');
    }
  }
  onInput(e) { const t = e.target, k = t.dataset.set; if (k) { this.setting(k, +t.value); const o = t.parentElement.querySelector('output'); if (o) o.textContent = ['sens', 'trickSens', 'stickSize', 'camDist', 'camHeight'].includes(k) ? `${(+t.value).toFixed(1)}×` : `${Math.round(t.value * 100)}%`; } else if (t.id === 'pname') { profile.d.name = t.value.trim().slice(0, 16) || 'Narciarz'; if (e.type === 'change') profile.save(); } }
  setting(k, v) {
    const S = profile.d.settings, g = this.g; S[k] = v; profile.save(); if (['master', 'music', 'sfx'].includes(k)) g.audio.setVolume({ [k]: v }); if (['sens', 'assist', 'trickSens', 'deadzone', 'stickMode', 'stickSide', 'stickSize', 'touch'].includes(k)) this.applyControls(); if (k === 'deadzone') $('#dz')?.setAttribute('r', 4 + v * 44); if (k === 'fps') $('#fps').hidden = !v;
    if (k === 'quality') this.confirm('Zmienić jakość grafiki?', g.state === 'paused' ? 'Gra przeładuje się do menu głównego, a bieżący przejazd przepadnie.' : 'Gra przeładuje się, żeby zbudować świat od nowa.', 'Przeładuj', () => location.reload(), () => { S.quality = g.quality; profile.save(); this.refresh('settings'); });
  }
  async launch(cfg) {
    this.show(''); const t = trailById(cfg.trail), load = this.g.trail !== t; if (load) this.loader(true, t.name); await new Promise((r) => setTimeout(r, load ? 60 : 0));
    await this.g.start(cfg, (k, s) => this.progress(k, s)); if (load) this.loader(false); if (!profile.d.seenHelp) { profile.d.seenHelp = true; profile.save(); this.g.pause(); this.g.introHelp = true; this.show('help'); }
  }
  toMenu(v) { this.hideOverlays(); $('#hud').hidden = true; this.g.state = 'x'; this.g.run = null; this.g.showMenu(); this.show(v || 'main'); }
  loader(on, name) { const l = $('#loader'); l.classList.toggle('off', !on); if (on) { l.hidden = false; $('#load-bar').style.width = '0'; $('#load-txt').textContent = name || ''; } else setTimeout(() => { if (l.classList.contains('off')) l.hidden = true; }, 600); }
  progress(k, s) { $('#load-bar').style.width = `${Math.round(k * 100)}%`; if (s) $('#load-txt').textContent = s; }
  fade(f) { const e = $('#fade'); e.classList.add('on'); setTimeout(() => { f(); setTimeout(() => e.classList.remove('on'), 120); }, 420); }
  /** Krótkie rozjaśnienie między ujęciami w tle menu. */
  cut(f) { const e = $('#cut'); e.classList.add('on'); setTimeout(() => { f(); setTimeout(() => e.classList.remove('on'), 60); }, 300); }
  touchMode() { const s = profile.d.settings.touch, on = s === 'on' || (s === 'auto' && this.g.input.isTouch), ride = !!this.g.run && !$('#hud').hidden; $('#touch').hidden = !ride; document.body.classList.toggle('touch', on); document.body.classList.toggle('riding', ride && !this.screen); }

  // ---------------------------------------------------------------- EKRANY
  show(s) {
    this.closeModal(); const free = (x) => x === 'shop' || x === 'customize'; if (s !== 'shop' && this.tryOn) { this.tryOn = null; this.g.redress(); }
    // poprzedni ekran odjeżdża, nowy wjeżdża; przyciski działają od razu
    document.querySelectorAll('.ghost').forEach((e) => e.remove()); if (this.screen && this.screen !== s && this.root.firstChild) { const q = this.root.cloneNode(true); q.removeAttribute('id'); q.className = `ghost ${this.root.className}`; q.setAttribute('aria-hidden', 'true'); q.inert = true; document.body.append(q); q.scrollTop = this.root.scrollTop; setTimeout(() => q.remove(), 240); if (s && this.screen !== 'res') this.g.audio.swoosh?.(); }
    this.screen = s; if (!s) { this.root.innerHTML = ''; this.root.className = ''; this.touchMode(); return; }
    if (this.g.state === 'menu') this.g.showMenu(free(s) ? 'shop' : 'main'); this.root.innerHTML = this[s](); this.root.className = `s-${s} fresh`; this.root.scrollTop = 0; this.touchMode(); if (!this.g.input.isTouch) (this.root.querySelector('[autofocus]') || this.root.querySelector('nav button, .panel button'))?.focus({ preventScroll: true });
  }
  refresh(s) { if (this.screen !== s) return; const sc = [...this.root.querySelectorAll('[data-scroll]')].map((e) => [e.scrollTop, e.scrollLeft]), a = document.activeElement, key = a?.dataset?.act && `${a.dataset.act}|${a.dataset.v || ''}`, top = this.root.scrollTop; this.root.classList.remove('fresh'); this.root.innerHTML = this[s](); this.root.scrollTop = top; this.root.querySelectorAll('[data-scroll]').forEach((e, i) => sc[i] && ([e.scrollTop, e.scrollLeft] = sc[i])); if (key) [...this.root.querySelectorAll('[data-act]')].find((b) => `${b.dataset.act}|${b.dataset.v || ''}` === key)?.focus({ preventScroll: true }); }
  chip() { const l = profile.levelProgress, R = profile.rating; return `<button class="chip" data-act="go" data-v="ranking" aria-label="Profil i ranking">${badge(R.i)}<div><strong>${esc(profile.d.name)}</strong><small>${R.name}, poziom ${profile.level}</small><div class="xp" title="${fmtInt(l.have)} / ${fmtInt(l.need)} XP"><i style="width:${l.k * 100}%"></i></div></div><div class="coins"><i></i>${fmtInt(profile.d.coins)}</div></button>`; }
  head(t, sub = '') { return `<header><button class="back" data-act="back" aria-label="Wstecz"></button><div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${this.g.state === 'menu' ? this.chip() : ''}</header>`; }

  title() { return `<button class="title" data-act="enter">${LOGO('mid')}<em>${this.g.input.isTouch ? 'Dotknij, aby rozpocząć' : 'Naciśnij dowolny klawisz'}</em></button>`; }
  main() {
    const claim = profile.dailies.filter((d) => d.done && !d.claimed).length, M = [['go', 'play', 'PLAY', 'Wybierz tryb gry'], ['go', 'career', 'CAREER', `${profile.stars} z 54 gwiazdek`], ['quick', 'freeride', 'FREERIDE', 'Jedź, gdzie chcesz'], ['go', 'park', 'TRICK PARK', 'Trening trików'], ['go', 'challenges', 'CHALLENGES', `${profile.d.missions.length} z ${MISSIONS.length} wykonanych`], ['go', 'shop', 'SKI SHOP', 'Narty, kaski, stroje'], ['go', 'customize', 'CUSTOMIZE', 'Wygląd narciarza'], ['go', 'settings', 'SETTINGS', 'Grafika, dźwięk, sterowanie']];
    return `${this.chip()}<div class="mainmenu">${LOGO()}<nav aria-label="Menu główne">${M.map(([a, v, n, s], i) => `<button class="rise" style="--i:${i}" data-act="${a}" data-v="${v}" ${i ? '' : 'autofocus'}><b>${n}</b>${v === 'challenges' && claim ? `<i aria-label="Nagrody do odebrania: ${claim}">${claim}</i>` : ''}<small>${s}</small></button>`).join('')}</nav></div><div class="links"><button data-act="go" data-v="ranking">Ranking</button><button data-act="go" data-v="help">Jak grać</button></div>`;
  }
  dailyRow(d) { return `<div class="dr ${d.claimed ? 'ok' : ''}"><div><span>${d.text}</span><div class="pb"><i style="width:${(d.have / d.n) * 100}%"></i></div></div>${d.claimed ? '<em>Odebrano</em>' : d.done ? `<button data-act="claim" data-v="${d.id}">Odbierz ${d.coins}</button>` : `<em>${fmtInt(Math.floor(d.have))}/${fmtInt(d.n)}</em>`}</div>`; }
  play() {
    const K = [...Object.entries(MODES).map(([k, m]) => [k, k === 'park' ? 'go' : 'mode', m.name, m.short, m.long]), ['career', 'go', 'CAREER', 'Kariera narciarza', 'Osiemnaście zawodów w sześciu rozdziałach. Zdobywaj gwiazdki i odblokuj Orlą Grań.']];
    return `${this.head('Play', 'Wybierz tryb')}<div class="modes">${K.map(([k, a, n, sh, l], i) => `<button class="mode rise" style="--i:${i}" data-act="${a}" data-v="${k}" ${i ? '' : 'autofocus'}><svg viewBox="0 0 112 90" aria-hidden="true">${ICON[k]}</svg><b>${n}</b><strong>${sh}</strong><span>${l}</span></button>`).join('')}</div>`;
  }
  /** Trick Park: wybór strefy startowej i książka trików. */
  park() {
    const b = profile.best('park', 'trickpark'), touch = document.body.classList.contains('touch');
    return `${this.head('Trick Park', b ? `Najlepsza sesja: ${fmtInt(b)} pkt` : 'Trening bez zegara i bez mety')}<div class="parkw"><div class="zones" data-scroll>${PARK_ZONES.map((z, i) => `<button class="rise" style="--i:${i}" data-act="zone" data-v="${i}" ${i ? '' : 'autofocus'}><em>${i + 1}</em><b>${z.name}</b><span>${z.text}</span></button>`).join('')}<p class="note panel">Wybierz strefę startową. ${touch ? 'Przycisk ze strzałkami' : 'Klawisz T'} cofa Cię przed bieżącą strefę, a wyciąg wozi na górę parku.</p></div><section class="panel book" data-scroll>${TRICK_BOOK.map(([n, L]) => `<h2>${n}</h2><table><tbody>${L.map(([t, h, p]) => `<tr><td>${t}</td><td>${h}</td><td>${fmtInt(p)}</td></tr>`).join('')}</tbody></table>`).join('')}</section></div>`;
  }

  trails() {
    const s = this.sel, t = trailById(s.trail), open = profile.trailUnlocked(t), m = MODES[s.mode], best = profile.best(s.mode, t.id), map = trailMap(t), tg = FREE(s.mode) ? null : medalTargets(s.mode, t);
    const W = [['def', 'Domyślna'], ['dyn', 'Zmienna'], ...Object.entries(WEATHERS).map(([k, w]) => [k, w.name])].filter(([k]) => k !== 'dyn' || s.mode === 'freeride'), H = [['def', 'Domyślna'], ...Object.entries(TIMES).map(([k, w]) => [k, w.name])]; if (s.weather === 'dyn' && s.mode !== 'freeride') s.weather = 'def';
    return `${this.head(m.name, m.short)}<div class="trails"><div class="tlist rise" data-scroll>${TRAILS.map((x) => { const u = profile.trailUnlocked(x), b = profile.best(s.mode, x.id); return `<button class="${x.id === t.id ? 'on' : ''} ${u ? '' : 'lock'}" data-act="trail" data-v="${x.id}" aria-pressed="${x.id === t.id}"><i class="dot" style="background:${x.color}"></i><span><b>${x.name}</b><small>${u ? (b == null ? 'Jeszcze bez wyniku' : `Rekord ${val(s.mode, b)}`) : `Poziom ${x.unlock.level} lub ${x.unlock.stars} ★`}</small></span>${u && b != null && s.mode !== 'freeride' ? medal(medalOf(s.mode, x, b)) : u ? '' : '<em class="lk"></em>'}</button>`; }).join('')}</div>
      <section class="panel tdet rise" style="--i:2" data-scroll><div class="map">${map.svg}</div><div class="tt"><h2>${t.name}</h2>${open ? '<button class="cta" data-act="startrun" autofocus>Na start</button>' : ''}</div><p>${t.desc}</p>${open ? '' : `<p class="need">Trasa zablokowana. Osiągnij poziom ${t.unlock.level} (masz ${profile.level}) albo zdobądź ${t.unlock.stars} gwiazdek w karierze (masz ${profile.stars}).</p>`}<dl><div><dt>Trudność</dt><dd><i class="dot" style="background:${t.color}"></i>${t.diff}</dd></div><div><dt>Długość</dt><dd>${fmtInt(t.len)} m</dd></div><div><dt>Różnica poziomów</dt><dd>${map.drop} m</dd></div><div><dt>Twój rekord</dt><dd>${val(s.mode, best)}</dd></div></dl>
      ${tg ? `<div class="targets">${tg.map((v, i) => `<span>${medal(i + 1)}${val(s.mode, v)}</span>`).join('')}</div>` : ''}
      <fieldset><legend>Pogoda</legend>${W.map(([k, n]) => `<button class="opt ${s.weather === k ? 'on' : ''}" aria-pressed="${s.weather === k}" data-act="weather" data-v="${k}">${n}</button>`).join('')}</fieldset><fieldset><legend>Pora dnia</legend>${H.map(([k, n]) => `<button class="opt ${s.time === k ? 'on' : ''}" aria-pressed="${s.time === k}" data-act="time" data-v="${k}">${n}</button>`).join('')}</fieldset></section></div>`;
  }
  career() {
    const next = CAREER_EVENTS.find((e) => profile.eventUnlocked(e) && !profile.d.career[e.id]);
    return `${this.head('Career', `Zdobyte gwiazdki: ${profile.stars} z 54`)}<div class="chapters" data-scroll>${CAREER.map((c, i) => { const u = profile.chapterUnlocked(i), t = trailById(c.events[0].trail); return `<section class="chap rise ${u ? '' : 'lock'}" style="--i:${i}"><h2><i class="dot" style="background:${t.color}"></i>${c.name}<small>${t.name}</small></h2>${u ? '' : `<p class="need">Otwiera się po zdobyciu ${CHAPTER_STARS[i]} gwiazdek.</p>`}${c.events.map((e) => { const ok = profile.eventUnlocked({ ...e, chapter: i }), n = profile.d.career[e.id] || 0, g = medalTargets(e.mode, t, eventTarget(e)); return `<button class="ev ${n ? 'done' : ''} ${next?.id === e.id ? 'next' : ''}" data-act="event" data-v="${e.id}" ${ok ? '' : 'disabled'} ${next?.id === e.id ? 'autofocus' : ''}><span class="evm">${MODES[e.mode].name}</span><b>${e.title}</b><span>${e.text}</span><span class="evg">${g.map((v, k) => `${'★'.repeat(k + 1)} ${val(e.mode, v)}`).join('<br>')}</span>${stars(n)}</button>`; }).join('')}</section>`; }).join('')}</div>`;
  }

  // ---- sklep
  shop() {
    const C = [['skis', 'Narty'], ['helmets', 'Kaski'], ['suits', 'Stroje'], ['goggles', 'Gogle']], c = this.shopCat;
    return `${this.head('Ski Shop', 'Kliknij przedmiot, aby go przymierzyć')}<div class="shop panel rise"><div class="tabs" role="tablist">${C.map(([k, n]) => `<button role="tab" aria-selected="${k === c}" class="${k === c ? 'on' : ''}" data-act="cat" data-v="${k}">${n}</button>`).join('')}</div>${this.itemsTab(c)}</div><p class="hint">Przeciągnij, aby obrócić postać</p>`;
  }
  /** Wygląd: posiadane przedmioty oraz własne kolory stroju, sprzętu i postaci. */
  customize() {
    const C = [['suits', 'Strój'], ['helmets', 'Kask'], ['goggles', 'Gogle'], ['skis', 'Narty'], ['gear', 'Sprzęt'], ['look', 'Postać']], c = this.lookCat, L = profile.d.look, G = [null, ...GEAR_COLORS];
    const sw = (k, list, map = (x) => x) => list.map((x, i) => { const v = map(x, i); return `<button class="csw ${L[k] === v ? 'on' : ''}" aria-pressed="${L[k] === v}" aria-label="${x ? `Kolor ${i + 1}` : 'Kolor fabryczny'}" style="--a:${x || 'transparent'}" data-act="look" data-v="${k}:${v}">${x ? '' : 'Auto'}</button>`; }).join(''), op = (k, list) => list.map((x) => `<button class="opt ${L[k] === x.id ? 'on' : ''}" aria-pressed="${L[k] === x.id}" data-act="look" data-v="${k}:${x.id}">${x.name}</button>`).join(''), fs = (n, x) => `<fieldset><legend>${n}</legend>${x}</fieldset>`;
    const own = (cat) => { const l = SHOP[cat].filter((i) => profile.owns(i.id)), rest = SHOP[cat].length - l.length; return `<div class="items" style="flex:none">${l.map((i) => `<button class="item ${profile.d.equip[cat] === i.id ? 'on' : ''}" data-act="wear" data-v="${cat}:${i.id}" aria-pressed="${profile.d.equip[cat] === i.id}">${this.swatch(cat, i)}<b>${i.name}</b></button>`).join('')}</div>${rest ? `<button class="opt" style="justify-self:start" data-act="go" data-v="shop">Jeszcze ${rest} do kupienia w Ski Shop</button>` : ''}`; };
    const B = { suits: () => own('suits') + fs('Kolor kurtki', sw('jacket', G)) + fs('Kolor spodni', sw('pants', G)), helmets: () => own('helmets') + fs('Kolor kasku', sw('helmet', G)), goggles: () => own('goggles') + fs('Kolor szyby', sw('lens', G)), skis: () => own('skis') + fs('Kolor nart', sw('ski', G)), gear: () => fs('Buty, wiązania, kijki i rękawice', sw('gear', G)) + '<p class="note">Jeden kolor dla całego osprzętu. Auto przywraca kolory fabryczne.</p>',
      look: () => `<label class="fld"><span>Imię na liście startowej</span><input id="pname" maxlength="16" autocomplete="off" value="${esc(profile.d.name)}"></label>` + fs('Karnacja', sw('skin', SKIN_TONES, (x, i) => i)) + fs('Włosy', op('hair', HAIR)) + fs('Kolor włosów', sw('hairColor', HAIR_COLORS, (x, i) => i)) + fs('Sylwetka', op('body', BODY)) };
    return `${this.head('Customize', 'Zmiany widać od razu i zapisują się same')}<div class="shop panel rise"><div class="tabs" role="tablist">${C.map(([k, n]) => `<button role="tab" aria-selected="${k === c}" class="${k === c ? 'on' : ''}" data-act="lcat" data-v="${k}">${n}</button>`).join('')}</div><div class="look" data-scroll>${B[c]()}</div></div><p class="hint">Przeciągnij, aby obrócić postać</p>`;
  }
  swatch(cat, i) { if (cat === 'goggles') return `<i class="sw lens" style="--a:${i.c}"></i>`; return `<i class="sw ${cat}" style="--a:${i.c[0]};--b:${i.c[1]};--c:${i.c[2] || i.c[1]}"></i>`; }
  itemsTab(c) {
    const eq = profile.d.equip[c], id = this.tryOn || eq, it = itemById(c, id), own = profile.owns(id), cur = itemById('skis', profile.d.equip.skis), low = profile.level < it.lvl, poor = profile.d.coins < it.price;
    const ST = ['Prędkość', 'Skręt', 'Skok', 'Stabilność'];
    return `<div class="items" data-scroll>${SHOP[c].map((i) => `<button class="item ${i.id === id ? 'on' : ''}" data-act="item" data-v="${i.id}" aria-pressed="${i.id === id}">${this.swatch(c, i)}<b>${i.name}</b><small>${i.id === eq ? 'Założone' : profile.owns(i.id) ? 'Posiadane' : profile.level < i.lvl ? `Poziom ${i.lvl}` : `<i class="coin"></i>${fmtInt(i.price)}`}</small></button>`).join('')}</div>
      <div class="detail"><h2>${it.name}</h2>${it.info ? `<p>${it.info}</p>` : ''}${c === 'skis' ? `<div class="stats">${ST.map((n, k) => { const a = it.st[k], b = cur.st[k]; return `<div><span>${n}</span><div class="sb"><i style="width:${a * 10}%"></i>${a !== b ? `<u class="${a > b ? 'up' : 'dn'}" style="left:${Math.min(a, b) * 10}%;width:${Math.abs(a - b) * 10}%"></u>` : ''}</div><b>${a}</b></div>`; }).join('')}</div>` : ''}
      <button class="cta" data-act="buy" ${(!own && (low || poor)) || id === eq ? 'disabled' : ''}>${id === eq ? 'Założone' : own ? 'Załóż' : low ? `Wymaga poziomu ${it.lvl}` : poor ? `Brakuje ${fmtInt(it.price - profile.d.coins)} monet` : `Kup za ${fmtInt(it.price)}`}</button></div>`;
  }
  pick(id) { this.tryOn = id; const e = profile.d.equip; this.g.redress({ ...e, [this.shopCat]: id, look: profile.d.look }); this.refresh('shop'); }
  buy() { const id = this.tryOn || profile.d.equip[this.shopCat], r = profile.buyOrEquip(this.shopCat, id), au = this.g.audio; if (r === 'bought') { au.buy(); this.toast('Kupiono i założono', itemById(this.shopCat, id).name); this.achToasts(profile.checkAchievements()); } else if (r === 'equipped') au.click(); else au.deny(); this.tryOn = null; this.g.redress(); this.refresh('shop'); }
  dragShop() { let x = null; const g = () => this.g; addEventListener('pointerdown', (e) => { if (['shop', 'customize'].includes(this.screen) && (e.target === this.root || e.target.id === 'view')) x = e.clientX; }); addEventListener('pointermove', (e) => { if (x != null) { g().spin -= (e.clientX - x) * 0.01; x = e.clientX; } }); addEventListener('pointerup', () => (x = null)); addEventListener('pointercancel', () => (x = null)); }

  settings() {
    const S = profile.d.settings, opt = (k, list) => `<div class="seg">${list.map(([v, n]) => `<button class="opt ${String(S[k]) === String(v) ? 'on' : ''}" aria-pressed="${String(S[k]) === String(v)}" data-act="set" data-v="${k}:${v}">${n}</button>`).join('')}</div>`, rng = (k, a, b, st, f) => `<div class="rng"><input type="range" id="r-${k}" data-set="${k}" min="${a}" max="${b}" step="${st}" value="${S[k]}" aria-label="${k}"><output>${f(S[k])}</output></div>`, pc = (v) => `${Math.round(v * 100)}%`, x1 = (v) => `${(+v).toFixed(1)}×`, yn = [[true, 'Tak'], [false, 'Nie']], row = (n, d, c) => `<div class="row"><div><b>${n}</b>${d ? `<small>${d}</small>` : ''}</div>${c}</div>`;
    return `${this.head('Settings')}<div class="panel settings rise" data-scroll><h2>Grafika</h2>${row('Jakość', 'Cienie, las, poświata', opt('quality', [['low', 'Niska'], ['medium', 'Średnia'], ['high', 'Wysoka'], ['ultra', 'Ultra']]))}${row('Automatyczna rozdzielczość', 'Pilnuje płynności na słabszym sprzęcie', opt('dynamic', yn))}${row('Efekty prędkości', 'Rozmycie i smugi przy brzegach', opt('speedFx', yn))}${row('Zwolnione tempo', 'Przy dużych trikach, poza wyścigiem i slalomem', opt('slowmo', yn))}${row('Drgania kamery', '', opt('shake', yn))}${row('Licznik klatek', '', opt('fps', yn))}${row('Pełny ekran', '', '<button class="opt" data-act="full">Przełącz</button>')}
      <h2>Dźwięk</h2>${row('Głośność', '', rng('master', 0, 1, 0.05, pc))}${row('Muzyka', '', rng('music', 0, 1, 0.05, pc))}${row('Efekty', '', rng('sfx', 0, 1, 0.05, pc))}
      <h2>Joystick i triki</h2>${row('Strefa martwa', 'Wychylenie, które gra pomija', `<div class="dz"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48"/><circle id="dz" class="in" cx="50" cy="50" r="${4 + S.deadzone * 44}"/></svg>${rng('deadzone', 0.04, 0.35, 0.01, pc)}</div>`)}${row('Czułość skrętu', '', rng('sens', 0.6, 1.4, 0.1, x1))}${row('Czułość trików', 'Szybkość obrotów i salt', rng('trickSens', 0.7, 1.3, 0.1, x1))}${row('Asysta lądowania', 'Domyka obrót po puszczeniu gałki', opt('assist', yn))}
      ${row('Joystick na ekranie', 'Pływający pojawia się pod palcem', opt('stickMode', [['float', 'Pływający'], ['fixed', 'Stały']]))}${row('Strona joysticka', '', opt('stickSide', [['left', 'Lewa'], ['right', 'Prawa']]))}${row('Wielkość przycisków', '', rng('stickSize', 0.8, 1.4, 0.1, x1))}${row('Przyciski dotykowe', '', opt('touch', [['auto', 'Auto'], ['on', 'Zawsze'], ['off', 'Nigdy']]))}
      <h2>Kamera</h2>${row('Widok', 'Zmienisz go też klawiszem C', opt('camera', [['chase', 'Pościg'], ['far', 'Daleka'], ['close', 'Bliska'], ['low', 'Niska'], ['fpp', 'Z oczu']]))}${row('Odległość', '', rng('camDist', 0.7, 1.5, 0.1, x1))}${row('Wysokość', '', rng('camHeight', 0.6, 1.6, 0.1, x1))}
      ${this.g.state === 'menu' ? `<h2>Zapis gry</h2>${row('Usuń postęp', 'Zapis jest w tej przeglądarce', '<button class="opt danger" data-act="resetask">Usuń postęp</button>')}` : ''}</div>`;
  }
  challenges() {
    const D = profile.dailies, A = profile.d.achieved, M = profile.d.missions, cur = profile.mission;
    return `${this.head('Challenges', `${M.length} z ${MISSIONS.length} wyzwań, ${A.length} z ${ACHIEVEMENTS.length} osiągnięć`)}<div class="panel goals rise" data-scroll><h2>Wyzwania dnia</h2>${D.map((d) => this.dailyRow(d)).join('')}<p class="note">Nowe pojawiają się codziennie o północy.</p>
      <h2>Wyzwania trikowe</h2><p class="note">Zaliczysz je w każdym trybie. Kliknij, aby pokazać wyzwanie podczas jazdy.</p><div class="cards">${MISSIONS.map((m) => { const ok = M.includes(m.id), on = !ok && cur?.id === m.id; return `<button class="ms ${ok ? 'ok' : on ? 'cur' : ''}" data-act="mission" data-v="${m.id}" ${ok ? 'disabled' : ''} aria-pressed="${on}"><b>${m.name}</b><span>${m.text}</span><small>${ok ? 'Zaliczone' : on ? 'Wybrane' : 'Do zrobienia'}<span><i class="coin"></i>${fmtInt(m.coins)}</span></small></button>`; }).join('')}</div>
      <h2>Osiągnięcia</h2><div class="cards">${ACHIEVEMENTS.map((a) => { const ok = A.includes(a.id), v = Math.min(a.goal, profile.achievementProgress(a)); return `<div class="${ok ? 'ok' : ''}"><b>${a.name}</b><span>${a.text}</span><div class="pb"><i style="width:${ok ? 100 : (v / a.goal) * 100}%"></i></div><small>${ok ? 'Zdobyte' : `${fmtInt(Math.floor(v))} / ${fmtInt(a.goal)}`}<span><i class="coin"></i>${fmtInt(a.coins)}</span></small></div>`; }).join('')}</div></div>`;
  }
  ranking() {
    const s = profile.d.stats, R = profile.rating, K = ['race', 'slalom', 'trick', 'freeride'], N = { race: 'Race', slalom: 'Slalom', trick: 'Triki', freeride: 'Freeride' }, T = profile.d.top, list = (n, L, f) => `<section><h2>${n}</h2>${L.length ? `<ol>${L.map((x, i) => `<li><i>${i + 1}</i><b>${f(x)}</b><span>${esc(x.n)}</span></li>`).join('')}</ol>` : '<p class="note">Jeszcze pusto. Pierwszy wynik trafi tu po przejeździe.</p>'}</section>`;
    return `${this.head('Ranking', 'Twoje wyniki zapisane na tym urządzeniu')}<div class="panel rank rise" data-scroll><div class="rtop">${badge(R.i)}<div><h2>${R.name}</h2><p>${fmtInt(R.sum)} punktów rangi${R.next ? `, do ${R.next[0]} brakuje ${fmtInt(R.next[1] - R.sum)}` : ', najwyższa ranga'}</p></div></div><div class="rsteps">${RANKS.map(([n, v], i) => `<span class="${i <= R.i ? 'on' : ''}">${n}<small>${fmtInt(v)}</small></span>`).join('')}</div>
      <h2>Z czego składa się ranga</h2>${R.rows.map((r) => `<div class="rr"><span>${r.name}</span><div class="pb"><i style="width:${(r.p / r.max) * 100}%"></i></div><b>${fmtInt(r.p)}</b></div>`).join('')}
      <div class="tops">${list('Najlepsze wyniki', T.score, (x) => fmtInt(x.v))}${list('Najlepsze triki', T.trick, (x) => fmtInt(x.v))}${list('Najdłuższe combo', T.combo, (x) => `${x.v} ${x.v < 5 ? 'triki' : 'trików'}`)}</div>
      <h2>Statystyki</h2><div class="sum">${[['Najlepszy wynik', fmtInt(s.bestScore)], ['Najlepszy trik', fmtInt(s.bestTrick)], ['Najdłuższe combo', fmtInt(s.bestCombo)], ['Najwyższa prędkość', `${fmtInt(s.topSpeed)} km/h`], ['Największy skok', `${fmtInt(s.bestJump)} m`], ['Najdłuższy lot', `${s.maxAir.toFixed(1)} s`], ['Ukończone zjazdy', fmtInt(s.runs)], ['Przejechane', `${s.km.toFixed(1)} km`], ['Wylądowane triki', fmtInt(s.tricks)], ['Salta', fmtInt(s.flips)], ['Przejazdy wyciągiem', fmtInt(s.lifts)], ['Upadki', fmtInt(s.crashes)]].map(([n, v]) => `<div><b>${v}</b><span>${n}</span></div>`).join('')}</div>
      <h2>Rekordy tras</h2><table><thead><tr><th>Trasa</th>${K.map((k) => `<th>${N[k]}</th>`).join('')}</tr></thead><tbody>${TRAILS.map((t) => `<tr><td><i class="dot" style="background:${t.color}"></i>${t.name}</td>${K.map((k) => { const b = profile.best(k, t.id); return `<td data-l="${N[k]}">${b != null && k !== 'freeride' ? medal(medalOf(k, t, b)) : ''}${val(k, b)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  help() {
    const t = document.body.classList.contains('touch'), P = this.g.state === 'paused' && this.g.introHelp, X = (x, y, a, b) => `<text x="${x}" y="${y}">${a}</text><text class="t2" x="${x}" y="${y + 14}">${b}</text>`;
    const K = t ? [['SKOK', 'Wybicie, a w powietrzu chwyt: przytrzymaj i wskaż kierunek'], ['Drugi palec', 'Obrót kamery po wolnej stronie ekranu']] : [['W A S D', 'Joystick na klawiaturze, działają też strzałki i pad'], ['Mysz', 'Przeciągnij lewym przyciskiem: joystick, prawym: kamera'], ['Spacja', 'Wybicie, a w powietrzu chwyt: przytrzymaj i wskaż kierunek'], ['T', 'Trick Park: powrót przed strefę'], ['R', 'Restart trasy'], ['C', 'Zmiana kamery'], ['Esc', 'Pauza']];
    return `${P ? '<header><div><h1>Jak grać</h1></div></header>' : this.head('Jak grać')}<div class="panel help rise" data-scroll><div class="wheel"><svg viewBox="-22 0 294 212" role="img" aria-label="Joystick w powietrzu: od siebie frontflip, do siebie backflip, w lewo i w prawo obroty, po skosie kombinacje"><circle cx="125" cy="112" r="62" fill="#ffffff10" stroke="#fff" stroke-width="1.5"/><circle cx="125" cy="112" r="23" fill="#fff"/><path d="M125 60v20M125 144v20M73 112h20M157 112h20" stroke="#8fd8ff" stroke-width="3"/>${X(125, 24, 'FRONTFLIP', 'od siebie')}${X(125, 194, 'BACKFLIP', 'do siebie')}${X(18, 108, '360 W LEWO', 'w lewo')}${X(232, 108, '360 W PRAWO', 'w prawo')}</svg><div><h2>Jeden joystick do wszystkiego</h2><ul><li>Na śniegu: w bok skręcasz, od siebie przyspieszasz w pozycji zjazdowej, do siebie hamujesz.</li><li>W powietrzu: kierunek wybiera trik, a mocniejsze wychylenie kręci szybciej. Skosy łączą salto z obrotem.</li><li>Puść joystick, żeby zatrzymać obrót przed lądowaniem.</li></ul></div></div>
      <h2>${t ? 'Przyciski' : 'Klawisze'}</h2><div class="keys">${K.map(([k, d]) => `<div><kbd>${k}</kbd><span>${d}</span></div>`).join('')}</div><h2>Combo</h2><ul><li>Każdy kolejny inny trik podnosi mnożnik, najwyżej do ×8. Punkty czekają w puli i wpadają po kilku sekundach spokojnej jazdy.</li><li>Upadek kasuje pulę. Powtórki dają mniej punktów i nie podnoszą mnożnika.</li><li>Wybicie tuż przy krawędzi hopy daje więcej wysokości.</li></ul>${P ? '<button class="cta" data-act="resume" autofocus>Jedziemy</button>' : ''}</div>`;
  }
  pauseScreen() { const g = this.g, m = g.cfg?.mode, f = FREE(m); return `<div class="pause panel"><h1>Pauza</h1><nav><button data-act="resume" autofocus><b>Wznów</b></button><button data-act="restart"><b>${m === 'park' ? 'Od początku strefy' : 'Restart trasy'}</b></button><button data-act="go" data-v="settings"><b>Ustawienia</b></button><button data-act="go" data-v="help"><b>Jak grać</b></button><button data-act="quit"><b>${f ? 'Zakończ i odbierz nagrodę' : 'Wyjdź do menu'}</b></button></nav></div>`; }
  showPause(on) { if (on) { this.show('pauseScreen'); this.root.className = 's-pause'; } else this.show(''); }

  results(r) {
    $('#touch').hidden = true; this.res = r; const ev = r.event, i = ev ? CAREER_EVENTS.findIndex((e) => e.id === ev.id) : -1, nx = ev && CAREER_EVENTS[i + 1] && profile.eventUnlocked(CAREER_EVENTS[i + 1]) ? CAREER_EVENTS[i + 1] : null, L = profile.levelProgress, T = r.mode === 'race' || r.mode === 'slalom', R = r.run;
    const H = FREE(r.mode) ? 'Koniec jazdy' : r.medal ? MEDALS[r.medal] : 'Bez medalu', delta = r.rec.old != null ? (T ? `${r.val < r.rec.old ? '−' : '+'}${Math.abs(r.val - r.rec.old).toFixed(2)} s do rekordu` : `${r.val >= r.rec.old ? '+' : '−'}${fmtInt(Math.abs(r.val - r.rec.old))} do rekordu`) : r.mode === 'park' ? 'Pierwsza sesja w parku' : 'Pierwszy wynik na tej trasie';
    const F = [r.mode === 'race' ? ['Miejsce', `${R.pos}. z 6`] : r.mode === 'slalom' ? ['Bramki', `${R.hit} z ${R.hit + R.missed}`] : FREE(r.mode) ? ['Zjazdy', R.laps + (R.lastD > 200 ? 1 : 0)] : ['Triki', R.tricks], ['Maks. prędkość', `${Math.round(R.top)} km/h`], T ? ['Punkty', fmtInt(R.score)] : ['Najlepszy trik', R.bestTrick ? fmtInt(R.bestTrick) : '--'], ['Najdłuższe combo', R.bestCombo || '--'], ['Największy skok', R.bestJump > 3 ? `${Math.round(R.bestJump)} m` : '--'], ['Upadki', R.crashes], ['W powietrzu', `${R.airSum.toFixed(1)} s`]];
    this.screen = 'res'; document.body.classList.remove('riding'); this.root.className = 's-results'; this.root.innerHTML = `<div class="panel res"><div class="rhead">${FREE(r.mode) ? '' : `<div class="bigmedal m${r.medal}"></div>`}<div><h1>${H}</h1><p>${ev ? `${ev.title}, ${r.trail.name}` : r.mode === 'park' ? 'Trick Park' : `${MODES[r.mode].name}, ${r.trail.name}`}</p></div></div>
      <div class="big"><b>${val(r.mode, r.val)}</b><span class="${r.isRec ? 'rec' : ''}">${r.isRec && r.rec.old != null ? 'Nowy rekord, ' : ''}${delta}</span></div>${r.mode === 'slalom' && R.pen ? `<p class="note">W tym ${R.pen} s kary za ominięte bramki.</p>` : ''}${R.bestName && !T ? `<p class="note">${R.bestName}</p>` : ''}
      ${r.targets ? `<div class="targets">${r.targets.map((v, k) => `<span class="${r.medal > k ? 'on' : ''}">${medal(k + 1)}${val(r.mode, v)}</span>`).join('')}</div>` : ''}<dl>${F.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <div class="rew">${r.rows.map(([n, c, x]) => `<div><span>${n}</span><span>+${c}<i class="coin"></i></span><span>+${x} XP</span></div>`).join('')}<div class="tot"><span>Razem</span><span>+${fmtInt(r.coins)}<i class="coin"></i></span><span>+${fmtInt(r.xp)} XP</span></div></div>
      <div class="lvlrow"><div class="lvl">${profile.level}</div><div class="xp"><i id="xpbar" style="width:${(r.up.ups.length ? 0 : r.before.k) * 100}%"></i></div><small>${fmtInt(L.need - L.have)} XP do poziomu ${profile.level + 1}</small></div>
      <div class="btns">${nx ? `<button class="cta" data-act="next" data-v="${nx.id}" autofocus>Następne zawody</button>` : ''}<button class="${nx ? 'opt' : 'cta'}" data-act="again" ${nx ? '' : 'autofocus'}>Jeszcze raz</button><button class="opt" data-act="menu" data-v="${ev ? 'career' : 'main'}">${ev ? 'Kariera' : 'Menu'}</button></div></div>`;
    setTimeout(() => { const b = $('#xpbar'); if (b) b.style.width = `${L.k * 100}%`; }, 350); if (!this.g.input.isTouch) $('.res [autofocus]')?.focus({ preventScroll: true }); $('#hud').hidden = true; this.levelToasts(r.up); this.achToasts(r.ach);
  }
  levelToasts(u) { for (const x of u.ups) this.toast(`Poziom ${x.level}`, `+${x.bonus} monet`); for (const t of u.trails) this.toast('Nowa trasa', t.name); }
  achToasts(L) { for (const a of L) this.toast(`Osiągnięcie: ${a.name}`, `+${a.coins} monet`); }
  confirm(t, p, yes, f, no) { this.modal = f; this.modalNo = no; const d = document.createElement('div'); d.className = 'modal'; d.innerHTML = `<div class="panel" role="alertdialog" aria-label="${t}"><h2>${t}</h2><p>${p}</p><div class="btns"><button class="cta" data-act="yes">${yes}</button><button class="opt" data-act="no">Anuluj</button></div></div>`; document.body.append(d); $('.cta', d).focus(); }
  closeModal() { const n = this.modalNo; $('.modal')?.remove(); this.modal = this.modalNo = null; n?.(); }

  // ---------------------------------------------------------------- HUD
  rideStart(g) {
    this.show(''); this.cache = {}; this.shown = 0; $('#hud').hidden = false; $('#hud').classList.remove('lifting'); $('#lifth').hidden = true; const m = g.run.mode; $('#hud').dataset.mode = m; $('#h-time').hidden = FREE(m); for (const k of ['#tricks', '#big']) $(k).innerHTML = ''; $('#count').textContent = ''; $('#live').className = 'off'; $('#chain').hidden = true; this.chainKey = null; clearTimeout(this.liveT);
    $('#rec').textContent = m === 'race' || m === 'slalom' ? (g.record ? `Rekord ${val(m, g.record)}` : `Złoto ${val(m, g.run.target)}`) : m === 'trick' ? `Złoto ${fmtInt(g.run.target)} pkt` : '';
    $('#prog-dots').innerHTML = '<i></i>'.repeat(m === 'race' ? 5 : 0) + (m === 'park' ? PARK_ZONES.slice(1).map((z) => `<i class="z" style="--p:${(z.d / g.trail.len) * 100}%"></i>`).join('') : ''); this.dots = m === 'race' ? [...$('#prog-dots').children] : []; this.info(); this.touchMode();
  }
  put(id, v) { if (this.cache[id] !== v) { this.cache[id] = v; $(`#${id}`).textContent = v; } }
  /** Dolny pasek: co jest teraz do zrobienia. */
  info() {
    const g = this.g, r = g.run, c = $('#chal'), q = profile.mission; if (!r) return; const mis = q ? `<b>${q.name}</b> ${q.text}` : 'Wszystkie wyzwania trikowe zaliczone', cr = r.crystals ? `<i class="cr" style="margin-left:14px"></i>${r.crystals}` : '';
    c.innerHTML = r.mode === 'race' ? `<b>${r.pos}. miejsce</b> z 6` : r.mode === 'slalom' ? `<b>${r.hit}</b> bramek${r.missed ? `, ominięte ${r.missed} (+${r.missed * 2} s)` : ''}` : r.mode === 'trick' && g.cfg.event ? `<b>${g.cfg.event.title}</b> zdobądź ${fmtInt(r.target)} pkt` : mis + cr;
  }
  hud(g) {
    const r = g.run, P = g.player, C = P.chain, bar = (id, k) => { const v = Math.round(k * 200); if (this.cache[id] !== v) { this.cache[id] = v; $(id).style.transform = `scaleX(${v / 200})`; } };
    this.put('kmh', String(Math.round(P.kmh))); if (this.shown !== r.score) { const d = r.score - this.shown; this.shown = Math.abs(d) < 12 ? r.score : Math.round(this.shown + d * 0.16); this.put('score', fmtInt(this.shown)); } if (!FREE(r.mode)) this.put('time', r.mode === 'trick' ? fmtTime(Math.max(0, 120 - r.t)) : fmtTime(r.t + r.pen));
    bar('#spd', clamp(P.kmh / 150, 0, 1));
    const mult = C ? P.combo : 1; if (this.cache.mu !== mult) { const up = mult > (this.cache.mu || 1), e = $('#combo'); this.cache.mu = mult; this.put('cm', String(mult).replace('.', ',')); e.classList.toggle('on', mult > 1); e.classList.remove('hit'); if (up) { void e.offsetWidth; e.classList.add('hit'); } }
    const key = C ? C.list.length : 0; if (this.chainKey !== key) { this.chainKey = key; $('#chain').hidden = !C; if (C) { const L = C.list.slice(-4); $('#chain p').textContent = `${C.list.length > 4 ? '… → ' : ''}${L.join(' → ')}`; } } if (C) bar('#chain .meter i', P.air ? 1 : clamp(P.comboT / 5.5, 0, 1));
    const p = Math.round(sat(-P.pos.z / g.trail.len) * 1000) / 10; if (this.cache.p !== p) { this.cache.p = p; $('#prog').style.setProperty('--p', `${p}%`); } if (this.dots.length) { g.crowd.rivals.forEach((n, i) => { this.dots[i].style.setProperty('--p', `${sat(n.d / g.trail.len) * 100}%`); }); if (this.cache.pos !== r.pos && r.t > 0) { this.cache.pos = r.pos; this.info(); } }
  }
  count(t) { const c = $('#count'); c.textContent = t; c.classList.remove('go'); void c.offsetWidth; if (t) c.classList.add('go'); }
  /** Karta triku po prawej: nazwa, punkty i mnożnik, który dostanie po lądowaniu. */
  liveCard(a, pts, mult, cls) { this.put('lt', a); this.put('lp', pts ? `+${fmtInt(Math.round(pts / 10) * 10)}` : ''); this.put('lm', pts ? `×${String(mult).replace('.', ',')}` : ''); if ($('#live').className !== cls) $('#live').className = cls; }
  trickLive(t) { if (!t?.title) { if (this.liveOn) { this.liveOn = false; clearTimeout(this.liveT); $('#live').className = 'off'; } return; } this.liveOn = true; clearTimeout(this.liveT); const C = this.g.player.chain; this.liveCard(t.title, t.pts, Math.min(8, 1 + Math.max(0, (C?.n || 0) + (t.n || 1) - 1) * 0.5), ''); }
  trickDone(t) { this.liveOn = false; this.liveCard(t.title, t.pts, t.mult, 'off'); void $('#live').offsetWidth; $('#live').className = 'done'; clearTimeout(this.liveT); this.liveT = setTimeout(() => { $('#live').className = 'off'; }, 1900); const L = t.perfect ? 'Idealne lądowanie' : t.sketchy ? 'Lądowanie na styk' : t.repeat ? 'Powtórka' : ''; if (L) this.pop(L, t.repeat ? 'mniej punktów' : '', t.perfect ? 'perfect' : ''); }
  /** Duży trik: napis przez środek, promienie i lodowy błysk. */
  big(a, p) { const e = document.createElement('div'), T = $('#big'), f = $('#flash'); e.className = 'bigt'; e.innerHTML = '<b></b><span></span>'; $('b', e).textContent = a; $('span', e).textContent = `+${fmtInt(p)}`; T.replaceChildren(e); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); setTimeout(() => e.remove(), 1700); }
  bank(b) { if (b.n > 1) this.pop(`Combo ${b.n}`, `+${fmtInt(b.total)}`, 'bank'); const s = $('#score'); s.classList.remove('up'); void s.offsetWidth; s.classList.add('up'); }
  lost(why, n) { this.pop(why, n ? `−${fmtInt(n)}` : '', 'bad'); }
  missionDone(m) { this.toast(`Wyzwanie: ${m.name}`, `+${fmtInt(m.coins)} monet`); this.info(); }
  zone(z) { this.toast(z.name, ''); }
  lift(on) { $('#hud').classList.toggle('lifting', !!on); const h = $('#lifth'); h.hidden = !on; if (on) h.textContent = document.body.classList.contains('touch') ? 'Jedziesz na szczyt. SKOK pomija przejazd.' : 'Jedziesz na szczyt. Spacja pomija przejazd.'; }
  pop(a, b, cls = '', c = '') { const e = document.createElement('div'); e.className = `pop ${cls}`; e.innerHTML = `<b></b>${b ? '<span></span>' : ''}${c ? '<small></small>' : ''}`; $('b', e).textContent = a; if (b) $('span', e).textContent = b; if (c) $('small', e).textContent = c; const T = $('#tricks'); T.prepend(e); while (T.children.length > 3) T.lastChild.remove(); setTimeout(() => e.remove(), 2400); }
  crystal() { this.info(); }
  gate(h, m, ok) { this.info(); if (ok === false) this.pop('Ominięta bramka', '+2 s', 'bad'); }
  split(i, t, d) { this.pop(`Międzyczas ${i}`, fmtTime(t), d == null ? '' : d <= 0 ? 'perfect' : 'bad', d == null ? '' : `${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)} s`); }
  hideOverlays() { this.show(''); $('#tricks').innerHTML = $('#big').innerHTML = ''; }
  toast(a, b) {
    const cur = $('#toasts .toast:last-child'), same = this.toastQ.find((t) => t[0] === a && a === 'Kamera');
    if (a === 'Kamera' && cur && $('b', cur).textContent === a) { $('span', cur).textContent = b; return; } if (same) { same[1] = b; return; }
    this.toastQ.push([a, b]); if (!this.toasting) this.nextToast(); }
  nextToast() { if (this.toastQ.length && $('#big').firstChild) { this.toasting = true; setTimeout(() => this.nextToast(), 250); return; } const t = this.toastQ.shift(); this.toasting = !!t; if (!t) return; const e = document.createElement('div'); e.className = 'toast'; e.innerHTML = '<b></b><span></span>'; $('b', e).textContent = t[0]; $('span', e).textContent = t[1]; $('#toasts').append(e); setTimeout(() => { e.remove(); this.nextToast(); }, this.toastQ.length > 2 ? 1500 : 2300); }
}
