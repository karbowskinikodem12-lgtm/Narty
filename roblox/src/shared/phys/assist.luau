--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/assist.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local G, TOTAL = _m2.G, _m2.TOTAL
local _m3 = require(script.Parent["math"])
local V = _m3.V
local _m4 = require(script.Parent["tune"])
local TUNE = _m4.TUNE
local _v = V()
local _w = V()
local AssistanceController
AssistanceController = {}
AssistanceController.__index = AssistanceController
function AssistanceController.ctor(self, r)
	self.r = r
	self.spin = 0
	self.yaw = 0
	self.pitch = 0
	self.roll = 0
end
function AssistanceController.new(...) local o = setmetatable({}, AssistanceController) AssistanceController.ctor(o, ...) return o end
function AssistanceController.ground(self, c)
	self.spin = 0
	self.yaw = 0
	self.pitch = 0
	self.roll = 0
	local r = self.r
	local a = r.assist
	r.bal = 0
	if (not _T(a)) then
		do return end
	end
	local B = r.B
	B.tag = "asysta"
	local k = TUNE
	local acc = c.acc
	local e = c.e
	local ev = c.ev
	local gn = c.gn
	local gl = c.gl
	local xs = c.xs
	local hold = c.hold
	local ld = sat((r.load / ((TOTAL * G) * 0.4)))
	local q = (((a * r.k.stab) * ld) * (if _T(hold) then (1 + (0.6 * a)) else 1))
	local h = r.hh
	local I = (((TOTAL * h) * h) + 11)
	local free = ((TOTAL * h) * ((gn * math.sin(r.phi)) + ((gl - r.aM) * math.cos(r.phi))))
	local rc = ((k.assist * q) * (1 + ((k.resc * lerp(k.resc0, 1, a)) * sat(((math.abs(e) - 0.08) * 6)))))
	local roll
	do
		local _5 = clamp(((I * ((acc + (k.fast * e)) + (k.fastD * ev))) - free), (-rc), rc)
		self.roll = _5
		roll = _5
	end
	local pc = ((k.pcB + (0.07 * math.min(9000, r.load))) * q)
	local pitch
	do
		local _6 = (if _T(r.thr) then 0 else clamp((((-xs) * k.pcK) - (r.thV * k.pcD)), (-pc), pc))
		self.pitch = _6
		pitch = _6
	end
	local yc = (((k.yM + (60 * r.hock)) + (k.plC * r.plow)) * q)
	local yaw
	do
		local _7 = clamp(((r.psiC - r.psiV) * k.yK), (-yc), yc)
		self.yaw = _7
		yaw = _7
	end
	_v:copy(r.s):multiplyScalar(((-roll) / math.max(0.5, h)))
	B:force(0, _w:copy(_v):multiplyScalar(k.up))
	B:force(1, _w:copy(_v):multiplyScalar((1 - k.up)))
	_v:multiplyScalar(-0.5)
	B:force(11, _v)
	B:force(12, _v)
	if _T(r.pr) then
		local F = (roll / math.max(0.5, h))
		local a = (((k.up * _w:subVectors(B.p[0], r.sup):dot(r.f)) + ((1 - k.up) * _w:subVectors(B.p[1], r.sup):dot(r.f))) * F)
		B:torque(0, _w:copy(r.n):multiplyScalar((-a)))
	end
	_v:copy(r.s):multiplyScalar((-pitch))
	B:torque(1, _v, 0.5)
	B:torque(0, _v, 0.5)
	do
		local _9 = math.abs(roll)
		local _8 = (k.assist * q)
		r.bal = (_9 / (if _8 ~= 0 then _8 else 1))
	end
	local yp = (clamp(((r.psiV - B.o[0]:dot(r.n)) * 20), -40, 40) * q)
	B:torque(0, _w:copy(r.n):multiplyScalar(yp))
	B:torque(11, _w:copy(r.n):multiplyScalar(((yaw - yp) * 0.5)))
	B:torque(12, _w)
end
function AssistanceController.air(self, h)
	local r = self.r
	local a = r.assist
	self.spin = 0
	self.yaw = 0
	self.pitch = 0
	self.roll = 0
	if (not _T(a)) then
		do return end
	end
	r.B.tag = "asysta"
	local A = r.air3
	local k = TUNE
	local I = A.I
	local v = lerp(k.vA0, k.vA1, a)
	local end_ = smooth(k.flT, 0.3, h.time)
	local P = (1 - smooth(0.06, 0.2, math.abs(r.ry)))
	local Y = (1 - smooth(0.06, 0.2, math.abs(r.rx)))
	local function ax(u, inr, lo, hi, on)
		if (on < 0.01) then
			do return 0 end
		end
		local w = A.w:dot(u)
		local g = A.goal:dot(u)
		local want = clamp(A.want:dot(u), math.min((-v), w), math.max(v, w))
		local stop = (if ((w * g) > 0) then (((inr * w) * w) / (2 * math.max(0.2, math.abs(g)))) else ((math.abs(w) * inr) * 6))
		local cap = (clamp((stop * 1.15), lo, hi) * a)
		do return (clamp((((want - w) * inr) * k.aimK), (-cap), cap) * on) end
	end
	do
		local _13 = r.flight
		local _10 = ax(A.s, I, lerp(k.fbP, k.flP, end_), lerp(k.flP, k.flX, smooth(1, 0.6, h.time)), P)
		self.pitch = _10
		local _14 = _10
		local _11 = ax(A.u, math.min(I, 6), lerp(k.fbY, k.flY, end_), k.flY, Y)
		self.spin = _11
		local _15 = _11
		local _12 = ax(A.f, I, lerp(k.fbR, k.flP, end_), k.flX, math.min(P, Y))
		self.roll = _12
		_13:twist(_14, _15, _12)
	end
end
return {AssistanceController = AssistanceController}
