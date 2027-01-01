--!native
--!optimize 2
-- Świat jednej trasy dla fizyki: ten sam teren, rodzaje śniegu, skocznie, przeszkody i siatki co w grze internetowej (dane zapisuje roblox/tools/export.mjs).
local JS = require(script.Parent.JS) local Blob = require(script.Parent.Blob) local rampProfile, bumpAt = require(script.Parent.props).rampProfile, require(script.Parent.snowmap).bumpAt
local arr = JS.arr local floor, sqrt, abs, sin, cos, min, max, clamp = math.floor, math.sqrt, math.abs, math.sin, math.cos, math.min, math.max, math.clamp
local function list(t: { any }): any local n = #t local o = { length = n } for i = 1, n do o[i - 1] = t[i] end return arr(o) end

-- Oś trasy: przebieg, wysokość i szerokość w funkcji odległości.
local Path = {} Path.__index = Path
local function at(a: { number }, d: number, d0: number): number local f = clamp(d - d0, 0, #a - 1.001) local i = floor(f) local p = a[i + 1] return p + (a[i + 2] - p) * (f - i) end
function Path.x(s, d) return at(s.cx, d, s.d0) end
function Path.y(s, d) return at(s.el, d, s.d0) end
function Path.half(s, d) return at(s.hw, d, s.d0) end
function Path.dx(s, d) return (at(s.cx, d + 1.5, s.d0) - at(s.cx, d - 1.5, s.d0)) / 3 end
function Path.slope(s, d) return (at(s.el, d - 2, s.d0) - at(s.el, d + 2, s.d0)) / 4 end
function Path.yaw(s, d) return -math.atan(s:dx(d)) end
function Path.closest(s, x, d) local R = s.routes if R.length < 2 then return s end local b, m = nil, 1e9 for i = 0, R.length - 1 do local r = R[i] local t = abs(x - r:x(d)) - r:half(d) if t < m then m = t b = r end end return b end

local Terrain = {} Terrain.__index = Terrain
--- Komórka siatki pod punktem: indeks lewego górnego rogu (od 1) i położenie w komórce.
local function cell(T, x: number, z: number): (number, number, number, number)
	local cr, off, nc = T.cr, T.off, T.nc local fr = clamp((-z - T.d0) / T.ds, 0, T.nr - 1.001) local r = floor(fr) local t = fr - r local o = x - (cr[r + 1] + (cr[r + 2] - cr[r + 1]) * t) local m = T.max local oc = clamp(o, -m, m - 0.01)
	local c = T.lut[floor((oc + m) * T.lk) + 1] while c < nc - 2 and off[c + 2] <= oc do c += 1 end
	return r * nc + c + 1, (oc - off[c + 1]) / (off[c + 2] - off[c + 1]), t, o
end
Terrain.cell = cell
function Terrain.height(T, x, z) local i, u, t = cell(T, x, z) local h, j = T.h, i + T.nc local y = if u + t <= 1 then h[i] + u * (h[i + 1] - h[i]) + t * (h[j] - h[i]) else h[j + 1] + (1 - u) * (h[j] - h[j + 1]) + (1 - t) * (h[i + 1] - h[j + 1]) local ru = T.ru[i] if ru + T.ru[i + 1] + T.ru[j] + T.ru[j + 1] > 0 then T:sample(x, z, T.tmp) return T.tmp.h end return y end
local bump = { b = 0, bx = 0, bz = 0 }
function Terrain.sample(T, x, z, out)
	local i, u, t, o = cell(T, x, z) local h, j = T.h, i + T.nc local a, b, e, f = (1 - u) * (1 - t), u * (1 - t), (1 - u) * t, u * t
	out.h = if u + t <= 1 then h[i] + u * (h[i + 1] - h[i]) + t * (h[j] - h[i]) else h[j + 1] + (1 - u) * (h[j] - h[j + 1]) + (1 - t) * (h[i + 1] - h[j + 1])
	local A = T.nx local X = A[i] * a + A[i + 1] * b + A[j] * e + A[j + 1] * f A = T.ny local Y = A[i] * a + A[i + 1] * b + A[j] * e + A[j + 1] * f A = T.nz local Z = A[i] * a + A[i + 1] * b + A[j] * e + A[j + 1] * f
	local L = 1 / sqrt(X * X + Y * Y + Z * Z) X *= L Y *= L Z *= L out.o = o out.d = -z
	A = T.pw out.pw = A[i] * a + A[i + 1] * b + A[j] * e + A[j + 1] * f A = T.ic out.ic = A[i] * a + A[i + 1] * b + A[j] * e + A[j + 1] * f A = T.ru local ru = A[i] * a + A[i + 1] * b + A[j] * e + A[j + 1] * f out.ru = ru
	if ru > 0.02 then bumpAt(x, z, ru, bump) out.h += bump.b local gx, gz = -X / Y + bump.bx, -Z / Y + bump.bz local l = 1 / sqrt(gx * gx + 1 + gz * gz) X = -gx * l Y = l Z = -gz * l end
	out.nx = X out.ny = Y out.nz = Z return out
end

local World = {} World.__index = World
local NONE = list({})
--- `meta`, `blob`: rozpakowane dane trasy. `mode`: freeride, trick albo slalom.
function World.new(meta: any, blob: buffer, mode: string?): any
	local G, n = meta.grid, 0 local function f(k: string, s: number?): { number } local a = Blob.get(blob, G[k]) if s then for i = 1, #a do a[i] *= s end end return a end
	local T = setmetatable({ nc = G.nc, nr = G.nr, ds = G.ds, d0 = G.d0, off = f("off"), cr = f("cr"), pw = f("pw", 1 / 255), ic = f("ic", 1 / 255), ru = f("ru", 1 / 255), ao = f("ao", 1 / 255), vis = f("vis", 1 / 255), lamp = f("lamp", 1 / 120), tmp = {} }, Terrain) :: any
	local nc, nr, off, cr, ds = T.nc, T.nr, T.off, T.cr, T.ds n = nc * nr T.max = off[nc]
	local h = Blob.get(blob, G.h) for r = 0, nr - 1 do local left = 0 for c = 1, nc do local i = r * nc + c left += h[i] h[i] = left + (if r > 0 then h[i - nc] else 0) end end for i = 1, n do h[i] *= 0.001 end T.h = h -- suma różnic w wierszu i kolumnie
	local N = 2048 T.lk = N / (T.max * 2) local lut, c = table.create(N + 1, 0), 0 for i = 0, N do local v = -T.max + (i / N) * T.max * 2 while c < nc - 2 and off[c + 2] <= v do c += 1 end lut[i + 1] = c end T.lut = lut
	local nx, ny, nz = table.create(n, 0), table.create(n, 0), table.create(n, 0)
	for r = 0, nr - 1 do local r0, r1 = max(0, r - 1), min(nr - 1, r + 1) local bx, bz = cr[r1 + 1] - cr[r0 + 1], -(r1 - r0) * ds
		for q = 0, nc - 1 do local c0, c1 = max(0, q - 1), min(nc - 1, q + 1) local i = r * nc + q + 1 local ax, ay, by = off[c1 + 1] - off[c0 + 1], h[r * nc + c1 + 1] - h[r * nc + c0 + 1], h[r1 * nc + q + 1] - h[r0 * nc + q + 1] local X, Y, Z = ay * bz, -ax * bz, ax * by - ay * bx local L = 1 / sqrt(X * X + Y * Y + Z * Z) nx[i] = X * L ny[i] = Y * L nz[i] = Z * L end end
	T.nx = nx T.ny = ny T.nz = nz
	local C = meta.course local function path(p: any): any return setmetatable({ len = C.len, d0 = C.d0, d1 = C.d1, cx = Blob.get(blob, p.cx), el = Blob.get(blob, p.el), hw = Blob.get(blob, p.hw) }, Path) end
	local course = path(C.act) course.main = path(C.main) course.routes = list({ course }) if C.routes then local R = {} for _, p in C.routes do R[#R + 1] = path(p) end course.routes = list(R) end for i = 0, course.routes.length - 1 do course.routes[i].routes = course.routes end
	local W = setmetatable({ terrain = T, course = course, cells = {}, meta = meta, blob = blob, nets = list(meta.nets or {}), ramps = list({}), rampIdx = {}, resort = C.routes ~= nil }, World) :: any
	local O = Blob.get(blob, meta.obst.v) local K, msg = Blob.get(blob, meta.obst.k), meta.obst.msg for i = 0, meta.obst.n - 1 do W:obstacle({ x = O[i * 4 + 1], z = O[i * 4 + 2], r = O[i * 4 + 3], top = O[i * 4 + 4], msg = msg[K[i * 2 + 1] + 1], tree = K[i * 2 + 2] == 1 }) end
	W:setMode(mode or "trick") return W
end
function World.obstacle(W, o) for i = floor((o.x - o.r - 2) / 8), floor((o.x + o.r + 2) / 8) do for j = floor((o.z - o.r - 2) / 8), floor((o.z + o.r + 2) / 8) do local k = i * 100003 + j local c = W.cells[k] if not c then c = arr({ length = 0 }) W.cells[k] = c end c[c.length] = o c.length += 1 end end end
function World.near(W, x, z) return W.cells[floor(x / 8) * 100003 + floor(z / 8)] or NONE end
function World.setMode(W, mode: string)
	local M = W.meta.modes[mode] W.mode = mode W.ramps = list(M.ramps) W.rampIdx = {} for _, r in M.ramps do r.sin = sin(r.yaw) r.cos = cos(r.yaw) for k = floor((r.d - 4) / 20), floor((r.d + r.L + 4) / 20) do local L = W.rampIdx[k] if not L then L = {} W.rampIdx[k] = L end L[#L + 1] = r end end
	W.crystals = {} for i, c in M.crystals or {} do W.crystals[i] = { x = c[1], y = c[2], z = c[3], got = false } end W.gates = M.gates
end
local function rampHit(W, x: number, z: number, out: any): number
	local L = W.rampIdx[floor(-z / 20)] if not L then return 0 end
	for _, r in L do local dx, dz, s, c = x - r.x, z - r.z, r.sin, r.cos local u, v = -s * dx - c * dz, c * dx - s * dz if u < 0 or u > r.L or abs(v) > r.W / 2 + 0.7 then continue end local h = rampProfile(r, u, v) if h > 0 then if out then out.ramp = r out.u = u out.v = v end return h end end return 0
end
function World.rampAt(W, x, z, out) return rampHit(W, x, z, out) end
function World.ground(W, x, z, out)
	W.terrain:sample(x, z, out) out.ramp = nil local add = rampHit(W, x, z, out) out.add = add local c = W.course if W.resort then local q = c:closest(x, -z) out.o = x - q:x(-z) out.w = q:half(-z) else out.w = c:half(-z) end
	if add > 0 then
		local r, e, u, v = out.ramp, 0.12, out.u, out.v out.pw = 0 out.ic = 0 out.ru = 0 out.h += add + (if r.box then 0 else min(add, 0.015)) local u0, u1 = max(0, u - e), min(r.L, u + e) local g, s, k = (rampProfile(r, u1, v) - rampProfile(r, u0, v)) / (u1 - u0), r.sin, r.cos
		local m = if r.steep then 3 else 0.25 local q = if r.box then 0 else clamp((rampProfile(r, u, v + 0.06) - rampProfile(r, u, v - 0.06)) / 0.12, -m, m) local gx, gz = -out.nx / out.ny - s * g + k * q, -out.nz / out.ny - k * g - s * q local l = 1 / sqrt(gx * gx + 1 + gz * gz) out.nx = -gx * l out.ny = l out.nz = -gz * l
	end
	return out
end
function World.height(W, x, z) return W.terrain:height(x, z) + rampHit(W, x, z, nil) end
--- Zebrane kryształy w zasięgu narciarza.
function World.collect(W, p): { any } local o = {} for _, c in W.crystals do if c.got or abs(c.z - p.z) > 2.4 then continue end local dx, dy, dz = c.x - p.x, c.y - p.y - 0.9, c.z - p.z if dx * dx + dy * dy * 0.6 + dz * dz < 4.4 then c.got = true o[#o + 1] = c end end return o end
return World
