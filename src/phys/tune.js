// Wszystkie parametry sterowania w jednym miejscu. Dobrane w symulacji: jazda bez asysty na zestawie stoków, łuków, muld i hamowań.
/** Wzmocnienia sterowania dobrane w symulacji (test/lab.mjs). */
export const TUNE = {
  // Pochylenie (lower.js, lean): największe przyspieszenie boczne z gałki `aMax` (ułamek ciężaru) i jego granica przy małej prędkości `aV*`, granica siły
  // krawędzi `aCap`, tempo kładzenia ciała `w0`, `rateMax`, `brk`, udział samego przenoszenia ciężaru `stW`, dodatek asysty `asA` i jak wcześnie śnieg z
  // nią skręca `as*`; `…A`: wartości z asystą, `aVo`: bez niej
  aMax: 0.92, aV0: 1.8, aVo: 0.3, aV1: 1.6, aCap: 1.194, angR: 1.078, asA: 10, asL: 8, asT: 0.1, asV0: 7, asV1: 11, stW: 0.0368, w0: 7.724, rateMax: 2.666, brk: 0.343, aMaxA: 1.3, w0A: 11, rateA: 3, brkA: 0.5, gLo: 1, gHi: 4, gPop: 15,
  // Granica przyczepności: ześlizg nart `sl*` i ciało leżące głębiej, niż chce narciarz `gv*`, każą mu rozluźnić łuk; głęboki puch bez asysty `pw0`,
  // `pwA`, `pwC`: płytsze pochylenie, bo miękki śnieg nie daje mocnego oparcia
  sl0: 0.1, sl1: 0.3, slA: 0.7, slT: 0.06, gv0: 0.04599, gvK: 6.432, gvU: 0.1034, gvD: 0.01455, gvA: 0.6599, pw0: 0.35, pwA: 0.65, pwC: 1,
  // Jazda na wprost `st*` i zmiana krawędzi: kiedy nogi miękną `xR*`, `cn*` i jak wcześnie narty zaczynają obrót w nową stronę `ld*`
  st0: 0.09544, st1: 0.3106, stC: 0.2284, xR0: 0.7441, xR1: 2, cn0: 2, cn1: 7, ldT: 0.1509, ldM: 3.157, ldB: 0.02632, ldA: 0.1516, ldL: 0.5, ldW: 0.3023, ldP: 0.3812, ldY: 0.3928,
  // Skręt nóg (lower.js, steer): obracanie nart przy małej prędkości `pv*`, kąt natarcia w łuku `b*`, `btA`, `trK`, tempo i granice skrętu stóp względem
  // bioder
  pv0: 4, pv1: 10.77, pv1o: 4, pvT: 0.8, pvR: 2.215, pvO: 2.719, pvK: 0.8, btA: 0.1017, b0: 0.1219, b1: 1.26, b2: 0.0282, b2m: 0.2131, btF: 0.08, psF: 0.8285, trK: 13.14, stI: 2.218, stL: 0.6761, stY: 0.02391, stM: 0.1979, psP: 0.024, psCm: 0.7054,
  // Biodra i rozstaw: sztywność i luz w bok `hx*`, `hip*`, granice przysiadu `st*`, dopasowanie podziału ciężaru `q*`, szerokość w łuku `wX`, wysunięcie
  // narty wewnętrznej `ldX`, przeniesienie ciężaru gałką w przód i w tył `fa*`
  hxK: 0.8908, hxC: 0.04132, hxP: 0.00038, hipK: 0.4828, hipD: 0.1162, hipM: 0.1343, stHi: 0, stLo: 0.55, qP: 0.08018, qM: 0.08326, qF: 0.05831, wX: 0.03322, ldX: 0.01299, faF: 0.05, faB: 0.03,
  // Hamowanie w poprzek (hockey stop): kiedy narty idą w poprzek `hk0`, `hk1`, `hkT`, `hkR`, pochylenie `hkA`, skręt nart `hkW`, `skA`, zwalnianie obrotu zawczasu `hkTau`, krawędź `hkE`,
  // `hkN`, praca bioder i nóg
  hk0: 0.1296, hk1: 0.3216, hkV0: 2, hkV1: 4, hkT: -0.0693, hkR: 0.6073, hkA: 1.1, hkW: 4.189, hkTau: 0.5, skA: 1.51, hkE: 0, hkN: 0.1529, hkS: 0.04252, hkH: 0.6462, hkL: 0.4759, hkC: 0.1, hkP: 0.5609,
  // Pług: rozstaw `plW`, zejście dziobów `plY`, krawędzie `pl0`, `pl1`, `plE` (z asystą `plEa`), skręt w pługu `plA`, `plK`, `plG`, `plX`, `plR`, `plT`,
  // sztywność nóg `pw*`, ochrona przed szpagatem `sp*`
  plW: 0.29, plY: 0.6, plO: 0, pl0: 0.1228, pl1: 0.4271, plE: 0.36, plEa: 0.42, plM: 0.01031, plS: 1, plA: 2.995, plK: 2, plG: 0.1338, plX: 8, plR: 0.9545, plT: 8.31, plP: 1, plSh: 0, plC: 100, pwH: 0.1476, pwS: 0.03547, pwL: 0.7699, pwN: 0.1348, sp0: 0.15, spK: 5,
  // Krawędzie (edge.js): zapas kąta ponad ciało `ang*`, siła z prawa tarcia `kd*`, `eD`, `eG`, `eF`, poprawka równowagi `edgeP`, `edgeD`, `edgeC`, tempo
  // `edgeF`, narta płaska na początku skrętu `pvE`, `pvA`, `pvB`, `xF` (`pvAo`, `pvBo`: bez asysty), `fl*`: od jakiego zamiaru skrętu narty kładą się
  // płasko i kiedy tego nie robią, bo ciało się przewraca
  pvAo: 0.4239, pvBo: 0.3264, fl0: 0.03111, fl1: 0.1192, fl2: 0.05, fl3: 0.2, ang: 0.1218, angF: 0.5297, kd0: 0, kd1: 0.0895, kdA: 0.0876, eF: 0.02657,
  eD: 0.06306, eG: 0.1446, eS: 0.3, eFF: 0.463, edgeP: 6.31, edgeD: 7.387, edgeC: 4.814, edgeF: 0.3074, pvE: 0.8, pvA: 0.15, pvB: 0.45, xF: 0.7, xFa: 0.3, thE: 0,
  // Nogi (legs.js): długość `L0`, `Lc`, `Lv`, `Ls`, sprężyna i tłumienie `legW`, `legZ`, granice siły `legA`, `nMin`, wysokość ciała `y*`, `rise*`,
  // wybieranie muld `lk*`
  L0: 0.75, Lc: 0.44, Lv: 0.03, Ls: 0.03081, tkL: 0.58, knF: 0.04, legW: 6.319, legZ: 1.383, legA: 137.1, nMin: -0.3, yW: 16.01, yAd: 6.583, yAu: 4.407,
  yFA: 0.811, yFF: 0.6, yLg: 0.05765, rise: 1.284, riseT: 0.8, lkT: 0.1618, lkL: 0.027, lkA: 16, lkB: 23, lkP: 1, lkK: 0.9976, lkY: 0.08813, xA: 0.3306,
  // Podział ciężaru między narty: `share`, `shareD`, `sh*`, mocniej na wprost `stS`; utrzymanie rozstawu i równoległości nart `p*`
  share: 3.736, shareD: 0.9214, sh0: 0.00523, shF: 0.3938, shM: 0.5, stS: 1.607, pS: 26, pSm: 700, pF: 22, pFm: 400, pN: 32, pNm: 700, pY: 30, pYm: 180,
  pP: 22,
  // Wybicie: czas, prędkość i siła prostowania nóg `pop*`, moment pędu z ruchu tułowia `LP` (salto), `LY` (śruba), `legY`, granice sił `th*`, siła mięśnia
  // malejąca z prędkością `fv*`
  popT: 0.153, popV: 3, popV0: 0.3, popG: 45, popA: 45, popD: 5, LP: 81.6, LY: 45.62, legY: 0.22, snap: 0.35, thG: 23.966, thP: 0.22, thY: 0.0514, thK: 13.13, fv0: 8, fv1: 18,
  // Równowaga (balance.js): przeniesienie nacisku na dzioby i piętki `cop*`, obrót ciała tym samym ruchem `cY*` (z asystą słabiej: `cYa`; `cYs`: na ile
  // osobno każdą stopą), granica podparcia `supE`
  copP: 6.462, copD: 0.3964, copDa: 0.3964, gR: 0.04, supE: 0, cY: 2.437, cYm: 0.3347, cYa: 0.12, cYf: 0.1794, cYL: 0.4282, cYs: 0,
  // Tułów (upper.js): pochylenie `pit*`, `pel*`, prędkość prowadzenia przy wybiciu `pvM` i w jeździe `pvG`, zakres ruchu w jeździe `toG`, `twG`, na ile
  // sekund przed progiem zaczyna się zamach `tk*`, przeciwskręt względem nóg `sep*`, `ch*`, pozycja zjazdowa `tkP`
  pit0: 0.5, pit1: 0.98, pel0: 0.16, pelR: 0.7215, pvM: 10, pvG: 4.899, toG: 0.6203, twG: 0.3745, tkA: 0.1118, tkB: 0.03025, tkW: 0.828, sepK: 0.1665,
  sepH: 0.04626, sepP: 0.4709, sepT: 0.1653, sepF: 0.08, chR: 0.2848, chY: 0.12, tkP: 0.86,
  // Stawy (joints.js): kolana `leg*`, `x*` w chwili zmiany krawędzi, kostka szukająca krawędzi `footK`, jak szybko dociążona kostka zaczyna i kończy
  // przenosić nacisk `ft*`, szyja `nk*`
  legP: 0.2779, legD: 38.31, footK: 1.054, ftU: 0.2, ftD: 0.03, xH: 0.2879, xK: 0.1, xKp: 0.1887, xN: 0.1244, xD: 0.076, nkF: 0.12, nkV: 9,
  // Lot (air.js): długość nóg `airL`, kiedy sięgają do śniegu `near` i jak mocno ustawiają przy tym narty pod ciałem `lz*`, grupowanie `gr*`, `auT`,
  // trzymanie pionu `ax*`, przeciwskręt `shT`, krótkie stuknięcia gałki `tp*`, droga dłoni do chwytu `cr*`
  airL: 0.5853, near: 0.468, lzM: 0.2401, lzX: 0.6, lzP: 0.2382, lzF: 0.6102, lzB: -0.0858, grF: 0.85, grS: 0.4, auT: 0.9, axU: 30, axD: 9, shT: 0.55,
  tp0: 0.2, tp1: 0.05, tp2: 0.42, crA: 0.15, crB: 0.45, crY: 0.6, crZ: 0.05,
  // Lądowanie (landing.js): po jakim czasie bez śniegu to już lot `noT`; przewidywanie obrotu dla asysty `r*`, `flF`
  noT: 0.1, rR: 0.6, rP: 8, rU: 3, flF: 0.25,
  // Asysta (assist.js), wszystko mnożone przez jej poziom: moment w przechyle `assist`, `fast`, `fastD`, `resc*`, w przód `pc*`, w skręcie `y*`, w locie
  // `f*`, `v*`, `aimK`
  assist: 1000, fast: 75.532, fastD: 13.724, resc: 1, resc0: 0.25, up: 0.335, pcB: 600, pcK: 1700, pcD: 400, yK: 210, yM: 130, fbP: 140, fbY: 70, fbR: 150, flP: 260, flY: 150, flX: 480, flT: 0.75, vA0: 0.8, vA1: 4.2, aimK: 9,
  // Pressy i buttery (press.js): od jakiego wychylenia gałki `pr0`, `pr1`, lżejszy bez przysiadu `prL`, tempo przenoszenia ciężaru `prV0`, `prV1` (bez asysty
  // `prV2`), pochylenie środka masy nad dzioby `prN*` i nad piętki `prB*` (`0`: lekki press, bez cyfry: głęboki, `2`, `3`: to samo bez asysty), jak wysoko mają się
  // unieść narty `prA*` (rad) i jak narciarz tego szuka `prI`, `prIm`, długość nóg `prLn`, `prLb` i głębszy przysiad `prLc`, jak długo nogi ją pamiętają między dziobami a piętkami `prHo`, hamowanie prostowania nóg `prU`, `prUv`, tłumienie kostek `prW`, nogi trzymające
  // nacisk na końcu nart `prX` i równy podział na obie `prS`, płasko leżące narty `prE`, tułów `prU*`, miednica `prH*`, równowaga `prP`, `prD` w granicach `prC*`;
  // obrót: tarcie obracanej narty `buF`, skręt nóg `buS` i hamowanie nim `buX`, zamach tułowia `buT`, `buG`, wygaszanie `buE`, `buD`, tempo `buW`, powrót na tor `buH`
  pr0: 0.3, pr1: 0.85, prL: 0.62, prV0: 7, prV1: 9, prA0: 0.1, prA1: 0.24, prI: 1.6, prIm: 0.25, prN2: 0.3, prN3: 0.34, prB2: 0.34, prB3: 0.42, prV2: 4, prN0: 0.45, prN: 0.6, prB0: 0.5, prB: 0.6, prLn: 0.76, prLb: 0.73, prLc: 0.08, prHo: 0.4, prU: 90, prUv: 0.1, prW: 40, prX: 0.5, prS: 0.7, prE: 0.3, prUn: 0.5, prHn: 0.05, prUb: 0.6, prHb: 0.15, prP: 1.5, prD: 0.45, prCf: 0.84, prCb: -0.64, buF: 0.25, buS: 2, buX: 8, buT: 0.05, buE: 0.06, buD: 0.4, buG: 25, buW: 4.8, buH: 3,
  // Upadek (fall.js): układanie się ciała na śniegu
  tuT: 0.5, tuL: 0.47, tuX: 0.3, tuH: 0.16, tuS: 0.26, tuR: 0.42, tuC: 0.95, tuF: 0.15, tuB: 0.05,
};

/** Gałki: jak szybko oś dochodzi do wychylenia (`rise`, 1/s) i jak szybko wraca (`back`). Krzywą ustawia gracz w Settings. */
export const RESPONSE = { lx: { rise: 45, back: 45 }, ly: { rise: 36, back: 36 }, rx: { rise: 40, back: 40 }, ry: { rise: 40, back: 40 } };

/**
 * Lot. `torso`: największy moment tułowia (Nm) w osi salta, śruby i na bok; `legs`: moment, jaki dokłada przechylenie nóg lewą gałką;
 * `ski*`: jak daleko lewa gałka skręca, pochyla i wysuwa narty; `damping`: wygaszanie obrotu po puszczeniu gałek; `rate`: pełne tempo obrotu (rad/s);
 * `response`: jak szybko obrót dochodzi do zadanego tempa; `curve`: krzywa gałki w locie.
 */
export const AIR = { torso: { flip: 190, spin: 90, roll: 280 }, legs: 250, skiYaw: 0.62, skiPitch: 0.5, skiReach: 0.22, damping: { flip: 40, spin: 20, roll: 45 }, rate: { flip: 6.6, spin: 9 }, response: { flip: 9, spin: 12 }, curve: 1.4 };
