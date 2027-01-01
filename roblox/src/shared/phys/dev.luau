--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/dev.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _m2 = require(script.Parent["input"])
local idle = _m2.idle
local TAU = (math.pi * 2)
local function stunt(R, P, i, f, s, g)
	local t = R.land.time
	local nf = (math.abs(f) * TAU)
	local ns = (math.abs(s) * math.pi)
	if (P.airT < 0.06) then
		R.apGo = (t > ((0.35 + (0.6 * math.abs(f))) + (0.17 * math.abs(s))))
	end
	local go = (if _T(R.apGo) then (t > 0.3) else R.apGo)
	local I = R.air3.I
	local cf = math.min(t, (((I * math.abs(P.flipV)) / 280) + 0.05))
	local cs = math.min(t, (((I * math.abs(P.spinV)) / 140) + 0.05))
	if ((_T(go) and _T(f)) and ((math.abs(P.flip) + (math.abs(P.flipV) * cf)) < (nf - 0.9))) then
		i.ry = (-math.sign(f))
	end
	if ((_T(go) and _T(s)) and ((math.abs(P.spin) + (math.abs(P.spinV) * cs)) < (ns - 0.6))) then
		i.rx = math.sign(s)
	end
	if ((_T(i.ry) and (math.abs(f) > 1)) or (_T(i.rx) and (math.abs(s) > 3))) then
		i.crouch = 1
	end
	if (((_T(g) and _T(R.apGo)) and (t > 0.4)) and (P.airT > 0.15)) then
		JS.assign(i, g)
	end
end
return {stunt = stunt}
