--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/skigeo.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local SKI = {waist = 0.041, side = 0.013, half = 0.72, zc = -0.1, tip = 0.052, clampF = -0.17, clampR = 0.19, EI = 340, EIt = 70, GJ = 95, GJt = 40, camber = 0.004, mass = 1.05, zeta = 0.005, tors = 0.2}
local ZS = _arr({[0] = -0.88, -0.64, -0.38, -0.12, 0.14, 0.4, 0.64, length = 7})
local NS = ZS.length
local TIP = ZS[0]
local TAIL = ZS[(NS - 1)]
local RADIUS = ((SKI.half ^ 2) / (2 * SKI.side))
local HW = ZS:map(function(z, i) return (if _T(i) then (SKI.waist + (SKI.side * (((z - SKI.zc) / SKI.half) ^ 2))) else SKI.tip) end)
local DW = ZS:map(function(z) return (((2 * SKI.side) * clamp((z - SKI.zc), (-SKI.half), SKI.half)) / (SKI.half ^ 2)) end)
local ROCK = _arr({[0] = 0.026, (-SKI.camber), ((-SKI.camber) * 0.45), 0, 0, ((-SKI.camber) * 0.45), ((-SKI.camber) * 0.7), length = 7})
return {SKI = SKI, ZS = ZS, NS = NS, TIP = TIP, TAIL = TAIL, RADIUS = RADIUS, HW = HW, DW = DW, ROCK = ROCK}
