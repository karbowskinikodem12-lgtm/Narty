--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/props.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local RAMP = {small = {L = 6.5, H = 1.2, W = 5}, med = {L = 9.5, H = 2, W = 6}, big = {L = 13, H = 3.1, W = 7.5}, mega = {L = 17, H = 4.5, W = 9}, box = {L = 15, H = 0.62, W = 1.7, box = true, label = "Box"}, rail = {L = 14, H = 0.72, W = 1, box = true, rail = true, label = "Rail"}, log = {L = 12, H = 0.68, W = 1.1, box = true, rail = true, log = true, label = "Log"}, rainbow = {L = 13, H = 1.5, W = 1, box = true, rail = true, arc = true, label = "Rainbow"}, giant = {L = 22, H = 5.8, W = 11}, hip = {L = 32, H = 3.2, W = 17, mound = true, hip = 12}, quarter = {L = 17, H = 3.6, W = 18, mound = true, steep = true, quarter = true}, pipe = {L = 190, H = 5, W = 43, mound = true, steep = true, pipe = true}, mound = {L = 11, H = 1.25, W = 10, mound = true}, roller = {L = 9, H = 0.95, W = 22, mound = true}, spine = {L = 16, H = 2.3, W = 8, mound = true, kick = true}}
local EDGE = 0.7
local PIPE = {flat = 3.5, R = 8, w = 7.42}
local function rampProfile(r, u, v)
	if ((u < 0) or (u > r.L)) then
		do return 0 end
	end
	local a = (math.abs(v) - (r.W / 2))
	if _T(r.pipe) then
		local q = math.abs(v)
		local E = (smooth(0, 24, u) * (1 - smooth((r.L - 16), r.L, u)))
		if (q <= PIPE.flat) then
			do return 0 end
		end
		local w = (q - PIPE.flat)
		do return (E * (if (w < PIPE.w) then (PIPE.R - math.sqrt(((PIPE.R * PIPE.R) - (w * w)))) else (if (q < 13.1) then r.H else (r.H * (1 - sat(((q - 13.1) / 8.4))))))) end
	end
	if _T(r.quarter) then
		local w = (1 - smooth(-0.1, 0.7, a))
		local R = 7.2
		do return (w * (if (u < 6.235) then (R - math.sqrt(((R * R) - (u * u)))) else (if (u < 8.6) then r.H else (r.H * (1 - sat(((u - 8.6) / 8.3))))))) end
	end
	if _T(r.hip) then
		local k = math.min(1, (u / r.hip))
		local t = (math.max(0, (u - r.hip)) / (r.L - r.hip))
		local c = sat(((-a) / (r.W / 2)))
		do return (if (u <= r.hip) then (((r.H * k) * k) * (1 - smooth(((-r.W) * 0.22), 0.7, a))) else ((((r.H - 0.45) * ((1 - t) ^ 0.9)) * smooth(0, 0.72, c)) * (1 - (0.25 * smooth(0.72, 1, c))))) end
	end
	if _T(r.mound) then
		local w = (1 - smooth(((-r.W) * 0.32), 0.7, a))
		local k = (u / r.L)
		do return ((w * r.H) * (if _T(r.kick) then (smooth(0, 0.78, k) * (1 - (0.35 * smooth(0.8, 1, k)))) else (0.5 - (0.5 * math.cos(((k * math.pi) * 2)))))) end
	end
	if _T(r.arc) then
		do return (if (a > 0) then 0 else (((0.35 * smooth(0, 1.6, u)) * (1 - (smooth((r.L - 0.8), r.L, u) * 0.4))) + ((r.H - 0.35) * math.sin(((u / r.L) * math.pi))))) end
	end
	if _T(r.box) then
		do return (if (a > 0) then 0 else (r.H * smooth(0, 2.6, u))) end
	end
	if (a > EDGE) then
		do return 0 end
	end
	do return ((r.H * ((u / r.L) ^ 2)) * (if (a > 0) then (1 - (a / EDGE)) else 1)) end
end
return {RAMP = RAMP, rampProfile = rampProfile}
