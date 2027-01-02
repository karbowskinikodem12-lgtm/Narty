--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/massif.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _m2 = require(script.Parent["crags"])
local bake, place = _m2.bake, _m2.place
local _m3 = require(script.Parent["terrain"])
local shared = _m3.shared
local P = require(script.Parent["props"])
local _m5 = require(script.Parent.blanc)
local AREA, altitude, useArea, COLORS, SUMMIT_STARTS = _m5.AREA, _m5.altitude, _m5.useArea, _m5.COLORS, _m5.SUMMIT_STARTS
local _m6 = require(script.Parent["util"])
local rng, M4, disposeTree, freeze = _m6.rng, _m6.T, _m6.disposeTree, _m6.freeze
local CH = 64
local _o = {full = true}
local function rockSpots(R, ci, cj)
	local r = rng(JS.bxor(JS.bxor(((ci + (R.ox / CH)) * 374761393), ((cj - (R.oz / CH)) * 668265263)), 1409))
	local x0 = (ci * CH)
	local d0 = (cj * CH)
	R:base((x0 + (CH / 2)), ((-d0) - (CH / 2)))
	local g0 = (_hypot(R.bx, R.bz) / AREA.vs)
	local q = R:zoneAt((x0 + (CH / 2)), ((-d0) - (CH / 2)))
	local rk
	do
		local _7 = (if q ~= nil then q.feat.rock else nil)
		rk = (if _T(_7) then _7 else 0)
	end
	local n = math.floor((((0.35 + (5 * smooth(0.45, 0.85, g0))) + (rk * 3.5)) + (r() * 1.4)))
	local L = _arr({length = 0})
	for i = 0, n - 1 do
		local x = (x0 + (r() * CH))
		local z = ((-d0) - (r() * CH))
		local s = (r:range(0.7, 2.1) * (if (r() < 0.3) then r:range(1, 2.6) else 1))
		local e = {x = x, z = z, s = s, sy = (s * r:range(0.8, 1.3)), ry = (r() * 6.28), t1 = r:range(-0.2, 0.2)}
		local flat = (r() < 0.6)
		local o = R:at(x, z, _o)
		local ch = (if _T(R.q.ch) then (R.q.ce < (1.5 + s)) else R.q.ch)
		if (((((o.t < (6 + s)) or _T(ch)) or ((o.g < 0.3) and _T(flat))) or (o.g > 1.3)) or (R.q.lift < 200)) then
			continue
		end
		e.h = o.h
		L:push(e)
	end
	do return L end
end
local function cragSpots(R, ci, cj, busy)
	local r = rng(JS.bxor(JS.bxor(((ci + (R.ox / CH)) * 374761393), ((cj - (R.oz / CH)) * 668265263)), 5501))
	local L = _arr({length = 0})
	local x = ((ci * CH) + (r() * CH))
	local z = (((-cj) * CH) - (r() * CH))
	local p = r()
	local h0 = R:base(x, z)
	local g0 = (_hypot(R.bx, R.bz) / AREA.vs)
	local fx = R.bx
	local fz = R.bz
	local A = altitude(h0)
	if ((A < 1750) or (g0 > 1.5)) then
		do return L end
	end
	local d = 45
	local cv = (((((R:base((x + d), z) + R:base((x - d), z)) + R:base(x, (z + d))) + R:base(x, (z - d))) - (4 * h0)) / d)
	local rk
	do
		local _8 = R:zoneAt(x, z)
		local _9 = (if _8 ~= nil then _8.feat.rock else nil)
		rk = (if _T(_9) then _9 else 0)
	end
	local o = R:at(x, z, _o)
	local ser = (if _T(o.ser) then o.ser else 0)
	local yaw = math.atan2(fx, fz)
	local kind = nil
	if ((ser > 0.12) and (p < 0.85)) then
		kind = "ice"
	else
		if ((((cv < -0.42) and (g0 > 0.3)) and (A > 2050)) and (p < (0.62 + (rk * 0.2)))) then
			kind = "ridge"
		else
			if ((g0 > 0.5) and (p < ((0.3 + (0.35 * smooth(0.55, 0.85, g0))) + (rk * 0.25)))) then
				kind = "face"
			else
				if ((g0 > 0.16) and (p > 0.955)) then
					kind = "lone"
				else
					if (((g0 > 0.24) and (g0 < 0.62)) and (p > 0.935)) then
						kind = "arch"
					end
				end
			end
		end
	end
	if (not _T(kind)) then
		do return L end
	end
	local function put(name, X, Z, h, w, a, t)
		if t == nil then
			t = 0
		end
		local q = R:at(X, Z, _o)
		local S = (if (name == "arch") then w else (((h * w) * 0.9) + 1))
		if (((((((q.t < (15 + S)) or (not _T(q.open))) or (q.g > 1.15)) or (R.q.lift < ((12 + S) ^ 2))) or (_T(R.q.ch) and (R.q.ce < (5 + S)))) or (q.pk > 0.01)) or _T(busy(X, Z, 34))) then
			do return end
		end
		L:push(place(name, X, (q.h - (if (name == "arch") then 0.5 else ((h * 0.03) + (((q.g * h) * w) * 0.14)))), Z, h, w, a, t))
	end
	if (kind == "arch") then
		put("arch", x, z, r:range(8, 12), r:range(9, 13), (yaw + r:range(-0.25, 0.25)))
		do return L end
	end
	local n = (if (kind == "ice") then r:int(3, 7) else (if (kind == "lone") then r:int(1, 2) else r:int(2, 5)))
	local H = (if (kind == "ridge") then r:range(6, 15) else (if (kind == "ice") then r:range(3.2, 7.5) else (if (kind == "face") then r:range(4, 10) else r:range(2.5, 6))))
	for i = 0, n - 1 do
		local a = (r() * 6.28)
		local q = (if _T(i) then ((H * r:range(0.45, 1.25)) + 1.5) else 0)
		local k = (if _T(i) then r:range(0.3, 0.72) else 1)
		local c = math.cos(yaw)
		local s = math.sin(yaw)
		local u = ((math.cos(a) * q) * 1.35)
		local v = ((math.sin(a) * q) * 0.6)
		local X = ((x + (c * u)) + (s * v))
		local Z = ((z - (s * u)) + (c * v))
		put((if (kind == "ice") then (if (r() < 0.6) then "serac" else "serac2") else (if (kind == "ridge") then r:pick(_arr({[0] = "spire", "spire2", "spire", "tower", length = 4})) else (if (kind == "face") then r:pick(_arr({[0] = "slab", "tower", "fin", "tower", length = 4})) else r:pick(_arr({[0] = "tower", "slab", length = 2}))))), X, Z, (H * k), r:range(0.85, 1.25), (if (kind == "ice") then (r() * 6.28) else (yaw + r:range(-0.5, 0.5))), r:range(-0.1, 0.1))
	end
	do return L end
end
local function onLine(a, x, z, r, far)
	if far == nil then
		far = 60
	end
	local X = (x - a.x)
	local Z = (z - a.z)
	if (((X * X) + (Z * Z)) > ((far + 11) ^ 2)) then
		do return false end
	end
	local u = (((-X) * math.sin(a.yaw)) - (Z * math.cos(a.yaw)))
	local v = math.abs(((X * math.cos(a.yaw)) - (Z * math.sin(a.yaw))))
	do return ((((X * X) + (Z * Z)) < ((9 + r) ^ 2)) or (((u > 0) and (u < far)) and (v < ((4 + r) + (u * 0.06))))) end
end
return {rockSpots = rockSpots, cragSpots = cragSpots, onLine = onLine}
