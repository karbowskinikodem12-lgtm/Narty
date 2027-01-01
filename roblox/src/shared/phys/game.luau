--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/game.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
local function later(f, ms) task.delay(ms / 1000, f) end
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
local THREE = require(script.Parent.THREE)
local _m2 = require(script.Parent["player"])
local Player = _m2.Player
local _m3 = require(script.Parent["skier"])
local Skier, BONE = _m3.Skier, _m3.BONE
local _m4 = require(script.Parent["demo"])
local Demo = _m4.Demo
local _m5 = require(script.Parent["npc"])
local Crowd = _m5.Crowd
local _m6 = require(script.Parent["props"])
local NET = _m6.NET
local _m7 = require(script.Parent["effects"])
local Spray, Snowfall, Gust, Track, View = _m7.Spray, _m7.Snowfall, _m7.Gust, _m7.Track, _m7.View
local _m8 = require(script.Parent["data"])
local ASSIST, trailById, eventTarget, medalOf, medalTargets, WEATHERS, MISSIONS, MODES, PARK_ZONES = _m8.ASSIST, _m8.trailById, _m8.eventTarget, _m8.medalOf, _m8.medalTargets, _m8.WEATHERS, _m8.MISSIONS, _m8.MODES, _m8.PARK_ZONES
local _m9 = require(script.Parent["camera"])
local CameraRig, viewOf = _m9.CameraRig, _m9.viewOf
local _m10 = require(script.Parent["save"])
local profile = _m10.profile
local _m11 = require(script.Parent["skigeo"])
local ZS = _m11.ZS
local _m12 = require(script.Parent["util"])
local damp, fmtTime, fmtInt = _m12.damp, _m12.fmtTime, _m12.fmtInt
local _w = THREE.Color.new()
local function V() return THREE.Vector3.new() end
local _a = V()
local _b = V()
local _c = V()
local _t = V()
local _t0 = V()
local _t1 = V()
local _q0 = THREE.Quaternion.new()
local _q1 = THREE.Quaternion.new()
local _m0 = THREE.Matrix4.new()
local TRICK_TIME = 120
local function FREE(m) return ((m == "freeride") or (m == "park")) end
local Game
Game = {}
Game._get = {}
Game.__index = function(o, k) local g = Game._get[k] if g then return g(o) end return Game[k] end
function Game.ctor(self, ...)
end
function Game.new(...) local o = setmetatable({}, Game) Game.ctor(o, ...) return o end
function Game.outfit(self)
	local e = profile.d.equip
	local _13 = {}
	JS.assign(_13, e)
	_13.look = profile.d.look
	do return _13 end
end
function Game.applyInput(self)
	local S = profile.d.settings
	do
		local _14 = self.input.opt
		local _15 = S.deadzone
		local _16 = S.stickCurve
		local _17 = S.stickMode
		local _18 = S.stickSide
		local _19 = S.stickSize
		_14.deadzone = _15
		_14.curve = _16
		_14.stickMode = _17
		_14.stickSide = _18
		_14.stickSize = _19
	end
	if (_T(self.player) and (self.state ~= "menu")) then
		do
			local _20 = ASSIST[S.assist]
			self.player.assist = (if _20 ~= nil then _20 else ASSIST.medium)
		end
		self.player.sens = S.sens
		self.player.trickSens = S.trickSens
	end
end
function Game.redress(self, cfg)
	self.skier:dress((if _T(cfg) then cfg else self:outfit()))
end
function Game.fogLevel(self)
	self.env.valley = (self.world.course:y(self.world.course.len) - 6)
end
function Game._get.free(self)
	local _21 = self.run
	do return FREE((if _21 ~= nil then _21.mode else nil)) end
end
function Game._get.dist(self)
	do return (if _T(self.world.track) then self.world.track.d else (-self.player.pos.z)) end
end
function Game._get.len(self)
	do return (if _T(self.world.track) then self.world.track.len else self.trail.len) end
end
function Game._get.roaming(self)
	do return (if _T(self.world.open) then (not _T(self.world.track)) else self.world.open) end
end
function Game.showMenu(self, view)
	if view == nil then
		view = "main"
	end
	local still = (view == "shop")
	if (self.state ~= "menu") then
		self.run = nil
		self.state = "menu"
		self.input.enabled = false
		self.ts = 1
		self:leaveLift()
		self.crowd:clear()
		if _T(self.world.open) then
			self.world.want = nil
			self.world:lay()
		end
		self.crowd:addLeisure(math.min(8, self.trail.npc), 10)
		self.env.speed = 0
		self.env.dynamic = false
		self.env:set(self.trail.hour, self.trail.weather)
		if (self.modeSet ~= "freeride") then
			self.world:setMode("freeride")
			self.modeSet = "freeride"
		end
		local _22 = JS.list(self.tracks)
		for _23 = 0, _22.length - 1 do
			local t = _22[_23]
			t:clear()
		end
		self.audio:playSong("menu")
		self:redress()
		self.view.streak = 0
		self.view.blur = 0
		self.menuView = nil
	end
	if ((still ~= (self.menuView == "shop")) or (not _T(self.menuView))) then
		self.camSnap = true
		if _T(still) then
			self.player:spawn((if _T(self.trail.resort) then 4 else 58), 0)
			self.player.yaw = self.player.yaw + 1.95
			self.player:park("still")
			self.player:present(0.016)
			self.spin = 0
		else
			self.demo:start()
		end
	end
	self.menuView = view
end
function Game.begin(self)
	local _24 = self.cfg
	local mode = _24.mode
	local tid = _24.trail
	local t = self.trail
	local P = self.player
	local S = profile.d.settings
	self.crowd:clear()
	do
		local _25 = self.world.gates
		if _25 ~= nil then
			_25:reset()
		end
	end
	self.world.crystals:reset()
	local _26 = JS.list(self.tracks)
	for _27 = 0, _26.length - 1 do
		local k = _26[_27]
		k:clear()
	end
	do
		local _28 = self.field
		if _28 ~= nil then
			_28:clear()
		end
	end
	P:setSkis(profile.d.equip.skis, profile.perks)
	self.env.clear = P.perk.fog
	do
		local _29 = ASSIST[S.assist]
		P.assist = (if _29 ~= nil then _29 else ASSIST.medium)
	end
	P.sens = S.sens
	P.trickSens = S.trickSens
	P.cheer = 0
	self:leaveLift()
	self.ts = 1
	local z0 = (if (mode == "park") then (PARK_ZONES[(if _T(self.cfg.zone) then self.cfg.zone else 0)].d - 50) else (if _T(FREE(mode)) then 1 else 0.5))
	P:spawn(z0, 0)
	self.drop = (if (_T(self.cfg.spot) and (not _T(self.cfg.spot.used))) then {t = 0} else nil)
	if _T(self.cfg.spot) then
		do
			local _30 = {}
			JS.assign(_30, self.cfg.spot)
			_30.used = true
			self.cfg.spot = _30
		end
	end
	local _31 = JS.list(self.tracks)
	for _32 = 0, _31.length - 1 do
		local k = _31[_32]
		k:lift()
	end
	local target = (if _T(self.cfg.event) then eventTarget(self.cfg.event) else t.gold[mode])
	do
		local _33 = self.world.track
		if _33 ~= nil then
			_33:reset()
		end
	end
	do
		local _35 = mode
		local _36 = target
		local _37 = (if _T(self.world.track) then self.world.track.cps else (_arr({[0] = 0.25, 0.5, 0.75, length = 3})):map(function(k) return (self.world.course.len * k) end))
		local _34 = self.cfg.event
		self.run = {mode = _35, target = _36, cps = _37, solo = (not (not _T((if _34 ~= nil then _34.solo else nil)))), t = 0, score = 0, crystals = 0, tricks = 0, best = nil, bestTrick = 0, bestName = "", gate = 0, missed = 0, hit = 0, pen = 0, split = 0, splits = _arr({length = 0}), rec = _arr({length = 0}), recT = 0, top = 0, dist = 0, laps = 0, crashes = 0, clean = true, flips = 0, over = false, endT = 0, pos = 1, lastD = 0, airSum = 0, bestCombo = 0, bestComboPts = 0, bestJump = 0, bestHeight = 0, slides = 0, lifts = 0, slowT = 0, stopT = 0, zone = (if _T(self.cfg.zone) then self.cfg.zone else 0)}
	end
	self.record = profile:best(mode, tid)
	if (mode == "race") then
		do
			local _39 = self.cfg.event
			if (not _T((if _39 ~= nil then _39.solo else nil))) then
				self.crowd:addRivals(_arr({[0] = (target * 0.985), (target * 1.05), (target * 1.12), (target * 1.2), (target * 1.31), length = 5}))
			end
		end
		local gh = profile.d.ghosts[tid]
		if _T(gh) then
			self.crowd:addGhost(self:outfit(), gh)
		end
	else
		self.crowd:addLeisure((if _T(FREE(mode)) then t.npc else _round((t.npc * (if (mode == "slalom") then 0 else 0.35)))), 60)
	end
	self.count = (if _T(FREE(mode)) then 0.6 else 3.8)
	self.lastBeep = 4
	self.state = "countdown"
	self.input:clear()
	self.input.enabled = FREE(mode)
	self.orb.p = 0
	self.orb.y = 0
	self.camYaw = P.yaw
	self.camSnap = true
	self.shake = 0
	self.audio:playSong("ride")
	self.ui:rideStart(self)
end
function Game.restart(self)
	if ((not _T(self.run)) or (not (_arr({[0] = "ride", "countdown", "paused", "results", "finish", length = 5})):includes(self.state))) then
		do return end
	end
	self.ui:hideOverlays()
	if (not _T(self.world.open)) then
		do return self:begin() end
	end
	self.state = "loading"
	local s = (if _T(self.world.track) then self.world:trackSpot(self.world.relief, self.trail) else (if _T(self.cfg.spot) then self.cfg.spot else self.world.home))
end
function Game.pause(self)
	if ((self.state == "ride") or (self.state == "countdown")) then
		self.prev = self.state
		self.state = "paused"
		self.input.enabled = false
		self.ui:showPause(true)
	else
		if (self.state == "paused") then
			self:resume()
		end
	end
end
function Game.resume(self)
	if (self.state ~= "paused") then
		do return end
	end
	self.state = self.prev
	self.input:clear()
	do
		local _40 = (self.prev == "ride")
		self.input.enabled = (if _40 then _40 else FREE(self.cfg.mode))
	end
	self.ui:showPause(false)
end
function Game.quit(self)
	self.player:bank()
	if (_T(FREE(self.cfg.mode)) and (self.run.dist > 60)) then
		if _T(self.run.onLift) then
			self:leaveLift()
			self.player:spawn(1, 0)
		end
		self.player.finished = true
		self.state = "finish"
		self:finish(true)
	else
		self:commitStats(false)
		profile:save()
		self.ui:toMenu()
	end
end
function Game.callbacks(self)
	local function menu() return (self.state == "menu") end
	local st = profile.d.stats
	local function live() return (if (_T(self.run) and (not _T(self.run.over))) then self.run else nil) end
	do return {jump = function(_self, pop)
		self.spray:burst(self.player.pos, 14, 2.6, 0.35, self.player.g)
		if (not _T(menu())) then
			self.rig:jump(pop)
			self.audio:jump()
			self.ui:grabTip()
		end
	end, land = function(_self, v)
		self.spray:burst(self.player.pos, math.min(90, (14 + (v * 7))), (2 + (v * 0.36)), 0.5, self.player.g)
		if _T(menu()) then
			do return end
		end
		self.audio:land(v)
		self.rig:land(v)
		self.view.wet = math.min(1, (self.view.wet + ((sat(((v - 3) / 9)) * 0.7) * (if _T(self.player.g.pw) then self.player.g.pw else 0))))
		self.shake = math.max(self.shake, (sat(((v - 5) / 12)) * 0.6))
	end, air = function(_self, t, dist, h)
		local r = live()
		if (not _T(r)) then
			do return end
		end
		r.airSum = r.airSum + t
		r.bestJump = math.max(r.bestJump, dist)
		r.bestHeight = math.max(r.bestHeight, h)
		st.maxAir = math.max(st.maxAir, t)
		self.ui:trickLive(nil)
		if ((dist > 40) and (dist > st.bestJump)) then
			self.ui:toast("Rekord skoku", (tostring(_round(dist)) .. " m"))
		end
		if (dist > st.bestJump) then
			st.bestJump = (_round((dist * 10)) / 10)
			st.bestHeight = math.max(st.bestHeight, (_round((h * 10)) / 10))
		end
	end, trickLive = function(_self, T)
		if (not _T(menu())) then
			self.ui:trickLive(T)
		end
	end, grind = function(_self, t)
		if (not _T(menu())) then
			do
				local _43 = self.ui
				local _41 = self.player.slideR
				local _42 = (if _41 ~= nil then _41.label else nil)
				_43:trickLive({title = ((if _T(_42) then _42 else "Box") .. " Slide"), pts = (130 + (t * 320))})
			end
		end
	end, trick = function(_self, t)
		local r = live()
		if (not _T(r)) then
			do return end
		end
		if _T(t.real) then
			r.tricks += 1
			st.maxSpin = math.max(st.maxSpin, (if _T(t.deg) then t.deg else 0))
			r.flips = r.flips + (if _T(t.flips) then t.flips else 0)
			if _T(t.slide) then
				r.slides += 1
			end
			do
				local _45 = t.grabs
				if _T((if _45 ~= nil then _45.length else nil)) then
					st.grabs += 1
				end
			end
		end
		if (_T(t.real) and (t.pts > r.bestTrick)) then
			r.bestTrick = t.pts
			r.bestName = t.title
		end
		if (_T(t.real) and (t.pts > st.bestTrick)) then
			st.bestTrick = t.pts
			st.bestTrickName = t.title
		end
		if _T(t.real) then
			profile:top("trick", t.pts, t.title)
		end
		st.maxCombo = math.max(st.maxCombo, t.mult)
		self.audio:trick(math.min(8, t.chain.n))
		self.ui:trickDone(t)
		if (t.pts >= 1000) then
			self.ui:big(t.title, t.pts)
			self.punch = 1
		end
		if _T(t.real) then
			self:missions(function(m)
				local _47
				if m.trick then
					local _46 = {}
					_46.deg = 0
					_46.back = 0
					_46.front = 0
					_46.slide = 0
					_46.held = 0
					_46.turn = 0
					JS.assign(_46, t)
					_47 = m:trick(_46)
				else
					_47 = nil
				end
				return _47
			end)
		end
	end, bank = function(_self, b)
		local r = live()
		if (not _T(r)) then
			do return end
		end
		r.score = r.score + b.total
		if (b.n > r.bestCombo) then
			r.bestCombo = b.n
		end
		r.bestComboPts = math.max(r.bestComboPts, b.total)
		if (b.n > st.bestCombo) then
			st.bestCombo = b.n
		end
		if (b.total > st.bestComboPts) then
			st.bestComboPts = b.total
		end
		if (b.n > 1) then
			profile:top("combo", b.n, b.list:slice(-6):join(" → "))
		end
		self.ui:bank(b)
		if (b.n > 1) then
			if self.audio.bank then
				self.audio:bank(b.n)
			end
		end
		self:missions(function(m) return (if _T(m.combo) then (b.n >= m.combo) else m.combo) end)
	end, nearMiss = function(_self)
		local r = live()
		if (not _T(r)) then
			do return end
		end
		r.score = r.score + 50
		self.ui:pop("Tuż obok drzewa", "+50")
	end, unsteady = function(_self)
		if (not _T(menu())) then
			self.ui:pop("Złap równowagę", "Nie skręcaj ostro", "warn")
		end
	end, crash = function(_self, why, sp, lost)
		self.spray:burst(self.player.pos, 100, 5, 0.75, self.player.g)
		if _T(menu()) then
			do return end
		end
		self.audio:crash()
		self.shake = 1
		self.rig:crash()
		self.view.wet = 1
		self.view.hurt = 0.5
		if _T(self.run) then
			self.run.crashes += 1
		end
		self.ui:trickLive(nil)
		self.ui:lost(why, lost)
	end, recover = function(_self, moved)
		local _48 = JS.list(self.tracks)
		for _49 = 0, _48.length - 1 do
			local t = _48[_49]
			t:lift()
		end
		if _T(moved) then
			self.camSnap = true
			self.ui:pop("Powrót na trasę", "narciarz utknął i nie mógł wstać")
		end
	end} end
end
function Game.missions(self, test)
	local _50 = JS.list(MISSIONS)
	for _51 = 0, _50.length - 1 do
		local m = _50[_51]
		if ((not profile.d.missions:includes(m.id)) and _T(test(m))) then
			local r = profile:completeMission(m)
			self.audio:buy()
			self.ui:missionDone(m)
			if _T(r) then
				self.ui:levelToasts(r)
			end
		end
	end
end
function Game.update(self, raw)
	local dt = math.min(raw, 0.05)
	if (((not _T(self.trail)) or _T(self.loadingTrail)) or (self.state == "loading")) then
		do return end
	end
	self.time = self.time + dt
	local P = self.player
	local inp = self.input:read(raw)
	local cam = self.camera
	local g = dt
	if (self.state ~= "paused") then
		if (self.state == "menu") then
			if (self.menuView == "shop") then
				P:present(dt)
			else
				g = (dt * self.ts)
				self.ts = damp(self.ts, self.demo:step(g), 7, dt)
				P:update(g, self.demo:input())
			end
			self.crowd:update(g, 0, (-P.pos.z), cam.position, self.spray, false)
		else
			self.ts = damp(self.ts, (if _T(self:slowmo(dt)) then 0.4 else 1), 9, dt)
			if (self.ts > 0.985) then
				self.ts = 1
			end
			g = (dt * self.ts)
			self:ride(g, inp)
		end
		if (_T(self.env.dynamic) and (self.state == "ride")) then
			local w = self.env:autoWeather(dt)
			if _T(w) then
				self.ui:toast("Zmiana pogody", w)
			end
		end
		self.world:update(g, P.pos, self.spray, (if (self.state == "menu") then nil else cam.position))
		self:effects(g)
		if _T(self.field) then
			_a:subVectors(cam.position, P.pos):setY(0)
			local l
			do
				local _52 = _a:length()
				l = (if _T(_52) then _52 else 1)
			end
			self.field:update(P.pos.x, P.pos.z, ((_a.x / l) * math.min(1, (l / 5))), ((_a.z / l) * math.min(1, (l / 5))))
		end
		self.env:update(g, P.pos, cam)
		do
			local _59 = self.spray.u.uUp.value
			local _53 = P.g
			local _54 = (if _53 ~= nil then _53.nx else nil)
			local _60 = (if _T(_54) then _54 else 0)
			local _55 = P.g
			local _56 = (if _55 ~= nil then _55.ny else nil)
			local _61 = (if _T(_56) then _56 else 1)
			local _57 = P.g
			local _58 = (if _57 ~= nil then _57.nz else nil)
			_59:set(_60, _61, (if _T(_58) then _58 else 0))
		end
		self.spray:update(g, self.env, self.view.px)
		self.snow:update(g, self.env, cam, self.view.px)
		self.gust:update(g, (if _T(self.view.gust) then self.view.gust else 0), P.vel, self.env, cam, self.view.px)
		Track:light(self.env)
		self.skier:setLight(self.env.light)
		self.crowd:setLight(self.env.light)
		if _T(self.world.mist) then
			self.world.mist.userData.mat.color:copy(self.scene.fog.color):lerp(_w:setScalar(self.env.light), 0.4)
		end
	end
	self.input.look = inp.cam
	self:moveCamera((if (self.state == "paused") then 0 else dt))
	self.view.hurt = damp(self.view.hurt, 0, 5, dt)
	self.view.exposure = lerp(1.1, 1.5, self.env.night)
	local riding = ((self.state == "ride") or (self.state == "finish"))
	self.audio:update(raw, {riding = (if _T(riding) then (not _T(P.crashed)) else riding), air = P.air, g = P.g, speed = (if ((self.state == "paused") or (self.state == "menu")) then 0 else P.speed), edge = math.abs(P.edge), slip = math.min(1, math.abs(P.slip)), brake = (P.brakeK * sat((P.speed / 5))), wind = self.env.w.wind, night = self.env.night, crowd = (if ((self.state == "menu") or (self.state == "paused")) then 0 else smooth(170, 20, (if _T(self.world.open) then (_hypot((P.pos.x - self.world.lift.boardAt.x), (P.pos.z - self.world.lift.boardAt.z)) + 30) else math.abs(((-P.pos.z) - self.trail.len))))), accel = self.feel.a, turn = self.feel.l, pass = self.feel.pass})
	self.feel.pass = nil
	self.view:render(dt)
end
function Game.slowmo(self, dt)
	local P = self.player
	local r = self.run
	if ((not _T(r)) or (not _T(P.air))) then
		if _T(r) then
			r.slowT = 0
		end
		do return false end
	end
	if (((((not _T(profile.d.settings.slowmo)) or (r.mode == "race")) or (r.mode == "slalom")) or ((P.pos.y - P.g.h) < 1.2)) or (r.slowT > 1)) then
		do return false end
	end
	if ((P.airT > 0.35) and (P:describe(true).pts >= 780)) then
		r.slowT = r.slowT + dt
		do return true end
	end
	do return false end
end
function Game.ride(self, dt, inp)
	local r = self.run
	local P = self.player
	local c = self.world.course
	local m = r.mode
	if _T(r.onLift) then
		do return self:liftRide(dt, inp) end
	end
	if (self.state == "countdown") then
		self.count = self.count - dt
		if (not _T(FREE(m))) then
			local n = math.ceil((self.count - 0.8))
			if (((n ~= self.lastBeep) and (n >= 0)) and (n <= 3)) then
				self.lastBeep = n
				self.ui:count((if _T(n) then tostring(n) else "START!"))
				self.audio:beep((not _T(n)))
				if (not _T(n)) then
					self.count = 0
				end
			end
		end
		if (self.count <= 0) then
			self.state = "ride"
			self.input.enabled = true
			if _T(FREE(m)) then
				self.ui:count("")
			end
		end
	end
	local go
	do
		local _62 = (self.state ~= "countdown")
		local _63 = (if _62 then _62 else FREE(m))
		go = (if _T(_63) then (not _T(self.drop)) else _63)
	end
	P:update(dt, (if _T(go) then inp else {hold = 1, rx = inp.rx, ry = inp.ry, crouch = inp.crouch}))
	self.skier.view.dist = (self.camera.position:distanceTo(P.pos) * (self.camera.fov / 60))
	self.skier.view.lo = (self.quality == "low")
	self.skier.view.pov = (if (viewOf(profile.d.settings.camera) == "pov") then self.rig.T.fp else 0)
	self.skier.view.slim = (self.view.h > self.view.w)
	local T = self.world.track
	if T ~= nil then
		T:follow(P.pos.x, P.pos.z)
	end
	self.crowd.focus = P.pos
	self.crowd:update(dt, (if (self.state == "countdown") then -1 else (r.t + (if _T(r.over) then r.endT else 0))), self.dist, self.camera.position, self.spray, go)
	self:bump()
	local d = self.dist
	if (self.state == "countdown") then
		self.ui:hud(self)
		do return end
	end
	if (not _T(r.over)) then
		r.t = r.t + dt
		r.dist = r.dist + (P.speed * dt)
		if (not _T(P.air)) then
			r.top = math.max(r.top, P.kmh)
		else
			r.top = math.max(r.top, math.min(P.kmh, (r.top + (dt * 20))))
		end
		local got = self.world.crystals:collect(P.pos)
		for i = 0, got.length - 1 do
			do
				local _65 = self.audio
				local _64 = r.crystals
				r.crystals = _64 + 1
				_65:crystal(_64)
			end
			r.score = r.score + 25
		end
		if _T(got.length) then
			self.ui:crystal(r.crystals)
		end
		if (m == "race") then
			self:recordGhost(dt)
			r.pos = self.crowd:position(d)
			while ((r.split < r.cps.length) and (d >= r.cps[r.split])) do
				if _T(T) then
					self:checkpoint(r, T)
				end
				r.splits:push(r.t)
				local old
				do
					local _66 = profile.d.splits[self.cfg.trail]
					old = (if _66 ~= nil then _66[r.split] else nil)
				end
				self.ui:split((r.split + 1), r.t, (if (old ~= nil) then (r.t - old) else nil))
				self.audio:gate(true)
				r.split += 1
			end
		end
		if (m == "slalom") then
			self:slalom(r, d)
		end
		if _T(T) then
			self:onTrack(dt, r, P, T)
		end
		local oob
		do
			local _68 = (math.abs(P.g.o) > (if _T(self.trail.resort) then 230 else 420))
			local _70
			if _68 then
				_70 = _68
			else
				local _69 = (if _T(self.trail.open) then (math.sign(P.g.o) == self.trail.open) else self.trail.open)
				_70 = (if _T(_69) then (P.pos.y < (c:y(d) - 85)) else _69)
			end
			local _71 = (if _T(_70) then _70 else (d < -90))
			oob = (if _T(_71) then _71 else (d > (c.len + (if _T(self.trail.resort) then 235 else 215))))
		end
		if ((_T(oob) and (not _T(P.crashed))) and (not _T(self.world.open))) then
			P:recover()
			P:spawn(clamp(d, 2, (c.len + 60)), 0)
			self.camSnap = true
			self.ui:pop("Poza terenem ośrodka", "Powrót na trasę", "bad")
		end
		if (m == "park") then
			local z = 0
			PARK_ZONES:forEach(function(q, i)
				if (d > (q.d - 55)) then
					z = i
				end
			end)
			if (z ~= r.zone) then
				r.zone = z
				self.ui:zone(PARK_ZONES[z])
			end
		end
		if _T(self.roaming) then
			self:roam(dt)
		end
		if _T(FREE(m)) then
			self:liftCheck(dt, d, c)
		else
			if ((d >= (if _T(T) then T.len else c.len)) and (not _T(P.crashed))) then
				if (_T(T) and (math.abs(T.o) > (T:half(d) + T.slack))) then
					r.pen = r.pen + 5
					self.ui:pop("Meta z boku", "+5 s", "bad")
				end
				self:stop(true)
			else
				if ((m == "trick") and (r.t >= TRICK_TIME)) then
					r.t = TRICK_TIME
					self:stop(false)
				end
			end
		end
	else
		r.endT = r.endT + dt
		if (((r.endT > (if _T(r.crossed) then 2.6 else 1.6)) and (self.state == "finish")) and (not _T(r.shown))) then
			self:finish(false)
		end
		if _T(r.shown) then
			P.cheer = (if (r.medal > 0) then 1 else 0)
		end
	end
	r.lastD = d
	self.ui:hud(self)
end
function Game.slalom(self, r, d)
	local G = self.world.gates
	local P = self.player
	local g
	while true do
		g = G.list[r.gate]
		if not (_T(g) and (d >= g.d)) then break end
		local k = sat(((g.d - r.lastD) / math.max(0.01, (d - r.lastD))))
		local x = (P.pos.x - ((P.vel.x * 0.016) * (1 - k)))
		local o = (if _T(self.world.track) then math.abs((self.world.track.o - g.o)) else math.abs((x - g.x)))
		if (o < (g.half + 0.35)) then
			r.hit += 1
			self.audio:gate(true)
			self.ui:gate(r.hit, r.missed, true)
		else
			r.missed += 1
			r.pen = r.pen + 2
			r.clean = false
			self.audio:gate(false)
			self.ui:gate(r.hit, r.missed, false)
		end
		r.gate += 1
		G.next = r.gate
	end
	local _72 = JS.list(_arr({[0] = (r.gate - 1), r.gate, length = 2}))
	for _73 = 0, _72.length - 1 do
		local i = _72[_73]
		if ((i >= 0) and _T(G.list[i])) then
			for e = 0, 1 do
				local p = G.pos[((i * 2) + e)]
				if (((_hypot((p.x - P.pos.x), (p.z - P.pos.z)) < 0.62) and (P.pos.y < (p.y + 1.8))) and (math.abs(G.bend[((i * 2) + e)]) < 0.2)) then
					G:hit(((i * 2) + e), P.speed)
					self.audio:pole()
					self.spray:burst(p, 6, 2, 0.3)
				end
			end
		end
	end
end
function Game.recordGhost(self, dt)
	local r = self.run
	local P = self.player
	r.recT = r.recT - dt
	if (r.recT <= 0) then
		r.recT = r.recT + 0.1
		local function f(v) return (_round((v * 100)) / 100) end
		local R = (if _T(self.world.open) then self.world.relief else nil)
		r.rec:push(f((P.pos.x + (if _T(R) then R.ox else 0))), f(P.pos.y), f((P.pos.z + (if _T(R) then R.oz else 0))), f(P.yaw))
	end
end
function Game.checkpoint(self, r, T)
	local d = r.cps[r.split]
	if (math.abs(T.o) < (T:half(d) + T.slack)) then
		do return end
	end
	r.pen = r.pen + 5
	r.missed += 1
	r.clean = false
	self.ui:pop(("Ominięty punkt " .. tostring((r.split + 1))), "+5 s", "bad")
end
function Game.onTrack(self, dt, r, P, T)
	if _T(r.lifting) then
		do return end
	end
	local o = math.abs(T.o)
	local h = T:half(T.d)
	if (_T(P.crashed) or _T(P.rider.rise)) then
		r.fell = true
	else
		if _T(r.fell) then
			r.fell = false
			if (o > (h + 5)) then
				do return self:backOn(r, P, T, "Powrót na trasę") end
			end
		end
	end
	r.stopT = (if (((P.speed < 1.2) and (not _T(P.air))) and (r.t > 4)) then (r.stopT + dt) else 0)
	if (r.stopT > 4) then
		r.stopT = 0
		if (o > h) then
			do return self:backOn(r, P, T, "Powrót na trasę") end
		end
	end
	if (((o > 240) and (not _T(P.air))) and (not _T(P.crashed))) then
		self:backOn(r, P, T, "Za daleko od trasy")
	end
end
function Game.backOn(self, r, P, T, why)
	r.lifting = true
	self.ui:fade(function()
		if (self.run ~= r) then
			do return end
		end
		local d = clamp(T.d, 2, (T.len - 5))
		local p = T:at(d)
		P:place(p.x, p.z, p.yaw, 3)
		P.safeT = 1.5
		T:follow(p.x, p.z)
		local _74 = JS.list(self.tracks)
		for _75 = 0, _74.length - 1 do
			local t = _74[_75]
			t:lift()
		end
		self.camSnap = true
		self.input:clear()
		r.lifting = false
		self.ui:pop(why, "Jedź dalej")
	end)
end
function Game.bump(self)
	local P = self.player
	if ((_T(P.crashed) or (P.safeT > 0)) or (self.state == "countdown")) then
		do return end
	end
	local _76 = JS.list(JS.concat(self.crowd.list, self.crowd.rivals))
	for _77 = 0, _76.length - 1 do
		local n = _76[_77]
		local dx = (P.pos.x - n.x)
		local dz = (P.pos.z - n.z)
		local q = _hypot(dx, dz)
		if ((q > 0.85) or (math.abs((P.pos.y - n.y)) > 1.3)) then
			continue
		end
		local rel = (P.speed - n.sp)
		local ux = (dx / (if _T(q) then q else 1))
		local uz = (dz / (if _T(q) then q else 1))
		local rival = self.crowd.rivals:includes(n)
		P:shove((if _T(rival) then 0.985 else 0.85), (ux * 1.6), (uz * 0.6))
		P.safeT = 0.25
		if _T(rival) then
			continue
		end
		n.fall = 2.2
		if (math.abs(rel) > 6) then
			P:crash("Zderzenie z narciarzem!")
		end
	end
end
function Game.liftCheck(self, dt, d, c)
	local r = self.run
	local P = self.player
	local L = self.world.lift
	local b = L.boardAt
	local near = (_hypot((P.pos.x - b.x), ((P.pos.z - b.z) - 2)) < 4.6)
	if ((_T(P.air) or _T(P.crashed)) or _T(r.lifting)) then
		r.stopT = 0
		do return end
	end
	if (_T(near) and (P.speed < 16)) then
		do return self:board(false) end
	end
	if _T(self.world.open) then
		do return end
	end
	r.stopT = (if ((d > (c.len + 20)) and (P.speed < 1.5)) then (r.stopT + dt) else 0)
	if ((r.stopT > 5) or ((not _T(self.trail.resort)) and (d > (c.len + 135)))) then
		r.stopT = 0
		self:board(true)
	end
end
function Game.board(self, fade)
	local r = self.run
	local P = self.player
	P:bank()
	r.lifting = true
	local function go()
		local L = self.world.lift
		local i = L:board()
		P:park("seat")
		r.onLift = {i = i, t = (if _T(fade) then 9 else 0), x = P.pos.x, y = P.pos.y, z = P.pos.z, yaw = P.yaw}
		r.lifts += 1
		local _78 = JS.list(self.tracks)
		for _79 = 0, _78.length - 1 do
			local t = _78[_79]
			t:lift()
		end
		if _T(fade) then
			self.camSnap = true
		end
		self.ui:lift(true)
	end
	if _T(fade) then
		self.ui:fade(go)
	else
		go()
	end
end
function Game.leaveLift(self)
	local L = self.world.lift
	if _T(L) then
		L.hide = -1
		L.boost = 0
		L.held = false
	end
	if _T(self.player) then
		self.player.seat = false
	end
	if _T(self.run) then
		self.run.onLift = nil
	end
	if self.ui.lift then
		self.ui:lift(false)
	end
end
function Game.liftRide(self, dt, inp)
	local r = self.run
	local P = self.player
	local L = self.world.lift
	local o = r.onLift
	o.t = o.t + dt
	L.boost = damp(L.boost, (if _T(o.leaving) then 0 else 16), 0.8, dt)
	L.held = true
	L:update(dt, self.player.pos)
	local s = L:chair(o.i, _a, _b)
	local k = smooth(0, 0.9, o.t)
	local yaw = math.atan2((-_b.x), (-_b.z))
	P.pos:set(lerp(o.x, _a.x, k), (lerp(o.y, _a.y, k) + (math.sin((k * math.pi)) * 0.2)), lerp(o.z, _a.z, k))
	P.yaw = (o.yaw + (wrapPi((yaw - o.yaw)) * k))
	P.up:set((math.sin((self.time * 0.9)) * 0.02), 1, (math.sin((self.time * 1.3)) * 0.025)):normalize()
	P.speed = 0
	P:present(dt)
	self.crowd:update(dt, r.t, (-P.pos.z), self.camera.position, self.spray, true)
	self.ui:hud(self)
	if ((not _T(o.leaving)) and (_T(inp.jumpPressed) or ((s > (L.up - 7)) and (s < (L.total - 60))))) then
		o.leaving = true
		self.ui:fade(function()
			if (self.run ~= r) then
				do return end
			end
			self:leaveLift()
			self:topOfLift()
		end)
	end
end
function Game.topOfLift(self)
	local r = self.run
	local P = self.player
	local L = self.world.lift
	local c = self.world.course
	if _T(self.world.open) then
		do return self:topOpen(r, P) end
	end
	if _T(self.trail.resort) then
		local e = L.exitAt
		P:place((e.x - 5), e.z, math.atan2((-((c:x(34) - e.x) + 5)), (34 + e.z)), 5)
	else
		P:spawn(1, 0)
	end
	r.laps += 1
	profile.d.stats.runs += 1
	r.zone = 0
	local _80 = JS.list(self.tracks)
	for _81 = 0, _80.length - 1 do
		local t = _80[_81]
		t:clear()
	end
	self.world.crystals:reset()
	self.camSnap = true
	r.lifting = false
	self.input:clear()
	self.ui:toast("Szczyt", ("Zjazd nr " .. tostring((r.laps + 1))))
end
function Game.find(self, key, coins, xp)
	if xp == nil then
		xp = 0
	end
	local F = profile.d.found
	if F:includes(key) then
		do return false end
	end
	F:push(key)
	profile.d.coins = profile.d.coins + coins
	local up = (if _T(xp) then profile:addXp(xp) else nil)
	self:seen(profile:checkAchievements(), up)
	profile:save()
	self.audio:gate(true)
	do return true end
end
function Game.seen(self, ach, up)
	local _82 = JS.list(ach)
	for _83 = 0, _82.length - 1 do
		local a = _82[_83]
		self.ui:toast(("Osiągnięcie: " .. tostring(a.name)), ("+" .. tostring(a.coins) .. " monet"))
	end
	if _T(up) then
		self.ui:levelToasts(up)
	end
end
function Game.rewind(self)
	local r = self.run
	if (((((not _T(r)) or (r.mode ~= "park")) or _T(r.onLift)) or _T(r.lifting)) or (self.state ~= "ride")) then
		do return end
	end
	r.lifting = true
	self.player:bank()
	self.ui:fade(function()
		if (self.run ~= r) then
			do return end
		end
		self.player:spawn((PARK_ZONES[r.zone].d - 50), 0)
		local _84 = JS.list(self.tracks)
		for _85 = 0, _84.length - 1 do
			local t = _84[_85]
			t:clear()
		end
		self.input:clear()
		self.camSnap = true
		r.lifting = false
	end)
end
function Game.stop(self, crossed)
	local r = self.run
	if (not _T(self.player.crashed)) then
		self.player:bank()
	end
	r.over = true
	r.crossed = crossed
	self.state = "finish"
	self.player.finished = true
	self.input.enabled = false
	if (r.mode == "race") then
		r.pos = (1 + self.crowd.rivals:filter(function(p) return (p.finish < (r.t + r.pen)) end).length)
	end
	self.audio:beep(true)
	self.ui:count((if _T(crossed) then "META!" else "KONIEC CZASU"))
	self.ui:trickLive("")
	if _T(crossed) then
		for i = 0, 2 do
			later(function() return (if _T(self.world.group) then self.spray:burst(_t:set((self.player.pos.x + ((i - 1) * 5)), (self.player.pos.y + 1), (self.player.pos.z - 6)), 40, 5, 0.6) else self.world.group) end, (i * 180))
		end
	end
end
function Game.commitStats(self, done)
	local s = profile.d.stats
	local r = self.run
	if ((not _T(r)) or _T(r.saved)) then
		do return end
	end
	r.saved = true
	s.km = s.km + (r.dist / 1000)
	s.topSpeed = math.max(s.topSpeed, math.floor(r.top))
	s.tricks = s.tricks + r.tricks
	s.flips = s.flips + r.flips
	s.crystals = s.crystals + r.crystals
	s.crashes = s.crashes + r.crashes
	s.points = s.points + r.score
	s.airTime = s.airTime + r.airSum
	s.gates = s.gates + r.hit
	s.slides = s.slides + r.slides
	s.lifts = s.lifts + r.lifts
	s.bestScore = math.max(s.bestScore, r.score)
	profile:top("score", r.score, (tostring(MODES[r.mode].name) .. ", " .. tostring(self.trail.name)))
	if _T(done) then
		s.runs += 1
	end
end
function Game.finish(self, quit)
	local r = self.run
	local _86 = self.cfg
	local mode = _86.mode
	local tid = _86.trail
	local event = _86.event
	local s = profile.d.stats
	r.shown = true
	local val = (if ((mode == "race") or (mode == "slalom")) then (r.t + r.pen) else r.score)
	local medal = (if _T(FREE(mode)) then 0 else medalOf(mode, self.trail, val, r.target))
	r.medal = medal
	self:commitStats((not _T(quit)))
	local rec = profile:submit(mode, tid, val)
	local isRec = (if _T(rec.first) then rec.first else rec.better)
	if ((mode == "race") and _T(isRec)) then
		profile.d.ghosts[tid] = r.rec
		profile.d.splits[tid] = r.splits
	end
	if _T(medal) then
		s.medals += 1
	end
	if (medal == 3) then
		s.golds += 1
	end
	if ((mode == "slalom") and (r.missed == 0)) then
		s.cleanSlaloms += 1
	end
	if (((mode == "race") and (r.pos == 1)) and (not _T(r.solo))) then
		s.wins += 1
	end
	local rows = _arr({length = 0})
	local function add(n, c, x)
		if (_T(c) or _T(x)) then
			rows:push(_arr({[0] = n, _round(c), _round(x), length = 3}))
		end
	end
	add(("Kryształy × " .. tostring(r.crystals)), (r.crystals * 4), (r.crystals * 2))
	add("Dystans", (r.dist / 35), (r.dist / 22))
	add("Punkty za triki", math.min(900, (r.score / 45)), math.min(1400, (r.score / 28)))
	if _T(medal) then
		add((_arr({[0] = "", "Brązowy medal", "Srebrny medal", "Złoty medal", length = 4}))[medal], (_arr({[0] = 0, 60, 120, 220, length = 4}))[medal], (_arr({[0] = 0, 60, 120, 200, length = 4}))[medal])
	end
	if (_T(isRec) and (not _T(FREE(mode)))) then
		add("Nowy rekord", 60, 50)
	end
	if (((mode == "race") and (r.pos == 1)) and (not _T(r.solo))) then
		add("Zwycięstwo", 100, 60)
	end
	local newStars = 0
	if _T(event) then
		local old
		do
			local _87 = profile.d.career[event.id]
			old = (if _T(_87) then _87 else 0)
		end
		newStars = math.max(0, (medal - old))
		if _T(newStars) then
			profile.d.career[event.id] = medal
			add(("Kariera: +" .. tostring(newStars) .. " ★"), (newStars * 150), (newStars * 90))
		end
	end
	do
		local K = profile.perks
		local c = (rows:reduce(function(a, x) return (a + x[1]) end, 0) * K.coin)
		local x = (rows:reduce(function(a, q) return (a + q[2]) end, 0) * K.xp)
		if ((c >= 1) or (x >= 1)) then
			add("Premia z wyposażenia", c, x)
		end
	end
	local coins = rows:reduce(function(a, x) return (a + x[1]) end, 0)
	local xp = rows:reduce(function(a, x) return (a + x[2]) end, 0)
	local before = {level = profile.level, k = profile.levelProgress.k}
	profile.d.coins = profile.d.coins + coins
	local up = profile:addXp(xp)
	local ach = profile:checkAchievements()
	profile:save()
	self.state = "results"
	self.input.enabled = false
	if _T(medal) then
		self.audio:fanfare(medal)
	end
	self.ui:results({mode = mode, val = val, medal = medal, rec = rec, isRec = isRec, run = r, rows = rows, coins = coins, xp = xp, before = before, up = up, ach = ach, event = event, newStars = newStars, targets = (if _T(FREE(mode)) then nil else medalTargets(mode, self.trail, r.target)), trail = self.trail, quit = quit})
end
function Game.effects(self, dt)
	local P = self.player
	local sp = P.speed
	local q = self.skier
	q.root:updateMatrixWorld(true)
	local fine = (((not _T(P.seat)) and (not _T(P.still))) and (not _T(P.crashed)))
	local bones = _arr({[0] = q.bones[BONE.skiL], q.bones[BONE.skiR], length = 2})
	local h = (if (sp > 1) then math.atan2((-P.vel.x), (-P.vel.z)) else P.yaw)
	local low = (if (self.quality == "low") then 0.4 else 1)
	_a:set(math.cos(h), 0, (-math.sin(h)))
	bones:forEach(function(b, i)
		local T = self.tracks[i]
		local S = P.rider.ski[i]
		local w = sat((S.load / 350))
		b:getWorldPosition(_b)
		if (((not _T(fine)) or (w < 0.05)) or _T(S.box)) then
			self.prt[i] = nil
		end
		if ((((not _T(fine)) or (sp < 0.4)) or (w < 0.05)) or _T(S.box)) then
			T:lift()
			do return end
		end
		self:press(i, b, S, w)
		_c:set(0, 0, -1):applyQuaternion(b.quaternion)
		local across = math.abs(((_c.x * _a.x) + (_c.z * _a.z)))
		local y = self.world:height(_b.x, _b.z)
		T:add(_b.x, y, _b.z, _a.x, ((self.world:height((_b.x + (_a.x * 0.3)), (_b.z + (_a.z * 0.3))) - y) / 0.3), _a.z, ((0.085 + (across * 0.85)) + (math.abs(S.edge) * 0.03)), 0.95)
		if _T(self.field) then
			T:own()
		end
		if (sp < 3) then
			do return end
		end
		local slip = math.abs(S.vLat)
		local amt = (((((slip * 0.13) + ((math.abs(S.edge) * 0.75) * sat(((sp - 4) / 14)))) + (across * 1.1)) * math.min(1.8, (S.load / 600))) * sat(((sp - 3) / 8)))
		local n = (((amt * 190) * dt) * low)
		local side = (if (slip > 0.6) then math.sign(S.vLat) else (if (S.edge > 0) then 1 else -1))
		local k = math.min(24, (math.floor(n) + (if (math.random() < math.fmod(n, 1)) then 1 else 0)))
		while true do
			local _88 = k
			k = _88 - 1
			if not (_88 > 0) then break end
			_b:set(((math.random() - 0.5) * 0.12), 0.02, ((math.random() - 0.35) * 1.4)):applyMatrix4(b.matrixWorld)
			local f = (0.35 + (math.random() * 0.4))
			local u = ((side * (1.2 + (math.random() * 3.4))) * (0.5 + (amt * 0.5)))
			self.spray:chip(P.g, _b.x, _b.y, _b.z, ((P.vel.x * f) + (_a.x * u)), (((P.vel.y * f) + 0.8) + ((math.random() * 3) * math.min(1.4, amt))), ((P.vel.z * f) + (_a.z * u)), (0.2 + ((math.random() * 0.45) * math.min(1.5, amt))), math.min(1.5, amt))
		end
		local deep = (math.min(0.16, S.sink) * (if _T(P.g.pw) then P.g.pw else 0))
		local q = ((((deep * sp) * 60) * dt) * low)
		do
			q = (math.floor(q) + (if (math.random() < math.fmod(q, 1)) then 1 else 0))
			local _89 = true
			while true do
				if _89 then
					_89 = false
				else
					q -= 1
				end
				if not (q > 0) then break end
				local e = (if (math.random() < 0.5) then -1 else 1)
				_b:set((e * 0.06), 0.03, (-0.75 + (math.random() * 1.3))):applyMatrix4(b.matrixWorld)
				local f = (0.3 + (math.random() * 0.35))
				self.spray:emit(_b.x, _b.y, _b.z, ((P.vel.x * f) + ((_a.x * e) * (0.4 + (math.random() * 1.3)))), (((P.vel.y * f) + 0.5) + (math.random() * 1.7)), ((P.vel.z * f) + (_a.z * e)), (0.16 + (math.random() * 0.36)), (0.45 + (math.random() * 0.7)), 0.22)
			end
		end
	end)
	if ((_T(fine) and (not _T(P.air))) and (sp > 3)) then
		local wn = ((((sp * 0.55) * dt) * low) * (1 - (0.8 * (if _T(P.g.ic) then P.g.ic else 0))))
		if (math.random() < wn) then
			_b:set(((math.random() - 0.5) * 0.4), 0.05, 0.8):applyQuaternion(bones[0].quaternion):add(P.pos)
			self.spray:emit(_b.x, _b.y, _b.z, ((P.vel.x * 0.25) + ((math.random() - 0.5) * 2)), (0.5 + math.random()), (P.vel.z * 0.25), 0.4, 0.8, 0.2)
		end
	end
	do
		local w = self.env.w.wind
		if ((w > 0.25) and (math.random() < ((((w - 0.2) * 34) * dt) * low))) then
			local a = (self.camYaw + ((math.random() - 0.5) * 1.5))
			local l = (4 + (math.random() * 26))
			local x = (P.pos.x - (math.sin(a) * l))
			local z = (P.pos.z - (math.cos(a) * l))
			self.spray:emit(x, (self.world:height(x, z) + 0.08), z, (3 + (w * 9)), 0.15, (w * 2.4), (0.9 + (math.random() * 1.4)), (1.3 + math.random()), (0.13 * math.min(1, w)))
		end
	end
	self:dents(P)
	if (_T(self.field) and _T(self.field.c)) then
		local D
		do
			if not _T(self.trkD) then
				self.trkD = function(_self, x, z)
					local g
					do
						local _90 = self.world
						local _91 = z
						if not _T(self.gT) then
							self.gT = {}
						end
						g = _90:ground(x, _91, self.gT)
					end
					do return ((0.009 + (0.085 * (if _T(g.pw) then g.pw else 0))) * (1 - (0.7 * (if _T(g.ic) then g.ic else 0)))) end
				end
			end
			D = self.trkD
		end
		local _92 = JS.list(self.tracks)
		for _93 = 0, _92.length - 1 do
			local t = _92[_93]
			t:imprint(self.field, D, false)
		end
		local _94 = JS.list(self.crowd.list)
		for _95 = 0, _94.length - 1 do
			local n = _94[_95]
			do
				local _96 = n.tr
				if _96 ~= nil then
					_96:imprint(self.field, D, true)
				end
			end
		end
		local _97 = JS.list(self.crowd.rivals)
		for _98 = 0, _97.length - 1 do
			local n = _97[_98]
			do
				local _99 = n.tr
				if _99 ~= nil then
					_99:imprint(self.field, D, true)
				end
			end
		end
	end
	if ((_T(P.crashed) and (sp > 2)) and (math.random() < (dt * 60))) then
		self.spray:burst(P.pos, 3, 3, 0.6, P.g)
	end
	self:rush(dt, P, low)
	local F = (if ((_T(profile.d.settings.speedFx) and (self.state ~= "menu")) and (self.state ~= "results")) then 1 else 0)
	self.punch = damp(self.punch, 0, 2.4, dt)
	local pv = self.view.pov
	self.view.wet = math.max(0, (self.view.wet - (dt * 0.15)))
	self.view.shut = (if (_T(F) and (not _T(P.seat))) then (if _T(pv) then 0.0105 else 0.006) else 0)
	self.view.blur = damp(self.view.blur, (F * (((sat(((sp - 11) / 27)) ^ 1.3) * 0.016) + (self.punch * 0.045))), 5, dt)
	self.view.gust = damp((if _T(self.view.gust) then self.view.gust else 0), (if (((viewOf(profile.d.settings.camera) == "film") or _T(P.seat)) or _T(P.crashed)) then 0 else ((F * sat(((sp - 15) / 15))) * (if _T(pv) then 1 else 0.6))), 5, dt)
	self.view.streak = damp(self.view.streak, ((F * (sat(((sp - 19) / 18)) * (if _T(pv) then 0.62 else 0.5))) * (if (viewOf(profile.d.settings.camera) == "film") then 0.4 else 1)), 6, dt)
end
function Game.rush(self, dt, P, low)
	local F = self.feel
	local sp = P.speed
	local yaw = (if (sp > 2) then math.atan2((-P.vel.x), (-P.vel.z)) else P.yaw)
	local on = (((((self.state == "ride") or (self.state == "finish")) and (not _T(P.seat))) and (not _T(P.crashed))) and (dt > 0))
	if (not _T(on)) then
		F.a = damp(F.a, 0, 4, dt)
		F.l = damp(F.l, 0, 4, dt)
		F.sp = sp
		F.yaw = yaw
		do return end
	end
	F.a = damp(F.a, clamp(((sp - F.sp) / dt), -12, 9), 3, dt)
	F.l = damp(F.l, (if _T(P.air) then 0 else clamp(((wrapPi((yaw - F.yaw)) / dt) * sp), -16, 16)), 4, dt)
	F.sp = sp
	F.yaw = yaw
	if (not _T(profile.d.settings.speedFx)) then
		do return end
	end
	local s = math.sin(yaw)
	local c = math.cos(yaw)
	local k = sat(((sp - 9) / 22))
	for n = (((((k * sp) * 2.3) * dt) * low) + math.random()), 1, -1 do
		local l = (14 + (math.random() * 26))
		local v = ((math.random() - 0.5) * 15)
		local x = ((P.pos.x - (s * l)) + (c * v))
		local z = ((P.pos.z - (c * l)) - (s * v))
		local h = ((math.max(self.world:height(x, z), (P.pos.y - (if (P.g.h < (P.pos.y - 3)) then 3 else 1))) + 0.25) + (math.random() * 3.6))
		self.spray:emit(x, h, z, 0, -0.15, 0, (0.035 + (math.random() * 0.03)), (1.1 + (l / sp)), (0.55 * k))
	end
	if ((not _T(P.air)) and (sp > 12)) then
		for n = ((((k * 42) * dt) * low) + math.random()), 1, -1 do
			local l = (0.6 + (math.random() * 1.6))
			local v = ((math.random() - 0.5) * 1.7)
			local x = ((P.pos.x + (s * l)) + (c * v))
			local z = ((P.pos.z + (c * l)) - (s * v))
			self.spray:emit(x, (self.world:height(x, z) + 0.06), z, ((P.vel.x * 0.42) + ((c * v) * 1.6)), (((P.vel.y * 0.42) + 0.5) + ((math.random() * 1.1) * k)), ((P.vel.z * 0.42) - ((s * v) * 1.6)), (0.3 + (0.5 * k)), (0.55 + (math.random() * 0.7)), (0.13 + (0.12 * k)))
		end
	end
	if (sp > 11) then
		local _100 = JS.list(self.world:near(P.pos.x, P.pos.z))
		for _101 = 0, _100.length - 1 do
			local o = _100[_101]
			local dx = (o.x - P.pos.x)
			local dz = (o.z - P.pos.z)
			local q = _hypot(dx, dz)
			if (((q > (o.r + 3.1)) or (o.top < P.pos.y)) or (self.passed:get(o) > self.time)) then
				continue
			end
			self.passed:set(o, (self.time + 3))
			F.pass = {pan = clamp((((dx * c) - (dz * s)) / 2), -1, 1), k = (sat(((sp - 8) / 20)) * (1 - ((0.5 * q) / (o.r + 3.1))))}
			if (not _T(o.tree)) then
				continue
			end
			for i = 0, math.ceil((16 * low)) - 1 do
				local a = (math.random() * 6.28)
				local e = (0.5 + (math.random() * 0.9))
				local y = ((P.pos.y + 1) + (math.random() * 3.5))
				self.spray:emit((o.x + (math.cos(a) * e)), y, (o.z + (math.sin(a) * e)), ((P.vel.x * 0.12) + math.cos(a)), -0.4, ((P.vel.z * 0.12) + math.sin(a)), (0.3 + (math.random() * 0.3)), (0.9 + (math.random() * 0.8)), 0.4)
			end
		end
	end
end
function Game.moveCamera(self, dt)
	local c = self.camera
	local P = self.player
	local S = profile.d.settings
	local W = self.view.w
	local H = self.view.h
	local asp = (W / H)
	local wide = (asp > 1.05)
	local fov = 60
	local snap = self.camSnap
	local vx = 0
	local vy = 0
	local demo = false
	local ride = ""
	self.camSnap = false
	local rig = self.rig
	if (self.state == "menu") then
		if (self.menuView == "shop") then
			local a = (((math.pi + 1.95) + 0.45) + self.spin)
			local _102 = ({skis = _arr({[0] = 0.3, 0.78, 1.35, length = 3}), jackets = _arr({[0] = 1.15, 0.72, 0.4, length = 3}), pants = _arr({[0] = 0.62, 0.72, 0.55, length = 3}), helmets = _arr({[0] = 1.6, 0.42, 0.2, length = 3}), goggles = _arr({[0] = 1.6, 0.36, 0.1, length = 3}), gloves = _arr({[0] = 1.02, 0.55, 0.35, length = 3}), boots = _arr({[0] = 0.22, 0.46, 0.55, length = 3})})[self.gearView]
			local _103 = (if _T(_102) then _102 else _arr({[0] = 0.93, 1, 0.37, length = 3}))
			local fy, fq, fc = _103[0], _103[1], _103[2]
			local q = ((if _T(wide) then 3.7 else 5.6) * fq)
			fov = 40
			vx = (if _T(wide) then -0.2 else 0)
			vy = (if _T(wide) then 0 else 0.165)
			_a:set((P.pos.x + (math.sin(a) * q)), ((P.pos.y + fy) + fc), (P.pos.z + (math.cos(a) * q)))
			_b:copy(P.pos)
			_b.y = _b.y + fy
			_a.y = math.max(_a.y, (self.world:height(_a.x, _a.z) + 0.6))
			if _T(snap) then
				self.camPos:copy(_a)
				self.camLook:copy(_b)
			else
				self.camPos:lerp(_a, (1 - math.exp((-6 * dt))))
				self.camLook:lerp(_b, (1 - math.exp((-6 * dt))))
			end
		else
			demo = true
			self.demo:camera(dt)
			self.camPos:copy(self.demo.pos)
			self.camLook:copy(self.demo.look)
			fov = self.demo.fov
			vx = (if _T(wide) then -0.13 else 0)
			vy = (if _T(wide) then 0.03 else 0.16)
		end
	else
		do
			local _107 = (self.state == "results")
			if not _107 then
				local _106 = self.run
				_107 = (_T((if _106 ~= nil then _106.over else nil)) and (self.run.endT > 0.9))
			end
			if _107 then
				local a = (((P.yaw + math.pi) + 0.7) + (self.time * 0.12))
				vx = (if ((self.state == "results") and _T(wide)) then -0.2 else 0)
				vy = (if ((self.state == "results") and (not _T(wide))) then 0.2 else 0)
				_a:set((P.pos.x + (math.sin(a) * 6.5)), (P.pos.y + 2), (P.pos.z + (math.cos(a) * 6.5)))
				_a.y = math.max(_a.y, (self.world:height(_a.x, _a.z) + 0.9))
				_b:copy(P.pos)
				_b.y = _b.y + 1
				if _T(snap) then
					self.camPos:copy(_a)
					self.camLook:copy(_b)
				end
				self.camPos:lerp(_a, (1 - math.exp((-2.2 * dt))))
				self.camLook:lerp(_b, (1 - math.exp((-3 * dt))))
				fov = 52
			else
				ride = self.rig:ride(dt, snap)
				self.camPos:copy(self.rig.pos)
				fov = self.rig.fov
			end
		end
	end
	if ((asp < 1) and (not _T(demo))) then
		fov = (((2 * math.atan((math.tan(((fov * math.pi) / 360)) * math.min(1.45, (1 / (asp ^ 0.55)))))) * 180) / math.pi)
	else
		if (_T(demo) and (asp < 1)) then
			fov = fov * 1.12
		end
	end
	local V = self.vo
	local kv = (if _T(snap) then 1 else (1 - math.exp((-5 * dt))))
	V.x = V.x + ((vx - V.x) * kv)
	V.y = V.y + ((vy - V.y) * kv)
	if ((math.abs(V.x) + math.abs(V.y)) > 0.002) then
		c:setViewOffset(W, H, (V.x * W), (V.y * H), W, H)
	else
		do
			local _109 = c.view
			if _T((if _109 ~= nil then _109.enabled else nil)) then
				c:clearViewOffset()
			end
		end
	end
	local pov
	do
		local _110 = (ride == "pov")
		pov = (if _110 then _110 else (if _T(ride) then (rig.T.fp > 0.5) else ride))
	end
	c.near = (if _T(ride) then rig.near else 0.35)
	if ((_T(snap) or _T(demo)) or (_T(ride) and _T(rig.cut))) then
		self.view.cut = true
	end
	if (ride ~= self.lastRide) then
		if ((not _T(ride)) or (not _T(self.lastRide))) then
			snap = true
		end
		self.lastRide = ride
	end
	c.fov = (if ((_T(snap) or _T(demo)) or (_T(ride) and _T(rig.cut))) then fov else damp(c.fov, fov, (if (ride == "film") then 9 else (if (ride == "pov") then 6 else 4)), dt))
	c:updateProjectionMatrix()
	self.view.lens = (if _T(ride) then rig.lens else 0)
	self.view.pov = (if _T(pov) then 1 else 0)
	c.position:copy(self.camPos)
	c.up:set(0, 1, 0)
	if _T(ride) then
		c.quaternion:copy(rig.q)
		rig.look:copy(c.position):add(_a:set(0, 0, -6):applyQuaternion(rig.q))
		self.camLook:copy(rig.look)
	else
		c:lookAt(self.camLook)
	end
	self.shake = damp(self.shake, 0, 4.5, dt)
	local k = (((self.shake * 0.13) * S.camShake) * (if _T(pov) then 0.25 else (if (ride == "film") then 0.4 else 1)))
	local t = (self.time * 21)
	if (k > 0.0005) then
		c.position:add(_a:set((math.sin((t * 1.1)) * k), (math.sin(((t * 1.5) + 2)) * k), 0))
	end
	if _T(self.drop) then
		self:swoop(dt, c)
	end
	do
		local _111 = (if _T(pov) then ((((self.state == "ride") or (self.state == "countdown")) or (self.state == "paused")) or (self.state == "finish")) else pov)
		self.headless = (if _T(_111) then (c.position:distanceTo(rig.H.pos) < 0.45) else _111)
	end
	c:updateMatrixWorld()
end
local helpers = {fmtTime = fmtTime, fmtInt = fmtInt, WEATHERS = WEATHERS, TRICK_TIME = TRICK_TIME}
return {Game = Game, helpers = helpers}
