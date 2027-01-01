--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/player.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _K1 = _arr({[0] = 0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, length = 7})
local UP
local THREE = require(script.Parent.THREE)
local _m2 = require(script.Parent["util"])
local _m3 = require(script.Parent["data"])
local itemById, skiFlex, GRABS, SPIN_PTS = _m3.itemById, _m3.skiFlex, _m3.GRABS, _m3.SPIN_PTS
local _m4 = require(script.Parent["rider"])
local Rider = _m4.Rider
local _m5 = require(script.Parent["body"])
local DT, NP, placeParts = _m5.DT, _m5.NP, _m5.placeParts
local _m6 = require(script.Parent["butter"])
local PressJudge, BUTTER_PTS = _m6.PressJudge, _m6.BUTTER_PTS
local PI = math.pi
local TAU = (PI * 2)
local CHAIN_T = 5.5
local GETUP = 0.95
local function comboMult(n) return math.min(8, (1 + (math.max(0, (n - 1)) * 0.5))) end
local function V() return THREE.Vector3.new() end
local function Qn() return THREE.Quaternion.new() end
local _a = V()
local _b = V()
local _w = V()
local _m = THREE.Matrix4.new()
local LOST = {side = "Utrata równowagi!", front = "Przez dzioby!", back = "Na plecy!", trunk = "Utrata równowagi!"}
local Player
Player = {}
Player._get = {}
Player.__index = function(o, k) local g = Player._get[k] if g then return g(o) end return Player[k] end
function Player.ctor(self, world, skier, cb)
	self.world = world
	self.skier = skier
	self.cb = cb
	self.pos = V()
	self.vel = V()
	self.up = THREE.Vector3.new(0, 1, 0)
	self.g = {}
	self.assist = 0.67
	self.sens = 1
	self.trickSens = 1
	self.cheer = 0
	self.rider = Rider.new(world)
	self.judge = PressJudge.new(self)
	self.off = V()
	self.s0 = V()
	self.rootQ = Qn()
	self.P = JS.from({length = NP}, V)
	self.Q = JS.from({length = NP}, Qn)
	self:setSkis("s0")
	self:spawn(0, 0)
end
function Player.new(...) local o = setmetatable({}, Player) Player.ctor(o, ...) return o end
function Player.setSkis(self, id, perk)
	if perk == nil then
		perk = {}
	end
	local it = itemById("skis", id)
	local _7 = it.st
	local v, t, j, s, f = _7[0], _7[1], _7[2], _7[3], _7[4]
	local F = skiFlex(it)
	local function k(a, b, x) return lerp(a, b, ((x - 1) / 9)) end
	self.perk = perk
	do
		local _8 = self.rider.k
		local _9 = k(1.16, 0.8, v)
		local _10 = k(0.05, 0.026, v)
		local _11 = k(0.92, 1.1, t)
		local _12 = k(0.92, 1.18, t)
		local _13 = k(0.9, 1.2, ((t * 0.6) + (s * 0.4)))
		local _14 = (k(0.88, 1.12, j) * (1 + (if _T(perk.pop) then perk.pop else 0)))
		local _15 = k(0.88, 1.25, s)
		local _16 = k(0.68, 1.4, f)
		local _17 = F.front
		local _18 = F.rear
		local _19 = F.damp
		_8.drag = _9
		_8.glide = _10
		_8.turn = _11
		_8.carve = _12
		_8.grip = _13
		_8.power = _14
		_8.stab = _15
		_8.float = _16
		_8.flexF = _17
		_8.flexR = _18
		_8.damp = _19
	end
	self.rider.k.grip = self.rider.k.grip * (1 + (if _T(perk.edge) then perk.edge else 0))
end
function Player.spawn(self, d, o, speed)
	if speed == nil then
		speed = 0
	end
	local w = self.world
	if _T(w.open) then
		do return self:place(w.home.x, w.home.z, w.home.yaw, speed) end
	end
	local c = self.world.course
	self:place((c:x(d) + o), (-d), c:yaw(d), speed)
end
function Player.place(self, x, z, yaw, speed)
	if speed == nil then
		speed = 0
	end
	self.rider.world = self.world
	self.rider:place(x, z, yaw, speed)
	self.acc = 0
	self:clear(speed, yaw)
	self:sync(1)
	self.off:copy(self:want())
	self:sync(1)
end
function Player.clear(self, speed, yaw)
	do
		local _20 = JS.Map.new()
		local _21 = speed
		self.air = false
		self.airT = 0
		self.crashed = false
		self.crashT = 0
		self.getup = 0
		self.safeT = 0
		self.landT = 9
		self.combo = 1
		self.comboT = 0
		self.chain = nil
		self.last = _arr({length = 0})
		self.flip = 0
		self.spin = 0
		self.flipV = 0
		self.spinV = 0
		self.segs = _arr({length = 0})
		self.f0 = 0
		self.sp0 = 0
		self.grabs = {}
		self.grabbing = nil
		self.peak = 0
		self.trickLive = false
		self.told = false
		self.pend = nil
		self.grind = 0
		self.slideR = nil
		self.u0 = 0
		self.u1 = 0
		self.seat = false
		self.still = false
		self.finished = false
		self.unsteady = 0
		self.from = nil
		self.near = _20
		self.side = 1
		self.steer = 0
		self.edge = 0
		self.slip = 0
		self.brakeK = 0
		self.push = 0
		self.speed = _21
		self.yaw = yaw
	end
	self.judge:reset()
end
function Player._get.kmh(self)
	do return (self.speed * 3.6) end
end
function Player.update(self, dt, inp)
	dt = math.min(dt, 0.06)
	local R = self.rider
	do
		local _22 = JS.num(self.assist)
		R.assist = (if _22 ~= 0 then _22 else 0)
	end
	R.sens = self.sens
	R.trick = self.trickSens
	R.cheer = (if (_T(self.finished) and (self.speed < 3)) then (if _T(self.cheer) then self.cheer else 0) else 0)
	self.safeT = self.safeT - dt
	self.landT = self.landT + dt
	self.getup = (if _T(R.rise) then GETUP else 0)
	self.unsteady = math.max(0, (self.unsteady - dt))
	do
		local _24 = (((((_T(self.chain) and (not _T(self.air))) and (not _T(self.crashed))) and (not _T(self.pend))) and (self.grind <= 0)) and (not _T(self.judge.on)))
		if _24 then
			self.comboT = self.comboT - dt
			_24 = (self.comboT <= 0)
		end
		if _24 then
			self:bank()
		end
	end
	local i = self:orders(inp)
	self.acc = self.acc + dt
	local n = 0
	while true do
		local _26 = (self.acc >= DT)
		if _26 then
			local _25 = n
			n = _25 + 1
			_26 = (_25 < 18)
		end
		if not _26 then break end
		self.acc = self.acc - DT
		R:step(i)
		if (not JS.isFinite((R.B.com.x + R.sp))) then
			self:spawn(clamp((-self.pos.z), 2, self.world.course.len), 0)
			break
		end
		self:after(DT, inp)
	end
	if (n > 18) then
		self.acc = 0
	end
	self:sync(dt)
	self:present(dt)
end
function Player.orders(self, inp)
	if _T(self.finished) then
		local f = (self.speed > 5)
		if (not _T(f)) then
			do return {ly = -1, hold = (self.speed < 2.5)} end
		end
		if (math.abs(self.rider.hock) < 0.1) then
			self.side = (if (self.g.o > 0) then -1 else 1)
		end
		do return {lx = self.side, ly = -1} end
	end
	if _T(self.rider.rise) then
		do return {hold = inp.hold} end
	end
	do return inp end
end
function Player.after(self, h, inp)
	local R = self.rider
	local B = R.B
	if _T(self.crashed) then
		self.crashT = self.crashT + h
		local sp = B.cv:length()
		local act
		do
			local _27 = (_hypot((if _T(inp.lx) then inp.lx else 0), (if _T(inp.ly) then inp.ly else 0)) > 0.5)
			act = (if _27 then _27 else inp.crouch)
		end
		if (((((self.crashT > 0.9) and (sp < 5)) and _T(act)) or ((self.crashT > 1.5) and (sp < 1.6))) or (self.crashT > 3.4)) then
			self:recover()
		end
		do return end
	end
	if _T(R.rise) then
		if (R.rise.t > 3.2) then
			self:recover(true)
		end
		do return end
	end
	self.bumpT = math.max(0, ((if _T(self.bumpT) then self.bumpT else 0) - h))
	if ((math.max(R.ski[0].load, R.ski[1].load) > 2600) and (_arr({[0] = 11, 12, length = 2})):some(function(k) return ((self.world:rampAt(B.p[k].x, B.p[k].z) + self.world:rampAt(B.p[k].x, (B.p[k].z - 0.8))) > 0.12) end)) then
		self.bumpT = 0.7
	end
	if _T(R.limp) then
		do return self:crash(self:reason()) end
	end
	if (R.event == "off") then
		self:takeoff()
	else
		if (R.event == "on") then
			self:touch()
		end
	end
	if _T(R.air) then
		self:fly(h)
	else
		self.airT = 0
	end
	if (not _T(self.finished)) then
		self.judge:step(h)
	end
	self.air = (if _T(R.air) then (self.airT > 0.09) else R.air)
	local p = self.pend
	if _T(p) then
		p.t = p.t + h
		p.err = math.max(p.err, math.abs(R.err), (math.abs(R.th) * 0.8))
		if (((p.err > 0.55) and (not _T(p.told))) and (p.air > 0.5)) then
			p.told = true
			self.unsteady = 0.8
			if self.cb.unsteady then
				self.cb:unsteady()
			end
		end
		if ((p.t > (if (p.err > 0.4) then 0.75 else 0.45)) or (_T(self.air) and (self.airT > 0.3))) then
			self:settle()
		end
	end
	local box
	do
		local _28 = R.ski[0].box
		box = (if _T(_28) then _28 else R.ski[1].box)
	end
	if (_T(box) and (not _T(R.air))) then
		local u = (if (R.g0.ramp == box) then R.g0.u else self.u1)
		if (self.grind <= 0) then
			self.u0 = u
			self.slideR = box
		end
		self.u1 = u
		self.grind = self.grind + h
		self.lostBox = 0
		if (self.grind > 0.25) then
			if self.cb.grind then
				self.cb:grind(self.grind)
			end
		end
	else
		do
			local _32 = (self.grind > 0)
			if _32 then
				local _31 = ((if _T(self.lostBox) then self.lostBox else 0) + h)
				self.lostBox = _31
				_32 = (_31 > 0.07)
			end
			if _32 then
				self:endGrind()
			end
		end
	end
	if (self.safeT <= 0) then
		local wall = math.max(R.ski[0].wall, R.ski[1].wall)
		local side = (math.max(R.ski[0].wallV, R.ski[1].wallV) / (lerp(4.5, 2.6, clamp(((R.sp - 5) / 11), 0, 1)) * R.k.stab))
		local r = R.g0.ramp
		local beside = ((not _T(r)) or (math.abs(R.g0.v) > (r.W / 2)))
		if (((wall > 0.8) and (R.sp > 7)) or (_T(beside) and (if (wall > 0.3) then (side > 1) else ((side > 1.3) and (R.gndT > 0.15))))) then
			do return self:crash("Uderzenie w skocznię!") end
		end
	end
	self:obstacles(B, R)
end
function Player.obstacles(self, B, R)
	local p = B.com
	local L = self.world:near(p.x, p.z)
	local o = R.impact:check(L)
	if (_T(o) and ((self.safeT <= 0) or (R.sp > 5))) then
		R.impact:crash()
		do return self:crash((if _T(o.msg) then o.msg else "Drzewo!"), true) end
	end
	if (_T(R.impact.on) and (R.impact.sev > 0.5)) then
		self.unsteady = 0.6
	end
	if ((R.sp > 14) and (not _T(R.impact.hit))) then
		local _33 = JS.list(L)
		for _34 = 0, _33.length - 1 do
			local o = _33[_34]
			if ((not _T(o.tree)) or ((p.y - 0.5) > o.top)) then
				continue
			end
			local q = _hypot((p.x - o.x), (p.z - o.z))
			if (q > (o.r + 1.76)) then
				continue
			end
			local t = self.near:get(o)
			if ((not _T(t)) or ((JS.now() - t) > 5000)) then
				self.near:set(o, JS.now())
				if self.cb.nearMiss then
					self.cb:nearMiss()
				end
			end
		end
	end
end
function Player.keep(self, h, B)
	local r = self.tube
	if (not _T(self:inPipe(r, B.com))) then
		do return end
	end
	local k = math.sign(self.pv)
	local q = math.abs(self.pv)
	if (q < 8) then
		do return end
	end
	local c = (math.cos(r.yaw) * k)
	local s = ((-math.sin(r.yaw)) * k)
	local v = B.cv
	local dy = ((B.com.y - 0.9) - ((self.world:height((r.x - (math.sin(r.yaw) * self.pu)), (r.z - (math.cos(r.yaw) * self.pu))) + r.H) - 0.6))
	local t = math.max(0.12, ((v.y + math.sqrt(math.max(0, ((v.y * v.y) + (19.6 * dy))))) / 9.8))
	local out = ((v.x * c) + (v.z * s))
	local a = (clamp(((((10.1 - q) / t) - out) * 7), -16, 16) * math.min(1, (self.assist * 1.2)))
	B.tag = "asysta"
	B:shove((c * a), (s * a))
end
function Player.takeoff(self)
	local R = self.rider
	if _T(self.pend) then
		self:settle()
	end
	self.from = self.judge:launch()
	self.yaw0 = math.atan2((-R.f.x), (-R.f.z))
	local tr = math.atan2((-R.t.x), (-R.t.z))
	local pre = wrapPi(((self.yaw0 - tr) - (if (R.dir < 0) then PI else 0)))
	do
		local _35 = (if (math.abs(pre) < 1) then pre else 0)
		local _36 = (R.popT < 0.5)
		local _37 = R.dir
		local _38 = R.B.com.x
		local _39 = R.B.com.z
		local _41
		if _T(self.assist) then
			local _40 = self.world.ramps
			_41 = (if _40 ~= nil then _40:find(function(r) return (if _T(r.pipe) then self:inPipe(r, R.B.com) else r.pipe) end) else nil)
		else
			_41 = nil
		end
		local _42 = _41
		self.flip = 0
		self.spin = 0
		self.head = _35
		self.twist = 0
		self.inv = false
		self.flipV = 0
		self.spinV = 0
		self.segs = _arr({length = 0})
		self.f0 = 0
		self.sp0 = 0
		self.grabs = {}
		self.grabbing = nil
		self.peak = 0
		self.told = false
		self.trickLive = false
		self.popped = _36
		self.dir0 = _37
		self.x0 = _38
		self.z0 = _39
		self.tube = _42
	end
	self.s0:copy(R.s)
end
function Player.inPipe(self, r, p)
	local X = (p.x - r.x)
	local Z = (p.z - r.z)
	local s = math.sin(r.yaw)
	local c = math.cos(r.yaw)
	self.pu = (((-X) * s) - (Z * c))
	self.pv = ((X * c) - (Z * s))
	do return (((self.pu > 10) and (self.pu < (r.L - 8))) and (math.abs(self.pv) < 15)) end
end
function Player.fly(self, h)
	local R = self.rider
	local A = R.air3
	local B = R.B
	self.airT = R.airT
	if ((self.airT > 0.09) and (not _T(self.told))) then
		self.told = true
		if (self.grind > 0) then
			self:endGrind()
		end
		if self.cb.jump then
			self.cb:jump(self.popped, self.speed)
		end
	end
	if _T(self.tube) then
		self:keep(h, B)
	end
	if (self.airT < 0.03) then
		do return end
	end
	self.flipV = A.w:dot(self.s0)
	self.spinV = A.w:dot(A.u)
	self.flip = self.flip + (self.flipV * h)
	self.twist = self.twist + (self.spinV * h)
	if (A.u.y < 0.2) then
		self.inv = true
	end
	local yaw = math.atan2((-A.f.x), (-A.f.z))
	self.head = self.head + wrapPi((yaw - self.yaw0))
	self.yaw0 = yaw
	self.spin = (if _T(self.inv) then self.twist else self.head)
	self:track()
	self.peak = math.max(self.peak, ((B.com.y - 0.85) - R.g0.h))
	self.grabbing = nil
	for e = 0, 1 do
		local H = B.hands[e]
		if _T(H) then
			self.grabbing = (if _T(H.kind) then H.kind else "own")
			if (H.kind == "own") then
				self.grabbing = (if _T(e) then "indy" else "safety")
			end
		end
	end
	if (not _T(self.grabbing)) then
		_a:subVectors(B.p[12], B.p[11])
		local wide = _a:length()
		_a:set(0, 0, -1):applyQuaternion(B.q[11])
		_b:set(0, 0, -1):applyQuaternion(B.q[12])
		local cr = _w:crossVectors(_a, _b):dot(A.u)
		if (wide > 0.78) then
			self.grabbing = "spread"
		else
			if (cr > 0.45) then
				self.grabbing = "cross"
			end
		end
	end
	if _T(self.grabbing) then
		do
			local _43 = self.grabs[self.grabbing]
			self.grabs[self.grabbing] = ((if _T(_43) then _43 else 0) + h)
		end
	end
	if (((((math.abs(self.spin) > 1) or (math.abs(self.flip) > 1.2)) or _T(self.segs.length)) or _T(self.grabbing)) or _T(self.trickLive)) then
		self.trickLive = true
		do
			local _45 = ((if _T(self.liveT) then self.liveT else 0) + h)
			self.liveT = _45
			if (_45 > 0.05) then
				self.liveT = 0
				if self.cb.trickLive then
					self.cb:trickLive(self:describe(true))
				end
			end
		end
	end
end
function Player.track(self)
	local _46 = JS.list(_arr({[0] = _arr({[0] = "flip", self.flipV, "f0", TAU, length = 4}), _arr({[0] = "spin", self.spinV, "sp0", PI, length = 4}), length = 2}))
	for _47 = 0, _46.length - 1 do
		local _48 = _46[_47]
		local a, v, s, step = _48[0], _48[1], _48[2], _48[3]
		local d = (self[a] - self[s])
		if ((((d * v) < 0) and (math.abs(v) > 1.4)) and (math.abs(d) > (step * 0.85))) then
			local n = _round((math.abs(d) / step))
			self.segs:push(_arr({[0] = a, math.sign(d), n, length = 3}))
			self[s] = self[s] + ((math.sign(d) * n) * step)
		end
	end
end
function Player.describe(self, live, half)
	local sum = {flip1 = 0, ["flip-1"] = 0, spin1 = 0, ["spin-1"] = 0}
	local _49 = JS.list(self.segs)
	for _50 = 0, _49.length - 1 do
		local _51 = _49[_50]
		local a, d, n = _51[0], _51[1], _51[2]
		do
			local _52 = (tostring(a) .. tostring(d))
			sum[_52] = sum[_52] + n
		end
	end
	local odd = self.segs:reduce(function(a, s) return (a + (if (s[0] == "spin") then s[2] else 0)) end, 0)
	local df = (self.flip - self.f0)
	local ds = (self.spin - self.sp0)
	local F = (math.abs(df) / TAU)
	local S = (math.abs(ds) / PI)
	local nf = (if _T(live) then math.floor((F + 0.12)) else _round(F))
	local ns = (if _T(live) then math.floor((S + 0.2)) else _round(S))
	if ((((not _T(live)) and (half ~= nil)) and (S > 0.45)) and (math.fmod((ns + odd), 2) ~= (if _T(half) then 1 else 0))) then
		ns = (if (S > ns) then (ns + 1) else (ns - 1))
	end
	if (((((not _T(live)) and (not _T(nf))) and (not _T(self.segs.length))) and _T(self.inv)) and (F > 0.38)) then
		nf = 1
	end
	do
		local _53 = ("flip" .. tostring((if (df < 0) then -1 else 1)))
		sum[_53] = sum[_53] + nf
	end
	do
		local _54 = ("spin" .. tostring((if (ds < 0) then -1 else 1)))
		sum[_54] = sum[_54] + math.max(0, ns)
	end
	local mul = _arr({[0] = "", "", "Double ", "Triple ", "Quad ", length = 5})
	local back = sum.flip1
	local front = sum["flip-1"]
	local flips = (back + front)
	local L = sum.spin1
	local Rt = sum["spin-1"]
	local deg = (math.max(L, Rt) * 180)
	local fl = _arr({length = 0})
	local sp = _arr({length = 0})
	local pts = 0
	if _T(back) then
		fl:push((tostring(mul[math.min(back, 4)]) .. "Backflip"))
		pts = pts + ((500 * back) + ((350 * (back - 1)) * back))
	end
	if _T(front) then
		fl:push((tostring(mul[math.min(front, 4)]) .. "Frontflip"))
		pts = pts + ((520 * front) + ((360 * (front - 1)) * front))
	end
	local _55 = JS.list(_arr({[0] = Rt, L, length = 2}))
	for _56 = 0, _55.length - 1 do
		local c = _55[_56]
		if _T(c) then
			sp:push(tostring((c * 180)))
			pts = pts + SPIN_PTS[math.min(c, (SPIN_PTS.length - 1))]
		end
	end
	if (_T(flips) and (deg >= 180)) then
		pts = pts + ((260 * flips) * math.min(2, (deg / 360)))
	end
	local grabs = JS.keys(self.grabs):filter(function(k)
			local _57 = GRABS[k]
			return (if _T(_57) then (self.grabs[k] > (if ((k == "spread") or (k == "cross")) then 0.25 else 0.14)) else _57)
		end)
	local gn = grabs:map(function(k) return GRABS[k].name end)
	local _58 = JS.list(grabs)
	for _59 = 0, _58.length - 1 do
		local k = _58[_59]
		pts = pts + (GRABS[k].pts + (math.min(1.6, self.grabs[k]) * 130))
	end
	local head = (if _T(fl.length) then JS.concat(_arr({[0] = (_arr({[0] = fl[0], sp[0], length = 2})):filter(_T):join(" "), length = 1}), fl:slice(1), sp:slice(1)) else (if _T(sp.length) then JS.concat(_arr({[0] = (_arr({[0] = sp[0], gn:shift(), length = 2})):filter(_T):join(" "), length = 1}), sp:slice(1)) else _arr({length = 0})))
	local names = JS.concat(head, gn)
	do return {title = names:join(" + "), names = names, pts = pts, deg = deg, flips = flips, back = back, front = front, grabs = grabs, n = ((fl.length + sp.length) + grabs.length)} end
end
function Player.touch(self)
	local R = self.rider
	local B = R.B
	local air = (if _T(R.lastAir) then R.lastAir else 0)
	local vn = math.max(0, (-R.vn))
	if ((not _T(self.told)) or (air < 0.18)) then
		self.trickLive = false
		do return end
	end
	self.landT = 0
	_a:set(R.g0.nx, R.g0.ny, R.g0.nz)
	local tilt = math.acos(clamp(R.air3.u:dot(_a), -1, 1))
	local off = math.abs(math.atan2(R.vs, math.abs(R.vf)))
	local T = self:describe(false, (R.dir ~= self.dir0))
	if self.cb.land then
		self.cb:land(vn, false)
	end
	self.pend = {T = T, t = 0, err = 0, air = air, tilt = tilt, off = (if (R.sp > 3) then off else 0), vn = vn, sw = (self.dir0 < 0), from = self.from, dist = _hypot((B.com.x - self.x0), (B.com.z - self.z0)), peak = self.peak, pop = self.popped, side = R.air3.u:dot(R.s), flip = self.flip}
	self.trickLive = false
	if (((tilt > 1) and (air > 0.35)) and (not _T(R.limp))) then
		R.lost = (if (math.abs(R.air3.u:dot(R.s)) > 0.6) then "side" else (if (R.air3.u:dot(R.f) > 0) then "front" else "back"))
		R:fall()
	end
end
function Player.settle(self)
	local p = self.pend
	local T = p.T
	local k = self.rider.k
	self.pend = nil
	local L = self.rider.landing.last
	local late
	do
		local _63
		if (_T(L) and (p.air > 0.35)) then
			local _60 = L.ski[0].t
			local _62 = (if _60 ~= nil then _60 else 0.5)
			local _61 = L.ski[1].t
			_63 = math.abs((_62 - (if _61 ~= nil then _61 else 0.5)))
		else
			_63 = 0
		end
		late = _63
	end
	local wob = math.max((smooth(0.1, 0.4, late) * 0.6), smooth(0.3, 0.8, p.tilt), smooth(0.35, 0.95, p.off), (smooth(10.5, 17, (p.vn / k.stab)) * 0.85), smooth(0.3, 0.8, p.err))
	local perfect = (wob < 0.08)
	if self.cb.air then
		self.cb:air(p.air, p.dist, p.peak)
	end
	local real = (T.n > 0)
	local pts = T.pts
	if (p.air > 0.9) then
		pts = pts + ((p.air - 0.6) * 90)
	end
	local f = p.from
	if (((not _T(real)) and (p.air <= 1.3)) and (not _T(f))) then
		do return end
	end
	if (_T(f) and (not _T(real))) then
		local nose = (f.side > 0)
		local _65 = (if _T(nose) then "Nollie" else "Ollie")
		local _66 = ((BUTTER_PTS.pop + (math.min(3, p.peak) * 140)) * (if _T(perfect) then 1.25 else 1))
		local _64 = {}
		JS.assign(_64, T)
		_64.key = ("pop" .. tostring(nose))
		_64.n = 1
		_64.perfect = perfect
		_64.sketchy = (wob > 0.5)
		_64.air = p.air
		_64.dist = p.dist
		_64.real = true
		_64.pop = (if _T(nose) then "nose" else "tail")
		do return self:award(_65, _66, _64) end
	end
	if (not _T(real)) then
		T.title = (if _T(p.pop) then "Czysty wyskok" else "Długi lot")
	end
	if _T(p.sw) then
		T.title = ("Switch " .. tostring(T.title))
		pts = pts * 1.15
	end
	if _T(f) then
		T.title = ((if (f.kind == "butter") then "Butter" else (if (f.kind == "press") then "Press" else "Manual")) .. " to " .. tostring(T.title))
		pts = pts + BUTTER_PTS.to
	end
	if _T(p.pop) then
		pts = pts + 60
	end
	do
		local _69 = T.title
		local _70 = (pts * (if _T(perfect) then 1.25 else (if (wob > 0.5) then 0.7 else 1)))
		local _67 = {}
		JS.assign(_67, T)
		_67.key = T.title
		_67.perfect = perfect
		_67.sketchy = (wob > 0.5)
		_67.air = p.air
		_67.dist = p.dist
		_67.real = real
		local _68 = (if f ~= nil then f.kind else nil)
		_67.from = (if _T(_68) then _68 else nil)
		self:award(_69, _70, _67)
	end
end
function Player.endGrind(self)
	local t = self.grind
	local r = self.slideR
	local part = ((self.u1 - self.u0) / r.L)
	self.grind = 0
	if (((t > 0.25) and (part > 0.2)) and (not _T(self.crashed))) then
		self:award(((if _T(r.label) then r.label else "Box") .. " Slide"), ((130 + (t * 320)) + (if (part > 0.7) then 120 else 0)), {key = ("slide" .. (if _T(r.label) then r.label else "")), n = 1, slide = part, real = true, deg = 0, flips = 0, back = 0, front = 0, grabs = _arr({length = 0})})
	end
end
function Player.award(self, title, pts, x)
	local rep = self.last:filter(function(k) return (k == x.key) end).length
	self.last:push(x.key)
	if (self.last.length > 8) then
		self.last:shift()
	end
	do
		local _73 = pts
		local _71 = self.perk
		local _72 = (if _71 ~= nil then _71.trick else nil)
		pts = (_round((((_73 * (1 + (if _T(_72) then _72 else 0))) * (0.6 ^ rep)) / 10)) * 10)
	end
	local C
	do
		if not _T(self.chain) then
			self.chain = {pot = 0, n = 0, list = _arr({length = 0})}
		end
		C = self.chain
	end
	C.pot = C.pot + pts
	C.list:push(title)
	if ((not _T(rep)) and _T(x.real)) then
		C.n = C.n + x.n
	end
	self.combo = comboMult(C.n)
	self.comboT = CHAIN_T
	do
		local _75
		if self.cb.trick then
			local _74 = {}
			JS.assign(_74, x)
			_74.title = title
			_74.pts = pts
			_74["repeat"] = (rep > 0)
			_74.mult = self.combo
			_74.chain = C
			_75 = self.cb:trick(_74)
		else
			_75 = nil
		end
	end
end
function Player.bank(self)
	if (_T(self.pend) and (not _T(self.crashed))) then
		self:settle()
	end
	local C = self.chain
	self.chain = nil
	self.comboT = 0
	if (not _T(C)) then
		do return end
	end
	local mult = self.combo
	self.combo = 1
	self.last = _arr({length = 0})
	if self.cb.bank then
		self.cb:bank({total = (_round(((C.pot * mult) / 10)) * 10), pot = C.pot, mult = mult, n = C.n, list = C.list})
	end
end
function Player.reason(self)
	local p = self.pend
	local R = self.rider
	if (_T(R.air) or (_T(p) and (p.t < 1.2))) then
		local flip = (if _T(p) then p.flip else self.flip)
		local tilt = (if _T(p) then p.tilt else math.acos(clamp(R.air3.u.y, -1, 1)))
		if ((tilt > 0.5) and (math.abs(flip) > 0.7)) then
			local n = math.max(1, _round((math.abs(flip) / TAU)))
			do return (if (math.abs(flip) < (n * TAU)) then "Za mało obrotu!" else "Za dużo obrotu!") end
		end
		if (_T(p) and (p.off > 0.6)) then
			do return "Narty w poprzek!" end
		end
		if (tilt > 0.5) then
			do return "Lądowanie na boku!" end
		end
		if (_T(p) and (p.vn > 9.5)) then
			do return "Za twarde lądowanie!" end
		end
	end
	local _76 = (if ((((self.bumpT > 0) and (not _T(self.pend))) and (R.lost ~= "front")) and (R.lost ~= "back")) then "Uderzenie w skocznię!" else LOST[R.lost])
	do return (if _T(_76) then _76 else LOST.side) end
end
function Player.crash(self, why, hit)
	if hit == nil then
		hit = false
	end
	if _T(self.crashed) then
		do return end
	end
	self.judge:reset()
	local R = self.rider
	local sp = R.B.cv:length()
	local air
	do
		local _77 = self.pend
		local _78 = (if _77 ~= nil then _77.air else nil)
		air = (if _T(_78) then _78 else (if _T(self.air) then self.airT else 0))
	end
	if (not _T(R.limp)) then
		R.lost = "hit"
		R:fall(hit)
	end
	if _T(air) then
		if self.cb.air then
			self.cb:air(air, 0, 0)
		end
	end
	local C = self.chain
	local lost = (if _T(C) then (_round(((C.pot * self.combo) / 10)) * 10) else 0)
	self.crashed = true
	self.crashT = 0
	self.air = false
	self.airT = 0
	self.grind = 0
	self.pend = nil
	self.unsteady = 0
	self.trickLive = false
	self.chain = nil
	self.combo = 1
	self.comboT = 0
	self.last = _arr({length = 0})
	self.flipV = 0
	self.spinV = 0
	if self.cb.crash then
		self.cb:crash(why, sp, lost)
	end
end
function Player.recover(self, force)
	if force == nil then
		force = false
	end
	if _T(self.world.open) then
		do return self:recoverOpen(force) end
	end
	local B = self.rider.B
	local c = self.world.course:closest(B.com.x, (-B.com.z))
	local d = clamp((-B.com.z), 4, (self.world.course.len + 100))
	local w = c:half(d)
	local was = (if _T(self.crashed) then self.crashed else (not (not _T(self.rider.rise))))
	local x = B.com.x
	local z = B.com.z
	local yaw = self:clearWay(x, z, c:yaw(d))
	local sp = clamp((((-B.cv.x) * math.sin(yaw)) - (B.cv.z * math.cos(yaw))), 0, 4)
	local keep = {near = self.near, cheer = self.cheer}
	if (_T(was) and (not _T(force))) then
		self:clear(sp, yaw)
		JS.assign(self, keep)
		self.safeT = 3
		self.getup = GETUP
		self.rider:getUp(yaw)
		do return (if self.cb.recover then self.cb:recover(false) else nil) end
	end
	local gx = (if (self.world:near(x, z):some(function(q) return (_hypot((q.x - x), (q.z - z)) < (q.r + 1.2)) end) or (math.abs((x - c:x(d))) > w)) then (c:x(d) + clamp((x - c:x(d)), ((-w) * 0.75), (w * 0.75))) else x)
	self:place(gx, z, yaw, 0)
	JS.assign(self, keep)
	self.safeT = 1.8
	if self.cb.recover then
		self.cb:recover(true)
	end
end
function Player.recoverOpen(self, force)
	local W = self.world
	local B = self.rider.B
	local was = (if _T(self.crashed) then self.crashed else (not (not _T(self.rider.rise))))
	local x = B.com.x
	local z = B.com.z
	local sp0 = _hypot(B.cv.x, B.cv.z)
	local yaw = self:clearWay(x, z, (if (sp0 > 2) then math.atan2((-B.cv.x), (-B.cv.z)) else W.relief:down(x, z)))
	local sp = clamp((((-B.cv.x) * math.sin(yaw)) - (B.cv.z * math.cos(yaw))), 0, 4)
	local keep = {near = self.near, cheer = self.cheer}
	if (_T(was) and (not _T(force))) then
		self:clear(sp, yaw)
		JS.assign(self, keep)
		self.safeT = 3
		self.getup = GETUP
		self.rider:getUp(yaw)
		do return (if self.cb.recover then self.cb:recover(false) else nil) end
	end
	local _79 = W:free(x, z)
	local a, b = _79[0], _79[1]
	self:place(a, b, self:clearWay(a, b, W.relief:down(a, b)), 0)
	JS.assign(self, keep)
	self.safeT = 1.8
	if self.cb.recover then
		self.cb:recover(true)
	end
end
function Player.clearWay(self, x, z, yaw)
	local L = self.world:near(x, z):filter(function(q) return (_hypot((q.x - x), (q.z - z)) < (q.r + 5)) end)
	if (not _T(L.length)) then
		do return yaw end
	end
	local _80 = JS.list(_K1)
	for _81 = 0, _80.length - 1 do
		local a = _80[_81]
		local fx = (-math.sin((yaw + a)))
		local fz = (-math.cos((yaw + a)))
		if (not L:some(function(q)
			local u = (((q.x - x) * fx) + ((q.z - z) * fz))
			do return ((u > -0.8) and (math.abs((((q.x - x) * fz) - ((q.z - z) * fx))) < (q.r + 0.75))) end
		end)) then
			do return (yaw + a) end
		end
	end
	do return yaw end
end
function Player.shove(self, k, dx, dz)
	local _82 = JS.list(self.rider.B.b)
	for _83 = 0, _82.length - 1 do
		local b = _82[_83]
		local v = b:linvel()
		b:setLinvel({x = ((v.x * k) + dx), y = (v.y * k), z = ((v.z * k) + dz)}, true)
	end
	self.rider.B:read()
end
function Player.park(self, kind)
	do
		local _84 = (kind == "seat")
		local _85 = (kind == "still")
		self.seat = _84
		self.still = _85
		self.air = false
		self.crashed = false
		self.getup = 0
		self.pend = nil
		self.grind = 0
		self.speed = 0
		self.edge = 0
		self.steer = 0
		self.brakeK = 0
		self.push = 0
		self.slip = 0
	end
	self.vel:set(0, 0, 0)
end
function Player.want(self)
	local R = self.rider
	local B = R.B
	if _T(self.crashed) then
		do return _a:set(0, -0.35, 0) end
	end
	if _T(R.air) then
		do return _a:set(0, -0.86, 0) end
	end
	do return _a:copy(B.p[11]):add(B.p[12]):multiplyScalar(0.5):addScaledVector(R.n, -0.045):sub(B.com) end
end
function Player.sync(self, dt)
	local R = self.rider
	local B = R.B
	self.off:lerp(self:want(), (1 - math.exp(((-(if (_T(self.crashed) or _T(R.rise)) then 7 else (if _T(R.air) then 6 else 24))) * dt))))
	self.pos:copy(B.com):addScaledVector(B.cv, (self.acc - DT)):add(self.off)
	self.vel:copy(B.cv)
	self.speed = B.cv:length()
	if ((not _T(R.air)) and (not _T(self.crashed))) then
		self.yaw = math.atan2((-R.f.x), (-R.f.z))
	end
	self.world:ground(self.pos.x, self.pos.z, self.g)
	local on = ((not _T(R.air)) and (not _T(self.crashed)))
	self.up:lerp((if _T(on) then R.n else UP), (1 - math.exp((-8 * dt)))):normalize()
	self.edge = (if _T(on) then clamp(R.phi, -1, 1) else 0)
	self.slip = (if (_T(on) and (self.speed > 1)) then clamp(math.atan2(R.vs, math.abs(R.vf)), -1.5, 1.5) else 0)
	self.brakeK = (if _T(on) then math.max(R.plow, R.hock) else 0)
	self.push = (if _T(on) then R.push else 0)
	self.steer = (-R.lx)
end
function Player.present(self, dt)
	local sk = self.skier
	if (_T(self.seat) or _T(self.still)) then
		_a:set((-math.sin(self.yaw)), 0, (-math.cos(self.yaw)))
		_a:addScaledVector(self.up, (-_a:dot(self.up))):normalize()
		_w:crossVectors(_a, self.up):normalize()
		self.rootQ:setFromRotationMatrix(_m:makeBasis(_w, self.up, _a:negate()))
		sk.root.position:copy(self.pos)
		sk.root.quaternion:copy(self.rootQ)
		sk.pivot.quaternion:identity()
		sk.pivot.position:set(0, 0.92, 0)
		if sk.flex then
			sk:flex()
		end
		do return sk:pose(dt, {sit = (if _T(self.seat) then 1 else 0)}, 0) end
	end
	local R = self.rider
	local B = R.B
	local k = clamp((self.acc / DT), 0, 1)
	local P = self.P
	local Q = self.Q
	for i = 0, NP - 1 do
		P[i]:lerpVectors(B.pp[i], B.p[i], k)
		Q[i]:slerpQuaternions(B.pq[i], B.q[i], k)
	end
	local _86 = R.ski
	local L, D = _86[0], _86[1]
	local F = sk.view
	if _T(F) then
		do
			local _87
			if (_T(self.crashed) or _T(R.rise)) then
				if not _T(self.floor) then
					self.floor = {p = THREE.Vector3.new(), n = THREE.Vector3.new()}
				end
				_87 = self.floor
			else
				_87 = nil
			end
			F.floor = _87
		end
		if _T(F.floor) then
			local g
			do
				local _88 = self.world
				local _89 = P[0].x
				local _90 = P[0].z
				if not _T(self.gF) then
					self.gF = {}
				end
				g = _88:ground(_89, _90, self.gF)
			end
			F.floor.p:set(P[0].x, g.h, P[0].z)
			F.floor.n:set(g.nx, g.ny, g.nz)
		end
	end
	sk:phys(dt, P, Q, {at = self.pos, s = R.s, n = R.n, f = R.f, air = R.air, limp = (if _T(self.crashed) then self.crashed else (not (not _T(R.rise)))), crouch = (R.crouch * (1 - R.ext)), push = R.push, hold = _arr({[0] = (not (not _T(B.hands[0]))), (not (not _T(B.hands[1]))), length = 2}), ph = math.sin(R.pushP), bend = _arr({[0] = L.front, L.rear, D.front, D.rear, length = 4}), flex = _arr({[0] = L:curve(), D:curve(), length = 2}), twist = _arr({[0] = L.twist[0], L.twist[6], D.twist[0], D.twist[6], length = 4})})
end
UP = THREE.Vector3.new(0, 1, 0)
local _q = Qn()
return {comboMult = comboMult, Player = Player}
