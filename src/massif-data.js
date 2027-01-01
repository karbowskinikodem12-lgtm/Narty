// Masyw: jeden wielki świat z prawdziwej rzeźby Alp (17 × 21 km). Współrzędne [u, v] to komórki mapy wysokości po 53,1 m: u rośnie na wschód, v na południe.
// Nazwy są zmyślone; tylko kształt gór jest prawdziwy.

/** Wycinek mapy, po którym się jeździ, i punkt (0, 0) świata gry. */
export const AREA = { u0: 388, v0: 196, u1: 700, v1: 588, uc: 544, vc: 392, sea: 2200 };

/** Regiony: `at` to środki obszaru (punkt należy do regionu, którego środek jest najbliżej). */
export const REGIONS = [
  { id: 'dolina', name: 'Dolina Kleinalp', color: '#3f9b57', diff: 'Łatwy i średni', at: [[489, 393], [520, 385], [505, 350], [470, 415], [505, 430]], text: 'Serce masywu: wioska, świerkowe lasy i szerokie trasy do samych domów.' },
  { id: 'tarasy', name: 'Słoneczne Tarasy', color: '#f4b400', diff: 'Łatwy', at: [[600, 425], [655, 415], [545, 418]], text: 'Rozległe, łagodne hale ponad doliną. Najlepsze miejsce na pierwszy zjazd w puchu.' },
  { id: 'lodowiec', name: 'Lodowiec Gwiezdny', color: '#35a7d6', diff: 'Trudny', at: [[530, 485], [600, 478], [645, 470], [650, 535], [600, 525], [540, 525]], text: 'Pod najwyższym szczytem masywu, 4518 m. Ogromne pola firnu, seraki i wieczny śnieg.' },
  { id: 'plaskowyz', name: 'Biały Płaskowyż', color: '#8d6bd1', diff: 'Średni', at: [[420, 480], [440, 530], [400, 560], [462, 560], [410, 442]], text: 'Wysokie, falujące plateau ponad chmurami. Stolica freestyle’u z halfpipe’em.' },
  { id: 'kotly', name: 'Kotły Rotkar', color: '#e4572e', diff: 'Średni i trudny', at: [[655, 352], [622, 352], [640, 295], [688, 335], [690, 285]], text: 'Trzy ogromne kotły jeden nad drugim: otwarte ściany, muldy i naturalne skocznie.' },
  { id: 'sciana', name: 'Dzika Ściana', color: '#22262f', diff: 'Ekstremalny', at: [[440, 300], [440, 240], [405, 220], [480, 262], [400, 335], [440, 345]], text: 'Ponad 1500 m przewyższenia, pasy skał i wąskie żleby. Bez ratraka i bez litości.' },
  { id: 'las', name: 'Mroczny Las', color: '#1f6b4f', diff: 'Średni i trudny', at: [[562, 312], [540, 345], [560, 250], [585, 365], [600, 225], [545, 215]], text: 'Gęste świerki, głęboka dolina potoku i ukryte przejazdy między skałami.' },
];

export const COLORS = { green: ['Zielona', '#2f9e44'], blue: ['Niebieska', '#1769d2'], red: ['Czerwona', '#d81f2a'], black: ['Czarna', '#15181f'] };
/** Przygotowane trasy; przebieg wytyczony po rzeźbie tak, żeby nigdzie nie trzeba było podchodzić. */
export const PISTES = [
  { id: 'panorama', name: 'Panorama', color: 'blue', half: 20, pts: [652.0,424.0,649.1,424.7,646.1,425.4,643.2,425.4,640.2,424.8,637.3,424.2,634.3,423.9,631.3,423.6,628.3,423.3,625.3,423.6,622.5,424.5,619.6,425.6,616.8,426.7,613.9,427.2,611.0,426.8,608.2,425.8,605.4,424.6,602.6,423.6,599.7,422.7,596.8,422.0,594.0,421.1,591.2,420.1,588.3,419.3,585.4,418.9,582.5,418.3,579.6,417.5,576.7,416.7,573.8,416.2,570.8,416.0,567.9,415.6,565.0,414.8,562.4,413.6,560.0,412.0] },
  { id: 'dluga', name: 'Długa Kleinalp', color: 'blue', half: 21, pts: [560.0,412.0,557.2,410.8,554.4,409.6,551.5,408.5,548.6,407.8,545.6,407.4,542.6,406.9,539.7,405.9,537.0,404.6,534.1,403.8,531.1,403.6,528.4,403.3,526.1,402.3,523.4,401.5,520.5,401.2,517.5,401.3,514.6,401.5,511.7,401.2,508.8,400.8,505.8,400.7,502.9,400.8,499.9,400.9,497.0,400.6,494.2,399.6,491.9,398.0,490.1,395.7,489.0,393.0] },
  { id: 'promenada', name: 'Promenada', color: 'green', half: 23, pts: [634.0,420.0,631.3,421.0,628.3,421.3,625.4,421.1,622.4,420.7,619.4,420.1,616.6,419.0,614.0,417.7,611.3,416.2,608.6,415.0,605.8,413.8,603.1,412.6,600.5,411.6,598.0,412.0] },
  { id: 'gran', name: 'Grań Zachodnia', color: 'red', half: 16, pts: [562.0,447.0,559.5,448.7,557.0,450.4,554.2,451.6,551.3,452.2,548.3,452.4,545.4,451.8,542.7,450.5,540.0,449.1,537.4,447.5,534.9,445.8,532.5,443.9,530.1,442.1,527.6,440.4,524.9,438.9,522.5,437.2,520.8,434.9,519.4,432.4,517.4,430.4,515.1,428.5,513.0,426.4,511.2,424.0,509.3,421.7,507.0,420.0,504.3,418.6,501.7,417.1,499.3,415.3,497.0,413.3,494.6,411.5,492.0,410.0] },
  { id: 'bialy', name: 'Biały Szlak', color: 'blue', half: 22, pts: [444.0,575.0,444.3,572.1,443.6,569.3,442.2,566.8,440.9,564.0,439.9,561.2,438.9,558.3,438.0,555.4,436.9,552.6,435.6,549.9,434.1,547.2,432.5,544.6,431.0,542.0,430.0,539.3,430.2,536.5,431.7,534.0,434.1,532.3,436.5,530.7,437.7,528.4,437.5,525.6,436.6,522.8,435.8,519.9,435.4,517.1,435.6,514.1,436.3,511.3,436.8,508.4,436.9,505.5,436.9,502.6,436.0,500.0] },
  { id: 'staw', name: 'Czarny Staw', color: 'red', half: 15, pts: [436.0,500.0,434.7,497.5,432.5,495.5,429.9,494.0,427.3,492.4,424.7,490.9,422.1,489.4,419.6,487.8,417.2,486.0,414.9,484.0,412.7,482.0,410.7,479.7,408.9,477.3,407.4,474.7,406.0,472.1,404.7,469.4,403.4,466.6,402.4,463.8,401.9,460.9,402.3,458.1,403.8,455.8,406.3,454.5,409.1,453.9,412.0,453.3,414.7,452.0,416.9,450.1,418.8,447.8,420.3,445.3,421.0,442.5,420.3,439.9,418.5,437.7,416.4,435.6,414.1,433.7,411.5,432.4,408.8,431.1,406.0,430.0] },
  { id: 'rotkar', name: 'Rotkar', color: 'red', half: 18, pts: [684.0,336.0,681.0,336.0,678.0,336.0,675.1,336.0,672.1,335.7,669.1,335.4,666.2,335.1,663.2,335.3,660.3,335.9,657.5,336.7,654.7,337.8,651.9,338.9,649.2,340.2,646.6,341.5,643.9,342.9,641.3,344.2,638.5,345.1,635.5,345.2,632.4,345.2,629.5,345.7,626.8,346.8,624.7,348.9,622.7,350.4,620.1,350.2,617.3,349.2,614.4,348.6,611.5,347.9,609.0,346.4,607.0,344.2,606.0,343.0] },
  { id: 'potok', name: 'Dolina Potoku', color: 'blue', half: 15, pts: [606.0,343.0,607.2,340.9,607.2,338.2,606.6,335.2,605.6,332.4,604.2,329.7,602.6,327.1,601.0,324.5,599.2,322.0,597.5,319.5,595.7,317.1,593.7,314.8,591.8,312.5,589.7,310.3,587.3,308.6,584.9,306.8,582.8,304.5,580.8,302.4,578.2,300.9,575.6,299.4,573.1,297.6,570.8,295.7,568.2,294.0,565.5,292.7,562.7,291.4,560.0,290.1,557.3,288.8,554.8,287.3,552.2,285.9,549.6,284.6,547.0,283.3,544.5,281.8,542.2,280.4,540.0,280.3,537.5,280.6,534.9,280.8,532.3,281.6,531.0,282.0] },
  { id: 'swierk', name: 'Świerkowa', color: 'red', half: 17, pts: [540.0,378.0,538.0,380.2,535.6,382.1,533.0,383.5,530.1,384.2,527.1,384.5,524.0,384.6,521.0,384.5,518.0,384.6,515.1,385.2,512.3,386.4,509.6,387.8,507.1,389.5,504.6,391.2,502.1,392.9,499.5,394.4,496.7,395.4,493.8,395.5,491.1,394.8,489.0,393.0] },
  { id: 'lodowa', name: 'Lodowcowa', color: 'blue', half: 26, pts: [655.0,462.0,652.3,463.2,649.5,463.9,646.7,464.5,644.2,465.9,641.9,467.8,639.6,469.6,637.0,471.0,634.2,471.9,631.3,472.1,628.5,471.6,625.6,471.2,622.7,471.5,619.9,472.3,617.1,473.3,614.2,474.2,611.4,474.9,608.5,475.1,605.7,474.4,602.9,473.7,600.0,473.7,597.1,473.6,594.1,473.6,591.1,473.8,588.2,474.0,585.2,474.0,582.2,473.9,579.3,473.9,576.4,474.3,573.4,474.5,570.6,475.0,568.2,476.4,566.3,478.6,564.5,480.8,562.0,482.1,559.2,482.3,556.3,481.6,553.5,480.6,550.7,479.7,547.8,478.9,545.0,478.5,542.1,478.9,539.2,479.6,536.3,480.5,533.5,481.5,530.6,482.4,527.7,482.8,524.7,482.8,521.7,482.3,518.8,481.5,515.9,480.8,512.9,480.5,509.9,480.4,506.9,480.4,503.9,480.8,500.9,481.3,498.0,482.0] },
  { id: 'zleb', name: 'Żleb Kamienny', color: 'black', half: 12, pts: [450.0,286.0,451.5,283.3,453.0,280.7,454.4,278.1,455.9,275.4,457.7,273.0,459.9,270.9,462.2,269.0,464.8,267.4,467.4,265.8,469.8,264.1,472.2,262.8,475.0,262.5,477.9,262.5,480.7,261.6,483.4,260.2,486.0,258.8,488.7,257.6,491.6,256.7,494.6,256.2,497.5,255.7,500.5,255.3,503.5,255.0,506.4,254.2,509.2,253.1,512.1,252.6,514.9,253.3,517.3,255.1,519.2,257.4,520.6,260.1,522.0,262.8,523.9,264.6,526.0,264.3,527.0,262.0] },
  { id: 'kociol', name: 'Kocioł', color: 'red', half: 17, pts: [660.0,300.0,661.9,302.2,662.9,304.6,662.0,306.9,660.0,309.0,658.1,311.1,657.0,313.8,656.5,316.7,656.0,319.6,655.9,322.5,655.8,325.3,654.5,327.6,652.0,329.0,649.3,330.2,646.6,331.3,643.8,332.3,641.0,333.4,638.2,334.4,635.4,335.5,632.6,336.4,629.7,336.8,626.8,336.7,623.8,336.3,620.9,335.9,617.9,335.6,614.9,335.4,612.0,335.0] },
  { id: 'halna', name: 'Halna', color: 'red', half: 17, pts: [655.0,362.0,653.6,359.5,651.6,357.4,649.1,356.0,646.4,354.9,643.7,354.6,641.2,355.6,638.8,357.0,636.0,357.6,633.1,357.8,630.2,358.2,627.3,358.8,624.4,359.3,621.5,359.8,618.6,360.3,616.2,359.6,614.4,357.4,613.0,354.7,611.7,352.0,610.2,349.3,608.7,346.7,606.9,344.2,606.0,343.0] },
  { id: 'brama', name: 'Lodowa Brama', color: 'black', half: 14, pts: [634.0,500.0,631.2,499.0,628.3,498.3,625.4,497.4,622.7,496.3,620.0,495.0,617.1,494.1,614.2,493.4,611.4,492.4,608.6,491.3,605.7,490.6,602.8,490.2,599.8,490.0,596.8,489.6,593.9,489.0,591.0,488.3,588.0,488.1,585.0,488.0] },
  { id: 'trawers', name: 'Trawers', color: 'red', half: 15, pts: [470.0,560.0,467.8,558.0,465.7,555.9,463.8,553.9,462.7,551.4,462.3,548.5,461.6,545.7,460.4,543.0,458.6,540.7,456.7,538.4,454.9,536.1,452.7,534.2,450.1,533.2,447.3,532.5,444.9,531.1,444.0,530.0] },
];

/** Snowparki: `at` początek, `dir` kierunek na mapie (stopnie: 0 = wschód, 90 = południe), `set` to [odległość, bok, rodzaj, obrót w stopniach]. */
export const PARKS = [
  { id: 'funpark', name: 'Kleinalp Funpark', region: 'dolina', at: [545, 386], dir: 194, len: 560, half: 30, diff: 'Łatwy', text: 'Małe kickery, boxy i rollery. Równa linia do nauki pierwszych trików.',
    set: [[70, -12, 'small'], [70, 8, 'small'], [112, -14, 'box'], [112, 2, 'box'], [112, 15, 'rail'], [160, 0, 'roller'], [172, 0, 'roller'], [184, 0, 'roller'], [232, -12, 'small'], [232, 6, 'med'], [284, -14, 'rail'], [284, 0, 'rainbow'], [284, 14, 'box'], [330, -8, 'mound'], [330, 10, 'mound'], [378, -12, 'med'], [378, 8, 'small'], [430, 0, 'spine'], [470, -14, 'box'], [470, 12, 'rail'], [508, 0, 'med']] },
  { id: 'sonnenpark', name: 'Sonnenpark', region: 'tarasy', at: [659, 416], dir: 210, len: 620, half: 32, diff: 'Średni', text: 'Trzy równoległe linie: S, M i L. Rytm skok, skok, rail, skok.',
    set: [[70, -18, 'small'], [70, 0, 'med'], [70, 18, 'big'], [140, -18, 'small'], [140, 0, 'med'], [150, 18, 'big'], [212, -18, 'box'], [212, 0, 'rail'], [212, 16, 'rainbow'], [262, -18, 'small'], [262, 0, 'med'], [270, 18, 'big'], [336, -18, 'rail'], [336, 0, 'box'], [336, 16, 'rail'], [392, -18, 'med'], [392, 0, 'hip'], [400, 18, 'mega'], [474, -14, 'mound'], [474, 4, 'mound'], [510, -18, 'box'], [510, 0, 'log'], [520, 18, 'big'], [566, -10, 'med'], [566, 10, 'med']] },
  { id: 'xxl', name: 'Glacier XXL', region: 'lodowiec', at: [605, 542], dir: 210, len: 640, half: 36, diff: 'Trudny', text: 'Najwyższy park masywu, 3300 m. Same wielkie skocznie z długim lądowaniem.',
    set: [[80, -12, 'big'], [80, 14, 'mega'], [184, -14, 'mega'], [184, 14, 'giant'], [306, -14, 'giant'], [306, 14, 'mega'], [420, 0, 'giant'], [420, -24, 'big'], [420, 24, 'big'], [532, -13, 'mega'], [532, 13, 'hip']] },
  { id: 'pipe', name: 'Biały Halfpipe', region: 'plaskowyz', at: [410, 491], dir: 239, len: 600, half: 36, diff: 'Średni i trudny', text: 'Halfpipe o długości 190 m, a obok ogród raili. Na dole quarterpipe.',
    set: [[60, -13, 'pipe'], [56, 24, 'rail'], [88, 18, 'box'], [88, 30, 'rainbow'], [120, 24, 'rail'], [152, 18, 'log'], [152, 30, 'rail'], [184, 24, 'rainbow'], [216, 18, 'rail'], [216, 30, 'box'], [300, -18, 'med'], [300, 0, 'big'], [300, 18, 'med'], [356, -16, 'rail'], [356, 0, 'rail'], [356, 16, 'rail'], [404, -18, 'spine'], [404, 2, 'box'], [404, 18, 'hip'], [460, -12, 'mega'], [460, 12, 'big'], [548, 0, 'quarter']] },
  { id: 'slopestyle', name: 'Rotkar Slopestyle', region: 'kotly', at: [665, 347], dir: 254, len: 660, half: 30, diff: 'Trudny', text: 'Kurs jak na zawodach: trzy sekcje raili, trzy skocznie i quarterpipe na koniec.',
    set: [[50, -14, 'rail'], [50, 0, 'rainbow'], [50, 14, 'box'], [92, -8, 'rail'], [92, 10, 'log'], [132, -14, 'box'], [132, 0, 'rail'], [132, 14, 'rail'], [188, -11, 'big'], [188, 12, 'mega'], [284, -12, 'mega'], [284, 11, 'hip'], [384, 0, 'giant'], [384, -21, 'big'], [486, -12, 'rail'], [486, 12, 'rainbow'], [524, -9, 'spine'], [524, 11, 'big'], [606, 0, 'quarter']] },
  { id: 'lesny', name: 'Leśny Park', region: 'dolina', at: [455, 416], dir: 315, len: 440, half: 24, diff: 'Średni', text: 'Park z tego, co dał las: kłody, pnie, garby i śnieżne grzbiety między świerkami.',
    set: [[40, -8, 'log'], [40, 10, 'mound'], [70, 6, 'log'], [70, -12, 'mound'], [104, 0, 'spine'], [140, -11, 'log'], [140, 3, 'mound'], [140, 15, 'log'], [176, -5, 'mound'], [176, 12, 'mound'], [210, 0, 'log'], [240, -12, 'spine'], [240, 9, 'hip'], [282, 0, 'roller'], [294, 0, 'roller'], [320, -10, 'log'], [320, 10, 'log'], [350, 0, 'mound'], [384, -9, 'med'], [384, 9, 'log']] },
];

/** Wyciągi krzesełkowe: dolna i górna stacja. */
export const LIFTS = [
  { id: 'swierkowa', name: 'Świerkowa', bottom: [491.5, 391], top: [540, 378] },
  { id: 'kleinalp', name: 'Kleinalp Express', bottom: [492, 396], top: [560, 413] },
  { id: 'panorama', name: 'Panorama', bottom: [562, 414], top: [634, 421.5] },
  { id: 'grzbiet', name: 'Grzbietowa', bottom: [499, 481], top: [561, 448] },
  { id: 'lodowiec', name: 'Lodowcowa', bottom: [585, 486.5], top: [633, 499] },
  { id: 'rotkar', name: 'Rotkar', bottom: [607, 342], top: [655, 361] },
  { id: 'kociol', name: 'Kocioł', bottom: [613, 334.5], top: [661, 300.5] },
  { id: 'plaskowyz', name: 'Biały Płaskowyż', bottom: [436.5, 501], top: [444.5, 574] },
  { id: 'sciana', name: 'Dzika Ściana', bottom: [528, 263], top: [451, 286.5] },
  { id: 'potok', name: 'Leśna', bottom: [532, 283], top: [566, 300] },
];

/** Strefy freeride: łamana `pts` i promień `r` w metrach. `feat`: czego jest tu więcej (muldy, naturalne skocznie, skały, puch). */
export const ZONES = [
  { id: 'biel', name: 'Wielka Biel', region: 'tarasy', kind: 'Otwarte zbocza', diff: 'Łatwa', r: 620, pts: [655, 436, 625, 434, 590, 432], feat: {}, text: 'Kilka kilometrów otwartego stoku bez jednego drzewa.' },
  { id: 'dziewicze', name: 'Dziewicze Pola', region: 'lodowiec', kind: 'Głęboki puch', diff: 'Średnia', r: 560, pts: [612, 528, 592, 516, 572, 505], feat: { pow: 1 }, text: 'Lodowcowe plateau z najgłębszym śniegiem w masywie.' },
  { id: 'gwiezdna', name: 'Gwiezdna Ściana', region: 'lodowiec', kind: 'Stroma ściana', diff: 'Bardzo trudna', r: 420, pts: [650, 545, 634, 530, 620, 520], feat: { rock: 1 }, text: 'Zjazd spod samego szczytu, przez seraki i skalne progi.' },
  { id: 'seraki', name: 'Pod Serakami', region: 'lodowiec', kind: 'Formacje lodowe', diff: 'Trudna', r: 420, pts: [540, 530, 535, 510, 528, 494], feat: { kick: 0.6 }, text: 'Falujący lód, progi i fałdy, z których się skacze.' },
  { id: 'fale', name: 'Białe Fale', region: 'plaskowyz', kind: 'Naturalne skocznie', diff: 'Średnia', r: 520, pts: [414, 520, 410, 500, 400, 482], feat: { kick: 1 }, text: 'Nawiane grzbiety jeden za drugim. Naturalny snowpark.' },
  { id: 'chmury', name: 'Nad Chmurami', region: 'plaskowyz', kind: 'Otwarte zbocza', diff: 'Łatwa', r: 480, pts: [462, 566, 455, 548, 448, 535], feat: {}, text: 'Łagodny firn na 3600 m z widokiem na cały masyw.' },
  { id: 'muldy', name: 'Pole Muld', region: 'kotly', kind: 'Naturalne muldy', diff: 'Trudna', r: 430, pts: [672, 352, 655, 350, 632, 352], feat: { mogul: 1 }, text: 'Setki naturalnych garbów na równym, stromym stoku.' },
  { id: 'kotlyw', name: 'Wielki Kocioł', region: 'kotly', kind: 'Otwarte zbocza', diff: 'Trudna', r: 480, pts: [655, 290, 635, 292, 618, 300], feat: { pow: 0.6 }, text: 'Amfiteatr o średnicy półtora kilometra, puch trzyma tu najdłużej.' },
  { id: 'skocznie', name: 'Skocznie Olbrzyma', region: 'kotly', kind: 'Naturalne skocznie', diff: 'Trudna', r: 420, pts: [690, 345, 675, 342, 660, 338], feat: { kick: 1 }, text: 'Nawisy i śnieżne lipy, z których leci się naprawdę daleko.' },
  { id: 'urwisko', name: 'Urwisko', region: 'sciana', kind: 'Stroma ściana', diff: 'Ekstremalna', r: 480, pts: [428, 232, 448, 236, 470, 245], feat: { rock: 1 }, text: 'Czterdzieści pięć stopni, pasy skał i puste powietrze pod nartami.' },
  { id: 'wschodnia', name: 'Wschodnia Flanka', region: 'sciana', kind: 'Strome zbocza', diff: 'Bardzo trudna', r: 480, pts: [442, 312, 455, 306, 475, 295], feat: { rock: 0.5, pow: 0.5 }, text: 'Długi, stromy zjazd z grani aż do potoku.' },
  { id: 'labirynt', name: 'Labirynt Skalny', region: 'sciana', kind: 'Przejazdy między skałami', diff: 'Bardzo trudna', r: 380, pts: [425, 300, 440, 290, 455, 282], feat: { rock: 1.3 }, text: 'Skalne żebra i ukryte korytarze. Jeden z nich prowadzi aż na dół.' },
  { id: 'mrok', name: 'Mroczny Las', region: 'las', kind: 'Zjazd leśny', diff: 'Trudna', r: 440, pts: [556, 325, 545, 318, 530, 312], feat: { tree: 1 }, text: 'Stromo między świerkami. Cisza, puch i ciasne skręty.' },
  { id: 'dolinap', name: 'Głęboka Dolina', region: 'las', kind: 'Głęboka dolina', diff: 'Średnia', r: 360, pts: [604, 340, 594, 322, 580, 300], feat: {}, text: 'Naturalna rynna między ścianami: pełna skrętów z jednej ściany na drugą.' },
  { id: 'polany', name: 'Świerkowe Polany', region: 'dolina', kind: 'Zjazd leśny', diff: 'Średnia', r: 420, pts: [528, 372, 512, 378, 498, 384], feat: { tree: 0.6 }, text: 'Rzadki las i polany nad samą wioską.' },
  { id: 'hala', name: 'Hala pod Granią', region: 'dolina', kind: 'Otwarte zbocza', diff: 'Łatwa', r: 400, pts: [515, 436, 502, 426, 490, 416], feat: { kick: 0.4 }, text: 'Otwarta hala z garbami i łagodnym wyjazdem do lasu.' },
];

/** Ukryte żleby: od tego punktu prowadzą w dół po linii spadku, między skalnymi ścianami. */
export const CHUTES = [
  { id: 'igla', name: 'Ucho Igielne', at: [432, 292], len: 1300, half: 7 }, { id: 'szczelina', name: 'Szczelina', at: [436, 240], len: 1200, half: 6.5 }, { id: 'komin', name: 'Komin', at: [448, 262], len: 900, half: 6 },
  { id: 'kly', name: 'Kły', at: [640, 528], len: 1000, half: 8 }, { id: 'wrota', name: 'Wrota Gwiazd', at: [622, 508], len: 800, half: 9 }, { id: 'rynna', name: 'Rynna Świstaka', at: [548, 330], len: 1000, half: 7 },
  { id: 'kruk', name: 'Kruczy Żleb', at: [668, 285], len: 900, half: 8 }, { id: 'zawrat', name: 'Zawrat', at: [560, 372], len: 800, half: 8 }, { id: 'dzwon', name: 'Dzwonnica', at: [470, 540], len: 1000, half: 9 },
];

/** Szczyty: nazwa i przybliżone położenie (gra sama znajduje najwyższy punkt w pobliżu). */
export const PEAKS = [
  ['Gwiezdny Róg', 660, 543], ['Iglica Północna', 644, 224], ['Biała Korona', 608, 581], ['Trzy Siostry', 592, 575], ['Halny', 641, 245], ['Kamienny Król', 658, 201], ['Strażnik', 653, 285], ['Lodowa Baszta', 550, 585],
  ['Rotkarhorn', 682, 367], ['Sokoli Dziób', 398, 285], ['Zamarzły Wierch', 520, 562], ['Kozia Głowa', 697, 325], ['Mały Zamarzły', 483, 545], ['Kruczy Wierch', 421, 240], ['Śpiący Mnich', 465, 580], ['Turnia Wiatrów', 614, 450],
];

/** Zabudowa: schroniska przy trasach i dwie wioski. */
export const HUTS = [
  ['Schronisko Świstak', 561.5, 410.2], ['Panorama 3100', 636, 418.5], ['Chata pod Granią', 559.5, 449.5], ['Bacówka Lodowcowa', 631.5, 501], ['Schronisko Rotkar', 656.5, 358.5], ['Chata Kotłowa', 658.5, 298.5], ['Biały Dom', 442, 576], ['Strzecha nad Stawem', 434, 498.5], ['Leśniczówka', 567.5, 302], ['Ostatnia Chata', 449.5, 284], ['Gorąca Czekolada', 604.5, 344.5], ['Szałas Świerkowy', 541.5, 380],
];
export const VILLAGES = [{ name: 'Kleinalp', at: [488.5, 394.5], n: 16, r: 150 }, { name: 'Unterwald', at: [530.5, 281], n: 9, r: 105 }];

/** Dodatkowe punkty startu poza górnymi stacjami, parkami, strefami i szczytami. */
export const SUMMIT_STARTS = ['Gwiezdny Róg', 'Iglica Północna', 'Rotkarhorn', 'Strażnik', 'Zamarzły Wierch', 'Śpiący Mnich', 'Kruczy Wierch', 'Turnia Wiatrów'];
