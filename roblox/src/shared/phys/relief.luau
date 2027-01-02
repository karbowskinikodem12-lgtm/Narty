--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/relief.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
local function strlen(s: string): number return #s end local HOUSES = (require(script.Parent.blanc) :: any).HOUSES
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
local WX, WY, DX, DY, VK, VS, _o, mm0
local _m1 = require(script.Parent["util"])
local Noise, rng = _m1.Noise, _m1.rng
local _m2 = require(script.Parent.blanc)
local AREA, altitude, REGIONS, PISTES, PARKS, LIFTS, ZONES, CHUTES, LINES, PEAKS, HUTS, VILLAGES = _m2.AREA, _m2.altitude, _m2.REGIONS, _m2.PISTES, _m2.PARKS, _m2.LIFTS, _m2.ZONES, _m2.CHUTES, _m2.LINES, _m2.PEAKS, _m2.HUTS, _m2.VILLAGES
local _m3 = require(script.Parent.blanc)
local SECRETS = _m3.SECRETS
local CELL = 53.1072
local function toX(u) return ((AREA.uc - u) * CELL) end
local function toZ(v) return ((AREA.vc - v) * CELL) end
local function toU(x) return (AREA.uc - (x / CELL)) end
local function toV(z) return (AREA.vc - (z / CELL)) end
local STEP = 6
local HC = 64
local FADE = 14
local ZC = 256
local KC = 96
local GRID = 768
local function key(i, j) return ((((i + 4096) * 8192) + j) + 4096) end
local function poly(P, x, z)
	local m = 1000000000
	do
		local i = 0
		local _4 = true
		while true do
			if _4 then
				_4 = false
			else
				i = i + 2
			end
			if not ((i + 3) < P.length) then break end
			local dx = (P[(i + 2)] - P[i])
			local dz = (P[(i + 3)] - P[(i + 1)])
			local t
			do
				local _7 = sat
				local _6 = (((x - P[i]) * dx) + ((z - P[(i + 1)]) * dz))
				local _5 = ((dx * dx) + (dz * dz))
				t = _7((_6 / (if _T(_5) then _5 else 1)))
			end
			local q = _hypot(((x - P[i]) - (dx * t)), ((z - P[(i + 1)]) - (dz * t)))
			if (q < m) then
				m = q
			end
		end
	end
	do return m end
end
local Way
Way = {}
Way.__index = Way
function Way.ctor(self, def, kind, P, wid)
	do
		local _8 = def
		local _9 = kind
		local _10 = ((kind ~= "piste") and (kind ~= "park"))
		local _11 = def.id
		local _12 = def.name
		local _13 = wid
		local _14 = P:map(function(p) return p[0] end)
		local _15 = P:map(function(p) return p[1] end)
		local _16 = P.length
		self.def = _8
		self.kind = _9
		self.wild = _10
		self.id = _11
		self.name = _12
		self.wid = _13
		self.X = _14
		self.Z = _15
		self.n = _16
	end
	self.len = ((self.n - 1) * STEP)
end
function Way.new(...) local o = setmetatable({}, Way) Way.ctor(o, ...) return o end
function Way.half(self, s)
	local f = clamp((s / STEP), 0, (self.n - 1.001))
	local i = _trunc(f)
	do return (self.hw[i] + ((self.hw[(i + 1)] - self.hw[i]) * (f - i))) end
end
function Way.at(self, s, o, out)
	if o == nil then
		o = 0
	end
	if out == nil then
		out = {}
	end
	local f = clamp((s / STEP), 0, (self.n - 1.001))
	local i = _trunc(f)
	local t = (f - i)
	local X = self.X
	local Z = self.Z
	local yaw = self:yaw(s)
	out.x = ((X[i] + ((X[(i + 1)] - X[i]) * t)) + (math.cos(yaw) * o))
	out.z = ((Z[i] + ((Z[(i + 1)] - Z[i]) * t)) - (math.sin(yaw) * o))
	out.yaw = yaw
	do return out end
end
function Way.yaw(self, s)
	local a = clamp(math.floor(((s / STEP) - 1)), 0, (self.n - 1))
	local b = math.min((self.n - 1), (a + 3))
	do return math.atan2((-(self.X[b] - self.X[a])), (-(self.Z[b] - self.Z[a]))) end
end
function Way.y(self, s)
	local f = clamp((s / STEP), 0, (self.n - 1.001))
	local i = _trunc(f)
	do return (self.Y[i] + ((self.Y[(i + 1)] - self.Y[i]) * (f - i))) end
end
function Way.slope(self, s)
	do return ((self:y((s - 6)) - self:y((s + 6))) / 12) end
end
local function spline(C)
	local P = _arr({length = 0})
	local n = C.length
	local function g(i) return C[clamp(i, 0, (n - 1))] end
	for i = 0, math.ceil((n - 1)) - 1 do
		for k = 0, 11 do
			local t = (k / 12)
			local a = g((i - 1))
			local b = g(i)
			local c = g((i + 1))
			local d = g((i + 2))
			P:push((_arr({[0] = 0, 1, length = 2})):map(function(j) return (0.5 * ((((2 * b[j]) + ((c[j] - a[j]) * t)) + ((((((2 * a[j]) - (5 * b[j])) + (4 * c[j])) - d[j]) * t) * t)) + (((((((3 * b[j]) - a[j]) - (3 * c[j])) + d[j]) * t) * t) * t))) end))
		end
	end
	P:push(C[(n - 1)])
	local out = _arr({[0] = P[0], length = 1})
	local left = STEP
	local p = P[0]
	do
		local i = 1
		local _17 = true
		while true do
			if _17 then
				_17 = false
			else
			end
			if not (i < P.length) then break end
			local q = P[i]
			local l = _hypot((q[0] - p[0]), (q[1] - p[1]))
			if (l >= left) then
				local t = (left / l)
				p = _arr({[0] = (p[0] + ((q[0] - p[0]) * t)), (p[1] + ((q[1] - p[1]) * t)), length = 2})
				out:push(p)
				left = STEP
			else
				left = left - l
				p = q
				i += 1
			end
		end
	end
	do return out end
end
local Relief
Relief = {}
Relief.__index = Relief
function Relief.ctor(self, alps)
	self.area = AREA.id
	do
		local _18 = AREA.uc
		self.uc = _18
		self.UC = _18
	end
	do
		local _19 = AREA.vc
		self.vc = _19
		self.VC = _19
	end
	do
		local _20 = {}
		JS.assign(_20, AREA)
		self.box = _20
	end
	self.rocks = JS.Map.new()
	self.regions = JS.concat(REGIONS)
	self.villages = JS.concat(VILLAGES)
	self.D = alps
	self.N = Noise.new(4518)
	self.cells = JS.Map.new()
	self.E = _arr({length = 0})
	self.zc = JS.Map.new()
	self.oz = 0
	self.ox = 0
	self.kick = JS.Map.new()
	self.pads = JS.Map.new()
	self.padL = _arr({length = 0})
	self.bz = 0
	self.bx = 0
	self.b = 0
	self.q = {K = 0, h = 0, t = 1000000000, o = 0, s = 0, w = 0, way = nil, lift = 1000000000}
	self.J = _arr({length = 0})
	self.W = _arr({length = 0})
	self.ways = _arr({length = 0})
	self.zones = ZONES:map(function(z)
		local P = _arr({length = 0})
		for i = 0, z.pts.length - 1, 2 do
			P:push(toX(z.pts[i]), toZ(z.pts[(i + 1)]))
		end
		local _21 = {}
		JS.assign(_21, z)
		_21.P = P
		do return _21 end
	end)
	local _22 = JS.list(self.zones)
	for _23 = 0, _22.length - 1 do
		local z = _22[_23]
		local R = (z.r + 130)
		local X = z.P:filter(function(_, i) return (math.fmod(i, 2) == 0) end)
		local Z = z.P:filter(function(_, i) return math.fmod(i, 2) end)
		for i = math.floor(((math.min(JS.unpack(X)) - R) / ZC)), math.floor(((math.max(JS.unpack(X)) + R) / ZC)) do
			for j = math.floor(((math.min(JS.unpack(Z)) - R) / ZC)), math.floor(((math.max(JS.unpack(Z)) + R) / ZC)) do
				local k = key(i, j)
				if (not self.zc:has(k)) then
					self.zc:set(k, _arr({length = 0}))
				end
				self.zc:get(k):push(z)
			end
		end
	end
	local _24 = JS.list(PISTES)
	for _25 = 0, _24.length - 1 do
		local p = _24[_25]
		local C = _arr({length = 0})
		for i = 0, p.pts.length - 1, 2 do
			C:push(_arr({[0] = toX(p.pts[i]), toZ(p.pts[(i + 1)]), length = 2}))
		end
		self:way(Way.new(p, "piste", spline(C), p.half))
	end
	local _26 = JS.list(PARKS)
	for _27 = 0, _26.length - 1 do
		local p = _26[_27]
		local a = ((p.dir * math.pi) / 180)
		local x = toX(p.at[0])
		local z = toZ(p.at[1])
		local C = _arr({length = 0})
		do
			local s = 0
			local _28 = true
			while true do
				if _28 then
					_28 = false
				else
					s = s + STEP
				end
				if not (s <= (p.len + 0.01)) then break end
				C:push(_arr({[0] = (x - (math.cos(a) * s)), (z - (math.sin(a) * s)), length = 2}))
			end
		end
		self:way(Way.new(p, "park", C, p.half))
	end
	local _29 = JS.list(CHUTES)
	for _30 = 0, _29.length - 1 do
		local c = _29[_30]
		self:way(Way.new(c, "chute", self:descend(toX(c.at[0]), toZ(c.at[1]), c.len), c.half))
	end
	local _31 = JS.list(SECRETS)
	for _32 = 0, _31.length - 1 do
		local c = _31[_32]
		if true then
			local w = self:way(Way.new(c, "secret", self:descend(toX(c.at[0]), toZ(c.at[1]), c.len), c.half))
			w.kicks = (if _T(c.kicks) then c.kicks else _arr({length = 0})):map(function(_33)
				local s, o, H, d0 = _33[0], _33[1], _33[2], _33[3]
				local drop = (if _T(d0) then d0 else 0)
				do return {s = s, o = o, H = H, drop = drop, L = (if _T(drop) then 20 else (9 + (H * 2.6))), W = (if _T(drop) then 60 else (3.4 + H))} end
			end)
		end
	end
	local _34 = JS.list(LINES)
	for _35 = 0, _34.length - 1 do
		local c = _34[_35]
		local C = _arr({length = 0})
		for i = 0, c.pts.length - 1, 2 do
			C:push(_arr({[0] = toX(c.pts[i]), toZ(c.pts[(i + 1)]), length = 2}))
		end
		self:way(Way.new(c, "line", spline(C), c.half))
	end
	self.lifts = LIFTS:map(function(l)
		local _36 = {}
		JS.assign(_36, l)
		_36.x0 = toX(l.top[0])
		_36.z0 = toZ(l.top[1])
		_36.x1 = toX(l.bottom[0])
		_36.z1 = toZ(l.bottom[1])
		return _36
	end)
	local _37 = JS.list(self.lifts)
	for _38 = 0, _37.length - 1 do
		local l = _37[_38]
		local L = _hypot((l.x1 - l.x0), (l.z1 - l.z0))
		local n = math.ceil((L / 24))
		l.len = L
		l.yaw = math.atan2((-(l.x1 - l.x0)), (-(l.z1 - l.z0)))
		for i = 0, n - 1 do
			self:put(_arr({[0] = l, -1, lerp(l.x0, l.x1, (i / n)), lerp(l.z0, l.z1, (i / n)), lerp(l.x0, l.x1, ((i + 1) / n)), lerp(l.z0, l.z1, ((i + 1) / n)), length = 6}), 24)
		end
		self:pad(l.x0, l.z0, 12, 12)
		self:pad(l.x1, l.z1, 12, 12)
	end
	self.huts = self:houses()
	self.peaks = PEAKS:map(function(_39)
		local name, u, v, alt = _39[0], _39[1], _39[2], _39[3]
		local m = -1000000000
		local a = 0
		local b = 0
		for i = -6, 6 do
			for j = -6, 6 do
				local h = self:base(toX((u + (i / 3))), toZ((v + (j / 3))))
				if (h > m) then
					m = h
					a = toX((u + (i / 3)))
					b = toZ((v + (j / 3)))
				end
			end
		end
		do return {name = name, x = a, z = b, alt = alt} end
	end)
end
function Relief.new(...) local o = setmetatable({}, Relief) Relief.ctor(o, ...) return o end
function Relief.rebase(self, u, v)
	local ox = (_round((((self.UC - u) * CELL) / GRID)) * GRID)
	local oz = (_round((((self.VC - v) * CELL) / GRID)) * GRID)
	local dx = (ox - self.ox)
	local dz = (oz - self.oz)
	if ((not _T(dx)) and (not _T(dz))) then
		do return false end
	end
	self.ox = ox
	self.oz = oz
	self:enter()
	local _40 = JS.list(self.E)
	for _41 = 0, _40.length - 1 do
		local e = _40[_41]
		e[2] = e[2] - dx
		e[3] = e[3] - dz
		e[4] = e[4] - dx
		e[5] = e[5] - dz
	end
	local _42 = JS.list(self.ways)
	for _43 = 0, _42.length - 1 do
		local w = _42[_43]
		for i = 0, w.n - 1 do
			w.X[i] = w.X[i] - dx
			w.Z[i] = w.Z[i] - dz
		end
	end
	local _44 = JS.list(self.zones)
	for _45 = 0, _44.length - 1 do
		local q = _44[_45]
		for i = 0, q.P.length - 1, 2 do
			q.P[i] = q.P[i] - dx
			do
				local _46 = (i + 1)
				q.P[_46] = q.P[_46] - dz
			end
		end
	end
	local _47 = JS.list(self.lifts)
	for _48 = 0, _47.length - 1 do
		local l = _47[_48]
		l.x0 = l.x0 - dx
		l.x1 = l.x1 - dx
		l.z0 = l.z0 - dz
		l.z1 = l.z1 - dz
	end
	local _49 = JS.list(_arr({[0] = self.padL, self.huts, self.peaks, length = 3}))
	for _50 = 0, _49.length - 1 do
		local L = _49[_50]
		local _51 = JS.list(L)
		for _52 = 0, _51.length - 1 do
			local p = _51[_52]
			p.x = p.x - dx
			p.z = p.z - dz
		end
	end
	self.kick:clear()
	do return true end
end
function Relief.enter(self)
	self.uc = (self.UC - (self.ox / CELL))
	self.vc = (self.VC - (self.oz / CELL))
	if (AREA.id == self.area) then
		AREA.uc = self.uc
		AREA.vc = self.vc
	end
end
function Relief.cell(self, x, z, c)
	do return key(math.floor(((x + self.ox) / c)), math.floor(((z + self.oz) / c))) end
end
function Relief.base(self, x, z)
	local _53 = self.D
	local h = _53.h
	local w = _53.w
	local n = _53.n
	local u = (self.uc - (x / CELL))
	local v = (self.vc - (z / CELL))
	local i = math.floor(u)
	local j = math.floor(v)
	local a = (u - i)
	local b = (v - j)
	local a2 = (a * a)
	local a3 = (a2 * a)
	local b2 = (b * b)
	local b3 = (b2 * b)
	local X = WX
	local Y = WY
	local dX = DX
	local dY = DY
	X[0] = ((((1 - (3 * a)) + (3 * a2)) - a3) / 6)
	X[1] = (((4 - (6 * a2)) + (3 * a3)) / 6)
	X[2] = ((((1 + (3 * a)) + (3 * a2)) - (3 * a3)) / 6)
	X[3] = (a3 / 6)
	dX[0] = (((-1 + (2 * a)) - a2) / 2)
	dX[1] = (((-4 * a) + (3 * a2)) / 2)
	dX[2] = (((1 + (2 * a)) - (3 * a2)) / 2)
	dX[3] = (a2 / 2)
	Y[0] = ((((1 - (3 * b)) + (3 * b2)) - b3) / 6)
	Y[1] = (((4 - (6 * b2)) + (3 * b3)) / 6)
	Y[2] = ((((1 + (3 * b)) + (3 * b2)) - (3 * b3)) / 6)
	Y[3] = (b3 / 6)
	dY[0] = (((-1 + (2 * b)) - b2) / 2)
	dY[1] = (((-4 * b) + (3 * b2)) / 2)
	dY[2] = (((1 + (2 * b)) - (3 * b2)) / 2)
	dY[3] = (b2 / 2)
	local s = 0
	local su = 0
	local sv = 0
	local inn = ((((i > 0) and (j > 0)) and (i < (w - 2))) and (j < (n - 2)))
	for q = 0, 3 do
		local r = ((j + q) - 1)
		if (not _T(inn)) then
			local m = ((2 * n) - 2)
			r = math.fmod((math.fmod(r, m) + m), m)
			if (r >= n) then
				r = (m - r)
			end
		end
		local p0
		local p1
		local p2
		local p3
		local o = (r * w)
		if _T(inn) then
			p0 = h[((o + i) - 1)]
			p1 = h[(o + i)]
			p2 = h[((o + i) + 1)]
			p3 = h[((o + i) + 2)]
		else
			local m = ((2 * w) - 2)
			local function f(c)
				c = math.fmod((math.fmod(c, m) + m), m)
				do return h[(o + (if (c >= w) then (m - c) else c))] end
			end
			p0 = f((i - 1))
			p1 = f(i)
			p2 = f((i + 1))
			p3 = f((i + 2))
		end
		local e = ((((p0 * X[0]) + (p1 * X[1])) + (p2 * X[2])) + (p3 * X[3]))
		s = s + (e * Y[q])
		sv = sv + (e * dY[q])
		su = su + (((((p0 * dX[0]) + (p1 * dX[1])) + (p2 * dX[2])) + (p3 * dX[3])) * Y[q])
	end
	self.bx = ((-su) * VK)
	self.bz = ((-sv) * VK)
	local _54 = ((s - AREA.sea) * VS)
	self.b = _54
	do return _54 end
end
function Relief.put(self, e, R)
	local x0 = e[2]
	local z0 = e[3]
	local x1 = e[4]
	local z1 = e[5]
	self.E:push(e)
	for i = math.floor(((math.min(x0, x1) - R) / HC)), math.floor(((math.max(x0, x1) + R) / HC)) do
		for j = math.floor(((math.min(z0, z1) - R) / HC)), math.floor(((math.max(z0, z1) + R) / HC)) do
			local k = key(i, j)
			local c = self.cells:get(k)
			if (not _T(c)) then
				do
					local _55 = self.cells
					local _56 = k
					c = _arr({length = 0})
					_55:set(_56, c)
				end
			end
			c:push(e)
		end
	end
end
function Relief.way(self, w)
	local X = w.X
	local Z = w.Z
	local n = w.n
	local Y = JS.typed(n)
	local T
	do
		local _57 = JS.typed(n)
		w.T = _57
		T = _57
	end
	local park = (w.kind == "park")
	local chute = (((w.kind == "chute") or (w.kind == "secret")) or (w.kind == "line"))
	local R = (if _T(park) then 14 else (if (w.kind == "chute") then 3 else 8))
	local wob = ((strlen(w.id) * 17.3) + w.wid)
	for i = 0, n - 1 do
		Y[i] = self:base(X[i], Z[i])
		local yaw = w:yaw((i * STEP))
		local c = ((self.bx * math.cos(yaw)) - (self.bz * math.sin(yaw)))
		T[i] = (if (_T(park) or _T(chute)) then 0 else clamp((c * 0.3), -0.13, 0.13))
	end
	local lo = JS.from(Y)
	local hi = JS.from(Y)
	local m = ((if (w.kind == "piste") then 0.045 else 0.02) * STEP)
	for i = 1, n - 1 do
		lo[i] = math.min(lo[i], (lo[(i - 1)] - m))
	end
	for i = (n - 2), 0, -1 do
		hi[i] = math.max(hi[i], (hi[(i + 1)] + m))
	end
	for i = 0, n - 1 do
		Y[i] = ((lo[i] + hi[i]) / 2)
	end
	if ((w.kind == "piste") or (w.kind == "line")) then
		local C = JS.from(Y)
		local F = JS.from(Y)
		local wild = (w.kind == "line")
		local t = ((if _T(wild) then 0.92 else 0.67) * STEP)
		local lim = (if _T(wild) then 16 else 42)
		for i = (n - 2), 0, -1 do
			C[i] = math.min(C[i], (C[(i + 1)] + t))
		end
		for i = 1, n - 1 do
			F[i] = math.max(F[i], (F[(i - 1)] - t))
		end
		for i = 0, n - 1 do
			Y[i] = Y[i] + clamp((((C[i] + F[i]) / 2) - Y[i]), (-lim), lim)
		end
	end
	for p = 0, 1 do
		local S = JS.from(Y)
		local Q = JS.from(T)
		for i = 0, n - 1 do
			local r = math.min(R, i, ((n - 1) - i))
			local s = 0
			local q = 0
			for k = (-r), r do
				s = s + S[(i + k)]
				q = q + Q[(i + k)]
			end
			Y[i] = (s / ((2 * r) + 1))
			T[i] = (q / ((2 * r) + 1))
		end
	end
	w.Y = Y
	if (not _T(park)) then
		for i = 0, n - 1 do
			local e = (smooth(0, 40, i) * smooth(0, 40, ((n - 1) - i)))
			local s = (i * STEP)
			Y[i] = Y[i] + (if _T(chute) then ((if (w.kind == "line") then 0 else (if (w.kind == "secret") then -1.5 else -2.2)) * e) else (((self.N:fbm((s / 62), wob, 2) * 1.5) + (self.N:get((s / 21), (wob + 9)) * 0.28)) * e))
		end
	end
	w.hw = JS.typed(n)
	for i = 0, n - 1 do
		w.hw[i] = (if _T(park) then w.wid else (w.wid * (1 + ((if _T(chute) then 0.3 else 0.45) * self.N:fbm((i / 19), (wob + 31), 2)))))
	end
	for i = 0, math.ceil((n - 1)) - 1 do
		self:put(_arr({[0] = w, i, X[i], Z[i], X[(i + 1)], Z[(i + 1)], length = 6}), ((w.wid * 1.25) + (if _T(chute) then 34 else (if _T(park) then 30 else (FADE + 12)))))
	end
	self.ways:push(w)
	do return w end
end
function Relief.descend(self, x, z, len)
	local P = _arr({[0] = _arr({[0] = x, z, length = 2}), length = 1})
	self:base(x, z)
	local dx = (-self.bx)
	local dz = (-self.bz)
	do
		local s = 0
		local _58 = true
		while true do
			if _58 then
				_58 = false
			else
				s = s + STEP
			end
			if not (s < len) then break end
			self:base(x, z)
			local g
			do
				local _59 = _hypot(self.bx, self.bz)
				g = (if _59 ~= 0 then _59 else 1)
			end
			local l
			do
				local _60 = _hypot(dx, dz)
				l = (if _60 ~= 0 then _60 else 1)
			end
			dx = (((dx / l) * 0.93) - ((self.bx / g) * 0.07))
			dz = (((dz / l) * 0.93) - ((self.bz / g) * 0.07))
			local q = _hypot(dx, dz)
			local w = (0.35 * math.sin(((s / 46) + x)))
			local ux = (dx / q)
			local uz = (dz / q)
			x = x + (((ux - (uz * w)) * STEP) / _hypot(1, w))
			z = z + (((uz + (ux * w)) * STEP) / _hypot(1, w))
			P:push(_arr({[0] = x, z, length = 2}))
		end
	end
	do return P end
end
function Relief.near(self, x, z)
	local q = self.q
	q.K = 0
	q.t = 1000000000
	q.way = nil
	q.lift = 1000000000
	q.ch = nil
	local C = self.cells:get(self:cell(x, z, HC))
	if (not _T(C)) then
		do return q end
	end
	local J = self.J
	local W = self.W
	local m = 0
	for i = 0, C.length - 1 do
		local e = C[i]
		local x0 = e[2]
		local z0 = e[3]
		local dx = (e[4] - x0)
		local dz = (e[5] - z0)
		local px = (x - x0)
		local pz = (z - z0)
		local L2 = ((dx * dx) + (dz * dz))
		local t = (((px * dx) + (pz * dz)) / L2)
		t = (if (t < 0) then 0 else (if (t > 1) then 1 else t))
		local ex = (px - (dx * t))
		local ez = (pz - (dz * t))
		local d2 = ((ex * ex) + (ez * ez))
		if (e[1] < 0) then
			if (d2 < q.lift) then
				q.lift = d2
			end
			continue
		end
		local k = 0
		while ((k < m) and (W[k] ~= e[0])) do
			k += 1
		end
		if (k == m) then
			do
				local _61 = m
				m = _61 + 1
				W[_61] = e[0]
			end
			do
				if not _T(J[k]) then
					J[k] = {}
				end
				local _62 = J[k]
				_62.d = 1000000000000000000
			end
		end
		local r = J[k]
		if (d2 < r.d) then
			r.d = d2
			r.i = e[1]
			r.t = t
			r.side = (if (((dx * ez) - (dz * ex)) < 0) then 1 else -1)
		end
	end
	local sw = 0
	local sh = 0
	for k = 0, m - 1 do
		local r = J[k]
		local w = W[k]
		local i = r.i
		local t = r.t
		local a = math.sqrt(r.d)
		local o = (a * (-r.side))
		local hw = (w.hw[i] + ((w.hw[(i + 1)] - w.hw[i]) * t))
		local e = (a - hw)
		if _T(w.wild) then
			if ((not _T(q.ch)) or (e < q.ce)) then
				q.ch = w
				q.ce = e
				q.co = o
				q.cs = ((i + t) * STEP)
				q.cy = (w.Y[i] + ((w.Y[(i + 1)] - w.Y[i]) * t))
				q.ca = a
				q.cw = hw
			end
			continue
		end
		local fade = (if (w.kind == "park") then 26 else FADE)
		local K = (1 - smooth(0, fade, e))
		local y = ((w.Y[i] + ((w.Y[(i + 1)] - w.Y[i]) * t)) + (clamp(o, ((-hw) - 9), (hw + 9)) * (w.T[i] + ((w.T[(i + 1)] - w.T[i]) * t))))
		if (K > q.K) then
			q.K = K
		end
		local g = ((K * (0.04 + sat(((-e) / hw)))) * (if (w.kind == "park") then 3 else 1))
		sw = sw + g
		sh = sh + (g * y)
		if (e < q.t) then
			q.t = e
			q.o = o
			q.s = ((i + t) * STEP)
			q.w = hw
			q.way = w
		end
	end
	if (sw > 0) then
		q.h = (sh / sw)
	end
	do return q end
end
function Relief.pad(self, x, z, r, f)
	local h = self:at(x, z, _o).h
	local p = {x = x, z = z, r = r, f = f, h = h}
	local R = (r + f)
	self.padL:push(p)
	for i = math.floor(((x - R) / HC)), math.floor(((x + R) / HC)) do
		for j = math.floor(((z - R) / HC)), math.floor(((z + R) / HC)) do
			local k = key(i, j)
			if (not self.pads:has(k)) then
				self.pads:set(k, _arr({length = 0}))
			end
			self.pads:get(k):push(p)
		end
	end
	do return p end
end
function Relief.kicker(self, i, j)
	local k = key(i, j)
	local c = self.kick:get(k)
	if (c ~= nil) then
		do return c end
	end
	c = nil
	local r = rng(JS.bxor((i * 73856093), (j * 19349663)))
	local x = (((i + r:range(0.3, 0.7)) * KC) - self.ox)
	local z = (((j + r:range(0.3, 0.7)) * KC) - self.oz)
	local p = r()
	local boost = 0
	local Zs = self.zc:get(self:cell(x, z, ZC))
	if _T(Zs) then
		local _63 = JS.list(Zs)
		for _64 = 0, _63.length - 1 do
			local q = _63[_64]
			if (_T(q.feat.kick) and (poly(q.P, x, z) < q.r)) then
				boost = math.max(boost, q.feat.kick)
			end
		end
	end
	if (p < (0.15 + (0.75 * boost))) then
		self:base(x, z)
		local g = _hypot(self.bx, self.bz)
		local q = self:near(x, z)
		if (((((g > 0.17) and (g < 0.74)) and (q.t > 26)) and (q.lift > 400)) and (not _T(q.ch))) then
			local H = (r:range(1.3, 2.3) + (boost * r:range(0.2, 1.2)))
			c = {x = x, z = z, sx = ((-self.bx) / g), sz = ((-self.bz) / g), H = H, L = (9 + (H * 2.6)), W = r:range(4, 7.5)}
		end
	end
	self.kick:set(k, c)
	do return c end
end
function Relief.at(self, x, z, out)
	local N = self.N
	local X = (x + self.ox)
	local Z = (z + self.oz)
	local kc = self:kicker(math.floor((X / KC)), math.floor((Z / KC)))
	local b = self:base(x, z)
	local bx = self.bx
	local bz = self.bz
	local gg = math.sqrt(((bx * bx) + (bz * bz)))
	local g = (gg / VS)
	local q = self:near(x, z)
	local K = q.K
	local alt = altitude(b)
	local mog = 0
	local rock = 0
	local pow = 0
	local wood = 0
	local h = b
	local ser = 0
	local Zs = self.zc:get(self:cell(x, z, ZC))
	if _T(Zs) then
		for i = 0, Zs.length - 1 do
			local Q = Zs[i]
			local F = Q.feat
			if ((((not _T(F.mogul)) and (not _T(F.rock))) and (not _T(F.pow))) and (not _T(F.tree))) then
				continue
			end
			local k = (1 - smooth((Q.r - 90), (Q.r + 110), poly(Q.P, x, z)))
			if (k > 0) then
				mog = math.max(mog, (k * (if _T(F.mogul) then F.mogul else 0)))
				rock = math.max(rock, (k * (if _T(F.rock) then F.rock else 0)))
				pow = math.max(pow, (k * (if _T(F.pow) then F.pow else 0)))
				wood = math.max(wood, (k * (if _T(F.tree) then F.tree else 0)))
			end
		end
	end
	local mild = smooth(0.03, 0.2, gg)
	local ice = (smooth(2700, 2950, alt) * (1 - smooth(0.34, 0.5, g)))
	local steep = smooth(0.5, 0.82, (g + (rock * 0.1)))
	local wl = (N:get(((X / 260) + 5), (Z / 260)) + 0.5)
	local open = 1
	if (K < 1) then
		local d = (((((N:fbm((X / 118), (Z / 118), 2) * 9) * (0.3 + (0.7 * mild))) * (1 - (0.35 * ice))) + (((N:get(((X / 37) + 40), (Z / 37)) * 2.1) * mild) * (1 - (0.5 * ice)))) + ((N:get((X / 13), ((Z / 13) + 70)) * 0.34) * mild))
		if (ice > 0) then
			local s = smooth(0.58, 0.8, (N:get(((X / 210) + 90), (Z / 210)) + 0.5))
			ser = ((s * ice) * smooth(0.1, 0.24, g))
			if (s > 0) then
				d = d + ((((s * ice) * (1 - (math.abs(N:get(((X / 31) + 7), (Z / 31))) * 2))) * 2.6) * smooth(0.1, 0.24, g))
			end
		end
		if (steep > 0) then
			d = d + ((((N:ridged(((X / 92) + 3), (Z / 92), 2) - 0.42) * 17) * steep) * (1 + (0.4 * rock)))
			local m = ((smooth(0.5, 0.68, ((N:get(((X / 210) + 20), ((Z / 210) + 11)) + 0.5) + (rock * 0.12))) * steep) * smooth(0.3, 0.55, (N:get(((X / 47) + 3), ((Z / 47) + 81)) + 0.62)))
			if (m > 0) then
				local P = 34
				local f = (((b + d) / P) + (N:get((X / 120), ((Z / 120) + 33)) * 1.3))
				local e = math.floor(f)
				local u = (f - e)
				d = d + (((((e + smooth(0.3, 0.64, u)) - f) * P) * 0.56) * m)
			end
		end
		local mm = ((math.max(mog, smooth(0.66, 0.8, (N:get(((X / 230) + 60), ((Z / 230) + 8)) + 0.5))) * smooth(0.2, 0.3, g)) * (1 - smooth(0.56, 0.72, g)))
		if (mm > 0) then
			local wx = (N:get((X / 45), (Z / 45)) * 2.4)
			local wz = (N:get(((X / 45) + 19), (Z / 45)) * 2.4)
			d = d + (((mm * 0.52) * math.sin(((X * 0.72) + wx))) * math.sin(((Z * 0.72) + wz)))
		end
		local c = kc
		if _T(c) then
			local dx = (x - c.x)
			local dz = (z - c.z)
			local u = ((dx * c.sx) + (dz * c.sz))
			local v = math.abs(((dz * c.sx) - (dx * c.sz)))
			if (((u > (-c.L)) and (u < 4)) and (v < (c.W + 3.5))) then
				local k = (if (u < 0) then ((1 + (u / c.L)) ^ 2) else (1 - smooth(0, 3.6, u)))
				d = d + ((c.H * k) * (1 - smooth((c.W * 0.55), (c.W + 3.5), v)))
			end
			if (((u > -32) and (u < 55)) and (v < (c.W + 7))) then
				open = 0
			end
		end
		h = (b + d)
		if (_T(q.ch) and (q.ch.kind ~= "chute")) then
			local w = q.ch
			local e = q.ce
			if (e < 7) then
				open = 0
			end
			if (w.kind == "line") then
				h = lerp(h, (q.cy + ((h - b) * 0.3)), (((0.8 * (1 - smooth(0, 22, e))) * smooth(0, 60, q.cs)) * smooth(0, 60, (w.len - q.cs))))
			end
			if (w.kind == "secret") then
				local en = (smooth(0, 60, q.cs) * smooth(0, 80, (w.len - q.cs)))
				h = h + ((((2.6 * smooth(1, 7, e)) * (1 - smooth(12, 26, e))) * en) * smooth(0.2, 0.45, g))
				h = lerp(h, (q.cy + (((q.ca / q.cw) ^ 2) * 1.1)), ((1 - smooth(-2, 9, e)) * en))
				local _65 = JS.list(w.kicks)
				for _66 = 0, _65.length - 1 do
					local k = _65[_66]
					local u = (q.cs - k.s)
					local v = math.abs((q.co - k.o))
					if (((u < (-k.L)) or (u > 4)) or (v > (k.W + 3))) then
						continue
					end
					h = h + ((k.H * (if (u < 0) then (if _T(k.drop) then smooth((-k.L), -3, u) else ((1 + (u / k.L)) ^ 2)) else (1 - smooth(0, (if _T(k.drop) then 2 else 3.6), u)))) * (if _T(k.drop) then (1 - smooth(0, 10, e)) else (1 - smooth((k.W * 0.55), (k.W + 3), v))))
				end
			end
		else
			if _T(q.ch) then
				local e = q.ce
				local en = (smooth(0, 70, q.cs) * smooth(0, 90, (q.ch.len - q.cs)))
				if (en > 0) then
					local fl = (q.cy + (((q.ca / q.cw) ^ 2) * 0.9))
					local k = ((1 - smooth(-1, 7, e)) * en)
					h = h + ((((7.5 * smooth(1, 8, e)) * (1 - smooth(15, 32, e))) * en) * smooth(0.3, 0.55, g))
					h = lerp(h, fl, k)
					if (e < 9) then
						open = 0
					end
				end
			end
		end
	end
	if (K > 0) then
		h = (lerp(h, q.h, K) + (if (K < 1) then ((0.5 * smooth(0, 5, q.t)) * (1 - smooth(7, 14, q.t))) else 0))
	end
	local Ps = self.pads:get(self:cell(x, z, HC))
	local pk = 0
	if _T(Ps) then
		local _67 = JS.list(Ps)
		for _68 = 0, _67.length - 1 do
			local p = _67[_68]
			local e = _hypot((x - p.x), (z - p.z))
			if (e < (p.r + p.f)) then
				local k = (1 - smooth(p.r, (p.r + p.f), e))
				h = lerp(h, p.h, k)
				pk = math.max(pk, k)
			end
		end
	end
	out.h = h
	if (not _T(out.full)) then
		do return out end
	end
	out.ser = ser
	out.open = open
	out.pk = pk
	local t = q.t
	local way = q.way
	local on = (t < 0)
	local park = (if _T(on) then (way.kind == "park") else on)
	if _T(on) then
		local n1 = (N:fbm((X / 29), (Z / 29), 2) + 0.5)
		local n2 = (N:fbm(((X / 24) + 31), ((Z / 24) + 7), 2) + 0.5)
		local n3 = (N:fbm(((X / 17) + 77), (Z / 17), 2) + 0.5)
		local e = smooth(((-q.w) * 0.5), 0, t)
		local cm = (if _T(park) then 0 else 1)
		local p = ((0.7 * smooth(0.62, 0.78, (n1 + (e * 0.16)))) * cm)
		local a = (((smooth(0.66, 0.8, (n2 + (smooth(0.28, 0.46, g) * 0.1))) * cm) * (1 - math.min(1, (p * 2)))) * (1 - (0.72 * smooth(0.34, 0.56, gg))))
		out.pw = p
		out.ic = a
		out.ru = (((smooth(0.58, 0.76, (n3 + (0.1 * e))) * cm) * (1 - a)) * (1 - p))
		out.groom = (sat(((1.2 - t) / 2.4)) * (1 - (pk * 0.5)))
		out.o = q.o
		out.s = q.s
	else
		local wind = (smooth(0.62, 0.82, ((N:fbm(((X / 150) + 12), (Z / 150), 2) + 0.5) + (smooth(2500, 3700, alt) * 0.1))) * (1 - pow))
		local icy = ((smooth(0.74, 0.88, ((N:fbm(((X / 70) + 50), ((Z / 70) + 4), 2) + 0.5) + (smooth(0.5, 0.9, g) * 0.1))) * smooth(2600, 3300, alt)) * (1 - pow))
		out.ic = (icy * sat((t / 4)))
		out.pw = math.max(0, ((sat((t / 3)) * (1 - (0.6 * wind))) - out.ic))
		out.ru = ((mm0(t) * smooth(0.45, 0.62, (N:fbm(((X / 9) + 60), (Z / 13), 2) + 0.5))) + ((0.25 * wind) * (1 - out.ic)))
		out.groom = sat(((1.2 - t) / 2.4))
		if (t < 12) then
			out.o = q.o
			out.s = q.s
		else
			out.o = x
			out.s = z
		end
	end
	local f = 0
	if (((((alt < 2420) and (t > 5)) and (pk < 0.01)) and _T(open)) and (q.lift > 110)) then
		f = (((smooth(0.34, 0.72, ((((0.62 + (N:fbm(((X / 560) + 9), (Z / 560), 2) * 1.15)) + (N:fbm((X / 118), ((Z / 118) + 31), 2) * 0.7)) + (wood * 0.3)) + (0.16 * smooth(2100, 1700, alt)))) * (1 - smooth(2060, 2290, ((alt + ((wl - 0.5) * 240)) - (wood * 130))))) * (1 - smooth(0.85, 1.05, g))) * smooth(5, 14, t))
	end
	out.f = f
	out.g = gg
	out.alt = alt
	out.t = t
	out.w = q.w
	out.way = way
	do return out end
end
function Relief.height(self, x, z)
	_o.full = false
	do return self:at(x, z, _o).h end
end
function Relief.down(self, x, z)
	self:base(x, z)
	do return math.atan2(self.bx, self.bz) end
end
function Relief.region(self, x, z)
	local u = (self.uc - (x / CELL))
	local v = (self.vc - (z / CELL))
	local m = 1000000000
	local r = self.regions[0]
	local _69 = JS.list(self.regions)
	for _70 = 0, _69.length - 1 do
		local R = _69[_70]
		local _71 = JS.list(R.at)
		for _72 = 0, _71.length - 1 do
			local _73 = _71[_72]
			local a, b = _73[0], _73[1]
			local d = (((a - u) ^ 2) + ((b - v) ^ 2))
			if (d < m) then
				m = d
				r = R
			end
		end
	end
	do return r end
end
function Relief.inside(self, x, z, pad)
	if pad == nil then
		pad = 0
	end
	local u = (self.uc - (x / CELL))
	local v = (self.vc - (z / CELL))
	local p = (pad / CELL)
	local B = self.box
	do return ((((u > (B.u0 + p)) and (u < (B.u1 - p))) and (v > (B.v0 + p))) and (v < (B.v1 - p))) end
end
function Relief.zoneAt(self, x, z)
	local Zs = self.zc:get(self:cell(x, z, ZC))
	if _T(Zs) then
		local _74 = JS.list(Zs)
		for _75 = 0, _74.length - 1 do
			local q = _74[_75]
			if (poly(q.P, x, z) < q.r) then
				do return q end
			end
		end
	end
	do return nil end
end
VS = AREA.vs
VK = (VS / CELL)
mm0 = function(t) return (0.45 * (1 - smooth(1, 7, t))) end
WX = JS.typed(4)
WY = JS.typed(4)
DX = JS.typed(4)
DY = JS.typed(4)
_o = {full = false}
local polyDist = poly
--- Domy stoją tam, gdzie postawiła je gra w przeglądarce (losowanie zależy od całego świata, a tu jest wycinek).
function Relief.houses(self) local L = _arr({ length = 0 }) for _, h in HOUSES do self:pad(h[1], h[2], 8.5, 8) L:push({ x = h[1], z = h[2], yaw = h[3], model = h[4], name = h[5], r = 8 }) end return L end
function Relief.base(self, x: number, z: number): number
	local D = self.D local buf: buffer, w: number, n: number = D.b, D.w, D.n local u, v = self.uc - x / CELL - D.u0, self.vc - z / CELL - D.v0 if u < 1 then u = 1 elseif u > w - 3 then u = w - 3 end if v < 1 then v = 1 elseif v > n - 3 then v = n - 3 end
	local i, j = math.floor(u), math.floor(v) local a, b = u - i, v - j local a2, b2 = a * a, b * b local a3, b3 = a2 * a, b2 * b
	local X0, X1, X2, X3 = 1 - 3 * a + 3 * a2 - a3, 4 - 6 * a2 + 3 * a3, 1 + 3 * a + 3 * a2 - 3 * a3, a3 local d0, d1, d2, d3 = -1 + 2 * a - a2, -4 * a + 3 * a2, 1 + 2 * a - 3 * a2, a2
	local o = ((j - 1) * w + i - 1) * 2 local r = buffer.readi16 w *= 2
	local p0, p1, p2, p3 = r(buf, o), r(buf, o + 2), r(buf, o + 4), r(buf, o + 6) local e0, f0 = p0 * X0 + p1 * X1 + p2 * X2 + p3 * X3, p0 * d0 + p1 * d1 + p2 * d2 + p3 * d3 o += w
	p0, p1, p2, p3 = r(buf, o), r(buf, o + 2), r(buf, o + 4), r(buf, o + 6) local e1, f1 = p0 * X0 + p1 * X1 + p2 * X2 + p3 * X3, p0 * d0 + p1 * d1 + p2 * d2 + p3 * d3 o += w
	p0, p1, p2, p3 = r(buf, o), r(buf, o + 2), r(buf, o + 4), r(buf, o + 6) local e2, f2 = p0 * X0 + p1 * X1 + p2 * X2 + p3 * X3, p0 * d0 + p1 * d1 + p2 * d2 + p3 * d3 o += w
	p0, p1, p2, p3 = r(buf, o), r(buf, o + 2), r(buf, o + 4), r(buf, o + 6) local e3, f3 = p0 * X0 + p1 * X1 + p2 * X2 + p3 * X3, p0 * d0 + p1 * d1 + p2 * d2 + p3 * d3
	local Y0, Y1, Y2, Y3 = 1 - 3 * b + 3 * b2 - b3, 4 - 6 * b2 + 3 * b3, 1 + 3 * b + 3 * b2 - 3 * b3, b3
	self.bx = -(f0 * Y0 + f1 * Y1 + f2 * Y2 + f3 * Y3) * VK / 48 self.bz = -(e0 * (-1 + 2 * b - b2) + e1 * (-4 * b + 3 * b2) + e2 * (1 + 2 * b - 3 * b2) + e3 * b2) * VK / 48
	local h = ((e0 * Y0 + e1 * Y1 + e2 * Y2 + e3 * Y3) / 144 - AREA.sea) * VS self.b = h return h
end
return {CELL = CELL, toX = toX, toZ = toZ, toU = toU, toV = toV, STEP = STEP, Way = Way, Relief = Relief, polyDist = polyDist}
