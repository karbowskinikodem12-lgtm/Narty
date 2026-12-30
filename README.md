# Extreme Ski Resort

Trójwymiarowa gra narciarska w przeglądarce. HTML, CSS, JavaScript i Three.js. Bez instalacji, bez serwera gry i bez zewnętrznych zasobów: po pobraniu działa offline.

![Zachód słońca w snowparku](docs/park.jpg)

| | |
|---|---|
| ![Slalom](docs/slalom.jpg) | ![Nocna Zorza](docs/noc.jpg) |

## Jak uruchomić

**Najprościej (bez instalowania czegokolwiek):** pobierz plik [`dist/extreme-ski-resort.html`](dist/extreme-ski-resort.html) i kliknij go dwukrotnie. Cała gra jest w tym jednym pliku.

**Wersja źródłowa** używa modułów ES, więc potrzebuje lokalnego serwera:

```bash
node tools/serve.mjs        # albo: python3 -m http.server 8080
```

Potem otwórz http://localhost:8080.

**W internecie (też na telefonie):** w ustawieniach repozytorium wybierz *Settings → Pages → Deploy from a branch*, wskaż gałąź i folder `/ (root)`. To zwykłe pliki statyczne, nie trzeba nic budować.

Wymagania: przeglądarka z WebGL 2 (aktualny Chrome, Edge, Firefox lub Safari). Jeśli gra działa wolno, zmniejsz jakość w **SETTINGS → Grafika**.

## Sterowanie

| Klawisz | Działanie |
|---|---|
| W / ↑ | odepchnięcie, a przy większej prędkości pozycja zjazdowa |
| S / ↓ | hamowanie |
| A D / ← → | skręt |
| Spacja | skok; w powietrzu przytrzymaj, aby złapać narty (kierunek zmienia chwyt) |
| Shift | turbo; w powietrzu Spread Eagle |
| Q | obrót (z D w prawo) |
| E | salto w tył (z W w przód) |
| Q + E | cork |
| R / C / Esc | restart / kamera / pauza |

Na ekranie dotykowym pojawia się gałka i przyciski SKOK, TURBO, Q, E. Działa też pad.

Puść Q lub E chwilę przed lądowaniem: narciarz sam domknie obrót. Skok tuż przy krawędzi hopy daje więcej wysokości.

## Co jest w grze

- **6 tras** od zielonej Słonecznej Doliny po czarną Orlą Grań, każda z własnym terenem, lasem, wyciągiem, schroniskami, skoczniami i narciarzami.
- **5 trybów:** Freeride, Race (5 rywali, międzyczasy, duch rekordu), Trick Challenge, Slalom i Kariera (18 zawodów, 54 gwiazdki).
- **Postęp:** monety, poziomy, 29 przedmiotów w sklepie, personalizacja postaci, 20 osiągnięć, 3 wyzwania dziennie, rekordy każdej trasy.
- **Świat:** cykl dnia i nocy, zorza, 5 rodzajów pogody, ślady nart, śnieg spod krawędzi, 4 kamery.
- **Dźwięk** (jazda, skręty, skoki, wiatr, muzyka) jest syntezowany na żywo, bez plików audio.

Zapis gry jest w pamięci przeglądarki (localStorage), osobno na każdym urządzeniu.

## Kod

| Plik | Zawartość |
|---|---|
| `src/main.js` | start i pętla |
| `src/game.js` | przebieg przejazdu, zasady trybów, kamera, nagrody |
| `src/player.js` | fizyka, skoki, triki, upadki |
| `src/skier.js` | model i animacje narciarza (szkielet, IK) |
| `src/terrain.js` | generator tras, teren, materiał śniegu, góry |
| `src/world.js`, `props.js`, `flora.js` | budynki, wyciąg, skocznie, bramki, drzewa, skały |
| `src/sky.js`, `effects.js` | niebo, pogoda, cząsteczki, ślady, obróbka obrazu |
| `src/npc.js` | narciarze, rywale, duch |
| `src/ui.js`, `style.css` | menu, sklep, HUD |
| `src/audio.js`, `input.js`, `save.js` | dźwięk, sterowanie, zapis |
| `src/data.js` | trasy, sklep, kariera, osiągnięcia: tu zmienisz balans gry |
| `src/dev.js` | autopilot do testów i strojenia czasów (nie wchodzi do gry) |

Po zmianach w `src/` odśwież plik jednoplikowy: `npm install && npm run build`.

Biblioteki: [Three.js](https://threejs.org) (MIT), czcionka Barlow Condensed (OFL). Licencje są w `vendor/` i `fonts/`.
