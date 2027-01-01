--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/balance.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local outline
local _m1 = require(script.Parent["util"])
local _m2 = require(script.Parent["body"])
local DT, G, TOTAL = _m2.DT, _m2.G, _m2.TOTAL
local _m3 = require(script.Parent["skigeo"])
local NS = _m3.NS
local _m4 = require(script.Parent["math"])
local V, Q = _m4.V, _m4.Q
local _m5 = require(script.Parent["tune"])
local TUNE = _m5.TUNE
local _v = V()
local _w = V()
local _r = V()
local _q = Q()
local RiderBalance
RiderBalance = {}
RiderBalance.__index = RiderBalance
function RiderBalance.ctor(self, r)
	self.r = r
	self.cop = V()
	self.hull = _arr({length = 0})
	self.margin = 0
	self.lean = 0
	self.torque = V()
	self.pts = JS.from({length = (2 * NS)}, V)
	self:reset()
end
function RiderBalance.new(...) local o = setmetatable({}, RiderBalance) RiderBalance.ctor(o, ...) return o end
function RiderBalance.reset(self)
	self.margin = 0.1
	self.err = 0
end
function RiderBalance.sense(self, touch)
	local r = self.r
	local B = r.B
	local _6 = r.ski
	local A, D = _6[0], _6[1]
	local lo = (A.load + D.load)
	if _T(touch) then
		_v:copy(A.n):multiplyScalar(A.load):addScaledVector(D.n, D.load):normalize()
	else
		r.world:ground(B.com.x, B.com.z, r.g)
		_v:set(r.g.nx, r.g.ny, r.g.nz)
	end
	r.n:lerp(_v, (if _T(touch) then 0.09 else 0.04)):normalize()
	_v:set(0, 0, -1):applyQuaternion(B.q[11])
	_w:set(0, 0, -1):applyQuaternion(B.q[12])
	_v:add(_w)
	_v:addScaledVector(r.n, (-_v:dot(r.n)))
	if (_v:lengthSq() > 0.02) then
		r.f:lerp(_v:normalize(), 0.5):normalize()
	end
	r.f:addScaledVector(r.n, (-r.f:dot(r.n))):normalize()
	r.s:crossVectors(r.f, r.n)
	_v:copy(B.cv):addScaledVector(r.n, (-B.cv:dot(r.n)))
	r.sp = _v:length()
	local vf = _v:dot(r.f)
	if (r.sp > 1.2) then
		r.t:copy(_v):divideScalar(r.sp)
		if (math.abs(vf) > (r.sp * 0.3)) then
			r.dir = math.sign(vf)
		end
	else
		r.dir = 1
		r.t:copy(r.f)
	end
	r.vf = vf
	r.vs = _v:dot(r.s)
	r.sup:copy(B.p[11]):add(B.p[12]):multiplyScalar(0.5):addScaledVector(r.s, ((-TUNE.supE) * r.edS))
	r.edS = r.edS + ((clamp(((((A.edge * A.load) + (D.edge * D.load)) / math.max(200, lo)) / 0.12), -1, 1) - r.edS) * 0.1)
	_r:copy(B.com):sub(r.sup)
	r.phi = math.atan2((-_r:dot(r.s)), math.max(0.05, _r:dot(r.n)))
	r.th = math.atan2(_r:dot(r.f), math.max(0.05, _r:dot(r.n)))
	_v:copy(B.v[11]):add(B.v[12]):multiplyScalar(0.5)
	_w:copy(B.cv):sub(_v)
	local hh
	do
		local _7 = math.max(0.35, _r:length())
		r.hh = _7
		hh = _7
	end
	local om = (if _T(touch) then r.psiV else 0)
	r.aM = r.aM + (((if _T(touch) then (((-(A.F:dot(r.s) + D.F:dot(r.s))) / TOTAL) + (G * r.s.y)) else 0) - r.aM) * 0.12)
	r.phiV = r.phiV + ((((-(_w:dot(r.s) + (om * _r:dot(r.f)))) / hh) - r.phiV) * 0.25)
	r.thV = r.thV + ((((_w:dot(r.f) - (om * _r:dot(r.s))) / hh) - r.thV) * 0.25)
	local al = ((A.alt + D.alt) * 0.5)
	al = al * ((1 - smooth(0.2, 0.45, al)) * (1 - math.min(1, (math.abs(r.pr) * 2))))
	_w:copy(B.p[11]):add(B.p[12]):multiplyScalar(0.5)
	local base = _w:dot(r.n)
	r.hipS = ((B.p[0]:dot(r.n) - base) + al)
	r.hc = ((B.com:dot(r.n) - base) + al)
	r.vn = B.cv:dot(r.n)
	r.kmin = 9
	for e = 7, 8 do
		_q:copy(B.q[e]):invert():multiply(B.q[(e + 2)])
		r.kmin = math.min(r.kmin, math.abs((2 * math.atan2(_q.x, _q.w))))
	end
	if (r.event == "on") then
		r.Y = r.hc
		r.Yv = 0
	end
	r.psiV = r.psiV + ((((B.o[11]:dot(r.n) + B.o[12]:dot(r.n)) * 0.5) - r.psiV) * 0.3)
	if _T(touch) then
		r.Fs:lerp(_v:copy(A.F):add(D.F):divideScalar((TOTAL * G)), 0.05)
	else
		r.Fs:lerp(r.n, 0.02)
	end
end
function RiderBalance.curve(self)
	local r = self.r
	local g = r.g0
	_w:set(g.nx, g.ny, g.nz)
	r.world:ground(r.B.com.x, r.B.com.z, g)
	r.legs:look()
	self:lost()
	r.cent = r.cent + ((clamp((((-r.sp) * _w:sub(_v:set(g.nx, g.ny, g.nz)):negate():dot(r.t)) / DT), -20, 60) - r.cent) * TUNE.gR)
end
function RiderBalance.press(self, c, thr)
	local r = self.r
	local k = TUNE
	local side = math.abs((r.ski[0].F:dot(r.s) + r.ski[1].F:dot(r.s)))
	local pre
	do
		r.preH = r.preH + (((if (_T(r.hkOn) and (r.hock < 0.85)) then (1 - smooth(0.15, 0.5, (side / math.max(200, r.load)))) else 0) - r.preH) * 0.06)
		pre = r.preH
	end
	local lv
	do
		local _8 = r.legs:level()
		r.lv = _8
		lv = _8
	end
	local xs
	do
		local _9 = (((((r.th - lv) - c.dec) - (k.hkT * pre)) - (c.fa / math.max(0.6, r.hh))) - r.prT)
		c.xs = _9
		xs = _9
	end
	local la = (lv * c.own)
	local pit = ((r.hh * la) + ((0.85 * ((k.copP * ((xs + lv) - la)) + (lerp(k.copDa, k.copD, c.own) * r.thV))) * lerp(1, k.hkP, math.max(r.hock, r.low))))
	self:steer(c)
	local on = sat((r.load / 200))
	for e = 0, 1 do
		r.cops[e] = (if _T(thr) then r.copT else r.weight:cop(c, clamp((pit + ((r.yc[e] * on) * (1 - c.pr))), -0.5, 0.42)))
	end
	r.cop = lerp(r.cops[0], r.cops[1], r.share)
	local big = math.max(math.abs(c.e), (math.abs(xs) * 0.8))
	r.wob = r.wob + ((sat(((big - 0.16) * 3.2)) - r.wob) * 0.05)
end
function RiderBalance.steer(self, c)
	local r = self.r
	local k = TUNE
	local m = lerp((k.cYm * lerp(k.cYa, (1 - (r.deep * k.pwC)), c.own)), k.hkC, math.max(r.hock, r.low))
	local I = r.B:momentum(r.n)
	local w = lerp(r.psiV, (r.B.L:dot(r.n) / I), k.cYL)
	local S = (-(r.ski[0].F:dot(r.s) + r.ski[1].F:dot(r.s)))
	for e = 0, 1 do
		local Se = lerp(S, (-2 * r.ski[e].F:dot(r.s)), math.max(k.cYs, r.plow))
		local q = (Se / (150 + math.abs(Se)))
		r.yc[e] = r.yc[e] + ((clamp((((c.psiL - w) * k.cY) * q), (-m), m) - r.yc[e]) * k.cYf)
	end
end
function RiderBalance.lost(self)
	local r = self.r
	if (_T(r.limp) or _T(r.held)) then
		do return end
	end
	local why = nil
	if (r.hit.trunk > 900) then
		why = "trunk"
	else
		if (_T(r.touch) and (not _T(r.air))) then
			if ((math.abs(r.phi) > 1.28) or (math.abs(r.err) > 1.05)) then
				why = "side"
			else
				if (math.abs(r.th) > 1.15) then
					why = (if (r.th > 0) then "front" else "back")
				end
			end
		end
	end
	r.lostT = (if _T(why) then (r.lostT + DT) else math.max(0, (r.lostT - (DT * 0.5))))
	if (_T(why) and (r.lostT > (if (why == "trunk") then 0.02 else 0.07))) then
		r.lost = why
		r:fall()
	end
end
function RiderBalance.measure(self)
	local r = self.r
	local B = r.B
	local C = self.cop:set(0, 0, 0)
	local L = _arr({length = 0})
	local N = 0
	local k = 0
	self.torque:set(0, 0, 0)
	local _10 = JS.list(r.ski)
	for _11 = 0, _10.length - 1 do
		local S = _10[_11]
		for i = 0, NS - 1 do
			if (not _T(S.on[i])) then
				continue
			end
			C:addScaledVector(S.pt[i], S.FN[i])
			N = N + S.FN[i]
			local p
			do
				local _13 = self.pts
				local _12 = k
				k = _12 + 1
				p = _13[_12]
			end
			_r:copy(S.pt[i]):sub(B.com)
			p:set(_r:dot(r.s), _r:dot(r.f), i)
			L:push(p)
		end
		self.torque:add(_v:copy(B.p[S.i]):sub(B.com):cross(S.F))
	end
	if (not _T(N)) then
		self.margin = 0
		self.hull = _arr({length = 0})
		do return self end
	end
	C:divideScalar(N)
	_w:copy(r.Fs):normalize()
	local h = math.max(0.3, _r:copy(B.com):sub(C):dot(r.n))
	local w0 = math.sqrt((h / G))
	local fx = (((-_w:dot(r.s)) / math.max(0.3, _w:dot(r.n))) * h)
	local fy = (((-_w:dot(r.f)) / math.max(0.3, _w:dot(r.n))) * h)
	local x = (fx - ((r.phiV * h) * w0))
	local y = (fy + ((r.thV * h) * w0))
	self.x = x
	self.y = y
	local H
	do
		local _14 = outline(L)
		self.hull = _14
		H = _14
	end
	local m = 9
	if (H.length < 3) then
		m = (-math.min(JS.unpack(H:map(function(p) return _hypot((p.x - x), (p.y - y)) end))))
	else
		for i = 0, H.length - 1 do
			local a = H[i]
			local b = H[math.fmod((i + 1), H.length)]
			local ex = (b.x - a.x)
			local ey = (b.y - a.y)
			m = math.min(m, (((ex * (y - a.y)) - (ey * (x - a.x))) / math.max(0.001, _hypot(ex, ey))))
		end
	end
	self.margin = m
	self.lean = math.acos(clamp(_r:normalize():dot(r.n), -1, 1))
	do return self end
end
function outline(L)
	L:sort(function(a, b)
		local _15 = (a.x - b.x)
		return (if _15 ~= 0 then _15 else (a.y - b.y))
	end)
	local function half(S)
		local o = _arr({length = 0})
		local _16 = JS.list(S)
		for _17 = 0, _16.length - 1 do
			local p = _16[_17]
			while ((o.length > 1) and ((((o[(o.length - 1)].x - o[(o.length - 2)].x) * (p.y - o[(o.length - 2)].y)) - ((o[(o.length - 1)].y - o[(o.length - 2)].y) * (p.x - o[(o.length - 2)].x))) <= 0)) do
				o:pop()
			end
			o:push(p)
		end
		o:pop()
		do return o end
	end
	do return (if (L.length < 3) then L else half(L):concat(half((JS.concat(L)):reverse()))) end
end
return {RiderBalance = RiderBalance}
