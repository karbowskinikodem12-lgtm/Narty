--!native
--!optimize 2
-- Silnik brył i stawów w miejsce Rapiera, z tymi samymi wzorami (mini-rapier.js to jego wersja w JS, sprawdzona testami gry).
-- Liczy na wbudowanym typie vector, więc w kroku nie powstają żadne tabele poza stykami.
local create, dot, cross, magnitude = vector.create, vector.dot, vector.cross, vector.magnitude
local zero, sqrt, abs, min, max, clamp, round = vector.zero, math.sqrt, math.abs, math.min, math.max, math.clamp, math.round
local MAXC, PI, SUB, ITER = 3, math.pi, 6, 2
local S = {}

local function cols(x: number, y: number, z: number, w: number): (vector, vector, vector)
	return create(1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)), create(2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)), create(2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y))
end
local function inv3(a: number, b: number, c: number, d: number, e: number, f: number): (vector, vector, vector)
	local A, B, C = d * f - e * e, c * e - b * f, b * e - c * d local k = 1 / (a * A + b * B + c * C) local m = (b * c - a * e) * k
	return create(A * k, B * k, C * k), create(B * k, (a * f - c * c) * k, m), create(C * k, m, (a * d - b * b) * k)
end

-- ---------------------------------------------------------------- BRYŁY
local function sync(s) -- kolumny obrotu i odwrotna bezwładność w świecie
	local A, B, C = cols(s.qx, s.qy, s.qz, s.qw) s.A, s.B, s.C = A, B, C local J, K, L = s.J1, s.J2, s.J3
	local U, V, W = A * J.x + B * J.y + C * J.z, A * K.x + B * K.y + C * K.z, A * L.x + B * L.y + C * L.z
	s.I, s.J, s.K = U * A.x + V * B.x + W * C.x, U * A.y + V * B.y + W * C.y, U * A.z + V * B.z + W * C.z
end
local function build(s)
	local m, c = 0, zero for _, p in s.parts do m += p.m c += p.c * p.m end c /= m local a, b, d, e, f, g = 0, 0, 0, 0, 0, 0
	for _, p in s.parts do local r = p.c - c local q = dot(r, r) a += p.I.x + p.m * (q - r.x * r.x) e += p.I.y + p.m * (q - r.y * r.y) g += p.I.z + p.m * (q - r.z * r.z) b -= p.m * r.x * r.y d -= p.m * r.x * r.z f -= p.m * r.y * r.z end
	s.im, s.c = 1 / m, c s.J1, s.J2, s.J3 = inv3(a, b, d, e, f, g) sync(s) for _, p in s.parts do p.d = p.c - c end
end
local Body = {} Body.__index = Body
local function vec(v) return if type(v) == "vector" then v else create(v.x, v.y, v.z) end
function Body.own(b) return b.s.parts[#b.s.parts] == b end
function Body.com(b) local s, d = b.s, b.d return s.x + s.A * d.x + s.B * d.y + s.C * d.z end
function Body.origin(b) local s = b.s local c = s.c return s.x - s.A * c.x - s.B * c.y - s.C * c.z end
function Body.vel(b) local s = b.s return s.v + cross(s.w, b:com() - s.x) end
function Body.translation(b) return b:origin() end
function Body.rotation(b) local s = b.s return { x = s.qx, y = s.qy, z = s.qz, w = s.qw } end
function Body.linvel(b) return b:vel() end
function Body.angvel(b) return b.s.w end
function Body.setTranslation(b, p) if b:own() then local s = b.s local c = s.c s.x = vec(p) + s.A * c.x + s.B * c.y + s.C * c.z end end
function Body.setRotation(b, q) if b:own() then local s, o = b.s, b:origin() local l = 1 / sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w) s.qx, s.qy, s.qz, s.qw = q.x * l, q.y * l, q.z * l, q.w * l sync(s) b:setTranslation(o) end end
function Body.setLinvel(b, v) if b:own() then b.s.v = vec(v) end end
function Body.setAngvel(b, w) if b:own() then b.s.w = vec(w) end end
function Body.hit(b, j: vector, p: vector) local s = b.s s.v += j * s.im local t = cross(p - s.x, j) s.w += s.I * t.x + s.J * t.y + s.K * t.z end
function Body.applyImpulseAtPoint(b, j, p) b:hit(vec(j), vec(p)) end
function Body.applyImpulse(b, j) b:hit(vec(j), b:com()) end
function Body.applyTorqueImpulse(b, t) t = vec(t) local s = b.s s.w += s.I * t.x + s.J * t.y + s.K * t.z end

-- ---------------------------------------------------------------- STAWY
local Joint = {} Joint.__index = Joint
local function lim(j, k, lo, hi) j.L[k] = { c = math.cos((lo + hi) / 4), s = math.sin((lo + hi) / 4), h = (hi - lo) / 2 } j.lims = true end
function Joint.setLimits(j, lo, hi) lim(j, 1, lo, hi) end
function Joint.anchor1(j) return j.p1 end function Joint.anchor2(j) return j.p2 end
function Joint.configureMotorModel() end
function Joint.setFrameX1(j, q) j.fx, j.fy, j.fz, j.fw = q.x, q.y, q.z, q.w end
function Joint.configureMotor(j, a, b, c, d, e) if j.t == "hinge" then a, b, c, d, e = 3, a, b, c, d end local m = j.M[a - 2] m.t, m.v, m.s, m.d = b, c, d, e end
function Joint.setMotorMaxForce(j, a, b) if j.t == "hinge" then a, b = 3, a end j.M[a - 2].f = b end

local function axis(o, ax: vector, a, b) -- wiersz obrotowy: oś i jej obraz w bezwładnościach obu brył
	local u, w = a.I * ax.x + a.J * ax.y + a.K * ax.z, b.I * ax.x + b.J * ax.y + b.K * ax.z o.ax, o.u, o.w, o.k, o.imp = ax, u, w, dot(ax, u) + dot(ax, w), 0
end
local function arm(rr: vector, s) -- udział obrotu bryły w macierzy punktu: −[r]×·I⁻¹·[r]×
	local I, J, K, x, y, z = s.I, s.J, s.K, rr.x, rr.y, rr.z local a, b, c = J * z - K * y, K * x - I * z, I * y - J * x -- I⁻¹·(r × e)
	return cross(a, rr), cross(b, rr), cross(c, rr)
end
local function ready(j, dt: number)
	local a, b = j.a, j.b local qx, qy, qz, qw = a.qx, a.qy, a.qz, a.qw local fx, fy, fz, fw = j.fx, j.fy, j.fz, j.fw
	local p1, p2 = j.A - a.c, j.B - b.c local r1, r2 = a.A * p1.x + a.B * p1.y + a.C * p1.z, b.A * p2.x + b.B * p2.y + b.C * p2.z local p = (b.x + r2) - (a.x + r1) local t = j.t
	if t == "spring" then
		local d = max(1e-9, magnitude(p)) local n = p / d local x1, x2 = cross(r1, n), cross(r2, n) local u, w = a.I * x1.x + a.J * x1.y + a.K * x1.z, b.I * x2.x + b.J * x2.y + b.K * x2.z local g = 1 / (dt * (dt * j.k + j.c))
		j.n, j.x1, j.x2, j.u, j.w, j.g, j.inv, j.rhs, j.imp = n, x1, x2, u, w, g, 1 / (a.im + b.im + dot(u, x1) + dot(w, x2) + g), (d - j.rest) * (j.k / (dt * j.k + j.c)), 0 return
	end
	local x, y, z, w = qx * fw + qw * fx + qy * fz - qz * fy, qy * fw + qw * fy + qz * fx - qx * fz, qz * fw + qw * fz + qx * fy - qy * fx, qw * fw - qx * fx - qy * fy - qz * fz local bx, by, bz, bw = b.qx, b.qy, b.qz, b.qw
	local ex, ey, ez, ew = w * bx - x * bw - y * bz + z * by, w * by - y * bw - z * bx + x * bz, w * bz - z * bw - x * by + y * bx, w * bw + x * bx + y * by + z * bz if ew < 0 then ex, ey, ez, ew = -ex, -ey, -ez, -ew end
	local A, B, C = cols(x, y, z, w) local E, hinge = 1 / dt, t == "hinge"
	if t ~= "free" then
		for i = 1, if hinge then 1 else 3 do
			local M, o = j.M[i], j.m[i] o.on = M.s > 0 or M.d > 0 if not o.on then continue end axis(o, if i == 1 then A elseif i == 2 then B else C, a, b) local h, v = dt * M.s + M.d, 2 * math.asin(clamp(if i == 1 then ex elseif i == 2 then ey else ez, -1, 1)) - M.t v -= 2 * PI * round(v / (2 * PI))
			local g = 1 / (dt * h) o.g, o.inv, o.rhs, o.max = g, 1 / (o.k + g), v * M.s / h - M.v, M.f * dt
		end
		if hinge then -- dwie zablokowane osie: pochodna części urojonej obrotu względnego
			local sg = if x * bx + y * by + z * bz + w * bw < 0 then -0.5 else 0.5 local h1, h2 = j.h1, j.h2
			-- de = ½·conj(q1)·ω·q2 rozpisane dla składowych y i z
			local g1x, g1y, g1z, g2x, g2y, g2z
			do local ax, ay, az, aw = -x, -y, -z, w
				local function part(wx, wy, wz) local cx, cy, cz, cw = aw * wx + ay * wz - az * wy, aw * wy + az * wx - ax * wz, aw * wz + ax * wy - ay * wx, -ax * wx - ay * wy - az * wz return cy * bw + cw * by + cz * bx - cx * bz, cz * bw + cw * bz + cx * by - cy * bx end
				g1x, g2x = part(sg, 0, 0) g1y, g2y = part(0, sg, 0) g1z, g2z = part(0, 0, sg) end
			axis(h1, create(g1x, g1y, g1z), a, b) axis(h2, create(g2x, g2y, g2z), a, b) h1.e, h2.e = ey * E, ez * E local f = dot(h1.ax, h2.u) + dot(h1.ax, h2.w) local D = h1.k * h2.k - f * f j.i1, j.i2, j.i3 = h2.k / D, -f / D, h1.k / D
		end
		local a1, a2, a3 = arm(r1, a) local b1, b2, b3 = arm(r2, b) local im = a.im + b.im j.K1, j.K2, j.K3 = inv3(im + a1.x + b1.x, a1.y + b1.y, a1.z + b1.z, im + a2.y + b2.y, a2.z + b2.z, im + a3.z + b3.z) j.r1, j.r2, j.p = r1, r2, p * E
	end
	j.n_l = 0 if not j.lims then return end
	for i = 1, 3 do
		local L = j.L[i] if not L then continue end local v = if i == 1 then ex elseif i == 2 then ey else ez local sn, cs = L.c * v - L.s * ew, L.c * ew + L.s * v local h = math.atan2(sn, cs) if abs(h) > PI / 2 then h -= math.sign(h) * PI end h *= 2 if abs(h) < L.h then continue end
		j.n_l += 1 local o = j.l[j.n_l] axis(o, if i == 1 then A elseif i == 2 then B else C, a, b) o.inv, o.side = 1 / o.k, math.sign(h) o.rhs = clamp((h - o.side * L.h) * E, -MAXC, MAXC)
	end
end
local function solve(j, bias: boolean)
	local a, b, t = j.a, j.b, j.t
	if t == "spring" then local q = j.inv * (dot(j.n, b.v - a.v) + dot(j.x2, b.w) - dot(j.x1, a.w) + j.rhs - j.g * j.imp) j.imp += q a.v += j.n * (q * a.im) a.w += j.u * q b.v -= j.n * (q * b.im) b.w -= j.w * q return end
	local aw: vector, bw: vector = a.w, b.w
	if t ~= "free" then
		local hinge = t == "hinge" for i = 1, if hinge then 1 else 3 do local o = j.m[i] if o.on then local imp: number = o.imp local v = clamp(imp + o.inv * (dot(o.ax, bw - aw) + o.rhs - o.g * imp), -o.max, o.max) local q = v - imp o.imp = v aw += o.u * q bw -= o.w * q end end
		local K1: vector, K2: vector, K3: vector, r1: vector, r2: vector, av: vector, bv: vector, h1, h2 = j.K1, j.K2, j.K3, j.r1, j.r2, a.v, b.v, j.h1, j.h2
		for _ = 1, if hinge then 2 else 1 do
			if hinge then local w = bw - aw local x, y = dot(h1.ax, w), dot(h2.ax, w) if bias then x += h1.e y += h2.e end local s, u = j.i1 * x + j.i2 * y, j.i2 * x + j.i3 * y aw += h1.u * s + h2.u * u bw -= h1.w * s + h2.w * u end
			local d = bv + cross(bw, r2) - av - cross(aw, r1) if bias then d += j.p end local J = K1 * d.x + K2 * d.y + K3 * d.z
			av += J * a.im bv -= J * b.im local c = cross(r1, J) aw += a.I * c.x + a.J * c.y + a.K * c.z c = cross(r2, J) bw -= b.I * c.x + b.J * c.y + b.K * c.z
		end
		a.v, b.v = av, bv
	end
	for i = 1, j.n_l do local o = j.l[i] local v = o.imp + o.inv * (dot(o.ax, bw - aw) + (if bias then o.rhs else 0)) v = if o.side > 0 then max(0, v) else min(0, v) local q = v - o.imp o.imp = v aw += o.u * q bw -= o.w * q end
	a.w, b.w = aw, bw
end

-- ---------------------------------------------------------------- KSZTAŁTY I STYKI
local function near(a, ha: number, b, hb: number)
	local d, aa, ba = a.w - b.w, a.ax, b.ax local e, f, g = dot(aa, ba), dot(d, aa), dot(d, ba) local D = 1 - e * e local s = if D > 1e-5 then clamp((e * g - f) / D, -ha, ha) else 0 local t = clamp(g + e * s, -hb, hb) s = clamp(e * t - f, -ha, ha) return a.w + aa * s, b.w + ba * t, s
end
local function sup(c, n: vector): number if c.half then local s = c.b.s return abs(dot(s.A, n)) * c.half.x + abs(dot(s.B, n)) * c.half.y end return c.r end
local function touching(out, a, b, k, n: vector, d: number, p: vector) if d <= 0.02 then table.insert(out, { a = a.b.s, b = b.b and b.b.s, n = n, d = d, p = p, key = a.id * 65536 + b.id * 4 + k, mu = (a.f + b.f) / 2, n1 = 0, n2 = 0 }) end end
local function caps(out, a, b) local p, q = near(a, a.h, b, b.h) local d = p - q local l = magnitude(d) if l < 1e-6 then return end local n = d / l local g = l - a.r - b.r touching(out, a, b, 0, n, g, q + n * (b.r + g / 2)) end
local function plank(out, a, b) -- długa, płaska narta: o odległości decyduje szerokość i grubość w danym kierunku
	local ha, hb = if a.half then a.half.z else a.h, if b.half then b.half.z else b.h local p0, q0, s0 = near(a, ha, b, hb) local dd, best, n = p0 - q0, -1e9, nil
	local function try(v: vector) local l = magnitude(v) if l < 1e-5 then return end v /= l local g = dot(dd, v) if g < 0 then v = -v g = -g end local e = g - sup(a, v) - sup(b, v) if e > best then best, n = e, v end end
	try(dd) if a.half then try(a.b.s.A) try(a.b.s.B) end if b.half then try(b.b.s.A) try(b.b.s.B) end if not n then return end local sa, sb = sup(a, n), sup(b, n)
	local function put(s, k) local p = a.w + a.ax * s local q = b.w + b.ax * clamp(dot(p - b.w, b.ax), -hb, hb) local d = dot(p - q, n) - sa - sb touching(out, a, b, k, n, d, q + n * (sb + d / 2)) end
	if a.half and b.half and abs(dot(a.ax, b.ax)) > 0.9 then local off = dot(b.w - a.w, a.ax) local lo, hi = max(-ha, off - hb), min(ha, off + hb) if hi > lo then put(lo, 1) put(hi, 2) return end end put(s0, 0)
end
local function post(out, a, c) -- pionowy słup, pień albo skała
	local h, r = if a.half then a.half.z else a.h, if a.half then 0.03 else a.r local top, x, z = c.w.y + c.hh, a.ax.x, a.ax.z local q = x * x + z * z local s = if q > 1e-6 then clamp(-((a.w.x - c.w.x) * x + (a.w.z - c.w.z) * z) / q, -h, h) else 0
	for k = 0, 2 do
		local p = a.w + a.ax * (if k == 0 then -h elseif k == 1 then h else s) local dx, dz = p.x - c.w.x, p.z - c.w.z local l = max(1e-6, sqrt(dx * dx + dz * dz)) local side, up, n, d = l - c.r, p.y - top, nil, nil
		if up > 0 and side > 0 then local g = sqrt(up * up + side * side) n = create(dx / l * side / g, up / g, dz / l * side / g) d = g - r elseif up > side then n = create(0, 1, 0) d = up - r else n = create(dx / l, 0, dz / l) d = side - r end touching(out, a, c, k, n, d, p - n * r)
	end
end
local function soft(f: number, z: number, dt: number) local w = f * 2 * PI local e = w / (dt * w + 2 * z) local i = 1 / (dt * e) - 1 return e, 1 / (1 + i * i / ((1 + i) * 4 * z * z)) end

local World = {} World.__index = World
function World.new(g) return setmetatable({ g = vec(g), timestep = 1 / 60, integrationParameters = {}, B = {}, J = {}, C = {}, S = {}, cache = {}, n = 0 }, World) end
function World.createRigidBody(w, d) local b = setmetatable({ m = d.m, c = vec(d.c), I = vec(d.I) }, Body) local s = { parts = { b }, qx = 0, qy = 0, qz = 0, qw = 1, x = zero, v = zero, w = zero } b.s = s build(s) table.insert(w.B, b) table.insert(w.S, s) return b end
function World.createCollider(w, d, b) w.n += 1 d.b, d.id = b, w.n table.insert(w.C, d) w.pairs = nil return d end
function World.removeCollider(w, c) local i = table.find(w.C, c) if i then table.remove(w.C, i) end w.pairs = nil end
function World.createImpulseJoint(w, d, a, b)
	if d.t == "fixed" then local s, old = b.s, a.s for _, p in old.parts do table.insert(s.parts, p) end a.s = s build(s) for _, j in w.J do if j.a == old then j.a = s end if j.b == old then j.b = s end end table.remove(w.S, table.find(w.S, old) :: number) return { fixed = true } end
	local j = setmetatable({ t = d.t, a = a.s, b = b.s, p1 = d.a, p2 = d.b, A = vec(d.a), B = vec(d.b), fx = 0, fy = 0, fz = 0, fw = 1, M = {}, L = {}, m = {}, l = {}, h1 = {}, h2 = {}, n_l = 0, rest = d.rest, k = d.k, c = d.c, imp = 0 }, Joint)
	for i = 1, 3 do j.M[i] = { t = 0, v = 0, s = 0, d = 0, f = 0 } j.m[i] = { on = false } j.l[i] = {} end j.handle = j j.rawSet = { jointSetLimits = function(_, h, k, lo, hi) lim(h, k - 2, lo, hi) end } table.insert(w.J, j) return j
end
function World.removeImpulseJoint(w, j) local i = table.find(w.J, j) if i then table.remove(w.J, i) end end

local function contacts(w, dt: number)
	local C = w.C if not w.pairs then
		local P = {} for i = 1, #C do for k = i + 1, #C do local a, b = C[i], C[k] if (a.b or b.b) and not (a.b and b.b and a.b.s == b.b.s) and bit32.band(bit32.rshift(a.g, 16), b.g, 0xffff) ~= 0 and bit32.band(bit32.rshift(b.g, 16), a.g, 0xffff) ~= 0 then table.insert(P, if a.b then { a, b } else { b, a }) end end end w.pairs = P
	end
	for _, c in C do if c.b then local s = c.b.s local p = c.c - s.c c.w = s.x + s.A * p.x + s.B * p.y + s.C * p.z c.ax = if c.half then s.C else s.B else c.w = c.c end end local out = {}
	for _, pr in w.pairs do local a, b = pr[1], pr[2] local d = a.w - b.w if b.hh then if sqrt(d.x * d.x + d.z * d.z) < a.R + b.r + 0.1 then post(out, a, b) end else local r = a.R + b.R + 0.03 if dot(d, d) < r * r then if a.half or b.half then plank(out, a, b) else caps(out, a, b) end end end end
	local old, now = w.cache, {} for _, c in out do
		c.imp = old[c.key] or 0 c.e, c.soft = soft(if c.b then 30 else 60, 10, dt) c.x0 = c.a.x c.y0 = c.b and c.b.x local n = c.n local t = cross(n, if abs(n.x) > 0.7 then create(0, 1, 0) else create(1, 0, 0)) t /= magnitude(t)
		local r1, r2 = c.p - c.a.x, c.b and c.p - c.b.x local function row(v) local a, b = c.a, c.b local x = cross(r1, v) local u = a.I * x.x + a.J * x.y + a.K * x.z local m, y, q = a.im + dot(u, x), zero, zero if b then y = cross(r2, v) q = b.I * y.x + b.J * y.y + b.K * y.z m += b.im + dot(q, y) end return { n = v, x = x, u = u, y = y, w = q, inv = 1 / m, t = 0 } end
		c.N, c.T, c.U = row(n), row(t), row(cross(n, t))
	end w.cache = now w.K = out return out
end
local function push(c, k, q: number) local a, b = c.a, c.b a.v += k.n * (q * a.im) a.w += k.u * q if b then b.v -= k.n * (q * b.im) b.w -= k.w * q end end
local function rel(c, k): number local a, b = c.a, c.b local d = dot(k.n, a.v) + dot(k.x, a.w) if b then d -= dot(k.n, b.v) + dot(k.y, b.w) end return d end
local function touch(c, bias: boolean)
	if not bias then local m = c.mu * c.imp for i = 1, 2 do local k = if i == 1 then c.T else c.U local t = clamp(k.t - k.inv * rel(c, k), -m, m) push(c, k, t - k.t) k.t = t end end
	local t = max(0, (if bias then c.soft else 1) * (c.imp - c.N.inv * (rel(c, c.N) + (if bias then c.rhs else c.rhs0)))) push(c, c.N, t - c.imp) c.imp = t
end

function World.step(w)
	local dt = w.timestep / SUB local g, B, J, K = w.g * dt, w.S, w.J, contacts(w, dt)
	for _ = 1, SUB do
		for _, s in B do s.v += g end for _, j in J do ready(j, dt) end
		for _, c in K do local mv = c.a.x - c.x0 if c.b then mv -= c.b.x - c.y0 end local d = c.d + dot(mv, c.n) c.rhs0 = max(0, d) / dt c.rhs = c.rhs0 + clamp((d + 0.005) * c.e, -MAXC, 0) push(c, c.N, c.imp) end
		for _ = 1, ITER do for _, j in J do solve(j, true) end for _, c in K do touch(c, true) end end
		for _, s in B do
			s.x += s.v * dt local w, x, y, z, q = s.w * (dt * 0.5), s.qx, s.qy, s.qz, s.qw local a, b, c = w.x, w.y, w.z local nx, ny, nz, nw = x + a * q + b * z - c * y, y + b * q + c * x - a * z, z + c * q + a * y - b * x, q - a * x - b * y - c * z
			local l = 1 / sqrt(nx * nx + ny * ny + nz * nz + nw * nw) nx *= l ny *= l nz *= l nw *= l s.qx, s.qy, s.qz, s.qw = nx, ny, nz, nw s.A, s.B, s.C = cols(nx, ny, nz, nw)
		end
		for _, j in J do solve(j, false) end for _, c in K do touch(c, false) end
	end
	for _, c in K do w.cache[c.key] = c.imp end for _, s in B do sync(s) end
end

-- ---------------------------------------------------------------- INTERFEJS JAK W RAPIERZE
local Col = {} Col.__index = Col
function Col.setTranslation(c, x, y, z) c.c = create(x, y, z) return c end function Col.setDensity(c) return c end function Col.setFriction(c, f) c.f = f return c end function Col.setRestitution(c) return c end function Col.setRestitutionCombineRule(c) return c end function Col.setCollisionGroups(c, g) c.g = bit32.band(g, 0xffffffff) return c end
local function col(o) o.c = zero o.f = 0.5 o.g = 0xffffffff return setmetatable(o, Col) end
local Desc = {} Desc.__index = Desc
function Desc.setAdditionalMassProperties(d, m, c, I) d.m, d.c, d.I = m, c, I return d end function Desc.setCanSleep(d) return d end function Desc.setLinearDamping(d) return d end function Desc.setAngularDamping(d) return d end
S.default = {
	init = function() end, World = World, CoefficientCombineRule = { Min = 1 }, MotorModel = { ForceBased = 1 }, SphericalImpulseJoint = { prototype = Joint },
	RigidBodyDesc = { dynamic = function() return setmetatable({}, Desc) end },
	ColliderDesc = { capsule = function(_, h, r) return col({ h = h, r = r, R = h + r }) end, cuboid = function(_, x, y, z) return col({ half = create(x, y, z), r = 0, h = 0, R = sqrt(x * x + y * y + z * z) }) end, cylinder = function(_, hh, r) return col({ hh = hh, r = r, R = 1e9, h = 0 }) end },
	JointData = { spherical = function(_, a, b) return { t = "ball", a = a, b = b } end, revolute = function(_, a, b) return { t = "hinge", a = a, b = b } end, fixed = function() return { t = "fixed" } end, generic = function(_, a, b) return { t = "free", a = a, b = b } end, spring = function(_, rest, k, c, a, b) return { t = "spring", rest = rest, k = k, c = c, a = a, b = b } end },
}
S.setQuality = function(sub, it) SUB, ITER = sub, it end
return S
