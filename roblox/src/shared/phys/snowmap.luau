--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/snowmap.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local Noise, rng = _m1.Noise, _m1.rng
local BUMP = {n = 128, size = 8, amp = 0.022, h = nil}
do
	local n = BUMP.n
	local H
	do
		local _2 = JS.typed((n * n))
		BUMP.h = _2
		H = _2
	end
	local r = rng(77)
	local oct = (_arr({[0] = _arr({[0] = 5, 0.6, length = 2}), _arr({[0] = 9, 0.28, length = 2}), _arr({[0] = 17, 0.12, length = 2}), length = 3})):map(function(_3)
			local p, a = _3[0], _3[1]
			local g = JS.typed((p * p))
			for i = 0, g.length - 1 do
				g[i] = r()
			end
			do return {p = p, a = a, g = g} end
		end)
	for y = 0, n - 1 do
		for x = 0, n - 1 do
			local s = 0
			local _4 = JS.list(oct)
			for _5 = 0, _4.length - 1 do
				local _6 = _4[_5]
				local p = _6.p
				local a = _6.a
				local g = _6.g
				local u = ((x / n) * p)
				local v = ((y / n) * p)
				local i = _trunc(u)
				local j = _trunc(v)
				local f = (u - i)
				local e = (v - j)
				local fx = ((f * f) * (3 - (2 * f)))
				local fy = ((e * e) * (3 - (2 * e)))
				local function at(c, d) return g[((math.fmod(d, p) * p) + math.fmod(c, p))] end
				s = s + (a * lerp(lerp(at(i, j), at((i + 1), j), fx), lerp(at(i, (j + 1)), at((i + 1), (j + 1)), fx), fy))
			end
			H[((y * n) + x)] = clamp(((s - 0.5) * 3.2), -1, 1)
		end
	end
end
local function bumpAt(x, z, k, out)
	local n = BUMP.n
	local q = (n / BUMP.size)
	local H = BUMP.h
	local u = (x * q)
	local v = (z * q)
	local i0 = math.floor(u)
	local j0 = math.floor(v)
	u = u - i0
	v = v - j0
	local i = JS.band(i0, (n - 1))
	local j = JS.band(j0, (n - 1))
	local i1 = JS.band((i + 1), (n - 1))
	local j1 = JS.band((j + 1), (n - 1))
	local a = H[((j * n) + i)]
	local b = H[((j * n) + i1)]
	local c = H[((j1 * n) + i)]
	local d = H[((j1 * n) + i1)]
	local s = (k * BUMP.amp)
	out.b = (s * (((a + ((b - a) * u)) + ((c - a) * v)) + (((((a - b) - c) + d) * u) * v)))
	out.bx = ((s * q) * ((b - a) + ((((a - b) - c) + d) * v)))
	out.bz = ((s * q) * ((c - a) + ((((a - b) - c) + d) * u)))
	do return out end
end
return {BUMP = BUMP, bumpAt = bumpAt}
