--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/lower.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local DT, G, TOTAL = _m2.DT, _m2.G, _m2.TOTAL
local _m3 = require(script.Parent["skigeo"])
local RADIUS = _m3.RADIUS
local _m4 = require(script.Parent["math"])
local V = _m4.V
local _m5 = require(script.Parent["tune"])
local TUNE = _m5.TUNE
local _v = V()
local _r = V()
local LowerBodyPhysics
LowerBodyPhysics = {}
LowerBodyPhysics.__index = LowerBodyPhysics
function LowerBodyPhysics.ctor(self, r)
	self.r = r
end
function LowerBodyPhysics.new(...) local o = setmetatable({}, LowerBodyPhysics) LowerBodyPhysics.ctor(o, ...) return o end
function LowerBodyPhysics.begin(self, c, inp)
	local r = self.r
	local k = TUNE
	c.sp = r.sp
	c.d = r.dir
	c.g0 = math.max(4, (G * r.n.y))
	c.gn = clamp(((c.g0 + r.cent) + (r.ext * k.gPop)), (c.g0 * k.gLo), (c.g0 * k.gHi))
	c.gl = (G * r.s.y)
	c.hold = (if _T(inp.hold) then 1 else 0)
	c.own = (1 - sat((r.assist * 1.5)))
	c.br = (sat((-r.ly)) * (1 - r.ext))
	r.weight:measure()
	c.fa = (if (r.ly > 0) then (r.ly * k.faF) else (((r.ly * k.faB) * (1 - r.hock)) * lerp(0.4, 1, r.crouch)))
end
function LowerBodyPhysics.brake(self, c)
	local r = self.r
	local k = TUNE
	local B = r.B
	local sp = c.sp
	local d = c.d
	local br = c.br
	local fast = smooth(9, 15, sp)
	local side = smooth(lerp(0.35, 0.12, fast), lerp(0.8, 0.42, fast), math.abs(r.lx))
	r.hkOn = ((br > 0.05) and (side > (if _T(r.hkOn) then 0.15 else 0.5)))
	local want = (if _T(r.hkOn) then ((br * lerp(0.6, 1, side)) * smooth(k.hkV0, k.hkV1, sp)) else 0)
	local turn = (((r.hock > 0.2) and (not _T(r.hockF))) and ((r.lx * r.hockS) > 0.1))
	local hs = (if (r.hock < 0.05) then (-math.sign(r.lx)) else r.hockS)
	local sit = (if (k.hkT < 0) then lerp(1, smooth(0.3, 0.8, ((r.th - (if _T(c.dec0) then c.dec0 else 0)) / k.hkT)), k.hkR) else 1)
	local rdy = math.max((smooth(k.hk0, k.hk1, ((r.phi * hs) * d)) * sit), smooth(0.15, 0.5, r.hock), smooth(5, 3, sp))
	r.hock = r.hock + (((if _T(turn) then 0 else (want * rdy)) - r.hock) * (if _T(turn) then 0.07 else 0.035))
	if (r.hock < 0.2) then
		r.hockF = false
		if (want > 0.1) then
			r.hockS = (-math.sign(r.lx))
		end
	else
		if (d ~= r.dirH) then
			r.hockS = r.hockS * -1
			r.hockF = true
		end
	end
	r.dirH = d
	local ex = ((_v:copy(B.p[12]):sub(B.p[11]):dot(r.s) - (2 * (0.175 + (r.plow * k.plW)))) - ((if _T(r.one) then r.one else 0) * 0.3))
	r.split = sat(((ex - k.sp0) * k.spK))
	r.plow = r.plow + (((((br * (1 - math.max(r.hock, (if _T(r.hkOn) then smooth(k.hkV0, k.hkV1, sp) else 0)))) * lerp(0.35, 1, smooth(1.5, 5, sp))) * (1 - r.split)) - r.plow) * (if (r.split > 0.3) then 0.09 else 0.05))
end
function LowerBodyPhysics.lean(self, c)
	local r = self.r
	local k = TUNE
	local sp = c.sp
	local d = c.d
	local g0 = c.g0
	local gn = c.gn
	local gl = c.gl
	local own = c.own
	local aTop = lerp(k.aMaxA, k.aMax, own)
	local rTop = lerp(k.rateA, k.rateMax, own)
	local w0 = lerp(k.w0A, k.w0, own)
	local brk = lerp(k.brkA, k.brk, own)
	local so = (if ((r.vf * d) > 1) then math.max(0, ((math.atan2(r.vs, (r.vf * d)) * d) * (-math.sign(r.phi)))) else 0)
	local slW = (((smooth(k.sl0, k.sl1, so) * (1 - r.hock)) * (1 - r.plow)) * smooth(0.25, 0.6, math.abs(r.phi)))
	r.slide = r.slide + ((slW - r.slide) * (if (slW > r.slide) then k.slT else 0.01))
	local ov = (if ((r.phi * r.phiR) > 0) then (sat((((math.abs(r.phi) - math.abs(r.phiR)) - k.gv0) * k.gvK)) * smooth(0.35, 0.6, math.abs(r.phi))) else 0)
	r.over = r.over + ((ov - r.over) * (if (ov > r.over) then k.gvU else k.gvD))
	r.deep = r.deep + ((smooth(k.pw0, 0.82, ((r.ski[0].pow + r.ski[1].pow) * 0.5)) - r.deep) * 0.05)
	local aMax = (((((1 - ((own * r.deep) * k.pwA)) * (1 - (r.slide * k.slA))) * (1 - (r.over * k.gvA))) * math.min(((math.min(g0, gn) * aTop) * r.k.turn), (sp * lerp(lerp(k.aV0, k.aVo, c.own), k.aV1, sat((sp / 20)))))) * smooth(0.3, 2.5, sp))
	local aB = (if (_T(r.hkOn) and (sp > 3)) then math.min(aMax, (k.hkA * gn)) else aMax)
	local a = (((((-r.lx) * aB) * d) * (1 - r.hock)) * (1 - r.plow))
	local aH = ((((((r.hockS * d) * k.hkA) * gn) * sat((math.abs(math.sin(math.atan2(r.vs, r.vf))) * 1.3))) * smooth(0.2, 2.5, sp)) * r.k.grip)
	local want
	do
		local _6 = math.atan(((lerp(a, aH, r.hock) - gl) / gn))
		c.want = _6
		want = _6
	end
	if ((c.pr > 0.05) and (sp > 1)) then
		local q = (r.vs / sp)
		want = lerp(want, math.atan((k.buF * q)), (math.min(1, (c.pr * 1.5)) * smooth(0.15, 0.5, math.abs(q))))
		c.want = want
	end
	local le
	do
		local _7 = (r.hh + (11 / (TOTAL * r.hh)))
		c.le = _7
		le = _7
	end
	local function side(sg)
		local t = ((r.phiR * sg) + (k.ang * k.angR))
		do return (if (t <= 0) then 0 else math.min((k.aCap * gn), (gn * math.tan(math.min(1.2, t))))) end
	end
	local st
	do
		local _9 = (r.assist * k.asA)
		local _8 = (((gn * k.stW) * sat((r.load / 300))) / le)
		c.foot = _8
		st = (_9 + _8)
	end
	local gs = (gn * math.sin(r.phiR))
	local cs = math.cos(r.phiR)
	local aLo = math.min(-1, (((gs - (side(1) * cs)) / le) - st))
	local aHi = math.max(1, (((gs + (side(-1) * cs)) / le) + st))
	local dl = (want - r.phiR)
	local stop = (math.max(1, (if (dl > 0) then (-aLo) else aHi)) * brk)
	local vw = (math.sign(dl) * math.min((math.abs(dl) * w0), math.sqrt(((2 * stop) * math.abs(dl))), rTop))
	c.acc = clamp((((vw - r.phiRV) * 2) * w0), aLo, aHi)
	r.phiRV = clamp((r.phiRV + (c.acc * DT)), (-rTop), rTop)
	r.phiR = r.phiR + (r.phiRV * DT)
	local back = (if ((r.phiR * r.phiRV) < 0) then 1 else (1 - smooth(0.12, 0.5, math.abs(r.phiR))))
	local x = (((smooth(k.xR0, k.xR1, math.abs(r.phiRV)) * back) * (1 - r.hock)) * (1 - smooth(k.cn0, k.cn1, r.cent)))
	r.cross = r.cross + ((x - r.cross) * (if (x < r.cross) then 0.3 else 0.12))
	c.back = back
	c.trav = (math.atan2(r.vs, (r.vf * d)) * d)
	c.str = (((1 - smooth(k.st0, k.st1, math.max(math.abs(r.phiR), math.abs(c.want)))) * (1 - r.hock)) * (1 - r.plow))
	c.e = (r.phiR - r.phi)
	c.ev = (r.phiRV - r.phiV)
	r.err = c.e
	local led = (gn * (math.tan(clamp(want, -1.2, 1.2)) - math.tan(clamp(r.phiR, -1.2, 1.2))))
	local lm = ((((((if _T(r.hkOn) then 0 else k.asL) * r.assist) * (1 - r.hock)) * (1 - r.plow)) * smooth(k.asV0, k.asV1, sp)) * sat((r.load / 400)))
	r.lead = r.lead + ((clamp(led, (-lm), lm) - r.lead) * k.asT)
	c.lead = r.lead
end
function LowerBodyPhysics.steer(self, c)
	local r = self.r
	local k = TUNE
	local sp = c.sp
	local d = c.d
	local gn = c.gn
	local gl = c.gl
	local trav = c.trav
	local aF = c.aF
	local lo = (1 - smooth(k.pv0, lerp(k.pv1, k.pv1o, c.own), sp))
	local pvK = lerp(k.pvK, 1, c.own)
	r.low = r.low + (((lo * math.abs(r.lx)) - r.low) * 0.1)
	local piv = ((((((((-r.lx) * math.abs(r.lx)) * k.pvR) * lerp(k.pvO, 1, r.assist)) * d) * lo) * smooth(0.5, 1.5, sp)) * (1 - smooth((k.pvT * 0.5), k.pvT, c.ahead)))
	local vv = math.max(2.2, sp)
	local aR = ((gn * math.tan(clamp(r.phiR, -1.2, 1.2))) + c.lead)
	local need = lerp(aR, aF, k.btA)
	local tight = math.max(0, ((math.abs(need) / (vv * vv)) - (1 / (RADIUS * math.max(0.3, math.cos(r.edgeC))))))
	local bt = ((((clamp((need / 4), -1, 1) * k.b0) + (math.sign(need) * math.min(0.35, (tight * k.b1)))) + (clamp((((aF + gl) - r.aM) * k.b2), (-k.b2m), k.b2m) * smooth(0.05, 0.3, math.abs(r.phi)))) * d)
	r.btS = r.btS + ((bt - r.btS) * k.btF)
	r.psiC = ((if (sp > 1) then (((((lerp((aR + gl), r.aM, k.psF) * d) / vv) + piv) - (((r.lx * r.plow) * k.plR) * d)) + (((clamp((r.btS - trav), -0.5, 0.5) * k.trK) * sat((sp / 4))) * (1 - ((lo * pvK) * math.abs(r.lx))))) else (((-r.lx) * 0.9) * d)) * (1 - r.hock))
	r.psiC = lerp(r.psiC, ((((-r.lx) * 0.9) * d) - (clamp(trav, -0.5, 0.5) * k.plT)), (r.plow * (1 - r.hock)))
	local go = (if (((c.want * r.phiR) < 0) or ((r.phiR * r.phiRV) < 0)) then smooth(0.3, 0.9, math.abs(r.phiRV)) else 0)
	r.ahead = r.ahead + ((go - r.ahead) * (if (go > r.ahead) then 0.15 else k.ldB))
	local w = ((((r.ahead * k.ldW) * (1 - r.hock)) * (1 - r.plow)) * (1 - (lo * k.ldL)))
	local left = ((math.max(0, ((-r.phiR) * math.sign(r.phiRV))) + 0.12) / math.max(0.3, math.abs(r.phiRV)))
	local psiT = ((((r.aM * d) * k.ldP) / vv) + clamp(((((math.sign(r.phiRV) * d) * k.ldA) - trav) / clamp(left, k.ldT, 0.6)), (-k.ldM), k.ldM))
	r.psiC = lerp(r.psiC, psiT, w)
	if ((c.pr > 0.01) or (r.but > 0.01)) then
		r.weight:turn(c)
	end
	local er = (if (c.pr > 0.1) then clamp((r.psiC - r.psiV), (-lerp(k.buX, k.buS, r.but)), lerp(k.buX, k.buS, r.but)) else (r.psiC - r.psiV))
	_v:set(0, 0, -1):applyQuaternion(r.B.q[0])
	local has
	do
		local _12 = math.atan2(_r:crossVectors(_v, r.f):dot(r.n), _v:dot(r.f))
		local _10 = r.aim.pel
		local _11 = (if _10 ~= nil then _10[1] else nil)
		has = (_12 + (if _T(_11) then _11 else 0))
	end
	r.steerY = clamp((r.steerY + (DT * ((er * k.stI) - (r.steerY * k.stL)))), math.max((-k.psCm), (math.min(has, k.psCm) - k.stM)), math.min(k.psCm, (math.max(has, (-k.psCm)) + k.stM)))
	r.stP = r.stP + ((clamp((er * k.psP), -0.3, 0.3) - r.stP) * k.stY)
	c.psiL = lerp(r.psiC, lerp(((((gn * math.tan(clamp(c.want, -1, 1))) + gl) * d) / vv), r.psiC, r.hock), k.ldY)
	c.psiL = lerp(c.psiL, psiT, w)
	if (c.pr > 0.01) then
		c.psiL = lerp(c.psiL, c.psiW, math.max(c.pr, r.but))
	end
	c.yawH = 0
	if (r.hock > 0.02) then
		local off = (clamp((((r.hockS * (if (d < 0) then 1.9 else k.skA)) - trav) - (r.psiV * k.hkTau)), -1.2, 1.2) * smooth(0.6, 3, sp))
		c.yawH = (clamp(off, -0.5, 0.5) * r.hock)
		r.psiC = lerp(r.psiC, clamp((off * 6), (-k.hkW), k.hkW), r.hock)
	end
end
function LowerBodyPhysics.feet(self, c, o)
	local r = self.r
	local k = TUNE
	local B = r.B
	local d = c.d
	local e = c.e
	local ev = c.ev
	local sp = c.sp
	local lift = _arr({[0] = (r.reach[0] * (if (r.reach[1] < 0.5) then 1 else 0)), (r.reach[1] * (if (r.reach[0] < 0.5) then 1 else 0)), length = 2})
	local one
	do
		local _13 = (lift[1] - lift[0])
		c.one = _13
		one = _13
	end
	r.one = math.abs(one)
	local w = (((0.175 + ((r.plow * k.plW) * lerp(1, r.open, k.plO))) + (r.wob * 0.05)) + ((k.wX * smooth(0.2, 0.9, math.abs(r.phi))) * (1 - r.plow)))
	local py = (math.min((r.plow * k.plY), math.asin(clamp(((w - 0.055) / 0.9), 0, 0.6))) * d)
	local lead = (((clamp(r.phi, -0.9, 0.9) * 0.12) - (((r.lx * k.ldX) * (1 - r.hock)) * (1 - r.plow))) * d)
	local yaw = ((r.steerY + r.stP) + c.yawH)
	c.dec = clamp(math.atan2(r.Fs:dot(r.f), math.max(0.3, r.Fs:dot(r.n))), -0.5, 0.35)
	c.dec0 = c.dec
	local fore = (((-math.tan(c.dec)) * 0.85) - c.fa)
	_r:copy(B.p[11]):add(B.p[12]):multiplyScalar(0.5)
	local qa = (r.ski[1].load / math.max(150, r.load))
	r.shr = r.shr + ((clamp((((k.qP * (qa - r.share)) * sat((r.load / 300))) * (1 - r.one)), (-k.qM), k.qM) - r.shr) * k.qF)
	local sl = math.sin(lerp(r.phi, r.phiR, k.hxP))
	local h0 = (((-sl) * math.max(0.3, (r.H - (0.08 * math.abs(sl))))) * lerp(lerp(k.hxK, k.hkH, r.hock), k.pwH, r.plow))
	local hc = (lerp(lerp(k.hxC, k.hkS, r.hock), k.pwS, r.plow) * lerp(1, k.stC, c.str))
	local hm = clamp(_v:copy(B.p[0]):sub(_r):dot(r.s), (h0 - hc), (h0 + hc))
	local hx0 = lerp(hm, h0, lerp(k.stLo, k.stHi, smooth(2, 9, sp)))
	do
		local _14 = (((hx0 - clamp(((k.hipK * e) + (k.hipD * ev)), (-k.hipM), k.hipM)) + r.shr) + (one * 0.1))
		local _15 = r.hipS
		local _16 = r.H
		local _17 = (if (one > 0.3) then 1 else (if (one < -0.3) then 0 else -1))
		local _18 = clamp(((fore + ((r.preH * k.hkT) * 0.85)) - (r.hh * math.sin(r.prT))), (-0.35 - (0.35 * math.max(0, r.pr))), (0.4 + (0.25 * math.max(0, (-r.pr)))))
		local _19 = r.want
		local _20 = _arr({[0] = (yaw - py), (yaw + py), length = 2})
		local _21 = _arr({[0] = _arr({[0] = (if (one < 0) then 0 else ((-one) * 0.12)), (lift[0] * 0.2), (-lead), length = 3}), _arr({[0] = (if (one > 0) then 0 else ((-one) * 0.12)), (lift[1] * 0.2), lead, length = 3}), length = 2})
		local _22 = (0.12 - (r.plow * 0.5))
		local _23 = (if (c.pr > 0.01) then _arr({[0] = r.weight.pitch, r.weight.pitch, length = 2}) else nil)
		o.hx0 = hx0
		o.hx = _14
		o.y = _15
		o.leg = _16
		o.free = _17
		o.fore = _18
		o.w = w
		o.edge = _19
		o.yaw = _20
		o.foot = _21
		o.knee = _22
		o.pit = _23
	end
end
return {LowerBodyPhysics = LowerBodyPhysics}
