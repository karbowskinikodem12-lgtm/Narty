--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/snowsurface.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local SNOW = {k = 9500, kPow = 250, hd = 0.035, hMax = 5, hc = 1.6, c = 95, cPow = 60, nMax = 9000, mu0 = 0.1, dl = 0.13, muMax = 2.4, back = 0.35, low = 0.7, at = 0.35, ks = 9000, cs = 70, relax = 0.9, icP = 0.42, icG = 0.45, icS = 0.15, ruP = 0.1, ruG = 0.45}
local function snowAt(g, box, sp, o)
	o.ic = (if _T(g.ic) then g.ic else 0)
	o.ru = (if _T(g.ru) then g.ru else 0)
	o.hard = (if _T(box) then 1 else (1 - (0.82 * (if _T(g.pw) then g.pw else 0))))
	o.pow = (1 - o.hard)
	o.box = box
	o.k = ((if (o.hard > 0.98) then SNOW.k else lerp(SNOW.kPow, SNOW.k, (o.hard ^ 3))) * (1 + (o.pow * math.min(3, ((sp * sp) / 160)))))
	o.c = (if (o.hard > 0.5) then SNOW.c else SNOW.cPow)
	do return o end
end
local function pressure(s, d, vn, o)
	if (d <= 0) then
		o.cn = 0
		o.kn = 0
		o.N = 0
		do return o end
	end
	d = math.min(d, 0.3)
	local u = (math.min((d / SNOW.hd), SNOW.hMax) * s.hard)
	o.cn = ((s.c * sat((d * 60))) * (1 + ((SNOW.hc * u) * 0.5)))
	o.kn = (s.k * (1 + (2 * u)))
	o.N = math.max(0, (((s.k * d) * (1 + u)) - (o.cn * vn)))
	do return o end
end
local function grip(s, edge, hold, k)
	if _T(s.box) then
		s.peak = 0.05
		do return s end
	end
	local t = math.tan(math.min((edge + ((SNOW.dl * (1 - (0.6 * s.ic))) * smooth(0.01, 0.08, edge))), 1.25))
	local full = math.min(SNOW.muMax, (SNOW.mu0 + (if _T(hold) then t else (t * SNOW.back))))
	s.peak = ((((full * k.grip) * (1 - (SNOW.icP * s.ic))) * (1 - (SNOW.ruP * s.ru))) + (0.3 * s.pow))
	do return s end
end
local function plough(s, a) return (s.peak * (SNOW.low + (((1 - SNOW.low) - (SNOW.icS * s.ic)) * smooth(0, SNOW.at, a)))) end
local function glide(s, k) return (if _T(s.box) then 0.045 else ((k.glide * (1 - (SNOW.icG * s.ic))) * (1 + (SNOW.ruG * s.ru)))) end
local function holding(q, a) return (math.atan(math.max(0, ((q / (SNOW.low + ((1 - SNOW.low) * smooth(0, SNOW.at, a)))) - SNOW.mu0))) - SNOW.dl) end
return {SNOW = SNOW, snowAt = snowAt, pressure = pressure, grip = grip, plough = plough, glide = glide, holding = holding}
