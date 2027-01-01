--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/phys/math.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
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
local function V() return THREE.Vector3.new() end
local function Q() return THREE.Quaternion.new() end
local PI = math.pi
local UP = THREE.Vector3.new(0, 1, 0)
local I4 = Q()
local _a = V()
local _b = V()
local _c = V()
local _x = V()
local _y = V()
local _z = V()
local _eu = THREE.Euler.new(0, 0, 0, "YXZ")
local _m = THREE.Matrix4.new()
local function euler(o, x, y, z) return o:setFromEuler(_eu:set(x, y, z, "YXZ")) end
local function frame(q, s, n, f) return q:setFromRotationMatrix(_m:makeBasis(s, n, _a:copy(f):negate())) end
local function along(q, A, M, front)
	_y:subVectors(A, M):normalize()
	_z:copy(front):negate()
	_z:addScaledVector(_y, (-_z:dot(_y))):normalize()
	_x:crossVectors(_y, _z)
	q:setFromRotationMatrix(_m:makeBasis(_x, _y, _z))
end
local function limb(q1, q2, A, C, la, lb, pole, mid)
	local d = _a:subVectors(C, A)
	local L = clamp(d:length(), (math.abs((la - lb)) + 0.05), ((la + lb) - 0.003))
	d:normalize()
	local x = ((((la * la) - (lb * lb)) + (L * L)) / (2 * L))
	local h = math.sqrt(math.max(0, ((la * la) - (x * x))))
	local p = _b:copy(pole):addScaledVector(d, (-pole:dot(d))):normalize()
	mid:copy(A):addScaledVector(d, x):addScaledVector(p, h)
	_c:copy(A):addScaledVector(d, L)
	along(q1, A, mid, p)
	along(q2, mid, _c, p)
end
return {V = V, Q = Q, PI = PI, UP = UP, I4 = I4, euler = euler, frame = frame, limb = limb}
