--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/legs.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local DT, TOTAL = _m2.DT, _m2.TOTAL
local _m3 = require(script.Parent["math"])
local V, Q = _m3.V, _m3.Q
local _m4 = require(script.Parent["tune"])
local TUNE = _m4.TUNE
local _v = V()
local _w = V()
local _r = V()
local _x = V()
local _y = V()
local _z = V()
local _e = V()
local _q = Q()
local _q2 = Q()
local LegPhysics
LegPhysics = {}
LegPhysics.__index = LegPhysics
function LegPhysics.ctor(self, r)
	self.r = r
	self:reset()
end
function LegPhysics.new(...) local o = setmetatable({}, LegPhysics) LegPhysics.ctor(o, ...) return o end
function LegPhysics.reset(self)
	self.tdv0 = 0
	self.hi = 0
	self.tw = 0
	self.tb = 0
	self.w = 0
	self.b = 0
	self.k = 0
	self.tam = 0
	self.tdv = 0
	self.tdh = 0
	self.am = 0
	self.dv = 0
	self.dh = 0
	self.tds = 0
	self.ds = 0
	self.g = {}
end
function LegPhysics.look(self)
	local r = self.r
	local W = r.world
	local c = r.B.com
	local vx = r.B.cv.x
	local vz = r.B.cv.z
	local vh = _hypot(vx, vz)
	local g = self.g
	do
		local _6 = self.k
		self.k = _6 + 1
		if (math.fmod(_6, 4) == 0) then
			local dh = 0
			local dv = 0
			local am = 0
			local ds = 0
			local b_ = 0
			local w_ = 0
			if (((vh > 3) and (not _T(r.air))) and (not (_T(r.g0.ramp) and (r.g0.u > -3)))) then
				local st = clamp((vh * TUNE.lkT), 1, 3)
				local ux = ((vx / vh) * st)
				local uz = ((vz / vh) * st)
				local S = 0
				local Sx = 0
				local h0 = 0
				local h1 = 0
				local hm = 0
				local off = 0
				for i = -2, 2 do
					W:ground(((c.x + ((vx * self.hi) * TUNE.lkL)) + (ux * i)), ((c.z + ((vz * self.hi) * TUNE.lkL)) + (uz * i)), g)
					if _T(g.ramp) then
						off = 1
					end
					local h = g.h
					S = S + h
					Sx = Sx + (h * i)
					if (i == 0) then
						hm = h
					end
					if (i == -1) then
						h0 = h
					end
					if (i == 1) then
						h1 = h
					end
				end
				local b = ((Sx / 10) / st)
				local bl = ((h1 - h0) / (2 * st))
				local ny = r.n.y
				dh = (if _T(off) then 0 else ((hm - (S / 5)) * ny))
				dv = (if _T(off) then 0 else clamp((((bl - b) * vh) * ny), -2.5, 2.5))
				local w = (1 - smooth(0.16, 0.3, math.abs(dh)))
				dh = dh * w
				dv = dv * w
				b_ = b
				w_ = (if _T(off) then 0 else w)
				am = math.abs(dh)
				ds = (if _T(off) then 0 else (((((-((r.n.x * vx) + (r.n.z * vz))) / vh) / ny) - b) * w))
			end
			self.tb = b_
			self.tw = w_
			self.tdh = dh
			self.tdv0 = dv
			self.tam = am
			self.tds = ds
			self.hx = (if (vh > 1) then (vx / vh) else 0)
			self.hz = (if (vh > 1) then (vz / vh) else 0)
		end
	end
	self.hi = smooth(TUNE.lkA, TUNE.lkB, vh)
	self.w = self.w + ((self.tw - self.w) * 0.2)
	self.b = (if (self.w > 0.02) then (self.b + ((self.tb - self.b) * 0.2)) else self.tb)
	if (self.hi > 0) then
		self.tdv = lerp(self.tdv0, (clamp(((((-((r.n.x * vx) + (r.n.z * vz))) / r.n.y) - (self.b * vh)) * r.n.y), -2.5, 2.5) * self.w), self.hi)
	else
		self.tdv = self.tdv0
	end
	self.ds = self.ds + ((self.tds - self.ds) * 0.2)
	self.dh = self.dh + ((self.tdh - self.dh) * 0.2)
	self.dv = self.dv + ((self.tdv - self.dv) * lerp(0.2, 1, self.hi))
	self.am = self.am + ((self.tam - self.am) * (if (self.tam > self.am) then 0.05 else 0.006))
end
function LegPhysics.dip(self)
	do return (self.dh * self.hi) end
end
function LegPhysics.level(self)
	local n = self.r.n
	local f = self.r.f
	local a = (self.ds * TUNE.lkP)
	if (not _T(a)) then
		do return 0 end
	end
	local x = ((n.x / n.y) + (a * self.hx))
	local z = ((n.z / n.y) + (a * self.hz))
	do return clamp(math.atan2((((x * f.x) + f.y) + (z * f.z)), (((x * n.x) + n.y) + (z * n.z))), -0.25, 0.25) end
end
function LegPhysics.height(self, c)
	local r = self.r
	local k = TUNE
	local ext
	do
		local _7 = (if (r.popT < k.popT) then 1 else 0)
		c.ext = _7
		ext = _7
	end
	local sl = math.abs(math.sin(r.phi))
	local pw = math.min(1, (math.max(c.pr, r.weight.leg) * 1.6))
	local pl = ((if (r.pr > 0) then k.prLn else k.prLb) - (r.crouch * k.prLc))
	r.ext = r.ext + ((ext - r.ext) * 0.2)
	local L = (if _T(ext) then 0.808 else lerp(((lerp(lerp(((k.L0 - (sat(((c.sp - 8) / 18)) * k.Lv)) + (sl * k.Ls)), k.tkL, r.aero), (k.Lc + (sl * 0.12)), r.crouch) - (r.plow * 0.02)) - (if (r.ly > 0) then (((r.ly * k.knF) * (1 - r.aero)) * (1 - r.crouch)) else 0)), pl, pw))
	r.H = r.H + ((math.min(L, (if _T(ext) then 0.808 else 0.785)) - r.H) * (1 - math.exp(((-(if _T(ext) then 60 else 10)) * DT))))
end
function LegPhysics.push(self, c)
	local r = self.r
	local k = TUNE
	local B = r.B
	local e = c.e
	local ev = c.ev
	local one = c.one
	local gn = c.g0
	local ext = c.ext
	local yT = (r.tcom.y + (r.yLeg - r.hipT))
	local Y0 = r.Y
	local up = lerp(k.rise, k.riseT, sat((math.abs(r.phiRV) / 1.5)))
	local aY = 0
	if _T(ext) then
		r.Y = yT
		r.Yv = r.Yv + ((clamp(((r.Y - Y0) / DT), -3, 1.5) - r.Yv) * 0.1)
	else
		local v0 = r.Yv
		r.Yv = clamp((v0 + (clamp((k.yW * ((k.yW * (yT - Y0)) - (2 * v0))), (-k.yAd), k.yAu) * DT)), -5, up)
		aY = ((r.Yv - v0) / DT)
		r.Y = (Y0 + (r.Yv * DT))
	end
	if (((not _T(ext)) and (r.gndT < 0.5)) and (r.Y > (r.hc + k.yLg))) then
		r.Y = (r.hc + k.yLg)
		r.Yv = math.min(r.Yv, math.max(0, r.vn))
		aY = 0
	end
	local on = (k.lkK * (1 - (r.crouch * 0.5)))
	local vn = ((r.vn + (self.dv * on)) - (r.Yv * k.yFF))
	local w = k.legW
	local A = (if _T(ext) then (gn + (clamp(((((k.popV * r.k.power) * lerp(k.popV0, 1, (if _T(r.popK) then r.popK else 0))) - r.vn) * k.popG), 0, k.popA) * sat(((r.kmin - 0.12) * 6)))) else clamp(((((gn + ((aY * k.yFA) * smooth(0.25, 0.7, r.gndT))) + ((w * w) * (((r.Y - (k.lkY * math.min(0.12, self.am))) - r.hc) - (self.dh * on)))) - ((k.legZ * w) * vn)) - ((k.prU * math.max(0, (r.vn - k.prUv))) * math.min(1, (r.weight.leg * 2)))), (k.nMin * gn), k.legA))
	local tot = ((((A * (1 - (r.cross * k.xA))) * TOTAL) * 0.94) / math.max(0.55, math.cos(r.phi)))
	if _T(r.thr) then
		local _8 = r.ski
		local L, D = _8[0], _8[1]
		local cp = (((L.cop * L.load) + (D.cop * D.load)) / math.max(1, (L.load + D.load)))
		tot = tot * (1 - ((0.85 * sat(((math.abs((cp - r.copT)) - 0.16) * 6))) * (1 - (k.prX * math.min(1, (c.pr * 2))))))
	end
	local wide = (0.35 / math.max(0.3, _v:copy(B.p[12]):sub(B.p[11]):length()))
	local q = clamp((((0.5 + (clamp(r.phi, -0.7, 0.7) * k.sh0)) + (((((c.acc * c.le) / math.max(4, c.gn)) * k.shF) * wide) * 2.86)) + clamp((((((e * k.share) + (ev * k.shareD)) * lerp(1, k.stS, c.str)) * lerp(1, k.plSh, r.plow)) * wide), (-k.shM), k.shM)), 0.04, 0.96)
	if (one > 0.3) then
		q = lerp(q, 0, sat(((one * 2) - 0.6)))
	else
		if (one < -0.3) then
			q = lerp(q, 1, sat((((-one) * 2) - 0.6)))
		end
	end
	if (_T(c.pr) and (not _T(one))) then
		q = lerp(q, 0.5, (k.prS * math.min(1, (c.pr * 1.5))))
	end
	r.share = r.share + ((q - r.share) * 0.12)
	tot = math.max(0, tot)
	r.legF[1] = (if (one > 0.5) then -1 else (tot * r.share))
	r.legF[0] = (if (one < -0.5) then -1 else (tot * (1 - r.share)))
end
function LegPhysics.pair(self)
	local r = self.r
	if (_T(r.limp) or _T(r.air)) then
		do return end
	end
	local B = r.B
	local k = TUNE
	local S = r.ski
	local s = r.s
	local n = r.n
	local f = r.f
	local T = _r:copy(r.tp[12]):sub(r.tp[11])
	local d = _v:copy(B.p[12]):sub(B.p[11])
	local w = _w:copy(B.v[12]):sub(B.v[11])
	local m = 3.6
	local F = _z:set(0, 0, 0)
	local function pull(u, want, om, max) return F:addScaledVector(u, clamp(((m * om) * ((om * (want - d:dot(u))) - (1.8 * w:dot(u)))), (-max), max)) end
	pull(s, T.x, k.pS, k.pSm)
	pull(f, (-T.z), k.pF, k.pFm)
	local lite = 0
	for e = 0, 1 do
		local L = ((sat((1 - (S[e].load / 120))) * sat((S[(1 - e)].loadS / 200))) * (1 - sat((r.one * 3))))
		if (L < 0.02) then
			continue
		end
		lite = math.max(lite, L)
		local N = (clamp(((m * k.pN) * ((k.pN * clamp(S[e].alt, 0, 0.4)) + (1.8 * _x:copy(B.v[(11 + e)]):dot(n)))), 0, k.pNm) * L)
		F:addScaledVector(n, (if _T(e) then (-N) else N))
	end
	B:force(15, F, B.p[15])
	_y:copy(d):cross(F):multiplyScalar(-0.5)
	B:torque(0, _y, 2)
	B:force(14, F:negate(), B.p[14])
	_q:copy(r.tq[11]):invert():multiply(r.tq[12])
	_q2:copy(B.q[11]):multiply(_q)
	_q:copy(B.q[12]):multiply(_q2:invert())
	local g = (if (_q.w < 0) then -2 else 2)
	_x:set((_q.x * g), (_q.y * g), (_q.z * g))
	_y:copy(B.o[12]):sub(B.o[11])
	local I = 0.32
	local function tq(u, om, max) return clamp(((I * om) * (((-om) * _x:dot(u)) - (1.8 * _y:dot(u)))), (-max), max) end
	_e:copy(n):multiplyScalar(tq(n, (k.pY * (1 + (r.plow * k.plP))), (k.pYm * (1 + r.plow)))):addScaledVector(s, (tq(s, k.pP, k.pYm) * lite))
	B:torque(15, _e)
	B:torque(14, _e:negate())
end
function LegPhysics.anchor(self, c)
	local r = self.r
	local B = r.B
	local a = math.max(c.hold, (c.br * (1 - smooth(1.4, 3.2, c.sp))))
	if (a <= 0.02) then
		do return end
	end
	B.tag = "śnieg"
	for e = 0, 1 do
		_v:copy(B.v[(11 + e)])
		_v:addScaledVector(r.n, (-_v:dot(r.n))):addScaledVector(r.f, ((-r.f.y) * 0.05)):multiplyScalar(-1500):clampLength(0, ((r.ski[e].load * 0.7) * a))
		B:force((11 + e), _v)
	end
	B.tag = "mięśnie"
end
return {LegPhysics = LegPhysics}
