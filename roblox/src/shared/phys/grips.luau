--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/grips.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local GRIP = {own = {z = 0, leg = 0.34, pit = 1.5, pel = 0.41, tw = -0.02, rl = 0, fz = -0.05, pp = 0.3, up = 0.04}, mute = {z = -0.22, leg = 0.36, pit = 1.5, pel = 0.21, tw = 0.67, rl = -0.02, fz = -0.1, pp = 0.25, up = 0.06, opp = 1}, japan = {z = 0.09, leg = 0.35, pit = 1.24, pel = 0, tw = 1, rl = 0.08, fz = -0.06, pp = -0.72, up = 0.075, opp = 1}, nose = {z = -0.42, leg = 0.35, pit = 1.31, pel = 0.1, tw = 0.16, rl = 0, fz = -0.23, pp = 0.65, up = 0.01}, tail = {z = 0.48, leg = 0.4, pit = 1.24, pel = 0.15, tw = -0.39, rl = -0.02, fz = 0.05, pp = -0.79, up = 0}}
return {GRIP = GRIP}
