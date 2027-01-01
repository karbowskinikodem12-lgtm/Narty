--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/impact.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _m3 = require(script.Parent["body"])
local DT, P = _m3.DT, _m3.P
local function V() return THREE.Vector3.new() end
local c = V()
local h = V()
local d = V()
local SKIS = _arr({[0] = -0.88, -0.5, -0.1, 0.3, 0.64, length = 5})
local BODY = JS.concat(_arr({[0] = _arr({[0] = P.pelvis, 0.15, _arr({[0] = 0, 0, 0, length = 3}), length = 3}), length = 1}), _arr({[0] = _arr({[0] = P.chest, 0.17, _arr({[0] = 0, 0.05, 0, length = 3}), length = 3}), length = 1}), _arr({[0] = _arr({[0] = P.head, 0.14, _arr({[0] = 0, 0.04, 0, length = 3}), length = 3}), length = 1}), (_arr({[0] = 0, 1, length = 2})):flatMap(function(e) return _arr({[0] = _arr({[0] = (P.thighL + e), 0.08, _arr({[0] = 0, -0.21, 0, length = 3}), length = 3}), _arr({[0] = (P.shinL + e), 0.07, _arr({[0] = 0, -0.14, 0, length = 3}), length = 3}), _arr({[0] = (P.footL + e), 0.07, _arr({[0] = 0, 0.13, 0.03, length = 3}), length = 3}), length = 3}) end))
local POINTS = JS.concat(BODY:map(function(q) return JS.concat(q, _arr({[0] = false, length = 1})) end), (_arr({[0] = P.skiL, P.skiR, length = 2})):flatMap(function(i) return SKIS:map(function(z) return _arr({[0] = i, 0.05, _arr({[0] = 0, 0.011, z, length = 3}), true, length = 4}) end) end))
local KEEP = 0.35
local ImpactPhysics
ImpactPhysics = {}
ImpactPhysics.__index = ImpactPhysics
function ImpactPhysics.ctor(self, r)
	self.r = r
	self.v = V()
	self.n = V()
	self.up = V()
	self:reset()
end
function ImpactPhysics.new(...) local o = setmetatable({}, ImpactPhysics) ImpactPhysics.ctor(o, ...) return o end
function ImpactPhysics.reset(self)
	self.v:set(0, 0, 0)
	self.age = 0
	self.t = 9
	self.on = false
	self.hit = nil
	self.vn = 0
	self.sev = 0
	self.big = 1
	self.hard = 0
end
function ImpactPhysics.crash(self)
	self.hard = DT
end
function ImpactPhysics.check(self, list)
	local r = self.r
	local B = r.B
	local a = B.p[0]
	local v = self.v
	self.t = self.t + DT
	if (self.t > KEEP) then
		self.hit = nil
		self.hard = 0
	end
	local best = 0
	local at = nil
	local bn = 0
	local bs = 0
	local _4 = JS.list(list)
	for _5 = 0, _4.length - 1 do
		local o = _4[_5]
		if (((a.y - 1.2) > o.top) or (_hypot((a.x - o.x), (a.z - o.z)) > (o.r + 1.7))) then
			continue
		end
		local _6 = JS.list(POINTS)
		for _7 = 0, _6.length - 1 do
			local _8 = _6[_7]
			local i, R, q, ski = _8[0], _8[1], _8[2], _8[3]
			c:set(q[0], q[1], q[2]):applyQuaternion(B.q[i]):add(B.p[i])
			local step = (o.top - c.y)
			if (step < (if _T(ski) then 0.07 else ((-R) * 0.5))) then
				continue
			end
			local dx = (c.x - o.x)
			local dz = (c.z - o.z)
			local l = _hypot(dx, dz)
			if (l > ((o.r + R) + 0.04)) then
				continue
			end
			if (l > 0.05) then
				h:set((dx / l), 0, (dz / l))
			else
				h:set((-v.x), 0, (-v.z)):normalize()
			end
			local vn = (-v:dot(h))
			local k = sat(((v:length() - 4) / 12))
			local lim = ((if _T(ski) then (lerp(3.4, 1.5, k) * (if (step < 0.2) then 1.5 else 1)) else lerp(2.6, 1.1, k)) * r.k.stab)
			local s = (vn / lim)
			if ((vn > 0.3) and (s > best)) then
				best = s
				at = o
				bn = vn
				bs = step
				d:copy(h)
			end
		end
	end
	if (not _T(at)) then
		self.on = false
		self.age = 0
		if (self.t > 0.12) then
			v:copy(B.cv)
		end
		do return nil end
	end
	do
		self.age = self.age + DT
		if (self.age > 0.2) then
			v:copy(B.cv)
			self.sev = 0
		end
	end
	if ((not _T(self.hit)) or (best > self.sev)) then
		self.n:copy(d)
		self.vn = bn
		self.sev = best
		self.big = clamp(bs, 0.1, 1)
		self.up:copy(r.n)
	end
	self.hit = at
	self.t = 0
	self.on = true
	do return (if (best > 1) then at else nil) end
end
function ImpactPhysics.absorb(self)
	if ((not _T(self.hit)) or (self.t > KEEP)) then
		do return end
	end
	local B = self.r.B
	local v = B.cv
	local n = self.n
	local sp = self.v:length()
	local e = (v:dot(n) - math.min(0.5, (self.vn * 0.1)))
	if (e > 0) then
		B:nudge(n, ((-e) * 0.5))
	end
	local top = (math.max(0, self.v:dot(self.up)) + (if _T(self.hard) then math.min(1.8, (sp * 0.1)) else 0.5))
	local u = (v:dot(self.up) - top)
	if (u > 0) then
		B:nudge(self.up, ((-u) * 0.5))
	end
	if (_T(self.hard) and (self.hard < 0.14)) then
		self.hard = self.hard + DT
		B:nudge(v, (((-5.5 * DT) * self.big) * clamp((self.vn / 9), 0.15, 1)))
	end
end
return {ImpactPhysics = ImpactPhysics}
