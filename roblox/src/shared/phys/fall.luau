--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/fall.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _K1 = _arr({[0] = _arr({[0] = 0, 3.5, 11, 260, length = 4}), _arr({[0] = 1, 5, 11, 320, length = 4}), _arr({[0] = 11, 0.63, 16, 110, length = 4}), _arr({[0] = 12, 0.63, 16, 110, length = 4}), length = 4})
local _m1 = require(script.Parent["util"])
local _m2 = require(script.Parent["body"])
local DT, G, TOTAL = _m2.DT, _m2.G, _m2.TOTAL
local _m3 = require(script.Parent["math"])
local V, Q, frame = _m3.V, _m3.Q, _m3.frame
local _m4 = require(script.Parent["pose"])
local stance = _m4.stance
local _m5 = require(script.Parent["tune"])
local TUNE = _m5.TUNE
local _v = V()
local _w = V()
local _q = Q()
local _qr = Q()
local _fq = Q()
local FallController
FallController = {}
FallController.__index = FallController
function FallController.ctor(self, r)
	self.r = r
end
function FallController.new(...) local o = setmetatable({}, FallController) FallController.ctor(o, ...) return o end
function FallController.standing(self)
	do return (_v:set(0, 1, 0):applyQuaternion(self.r.B.q[0]):dot(self.r.n) > 0.4) end
end
function FallController.start(self, hit)
	local r = self.r
	local k = TUNE
	local side = (if (math.abs(r.phi) > 0.04) then (-math.sign(r.phi)) else (if (math.abs(r.lx) > 0.1) then math.sign(r.lx) else (if ((r.th * r.vs) < 0) then -1 else 1)))
	r.limp = true
	r.B:release(0)
	r.B:release(1)
	r.tum = (if ((_T(hit) or _T(r.air)) or (not _T(self:standing()))) then nil else {t = 0, s = side, h = r.hipT, f = (if (r.lost == "front") then k.tuF else (if (r.lost == "back") then (-k.tuB) else 0))})
	r.B:setTone((if _T(r.tum) then k.tuT else 0.05), (if _T(r.tum) then k.tuL else 0.05))
end
function FallController.tumble(self)
	local r = self.r
	local T = r.tum
	local k = TUNE
	local a
	do
		local _6 = smooth
		local _7 = k.tuS
		T.t = T.t + DT
		a = _6(0, _7, T.t)
	end
	if ((((T.t > 1.6) or _T(r.air)) or (r.hit.trunk > 60)) or (not _T(self:standing()))) then
		r.tum = nil
		r.B:setTone(0.05, 0.05)
		do return end
	end
	stance(r, {hx = ((T.s * k.tuX) * a), y = lerp(T.h, k.tuH, a), leg = 0.8, w = 0.19, fore = (T.f * a), edge = _arr({[0] = 0, 0, length = 2}), yaw = _arr({[0] = 0, 0, length = 2}), knee = 0.1, pel = _arr({[0] = 0.35, 0, (((-T.s) * k.tuR) * a), length = 3}), chest = _arr({[0] = 0.8, (((-T.s) * 0.3) * a), (((-T.s) * k.tuC) * a), length = 3}), head = _arr({[0] = -0.1, 0, 0, length = 3}), hand = _arr({[0] = _arr({[0] = (0.42 + ((if (T.s < 0) then 0.2 else 0) * a)), 0.1, -0.4, length = 3}), _arr({[0] = (0.42 + ((if (T.s > 0) then 0.2 else 0) * a)), 0.1, -0.4, length = 3}), length = 2})})
	r.joints:drive()
end
function FallController.getUp(self, yaw)
	local r = self.r
	r.tum = nil
	r.B:release(0)
	r.B:release(1)
	local _8 = JS.list(r.B.all)
	for _9 = 0, _8.length - 1 do
		local J = _8[_9]
		J.wv = nil
		J.pq = nil
		J.pa = nil
		J.w = (if _T(J.ball) then _arr({[0] = 0, 0, 0, length = 3}) else 0)
	end
	r.rise = {t = 0, ok = 0, yaw = yaw, k = 0, free = 0}
	r.offZ = 0
end
function FallController.heading(self, yaw, h)
	local r = self.r
	r.n:set(h.nx, h.ny, h.nz)
	r.f:set((-math.sin(yaw)), 0, (-math.cos(yaw)))
	r.f:addScaledVector(r.n, (-r.f:dot(r.n))):normalize()
	r.s:crossVectors(r.f, r.n)
end
function FallController.rising(self)
	local r = self.r
	local B = r.B
	local U = r.rise
	local g = r.world:ground(B.p[0].x, B.p[0].z, r.g)
	local k
	do
		local _10 = smooth
		U.t = U.t + DT
		k = _10(0.05, 0.5, U.t)
	end
	do
		U.k = U.k + 1
		if (math.fmod(U.k, 8) == 1) then
			B:setTone(lerp(0.05, 1, k))
		end
	end
	self:heading(U.yaw, g)
	stance(r, {hx = 0, leg = lerp(0.5, 0.72, smooth(0.35, 0.9, U.t)), edge = _arr({[0] = 0, 0, length = 2}), yaw = _arr({[0] = 0, 0, length = 2}), w = 0.18, fore = 0, chest = _arr({[0] = lerp(1.1, 0.6, k), 0, 0, length = 3}), pel = _arr({[0] = 0.25, 0, 0, length = 3}), hand = _arr({[0] = _arr({[0] = 0.36, 0.05, -0.36, length = 3}), _arr({[0] = 0.36, 0.05, -0.36, length = 3}), length = 2})})
	r.joints:drive()
	local fq = frame(_fq, r.s, r.n, r.f)
	local up = ((g.h - B.p[0].y) * g.ny)
	local function flat(i) return smooth(0.35, 0.85, _v:set(0, 1, 0):applyQuaternion(B.q[i]):dot(r.n)) end
	local load
	do
		local _11 = (((r.load * (flat(11) + flat(12))) / 2) + (r.hit.trunk * 0.6))
		load = (if _T(_11) then _11 else 0)
	end
	local want = ((r.hipT + 0.05) + ((0.12 * smooth(0.1, 0.35, U.t)) * (1 - smooth(0.45, 0.8, U.t))))
	local v = B.cv:dot(r.n)
	local bad = 0
	B.tag = "ręce"
	local a = (clamp(((60 * (want + up)) - (13 * v)), -14, 14) * k)
	local F = ((math.max(0, ((TOTAL * ((G * r.n.y) + a)) - load)) * k) * (1 - U.free))
	_v:copy(r.n):multiplyScalar(F)
	_w:copy(B.cv):addScaledVector(r.n, (-v)):multiplyScalar((((-TOTAL) * 5) * k)):clampLength(0, 900)
	_v:add(_w):multiplyScalar(0.5)
	B:force(0, _v)
	B:force(1, _v)
	local _12 = JS.list(_K1)
	for _13 = 0, _12.length - 1 do
		local _14 = _12[_13]
		local i, I, w, m = _14[0], _14[1], _14[2], _14[3]
		_q:copy(fq):multiply(r.tq[i]):multiply(_qr:copy(B.q[i]):invert())
		local c = (if (_q.w < 0) then -2 else 2)
		_v:set((_q.x * c), (_q.y * c), (_q.z * c))
		bad = math.max(bad, _v:length())
		_v:multiplyScalar(((I * w) * w)):addScaledVector(B.o[i], ((-1.9 * I) * w)):clampLength(0, (m * k))
		B:torque(i, _v)
	end
	if (((U.t > 0.5) and (bad < 0.45)) and (math.abs((want + up)) < 0.16)) then
		U.free = math.min(1, (U.free + (DT * 4)))
	end
	U.ok = (if ((U.free > 0.5) and ((r.load > 250) or (U.free == 1))) then (U.ok + DT) else 0)
	if (U.ok > 0.05) then
		local lx = r.lx
		local ly = r.ly
		r:reset()
		r.lx = lx
		r.ly = ly
		self:heading(U.yaw, r.world:ground(B.com.x, B.com.z, r.g0))
		r.t:copy(r.f)
		r.rise = nil
	end
end
return {FallController = FallController}
