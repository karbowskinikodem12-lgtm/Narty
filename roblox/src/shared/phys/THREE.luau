--!native
--!optimize 2
-- Wektory i obroty z tym samym interfejsem co Three.js: zmieniają się w miejscu, więc przetłumaczona fizyka nie tworzy śmieci.
local THREE = {}
local sqrt, sin, cos = math.sqrt, math.sin, math.cos

local V = {} V.__index = V THREE.Vector3 = V
function V.new(x, y, z) return setmetatable({ x = x or 0, y = y or 0, z = z or 0 }, V) end
function V.set(a, x, y, z) a.x = x a.y = y a.z = z return a end
function V.copy(a, b) a.x = b.x a.y = b.y a.z = b.z return a end
function V.clone(a) return setmetatable({ x = a.x, y = a.y, z = a.z }, V) end
function V.add(a, b) a.x += b.x a.y += b.y a.z += b.z return a end
function V.sub(a, b) a.x -= b.x a.y -= b.y a.z -= b.z return a end
function V.addVectors(a, b, c) a.x = b.x + c.x a.y = b.y + c.y a.z = b.z + c.z return a end
function V.subVectors(a, b, c) a.x = b.x - c.x a.y = b.y - c.y a.z = b.z - c.z return a end
function V.addScaledVector(a, b, k: number) a.x += b.x * k a.y += b.y * k a.z += b.z * k return a end
function V.multiplyScalar(a, k: number) a.x *= k a.y *= k a.z *= k return a end
function V.divideScalar(a, k: number) k = 1 / k a.x *= k a.y *= k a.z *= k return a end
function V.multiply(a, b) a.x *= b.x a.y *= b.y a.z *= b.z return a end
function V.negate(a) a.x = -a.x a.y = -a.y a.z = -a.z return a end
function V.dot(a, b): number return a.x * b.x + a.y * b.y + a.z * b.z end
function V.lengthSq(a): number return a.x * a.x + a.y * a.y + a.z * a.z end
function V.length(a): number return sqrt(a.x * a.x + a.y * a.y + a.z * a.z) end
function V.normalize(a) local l = sqrt(a.x * a.x + a.y * a.y + a.z * a.z) if l == 0 then return a end l = 1 / l a.x *= l a.y *= l a.z *= l return a end
function V.setLength(a, l) return a:normalize():multiplyScalar(l) end
function V.clampLength(a, lo, hi) local l = a:length() if l == 0 then return a end return a:multiplyScalar(math.max(lo, math.min(hi, l)) / l) end
function V.crossVectors(a, b, c) local bx, by, bz, cx, cy, cz = b.x, b.y, b.z, c.x, c.y, c.z a.x = by * cz - bz * cy a.y = bz * cx - bx * cz a.z = bx * cy - by * cx return a end
function V.cross(a, b) return a:crossVectors(a, b) end
function V.lerp(a, b, t: number) a.x += (b.x - a.x) * t a.y += (b.y - a.y) * t a.z += (b.z - a.z) * t return a end
function V.lerpVectors(a, b, c, t: number) a.x = b.x + (c.x - b.x) * t a.y = b.y + (c.y - b.y) * t a.z = b.z + (c.z - b.z) * t return a end
function V.distanceTo(a, b) local x, y, z = a.x - b.x, a.y - b.y, a.z - b.z return sqrt(x * x + y * y + z * z) end
function V.angleTo(a, b) local d = sqrt(a:lengthSq() * b:lengthSq()) if d == 0 then return math.pi / 2 end return math.acos(math.clamp(a:dot(b) / d, -1, 1)) end
function V.fromArray(a, b, i) i = i or 0 a.x = b[i] a.y = b[i + 1] a.z = b[i + 2] return a end
function V.applyQuaternion(a, q)
	local x, y, z, qx, qy, qz, qw = a.x, a.y, a.z, q.x, q.y, q.z, q.w
	local tx, ty, tz = 2 * (qy * z - qz * y), 2 * (qz * x - qx * z), 2 * (qx * y - qy * x)
	a.x = x + qw * tx + qy * tz - qz * ty a.y = y + qw * ty + qz * tx - qx * tz a.z = z + qw * tz + qx * ty - qy * tx return a
end
function V.applyAxisAngle(a, n, t) return a:applyQuaternion(THREE.Quaternion.new():setFromAxisAngle(n, t)) end
function V.applyMatrix4(a, m) local e, x, y, z = m.e, a.x, a.y, a.z a.x = e[1] * x + e[5] * y + e[9] * z + e[13] a.y = e[2] * x + e[6] * y + e[10] * z + e[14] a.z = e[3] * x + e[7] * y + e[11] * z + e[15] return a end
function V.setFromMatrixColumn(a, m, i) local e = m.e a.x = e[i * 4 + 1] a.y = e[i * 4 + 2] a.z = e[i * 4 + 3] return a end

local Q = {} Q.__index = Q THREE.Quaternion = Q
function Q.new(x, y, z, w) return setmetatable({ x = x or 0, y = y or 0, z = z or 0, w = w or 1 }, Q) end
function Q.set(a, x, y, z, w) a.x = x a.y = y a.z = z a.w = w return a end
function Q.copy(a, b) a.x = b.x a.y = b.y a.z = b.z a.w = b.w return a end
function Q.clone(a) return setmetatable({ x = a.x, y = a.y, z = a.z, w = a.w }, Q) end
function Q.identity(a) return a:set(0, 0, 0, 1) end
function Q.invert(a) a.x = -a.x a.y = -a.y a.z = -a.z return a end
Q.conjugate = Q.invert
function Q.dot(a, b) return a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w end
function Q.normalize(a) local l = sqrt(a.x * a.x + a.y * a.y + a.z * a.z + a.w * a.w) if l == 0 then return a:set(0, 0, 0, 1) end l = 1 / l a.x *= l a.y *= l a.z *= l a.w *= l return a end
function Q.multiplyQuaternions(o, a, b)
	local ax, ay, az, aw, bx, by, bz, bw = a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w
	o.x = ax * bw + aw * bx + ay * bz - az * by o.y = ay * bw + aw * by + az * bx - ax * bz o.z = az * bw + aw * bz + ax * by - ay * bx o.w = aw * bw - ax * bx - ay * by - az * bz return o
end
function Q.multiply(a, b) return a:multiplyQuaternions(a, b) end
function Q.premultiply(a, b) return a:multiplyQuaternions(b, a) end
function Q.setFromAxisAngle(a, n, t) local s = sin(t / 2) a.x = n.x * s a.y = n.y * s a.z = n.z * s a.w = cos(t / 2) return a end
function Q.setFromUnitVectors(a, f, t)
	local r = f.x * t.x + f.y * t.y + f.z * t.z + 1 if r < 2.2e-16 then if math.abs(f.x) > math.abs(f.z) then a:set(-f.y, f.x, 0, 0) else a:set(0, -f.z, f.y, 0) end else a:set(f.y * t.z - f.z * t.y, f.z * t.x - f.x * t.z, f.x * t.y - f.y * t.x, r) end return a:normalize()
end
function Q.setFromEuler(a, e)
	local c1, c2, c3, s1, s2, s3 = cos(e.x / 2), cos(e.y / 2), cos(e.z / 2), sin(e.x / 2), sin(e.y / 2), sin(e.z / 2)
	if e.order == "YXZ" then return a:set(s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3) end
	return a:set(s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3)
end
function Q.setFromRotationMatrix(a, m)
	local e = m.e local m11, m12, m13, m21, m22, m23, m31, m32, m33 = e[1], e[5], e[9], e[2], e[6], e[10], e[3], e[7], e[11] local tr = m11 + m22 + m33
	if tr > 0 then local s = 0.5 / sqrt(tr + 1) return a:set((m32 - m23) * s, (m13 - m31) * s, (m21 - m12) * s, 0.25 / s) end
	if m11 > m22 and m11 > m33 then local s = 2 * sqrt(1 + m11 - m22 - m33) return a:set(0.25 * s, (m12 + m21) / s, (m13 + m31) / s, (m32 - m23) / s) end
	if m22 > m33 then local s = 2 * sqrt(1 + m22 - m11 - m33) return a:set((m12 + m21) / s, 0.25 * s, (m23 + m32) / s, (m13 - m31) / s) end
	local s = 2 * sqrt(1 + m33 - m11 - m22) return a:set((m13 + m31) / s, (m23 + m32) / s, 0.25 * s, (m21 - m12) / s)
end
function Q.slerp(a, b, t)
	if t <= 0 then return a elseif t >= 1 then return a:copy(b) end local x, y, z, w = b.x, b.y, b.z, b.w local d = a.x * x + a.y * y + a.z * z + a.w * w if d < 0 then x, y, z, w, d = -x, -y, -z, -w, -d end
	if d < 0.9995 then local th = math.acos(d) local sn = sin(th) local s, u = sin((1 - t) * th) / sn, sin(t * th) / sn a.x = a.x * s + x * u a.y = a.y * s + y * u a.z = a.z * s + z * u a.w = a.w * s + w * u return a end
	local s = 1 - t a.x = a.x * s + x * t a.y = a.y * s + y * t a.z = a.z * s + z * t a.w = a.w * s + w * t return a:normalize()
end
function Q.slerpQuaternions(o, a, b, t) if o == b then local c = b:clone() return o:copy(a):slerp(c, t) end return o:copy(a):slerp(b, t) end
function Q.angleTo(a, b) return 2 * math.acos(math.min(1, math.abs(a:dot(b)))) end
function Q.fromArray(a, b) return a:set(b[0], b[1], b[2], b[3]) end

local E = {} E.__index = E THREE.Euler = E
function E.new(x, y, z, o) return setmetatable({ x = x or 0, y = y or 0, z = z or 0, order = o or "XYZ" }, E) end
function E.set(a, x, y, z, o) a.x = x a.y = y a.z = z a.order = o or a.order return a end
function E.setFromQuaternion(a, q, o)
	a.order = o or a.order local x, y, z, w = q.x, q.y, q.z, q.w local m11, m12, m13 = 1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w) local m21, m22, m23 = 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w) local m31, m32, m33 = 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)
	if a.order == "YXZ" then a.x = math.asin(-math.clamp(m23, -1, 1)) if math.abs(m23) < 0.9999999 then a.y = math.atan2(m13, m33) a.z = math.atan2(m21, m22) else a.y = math.atan2(-m31, m11) a.z = 0 end
	elseif a.order == "ZXY" then a.x = math.asin(math.clamp(m32, -1, 1)) if math.abs(m32) < 0.9999999 then a.y = math.atan2(-m31, m33) a.z = math.atan2(-m12, m22) else a.y = 0 a.z = math.atan2(m21, m11) end
	elseif a.order == "XYZ" then a.y = math.asin(math.clamp(m13, -1, 1)) if math.abs(m13) < 0.9999999 then a.x = math.atan2(-m23, m33) a.z = math.atan2(-m12, m11) else a.x = math.atan2(m32, m22) a.z = 0 end
	else error("kolejność kątów " .. a.order) end return a
end

local M = {} M.__index = M THREE.Matrix4 = M
function M.new() return setmetatable({ e = { 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 } }, M) end
function M.makeBasis(m, x, y, z) local e = m.e e[1], e[2], e[3] = x.x, x.y, x.z e[5], e[6], e[7] = y.x, y.y, y.z e[9], e[10], e[11] = z.x, z.y, z.z return m end
function M.compose(m, p, q, s) local x, y, z, w, e = q.x, q.y, q.z, q.w, m.e e[1], e[2], e[3] = (1 - 2 * (y * y + z * z)) * s.x, 2 * (x * y + z * w) * s.x, 2 * (x * z - y * w) * s.x e[5], e[6], e[7] = 2 * (x * y - z * w) * s.y, (1 - 2 * (x * x + z * z)) * s.y, 2 * (y * z + x * w) * s.y e[9], e[10], e[11] = 2 * (x * z + y * w) * s.z, 2 * (y * z - x * w) * s.z, (1 - 2 * (x * x + y * y)) * s.z e[13], e[14], e[15] = p.x, p.y, p.z return m end

local V4 = {} V4.__index = V4 THREE.Vector4 = V4
function V4.new(x, y, z, w) return setmetatable({ x = x or 0, y = y or 0, z = z or 0, w = w or 1 }, V4) end
V4.set = Q.set V4.copy = Q.copy V4.clone = function(a) return V4.new(a.x, a.y, a.z, a.w) end
function V.distanceToSquared(a, b) local x, y, z = a.x - b.x, a.y - b.y, a.z - b.z return x * x + y * y + z * z end
function V.setY(a, y) a.y = y return a end
function V.setX(a, x) a.x = x return a end
--- Macierz, której −Z patrzy z `p` na `t` (jak kamera w three.js).
function M.lookAt(m, p, t, up) local z = V.new():subVectors(p, t) if z:lengthSq() == 0 then z.z = 1 end z:normalize() local x = V.new():crossVectors(up, z) if x:lengthSq() < 1e-12 then z.z += 1e-4 z:normalize() x:crossVectors(up, z) end x:normalize() return m:makeBasis(x, V.new():crossVectors(z, x), z) end
local function none() end
--- Węzeł sceny: położenie, obrót i rodzic. Bez skali, bo gra używa jej tylko przy głowie.
local O = {} O.__index = O THREE.Object3D = O THREE.Group = O THREE.Bone = O THREE.Scene = O
function O.new() local o = setmetatable({ position = V.new(), quaternion = Q.new(), scale = V.new(1, 1, 1), up = V.new(0, 1, 0), visible = true, matrixWorld = M.new(), parent = nil, kids = {} }, O) o.rotation = { set = function(_, x, y, z, order) o.quaternion:setFromEuler(E.new(x, y, z, order or "XYZ")) end } return o end
function O.add(o, ...) for i = 1, select("#", ...) do local k = select(i, ...) if type(k) == "table" then k.parent = o table.insert(o.kids, k) end end return o end
function O.removeFromParent(o) local p = o.parent if p then local i = table.find(p.kids, o) if i then table.remove(p.kids, i) end o.parent = nil end return o end
local ONE = V.new(1, 1, 1)
--- Położenie i obrót w świecie.
function O.world(o, p, q) p:copy(o.position) q:copy(o.quaternion) local a = o.parent while a do p:applyQuaternion(a.quaternion):add(a.position) q:premultiply(a.quaternion) a = a.parent end return p, q end
local wp, wq = V.new(), Q.new()
function O.getWorldPosition(o, out) O.world(o, wp, wq) return out:copy(wp) end
function O.updateMatrixWorld(o) O.world(o, wp, wq) o.matrixWorld:compose(wp, wq, ONE) for _, k in o.kids do if k.updateMatrixWorld then k:updateMatrixWorld() end end end
O.updateMatrix = none
function O.lookAt(o, t) o.quaternion:setFromRotationMatrix(M.new():lookAt(o.position, t, o.up)) end
local C = {} C.__index = C THREE.Color = C
function C.new(r, g, b) return setmetatable({ r = r or 1, g = g or 1, b = b or 1 }, C) end
function C.setScalar(c, v) c.r = v c.g = v c.b = v return c end
return THREE
