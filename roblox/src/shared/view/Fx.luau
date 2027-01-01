--!native
--!optimize 2
-- Śnieg w powietrzu, ślady nart, padający śnieg i pęd powietrza. Gra podaje te same cząstki, co w przeglądarce, a tu łączą się w garście, które Roblox rysuje na karcie graficznej.
local Mesh = require(script.Parent.Mesh) local K = Mesh.K local V3, CF = Vector3.new, CFrame.new local min, max, sqrt = math.min, math.max, math.sqrt
local Fx = { home = nil :: any }
local PUFF, DOT = "rbxasset://textures/particles/smoke_main.dds", "rbxasset://textures/particles/sparkles_main.dds"
local function host(name: string): any local p = Instance.new("Part") :: any p.Name = name p.Size = V3(1, 1, 1) p.Transparency = 1 Mesh.still(p) p.CFrame = CFrame.identity p.Parent = Fx.home return p end
local function seq(...) local o = {} for _, q in { ... } do o[#o + 1] = NumberSequenceKeypoint.new(q[1], q[2], q[3] or 0) end return NumberSequence.new(o) end

-------------------------------------------------------------------- PYŁ SPOD NART
local Spray = {} Spray.__index = Spray Fx.Spray = Spray
local KIND = { [0] = { tex = PUFF, drag = 2.6, g = 3, spin = 40, spread = 14 }, { tex = DOT, drag = 0.35, g = 9.2, spin = 300, spread = 12 }, { tex = DOT, drag = 0.35, g = 9.2, spin = 400, spread = 12 } }
function Spray.new(n: number): any
	local s = setmetatable({ q = {}, n = 0, pool = {}, at = {}, part = nil, cap = n, col = ColorSequence.new(Color3.new(1, 1, 1)), u = { uUp = { value = { set = function() end } } } }, Spray) :: any s.part = host("spray")
	for k = 0, 2 do local L = {} s.pool[k] = L s.at[k] = 0 for i = 1, if k == 0 then 36 else 12 do local a = Instance.new("Attachment") a.Parent = s.part local e = Instance.new("ParticleEmitter") :: any e.Enabled = false e.Rate = 0 e.Texture = KIND[k].tex e.Drag = KIND[k].drag e.Acceleration = V3(0, -KIND[k].g * K, 0) e.EmissionDirection = Enum.NormalId.Top e.SpreadAngle = Vector2.new(KIND[k].spread, KIND[k].spread) e.Rotation = NumberRange.new(0, 360) e.RotSpeed = NumberRange.new(-KIND[k].spin, KIND[k].spin) e.LightInfluence = 1 e.LightEmission = if k == 0 then 0.08 else 0.35 e.ZOffset = 0.4 e.Parent = a L[i] = { a = a, e = e } end end return s
end
--- Jedna cząstka: miejsce i prędkość w metrach, średnica, czas życia, krycie, rodzaj (0 pył, 1 grudki, 2 lód).
function Spray.emit(s, x, y, z, vx, vy, vz, size, life, alpha, kind) local n = s.n if n >= 260 then n = math.random(0, 259) else s.n = n + 1 end local o = s.q[n + 1] if not o then o = {} s.q[n + 1] = o end o[1] = x o[2] = y o[3] = z o[4] = vx o[5] = vy o[6] = vz o[7] = size o[8] = life o[9] = alpha o[10] = kind or 0 end
function Spray.chip(s, g, x, y, z, vx, vy, vz, size, power)
	local pw, ic, ru = g and g.pw or 0, g and g.ic or 0, g and g.ru or 0 local r = math.random() local k = if r < ic * 0.75 then 2 elseif r < ic * 0.75 + (0.34 + 0.3 * ru) * (1 - 0.72 * pw) * (1 - ic) then 1 else 0
	if k == 0 then s:emit(x, y, z, vx, vy, vz, size * (0.8 + 0.6 * pw) * (1 - 0.5 * ic), 0.4 + math.random() * (0.5 + 1.1 * pw), (0.24 + 0.1 * pw) * (1 - 0.6 * ic), 0) else local q = math.random() s:emit(x, y, z, vx * 1.15, vy * 1.15 + 0.4 * power, vz * 1.15, if k == 2 then 0.012 + 0.018 * q else 0.02 + (0.035 + 0.05 * ru) * q * q, 0.35 + math.random() * 0.45, 0.95, k) end
end
function Spray.burst(s, p, n, power, size, g) size = size or 0.5 n = n * (1 + 0.6 * (g and g.pw or 0)) for _ = 1, n do local a, q, l = math.random() * 6.28, power * (0.3 + math.random()), 0.15 + math.random() * 0.4 local c, d = math.cos(a), math.sin(a) s:chip(g, p.x + c * l, p.y + 0.05, p.z + d * l, c * q, math.random() * power * 0.8 + 0.4, d * q, size * (0.5 + math.random()), 1) end end
--- Cząstki z tej klatki: sąsiednie łączą się po kilka i wylatują jednym emiterem ze średnią prędkością.
function Spray.update(s, dt, env)
	local n = s.n if n == 0 then return end s.n = 0 local col = env.snowCol if col then s.col = ColorSequence.new(col) end
	local by = { [0] = {}, {}, {} } for i = 1, n do local o = s.q[i] local L = by[o[10]] L[#L + 1] = o end
	for k = 0, 2 do local L = by[k] local m = #L if m == 0 then continue end table.sort(L, function(a, b) return a[7] < b[7] end) local groups = min(if k == 0 then 12 else 4, m) local per = m / groups
		for q = 0, groups - 1 do local a, b = math.floor(q * per) + 1, math.floor((q + 1) * per) local c = b - a + 1 if c < 1 then continue end local x, y, z, vx, vy, vz, size, life, al = 0, 0, 0, 0, 0, 0, 0, 0, 0 for i = a, b do local o = L[i] x += o[1] y += o[2] z += o[3] vx += o[4] vy += o[5] vz += o[6] size += o[7] life += o[8] al += o[9] end local w = 1 / c vx *= w vy *= w vz *= w size *= w life *= w al *= w
			local v = sqrt(vx * vx + vy * vy + vz * vz) local o = L[math.random(a, b)] local i = s.at[k] % #s.pool[k] + 1 s.at[k] = i local P = s.pool[k][i] local up = if v > 0.05 then V3(vx, vy, vz) / v else V3(0, 1, 0) local side = if math.abs(up.Y) < 0.95 then V3(0, 1, 0):Cross(up).Unit else V3(0, 0, 1):Cross(up).Unit P.a.CFrame = CFrame.fromMatrix(V3((x * w + o[1]) / 2, (y * w + o[2]) / 2, (z * w + o[3]) / 2) * K, side, up)
			local e = P.e local S = size * K e.Color = s.col e.Speed = NumberRange.new(v * 0.7 * K, v * 1.25 * K) e.Lifetime = NumberRange.new(life * 0.7, life * 1.25) if k == 0 then e.Size = seq({ 0, S * 0.5 }, { 0.3, S * 1.5, S * 0.3 }, { 1, S * 2.5, S * 0.5 }) local t = 1 - min(0.9, al * 1.5) e.Transparency = seq({ 0, 1 }, { 0.06, t }, { 0.4, t + (1 - t) * 0.5 }, { 1, 1 }) else e.Size = seq({ 0, max(0.07, S * 1.3) }, { 1, max(0.04, S * 0.8) }) e.Transparency = seq({ 0, 0.05 }, { 0.75, 0.1 }, { 1, 1 }) end e:Emit(c) end end
end

-------------------------------------------------------------------- ŚLADY NART
-- Narty gracza zostawiają prawdziwy rowek: dno, dwie ścianki i odsyp, tym wyższy, im głębszy śnieg. Siatka składa się z krótkich odcinków używanych w kółko.
local function tone(v: number): number return if v <= 0.0031308 then v * 12.92 else 1.055 * v ^ (1 / 2.4) - 0.055 end
local Groove = {} Groove.__index = Groove Fx.Groove = Groove Fx.surf = nil :: any Fx.ground = nil :: any
local A = game:GetService("AssetService") local SEC, CHUNKS, STEP, TAIL = 56, 9, 0.24, 0.9
-- Siatka, do której można dokładać punkty, zajmuje w pamięci tyle co największa możliwa, więc powstaje tylko jeden wzór, a rowki to jego kopie o stałym rozmiarze.
local function pattern(): any
	local m = nil for _ = 1, 1800 do m = A:CreateEditableMesh() if m then break end task.wait(0.1) end if not m then return nil end local v, n, c, u, far = {}, {}, {}, {}, {} for i, q in { V3(-75, -55, -75), V3(75, 55, 75), V3(75, -55, -75) } do far[i] = m:AddVertex(q) end m:AddTriangle(far[1], far[2], far[3])
	for i = 1, SEC * 7 do v[i] = m:AddVertex(Vector3.zero) n[i] = m:AddNormal(Vector3.yAxis) c[i] = m:AddColor(Color3.new(1, 1, 1), 1) u[i] = m:AddUV(Vector2.zero) end
	for s = 0, SEC - 2 do for k = 1, 6 do local a = s * 7 + k local b = a + 7 for _, t in { { a, a + 1, b }, { a + 1, b + 1, b } } do local f = m:AddTriangle(v[t[1]], v[t[2]], v[t[3]]) m:SetFaceNormals(f, { n[t[1]], n[t[2]], n[t[3]] }) m:SetFaceColors(f, { c[t[1]], c[t[2]], c[t[3]] }) m:SetFaceUVs(f, { u[t[1]], u[t[2]], u[t[3]] }) end end end
	return { m = m, v = v, n = n, c = c, u = u }
end
local function chunk(T: any): any
	local m = A:CreateEditableMeshAsync(Content.fromObject(T.m), { FixedSize = true }) if not m then return nil end
	local p = A:CreateMeshPartAsync(Content.fromObject(m), { CollisionFidelity = Enum.CollisionFidelity.Box, RenderFidelity = Enum.RenderFidelity.Precise }) p.Name = "groove" p.Material = Enum.Material.SmoothPlastic p.Color = Color3.new(1, 1, 1) p.CastShadow = false Mesh.still(p) local S = Fx.surf if S then Mesh.surface(p, S.powder.c, S.powder.n, S.powder.r) end p.CFrame = CF(0, -5000, 0) p.Parent = Fx.home return { m = m, p = p, v = T.v, n = T.n, c = T.c, u = T.u, o = Vector3.zero, k = 0 }
end
function Groove.new(): any local s = setmetatable({ list = {}, at = 0, q = {}, d = 0, last = 0, open = false, ready = false }, Groove) :: any task.spawn(function() local T = pattern() if not T then return end local ok = pcall(function() for i = 1, CHUNKS do local c = chunk(T) if not c then break end s.list[i] = c if s.dead then c.p:Destroy() c.m:Destroy() break end end end) T.m:Destroy() s.ready = ok and #s.list > 2 end) return s end
--- Zapisuje jeden przekrój. `flat`: przekrój zwinięty do punktu (początek albo koniec śladu).
function Groove.section(s, q: any, flat: boolean, next: boolean?)
	local C = s.list[s.at] if not C or C.k >= SEC then local prev = s.prev s.at = s.at % #s.list + 1 C = s.list[s.at] C.k = 0 C.o = V3(q[1], q[2], q[3]) * K C.p.CFrame = CF(C.o) for i = 1, SEC * 7 do C.m:SetPosition(C.v[i], Vector3.zero) end if s.open and prev and not next then s:section(prev, false, true) end end
	local i0 = C.k * 7 local x, y, z, sx, sy, sz, hw, h, ice = q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9] local bw = 0.035 + h * 1.5 local L, H = { -hw - bw, -hw - bw * 0.35, -hw, 0, hw, hw + bw * 0.35, hw + bw }, { -0.02, h * q[10], 0.02, 0.018, 0.02, h * q[11], -0.02 }
	local amp = if flat then 0 else q[12] or 1 -- rowek wyłania się stopniowo, zamiast zaczynać się ostrym brzegiem
	for k = 1, 7 do local i = i0 + k local o = L[k] local wx, wz = x + sx * o, z + sz * o C.m:SetPosition(C.v[i], V3(wx, y + sy * o + (H[k] + 0.035) * amp - 0.035, wz) * K - C.o) local t = ({ -0.75, -0.1, 0.7, 0, -0.7, 0.1, 0.75 })[k] * min(1, 0.35 + h * 14) C.m:SetNormal(C.n[i], V3(sx * t, 1, sz * t).Unit) C.m:SetUV(C.u[i], Vector2.new(wx / 8, wz / 8))
		local e = if k == 3 or k == 5 then 0.66 elseif k == 4 then 0.84 else 1 if ice > 0 then e = e + (0.97 - e) * ice end C.m:SetColor(C.c[i], Color3.new(tone(0.94 * e), tone(0.952 * (e + (1 - e) * 0.16)), tone(0.967 * (e + (1 - e) * 0.34)))) end
	C.k += 1 s.prev = q
	for i = C.k * 7 + 1, SEC * 7 do if C.k > 1 then break end C.m:SetPosition(C.v[i], V3(x, y - 0.02, z) * K - C.o) end
	if C.k < SEC then for k = 1, 7 do C.m:SetPosition(C.v[C.k * 7 + k], V3(x, y - 0.02, z) * K - C.o) end end
end
function Groove.add(s, x, y, z, sx, sy, sz, w, _alpha)
	if not s.ready then return end local q = s.q local p = q[#q] if p then local d = sqrt((x - p[1]) ^ 2 + (z - p[3]) ^ 2) if d < 0.05 then return end if d > 6 then s:lift() else s.d += d end end
	local g = Fx.ground and Fx.ground(x, z) local pw, ic = if g then g.pw or 0 else 0, if g then g.ic or 0 else 0 local deep = (0.014 + 0.085 * pw) * (1 - 0.75 * ic) q[#q + 1] = { x, y, z, sx, sy, sz, max(0.05, w * 0.5), min(0.085, 0.010 + deep * 0.6 + max(0, w - 0.2) * 0.03 * (1 - ic)), ic, 0.55 + math.random() * 0.7, 0.55 + math.random() * 0.7, d = s.d }
	while q[1] and s.d - q[1].d > TAIL do local o = table.remove(q, 1) o[12] = min(1, 0.12 + (o.d - (s.from or 0)) / 1.3) if not s.open then s.from = o.d s:section(o, true) s.open = true s.last = o.d elseif o.d - s.last >= STEP then s:section(o, false) s.last = o.d end end
end
function Groove.lift(s) table.clear(s.q) if s.open then if s.prev then s:section(s.prev, true) end s.open = false s.prev = nil end end
function Groove.clear(s) s:lift() for _, C in s.list do C.p.CFrame = CF(0, -5000, 0) C.k = SEC end end
function Groove.dispose(s) s.dead = true for _, C in s.list do C.p:Destroy() C.m:Destroy() end table.clear(s.list) s.ready = false end

local Track = {} Track.__index = Track Fx.Track = Track
function Track.light() end
--- Ślad pozostałych narciarzy: prosta wstęga, która znika po 20 sekundach, bo tyle pozwala Roblox.
function Track.new(_, n: number?): any
	if (n or 0) >= 900 and Fx.surf then return Groove.new() end
	local p = host("track") local a, b = Instance.new("Attachment"), Instance.new("Attachment") a.Parent = p b.Parent = p local t = Instance.new("Trail") :: any t.Attachment0 = a t.Attachment1 = b t.Enabled = false t.Lifetime = 20 t.MinLength = 0.5 t.FaceCamera = false t.LightInfluence = 1 t.LightEmission = 0 t.Color = ColorSequence.new(Color3.fromRGB(148, 170, 200)) t.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.45), NumberSequenceKeypoint.new(0.8, 0.55), NumberSequenceKeypoint.new(1, 1) }) t.Parent = p return setmetatable({ p = p, a = a, b = b, t = t, on = false }, Track)
end
function Track.add(s, x, y, z, sx, sy, sz, w, alpha) local c, d = V3(x, y + 0.03, z) * K, V3(sx, sy, sz) * (w * 0.5 * K) s.a.Position = c - d s.b.Position = c + d if not s.on then s.on = true s.t.Enabled = true end end
function Track.lift(s) if s.on then s.on = false s.t.Enabled = false end end
function Track.clear(s) s:lift() s.t:Clear() end
function Track.imprint() end function Track.own() end Groove.imprint = Track.imprint Groove.own = Track.own Groove.light = Track.light
function Track.dispose(s) s.p:Destroy() end

-------------------------------------------------------------------- PADAJĄCY ŚNIEG I PĘD POWIETRZA
local Snow = {} Snow.__index = Snow Fx.Snow = Snow
function Snow.new(): any local p = host("snowfall") p.Size = V3(44, 1, 44) * K local e = Instance.new("ParticleEmitter") :: any e.Texture = DOT e.EmissionDirection = Enum.NormalId.Bottom e.Rate = 0 e.Lifetime = NumberRange.new(5, 7) e.Size = NumberSequence.new(0.16) e.LightInfluence = 1 e.Transparency = NumberSequence.new(0.15) e.Parent = p return setmetatable({ p = p, e = e }, Snow) end
function Snow.update(s, dt, env, cam) local w = env.w local on = w.snow > 0.01 if s.e.Enabled ~= on then s.e.Enabled = on end if not on then return end local c = cam.position s.p.CFrame = CF(V3(c.x - w.wind * 9, c.y + 13, c.z - w.wind * 4) * K) s.e.Rate = math.floor(620 * min(1, w.snow)) local v = (2.6 + w.wind * 2.4) * K s.e.Speed = NumberRange.new(v * 0.8, v * 1.2) s.e.Acceleration = V3(w.wind * 2.2, 0, w.wind * 0.8) * K end
--- Drobiny śniegu, które przy dużej prędkości mijają kamerę smugami.
local Gust = {} Gust.__index = Gust Fx.Gust = Gust
function Gust.new(): any local p = host("gust") p.Size = V3(15, 8, 1) * K local e = Instance.new("ParticleEmitter") :: any e.Texture = DOT e.Orientation = Enum.ParticleOrientation.VelocityParallel e.EmissionDirection = Enum.NormalId.Back e.Rate = 0 e.Lifetime = NumberRange.new(0.5, 0.7) e.Size = NumberSequence.new(0.09) e.Squash = NumberSequence.new(3) e.LightInfluence = 1 e.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.2, 0.55), NumberSequenceKeypoint.new(1, 0.8) }) e.Parent = p return setmetatable({ p = p, e = e }, Gust) end
function Gust.update(s, dt, k, vel, env, cam) local on = k > 0.02 if s.e.Enabled ~= on then s.e.Enabled = on end if not on then return end local v = sqrt(vel.x ^ 2 + vel.y ^ 2 + vel.z ^ 2) if v < 1 then return end local d, c = V3(vel.x, vel.y, vel.z) / v, cam.position local at = (V3(c.x, c.y, c.z) + d * 20) * K s.p.CFrame = CFrame.lookAt(at, at + d) s.e.Speed = NumberRange.new(v * 0.05 * K, v * 0.2 * K) s.e.Rate = math.floor(k * 150) s.e.Lifetime = NumberRange.new(20 / v, 26 / v) end
return Fx
