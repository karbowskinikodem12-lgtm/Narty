--!native
--!optimize 2
-- Zasady otwartej mapy Mont Blanc: wczytanie masywu, zrzut w wybrane miejsce, odkrycia, sekretne trasy i wyciągi (to, co w src/game.js robią moveTo, roam, discover, secrets i swoop).
local RS = game:GetService("ReplicatedStorage") local P = RS:WaitForChild("Peakline") local Phys, View = P.phys, P.view
local Data, JS, util = require(Phys.data) :: any, require(Phys.JS) :: any, require(Phys.util) :: any local profile = (require(Phys.save) :: any).profile local Blanc = require(Phys.blanc) :: any local Player = (require(Phys.player) :: any).Player
local Live, Massif, Fx = require(View.Live) :: any, require(View.Massif) :: any, require(View.Fx) :: any
local Open = { id = "massif" } local function hyp(a: number, b: number): number return math.sqrt(a * a + b * b) end local function nop() end
-- opis mapy w menu: w tej wersji świat to wycinek Alp wokół Mont Blanc
local T = Data.MASSIF T.name = "Mont Blanc" T.npc = 8 T.weather = "clear" T.desc = "Otwarte góry od Chamonix po Courmayeur. Sam wybierasz miejsce zrzutu i linię zjazdu."
--- Miejsce startu o danym rodzaju i nazwie.
function Open.spot(kind: string, id: string): any for _, s in Blanc.SPOTS do if s.kind == kind and s.id == id then return s end end return nil end
Open.first = Open.spot("peak", "Aiguille du Midi") or Blanc.SPOTS[1]
--- Sama rzeźba gór: tyle potrzebuje mapa.
function Open.relief(say: any?): any local f = say or nop if Massif.ready() then return Massif.ready().R end f(0.05, "Pobieranie gór") local D = Live.fetch("blanc") f(0.35, "Rzeźba Alp") task.wait() local b = Massif.base(D, Live.load("blanc_v")) f(0.8, "Rysowanie mapy") return b.R end
--- Stawia świat masywu w miejsce bieżącej trasy. Okolicę startu buduje dopiero `arrive`.
function Open.load(g: any, progress: any?)
	local say = progress or nop g.loadingTrail = true g.crowd:clear() if g.world then g.world:dispose() end Live.release() Open.relief(function(k, t) say(k * 0.25, t) end) say(0.25, "Modele") task.wait() if not Massif.ready().models then Massif.models(Live.load("blanc_m"), Live.surf) end
	local W = Massif.new(Open.assets, Live.surf, T, workspace, g.quality) Fx.look = W.look g.world = W g.crowd.world = W g.trail = T g.modeSet = "freeride" g.env.thin = 1 g.env.open = true if g.player then g.player.world = W else g.player = Player.new(W, g.skier, g:callbacks()) end for i = 0, 1 do g.tracks[i]:clear() end g.loadingTrail = false g.camYaw = 0
end
--- Przygotowuje okolicę punktu i stawia tam narciarza.
local function arrive(g: any, s: any, progress: any?) local q = g.env.q g.world.quality = g.quality g.world:moveTo(s, progress) g:fogLevel() g.player:spawn(0, 0) for i = 0, 1 do g.tracks[i]:clear() end g.env.q = q end
--- Początek jazdy na otwartej mapie.
function Open.start(g: any, cfg: any, progress: any?) local say = progress or nop if g.trail ~= T then Open.load(g, function(k, t) say(k * 0.4, t) end) end local s = cfg.spot or Open.first cfg.spot = s arrive(g, s, function(k, t) say(0.4 + k * 0.6, t) end) end
--- Przenosi trwający przejazd w inne miejsce masywu: wynik i odkrycia zostają.
function Open.jump(g: any, s: any, progress: any?)
	local Q, r = g.player, g.run g.state = "loading" Q:bank() g:leaveLift() arrive(g, s, progress) if g.run ~= r then return end g.cfg.spot = s if g.field then g.field:clear() end g.crowd:clear() g.crowd:addLeisure(g.trail.npc, 60) r.lifting = false r.seenD = r.dist r.sec = nil g.input:clear() g.input.enabled = true g.orb.y = 0 g.orb.p = 0 g.camYaw = Q.yaw g.camSnap = true g.count = 0.3 g.state = "countdown" g.drop = { t = 0 }
end

function Open.setup(Game: any)
	local again = Game.restart
	function Game.restart(g: any)
		if not (g.world and g.world.open) then return again(g) end local ok = false for _, k in { "ride", "countdown", "paused", "results", "finish" } do ok = ok or g.state == k end if not g.run or not ok then return end
		g.ui:hideOverlays() g.state = "loading" local s = g.cfg.spot or g.world.home g.ui:fade(function() arrive(g, s) if g.state == "loading" then g:begin() end end)
	end
	--- Górna stacja: kurs w dół stoku.
	function Game.topOpen(g: any, r: any, Q: any)
		local l = g.world.lift.l or {} local s = Open.spot("lift", l.id or "") r.laps += 1 profile.d.stats.runs += 1 if not s then r.lifting = false return end
		arrive(g, s) if g.run ~= r then return end Q:place(s.x, s.z, s.yaw, 3) g.camSnap = true g.input:clear() r.lifting = false g.ui:toast("Szczyt", `{string.gsub(s.name, "Wyciąg ", "")}, {s.alt} m`)
	end
	--- Granica masywu i punkt powrotu na wypadek awarii symulacji.
	function Game.roam(g: any, dt: number)
		local r, Q, W = g.run, g.player, g.world local R, x, z = W.relief, Q.pos.x, Q.pos.z
		if not R:inside(x, z) and not r.lifting then r.lifting = true Q:bank() g.ui:pop("Koniec masywu", "Powrót na ostatni punkt", "bad") g.ui:fade(function() if g.run ~= r then return end Q:spawn(0, 0) g.camSnap = true r.lifting = false end) return end
		g:discover(dt, r, Q, W) r.homeT = (r.homeT or 0) + dt if r.homeT > 4 and not JS.T(Q.air) and not JS.T(Q.crashed) and Q.g.ny > 0.85 and R:inside(x, z, 60) then r.homeT = 0 W.home = { x = x, z = z, yaw = Q.yaw } end
	end
	--- Odkrycia: miejsce zalicza się, gdy gracz naprawdę tam dojedzie.
	function Game.discover(g: any, dt: number, r: any, Q: any, W: any)
		r.seeT = (r.seeT or 0) - dt if r.seeT > 0 then return end r.seeT = 0.3 if r.dist - (r.seenD or 0) < 60 or JS.T(Q.crashed) then return end local R, x, z = W.relief, Q.pos.x, Q.pos.z local q = R:near(x, z) local c = if JS.T(q.ch) and q.ce < 1 then q.ch else nil local w = if c and c.kind == "chute" then c elseif JS.T(q.way) and q.t < 0 and q.way.kind == "park" then q.way else nil local cs = q.cs
		g:secrets(r, x, z, R, if c and c.kind == "secret" then c else nil, cs) local L = {} if w then L[1] = { w.kind, w.id, w.name, if w.kind == "park" then "Snowpark" else "Ukryty żleb", if w.kind == "park" then 60 else 150 } end for i = 0, R.peaks.length - 1 do local k = R.peaks[i] if hyp(k.x - x, k.z - z) < 28 then L[#L + 1] = { "peak", k.name, k.name, "Szczyt", 120 } break end end local Z = R:zoneAt(x, z) if JS.T(Z) then L[#L + 1] = { "zone", Z.id, Z.name, "Strefa freeride", 80 } end
		for _, e in L do if g:find(`{e[1]}:{e[2]}`, e[5]) then g.ui:toast(`Odkryto: {e[3]}`, `{e[4]}, +{e[5]} monet`) end end
	end
	--- Sekretne trasy: najpierw trop w okolicy, potem odkrycie po wjechaniu na trasę, a na końcu skrzynia za cały przejazd.
	function Game.secrets(g: any, r: any, x: number, z: number, R: any, w: any, s: number)
		local D = profile.d for i = 0, R.ways.length - 1 do local k = R.ways[i] if k.kind ~= "secret" or hyp(k.X[1] - x, k.Z[1] - z) > 900 or D.found:includes("secret:" .. k.id) or D.clues:includes(k.id) then continue end D.clues:push(k.id) profile:save() g.audio:beep(false) g.ui:toast("Masz trop", "W pobliżu jest ukryta trasa. Szukaj dymu ogniska") end
		local c = r.sec if not w then if c then c.out = (c.out or 0) + 1 if c.out > 14 then r.sec = nil end end return end if not c or c.w ~= w then r.sec = { w = w, a = s, t = r.t } return end c.out = 0
		local S = w.def if s - c.a > 45 and g:find("secret:" .. S.id, S.coins, S.coins) then g.ui:found(S) end if c.a > 110 or c.done or s < w.len - 24 then return end c.done = true local t, old = r.t - c.t, D.secrets[S.id] local first = old == nil D.secrets[S.id] = { t = if first then t else math.min(t, old.t), n = (if old then old.n or 0 else 0) + 1 }
		local q = g.world:openChest(w) for _ = 1, 30 do g.spray:emit(q.x, q.y + 0.8, q.z, math.random() * 4 - 2, 3 + math.random() * 3, math.random() * 4 - 2, 0.35, 0.9, 0.8) end
		local prize = if first then S.coins else 40 D.coins += prize r.score += 250 g:seen(profile:checkAchievements(), profile:addXp(if first then S.coins * 0.8 else 30)) profile:save() g.audio:fanfare(if first then 3 else 2) g.ui:toast(if first then `Skrzynia: {S.name}` else S.name, `{util.fmtTime(t)}{if not first and t < old.t then ", nowy rekord" else ""}, +{prize} monet`)
	end
	--- Zrzut: kamera spada z nieba za plecy narciarza.
	function Game.swoop(g: any, dt: number, _c: any) local q = g.drop if not q then return end q.t += dt / 2.5 if q.t >= 1 or g.state == "menu" or g.state == "results" then g.drop = nil end end
end
--- Ujęcie kamery podczas zrzutu. `cf`, `fov`: to, co pokazałaby zwykła kamera.
function Open.dive(g: any, cf: CFrame, fov: number, K: number): (CFrame, number)
	local k = util.smooth(0, 1, g.drop.t) local h, m = 950 * math.exp(-k * 7) * (1 - k), util.smooth(0.12, 0.95, k) local c, p = cf.Position, g.player.pos local at = Vector3.new(p.x * K + (c.X - p.x * K) * m, math.max(c.Y, p.y * K) + (h + (1 - m) * 6) * K, p.z * K + (c.Z - p.z * K) * m)
	return CFrame.fromMatrix(at, Vector3.new(-1, 0, 0), Vector3.new(0, 0, 1), Vector3.new(0, 1, 0)):Lerp(cf - c + at, m), 60 + (fov - 60) * m
end
return Open
