// Profil gracza w localStorage: postęp, zakupy, rekordy, statystyki, ustawienia.
import { TRAILS, TRACKS, SHOP, CAREER, CAREER_EVENTS, CHAPTER_STARS, ACHIEVEMENTS, DAILIES, MISSIONS, RATING, START_GEAR, itemById, perksOf, setPrice, rankOf, levelFromXp, levelXp } from './data.js';
import { rng, hashStr } from './util.js';

const KEY = 'peakline-v2', OLD = 'extreme-ski-resort-v1'; // stary klucz: tylko do przeniesienia zapisu
const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/** Domyślne ustawienia kamer; ten sam zestaw przywraca przycisk w ustawieniach. Pola widzenia to szerokość obrazu w stopniach na ekranie 16:9. */
export const CAM_DEFAULTS = { povFov: 116, camFov: 86, camSens: 1, camShake: 1, camTilt: 1, camDist: 1, camHeight: 1, camStab: 0.75, povLens: 0.5, povTrick: 'real' };

const fresh = () => ({
  name: 'Narciarz', xp: 0, coins: 300,
  owned: Object.values(START_GEAR),
  equip: { ...START_GEAR },
  look: { skin: 1, hair: 'none', hairColor: 1, body: 'norm', jacket: null, pants: null, gear: null, ski: null, helmet: null, lens: null },
  records: {}, ghosts: {}, splits: {}, career: {}, achieved: [],
  stats: { runs: 0, topSpeed: 0, tricks: 0, flips: 0, maxSpin: 0, maxAir: 0, golds: 0, medals: 0, cleanSlaloms: 0, wins: 0, crystals: 0, km: 0, crashes: 0, maxCombo: 0, points: 0, airTime: 0, gates: 0, bestScore: 0, bestTrick: 0, bestTrickName: '', bestCombo: 0, bestComboPts: 0, bestJump: 0, bestHeight: 0, lifts: 0, slides: 0, grabs: 0 },
  top: { score: [], trick: [], combo: [] }, missions: [], mission: null, found: [], clues: [], secrets: {}, outfits: [],
  daily: { day: '', base: {}, claimed: [] },
  settings: { quality: touch ? 'medium' : 'high', master: 0.8, music: 0.5, sfx: 0.9, camera: 'chase', camTp: 'chase', filmShot: 'auto', ...CAM_DEFAULTS, sens: 1, trickSens: 1, deadzone: 0.06, stickCurve: 1.2, stickMode: 'float', stickSide: 'left', stickSize: 1, assist: 'medium', slowmo: false, feel: 2, touch: 'auto', speedFx: true, dynamic: true, fps: false, physView: false },
  seenHelp: false,
});

const merge = (base, over) => {
  for (const k in over) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') merge(base[k], over[k]);
    else if (over[k] !== undefined) base[k] = over[k];
  }
  return base;
};

/** Dawniej strój był jednym przedmiotem. Teraz to osobna kurtka i spodnie, więc każdy kupiony strój zamienia się w obie części. */
function split(d) {
  const two = (u) => { const n = u.slice(1); return ['j' + n, n === '0' ? 'p0' : 'pt' + n]; }, e = d.equip; if (e.suits) { [e.jackets, e.pants] = two(e.suits); delete e.suits; }
  d.owned = [...new Set([...Object.values(START_GEAR), ...d.owned.flatMap((id) => (/^u\d$/.test(id) ? two(id) : [id]))])]; for (const k in START_GEAR) if (!d.owned.includes(e[k])) e[k] = START_GEAR[k];
}

export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

class Profile {
  constructor() {
    this.d = fresh();
    try { const s = localStorage.getItem(KEY) || localStorage.getItem(OLD); if (s) { const o = JSON.parse(s), S = o.settings; if (S && !(S.feel >= 2)) { if (S.deadzone === 0.12) delete S.deadzone; delete S.slowmo; delete S.feel; } if (S && typeof S.assist === 'boolean') S.assist = S.assist ? 'medium' : 'off'; /* dawniej asysta była tylko włączona albo wyłączona */ if (S && 'shake' in S) { if (S.shake === false) S.camShake = 0; delete S.shake; } /* dawniej drgania kamery miały tylko włącznik */ merge(this.d, o); split(this.d); } } catch { /* brak pamięci: gramy bez zapisu */ }
    this.rollDaily();
  }
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.d)); }
    catch { this.d.ghosts = {}; try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { /* tryb prywatny */ } }
  }
  reset() { const s = this.d.settings; this.d = fresh(); this.d.settings = s; this.rollDaily(); this.save(); }

  get level() { return levelFromXp(this.d.xp); }
  get levelProgress() { const l = this.level, a = levelXp(l), b = levelXp(l + 1); return { have: this.d.xp - a, need: b - a, k: (this.d.xp - a) / (b - a) }; }
  get stars() { return CAREER_EVENTS.reduce((s, e) => s + (this.d.career[e.id] || 0), 0); }
  trailUnlocked(t) { return this.level >= t.unlock.level || this.stars >= t.unlock.stars; }
  /** Gwiazdki zdobyte na jednej mapie kariery: każda mapa ma własne progi. */
  starsOn(map) { return CAREER_EVENTS.reduce((s, e) => s + (CAREER[e.chapter].map === map ? this.d.career[e.id] || 0 : 0), 0); }
  chapterUnlocked(i) { const c = CAREER[i]; return this.starsOn(c.map) >= (c.need ?? CHAPTER_STARS[i]); }
  /** Odkryte sekretne trasy. */
  get secretCount() { return this.d.found.filter((k) => k.startsWith('secret:')).length; }
  eventUnlocked(e) {
    if (e.secret) return this.d.found.includes(`secret:${e.secret}`); if (!this.chapterUnlocked(e.chapter)) return false;
    const list = CAREER[e.chapter].events, i = list.findIndex((x) => x.id === e.id);
    return i === 0 || (this.d.career[list[i - 1].id] || 0) > 0;
  }

  owns(id) { return this.d.owned.includes(id); }
  /** Kupuje lub zakłada przedmiot. Zwraca opis wyniku. */
  buyOrEquip(cat, id) {
    const it = SHOP[cat].find((i) => i.id === id);
    if (!it) return 'none';
    if (!this.owns(id)) {
      if (it.sec && this.secretCount < it.sec) return 'secret';
      if (this.level < it.lvl) return 'level';
      if (this.d.coins < it.price) return 'coins';
      this.d.coins -= it.price; this.d.owned.push(id);
      this.d.equip[cat] = id; this.save();
      return 'bought';
    }
    this.d.equip[cat] = id; this.save();
    return 'equipped';
  }

  /** Kupuje brakujące części kompletu w niższej cenie i od razu go zakłada. */
  buySet(s) {
    const miss = Object.entries(s.parts).filter(([, id]) => !this.owns(id)).map(([k, id]) => itemById(k, id)), price = setPrice(s, this.d.owned); if (miss.some((i) => i.sec && this.secretCount < i.sec)) return 'secret'; if (miss.some((i) => this.level < i.lvl)) return 'level'; if (this.d.coins < price) return 'coins';
    this.d.coins -= price; this.d.owned.push(...miss.map((i) => i.id)); Object.assign(this.d.equip, s.parts); this.save(); return miss.length ? 'bought' : 'equipped';
  }
  /** Premie z założonego wyposażenia. */
  get perks() { return perksOf(this.d.equip); }
  /** Dodaje XP i zwraca listę nowych poziomów oraz odblokowanych tras. */
  addXp(n) {
    const before = this.level, locked = [...TRAILS, ...TRACKS].filter((t) => !this.trailUnlocked(t));
    this.d.xp += Math.round(n);
    const ups = [];
    for (let l = before + 1; l <= this.level; l++) { const bonus = 100 + l * 50; this.d.coins += bonus; ups.push({ level: l, bonus }); }
    return { ups, trails: locked.filter((t) => this.trailUnlocked(t)) };
  }

  recKey(mode, trail) { return `${mode}:${trail}`; }
  best(mode, trail) { return this.d.records[this.recKey(mode, trail)] ?? null; }
  /** Zapisuje wynik, jeżeli jest lepszy. */
  submit(mode, trail, v) {
    const k = this.recKey(mode, trail), old = this.d.records[k];
    const better = old == null || (mode === 'race' || mode === 'slalom' ? v < old : v > old);
    if (better) this.d.records[k] = v;
    return { better: better && old != null, first: old == null, old };
  }

  // ---- ranking i wyzwania trikowe
  /** Wpisuje wynik na lokalną listę pięciu najlepszych. */
  top(kind, v, name) { if (!v) return; const L = this.d.top[kind]; if (kind === 'trick' && L.some((x) => x.n === name && x.v >= v)) return; if (kind === 'trick') { const i = L.findIndex((x) => x.n === name); if (i >= 0) L.splice(i, 1); } L.push({ v: Math.round(v), n: name, t: today() }); L.sort((a, b) => b.v - a.v); L.length = Math.min(5, L.length); }
  get rating() { const s = this.d.stats, x = { ...s, stars: this.stars, missions: this.d.missions.length }; let sum = 0; const rows = RATING.map((r) => { const p = Math.round(Math.min(r.max, Math.max(0, r.f(x[r.k] || 0)))); sum += p; return { ...r, v: x[r.k] || 0, p }; }); return { rows, sum, ...rankOf(sum) }; }
  get mission() { const M = MISSIONS.filter((m) => !this.d.missions.includes(m.id)); return M.find((m) => m.id === this.d.mission) || M[0] || null; }
  completeMission(m) { if (this.d.missions.includes(m.id)) return null; this.d.missions.push(m.id); this.d.coins += m.coins; if (this.d.mission === m.id) this.d.mission = null; const r = this.addXp(Math.round(m.coins * 0.6)); this.save(); return r; }

  // ---- wyzwania dzienne: postęp to różnica liczników od początku dnia
  rollDaily() {
    const day = today();
    if (this.d.daily.day !== day) { this.d.daily = { day, base: { ...this.d.stats }, claimed: [] }; }
  }
  get dailies() {
    this.rollDaily();
    const r = rng(hashStr('peakline' + this.d.daily.day)), pool = [...DAILIES], out = [];
    for (let i = 0; i < 3; i++) {
      const d = pool.splice(Math.floor(r() * pool.length), 1)[0], tier = Math.min(2, Math.floor(this.level / 6)), n = d.n[tier];
      const have = Math.min(n, Math.max(0, (this.d.stats[d.stat] || 0) - (this.d.daily.base[d.stat] || 0)));
      out.push({ id: d.id, text: d.text.replace('{n}', n.toLocaleString('pl-PL')), n, have, coins: Math.round(d.coins * (1 + tier * 0.6)), done: have >= n, claimed: this.d.daily.claimed.includes(d.id) });
    }
    return out;
  }
  claimDaily(id) {
    const d = this.dailies.find((x) => x.id === id);
    if (!d || !d.done || d.claimed) return 0;
    this.d.daily.claimed.push(id); this.d.coins += d.coins; const r = this.addXp(120); this.save();
    return { coins: d.coins, ...r };
  }

  /** Sprawdza osiągnięcia; nowe dopisuje i wypłaca nagrodę. */
  checkAchievements() {
    const ctx = this.context;
    const got = [];
    for (const a of ACHIEVEMENTS) if (!this.d.achieved.includes(a.id) && a.v(this.d.stats, ctx) >= a.goal) { this.d.achieved.push(a.id); this.d.coins += a.coins; got.push(a); }
    if (got.length) this.save();
    return got;
  }
  achievementProgress(a) { return a.v(this.d.stats, this.context); }
  get context() { return { owned: this.d.owned, trailCount: TRAILS.filter((t) => this.trailUnlocked(t)).length, starCount: this.stars, secretCount: this.secretCount, secretDone: Object.keys(this.d.secrets).length, oberland: this.starsOn('oberland') }; }
}

export const profile = new Profile();
