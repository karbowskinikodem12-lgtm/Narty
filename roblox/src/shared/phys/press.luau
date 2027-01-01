--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/press.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _K1 = _arr({[0] = 0.3, 0.65, length = 2})
local _m1 = require(script.Parent["util"])
local _m2 = require(script.Parent["body"])
local DT = _m2.DT
local _m3 = require(script.Parent["math"])
local V = _m3.V
local _m4 = require(script.Parent["tune"])
local TUNE = _m4.TUNE
local _v = V()
local PressController
PressController = {}
PressController.__index = PressController
function PressController.ctor(self, r)
	self.r = r
	self.g = {}
	self:reset()
end
function PressController.new(...) local o = setmetatable({}, PressController) PressController.ctor(o, ...) return o end
function PressController.reset(self)
	self.k = 0
	self.near = 0
	self.free = 1
	self.old = 0
	self.pitch = 0
	self.trim = 0
	self.live = 0
	self.leg = 0
	self.rate = 0
end
function PressController.intent(self, c)
	local r = self.r
	local k = TUNE
	local W = r.world
	local m = _hypot(r.rx, r.ry)
	local a = (if (m > 0.05) then (m * smooth(0.3, 0.55, (math.abs(r.ry) / m))) else 0)
	do
		local _6 = self.k
		self.k = _6 + 1
		if (math.fmod(_6, 6) == 0) then
			local on = 0
			if ((_T(r.g0.ramp) and (not _T(r.g0.ramp.box))) and (not _T(r.g0.ramp.mound))) then
				on = 1
			else
				if (c.sp > 4) then
					local p = r.B.com
					local v = r.B.cv
					local _7 = JS.list(_K1)
					for _8 = 0, _7.length - 1 do
						local t = _7[_8]
						local m = W:ground((p.x + (v.x * t)), (p.z + (v.z * t)), self.g).ramp
						if ((_T(m) and (not _T(m.box))) and (not _T(m.mound))) then
							on = 1
						end
					end
				end
			end
			self.near = on
		end
	end
	self.free = self.free + (((if _T(self.near) then 0 else 1) - self.free) * 0.03)
	if (r.gndT > 0.1) then
		self.live = 1
	else
		if ((r.noT > 0.14) or _T(r.air)) then
			self.live = 0
		end
	end
	local ok = (if ((_T(self.live) and (r.popT > (k.popT + 0.1))) and (not _T(c.hold))) then 1 else 0)
	local want = ((((((((ok * smooth(k.pr0, k.pr1, a)) * math.sign(r.ry)) * lerp(k.prL, 1, r.crouch)) * self.free) * (1 - r.hock)) * (1 - r.plow)) * smooth(0.8, 2.5, c.sp)) * (1 - smooth(0.1, 0.35, ((-(r.th - (if _T(c.dec) then c.dec else 0))) * math.sign(r.ry)))))
	local w = (if (((want * r.pr) < 0) or (math.abs(want) < math.abs(r.pr))) then k.prV1 else lerp(k.prV0, k.prV2, c.own))
	r.prV = r.prV + ((((w * w) * (want - r.pr)) - ((2 * w) * r.prV)) * DT)
	r.pr = clamp((r.pr + (r.prV * DT)), -1, 1)
	if ((math.abs(r.pr) < 0.002) and (not _T(want))) then
		r.prV = 0
		r.pr = 0
	end
	local p
	do
		local _9 = math.abs(r.pr)
		c.pr = _9
		p = _9
	end
	local sg = math.sign(r.pr)
	local deep = smooth(0.4, 1, p)
	local own = (c.own * c.own)
	local lean = (lerp(lerp((if (sg > 0) then k.prN0 else k.prB0), (if (sg > 0) then k.prN else k.prB), deep), lerp((if (sg > 0) then k.prN2 else k.prB2), (if (sg > 0) then k.prN3 else k.prB3), deep), own) * smooth(0, 0.55, p))
	local up = ((((1 - own) * smooth(0.35, 0.6, p)) * lerp(k.prA0, k.prA1, deep)) * lerp(1, clamp((1 / (if (sg > 0) then r.k.flexF else r.k.flexR)), 0.6, 1.4), 0.5))
	self.trim = (if (p < 0.3) then (self.trim * 0.98) else clamp((self.trim + ((((up + (self.pitch * sg)) * k.prI) * DT) * (1 - smooth(0.06, 0.16, math.abs((r.th - r.prT)))))), -0.25, ((k.prIm * (1 - own)) + 0.01)))
	r.prT = (sg * (lean + (self.trim * smooth(0.2, 0.5, p))))
	self.leg = (if (c.pr > self.leg) then c.pr else math.max(c.pr, (self.leg - (DT * (if (_T(ok) and (a > k.pr0)) then k.prHo else 20)))))
	local on = (smooth(0.3, 0.7, p) * smooth(0.25, 0.6, math.abs(r.rx)))
	r.but = r.but + ((on - r.but) * (if (on > r.but) then 0.05 else k.buE))
	r.butW = ((-r.rx) * k.buW)
end
function PressController.turn(self, c)
	local r = self.r
	local k = TUNE
	local p = c.pr
	local tau = math.atan2(r.vs, r.vf)
	local half = (if (math.abs(tau) > (math.pi / 2)) then wrapPi((tau - math.pi)) else tau)
	local home = (clamp((((-half) * k.buH) - ((r.psiV * k.buD) * p)), (-k.buW), k.buW) * smooth(1.5, 4, c.sp))
	local w = lerp(home, r.butW, r.but)
	r.psiC = lerp(r.psiC, w, math.max(smooth(0.1, 0.5, p), r.but))
	c.psiW = w
end
function PressController.swing(self, c)
	local r = self.r
	local k = TUNE
	local b = (r.but * math.min(1, (c.pr * 2)))
	if ((b < 0.02) or (r.load < 80)) then
		do return end
	end
	local B = r.B
	local I = B:momentum(r.n)
	local m = ((math.min(r.load, 1400) * k.buT) * b)
	local T = clamp((((I * r.butW) - B.L:dot(r.n)) * k.buG), (-m), m)
	B.tag = "mięśnie"
	_v:copy(r.n):multiplyScalar(T)
	B:torque(1, _v, 0.45)
	B:torque(0, _v, 0.55)
	B:torque(14, _v, -0.5)
	B:torque(15, _v, -0.5)
end
function PressController.measure(self)
	local r = self.r
	_v:set(0, 0, -1):applyQuaternion(r.B.q[11])
	local s = math.asin(clamp(_v:dot(r.n), -1, 1))
	_v:set(0, 0, -1):applyQuaternion(r.B.q[12])
	s = ((s + math.asin(clamp(_v:dot(r.n), -1, 1))) * 0.5)
	local q = self.pitch
	self.pitch = self.pitch + ((s - q) * 0.2)
	self.rate = self.rate + ((((self.pitch - q) / DT) - self.rate) * 0.3)
end
function PressController.cop(self, c, base)
	local r = self.r
	local k = TUNE
	local p = math.min(1, (math.abs(r.pr) * 2.2))
	local h = r.hh
	if (p < 0.01) then
		do return base end
	end
	local e = ((r.th - c.dec) - r.prT)
	local x = (h * ((math.sin(clamp((r.th - c.dec), -1.2, 1.2)) + (k.prP * e)) + (k.prD * r.thV)))
	do return lerp(base, (clamp(x, k.prCb, k.prCf) * (1 - smooth(0.35, 0.65, ((-self.pitch) * math.sign(x))))), p) end
end
return {PressController = PressController}
