// Sekretne trasy freeride. Nie ma ich na mapie: gracz najpierw trafia na trop (okolica ze znakiem zapytania), a potem musi sam znaleźć wejście oznaczone kopczykiem z kamieni.
// Każda prowadzi płytką rynną po prawdziwej linii spadku, a wejście leży w zasięgu zjazdu z jednego z punktów startu. Przeszkody opisuje ciąg liter, rozłożony równo po całej długości:
// k mała skocznia, K duża skocznia, d próg, D wysoki próg, g skalna brama, l pień do ślizgu, r głazy na środku.
import { rng } from './util.js';

/** Nagroda za odkrycie i osobno za przejazd od początku do końca. */
export const SECRET_COINS = { Średnia: 250, Trudna: 350, 'Bardzo trudna': 450, Ekstremalna: 600 };
const KICK = { k: 1.5, K: 2.7, d: 2.2, D: 3.8 };
const S = (area, id, name, type, diff, at, len, seq, text) => {
  const r = rng(id.length * 131 + len + at[0]), half = type === 'Las' ? 6.5 : type === 'Skały' ? 7.5 : 9, n = seq.length, kicks = [], gates = [], rocks = [], set = [];
  [...seq].forEach((c, i) => { const s = Math.round(130 + ((len - 300) * (i + 0.5)) / n + r.range(-14, 14)), o = +r.range(-half * 0.3, half * 0.3).toFixed(1); if (KICK[c]) kicks.push([s, c === c.toLowerCase() && 'kK'.includes(c) ? o : 0, KICK[c], 'dD'.includes(c) ? 1 : 0]); else if (c === 'g') gates.push(s); else if (c === 'l') set.push([s, +((r() < 0.5 ? -1 : 1) * half * 0.52).toFixed(1), 'log']); /* pień leży z boku, środkiem da się przejechać */ else if (c === 'r') rocks.push([s, -3.4], [s + 26, 3.2], [s + 52, -2.6]); });
  return { area, id, name, type, diff, at, len, half, kicks, gates, rocks, set, text, coins: SECRET_COINS[diff] };
};
const A = 'massif', B = 'oberland';
export const SECRETS = [
  S(A, 'szept', 'Szept Świerków', 'Las', 'Trudna', [1483.78, 367.43], 1800, 'kldkkl', 'Zasypana ścieżka przez najstarszą część lasu nad Kleinalp'),
  S(A, 'schody', 'Orle Schody', 'Skały', 'Bardzo trudna', [1467.05, 434.57], 912, 'dDgd', 'Cztery skalne stopnie, a za ostatnim otwarty stok'),
  S(A, 'blekitna', 'Błękitna Droga', 'Lodowiec', 'Średnia', [1629.44, 394.55], 1900, 'kkKkKk', 'Długa fala lodu pod Rimpfischhornem, skocznia za skocznią'),
  S(A, 'tyly', 'Za Monte Rosą', 'Skały', 'Ekstremalna', [1653.36, 565.5], 1900, 'dDgrDdr', 'Wschodnia strona najwyższej góry Szwajcarii, progi i głazy'),
  S(A, 'krysztal', 'Kryształowy Korytarz', 'Lodowiec', 'Trudna', [1551.88, 519.29], 972, 'gkKg', 'Dwie bramy wśród seraków i błękitny lód między nimi'),
  S(A, 'cien', 'Cień Matterhornu', 'Skały', 'Bardzo trudna', [1339.79, 436.05], 1236, 'rgdDk', 'Rynna, do której słońce zagląda raz w roku'),
  S(A, 'furgg', 'Fale Furgg', 'Lodowiec', 'Średnia', [1346.88, 518.88], 1764, 'kkKkkK', 'Sześć skoczni w równym rytmie, wprost na Matterhorn'),
  S(A, 'amfi', 'Ukryty Amfiteatr', 'Skały', 'Bardzo trudna', [1425.63, 541.61], 1164, 'dKgD', 'Skalna niecka pod płaskowyżem, niewidoczna z żadnej trasy'),
  S(A, 'nora', 'Limbowa Nora', 'Las', 'Trudna', [1517.46, 682.43], 1032, 'ldkl', 'Wąski przejazd między limbami nad Staffal'),
  S(A, 'wrota', 'Kamienne Wrota', 'Skały', 'Ekstremalna', [1564.28, 628.5], 1872, 'grgDrgd', 'Trzy skalne bramy jedna za drugą, a między nimi głazy'),
  S(A, 'przemyt', 'Ścieżka Przemytników', 'Las', 'Średnia', [1673.29, 630.56], 1900, 'klklkKl', 'Tędy nocą noszono towar przez granicę. Zostały pnie i śnieg'),
  S(A, 'kotlytrzy', 'Trzy Kotły', 'Dolina', 'Trudna', [1612.77, 333.91], 1900, 'KkdKkD', 'Trzy niecki spięte progami, każda głębsza od poprzedniej'),
  S(A, 'kozice', 'Las Kozic', 'Las', 'Bardzo trudna', [1693.52, 157.59], 1080, 'ldlKd', 'Stromy las nad Saas, w którym częściej widać kozice niż ludzi'),
  S(A, 'rzeka', 'Zamarznięta Rzeka', 'Lodowiec', 'Średnia', [1813.67, 116.56], 1900, 'kKkkKk', 'Lodowy jęzor pod Lagginhornem, gładki i szybki'),
  S(A, 'pazur', 'Pazur', 'Skały', 'Ekstremalna', [1389.54, 250.38], 1008, 'DgDr', 'Najbardziej stroma z ukrytych linii. Dwa wysokie progi'),
  S(A, 'wilczy', 'Wilczy Tunel', 'Las', 'Bardzo trudna', [1502.39, 311.73], 1356, 'ldklD', 'Korytarz w Mrocznym Lesie, ciasny i ciemny nawet w południe'),
  S(A, 'echo', 'Dolina Echa', 'Dolina', 'Trudna', [1310, 266.95], 1896, 'kKgkKd', 'Zawieszona dolina pod Zinalrothornem. Echo wraca trzy razy'),
  S(A, 'modrzew', 'Modrzewiowy Labirynt', 'Las', 'Trudna', [1120.58, 217.82], 1680, 'lkdlkK', 'Polany, pnie i zakręty w lesie nad Val d’Hérens'),
  S(A, 'serce', 'Serce Lodowca', 'Lodowiec', 'Trudna', [972.09, 460.02], 1632, 'gkKgk', 'Środkiem lodowca Cheilon, przez dwie naturalne bramy'),
  S(A, 'polany', 'Nocne Polany', 'Las', 'Średnia', [698.7, 158.8], 1900, 'kklkKkl', 'Łańcuch polan pod Savoleyres, każda z własną skocznią'),
  S(A, 'jar', 'Diabelski Jar', 'Skały', 'Ekstremalna', [664.29, 153.25], 1900, 'drlDgrD', 'Głęboki jar w lesie. Kto raz wjedzie, musi zjechać do końca'),
  S(A, 'grancomb', 'Zapomniana Grań', 'Skały', 'Ekstremalna', [757.58, 557.21], 1900, 'DrgdDr', 'Boczne żebro Grand Combin, nieopisane w żadnym przewodniku'),
  S(A, 'jarargent', 'Jar Argentière', 'Las', 'Bardzo trudna', [260.99, 512.35], 1704, 'ldKldD', 'Leśny skrót spod Grands Montets aż do wioski'),
  S(A, 'pastwiska', 'Pastwiska Champex', 'Dolina', 'Średnia', [501.95, 403.13], 1900, 'kkKlkK', 'Letnie hale, które zimą zamieniają się w naturalny snowpark'),
  S(A, 'kurtyna', 'Za Kurtyną Jorasses', 'Dolina', 'Trudna', [345.09, 681.38], 1900, 'kDkKgd', 'Kocioł schowany za północną ścianą Grandes Jorasses'),
  S(A, 'taras', 'Taras Olbrzyma', 'Lodowiec', 'Trudna', [143.8, 748.42], 948, 'KgKk', 'Cztery tysiące metrów nad poziomem morza i dwie wielkie skocznie'),
  S(A, 'dzwonz', 'Zachodni Dzwon', 'Dolina', 'Bardzo trudna', [97.29, 740.17], 1900, 'dKrDkK', 'Dziki stok pod Dôme du Goûter, na którym słychać własne serce'),
  S(A, 'pocztowa', 'Stara Trasa Pocztowa', 'Las', 'Bardzo trudna', [211.14, 596.73], 1284, 'lDlkd', 'Tędy sto lat temu zjeżdżał listonosz z Montenvers'),
  S(A, 'wloski', 'Włoski Sekret', 'Las', 'Trudna', [248.59, 862.07], 1080, 'klKl', 'Miejscowi z Courmayeur nie przyznają się, że to istnieje'),
  S(A, 'turnie', 'Między Turniami', 'Skały', 'Ekstremalna', [238.27, 56.37], 1900, 'grDgrDg', 'Trzy przejścia przez skalny grzebień Dents du Midi'),
  S(A, 'bezimienna', 'Bezimienna', 'Las', 'Średnia', [956.58, 724.95], 1212, 'kKkl', 'Las w Pustych Górach. Nikt nie zdążył nadać mu nazwy'),
  S(B, 'kolejarze', 'Szlak Kolejarzy', 'Las', 'Średnia', [327.26, 263.78], 1900, 'klkKlk', 'Nieczynna linia zębatki przez las pod Wengernalp'),
  S(B, 'trummel', 'Trümmelbach', 'Skały', 'Bardzo trudna', [346.12, 292.69], 1020, 'dlDd', 'Zamarznięte koryto potoku spod trzech olbrzymów'),
  S(B, 'podguggi', 'Pod Guggi', 'Las', 'Trudna', [383.68, 294.32], 1824, 'kdKlkd', 'Od lodowca do lasu jedną linią, w cieniu Eigeru'),
  S(B, 'srebrny', 'Srebrny Firn', 'Lodowiec', 'Trudna', [375.83, 358.09], 1440, 'KgkKd', 'Zjazd z ramienia Jungfrau po najczystszym śniegu regionu'),
  S(B, 'rottalsek', 'Dolina Rottal', 'Skały', 'Bardzo trudna', [341.82, 383.24], 1620, 'rdgKrD', 'Zamknięta ścianami dolina za Silberhornem'),
  S(B, 'sefinen', 'Las Sefinen', 'Las', 'Trudna', [201.24, 357.26], 1032, 'lkdl', 'Świerki na dnie skalnego amfiteatru'),
  S(B, 'gloria', 'Tyły Piz Gloria', 'Skały', 'Ekstremalna', [187.72, 323.62], 984, 'DgrD', 'Druga strona Schilthornu, której nie widać z tarasu restauracji'),
  S(B, 'tunel', 'Zielony Tunel', 'Las', 'Trudna', [326.95, 227.99], 1900, 'lkdKlkd', 'Tysiąc metrów różnicy poziomów pod gałęziami nad Wengen'),
  S(B, 'zamek', 'Kamienny Zamek', 'Skały', 'Bardzo trudna', [428.04, 75.46], 1524, 'grdgKD', 'Skalne mury i bramy tuż pod szczytem Faulhornu'),
  S(B, 'drwale', 'Ścieżka Drwali', 'Las', 'Średnia', [523.4, 103.29], 1356, 'lklKl', 'Tam, gdzie drwale z Grindelwaldu zostawili swoje pnie'),
  S(B, 'bramaw', 'Brama Wetterhornu', 'Skały', 'Ekstremalna', [575.4, 171.08], 948, 'DgDr', 'Jedyne przejście przez zachodnią ścianę. Nie ma drugiego'),
  S(B, 'wieczny', 'Wieczny Śnieg', 'Lodowiec', 'Średnia', [516.53, 336.07], 1900, 'kKkkKkK', 'Siedem skoczni na lodowcu pod Fiescherhornem'),
  S(B, 'koniec', 'Koniec Świata', 'Lodowiec', 'Bardzo trudna', [588.17, 352.2], 1632, 'KdgKDk', 'Najdalszy zakątek mapy, pod samym Finsteraarhornem'),
  S(B, 'cicha', 'Cicha Dolina', 'Dolina', 'Średnia', [195.61, 467.52], 1344, 'kKkgK', 'Dolina bez wyciągu, bez domu i bez jednego śladu'),
];
export const secretById = (id) => SECRETS.find((s) => s.id === id);
/** Zestawienie dla kolekcji i mapy: ile sekretów jest w regionie gry. */
export const secretsOf = (area) => SECRETS.filter((s) => s.area === area);
