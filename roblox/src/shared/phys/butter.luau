--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/butter.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _m2 = require(script.Parent["body"])
local DT = _m2.DT
local PI = math.pi
local BUTTER_PTS = {manual = _arr({[0] = 50, 90, length = 2}), press = _arr({[0] = 90, 150, length = 2}), butter = _arr({[0] = 160, 130, length = 2}), turn = _arr({[0] = 0, 320, 640, 980, 1350, 1750, length = 6}), link = 90, pop = 110, to = 180, box = 1.4}
local function halves(rot) return math.floor(((math.abs(rot) + (PI / 6)) / PI)) end
local PressJudge
PressJudge = {}
PressJudge._get = {}
PressJudge.__index = function(o, k) local g = PressJudge._get[k] if g then return g(o) end return PressJudge[k] end
function PressJudge.ctor(self, p)
	self.p = p
	self:reset()
end
function PressJudge.new(...) local o = setmetatable({}, PressJudge) PressJudge.ctor(o, ...) return o end
function PressJudge.reset(self)
	self.e = nil
	self.was = nil
	self.up = 0
	self.since = 9
	self.liveT = 0
end
function PressJudge._get.on(self)
	do return (not (not _T(self.e))) end
end
function PressJudge.free(self, side)
	local far = 0
	local all = 0
	local _3 = JS.list(self.p.rider.ski)
	for _4 = 0, _3.length - 1 do
		local S = _3[_4]
		far = far + (if (side > 0) then (S.FN[5] + S.FN[6]) else (S.FN[0] + S.FN[1]))
		all = all + S.load
	end
	do return ((all > 60) and (far < (all * 0.06))) end
end
function PressJudge.step(self, h)
	if h == nil then
		h = DT
	end
	local R = self.p.rider
	local pr = R.pr
	local side = math.sign(pr)
	self.since = self.since + h
	local e = self.e
	if (_T(e) and ((_T(R.air) or (side ~= e.side)) or (math.abs(pr) < 0.2))) then
		self:close(R.air)
		e = nil
	end
	if (_T(R.air) or (math.abs(pr) < 0.3)) then
		self.up = 0
		do return end
	end
	local free = self:free(side)
	local tau = math.atan2(R.vs, R.vf)
	if (not _T(e)) then
		self.up = (if _T(free) then (self.up + h) else 0)
		if (self.up < 0.1) then
			do return end
		end
		do
			local _5 = {side = side, t = self.up, all = self.up, deep = 0, bend = 0, rot = 0, tau = tau, wob = 0, off = 0, sw = (R.dir < 0), box = 0, link = ((((not (not _T(self.was))) and (not _T(self.was.air))) and (self.since < 1)) and (self.was.side ~= side))}
			self.e = _5
			e = _5
		end
	end
	e.all = e.all + h
	if _T(free) then
		e.t = e.t + h
		e.off = 0
	else
		do
			e.off = e.off + h
			if ((e.off > 0.35) and (not _T(R.but))) then
				do return self:close(false) end
			end
		end
	end
	if (R.sp > 1.5) then
		e.rot = e.rot + wrapPi((tau - e.tau))
	end
	e.tau = tau
	e.deep = math.max(e.deep, math.abs(pr))
	e.bend = math.max(e.bend, ((if (e.side > 0) then (R.ski[0].front + R.ski[1].front) else (R.ski[0].rear + R.ski[1].rear)) / 2))
	e.wob = e.wob + (h * (sat(((math.abs(R.phi) - 0.14) * 4)) + (sat(((math.abs(R.thV) - 0.5) * 0.8)) * 0.5)))
	if (_T(R.ski[0].box) or _T(R.ski[1].box)) then
		e.box = e.box + h
	end
	do
		self.liveT = self.liveT + h
		if (self.liveT > 0.05) then
			self.liveT = 0
			local T = self:rate(e)
			if (e.t > T.min) then
				if self.p.cb.trickLive then
					self.p.cb:trickLive({title = T.title, pts = T.pts, n = 1})
				end
			end
		end
	end
end
function PressJudge.rate(self, e)
	local P = BUTTER_PTS
	local n = math.min(halves(e.rot), (P.turn.length - 1))
	local spin = (math.abs(e.rot) > (PI / 3))
	local kind = (if _T(spin) then "butter" else (if (e.deep > 0.72) then "press" else "manual"))
	local nose = (e.side > 0)
	local flow = clamp(((1 - ((1 - (e.t / e.all)) * 1.6)) - ((e.wob / e.all) * 1.1)), 0, 1)
	local name = (if _T(spin) then ((if _T(nose) then "Nose" else "Tail") .. " Butter" .. (if _T(n) then (" " .. tostring((n * 180))) else "")) else (if (kind == "press") then ((if _T(nose) then "Nose" else "Tail") .. " Press") else (if _T(nose) then "Nose Manual" else "Manual")))
	local box = (e.box > (e.all * 0.5))
	do return {title = ((if _T(e.sw) then "Switch " else "") .. (if _T(box) then "Box " else "") .. tostring(name)), kind = kind, nose = nose, turn = (if _T(spin) then (n * 180) else 0), flow = flow, min = (if (_T(spin) or (kind == "press")) then 0.35 else 0.6), pts = (((((P[kind][0] + (P[kind][1] * math.min(e.t, 4))) + (if _T(spin) then P.turn[n] else 0)) * (0.7 + (0.55 * flow))) * (if _T(box) then P.box else 1)) * (if _T(e.sw) then 1.15 else 1))} end
end
function PressJudge.close(self, air)
	local e = self.e
	self.e = nil
	self.up = 0
	if (not _T(e)) then
		do return end
	end
	local T = self:rate(e)
	local link = e.link
	self.was = nil
	if (e.t < T.min) then
		if self.p.cb.trickLive then
			self.p.cb:trickLive(nil)
		end
		do return end
	end
	self.was = {side = e.side, title = T.title, kind = T.kind, air = air}
	self.since = 0
	self.p:award(T.title, (T.pts + (if _T(link) then BUTTER_PTS.link else 0)), {key = T.title, n = 1, real = true, deg = 0, flips = 0, back = 0, front = 0, grabs = _arr({length = 0}), press = T.kind, nose = T.nose, turn = T.turn, held = e.t, flow = T.flow, bend = e.bend, link = link})
end
function PressJudge.launch(self)
	if _T(self.e) then
		self:close(true)
	end
	do return (if (_T(self.was) and (self.since < 0.35)) then self.was else nil) end
end
return {BUTTER_PTS = BUTTER_PTS, PressJudge = PressJudge}
