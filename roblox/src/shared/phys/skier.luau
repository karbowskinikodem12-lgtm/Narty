--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/skier.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _K1 = _arr({[0] = -1, 1, length = 2})
local Spring, _I, _q, _v, _t1, q, _pq, _cq, _sq, _p, _chest, _hq, _foot, _ank, _pole, _q2, _I4, _footL, _footR, _sh, _h, _d, _z, _t2, _y, _x, _m, V, _rn, _rf, _rs, POV_HAND, _ra, _rt, _rh, _t3, _t4, aim
local THREE = require(script.Parent.THREE)
local _m2 = require(script.Parent["util"])
local col, damp = _m2.col, _m2.damp
local _m3 = require(script.Parent["terrain"])
local shared = _m3.shared
local _m4 = require(script.Parent["data"])
local SKIN_TONES, HAIR_COLORS, BODY = _m4.SKIN_TONES, _m4.HAIR_COLORS, _m4.BODY
local _m5 = require(script.Parent["gear"])
local SHOP, SLOTS, itemById = _m5.SHOP, _m5.SLOTS, _m5.itemById
local NAMES = _arr({[0] = "pelvis", "spine", "chest", "neck", "head", "armL", "armR", "foreL", "foreR", "handL", "handR", "thighL", "thighR", "shinL", "shinR", "skiL", "skiR", "poleL", "poleR", length = 19})
local BONE = JS.fromEntries(NAMES:map(function(n, i) return _arr({[0] = n, i, length = 2}) end))
local COM = 0.92
local LA = 0.4243
local LB = 0.3925
local AA = 0.3175
local AB = 0.2485
local Skier
Skier = {}
Skier.__index = Skier
function Skier.ctor(self, cfg, _6)
	if _6 == nil then
		_6 = {}
	end
	local ghost = _6.ghost
	if ghost == nil then
		ghost = false
	end
	local lod = _6.lod
	if lod == nil then
		lod = 0
	end
	local cloth = _6.cloth
	if cloth == nil then
		cloth = false
	end
	local cords = _6.cords
	if cords == nil then
		cords = true
	end
	self.soft = cloth
	self.trim = cords
	self.view = {dist = 0, floor = nil, lo = false}
	self.ghost = ghost
	self.lod = lod
	self.root = THREE.Group.new()
	self.pivot = THREE.Group.new()
	self.rig = THREE.Group.new()
	self.root:add(self.pivot)
	self.pivot:add(self.rig)
	self.pivot.position.y = COM
	self.rig.position.y = (-COM)
	self.bones = NAMES:map(function(n)
		local b = THREE.Bone.new()
		b.name = n
		self.rig:add(b)
		do return b end
	end)
	self.s = {lean = 0, steer = 0, tuck = 0, brake = 0, air = 0, comp = 0, pre = 0, spread = 0, grab = 0, hock = 0, hs = 1, push = 0, crash = 0, limp = 0, tuckAir = 0, look = 0, twist = 0, flipDir = 0, cheer = 0, wob = 0, wd = 1, reach = 0, getup = 0, sit = 0, take = 0, cross = 0, ball = 0}
	self.phase = (math.random() * 6)
	self.t = (math.random() * 10)
	self.grabKind = "mute"
	self.hand = _arr({[0] = Spring.new(), Spring.new(), length = 2})
	self.pdir = _arr({[0] = THREE.Vector3.new(0, -1, 0.4), THREE.Vector3.new(0, -1, 0.4), length = 2})
	self.hip = Spring.new()
	self.acc = THREE.Vector3.new()
	self.pv = THREE.Vector3.new()
	self.pp = nil
	self:dress(cfg)
end
function Skier.new(...) local o = setmetatable({}, Skier) Skier.ctor(o, ...) return o end
function Skier.pose(self, dt, i, speed)
	if speed == nil then
		speed = 0
	end
	local s = self.s
	local function D(k, r, v)
		if v == nil then
			v = i[k]
		end
		s[k] = damp(s[k], (if _T(v) then v else 0), r, dt)
	end
	self.t = self.t + dt
	local t = self.t
	D("lean", 11)
	D("steer", 14)
	D("tuck", 7)
	D("brake", 9)
	D("air", 11)
	D("comp", (if ((if i.comp ~= nil then i.comp else 0) > s.comp) then 32 else 6.5))
	D("pre", 16)
	D("spread", 10)
	D("grab", 11)
	D("push", 6)
	D("crash", 14)
	D("limp", 5)
	D("tuckAir", 9)
	D("look", 8)
	D("twist", 9)
	D("flipDir", 8)
	D("hock", 9)
	D("cheer", 5)
	D("wob", 12)
	D("reach", 10)
	D("getup", 9)
	D("sit", 5)
	D("cross", 11)
	D("ball", 7)
	D("take", 12, (if (_T(i.air) and ((if i.airT ~= nil then i.airT else 1) < 0.28)) then 1 else 0))
	if _T(i.hockSide) then
		s.hs = damp(s.hs, i.hockSide, 12, dt)
	end
	if _T(i.wobDir) then
		s.wd = damp(s.wd, i.wobDir, 10, dt)
	end
	if _T(i.grabKind) then
		self.grabKind = i.grabKind
	end
	if ((_T(self.pp) and (dt > 0.001)) and (not _T(i.sit))) then
		_v:copy(self.root.position):sub(self.pp):divideScalar(dt)
		if (_v:lengthSq() < 4000) then
			_t1:copy(_v):sub(self.pv):divideScalar(dt)
			_t1:applyQuaternion(_q:copy(self.root.quaternion):invert()):clampLength(0, 30)
			self.acc:lerp(_t1, (1 - math.exp((-9 * dt))))
		end
		self.pv:copy(_v)
	end
	if not _T(self.pp) then
		self.pp = THREE.Vector3.new()
	end
	self.pp:copy(self.root.position)
	local ac = self.acc
	local gr = ((1 - s.air) * (1 - s.crash))
	local tuck = s.tuck
	local air = s.air
	local grab = s.grab
	local comp = s.comp
	local spread = s.spread
	local push = s.push
	local crash = s.crash
	local brake = s.brake
	local pre = s.pre
	local reach = s.reach
	local getup = s.getup
	local sit = s.sit
	local wob = s.wob
	local take = s.take
	local cross = s.cross
	local ta = ((s.tuckAir * air) * (1 + (s.ball * 0.22)))
	local limp = (s.limp * crash)
	local fl = (crash * (1 - s.limp))
	self.phase = self.phase + ((dt * 4.6) * (if (push > 0.05) then 1 else 0))
	local ph = math.sin(self.phase)
	local idle = (((sat((1 - (speed / 3))) * (1 - air)) * (1 - crash)) * (1 - sit))
	local breathe = math.sin((t * 1.9))
	local lean = ((s.lean + ((s.hock * s.hs) * 0.46)) + (((wob * s.wd) * 0.34) * math.sin((t * 7.3))))
	local al = math.abs(lean)
	local run = ((math.min(1, (speed / 22)) * (1 - air)) * (1 - sit))
	local ws = (wob * math.sin((t * 9.1)))
	local H = ((((((((((((0.835 - (tuck * 0.27)) - (comp * 0.33)) - (pre * 0.25)) - (brake * 0.1)) - (push * (0.05 + (0.06 * ph)))) - (run * 0.055)) - (getup * 0.32)) - (wob * 0.12)) + (idle * (0.055 + (0.004 * breathe)))) + (take * 0.07)) + (reach * 0.04)) + (al * 0.035))
	H = H + ((clamp(((-ac.y) * 0.0045), -0.09, 0.05) * gr) + ((math.sin((t * 27)) * run) * 0.004))
	H = clamp(H, 0.4, 0.915)
	H = lerp(H, 0.56, sit)
	local hz = (((((0.05 + (tuck * 0.15)) + (((comp + pre) + getup) * 0.13)) - (push * 0.05)) - (take * 0.05)) + (clamp((ac.z * 0.004), -0.05, 0.05) * gr))
	hz = lerp(hz, 0.22, sit)
	local cl = math.cos(lean)
	local sl = math.sin(lean)
	self.hip:to(_v:set((((-sl) * H) + (ws * 0.05)), (cl * H), hz), dt, 420, 36)
	local hip = self.hip.p
	local arch = (s.flipDir * ta)
	q(_pq, ((((((((-0.16 - (tuck * 0.5)) - ((comp + pre) * 0.3)) - (getup * 0.4)) - (push * (0.12 - (0.2 * ph)))) - (ta * 0.28)) + (take * 0.16)) + (sit * 0.22)) + (limp * 0.1)), ((((-lean) * 0.16) + ((s.steer * 0.1) * gr)) + (ws * 0.15)), (lean * 0.6))
	local pitch = (((((((((((((((((((0.46 + (tuck * 0.8)) + (comp * 0.42)) + (pre * 0.4)) + (push * (0.25 - (0.3 * ph)))) - ((air * 0.16) * (1 - ta))) + (ta * lerp(0.75, 0.5, sat(arch)))) - (idle * 0.3)) - (brake * 0.08)) - (spread * 0.25)) - (cross * 0.2)) + (s.ball * 0.25)) + (grab * (if (self.grabKind == "japan") then 0.05 else (if (self.grabKind == "tail") then 0.18 else 0.38)))) - (s.cheer * 0.35)) - (take * 0.34)) + ((reach * 0.16) * (1 - ta))) + (getup * 0.5)) - (sit * 0.42)) - (limp * 0.3)) + (clamp(((-ac.z) * 0.012), -0.15, 0.2) * gr))
	q(_cq, ((-pitch) + ((fl * 0.35) * math.sin((t * 9)))), (((((-lean) * 0.32) - ((s.hock * s.hs) * 0.85)) + (s.twist * 0.55)) + (ws * 0.35)), ((((lean * 0.2) + ((fl * 0.4) * math.sin((t * 8)))) - (ws * 0.4)) + (limp * 0.2)))
	_sq:slerpQuaternions(_pq, _cq, 0.5)
	self:put(0, hip, _pq)
	_p:set(0, 0.125, 0):applyQuaternion(_pq):add(hip)
	self:put(1, _p, _sq)
	_chest:set(0, 0.156, 0.01):applyQuaternion(_sq):add(_p)
	self:put(2, _chest, _cq)
	_p:set(0, 0.239, 0.021):applyQuaternion(_cq):add(_chest)
	q(_hq, (((((((((-0.05 - (tuck * 0.1)) + ((math.sin((t * 1.3)) * 0.03) * idle)) - (fl * 0.4)) - ((ta * 0.5) * sat((-arch)))) + (sat(arch) * 0.62)) - (reach * 0.32)) - (comp * 0.1)) - (grab * 0.25)) - (limp * 0.3)), ((((s.look * 0.62) - (lean * 0.06)) + (s.twist * 0.35)) + (((math.sin((t * 0.7)) * 0.28) * idle) * (1 - s.cheer))), ((lean * 0.1) - (ws * 0.2)))
	_q:slerpQuaternions(_cq, _hq, 0.5)
	self:put(3, _p, _q)
	_v:set(0, 0.104, -0.041):applyQuaternion(_q):add(_p)
	self:put(4, _v, _hq)
	local _7 = JS.list(_K1)
	for _8 = 0, _7.length - 1 do
		local e = _7[_8]
		local L = (e < 0)
		local w = (((((((0.15 + (brake * 0.12)) + (spread * 0.42)) + (run * 0.03)) + (al * 0.045)) + (wob * 0.07)) + (pre * 0.02)) - (tuck * 0.02))
		local inner = clamp(((-e) * lean), -1, 1)
		local roll = (lean * 0.95)
		local yaw = (((e * brake) * 0.36) * (1 - s.hock))
		local pit = 0
		_foot:set(((e * w) - (sl * 0.03)), 0, (((-inner) * 0.13) + ((ws * e) * 0.09)))
		if (wob > 0.02) then
			_foot.y = _foot.y + ((wob * 0.1) * sat(math.sin(((t * 7) + (e * 1.6)))))
			roll = roll + (((wob * e) * 0.16) * math.sin((t * 8.3)))
			yaw = yaw + (((wob * e) * 0.1) * math.sin((t * 6.1)))
		end
		if (air > 0.01) then
			_foot.y = _foot.y + ((air * (((0.03 + (ta * 0.31)) + (grab * 0.25)) - (reach * 0.03))) + ((air * 0.018) * math.sin(((t * 5) + e))))
			_foot.z = _foot.z + (air * ((((e * 0.03) * (1 - ta)) + ((spread * e) * 0.12)) - (ta * 0.05)))
			pit = (air * (((((0.14 * (1 - reach)) + (0.05 * math.sin(((t * 3.1) + e)))) + (spread * 0.12)) - (ta * 0.16)) - (take * 0.2)))
			roll = roll - ((spread * e) * 0.28)
			_foot.x = _foot.x + (((e * 0.03) - ((ta * e) * 0.04)) * air)
			if (self.grabKind == "indy") then
				roll = roll + (grab * 0.34)
				_foot.x = _foot.x + (grab * 0.1)
				_foot.z = _foot.z + (grab * 0.12)
			end
			if (self.grabKind == "safety") then
				roll = roll - (grab * 0.3)
				_foot.x = _foot.x - (grab * 0.08)
			end
			if (self.grabKind == "japan") then
				_foot.z = _foot.z + (grab * 0.2)
				_foot.y = _foot.y + (grab * 0.05)
			end
			if (cross > 0.01) then
				_foot.x = _foot.x - ((e * cross) * 0.27)
				_foot.y = _foot.y + (cross * (if _T(L) then 0.17 else 0.03))
				_foot.z = _foot.z + (cross * (if _T(L) then -0.05 else 0.06))
				yaw = yaw + ((e * cross) * 0.62)
				pit = pit + (cross * 0.12)
			end
			if (self.grabKind == "tail") then
				pit = pit - (grab * 0.36)
			end
			if ((self.grabKind == "nose") or (self.grabKind == "japan")) then
				pit = pit + (grab * 0.34)
			end
			if ((self.grabKind == "japan") or (self.grabKind == "mute")) then
				yaw = yaw + ((grab * e) * -0.24)
			end
		end
		if (fl > 0.02) then
			_foot.y = _foot.y + (fl * (0.2 + (0.25 * math.sin(((t * 8) + (e * 2))))))
			_foot.z = _foot.z + ((fl * 0.25) * math.sin(((t * 7) + e)))
			_foot.x = _foot.x + ((fl * e) * 0.12)
			yaw = yaw + ((fl * 0.7) * math.sin(((t * 5) + (e * 1.3))))
			pit = pit + ((fl * 0.6) * math.sin(((t * 6.4) + e)))
		end
		if (limp > 0.02) then
			_foot:lerp(_v:set((e * 0.34), (if _T(L) then 0.12 else 0.26), (if _T(L) then -0.16 else 0.2)), limp)
			yaw = yaw + (limp * (if _T(L) then 0.5 else -0.65))
			pit = pit + (limp * (if _T(L) then 0.18 else -0.24))
			roll = roll + ((limp * e) * -0.35)
		end
		if (push > 0.02) then
			_foot.z = _foot.z + (((e * push) * 0.1) * math.cos((self.phase * 0.5)))
		end
		if (getup > 0.02) then
			yaw = yaw - ((e * getup) * 0.2)
			_foot.x = _foot.x + ((e * getup) * 0.05)
		end
		if (sit > 0.01) then
			_foot:lerp(_v:set((e * 0.17), (0 + (0.012 * math.sin(((t * 1.3) + e)))), -0.2), sit)
			pit = lerp(pit, (0.05 + (0.03 * math.sin(((t * 1.1) + (e * 2))))), sit)
			roll = roll * (1 - sit)
			yaw = yaw * (1 - sit)
		end
		q(_q, pit, yaw, roll)
		self:put((if _T(L) then 15 else 16), _foot, _q)
		_ank:set(0, 0.135, 0.03):applyQuaternion(_q):add(_foot)
		_v:set((e * 0.096), -0.036, 0):applyQuaternion(_pq):add(hip)
		_pole:set((((e * (0.16 + (spread * 0.4))) - (sl * 0.3)) - ((inner * e) * 0.15)), (0.08 + (sit * 0.8)), -1):applyQuaternion(_q2:slerpQuaternions(_I4, _q, 0.4))
		self:limb(self.bones[(if _T(L) then 11 else 12)], self.bones[(if _T(L) then 13 else 14)], _v, _ank, LA, LB, _pole)
		local _ = (if _T(L) then _footL else _footR):copy(_foot)
	end
	local _9 = JS.list(_K1)
	for _10 = 0, _9.length - 1 do
		local e = _9[_10]
		local L = (e < 0)
		local n = (if _T(L) then 0 else 1)
		local turnIn = ((-e) * lean)
		_sh:set((e * 0.179), 0.182, 0.021):applyQuaternion(_cq):add(_chest)
		_h:set((e * ((0.37 + (run * 0.05)) + (al * 0.05))), (0.21 + (0.012 * math.sin(((t * 2.6) + e)))), -0.43):lerp(_v:set((e * 0.31), (0.02 + (0.008 * breathe)), -0.14), ((idle * (1 - push)) * 0.85)):add(hip)
		_h.x = _h.x + ((-sl) * 0.1)
		_h.y = _h.y + (clamp((-turnIn), -0.7, 0.7) * 0.13)
		_h.z = _h.z + (turnIn * 0.05)
		_d:set((e * 0.2), -0.72, (0.62 - (idle * 0.5)))
		_d.x = _d.x - (sl * 0.2)
		local plant = ((sat((((turnIn * s.steer) * (-e)) * 3)) * run) * sat((1 - (al * 2.2))))
		if (plant > 0.02) then
			_h.y = _h.y - (plant * 0.1)
			_h.z = _h.z - (plant * 0.12)
			_d:lerp(_v:set((e * 0.2), -1, -0.15), plant)
		end
		if (tuck > 0.01) then
			_h:lerp(_v:set((e * 0.1), 0.3, -0.56):add(hip), tuck)
			_d:lerp(_v:set((e * 0.2), -0.16, 1), tuck)
		end
		if (push > 0.02) then
			_h:lerp(_v:set((e * 0.33), (0.18 + (0.24 * ph)), (-0.18 - (0.34 * ph))):add(hip), push)
			_d:lerp(_v:set((e * 0.05), -0.85, (0.35 + (0.35 * (1 - ph)))), push)
		end
		if (brake > 0.02) then
			_h:lerp(_v:set((e * 0.5), 0.2, -0.3):add(hip), (brake * 0.8))
		end
		if (s.hock > 0.02) then
			_h:lerp(_v:set((e * 0.5), (0.3 + ((e * s.hs) * 0.14)), -0.22):add(hip), (s.hock * 0.8))
		end
		if (pre > 0.02) then
			_h:lerp(_v:set((e * 0.42), 0.05, 0.12):add(hip), (pre * 0.9))
			_d:lerp(_v:set((e * 0.3), -0.5, 0.9), pre)
		end
		if (air > 0.02) then
			local tw = math.abs(s.twist)
			local f = (1 - math.max((ta * 0.8), (tw * 0.6)))
			_h:lerp(_v:set((e * (0.24 + (0.36 * f))), (((0.12 + (0.36 * f)) + (0.03 * math.sin(((t * 5) + e)))) + (take * 0.28)), (((-0.3 - (0.06 * f)) - (take * 0.12)) + ((e * s.twist) * 0.14))):add(hip), air)
			_d:lerp(_v:set((e * 0.45), -0.7, (0.5 + (ta * 0.3))), air)
			if (reach > 0.02) then
				_h:lerp(_v:set((e * 0.55), 0.3, -0.42):add(hip), (reach * 0.9))
				_d:lerp(_v:set((e * 0.4), -0.7, 0.6), reach)
			end
		end
		if (spread > 0.02) then
			_h:lerp(_v:set((e * 0.68), 0.52, 0):add(hip), spread)
			_d:lerp(_v:set((e * 0.9), 0.1, 0.4), spread)
		end
		if (grab > 0.02) then
			local K = self.grabKind
			local use = (if (((K == "mute") or (K == "nose")) or (K == "indy")) then (not _T(L)) else L)
			if _T(use) then
				local F = (if ((K == "mute") or (K == "japan")) then (if (K == "mute") then _footL else _footR) else (if _T(L) then _footL else _footR))
				_v:copy(F)
				_v.y = _v.y + 0.1
				_v.z = _v.z + (if (K == "nose") then -0.42 else (if (K == "tail") then 0.38 else (if (K == "japan") then 0.14 else (if (K == "indy") then 0.16 else (if (K == "safety") then 0.02 else -0.12)))))
				if ((K == "indy") or (K == "safety")) then
					_v.x = _v.x + (e * 0.06)
				end
				_h:lerp(_v, grab)
			else
				_h:lerp(_v:set((e * 0.62), 0.52, -0.1):add(hip), grab)
				_d:lerp(_v:set((e * 0.7), 0.3, 0.6), grab)
			end
		end
		if (cross > 0.02) then
			_h:lerp(_v:set((e * 0.62), (0.36 + (e * 0.12)), 0.06):add(hip), cross)
			_d:lerp(_v:set((e * 0.9), -0.15, 0.5), cross)
		end
		if (wob > 0.02) then
			_h:lerp(_v:set((e * (0.58 + (0.1 * math.sin((t * 8))))), (0.42 + (0.3 * math.sin(((t * 9.1) + (e * 1.9))))), (-0.12 + (0.22 * math.cos(((t * 7.4) + e))))):add(hip), (wob * 0.95))
			_d:lerp(_v:set((e * 0.8), (-0.3 + (0.4 * math.sin(((t * 8) + e)))), 0.4), wob)
		end
		if (s.cheer > 0.02) then
			_h:lerp(_v:set((e * 0.36), (0.98 + (0.06 * math.sin(((t * 9) + e)))), -0.1):add(hip), s.cheer)
			_d:lerp(_v:set((e * 0.25), 0.9, 0.2), s.cheer)
		end
		if (fl > 0.02) then
			_h:lerp(_v:set(((e * 0.5) + (0.2 * math.sin((t * 9)))), (0.4 + (0.4 * math.sin(((t * 10) + (e * 2))))), (0.3 * math.cos(((t * 8) + e)))):add(hip), fl)
		end
		if (limp > 0.02) then
			_h:lerp(_v:set((e * 0.55), (if _T(L) then 0.55 else 0.2), (if _T(L) then -0.2 else -0.05)):add(hip), limp)
			_d:lerp(_v:set((e * 0.8), 0.1, 0.6), limp)
		end
		if (getup > 0.02) then
			_h:lerp(_v:set((e * 0.36), (-0.1 + (0.14 * (1 - getup))), -0.34):add(hip), (getup * 0.9))
			_d:lerp(_v:set((e * 0.12), -1, 0.1), getup)
		end
		if (sit > 0.01) then
			_h:lerp(_v:set((e * 0.24), 0.13, -0.42):add(hip), sit)
			_d:lerp(_v:set((e * 0.12), -0.35, -0.95), sit)
		end
		local lag = (((1 - (tuck * 0.6)) * (1 - sit)) * gr)
		_h.x = _h.x + (clamp(((-ac.x) * 0.006), -0.08, 0.08) * lag)
		_h.y = _h.y + (clamp(((-ac.y) * 0.006), -0.1, 0.12) * lag)
		_h.z = _h.z + (clamp(((-ac.z) * 0.006), -0.08, 0.08) * lag)
		local sp = self.hand[n]
		sp:to(_h, dt, 340, 27)
		_pole:set((e * 0.7), (-0.55 + (air * 0.2)), 0.62)
		self:limb(self.bones[(if _T(L) then 5 else 6)], self.bones[(if _T(L) then 7 else 8)], _sh, sp.p, AA, AB, _pole)
		self:wrist(n, _d, dt)
	end
	self:drape(dt)
end
function Skier.wrist(self, n, d, dt)
	local e = (if _T(n) then 1 else -1)
	local fo = self.bones[(7 + n)]
	local pd = self.pdir[n]:lerp(d:normalize(), (1 - math.exp((-13 * dt)))):normalize()
	_z:set(0, 1, 0):applyQuaternion(fo.quaternion)
	_t1:copy(pd):negate()
	local dot = clamp(_t1:dot(_z), -1, 1)
	_t2:copy(_t1):addScaledVector(_z, (-dot))
	if (_t2:lengthSq() < 0.0001) then
		_t2:set(0, 0, 1):applyQuaternion(fo.quaternion)
	end
	_t2:normalize()
	local lim
	do
		local _11 = self.pw
		local _12 = (if _11 ~= nil then _11[n] else nil)
		lim = (0.62 - (0.47 * (if _T(_12) then _12 else 0)))
	end
	local c = clamp(dot, (-lim), lim)
	_y:copy(_t2):multiplyScalar(math.sqrt((1 - (c * c)))):addScaledVector(_z, c)
	_z:addScaledVector(_y, (-_z:dot(_y))):normalize()
	_x:crossVectors(_y, _z)
	_q:setFromRotationMatrix(_m:makeBasis(_x, _y, _z))
	_v:set(0, (-AB), 0):applyQuaternion(fo.quaternion):add(fo.position)
	self:put((9 + n), _v, _q)
	_p:set(((-e) * 0.022), 0, -0.082):applyQuaternion(_q):add(_v)
	self:put((17 + n), _p, _q)
end
function Skier.phys(self, dt, p, q, i)
	self.root.position:copy(i.at)
	self.root.quaternion:identity()
	self.pivot.quaternion:identity()
	self.pivot.position:set(0, COM, 0)
	local function L(k, j) return self:put(k, _v:copy(p[j]):sub(i.at), q[j]) end
	L(0, 0)
	L(2, 1)
	L(4, 2)
	for e = 0, 1 do
		L((5 + e), (3 + e))
		L((7 + e), (5 + e))
		L((11 + e), (7 + e))
		L((13 + e), (9 + e))
		L((15 + e), (11 + e))
	end
	L(1, 13)
	self:put(3, _v:set(0, 0.239, 0.021):applyQuaternion(q[1]):add(p[1]):sub(i.at), _q:slerpQuaternions(q[1], q[2], 0.5))
	self:reachOut(dt, p, q, i)
	for e = 0, 1 do
		local s = (if _T(e) then 1 else -1)
		local c = i.crouch
		if (_T(i.air) or _T(i.limp)) then
			_d:set((s * (if _T(i.limp) then 0.8 else 0.45)), (if _T(i.limp) then 0.1 else -0.7), 0.55):applyQuaternion(q[1])
		else
			local x = (lerp(0.2, 0.28, c) * s)
			local y = lerp(-0.72, -0.4, c)
			local z = lerp(0.62, 0.95, c)
			local P = i.push
			_d:copy(i.s):multiplyScalar(lerp(x, (s * 0.05), P)):addScaledVector(i.n, lerp(y, -0.85, P)):addScaledVector(i.f, (-lerp(z, (0.35 + (0.35 * (1 - i.ph))), P)))
		end
		self:wrist(e, _d, dt)
	end
	self:flex(i.flex, i.twist)
	self:drape(dt)
end
function Skier.put(self, k, p, r)
	local b = self.bones[k]
	b.position:copy(p)
	b.quaternion:copy(r)
end
function Skier.limb(self, a, b, A, C, la, lb, pole)
	local d = _t1:subVectors(C, A)
	local L = clamp(d:length(), (math.abs((la - lb)) + 0.03), ((la + lb) - 0.004))
	d:normalize()
	local x = ((((la * la) - (lb * lb)) + (L * L)) / (2 * L))
	local h = math.sqrt(math.max(0, ((la * la) - (x * x))))
	local p = _t2:copy(pole):addScaledVector(d, (-pole:dot(d))):normalize()
	local M = _t3:copy(A):addScaledVector(d, x):addScaledVector(p, h)
	local E = _t4:copy(A):addScaledVector(d, L)
	aim(a, A, M, p)
	aim(b, M, E, p)
end
Spring = {}
Spring.__index = Spring
function Spring.ctor(self)
	self.p = THREE.Vector3.new()
	self.v = THREE.Vector3.new()
	self.on = false
end
function Spring.new(...) local o = setmetatable({}, Spring) Spring.ctor(o, ...) return o end
function Spring.to(self, t, dt, k, c)
	if ((not _T(self.on)) or (dt > 0.06)) then
		self.p:copy(t)
		self.v:set(0, 0, 0)
		self.on = true
		do return end
	end
	local n = math.max(1, math.ceil((dt / 0.012)))
	local h = (dt / n)
	for i = 0, n - 1 do
		self.v:addScaledVector(_t1:subVectors(t, self.p), (k * h)):multiplyScalar(math.exp(((-c) * h)))
		self.p:addScaledVector(self.v, h)
	end
	if (_t1:subVectors(self.p, t):lengthSq() > 0.12) then
		self.p:copy(t):addScaledVector(_t1:normalize(), 0.34)
	end
end
V = function() return THREE.Vector3.new() end
local function Q() return THREE.Quaternion.new() end
_I = THREE.Matrix4.new()
_I4 = Q()
_p = V()
_chest = V()
_foot = V()
_footL = V()
_footR = V()
_ank = V()
_v = V()
_pole = V()
_sh = V()
_h = V()
_d = V()
_t1 = V()
_t2 = V()
_t3 = V()
_t4 = V()
_x = V()
_y = V()
_z = V()
_pq = Q()
_cq = Q()
_sq = Q()
_hq = Q()
_q = Q()
_q2 = Q()
local _eu = THREE.Euler.new(0, 0, 0, "YXZ")
_m = THREE.Matrix4.new()
POV_HAND = _arr({[0] = 0.48, 0.14, -0.03, length = 3})
_rn = V()
_rf = V()
_rs = V()
_ra = V()
_rh = V()
_rt = V()
q = function(o, x, y, z) return o:setFromEuler(_eu:set(x, y, z, "YXZ")) end
function aim(b, A, M, front)
	_y:subVectors(A, M):normalize()
	_z:copy(front):negate()
	_z:addScaledVector(_y, (-_z:dot(_y))):normalize()
	_x:crossVectors(_y, _z)
	b.position:copy(A)
	b.quaternion:setFromRotationMatrix(_m:makeBasis(_x, _y, _z))
end
local function randomOutfit(r, race)
	if race == nil then
		race = false
	end
	local function any(cat, f)
		if f == nil then
			f = function() return true end
		end
		return r:pick(SHOP[cat]:filter(function(i)
			local _13 = (not _T(i.sec))
			return (if _13 then f(i) else _13)
		end)).id
	end
	local style = r:pick(_arr({[0] = "freestyle", "freeride", nil, length = 3}))
	local function same(i) return (i.style == style) end
	local suit = (if _T(race) then (r() < 0.7) else race)
	do return {skis = any("skis", function(i) return (if _T(race) then (i.cat == "carving") else (if (style == "freestyle") then (i.cat == "freestyle") else (i.cat ~= "freestyle"))) end), jackets = any("jackets", function(i)
		local _15
		if _T(suit) then
			_15 = i.full
		else
			local _14 = (not _T(i.full))
			_15 = (if _14 then same(i) else _14)
		end
		return _15
	end), pants = any("pants", same), helmets = any("helmets", function(i) return (if _T(suit) then (i.kind == "race") else same(i)) end), goggles = any("goggles"), gloves = any("gloves"), boots = any("boots", function(i) return ((not _T(race)) or (i.style ~= "freestyle")) end), look = {skin = r:int(0, 5), hair = r:pick(_arr({[0] = "none", "none", "pony", "long", length = 4})), hairColor = r:int(0, 4), body = r:pick(_arr({[0] = "slim", "norm", "big", length = 3}))}} end
end
return {BONE = BONE, Skier = Skier, randomOutfit = randomOutfit}
