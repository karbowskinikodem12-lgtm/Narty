--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/controller.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _K1 = _arr({[0] = _arr({[0] = "ry", "holdP", length = 2}), _arr({[0] = "rx", "holdY", length = 2}), length = 2})
local _m1 = require(script.Parent["util"])
local _m2 = require(script.Parent["body"])
local DT = _m2.DT
local _m3 = require(script.Parent["tune"])
local RESPONSE = _m3.RESPONSE
local function respond(x, exp) return (math.sign(x) * (math.abs(x) ^ exp)) end
local function near(a, b, rate) return (a + ((b - a) * (1 - math.exp(((-rate) * DT))))) end
local RiderController
RiderController = {}
RiderController.__index = RiderController
function RiderController.ctor(self, r)
	self.r = r
	self.rate = {rx = 0, ry = 0}
end
function RiderController.new(...) local o = setmetatable({}, RiderController) RiderController.ctor(o, ...) return o end
function RiderController.axis(self, a, v)
	local r = self.r
	local o = RESPONSE[a]
	local x = r[a]
	r[a] = near(x, v, (if ((math.abs(v) < math.abs(x)) and ((v * x) >= 0)) then o.back else o.rise))
	do return ((r[a] - x) / DT) end
end
function RiderController.read(self, inp)
	local r = self.r
	local _4 = JS.list(_K1)
	for _5 = 0, _4.length - 1 do
		local _6 = _4[_5]
		local a, h = _6[0], _6[1]
		if (not _T(r.air)) then
			r[h] = (if (math.abs(r[a]) > 0.1) then math.sign(r[a]) else 0)
		end
	end
	if (_T(r.air) or (r.popT < 0.3)) then
		if (math.abs(r.ry) > 0.12) then
			r.did.p = r.did.p + DT
		end
		if (math.abs(r.rx) > 0.12) then
			r.did.y = r.did.y + DT
		end
	else
		if (r.gndT > 0.2) then
			r.did.y = 0
			r.did.p = 0
		end
	end
	if (_T(r.air) and _T(r.pr)) then
		if ((math.abs(r.pr) > 0.2) and (r.airT < 0.1)) then
			r.latch = true
		end
		r.pr = near(r.pr, 0, 9)
		r.prV = 0
		if (math.abs(r.pr) < 0.01) then
			r.pr = 0
		end
	end
	if (_T(r.latch) and ((math.abs((if _T(inp.ry) then inp.ry else 0)) < 0.25) or ((r.popT > 0.35) and (r.gndT > 0.1)))) then
		r.latch = false
	end
	r.lxV = r.lxV + ((self:axis("lx", clamp(((if _T(inp.lx) then inp.lx else 0) * r.sens), -1, 1)) - r.lxV) * 0.2)
	self:axis("ly", (if _T(inp.ly) then inp.ly else 0))
	local vx = self:axis("rx", (if _T(inp.rx) then inp.rx else 0))
	local vy = self:axis("ry", (if _T(r.latch) then 0 else (if _T(inp.ry) then inp.ry else 0)))
	r.snap = math.max((r.snap * (1 - (DT / 0.3))), sat((_hypot(vx, vy) / 9)))
	local c = (if _T(inp.crouch) then inp.crouch else 0)
	local c0 = r.crouch
	r.crouch = near(c0, c, (if (c > c0) then 14 else 45))
	if (((((c < (c0 - 0.15)) and (c < 0.2)) and (c0 > 0.2)) and (r.popT > 0.3)) and (not _T(r.air))) then
		r.popT = 0
		r.popK = c0
		if (math.abs(r.pr) > 0.2) then
			r.latch = true
		end
	else
		r.popT = r.popT + DT
	end
	for e = 0, 1 do
		local on = (if _T(e) then inp.grabR else inp.grabL)
		r.reach[e] = near(r.reach[e], (if _T(on) then 1 else 0), (if (_T(on) or (not _T(r.air))) then 17 else 11))
	end
end
return {respond = respond, RiderController = RiderController}
