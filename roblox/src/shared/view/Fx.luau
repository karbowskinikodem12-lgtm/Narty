--!native
--!optimize 2
-- Śnieg w powietrzu, ślady nart, padający śnieg i pęd powietrza. Gra podaje te same cząstki, co w przeglądarce, a tu łączą się w garście, które Roblox rysuje na karcie graficznej.
local Mesh = require(script.Parent.Mesh) local K = Mesh.K local V3, CF = Vector3.new, CFrame.new local min, max, sqrt = math.min, math.max, math.sqrt
local Fx = { home = nil :: any, rich = false } -- `rich`: poziom Ultra, więcej i gęstszy śnieg
local PUFF, DOT = "rbxasset://textures/particles/smoke_main.dds", "rbxasset://textures/particles/sparkles_main.dds"
local function host(name: string): any local p = Instance.new("Part") :: any p.Name = name p.Size = V3(1, 1, 1) p.Transparency = 1 Mesh.still(p) p.CFrame = CFrame.identity p.Parent = Fx.home return p end
local function seq(...) local o = {} for _, q in { ... } do o[#o + 1] = NumberSequenceKeypoint.new(q[1], q[2], q[3] or 0) end return NumberSequence.new(o) end

-------------------------------------------------------------------- PYŁ SPOD NART
local Spray = {} Spray.__index = Spray Fx.Spray = Spray
local KIND = { [0] = { tex = PUFF, drag = 2.6, g = 3, spin = 40, spread = 14 }, { tex = DOT, drag = 0.35, g = 9.2, spin = 300, spread = 12 }, { tex = DOT, drag = 0.35, g = 9.2, spin = 400, spread = 12 } }
function Spray.new(n: number): any
	local s = setmetatable({ q = {}, n = 0, pool = {}, at = {}, part = nil, cap = n, col = ColorSequence.new(Color3.new(1, 1, 1)), u = { uUp = { value = { set = function() end } } } }, Spray) :: any s.part = host("spray")
	for k = 0, 2 do local L = {} s.pool[k] = L s.at[k] = 0 for i = 1, if k == 0 then 60 else 20 do local a = Instance.new("Attachment") a.Parent = s.part local e = Instance.new("ParticleEmitter") :: any e.Enabled = false e.Rate = 0 e.Texture = KIND[k].tex e.Drag = KIND[k].drag e.Acceleration = V3(0, -KIND[k].g * K, 0) e.EmissionDirection = Enum.NormalId.Top e.SpreadAngle = Vector2.new(KIND[k].spread, KIND[k].spread) e.Rotation = NumberRange.new(0, 360) e.RotSpeed = NumberRange.new(-KIND[k].spin, KIND[k].spin) e.LightInfluence = 1 e.LightEmission = if k == 0 then 0.08 else 0.35 e.ZOffset = 0.4 e.Parent = a L[i] = { a = a, e = e } end end return s
end
--- Jedna cząstka: miejsce i prędkość w metrach, średnica, czas życia, krycie, rodzaj (0 pył, 1 grudki, 2 lód).
function Spray.emit(s, x, y, z, vx, vy, vz, size, life, alpha, kind) local n = s.n local lim = if Fx.rich then 440 else 260 if n >= lim then n = math.random(0, lim - 1) else s.n = n + 1 end local o = s.q[n + 1] if not o then o = {} s.q[n + 1] = o end o[1] = x o[2] = y o[3] = z o[4] = vx o[5] = vy o[6] = vz o[7] = size o[8] = life o[9] = alpha o[10] = kind or 0 end
function Spray.chip(s, g, x, y, z, vx, vy, vz, size, power)
	local pw, ic, ru = g and g.pw or 0, g and g.ic or 0, g and g.ru or 0 local r = math.random() local k = if r < ic * 0.75 then 2 elseif r < ic * 0.75 + (0.34 + 0.3 * ru) * (1 - 0.72 * pw) * (1 - ic) then 1 else 0
	if k == 0 then s:emit(x, y, z, vx, vy, vz, size * (0.8 + 0.6 * pw) * (1 - 0.5 * ic), 0.4 + math.random() * (0.5 + 1.1 * pw), (0.24 + 0.1 * pw) * (1 - 0.6 * ic), 0) else local q = math.random() s:emit(x, y, z, vx * 1.15, vy * 1.15 + 0.4 * power, vz * 1.15, if k == 2 then 0.012 + 0.018 * q else 0.02 + (0.035 + 0.05 * ru) * q * q, 0.35 + math.random() * 0.45, 0.95, k) end
end
function Spray.burst(s, p, n, power, size, g) size = size or 0.5 n = n * (1 + 0.6 * (g and g.pw or 0)) for _ = 1, n do local a, q, l = math.random() * 6.28, power * (0.3 + math.random()), 0.15 + math.random() * 0.4 local c, d = math.cos(a), math.sin(a) s:chip(g, p.x + c * l, p.y + 0.05, p.z + d * l, c * q, math.random() * power * 0.8 + 0.4, d * q, size * (0.5 + math.random()), 1) end end
--- Cząstki z tej klatki: sąsiednie łączą się po kilka i wylatują jednym emiterem ze średnią prędkością.
function Spray.update(s, dt, env)
	local n = s.n if n == 0 then return end s.n = 0 local col = env.snowCol if col then s.col = ColorSequence.new(col) end
	local by = { [0] = {}, {}, {} } for i = 1, n do local o = s.q[i] local L = by[o[10]] L[#L + 1] = o end
	for k = 0, 2 do local L = by[k] local m = #L if m == 0 then continue end table.sort(L, function(a, b) return a[7] < b[7] end) local groups = min((if k == 0 then 12 else 4) * (if Fx.rich then 1.75 else 1) // 1, m) local per = m / groups
		for q = 0, groups - 1 do local a, b = math.floor(q * per) + 1, math.floor((q + 1) * per) local c = b - a + 1 if c < 1 then continue end local x, y, z, vx, vy, vz, size, life, al = 0, 0, 0, 0, 0, 0, 0, 0, 0 for i = a, b do local o = L[i] x += o[1] y += o[2] z += o[3] vx += o[4] vy += o[5] vz += o[6] size += o[7] life += o[8] al += o[9] end local w = 1 / c vx *= w vy *= w vz *= w size *= w life *= w al *= w
			local v = sqrt(vx * vx + vy * vy + vz * vz) local o = L[math.random(a, b)] local i = s.at[k] % #s.pool[k] + 1 s.at[k] = i local P = s.pool[k][i] local up = if v > 0.05 then V3(vx, vy, vz) / v else V3(0, 1, 0) local side = if math.abs(up.Y) < 0.95 then V3(0, 1, 0):Cross(up).Unit else V3(0, 0, 1):Cross(up).Unit P.a.CFrame = CFrame.fromMatrix(V3((x * w + o[1]) / 2, (y * w + o[2]) / 2, (z * w + o[3]) / 2) * K, side, up)
			local e = P.e local S = size * K e.Color = s.col e.Speed = NumberRange.new(v * 0.7 * K, v * 1.25 * K) e.Lifetime = NumberRange.new(life * 0.7, life * 1.25) if k == 0 then e.Size = seq({ 0, S * 0.5 }, { 0.3, S * 1.5, S * 0.3 }, { 1, S * 2.5, S * 0.5 }) local t = 1 - min(0.9, al * 1.5) e.Transparency = seq({ 0, 1 }, { 0.06, t }, { 0.4, t + (1 - t) * 0.5 }, { 1, 1 }) else e.Size = seq({ 0, max(0.07, S * 1.3) }, { 1, max(0.04, S * 0.8) }) e.Transparency = seq({ 0, 0.05 }, { 0.75, 0.1 }, { 1, 1 }) end e:Emit(c) end end
end

-------------------------------------------------------------------- ŚLADY POZOSTAŁYCH NARCIARZY
-- Śnieg pod nartami gracza rozcina `Cut`, na podstawie położenia nart, więc jego „ślad" jest tu pusty i tylko przekazuje polecenie czyszczenia.
Fx.surf = nil :: any Fx.cut = nil :: any Fx.look = nil :: any
local Own = {} Own.__index = Own for _, k in { "add", "lift", "imprint", "own", "light", "dispose" } do (Own :: any)[k] = function() end end function Own.clear() if Fx.cut then Fx.cut:clear() end end
local Track = {} Track.__index = Track Fx.Track = Track
function Track.light() end
--- Ślad pozostałych narciarzy: prosta wstęga, która znika po 20 sekundach, bo tyle pozwala Roblox.
function Track.new(_, n: number?): any
	if (n or 0) >= 900 then return setmetatable({}, Own) end
	local p = host("track") local a, b = Instance.new("Attachment"), Instance.new("Attachment") a.Parent = p b.Parent = p local t = Instance.new("Trail") :: any t.Attachment0 = a t.Attachment1 = b t.Enabled = false t.Lifetime = 20 t.MinLength = 0.5 t.FaceCamera = false t.LightInfluence = 1 t.LightEmission = 0 t.Color = ColorSequence.new(Color3.fromRGB(148, 170, 200)) t.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.74), NumberSequenceKeypoint.new(0.8, 0.8), NumberSequenceKeypoint.new(1, 1) }) t.Parent = p return setmetatable({ p = p, a = a, b = b, t = t, on = false }, Track)
end
function Track.add(s, x, y, z, sx, sy, sz, w, alpha) local L = Fx.look local c, d = V3(x, (if L then min(y, L:base(x, z) + 0.02) else y) + 0.012, z) * K, V3(sx, sy, sz) * (min(w, 0.5) * 0.5 * K) s.a.Position = c - d s.b.Position = c + d if not s.on then s.on = true s.t.Enabled = true end end
function Track.lift(s) if s.on then s.on = false s.t.Enabled = false end end
function Track.clear(s) s:lift() s.t:Clear() end
function Track.imprint() end function Track.own() end
function Track.dispose(s) s.p:Destroy() end

-------------------------------------------------------------------- PADAJĄCY ŚNIEG I PĘD POWIETRZA
local Snow = {} Snow.__index = Snow Fx.Snow = Snow
function Snow.new(): any local p = host("snowfall") p.Size = V3(44, 1, 44) * K local e = Instance.new("ParticleEmitter") :: any e.Texture = DOT e.EmissionDirection = Enum.NormalId.Bottom e.Rate = 0 e.Lifetime = NumberRange.new(5, 7) e.Size = NumberSequence.new(0.16) e.LightInfluence = 1 e.Transparency = NumberSequence.new(0.15) e.Parent = p return setmetatable({ p = p, e = e }, Snow) end
function Snow.update(s, dt, env, cam) local w = env.w local on = w.snow > 0.01 if s.e.Enabled ~= on then s.e.Enabled = on end if not on then return end local c = cam.position s.p.CFrame = CF(V3(c.x - w.wind * 9, c.y + 13, c.z - w.wind * 4) * K) s.e.Rate = math.floor((if Fx.rich then 1000 else 620) * min(1, w.snow)) local v = (2.6 + w.wind * 2.4) * K s.e.Speed = NumberRange.new(v * 0.8, v * 1.2) s.e.Acceleration = V3(w.wind * 2.2, 0, w.wind * 0.8) * K end
--- Drobiny śniegu, które przy dużej prędkości mijają kamerę smugami.
local Gust = {} Gust.__index = Gust Fx.Gust = Gust
function Gust.new(): any local p = host("gust") p.Size = V3(15, 8, 1) * K local e = Instance.new("ParticleEmitter") :: any e.Texture = DOT e.Orientation = Enum.ParticleOrientation.VelocityParallel e.EmissionDirection = Enum.NormalId.Back e.Rate = 0 e.Lifetime = NumberRange.new(0.5, 0.7) e.Size = NumberSequence.new(0.09) e.Squash = NumberSequence.new(3) e.LightInfluence = 1 e.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.2, 0.55), NumberSequenceKeypoint.new(1, 0.8) }) e.Parent = p return setmetatable({ p = p, e = e }, Gust) end
function Gust.update(s, dt, k, vel, env, cam) local on = k > 0.02 if s.e.Enabled ~= on then s.e.Enabled = on end if not on then return end local v = sqrt(vel.x ^ 2 + vel.y ^ 2 + vel.z ^ 2) if v < 1 then return end local d, c = V3(vel.x, vel.y, vel.z) / v, cam.position local at = (V3(c.x, c.y, c.z) + d * 20) * K s.p.CFrame = CFrame.lookAt(at, at + d) s.e.Speed = NumberRange.new(v * 0.05 * K, v * 0.2 * K) s.e.Rate = math.floor(k * 150) s.e.Lifetime = NumberRange.new(20 / v, 26 / v) end
return Fx
