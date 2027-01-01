--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/data.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
local JS = require(script.Parent.JS)
local _arr = JS.arr
local function _T(x: any): boolean return x ~= nil and x ~= false and x ~= 0 and x ~= "" end
local function clamp(v: number, a: number, b: number): number return if v < a then a elseif v > b then b else v end
local function sat(v: number): number return if v < 0 then 0 elseif v > 1 then 1 else v end
local function lerp(a: number, b: number, t: number): number return a + (b - a) * t end
local function smooth(a: number, b: number, v: number): number local t = (v - a) / (b - a) t = if t < 0 then 0 elseif t > 1 then 1 else t return t * t * (3 - 2 * t) end
local function wrapPi(a: number): number a = math.fmod(a + math.pi, math.pi * 2) return (if a < 0 then a + math.pi * 2 else a) - math.pi end
local function _hypot(a: number, b: number): number return math.sqrt(a * a + b * b) end
local function _hypot3(a: number, b: number, c: number): number return math.sqrt(a * a + b * b + c * c) end
local function _round(x: number): number return math.floor(x + 0.5) end
local function _trunc(x: number): number return if x < 0 then math.ceil(x) else math.floor(x) end
local _m1 = require(script.Parent["tracks"])
local TRACKS, SECRET_TRACKS, OBERLAND_CAREER, SECRET_CAREER = _m1.TRACKS, _m1.SECRET_TRACKS, _m1.OBERLAND_CAREER, _m1.SECRET_CAREER
local ALP = {resort = true, len = 1280, width = 20, steep = 20.5, vary = 3, curves = _arr({[0] = _arr({[0] = 15, 560, length = 2}), _arr({[0] = 5, 230, length = 2}), length = 2}), valley = 0.55, open = 0, trees = 1.35, rocks = 0.9, hills = 0.75, drops = 0, seed = 23, hour = 10.6, weather = "alpine", unlock = {level = 1, stars = 0}, npc = 14, huts = 0, alps = _arr({[0] = 1076.68, 1003.81, 167.474, 2575, length = 4})}
local TRAILS
do
	local _2 = {}
	JS.assign(_2, ALP)
	_2.id = "alp1"
	_2.snow = _arr({[0] = 0.45, 0.3, 0.4, length = 3})
	_2.route = 0
	_2.name = "Gipfelpiste"
	_2.diff = "Czerwona"
	_2.color = "#d81f2a"
	_2.ramps = 6
	_2.parkRamps = 12
	_2.bigness = 0.45
	_2.desc = "Główny stok alpejskiego kurortu Kleinalp. Szeroka, równo wyratrakowana trasa spod szczytu prosto do drewnianej restauracji."
	_2.gold = {race = 62.5, slalom = 73, trick = 6500}
	local _5 = _2
	local _3 = {}
	JS.assign(_3, ALP)
	_3.id = "alp2"
	_3.snow = _arr({[0] = 0.6, 0.15, 0.45, length = 3})
	_3.route = 1
	_3.name = "Waldweg"
	_3.diff = "Niebieska"
	_3.color = "#1769d2"
	_3.ramps = 5
	_3.parkRamps = 10
	_3.bigness = 0.2
	_3.desc = "Węższa boczna trasa wijąca się między ośnieżonymi świerkami. Łagodne garby i małe hopy."
	_3.gold = {race = 66.5, slalom = 80, trick = 7000}
	local _6 = _3
	local _4 = {}
	JS.assign(_4, ALP)
	_4.id = "alp3"
	_4.snow = _arr({[0] = 0.45, 0.55, 0.65, length = 3})
	_4.route = 2
	_4.name = "Felsentor"
	_4.diff = "Czarna"
	_4.color = "#15181f"
	_4.ramps = 5
	_4.parkRamps = 10
	_4.bigness = 0.6
	_4.desc = "Boczna trasa przez skalną bramę. Progi terenowe, strome ścianki i głazy tuż przy krawędzi."
	_4.gold = {race = 66.5, slalom = 79.5, trick = 8500}
	TRAILS = _arr({[0] = _5, _6, _4, {id = "dolina", snow = _arr({[0] = 0.5, 0.12, 0.3, length = 3}), alps = _arr({[0] = 1446.4, 762.4, 233.8, 1908, length = 4}), name = "Słoneczna Dolina", diff = "Zielona", color = "#1f9d55", seed = 11, len = 1500, width = 21, steep = 17, vary = 3.5, curves = _arr({[0] = _arr({[0] = 20, 520, length = 2}), _arr({[0] = 7, 210, length = 2}), length = 2}), valley = 0.8, open = 0, trees = 0.8, rocks = 0.25, hills = 0.8, drops = 0, ramps = 5, parkRamps = 12, bigness = 0.25, huts = 3, hour = 10.5, weather = "clear", unlock = {level = 1, stars = 0}, npc = 12, desc = "Szeroki, łagodny stok ze wspaniałą panoramą. Idealny na pierwsze skręty.", gold = {race = 73, slalom = 101, trick = 9000}}, {id = "las", snow = _arr({[0] = 0.85, 0.15, 0.55, length = 3}), alps = _arr({[0] = 1460, 634.2, 243.4, 1856, length = 4}), name = "Leśny Zjazd", diff = "Niebieska", color = "#1769d2", seed = 47, len = 1750, width = 16, steep = 19.5, vary = 4.5, curves = _arr({[0] = _arr({[0] = 27, 430, length = 2}), _arr({[0] = 9, 190, length = 2}), length = 2}), valley = 0.95, open = 0, trees = 1.5, rocks = 0.3, hills = 1, drops = 1, ramps = 6, parkRamps = 12, bigness = 0.4, huts = 2, hour = 9, weather = "snow", unlock = {level = 3, stars = 3}, npc = 9, desc = "Kręta trasa w gęstym, zasypanym lesie. Drzewa stoją blisko, więc patrz daleko.", gold = {race = 85.5, slalom = 111.5, trick = 9000}}, {id = "park", snow = _arr({[0] = 0.35, 0.2, 0.35, length = 3}), alps = _arr({[0] = 1370.7, 840.4, 42.4, 1747, length = 4}), name = "Snowpark Arena", diff = "Niebieska", color = "#1769d2", seed = 83, len = 1450, width = 25, steep = 18.5, vary = 2.5, curves = _arr({[0] = _arr({[0] = 14, 600, length = 2}), length = 1}), valley = 0.7, open = 0, trees = 0.6, rocks = 0.15, hills = 0.7, drops = 0, ramps = 14, parkRamps = 20, bigness = 0.7, huts = 2, hour = 16.1, weather = "clear", unlock = {level = 5, stars = 7}, npc = 8, desc = "Skocznie, boxy i wielkie hopy w świetle zachodzącego słońca. Królestwo trików.", gold = {race = 71.5, slalom = 86.5, trick = 10000}}, {id = "lodowiec", snow = _arr({[0] = 0.8, 0.7, 0.5, length = 3}), alps = _arr({[0] = 1020.3, 1029.5, 171.6, 2704, length = 4}), fall = 950, name = "Lodowiec Tytan", diff = "Czerwona", color = "#d81f2a", seed = 129, len = 2100, width = 19, steep = 22, vary = 5.5, curves = _arr({[0] = _arr({[0] = 34, 560, length = 2}), _arr({[0] = 8, 230, length = 2}), length = 2}), valley = 1, open = 1, trees = 0.12, rocks = 1.5, hills = 1.5, drops = 3, ramps = 8, parkRamps = 13, bigness = 0.65, huts = 1, hour = 12.5, weather = "cloudy", unlock = {level = 8, stars = 12}, npc = 7, desc = "Ponad granicą lasu. Skały, wiatr i strome ścianki, a po prawej otwarta przepaść.", gold = {race = 100.5, slalom = 114, trick = 9500}}, {id = "noc", snow = _arr({[0] = 0.35, 0.8, 0.45, length = 3}), alps = _arr({[0] = 1292.4, 808.4, 215, 2827, length = 4}), name = "Nocna Zorza", diff = "Czerwona", color = "#d81f2a", seed = 211, len = 1900, width = 17, steep = 22.5, vary = 5, curves = _arr({[0] = _arr({[0] = 30, 470, length = 2}), _arr({[0] = 9, 205, length = 2}), length = 2}), valley = 0.9, open = -1, trees = 1, rocks = 0.4, hills = 1, drops = 2, ramps = 9, parkRamps = 14, bigness = 0.6, huts = 3, hour = 21.5, weather = "clear", unlock = {level = 11, stars = 18}, npc = 6, desc = "Szybki zjazd w blasku reflektorów pod zieloną zorzą polarną.", gold = {race = 99.5, slalom = 112, trick = 9000}}, {id = "orla", snow = _arr({[0] = 0.6, 0.75, 0.8, length = 3}), alps = _arr({[0] = 1460.4, 658.3, 319.9, 1997, length = 4}), fall = 1250, name = "Orla Grań", diff = "Czarna", color = "#15181f", seed = 307, len = 2400, width = 15, steep = 26, vary = 6.5, curves = _arr({[0] = _arr({[0] = 36, 510, length = 2}), _arr({[0] = 10, 200, length = 2}), length = 2}), valley = 1.1, open = 1, trees = 0.35, rocks = 1.9, hills = 1.7, drops = 6, ramps = 9, parkRamps = 14, bigness = 0.9, huts = 1, hour = 15.6, weather = "clear", unlock = {level = 14, stars = 25}, npc = 4, desc = "Najtrudniejsza trasa w kurorcie. Uskoki, wąskie gardła i prędkości ponad 130 km/h.", gold = {race = 122, slalom = 140, trick = 7000}}, length = 9})
end
local PARK = {id = "trickpark", snow = _arr({[0] = 0.4, 0, 0.25, length = 3}), name = "Trick Park", diff = "Trening", color = "#7cc7f2", seed = 61, len = 1420, width = 30, steep = 16.5, vary = 1, curves = _arr({[0] = _arr({[0] = 10, 700, length = 2}), length = 1}), valley = 0.6, open = 0, trees = 0.7, rocks = 0.35, hills = 0.35, drops = 0, ramps = 0, parkRamps = 0, bigness = 0, huts = 2, hour = 15.2, weather = "clear", unlock = {level = 1, stars = 0}, npc = 0, training = true, alps = _arr({[0] = 1292.4, 808.4, 349.6, 2827, length = 4}), desc = "Osobny teren do ćwiczenia trików. Bez presji czasu.", gold = {race = 60, slalom = 90, trick = 8000}}
local PARK_ZONES = _arr({[0] = {d = 55, name = "Małe hopy", text = "Niskie skocznie na pierwsze 180, 360 i chwyty."}, {d = 285, name = "Boxy i raile", text = "Szerokie boxy, wąskie poręcze i zjazd po pniu."}, {d = 520, name = "Naturalne przeszkody", text = "Muldy, garby, głazy i powalone świerki."}, {d = 760, name = "Wielkie hopy", text = "Cztery największe skocznie na podwójne salta i 1080."}, {d = 1130, name = "Strefa freestyle", text = "Hopy, raile i muldy obok siebie. Łącz triki bez końca."}, length = 5})
local MASSIF = {id = "massif", area = "massif", open = 0, resort = false, massif = true, name = "Wielkie Alpy", diff = "Freeride", color = "#35a7d6", seed = 4518, len = 1000000000, steep = 18, hour = 10.4, weather = "clear", npc = 12, unlock = {level = 1, stars = 0}, gold = {}, desc = "Prawdziwe Alpy od Mont Blanc po Monte Rosę: 24 regiony, 40 szczytów, lodowce, doliny, lasy i ściany. Sam wybierasz miejsce startu i linię zjazdu."}
local OBERLAND
do
	local _7 = {}
	JS.assign(_7, MASSIF)
	_7.id = "oberland"
	_7.area = "oberland"
	_7.name = "Alpy Berneńskie"
	_7.seed = 2117
	_7.hour = 10
	_7.desc = "Eiger, Mönch, Jungfrau i największy lodowiec Alp: 10 regionów, 13 tras, 3 snowparki i 9 linii freeride."
	OBERLAND = _7
end
local REGION_MAPS = _arr({[0] = MASSIF, OBERLAND, length = 2})
local BY_ID = JS.fromEntries((JS.concat(TRAILS, _arr({[0] = PARK, length = 1}), _arr({[0] = MASSIF, length = 1}), _arr({[0] = OBERLAND, length = 1}), TRACKS, SECRET_TRACKS)):map(function(t) return _arr({[0] = t.id, t, length = 2}) end))
local function trailById(id) return BY_ID[id] end
local WEATHERS = {clear = {name = "Słonecznie", cloud = 0.22, snow = 0, fog = 0.00011, wind = 0.25, sun = 1, amb = 1}, alpine = {name = "Lekki śnieg", cloud = 0.36, snow = 0.16, fog = 0.00013, wind = 0.22, sun = 0.92, amb = 1}, cloudy = {name = "Pochmurno", cloud = 0.68, snow = 0, fog = 0.00026, wind = 0.45, sun = 0.55, amb = 1.05}, snow = {name = "Opady śniegu", cloud = 0.86, snow = 0.45, fog = 0.0016, wind = 0.5, sun = 0.28, amb = 1.05}, fog = {name = "Mgła", cloud = 0.8, snow = 0.06, fog = 0.0075, wind = 0.12, sun = 0.22, amb = 1.05}, blizzard = {name = "Zamieć", cloud = 1, snow = 1, fog = 0.0088, wind = 1, sun = 0.1, amb = 0.95}}
local TIMES = {morning = {name = "Poranek", hour = 7.9}, noon = {name = "Południe", hour = 12}, sunset = {name = "Zachód", hour = 16.35}, night = {name = "Noc", hour = 22}}
local MODES = {freeride = {name = "FREERIDE", short = "Swobodna jazda bez ograniczeń", long = "Bez zegara i bez mety. Jedź gdzie chcesz, zbieraj kryształy i rób triki. Na dole wsiądź na krzesełko, a wyciąg zabierze Cię z powrotem na szczyt."}, race = {name = "RACE", short = "Wyścig na czas", long = "Pięciu rywali, trzy międzyczasy i duch Twojego najlepszego przejazdu. Liczy się każda setna."}, trick = {name = "TRICK CHALLENGE", short = "Punkty za triki", long = "Jeden przejazd, dwie minuty, dodatkowe skocznie. Łącz różne triki w kombinację: upadek kasuje jej punkty."}, slalom = {name = "SLALOM", short = "Przejazd przez bramki", long = "Przejedź między tyczkami każdej bramki. Ominięta bramka to 2 sekundy kary."}, park = {name = "TRICK PARK", short = "Trening bez presji czasu", long = "Osobny teren ze skoczniami, railami, boxami i naturalnymi przeszkodami. Ćwicz, cofaj się i próbuj do skutku."}}
local function medalOf(mode, trail, v, target)
	local g = (if target ~= nil then target else trail.gold[mode])
	if (mode == "trick") then
		do return (if (v >= g) then 3 else (if (v >= (g * 0.6)) then 2 else (if (v >= (g * 0.3)) then 1 else 0))) end
	end
	do return (if (v <= g) then 3 else (if (v <= (g * 1.12)) then 2 else (if (v <= (g * 1.32)) then 1 else 0))) end
end
local function medalTargets(mode, trail, target)
	local g = (if target ~= nil then target else trail.gold[mode])
	do return (if (mode == "trick") then (_arr({[0] = (g * 0.3), (g * 0.6), g, length = 3})):map(function(v) return (_round((v / 50)) * 50) end) else _arr({[0] = (g * 1.32), (g * 1.12), g, length = 3})) end
end
local MEDALS = _arr({[0] = "Bez medalu", "Brąz", "Srebro", "Złoto", length = 4})
local ASSIST = {off = 0, low = 0.34, medium = 0.67, high = 1}
local function ev(id, trail, mode, title, text, x)
	if x == nil then
		x = {}
	end
	local _8 = {}
	_8.id = id
	_8.trail = trail
	_8.mode = mode
	_8.title = title
	_8.text = text
	JS.assign(_8, x)
	return _8
end
local CAREER = _arr({[0] = {name = "Pierwsze szusy", events = _arr({[0] = ev("c1", "dolina", "race", "Dzień próbny", "Trener chce zobaczyć, jak radzisz sobie na łagodnym stoku.", {k = 1.12}), ev("c2", "dolina", "slalom", "Szkolne bramki", "Pierwszy slalom. Czysty przejazd jest ważniejszy niż prędkość.", {k = 1.1}), ev("c3", "dolina", "trick", "Pokaż, co umiesz", "Lokalny klub szuka talentów. Kilka obrotów wystarczy.", {k = 0.7}), length = 3})}, {name = "Próba lasu", events = _arr({[0] = ev("c4", "las", "race", "Bieg leśniczego", "Wąsko i kręto. Rywale znają tu każde drzewo.", {k = 1.06}), ev("c5", "las", "slalom", "Bramki w śnieżycy", "Pada coraz mocniej, a bramki znikają w bieli.", {k = 1.05, weather = "blizzard"}), ev("c6", "las", "trick", "Skoki nad ścieżką", "Znajdź hopy ukryte między świerkami.", {k = 0.85}), length = 3})}, {name = "Bohater parku", events = _arr({[0] = ev("c7", "park", "trick", "Golden Hour Jam", "Fotografowie czekają. Zrób im zdjęcie na okładkę.", {k = 0.9}), ev("c8", "park", "race", "Boardercross", "Wyścig przez środek snowparku, prosto przez hopy.", {k = 1.03}), ev("c9", "park", "trick", "Nocna sesja", "Reflektory włączone. Publiczność chce więcej.", {k = 1.1, hour = 20.5}), length = 3})}, {name = "Zimne serce", events = _arr({[0] = ev("c10", "lodowiec", "race", "Zjazd Tytana", "Długa, szybka trasa na granicy chmur.", {k = 1.02}), ev("c11", "lodowiec", "slalom", "Gigant we mgle", "Widać najwyżej dwie bramki do przodu.", {k = 1.03, weather = "fog"}), ev("c12", "lodowiec", "trick", "Skok nad szczeliną", "Lodowcowe hopy dają najwięcej czasu w powietrzu.", {k = 1}), length = 3})}, {name = "Pod zorzą", events = _arr({[0] = ev("c13", "noc", "slalom", "Nocny puchar", "Transmisja na żywo w całym kraju.", {k = 1}), ev("c14", "noc", "race", "Sprint w blasku lamp", "Sponsorzy patrzą, a faworyci są w formie.", {k = 1}), ev("c15", "noc", "trick", "Aurora Big Air", "Tylko najlepsi lądują tu tysiąc osiemdziesiąt.", {k = 1.05}), length = 3})}, {name = "Mistrz gór", events = _arr({[0] = ev("c16", "orla", "slalom", "Czarny slalom", "Stromizna nie wybacza spóźnionych skrętów.", {k = 1}), ev("c17", "orla", "trick", "Nad przepaścią", "Uskoki zamiast skoczni. Odważnie.", {k = 1}), ev("c18", "orla", "race", "Finał Peakline Cup", "Ostatni wyścig sezonu. Zwycięzca zostaje legendą kurortu.", {k = 0.98}), length = 3})}, length = 6})
local CAREER_MAPS = _arr({[0] = {id = "kleinalp", name = "Kleinalp", text = "Kurort, w którym wszystko się zaczęło"}, {id = "oberland", name = "Alpy Berneńskie", text = "Nowy region pod Eigerem: wyścigi, freeride, slalomy i czasówki"}, {id = "secret", name = "Sekretne", text = "Zawody na trasach, które trzeba najpierw odkryć"}, length = 3})
local _9 = JS.list(CAREER)
for _10 = 0, _9.length - 1 do
	local c = _9[_10]
	c.map = "kleinalp"
end
do
	local _13 = OBERLAND_CAREER:map(function(c)
		local _11 = {}
		JS.assign(_11, c)
		_11.map = "oberland"
		return _11
	end)
	local _12 = {}
	JS.assign(_12, SECRET_CAREER)
	_12.map = "secret"
	CAREER:push(JS.unpack(JS.concat(_13, _arr({[0] = _12, length = 1}))))
end
local CAREER_EVENTS = CAREER:flatMap(function(c, i)
		return c.events:map(function(e)
			local _14 = {}
			JS.assign(_14, e)
			_14.chapter = i
			return _14
		end)
	end)
local CHAPTER_STARS = _arr({[0] = 0, 3, 7, 12, 18, 25, length = 6})
local function eventTarget(e)
	local g = (trailById(e.trail).gold[e.mode] * e.k)
	do return (if (e.mode == "trick") then (_round((g / 100)) * 100) else g) end
end
local _m15 = require(script.Parent["gear"])
local SKIN_TONES = _arr({[0] = "#f3d0b5", "#e2b08c", "#c68a62", "#9a6241", "#6b4029", "#43281b", length = 6})
local HAIR = _arr({[0] = {id = "none", name = "Krótkie"}, {id = "pony", name = "Kucyk"}, {id = "long", name = "Długie"}, length = 3})
local HAIR_COLORS = _arr({[0] = "#2a1c14", "#6b4226", "#b9834a", "#e6c77f", "#b5452c", "#cfd4da", length = 6})
local BODY = _arr({[0] = {id = "slim", name = "Szczupła", k = 0.92}, {id = "norm", name = "Średnia", k = 1}, {id = "big", name = "Mocna", k = 1.1}, length = 3})
local function levelXp(l) return _round((300 * ((l - 1) ^ 1.55))) end
local function levelFromXp(xp)
	local l = 1
	while ((l < 50) and (xp >= levelXp((l + 1)))) do
		l += 1
	end
	do return l end
end
local ACHIEVEMENTS = _arr({[0] = {id = "a1", name = "Pierwszy zjazd", text = "Ukończ dowolną trasę", goal = 1, coins = 100, v = function(_self, s) return s.runs end}, {id = "a2", name = "Bywalec stoku", text = "Ukończ 25 tras", goal = 25, coins = 600, v = function(_self, s) return s.runs end}, {id = "a3", name = "Setka na liczniku", text = "Przekrocz 100 km/h", goal = 100, coins = 200, v = function(_self, s) return s.topSpeed end}, {id = "a4", name = "Bariera wiatru", text = "Przekrocz 140 km/h", goal = 140, coins = 800, v = function(_self, s) return s.topSpeed end}, {id = "a5", name = "W powietrzu", text = "Wyląduj 10 trików", goal = 10, coins = 200, v = function(_self, s) return s.tricks end}, {id = "a6", name = "Akrobata", text = "Wyląduj 100 trików", goal = 100, coins = 900, v = function(_self, s) return s.tricks end}, {id = "a7", name = "Głową w dół", text = "Wyląduj salto", goal = 1, coins = 200, v = function(_self, s) return s.flips end}, {id = "a8", name = "Pełne 720", text = "Wyląduj obrót 720° lub większy", goal = 720, coins = 500, v = function(_self, s) return s.maxSpin end}, {id = "a9", name = "Długi lot", text = "Spędź 3 s w powietrzu w jednym skoku", goal = 3, coins = 400, v = function(_self, s) return s.maxAir end}, {id = "a10", name = "Złoty wieczór", text = "Zdobądź pierwsze złoto", goal = 1, coins = 300, v = function(_self, s) return s.golds end}, {id = "a11", name = "Kolekcjoner medali", text = "Zdobądź 10 złotych medali", goal = 10, coins = 1500, v = function(_self, s) return s.golds end}, {id = "a12", name = "Czysty slalom", text = "Ukończ slalom bez ominiętej bramki", goal = 1, coins = 400, v = function(_self, s) return s.cleanSlaloms end}, {id = "a13", name = "Zwycięzca", text = "Wygraj 5 wyścigów z rywalami", goal = 5, coins = 700, v = function(_self, s) return s.wins end}, {id = "a14", name = "Łowca kryształów", text = "Zbierz 250 kryształów", goal = 250, coins = 600, v = function(_self, s) return s.crystals end}, {id = "a15", name = "Maraton", text = "Przejedź łącznie 42 km", goal = 42, coins = 800, v = function(_self, s) return s.km end}, {id = "a16", name = "Twardy zawodnik", text = "Zalicz 20 upadków", goal = 20, coins = 200, v = function(_self, s) return s.crashes end}, {id = "a17", name = "Garderoba", text = "Kup 8 przedmiotów w sklepie", goal = 8, coins = 700, v = function(_self, s, p) return (p.owned.length - 4) end}, {id = "a18", name = "Odkrywca", text = "Odblokuj wszystkie trasy", goal = 9, coins = 1500, v = function(_self, s, p) return p.trailCount end}, {id = "a19", name = "Seria marzeń", text = "Osiągnij mnożnik ×5", goal = 5, coins = 500, v = function(_self, s) return s.maxCombo end}, {id = "a21", name = "Tropiciel", text = "Odkryj pierwszą sekretną trasę", goal = 1, coins = 200, v = function(_self, s, p) return p.secretCount end}, {id = "a22", name = "Kartograf", text = "Odkryj 15 sekretnych tras", goal = 15, coins = 1500, v = function(_self, s, p) return p.secretCount end}, {id = "a23", name = "Strażnik tajemnic", text = "Przejedź od początku do końca 25 sekretnych tras", goal = 25, coins = 4000, v = function(_self, s, p) return p.secretDone end}, {id = "a24", name = "Mistrz Oberlandu", text = "Zdobądź 60 gwiazdek w Alpach Berneńskich", goal = 60, coins = 5000, v = function(_self, s, p) return p.oberland end}, {id = "a20", name = "Legenda", text = "Zdobądź 54 gwiazdki w karierze", goal = 54, coins = 6000, v = function(_self, s, p) return p.starCount end}, length = 24})
local DAILIES = _arr({[0] = {id = "d1", text = "Wyląduj {n} trików", stat = "tricks", n = _arr({[0] = 6, 10, 15, length = 3}), coins = 250}, {id = "d2", text = "Zbierz {n} kryształów", stat = "crystals", n = _arr({[0] = 20, 35, 50, length = 3}), coins = 220}, {id = "d3", text = "Ukończ {n} trasy", stat = "runs", n = _arr({[0] = 2, 3, 4, length = 3}), coins = 260}, {id = "d4", text = "Przejedź {n} km", stat = "km", n = _arr({[0] = 3, 5, 7, length = 3}), coins = 240}, {id = "d5", text = "Zdobądź {n} punktów za triki", stat = "points", n = _arr({[0] = 3000, 6000, 9000, length = 3}), coins = 320}, {id = "d6", text = "Zdobądź {n} medale", stat = "medals", n = _arr({[0] = 1, 2, 3, length = 3}), coins = 340}, {id = "d7", text = "Przejedź {n} bramek slalomu", stat = "gates", n = _arr({[0] = 20, 40, 60, length = 3}), coins = 280}, {id = "d8", text = "Wyląduj {n} salta", stat = "flips", n = _arr({[0] = 2, 3, 4, length = 3}), coins = 300}, {id = "d9", text = "Spędź {n} s w powietrzu", stat = "airTime", n = _arr({[0] = 15, 25, 40, length = 3}), coins = 260}, length = 9})
local GRABS = {mute = {name = "Mute Grab", how = "ręka i nogi w stronę drugiej narty", pts = 110}, indy = {name = "Indy Grab", how = "prawa ręka, nogi w środku", pts = 130}, safety = {name = "Safety Grab", how = "lewa ręka, nogi w środku", pts = 120}, japan = {name = "Japan Grab", how = "jak Mute, ale nogi po skosie do siebie", pts = 170}, nose = {name = "Nose Grab", how = "ręka, nogi od siebie", pts = 150}, tail = {name = "Tail Grab", how = "ręka, nogi do siebie", pts = 150}, cross = {name = "Crossed Skis", how = "obie ręce naraz, nogi w bok", pts = 140}, spread = {name = "Spread Eagle", how = "obie ręce naraz, nogi w środku", pts = 90}}
local GRAB_GUIDE = _arr({[0] = {id = "safety", hand = "l", at = _arr({[0] = 0, 0, length = 2}), st = _arr({[0] = 0, 0, length = 2}), tip = "Najłatwiejszy. Lewa ręka łapie środek lewej narty, a nogi zostają prosto."}, {id = "indy", hand = "p", at = _arr({[0] = 1, 0, length = 2}), st = _arr({[0] = 0, 0, length = 2}), tip = "To samo prawą ręką: środek prawej narty, nogi prosto."}, {id = "mute", hand = "p", at = _arr({[0] = 0, -0.35, length = 2}), st = _arr({[0] = -1, 0, length = 2}), tip = "Prawa ręka sięga na skos do lewej narty, tuż przed but. Lewą ręką wychyl nogi w prawo."}, {id = "japan", hand = "p", at = _arr({[0] = 0, 0.3, length = 2}), st = _arr({[0] = -1, -1, length = 2}), tip = "Jak Mute, ale nogi idą po skosie do siebie, a dłoń łapie za butem. Najtrudniejszy, więc potrzebuje dłuższego lotu."}, {id = "nose", hand = "p", at = _arr({[0] = 1, -0.85, length = 2}), st = _arr({[0] = 0, 1, length = 2}), tip = "Nogi od siebie podnoszą dzioby do dłoni. Działa każdą ręką."}, {id = "tail", hand = "p", at = _arr({[0] = 1, 0.85, length = 2}), st = _arr({[0] = 0, -1, length = 2}), tip = "Nogi do siebie uginają kolana, a dłoń sięga do piętki narty. Działa każdą ręką."}, {id = "spread", hand = "lp", st = _arr({[0] = 0, 0, length = 2}), tip = "Bez łapania narty: obie ręce naraz otwierają nogi szeroko na boki."}, {id = "cross", hand = "lp", st = _arr({[0] = 1, 0, length = 2}), tip = "Obie ręce naraz i nogi w bok: narty krzyżują się pod tobą."}, length = 8})
local SPIN_PTS = _arr({[0] = 0, 100, 300, 500, 780, 1120, 1550, 2050, 2700, 3400, 4200, length = 11})
local TRICK_BOOK = _arr({[0] = _arr({[0] = "Salta", _arr({[0] = _arr({[0] = "Backflip", "wybicie z tułowiem w tył", 500, length = 3}), _arr({[0] = "Double Backflip", "tułów w tył i skulenie do końca drugiego obrotu", 1700, length = 3}), _arr({[0] = "Frontflip", "wybicie z tułowiem w przód", 520, length = 3}), _arr({[0] = "Double Frontflip", "tułów w przód i skulenie do końca drugiego obrotu", 1760, length = 3}), length = 4}), length = 2}), _arr({[0] = "Obroty", _arr({[0] = _arr({[0] = "180", "krótki zamach tułowiem w bok", 100, length = 3}), _arr({[0] = "360", "zamach w bok przy wybiciu", 300, length = 3}), _arr({[0] = "540", "zamach i chwila skulenia", 500, length = 3}), _arr({[0] = "720", "mocny zamach z dużej skoczni", 780, length = 3}), _arr({[0] = "900", "dwa i pół obrotu", 1120, length = 3}), _arr({[0] = "1080", "trzy obroty", 1550, length = 3}), length = 6}), length = 2}), _arr({[0] = "Pressy i buttery", _arr({[0] = _arr({[0] = "Manual", "na śniegu tułów w tył: lekko uniesione dzioby", 140, length = 3}), _arr({[0] = "Nose Press", "przysiad i tułów w przód: piętki w górze", 240, length = 3}), _arr({[0] = "Tail Press", "przysiad i tułów w tył: dzioby w górze", 240, length = 3}), _arr({[0] = "Nose Butter 180", "Nose Press i tułów w bok", 610, length = 3}), _arr({[0] = "Tail Butter 180", "Tail Press i tułów w bok", 610, length = 3}), _arr({[0] = "Nose Butter 360", "trzymaj obrót do pełnego koła", 930, length = 3}), _arr({[0] = "Ollie, Nollie", "puść przysiad na ugiętych piętkach albo dziobach", 110, length = 3}), _arr({[0] = "Butter to 360", "wybicie z buttera i obrót w locie", 540, length = 3}), length = 8}), length = 2}), _arr({[0] = "Chwyty i figury", JS.values(GRABS):map(function(g) return _arr({[0] = g.name, g.how, g.pts, length = 3}) end), length = 2}), _arr({[0] = "Kombinacje", _arr({[0] = _arr({[0] = "Backflip 360", "zamach po skosie w tył", 1060, length = 3}), _arr({[0] = "Backflip 540", "po skosie, mocniej w bok", 1260, length = 3}), _arr({[0] = "Frontflip 360", "zamach po skosie w przód", 1080, length = 3}), _arr({[0] = "720 Tail Grab", "obrót, potem ręka i nogi do siebie", 930, length = 3}), _arr({[0] = "1080 Japan Grab", "trzy obroty i chwyt Japan", 1720, length = 3}), length = 5}), length = 2}), length = 5})
local MISSIONS = _arr({[0] = {id = "m1", name = "Pierwszy obrót", text = "Wyląduj 360", coins = 150, trick = function(_self, t) return (t.deg >= 360) end}, {id = "m2", name = "Do góry nogami", text = "Wyląduj Backflip", coins = 200, trick = function(_self, t) return (t.back >= 1) end}, {id = "m3", name = "Twarzą w dół", text = "Wyląduj Frontflip", coins = 250, trick = function(_self, t) return (t.front >= 1) end}, {id = "m4", name = "Po poręczy", text = "Przejedź rail, box albo pień do końca", coins = 200, trick = function(_self, t) return (t.slide > 0.55) end}, {id = "m5", name = "Mocny chwyt", text = "Wyląduj 360 z chwytem Tail Grab", coins = 300, trick = function(_self, t) return ((t.deg >= 360) and t.grabs:includes("tail")) end}, {id = "m6", name = "Na krzyż", text = "Wyląduj Crossed Skis", coins = 250, trick = function(_self, t) return t.grabs:includes("cross") end}, {id = "m7", name = "Reakcja łańcuchowa", text = "Połącz 4 triki w jednej kombinacji", coins = 350, combo = 4}, {id = "m8", name = "Orbita", text = "Wyląduj Backflip 360", coins = 400, trick = function(_self, t) return ((t.back >= 1) and (t.deg >= 360)) end}, {id = "m9", name = "Siedemset dwadzieścia", text = "Wyląduj 720", coins = 450, trick = function(_self, t) return (t.deg >= 720) end}, {id = "m10", name = "Kolekcjoner chwytów", text = "Dwa różne chwyty w jednym skoku", coins = 450, trick = function(_self, t) return (t.grabs.length >= 2) end}, {id = "m11", name = "Podwójnie", text = "Wyląduj Double Backflip lub Double Frontflip", coins = 700, trick = function(_self, t) return ((t.back >= 2) or (t.front >= 2)) end}, {id = "m12", name = "Długi łańcuch", text = "Połącz 8 trików w jednej kombinacji", coins = 900, combo = 8}, {id = "m13", name = "Dziesięć osiemdziesiąt", text = "Wyląduj 1080", coins = 1000, trick = function(_self, t) return (t.deg >= 1080) end}, {id = "m14", name = "Podpis mistrza", text = "Wyląduj 1080 Japan Grab", coins = 1800, trick = function(_self, t) return ((t.deg >= 1080) and t.grabs:includes("japan")) end}, {id = "m15", name = "Ciężar na dzioby", text = "Utrzymaj Nose Press przez sekundę", coins = 150, trick = function(_self, t)
		local _16 = (t.press == "press")
		local _17 = (if _16 then t.nose else _16)
		return (if _T(_17) then (t.held >= 1) else _17)
	end}, {id = "m16", name = "Dzioby w górę", text = "Jedź na piętkach (Manual albo Tail Press) przez 2 sekundy", coins = 200, trick = function(_self, t) return ((((t.press == "manual") or (t.press == "press")) and (not _T(t.nose))) and (t.held >= 2)) end}, {id = "m17", name = "Jak masło", text = "Wykonaj Butter 180", coins = 250, trick = function(_self, t) return ((t.press == "butter") and (t.turn >= 180)) end}, {id = "m18", name = "Pełne koło", text = "Wykonaj Butter 360", coins = 400, trick = function(_self, t) return ((t.press == "butter") and (t.turn >= 360)) end}, {id = "m19", name = "Z buttera w powietrze", text = "Wybij się z buttera i wyląduj obrót 180", coins = 500, trick = function(_self, t) return ((t.from == "butter") and (t.deg >= 180)) end}, length = 19})
local RANKS = _arr({[0] = _arr({[0] = "ROOKIE", 0, length = 2}), _arr({[0] = "RIDER", 1000, length = 2}), _arr({[0] = "PRO", 2600, length = 2}), _arr({[0] = "ELITE", 5000, length = 2}), _arr({[0] = "LEGEND", 8500, length = 2}), length = 5})
local RATING = _arr({[0] = {k = "bestScore", name = "Najlepszy wynik", f = function(_self, v) return (v / 15) end, max = 2200}, {k = "bestTrick", name = "Najlepszy trik", f = function(_self, v) return (v / 2) end, max = 1700}, {k = "bestCombo", name = "Najdłuższe combo", f = function(_self, v) return (v * 110) end, max = 1500}, {k = "topSpeed", name = "Najwyższa prędkość", f = function(_self, v) return (math.max(0, (v - 50)) * 11) end, max = 1100}, {k = "bestJump", name = "Największy skok", f = function(_self, v) return (v * 13) end, max = 1000}, {k = "stars", name = "Gwiazdki kariery", f = function(_self, v) return (v * 40) end, max = 2160}, {k = "missions", name = "Wyzwania trikowe", f = function(_self, v) return (v * 60) end, max = 1140}, length = 7})
local function rankOf(r)
	local i = 0
	while ((i < (RANKS.length - 1)) and (r >= RANKS[(i + 1)][1])) do
		i += 1
	end
	local _19 = i
	local _20 = RANKS[i][0]
	local _18 = RANKS[(i + 1)]
	do return {i = _19, name = _20, next = (if _T(_18) then _18 else nil), k = (if _T(RANKS[(i + 1)]) then ((r - RANKS[i][1]) / (RANKS[(i + 1)][1] - RANKS[i][1])) else 1)} end
end
local GEAR_COLORS = _arr({[0] = "#e9edf2", "#15181f", "#8fd3ff", "#1769d2", "#e4002b", "#ff7a1a", "#f4b400", "#2f8f5b", "#7a4fd0", "#ff5fa2", length = 10})
return {TRACKS = TRACKS, SECRET_TRACKS = SECRET_TRACKS, TRAILS = TRAILS, PARK = PARK, PARK_ZONES = PARK_ZONES, MASSIF = MASSIF, OBERLAND = OBERLAND, REGION_MAPS = REGION_MAPS, trailById = trailById, WEATHERS = WEATHERS, TIMES = TIMES, MODES = MODES, medalOf = medalOf, medalTargets = medalTargets, MEDALS = MEDALS, ASSIST = ASSIST, CAREER = CAREER, CAREER_MAPS = CAREER_MAPS, CAREER_EVENTS = CAREER_EVENTS, CHAPTER_STARS = CHAPTER_STARS, eventTarget = eventTarget, SHOP = _m15.SHOP, SLOTS = _m15.SLOTS, SKI_CATS = _m15.SKI_CATS, SKI_STATS = _m15.SKI_STATS, skiFlex = _m15.skiFlex, PERKS = _m15.PERKS, SETS = _m15.SETS, START_GEAR = _m15.START_GEAR, itemById = _m15.itemById, perksOf = _m15.perksOf, wornSet = _m15.wornSet, setPrice = _m15.setPrice, SKIN_TONES = SKIN_TONES, HAIR = HAIR, HAIR_COLORS = HAIR_COLORS, BODY = BODY, levelXp = levelXp, levelFromXp = levelFromXp, ACHIEVEMENTS = ACHIEVEMENTS, DAILIES = DAILIES, GRABS = GRABS, GRAB_GUIDE = GRAB_GUIDE, SPIN_PTS = SPIN_PTS, TRICK_BOOK = TRICK_BOOK, MISSIONS = MISSIONS, RANKS = RANKS, RATING = RATING, rankOf = rankOf, GEAR_COLORS = GEAR_COLORS}
