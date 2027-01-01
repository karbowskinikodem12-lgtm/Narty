--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/joints.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local HZ, DIM, AX = _m3.HZ, _m3.DIM, _m3.AX
local _m4 = require(script.Parent["tune"])
local TUNE = _m4.TUNE
local ALL = _arr({[0] = 1, 1, 1, length = 3})
local _q = THREE.Quaternion.new()
local _q2 = THREE.Quaternion.new()
local _t = THREE.Quaternion.new()
local _v = THREE.Vector3.new()
local _eu = THREE.Euler.new(0, 0, 0, "YXZ")
local function hinge(q) return wrapPi((2 * math.atan2(q.x, q.w))) end
local JointController
JointController = {}
JointController.__index = JointController
function JointController.ctor(self, r)
	self.r = r
end
function JointController.new(...) local o = setmetatable({}, JointController) JointController.ctor(o, ...) return o end
function JointController.aim(self, J, q, ff, soft)
	if ff == nil then
		ff = true
	end
	if soft == nil then
		soft = 1
	end
	if _T(J.L) then
		if (q.w < 0) then
			q:set((-q.x), (-q.y), (-q.z), (-q.w))
		end
		local L = J.L
		local x = clamp(q.x, L[0][0], L[0][1])
		local y = clamp(q.y, L[1][0], L[1][1])
		local z = clamp(q.z, L[2][0], L[2][1])
		if (((x ~= q.x) or (y ~= q.y)) or (z ~= q.z)) then
			q:set(x, y, z, math.sqrt(math.max(0.05, (((1 - (x * x)) - (y * y)) - (z * z))))):normalize()
		end
	end
	J.j:setFrameX1(q)
	local K = (if _T(J.kx) then J.kx else ALL)
	if ((math.abs((soft - (if J.k ~= nil then J.k else 1))) > 0.03) or ((soft == 1) and ((if J.k ~= nil then J.k else 1) < 1))) then
		J.k = soft
		for i = 0, 2 do
			local u = (1 - ((1 - soft) * K[i]))
			do
				local _7 = J.j
				local _8 = AX[i]
				local _5 = J.wv
				local _6 = (if _5 ~= nil then _5[i] else nil)
				_7:configureMotor(_8, 0, (if _6 ~= nil then _6 else 0), (J.s * u), (J.d * u))
			end
		end
	end
	if (not _T(ff)) then
		do return end
	end
	local p
	do
		local _10 = J.pq
		local _12
		if _T(_10) then
			_12 = _10
		else
			local _11 = THREE.Quaternion.new():copy(q)
			J.pq = _11
			_12 = _11
		end
		p = _12
	end
	local w
	do
		local _14 = J.w
		local _16
		if _T(_14) then
			_16 = _14
		else
			local _15 = _arr({[0] = 0, 0, 0, length = 3})
			J.w = _15
			_16 = _15
		end
		w = _16
	end
	_q:copy(p):invert():multiply(q)
	p:copy(q)
	local s = ((if (_q.w < 0) then -2 else 2) * HZ)
	local d = _arr({[0] = (_q.x * s), (_q.y * s), (_q.z * s), length = 3})
	for i = 0, 2 do
		local v = (w[i] + ((clamp(d[i], -14, 14) - w[i]) * 0.35))
		do
			local _19 = J.wv
			local _20 = (if _19 ~= nil then _19[i] else nil)
			if (math.abs((v - (if _20 ~= nil then _20 else 0))) > 0.04) then
				if not _T(J.wv) then
					J.wv = _arr({[0] = 0, 0, 0, length = 3})
				end
				J.wv[i] = v
				local u = (1 - ((1 - (if J.k ~= nil then J.k else 1)) * K[i]))
				J.j:configureMotor(AX[i], 0, v, (J.s * u), (J.d * u))
			end
		end
		w[i] = v
	end
end
function JointController.gaze(self, q)
	local g
	do
		local _22 = self.look
		local _24
		if _T(_22) then
			_24 = _22
		else
			local _23 = q:clone()
			self.look = _23
			_24 = _23
		end
		g = _24
	end
	local a = g:angleTo(q)
	do return (if (a > 0.0001) then _t:copy(g:slerp(q, math.min(TUNE.nkF, ((TUNE.nkV / HZ) / a)))) else _t:copy(g)) end
end
function JointController.bend(self, J, a)
	local v
	do
		local _25 = ((if _T(J.w) then J.w else 0) + ((clamp(((a - (if J.pa ~= nil then J.pa else a)) * HZ), -14, 14) - (if _T(J.w) then J.w else 0)) * 0.35))
		J.w = _25
		v = _25
	end
	J.pa = a
	J.j:configureMotor(a, v, J.s, J.d)
end
function JointController.drive(self)
	local r = self.r
	local tq = r.tq
	local J = r.B.j
	local k = TUNE
	local function rel(a, b) return _t:copy(tq[a]):invert():multiply(tq[b]) end
	local function loose(x) return (1 - (r.cross * (1 - x))) end
	self:aim(J.lumbar, rel(0, 13))
	self:aim(J.thorax, rel(13, 1))
	self:aim(J.neck, self:gaze(rel(1, 2)))
	for e = 0, 1 do
		self:aim(J.shoulder[e], rel(1, (3 + e)))
		self:bend(J.elbow[e], hinge(rel((3 + e), (5 + e))))
		self:aim(J.hip[e], rel(0, (7 + e)), true, loose(k.xH))
		self:knee(e, hinge(rel((7 + e), (9 + e))))
		do
			local _26 = J.ankle[e]
			if not _T(_26.kx) then
				_26.kx = _arr({[0] = 1, 0, 1, length = 3})
			end
			_26.kx[0] = k.xKp
		end
		self:aim(J.ankle[e], self:foot(e, rel((9 + e), (11 + e))), r.air, loose(k.xK))
	end
end
function JointController.knee(self, e, want)
	local r = self.r
	local B = r.B
	local J = B.j.knee[e]
	local F = r.legF[e]
	local k = TUNE
	if ((_T(r.air) or _T(r.limp)) or (F < 0)) then
		self:bend(J, want)
		do return end
	end
	local cur = self:angle(J)
	local a = (-cur)
	local arm = (((DIM.thigh * DIM.shin) * math.sin(clamp(a, 0.03, 2.6))) / math.sqrt((((DIM.thigh ^ 2) + (DIM.shin ^ 2)) + (((2 * DIM.thigh) * DIM.shin) * math.cos(a)))))
	local on = sat(((((r.ski[e].loadS / 90) + 0.12) + 1) - smooth(0.02, 0.1, r.ski[e].alt)))
	local tau = math.min((F * arm), (J.f * 0.95))
	local ks = (J.s * (1 - (r.cross * (1 - k.xN))))
	J.pa = nil
	J.w = 0
	J.j:configureMotor(lerp(want, (lerp(cur, want, lerp(lerp(k.legP, k.hkL, r.hock), k.pwL, r.plow)) + (tau / ks)), on), 0, ks, (lerp((J.d * 0.5), (if (r.popT < k.popT) then k.popD else k.legD), on) * (1 - (r.cross * (1 - k.xD)))))
end
function JointController.foot(self, e, q)
	local r = self.r
	local k = TUNE
	if (_T(r.air) or _T(r.limp)) then
		do return q end
	end
	local B = r.B
	local S = r.ski[e]
	local E = _eu:setFromQuaternion(_q2:copy(B.q[(9 + e)]):invert():multiply(B.q[(11 + e)]), "YXZ")
	local z = E.z
	local x = E.x
	local tilt = math.asin(clamp(_v:set(1, 0, 0):applyQuaternion(B.q[(11 + e)]):dot(r.n), -1, 1))
	_eu:setFromQuaternion(q, "YXZ")
	_eu.z = clamp((z + ((r.want[e] - tilt) * TUNE.footK)), -0.6, 0.6)
	local wt = (if (S.load > 20) then 1 else 0)
	local w
	do
		r.footW[e] = r.footW[e] + ((wt - r.footW[e]) * (if _T(wt) then k.ftU else k.ftD))
		w = r.footW[e]
	end
	_eu.x = lerp(_eu.x, clamp((x - (((if ((_T(r.thr) and (S.cop < -0.24)) and (not _T(r.pr))) then ((S.load * S.cop) * 0.5) else (S.load * r.cops[e])) + ((r.weight.rate * TUNE.prW) * math.min(1, (math.abs(r.pr) * 2)))) / 1300)), -0.75, 0.75), w)
	do return q:setFromEuler(_eu) end
end
function JointController.angle(self, J)
	local B = self.r.B
	do return hinge(_q:copy(B.q[J.a]):invert():multiply(B.q[J.b])) end
end
function JointController.state(self, J, o)
	if o == nil then
		o = {}
	end
	local B = self.r.B
	_q:copy(B.q[J.a]):invert():multiply(B.q[J.b])
	o.angle = (2 * math.acos(clamp(math.abs(_q.w), 0, 1)))
	o.max = J.f
	o.stiffness = J.s
	o.damping = J.d
	o.speed = _v:copy(B.o[J.b]):sub(B.o[J.a]):length()
	do return o end
end
return {JointController = JointController}
