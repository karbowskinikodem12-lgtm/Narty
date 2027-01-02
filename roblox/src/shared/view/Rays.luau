--!native
--!optimize 2
-- Promienie słońca między drzewami (god rays): smugi światła wzdłuż kierunku słońca, przy drzewach przed kamerą. Najmocniejsze pod słońce i gdy słońce stoi nisko; w chmurach i w nocy znikają.
local Blob = require(script.Parent.Parent.phys.Blob) local Mesh = require(script.Parent.Mesh) local K = Mesh.K local V3, CF = Vector3.new, CFrame.new
local Rays = {} Rays.__index = Rays
-- liczba smug i ich krycie na każdym poziomie jakości
local SET = { low = { 0, 0 }, medium = { 8, 0.09 }, high = { 16, 0.12 }, ultra = { 30, 0.16 } } :: { [string]: { number } }
local CELL, NEAR, FAR = 30, 14, 105 local PUFF = "rbxasset://textures/particles/smoke_main.dds"
local function sm(a: number, b: number, x: number): number local t = math.clamp((x - a) / (b - a), 0, 1) return t * t * (3 - 2 * t) end
function Rays.new(home: Instance): any local p = Instance.new("Part") p.Name = "rays" p.Size = V3(1, 1, 1) p.Transparency = 1 Mesh.still(p) p.CFrame = CFrame.identity p.Parent = home return setmetatable({ p = p, L = {}, used = {}, id = nil, next = 0, t = 0 }, Rays) end
--- Co trzecie drzewo trasy dostaje miejsce na smugę: obok pnia, tam gdzie światło wpada w lukę.
local function plant(s: any, W: any) s.id = W.meta.id s.cells = W.rays or {} s.src = W.src local T = W.trees3 if not T then return end
	for i, q in T do local k = `{q[1] // CELL}_{q[3] // CELL}` local c = s.cells[k] if not c then c = {} s.cells[k] = c end q.id = i c[#c + 1] = q end end
--- Miejsca na smugi z danych lasu: x, y, z, długość, szerokość.
function Rays.spots(D: any): { any }
	local v, rnd, o = Blob.get(D.blob, D.meta.trees.v), Random.new(11), {} for i = 0, D.meta.trees.n - 1, 3 do local a = i * 9 local h, q = v[a + 4], rnd:NextNumber() * 6.283 o[#o + 1] = { v[a + 1] + math.cos(q) * 2.6, v[a + 2] - 0.3, v[a + 3] + math.sin(q) * 2.6, h * (1.5 + rnd:NextNumber() * 0.9), 2.2 + rnd:NextNumber() * 3.4, rnd:NextNumber() * 9 } end return o
end
local function slot(s: any): any local a, b = Instance.new("Attachment"), Instance.new("Attachment") a.Parent = s.p b.Parent = s.p local m = Instance.new("Beam") :: any m.Attachment0 = a m.Attachment1 = b m.FaceCamera = true m.Segments = 1 m.Texture = PUFF m.TextureMode = Enum.TextureMode.Stretch m.TextureLength = 1 m.TextureSpeed = 0 m.LightEmission = 1 m.LightInfluence = 0 m.Enabled = false m.Parent = s.p return { a = a, b = b, m = m, k = 0, was = -1, q = nil } end
local function free(s: any, B: any) if B.q then s.used[B.q.id] = nil end B.q = nil B.k = 0 B.was = -1 B.m.Enabled = false end
function Rays.clear(s) for _, B in s.L do free(s, B) end end
--- `env`: niebo, `W`: trasa, `C`: kamera Robloxa.
function Rays.update(s, dt: number, env: any, W: any, C: any, q: string)
	if s.id ~= W.meta.id or s.src ~= W.src then s:clear() plant(s, W) end local S = SET[q] or SET.high local n = S[1] while #s.L > n do local B = table.remove(s.L) :: any free(s, B) B.m:Destroy() B.a:Destroy() B.b:Destroy() end while #s.L < n do s.L[#s.L + 1] = slot(s) end
	local d = env.dir if n == 0 or not d then return end s.t += dt local power = (env.shine or 0) * S[2] if power < 0.004 then if not s.off then s:clear() s.off = true end return end s.off = false
	local cf = C.CFrame local ex, ez = cf.Position.X / K, cf.Position.Z / K local look = cf.LookVector
	s.next -= dt if s.next <= 0 then s.next = 0.25
		-- wolne smugi dostają najbliższe puste miejsca przed kamerą
		local open = {} for _, B in s.L do if not B.q then open[#open + 1] = B end end
		if #open > 0 then local got = {} for cx = (ex - FAR) // CELL, (ex + FAR) // CELL do for cz = (ez - FAR) // CELL, (ez + FAR) // CELL do for _, t in s.cells[`{cx}_{cz}`] or {} do if s.used[t.id] then continue end local dx, dz = t[1] - ex, t[3] - ez local r = math.sqrt(dx * dx + dz * dz) if r > NEAR and r < FAR * 0.94 and (dx * look.X + dz * look.Z) / r > 0.25 then got[#got + 1] = { t, r + (t.id * 7 % 13) * 5 } end end end end
			table.sort(got, function(a, b) return a[2] < b[2] end) for i, B in open do local g = got[i] if not g then break end local t = g[1] B.q = t s.used[t.id] = true end end end
	local u = V3(d.X, math.max(d.Y, 0.22), d.Z).Unit local col = ColorSequence.new(env.sunCol or Color3.new(1, 0.95, 0.85)) local cam = cf.Position
	for _, B in s.L do local t = B.q if not t then continue end local at = V3(t[1], t[2], t[3]) * K local dx, dz = t[1] - ex, t[3] - ez local r = math.sqrt(dx * dx + dz * dz)
		if r > FAR * 1.1 or r < 5 or (dx * look.X + dz * look.Z) < -6 then free(s, B) continue end
		local top = at + u * t[4] * K local v = ((at + top) / 2 - cam).Unit:Dot(u) local want = (0.3 + 0.7 * math.max(0, v) ^ 2) * sm(6, NEAR + 8, r) * sm(FAR, FAR * 0.55, r) * (0.8 + 0.2 * math.sin(s.t * 0.5 + t[6])) B.k += (want - B.k) * (1 - math.exp(-2.2 * dt)) local a = B.k * power
		B.a.Position = at B.b.Position = top if math.abs(a - B.was) < 0.002 then continue end B.was = a local m = B.m m.Width0 = t[5] * 1.25 * K m.Width1 = t[5] * 0.7 * K m.Color = col m.Enabled = a > 0.003
		m.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.12, 1 - a * 0.7), NumberSequenceKeypoint.new(0.45, 1 - a), NumberSequenceKeypoint.new(0.8, 1 - a * 0.6), NumberSequenceKeypoint.new(1, 1) }) end
end
return Rays
