--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/pose.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local DIM, P, NP, TOTAL, MASS = _m2.DIM, _m2.P, _m2.NP, _m2.TOTAL, _m2.MASS
local _m3 = require(script.Parent["math"])
local V, Q, I4, euler, limb = _m3.V, _m3.Q, _m3.I4, _m3.euler, _m3.limb
local _v = V()
local _w = V()
local _r = V()
local _d = V()
local _e = V()
local _q = Q()
local function stance(r, o)
	local tp = r.tp
	local tq = r.tq
	local hip = tp[P.pelvis]
	euler(tq[0], (-o.pel[0]), o.pel[1], o.pel[2])
	euler(tq[1], (-o.chest[0]), o.chest[1], o.chest[2])
	do
		local _10 = euler
		local _11 = tq[2]
		local _4 = o.head
		local _5 = (if _4 ~= nil then _4[0] else nil)
		local _12 = (-(if _5 ~= nil then _5 else 0.1))
		local _6 = o.head
		local _7 = (if _6 ~= nil then _6[1] else nil)
		local _13 = (if _7 ~= nil then _7 else 0)
		local _8 = o.head
		local _9 = (if _8 ~= nil then _8[2] else nil)
		_10(_11, _12, _13, (if _9 ~= nil then _9 else 0))
	end
	for e = 0, 1 do
		local s = (if _T(e) then 1 else -1)
		local F = tp[(11 + e)]
		do
			local _16 = (s * o.w)
			local _14 = o.foot
			local _15 = (if _14 ~= nil then _14[e][0] else nil)
			local _21 = (_16 + (if _T(_15) then _15 else 0))
			local _17 = o.foot
			local _18 = (if _17 ~= nil then _17[e][1] else nil)
			local _22 = (if _T(_18) then _18 else 0)
			local _19 = o.foot
			local _20 = (if _19 ~= nil then _19[e][2] else nil)
			F:set(_21, _22, (if _T(_20) then _20 else 0))
		end
		do
			local _25 = euler
			local _26 = tq[(11 + e)]
			local _23 = o.pit
			local _24 = (if _23 ~= nil then _23[e] else nil)
			_25(_26, (if _T(_24) then _24 else 0), o.yaw[e], o.edge[e])
		end
		tp[(14 + e)]:copy(F)
		tq[(14 + e)]:copy(tq[(11 + e)])
	end
	local y = 9
	for e = 0, 1 do
		if (o.free == e) then
			continue
		end
		local s = (if _T(e) then 1 else -1)
		local A = _d:set((s * DIM.hip[0]), DIM.hip[1], 0):applyQuaternion(tq[0])
		local K = _e:fromArray(DIM.ankle):applyQuaternion(tq[(11 + e)]):add(tp[(11 + e)])
		local dx = (((if o.hx0 ~= nil then o.hx0 else o.hx) + A.x) - K.x)
		local dz = ((r.offZ + A.z) - K.z)
		y = math.min(y, ((K.y - A.y) + math.sqrt(math.max(0.04, (((o.leg * o.leg) - (dx * dx)) - (dz * dz))))))
	end
	r.yLeg = y
	r.reachY = ((y + 0.8) - o.leg)
	r.hipT = ((if _T(o.y) then math.min(y, o.y) else y) - (if _T(o.dip) then o.dip else 0))
	hip:set(o.hx, r.hipT, r.offZ)
	tq[13]:slerpQuaternions(tq[0], tq[1], 0.5)
	tp[13]:fromArray(DIM.lumP):applyQuaternion(tq[0]):add(hip)
	_v:fromArray(DIM.thoS):applyQuaternion(tq[13]):add(tp[13])
	tp[1]:fromArray(DIM.thoC):negate():applyQuaternion(tq[1]):add(_v)
	_v:fromArray(DIM.neckC):applyQuaternion(tq[1]):add(tp[1])
	tp[2]:fromArray(DIM.neckH):negate():applyQuaternion(tq[2]):add(_v)
	for e = 0, 1 do
		local s = (if _T(e) then 1 else -1)
		local F = tp[(11 + e)]
		local q = tq[(11 + e)]
		local A = _d:set((s * DIM.hip[0]), DIM.hip[1], 0):applyQuaternion(tq[0]):add(hip)
		local K = _e:fromArray(DIM.ankle):applyQuaternion(q):add(F)
		local pole = _w:set((s * (if o.knee ~= nil then o.knee else 0.1)), 0, -1):applyQuaternion(_q:copy(tq[0]):slerp(q, 0.65))
		limb(tq[(7 + e)], tq[(9 + e)], A, K, DIM.thigh, DIM.shin, pole, _r)
		tp[(7 + e)]:copy(A)
		tp[(9 + e)]:copy(_r)
		local S = _d:set((s * DIM.shoulder[0]), DIM.shoulder[1], DIM.shoulder[2]):applyQuaternion(tq[1]):add(tp[1])
		local h
		do
			local _27 = o.hand
			h = (if _27 ~= nil then _27[e] else nil)
		end
		local T = _e:set((s * (if _T(h) then h[0] else 0.38)), (if _T(h) then h[1] else 0.2), (if _T(h) then h[2] else -0.42))
		if (not _T((if h ~= nil then h[3] else nil))) then
			T:applyQuaternion(euler(_q, 0, (o.chest[1] * 0.8), (o.chest[2] * 0.8))):add(hip)
		else
			T:applyQuaternion(tq[1]):add(tp[1])
		end
		limb(tq[(3 + e)], tq[(5 + e)], S, T, DIM.arm, (DIM.fore + 0.04), _w:set((s * 0.8), -0.6, 0.6):applyQuaternion(_q:copy(tq[1]):slerp(I4, 0.4)), _r)
		tp[(3 + e)]:copy(S)
		tp[(5 + e)]:copy(_r)
	end
	local C = r.tcom:set(0, 0, 0)
	for i = 0, NP - 1 do
		C:addScaledVector(_v:fromArray(MASS[i][1]):applyQuaternion(tq[i]):add(tp[i]), MASS[i][0])
	end
	C:divideScalar(TOTAL)
	r.offZ = clamp((r.offZ + (clamp(((if _T(o.fore) then o.fore else 0) - C.z), -0.4, 0.4) * 0.12)), (-0.35 - (0.2 * math.max(0, r.pr))), (0.45 + (0.15 * math.max(0, (-r.pr)))))
end
return {stance = stance}
