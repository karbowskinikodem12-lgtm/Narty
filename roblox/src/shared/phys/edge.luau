--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/edge.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _m3 = require(script.Parent["skigeo"])
local RADIUS = _m3.RADIUS
local _m4 = require(script.Parent["snowsurface"])
local holding = _m4.holding
local _m5 = require(script.Parent["math"])
local V = _m5.V
local _m6 = require(script.Parent["tune"])
local TUNE = _m6.TUNE
local _v = V()
local _w = V()
local _x = V()
local SkiEdgeController
SkiEdgeController = {}
SkiEdgeController.__index = SkiEdgeController
function SkiEdgeController.ctor(self, r)
	self.r = r
end
function SkiEdgeController.new(...) local o = setmetatable({}, SkiEdgeController) SkiEdgeController.ctor(o, ...) return o end
function SkiEdgeController.solve(self, c)
	local r = self.r
	local k = TUNE
	local sp = c.sp
	local d = c.d
	local gn = c.gn
	local gl = c.gl
	local e = c.e
	local ev = c.ev
	local le = c.le
	local acc = c.acc
	local trav = c.trav
	local cp = math.max(0.35, math.cos(r.phi))
	local aC = (gl + (((gn * math.sin(r.phi)) - (le * ((acc * k.eFF) + clamp(((k.edgeP * e) + (k.edgeD * ev)), (-k.edgeC), k.edgeC)))) / cp))
	local top = (gn * math.tan(math.min(1.25, ((math.abs(r.phi) + k.ang) + 0.1))))
	local aE
	do
		local _7 = ((gl + clamp((aC - gl), (-top), top)) + c.lead)
		c.aE = _7
		aE = _7
	end
	local aF
	do
		local _8 = (aE - gl)
		c.aF = _8
		aF = _8
	end
	r.aLat = aE
	local slow = (1 - smooth(2.5, 6, sp))
	local need = math.atan((math.abs(aF) / gn))
	local beta = ((trav * d) * math.sign(aF))
	local skid = smooth(k.kd0, k.kd1, beta)
	local hold = math.max(0, lerp((need - k.eD), (holding(((math.abs(aF) / gn) / r.k.grip), beta) + k.kdA), skid))
	local rho = ((sp * sp) / ((RADIUS / r.k.carve) * math.max(0.5, math.abs(aE))))
	local geo = (if (rho < 1) then math.acos(rho) else 0)
	local edge = (((math.sign(aF) * clamp(math.max(hold, math.min(geo, (hold + k.eG)), (k.eF * math.min(1, (need / 0.1)))), 0, 1.2)) * smooth(0, 0.06, need)) * (1 - (slow * k.eS)))
	if (((aF * r.phiR) < 0) and ((r.phiR * c.want) > 0)) then
		edge = edge * (1 - (smooth(k.fl0, k.fl1, math.abs(c.want)) * smooth(k.fl3, k.fl2, ((-r.phi) * math.sign(r.phiR)))))
	end
	local ahead
	do
		local _9 = ((-trav) * math.sign(r.lx))
		c.ahead = _9
		ahead = _9
	end
	edge = edge * (1 - (((k.pvE * r.low) * (1 - r.hock)) * (1 - smooth(lerp(k.pvA, k.pvAo, c.own), lerp(k.pvB, k.pvBo, c.own), ahead))))
	edge = edge * (1 - ((lerp(k.xFa, k.xF, c.own) * r.cross) * (if ((r.phiR * r.phiRV) < 0) then 1 else 0)))
	local m = ((k.hkE * r.hock) * (1 - smooth(0.6, 1.1, math.abs(trav))))
	if ((m > 0.005) and (((edge * r.hockS) * d) < m)) then
		edge = ((r.hockS * d) * m)
	end
	r.edgeC = r.edgeC + ((edge - r.edgeC) * k.edgeF)
	local out = (lerp(k.ang, k.pwN, r.plow) + (r.hock * k.hkN))
	local flat = math.max(out, lerp(k.angF, k.pwN, r.plow))
	self:each(c, clamp(r.edgeC, (r.phi - (if (r.phi > 0) then flat else out)), (r.phi + (if (r.phi > 0) then out else flat))))
end
function SkiEdgeController.each(self, c, ed)
	local r = self.r
	local B = r.B
	local k = TUNE
	local d = c.d
	local sp = c.sp
	local pw = (r.plow * lerp(k.plEa, k.plE, c.own))
	local tw = (r.wind * k.thE)
	_v:set(0, 0, (-d)):applyQuaternion(B.q[11]):sub(_x:set(0, 0, (-d)):applyQuaternion(B.q[12]))
	local open = smooth((k.pl0 * r.plow), ((k.pl1 * r.plow) + 0.01), ((_v:dot(_w:crossVectors(r.t, r.n)) * 0.5) * d))
	r.open = r.open + ((open - r.open) * 0.06)
	local er = (((((-r.lx) * k.plA) * d) - r.aM) - (clamp(c.trav, -0.6, 0.6) * k.plX))
	r.plI = (if (r.plow > 0.05) then clamp((r.plI + ((er * DT) * k.plK)), -0.9, 0.9) else 0)
	r.plU = clamp(((er * k.plG) + r.plI), -1, 1)
	for q = 0, 1 do
		local side = ((if _T(q) then 1 else -1) * r.plU)
		local own = smooth(0, (0.03 + (k.pl0 * r.plow)), (((if _T(q) then -1 else 1) * d) * _v:set(0, 0, (-d)):applyQuaternion(B.q[(11 + q)]):dot(_w)))
		r.want[q] = ((ed + (((if _T(q) then pw else (-pw)) * (1 + ((if (side > 0) then 0.35 else 0.85) * side))) * lerp(k.plM, 1, (if (sp > k.plS) then (open * own) else 1)))) + (if _T(q) then tw else (-tw)))
	end
	if (c.pr > 0.01) then
		local m = lerp(1, lerp(k.prE, 1, (c.own * c.own)), math.min(1, (c.pr * 1.5)))
		r.want[0] = r.want[0] * m
		r.want[1] = r.want[1] * m
	end
end
return {SkiEdgeController = SkiEdgeController}
