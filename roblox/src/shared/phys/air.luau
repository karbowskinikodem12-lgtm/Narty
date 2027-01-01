--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/air.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local V, Q, frame = _m3.V, _m3.Q, _m3.frame
local _m4 = require(script.Parent["pose"])
local stance = _m4.stance
local _m5 = require(script.Parent["grips"])
local GRIP = _m5.GRIP
local _m6 = require(script.Parent["tune"])
local TUNE, AIR = _m6.TUNE, _m6.AIR
local _v = V()
local _w = V()
local _r = V()
local _x = V()
local _z = V()
local _d = V()
local _e = V()
local _q = Q()
local AirPhysics
AirPhysics = {}
AirPhysics.__index = AirPhysics
function AirPhysics.ctor(self, r)
	self.r = r
end
function AirPhysics.new(...) local o = setmetatable({}, AirPhysics) AirPhysics.ctor(o, ...) return o end
function AirPhysics.pose(self)
	local r = self.r
	local k = TUNE
	local g1 = math.max(r.reach[0], r.reach[1])
	local a = r.assist
	local h
	do
		local _7 = r.landing:forecast()
		r.land = _7
		h = _7
	end
	local A = r.air3
	self:frame()
	local act = (_hypot(r.rx, r.ry) > 0.3)
	r.actT = (if _T(act) then ((if _T(r.actT) then r.actT else 0) + DT) else 0)
	local go = smooth(0.1, 0.34, r.actT)
	local grp = (go * math.max((math.abs(r.ry) * k.grF), (math.abs(r.rx) * k.grS)))
	r.ext = r.ext + (((if (r.popT < 0.2) then 1 else 0) - r.ext) * 0.12)
	r.phiR = r.phiR * 0.97
	r.phiRV = r.phiRV * 0.95
	r.edgeC = r.edgeC * 0.96
	r.plow = r.plow * 0.97
	r.hock = r.hock * 0.95
	r.push = r.push * 0.95
	local auto = 0
	if _T(act) then
		A.set = false
	end
	if _T(a) then
		r.landing:plan(h)
		if (not _T(act)) then
			auto = (a * clamp((((A.want:length() / math.max(0.6, A.w:length())) - 1.02) * 2.2), -1, k.auT))
		end
	end
	local idle = (1 - sat(((math.max(math.abs(r.rx), math.abs(r.ry), math.abs(r.lx), math.abs(r.ly), r.crouch, g1) * 1.5) - 0.15)))
	local near = (sat(((k.near - h.time) / 0.36)) * math.max(idle, (a * 0.6)))
	local tk = clamp((math.max(r.crouch, (g1 * 0.85), auto, grp) + (math.min(0, auto) * (if (g1 > 0.3) then 0 else 1))), 0, 1)
	r.tuckA = r.tuckA + (((tk * (1 - (0.85 * near))) - r.tuckA) * 0.065)
	local T = r.tuckA
	r.H = r.H + ((lerp(((k.airL + (near * 0.1)) + (r.ext * 0.12)), 0.36, T) - r.H) * 0.1)
	local b = (r.ry * (1 - (0.75 * go)))
	local op = (1 - near)
	local pit = ((lerp(0.42, 1.12, T) + ((if (b > 0) then (b * 0.7) else (b * 0.85)) * op)) - (r.ext * 0.2))
	local pel = ((0.16 + (T * 0.24)) + ((if (b > 0) then (b * 0.25) else (b * 0.4)) * op))
	local tw = (((-r.rx) * 1.05) * op)
	local roll = 0
	local z = (((-r.ly) * AIR.skiReach) * op)
	local pp = (0.05 + ((r.ly * AIR.skiPitch) * op))
	local leg = r.H
	local up = _arr({[0] = 0, 0, length = 2})
	local tl = math.atan2(_v:crossVectors(A.u, h.n):dot(A.s), math.max(0.3, A.u:dot(h.n)))
	local rz = (near * smooth(k.lzX, k.lzM, math.abs(tl)))
	local lz = (clamp(tl, (-k.lzM), k.lzM) * rz)
	r.legA = r.legA + ((lz - r.legA) * 0.12)
	pp = pp + (r.legA * k.lzP)
	local both = math.min(r.reach[0], r.reach[1])
	local e = (if (r.reach[1] >= r.reach[0]) then 1 else 0)
	local gr = ((r.reach[e] - both) * op)
	if (gr > 0.02) then
		if ((not _T(r.B.hands[e])) or (not _T(r.gk))) then
			r.gk = self:kind(e)
		end
		local G0 = GRIP[r.gk]
		local m = (if _T(e) then 1 else -1)
		pit = lerp(pit, G0.pit, gr)
		pel = lerp(pel, G0.pel, gr)
		tw = lerp(tw, (G0.tw * m), gr)
		roll = ((G0.rl * m) * gr)
		z = lerp(z, G0.fz, gr)
		pp = lerp(pp, G0.pp, gr)
		leg = lerp(leg, G0.leg, gr)
		up[(if _T(G0.opp) then (1 - e) else e)] = (G0.up * gr)
	end
	r.pitC = r.upper:lead(r.pitC, pit, 0.09)
	r.pelC = r.upper:lead(r.pelC, pel, 0.09)
	r.tw = r.tw + ((tw - r.tw) * 0.1)
	r.rollC = r.rollC + ((roll - r.rollC) * 0.09)
	r.footZ = r.footZ + ((z - r.footZ) * 0.09)
	r.ppC = r.ppC + ((pp - r.ppC) * 0.09)
	local wide = (both * op)
	local cr = (smooth(0.35, 0.6, math.abs(r.lx)) * wide)
	r.spread = r.spread + (((wide - cr) - r.spread) * 0.07)
	r.crossA = r.crossA + ((cr - r.crossA) * 0.07)
	local S = smooth(0.25, 0.95, r.spread)
	local X = smooth(0.25, 0.95, r.crossA)
	r.shift = r.shift + ((((((-r.lx) * op) * (1 - gr)) * (1 - both)) - r.shift) * 0.09)
	r.steerY = (r.shift * AIR.skiYaw)
	local twS = (r.tw - ((r.shift * k.shT) * (1 - (0.7 * sat((math.abs(r.rx) * 2))))))
	local w = ((0.17 + (S * 0.4)) - (X * 0.1))
	local yL = ((r.steerY + (S * 0.3)) - (X * 0.42))
	local yR = ((r.steerY - (S * 0.3)) + (X * 0.42))
	local fz = r.footZ
	do
		local _19 = stance
		local _9 = (((r.legA * k.lzF) + (k.lzB * near)) * 0.8)
		local _10 = leg
		local _11 = w
		local _12 = _arr({[0] = r.edgeC, r.edgeC, length = 2})
		local _13 = _arr({[0] = yL, yR, length = 2})
		local _14 = _arr({[0] = r.ppC, r.ppC, length = 2})
		local _15 = _arr({[0] = _arr({[0] = 0, up[0], (fz + (X * 0.05)), length = 3}), _arr({[0] = 0, (up[1] + (X * 0.12)), (fz - (X * 0.05)), length = 3}), length = 2})
		local _16 = (0.12 + (S * 0.1))
		local _17 = _arr({[0] = r.pelC, (twS * 0.25), 0, length = 3})
		local _18 = _arr({[0] = r.pitC, twS, r.rollC, length = 3})
		local _8 = r.upper:lead(r.look, (if (b < -0.2) then -0.5 else 0.1), 0.07)
		r.look = _8
		_19(r, {hx = 0, fore = _9, leg = _10, w = _11, edge = _12, yaw = _13, pit = _14, foot = _15, knee = _16, pel = _17, chest = _18, head = _arr({[0] = _8, (clamp((-r.rx), -1, 1) * 0.7), 0, length = 3}), hand = self:arms(T, S)})
	end
	self:control(h)
end
function AirPhysics.kind(self, e)
	local a = self.r.ly
	local x = self.r.lx
	local s = (if _T(e) then 1 else -1)
	if ((math.abs(x) > 0.4) and (math.sign(x) ~= s)) then
		do return (if (a < -0.25) then "japan" else "mute") end
	end
	do return (if (a > 0.4) then "nose" else (if (a < -0.4) then "tail" else "own")) end
end
function AirPhysics.arms(self, T, S)
	local r = self.r
	local B = r.B
	do return (_arr({[0] = -1, 1, length = 2})):map(function(s, i)
		local tw = math.min(1, (math.abs(r.tw) * 1.2))
		if (r.reach[i] <= 0.02) then
			do return _arr({[0] = lerp((0.46 + (S * 0.12)), 0.27, math.max((T * 0.9), ((tw * 0.6) * (1 - S)))), (lerp((0.08 + (S * 0.24)), 0.02, T) + (r.ext * 0.2)), lerp((-0.34 + (S * 0.12)), -0.36, T), length = 3}) end
		end
		_v:copy(self:point(i, _r)):sub(B.p[1]):applyQuaternion(_q:copy(B.q[1]):invert())
		do
			local _23 = (not _T(B.hands[i]))
			if _23 then
				local _22 = GRIP[r.gk]
				_23 = _T((if _22 ~= nil then _22.opp else nil))
			end
			if _23 then
				local c = B:hand(i, _w):sub(B.p[1]):applyQuaternion(_q)
				local k = smooth(TUNE.crA, TUNE.crB, (s * (c.x - _v.x)))
				_v.y = _v.y + (TUNE.crY * k)
				_v.z = _v.z + (TUNE.crZ * k)
			end
		end
		do return _arr({[0] = (s * _v.x), _v.y, _v.z, 1, length = 4}) end
	end) end
end
function AirPhysics.point(self, e, out)
	local r = self.r
	local B = r.B
	local h = B.hands[e]
	local G0
	do
		local _26 = GRIP
		local _24 = (if _T(r.gk) then (r.reach[e] >= r.reach[(1 - e)]) else r.gk)
		local _25 = (if _T(_24) then r.gk else _24)
		G0 = _26[(if _T(_25) then _25 else self:kind(e))]
	end
	local ski = (if _T(h) then h.ski else (if _T(G0.opp) then (1 - e) else e))
	do return out:set(((if _T(ski) then 1 else -1) * 0.05), 0, (if _T(h) then h.z else G0.z)):applyQuaternion(B.q[(11 + ski)]):add(B.p[(11 + ski)]) end
end
function AirPhysics.grips(self)
	local r = self.r
	local B = r.B
	for e = 0, 1 do
		local want
		do
			local _27 = (if _T(r.air) then (not _T(r.limp)) else r.air)
			local _28 = (if _T(_27) then (r.reach[e] > 0.5) else _27)
			want = (if _T(_28) then (r.reach[(1 - e)] < 0.5) else _28)
		end
		if (not _T(want)) then
			if _T(B.hands[e]) then
				B:release(e)
			end
			continue
		end
		if _T(B.hands[e]) then
			continue
		end
		local p = self:point(e, _r)
		if (B:hand(e, _w):distanceTo(p) < 0.15) then
			local g = GRIP[(if _T(r.gk) then r.gk else "own")]
			B:hold(e, (if _T(g.opp) then (1 - e) else e), p)
			do
				local _29 = B.hands[e]
				_29.kind = r.gk
			end
		end
	end
	if ((r.reach[0] < 0.1) and (r.reach[1] < 0.1)) then
		r.gk = nil
	end
end
function AirPhysics.frame(self)
	local B = self.r.B
	local A = self.r.air3
	A.u:copy(B.com):sub(_v:copy(B.p[11]):add(B.p[12]):multiplyScalar(0.5)):normalize()
	_w:set(0, 0, -1):applyQuaternion(B.q[11]):add(_x:set(0, 0, -1):applyQuaternion(B.q[12])):add(_x:set(0, 0, -1):applyQuaternion(B.q[0]))
	_w:addScaledVector(A.u, (-_w:dot(A.u))):normalize()
	A.f:copy(_w)
	A.s:crossVectors(A.f, A.u)
	frame(A.q, A.s, A.u, A.f)
	B:momentum()
	local L = B.L:length()
	A.I = (if (L > 0.01) then B:momentum(_d:copy(B.L):divideScalar(L)) else 12)
	A.w:copy(B.L):divideScalar(A.I)
end
function AirPhysics.control(self, h)
	local r = self.r
	local A = r.air3
	local k = TUNE
	local a = AIR
	local I = A.I
	local ws = A.w:dot(A.s)
	local wu = A.w:dot(A.u)
	local wf = A.w:dot(A.f)
	local P = smooth(0.06, 0.2, math.abs(r.ry))
	local Y = smooth(0.06, 0.2, math.abs(r.rx))
	local tuck = ((1 + (0.25 * r.crouch)) * r.trick)
	local function cu(v, t) return ((math.sign(v) * (math.abs(v) ^ a.curve)) * lerp(k.tp0, 1, smooth(k.tp1, k.tp2, t))) end
	local function held(q, v, w) return (if (((math.abs(v) < 0.1) or ((v * q) < 0)) or ((w * v) > 0.4)) then 0 else (q + (math.sign(v) * DT))) end
	r.holdP = held(r.holdP, r.ry, ws)
	r.holdY = held(r.holdY, r.rx, wu)
	local function push(w, want) return ((want - w) * (if (((w * want) > 0) and (math.abs(w) > math.abs(want))) then 0.25 else 1)) end
	_e:copy(h.n)
	_e.y = _e.y + 0.12
	_e:normalize()
	_d:crossVectors(A.u, _e)
	local up = smooth(0.1, 0.5, A.u:dot(_e))
	local tS = _d:dot(A.s)
	local tF = _d:dot(A.f)
	local fT = a.torso.flip
	local sT = a.torso.spin
	local rT = a.torso.roll
	local x = lerp(lerp(clamp((((-ws) * I) * 3), (-a.damping.flip), a.damping.flip), clamp((((((tS * k.axU) * up) - (ws * k.axD)) * I) * 0.6), (-fT), fT), Y), clamp(((push(ws, (((-cu(r.ry, math.abs(r.holdP))) * a.rate.flip) * tuck)) * a.response.flip) * I), (-fT), fT), P)
	local y = lerp(lerp(clamp((((-wu) * 4) * 3), (-a.damping.spin), a.damping.spin), clamp((((-wu) * I) * 2), (-sT), sT), P), clamp(((push(wu, (((-cu(r.rx, math.abs(r.holdY))) * a.rate.spin) * tuck)) * a.response.spin) * 4), (-sT), sT), Y)
	local lx = (math.max(0, (r.lx * math.sign(tF))) * up)
	local cr = (a.damping.roll + (a.legs * lx))
	local z = lerp(lerp(clamp((((((tF * k.axU) * up) - (wf * k.axD)) * I) * 0.6), (-cr), cr), clamp((((((tF * k.axU) * up) - (wf * k.axD)) * I) * 0.6), (-rT), rT), Y), clamp((((-wf) * I) * 6), (-rT), rT), P)
	self:twist(x, y, z)
end
function AirPhysics.twist(self, x, y, z)
	local A = self.r.air3
	local B = self.r.B
	local tag = B.tag
	if (tag == "mięśnie") then
		B.tag = "obrót"
	end
	_z:copy(A.s):multiplyScalar(x):addScaledVector(A.u, y):addScaledVector(A.f, z)
	B:torque(0, _z, 0.5)
	B:torque(1, _z, 0.5)
	B.tag = tag
end
return {AirPhysics = AirPhysics}
