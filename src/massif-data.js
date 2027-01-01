// Wielkie Alpy: jeden świat z prawdziwej rzeźby gór od Mont Blanc po Weissmies (99 × 51 km). Współrzędne [u, v] to komórki mapy wysokości po 53,1 m: u rośnie na wschód, v na południe.
// Kształt gór, nazwy i wysokości szczytów są prawdziwe; przebieg tras, parki i część nazw są wymyślone na potrzeby gry. Ten plik powstaje z planera tras, który szuka stromych linii bez podejść.

import { OBERLAND } from './oberland-data.js';

/** Obszar jazdy i punkt (0, 0) świata gry (`uc`, `vc` przenoszą się w okolicę startu). `sea`: wysokość n.p.m. poziomu zero, `vs`: o ile góry są bardziej strome niż w rzeczywistości. */
export const AREA = { id: 'massif', u0: 12, v0: 12, u1: 1859, v1: 947, uc: 1504, vc: 392, sea: 2200, vs: 1.35, w: 1872, h: 960 };
/** Wysokość nad poziomem morza dla wysokości `y` świata gry. */
export const altitude = (y) => y / AREA.vs + AREA.sea;

/** Regiony: `at` to środki obszaru (punkt należy do regionu, którego środek jest najbliżej). */
export const REGIONS = [
  { id: 'dolina', name: "Dolina Kleinalp", color: '#3f9b57', diff: 'Łatwy i średni', at: [[1449,393],[1480,385],[1465,350],[1430,415],[1465,430]], text: "Wioska u stóp wielkich gór, świerkowe lasy i trasy do samych domów." },
  { id: 'tarasy', name: "Słoneczne Tarasy", color: '#f4b400', diff: 'Łatwy', at: [[1560,425],[1615,415],[1505,418]], text: "Rozległe hale ponad doliną. Najlepsze miejsce na pierwszy zjazd w puchu." },
  { id: 'lodowiec', name: "Monte Rosa", color: '#35a7d6', diff: 'Trudny', at: [[1490,485],[1560,478],[1605,470],[1610,535],[1560,525],[1500,525],[1619,560]], text: "Dufourspitze, 4634 m, i wielkie pola firnu pod nią. Seraki i wieczny śnieg." },
  { id: 'matterhorn', name: "Matterhorn", color: '#ff8a3d', diff: 'Ekstremalny', at: [[1311,470],[1330,430],[1290,440],[1345,490]], text: "Najsłynniejsza piramida świata, 4478 m. Ściany, lodowce i zjazd granią Hörnli." },
  { id: 'plaskowyz', name: "Biały Płaskowyż", color: '#8d6bd1', diff: 'Średni', at: [[1390,500],[1400,540],[1375,560],[1422,560]], text: "Wysokie, falujące plateau ponad chmurami. Stolica freestyle’u z halfpipe’em." },
  { id: 'cervinia', name: "Cervinia", color: '#ef5da8', diff: 'Średni', at: [[1290,560],[1330,545],[1270,600],[1320,640]], text: "Włoska strona Matterhornu: słońce, długie czerwone trasy i otwarte tarasy." },
  { id: 'ayas', name: "Ayas i Lys", color: '#c2a14d', diff: 'Trudny', at: [[1450,640],[1530,690],[1600,650],[1480,720],[1560,620]], text: "Południowe lodowce Monte Rosy i doliny, do których nikt nie zagląda." },
  { id: 'valsesia', name: "Dzika Valsesia", color: '#5b3b8c', diff: 'Ekstremalny', at: [[1690,600],[1700,500],[1700,690],[1780,600]], text: "Ogromna wschodnia ściana Monte Rosy. Raj freeride’u bez tłumów." },
  { id: 'kotly', name: "Mischabel", color: '#e4572e', diff: 'Trudny', at: [[1615,352],[1582,352],[1600,295],[1648,335],[1620,240],[1600,200],[1580,120]], text: "Dom, Täschhorn i Alphubel: cztery i pół tysiąca metrów, a pod nimi wielkie kotły." },
  { id: 'saas', name: "Saas i Weissmies", color: '#00a6a6', diff: 'Średni i trudny', at: [[1700,200],[1760,160],[1815,120],[1680,300],[1740,300]], text: "Lodowcowa wioska otoczona wieńcem czterotysięczników. Dwie strony, dwa słońca." },
  { id: 'sciana', name: "Weisshorn", color: '#22262f', diff: 'Ekstremalny', at: [[1400,300],[1400,240],[1396,208],[1440,262],[1380,330],[1440,160]], text: "Ponad 3000 m przewyższenia, pasy skał i wąskie żleby. Bez ratraka i bez litości." },
  { id: 'las', name: "Mroczny Las", color: '#1f6b4f', diff: 'Średni i trudny', at: [[1522,312],[1500,345],[1520,250],[1545,365],[1560,225],[1505,215]], text: "Gęste świerki, głęboka dolina potoku i ukryte przejazdy między skałami." },
  { id: 'zinal', name: "Zinal i Dent Blanche", color: '#4f86f7', diff: 'Trudny', at: [[1260,140],[1300,200],[1320,290],[1244,350],[1250,270]], text: "Dolina zamknięta koroną szczytów. Długie lodowce i strome trasy nad wioską." },
  { id: 'arolla', name: "Arolla", color: '#7aa23f', diff: 'Trudny', at: [[1000,440],[1060,380],[1100,300],[1080,200],[1150,420],[1120,500]], text: "Cicha dolina skiturowców: Pigne d’Arolla, Cheilon i limbowe lasy." },
  { id: 'verbier', name: "Verbier", color: '#f25f5c', diff: 'Średni i ekstremalny', at: [[818,253],[750,230],[690,223],[680,150],[850,200],[880,300]], text: "Światowa stolica freeride’u. Mont Fort, Bec des Rosses i trasy na sam dół." },
  { id: 'combin', name: "Grand Combin", color: '#9fb7c9', diff: 'Trudny', at: [[790,551],[780,460],[721,649],[860,600],[720,520]], text: "Samotny olbrzym, 4314 m. Lodowce, po których jedzie się kilometrami." },
  { id: 'bernard', name: "Święty Bernard", color: '#b08968', diff: 'Średni', at: [[635,628],[600,520],[560,640],[620,720],[660,400]], text: "Stara droga przez przełęcz, garby na stokach i cisza." },
  { id: 'argentiere', name: "Argentière", color: '#2ec4b6', diff: 'Trudny', at: [[309,530],[369,433],[382,506],[340,566],[422,586],[300,380]], text: "Aiguille Verte i Grands Montets: strome, wysokie i zawsze w puchu." },
  { id: 'blanche', name: "Vallée Blanche", color: '#a0e7ff', diff: 'Średni', at: [[235,690],[260,640],[300,640],[336,690]], text: "Najdłuższy lodowcowy zjazd Alp, z Aiguille du Midi pod ściany Jorasses." },
  { id: 'montblanc', name: "Mont Blanc", color: '#ffffff', diff: 'Ekstremalny', at: [[156,772],[126,751],[165,725],[95,720],[110,800]], text: "Dach Alp, 4806 m. Zjazd z samego wierzchołka ma ponad jedenaście kilometrów." },
  { id: 'chamonix', name: "Dolina Chamonix", color: '#3d7bd9', diff: 'Średni i trudny', at: [[150,600],[116,560],[70,640],[190,530],[170,460],[230,450]], text: "Brévent i Flégère naprzeciw Mont Blanc oraz strome lasy nad miastem." },
  { id: 'courmayeur', name: "Courmayeur", color: '#d4572a', diff: 'Trudny', at: [[290,800],[250,880],[200,830],[400,740],[440,680]], text: "Słoneczna, włoska strona Mont Blanc: Helbronner, Checrouit i Val Ferret." },
  { id: 'rodan', name: "Zębate Południe", color: '#6c757d', diff: 'Średni i trudny', at: [[290,100],[150,60],[320,190],[180,200],[460,120]], text: "Dents du Midi i Marécottes. Dzikie turnie wysoko nad doliną Rodanu." },
  { id: 'aosta', name: "Dolina Aosty", color: '#8a9a5b', diff: 'Trudny', at: [[800,760],[600,820],[980,720],[1120,620],[1100,800],[700,900]], text: "Dalekie, puste góry na południu. Tu najłatwiej o pierwszy ślad." },
];

export const COLORS = { green: ['Zielona', '#2f9e44'], blue: ['Niebieska', '#1769d2'], red: ['Czerwona', '#d81f2a'], black: ['Czarna', '#15181f'] };
/** Przygotowane trasy; przebieg wytyczony po rzeźbie tak, żeby było stromo i nigdzie nie trzeba było podchodzić. */
export const PISTES = [
  { id: 'panorama', name: "Panorama", color: 'blue', half: 25, pts: [1612.0,424.0,1608.5,424.8,1605.0,425.9,1601.4,425.1,1597.9,424.1,1594.3,423.9,1590.7,423.2,1587.1,423.0,1583.4,423.0,1579.8,423.0,1576.1,422.9,1572.5,422.2,1569.0,421.3,1565.6,419.8,1562.3,418.5,1558.7,418.8,1555.1,419.5,1551.5,419.1,1547.9,419.0,1544.2,419.0,1540.7,418.2,1537.3,416.8,1533.8,416.0,1530.1,416.0,1526.6,415.2,1523.3,413.6,1520.0,412.0] },
  { id: 'dluga', name: "Długa Kleinalp", color: 'blue', half: 26, pts: [1552.0,411.0,1548.6,409.6,1545.2,408.4,1541.6,407.9,1538.0,407.0,1534.6,405.9,1531.1,404.7,1527.5,404.2,1524.1,405.3,1520.5,406.0,1516.8,406.0,1513.2,405.8,1509.6,405.1,1506.0,405.0,1502.4,404.1,1499.1,402.6,1495.7,401.3,1492.1,401.0,1488.4,401.2,1484.8,401.9,1481.2,402.0,1477.5,402.0,1473.9,401.9,1470.4,400.8,1466.8,400.0,1463.2,400.0,1459.5,400.0,1455.9,400.0,1452.4,399.0,1449.7,396.5,1449.0,393.0] },
  { id: 'promenada', name: "Promenada", color: 'green', half: 29, pts: [1594.0,420.0,1590.3,419.0,1586.5,419.0,1582.8,418.6,1579.4,416.8,1576.1,414.9,1572.6,413.5,1568.8,413.4,1565.2,412.1,1561.6,411.0,1558.0,412.0] },
  { id: 'gran', name: "Grań Zachodnia", color: 'black', half: 20, pts: [1522.0,447.0,1518.5,446.4,1515.6,444.2,1512.5,442.3,1509.2,440.6,1506.0,439.0,1502.7,437.4,1499.5,435.7,1496.2,434.1,1493.0,432.5,1489.7,430.8,1486.5,429.1,1483.4,427.3,1480.2,425.5,1477.3,423.3,1474.7,420.7,1472.0,418.3,1468.8,416.6,1465.2,415.9,1461.8,414.8,1458.5,413.3,1455.3,411.6,1452.0,410.0] },
  { id: 'bialy', name: "Biały Szlak", color: 'blue', half: 28, pts: [1404.0,575.0,1402.4,571.7,1400.7,568.5,1399.1,565.2,1397.5,561.9,1395.8,558.7,1394.2,555.4,1392.5,552.2,1390.4,549.2,1389.1,545.8,1388.2,542.3,1388.1,538.7,1389.4,535.2,1390.9,531.9,1391.9,528.5,1392.0,524.8,1392.1,521.2,1393.2,517.7,1394.6,514.3,1395.0,510.7,1395.3,507.1,1396.4,503.6,1396.0,500.0] },
  { id: 'rotkar', name: "Rotkar", color: 'red', half: 22, pts: [1644.0,336.0,1640.3,336.0,1636.6,336.0,1633.0,336.0,1629.3,336.1,1625.8,337.1,1622.2,338.0,1618.5,338.1,1615.0,339.1,1611.6,340.5,1608.1,341.6,1604.8,343.1,1601.5,344.7,1598.2,346.4,1594.9,348.0,1591.6,349.5,1587.9,350.1,1584.4,350.9,1580.7,351.0,1577.0,351.0,1573.4,350.7,1570.2,349.0,1567.8,346.2,1566.0,343.0] },
  { id: 'potok', name: "Dolina Potoku", color: 'red', half: 19, pts: [1566,300,1566.6,302.3,1565.3,304,1563,303.9,1561,302.7,1559.2,301.1,1557.8,299.2,1557.1,296.9,1557,294.5,1557,292.1,1556.6,289.8,1555.1,288,1552.8,287.4,1550.7,288.5,1548.9,290.1,1547.2,291.7,1545.3,293.2,1543.2,294.3,1540.9,294.9,1538.6,295,1536.2,295,1533.8,295,1531.4,295,1529.1,294.4,1526.9,293.4,1524.8,292.4,1522.6,291.3,1520.5,290.3,1518.4,289.2,1516.3,288.1,1514.2,286.9,1512.3,285.5,1510.3,284.2,1508.2,283.1,1506.1,281.8,1504.3,280.3,1502.6,278.6,1501.1,276.8,1499.8,274.7,1498.2,273,1496.5,274.3,1495.3,276.3,1494.1,278.4,1492.7,280.3,1491,282] },
  { id: 'swierk', name: "Świerkowa", color: 'red', half: 21, pts: [1500.0,378.0,1496.5,379.1,1493.1,380.4,1489.7,381.7,1486.1,382.0,1482.4,382.0,1478.8,382.0,1475.2,382.0,1471.5,382.0,1467.9,382.1,1464.5,383.4,1461.4,385.4,1458.3,387.3,1455.1,389.0,1451.9,390.8,1449.0,393.0] },
  { id: 'lodowa', name: "Lodowcowa", color: 'red', half: 32, pts: [1633.0,499.0,1629.4,498.1,1626.2,496.5,1623.0,494.6,1619.7,492.9,1616.3,491.5,1612.7,491.9,1609.5,493.6,1606.0,494.9,1602.4,495.0,1598.7,495.0,1595.0,495.0,1591.3,495.0,1587.6,495.0,1583.9,494.9,1580.5,493.7,1577.1,492.1,1573.8,490.6,1570.2,490.0,1566.5,490.0,1562.8,490.0,1559.1,490.0,1555.5,489.1,1552.1,487.7,1548.6,487.1,1545.0,488.0] },
  { id: 'zleb', name: "Żleb Kamienny", color: 'black', half: 15, pts: [1410.0,286.0,1412.7,283.5,1415.7,281.2,1418.6,278.9,1421.8,277.1,1425.1,275.4,1428.5,273.8,1431.8,272.1,1435.0,270.3,1437.9,268.0,1440.6,265.4,1443.2,262.8,1445.9,260.2,1449.1,258.4,1452.7,258.0,1456.4,257.8,1459.9,256.5,1463.4,255.2,1467.1,254.7,1470.7,254.0,1474.4,254.5,1477.4,256.5,1480.3,258.9,1483.5,260.7,1487.0,262.0] },
  { id: 'kociol', name: "Kocioł", color: 'black', half: 21, pts: [1620.0,300.0,1619.9,303.7,1619.1,307.2,1617.1,310.2,1614.9,313.2,1612.0,315.4,1608.8,317.1,1605.4,318.6,1601.8,319.0,1598.3,320.1,1595.4,322.3,1592.8,324.9,1591.1,328.2,1589.4,331.3,1586.3,333.3,1583.0,334.7,1579.3,335.0,1575.7,335.0,1572.0,335.0] },
  { id: 'halna', name: "Halna", color: 'black', half: 21, pts: [1615.0,362.0,1612.2,359.5,1608.9,357.5,1605.3,356.2,1601.5,356.0,1597.7,355.7,1594.0,355.0,1590.2,355.0,1586.3,355.0,1582.5,355.0,1578.7,355.0,1574.9,354.9,1571.7,352.9,1569.5,349.8,1567.7,346.4,1566.0,343.0] },
  { id: 'brama', name: "Lodowa Brama", color: 'red', half: 18, pts: [1600.0,505.0,1596.6,503.5,1593.0,503.0,1589.3,503.0,1585.6,502.8,1582.2,501.6,1578.8,500.1,1575.4,498.7,1572.1,497.0,1568.8,495.4,1565.3,494.2,1561.6,494.0,1558.0,494.0,1554.3,493.7,1550.9,492.4,1547.7,490.5,1545.0,488.0] },
  { id: 'trawers', name: "Trawers", color: 'red', half: 19, pts: [1430.0,560.0,1427.3,557.3,1424.6,554.6,1422.4,551.5,1421.1,547.9,1420.3,544.2,1418.1,541.1,1415.5,538.3,1413.0,535.5,1409.5,534.1,1405.9,533.3,1404.0,530.0] },
  { id: 'brevent', name: "Brévent", color: 'black', half: 16, pts: [116,560,117.1,557.9,118.5,556,120.2,554.4,122.1,552.9,123.9,551.4,126,550.3,128.3,550.3,130.6,550.6,132.9,550,135.2,549.2,137.5,549,139.9,549,142.2,549.1,144.3,550.2,145.7,552.1,146,554.4,146.2,556.7,147.2,558.9,148.5,560.9,147.9,563,146.4,564.9,145.1,566.8,143.7,568.7,142.2,570.6,141.2,572.7,141.6,575,142.8,577,144.9,578,147.3,578,149.6,577.6,151.9,577.1,154.3,577,156.6,577,159,577] },
  { id: 'flegere', name: "Flégère", color: 'black', half: 21, pts: [162.0,472.0,162.0,475.7,162.4,479.3,163.9,482.7,165.9,485.8,168.1,488.7,168.9,492.3,168.6,495.9,169.6,499.4,172.1,502.1,174.5,504.8,175.7,508.2,177.2,511.6,178.4,515.1,178.5,518.8,178.9,522.3,181.1,525.2,183.8,527.6,185.4,531.0,186.8,534.4,188.4,537.7,190.0,541.0] },
  { id: 'montets', name: "Grands Montets", color: 'black', half: 20, pts: [287,516,286.9,513.6,286.1,511.3,285.3,509.1,285.4,506.7,286.2,504.5,286.9,502.2,287.1,499.8,287.9,497.6,289.3,495.6,290.6,493.6,291.7,491.5,292.6,489.3,293,487,292.6,484.6,291.6,482.5,290.1,480.6,288.2,479.2,286.2,477.9,284.4,476.4,282.4,474.9,280.2,474.1,277.8,474,275.4,474,273,474,270.7,474,268.3,473.5,266.1,472.5,264,471.5,261.8,470.4,259.7,469.4,257.6,468.3,255.4,467.2,253.3,466.1,251.1,465.1,249,464] },
  { id: 'helbronner', name: "Helbronner", color: 'black', half: 18, pts: [255,743,253.3,744.7,251,745,248.6,745.2,246.5,746.3,245.3,748.3,245.2,750.6,246.2,752.8,247.6,754.8,249,756.7,250.9,758.2,253.1,759,255.5,759.4,257.4,760.7,258.3,762.9,258.8,765.2,260,767.3,262.2,768,264.6,768.2,266.9,769,269,770.1,271.1,771.3,273.1,772.6,274.8,774.3,276.1,776.3,277.3,778.4,278.6,780.4,280.2,782.2,281.9,783.9,283.6,785.6,285.5,787.1,287.6,788.1,289.9,788.3,291.7,786.7,293.9,787,295.5,788.8,296.6,790.9,296.4,793.3,296,795.6,295.9,798,295.2,800.3,294,802.4,293.1,804.6,293,807] },
  { id: 'checrouit', name: "Checrouit", color: 'red', half: 22, pts: [246.0,890.0,244.6,886.7,245.3,883.0,245.5,879.4,246.8,876.0,249.5,873.5,252.5,871.4,255.7,869.5,258.8,867.5,261.9,865.6,265.4,864.3,269.0,863.9,272.5,862.7,276.0,861.4,279.6,861.0,283.3,861.0,287.0,860.9,290.4,859.4,293.2,857.0,296.2,854.9,299.5,853.3,303.0,852.0] },
  { id: 'gouter', name: "Goûter", color: 'black', half: 19, pts: [111,736,111,733.6,111,731.2,111,728.8,111,726.3,110.2,724.1,108.4,722.5,106.1,722.1,103.8,722.7,101.6,723.9,99.5,725,97.6,724.1,95.8,722.5,93.5,723,91.6,724.4,89.9,726.1,88.2,727.9,86.7,729.8,85.5,731.8,83.9,733.6,81.5,733.6,79.3,732.6,77.1,731.6,75,730.5,72.9,729.3,70.9,727.9,69.2,726.2,67.5,724.5,65.6,723,63.7,721.5,61.9,719.9,60.3,718.1,59.3,715.9,59,713.5,58.8,711.2,58,708.9,57.2,706.6,57,704.2,57,701.8,57,699.4,57,697,57.4,694.6,58.7,692.5,60.2,690.7,61.5,688.7,62.6,686.5,63,684.1,63.8,681.9,65.2,679.9,67.2,678.6,69.5,678.7,71.7,679.5,73.4,677.9,74.6,675.8,75.7,673.7,76.5,671.4,76.3,669,75.4,666.8,74.3,664.7,73.1,662.6,71.6,660.7,69.9,658.9,68.2,657.2,66.5,655.5,64.8,653.8,63.1,652.1,61.4,650.4,59.7,648.7,58,647] },
  { id: 'montfort', name: "Mont Fort", color: 'black', half: 20, pts: [818.0,252.0,814.9,253.8,811.5,254.9,808.0,254.3,804.7,252.8,801.4,251.3,798.1,250.0,794.5,249.2,791.0,249.0,787.4,248.7,784.0,247.5,780.6,246.3,777.0,246.0,773.4,246.0,769.8,246.1,766.5,247.5,763.4,249.3,760.0,250.6,756.5,251.1,753.0,252.0] },
  { id: 'attelas', name: "Attelas", color: 'red', half: 24, pts: [754.0,215.0,751.6,217.7,749.5,220.7,747.3,223.6,744.8,226.2,741.9,228.3,738.4,228.9,735.1,227.4,731.9,225.7,728.4,225.0,724.8,225.0,721.2,224.7,717.8,223.3,714.7,221.5,711.3,220.2,707.7,220.0,704.2,221.0,700.8,222.4,697.3,223.0,693.6,223.0,690.0,223.0] },
  { id: 'savoleyres', name: "Savoleyres", color: 'red', half: 26, pts: [673.0,164.0,675.1,161.0,677.6,158.4,680.1,155.8,682.2,152.9,682.3,149.3,682.6,145.7,683.0,142.1,683.0,138.5,682.8,134.9,683.5,131.4,684.7,128.0,685.0,124.4,685.2,120.8,686.5,117.4,687.9,114.0,688.1,110.5,685.3,108.6,681.7,108.9,678.1,109.0,674.7,110.0,671.7,112.1,669.0,112.0] },
  { id: 'pigne', name: "Pigne d’Arolla", color: 'red', half: 22, pts: [1016.0,446.0,1019.4,444.5,1023.0,444.0,1026.7,444.0,1030.4,443.9,1034.0,443.0,1037.6,442.6,1041.2,442.4,1044.2,440.2,1046.2,437.1,1046.5,433.5,1045.1,430.1,1043.6,426.7,1042.7,423.1,1041.5,419.6,1041.3,416.0,1042.4,412.5,1043.6,409.0,1043.4,405.3,1043.8,401.7,1045.2,398.3,1045.8,394.7,1044.8,391.1,1045.0,387.5,1046.6,384.2,1048.9,381.4,1051.8,379.1,1054.8,376.8,1058.0,375.0] },
  { id: 'ventina', name: "Ventina", color: 'red', half: 28, pts: [1385.0,557.0,1383.6,560.4,1381.5,563.4,1378.9,566.1,1376.3,568.7,1373.5,571.0,1370.4,573.0,1367.4,575.1,1364.2,576.8,1360.7,577.9,1357.0,578.1,1353.4,578.8,1349.7,579.0,1346.1,579.0,1342.4,579.1,1338.8,580.1,1335.3,581.0,1331.6,581.0,1327.9,581.0,1324.3,581.4,1320.7,581.8,1317.2,580.6,1313.9,579.0,1310.6,577.3,1307.3,575.7,1304.0,574.0,1300.8,572.4,1297.5,570.6,1294.5,568.5,1291.5,566.4,1288.1,565.1,1284.4,564.9,1280.9,563.9,1277.6,562.3,1274.3,560.6,1271.0,559.0] },
  { id: 'hornli', name: "Hörnli", color: 'black', half: 19, pts: [1339.0,459.0,1342.0,456.9,1345.1,454.9,1347.9,452.5,1349.8,449.4,1351.4,446.1,1353.1,442.9,1355.2,439.9,1357.5,437.0,1359.9,434.2,1362.4,431.6,1365.0,428.9,1367.0,425.9,1368.9,422.7,1371.2,419.8,1373.8,417.3,1376.8,415.2,1380.1,413.5,1383.5,412.2,1387.1,412.0,1390.8,412.0,1394.5,411.9,1398.0,410.9,1401.4,409.5,1405.0,409.0,1408.6,408.5,1411.8,406.8,1414.6,404.4,1417.2,401.8,1419.8,399.2,1422.4,396.6,1425.0,394.0] },
  { id: 'zinal', name: "Sorebois", color: 'black', half: 22, pts: [1209.0,105.0,1212.5,105.9,1216.0,105.3,1219.6,105.0,1223.2,105.0,1226.8,105.2,1230.4,106.1,1233.7,107.5,1236.7,109.5,1239.7,111.5,1242.6,113.6,1245.2,116.2,1247.7,118.7,1250.3,121.3,1252.8,123.9,1255.0,126.7,1257.4,129.4,1260.0,131.9,1263.0,134.0] },
  { id: 'weisshorn', name: "Weisshorn", color: 'black', half: 18, pts: [1423,205,1424.8,203.4,1426.2,201.4,1427.4,199.3,1428.4,197.1,1429.6,195,1431,193,1432.6,191.2,1433.9,189.2,1435.2,187.1,1436.7,185.3,1438.5,183.7,1440.7,182.8,1442.5,184.4,1443.7,186.5,1444.6,188.7,1445,191.1,1445.5,193.4,1447.2,195.2,1449.4,196.1,1451.6,197,1453.5,198.5,1455.4,200,1457.2,199,1458,196.7,1458,194.3,1459.7,193.9,1461.3,195.7,1463.1,197,1464.7,195.3,1465.9,193.2,1467.8,191.9,1470.2,192.2,1472.3,193.4,1474.4,194.6,1476.5,195.8,1478.4,197.3,1479,199.5,1479.6,201.9,1481,203.9,1482.9,205.2,1485.3,205.2,1487.7,204.8,1488.2,205.1] },
  { id: 'saas', name: "Saas-Fee", color: 'red', half: 24, pts: [1666.0,308.0,1667.5,304.7,1668.0,301.1,1668.5,297.5,1669.9,294.1,1670.9,290.6,1671.5,287.0,1672.0,283.4,1672.0,279.7,1672.3,276.1,1673.7,272.8,1675.6,269.6,1677.6,266.6,1678.9,263.2,1679.2,259.5,1680.9,256.3,1683.1,253.4,1684.9,250.2,1686.6,247.0,1688.7,244.0,1690.5,240.9,1691.8,237.4,1692.0,233.8,1693.1,230.4,1695.4,227.6,1698.0,225.0,1700.3,222.1,1702.0,218.9,1703.0,215.4,1704.1,211.9,1705.5,208.5,1706.0,204.9,1705.5,201.3,1704.0,198.0] },
  { id: 'felskinn', name: "Felskinn", color: 'black', half: 19, pts: [1632.0,251.0,1634.2,248.0,1636.4,245.1,1638.6,242.1,1640.6,239.0,1642.8,236.1,1644.9,233.0,1646.8,229.9,1649.3,227.2,1652.4,225.3,1655.7,223.5,1658.6,221.3,1661.5,219.0,1664.6,217.0,1667.4,214.6,1670.4,212.4,1673.5,210.5,1676.7,208.7,1680.0,207.0,1683.3,205.4,1686.6,203.8,1690.2,203.0,1693.8,202.0,1697.1,200.5,1700.4,198.9,1704.0,198.0] },
  { id: 'hohsaas', name: "Hohsaas", color: 'black', half: 22, pts: [1807,152,1805.2,153.5,1803.6,155.2,1801.8,156.8,1799.8,158.1,1797.7,159.2,1795.6,160.3,1793.6,161.6,1791.8,163.1,1789.8,164.5,1787.7,165.5,1785.4,166,1783,166,1780.7,166,1778.3,166,1775.9,166,1773.5,166.2,1771.3,166.9,1769.2,167.9,1767,169,1764.9,170,1762.8,171.1,1760.7,172.2,1758.6,173.3,1756.6,174.6,1754.8,176.2,1752.7,177.2,1750.7,176.2,1749.2,174.4,1748,172.3,1746.5,170.5,1744.8,168.8,1743.1,167.2,1741.2,165.8,1738.9,165.4,1736.6,166,1734.3,165.9,1732.5,164.4,1731,162.6,1729.5,160.8,1727.3,160.2,1725.2,161.1,1723.4,162.7,1721.7,164.3,1720,166] },
  { id: 'indren', name: "Punta Indren", color: 'black', half: 20, pts: [1613.0,652.0,1610.4,654.6,1608.1,657.5,1605.7,660.3,1602.7,662.5,1599.5,664.2,1596.2,665.9,1593.2,668.0,1590.8,670.8,1588.9,674.0,1586.9,677.0,1584.6,679.9,1584.1,683.4,1585.3,686.9,1586.0,690.5,1585.6,694.2,1584.0,697.5,1581.7,700.3,1579.1,703.0,1577.0,706.0,1574.6,708.8,1571.4,710.5,1567.7,711.0,1564.1,711.6,1560.8,713.1,1557.4,714.6,1553.9,715.7,1550.6,717.3,1547.4,719.3,1544.4,721.4,1541.3,723.3,1538.0,725.0] },
  { id: 'bettaforca', name: "Bettaforca", color: 'red', half: 22, pts: [1492.0,681.0,1493.4,684.3,1494.3,687.8,1495.6,691.2,1497.2,694.4,1498.8,697.7,1500.5,700.9,1502.3,704.0,1504.7,706.7,1507.3,709.3,1510.1,711.6,1512.9,713.9,1515.7,716.1,1519.2,717.0,1522.8,717.1,1526.4,717.1,1529.8,718.1,1532.2,720.8,1534.9,723.2,1538.0,725.0] },
  { id: 'alagna', name: "Alagna", color: 'black', half: 19, pts: [1645.0,677.0,1648.3,678.8,1651.6,680.5,1655.2,681.0,1658.9,681.1,1662.3,682.6,1665.2,684.9,1668.1,687.2,1670.8,689.8,1673.2,692.6,1675.6,695.5,1678.2,698.2,1680.6,700.9,1682.7,704.0,1685.2,706.7,1688.4,708.5,1692.1,709.0,1695.8,709.6,1699.2,711.0,1702.8,712.0,1706.5,712.1,1710.0,713.1,1713.3,714.8,1716.5,716.6,1720.0,718.0] },
  { id: 'champery', name: "Champéry", color: 'blue', half: 26, pts: [87.0,31.0,90.5,30.9,93.6,28.9,96.9,27.1,100.4,26.1,104.1,26.5,107.7,27.0,111.4,27.0,115.1,27.0,118.8,27.1,122.3,28.2,125.8,29.6,129.4,29.9,133.1,29.3,136.7,29.0,140.4,29.0,144.1,29.0,147.8,29.0,151.6,29.0,155.3,29.0,158.8,30.1,161.4,32.7,162.0,36.3,162.0,40.0,162.0,43.7,162.2,47.3,164.3,50.3,166.9,52.9,169.0,56.0] },
  { id: 'marecottes', name: "Marécottes", color: 'black', half: 20, pts: [311,168,313.2,167.2,315.1,165.8,316.7,164,318,162,319,159.9,320.2,157.9,322.1,156.6,324.3,157.2,326.5,158.2,328.7,158.9,331.1,159,333.5,159,335.8,159,338.1,159.7,340.3,160.7,342.4,161.7,344.5,162.8,346.6,163.8,348.8,164.9,350.8,166.2,352.3,168,353,170.2,353,172.6,352.8,175,352.2,177.3,352,179.6,352,182,352,184.4,352,186.7,352.4,189.1,353.8,190.9,355.9,191.9,358.3,192,360.6,192.2,362.9,193,365,194] },
  { id: 'staw', name: "Furi", color: 'red', half: 21, pts: [1383.0,482.0,1384.7,478.7,1386.4,475.4,1388.2,472.2,1390.0,469.0,1391.7,465.7,1393.3,462.4,1395.0,459.1,1396.6,455.7,1397.8,452.3,1398.2,448.6,1399.6,445.2,1401.6,442.1,1403.6,439.0,1405.7,436.0,1407.3,432.6,1408.9,429.3,1410.5,426.0,1412.2,422.7,1414.0,419.5,1416.1,416.4,1417.9,413.2,1419.3,409.8,1420.9,406.4,1422.9,403.3,1425.4,400.6,1428.0,398.0] },
  { id: 'blanche', name: "Vallée Blanche", color: 'red', half: 28, pts: [194.0,680.0,196.2,682.9,199.0,685.2,202.5,686.4,206.1,687.0,209.8,687.0,213.4,687.6,216.9,687.2,219.8,685.1,222.7,682.8,225.9,681.1,229.3,679.6,232.8,678.6,236.4,677.8,239.6,676.2,242.5,673.9,245.3,671.6,248.0,669.1,251.1,667.1,254.5,666.1,258.1,665.2,260.8,662.9,261.0,659.3,261.0,655.6,261.0,651.9,261.0,648.3,261.0,644.6,261.0,641.0,261.0,637.3,261.0,633.6,261.0,630.0,261.0,626.3,260.4,622.8,258.0,620.0] },
  { id: 'mtblanc', name: "Mont Blanc", color: 'black', half: 21, pts: [154,769,151.6,769,149.2,769.3,147,768.8,145.2,767.2,143.5,765.5,141.8,763.8,140.1,762.1,138.7,760.2,137.6,758.1,136.6,755.9,136.5,753.5,137.5,751.3,138.9,749.5,140.7,747.9,142.3,746.1,143.5,744,144.6,741.9,145.6,739.7,146.5,737.5,146.4,735.2,145.6,732.9,145.5,730.6,146.3,728.3,147.1,726.1,147,723.7,146.1,721.5,144.9,719.5,144,717.3,144.2,715,145.8,713.2,147.4,711.4,148.8,709.5,150.2,707.6,152,706,154,704.6,155.5,702.8,156.6,700.7,157.7,698.6,158.8,696.4,159.9,694.3,160.9,692.1,162,690,163,687.9,163.8,685.6,164,683.2,164,680.8,164,678.4,163.9,676.1,163.3,673.8,162.3,671.6,161.3,669.4,160.8,667.1,161.2,664.8,162.2,662.6,163.3,660.4,164.2,658.2,164.5,655.9,162.5,654.8,160.1,655,157.8,655,155.4,655,153,655.5,150.7,655.8,148.6,654.8,147.3,652.8,147.2,650.5,148,648.2,149,646,150,643.9,151.1,641.8,152.1,639.6,152.9,637.3,153,634.9,153,632.6,153,630.2,153,627.8,153,625.4,153,623,153,620.6,153,618.2,153,615.8,153.2,613.4,153.9,611.2,154.7,608.9,155,606.6,155,604.2,155,601.8,155,599.4,155,597] },
  { id: 'combin', name: "Grand Combin", color: 'black', half: 21, pts: [787.0,549.0,783.8,550.6,780.5,552.1,777.0,553.0,773.4,552.6,769.9,552.6,766.3,552.7,763.2,550.9,760.2,548.8,757.1,547.1,753.9,545.5,750.6,544.0,747.3,542.6,744.0,541.0,740.8,539.4,737.4,538.2,733.8,538.0,730.2,538.0,726.6,538.1,723.2,539.1,720.0,540.6,716.4,541.1,712.9,542.0,709.4,542.7,705.9,542.1,702.3,542.0,698.7,542.0,695.2,541.1,691.8,540.1,688.2,540.0,684.7,539.2,681.5,537.6,678.5,535.5,675.6,533.4,672.4,531.7,669.3,529.9,666.4,527.8,663.9,525.2,661.7,522.3,659.0,520.0] },
  { id: 'herens', name: "Val d’Hérens", color: 'black', half: 21, pts: [1148.0,209.0,1144.7,210.7,1141.3,209.8,1139.1,206.8,1136.3,204.4,1132.7,203.4,1129.0,203.0,1125.2,203.0,1121.5,203.0,1117.8,202.5,1114.2,201.7,1110.8,200.1,1107.2,199.0,1103.5,199.0,1099.8,199.0,1096.0,199.0,1092.3,199.0,1088.7,198.2,1085.2,196.8,1081.6,195.9,1078.0,195.0] },
  { id: 'balme', name: "Balme", color: 'blue', half: 28, pts: [306.0,356.0,303.3,358.5,300.2,360.4,297.0,362.4,294.2,364.8,291.6,367.4,289.0,370.0,286.5,372.8,284.6,375.9,282.9,379.2,281.4,382.6,280.3,386.1,278.8,389.5,277.2,392.8,276.0,396.3,275.0,399.9,273.6,403.3,272.6,406.8,270.5,409.8,268.4,412.9,266.6,416.1,264.9,419.4,264.0,423.0] },
  { id: 'bernard', name: "Święty Bernard", color: 'blue', half: 22, pts: [627.0,687.0,625.4,683.7,624.0,680.3,623.1,676.7,623.1,673.0,623.8,669.4,624.0,665.7,624.0,662.0,624.0,658.3,623.2,654.7,621.7,651.3,620.1,648.0,619.1,644.4,619.9,640.9,622.1,637.9,624.7,635.3,627.3,632.7,629.9,630.1,632.5,627.5,635.1,624.8,637.4,621.9,639.1,618.6,640.0,615.1,640.8,611.5,641.9,608.0,642.0,604.3,642.1,600.6,643.0,597.0] },
  { id: 'champex', name: "Champex", color: 'black', half: 21, pts: [475.0,394.0,478.6,393.1,482.2,392.8,485.7,391.6,489.2,390.3,492.7,389.1,496.0,387.5,499.4,386.0,502.8,384.6,506.2,383.1,509.6,381.8,513.2,380.9,516.6,379.5,519.3,377.0,521.9,374.4,524.4,371.6,527.0,369.0] },
];

/** Snowparki: `at` początek, `dir` kierunek na mapie (stopnie: 0 = wschód, 90 = południe), `set` to [odległość, bok, rodzaj, obrót w stopniach]. */
export const PARKS = [
  { id: 'funpark', name: "Kleinalp Funpark", region: 'dolina', at: [1505,386], dir: 194, len: 560, half: 30, diff: 'Łatwy', text: "Małe kickery, boxy i rollery. Równa linia do nauki pierwszych trików.",
    set: [[70,-12,'small'],[70,8,'small'],[112,-14,'box'],[112,2,'box'],[112,15,'rail'],[160,0,'roller'],[172,0,'roller'],[184,0,'roller'],[232,-12,'small'],[232,6,'med'],[284,-14,'rail'],[284,0,'rainbow'],[284,14,'box'],[330,-8,'mound'],[330,10,'mound'],[378,-12,'med'],[378,8,'small'],[430,0,'spine'],[470,-14,'box'],[470,12,'rail'],[508,0,'med']] },
  { id: 'sonnenpark', name: "Sonnenpark", region: 'tarasy', at: [1619,416], dir: 210, len: 620, half: 32, diff: 'Średni', text: "Trzy równoległe linie: S, M i L. Rytm skok, skok, rail, skok.",
    set: [[70,-18,'small'],[70,0,'med'],[70,18,'big'],[140,-18,'small'],[140,0,'med'],[150,18,'big'],[212,-18,'box'],[212,0,'rail'],[212,16,'rainbow'],[262,-18,'small'],[262,0,'med'],[270,18,'big'],[336,-18,'rail'],[336,0,'box'],[336,16,'rail'],[392,-18,'med'],[392,0,'hip'],[400,18,'mega'],[474,-14,'mound'],[474,4,'mound'],[510,-18,'box'],[510,0,'log'],[520,18,'big'],[566,-10,'med'],[566,10,'med']] },
  { id: 'xxl', name: "Glacier XXL", region: 'lodowiec', at: [1565,542], dir: 210, len: 640, half: 36, diff: 'Trudny', text: "Park na lodowcu Monte Rosa, 3300 m. Same wielkie skocznie z długim lądowaniem.",
    set: [[80,-12,'big'],[80,14,'mega'],[184,-14,'mega'],[184,14,'giant'],[306,-14,'giant'],[306,14,'mega'],[420,0,'giant'],[420,-24,'big'],[420,24,'big'],[532,-13,'mega'],[532,13,'hip']] },
  { id: 'pipe', name: "Biały Halfpipe", region: 'plaskowyz', at: [1370,491], dir: 239, len: 600, half: 36, diff: 'Średni i trudny', text: "Halfpipe o długości 190 m, a obok ogród raili. Na dole quarterpipe.",
    set: [[60,-13,'pipe'],[56,24,'rail'],[88,18,'box'],[88,30,'rainbow'],[120,24,'rail'],[152,18,'log'],[152,30,'rail'],[184,24,'rainbow'],[216,18,'rail'],[216,30,'box'],[300,-18,'med'],[300,0,'big'],[300,18,'med'],[356,-16,'rail'],[356,0,'rail'],[356,16,'rail'],[404,-18,'spine'],[404,2,'box'],[404,18,'hip'],[460,-12,'mega'],[460,12,'big'],[548,0,'quarter']] },
  { id: 'slopestyle', name: "Rotkar Slopestyle", region: 'kotly', at: [1625,347], dir: 254, len: 660, half: 30, diff: 'Trudny', text: "Kurs jak na zawodach: trzy sekcje raili, trzy skocznie i quarterpipe na koniec.",
    set: [[50,-14,'rail'],[50,0,'rainbow'],[50,14,'box'],[92,-8,'rail'],[92,10,'log'],[132,-14,'box'],[132,0,'rail'],[132,14,'rail'],[188,-11,'big'],[188,12,'mega'],[284,-12,'mega'],[284,11,'hip'],[384,0,'giant'],[384,-21,'big'],[486,-12,'rail'],[486,12,'rainbow'],[524,-9,'spine'],[524,11,'big'],[606,0,'quarter']] },
  { id: 'lesny', name: "Leśny Park", region: 'dolina', at: [1415,416], dir: 315, len: 440, half: 24, diff: 'Średni', text: "Park z tego, co dał las: kłody, pnie, garby i śnieżne grzbiety między świerkami.",
    set: [[40,-8,'log'],[40,10,'mound'],[70,6,'log'],[70,-12,'mound'],[104,0,'spine'],[140,-11,'log'],[140,3,'mound'],[140,15,'log'],[176,-5,'mound'],[176,12,'mound'],[210,0,'log'],[240,-12,'spine'],[240,9,'hip'],[282,0,'roller'],[294,0,'roller'],[320,-10,'log'],[320,10,'log'],[350,0,'mound'],[384,-9,'med'],[384,9,'log']] },
  { id: 'gouter', name: "Mont Blanc Park", region: 'montblanc', at: [155.2,718.2], dir: 276, len: 640, half: 36, diff: 'Trudny', text: "Park na lodowcu pod samym Mont Blanc. Wielkie skocznie i jeszcze większy widok.",
    set: [[80,-14,'big'],[80,14,'big'],[170,-14,'mega'],[170,14,'big'],[280,-14,'giant'],[280,14,'mega'],[392,-16,'mega'],[392,16,'giant'],[506,0,'giant'],[506,-24,'big'],[506,24,'mega']] },
  { id: 'verbierp', name: "Verbier Park", region: 'verbier', at: [744.0,246.2], dir: 73, len: 640, half: 34, diff: 'Średni i trudny', text: "Pełny kurs: raile, hip i skocznie od małej po olbrzymią.",
    set: [[70,-16,'med'],[70,4,'big'],[70,22,'small'],[134,-18,'rail'],[134,0,'rainbow'],[134,18,'box'],[186,-14,'big'],[186,12,'mega'],[290,-14,'mega'],[290,14,'hip'],[392,-18,'box'],[392,0,'log'],[392,18,'rail'],[440,0,'giant'],[440,-24,'big'],[548,-12,'spine'],[548,12,'big']] },
  { id: 'gravity', name: "Gravity Park", region: 'cervinia', at: [1341.7,538.7], dir: 168, len: 640, half: 34, diff: 'Średni', text: "Drugi halfpipe w górach, a obok niego spokojna linia do nauki.",
    set: [[60,-14,'pipe'],[60,24,'small'],[104,22,'med'],[152,24,'box'],[190,20,'rail'],[226,26,'rainbow'],[300,-14,'med'],[300,12,'big'],[372,-16,'box'],[372,0,'rail'],[372,16,'log'],[420,-12,'hip'],[420,12,'spine'],[490,0,'mega'],[590,0,'quarter']] },
  { id: 'saasp', name: "Glacier Jam", region: 'saas', at: [1648.3,302.1], dir: 289, len: 640, half: 34, diff: 'Średni', text: "Płynna linia garbów, rollerów i skoczni na lodowcu Fee.",
    set: [[60,-15,'mound'],[60,0,'mound'],[60,15,'mound'],[104,-12,'small'],[104,8,'med'],[160,0,'roller'],[172,0,'roller'],[184,0,'roller'],[232,-14,'med'],[232,10,'big'],[306,-16,'rail'],[306,0,'box'],[306,16,'rainbow'],[352,-12,'hip'],[352,12,'spine'],[420,-12,'big'],[420,12,'med'],[500,-14,'log'],[500,2,'rail'],[500,16,'box'],[548,0,'mega']] },
  { id: 'lysp', name: "Lys Rail Garden", region: 'ayas', at: [1486.4,715.7], dir: 92, len: 640, half: 34, diff: 'Średni', text: "Najwięcej raili i boxów na całej mapie.",
    set: [[50,-18,'rail'],[50,0,'box'],[50,18,'log'],[88,-10,'rainbow'],[88,10,'rail'],[126,-18,'box'],[126,0,'rail'],[126,18,'rainbow'],[176,-10,'small'],[176,12,'med'],[232,-18,'rail'],[232,0,'rail'],[232,18,'box'],[276,-8,'spine'],[276,14,'mound'],[330,-12,'med'],[330,12,'big'],[406,-18,'rainbow'],[406,0,'rail'],[406,18,'log'],[456,0,'mound'],[500,-12,'big'],[500,12,'hip']] },
];

/** Wyciągi krzesełkowe: dolna i górna stacja. */
export const LIFTS = [
  { id: 'swierkowa', name: "Świerkowa", bottom: [1451.5,391], top: [1500,378] },
  { id: 'kleinalp', name: "Kleinalp Express", bottom: [1452,396], top: [1520,413] },
  { id: 'panorama', name: "Panorama", bottom: [1522,414], top: [1594,421.5] },
  { id: 'grzbiet', name: "Grzbietowa", bottom: [1459,481], top: [1523.2,448.0] },
  { id: 'lodowiec', name: "Lodowcowa", bottom: [1545,486.5], top: [1593,499] },
  { id: 'rotkar', name: "Rotkar", bottom: [1567,342], top: [1615,361] },
  { id: 'kociol', name: "Kocioł", bottom: [1573,334.5], top: [1621,300.5] },
  { id: 'plaskowyz', name: "Biały Płaskowyż", bottom: [1396.5,501], top: [1404.5,574] },
  { id: 'sciana', name: "Dzika Ściana", bottom: [1488,263], top: [1411,286.5] },
  { id: 'potok', name: "Leśna", bottom: [1492,283], top: [1526,300] },
  { id: 'brevent', name: "Brévent", bottom: [160.0,578.8], top: [117.2,561.0] },
  { id: 'flegere', name: "Flégère", bottom: [190.4,539.0], top: [162.8,473.4] },
  { id: 'montets', name: "Grands Montets", bottom: [251.0,463.3], top: [286.2,517.4] },
  { id: 'balme', name: "Balme", bottom: [265.0,421.2], top: [305.7,357.6] },
  { id: 'helbronner', name: "Skyway", bottom: [295.1,807.0], top: [256.5,743.5] },
  { id: 'checrouit', name: "Checrouit", bottom: [302.0,853.8], top: [246.8,888.6] },
  { id: 'montfort', name: "Mont Fort", bottom: [752.6,254.0], top: [816.5,251.5] },
  { id: 'attelas', name: "Attelas", bottom: [689.6,221.0], top: [752.5,214.5] },
  { id: 'savoleyres', name: "Savoleyres", bottom: [671.0,112.7], top: [672.7,162.4] },
  { id: 'pigne', name: "Pigne", bottom: [1056.4,376.3], top: [1017.2,445.0] },
  { id: 'ventina', name: "Plateau Rosa", bottom: [1271.4,557.0], top: [1384.7,555.4] },
  { id: 'zinal', name: "Sorebois", bottom: [1260.9,134.0], top: [1208.7,106.6] },
  { id: 'weisshorn', name: "Weisshorn", bottom: [1488.4,205.3], top: [1422.7,203.4] },
  { id: 'felskinn', name: "Felskinn", bottom: [1705.0,199.8], top: [1633.5,251.5] },
  { id: 'hohsaas', name: "Hohsaas", bottom: [1720.4,164.0], top: [1805.5,152.5] },
  { id: 'bettaforca', name: "Bettaforca", bottom: [1538.4,723.0], top: [1492.8,682.4] },
  { id: 'alagna', name: "Alagna", bottom: [1720.4,716.0], top: [1645.3,678.6] },
  { id: 'champery', name: "Champéry", bottom: [167.0,56.7], top: [88.2,32.0] },
  { id: 'marecottes', name: "Marécottes", bottom: [362.9,194.0], top: [312.2,169.0] },
  { id: 'champex', name: "Champex", bottom: [526.6,371.0], top: [475.3,395.6] },
  { id: 'bernard', name: "Święty Bernard", bottom: [645.0,597.7], top: [628.6,687.0] },
];

/** Strefy freeride: łamana `pts` i promień `r` w metrach. `feat`: czego jest tu więcej (muldy, naturalne skocznie, skały, puch). */
export const ZONES = [
  { id: 'biel', name: "Wielka Biel", region: 'tarasy', kind: 'Otwarte zbocza', diff: 'Łatwa', r: 620, pts: [1615,436,1585,434,1550,432], feat: {}, text: "Kilka kilometrów otwartego stoku bez jednego drzewa." },
  { id: 'dziewicze', name: "Dziewicze Pola", region: 'lodowiec', kind: 'Głęboki puch', diff: 'Średnia', r: 560, pts: [1572,528,1552,516,1532,505], feat: { pow: 1 }, text: "Lodowcowe plateau z najgłębszym śniegiem w masywie." },
  { id: 'gwiezdna', name: "Gwiezdna Ściana", region: 'lodowiec', kind: 'Stroma ściana', diff: 'Bardzo trudna', r: 420, pts: [1610,545,1594,530,1580,520], feat: { rock: 1 }, text: "Zjazd spod samego szczytu, przez seraki i skalne progi." },
  { id: 'seraki', name: "Pod Serakami", region: 'lodowiec', kind: 'Formacje lodowe', diff: 'Trudna', r: 420, pts: [1500,530,1495,510,1488,494], feat: { kick: 0.6 }, text: "Falujący lód, progi i fałdy, z których się skacze." },
  { id: 'fale', name: "Białe Fale", region: 'plaskowyz', kind: 'Naturalne skocznie', diff: 'Średnia', r: 520, pts: [1374,520,1370,500,1360,482], feat: { kick: 1 }, text: "Nawiane grzbiety jeden za drugim. Naturalny snowpark." },
  { id: 'chmury', name: "Nad Chmurami", region: 'plaskowyz', kind: 'Otwarte zbocza', diff: 'Łatwa', r: 480, pts: [1422,566,1415,548,1408,535], feat: {}, text: "Łagodny firn na 3600 m z widokiem na cały masyw." },
  { id: 'muldy', name: "Pole Muld", region: 'kotly', kind: 'Naturalne muldy', diff: 'Trudna', r: 430, pts: [1632,352,1615,350,1592,352], feat: { mogul: 1 }, text: "Setki naturalnych garbów na równym, stromym stoku." },
  { id: 'kotlyw', name: "Wielki Kocioł", region: 'kotly', kind: 'Otwarte zbocza', diff: 'Trudna', r: 480, pts: [1615,290,1595,292,1578,300], feat: { pow: 0.6 }, text: "Amfiteatr o średnicy półtora kilometra, puch trzyma tu najdłużej." },
  { id: 'skocznie', name: "Skocznie Olbrzyma", region: 'kotly', kind: 'Naturalne skocznie', diff: 'Trudna', r: 420, pts: [1650,345,1635,342,1620,338], feat: { kick: 1 }, text: "Nawisy i śnieżne lipy, z których leci się naprawdę daleko." },
  { id: 'urwisko', name: "Urwisko", region: 'sciana', kind: 'Stroma ściana', diff: 'Ekstremalna', r: 480, pts: [1388,232,1408,236,1430,245], feat: { rock: 1 }, text: "Czterdzieści pięć stopni, pasy skał i puste powietrze pod nartami." },
  { id: 'wschodnia', name: "Wschodnia Flanka", region: 'sciana', kind: 'Strome zbocza', diff: 'Bardzo trudna', r: 480, pts: [1402,312,1415,306,1435,295], feat: { rock: 0.5, pow: 0.5 }, text: "Długi, stromy zjazd z grani aż do potoku." },
  { id: 'labirynt', name: "Labirynt Skalny", region: 'sciana', kind: 'Przejazdy między skałami', diff: 'Bardzo trudna', r: 380, pts: [1385,300,1400,290,1415,282], feat: { rock: 1.3 }, text: "Skalne żebra i ukryte korytarze. Jeden z nich prowadzi aż na dół." },
  { id: 'mrok', name: "Mroczny Las", region: 'las', kind: 'Zjazd leśny', diff: 'Trudna', r: 440, pts: [1516,325,1505,318,1490,312], feat: { tree: 1 }, text: "Stromo między świerkami. Cisza, puch i ciasne skręty." },
  { id: 'dolinap', name: "Głęboka Dolina", region: 'las', kind: 'Głęboka dolina', diff: 'Średnia', r: 360, pts: [1564,340,1554,322,1540,300], feat: {}, text: "Naturalna rynna między ścianami: pełna skrętów z jednej ściany na drugą." },
  { id: 'polany', name: "Świerkowe Polany", region: 'dolina', kind: 'Zjazd leśny', diff: 'Średnia', r: 420, pts: [1488,372,1472,378,1458,384], feat: { tree: 0.6 }, text: "Rzadki las i polany nad samą wioską." },
  { id: 'hala', name: "Hala pod Granią", region: 'dolina', kind: 'Otwarte zbocza', diff: 'Łatwa', r: 400, pts: [1475,436,1462,426,1450,416], feat: { kick: 0.4 }, text: "Otwarta hala z garbami i łagodnym wyjazdem do lasu." },
  { id: 'mulets', name: "Grands Mulets", region: 'montblanc', kind: 'Głęboki puch', diff: 'Bardzo trudna', r: 460, pts: [161.7,712.2,154.9,701.7,151.7,688.3,141.5,679.3], feat: { pow: 0.8 }, text: "Północny stok Mont Blanc: seraki, mosty śnieżne i tysiąc metrów puchu." },
  { id: 'aiguille', name: "Ściana Goûter", region: 'montblanc', kind: 'Stroma ściana', diff: 'Ekstremalna', r: 420, pts: [103.5,728.9,92.5,728.8,82.8,733.8,71.2,733.1], feat: { rock: 1 }, text: "Skalne żebra pod Dôme du Goûter. Tylko dla bardzo pewnych nart." },
  { id: 'mer', name: "Mer de Glace", region: 'blanche', kind: 'Formacje lodowe', diff: 'Średnia', r: 480, pts: [244.8,697.5,247.6,683.9,255.9,671.6,263.7,659.4], feat: { kick: 0.7 }, text: "Lodowe morze pod Dent du Géant: fale, garby i naturalne skocznie." },
  { id: 'jorasses', name: "Ściana Jorasses", region: 'blanche', kind: 'Stroma ściana', diff: 'Ekstremalna', r: 380, pts: [339.4,687.1,339.1,679.1,335.6,670.9,331.8,662.7], feat: { rock: 1.1 }, text: "Jedna z trzech wielkich północnych ścian Alp." },
  { id: 'basen', name: "Basen Argentière", region: 'argentiere', kind: 'Głęboki puch', diff: 'Trudna', r: 520, pts: [383.1,551.0,369.8,548.7,356.3,542.2,343.2,535.0], feat: { pow: 1 }, text: "Szeroki lodowiec w cieniu Droites. Puch leży tu tygodniami." },
  { id: 'tour', name: "Plateau du Tour", region: 'argentiere', kind: 'Otwarte zbocza', diff: 'Średnia', r: 520, pts: [361.3,427.4,349.0,431.2,336.8,435.9,324.2,430.5], feat: { pow: 0.6 }, text: "Jasne, otwarte pola pod Aiguille du Tour." },
  { id: 'rouges', name: "Czerwone Turnie", region: 'chamonix', kind: 'Przejazdy między skałami', diff: 'Bardzo trudna', r: 400, pts: [193.8,452.6,200.6,459.8,208.5,465.9,215.0,473.5], feat: { rock: 0.9 }, text: "Rdzawe skały i rynny nad Flégère." },
  { id: 'montenvers', name: "Las Montenvers", region: 'chamonix', kind: 'Zjazd leśny', diff: 'Trudna', r: 400, pts: [222.9,599.2,213.8,595.1,205.6,589.3,197.3,583.7], feat: { tree: 1 }, text: "Stary las nad Chamonix, stromy aż do pierwszych domów." },
  { id: 'ferret', name: "Val Ferret", region: 'courmayeur', kind: 'Strome zbocza', diff: 'Trudna', r: 460, pts: [397.7,672.4,405.3,680.3,413.1,688.0,422.0,696.0], feat: { pow: 0.5 }, text: "Długie południowe stoki, które rano mają lód, a w południe firn." },
  { id: 'arp', name: "Pole Arp", region: 'courmayeur', kind: 'Naturalne muldy', diff: 'Trudna', r: 420, pts: [230.2,891.9,230.0,882.0,226.0,872.8,221.0,864.2], feat: { mogul: 1 }, text: "Garb za garbem, aż do doliny." },
  { id: 'corbassiere', name: "Lodowiec Corbassière", region: 'combin', kind: 'Otwarte zbocza', diff: 'Łatwa', r: 600, pts: [769.1,505.0,783.1,499.9,789.1,487.1,795.0,472.3], feat: {}, text: "Biała autostrada pod Grand Combin. Nic, tylko jechać szybko." },
  { id: 'velan', name: "Ściana Vélan", region: 'combin', kind: 'Strome zbocza', diff: 'Bardzo trudna', r: 420, pts: [712.3,641.1,702.3,640.9,691.5,640.6,682.5,634.4], feat: { rock: 0.6, pow: 0.4 }, text: "Samotna góra i jej strome, równe pola." },
  { id: 'bec', name: "Bec des Rosses", region: 'verbier', kind: 'Stroma ściana', diff: 'Ekstremalna', r: 380, pts: [792.4,276.4,797.6,282.4,803.5,287.7,807.5,294.5], feat: { rock: 1.2, kick: 0.5 }, text: "Ściana najsłynniejszych zawodów freeride świata." },
  { id: 'chaux', name: "La Chaux", region: 'verbier', kind: 'Naturalne skocznie', diff: 'Średnia', r: 460, pts: [798.2,232.3,799.0,220.8,795.7,209.3,794.3,197.5], feat: { kick: 1 }, text: "Falujący płaskowyż pełen nawianych skoczni." },
  { id: 'tortin', name: "Tortin", region: 'verbier', kind: 'Naturalne muldy', diff: 'Bardzo trudna', r: 360, pts: [824.4,240.7,829.5,233.3,836.2,227.3,842.6,219.6], feat: { mogul: 1 }, text: "Ściana muld, na której pękają uda." },
  { id: 'savo', name: "Las Savoleyres", region: 'verbier', kind: 'Zjazd leśny', diff: 'Średnia', r: 420, pts: [652.5,156.7,643.3,152.8,633.0,149.1,622.4,146.0], feat: { tree: 0.7 }, text: "Świerki, polany i puch na północnym stoku." },
  { id: 'proz', name: "Garby Świętego Bernarda", region: 'bernard', kind: 'Naturalne muldy', diff: 'Średnia', r: 420, pts: [601.6,662.0,598.3,653.6,606.3,647.7,615.4,644.2], feat: { mogul: 0.8 }, text: "Falista przełęcz, po której płynie się od garbu do garbu." },
  { id: 'cheilon', name: "Cheilon", region: 'arolla', kind: 'Głęboki puch', diff: 'Trudna', r: 480, pts: [972.9,425.3,971.4,413.8,970.2,401.3,973.2,388.8], feat: { pow: 0.9 }, text: "Głęboki śnieg pod czarną piramidą Mont Blanc de Cheilon." },
  { id: 'limby', name: "Limbowy Las", region: 'arolla', kind: 'Zjazd leśny', diff: 'Trudna', r: 400, pts: [1031.2,337.2,1037.8,329.9,1040.2,320.2,1048.9,320.6], feat: { tree: 0.9 }, text: "Najwyżej rosnący las w okolicy." },
  { id: 'dentb', name: "Flanka Dent Blanche", region: 'zinal', kind: 'Stroma ściana', diff: 'Ekstremalna', r: 400, pts: [1256.9,341.4,1260.0,331.9,1267.0,325.1,1276.5,322.1], feat: { rock: 1 }, text: "Zjazd spod białego zęba, 4358 m." },
  { id: 'durand', name: "Lodowiec Durand", region: 'zinal', kind: 'Formacje lodowe', diff: 'Trudna', r: 460, pts: [1315.2,270.1,1303.2,274.9,1293.1,283.0,1280.5,288.9], feat: { kick: 0.6, pow: 0.5 }, text: "Lodowe fale między Zinalrothornem a Gabelhornem." },
  { id: 'hornlis', name: "Ściana Matterhornu", region: 'matterhorn', kind: 'Stroma ściana', diff: 'Ekstremalna', r: 360, pts: [1318.1,463.1,1320.0,455.3,1322.9,446.8,1327.3,438.9], feat: { rock: 1.1 }, text: "Zjazd prosto spod Matterhornu. Patrz pod narty, nie na górę." },
  { id: 'tiefmatten', name: "Tiefmatten", region: 'matterhorn', kind: 'Głęboki puch', diff: 'Bardzo trudna', r: 440, pts: [1249.6,471.4,1252.5,459.8,1254.9,447.0,1263.7,437.7], feat: { pow: 0.9 }, text: "Zaciszny lodowiec między Dent d’Hérens a Matterhornem." },
  { id: 'rosa', name: "Tarasy Cervinii", region: 'cervinia', kind: 'Otwarte zbocza', diff: 'Łatwa', r: 560, pts: [1366.2,567.8,1353.4,562.4,1340.3,558.0,1327.4,556.1], feat: {}, text: "Szerokie, słoneczne stoki po włoskiej stronie." },
  { id: 'verra', name: "Lodowiec Verra", region: 'ayas', kind: 'Głęboki puch', diff: 'Trudna', r: 480, pts: [1446.3,599.2,1451.5,610.6,1452.2,623.4,1449.3,637.1], feat: { pow: 0.9 }, text: "Puch pod Breithornem i Castorem." },
  { id: 'lys', name: "Lodowiec Lys", region: 'ayas', kind: 'Formacje lodowe', diff: 'Bardzo trudna', r: 460, pts: [1562.8,620.1,1552.4,627.9,1547.0,639.5,1544.1,653.2], feat: { kick: 0.7 }, text: "Spękany lód pod Liskammem i skocznie z nawisów." },
  { id: 'marinelli', name: "Wschodnia Ściana", region: 'valsesia', kind: 'Stroma ściana', diff: 'Ekstremalna', r: 460, pts: [1638.5,557.3,1649.3,552.1,1660.6,545.9,1671.2,538.5], feat: { rock: 1 }, text: "Najwyższa ściana Alp: ponad dwa tysiące metrów w dół." },
  { id: 'loccie', name: "Dzikie Loccie", region: 'valsesia', kind: 'Strome zbocza', diff: 'Bardzo trudna', r: 440, pts: [1672.0,609.7,1674.8,620.3,1677.8,630.8,1680.5,642.4], feat: { pow: 0.6, rock: 0.4 }, text: "Strome pola i rynny, do których nie ma żadnej drogi." },
  { id: 'festi', name: "Lodowiec Festi", region: 'kotly', kind: 'Strome zbocza', diff: 'Bardzo trudna', r: 440, pts: [1584.6,202.9,1580.2,191.8,1571.6,183.6,1560.6,178.9], feat: { rock: 0.5, pow: 0.5 }, text: "Zjazd spod Domu, najwyższej góry w całości szwajcarskiej." },
  { id: 'bishorn', name: "Białe Pole Bishorn", region: 'sciana', kind: 'Otwarte zbocza', diff: 'Średnia', r: 480, pts: [1390.9,150.4,1399.0,141.6,1396.7,129.2,1393.0,116.9], feat: { pow: 0.7 }, text: "Łagodny czterotysięcznik z szerokim, równym stokiem." },
  { id: 'fee', name: "Lodowiec Fee", region: 'saas', kind: 'Głęboki puch', diff: 'Średnia', r: 500, pts: [1647.2,274.3,1657.4,267.9,1663.8,257.0,1670.7,246.1], feat: { pow: 1 }, text: "Wieczny śnieg prosto nad wioską." },
  { id: 'laggin', name: "Ściana Lagginu", region: 'saas', kind: 'Strome zbocza', diff: 'Bardzo trudna', r: 420, pts: [1800.1,102.0,1793.7,109.6,1784.3,115.0,1773.9,118.5], feat: { rock: 0.7 }, text: "Skalne żebra i białe rynny Lagginhornu." },
  { id: 'saasl', name: "Las Saas", region: 'saas', kind: 'Zjazd leśny', diff: 'Trudna', r: 400, pts: [1679.3,163.0,1689.0,161.2,1697.6,156.0,1706.5,151.5], feat: { tree: 1 }, text: "Stromy modrzewiowy las nad domami Saas." },
  { id: 'zeby', name: "Zęby Południa", region: 'rodan', kind: 'Przejazdy między skałami', diff: 'Ekstremalna', r: 420, pts: [237.5,81.0,229.1,75.5,219.6,72.7,210.1,70.1], feat: { rock: 1.2 }, text: "Siedem turni w rzędzie i korytarze między nimi." },
  { id: 'salvan', name: "Las Salvan", region: 'rodan', kind: 'Zjazd leśny', diff: 'Trudna', r: 420, pts: [332.1,158.8,340.6,164.1,348.7,169.9,356.5,176.2], feat: { tree: 0.9 }, text: "Gęsty las wysoko nad doliną Rodanu." },
  { id: 'puste', name: "Puste Góry", region: 'aosta', kind: 'Otwarte zbocza', diff: 'Średnia', r: 540, pts: [965.7,735.2,958.8,728.5,946.5,724.4,941.1,714.7], feat: { pow: 0.8 }, text: "Kilometry bez śladu człowieka." },
];

/** Ukryte żleby: od tego punktu prowadzą w dół po linii spadku, między skalnymi ścianami. */
export const CHUTES = [
  { id: 'igla', name: "Ucho Igielne", at: [1392,292], len: 1300, half: 7 },
  { id: 'szczelina', name: "Szczelina", at: [1396,240], len: 1200, half: 6.5 },
  { id: 'komin', name: "Komin", at: [1408,262], len: 900, half: 6 },
  { id: 'kly', name: "Kły", at: [1600,528], len: 1000, half: 8 },
  { id: 'wrota', name: "Wrota Gwiazd", at: [1582,508], len: 800, half: 9 },
  { id: 'rynna', name: "Rynna Świstaka", at: [1508,330], len: 1000, half: 7 },
  { id: 'kruk', name: "Kruczy Żleb", at: [1628,285], len: 900, half: 8 },
  { id: 'zawrat', name: "Zawrat", at: [1520,372], len: 800, half: 8 },
  { id: 'dzwon', name: "Dzwonnica", at: [1430,540], len: 1000, half: 9 },
  { id: 'whymper', name: "Kuluar Whympera", at: [314.4,566.7], len: 1100, half: 7 },
  { id: 'gervas', name: "Kuluar Gervasuttiego", at: [192.1,712.7], len: 1000, half: 7 },
  { id: 'chevre', name: "Pas de Chèvre", at: [267.3,548.4], len: 1400, half: 8 },
  { id: 'couzy', name: "Korytarz Brévent", at: [119.3,551.0], len: 1000, half: 7 },
  { id: 'rosses', name: "Kuluar Bec des Rosses", at: [778.1,274.6], len: 800, half: 6.5 },
  { id: 'combinz', name: "Korytarz Combin", at: [782.4,575.8], len: 1300, half: 9 },
  { id: 'lew', name: "Lwia Grań", at: [1305.6,487.9], len: 1000, half: 7 },
  { id: 'zinalz', name: "Kuluar Zinal", at: [1350.3,293.3], len: 1100, half: 7 },
  { id: 'bisz', name: "Lodowa Rynna", at: [1429.1,206.5], len: 1300, half: 8 },
  { id: 'marin', name: "Kuluar Marinelli", at: [1645.6,551.0], len: 1500, half: 9 },
  { id: 'lagg', name: "Klin Lagginu", at: [1804.1,75.2], len: 1000, half: 7 },
  { id: 'midi', name: "Szczerba Midi", at: [237.8,90.4], len: 1000, half: 7 },
];

/** Prawdziwe szczyty: nazwa, przybliżone położenie (gra sama znajduje najwyższy punkt w pobliżu) i wysokość n.p.m. */
export const PEAKS = [
  ["Mont Blanc", 156, 772, 4806], ["Mont Maudit", 170, 740, 4465], ["Dôme du Goûter", 126, 751, 4304], ["Aiguille du Midi", 189, 675, 3842], ["Dent du Géant", 284, 711, 4013], ["Grandes Jorasses", 336, 697, 4208],
  ["Aiguille Verte", 309, 558, 4122], ["Les Droites", 336, 566, 4000], ["Mont Dolent", 422, 586, 3820], ["Aiguille d’Argentière", 382, 506, 3901], ["Aiguille du Tour", 369, 433, 3540], ["Brévent", 116, 560, 2525],
  ["Mont Vélan", 721, 649, 3727], ["Grand Combin", 790, 551, 4314], ["Mont Fort", 818, 253, 3328], ["Mont Blanc de Cheilon", 962, 437, 3870], ["Pigne d’Arolla", 1016, 446, 3787], ["Dent d’Hérens", 1235, 484, 4173],
  ["Matterhorn", 1311, 470, 4478], ["Dent Blanche", 1244, 350, 4358], ["Grand Cornier", 1244, 312, 3962], ["Ober Gabelhorn", 1325, 340, 4063], ["Zinalrothorn", 1358, 285, 4221], ["Weisshorn", 1396, 208, 4506],
  ["Bishorn", 1396, 173, 4151], ["Breithorn", 1443, 545, 4164], ["Castor", 1510, 587, 4223], ["Liskamm", 1568, 582, 4533], ["Dufourspitze", 1619, 552, 4634], ["Nordend", 1619, 549, 4609],
  ["Strahlhorn", 1666, 393, 4190], ["Rimpfischhorn", 1642, 369, 4199], ["Allalinhorn", 1657, 325, 4027], ["Alphubel", 1613, 285, 4206], ["Täschhorn", 1601, 245, 4491], ["Dom", 1604, 224, 4545],
  ["Lenzspitze", 1618, 201, 4294], ["Weissmies", 1828, 153, 4013], ["Lagginhorn", 1814, 91, 4010], ["Gornergrat", 1498, 456, 3135],
];

/** Zabudowa: schroniska przy trasach i wioski. */
export const HUTS = [
  ["Schronisko Świstak", 1521.5, 410.2], ["Panorama 3100", 1596, 418.5], ["Chata pod Granią", 1519.5, 449.5], ["Bacówka Lodowcowa", 1591.5, 501], ["Schronisko Rotkar", 1616.5, 358.5],
  ["Chata Kotłowa", 1618.5, 298.5], ["Biały Dom", 1402, 576], ["Strzecha nad Stawem", 1394, 498.5], ["Leśniczówka", 1527.5, 302], ["Ostatnia Chata", 1409.5, 284],
  ["Gorąca Czekolada", 1564.5, 344.5], ["Szałas Świerkowy", 1501.5, 380], ["Refuge Brévent", 117.1, 558.9], ["Chata Flégère", 163.1, 470.9], ["Refuge Lognan", 288.1, 514.9],
  ["Chata Balme", 307.1, 354.9], ["Rifugio Torino", 256.1, 741.9], ["Rifugio Checrouit", 247.1, 888.9], ["Cabane Mont Fort", 819.1, 250.9], ["Cabane Attelas", 755.1, 213.9],
  ["Cabane Savoleyres", 674.1, 162.9], ["Cabane des Vignettes", 1017.1, 444.9], ["Rifugio Teodulo", 1386.1, 555.9], ["Hörnlihütte", 1340.1, 457.9], ["Cabane Sorebois", 1210.1, 103.9],
  ["Weisshornhütte", 1424.1, 203.9], ["Längfluh", 1633.1, 249.9], ["Hohsaas 3200", 1808.1, 150.9], ["Rifugio Bettaforca", 1493.1, 679.9], ["Rifugio Alagna", 1646.1, 675.9],
  ["Cabane Champex", 476.1, 392.9], ["Refuge des Grands Mulets", 161.2, 717.1], ["Chata pod Combin", 735.0, 538.8],
];
export const VILLAGES = [
  { name: "Kleinalp", at: [1448.5,394.5], n: 16, r: 150 },
  { name: "Unterwald", at: [1490.5,281.0], n: 9, r: 105 },
  { name: "Chamonix", at: [163.8,581.0], n: 22, r: 210 },
  { name: "Argentière", at: [249.1,456.8], n: 9, r: 120 },
  { name: "Courmayeur", at: [308.8,846.2], n: 14, r: 170 },
  { name: "Verbier", at: [686.9,218.9], n: 18, r: 190 },
  { name: "Arolla", at: [1058.3,371.6], n: 7, r: 100 },
  { name: "Zinal", at: [1266.3,136.1], n: 8, r: 110 },
  { name: "Cervinia", at: [1272.9,560.3], n: 12, r: 140 },
  { name: "Saas-Fee", at: [1705.2,194.3], n: 14, r: 150 },
  { name: "Staffal", at: [1538.0,722.6], n: 6, r: 90 },
  { name: "Champéry", at: [164.7,53.7], n: 9, r: 120 },
];

/** Szczyty widoczne na mapie także z daleka. */
export const SUMMIT_STARTS = ['Mont Blanc', 'Aiguille du Midi', 'Grandes Jorasses', 'Aiguille Verte', 'Grand Combin', 'Mont Fort', 'Pigne d’Arolla', 'Matterhorn', 'Dent Blanche', 'Weisshorn', 'Dufourspitze', 'Liskamm', 'Breithorn', 'Dom', 'Allalinhorn', 'Weissmies'];

/** Linie zawodów freeride w naturalnym terenie (w Wielkich Alpach nie ma zawodów, więc lista jest pusta). */
export const LINES = [];

// Gra ma dwa regiony z tym samym silnikiem. Wszystkie listy powyżej opisują region bieżący: `useArea` podmienia ich zawartość w miejscu, więc rzeźba, mapa i budynki nie muszą wiedzieć, który to region.
const LISTS = { REGIONS, PISTES, PARKS, LIFTS, ZONES, CHUTES, PEAKS, HUTS, VILLAGES, SUMMIT_STARTS, LINES };
export const AREAS = { massif: { AREA: { ...AREA }, ...Object.fromEntries(Object.entries(LISTS).map(([k, v]) => [k, [...v]])) }, oberland: OBERLAND };
export function useArea(id) { if (AREA.id === id) return false; const S = AREAS[id]; Object.assign(AREA, S.AREA); for (const k in LISTS) LISTS[k].splice(0, LISTS[k].length, ...S[k]); return true; }
