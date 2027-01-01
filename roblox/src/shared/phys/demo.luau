--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/demo.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _m2 = require(script.Parent["util"])
local damp = _m2.damp
local _m3 = require(script.Parent["input"])
local idle = _m3.idle
local _m4 = require(script.Parent["dev"])
local stunt = _m4.stunt
local _m5 = require(script.Parent["data"])
local ASSIST = _m5.ASSIST
local TRICKS = _arr({[0] = _arr({[0] = 1, 0, nil, length = 3}), _arr({[0] = 0, 2, {grabR = 1, ly = -1}, length = 3}), _arr({[0] = 0, 0, {grabL = 1, lx = 1}, length = 3}), _arr({[0] = 0, 3, nil, length = 3}), _arr({[0] = -1, 0, nil, length = 3}), _arr({[0] = 0, 2, {grabR = 1}, length = 3}), _arr({[0] = 0, 0, {grabL = 1, grabR = 1}, length = 3}), _arr({[0] = 2, 0, nil, length = 3}), length = 8})
local SHOTS = _arr({[0] = "orbit", "valley", "side", "orbit", "low", length = 5})
local _a = THREE.Vector3.new()
local _b = THREE.Vector3.new()
local Demo
Demo = {}
Demo.__index = Demo
function Demo.ctor(self, game)
	self.g = game
	self.n = 0
	self.pos = THREE.Vector3.new()
	self.look = THREE.Vector3.new()
	self.fov = 45
end
function Demo.new(...) local o = setmetatable({}, Demo) Demo.ctor(o, ...) return o end
function Demo.start(self)
	local w = self.g.world
	local P = self.g.player
	local c = w.course
	local L = w.ramps:filter(function(r) return (((((not _T(r.box)) and (not _T(r.mound))) and (r.H > 1.5)) and (r.d > 90)) and (r.d < (c.len - 220))) end)
	local r
	do
		local _6 = (if _T(L.length) then L else w.ramps)[math.fmod(self.n, math.max(1, L.length))]
		self.r = _6
		r = _6
	end
	if _T(w.open) then
		self.r = nil
		P:spawn(0, 0)
		P:park("still")
		P:present(0.016)
		self.t = 0
		self.snap = true
		local _7 = JS.list(self.g.tracks)
		for _8 = 0, _7.length - 1 do
			local t = _7[_8]
			t:lift()
		end
		do return end
	end
	if (not _T(r)) then
		P:spawn(60, 0)
		self.t = 0
		do return end
	end
	self.trick = TRICKS[math.fmod(self.n, TRICKS.length)]
	self.shot = SHOTS[math.fmod(self.n, SHOTS.length)]
	self.n += 1
	local d = (r.d - 46)
	P:setSkis("s3")
	P.assist = ASSIST.high
	P.trickSens = 1
	P.sens = 1
	P.finished = false
	P:place(lerp(c:x(d), r.x, 0.8), (-d), math.atan2((-(r.x - lerp(c:x(d), r.x, 0.8))), 46), 15.5)
	self.t = 0
	self.landed = 0
	self.snap = true
	local _9 = JS.list(self.g.tracks)
	for _10 = 0, _9.length - 1 do
		local t = _9[_10]
		t:lift()
	end
end
function Demo.input(self)
	local P = self.g.player
	local R = P.rider
	local r = self.r
	local d = (-P.pos.z)
	local i = idle()
	if (not _T(r)) then
		do return i end
	end
	local _11 = self.trick
	local f, s, g = _11[0], _11[1], _11[2]
	if _T(R.air) then
		stunt(R, P, i, f, s, g)
		do return i end
	end
	local u = (d - r.d)
	local past = (u > (r.L + 1))
	local td = (if _T(past) then (d + 24) else (r.d + r.L))
	local x = (if _T(past) then self.g.world.course:x((d + 24)) else r.x)
	i.lx = clamp((wrapPi((math.atan2((x - P.pos.x), (td - d)) - math.atan2(P.vel.x, (-P.vel.z)))) * (if _T(past) then 1.6 else 3.4)), -1, 1)
	if (not _T(past)) then
		i.crouch = (if ((u > -14) and (u < (r.L - 2.8))) then 1 else 0)
		if (u > (r.L - 6)) then
			i.ry = (-math.sign(f))
			i.rx = math.sign(s)
		end
	end
	do return i end
end
function Demo.step(self, dt)
	local P = self.g.player
	self.t = self.t + dt
	if _T(self.g.world.open) then
		do return 1 end
	end
	do
		local _21 = ((not _T(P.air)) and (self.t > 1))
		if _21 then
			local _20 = (-P.pos.z)
			local _17 = self.r
			local _19 = (if _17 ~= nil then _17.d else nil)
			local _18 = self.r
			_21 = (_20 > (_19 + (if _18 ~= nil then _18.L else nil)))
		end
		if _21 then
			self.landed = self.landed + dt
		end
	end
	if (((self.landed > 2) or (self.t > 13)) or (not _T(self.r))) then
		self.landed = -9
		self.g.ui:cut(function()
			if (self.g.state == "menu") then
				self:start()
			end
		end)
	end
	do return (if _T(P.air) then lerp(1, 0.4, smooth(0.02, 0.22, P.airT)) else (if (self.landed > 0) then 0.75 else 1)) end
end
function Demo.camera(self, dt)
	local P = self.g.player
	local r = self.r
	local w = self.g.world
	local t = self.g.time
	if _T(w.open) then
		local a = (((P.yaw + math.pi) + 0.5) + (math.sin((self.t * 0.05)) * 0.5))
		self.pos:set((P.pos.x + (math.sin(a) * 8.5)), (P.pos.y + 2.4), (P.pos.z + (math.cos(a) * 8.5)))
		self.pos.y = math.max(self.pos.y, (w:height(self.pos.x, self.pos.z) + 1.2))
		self.look:copy(P.pos)
		self.look.y = self.look.y + 1.5
		self.fov = 50
		do return end
	end
	if (not _T(r)) then
		do return end
	end
	local s = math.sin(r.yaw)
	local c = math.cos(r.yaw)
	local function at(u, v, h)
		local x = ((r.x - (s * u)) + (c * v))
		local z = ((r.z - (c * u)) - (s * v))
		do return _a:set(x, (w:height(x, z) + h), z) end
	end
	local e = (if (r.o > 0) then -1 else 1)
	local fov = 44
	if (self.shot == "valley") then
		at(((r.L - 5.5) + (sat((self.t / 6)) * 2)), (e * ((r.W / 2) + 2.6)), (r.H + 0.9))
		fov = 50
	else
		if (self.shot == "side") then
			at((r.L + 9), (e * 11.5), 2.4)
			fov = 46
		else
			if (self.shot == "low") then
				at((r.L + 27), (e * 5), 1.1)
				fov = 36
			else
				local h = math.atan2((-P.vel.x), (-P.vel.z))
				local a = (h + (e * (1.15 - (self.t * 0.3))))
				local q = 5.8
				_a:set((P.pos.x + (math.sin(a) * q)), (P.pos.y + 0.75), (P.pos.z + (math.cos(a) * q)))
				_a.y = math.max(_a.y, (w:height(_a.x, _a.z) + 0.7))
				_b.y = _b.y + 0.5
				fov = 54
			end
		end
	end
	_b:copy(P.pos)
	_b.y = _b.y + 0.85
	if (self.shot ~= "orbit") then
		_b:addScaledVector(P.vel, 0.05)
	end
	local q = _a:distanceTo(_b)
	if (self.shot ~= "orbit") then
		fov = clamp((fov * ((15 / math.max(9, q)) ^ 0.45)), 26, 56)
	end
	if _T(self.snap) then
		self.pos:copy(_a)
		self.look:copy(_b)
		self.fov = fov
		self.snap = false
	else
		local k = (1 - math.exp(((-(if (self.shot == "orbit") then 7 else 3)) * dt)))
		if (self.shot == "orbit") then
			local m = _b:clone():sub((if _T(self.lastB) then self.lastB else _b))
			self.pos:add(m)
			self.look:add(m)
		end
		self.pos:lerp(_a, k)
		self.look:lerp(_b, (1 - math.exp((-16 * dt))))
		self.fov = damp(self.fov, fov, 2.5, dt)
	end
	if not _T(self.lastB) then
		self.lastB = THREE.Vector3.new()
	end
	self.lastB:copy(_b)
	self.pos.x = self.pos.x + (math.sin((t * 0.7)) * 0.003)
	self.pos.y = self.pos.y + (math.sin((t * 0.93)) * 0.003)
end
return {Demo = Demo}
