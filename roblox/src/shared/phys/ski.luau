--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/ski.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _A, _R, _w
local THREE = require(script.Parent.THREE)
local _m2 = require(script.Parent["util"])
local _m3 = require(script.Parent["body"])
local DT = _m3.DT
local _m4 = require(script.Parent["snowsurface"])
local SNOW = _m4.SNOW
local _m5 = require(script.Parent["skigeo"])
local SKI, ZS, NS, ROCK = _m5.SKI, _m5.ZS, _m5.NS, _m5.ROCK
local _m6 = require(script.Parent["contact"])
local SkiContactSolver, POINTS = _m6.SkiContactSolver, _m6.POINTS
local function inv(A)
	local n = A.length
	local M = A:map(function(r, i) return JS.concat(r, r:map(function(_, j) return (if (i == j) then 1 else 0) end)) end)
	for i = 0, n - 1 do
		local p = M[i][i]
		for j = 0, math.ceil((2 * n)) - 1 do
			do
				local _7 = M[i]
				_7[j] = _7[j] / p
			end
		end
		for k = 0, n - 1 do
			if (k ~= i) then
				local f = M[k][i]
				for j = 0, math.ceil((2 * n)) - 1 do
					do
						local _8 = M[k]
						_8[j] = _8[j] - (f * M[i][j])
					end
				end
			end
		end
	end
	do return M:map(function(r) return r:slice(n) end) end
end
local function beam(at, z0)
	local a = at:map(function(i) return math.abs((ZS[i] - z0)) end)
	local L = math.max(JS.unpack(a))
	local function EI(s) return (SKI.EI + ((SKI.EIt - SKI.EI) * (s / L))) end
	local function GJ(s) return (SKI.GJ + ((SKI.GJt - SKI.GJ) * (s / L))) end
	local N = 200
	local F = a:map(function(p)
			return a:map(function(q)
				local e = math.min(p, q)
				local s = 0
				for k = 0, N - 1 do
					local x = (((k + 0.5) / N) * e)
					s = s + (((p - x) * (q - x)) / EI(x))
				end
				do return ((s * e) / N) end
			end)
		end)
	local T = a:map(function(p)
			return a:map(function(q)
				local e = math.min(p, q)
				local s = 0
				for k = 0, N - 1 do
					s = s + (1 / GJ((((k + 0.5) / N) * e)))
				end
				do return ((s * e) / N) end
			end)
		end)
	do return {at = at, K = inv(F), T = T, m = at:map(function(i) return ((if (i == 0) then 0.14 else 0.24) * SKI.mass) end)} end
end
local BEAMS = _arr({[0] = beam(_arr({[0] = 2, 1, 0, length = 3}), SKI.clampF), beam(_arr({[0] = 5, 6, length = 2}), SKI.clampR), length = 2})
local CURVE = BEAMS:map(function(_9, h)
		local at = _9.at
		return inv(at:map(function(i)
			local s = math.abs((ZS[i] - (if _T(h) then SKI.clampR else SKI.clampF)))
			do return at:map(function(_, p) return (s ^ (p + 2)) end) end
		end))
	end)
local function V() return THREE.Vector3.new() end
local solver = SkiContactSolver.new()
local SkiPhysics
SkiPhysics = {}
SkiPhysics.__index = SkiPhysics
function SkiPhysics.ctor(self, i)
	local function A() return JS.typed(NS) end
	local function L() return JS.from({length = NS}, V) end
	do
		local _10 = i
		local _11 = A()
		local _12 = A()
		local _13 = A()
		local _14 = A()
		local _15 = A()
		local _16 = A()
		local _17 = A()
		local _18 = A()
		local _19 = A()
		local _20 = A()
		local _21 = A()
		local _22 = A()
		local _23 = JS.from({length = NS}, function() return {} end)
		local _24 = L()
		local _25 = L()
		local _26 = L()
		local _27 = L()
		local _28 = V()
		local _29 = V()
		local _30 = JS.typed(5)
		self.i = _10
		self.slipS = _11
		self.bend = _12
		self.bv = _13
		self.twist = _14
		self.dip = _15
		self.FN = _16
		self.FS = _17
		self.FD = _18
		self.psi = _19
		self.on = _20
		self.FD0 = _21
		self.FY = _22
		self.g = _23
		self.pt = _24
		self.nn = _25
		self.ll = _26
		self.tt = _27
		self.n = _28
		self.F = _29
		self.shape = _30
		self.kF = 1
		self.kR = 1
	end
	self:reset()
end
function SkiPhysics.new(...) local o = setmetatable({}, SkiPhysics) SkiPhysics.ctor(o, ...) return o end
function SkiPhysics.reset(self)
	local _31 = JS.list(_arr({[0] = self.slipS, self.bend, self.bv, self.twist, self.FN, self.FS, self.FD, self.on, self.dip, self.FD0, self.FY, length = 11}))
	for _32 = 0, _31.length - 1 do
		local a = _31[_32]
		a:fill(0)
	end
	self.load = 0
	self.loadS = 0
	self.edge = 0
	self.lat = 0
	self.vLat = 0
	self.vLong = 0
	self.cop = 0
	self.wall = 0
	self.wallV = 0
	self.sink = 0
	self.alt = 0
	self.pow = 0
	self.box = nil
	self.side = false
	self.front = 0
	self.rear = 0
	self.energy = 0
	self.n:set(0, 1, 0)
end
function SkiPhysics.apply(self, B, world, k, sp)
	solver:begin(self, B)
	solver.float = k.float
	solver:detect(self, world, sp)
	self.kF = k.flexF
	self.kR = k.flexR
	self:flex(BEAMS[0], k.flexF, k.damp)
	self:flex(BEAMS[1], k.flexR, k.damp)
	solver:solve(self, k)
	self:warp(BEAMS[0], k.flexF)
	self:warp(BEAMS[1], k.flexR)
	self.front = self.bend[0]
	self.rear = self.bend[(NS - 1)]
	solver:deliver(self, B)
	do return self.load end
end
function SkiPhysics.slope(self, s)
	local b = self.bend
	local a = (if (s == 0) then 0 else (s - 1))
	local c1 = (if (s == (NS - 1)) then s else (s + 1))
	local function u(i) return ((ROCK[i] * (if _T(i) then 1 else 0.2)) + b[i]) end
	do return ((u(c1) - u(a)) / (ZS[c1] - ZS[a])) end
end
function SkiPhysics.spring(self)
	local E = 0
	BEAMS:forEach(function(_33, h)
		local at = _33.at
		local K = _33.K
		local q = (0.5 * (if _T(h) then self.kR else self.kF))
		for a = 0, at.length - 1 do
			for d = 0, at.length - 1 do
				E = E + (((q * K[a][d]) * self.bend[at[a]]) * self.bend[at[d]])
			end
		end
	end)
	do return E end
end
function SkiPhysics.curve(self)
	local c = self.shape
	local u = self.bend
	for a = 0, 2 do
		c[a] = (((CURVE[0][a][0] * u[2]) + (CURVE[0][a][1] * u[1])) + (CURVE[0][a][2] * u[0]))
	end
	for a = 0, 1 do
		c[(3 + a)] = ((CURVE[1][a][0] * u[5]) + (CURVE[1][a][1] * u[6]))
	end
	do return c end
end
function SkiPhysics.flex(self, b, kf, dz)
	local at = b.at
	local K = b.K
	local m = b.m
	local N = at.length
	local TH = 0.55
	local u = self.bend
	local w = self.bv
	local A = _A
	local R = _R
	local act = at:map(function(s) return POINTS[s].on end)
	local C = (SKI.zeta * dz)
	for pass = 0, 2 do
		for a = 0, N - 1 do
			local s = at[a]
			local q0 = POINTS[s]
			local rhs = ((m[a] / DT) * w[s])
			for d = 0, N - 1 do
				local kad = (K[a][d] * kf)
				local g = ((C * kad) + ((TH * DT) * kad))
				A[a][d] = (TH * g)
				rhs = rhs - ((kad * u[at[d]]) + (((1 - TH) * g) * w[at[d]]))
			end
			do
				local _34 = A[a]
				_34[a] = _34[a] + (m[a] / DT)
			end
			if _T(act[a]) then
				do
					local _35 = A[a]
					_35[a] = _35[a] + ((q0.cy * q0.cy) * (q0.cn + (DT * q0.kn)))
				end
				rhs = rhs + ((q0.cy * q0.N0) + self.FY[s])
			end
			R[a] = rhs
		end
		for a = 0, N - 1 do
			for e = (a + 1), N - 1 do
				local h = (A[e][a] / A[a][a])
				for d = a, N - 1 do
					do
						local _36 = A[e]
						_36[d] = _36[d] - (h * A[a][d])
					end
				end
				R[e] = R[e] - (h * R[a])
			end
		end
		for a = (N - 1), 0, -1 do
			local x = R[a]
			for d = (a + 1), N - 1 do
				x = x - (A[a][d] * _w[d])
			end
			_w[a] = (x / A[a][a])
		end
		local ok = true
		for a = 0, N - 1 do
			local q0 = POINTS[at[a]]
			if (not _T(act[a])) then
				q0.N = 0
				continue
			end
			q0.N = (q0.N0 - ((q0.cy * (q0.cn + (DT * q0.kn))) * _w[a]))
			if (q0.N < 0) then
				q0.N = 0
				act[a] = false
				ok = false
			else
				q0.N = math.min(q0.N, SNOW.nMax)
			end
		end
		if _T(ok) then
			break
		end
	end
	for a = 0, N - 1 do
		local R0 = 0
		for d = 0, N - 1 do
			local s = at[d]
			local wm = ((TH * _w[d]) + ((1 - TH) * w[s]))
			R0 = R0 + ((kf * K[a][d]) * ((u[s] + ((TH * DT) * wm)) + (C * wm)))
		end
		self.FD0[at[a]] = R0
	end
	for a = 0, N - 1 do
		local s = at[a]
		u[s] = clamp((u[s] + (DT * ((TH * _w[a]) + ((1 - TH) * w[s])))), -0.14, 0.36)
		w[s] = clamp(_w[a], -8, 8)
	end
end
function SkiPhysics.warp(self, b, kf)
	local at = b.at
	local C = b.T
	local soft = (1 / math.sqrt(kf))
	for a = 0, at.length - 1 do
		local th = 0
		for d = 0, at.length - 1 do
			th = th + (C[a][d] * POINTS[at[d]].roll)
		end
		do
			local _37 = at[a]
			self.twist[_37] = self.twist[_37] + ((clamp((th * soft), -0.35, 0.35) - self.twist[at[a]]) * SKI.tors)
		end
	end
	local _38 = JS.list(at)
	for _39 = 0, _38.length - 1 do
		local s = _38[_39]
		self.FY[s] = POINTS[s].fx
	end
end
_A = (_arr({[0] = 0, 1, 2, length = 3})):map(function() return JS.typed(3) end)
_R = JS.typed(3)
_w = JS.typed(3)
return {BEAMS = BEAMS, SkiPhysics = SkiPhysics}
