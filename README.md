# PEAKLINE

**FIND YOUR LINE. OWN THE MOUNTAIN.**

Trójwymiarowa gra narciarska w przeglądarce, na komputer i telefon. HTML, CSS, JavaScript i Three.js. Po pobraniu działa offline.

![Menu główne](docs/menu.jpg)

| | |
|---|---|
| ![Backflip 360 na Gipfelpiste](docs/trik.jpg) | ![Trick Park](docs/park.jpg) |
| ![Przejazd wyciągiem](docs/wyciag.jpg) | ![Nocna Zorza](docs/noc.jpg) |

## Jak uruchomić

**Najprościej:** pobierz plik [`dist/peakline.html`](dist/peakline.html) (ok. 21 MB) i kliknij go dwukrotnie. Cała gra jest w tym jednym pliku.

**Wersja źródłowa** używa modułów ES, więc potrzebuje lokalnego serwera:

```bash
node tools/serve.mjs        # albo: python3 -m http.server 8080
```

Potem otwórz http://localhost:8080.

**W internecie (też na telefonie):** w ustawieniach repozytorium wybierz *Settings → Pages → Deploy from a branch*, wskaż gałąź i folder `/ (root)`. To zwykłe pliki statyczne, nie trzeba nic budować.

Wymagania: przeglądarka z WebGL 2 (aktualny Chrome, Edge, Firefox lub Safari). Jeśli gra działa wolno, zmniejsz jakość w **SETTINGS → Grafika**.

## Sterowanie

Wszystko robi jeden analogowy joystick. Na telefonie to gałka na ekranie, na komputerze WASD, strzałki albo mysz z wciśniętym lewym przyciskiem, na padzie lewa gałka.

| Joystick | Na śniegu | W powietrzu |
|---|---|---|
| od siebie | pozycja zjazdowa, szybciej | Frontflip |
| do siebie | hamowanie | Backflip |
| w bok | skręt | obrót 180, 360, 540… w tę stronę |
| po skosie | skręt z przyspieszeniem lub hamowaniem | salto połączone z obrotem |
| środek | jazda prosto | rotacja się zatrzymuje, narciarz ustawia się do lądowania |

Mocniejsze wychylenie to szybszy obrót.

| Przycisk | Klawisz | Na śniegu | W powietrzu |
|---|---|---|---|
| SKOK | Spacja | wybicie (najlepiej tuż przy krawędzi skoczni) | przytrzymany: chwyt |
| TURBO | Shift | przyspieszenie | Spread Eagle, drugie wciśnięcie: Crossed Skis |

Chwyt zależy od kierunku joysticka w chwili wciśnięcia: do siebie Tail, od siebie Nose, w prawo Japan, w lewo Safety, po skosie do siebie Indy, środek Mute.

`C` zmienia kamerę (5 widoków), `R` to restart, `T` cofa przed strefę w Trick Parku, `Esc` to pauza. Kamerę obraca drugi palec, prawy przycisk myszy albo prawa gałka pada. Martwą strefę, czułość, rozmiar i stronę joysticka ustawisz w **SETTINGS**.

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
| `src/player.js` | fizyka, skoki, triki, lądowanie, upadki |
| `src/input.js` | joystick, klawiatura, mysz, pad |
| `src/skier.js` | animacje narciarza (szkielet, IK) |
| `src/terrain.js`, `src/world.js` | trasy, teren, śnieg, góry, układ kurortu |
| `src/props.js`, `src/flora.js` | wyciąg, budynki, skocznie, tablice, drzewa, skały |
| `src/sky.js`, `src/effects.js` | niebo, pogoda, cząsteczki, ślady, obróbka obrazu |
| `src/npc.js`, `src/demo.js` | narciarze, rywale, duch rekordu, przejazd w tle menu |
| `src/ui.js`, `style.css` | menu, sklep, HUD |
| `src/audio.js`, `src/save.js` | dźwięk, zapis |
| `src/data.js` | trasy, sklep, kariera, punktacja: tu zmienisz balans gry |
| `src/dev.js` | autopilot do testów i strojenia czasów (nie wchodzi do gry) |
| `tools/blender/` | skrypty, którymi powstały modele i tekstury |

Po zmianach w `src/` odśwież plik jednoplikowy: `npm install && npm run build`.

Skrypty w `tools/blender/` (Python z modułem `bpy`) uruchamia się w ich folderze. Pliki źródłowe z Blender Studio, Poly Haven i ambientCG trzeba najpierw pobrać do `dl/`, nie ma ich w repozytorium.

## Źródła i licencje

- [Three.js](https://threejs.org): MIT, czcionka Barlow Condensed: OFL. Licencje są w `vendor/` i `fonts/`.
- Baza sylwetki narciarza: Human Base Meshes, Blender Studio (CC0). Strój, sprzęt, szkielet i budynki powstały na potrzeby gry.
- Tekstury śniegu, skał i drewna oraz model świerka, z którego wypalono gałęzie: [Poly Haven](https://polyhaven.com) i [ambientCG](https://ambientcg.com) (CC0).
- Kształt gór w tle: dane wysokościowe [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen, AWS Open Data) dla okolic Zermatt. Zawierają między innymi dane EU-DEM, wyprodukowane z użyciem danych i informacji Copernicus finansowanych przez Unię Europejską, oraz SRTM i GMTED2010 dzięki uprzejmości U.S. Geological Survey.
