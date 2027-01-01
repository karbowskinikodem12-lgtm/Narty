--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/contact.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local DT = _m3.DT
local _m4 = require(script.Parent["snowsurface"])
local SNOW, snowAt, pressure, grip, plough, glide = _m4.SNOW, _m4.snowAt, _m4.pressure, _m4.grip, _m4.plough, _m4.glide
local _m5 = require(script.Parent["skigeo"])
local ZS, NS, HW, DW, ROCK, TIP, TAIL = _m5.ZS, _m5.NS, _m5.HW, _m5.DW, _m5.ROCK, _m5.TIP, _m5.TAIL
local function V() return THREE.Vector3.new() end
local X = V()
local Y = V()
local Z = V()
local c = V()
local r = V()
local v = V()
local n = V()
local t = V()
local l = V()
local F = V()
local T = V()
local f = V()
local f0 = V()
local _t = V()
local P1 = {}
local P2 = {}
local POINTS = JS.from({length = NS}, function() return {on = false, n = V(), r = V(), v = V(), snow = {}, N0 = 0, kn = 0, cn = 0, cy = 1, N = 0, fx = 0, tilt = 0, roll = 0, gap = 0, share = 0} end)
local SIDE = 0.7
local function wallOf(g, y, R, out)
	local m = g.ramp
	if (((not _T(m)) or _T(m.mound)) or _T(m.arc)) then
		do return 0 end
	end
	local k = clamp((g.u / m.L), 0, 1)
	local top = (if _T(m.box) then g.add else ((m.H * k) * k))
	local w = math.abs(g.v)
	local up = (((g.h - g.add) + top) - y)
	if ((top < 0.4) or (up < 0.06)) then
		do return 0 end
	end
	local sl = (if _T(m.box) then 1000 else (top / SIDE))
	local q = _hypot(sl, 1)
	local over = ((up * g.ny) + R)
	local side = ((((((m.W / 2) - w) * sl) + up) / q) + R)
	local face = ((m.L - g.u) + R)
	local pen = math.min(side, face)
	if ((pen <= 0) or ((w < (m.W / 2)) and (pen > (over * 0.8)))) then
		do return 0 end
	end
	if (side <= face) then
		local a = (if (g.v < 0) then -1 else 1)
		out:set((((math.cos(m.yaw) * a) * sl) / q), (1 / q), ((((-math.sin(m.yaw)) * a) * sl) / q))
	else
		out:set((-math.sin(m.yaw)), 0, (-math.cos(m.yaw)))
	end
	do return pen end
end
local function floated(snow, k)
	snow.k = snow.k * (1 + (snow.pow * (k - 1)))
	do return snow end
end
local SkiContactSolver
SkiContactSolver = {}
SkiContactSolver.__index = SkiContactSolver
function SkiContactSolver.ctor(self, ...)
	self.float = 1
end
function SkiContactSolver.new(...) local o = setmetatable({}, SkiContactSolver) SkiContactSolver.ctor(o, ...) return o end
function SkiContactSolver.begin(self, S, B)
	local i = S.i
	local q = B.q[i]
	self.q = q
	self.p = B.p[i]
	self.V0 = B.v[i]
	self.W = B.o[i]
	X:set(1, 0, 0):applyQuaternion(q)
	Y:set(0, 1, 0):applyQuaternion(q)
	Z:set(0, 0, 1):applyQuaternion(q)
	F:set(0, 0, 0)
	T:set(0, 0, 0)
	S.box = nil
	S.wallV = 0
	S.wall = 0
	S.side = false
	S.sink = 0
end
function SkiContactSolver.push(self)
	F:add(f)
	T:add(_t:crossVectors(r, f))
end
function SkiContactSolver.detect(self, S, world, sp)
	for s = 0, NS - 1 do
		local P = POINTS[s]
		P.on = false
		P.roll = 0
		P.fx = 0
		P.N = 0
		c:copy(self.p):addScaledVector(Z, ZS[s]):addScaledVector(Y, (ROCK[s] + S.bend[s]))
		local g = world:ground(c.x, c.z, S.g[s])
		n:set(g.nx, g.ny, g.nz)
		r:copy(c):sub(self.p)
		v:crossVectors(self.W, r):add(self.V0):addScaledVector(Y, S.bv[s])
		local gap = ((g.h - c.y) * g.ny)
		local bx
		do
			local _6 = g.ramp
			bx = (if _T((if _6 ~= nil then _6.box else nil)) then g.ramp else nil)
		end
		S.pt[s]:copy(c)
		S.nn[s]:copy(n)
		if (_T(bx) and (gap > 0.13)) then
			_t:set(math.cos(bx.yaw), 0, (-math.sin(bx.yaw))):multiplyScalar((if (g.v < 0) then -1 else 1))
			f:copy(_t):multiplyScalar(clamp(((16000 * ((bx.W / 2) - math.abs(g.v))) - (160 * v:dot(_t))), 0, 1500))
			self:push()
			S.side = true
			gap = gap - (g.add * g.ny)
			bx = nil
		end
		local wp = (if (_T(bx) or (not _T(g.ramp))) then 0 else wallOf(g, c.y, 0, _t))
		if _T(wp) then
			S.wall = math.max(S.wall, (g.h - c.y))
			if (_t.y > 0) then
				S.wallV = math.max(S.wallV, (-v:dot(_t)))
			end
			f:copy(_t):multiplyScalar(clamp(((16000 * math.min(wp, 0.12)) - (160 * v:dot(_t))), 0, 2500))
			self:push()
			S.side = true
			continue
		end
		if (s == 3) then
			S.alt = clamp((-gap), -0.1, 3)
		end
		if (gap < -0.12) then
			continue
		end
		if (((g.h - c.y) > 0.42) and (Y.y > 0.3)) then
			S.wall = math.max(S.wall, (g.h - c.y))
		end
		local cy = Y:dot(n)
		local tilt = clamp((X:dot(n) + (S.twist[s] * cy)), -1, 1)
		local snow = floated(snowAt(g, bx, sp, P.snow), self.float)
		local vb = (v:dot(n) - (S.bv[s] * cy))
		local h = (HW[s] * tilt)
		pressure(snow, (gap + h), vb, P1)
		pressure(snow, (gap - h), vb, P2)
		if (((P1.N + P2.N) <= 0) and (gap < -0.03)) then
			continue
		end
		if _T(bx) then
			S.box = bx
		end
		P.on = true
		P.gap = gap
		P.cy = cy
		P.tilt = tilt
		P.N0 = (P1.N + P2.N)
		P.kn = (P1.kn + P2.kn)
		P.cn = (P1.cn + P2.cn)
		P.share = ((P2.N - P1.N) / math.max(1, (P1.N + P2.N)))
		P.n:copy(n)
		P.r:copy(r)
		P.v:copy(v)
	end
	for s = 3, 4 do
		local P = POINTS[s]
		if _T(P.on) then
			P.N = clamp(P.N0, 0, SNOW.nMax)
		end
	end
end
function SkiContactSolver.solve(self, S, k)
	local load = 0
	local lat = 0
	local cop = 0
	local sv = 0
	local sl = 0
	local e0 = 0
	local pw = 0
	S.n:set(0, 0, 0)
	for s = 0, NS - 1 do
		local P = POINTS[s]
		local N = P.N
		local mid = ((s == 3) or (s == 4))
		S.FN[s] = N
		S.on[s] = (if (N > 0) then 1 else 0)
		if (N <= 0) then
			S.slipS[s] = S.slipS[s] * 0.8
			S.FD[s] = 0
			S.FS[s] = 0
			if (not _T(mid)) then
				f:copy(Y):multiplyScalar(S.FD0[s])
				r:copy(Z):multiplyScalar(ZS[s])
				self:push()
			end
			continue
		end
		local snow = P.snow
		local tilt = P.tilt
		local cy = P.cy
		local z = ZS[s]
		local ed = math.asin(math.min(1, math.abs(tilt)))
		n:copy(P.n)
		r:copy(P.r)
		v:copy(P.v)
		S.sink = math.max(S.sink, (P.gap * snow.pow))
		local dip = (P.gap + (HW[s] * math.abs(tilt)))
		if (dip > S.dip[s]) then
			S.dip[s] = dip
		end
		local bite = clamp(((-P.share) * math.sign(tilt)), 0, 1)
		local psi = ((-(((DW[s] * cy) * math.sign(tilt)) + (S:slope(s) * tilt))) * bite)
		S.psi[s] = psi
		f0:copy(Z):negate():addScaledVector(n, Z:dot(n)):normalize()
		_t:crossVectors(n, f0)
		t:copy(f0):multiplyScalar(math.cos(psi)):addScaledVector(_t, math.sin(psi))
		l:crossVectors(t, n)
		S.ll[s]:copy(l)
		S.tt[s]:copy(t)
		local vl = v:dot(t)
		local vs = v:dot(l)
		local al = math.abs(vl)
		grip(snow, ed, ((vs * tilt) >= 0), k)
		local lim = (plough(snow, (math.abs(vs) / (al + 0.8))) * N)
		local y = S.slipS[s]
		y = y + ((vs - ((al * y) / SNOW.relax)) * DT)
		local Sd = (-((SNOW.ks * y) + (SNOW.cs * vs)))
		if (math.abs(Sd) > lim) then
			Sd = (math.sign(Sd) * lim)
			y = clamp(((-(Sd + (SNOW.cs * vs))) / SNOW.ks), -0.05, 0.05)
		end
		S.slipS[s] = y
		local D = (-((((math.min(1, (al * 6)) * math.sign(vl)) * (glide(snow, k) + ((if _T(k.heap) then k.heap else 0) * (1 - (0.5 * snow.ic))))) * N) + (((((snow.pow * (1.1 + (5 * math.max(0, P.gap)))) * (1 - (0.3 * smooth(8, 20, al)))) * vl) * 0.42) / k.float)))
		S.FS[s] = Sd
		S.FD[s] = D
		f:copy(n):multiplyScalar(N):addScaledVector(l, Sd):addScaledVector(t, D)
		local roll = ((P.share * N) * HW[s])
		P.roll = (roll * cy)
		load = load + N
		lat = lat + Sd
		cop = cop + (N * (-z))
		sv = sv + (vs * N)
		sl = sl + (vl * N)
		e0 = e0 + (tilt * N)
		pw = pw + (snow.pow * N)
		S.n:addScaledVector(n, N)
		if (not _T(mid)) then
			P.fx = (f:dot(Y) - (N * cy))
			f:addScaledVector(Y, ((-f:dot(Y)) + S.FD0[s]))
		end
		self:push()
		T:addScaledVector(_t:crossVectors(X, n), roll)
	end
	S.load = load
	S.lat = lat
	S.loadS = S.loadS + ((load - S.loadS) * 0.12)
	S.F:copy(F)
	if (load > 1) then
		S.n:normalize()
		S.cop = (cop / load)
		S.vLat = (sv / load)
		S.vLong = (sl / load)
		S.edge = (e0 / load)
		S.pow = (pw / load)
	else
		S.n:set(0, 1, 0)
		S.vLong = 0
		S.vLat = 0
	end
end
function SkiContactSolver.deliver(self, S, B)
	if ((F:lengthSq() <= 0.000001) and (not _T(S.side))) then
		do return end
	end
	B:force(S.i, F)
	local m = _t:set(0, 0.05, 0):applyQuaternion(self.q)
	T:sub(f:crossVectors(m, F))
	B:torque(S.i, T)
end
local SKIN = _arr({[0] = _arr({[0] = 0, 0.15, _arr({[0] = 0, 0, 0.02, length = 3}), length = 3}), _arr({[0] = 1, 0.16, _arr({[0] = -0.09, 0.12, 0, length = 3}), length = 3}), _arr({[0] = 1, 0.16, _arr({[0] = 0.09, 0.12, 0, length = 3}), length = 3}), _arr({[0] = 2, 0.14, _arr({[0] = 0, 0.05, 0, length = 3}), length = 3}), _arr({[0] = 3, 0.06, _arr({[0] = 0, -0.3, 0, length = 3}), length = 3}), _arr({[0] = 4, 0.06, _arr({[0] = 0, -0.3, 0, length = 3}), length = 3}), _arr({[0] = 5, 0.055, _arr({[0] = 0, -0.27, 0, length = 3}), length = 3}), _arr({[0] = 6, 0.055, _arr({[0] = 0, -0.27, 0, length = 3}), length = 3}), _arr({[0] = 7, 0.075, _arr({[0] = 0, -0.41, 0, length = 3}), length = 3}), _arr({[0] = 8, 0.075, _arr({[0] = 0, -0.41, 0, length = 3}), length = 3}), length = 10})
local g0 = {}
local function bodyContact(B, world, hit)
	hit.limb = 0
	hit.trunk = 0
	if not _T(hit.at) then
		hit.at = SKIN:map(function() return {x = 0, z = 0, r = 0, d = 0, on = false} end)
	end
	local q = -1
	local _7 = JS.list(SKIN)
	for _8 = 0, _7.length - 1 do
		local _9 = _7[_8]
		local i, R, a = _9[0], _9[1], _9[2]
		local mark
		do
			local _10 = hit.at
			q = q + 1
			mark = _10[q]
		end
		mark.on = false
		r:set(a[0], a[1], a[2]):applyQuaternion(B.q[i])
		c:copy(B.p[i]):add(r)
		local g = world:ground(c.x, c.z, g0)
		local d = (((g.h - c.y) * g.ny) + R)
		if (d <= 0) then
			continue
		end
		local wp = (if _T(g.ramp) then wallOf(g, c.y, R, n) else 0)
		if _T(wp) then
			v:crossVectors(B.o[i], r):add(B.v[i])
			local vn = v:dot(n)
			local big = (i < 3)
			local N = clamp(((((if _T(big) then 26000 else 12000) * math.min(wp, 0.25)) * (1 - (0.75 * clamp((vn * 2.5), 0, 1)))) - ((if _T(big) then 520 else 100) * vn)), 0, (if _T(big) then 9000 else 2200))
			v:addScaledVector(n, (-vn))
			local sp = v:length()
			F:copy(n):multiplyScalar(N)
			if (sp > 0.001) then
				F:addScaledVector(v, ((-math.min((0.4 * N), (sp * (if _T(big) then 300 else 40)))) / sp))
			end
			B:force(i, F, c)
			if _T(big) then
				hit.trunk = hit.trunk + N
			else
				hit.limb = hit.limb + N
			end
			continue
		end
		do
			local _11 = c.x
			local _12 = c.z
			local _13 = math.sqrt(math.max(0.0009, ((R * R) - (math.max(0, (R - d)) ^ 2))))
			mark.on = true
			mark.x = _11
			mark.z = _12
			mark.d = d
			mark.r = _13
		end
		n:set(g.nx, g.ny, g.nz)
		v:crossVectors(B.o[i], r):add(B.v[i])
		local vn = v:dot(n)
		local big = (i < 3)
		local soft = (1 - (0.78 * (if _T(g.pw) then g.pw else 0)))
		local N = clamp((((((if _T(big) then 26000 else 12000) * soft) * math.min(d, 0.25)) * (1 - (0.75 * clamp((vn * 2.5), 0, 1)))) - ((if _T(big) then 520 else 100) * vn)), 0, (if _T(big) then 9000 else 2200))
		v:addScaledVector(n, (-vn))
		local sp = v:length()
		local fr = math.min((((0.6 + (0.35 * (1 - soft))) * (1 - (0.55 * (if _T(g.ic) then g.ic else 0)))) * N), (sp * (if _T(big) then 900 else 90)))
		F:copy(n):multiplyScalar(N)
		if (sp > 0.001) then
			F:addScaledVector(v, ((-fr) / sp))
		end
		B:force(i, F, c)
		if _T(big) then
			hit.trunk = hit.trunk + N
		else
			hit.limb = hit.limb + N
		end
	end
	do return hit end
end
local MESH = JS.concat(_arr({[0] = _arr({[0] = 0, 0.15, _arr({[0] = 0, 0, 0, length = 3}), length = 3}), length = 1}), _arr({[0] = _arr({[0] = 1, 0.17, _arr({[0] = 0, 0.05, 0, length = 3}), length = 3}), length = 1}), _arr({[0] = _arr({[0] = 2, 0.13, _arr({[0] = 0, 0.05, 0, length = 3}), length = 3}), length = 1}), _arr({[0] = _arr({[0] = 5, 0.05, _arr({[0] = 0, -0.25, 0, length = 3}), length = 3}), length = 1}), _arr({[0] = _arr({[0] = 6, 0.05, _arr({[0] = 0, -0.25, 0, length = 3}), length = 3}), length = 1}), _arr({[0] = _arr({[0] = 9, 0.07, _arr({[0] = 0, 0, 0, length = 3}), length = 3}), length = 1}), _arr({[0] = _arr({[0] = 10, 0.07, _arr({[0] = 0, 0, 0, length = 3}), length = 3}), length = 1}), (_arr({[0] = 11, 12, length = 2})):flatMap(function(i) return _arr({[0] = _arr({[0] = i, 0.02, _arr({[0] = 0, 0.03, TIP, length = 3}), length = 3}), _arr({[0] = i, 0.06, _arr({[0] = 0, 0.1, 0, length = 3}), length = 3}), _arr({[0] = i, 0.02, _arr({[0] = 0, 0.03, TAIL, length = 3}), length = 3}), length = 3}) end))
local function netContact(B, world, hit, H)
	local L = world.nets
	if (not _T(L)) then
		do return end
	end
	local k = world.course
	local dd = (-B.p[0].z)
	local deep = 0
	local trunk = 0
	local _14 = JS.list(L)
	for _15 = 0, _14.length - 1 do
		local M = _14[_15]
		if (((dd < (M.d0 - 2)) or (dd > (M.d1 + 2))) or ((M.s * (B.p[0].x - k:x(dd))) < (k:half(dd) - 0.5))) then
			continue
		end
		local _16 = JS.list(MESH)
		for _17 = 0, _16.length - 1 do
			local _18 = _16[_17]
			local i, R, a = _18[0], _18[1], _18[2]
			r:set(a[0], a[1], a[2]):applyQuaternion(B.q[i])
			c:copy(B.p[i]):add(r)
			local d = (-c.z)
			if ((d < M.d0) or (d > M.d1)) then
				continue
			end
			local tx = k:dx(d)
			local q = (1 / _hypot(1, tx))
			local out = (((((M.s * (c.x - k:x(d))) - k:half(d)) - 2.2) * q) + R)
			if (((out <= 0) or (out > 1.8)) or ((c.y - world.terrain:height(c.x, c.z)) > (1.75 + R))) then
				continue
			end
			n:set(((-M.s) * q), 0, (((-M.s) * tx) * q))
			v:crossVectors(B.o[i], r):add(B.v[i])
			local vn = v:dot(n)
			local big = (i < 2)
			local hard = smooth(3, 9, (-vn))
			local N = clamp(((((if _T(big) then (3000 + (1200 * hard)) else 1500) * out) * (1 - (0.8 * clamp((vn * 2), 0, 1)))) - ((if _T(big) then (320 + (220 * hard)) else 105) * vn)), 0, (if _T(big) then (5200 + (2300 * hard)) else 2200))
			v:addScaledVector(n, (-vn))
			local sp = v:length()
			F:copy(n):multiplyScalar(N)
			if (sp > 0.001) then
				F:addScaledVector(v, ((-math.min((0.25 * N), (sp * 60))) / sp))
			end
			B:force(i, F, c)
			if _T(big) then
				trunk = trunk + N
			end
			if ((out - R) > deep) then
				deep = (out - R)
				if _T(H) then
					H:set(c.x, c.y, c.z, deep)
				end
			end
		end
	end
	if (trunk > 2600) then
		hit.trunk = math.max(hit.trunk, (trunk * 0.4))
	end
	do return deep end
end
return {POINTS = POINTS, wallOf = wallOf, SkiContactSolver = SkiContactSolver, bodyContact = bodyContact, netContact = netContact}
