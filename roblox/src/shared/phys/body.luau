--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/body.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local _K1 = _arr({[0] = "configureMotorModel", "configureMotor", "setMotorMaxForce", length = 3})
local _a, _b, _c, _q, _q2, _dn, _seen
local THREE = require(script.Parent.THREE)
local RAPIER = require(script.Parent.Solver).default
local _m3 = require(script.Parent["util"])
local HZ = 240
local DT = (1 / HZ)
local G = 9.81
local DIM = {thigh = 0.4243, shin = 0.3925, arm = 0.3175, fore = 0.2485, ankle = _arr({[0] = 0, 0.135, 0.03, length = 3}), hip = _arr({[0] = 0.096, -0.036, 0, length = 3}), shoulder = _arr({[0] = 0.179, 0.182, 0.021, length = 3}), lumP = _arr({[0] = 0, 0.125, 0, length = 3}), lumS = _arr({[0] = 0, 0, 0, length = 3}), thoS = _arr({[0] = 0, 0.09, 0, length = 3}), thoC = _arr({[0] = 0, -0.066, -0.01, length = 3}), neckC = _arr({[0] = 0, 0.289, 0.001, length = 3}), neckH = _arr({[0] = 0, -0.054, 0.021, length = 3})}
local P = {pelvis = 0, chest = 1, head = 2, armL = 3, armR = 4, foreL = 5, foreR = 6, thighL = 7, thighR = 8, shinL = 9, shinR = 10, skiL = 11, skiR = 12, spine = 13, footL = 14, footR = 15}
local NP = 16
local MASS = _arr({[0] = _arr({[0] = 12, _arr({[0] = 0, 0.03, 0, length = 3}), _arr({[0] = 0.09, 0.12, 0.12, length = 3}), length = 3}), _arr({[0] = 18, _arr({[0] = 0, 0.13, 0, length = 3}), _arr({[0] = 0.22, 0.24, 0.32, length = 3}), length = 3}), _arr({[0] = 5.5, _arr({[0] = 0, 0.03, 0, length = 3}), _arr({[0] = 0.032, 0.03, 0.032, length = 3}), length = 3}), _arr({[0] = 2.3, _arr({[0] = 0, -0.14, 0, length = 3}), _arr({[0] = 0.024, 0.008, 0.024, length = 3}), length = 3}), _arr({[0] = 2.3, _arr({[0] = 0, -0.14, 0, length = 3}), _arr({[0] = 0.024, 0.008, 0.024, length = 3}), length = 3}), _arr({[0] = 2.2, _arr({[0] = 0, -0.17, 0, length = 3}), _arr({[0] = 0.034, 0.016, 0.034, length = 3}), length = 3}), _arr({[0] = 2.2, _arr({[0] = 0, -0.17, 0, length = 3}), _arr({[0] = 0.034, 0.016, 0.034, length = 3}), length = 3}), _arr({[0] = 8.8, _arr({[0] = 0, -0.19, 0, length = 3}), _arr({[0] = 0.14, 0.035, 0.14, length = 3}), length = 3}), _arr({[0] = 8.8, _arr({[0] = 0, -0.19, 0, length = 3}), _arr({[0] = 0.14, 0.035, 0.14, length = 3}), length = 3}), _arr({[0] = 3.6, _arr({[0] = 0, -0.17, 0, length = 3}), _arr({[0] = 0.052, 0.014, 0.052, length = 3}), length = 3}), _arr({[0] = 3.6, _arr({[0] = 0, -0.17, 0, length = 3}), _arr({[0] = 0.052, 0.014, 0.052, length = 3}), length = 3}), _arr({[0] = 2.4, _arr({[0] = 0, 0.02, -0.04, length = 3}), _arr({[0] = 0.5, 0.51, 0.014, length = 3}), length = 3}), _arr({[0] = 2.4, _arr({[0] = 0, 0.02, -0.04, length = 3}), _arr({[0] = 0.5, 0.51, 0.014, length = 3}), length = 3}), _arr({[0] = 9, _arr({[0] = 0, 0.045, 0, length = 3}), _arr({[0] = 0.06, 0.08, 0.08, length = 3}), length = 3}), _arr({[0] = 2.8, _arr({[0] = 0, 0.09, 0.03, length = 3}), _arr({[0] = 0.024, 0.024, 0.014, length = 3}), length = 3}), _arr({[0] = 2.8, _arr({[0] = 0, 0.09, 0.03, length = 3}), _arr({[0] = 0.024, 0.024, 0.014, length = 3}), length = 3}), length = 16})
local _sh = THREE.Vector3.new()
local TOTAL = MASS:reduce(function(a, m) return (a + m[0]) end, 0)
local OBS = 2
local SKI = _arr({[0] = 4, 8, length = 2})
local LEG = _arr({[0] = 16, 32, length = 2})
local TRUNK = 64
local THIGH = _arr({[0] = 128, 256, length = 2})
local ARM = _arr({[0] = 512, 1024, length = 2})
local CORE = 2048
local PELV = 4096
local ARMS = JS.bor(512, 1024)
local LEGS = JS.bor(16, 32)
local function grp(own, hit) return JS.rshift(JS.bor(JS.lshift(own, 16), hit), 0) end
local T_ = grp(JS.bor(1, TRUNK), JS.bor(JS.bor(OBS, SKI[0]), SKI[1]))
local function G_(e, th) return grp(JS.bor(JS.bor(1, LEG[e]), (if _T(th) then THIGH[e] else 0)), JS.bor(JS.bor(JS.bor(JS.bor(JS.bor(OBS, SKI[(1 - e)]), LEG[(1 - e)]), (if _T(th) then SKI[e] else 0)), CORE), ARMS)) end
local function A_(e, up) return grp(JS.bor(ARM[e], (if _T(up) then 0 else 1)), JS.bor(JS.bor(JS.bor((if _T(up) then 0 else JS.bor(OBS, ARM[(1 - e)])), CORE), PELV), LEGS)) end
local C_ = grp(CORE, JS.bor(LEGS, ARMS))
local P_ = grp(PELV, ARMS)
local function S_(e) return grp(SKI[e], JS.bor(JS.bor(JS.bor(SKI[(1 - e)], LEG[(1 - e)]), THIGH[e]), TRUNK)) end
local HULL = _arr({[0] = _arr({[0] = 0, 0.06, 0.15, _arr({[0] = 0, 0, 0, length = 3}), T_, length = 5}), _arr({[0] = 1, 0.12, 0.17, _arr({[0] = 0, 0.05, 0, length = 3}), T_, length = 5}), _arr({[0] = 2, 0.02, 0.14, _arr({[0] = 0, 0.04, 0, length = 3}), T_, length = 5}), _arr({[0] = 7, 0.15, 0.075, _arr({[0] = 0, -0.21, 0, length = 3}), G_(0, 1), length = 5}), _arr({[0] = 8, 0.15, 0.075, _arr({[0] = 0, -0.21, 0, length = 3}), G_(1, 1), length = 5}), _arr({[0] = 9, 0.12, 0.06, _arr({[0] = 0, -0.18, 0, length = 3}), G_(0), length = 5}), _arr({[0] = 10, 0.12, 0.06, _arr({[0] = 0, -0.18, 0, length = 3}), G_(1), length = 5}), _arr({[0] = 5, 0.09, 0.045, _arr({[0] = 0, -0.14, 0, length = 3}), A_(0), length = 5}), _arr({[0] = 6, 0.09, 0.045, _arr({[0] = 0, -0.14, 0, length = 3}), A_(1), length = 5}), _arr({[0] = 3, 0.08, 0.042, _arr({[0] = 0, -0.21, 0, length = 3}), A_(0, 1), length = 5}), _arr({[0] = 4, 0.08, 0.042, _arr({[0] = 0, -0.21, 0, length = 3}), A_(1, 1), length = 5}), _arr({[0] = 1, 0.08, 0.125, _arr({[0] = 0, 0.035, 0, length = 3}), C_, length = 5}), _arr({[0] = 2, 0.03, 0.105, _arr({[0] = 0, 0.055, 0, length = 3}), C_, length = 5}), _arr({[0] = 0, 0.04, 0.13, _arr({[0] = 0, 0.01, 0, length = 3}), P_, length = 5}), length = 14})
local SKIBOX = {half = _arr({[0] = 0.041, 0.011, 0.76, length = 3}), at = _arr({[0] = 0, 0.011, -0.12, length = 3}), bootH = 0.06, bootR = 0.052, boot = _arr({[0] = 0, 0.13, 0.03, length = 3})}
local MUSCLE = {lumbar = _arr({[0] = 2600, 130, 520, length = 3}), thorax = _arr({[0] = 2600, 110, 420, length = 3}), neck = _arr({[0] = 240, 17, 120, length = 3}), shoulder = _arr({[0] = 110, 9, 100, length = 3}), elbow = _arr({[0] = 80, 5, 70, length = 3}), hip = _arr({[0] = 1700, 170, 800, length = 3}), knee = _arr({[0] = 2100, 200, 2400, length = 3}), ankle = _arr({[0] = 1300, 40, 520, length = 3})}
local LIMIT = {ankle = _arr({[0] = _arr({[0] = -14, 44, length = 2}), _arr({[0] = -16, 16, length = 2}), _arr({[0] = -28, 28, length = 2}), length = 3}), hip = _arr({[0] = _arr({[0] = -30, 128, length = 2}), _arr({[0] = -42, 42, length = 2}), _arr({[0] = -42, 30, length = 2}), length = 3}), lumbar = _arr({[0] = _arr({[0] = -45, 22, length = 2}), _arr({[0] = -28, 28, length = 2}), _arr({[0] = -18, 18, length = 2}), length = 3}), thorax = _arr({[0] = _arr({[0] = -42, 20, length = 2}), _arr({[0] = -36, 36, length = 2}), _arr({[0] = -17, 17, length = 2}), length = 3}), neck = _arr({[0] = _arr({[0] = -55, 50, length = 2}), _arr({[0] = -70, 70, length = 2}), _arr({[0] = -35, 35, length = 2}), length = 3}), shoulder = nil}
local AX = _arr({[0] = 3, 4, 5, length = 3})
local function X3(a) return {x = a[0], y = a[1], z = a[2]} end
local I4 = {x = 0, y = 0, z = 0, w = 1}
local ready = nil
local function initPhysics()
	if not _T(ready) then
		ready = RAPIER:init()
	end
end
local RiderPhysics
RiderPhysics = {}
RiderPhysics.__index = RiderPhysics
function RiderPhysics.ctor(self)
	local w
	do
		local _4 = RAPIER.World.new({x = 0, y = (-G), z = 0})
		self.w = _4
		w = _4
	end
	w.timestep = DT
	w.integrationParameters.numSolverIterations = 6
	w.integrationParameters.numInternalPgsIterations = 2
	self.O = THREE.Vector3.new()
	self.b = MASS:map(function(_5)
		local m, c, I = _5[0], _5[1], _5[2]
		return w:createRigidBody(RAPIER.RigidBodyDesc:dynamic():setAdditionalMassProperties(m, X3(c), X3(I), I4):setCanSleep(false):setLinearDamping(0):setAngularDamping(0))
	end)
	local _6 = JS.list(HULL)
	for _7 = 0, _6.length - 1 do
		local _8 = _6[_7]
		local k, h, r, c, gr = _8[0], _8[1], _8[2], _8[3], _8[4]
		w:createCollider(RAPIER.ColliderDesc:capsule(h, r):setTranslation(JS.unpack(c)):setDensity(0):setFriction(0.5):setRestitution(0.1):setCollisionGroups(gr), self.b[k])
	end
	for e = 0, 1 do
		local _9 = JS.list(_arr({[0] = _arr({[0] = RAPIER.ColliderDesc:cuboid(JS.unpack(SKIBOX.half)), SKIBOX.at, P.skiL, length = 3}), _arr({[0] = RAPIER.ColliderDesc:capsule(SKIBOX.bootH, SKIBOX.bootR), SKIBOX.boot, P.footL, length = 3}), length = 2}))
		for _10 = 0, _9.length - 1 do
			local _11 = _9[_10]
			local d, t, k = _11[0], _11[1], _11[2]
			w:createCollider(d:setTranslation(JS.unpack(t)):setDensity(0):setFriction(0.12):setRestitution(0):setCollisionGroups(S_(e)), self.b[(k + e)])
		end
	end
	self.obs = JS.Map.new()
	self:joints()
	self.p = JS.from({length = NP}, function() return THREE.Vector3.new() end)
	self.q = JS.from({length = NP}, function() return THREE.Quaternion.new() end)
	self.v = JS.from({length = NP}, function() return THREE.Vector3.new() end)
	self.o = JS.from({length = NP}, function() return THREE.Vector3.new() end)
	self.pp = self.p:map(function(v) return v:clone() end)
	self.pq = self.q:map(function(v) return v:clone() end)
	self.com = THREE.Vector3.new()
	self.cv = THREE.Vector3.new()
	self.L = THREE.Vector3.new()
	self.hands = _arr({[0] = nil, nil, length = 2})
	self.tone = 1
	self.log = nil
	self.tag = ""
	self.k = 0
end
function RiderPhysics.new(...) local o = setmetatable({}, RiderPhysics) RiderPhysics.ctor(o, ...) return o end
function RiderPhysics.joints(self)
	local S = RAPIER.SphericalImpulseJoint.prototype
	local D = DIM
	local function ball(a, b, A, B, m)
		local j = self.w:createImpulseJoint(RAPIER.JointData:spherical(X3(A), X3(B)), self.b[a], self.b[b], true)
		local _12 = JS.list(_K1)
		for _13 = 0, _12.length - 1 do
			local f = _12[_13]
			j[f] = S[f]
		end
		local _14 = JS.list(AX)
		for _15 = 0, _14.length - 1 do
			local x = _14[_15]
			j:configureMotorModel(x, RAPIER.MotorModel.ForceBased)
		end
		do return {j = j, m = m, a = a, b = b, ball = true} end
	end
	local function hinge(a, b, A, m, lo, hi)
		local j = self.w:createImpulseJoint(RAPIER.JointData:revolute(X3(A), {x = 0, y = 0, z = 0}, {x = 1, y = 0, z = 0}), self.b[a], self.b[b], true)
		j:configureMotorModel(RAPIER.MotorModel.ForceBased)
		j:setLimits(lo, hi)
		do return {j = j, m = m, a = a, b = b, ball = false} end
	end
	local M = MUSCLE
	local e = _arr({[0] = -1, 1, length = 2})
	self.j = {lumbar = ball(0, 13, D.lumP, D.lumS, M.lumbar), thorax = ball(13, 1, D.thoS, D.thoC, M.thorax), neck = ball(1, 2, D.neckC, D.neckH, M.neck), shoulder = e:map(function(s, i) return ball(1, (3 + i), _arr({[0] = (s * D.shoulder[0]), D.shoulder[1], D.shoulder[2], length = 3}), _arr({[0] = 0, 0, 0, length = 3}), M.shoulder) end), elbow = e:map(function(s, i) return hinge((3 + i), (5 + i), _arr({[0] = 0, (-D.arm), 0, length = 3}), M.elbow, -2.5, -0.03) end), hip = e:map(function(s, i) return ball(0, (7 + i), _arr({[0] = (s * D.hip[0]), D.hip[1], D.hip[2], length = 3}), _arr({[0] = 0, 0, 0, length = 3}), M.hip) end), knee = e:map(function(s, i) return hinge((7 + i), (9 + i), _arr({[0] = 0, (-D.thigh), 0, length = 3}), M.knee, -2.45, -0.02) end), ankle = e:map(function(s, i) return ball((9 + i), (14 + i), _arr({[0] = 0, (-D.shin), 0, length = 3}), D.ankle, M.ankle) end)}
	self.bindings = e:map(function(s, i) return self.w:createImpulseJoint(RAPIER.JointData:fixed({x = 0, y = 0.02, z = 0}, I4, {x = 0, y = 0.02, z = 0}, I4), self.b[(14 + i)], self.b[(11 + i)], true) end)
	self.all = JS.values(self.j):flat()
	self:setTone(1)
	local J = self.j
	local _16 = JS.list(JS.entries(LIMIT))
	for _17 = 0, _16.length - 1 do
		local _18 = _16[_17]
		local n, L = _18[0], _18[1]
		if _T(L) then
			if JS.isArray(J[n]) then
				J[n]:forEach(function(q, i) return self:bound(q, L, i) end)
			else
				self:bound(J[n], L, 0)
			end
		end
	end
end
function RiderPhysics.bound(self, J, L, i)
	local A, B = J.j:anchor1(), J.j:anchor2()
	local j = self.w:createImpulseJoint(RAPIER.JointData:generic(A, B, {x = 1, y = 0, z = 0}, 0), self.b[J.a], self.b[J.b], true)
	local R = (math.pi / 180)
	J.lim = j
	J.L = _arr({length = 0})
	L:forEach(function(_19, k)
		local a, b = _19[0], _19[1]
		if (_T(i) and _T(k)) then
			do
				local _20 = (-b)
				local _21 = (-a)
				a = _20
				b = _21
			end
		end
		J.L:push(_arr({[0] = (math.sin(((a * R) * 0.5)) * 0.97), (math.sin(((b * R) * 0.5)) * 0.97), length = 2}))
		j.rawSet:jointSetLimits(j.handle, AX[k], (a * R), (b * R))
	end)
end
function RiderPhysics.setTone(self, k, legs)
	if legs == nil then
		legs = k
	end
	self.tone = k
	local _22 = JS.list(self.all)
	for _23 = 0, _22.length - 1 do
		local J = _22[_23]
		local t = (if ((J.m == MUSCLE.hip) or (J.m == MUSCLE.knee)) then legs else k)
		local _24 = J.m
		local s, d, f = _24[0], _24[1], _24[2]
		J.s = (s * t)
		J.d = ((d * math.max(0.06, math.sqrt(t))) * (if (t < 0.3) then 0.5 else 1))
		J.f = (f * math.max(0.05, t))
		if _T(J.ball) then
			local _25 = JS.list(AX)
			for _26 = 0, _25.length - 1 do
				local x = _25[_26]
				J.j:setMotorMaxForce(x, J.f)
				J.j:configureMotor(x, 0, 0, J.s, J.d)
			end
		else
			J.j:setMotorMaxForce(J.f)
		end
		J.wv = nil
	end
end
function RiderPhysics.teleport(self, pos, quat, vel)
	local _27 = JS.list(self.all)
	for _28 = 0, _27.length - 1 do
		local J = _27[_28]
		J.wv = nil
		J.pq = nil
		J.pa = nil
		J.w = (if _T(J.ball) then _arr({[0] = 0, 0, 0, length = 3}) else 0)
	end
	self:release(0)
	self:release(1)
	self.O:set(_round(pos[0].x), _round(pos[0].y), _round(pos[0].z))
	self:clearObs()
	self.b:forEach(function(b, i)
		b:setTranslation({x = (pos[i].x - self.O.x), y = (pos[i].y - self.O.y), z = (pos[i].z - self.O.z)}, true)
		b:setRotation(quat[i], true)
		b:setLinvel(vel, true)
		b:setAngvel({x = 0, y = 0, z = 0}, true)
	end)
	self:read()
	self:keep()
end
function RiderPhysics.read(self)
	local O = self.O
	local m = 0
	self.com:set(0, 0, 0)
	self.cv:set(0, 0, 0)
	for i = 0, NP - 1 do
		local b = self.b[i]
		local t = b:translation()
		local r = b:rotation()
		local v = b:linvel()
		local o = b:angvel()
		self.p[i]:set((t.x + O.x), (t.y + O.y), (t.z + O.z))
		self.q[i]:set(r.x, r.y, r.z, r.w)
		self.v[i]:set(v.x, v.y, v.z)
		self.o[i]:set(o.x, o.y, o.z)
		local M = MASS[i]
		local c = _a:set(M[1][0], M[1][1], M[1][2]):applyQuaternion(self.q[i])
		m = m + M[0]
		self.com:addScaledVector(c, M[0]):addScaledVector(self.p[i], M[0])
		self.cv:addScaledVector(self.v[i], M[0])
	end
	self.com:divideScalar(m)
	self.cv:divideScalar(m)
end
function RiderPhysics.momentum(self, u)
	self.L:set(0, 0, 0)
	local I = 0
	for i = 0, NP - 1 do
		local _29 = MASS[i]
		local m, c, J = _29[0], _29[1], _29[2]
		local q = self.q[i]
		_a:set(c[0], c[1], c[2]):applyQuaternion(q):add(self.p[i]):sub(self.com)
		_b:copy(self.v[i]):sub(self.cv)
		self.L:addScaledVector(_c:crossVectors(_a, _b), m)
		_q:copy(q):invert()
		_b:copy(self.o[i]):applyQuaternion(_q)
		_b:set((_b.x * J[0]), (_b.y * J[1]), (_b.z * J[2])):applyQuaternion(q)
		self.L:add(_b)
		if _T(u) then
			I = I + (m * _c:crossVectors(u, _a):lengthSq())
			_c:copy(u):applyQuaternion(_q)
			I = I + (((J[0] * (_c.x ^ 2)) + (J[1] * (_c.y ^ 2))) + (J[2] * (_c.z ^ 2)))
		end
	end
	do return I end
end
function RiderPhysics.keep(self)
	for i = 0, NP - 1 do
		self.pp[i]:copy(self.p[i])
		self.pq[i]:copy(self.q[i])
	end
end
function RiderPhysics.mass(self, i)
	do return MASS[i][0] end
end
function RiderPhysics.force(self, i, F, at)
	if _T(self.log) then
		self.log:push({i = i, step = self.k, tag = self.tag, f = F:clone(), at = (if _T(at) then at:clone() else nil)})
	end
	local O = self.O
	if _T(at) then
		self.b[i]:applyImpulseAtPoint({x = (F.x * DT), y = (F.y * DT), z = (F.z * DT)}, {x = (at.x - O.x), y = (at.y - O.y), z = (at.z - O.z)}, true)
	else
		self.b[i]:applyImpulse({x = (F.x * DT), y = (F.y * DT), z = (F.z * DT)}, true)
	end
end
function RiderPhysics.nudge(self, d, k)
	for i = 0, MASS.length - 1 do
		self:force(i, _sh:copy(d):multiplyScalar(((k * MASS[i][0]) / DT)))
	end
end
function RiderPhysics.shove(self, x, z)
	for i = 0, MASS.length - 1 do
		_sh:set((x * MASS[i][0]), 0, (z * MASS[i][0]))
		self:force(i, _sh)
	end
end
function RiderPhysics.torque(self, i, T, k)
	if k == nil then
		k = 1
	end
	if _T(self.log) then
		self.log:push({i = i, step = self.k, tag = self.tag, t = T:clone():multiplyScalar(k)})
	end
	local s = (DT * k)
	self.b[i]:applyTorqueImpulse({x = (T.x * s), y = (T.y * s), z = (T.z * s)}, true)
end
function RiderPhysics.slings(self)
	for e = 0, 1 do
		local c = self.q[1]
		local a = self.q[(3 + e)]
		local s = (if _T(e) then 1 else -1)
		local r = _q:copy(c):invert():multiply(a)
		local d = _a:set(0, -1, 0):applyQuaternion(r)
		local T = _b:set(0, 0, 0)
		local on = false
		local zm = (0.8 - (0.4 * clamp(((d.y + 0.95) / 0.9), 0, 1)))
		local back = (d.z - zm)
		if (back > 0) then
			T:set((-d.y), d.x, 0):normalize():multiplyScalar((90 * back))
			on = true
		end
		local over = (((-d.x) * s) - 0.82)
		if (over > 0) then
			_c:set(0, (d.z * s), ((-d.y) * s)):normalize()
			T:addScaledVector(_c, (90 * over))
			on = true
		end
		if (d.y < 0.9) then
			_q2:setFromUnitVectors(_dn, d):invert():multiply(r)
			local t = (2 * math.atan2(_q2.y, _q2.w))
			t = t - (((math.pi * 2) * _round(((t - math.pi) / (math.pi * 2)))) + math.pi)
			local m = (math.abs(t) - 1.5)
			if (m > 0) then
				T:addScaledVector(d, (((math.sign(t) * math.min(m, 1.2)) * 16) * math.min(1, ((0.9 - d.y) * 5))))
				on = true
			end
		end
		if (not _T(on)) then
			continue
		end
		T:applyQuaternion(c)
		_c:subVectors(self.o[(3 + e)], self.o[1])
		T:addScaledVector(_c, -0.9)
		self:torque((3 + e), T)
		self:torque(1, T, -1)
	end
end
function RiderPhysics.step(self)
	self.tag = "mięśnie"
	self:slings()
	self.k += 1
	self.w:step()
	self:keep()
	self:read()
	if (((math.abs((self.p[0].x - self.O.x)) + math.abs((self.p[0].z - self.O.z))) + math.abs((self.p[0].y - self.O.y))) > 90) then
		self:shift()
	end
end
function RiderPhysics.shift(self)
	local d = {x = _round((self.p[0].x - self.O.x)), y = _round((self.p[0].y - self.O.y)), z = _round((self.p[0].z - self.O.z))}
	self.O.x = self.O.x + d.x
	self.O.y = self.O.y + d.y
	self.O.z = self.O.z + d.z
	local _30 = JS.list(self.b)
	for _31 = 0, _30.length - 1 do
		local b = _30[_31]
		local t = b:translation()
		b:setTranslation({x = (t.x - d.x), y = (t.y - d.y), z = (t.z - d.z)}, true)
	end
	self:clearObs()
end
function RiderPhysics.obstacles(self, list)
	local O = self.O
	local seen = _seen
	seen:clear()
	local _32 = JS.list(list)
	for _33 = 0, _32.length - 1 do
		local o = _32[_33]
		if (_hypot((o.x - self.p[0].x), (o.z - self.p[0].z)) > (o.r + 4)) then
			continue
		end
		seen:add(o)
		if self.obs:has(o) then
			continue
		end
		local h = 6
		self.obs:set(o, self.w:createCollider(RAPIER.ColliderDesc:cylinder(h, o.r):setTranslation((o.x - O.x), ((o.top - h) - O.y), (o.z - O.z)):setFriction(0.6):setRestitution(0):setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min):setCollisionGroups(131073)))
	end
	local _34 = JS.list(self.obs)
	for _35 = 0, _34.length - 1 do
		local _36 = _34[_35]
		local o, c = _36[0], _36[1]
		if (not seen:has(o)) then
			self.w:removeCollider(c, false)
			self.obs:delete(o)
		end
	end
end
function RiderPhysics.clearObs(self)
	local _37 = JS.list(self.obs:values())
	for _38 = 0, _37.length - 1 do
		local c = _37[_38]
		self.w:removeCollider(c, false)
	end
	self.obs:clear()
end
function RiderPhysics.hold(self, e, ski, point)
	if _T(self.hands[e]) then
		do return end
	end
	local f = (5 + e)
	local s = (11 + ski)
	local h = _a:set(0, ((-DIM.fore) - 0.04), 0)
	local l = _b:copy(point):sub(self.p[s]):applyQuaternion(_q:copy(self.q[s]):invert())
	local j = self.w:createImpulseJoint(RAPIER.JointData:spring(0.03, 2600, 60, X3(_arr({[0] = h.x, h.y, h.z, length = 3})), X3(_arr({[0] = l.x, l.y, l.z, length = 3}))), self.b[f], self.b[s], true)
	self.hands[e] = {j = j, ski = ski, z = l.z}
end
function RiderPhysics.release(self, e)
	local h = self.hands[e]
	if _T(h) then
		self.w:removeImpulseJoint(h.j, true)
		self.hands[e] = nil
	end
end
function RiderPhysics.hand(self, e, out)
	do return out:set(0, ((-DIM.fore) - 0.04), 0):applyQuaternion(self.q[(5 + e)]):add(self.p[(5 + e)]) end
end
local function placeParts(p, q)
	local function at(o, a, v, s)
		if s == nil then
			s = 1
		end
		return o:addScaledVector(_c:set((s * v[0]), v[1], v[2]):applyQuaternion(q[a]), 1)
	end
	local function back(o, a, v) return o:sub(_c:fromArray(v):applyQuaternion(q[a])) end
	at(p[13]:copy(p[0]), 0, DIM.lumP)
	back(at(p[1]:copy(p[13]), 13, DIM.thoS), 1, DIM.thoC)
	back(at(p[2]:copy(p[1]), 1, DIM.neckC), 2, DIM.neckH)
	for e = 0, 1 do
		local s = (if _T(e) then 1 else -1)
		at(p[(3 + e)]:copy(p[1]), 1, DIM.shoulder, s)
		at(p[(5 + e)]:copy(p[(3 + e)]), (3 + e), _arr({[0] = 0, (-DIM.arm), 0, length = 3}))
		at(p[(7 + e)]:copy(p[0]), 0, DIM.hip, s)
		at(p[(9 + e)]:copy(p[(7 + e)]), (7 + e), _arr({[0] = 0, (-DIM.thigh), 0, length = 3}))
		back(at(p[(11 + e)]:copy(p[(9 + e)]), (9 + e), _arr({[0] = 0, (-DIM.shin), 0, length = 3})), (11 + e), DIM.ankle)
		p[(14 + e)]:copy(p[(11 + e)])
	end
end
_a = THREE.Vector3.new()
_b = THREE.Vector3.new()
_c = THREE.Vector3.new()
_q = THREE.Quaternion.new()
_q2 = THREE.Quaternion.new()
_dn = THREE.Vector3.new(0, -1, 0)
_seen = JS.Set.new()
local create = vector.create
function RiderPhysics.force(self, i, F, at) local O = self.O if at then self.b[i]:hit(create(F.x * DT, F.y * DT, F.z * DT), create(at.x - O.x, at.y - O.y, at.z - O.z)) else local b = self.b[i] b:hit(create(F.x * DT, F.y * DT, F.z * DT), b:com()) end end
function RiderPhysics.torque(self, i, T_, k) local s = DT * (k or 1) local o = self.b[i].s local x, y, z = T_.x * s, T_.y * s, T_.z * s o.w += o.I * x + o.J * y + o.K * z end
function RiderPhysics.read(self)
	local O, m, com, cv = self.O, 0, vector.zero, vector.zero
	for i = 0, NP - 1 do
		local b = self.b[i] local s = b.s local x, v, w, M, p, q = b:origin(), b:vel(), s.w, MASS[i][0], self.p[i], self.q[i]
		p.x, p.y, p.z = x.x + O.x, x.y + O.y, x.z + O.z q.x, q.y, q.z, q.w = s.qx, s.qy, s.qz, s.qw local V, W = self.v[i], self.o[i] V.x, V.y, V.z = v.x, v.y, v.z W.x, W.y, W.z = w.x, w.y, w.z m += M com += b:com() * M cv += v * M
	end
	com /= m cv /= m self.com:set(com.x + O.x, com.y + O.y, com.z + O.z) self.cv:set(cv.x, cv.y, cv.z)
end
return {HZ = HZ, DT = DT, G = G, DIM = DIM, P = P, NP = NP, MASS = MASS, TOTAL = TOTAL, HULL = HULL, SKIBOX = SKIBOX, MUSCLE = MUSCLE, LIMIT = LIMIT, AX = AX, initPhysics = initPhysics, RiderPhysics = RiderPhysics, placeParts = placeParts}
