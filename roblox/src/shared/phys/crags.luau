--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/crags.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _K1 = _arr({[0] = -0.55, 0, 0.55, length = 3})
local THREE = require(script.Parent.THREE)
local _m2 = require(script.Parent["util"])
local rng, M4 = _m2.rng, _m2.T
local _m3 = require(script.Parent["terrain"])
local GLSL_ROCK, snowNoiseTexture = _m3.GLSL_ROCK, _m3.snowNoiseTexture
local SHAPES = {spire = {sx = 0.34, sz = 0.29, sides = 6, lay = 8, top = 0.1, step = 0.2, crack = 0.16, lean = 0.1}, spire2 = {sx = 0.27, sz = 0.36, sides = 5, lay = 7, top = 0.14, step = 0.24, crack = 0.18, lean = -0.13}, tower = {sx = 0.5, sz = 0.43, sides = 6, lay = 6, top = 0.46, step = 0.22, crack = 0.15, lean = 0.06}, slab = {sx = 1.1, sz = 0.36, sides = 7, lay = 5, top = 0.42, step = 0.18, crack = 0.12, lean = 0.34, jag = 0.35}, fin = {sx = 1.65, sz = 0.27, sides = 8, lay = 6, top = 0.34, step = 0.2, crack = 0.22, lean = 0.1, jag = 0.62}, serac = {sx = 0.6, sz = 0.52, sides = 5, lay = 3, top = 0.72, step = 0.1, crack = 0.1, lean = 0.08, ice = 1}, serac2 = {sx = 0.92, sz = 0.46, sides = 4, lay = 2, top = 0.66, step = 0.12, crack = 0.14, lean = 0.2, ice = 1, jag = 0.25}}
local function place(name, x, y, z, h, w, yaw, tilt)
	if tilt == nil then
		tilt = 0
	end
	if (name == "arch") then
		local c = math.cos(yaw)
		local s = math.sin(yaw)
		local g = (w / 2)
		do return {e = {form = "arch", x = x, z = z, R = (g * 1.6), m = M4(x, y, z, 0, yaw, 0, g, (h / 1.45), g)}, obst = (_arr({[0] = -1, 1, length = 2})):map(function(k) return {x = (x + (((c * k) * g) * 1.3)), z = (z - (((s * k) * g) * 1.3)), r = (g * 0.36), top = (y + (h * 0.9)), msg = "Skalna brama!", tall = true} end)} end
	end
	local S = SHAPES[name]
	local R = (h * w)
	local a = math.cos(yaw)
	local b = math.sin(yaw)
	local long = ((S.sx / S.sz) > 1.9)
	local e = {form = name, x = x, z = z, R = (R * math.max(S.sx, S.sz)), m = M4(x, y, z, tilt, yaw, 0, R, h, R)}
	local msg = (if _T(S.ice) then "Serak!" else "Skała!")
	local o = _arr({length = 0})
	if (not _T(long)) then
		o:push({x = (x + (((S.lean * 0.3) * R) * a)), z = (z - (((S.lean * 0.3) * R) * b)), r = ((R * (S.sx + S.sz)) * 0.44), top = (y + (h * 0.9)), msg = msg, tall = (h > 4)})
	else
		local _4 = JS.list(_K1)
		for _5 = 0, _4.length - 1 do
			local k = _4[_5]
			o:push({x = (x + (((a * k) * S.sx) * R)), z = (z - (((b * k) * S.sx) * R)), r = ((R * S.sz) * 1.05), top = (y + (h * (if _T(k) then 0.62 else 0.85))), msg = msg, tall = (h > 4)})
		end
	end
	do return {e = e, obst = o} end
end
return {place = place}
