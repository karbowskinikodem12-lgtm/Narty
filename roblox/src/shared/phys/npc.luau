--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/npc.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local FAR, ZERO
local THREE = require(script.Parent.THREE)
local _m2 = require(script.Parent["skier"])
local Skier, randomOutfit = _m2.Skier, _m2.randomOutfit
local _m3 = require(script.Parent["util"])
local rng, damp = _m3.rng, _m3.damp
local _m4 = require(script.Parent["effects"])
local Track = _m4.Track
local _f = THREE.Vector3.new()
local _s = THREE.Vector3.new()
local _u = THREE.Vector3.new()
local _m = THREE.Matrix4.new()
local _b = THREE.Vector3.new()
local _at = {}
local RIVALS = _arr({[0] = "M. Halny", "K. Turnia", "L. Śnieżyc", "A. Zamieć", "J. Perć", length = 5})
local Npc
Npc = {}
Npc.__index = Npc
function Npc.ctor(self, world, seed, race)
	if race == nil then
		race = false
	end
	self.world = world
	self.r = rng(seed)
	self.sk = Skier.new(randomOutfit(self.r, race), {lod = 1, cloth = (world.quality ~= "low"), cords = false})
	self.g = {}
	self.vy = 0
	self.y = 0
	self.z = 0
	self.x = 0
	self.up = THREE.Vector3.new(0, 1, 0)
	self.yaw = 0
	self.lean = 0
	self.air = false
	self.ph = (self:r() * 6.28)
	self.o = 0
	self.skip = 0
	self.fall = 0
	self.path = nil
end
function Npc.new(...) local o = setmetatable({}, Npc) Npc.ctor(o, ...) return o end
function Npc.place(self, d, o, sp, dt, camPos, spray)
	local c = (if _T(self.path) then self.path else self.world.course)
	local q = (if _T(c.at) then c:at(d, o, _at) else c.at)
	local x = (if _T(q) then q.x else (c:x(d) + o))
	local z = (if _T(q) then q.z else (-d))
	local g = self.world:ground(x, z, self.g)
	local dx = (x - self.x)
	local dz = (z - self.z)
	if (((dt > 0) and (sp > 0.5)) and (_hypot(dx, dz) < 6)) then
		local y = math.atan2((-dx), (-dz))
		local t = clamp(math.atan2(math.sin((y - self.yaw)), math.cos((y - self.yaw))), -1, 1)
		local old = self.yaw
		self.yaw = self.yaw + (t * math.min(1, (dt * 9)))
		self.lean = damp(self.lean, clamp(((((self.yaw - old) / dt) * sp) / 17), -0.8, 0.8), 5, dt)
	else
		self.yaw = c:yaw(d)
	end
	if _T(self.air) then
		self.vy = self.vy - (9.3 * dt)
		self.y = self.y + (self.vy * dt)
		if (self.y <= g.h) then
			self.y = g.h
			self.air = false
			self.comp = 1
		end
	else
		local v = (if (dt > 0) then ((g.h - self.y) / dt) else 0)
		if ((((dt > 0) and (self.vyG ~= nil)) and ((self.y - g.h) > 0.5)) and (sp > 5)) then
			self.air = true
			self.vy = clamp(self.vyG, -14, 9)
			self.y = self.y + (self.vy * dt)
		else
			self.vyG = v
			self.y = g.h
		end
	end
	self.x = x
	self.z = z
	self.comp = damp((if _T(self.comp) then self.comp else 0), 0, 5, dt)
	self.up:lerp(_u:set(g.nx, g.ny, g.nz), math.min(1, ((dt * 9) + (if _T(dt) then 0 else 1)))):normalize()
	local r = self.sk.root
	local dist = _hypot((camPos.x - x), (camPos.z - z))
	r.visible = (dist < 420)
	self.sk.mesh.castShadow = (dist < 70)
	if (not _T(r.visible)) then
		do return end
	end
	r.position:set(x, self.y, z)
	_f:set((-math.sin(self.yaw)), 0, (-math.cos(self.yaw)))
	_f:addScaledVector(self.up, (-_f:dot(self.up))):normalize()
	_s:crossVectors(_f, self.up):normalize()
	r.quaternion:setFromRotationMatrix(_m:makeBasis(_s, self.up, _b:copy(_f):negate()))
	self.sk.view.dist = (if (dist < 18) then 20 else 99)
	self.acc = ((if _T(self.acc) then self.acc else 0) + dt)
	do
		local _8 = (dist > 110)
		if _8 then
			local _7 = self.skip
			self.skip = _7 + 1
			_8 = (math.fmod(_7, 3) ~= 0)
		end
		if _8 then
			do return end
		end
	end
	local T = (self.fall > 0)
	if (dist < 260) then
		self.sk:pose(self.acc, {lean = self.lean, tuck = (sat(((sp - 17) / 8)) * (1 - math.abs(self.lean))), air = (if _T(self.air) then 1 else 0), comp = self.comp, brake = (if _T(self.brake) then self.brake else 0), push = (if (((sp > 0.3) and (sp < 5)) and (not _T(self.brake))) then 1 else 0), cheer = (if _T(self.cheer) then self.cheer else 0), steer = self.lean, crash = (if _T(T) then 0.8 else 0), limp = (if _T(T) then 0.7 else 0)}, sp)
	end
	self.acc = 0
	if ((((_T(spray) and (dist < 90)) and (not _T(self.air))) and (math.abs(self.lean) > 0.25)) and (math.random() < (dt * 40))) then
		spray:emit((x + (math.random() - 0.5)), (self.y + 0.1), z, (((_s.x * self.lean) * 5) + ((math.random() - 0.5) * 2)), (1 + (math.random() * 2)), ((_s.z * self.lean) * 5), 0.42, 0.8, 0.4)
	end
end
function Npc.dispose(self)
	self.sk:dispose()
	do
		local _9 = self.tr
		if _9 ~= nil then
			_9:dispose()
		end
	end
end
local Crowd
Crowd = {}
Crowd._get = {}
Crowd.__index = function(o, k) local g = Crowd._get[k] if g then return g(o) end return Crowd[k] end
function Crowd.ctor(self, scene, world)
	self.scene = scene
	self.world = world
	self.list = _arr({length = 0})
	self.rivals = _arr({length = 0})
	self.ghost = nil
end
function Crowd.new(...) local o = setmetatable({}, Crowd) Crowd.ctor(o, ...) return o end
function Crowd.clear(self)
	local _10 = JS.list(JS.concat(self.list, self.rivals))
	for _11 = 0, _10.length - 1 do
		local n = _10[_11]
		n:dispose()
	end
	do
		local _12 = self.ghost
		if _12 ~= nil then
			_12.sk:dispose()
		end
	end
	self.list = _arr({length = 0})
	self.rivals = _arr({length = 0})
	self.ghost = nil
end
function Crowd.addLeisure(self, n, from)
	if from == nil then
		from = 0
	end
	if _T(self.world.open) then
		for i = 0, n - 1 do
			local p = Npc.new(self.world, ((4518 * 31) + (i * 7)))
			self.scene:add(p.sk.root)
			if (i < 5) then
				p.tr = Track.new(self.scene, 220)
			end
			p.wait = (i * 0.25)
			p.sk.root.visible = false
			p.z = 1000000000
			p.x = 1000000000
			self.list:push(p)
		end
		do return end
	end
	for i = 0, n - 1 do
		local p = Npc.new(self.world, ((self.world.def.seed * 31) + (i * 7)))
		self.scene:add(p.sk.root)
		if (i < 5) then
			p.tr = Track.new(self.scene, 220)
		end
		self:respawn(p, ((from + 30) + ((i / n) * (self.world.course.len * 0.8))))
		self.list:push(p)
	end
end
function Crowd.respawn(self, p, d)
	local w = self.world.course
	p.path = p.r:pick(w.routes)
	p.d = clamp(d, 5, (w.len - 20))
	p.base = p.r:range(-0.7, 0.7)
	p.amp = p.r:range(0.12, 0.42)
	p.wave = p.r:range(36, 62)
	p.v = (p.r:range(6.5, 13.5) + (w.def.steep * 0.12))
	p.sp = p.v
	p.fall = 0
	do
		local _13 = p.tr
		if _13 ~= nil then
			_13:lift()
		end
	end
	p.air = false
	p.vyG = nil
	p:place(p.d, self:off(p), 0, 0, FAR)
end
function Crowd.off(self, p)
	local w = ((if _T(p.path) then p.path else self.world.course):half(p.d) - 1.8)
	do return (clamp((p.base + (math.sin((((p.d / p.wave) * 6.283) + p.ph)) * p.amp)), -0.95, 0.95) * w) end
end
function Crowd.addRivals(self, times)
	local c = self.course
	local N = math.floor((c.len + 160))
	local T = JS.typed(N)
	local v = 1
	local t = 0
	for d = 1, N - 1 do
		local a = ((((((9.81 * c:slope(d)) - 0.42) - ((v * v) * 0.0031)) - ((math.abs((c:dx((d + 5)) - c:dx((d - 5)))) * v) * 0.55)) + (if (v < 8) then 3 else 0)) - (if (d > (c.len + 20)) then 4.5 else 0))
		v = math.max(1.5, math.sqrt(math.max(1, ((v * v) + (2 * a)))))
		t = t + (1 / v)
		T[d] = t
	end
	self.prof = T
	local tot = T[math.floor(c.len)]
	times:forEach(function(time, i)
		local p
		do
			local _16 = self.world
			local _17 = ((900 + self.world.def.seed) + (i * 13))
			local _14 = self.world.track
			local _15 = (if _14 ~= nil then _14.def else nil)
			p = Npc.new(_16, _17, (not _T((if _T(_15) then _15 else self.world.def).free)))
		end
		p.name = RIVALS[i]
		p.path = self.world.track
		p.k = (time / tot)
		p.finish = time
		p.lane = (_arr({[0] = -0.8, 0.52, -0.52, 0.8, -0.27, length = 5}))[math.fmod(i, 5)]
		p.d = 0
		p.sp = 0
		p.amp = p.r:range(0.08, 0.2)
		p.wave = p.r:range(110, 170)
		p.tr = Track.new(self.scene, 260)
		self.scene:add(p.sk.root)
		p:place(1, self:lane(p), 0, 0, FAR)
		self.rivals:push(p)
	end)
end
function Crowd.lane(self, p)
	local c = self.course
	local w = (c:half(p.d) - 2)
	local k = sat((p.d / 160))
	local o = lerp(p.lane, (((p.lane * 0.45) + (math.sin((((p.d / p.wave) * 6.283) + p.ph)) * p.amp)) - (clamp((c:dx((p.d + 25)) - c:dx(p.d)), -0.5, 0.5) * -0.8)), k)
	do return (clamp(o, -0.9, 0.9) * w) end
end
function Crowd._get.course(self)
	do return (if _T(self.world.track) then self.world.track else self.world.course) end
end
function Crowd.addGhost(self, cfg, data)
	local sk = Skier.new(cfg, {ghost = true})
	self.scene:add(sk.root)
	self.ghost = {sk = sk, data = data}
end
function Crowd.roam(self, dt, cam, spray)
	local R = self.world.relief
	local at = (if _T(self.focus) then self.focus else cam)
	local _18 = JS.list(self.list)
	for _19 = 0, _18.length - 1 do
		local p = _18[_19]
		local W = p.path
		local q = _hypot((p.x - at.x), (p.z - at.z))
		if ((_T(W) and (p.d < (W.len - 12))) and (q < 460)) then
			if (p.fall > 0) then
				p.fall = p.fall - dt
				p.sp = damp(p.sp, 0, 3, dt)
			else
				p.sp = damp(p.sp, ((p.v * clamp((0.55 + (W:slope(p.d) * 1.7)), 0.45, 1.5)) * (1 + (math.sin(((p.d / 40) + p.ph)) * 0.12))), 0.8, dt)
			end
			p.d = p.d + ((p.sp * 0.95) * dt)
			local o = self:off(p)
			p:place(p.d, (o + self:dodge(W, p.d, o)), p.sp, dt, cam, spray)
			self:trail(p)
			continue
		end
		p.path = nil
		p.sk.root.visible = false
		p.z = 1000000000
		p.x = 1000000000
		do
			local _20 = p.tr
			if _20 ~= nil then
				_20:lift()
			end
		end
		do
			p.wait = p.wait - dt
			if (p.wait > 0) then
				continue
			end
		end
		p.wait = (1 + (p:r() * 2))
		local a = (p:r() * 6.28)
		local r = p.r:range(90, 330)
		local n = R:near((at.x + (math.cos(a) * r)), (at.z + (math.sin(a) * r)))
		local w = n.way
		if ((not _T(w)) or (n.t > 70)) then
			continue
		end
		local s = (n.s + p.r:range(-30, 30))
		if ((s < 15) or (s > (w.len - 80))) then
			continue
		end
		local e = w:at(s, 0, _at)
		if (_hypot((e.x - at.x), (e.z - at.z)) < 70) then
			continue
		end
		p.path = w
		p.d = s
		p.base = p.r:range(-0.7, 0.7)
		p.amp = p.r:range(0.12, 0.42)
		p.wave = p.r:range(36, 62)
		p.v = p.r:range(8, 14)
		p.sp = p.v
		p.fall = 0
		p.air = false
		p.vyG = nil
		p:place(p.d, self:off(p), 0, 0, FAR)
	end
end
function Crowd.dodge(self, W, d, o)
	if (W.kind ~= "park") then
		do return 0 end
	end
	local _21 = JS.list(W.def.set)
	for _22 = 0, _21.length - 1 do
		local _23 = _21[_22]
		local s, c, type = _23[0], _23[1], _23[2]
		if ((((d > (s - 22)) and (d < (s + 30))) and (type ~= "pipe")) and (math.abs((o - c)) < 7)) then
			do return (((if (o < c) then -1 else 1) * (7 - math.abs((o - c)))) * smooth((s - 22), (s - 4), d)) end
		end
	end
	do return 0 end
end
function Crowd.update(self, dt, t, playerD, cam, spray, racing)
	if _T(self.world.open) then
		self:roam(dt, cam, spray)
	else
		local _24 = JS.list(self.list)
		for _25 = 0, _24.length - 1 do
			local p = _24[_25]
			if (((p.d > (self.world.course.len + 25)) or (p.d < (playerD - 170))) or (p.d > (playerD + 620))) then
				local ahead = (playerD + p.r:range(180, 420))
				if (ahead < (self.world.course.len - 60)) then
					self:respawn(p, ahead)
				else
					if (p.d > (self.world.course.len + 25)) then
						self:respawn(p, p.r:range(10, math.max(30, (self.world.course.len * 0.4))))
					end
				end
			end
			if (p.fall > 0) then
				p.fall = p.fall - dt
				p.sp = damp(p.sp, 0, 3, dt)
			else
				p.sp = damp(p.sp, (p.v * ((0.8 + (math.sin(((p.d / 40) + p.ph)) * 0.12)) + (self.world.course:slope(p.d) * 0.9))), 0.8, dt)
			end
			p.d = p.d + ((p.sp * 0.92) * dt)
			p:place(p.d, self:off(p), p.sp, dt, cam, spray)
			self:trail(p)
		end
	end
	local _26 = JS.list(self.rivals)
	for _27 = 0, _26.length - 1 do
		local p = _26[_27]
		if _T(racing) then
			local T = self.prof
			local i = math.floor(p.d)
			while ((i < (T.length - 2)) and ((T[(i + 1)] * p.k) < t)) do
				i += 1
			end
			local a = (T[i] * p.k)
			local b = (T[(i + 1)] * p.k)
			local d = math.min((T.length - 2), (i + sat(((t - a) / (b - a)))))
			p.sp = (if (dt > 0) then lerp(p.sp, ((d - p.d) / dt), 0.2) else 0)
			p.d = d
			p.brake = (if ((d > (self.course.len + 30)) and (p.sp > 1)) then 1 else 0)
			p.cheer = (if (d > (self.course.len + 90)) then 1 else 0)
		end
		p:place(p.d, self:lane(p), p.sp, dt, cam, spray)
		self:trail(p)
	end
	if _T(self.ghost) then
		local _28 = self.ghost
		local sk = _28.sk
		local data = _28.data
		local R = (if _T(self.world.open) then self.world.relief else ZERO)
		local i = (t * 10)
		local k = math.floor(i)
		if ((t < 0) or ((((k + 1) * 4) + 3) >= data.length)) then
			sk.root.visible = false
		else
			sk.root.visible = true
			local f = (i - k)
			local a = (k * 4)
			local y = data[(a + 3)]
			local yy = data[(a + 7)]
			sk.root.position:set((lerp(data[a], data[(a + 4)], f) - R.ox), lerp(data[(a + 1)], data[(a + 5)], f), (lerp(data[(a + 2)], data[(a + 6)], f) - R.oz))
			sk.root.rotation:set(-0.25, (y + (math.atan2(math.sin((yy - y)), math.cos((yy - y))) * f)), 0, "YXZ")
			sk:pose(dt, {lean = clamp(((yy - y) * 3), -0.7, 0.7), tuck = 0.6}, 20)
		end
	end
end
function Crowd.trail(self, p)
	if (not _T(p.tr)) then
		do return end
	end
	if (_T(p.air) or (p.sp < 0.5)) then
		do return p.tr:lift() end
	end
	local c = math.cos(p.yaw)
	local s = math.sin(p.yaw)
	p.tr:add(p.x, p.y, p.z, c, 0, (-s), (0.2 + (math.abs(p.lean) * 0.12)), 0.7)
end
function Crowd.position(self, d)
	do return (1 + self.rivals:filter(function(p) return (p.d > d) end).length) end
end
function Crowd.setLight(self, l)
	local _29 = JS.list(self.list)
	for _30 = 0, _29.length - 1 do
		local n = _29[_30]
		n.sk:setLight(l)
	end
	local _31 = JS.list(self.rivals)
	for _32 = 0, _31.length - 1 do
		local n = _31[_32]
		n.sk:setLight(l)
	end
end
ZERO = {ox = 0, oz = 0}
FAR = THREE.Vector3.new(0, 100000, 1000000)
return {RIVALS = RIVALS, Crowd = Crowd}
