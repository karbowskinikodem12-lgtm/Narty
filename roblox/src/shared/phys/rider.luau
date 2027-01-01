--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/rider.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local THREE = require(script.Parent.THREE)
local _m2 = require(script.Parent["util"])
local _m3 = require(script.Parent["body"])
local RiderPhysics, P, NP = _m3.RiderPhysics, _m3.P, _m3.NP
local _m4 = require(script.Parent["contact"])
local bodyContact, netContact = _m4.bodyContact, _m4.netContact
local _m5 = require(script.Parent["ski"])
local SkiPhysics = _m5.SkiPhysics
local _m6 = require(script.Parent["math"])
local V, Q, frame = _m6.V, _m6.Q, _m6.frame
local _m7 = require(script.Parent["pose"])
local stance = _m7.stance
local _m8 = require(script.Parent["tune"])
local TUNE = _m8.TUNE
local _m9 = require(script.Parent["controller"])
local RiderController = _m9.RiderController
local _m10 = require(script.Parent["balance"])
local RiderBalance = _m10.RiderBalance
local _m11 = require(script.Parent["lower"])
local LowerBodyPhysics = _m11.LowerBodyPhysics
local _m12 = require(script.Parent["upper"])
local UpperBodyPhysics = _m12.UpperBodyPhysics
local _m13 = require(script.Parent["edge"])
local SkiEdgeController = _m13.SkiEdgeController
local _m14 = require(script.Parent["legs"])
local LegPhysics = _m14.LegPhysics
local _m15 = require(script.Parent["joints"])
local JointController = _m15.JointController
local _m16 = require(script.Parent["air"])
local AirPhysics = _m16.AirPhysics
local _m17 = require(script.Parent["landing"])
local LandingController = _m17.LandingController
local _m18 = require(script.Parent["impact"])
local ImpactPhysics = _m18.ImpactPhysics
local _m19 = require(script.Parent["assist"])
local AssistanceController = _m19.AssistanceController
local _m20 = require(script.Parent["fall"])
local FallController = _m20.FallController
local _m21 = require(script.Parent["press"])
local PressController = _m21.PressController
local _v = V()
local _w = V()
local _fq = Q()
local Rider
Rider = {}
Rider.__index = Rider
function Rider.ctor(self, world)
	self.world = world
	self.B = RiderPhysics.new()
	self.ski = _arr({[0] = SkiPhysics.new(P.skiL), SkiPhysics.new(P.skiR), length = 2})
	self.k = {grip = 1, turn = 1, carve = 1, glide = 0.036, drag = 1, power = 1, stab = 1, float = 1, flexF = 1, flexR = 1, damp = 1}
	self.assist = 1
	self.sens = 1
	self.trick = 1
	self.hit = {trunk = 0, limb = 0}
	self.tp = JS.from({length = NP}, V)
	self.tq = JS.from({length = NP}, Q)
	self.tcom = V()
	self.n = V()
	self.f = V()
	self.s = V()
	self.t = V()
	self.sup = V()
	self.Fs = V()
	self.g = {}
	self.g0 = {}
	self.air3 = {u = V(), f = V(), s = V(), w = V(), want = V(), q = Q(), I = 12, left = 0, goal = V(), set = false}
	self.cmd = {}
	self.aim = {}
	self.stick = RiderController.new(self)
	self.balance = RiderBalance.new(self)
	self.lower = LowerBodyPhysics.new(self)
	self.upper = UpperBodyPhysics.new(self)
	self.edges = SkiEdgeController.new(self)
	self.legs = LegPhysics.new(self)
	self.joints = JointController.new(self)
	self.flight = AirPhysics.new(self)
	self.landing = LandingController.new(self)
	self.aid = AssistanceController.new(self)
	self.down = FallController.new(self)
	self.impact = ImpactPhysics.new(self)
	self.weight = PressController.new(self)
	self:reset()
end
function Rider.new(...) local o = setmetatable({}, Rider) Rider.ctor(o, ...) return o end
function Rider.reset(self)
	do
		local _22 = _arr({[0] = 0, 0, length = 2})
		local _23 = {p = 0, y = 0}
		local _24 = _arr({[0] = 0, 0, length = 2})
		local _25 = _arr({[0] = 0, 0, length = 2})
		local _26 = _arr({[0] = 0, 0, length = 2})
		local _27 = _arr({[0] = 430, 430, length = 2})
		local _28 = _arr({[0] = 0, 0, length = 2})
		local _29 = _arr({[0] = 0, 0, length = 2})
		self.lx = 0
		self.lxV = 0
		self.ly = 0
		self.rx = 0
		self.ry = 0
		self.crouch = 0
		self.reach = _22
		self.snap = 0
		self.holdP = 0
		self.holdY = 0
		self.did = _23
		self.sp = 0
		self.vf = 0
		self.vs = 0
		self.dir = 1
		self.load = 0
		self.phi = 0
		self.phiV = 0
		self.th = 0
		self.thV = 0
		self.psiV = 0
		self.aM = 0
		self.hh = 0.85
		self.hipS = 0.8
		self.hc = 0.8
		self.vn = 0
		self.kmin = 1
		self.cent = 0
		self.touch = false
		self.air = false
		self.airT = 0
		self.gndT = 0
		self.noT = 0
		self.event = nil
		self.phiR = 0
		self.phiRV = 0
		self.err = 0
		self.aLat = 0
		self.edgeC = 0
		self.edS = 0
		self.want = _24
		self.psiC = 0
		self.btS = 0
		self.steerY = 0
		self.stP = 0
		self.ahead = 0
		self.over = 0
		self.low = 0
		self.cross = 0
		self.slide = 0
		self.plow = 0
		self.plI = 0
		self.plU = 0
		self.open = 0
		self.split = 0
		self.hock = 0
		self.hockS = 1
		self.hockF = false
		self.hkOn = false
		self.dirH = 1
		self.preH = 0
		self.yc = _25
		self.cop = 0
		self.cops = _26
		self.copT = 0
		self.thr = 0
		self.wind = 0
		self.H = 0.64
		self.offZ = 0
		self.Y = 0.8
		self.Yv = 0
		self.share = 0.5
		self.shr = 0
		self.legF = _27
		self.yLeg = 0.8
		self.hipT = 0.8
		self.reachY = 0.9
		self.ext = 0
		self.popT = 9
		self.popK = 0
		self.one = 0
		self.sep = 0
		self.tw = 0
		self.toss = 0
		self.deep = 0
		self.lv = 0
		self.lead = 0
		self.footW = _28
		self.pitC = nil
		self.pelC = nil
		self.look = nil
		self.aero = 0
		self.push = 0
		self.pushP = 0
		self.plant = _29
		self.bob = 0
		self.wob = 0
		self.bal = 0
		self.pr = 0
		self.prV = 0
		self.prT = 0
		self.but = 0
		self.butW = 0
		self.latch = false
		self.actT = 0
		self.shift = 0
		self.legA = 0
		self.spread = 0
		self.crossA = 0
		self.tuckA = 0
		self.rollC = 0
		self.footZ = 0
		self.ppC = 0.05
		self.gk = nil
		self.limp = false
		self.lost = nil
		self.lostT = 0
		self.rise = nil
		self.tum = nil
	end
	self.n:set(0, 1, 0)
	self.f:set(0, 0, -1)
	self.Fs:set(0, 1, 0)
	local _30 = JS.list(self.ski)
	for _31 = 0, _30.length - 1 do
		local s = _30[_31]
		s:reset()
	end
	self.balance:reset()
	self.legs:reset()
	self.landing:reset()
	self.impact:reset()
	self.weight:reset()
	self.joints.look = nil
	self.B:setTone(1)
end
function Rider.place(self, x, z, yaw, speed)
	if speed == nil then
		speed = 0
	end
	self:reset()
	local W = self.world
	local g = W:ground(x, z, self.g)
	W:ground(x, z, self.g0)
	self.n:set(g.nx, g.ny, g.nz)
	self.f:set((-math.sin(yaw)), 0, (-math.cos(yaw))):addScaledVector(self.n, ((math.sin(yaw) * self.n.x) + (math.cos(yaw) * self.n.z))):normalize()
	self.s:crossVectors(self.f, self.n)
	for i = 0, 59 do
		stance(self, {hx = 0, leg = self.H, edge = _arr({[0] = 0, 0, length = 2}), yaw = _arr({[0] = 0, 0, length = 2}), w = 0.175, chest = _arr({[0] = 0.75, 0, 0, length = 3}), pel = _arr({[0] = 0.25, 0, 0, length = 3})})
	end
	local fq = frame(_fq, self.s, self.n, self.f)
	local o = _w:set(x, g.h, z):addScaledVector(self.n, 0.045):clone()
	self.B:teleport(self.tp:map(function(p) return p:clone():applyQuaternion(fq):add(o) end), self.tq:map(function(q) return fq:clone():multiply(q) end), _v:copy(self.f):multiplyScalar(speed))
	self.joints:drive()
	self.sp = speed
	self.t:copy(self.f)
end
function Rider.step(self, inp)
	local B = self.B
	B.tag = "mięśnie"
	local _32 = self.ski
	local A, D = _32[0], _32[1]
	local W = self.world
	self.balance:sense(self.landing:contact())
	self.balance:curve()
	self.stick:read(inp)
	if _T(self.rise) then
		self.down:rising()
	else
		if _T(self.tum) then
			self.down:tumble()
		else
			if (not _T(self.limp)) then
				if _T(self.air) then
					self.flight:pose()
					self.aid:air(self.land)
				else
					self:ground(inp)
				end
				self.joints:drive()
			end
		end
	end
	B.tag = "mięśnie"
	self.legs:pair()
	self.flight:grips()
	B.tag = "śnieg"
	self.k.heap = (if _T(self.air) then 0 else ((0.36 * self.plow) * smooth(6, 15, self.sp)))
	self.load = (A:apply(B, W, self.k, self.sp) + D:apply(B, W, self.k, self.sp))
	B.tag = "upadek"
	bodyContact(B, W, self.hit)
	do
		local _33 = netContact
		local _34 = self.hit
		if not _T(self.net) then
			self.net = THREE.Vector4.new()
		end
		local _35 = _33(B, W, _34, self.net)
		self.netIn = (if _T(_35) then _35 else 0)
	end
	B.tag = "powietrze"
	self:drag()
	B.tag = "zderzenie"
	self.impact:absorb()
	B:obstacles(W:near(B.p[0].x, B.p[0].z))
	B:step()
end
function Rider.ground(self, inp)
	local c = self.cmd
	local o = self.aim
	self.lower:begin(c, inp)
	self.weight:intent(c)
	self.lower:brake(c)
	self.lower:lean(c)
	self.edges:solve(c)
	self.lower:steer(c)
	self.legs:height(c)
	self.lower:feet(c, o)
	self.upper:ground(c, o)
	o.dip = self.legs:dip()
	stance(self, o)
	o.dip = 0
	self.legs:anchor(c)
	self.legs:push(c)
	self.thr = self.upper:takeoff(clamp((self.load / 348), 0, 1))
	self.weight:swing(c)
	self.balance:press(c, self.thr)
	self.aid:ground(c)
end
function Rider.drag(self)
	local v = self.B.cv
	local s = v:length()
	if (s < 0.5) then
		do return end
	end
	local tall = clamp(((self.H - 0.4) / 0.25), 0, 1)
	local cda = (if _T(self.limp) then 0.5 else ((lerp(0.2, 0.52, (if _T(self.air) then 0.6 else tall)) * (if _T(self.air) then 1 else (1 - (0.36 * smooth(13, 27, s))))) * self.k.drag))
	_v:copy(v):multiplyScalar(((((-0.5 * 1.1) * cda) * s) * 0.5))
	self.B:force(1, _v)
	self.B:force(0, _v)
end
function Rider.getUp(self, yaw)
	self.down:getUp(yaw)
end
function Rider.fall(self, hit)
	if hit == nil then
		hit = false
	end
	self.down:start(hit)
end
return {Rider = Rider}
