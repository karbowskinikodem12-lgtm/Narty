--!native
--!optimize 2
-- Łączy przetłumaczoną grę (phys/game) z Robloxem: trasa, postać, kamera, niebo i cząsteczki. Zasady jazdy są wyłącznie w tłumaczonych plikach.
local RS = game:GetService("ReplicatedStorage") local P = RS:WaitForChild("Peakline") local Phys, View = P.phys, P.view
local THREE, JS = require(Phys.THREE), require(Phys.JS) local Skier = require(Phys.skier).Skier local Effects = require(Phys.effects) local Cam = require(Phys.camera) local Data = require(Phys.data) local Player = require(Phys.player).Player local Crowd = require(Phys.npc).Crowd local Demo = require(Phys.demo).Demo local profile = require(Phys.save).profile local Terrain = require(Phys.terrain)
local Game = require(Phys.game).Game local Pack, Mesh, Rig, Fx, Env, Stage = require(View.Data), require(View.Mesh), require(View.Rig), require(View.Fx), require(View.Env), require(View.Stage) local Rays = require(View.Rays) local Live = require(View.Live) local Cut, Look = require(View.Cut), require(View.Look) local Open, Atlas = require(script.Parent.Open) :: any, require(script.Parent.Atlas) :: any
local K = Mesh.K local V3, CF = Vector3.new, CFrame.new local arr = JS.arr
local Play = { home = nil :: any, assets = nil :: any, rigs = {} :: { any }, ids = {} :: { string }, shafts = nil :: any }
--- Jedyna kamera w tej wersji: pościgowa, dalej i niżej niż w grze internetowej. Liczby to odległość i wysokość w metrach.
Play.CHASE = { 8.6, 1.35 }
Cam.TPP.chase[1] = Play.CHASE[1] Cam.TPP.chase[2] = Play.CHASE[2]

-------------------------------------------------------------------- POSTAĆ
local nth = 0
function Skier.dress(s: any, cfg: any)
	if not s.rb then s.mesh = {} s.rb = Rig.new() s.rb.home = Play.home s.rb.model.Parent = Play.home Play.rigs[#Play.rigs + 1] = s end
	if s.ghost then s.rb:extra(0, true) s.rb.plain = true elseif s.lod == 1 then nth += 1 s.rb:extra(nth) s.rb.plain = true else s.rb:dress(cfg) end
end
function Skier.flex(s: any, c: any, w: any)
	local r = s.rb for e = 0, 1 do local F, R, q = r.flexF[e + 1], r.flexR[e + 1], c and c[e] for i = 1, 3 do F[i] = if q then q[i - 1] else 0 end for i = 1, 2 do R[i] = if q then q[i + 2] else 0 end end for i = 1, 4 do r.tw[i] = if w then w[i - 1] else 0 end
end
local function none() end Skier.drape = none Skier.setLight = none Skier.reachOut = none Skier.cords = none
function Skier.dispose(s: any) local i = table.find(Play.rigs, s) if i then table.remove(Play.rigs, i) end s.rb:destroy() s.root:removeFromParent() end
Effects.make = function(...) return (Fx.Track :: any).new(...) end

-------------------------------------------------------------------- CZĘŚCI GRY NAPISANE DLA ROBLOXA
for _, n in { "press", "dents", "shadeWorld", "shadeSkier", "lights", "perf", "swoop", "roam", "discover", "secrets", "topOpen", "cycleCamera", "cameraVariant" } do (Game :: any)[n] = none end Open.setup(Game)
local function camera(): any
	local c = THREE.Object3D.new() c.fov = 60 c.near = 0.35 c.aspect = 16 / 9 c.view = { enabled = false, x = 0, y = 0 } local up = c.updateMatrixWorld
	c.setViewOffset = function(s, w, h, x, y) local v = s.view v.enabled = true v.x = x / w v.y = y / h end c.clearViewOffset = function(s) s.view.enabled = false s.view.x = 0 s.view.y = 0 end c.updateProjectionMatrix = none c.updateMatrixWorld = function(s) up(s) end return c
end
--- Obraz: ustawia kamerę Robloxa i rysuje wszystkie postacie.
local function view(g: any): any
	local v: any = { w = 1280, h = 720, px = 1, blur = 0, streak = 0, gust = 0, wet = 0, hurt = 0, punch = 0, cut = false, lens = 0, pov = 0, shut = 0, exposure = 1.1 } local L = game:GetService("Lighting") local cc = Instance.new("ColorCorrectionEffect") cc.Name = "hit" cc.Parent = L
	function v.size() local s = workspace.CurrentCamera.ViewportSize v.w = math.max(1, s.X) v.h = math.max(1, s.Y) v.px = v.h / 720 g.camera.aspect = v.w / v.h end
	function v.render(s, dt)
		if Atlas.on then return Atlas.render(g, dt or 0) end
		local c, C = g.camera, workspace.CurrentCamera :: any local p, q, o = c.position, c.quaternion, c.view local fov = math.clamp(c.fov, 10, 110) local cf = CF(p.x * K, p.y * K, p.z * K, q.x, q.y, q.z, q.w)
		if o.x ~= 0 or o.y ~= 0 then local t = math.tan(math.rad(fov) / 2) cf *= CFrame.lookAt(Vector3.zero, V3(2 * o.x * t * s.w / s.h, -2 * o.y * t, -1)) end -- przesunięcie kadru w menu: postać stoi obok tekstu
		if g.drop then cf, fov = Open.dive(g, cf, fov, K) end
		if C.CameraType ~= Enum.CameraType.Scriptable then C.CameraType = Enum.CameraType.Scriptable end C.CFrame = cf C.Focus = CF(g.player.pos.x * K, g.player.pos.y * K, g.player.pos.z * K) C.FieldOfView = fov
		local w = g.env.w.wind Rig.dt = math.clamp(dt or 0, 0, 0.1) Rig.wind = V3(w * 5, 0, w * 2) Fx.rich = g.quality == "ultra" for _, sk in Play.rigs do sk.rb:draw(sk) end if Fx.cut then Fx.cut:update(g) end local h = math.clamp(s.hurt, 0, 1) cc.Enabled = h > 0.01 cc.TintColor = Color3.new(1, 1 - h * 0.35, 1 - h * 0.35) cc.Contrast = h * 0.3
		local W = g.world W.wind = g.env.w.wind W:night(g.env.night, g.player.pos) Play.shafts:update(dt or 0, g.env, W, C, g.quality)
	end
	return v
end
--- Nazwy tras, których dane są w tym miejscu. Tylko je pokazuje menu.
function Play.trails(): { string }
	local o = {} local have = Live.ids() for _, t in { Data.TRAILS, Data.PARK } do for i = 0, (t.length or 0) - 1 do local id = t[i].id if have[id] and not table.find(o, id) then o[#o + 1] = id end end end if have.trickpark and not table.find(o, "trickpark") then o[#o + 1] = "trickpark" end if have.blanc then o[#o + 1] = Open.id end return o
end
function Game.loadTrail(g: any, id: string, progress: any?)
	if id == Open.id then return Open.load(g, progress) end g.env.open = nil
	local t = Data.trailById(id) local say = progress or none g.loadingTrail = true g.crowd:clear() if g.world then g.world:dispose() end say(0.08, "Rzeźba stoku") task.wait()
	local D = Live.fetch(id) say(0.2, "Budynki i skocznie") task.wait() Live.trail(id, D) say(0.7, "Las") task.wait() local W = Stage.new(Play.assets, D, t, workspace, g.quality) W.fresh = true Fx.look = Look.of(W) g.world = W g.crowd.world = W g.trail = t g.env.thin = 1 task.wait()
	g:fogLevel() W:setMode("freeride") g.modeSet = "freeride" if g.player then g.player.world = W else g.player = Player.new(W, g.skier, g:callbacks()) end g.player:spawn(0, 0) for i = 0, 1 do g.tracks[i]:clear() end W:trees(g.player.pos, true) say(0.95, "Śnieg") task.wait() g.loadingTrail = false g.camYaw = 0
end
function Game.start(g: any, cfg: any, progress: any?)
	g.state = "loading" g.input.enabled = false g.audio:playSong(nil) local t = Data.trailById(cfg.trail) if t.massif then Open.start(g, cfg, progress) elseif g.trail ~= t then g:loadTrail(cfg.trail, progress) end
	g.cfg = cfg if g.modeSet ~= cfg.mode then g.world:setMode(cfg.mode) g.modeSet = cfg.mode end local free = cfg.mode == "freeride" or cfg.mode == "park"
	g.env:set(if cfg.hour ~= nil then cfg.hour else t.hour, cfg.weather or t.weather) g.env.speed = if free then 1 / 38 else 1 / 240 g.env.dynamic = cfg.mode == "freeride" and cfg.dynamic == true g.env.nextChange = 50 g:redress() g:begin()
end
--- Składa całą grę. `input`, `audio`, `ui`: moduły klienta.
function Play.new(input: any, audio: any, ui: any): any
	Open.assets = Play.assets local home = Instance.new("Folder") home.Name = "PeaklineLive" home.Parent = workspace Play.home = home Fx.home = home Play.shafts = Rays.new(home) Rig.setup(Play.assets:WaitForChild("gear")) local S = profile.d.settings S.camera = "chase" S.camTp = "chase"
	local g = Game.new() :: any g.input = input g.audio = audio g.ui = ui g.quality = S.quality g.scene = THREE.Object3D.new() g.camera = camera() local V = THREE.Vector3.new
	g.state = "boot" g.time = 0 g.feel = { a = 0, l = 0, sp = 0, yaw = 0 } g.passed = { m = setmetatable({}, { __mode = "k" }), get = function(s, k) return s.m[k] or 0 end, set = function(s, k, v) s.m[k] = v end } g.drop = nil g.camYaw = 0 g.camPos = V() g.camLook = V() g.shake = 0 g.menuView = "main" g.spin = 0 g.fps = 60 g.slow = 0 g.fast = 0 g.ts = 1 g.vo = { x = 0, y = 0 } g.orb = { y = 0, p = 0, t = 0 } g.punch = 0 g.rig = Cam.CameraRig.new(g)
	Fx.surf = Live.surf Fx.cut = Cut.new(Live.surf, home) g.view = view(g) g.view.size() g.prt = arr({ length = 2 }) g.prb = arr({ length = 0 }) local low, mid = g.quality == "low", g.quality == "medium"
	local W = {} for k, w in Data.WEATHERS do W[k] = w end g.env = Env.new(W, Terrain.shared, g.quality) g.spray = Fx.Spray.new(if low then 700 elseif mid then 1500 else 3000) g.snow = Fx.Snow.new() g.gust = Fx.Gust.new() g.tracks = arr({ [0] = Fx.Track.new(g.scene, 900), Fx.Track.new(g.scene, 900), length = 2 })
	g.crowd = Crowd.new(g.scene, nil) g.skier = Skier.new(g:outfit(), { cloth = true }) g.scene:add(g.skier.root) g.demo = Demo.new(g) g:applyInput() return g
end
return Play
