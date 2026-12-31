# PEAKLINE

**FIND YOUR LINE. OWN THE MOUNTAIN.**

Trójwymiarowa gra narciarska w przeglądarce, na komputer i telefon. HTML, CSS, JavaScript i Three.js. Po pobraniu działa offline.

![Menu główne](docs/menu.jpg)

| | |
|---|---|
| ![Backflip na Gipfelpiste](docs/trik.jpg) | ![Trick Park](docs/park.jpg) |
| ![Przejazd wyciągiem](docs/wyciag.jpg) | ![Nocna Zorza](docs/noc.jpg) |

## Jak uruchomić

**Najprościej:** pobierz plik [`dist/peakline.html`](dist/peakline.html) (ok. 26 MB) i kliknij go dwukrotnie. Cała gra jest w tym jednym pliku.

**Wersja źródłowa** używa modułów ES, więc potrzebuje lokalnego serwera:

```bash
node tools/serve.mjs        # albo: python3 -m http.server 8080
```

Potem otwórz http://localhost:8080.

**W internecie (też na telefonie):** w ustawieniach repozytorium wybierz *Settings → Pages → Deploy from a branch*, wskaż gałąź i folder `/ (root)`. To zwykłe pliki statyczne, nie trzeba nic budować.

Wymagania: przeglądarka z WebGL 2 (aktualny Chrome, Edge, Firefox lub Safari). Jeśli gra działa wolno, zmniejsz jakość w **SETTINGS → Grafika**.

## Sterowanie

Dwie analogowe gałki sterują ciałem narciarza: jedna nogami i nartami, druga tułowiem. Nie ma przycisków trików. Obroty i salta biorą się z zamachu tułowia przy wybiciu, a w locie decyduje pęd ciała.

| | Telefon | Klawiatura i mysz | Pad |
|---|---|---|---|
| nogi i narty | lewa gałka | `W` `A` `S` `D` | lewa gałka |
| tułów | prawa gałka | strzałki albo przeciąganie myszą | prawa gałka |
| przysiad, potem wybicie | dotknij prawej gałki, potem puść | `Spacja`: przytrzymaj, potem puść | `RT` lub `A` |
| ręce (chwyty, jazda na jednej narcie) | `L` i `P` | `Q` i `E` | `LB` i `RB` |

| Ruch | Na śniegu | W powietrzu |
|---|---|---|
| nogi w bok | skręt z pochylenia i docisku krawędzi | skręca narty względem tułowia, a z ręką wybiera miejsce chwytu |
| nogi do siebie | pług, z lekkim wychyleniem w bok skręca, z mocnym przechodzi w hamowanie w poprzek | chwyt Tail |
| nogi od siebie | odpychanie kijkami, a przy większej prędkości pozycja zjazdowa | chwyt Nose |
| tułów w tył lub w przód | odciążenie dziobów lub piętek | Backflip lub Frontflip |
| tułów w bok | skręt tułowia przed obrotem | 180, 360, 540, 720, 1080 |

Zamach zaczyna się jeszcze na śniegu: wychyl gałkę tułowia tuż przed progiem, a ciało zabierze obrót ze sobą. Wychylenie i czas trzymania gałki zadają tempo i liczbę obrotów, a przysiad jeszcze je przyspiesza. Gdy kończysz trik, puść gałkę: narciarz wyhamuje obrót i ustawi się do lądowania.

`C` zmienia kamerę (5 widoków, obraca ją prawy przycisk myszy), `R` to restart, `T` cofa przed strefę w Trick Parku, `Esc` to pauza. Martwą strefę, czułość, rozmiar i stronę gałek oraz asystę równowagi ustawisz w **SETTINGS**.

## Fizyka

- **Ciało:** 13 brył z masą i bezwładnością (tułów, głowa, ręce, nogi, buty z nartami) połączonych stawami z ograniczeniami w silniku [Rapier](https://rapier.rs). Mięśnie to momenty sił w stawach, więc postać ugina się, traci równowagę i upada zależnie od sytuacji.
- **Narty:** każda osobno liczy docisk, ugięcie, zagłębienie w śniegu, krawędź i poślizg w wielu punktach na długości. Z tego wynikają carving, ześlizg, pług i jazda na jednej narcie. Im głębiej narta wchodzi w śnieg, tym mocniej on ją wypycha.
- **Połączenie noga, but, narta:** kostki, kolana i biodra mają anatomiczne granice ruchu, a narty zderzają się ze sobą i z ciałem, więc nie obracają się same i nie wchodzą w nogi. Nic nie jest przestawiane na siłę.
- **Upadek i wstawanie:** po upadku mięśnie wiotczeją, a potem ciało samo się zbiera, prostuje i obraca narty na śnieg, też siłami.
- **Zmiana krawędzi:** nogi miękną i uginają się pod ciałem, więc narty przechodzą na drugą stronę, nie odrywając się od śniegu.
- **Wybicie:** nogi prostują się tym mocniej, im głębszy był przysiad, a narty odrywają się od śniegu około 0,14 s po puszczeniu.
- **Lot i lądowanie:** większość pędu salta powstaje z zamachu na progu, resztę dokładają mięśnie w powietrzu. Mięśnie rozpędzają i hamują obrót z ograniczoną siłą, a bez asysty działa samo zachowanie momentu pędu. Lądowanie ocenia położenie ciała, kierunek nart i siłę uderzenia.
- **Asysta równowagi:** ograniczone siły pomagają ustać i domknąć obrót. Można ją wyłączyć, wtedy jazda jest dużo trudniejsza.
- **Ubranie:** tułów, rękawy i nogawki to tkanina z 672 cząstek (Verlet) połączonych więzami rozciągania, ścinania i zginania. Działają na nią pęd powietrza, bezwładność i grawitacja, a zderza się z ciałem, udami, butami i śniegiem. Ściągacze, paski plecaka i karnet to osobne sznurki, kołyszą się też pompon i włosy.
- **Chwyty:** dłoń sięga do wybranego miejsca na narcie i zaciska się na nim prawdziwym stawem. Pozy mieszczą się w zakresie ruchu buta, kolan i bioder.
- **Kamera:** ma bezwładność w pionie, więc garby i lądowania nie szarpią obrazem, ale nie opóźnia skrętu.
- **Szczegółowość ubrań:** im dalej kamera, tym rzadziej liczona jest tkanina, a powyżej 48 m wcale. Inni narciarze mają ją tylko z bliska.
- **Krok:** stały, niezależny od liczby klatek, z interpolacją obrazu.

## Co jest w grze

- **Kurort Kleinalp:** główny stok Gipfelpiste i dwie boczne trasy (Waldweg, Felsentor) na jednej górze, drewniana restauracja, chalety, parking, drogowskazy i działający wyciąg, którym wjeżdżasz z powrotem na szczyt.
- **6 innych tras:** od zielonej Słonecznej Doliny po czarną Orlą Grań.
- **TRICK PARK:** osobny teren z pięcioma strefami (małe hopy, boxy i raile, naturalne przeszkody, wielkie hopy, strefa freestyle), bez zegara.
- **Tryby:** Freeride, Race, Trick Challenge, Slalom, Trick Park i Career (18 zawodów, 54 gwiazdki).
- **Triki i combo:** salta pojedyncze i podwójne, obroty od 180 do 1080, sześć chwytów, Spread Eagle, Crossed Skis i slidy. Kolejne różne triki podnoszą mnożnik, upadek kasuje punkty z trwającej serii.
- **Postęp:** rangi ROOKIE, RIDER, PRO, ELITE, LEGEND, 14 wyzwań trikowych, wyzwania dnia, osiągnięcia, sklep i personalizacja (strój, kask, gogle, narty, sprzęt, wygląd postaci).
- **Świat:** pora dnia, 5 rodzajów pogody, mgła w dolinie, ślady nart, śnieg spod krawędzi. Dźwięk jest syntezowany na żywo.

Zapis i ranking są w pamięci przeglądarki (localStorage), osobno na każdym urządzeniu. Zapis z pierwszej wersji gry przenosi się sam.

## Kod

| Plik | Zawartość |
|---|---|
| `src/main.js`, `src/assets.js` | start, pętla, wczytywanie modeli i tekstur |
| `src/game.js` | przebieg przejazdu, zasady trybów, kamera, wyciąg, nagrody |
| `src/phys/body.js` | ciało: bryły, stawy, mięśnie, ręce na narcie |
| `src/phys/snow.js` | kontakt nart i ciała ze śniegiem |
| `src/phys/rider.js` | sterowanie ciałem: równowaga, skręt, wybicie, lot |
| `src/player.js` | rozpoznawanie trików, ocena lądowania, upadki |
| `src/cloth.js` | tkanina ubrań, paski, włosy i pompon |
| `src/input.js` | dwie gałki, klawiatura, mysz, pad |
| `src/skier.js` | model narciarza nałożony na ciało z fizyki |
| `src/terrain.js`, `src/world.js` | trasy, teren, śnieg, góry, układ kurortu |
| `src/props.js`, `src/flora.js` | wyciąg, budynki, skocznie, tablice, drzewa, skały |
| `src/sky.js`, `src/effects.js` | niebo, pogoda, cząsteczki, ślady, obróbka obrazu |
| `src/npc.js`, `src/demo.js` | narciarze, rywale, duch rekordu, przejazd w tle menu |
| `src/ui.js`, `style.css` | menu, sklep, HUD |
| `src/audio.js`, `src/save.js` | dźwięk, zapis |
| `src/data.js` | trasy, sklep, kariera, punktacja: tu zmienisz balans gry |
| `src/dev.js` | autopilot do testów i strojenia czasów (nie wchodzi do gry) |
| `test/` | testy fizyki, sterowania i ubrań oraz stanowisko pomiarowe `lab.mjs` |
| `tools/blender/` | skrypty, którymi powstały modele i tekstury |

Po zmianach w `src/` odśwież plik jednoplikowy: `npm install && npm run build`.

## Testy

`npm test` (Node 20.6 lub nowszy, bez instalowania czegokolwiek) prowadzi prawdziwego narciarza z gry po stokach testowych i trasach, bez grafiki. Trwa kilkanaście sekund i sprawdza:

- **sterowanie:** strefa martwa, płynność gałki, czas reakcji nart i toru jazdy,
- **jazdę:** carving, slalom z asystą i bez, obrót w miejscu, pług, hockey stop, garby,
- **lot:** wybicie, obroty od 180 do 1080, backflip, frontflip, kombinacje, chwyty, ruch nóg, zachowanie momentu pędu,
- **lądowania:** ugięcie nóg, odbicie, poprawianie małych błędów, upadki po złym ustawieniu,
- **narty klatka po klatce:** połączenie z butem, wbijanie w śnieg, zderzenia, przeskoki, drgania,
- **ubrania:** stabilność tkaniny, wiatr, reakcja na nogi i ręce, kontakt z ciałem.

Skrypty w `tools/blender/` (Python z modułem `bpy`) uruchamia się w ich folderze. Pliki źródłowe z Blender Studio, Poly Haven i ambientCG trzeba najpierw pobrać do `dl/`, nie ma ich w repozytorium.

## Źródła i licencje

- [Three.js](https://threejs.org): MIT, [Rapier](https://rapier.rs): Apache 2.0, czcionka Barlow Condensed: OFL. Licencje są w `vendor/` i `fonts/`.
- Baza sylwetki narciarza: Human Base Meshes, Blender Studio (CC0). Strój, sprzęt, szkielet i budynki powstały na potrzeby gry.
- Tekstury śniegu, skał i drewna oraz model świerka, z którego wypalono gałęzie: [Poly Haven](https://polyhaven.com) i [ambientCG](https://ambientcg.com) (CC0).
- Kształt gór w tle: dane wysokościowe [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen, AWS Open Data) dla okolic Zermatt. Zawierają między innymi dane EU-DEM, wyprodukowane z użyciem danych i informacji Copernicus finansowanych przez Unię Europejską, oraz SRTM i GMTED2010 dzięki uprzejmości U.S. Geological Survey.
