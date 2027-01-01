--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/camera.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _K1 = _arr({[0] = 1, 0.75, 0.5, length = 3})
local _K2 = _arr({[0] = 0, 0.3, 0.6, 0.85, length = 4})
local THREE = require(script.Parent.THREE)
local _m2 = require(script.Parent["util"])
local damp = _m2.damp
local _m3 = require(script.Parent["save"])
local profile, CAM_DEFAULTS = _m3.profile, _m3.CAM_DEFAULTS
local _m4 = require(script.Parent["skier"])
local BONE = _m4.BONE
local TPP = {chase = _arr({[0] = "Pościgowa", 5.9, 2.25, length = 3}), far = _arr({[0] = "Daleka", 9.6, 3.7, length = 3}), close = _arr({[0] = "Bliska", 4, 1.7, length = 3}), low = _arr({[0] = "Niska", 4.7, 0.85, length = 3})}
local SHOTS = {auto = "Reżyser", side = "Z boku", front = "Z przodu", rear = "Z tyłu", drone = "Z drona", post = "Przy trasie"}
local function viewOf(c) return (if (c == "fpp") then "pov" else (if (c == "film") then "film" else "tpp")) end
local function V() return THREE.Vector3.new() end
local function Qn() return THREE.Quaternion.new() end
local _a = V()
local _b = V()
local _c = V()
local _t = V()
local _u = V()
local _q = Qn()
local _body = Qn()
local _cam = Qn()
local _dq = Qn()
local _inv = Qn()
local _to = Qn()
local _I = Qn()
local _e = THREE.Euler.new(0, 0, 0, "YXZ")
local _m = THREE.Matrix4.new()
local UP = THREE.Vector3.new(0, 1, 0)
local function vert(h, k)
	if k == nil then
		k = 1
	end
	return (((2 * math.atan(((math.tan(((h * math.pi) / 360)) * 0.5625) / k))) * 180) / math.pi)
end
local LENS = 0.7
local function spring(s, to, dt, w, z, ff, round)
	if ff == nil then
		ff = 0
	end
	if round == nil then
		round = false
	end
	local n = math.ceil((dt / 0.008))
	local h = (dt / n)
	for i = 0, n - 1 do
		local e = (if _T(round) then wrapPi((to - s.x)) else (to - s.x))
		s.v = s.v + ((((w * w) * e) + (((2 * z) * w) * (ff - s.v))) * h)
		s.x = s.x + (s.v * h)
	end
	do return s.x end
end
local function S0() return {x = 0, v = 0} end
local function drift(t, s) return (((math.sin(((t * 0.83) + s)) * 0.5) + (math.sin(((t * 1.37) + (s * 2.3))) * 0.32)) + (math.sin(((t * 2.21) + (s * 4.1))) * 0.18)) end
local CameraRig
CameraRig = {}
CameraRig._get = {}
CameraRig.__index = function(o, k) local g = CameraRig._get[k] if g then return g(o) end return CameraRig[k] end
function CameraRig.ctor(self, g)
	self.g = g
	self.T = {d = 5.9, h = 2.25, fp = 0, sl = 0}
	self.pos = V()
	self.q = Qn()
	self.look = V()
	self.fov = 60
	self.near = 0.35
	self.lens = 0
	self.cut = false
	self.H = {yaw = S0(), pit = S0(), rol = S0(), nod = S0(), tw = S0(), off = Qn(), rv = 0, k = 0, b = Qn(), on = false, pos = V(), q = Qn(), at = nil}
	self.F = {shot = "", t = 0, dur = 0, side = 1, n = 0, bad = 0, pos = V(), look = V(), at = V(), fov = 42}
end
function CameraRig.new(...) local o = setmetatable({}, CameraRig) CameraRig.ctor(o, ...) return o end
function CameraRig._get.S(self)
	do return profile.d.settings end
end
function CameraRig.land(self, v)
	local k = self.S.camShake
	local H = self.H
	H.nod.v = H.nod.v - ((clamp((v - 1.2), 0, 11) * 0.085) * k)
	H.tw.v = H.tw.v + ((((math.random() - 0.5) * clamp((v - 3), 0, 9)) * 0.06) * k)
end
function CameraRig.jump(self, pop)
	self.H.nod.v = self.H.nod.v + (if _T(pop) then 0.34 else 0.16)
end
function CameraRig.crash(self)
	local k = self.S.camShake
	self.H.nod.v = self.H.nod.v - (0.5 * k)
	self.H.tw.v = self.H.tw.v + (((if (math.random() < 0.5) then -1 else 1) * 0.5) * k)
end
function CameraRig.anchor(self, dt, snap, hs, keep)
	if keep == nil then
		keep = 0
	end
	local P = self.g.player
	local A
	do
		if not _T(self.anc) then
			self.anc = V()
		end
		A = self.anc
	end
	local T = self.T
	local W = (if _T(self.g.world.tiles) then self.g.world.tiles else self.g.world.terrain)
	local want = 0
	if _T(snap) then
		T.dh = 0
	end
	if ((((not _T(P.crashed)) and (not _T(P.seat))) and (P.airT < 0.06)) and (hs > 3)) then
		local L = clamp((hs * 0.6), 3, 20)
		local ux = ((P.vel.x / hs) * L)
		local uz = ((P.vel.z / hs) * L)
		local h0 = W:height(P.pos.x, P.pos.z)
		local S = (2 * h0)
		local w = 2
		for i = 1, 6 do
			local q = (1 + math.cos(((math.pi * i) / 7)))
			local u = (i / 7)
			S = S + (q * (W:height((P.pos.x + (ux * u)), (P.pos.z + (uz * u))) + W:height((P.pos.x - (ux * u)), (P.pos.z - (uz * u)))))
			w = w + (2 * q)
		end
		local r = (P.pos.y - P.g.h)
		T.ride = (if (_T(snap) or (T.ride == nil)) then r else damp(T.ride, r, 2.5, dt))
		want = (((h0 - (S / w)) + r) - T.ride)
		want = want * (1 - smooth(0.5, 1.3, math.abs(want)))
	else
		T.ride = nil
	end
	local m = ((if ((P.airT > 0.06) or _T(P.crashed)) then 0.9 else 2.5) * dt)
	local was = (if _T(T.dh) then T.dh else 0)
	T.dh = (was + clamp((want - was), (-m), m))
	T.dv = (if (dt > 0) then damp((if _T(T.dv) then T.dv else 0), ((T.dh - was) / dt), 30, dt) else 0)
	A:copy(P.pos)
	A.y = A.y - (T.dh * (1 - keep))
	do return A end
end
function CameraRig.ride(self, dt, snap)
	local g = self.g
	local P = g.player
	local S = self.S
	local T = self.T
	local K = g.input.look
	local o = g.orb
	local v = viewOf(S.camera)
	local sp = P.speed
	local seat = P.seat
	local hs = _hypot(P.vel.x, P.vel.z)
	self.cut = snap
	if (_T(K) and ((_T(K.x) or _T(K.y)) or _T(K.held))) then
		o.y = clamp((o.y - (K.x * 0.0052)), -9, 9)
		o.p = clamp((o.p + (K.y * 0.0035)), -0.75, 0.75)
		o.t = 1.1
	else
		do
			o.t = o.t - dt
			if ((o.t < 0) and (not _T(seat))) then
				o.y = damp(wrapPi(o.y), 0, (2.6 * S.camSens), dt)
				o.p = damp(o.p, 0, (2.6 * S.camSens), dt)
			end
		end
	end
	if _T(snap) then
		o.p = 0
		o.y = 0
	end
	local function D(k, v, r) T[k] = (if (_T(snap) or (T[k] == nil)) then v else damp(T[k], v, r, dt)) end
	local was = T.fp
	D("fp", (if (v == "pov") then 1 else 0), 6.5)
	if (if (v == "pov") then (T.fp > 0.985) else (T.fp < 0.015)) then
		T.fp = (if (v == "pov") then 1 else 0)
	end
	local A = self:anchor(dt, snap, hs, (1 - math.min(1, (S.camStab * 1.34))))
	D("air", (if _T(P.air) then sat((P.airT * 1.6)) else 0), (if _T(P.air) then 5 else 2.2))
	D("up", (if _T(P.air) then math.max(0, (P.pos.y - P.g.h)) else 0), (if _T(P.air) then 4 else 2.5))
	if (v == "film") then
		self:film(dt, snap, A, hs, D)
	else
		if (T.fp < 1) then
			self:chase(dt, snap, A, hs, D)
		else
			self.warmed = false
		end
	end
	if (T.fp > 0) then
		do
			local _6 = dt
			local _5 = (if _T(snap) then snap else (was == 0))
			self:pov(_6, (if _T(_5) then _5 else (not _T(self.H.on))), A, hs, D)
		end
		local f = smooth(0, 1, T.fp)
		self.pos:lerp(self.H.pos, f)
		self.q:slerp(self.H.q, f)
		self.fov = lerp(self.fov, self.H.fov, f)
		self.lens = ((f * S.povLens) * LENS)
		self.near = (if (T.fp > 0.6) then (if (self.g.camera.aspect < 1) then 0.28 else 0.25) else 0.35)
	else
		self.H.on = false
		self.lens = 0
		self.near = 0.35
	end
	do return v end
end
function CameraRig.chase(self, dt, snap, A, hs, D)
	local g = self.g
	local P = g.player
	local S = self.S
	local T = self.T
	local F = g.feel
	local W = g.world
	local sp = P.speed
	local seat = P.seat
	local o = g.orb
	local se = S.camSens
	local M
	do
		local _7 = TPP[S.camera]
		local _8 = (if _T(_7) then _7 else TPP[S.camTp])
		M = (if _T(_8) then _8 else TPP.chase)
	end
	local fx = (if (_T(S.speedFx) and (not _T(seat))) then 1 else 0)
	local head = (if _T(seat) then (P.yaw + 2.45) else (if ((hs > 3) and (not _T(P.crashed))) then math.atan2((-P.vel.x), (-P.vel.z)) else (if _T(P.crashed) then g.camYaw else P.yaw)))
	g.camYaw = (if _T(snap) then head else (g.camYaw + (wrapPi((head - g.camYaw)) * (1 - math.exp((((-(if _T(P.air) then 1.8 else (if _T(seat) then 1.6 else 6.8))) * se) * dt))))))
	local sl = (if _T(seat) then 0 else ((if _T(W.open) then (-W:pitch(P.pos.x, P.pos.z, g.camYaw)) else (-W.course:slope((-P.pos.z)))) * 0.78))
	D("sl", sl, 2.5)
	D("roll", (if ((not _T(P.crashed)) and (not _T(seat))) then (clamp((F.l * 0.0052), -0.062, 0.062) * S.camTilt) else 0), (3.2 * se))
	D("lead", (fx * clamp(((-F.l) * 0.07), -0.95, 0.95)), (3 * se))
	D("swing", ((fx * (if (not _T(P.crashed)) then 1 else 0)) * clamp(((-F.l) * 0.011), -0.15, 0.15)), (2.4 * se))
	local big = sat(((T.up - 0.8) / 3.5))
	D("side", (if (_T(P.air) and (P.airT > 0.2)) then ((big * 0.3) * (if (P.spin < -0.5) then -1 else 1)) else 0), (if _T(P.air) then 1.6 else 2.2))
	D("d", (((((((if _T(seat) then 4.6 else M[1]) * S.camDist) + (T.air * 0.35)) + clamp((T.up * 0.3), 0, 3.4)) * (1 - ((fx * 0.13) * sat((sp / 34))))) + (sp * (if _T(fx) then 0.01 else 0.018))) + (fx * clamp((F.a * 0.1), -0.45, 0.75))), 4.5)
	D("h", (((((if _T(seat) then 1.9 else M[2]) * S.camHeight) * (1 - ((0.1 * sat((math.abs(F.l) / 14))) * fx))) + (T.air * 0.5)) + clamp((T.up * 0.1), 0, 1)), 4.5)
	local yaw = (((g.camYaw + o.y) + T.swing) + T.side)
	local pit = o.p
	local cp = math.cos(pit)
	_c:set(((-math.sin(yaw)) * cp), (T.sl - math.sin(pit)), ((-math.cos(yaw)) * cp)):normalize()
	_a:copy(A):addScaledVector(_c, (-T.d))
	_a.y = _a.y + T.h
	_b:copy(A):addScaledVector(_c, (((if _T(seat) then 0 else (4.2 + (sp * 0.07))) * (1 - (T.air * 0.85))) * math.cos(o.y)))
	_b.x = _b.x + (math.cos(yaw) * T.lead)
	_b.z = _b.z - (math.sin(yaw) * T.lead)
	_b.y = _b.y + (lerp(1.2, 0.95, T.air) - clamp((T.up * 0.2), 0, 1.5))
	local up = 0
	local _9 = JS.list(_K1)
	for _10 = 0, _9.length - 1 do
		local k = _9[_10]
		local x = lerp(A.x, _a.x, k)
		local z = lerp(A.z, _a.z, k)
		local y = lerp((A.y + 1), _a.y, k)
		local h = (W:height(x, z) + (lerp(0.5, 1, k) * math.min(1, (0.35 + ((M[2] * S.camHeight) * 0.5)))))
		if (h > y) then
			up = math.max(up, ((h - y) / k))
		end
	end
	_a.y = _a.y + up
	self:dodge(_a)
	if (_T(snap) or (not _T(self.off))) then
		self.off = _a:clone():sub(A)
		self.lo = _b:clone():sub(A)
	else
		local k = (1 - math.exp(((-9 * math.sqrt(se)) * dt)))
		self.off:lerp(_t:subVectors(_a, A), k)
		self.lo:lerp(_t:subVectors(_b, A), k)
	end
	local vy = (if ((dt > 0) and (T.py ~= nil)) then clamp(((A.y - T.py) / dt), -60, 60) else P.vel.y)
	if (dt > 0) then
		T.py = A.y
		if ((_T(snap) or _T(seat)) or _T(P.crashed)) then
			T.vy = vy
			T.sag = (if _T(snap) then 0 else ((if _T(T.sag) then T.sag else 0) * math.exp((-6 * dt))))
		else
			T.vy = damp((if T.vy ~= nil then T.vy else vy), vy, 10, dt)
			T.sag = clamp((((if _T(T.sag) then T.sag else 0) + ((T.vy - vy) * dt)) * math.exp((-6 * dt))), -0.4, 0.4)
		end
	end
	self.pos:addVectors(A, self.off)
	self.look:addVectors(A, self.lo)
	if _T(T.sag) then
		self.pos.y = self.pos.y + T.sag
		self.look.y = self.look.y + (T.sag * 0.8)
	end
	local low = math.min(0.65, ((M[2] * S.camHeight) * 0.62))
	local h2 = W:height(self.pos.x, self.pos.z)
	local need = math.max(0, ((h2 + low) - self.pos.y))
	T.lift = (if _T(snap) then need else damp((if _T(T.lift) then T.lift else 0), need, (if (need > (if _T(T.lift) then T.lift else 0)) then 18 else 4), dt))
	self.pos.y = math.max((self.pos.y + T.lift), (h2 + (low * 0.62)))
	self:aim(T.roll)
	local sm = (if _T(fx) then (((sat((sp / 36)) ^ 1.25) * 18) + clamp((F.a * 0.35), -1.5, 2.5)) else (sat((sp / 38)) * 11))
	self.fov = (((vert(S.camFov) + sm) - (g.punch * 5)) + (big * 3))
end
function CameraRig.dodge(self, p)
	local _11 = JS.list(self.g.world:near(p.x, p.z))
	for _12 = 0, _11.length - 1 do
		local q = _11[_12]
		if (((not _T(q.tree)) and ((q.r > 1.4) or _T(q.tall))) and (p.y < (q.top + 0.6))) then
			local l = _hypot((q.x - p.x), (q.z - p.z))
			local m = (q.r + 0.6)
			if (l >= m) then
				continue
			end
			if ((not _T(q.tall)) or ((q.top - p.y) < 2)) then
				p.y = (q.top + 0.6)
			else
				p.x = (q.x + (((p.x - q.x) * m) / (if _T(l) then l else 1)))
				p.z = (q.z + (((p.z - q.z) * m) / (if _T(l) then l else 1)))
			end
		end
	end
end
function CameraRig.aim(self, roll)
	if roll == nil then
		roll = 0
	end
	_m:lookAt(self.pos, self.look, UP)
	self.q:setFromRotationMatrix(_m)
	if _T(roll) then
		self.q:multiply(_dq:setFromAxisAngle(_t:set(0, 0, 1), roll))
	end
end
function CameraRig.shot(self, n, t, s, A, hs)
	local S = self.S
	local F = self.F
	local P = self.g.player
	local dx = S.camDist
	local hy = S.camHeight
	local y = self.g.camYaw
	local function f(v) return ((-math.sin(y)) * v) end
	local function r(v) return (math.cos(y) * v) end
	local sl = (if _T(self.T.fs) then self.T.fs else 0)
	local function at(fw, side, up) return _a:set(((A.x + f(fw)) + r(side)), ((A.y + up) + (sl * fw)), ((A.z - (math.cos(y) * fw)) - (math.sin(y) * side))) end
	local function see(fw, up) return _b:set((A.x + f(fw)), ((A.y + up) + (sl * fw)), (A.z - (math.cos(y) * fw))) end
	local run = sat((hs / 20))
	local zoom = clamp((t / 7), 0, 1)
	if (n == "side") then
		at(lerp(2.6, -0.8, zoom), ((s * 5.2) * dx), (1.15 * hy))
		see((0.9 + (run * 0.9)), 0.95)
		do return _arr({[0] = 44, 0.55, length = 2}) end
	end
	if (n == "front") then
		at(((lerp(7.4, 5.2, zoom) * dx) + (run * 0.8)), (s * 1.7), (1.15 * hy))
		see(0, 1)
		do return _arr({[0] = 43, 0.6, length = 2}) end
	end
	if (n == "quarter") then
		local a = (s * lerp(0.55, 1.5, zoom))
		local q = (5.6 * dx)
		at((math.cos(a) * q), (math.sin(a) * q), (1 * hy))
		see(0.3, 0.95)
		do return _arr({[0] = 46, 0.55, length = 2}) end
	end
	if (n == "rear") then
		at((-3.7 * dx), (s * lerp(0.5, 1.3, zoom)), (0.62 * hy))
		see((3.2 + (run * 2)), 0.95)
		do return _arr({[0] = 60, 0.42, length = 2}) end
	end
	if (n == "drone") then
		at((-8.5 * dx), (s * lerp(5.5, 2, zoom)), (7.2 * hy))
		see((3.5 + (run * 3)), 0.6)
		do return _arr({[0] = 46, 3, length = 2}) end
	end
	if (n == "air") then
		local a = (s * (1.25 + (t * 0.35)))
		local q = ((5.4 + (self.T.up * 0.25)) * dx)
		at((math.cos(a) * q), (math.sin(a) * q), (0.35 - clamp((self.T.up * 0.35), 0, 1.6)))
		see(0, 0.95)
		do return _arr({[0] = 50, 0.5, length = 2}) end
	end
	_a:copy(F.at)
	see(0, 0.95)
	do return _arr({[0] = clamp((700 / math.max(6, F.at:distanceTo(P.pos))), 15, 56), 0, length = 2}) end
end
function CameraRig.clear(self, a, A)
	local W = self.g.world
	local _13 = JS.list(_K2)
	for _14 = 0, _13.length - 1 do
		local k = _13[_14]
		local x = lerp(a.x, A.x, k)
		local y = lerp(a.y, (A.y + 1), k)
		local z = lerp(a.z, A.z, k)
		if ((W:height(x, z) + 0.15) > y) then
			do return false end
		end
		local _15 = JS.list(W:near(x, z))
		for _16 = 0, _15.length - 1 do
			local q = _15[_16]
			if ((q.top > (y - 0.2)) and (_hypot((q.x - x), (q.z - z)) < (q.r + (if _T(q.tree) then (if _T(k) then 0.5 else 1.3) else 0.3)))) then
				do return false end
			end
		end
	end
	do return true end
end
function CameraRig.plant(self, A, s, hs)
	local y = self.g.camYaw
	local W = self.g.world
	local d = math.max(9, (hs * 1.5))
	local o = ((s * 4.4) * self.S.camDist)
	self.F.at:set(((A.x - (math.sin(y) * d)) + (math.cos(y) * o)), 0, ((A.z - (math.cos(y) * d)) - (math.sin(y) * o)))
	self.F.at.y = (W:height(self.F.at.x, self.F.at.z) + (1.25 * self.S.camHeight))
end
return {TPP = TPP, SHOTS = SHOTS, viewOf = viewOf, CameraRig = CameraRig}
