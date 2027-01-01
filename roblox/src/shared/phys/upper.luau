--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/upper.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _m1 = require(script.Parent["util"])
local _m2 = require(script.Parent["body"])
local DT = _m2.DT
local _m3 = require(script.Parent["math"])
local V = _m3.V
local _m4 = require(script.Parent["tune"])
local TUNE = _m4.TUNE
local _v = V()
local _a = V()
local _b = V()
local UpperBodyPhysics
UpperBodyPhysics = {}
UpperBodyPhysics.__index = UpperBodyPhysics
function UpperBodyPhysics.ctor(self, r)
	self.r = r
	self:reset()
end
function UpperBodyPhysics.new(...) local o = setmetatable({}, UpperBodyPhysics) UpperBodyPhysics.ctor(o, ...) return o end
function UpperBodyPhysics.reset(self)
	self.t = 0
end
function UpperBodyPhysics.ground(self, c, o)
	local r = self.r
	local k = TUNE
	local sp = c.sp
	local d = c.d
	local trav = c.trav
	local aero = (((sat(((r.ly - 0.25) * 1.6)) * smooth(8.5, 13, sp)) * (1 - r.crouch)) * (1 - (0.7 * smooth(0.2, 0.8, math.abs(r.phi)))))
	r.aero = r.aero + ((aero - r.aero) * 0.03)
	local push = ((sat(r.ly) * smooth(8.5, 6, sp)) * (1 - r.crouch))
	local ph
	do
		r.pushP = r.pushP + (DT * 5.2)
		local _5 = math.sin(r.pushP)
		c.ph = _5
		ph = _5
	end
	r.push = r.push + ((push - r.push) * 0.05)
	if ((r.push > 0.05) and (not _T(c.hold))) then
		_v:copy(r.f):multiplyScalar((((r.push * 300) * math.max(0, (ph + 0.35))) * (1 - (sp / 11))))
		r.B.tag = "kijki"
		r.B:force(1, _v)
		r.B.tag = "mięśnie"
	end
	r.sep = r.sep + ((((clamp(((-trav) - ((clamp((r.psiC * 0.2), -0.6, 0.6) * k.sepT) * r.hock)), -1.3, 1.3) * lerp(k.sepK, k.sepH, r.hock)) * smooth(1.5, 4, sp)) - r.sep) * k.sepF)
	local pv = r.phiRV
	for i = 0, 1 do
		local on = (if (((c.back == 1) and (math.abs(pv) > 0.8)) and (math.sign((-pv)) == (if _T(i) then 1 else -1))) then sat((math.abs(pv) * 0.4)) else 0)
		r.plant[i] = r.plant[i] + ((on - r.plant[i]) * (if (on > r.plant[i]) then 0.12 else 0.02))
	end
	r.bob = r.bob + ((clamp((r.vn * 0.06), -0.08, 0.08) - r.bob) * 0.06)
	local m = r.g0.ramp
	local lip = (if (_T(m) and (not _T(m.box))) then smooth(k.tkA, k.tkB, ((m.L - r.g0.u) / math.max(3, sp))) else 0)
	r.toss = (if (r.popT < 0.3) then 1 else (lip * k.tkW))
	local am = lerp(k.toG, 1, r.toss)
	local v = lerp(k.pvG, k.pvM, r.toss)
	local bend = ((r.ry * am) * (1 - ((lerp(0.5, 0.9, r.assist) * (1 - r.ext)) * sat((((r.th * math.sign(r.ry)) - 0.14) * 5)))))
	local base = ((lerp(lerp((k.pit0 + (sat(((sp - 8) / 18)) * 0.12)), k.tkP, r.aero), k.pit1, r.crouch) - (r.plow * 0.12)) + (r.push * (0.2 - (0.25 * ph))))
	local pit = ((base + (if (bend > 0) then (bend * 0.62) else (bend * 1.15))) - (r.ext * 0.3))
	local pel = (((k.pel0 + (r.crouch * 0.2)) + (if (bend > 0) then (bend * 0.3) else (bend * 0.55))) - (r.ext * 0.1))
	local pw = (math.min(1, (c.pr * 1.6)) * (1 - r.ext))
	r.pitC = self:lead(r.pitC, lerp(pit, (if (r.pr > 0) then k.prUn else k.prUb), pw), 0.14, v)
	r.pelC = self:lead(r.pelC, lerp(pel, (if (r.pr > 0) then k.prHn else k.prHb), pw), 0.14, v)
	r.tw = self:lead(r.tw, (((-r.rx) * 1.05) * lerp(k.twG, 1, r.toss)), 0.13, (v * 1.5))
	do
		local _6 = _arr({[0] = r.pelC, ((r.tw * 0.18) + (r.sep * k.sepP)), (r.phi * k.pelR), length = 3})
		local _7 = _arr({[0] = r.pitC, ((r.tw + r.sep) - (r.phiR * k.chY)), ((r.phi * k.chR) - (c.one * 0.1)), length = 3})
		local _8 = self:lead(r.look, 0.12, 0.07)
		r.look = _8
		local _9 = _arr({[0] = _8, ((((-r.lx) * 0.35) * d) + (r.tw * 0.35)), (r.phiR * 0.15), length = 3})
		local _10 = self:arms(r.phiR, ph, r.wob)
		o.pel = _6
		o.chest = _7
		o.head = _9
		o.hand = _10
	end
end
function UpperBodyPhysics.lead(self, x, to, g, v)
	if v == nil then
		v = TUNE.pvM
	end
	local m = (v * DT)
	do return ((if x ~= nil then x else to) + clamp(((to - (if x ~= nil then x else to)) * g), (-m), m)) end
end
function UpperBodyPhysics.arms(self, lean, ph, wb)
	local r = self.r
	local c = (r.crouch * (1 - r.ext))
	local t
	do
		self.t = self.t + DT
		t = self.t
	end
	do return (_arr({[0] = -1, 1, length = 2})):map(function(s, i)
		local inn = clamp(((-s) * lean), -0.8, 0.8)
		local pl = r.plant[i]
		local q = ((math.sin(((t * 1.9) + (i * 0.9))) * 0.5) + (math.sin(((t * 3.1) + (i * 2.3))) * 0.5))
		local x = ((0.42 + (math.abs(lean) * 0.06)) + (q * 0.012))
		local y = (((0.19 - (inn * 0.1)) + (q * 0.014)) - (r.bob * 0.5))
		local z = (-0.4 - (inn * 0.05))
		local function to(w, a, b, e)
			if (a ~= nil) then
				x = lerp(x, a, w)
			end
			if (b ~= nil) then
				y = lerp(y, b, w)
			end
			if (e ~= nil) then
				z = lerp(z, e, w)
			end
		end
		if (pl > 0.02) then
			to(pl, 0.36, 0.24, -0.56)
		end
		if (r.aero > 0.02) then
			to(r.aero, 0.17, 0.12, -0.5)
		end
		if (c > 0.02) then
			to(c, 0.34, 0.06, -0.1)
		end
		if (r.ext > 0.02) then
			to(r.ext, 0.42, 0.62, -0.42)
		end
		if (r.push > 0.03) then
			to(r.push, nil, (0.16 + (0.24 * ph)), (-0.18 - (0.32 * ph)))
		end
		if (r.plow > 0.03) then
			x = lerp(x, 0.48, (r.plow * 0.7))
		end
		if (r.hock > 0.03) then
			to(r.hock, 0.5, 0.32, nil)
		end
		if (wb > 0.03) then
			to(wb, 0.6, (0.42 + (0.3 * math.sin(((t * 11) + (i * 2.1))))), (-0.15 + (0.2 * math.cos(((t * 9) + i)))))
		end
		do return _arr({[0] = x, y, z, length = 3}) end
	end) end
end
function UpperBodyPhysics.takeoff(self, ld)
	local r = self.r
	local w = r.toss
	r.wind = 0
	if ((w < 0.02) or ((ld < 0.05) and (r.popT > 0.2))) then
		do return 0 end
	end
	local B = r.B
	local k = TUNE
	B:momentum()
	local g
	do
		if not _T(self.g) then
			self.g = {}
		end
		g = self.g
	end
	r.world:ground((B.com.x + (B.cv.x * 1.1)), (B.com.z + (B.cv.z * 1.1)), g)
	_a:set(g.nx, g.ny, g.nz)
	local turn = math.asin(clamp(_b:crossVectors(r.n, _a):dot(r.s), -1, 1))
	local ry = (if (math.abs(r.ry) > 0.2) then r.ry else 0)
	local rx = (if (math.abs(r.rx) > 0.2) then r.rx else 0)
	local zam = (1 - ((k.snap * (1 - r.snap)) * 0.6))
	local leg = (1 + (k.legY * clamp((r.lx * math.sign(rx)), -1, 1)))
	local N = math.max(200, r.load)
	local eP = (((((((-ry) * k.LP) * w) * zam) * r.trick) + (if _T(ry) then 0 else (turn * 9))) - B.L:dot(r.s))
	local eY = (((((((-rx) * k.LY) * w) * zam) * leg) * r.trick) - B.L:dot(r.n))
	local eR = (-B.L:dot(r.f))
	r.copT = clamp(((r.hc * math.tan(clamp(r.th, -0.9, 0.9))) + ((eP * k.thK) / N)), -0.6, 0.6)
	local cap = (math.min(N, 3200) * ld)
	local my = (cap * k.thY)
	r.wind = (math.abs(rx) * w)
	local function hill(x, ax) return (x * (1 - smooth(k.fv0, k.fv1, (B.o[1]:dot(ax) * math.sign(x))))) end
	_v:copy(r.n):multiplyScalar(hill(clamp(((eY * k.thG) * 1.5), (-my), my), r.n)):addScaledVector(r.s, hill(clamp((eP * k.thG), ((-cap) * k.thP), (cap * k.thP)), r.s)):addScaledVector(r.f, (if (_T(rx) or _T(ry)) then clamp((eR * 6), ((-cap) * 0.04), (cap * 0.04)) else 0))
	B:torque(1, _v, 0.45)
	B:torque(0, _v, 0.55)
	B:torque(14, _v, -0.5)
	B:torque(15, _v, -0.5)
	do return 1 end
end
return {UpperBodyPhysics = UpperBodyPhysics}
