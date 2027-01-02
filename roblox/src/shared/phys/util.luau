--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/util.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
local function imul32(a: number, b: number): number local al, ah, bl, bh = bit32.band(a, 65535), bit32.rshift(a, 16), bit32.band(b, 65535), bit32.rshift(b, 16) return bit32.band(al * bl + bit32.lshift(bit32.band(ah * bl + al * bh, 65535), 16), 4294967295) end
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
local function clamp(v, a, b) return (if (v < a) then a else (if (v > b) then b else v)) end
local function sat(v) return (if (v < 0) then 0 else (if (v > 1) then 1 else v)) end
local function lerp(a, b, t) return (a + ((b - a) * t)) end
local function smooth(a, b, v)
	local t = sat(((v - a) / (b - a)))
	do return ((t * t) * (3 - (2 * t))) end
end
local function damp(a, b, k, dt) return lerp(a, b, (1 - math.exp(((-k) * dt)))) end
local function wrapPi(a)
	a = math.fmod((a + math.pi), (math.pi * 2))
	do return ((if (a < 0) then (a + (math.pi * 2)) else a) - math.pi) end
end
local DEG = (math.pi / 180)
local function rng(seed)
	local a = JS.rshift(seed, 0)
	local function r()
		a = _trunc((a + 1831565813))
		local t = JS.imul(JS.bxor(a, JS.rshift(a, 15)), JS.bor(1, a))
		t = JS.bxor((t + JS.imul(JS.bxor(t, JS.rshift(t, 7)), JS.bor(61, t))), t)
		do return (JS.rshift(JS.bxor(t, JS.rshift(t, 14)), 0) / 4294967296) end
	end
	r.range = function(_self, lo, hi) return (lo + (r() * (hi - lo))) end
	r.int = function(_self, lo, hi) return math.floor((lo + (r() * ((hi - lo) + 1)))) end
	r.pick = function(_self, arr) return arr[math.floor((r() * arr.length))] end
	r.sign = function(_self) return (if (r() < 0.5) then -1 else 1) end
	do return r end
end
local function hashStr(s)
	local h = 2166136261
	for i = 1, #s do
		h = JS.imul(JS.bxor(h, string.byte(s, i)), 16777619)
	end
	do return JS.rshift(h, 0) end
end
local Noise
Noise = {}
Noise.__index = Noise
function Noise.ctor(self, seed)
	local r = rng(seed)
	local p = JS.typed(256)
	for i = 0, 255 do
		p[i] = i
	end
	for i = 255, 0 + 1, -1 do
		local j = math.floor((r() * (i + 1)))
		local t = p[i]
		p[i] = p[j]
		p[j] = t
	end
	self.p = JS.typed(512)
	for i = 0, 511 do
		self.p[i] = p[JS.band(i, 255)]
	end
	self.gx = JS.typed(256)
	self.gy = JS.typed(256)
	for i = 0, 255 do
		local a = (((i / 256) * math.pi) * 2)
		self.gx[i] = math.cos(a)
		self.gy[i] = math.sin(a)
	end
end
function Noise.new(...) local o = setmetatable({}, Noise) Noise.ctor(o, ...) return o end
function Noise.get(self, x, y)
	local xi = math.floor(x)
	local yi = math.floor(y)
	local fx = (x - xi)
	local fy = (y - yi)
	local p = self.p
	local X = JS.band(xi, 255)
	local Y = JS.band(yi, 255)
	local a = p[(p[X] + Y)]
	local b = p[(p[(X + 1)] + Y)]
	local c = p[((p[X] + Y) + 1)]
	local d = p[((p[(X + 1)] + Y) + 1)]
	local u = (((fx * fx) * fx) * ((fx * ((fx * 6) - 15)) + 10))
	local v = (((fy * fy) * fy) * ((fy * ((fy * 6) - 15)) + 10))
	local gx = self.gx
	local gy = self.gy
	local n0 = ((gx[a] * fx) + (gy[a] * fy))
	local n1 = ((gx[b] * (fx - 1)) + (gy[b] * fy))
	local n2 = ((gx[c] * fx) + (gy[c] * (fy - 1)))
	local n3 = ((gx[d] * (fx - 1)) + (gy[d] * (fy - 1)))
	do return (((n0 + ((n1 - n0) * u)) + ((((n2 + ((n3 - n2) * u)) - n0) - ((n1 - n0) * u)) * v)) * 1.5) end
end
function Noise.fbm(self, x, y, o)
	if o == nil then
		o = 4
	end
	local s = 0
	local a = 0.5
	local n = 0
	for i = 0, o - 1 do
		s = s + (self:get(x, y) * a)
		n = n + a
		a = a * 0.5
		x = ((x * 2.03) + 17.3)
		y = ((y * 2.03) - 9.1)
	end
	do return (s / n) end
end
function Noise.ridged(self, x, y, o)
	if o == nil then
		o = 5
	end
	local s = 0
	local a = 0.5
	local n = 0
	local w = 1
	for i = 0, o - 1 do
		local v = (1 - (math.abs(self:get(x, y)) * 1.25))
		v = (if (v < 0) then 0 else (v * v))
		s = s + ((v * a) * w)
		n = n + a
		w = sat((v * 1.6))
		a = a * 0.5
		x = ((x * 2.07) + 31.7)
		y = ((y * 2.07) + 11.9)
	end
	do return (s / n) end
end
function Noise.get(self, x: number, y: number): number
	local xi, yi = math.floor(x), math.floor(y) local fx, fy = x - xi, y - yi local p, gx, gy = self.p, self.gx, self.gy local X, Y = xi % 256, yi % 256 local A, B = p[X] + Y, p[X + 1] + Y local a, b, c, d = p[A], p[B], p[A + 1], p[B + 1]
	local u, v = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10) local n0, n1 = gx[a] * fx + gy[a] * fy, gx[b] * (fx - 1) + gy[b] * fy local n2, n3 = gx[c] * fx + gy[c] * (fy - 1), gx[d] * (fx - 1) + gy[d] * (fy - 1)
	local q = n0 + (n1 - n0) * u return (q + (n2 + (n3 - n2) * u - q) * v) * 1.5
end
-- położenie bryły zamiast macierzy: x, y, z, trzy obroty i trzy skale
local function T(x, y, z, rx, ry, rz, sx, sy, sz) return { x, y, z, rx or 0, ry or 0, rz or 0, sx or 1, sy or sx or 1, sz or sx or 1 } end
local Rng = { __call = function(r) local a = bit32.band(r.a + 0x6d2b79f5, 0xffffffff) r.a = a local im, x, s = imul32, bit32.bxor, bit32.rshift local t = im(x(a, s(a, 15)), bit32.bor(a, 1)) t = x(bit32.band(t + im(x(t, s(t, 7)), bit32.bor(t, 61)), 0xffffffff), t) return x(t, s(t, 14)) / 4294967296 end }
Rng.__index = Rng
function Rng.range(r, lo, hi) return lo + r() * (hi - lo) end function Rng.int(r, lo, hi) return math.floor(lo + r() * (hi - lo + 1)) end function Rng.pick(r, a) return a[math.floor(r() * a.length)] end function Rng.sign(r) return if r() < 0.5 then -1 else 1 end
rng = function(seed) return setmetatable({ a = bit32.band(seed, 0xffffffff) }, Rng) end
local function fmtTime(s) if s == nil or s ~= s or math.abs(s) == math.huge then return "--:--.--" end local m = math.floor(s / 60) return string.format("%d:%05.2f", m, s - m * 60) end
local function fmtInt(n) local v = math.floor((n or 0) + 0.5) local q = string.format("%d", math.abs(v)):reverse():gsub("(%d%d%d)", "%1\xA0\xC2"):reverse() q = q:gsub("^\xC2\xA0", "") return (if v < 0 then "-" else "") .. q end
return {T = T, fmtTime = fmtTime, fmtInt = fmtInt, clamp = clamp, sat = sat, lerp = lerp, smooth = smooth, damp = damp, wrapPi = wrapPi, DEG = DEG, rng = rng, hashStr = hashStr, Noise = Noise}
