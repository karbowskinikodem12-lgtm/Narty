--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/landing.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _K1 = _arr({[0] = 1, -1, length = 2})
local _m1 = require(script.Parent["util"])
local _m2 = require(script.Parent["body"])
local DT, G = _m2.DT, _m2.G
local _m3 = require(script.Parent["math"])
local V, Q, PI, frame = _m3.V, _m3.Q, _m3.PI, _m3.frame
local _m4 = require(script.Parent["tune"])
local TUNE = _m4.TUNE
local _a = V()
local _b = V()
local _c = V()
local _d = V()
local _e = V()
local _g = V()
local _r = V()
local _x = V()
local _y = V()
local _v = V()
local _q = Q()
local _q2 = Q()
local LandingController
LandingController = {}
LandingController.__index = LandingController
function LandingController.ctor(self, r)
	self.r = r
	self.next = {time = 9, h = 0, n = V():set(0, 1, 0)}
	self.g = {}
	self:reset()
end
function LandingController.new(...) local o = setmetatable({}, LandingController) LandingController.ctor(o, ...) return o end
function LandingController.reset(self)
	self.next.time = 9
	self.k = 0
	self.last = nil
	self.live = nil
	self.down = _arr({[0] = 0, 0, length = 2})
end
function LandingController.contact(self)
	local r = self.r
	local _5 = r.ski
	local A, D = _5[0], _5[1]
	local lo = (A.load + D.load)
	local up = (((r.popT > 0.08) and (r.popT < 0.6)) and (r.vn > 0.35))
	local touch
	do
		local _6 = (lo > (if _T(up) then 400 else 40))
		r.touch = _6
		touch = _6
	end
	r.noT = (if _T(touch) then 0 else (r.noT + DT))
	r.gndT = (if _T(touch) then (r.gndT + DT) else 0)
	local was = r.air
	if ((not _T(r.air)) and (r.noT > (if (math.min(A.alt, D.alt) > 0.4) then 0.008 else (if _T(up) then 0.012 else (if (r.hipS > r.reachY) then 0.045 else TUNE.noT))))) then
		r.air = true
	else
		if ((_T(r.air) and (not _T(up))) and (_T(touch) or ((((A.alt + D.alt) < 0.06) and (r.airT > 0.1)) and (r.vn < 0)))) then
			r.air = false
		end
	end
	if _T(r.air) then
		r.airT = r.airT + DT
	else
		if (not _T(was)) then
			r.airT = 0
		end
	end
	r.event = (if (was ~= r.air) then (if _T(r.air) then "off" else "on") else nil)
	if _T(r.event) then
		r.air3.set = false
	end
	if (r.event == "on") then
		r.lastAir = r.airT
		r.noT = 0
		self:touchdown()
	end
	self:follow()
	do return touch end
end
function LandingController.touchdown(self)
	local r = self.r
	local B = r.B
	local n = _a:set(r.g0.nx, r.g0.ny, r.g0.nz)
	local A = r.air3
	local ski = r.ski:map(function(S)
			_v:set(0, 0, -1):applyQuaternion(B.q[S.i])
			do return {t = (if (S.load > 0) then 0 else nil), pitch = math.asin(clamp(_v:dot(n), -1, 1)), edge = math.asin(clamp(_x:set(1, 0, 0):applyQuaternion(B.q[S.i]):dot(n), -1, 1)), peak = 0} end
		end)
	self.live = {t = 0, air = r.lastAir, vn = math.max(0, (-B.cv:dot(n))), vt = r.sp, tilt = math.acos(clamp(A.u:dot(n), -1, 1)), gap = math.abs(_b:copy(B.p[12]):sub(B.p[11]):dot(n)), spin = (B.L:length() / math.max(1, A.I)), fore = r.th, side = r.phi, ski = ski, squat = r.hc, peak = 0, legs = _arr({[0] = 0, 0, length = 2})}
end
function LandingController.follow(self)
	local L = self.live
	local r = self.r
	if (not _T(L)) then
		do return end
	end
	L.t = L.t + DT
	r.ski:forEach(function(S, i)
		if (S.load > 40) then
			do
				local _7 = L.ski[i]
				if _7.t == nil then
					_7.t = L.t
				end
			end
		end
		do
			local _8 = L.ski[i]
			_8.peak = math.max(L.ski[i].peak, S.load)
		end
		L.legs[i] = math.max(L.legs[i], r.legF[i])
	end)
	L.squat = math.min(L.squat, r.hc)
	L.peak = math.max(L.peak, r.load)
	if ((L.t > 0.5) or _T(r.air)) then
		L.one = L.ski:some(function(s) return ((s.t == nil) or (s.t > 0.12)) end)
		self.last = L
		self.live = nil
	end
end
function LandingController.forecast(self)
	local r = self.r
	local o = self.next
	local g = self.g
	do
		local _10 = ((if _T(self.k) then self.k else 0) + 1)
		self.k = _10
		if ((math.fmod(_10, 8) ~= 0) and (o.time < 9)) then
			o.time = o.time - DT
			do return o end
		end
	end
	local p = r.B.com
	local v = r.B.cv
	local t = 0
	do
		t = 0
		local _11 = true
		while true do
			if _11 then
				_11 = false
			else
				t = t + 0.06
			end
			if not (t < 3) then break end
			local y = (((p.y + (v.y * t)) - (((0.5 * G) * t) * t)) - 0.85)
			r.world:ground((p.x + (v.x * t)), (p.z + (v.z * t)), g)
			if (t == 0) then
				o.h = (y - g.h)
			end
			if (y <= g.h) then
				break
			end
		end
	end
	o.time = t
	o.n:set(g.nx, g.ny, g.nz)
	do return o end
end
function LandingController.plan(self, h)
	local r = self.r
	local k = TUNE
	local A = r.air3
	local B = r.B
	local T = math.max(0.1, (h.time - 0.1))
	local n = _a:copy(h.n)
	n.y = n.y + 0.12
	n:normalize()
	_b:copy(B.cv)
	_b.y = _b.y - (G * h.time)
	_b:addScaledVector(n, (-_b:dot(n)))
	if (_b:lengthSq() < 1) then
		_b:copy(A.f):addScaledVector(n, (-A.f:dot(n)))
	end
	_b:normalize():applyAxisAngle(n, r.steerY)
	local wl = A.w:length()
	local yaw = (math.abs(A.w:dot(A.u)) / math.max(0.01, wl))
	local tb = math.min(T, ((A.I * wl) / (2 * lerp(k.fbP, k.fbY, yaw))))
	local lo = ((((A.I * wl) * wl) / (2 * lerp(k.flP, k.flX, smooth(1, 0.6, h.time)))) * 0.75)
	local vo = ((A.I * wl) / math.max(A.I, lerp(17, 5.5, yaw)))
	_c:copy(A.w):multiplyScalar(math.min(T, (tb + (lerp(k.flF, 0.08, yaw) * T))))
	local best = 1000000000
	local wx = (if (wl > 0.4) then (1 / wl) else 0)
	local did = (if _T(r.did.p) then r.did.p else r.did.y)
	local _12 = JS.list(_K1)
	for _13 = 0, _12.length - 1 do
		local sg = _12[_13]
		_d:copy(_b):multiplyScalar(sg)
		_x:crossVectors(_d, n)
		frame(_q, _x, n, _d):multiply(_q2:copy(A.q):invert())
		if (_q.w < 0) then
			_q:set((-_q.x), (-_q.y), (-_q.z), (-_q.w))
		end
		local sn = _hypot3(_q.x, _q.y, _q.z)
		local ang = (2 * math.atan2(sn, _q.w))
		if (sn < 0.00001) then
			_y:copy(A.s)
		else
			_y:set(_q.x, _q.y, _q.z):divideScalar(sn)
		end
		if _T(wx) then
			_r:copy(A.w):multiplyScalar(wx):addScaledVector(A.f, ((-0.7 * wx) * A.w:dot(A.f)))
			local g = smooth(0.4, 2.6, ang)
			_r:multiplyScalar((1 - g)):addScaledVector(_y, ((if (_y:dot(A.w) < 0) then -1 else 1) * g)):normalize()
		end
		for m = 0, 3 do
			if ((m > 1) and (not _T(wx))) then
				break
			end
			_e:copy(_y):multiplyScalar((if (JS.band(m, 1) ~= 0) then (ang - (2 * PI)) else ang))
			if (m > 1) then
				_e:addScaledVector(_r, (2 * PI))
			end
			local a = _e:length()
			local al = (if (a > 0.000001) then ((_e:dot(A.w) * wx) / a) else 1)
			local c = (((((((_e:distanceTo(_c) + (if (_T(did) and _T(wx)) then ((a * math.sqrt(math.max(0, (1 - (al * al))))) * 0.8) else 0)) + (if (sg < 0) then 0.25 else 0)) + (a * (if _T(did) then 0.04 else 2))) + (if _T(did) then (math.max(0, ((-al) * math.min(1, (wl * 2)))) * math.min(1.4, (wl * 0.6))) else 0)) + (if _T(A.set) then math.min(1.2, _e:distanceTo(A.goal)) else 0)) + (if _T(did) then (k.rU * math.max(0, ((lo - (a * al)) - 0.35))) else 0)) + (k.rP * math.max(0, (((a / math.max(0.15, T)) / ((vo * k.rR) + 1.3)) - 1))))
			if (c < best) then
				best = c
				A.want:copy(_e):divideScalar(math.max(0.12, (T * 0.6)))
				_g:copy(_e)
				A.left = a
			end
		end
	end
	A.goal:copy(_g)
	A.set = true
end
return {LandingController = LandingController}
