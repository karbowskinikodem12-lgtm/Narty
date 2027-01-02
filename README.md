# PEAKLINE

**FIND YOUR LINE. OWN THE MOUNTAIN.**

Trójwymiarowa gra narciarska w przeglądarce, na komputer i telefon. HTML, CSS, JavaScript i Three.js. Po pobraniu działa offline.

![Menu główne](docs/menu.jpg)

| | |
|---|---|
| ![Sekretna trasa Szept Świerków](docs/sekret.jpg) | ![Zjazd z Mont Blanc](docs/masyw.jpg) |
| ![Kariera w Alpach Berneńskich](docs/kariera.jpg) | ![Sklep z nartami](docs/sklep.jpg) |
| ![Snowpark Sonnenpark](docs/park.jpg) | ![Noc na Gipfelpiste](docs/noc.jpg) |
| ![Mapa Wielkich Alp](docs/mapa.jpg) | |

## Jak uruchomić

**Najprościej:** pobierz plik [`dist/peakline.html`](dist/peakline.html) (ok. 32 MB) i kliknij go dwukrotnie. Cała gra jest w tym jednym pliku.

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
| nogi w bok | wysuwa nartę wewnętrzną, kładzie ciało i narty na krawędzie, a w głębokim łuku poszerza rozstaw | skręca narty względem tułowia, a z ręką wybiera miejsce chwytu |
| nogi do siebie | ciężar na piętki i pług, z lekkim wychyleniem w bok skręca, z mocnym przechodzi w hamowanie w poprzek | chwyt Tail |
| nogi od siebie | ciężar na dzioby, ugięte kolana, odpychanie kijkami, a przy większej prędkości pozycja zjazdowa | chwyt Nose |
| tułów w tył lub w przód | ciężar na piętki albo na dzioby: Tail Press, Nose Press | Backflip lub Frontflip |
| tułów w bok | skręt tułowia przed obrotem, a w pressie obrót na ugiętych nartach, czyli butter | 180, 360, 540, 720, 1080 |

Zamach zaczyna się jeszcze na śniegu: wychyl gałkę tułowia tuż przed progiem, a ciało zabierze obrót ze sobą. Wychylenie i czas trzymania gałki zadają tempo i liczbę obrotów, a przysiad jeszcze je przyspiesza. Gdy kończysz trik, puść gałkę: narciarz wyhamuje obrót i ustawi się do lądowania.

**Pressy i buttery** robi ta sama prawa gałka, bez osobnych przycisków. Na równym śniegu, od około 15 km/h:

- **Press:** przysiad i gałka trzymana w przód (Nose Press) albo w tył (Tail Press). Bez przysiadu, a na telefonie z gałką wychyloną trochę ponad połowę, wychodzi lżejszy Manual.
- **Butter:** z pressu wychyl gałkę po skosie. Obracasz się, dopóki ją trzymasz, a po puszczeniu narty same wracają na tor, przodem albo tyłem do jazdy.
- **Wybicie:** puść przysiad, trzymając gałkę. Ugięte narty oddają energię (Nollie, Ollie), a wychylenie w bok przechodzi w obrót w locie.

Na skoczni i tuż przed nią ten sam ruch nadal jest zamachem do salta. Rysunki i wskazówki są w grze: **Jak grać → Pressy i buttery krok po kroku**.

`M` otwiera mapę Alp, `C` zmienia kamerę (POV → zza pleców → filmowa), `1`, `2`, `3` wybierają ją od razu, `V` zmienia jej wariant, a prawy przycisk myszy ją obraca. Na padzie to `Y` i `R3`, na telefonie ikona aparatu i pasek pod nią, `R` to restart, `T` cofa przed strefę w Trick Parku, `F` włącza podgląd fizyki, `Esc` to pauza. Martwą strefę, krzywą, czułość, rozmiar i stronę gałek oraz poziom asysty (OFF, LOW, MEDIUM, HIGH) ustawisz w **SETTINGS**.

## Fizyka

- **Ciało:** 16 brył z masą i bezwładnością (miednica, kręgosłup, klatka, głowa, ramiona, przedramiona, uda, golenie, stopy, narty; razem 88,7 kg) połączonych stawami z ograniczeniami w silniku [Rapier](https://rapier.rs). Każdy staw ma kąt docelowy, sztywność, tłumienie i największy moment, więc postać ugina się, traci równowagę i upada zależnie od sytuacji.
- **Narty:** każda to osobna belka z masą, sztywnością zginania i skręcania oraz tłumieniem, przypięta do buta w wiązaniu. Ma siedem przekrojów po dwie krawędzie. W każdym liczone są zagłębienie, nacisk, prędkość względna i tarcie, którego granicą jest nacisk. Promień skrętu nie jest nigdzie wpisany: wynika z taliowania, ugięcia i kąta krawędzi.
- **Elastyczność:** dzioby i piętki mają osobną sztywność, inną w każdym modelu: narty freestyle są miękkie na obu końcach, powder mają miękkie dzioby, a carving i freeride są twarde. Ugięcie liczy belka z nacisku śniegu, więc zależy od ciężaru, prędkości na nierównościach i modelu, a po odciążeniu narta wraca do kształtu. Model 3D, cień i ślad wyginają się według tej samej krzywej.
- **Pressy i buttery:** gałka przenosi środek masy nad koniec nart, a to, czy drugi koniec się uniesie, wynika z fizyki. Obrót napędza tarcie pod dociśniętym końcem, a wybicie z ugiętych nart wzmacnia energia belki. Bez asysty pressy są dużo trudniejsze, a pewny butter 180 wychodzi dopiero od asysty LOW.
- **Skąd bierze się ruch:** przy asyście OFF narciarza poruszają tylko śnieg, ciężar, powietrze i kijki. Siły mięśni sumują się do zera, czego pilnuje test. W locie prawa gałka daje ograniczony moment tułowia (`AIR.torso` w `src/phys/tune.js`); to celowe ustępstwo dla sterowności, bo ciało w powietrzu nie ma się od czego odepchnąć.
- **Równowaga:** gra liczy środek masy, środek nacisku, obszar podparcia i zapas do jego krawędzi. Pochylenie w łuku utrzymuje siła odśrodkowa, a przód–tył nacisk na dzioby i piętki. Każda stopa przenosi go osobno i tak narciarz pilnuje kierunku, także w pługu. Gdy tracisz równowagę w bok, wychyl lewą gałkę w stronę, w którą lecisz: narty podjadą pod ciało.
- **Rodzaje śniegu:** puch niesie nartę głębiej i hamuje, ubity trzyma krawędź, lód puszcza ją łatwo, jedzie szybciej i wydłuża hamowanie, a rozjeżdżony stok trzęsie i zwalnia. Leżą na trasie tam, gdzie powinny: puch po bokach, lód częściej na stromych odcinkach, nierówności częściej w dole i przy krawędziach.
- **Stawy i kolizje:** kostki, kolana, biodra, barki i szyja mają granice ruchu. Narty zderzają się ze sobą i z nogami, a ręce i nogi opierają się o tułów i o siebie nawzajem, zamiast przez nie przechodzić. Nic nie jest przestawiane na siłę.
- **Skały, drzewa i słupy:** liczy się prędkość sprzed zderzenia i miejsce trafienia. Im szybciej jedziesz, tym lżejsze zahaczenie nartą albo ciałem kończy się upadkiem; powyżej około 45 km/h przewraca niemal każde. Ciało pochłania uderzenie, więc narciarz nie odskakuje: o kamyk się potyka i sunie dalej, a na skale zostaje. Przy bardzo małej prędkości lekkie otarcie da się ustać.
- **Skocznie i siatki:** bok skoczni to ściana, która zatrzymuje (szybki wjazd w nią to upadek), a siatka ochronna ugina się i wyhamowuje narciarza.
- **Upadek i wstawanie:** kto traci równowagę na stojąco, ugina kolana i kładzie się na bok, a potem mięśnie wiotczeją. Narciarz wstaje tam, gdzie leży, siłami własnego ciała. Gra odstawia go na trasę tylko wtedy, gdy utknie, i wtedy o tym mówi.
- **Zmiana krawędzi:** nogi miękną i uginają się pod ciałem, więc narty przechodzą na drugą stronę, nie wybijając ciała w górę. Przy bardzo szybkiej zmianie na około 0,1 s prawie tracą nacisk, jak u prawdziwego narciarza.
- **Wybicie:** nogi prostują się tym mocniej, im głębszy był przysiad, a narty odrywają się od śniegu około 0,14 s po puszczeniu. Na zwykłym śniegu tułów rusza się w mniejszym zakresie, żeby nie przewrócić narciarza; pełny zamach pojawia się w ostatniej chwili przed progiem albo przy puszczeniu przysiadu.
- **Lot i lądowanie:** większość pędu salta powstaje z zamachu na progu, resztę dokładają mięśnie w powietrzu. Mięśnie rozpędzają i hamują obrót z ograniczoną siłą, a bez asysty działa samo zachowanie momentu pędu. Każda narta ląduje osobno, tuż przed ziemią nogi same ustawiają narty pod ciałem (tylko siłą mięśni i tak samo na każdym poziomie asysty), a ocena bierze pod uwagę prędkość w dół, położenie ciała, kierunek nart, odstęp między nartami i obciążenie nóg.
- **Asysta:** cztery poziomy na tym samym silniku. OFF nie dodaje żadnej siły. LOW, MEDIUM i HIGH dokładają coraz silniejszy, ale ograniczony moment: na śniegu przy utracie równowagi, w locie przy hamowaniu obrotu i ustawieniu do lądowania. Asysta nie skręca, nie robi trików i ustępuje, gdy sam pracujesz gałką. Mając takie oparcie, narciarz może położyć się głębiej i szybciej, a narty zaczynają łuk, jeszcze zanim ciało zdąży się pochylić. Ta sama gałka daje więc z asystą szybszy i ciaśniejszy skręt. OFF jest wyraźnie trudniejszy: najpierw trzeba przechylić ciało, a na muldach, w głębokim puchu i na lodzie trzeba prowadzić go delikatnie.
- **Ubranie:** tułów, rękawy i nogawki to tkanina z 672 cząstek (Verlet) połączonych więzami rozciągania, ścinania i zginania. Działają na nią pęd powietrza, bezwładność i grawitacja, a zderza się z ciałem, udami, butami i śniegiem. Ściągacze, paski plecaka i karnet to osobne sznurki, kołyszą się też pompon i włosy.
- **Chwyty:** dłoń sięga do wybranego miejsca na narcie i zaciska się na nim prawdziwym stawem. Pozy mieszczą się w zakresie ruchu buta, kolan i bioder.
- **Kamera:** jedzie po wygładzonej linii stoku policzonej z terenu przed nartami i za nimi, więc nierówności przy dużej prędkości nie trzęsą obrazem, a skręt i skok nie są opóźnione. Siłę drgań, od zera do 200%, ustawia suwak. Wszystkie widoki opisuje rozdział [Kamery](#kamery).
- **Nogi przy dużej prędkości:** od około 60 km/h cała noga składa się nad garbem na czas, według nachylenia, jakie czują narty, więc ciało jedzie spokojniej.
- **Szczegółowość ubrań:** im dalej kamera, tym rzadziej liczona jest tkanina, a powyżej 48 m wcale. Inni narciarze mają ją tylko z bliska.
- **Krok:** stały, 240 razy na sekundę, niezależny od liczby klatek, z interpolacją obrazu.
- **Podgląd fizyki** (`F` albo SETTINGS): bryły kolizji, stawy i ich osie, środek masy i nacisku, obszar podparcia, punkty kontaktu, siły nacisku i tarcia, prędkości, krawędzie, ugięcie i skręcenie każdej narty oraz siły na ciele. Każdą warstwę można wyłączyć osobno.

### Jak to jest zbudowane

Wszystkie części pracują na jednej symulacji, w jednym kroku i w tej kolejności:

```
gałki ─ RiderController ─┬─ LowerBodyPhysics ── SkiEdgeController ─┐
                         └─ UpperBodyPhysics ───────────────────────┤
RiderBalance (środek masy, nacisk, podparcia) ──────────────────────┤
LandingController (oderwanie, dotknięcie, prognoza) ── AirPhysics ──┤
                                                                    ▼
          poza docelowa ── JointController (momenty w stawach) + LegPhysics (siła nóg)
                                                                    ▼
  AssistanceController (OFF: nic) ──► RiderPhysics: 16 brył i stawy ◄── SkiPhysics ×2
                                                                          ▲
                                         SkiContactSolver ── SnowSurfacePhysics ── teren
```

## Co jest w grze

- **Wielkie Alpy:** jeden ciągły, otwarty świat o wymiarach 99 × 51 km (ok. 5000 km²), od doliny Chamonix po Saas. Kształt gór pochodzi z prawdziwych danych wysokościowych, a 40 szczytów stoi na swoich miejscach i ma prawdziwe wysokości: Mont Blanc (4806 m), Matterhorn (4478 m), Weisshorn, Dent Blanche, Grand Combin, Grandes Jorasses, Aiguille du Midi, Dom, Dufourspitze i inne. 24 regiony różnią się charakterem i trudnością. Żleby, seraki, progi skalne, muldy i nawiane skocznie dokłada gra. Po wszystkim da się jeździć: widoczna góra i góra pod nartami to ten sam teren.
- **Stromizna:** zbocza są celowo podciągnięte w pionie o 35%, więc jest stromiej niż w naturze. Wysokości na mapie i w HUD pozostają prawdziwe. Układ tras, wyciągów, parków i wiosek to projekt gry, a nie kopia prawdziwych ośrodków.
- **Alpy Berneńskie:** drugi otwarty region, dostępny w karierze, wyścigach i trybie FREERIDE. Eiger, Mönch, Jungfrau i lodowiec Aletsch z prawdziwych danych wysokościowych, 13 przygotowanych tras, 9 linii freeride i 3 snowparki.
- **Sekretne trasy (SECRETS):** 45 ukrytych linii freeride (31 w Wielkich Alpach, 14 w Berneńskich). Nie ma ich na mapie. W pobliżu dostajesz trop, a wejście zdradzają dym ogniska i kopczyk z kamieni. Na trasach są naturalne skocznie, progi, skalne bramy i pnie do slajdów, a na końcu skrzynia z nagrodą. Odkrycia zapisują się w kolekcji, mapa odróżnia miejsca odkryte od nieodkrytych, a 12 tras otwiera własne zawody.
- **Mapa startu (FREERIDE):** w Wielkich Alpach 211 jawnych punktów (wyciągi, trasy, snowparki, strefy freeride, żleby, szczyty, wioski) albo dowolne miejsce na mapie. Kamera zlatuje z widoku mapy prosto za narciarza. W trakcie jazdy mapę otwiera `M` lub ikona.
- **Teren poza trasami:** 44 trasy (213 km, najdłuższa z Mont Blanc ma 11 km) i 11 parków zajmuje ok. 10 km². Cała reszta to puch, lasy, 52 strefy freeride i 21 żlebów.
- **11 snowparków w Alpach:** od Kleinalp Funpark (nauka) przez Sonnenpark (trzy linie S, M, L), Glacier XXL, Biały Halfpipe, Rotkar Slopestyle i Leśny Park po parki pod Mont Blanc, w Verbier, Cervinii, Saas i Ayas. Razem 205 elementów.
- **Szkoła grabów (Grabs):** osobny ekran w menu, pauzie i pomocy. Pokazuje krok po kroku, jak złapać nartę, rysunek i sterowanie każdego z 8 trików (6 chwytów, Spread Eagle i Crossed Skis), punkty, łączenie grabów z obrotami i najczęstsze błędy. Początkującym gra podpowiada też w locie, kiedy łapać.
- **Szkoła butterów (Butters):** taki sam ekran dla pressów, manuali i butterów 180 i 360: rysunki ugiętych nart, sterowanie, punkty, combo, dobór nart i najczęstsze błędy.
- **Poczucie prędkości:** pole widzenia i rozmycie brzegów rosną płynnie z prędkością, kamera odjeżdża przy przyspieszaniu i kładzie się w skręt, wiatr w stereo zmienia barwę, za nartami ciągnie się kurz śnieżny, a mijane drzewa gubią śnieg. Nic z tego nie zmienia sterowania. Efekty wyłączysz w SETTINGS.
- **Kurort Kleinalp:** główny stok Gipfelpiste i dwie boczne trasy (Waldweg, Felsentor) na jednej górze, drewniana restauracja, chalety, parking, drogowskazy i działający wyciąg, którym wjeżdżasz z powrotem na szczyt.
- **6 innych tras:** od zielonej Słonecznej Doliny po czarną Orlą Grań.
- **TRICK PARK:** osobny teren z pięcioma strefami (małe hopy, boxy i raile, naturalne przeszkody, wielkie hopy, strefa freestyle), bez zegara.
- **Tryby:** Freeride, Race, Trick Challenge, Slalom, Trick Park i Career: Kleinalp (18 zawodów), Alpy Berneńskie (25 zawodów: wyścigi, freeride, slalomy, czasówki bez rywali, konkursy trików) i 12 sekretnych wyzwań. Razem 165 gwiazdek.
- **Triki i combo:** salta pojedyncze i podwójne, obroty od 180 do 1080, sześć chwytów, Spread Eagle, Crossed Skis i slidy, a na śniegu pressy, manuale, buttery 180 i 360 oraz wybicia z nich. Za press i butter płaci czas, obrót, płynność, ugięcie nart i przejście bez przerwy. W czasie pressu licznik combo stoi. Kolejne różne triki podnoszą mnożnik, upadek kasuje punkty z trwającej serii.
- **Postęp:** rangi ROOKIE, RIDER, PRO, ELITE, LEGEND, 19 wyzwań trikowych, wyzwania dnia, osiągnięcia, sklep i personalizacja.
- **Narty:** 30 modeli w pięciu kategoriach (All-mountain, Carving, Freestyle, Freeride, Powder). Każdy ma własny kształt, długość, taliowanie i wygięcie dziobu, grafikę na wierzchu i na spodzie oraz sześć cech, które zmieniają prawdziwe parametry fizyki: prędkość, skręt, skok, stabilność, zachowanie w puchu i miękkość.
- **Ubrania:** 20 kurtek, 19 par spodni, 16 kasków, 14 gogli, 9 par rękawic i 9 par butów. Części można dowolnie łączyć, zapisywać jako własne zestawy i losować. Jest też 11 gotowych kompletów z premią. Część wyposażenia daje małe premie, a część otwiera się dopiero po odkryciu sekretnych tras.
- **Śnieg:** wokół narciarza jest gęsta siatka, w której narty i ciało zostawiają prawdziwe rowki, wały i zagłębienia. Każdy rodzaj śniegu ma własną mikrostrukturę, połysk i iskry, a cienie w rowkach są niebieskie od światła nieba. Na niskiej jakości siatka jest wyłączona. Trasy mają sztruks po ratraku, a poza nimi leży gładki, głęboki puch.
- **Las i skały:** osiem rodzajów drzew (między innymi świerki, limby, modrzewie i kosodrzewina), coraz rzadszych ku górnej granicy lasu, oraz skalne iglice, wieże i płyty rozstawione według rzeźby terenu.
- **Świat:** pora dnia, 5 rodzajów pogody, mgła w dolinie, śnieg spod krawędzi. Noc oświetlają księżyc, niebo i lampy na stoku. Dźwięk jest syntezowany na żywo.

Zapis i ranking są w pamięci przeglądarki (localStorage), osobno na każdym urządzeniu. Zapis z pierwszej wersji gry przenosi się sam.

## Kamery

- **POV (kamera na głowie):** obiektyw siedzi nad goglami i jedzie z głową narciarza. Widać rękawice, rękawy, kijki, narty i własny cień. Głowa ma bezwładność: wyprzedza skręt, trzyma wzrok na śniegu przed nartami, a horyzont kładzie się tylko o kilka stopni. Ręce w tym widoku są uniesione wyżej niż w fizyce, żeby były w kadrze; na jazdę to nie wpływa.
- **Obiektyw:** szerokość obrazu 90–130° i lekkie wygięcie brzegów jak w kamerze sportowej. Rozmycie ruchu liczone jest dla każdego punktu obrazu z jego głębi, więc bliski śnieg smuży, a góry i narciarz zostają ostre. Po upadku i twardym lądowaniu w puchu na szkle na kilka sekund zostają krople.
- **Triki w POV:** domyślnie obraz obraca się razem z ciałem, a po lądowaniu głowa płynnie wraca wzrokiem na trasę. Opcja „Stały horyzont” tylko lekko przechyla obraz i jest lepsza dla osób wrażliwych na ruch.
- **Zza pleców:** cztery widoki (pościgowa, daleka, bliska, niska), do tego suwaki odległości i wysokości. W skręcie kamera wychodzi na zewnątrz łuku, w skoku cofa się i pokazuje miejsce lądowania.
- **Filmowa:** reżyser co kilka sekund tnie między ujęciem z boku, z przodu, z tyłu, z drona i z kamery stojącej przy trasie, a skok pokazuje z osobnego ujęcia. Pomija miejsca, z których narciarza zasłania las albo stok. Każde ujęcie można też wybrać na stałe.
- **Wiatr:** od około 55 km/h obok kamery przelatują smugi niesionego śniegu, tym dłuższe, im szybciej jedziesz.
- **Ustawienia:** SETTINGS → Kamera. Przy niskiej jakości grafiki nie ma wygięcia obiektywu, rozmycia ruchu i kropel; sam ruch kamery jest taki sam.

## Kod

| Plik | Zawartość |
|---|---|
| `src/main.js`, `src/assets.js` | start, pętla, wczytywanie modeli i tekstur |
| `src/game.js` | przebieg przejazdu, zasady trybów, wyciąg, nagrody |
| `src/camera.js` | kamery: POV na głowie, zza pleców i filmowa |
| `src/phys/rider.js` | stan narciarza i kolejność kroku symulacji |
| `src/phys/body.js`, `joints.js`, `grips.js` | bryły, stawy, mięśnie, ręce na narcie |
| `src/phys/controller.js`, `lower.js`, `upper.js`, `edge.js` | gałki, nogi, tułów, kąt krawędzi |
| `src/phys/balance.js`, `legs.js`, `pose.js` | równowaga, siła nóg, poza docelowa |
| `src/phys/ski.js`, `skigeo.js`, `contact.js`, `snowsurface.js` | narta, jej wymiary, kontakt ze śniegiem, własności śniegu |
| `src/phys/press.js` | pressy, manuale i buttery: przenoszenie ciężaru i obrót na ugiętych nartach |
| `src/phys/air.js`, `landing.js`, `assist.js`, `impact.js`, `fall.js` | lot, lądowanie, asysta, uderzenia w przeszkody, upadek i wstawanie |
| `src/phys/tune.js` | wszystkie parametry: sterowanie, gałki, lot |
| `src/debug.js` | podgląd fizyki |
| `src/player.js` | rozpoznawanie trików, ocena lądowania, upadki |
| `src/butter.js` | rozpoznawanie i punktacja pressów i butterów |
| `src/cloth.js` | tkanina ubrań, paski, włosy i pompon |
| `src/input.js` | dwie gałki, klawiatura, mysz, pad |
| `src/skier.js` | model narciarza nałożony na ciało z fizyki |
| `src/snow.js`, `src/snowmap.js` | wygląd śniegu, ślady w śniegu, rozmieszczenie rodzajów śniegu |
| `src/shadow.js` | ostry cień narciarza z bliska |
| `src/terrain.js`, `src/world.js` | trasy, teren, śnieg, góry, układ kurortu |
| `src/massif-data.js`, `src/relief.js` | Alpy: regiony, trasy, parki, wyciągi i rzeźba terenu w każdym punkcie |
| `src/massif-spots.js` | gotowe miejsca startu, tworzy je `tools/massif-bake.mjs` |
| `src/tiles.js`, `src/massif.js` | kafle terenu o różnej gęstości, doczytywanie lasu, skał i obiektów wokół narciarza |
| `src/oberland-data.js`, `src/track.js`, `src/tracks.js`, `src/track-maps.js` | Alpy Berneńskie, tory wyścigowe w otwartym terenie i kariera na nowej mapie |
| `src/secrets.js` | sekretne trasy: położenie, przeszkody, nagrody |
| `src/map.js` | mapa wyboru miejsca startu |
| `src/gear.js`, `src/art.js`, `src/gear3d.js` | narty i ubrania: lista i cechy, malowane grafiki, kształty 3D |
| `src/boughs.js`, `src/crags.js` | gałęzie drzew i formacje skalne |
| `src/props.js`, `src/flora.js` | wyciąg, budynki, skocznie, tablice, drzewa, skały |
| `src/sky.js`, `src/effects.js` | niebo, pogoda, cząsteczki, ślady, obróbka obrazu |
| `src/npc.js`, `src/demo.js` | narciarze, rywale, duch rekordu, przejazd w tle menu |
| `src/ui.js`, `style.css` | menu, sklep, HUD |
| `src/audio.js`, `src/save.js` | dźwięk, zapis |
| `src/data.js` | trasy, kariera, punktacja: tu zmienisz balans gry |
| `src/dev.js` | autopilot do testów i strojenia czasów (nie wchodzi do gry) |
| `test/` | testy fizyki, sterowania i ubrań oraz stanowisko pomiarowe `lab.mjs` |
| `tools/massif-bake.mjs`, `tools/massif-bake.py` | przeliczają mapę Alp, miejsca startu i dalekie zbocza po zmianie rzeźby |
| `tools/blender/` | skrypty, którymi powstały modele i tekstury |

Po zmianach w `src/` odśwież plik jednoplikowy: `npm install && npm run build`.

## Testy

`npm test` (Node 20.6 lub nowszy, bez instalowania czegokolwiek) prowadzi prawdziwego narciarza z gry po stokach testowych i trasach, bez grafiki. Trwa około trzech minut i sprawdza:

- **silnik (`physics.test.mjs`, testy A–P):** płasko, łagodny i stromy stok, skręty, carving, kontrolowany ześlizg, hamowanie, muldy, wybicie, backflip, frontflip, obrót, lądowanie na dwie narty i na jedną, odzyskiwanie równowagi, poziomy asysty. Każda jazda sprawdza przy okazji, czy stawy i wiązania trzymają, czy zmiana pędu zgadza się z sumą sił i czy mięśnie nie pchają z zewnątrz,
- **sterowanie:** strefa martwa, płynność gałki, czas reakcji nart i toru jazdy,
- **jazdę:** carving, slalom z asystą i bez, obrót w miejscu, pług, hockey stop, garby,
- **lot:** wybicie, obroty od 180 do 1080, backflip, frontflip, kombinacje, chwyty, ruch nóg, zachowanie momentu pędu,
- **lądowania:** ugięcie nóg, odbicie, poprawianie małych błędów, upadki po złym ustawieniu,
- **ciało klatka po klatce:** stawy, przenikanie rąk, nóg i tułowia, przeskoki, upadki na każdym śniegu, wstawanie na miejscu, bok skoczni, siatka,
- **uderzenia (`impact.test.mjs`):** kamienie, skały, drzewa i boki skoczni przy różnych prędkościach: upadek, brak odbicia, czysty przejazd obok i wstawanie przy przeszkodzie,
- **kamery (`camera.test.mjs`):** spokój obrazu na falach śniegu przy 90–130 km/h, brak opóźnienia na równym stoku, wzrok i przechył w skręcie, obrót widoku w trikach i powrót po lądowaniu, kadr zza pleców i w każdym ujęciu filmowym, działanie suwaków oraz to, że kamera nie zmienia fizyki,
- **śnieg:** przyczepność, opór i nierówności każdego rodzaju,
- **narty klatka po klatce:** połączenie z butem, wbijanie w śnieg, zderzenia, przeskoki, drgania,
- **pressy i buttery (`press.test.mjs`):** elastyczność każdej kategorii nart, powrót do kształtu, unoszenie drugiego końca nart, manual, butter 180 i 360 w obie strony, wybicie, combo, punkty oraz to, że zwykła jazda i skocznie działają jak dotąd,
- **Alpy (`massif.test.mjs`):** miejsca startu, wysokości prawdziwych szczytów, ciągłość terenu, udział terenu poza trasami, przejazdy trzema stromymi trasami (także z Mont Blanc), elementy wszystkich parków i halfpipe,
- **karierę i sekrety (`career.test.mjs`):** każde zawody prowadzą na istniejący tor, a każdą z 45 sekretnych tras automat zjeżdża od wejścia 300 metrów,
- **sprzęt (`gear.test.mjs`):** numery, grafiki i siatki wszystkich nart i ubrań, charakter kategorii, różnicę jazdy w puchu, komplety, zakupy i przeniesienie starego zapisu,
- **ubrania:** stabilność tkaniny, wiatr, reakcja na nogi i ręce, kontakt z ciałem.

Skrypty w `tools/blender/` (Python z modułem `bpy`) uruchamia się w ich folderze. Pliki źródłowe z Blender Studio, Poly Haven i ambientCG trzeba najpierw pobrać do `dl/`, nie ma ich w repozytorium. Cały model narciarza (ubrania z symulacji tkaniny, buty, kaski, gogle, rękawice i wiązania) odtwarza `skier.sh`; kształty sprzętu opisuje `hard.py`, a szwy i kieszenie `sew.py`. Same narty rysuje gra w `src/gear3d.js`.

## Źródła i licencje

- [Three.js](https://threejs.org): MIT, [Rapier](https://rapier.rs): Apache 2.0, czcionka Barlow Condensed: OFL. Licencje są w `vendor/` i `fonts/`.
- Baza sylwetki narciarza: Human Base Meshes, Blender Studio (CC0). Strój, sprzęt, szkielet i budynki powstały na potrzeby gry.
- Tekstury śniegu, skał i drewna oraz model świerka, z którego wypalono gałęzie: [Poly Haven](https://polyhaven.com) i [ambientCG](https://ambientcg.com) (CC0).
- Kształt gór w tle: dane wysokościowe [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen, AWS Open Data) dla okolic Zermatt. Zawierają między innymi dane EU-DEM, wyprodukowane z użyciem danych i informacji Copernicus finansowanych przez Unię Europejską, oraz SRTM i GMTED2010 dzięki uprzejmości U.S. Geological Survey.
