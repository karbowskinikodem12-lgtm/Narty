// Cała zawartość gry: trasy, pogoda, sklep, kariera, osiągnięcia, wyzwania.
import { TRACKS, SECRET_TRACKS, OBERLAND_CAREER, SECRET_CAREER } from './tracks.js';
export { TRACKS, SECRET_TRACKS };

// Kurort Kleinalp: jeden teren, trzy trasy (route) i działający wyciąg.
const ALP = { resort: true, len: 1280, width: 20, steep: 20.5, vary: 3, curves: [[15, 560], [5, 230]], valley: 0.55, open: 0, trees: 1.35, rocks: 0.9, hills: 0.75, drops: 0, seed: 23, hour: 10.6, weather: 'alpine', unlock: { level: 1, stars: 0 }, npc: 14, huts: 0, alps: [1076.68, 1003.81, 167.474, 2575] };
// snow: ile na trasie świeżego puchu, lodu i śniegu rozjeżdżonego (0–1); reszta jest ubita ratrakiem
export const TRAILS = [
  { ...ALP, id: 'alp1', snow: [0.45, 0.3, 0.4], route: 0, name: 'Gipfelpiste', diff: 'Czerwona', color: '#d81f2a', ramps: 6, parkRamps: 12, bigness: 0.45, desc: 'Główny stok alpejskiego kurortu Kleinalp. Szeroka, równo wyratrakowana trasa spod szczytu prosto do drewnianej restauracji.', gold: { race: 62.5, slalom: 73, trick: 6500 } },
  { ...ALP, id: 'alp2', snow: [0.6, 0.15, 0.45], route: 1, name: 'Waldweg', diff: 'Niebieska', color: '#1769d2', ramps: 5, parkRamps: 10, bigness: 0.2, desc: 'Węższa boczna trasa wijąca się między ośnieżonymi świerkami. Łagodne garby i małe hopy.', gold: { race: 66.5, slalom: 80, trick: 7000 } },
  { ...ALP, id: 'alp3', snow: [0.45, 0.55, 0.65], route: 2, name: 'Felsentor', diff: 'Czarna', color: '#15181f', ramps: 5, parkRamps: 10, bigness: 0.6, desc: 'Boczna trasa przez skalną bramę. Progi terenowe, strome ścianki i głazy tuż przy krawędzi.', gold: { race: 66.5, slalom: 79.5, trick: 8500 } },
  {
    id: 'dolina', snow: [0.5, 0.12, 0.3], alps: [1446.4, 762.4, 233.8, 1908], name: 'Słoneczna Dolina', diff: 'Zielona', color: '#1f9d55', seed: 11, len: 1500, width: 21, steep: 17, vary: 3.5,
    curves: [[20, 520], [7, 210]], valley: 0.8, open: 0, trees: 0.8, rocks: 0.25, hills: 0.8, drops: 0, ramps: 5, parkRamps: 12, bigness: 0.25,
    huts: 3, hour: 10.5, weather: 'clear', unlock: { level: 1, stars: 0 }, npc: 12,
    desc: 'Szeroki, łagodny stok ze wspaniałą panoramą. Idealny na pierwsze skręty.',
    gold: { race: 73, slalom: 101, trick: 9000 },
  },
  {
    id: 'las', snow: [0.85, 0.15, 0.55], alps: [1460, 634.2, 243.4, 1856], name: 'Leśny Zjazd', diff: 'Niebieska', color: '#1769d2', seed: 47, len: 1750, width: 16, steep: 19.5, vary: 4.5,
    curves: [[27, 430], [9, 190]], valley: 0.95, open: 0, trees: 1.5, rocks: 0.3, hills: 1, drops: 1, ramps: 6, parkRamps: 12, bigness: 0.4,
    huts: 2, hour: 9, weather: 'snow', unlock: { level: 3, stars: 3 }, npc: 9,
    desc: 'Kręta trasa w gęstym, zasypanym lesie. Drzewa stoją blisko, więc patrz daleko.',
    gold: { race: 85.5, slalom: 111.5, trick: 9000 },
  },
  {
    id: 'park', snow: [0.35, 0.2, 0.35], alps: [1370.7, 840.4, 42.4, 1747], name: 'Snowpark Arena', diff: 'Niebieska', color: '#1769d2', seed: 83, len: 1450, width: 25, steep: 18.5, vary: 2.5,
    curves: [[14, 600]], valley: 0.7, open: 0, trees: 0.6, rocks: 0.15, hills: 0.7, drops: 0, ramps: 14, parkRamps: 20, bigness: 0.7,
    huts: 2, hour: 16.1, weather: 'clear', unlock: { level: 5, stars: 7 }, npc: 8,
    desc: 'Skocznie, boxy i wielkie hopy w świetle zachodzącego słońca. Królestwo trików.',
    gold: { race: 71.5, slalom: 86.5, trick: 10000 },
  },
  {
    id: 'lodowiec', snow: [0.8, 0.7, 0.5], alps: [1020.3, 1029.5, 171.6, 2704], fall: 950, name: 'Lodowiec Tytan', diff: 'Czerwona', color: '#d81f2a', seed: 129, len: 2100, width: 19, steep: 22, vary: 5.5,
    curves: [[34, 560], [8, 230]], valley: 1.0, open: 1, trees: 0.12, rocks: 1.5, hills: 1.5, drops: 3, ramps: 8, parkRamps: 13, bigness: 0.65,
    huts: 1, hour: 12.5, weather: 'cloudy', unlock: { level: 8, stars: 12 }, npc: 7,
    desc: 'Ponad granicą lasu. Skały, wiatr i strome ścianki, a po prawej otwarta przepaść.',
    gold: { race: 100.5, slalom: 114, trick: 9500 },
  },
  {
    id: 'noc', snow: [0.35, 0.8, 0.45], alps: [1292.4, 808.4, 215, 2827], name: 'Nocna Zorza', diff: 'Czerwona', color: '#d81f2a', seed: 211, len: 1900, width: 17, steep: 22.5, vary: 5,
    curves: [[30, 470], [9, 205]], valley: 0.9, open: -1, trees: 1.0, rocks: 0.4, hills: 1, drops: 2, ramps: 9, parkRamps: 14, bigness: 0.6,
    huts: 3, hour: 21.5, weather: 'clear', unlock: { level: 11, stars: 18 }, npc: 6,
    desc: 'Szybki zjazd w blasku reflektorów pod zieloną zorzą polarną.',
    gold: { race: 99.5, slalom: 112, trick: 9000 },
  },
  {
    id: 'orla', snow: [0.6, 0.75, 0.8], alps: [1460.4, 658.3, 319.9, 1997], fall: 1250, name: 'Orla Grań', diff: 'Czarna', color: '#15181f', seed: 307, len: 2400, width: 15, steep: 26, vary: 6.5,
    curves: [[36, 510], [10, 200]], valley: 1.1, open: 1, trees: 0.35, rocks: 1.9, hills: 1.7, drops: 6, ramps: 9, parkRamps: 14, bigness: 0.9,
    huts: 1, hour: 15.6, weather: 'clear', unlock: { level: 14, stars: 25 }, npc: 4,
    desc: 'Najtrudniejsza trasa w kurorcie. Uskoki, wąskie gardła i prędkości ponad 130 km/h.',
    gold: { race: 122, slalom: 140, trick: 7000 },
  },
];
/** Trick Park: osobna mapa treningowa podzielona na strefy, bez zegara i bez mety. */
export const PARK = {
  id: 'trickpark', snow: [0.4, 0, 0.25], name: 'Trick Park', diff: 'Trening', color: '#7cc7f2', seed: 61, len: 1420, width: 30, steep: 16.5, vary: 1, curves: [[10, 700]], valley: 0.6, open: 0, trees: 0.7, rocks: 0.35, hills: 0.35, drops: 0, ramps: 0, parkRamps: 0, bigness: 0, huts: 2, hour: 15.2, weather: 'clear', unlock: { level: 1, stars: 0 }, npc: 0, training: true, alps: [1292.4, 808.4, 349.6, 2827],
  desc: 'Osobny teren do ćwiczenia trików. Bez presji czasu.', gold: { race: 60, slalom: 90, trick: 8000 },
};
export const PARK_ZONES = [
  { d: 55, name: 'Małe hopy', text: 'Niskie skocznie na pierwsze 180, 360 i chwyty.' },
  { d: 285, name: 'Boxy i raile', text: 'Szerokie boxy, wąskie poręcze i zjazd po pniu.' },
  { d: 520, name: 'Naturalne przeszkody', text: 'Muldy, garby, głazy i powalone świerki.' },
  { d: 760, name: 'Wielkie hopy', text: 'Cztery największe skocznie na podwójne salta i 1080.' },
  { d: 1130, name: 'Strefa freestyle', text: 'Hopy, raile i muldy obok siebie. Łącz triki bez końca.' },
];
/** Otwarty świat: cały masyw z mapą startów. */
export const MASSIF = { id: 'massif', area: 'massif', open: 0, resort: false, massif: true, name: 'Wielkie Alpy', diff: 'Freeride', color: '#35a7d6', seed: 4518, len: 1e9, steep: 18, hour: 10.4, weather: 'clear', npc: 12, unlock: { level: 1, stars: 0 }, gold: {}, desc: 'Prawdziwe Alpy od Mont Blanc po Monte Rosę: 24 regiony, 40 szczytów, lodowce, doliny, lasy i ściany. Sam wybierasz miejsce startu i linię zjazdu.' };
/** Drugi region: otwarty tak samo jak Wielkie Alpy, a do tego mapa kariery, wyścigów i zawodów freeride. */
export const OBERLAND = { ...MASSIF, id: 'oberland', area: 'oberland', name: 'Alpy Berneńskie', seed: 2117, hour: 10, desc: 'Eiger, Mönch, Jungfrau i największy lodowiec Alp: 10 regionów, 13 tras, 3 snowparki i 9 linii freeride.' };
export const REGION_MAPS = [MASSIF, OBERLAND];
const BY_ID = Object.fromEntries([...TRAILS, PARK, MASSIF, OBERLAND, ...TRACKS, ...SECRET_TRACKS].map((t) => [t.id, t]));
export const trailById = (id) => BY_ID[id];

export const WEATHERS = {
  clear: { name: 'Słonecznie', cloud: 0.22, snow: 0, fog: 0.00011, wind: 0.25, sun: 1, amb: 1 },
  alpine: { name: 'Lekki śnieg', cloud: 0.36, snow: 0.16, fog: 0.00013, wind: 0.22, sun: 0.92, amb: 1 },
  cloudy: { name: 'Pochmurno', cloud: 0.68, snow: 0, fog: 0.00026, wind: 0.45, sun: 0.55, amb: 1.05 },
  snow: { name: 'Opady śniegu', cloud: 0.86, snow: 0.45, fog: 0.0016, wind: 0.5, sun: 0.28, amb: 1.05 },
  fog: { name: 'Mgła', cloud: 0.8, snow: 0.06, fog: 0.0075, wind: 0.12, sun: 0.22, amb: 1.05 },
  blizzard: { name: 'Zamieć', cloud: 1, snow: 1, fog: 0.0088, wind: 1, sun: 0.1, amb: 0.95 },
};
export const TIMES = { morning: { name: 'Poranek', hour: 7.9 }, noon: { name: 'Południe', hour: 12 }, sunset: { name: 'Zachód', hour: 16.35 }, night: { name: 'Noc', hour: 22 } };

export const MODES = {
  freeride: { name: 'FREERIDE', short: 'Swobodna jazda bez ograniczeń', long: 'Bez zegara i bez mety. Jedź gdzie chcesz, zbieraj kryształy i rób triki. Na dole wsiądź na krzesełko, a wyciąg zabierze Cię z powrotem na szczyt.' },
  race: { name: 'RACE', short: 'Wyścig na czas', long: 'Pięciu rywali, trzy międzyczasy i duch Twojego najlepszego przejazdu. Liczy się każda setna.' },
  trick: { name: 'TRICK CHALLENGE', short: 'Punkty za triki', long: 'Jeden przejazd, dwie minuty, dodatkowe skocznie. Łącz różne triki w kombinację: upadek kasuje jej punkty.' },
  slalom: { name: 'SLALOM', short: 'Przejazd przez bramki', long: 'Przejedź między tyczkami każdej bramki. Ominięta bramka to 2 sekundy kary.' },
  park: { name: 'TRICK PARK', short: 'Trening bez presji czasu', long: 'Osobny teren ze skoczniami, railami, boxami i naturalnymi przeszkodami. Ćwicz, cofaj się i próbuj do skutku.' },
};

export const medalOf = (mode, trail, v, target) => {
  const g = target ?? trail.gold[mode];
  if (mode === 'trick') return v >= g ? 3 : v >= g * 0.6 ? 2 : v >= g * 0.3 ? 1 : 0;
  return v <= g ? 3 : v <= g * 1.12 ? 2 : v <= g * 1.32 ? 1 : 0;
};
export const medalTargets = (mode, trail, target) => {
  const g = target ?? trail.gold[mode];
  return mode === 'trick' ? [g * 0.3, g * 0.6, g].map((v) => Math.round(v / 50) * 50) : [g * 1.32, g * 1.12, g];
};
export const MEDALS = ['Bez medalu', 'Brąz', 'Srebro', 'Złoto'];

// Siła asysty równowagi: ta sama fizyka na każdym poziomie, a asysta tylko dokłada pomoc mięśni (0–1).
export const ASSIST = { off: 0, low: 0.34, medium: 0.67, high: 1 };

// ---------------------------------------------------------------- KARIERA
const ev = (id, trail, mode, title, text, x = {}) => ({ id, trail, mode, title, text, ...x });
export const CAREER = [
  { name: 'Pierwsze szusy', events: [
    ev('c1', 'dolina', 'race', 'Dzień próbny', 'Trener chce zobaczyć, jak radzisz sobie na łagodnym stoku.', { k: 1.12 }),
    ev('c2', 'dolina', 'slalom', 'Szkolne bramki', 'Pierwszy slalom. Czysty przejazd jest ważniejszy niż prędkość.', { k: 1.1 }),
    ev('c3', 'dolina', 'trick', 'Pokaż, co umiesz', 'Lokalny klub szuka talentów. Kilka obrotów wystarczy.', { k: 0.7 }),
  ] },
  { name: 'Próba lasu', events: [
    ev('c4', 'las', 'race', 'Bieg leśniczego', 'Wąsko i kręto. Rywale znają tu każde drzewo.', { k: 1.06 }),
    ev('c5', 'las', 'slalom', 'Bramki w śnieżycy', 'Pada coraz mocniej, a bramki znikają w bieli.', { k: 1.05, weather: 'blizzard' }),
    ev('c6', 'las', 'trick', 'Skoki nad ścieżką', 'Znajdź hopy ukryte między świerkami.', { k: 0.85 }),
  ] },
  { name: 'Bohater parku', events: [
    ev('c7', 'park', 'trick', 'Golden Hour Jam', 'Fotografowie czekają. Zrób im zdjęcie na okładkę.', { k: 0.9 }),
    ev('c8', 'park', 'race', 'Boardercross', 'Wyścig przez środek snowparku, prosto przez hopy.', { k: 1.03 }),
    ev('c9', 'park', 'trick', 'Nocna sesja', 'Reflektory włączone. Publiczność chce więcej.', { k: 1.1, hour: 20.5 }),
  ] },
  { name: 'Zimne serce', events: [
    ev('c10', 'lodowiec', 'race', 'Zjazd Tytana', 'Długa, szybka trasa na granicy chmur.', { k: 1.02 }),
    ev('c11', 'lodowiec', 'slalom', 'Gigant we mgle', 'Widać najwyżej dwie bramki do przodu.', { k: 1.03, weather: 'fog' }),
    ev('c12', 'lodowiec', 'trick', 'Skok nad szczeliną', 'Lodowcowe hopy dają najwięcej czasu w powietrzu.', { k: 1 }),
  ] },
  { name: 'Pod zorzą', events: [
    ev('c13', 'noc', 'slalom', 'Nocny puchar', 'Transmisja na żywo w całym kraju.', { k: 1 }),
    ev('c14', 'noc', 'race', 'Sprint w blasku lamp', 'Sponsorzy patrzą, a faworyci są w formie.', { k: 1 }),
    ev('c15', 'noc', 'trick', 'Aurora Big Air', 'Tylko najlepsi lądują tu tysiąc osiemdziesiąt.', { k: 1.05 }),
  ] },
  { name: 'Mistrz gór', events: [
    ev('c16', 'orla', 'slalom', 'Czarny slalom', 'Stromizna nie wybacza spóźnionych skrętów.', { k: 1 }),
    ev('c17', 'orla', 'trick', 'Nad przepaścią', 'Uskoki zamiast skoczni. Odważnie.', { k: 1 }),
    ev('c18', 'orla', 'race', 'Finał Peakline Cup', 'Ostatni wyścig sezonu. Zwycięzca zostaje legendą kurortu.', { k: 0.98 }),
  ] },
];
/** Mapy kariery: kurort z pierwszych sezonów, nowy region i wyzwania na odkrytych sekretnych trasach. */
export const CAREER_MAPS = [{ id: 'kleinalp', name: 'Kleinalp', text: 'Kurort, w którym wszystko się zaczęło' }, { id: 'oberland', name: 'Alpy Berneńskie', text: 'Nowy region pod Eigerem: wyścigi, freeride, slalomy i czasówki' }, { id: 'secret', name: 'Sekretne', text: 'Zawody na trasach, które trzeba najpierw odkryć' }];
for (const c of CAREER) c.map = 'kleinalp'; CAREER.push(...OBERLAND_CAREER.map((c) => ({ ...c, map: 'oberland' })), { ...SECRET_CAREER, map: 'secret' });
export const CAREER_EVENTS = CAREER.flatMap((c, i) => c.events.map((e) => ({ ...e, chapter: i })));
export const CHAPTER_STARS = [0, 3, 7, 12, 18, 25];
export const eventTarget = (e) => {
  const g = trailById(e.trail).gold[e.mode] * e.k;
  return e.mode === 'trick' ? Math.round(g / 100) * 100 : g;
};

// ---------------------------------------------------------------- SKLEP
// Statystyki nart 1–10: prędkość, skręt, skok, stabilność.
export const SHOP = {
  skis: [
    { id: 's0', name: 'Rental 160', price: 0, lvl: 1, st: [4, 5, 4, 6], c: ['#c9ced6', '#e4002b', '#2b3140'], info: 'Sprawdzone narty z wypożyczalni.' },
    { id: 's1', name: 'Świstak Allround', price: 900, lvl: 2, st: [5, 6, 5, 6], c: ['#2f8f5b', '#f5f7fa', '#173d2a'], info: 'Uniwersalne i wybaczające błędy.' },
    { id: 's2', name: 'Carve Lynx SL', price: 2200, lvl: 4, st: [5, 9, 4, 6], c: ['#f4b400', '#15181f', '#ffffff'], info: 'Slalomki. Najciaśniejsze skręty w kurorcie.' },
    { id: 's3', name: 'Jib Monkey', price: 2600, lvl: 5, st: [5, 6, 9, 5], c: ['#ff5fa2', '#3cd3c5', '#ffffff'], info: 'Miękkie i sprężyste. Stworzone do parku.' },
    { id: 's4', name: 'Powder Whale 118', price: 3400, lvl: 7, st: [6, 5, 7, 9], c: ['#1c6fb8', '#bfe6ff', '#0d2c4d'], info: 'Szerokie deski, które płyną poza trasą.' },
    { id: 's5', name: 'Falcon GS', price: 4800, lvl: 9, st: [8, 7, 5, 7], c: ['#e4002b', '#ffffff', '#15181f'], info: 'Gigantówki z prawdziwego Pucharu.' },
    { id: 's6', name: 'Meteor DH', price: 7500, lvl: 12, st: [10, 5, 5, 8], c: ['#15181f', '#ff7a1a', '#ffd23f'], info: 'Zjazdówki. Szybciej się nie da.' },
    { id: 's7', name: 'Aurora Titan', price: 14000, lvl: 16, st: [9, 9, 9, 9], c: ['#0e2a47', '#4df0b0', '#a48bff'], info: 'Limitowana seria mistrzów kurortu.' },
  ],
  helmets: [
    { id: 'h0', name: 'Czapka z pomponem', price: 0, lvl: 1, kind: 'beanie', c: ['#e4002b', '#ffffff'] },
    { id: 'h1', name: 'Klasyk', price: 400, lvl: 1, kind: 'classic', c: ['#f5f7fa', '#1769d2'] },
    { id: 'h2', name: 'Freestyle Brim', price: 1100, lvl: 4, kind: 'brim', c: ['#22262f', '#3cd3c5'] },
    { id: 'h3', name: 'Race Pro', price: 1900, lvl: 6, kind: 'race', c: ['#e4002b', '#ffffff'] },
    { id: 'h4', name: 'Irokez', price: 2800, lvl: 8, kind: 'mohawk', c: ['#15181f', '#ff5fa2'] },
    { id: 'h5', name: 'Zorza', price: 4200, lvl: 11, kind: 'classic', c: ['#123a5a', '#4df0b0'] },
    { id: 'h6', name: 'Złoty Orzeł', price: 9000, lvl: 15, kind: 'race', c: ['#e2b33c', '#15181f'], metal: true },
  ],
  suits: [
    { id: 'u0', name: 'Kurtka szkolna', price: 0, lvl: 1, kind: 'block', c: ['#1769d2', '#e9edf2', '#262c38'] },
    { id: 'u1', name: 'Czerwony patrol', price: 700, lvl: 2, kind: 'cross', c: ['#d81f2a', '#ffffff', '#15181f'], pack: '#d81f2a' },
    { id: 'u2', name: 'Retro ’86', price: 1500, lvl: 3, kind: 'retro', c: ['#ffd23f', '#ff5fa2', '#3a2f8f'] },
    { id: 'u3', name: 'Leśny Freeride', price: 2100, lvl: 5, kind: 'block', c: ['#3f7a4f', '#d9a441', '#2c3028'], pack: '#d9a441' },
    { id: 'u4', name: 'Guma Slalom', price: 3000, lvl: 7, kind: 'race', c: ['#e4002b', '#ffffff', '#10131a'], tight: true },
    { id: 'u5', name: 'Nocny neon', price: 4500, lvl: 10, kind: 'neon', c: ['#15181f', '#3cf2d0', '#1c212c'] },
    { id: 'u6', name: 'Puchar Świata', price: 6200, lvl: 13, kind: 'race', c: ['#10307a', '#ffd23f', '#0d1f4d'], tight: true },
    { id: 'u7', name: 'Legenda kurortu', price: 11000, lvl: 17, kind: 'neon', c: ['#f3f0e6', '#d7a52e', '#1b1b20'], pack: '#1b1b20' },
  ],
  goggles: [
    { id: 'g0', name: 'Bursztyn', price: 0, lvl: 1, c: '#ff9d2e' },
    { id: 'g1', name: 'Lód', price: 350, lvl: 1, c: '#48b8ff' },
    { id: 'g2', name: 'Róż', price: 600, lvl: 3, c: '#ff4f9a' },
    { id: 'g3', name: 'Zieleń', price: 900, lvl: 5, c: '#3fe08a' },
    { id: 'g4', name: 'Czarne lustro', price: 1600, lvl: 8, c: '#20242e' },
    { id: 'g5', name: 'Złote lustro', price: 3200, lvl: 12, c: '#ffcf4a' },
  ],
};
export const itemById = (cat, id) => SHOP[cat].find((i) => i.id === id) || SHOP[cat][0];
export const SKIN_TONES = ['#f3d0b5', '#e2b08c', '#c68a62', '#9a6241', '#6b4029', '#43281b'];
export const HAIR = [{ id: 'none', name: 'Krótkie' }, { id: 'pony', name: 'Kucyk' }, { id: 'long', name: 'Długie' }];
export const HAIR_COLORS = ['#2a1c14', '#6b4226', '#b9834a', '#e6c77f', '#b5452c', '#cfd4da'];
export const BODY = [{ id: 'slim', name: 'Szczupła', k: 0.92 }, { id: 'norm', name: 'Średnia', k: 1 }, { id: 'big', name: 'Mocna', k: 1.1 }];

// ---------------------------------------------------------------- POSTĘP
export const levelXp = (l) => Math.round(300 * Math.pow(l - 1, 1.55));
export const levelFromXp = (xp) => { let l = 1; while (l < 50 && xp >= levelXp(l + 1)) l++; return l; };

// Osiągnięcia: `v(stats, profil)` zwraca aktualny postęp.
export const ACHIEVEMENTS = [
  { id: 'a1', name: 'Pierwszy zjazd', text: 'Ukończ dowolną trasę', goal: 1, coins: 100, v: (s) => s.runs },
  { id: 'a2', name: 'Bywalec stoku', text: 'Ukończ 25 tras', goal: 25, coins: 600, v: (s) => s.runs },
  { id: 'a3', name: 'Setka na liczniku', text: 'Przekrocz 100 km/h', goal: 100, coins: 200, v: (s) => s.topSpeed },
  { id: 'a4', name: 'Bariera wiatru', text: 'Przekrocz 140 km/h', goal: 140, coins: 800, v: (s) => s.topSpeed },
  { id: 'a5', name: 'W powietrzu', text: 'Wyląduj 10 trików', goal: 10, coins: 200, v: (s) => s.tricks },
  { id: 'a6', name: 'Akrobata', text: 'Wyląduj 100 trików', goal: 100, coins: 900, v: (s) => s.tricks },
  { id: 'a7', name: 'Głową w dół', text: 'Wyląduj salto', goal: 1, coins: 200, v: (s) => s.flips },
  { id: 'a8', name: 'Pełne 720', text: 'Wyląduj obrót 720° lub większy', goal: 720, coins: 500, v: (s) => s.maxSpin },
  { id: 'a9', name: 'Długi lot', text: 'Spędź 3 s w powietrzu w jednym skoku', goal: 3, coins: 400, v: (s) => s.maxAir },
  { id: 'a10', name: 'Złoty wieczór', text: 'Zdobądź pierwsze złoto', goal: 1, coins: 300, v: (s) => s.golds },
  { id: 'a11', name: 'Kolekcjoner medali', text: 'Zdobądź 10 złotych medali', goal: 10, coins: 1500, v: (s) => s.golds },
  { id: 'a12', name: 'Czysty slalom', text: 'Ukończ slalom bez ominiętej bramki', goal: 1, coins: 400, v: (s) => s.cleanSlaloms },
  { id: 'a13', name: 'Zwycięzca', text: 'Wygraj 5 wyścigów z rywalami', goal: 5, coins: 700, v: (s) => s.wins },
  { id: 'a14', name: 'Łowca kryształów', text: 'Zbierz 250 kryształów', goal: 250, coins: 600, v: (s) => s.crystals },
  { id: 'a15', name: 'Maraton', text: 'Przejedź łącznie 42 km', goal: 42, coins: 800, v: (s) => s.km },
  { id: 'a16', name: 'Twardy zawodnik', text: 'Zalicz 20 upadków', goal: 20, coins: 200, v: (s) => s.crashes },
  { id: 'a17', name: 'Garderoba', text: 'Kup 8 przedmiotów w sklepie', goal: 8, coins: 700, v: (s, p) => p.owned.length - 4 },
  { id: 'a18', name: 'Odkrywca', text: 'Odblokuj wszystkie trasy', goal: 9, coins: 1500, v: (s, p) => p.trailCount },
  { id: 'a19', name: 'Seria marzeń', text: 'Osiągnij mnożnik ×5', goal: 5, coins: 500, v: (s) => s.maxCombo },
  { id: 'a21', name: 'Tropiciel', text: 'Odkryj pierwszą sekretną trasę', goal: 1, coins: 200, v: (s, p) => p.secretCount },
  { id: 'a22', name: 'Kartograf', text: 'Odkryj 15 sekretnych tras', goal: 15, coins: 1500, v: (s, p) => p.secretCount },
  { id: 'a23', name: 'Strażnik tajemnic', text: 'Przejedź od początku do końca 25 sekretnych tras', goal: 25, coins: 4000, v: (s, p) => p.secretDone },
  { id: 'a24', name: 'Mistrz Oberlandu', text: 'Zdobądź 60 gwiazdek w Alpach Berneńskich', goal: 60, coins: 5000, v: (s, p) => p.oberland },
  { id: 'a20', name: 'Legenda', text: 'Zdobądź 54 gwiazdki w karierze', goal: 54, coins: 6000, v: (s, p) => p.starCount },
];

// Pula wyzwań dziennych; trzy losowane na każdy dzień. `stat` to licznik dzienny.
export const DAILIES = [
  { id: 'd1', text: 'Wyląduj {n} trików', stat: 'tricks', n: [6, 10, 15], coins: 250 },
  { id: 'd2', text: 'Zbierz {n} kryształów', stat: 'crystals', n: [20, 35, 50], coins: 220 },
  { id: 'd3', text: 'Ukończ {n} trasy', stat: 'runs', n: [2, 3, 4], coins: 260 },
  { id: 'd4', text: 'Przejedź {n} km', stat: 'km', n: [3, 5, 7], coins: 240 },
  { id: 'd5', text: 'Zdobądź {n} punktów za triki', stat: 'points', n: [3000, 6000, 9000], coins: 320 },
  { id: 'd6', text: 'Zdobądź {n} medale', stat: 'medals', n: [1, 2, 3], coins: 340 },
  { id: 'd7', text: 'Przejedź {n} bramek slalomu', stat: 'gates', n: [20, 40, 60], coins: 280 },
  { id: 'd8', text: 'Wyląduj {n} salta', stat: 'flips', n: [2, 3, 4], coins: 300 },
  { id: 'd9', text: 'Spędź {n} s w powietrzu', stat: 'airTime', n: [15, 25, 40], coins: 260 },
];

// ---------------------------------------------------------------- TRIKI
/** Chwyty i figury. O rodzaju chwytu decyduje, w którym miejscu narty zacisnęła się dłoń; `how` mówi, jak tam sięgnąć. */
export const GRABS = {
  mute: { name: 'Mute Grab', how: 'ręka i nogi w stronę drugiej narty', pts: 110 }, indy: { name: 'Indy Grab', how: 'prawa ręka, nogi w środku', pts: 130 }, safety: { name: 'Safety Grab', how: 'lewa ręka, nogi w środku', pts: 120 }, japan: { name: 'Japan Grab', how: 'jak Mute, ale nogi po skosie do siebie', pts: 170 },
  nose: { name: 'Nose Grab', how: 'ręka, nogi od siebie', pts: 150 }, tail: { name: 'Tail Grab', how: 'ręka, nogi do siebie', pts: 150 }, cross: { name: 'Crossed Skis', how: 'obie ręce naraz, nogi w bok', pts: 140 }, spread: { name: 'Spread Eagle', how: 'obie ręce naraz, nogi w środku', pts: 90 },
};
/** Gdzie dłoń łapie nartę na rysunku instrukcji: ręka (p – prawa, l – lewa), narta (0 lewa, 1 prawa), miejsce (−1 dziób … 1 piętka), gałka nóg [x, y] i wskazówka. */
export const GRAB_GUIDE = [
  { id: 'safety', hand: 'l', at: [0, 0], st: [0, 0], tip: 'Najłatwiejszy. Lewa ręka łapie środek lewej narty, a nogi zostają prosto.' },
  { id: 'indy', hand: 'p', at: [1, 0], st: [0, 0], tip: 'To samo prawą ręką: środek prawej narty, nogi prosto.' },
  { id: 'mute', hand: 'p', at: [0, -0.35], st: [-1, 0], tip: 'Prawa ręka sięga na skos do lewej narty, tuż przed but. Lewą ręką wychyl nogi w prawo.' },
  { id: 'japan', hand: 'p', at: [0, 0.3], st: [-1, -1], tip: 'Jak Mute, ale nogi idą po skosie do siebie, a dłoń łapie za butem. Najtrudniejszy, więc potrzebuje dłuższego lotu.' },
  { id: 'nose', hand: 'p', at: [1, -0.85], st: [0, 1], tip: 'Nogi od siebie podnoszą dzioby do dłoni. Działa każdą ręką.' },
  { id: 'tail', hand: 'p', at: [1, 0.85], st: [0, -1], tip: 'Nogi do siebie uginają kolana, a dłoń sięga do piętki narty. Działa każdą ręką.' },
  { id: 'spread', hand: 'lp', st: [0, 0], tip: 'Bez łapania narty: obie ręce naraz otwierają nogi szeroko na boki.' },
  { id: 'cross', hand: 'lp', st: [1, 0], tip: 'Obie ręce naraz i nogi w bok: narty krzyżują się pod tobą.' },
];
/** Punkty bazowe za obroty: indeks to liczba połówek obrotu (180°). */
export const SPIN_PTS = [0, 100, 300, 500, 780, 1120, 1550, 2050, 2700, 3400, 4200];
export const TRICK_BOOK = [
  ['Salta', [['Backflip', 'wybicie z tułowiem w tył', 500], ['Double Backflip', 'tułów w tył i skulenie do końca drugiego obrotu', 1700], ['Frontflip', 'wybicie z tułowiem w przód', 520], ['Double Frontflip', 'tułów w przód i skulenie do końca drugiego obrotu', 1760]]],
  ['Obroty', [['180', 'krótki zamach tułowiem w bok', 100], ['360', 'zamach w bok przy wybiciu', 300], ['540', 'zamach i chwila skulenia', 500], ['720', 'mocny zamach z dużej skoczni', 780], ['900', 'dwa i pół obrotu', 1120], ['1080', 'trzy obroty', 1550]]],
  ['Chwyty i figury', Object.values(GRABS).map((g) => [g.name, g.how, g.pts])],
  ['Kombinacje', [['Backflip 360', 'zamach po skosie w tył', 1060], ['Backflip 540', 'po skosie, mocniej w bok', 1260], ['Frontflip 360', 'zamach po skosie w przód', 1080], ['720 Tail Grab', 'obrót, potem ręka i nogi do siebie', 930], ['1080 Japan Grab', 'trzy obroty i chwyt Japan', 1720]]],
];

/** Wyzwania trikowe: `t` to wylądowany trik, `r` przejazd, `p` profil. */
export const MISSIONS = [
  { id: 'm1', name: 'Pierwszy obrót', text: 'Wyląduj 360', coins: 150, trick: (t) => t.deg >= 360 },
  { id: 'm2', name: 'Do góry nogami', text: 'Wyląduj Backflip', coins: 200, trick: (t) => t.back >= 1 },
  { id: 'm3', name: 'Twarzą w dół', text: 'Wyląduj Frontflip', coins: 250, trick: (t) => t.front >= 1 },
  { id: 'm4', name: 'Po poręczy', text: 'Przejedź rail, box albo pień do końca', coins: 200, trick: (t) => t.slide > 0.55 },
  { id: 'm5', name: 'Mocny chwyt', text: 'Wyląduj 360 z chwytem Tail Grab', coins: 300, trick: (t) => t.deg >= 360 && t.grabs.includes('tail') },
  { id: 'm6', name: 'Na krzyż', text: 'Wyląduj Crossed Skis', coins: 250, trick: (t) => t.grabs.includes('cross') },
  { id: 'm7', name: 'Reakcja łańcuchowa', text: 'Połącz 4 triki w jednej kombinacji', coins: 350, combo: 4 },
  { id: 'm8', name: 'Orbita', text: 'Wyląduj Backflip 360', coins: 400, trick: (t) => t.back >= 1 && t.deg >= 360 },
  { id: 'm9', name: 'Siedemset dwadzieścia', text: 'Wyląduj 720', coins: 450, trick: (t) => t.deg >= 720 },
  { id: 'm10', name: 'Kolekcjoner chwytów', text: 'Dwa różne chwyty w jednym skoku', coins: 450, trick: (t) => t.grabs.length >= 2 },
  { id: 'm11', name: 'Podwójnie', text: 'Wyląduj Double Backflip lub Double Frontflip', coins: 700, trick: (t) => t.back >= 2 || t.front >= 2 },
  { id: 'm12', name: 'Długi łańcuch', text: 'Połącz 8 trików w jednej kombinacji', coins: 900, combo: 8 },
  { id: 'm13', name: 'Dziesięć osiemdziesiąt', text: 'Wyląduj 1080', coins: 1000, trick: (t) => t.deg >= 1080 },
  { id: 'm14', name: 'Podpis mistrza', text: 'Wyląduj 1080 Japan Grab', coins: 1800, trick: (t) => t.deg >= 1080 && t.grabs.includes('japan') },
];

// ---------------------------------------------------------------- RANGI
export const RANKS = [['ROOKIE', 0], ['RIDER', 1000], ['PRO', 2600], ['ELITE', 5000], ['LEGEND', 8500]];
/** Składniki rankingu: każdy rekord daje punkty rangi do podanego limitu. */
export const RATING = [
  { k: 'bestScore', name: 'Najlepszy wynik', f: (v) => v / 15, max: 2200 }, { k: 'bestTrick', name: 'Najlepszy trik', f: (v) => v / 2, max: 1700 }, { k: 'bestCombo', name: 'Najdłuższe combo', f: (v) => v * 110, max: 1500 },
  { k: 'topSpeed', name: 'Najwyższa prędkość', f: (v) => Math.max(0, v - 50) * 11, max: 1100 }, { k: 'bestJump', name: 'Największy skok', f: (v) => v * 13, max: 1000 }, { k: 'stars', name: 'Gwiazdki kariery', f: (v) => v * 40, max: 2160 }, { k: 'missions', name: 'Wyzwania trikowe', f: (v) => v * 60, max: 840 },
];
export const rankOf = (r) => { let i = 0; while (i < RANKS.length - 1 && r >= RANKS[i + 1][1]) i++; return { i, name: RANKS[i][0], next: RANKS[i + 1] || null, k: RANKS[i + 1] ? (r - RANKS[i][1]) / (RANKS[i + 1][1] - RANKS[i][1]) : 1 }; };
export const GEAR_COLORS = ['#e9edf2', '#15181f', '#8fd3ff', '#1769d2', '#e4002b', '#ff7a1a', '#f4b400', '#2f8f5b', '#7a4fd0', '#ff5fa2'];
