--!native
--!optimize 2
-- Trasa w czasie gry: świat fizyki połączony z gotowymi częściami, las blisko/daleko, wyciąg, kryształy, bramki, lampy i łuki międzyczasów.
local P = script.Parent.Parent.phys local JS = require(P.JS) local Blob = require(P.Blob) local World = require(P.World) local Mesh = require(script.Parent.Mesh) local Bake = require(script.Parent.Bake) local Rays = require(script.Parent.Rays)
local K = Mesh.K local V3, CF = Vector3.new, CFrame.new local arr = JS.arr local cos, sin, min, max = math.cos, math.sin, math.min, math.max
local function list(t: { any }): any local o = { length = #t } for i, v in t do o[i - 1] = v end return arr(o) end
local function part(size: Vector3, cf: CFrame, col: Color3, mat: any, parent: Instance, class: string?): any local p = Instance.new(class or "Part") :: any p.Size = size p.CFrame = cf p.Color = col p.Material = mat Mesh.still(p) if not class then p.TopSurface = Enum.SurfaceType.Smooth p.BottomSurface = Enum.SurfaceType.Smooth end p.Parent = parent return p end
local RED, BLUE, SP = Color3.fromRGB(228, 0, 43), Color3.fromRGB(23, 105, 210), Enum.Material.SmoothPlastic
local Stage = {} Stage.__index = function(t, k) local v = Stage[k] if v ~= nil then return v end return (World :: any)[k] end

-------------------------------------------------------------------- KRYSZTAŁY
local Crystals = {} Crystals.__index = Crystals
local function crystals(src: { any }, parent: Instance, world: any, model: any): any
	local s = setmetatable({ list = src, parts = {}, far = {}, w = world }, Crystals) for i, c in src do local p = model:Clone() p.Size = V3(0.63, 1.05, 0.63) * K p.CFrame = CF(c.x * K, c.y * K, c.z * K) p.Color = Color3.fromRGB(95, 214, 255) p.Material = Enum.Material.SmoothPlastic p.Reflectance = 0.12 p.Transparency = 0.08 p.Parent = parent s.parts[i] = p end return s
end
function Crystals.reset(s) for i, c in s.list do c.got = false s.parts[i].Transparency = 0.08 end end
function Crystals.collect(s, p): any local got = World.collect(s.w, p) for _, c in got do local i = table.find(s.list, c) if i then s.parts[i].Transparency = 1 end end return list(got) end
function Crystals.update(s, t, eye) for i, c in s.list do if not c.got and math.abs(c.z - eye.z) < 170 then local a = t * 2.2 + c.z * 0.3 s.parts[i].CFrame = CF(c.x * K, (c.y + sin(a) * 0.14) * K, c.z * K) * CFrame.Angles(0, a, 0) end end end

-------------------------------------------------------------------- BRAMKI SLALOMU
local Gates = {} Gates.__index = Gates
local function gates(G: any, parent: Instance): any
	local pos, bend, L = {}, { length = #G.pos }, {} for i, p in G.pos do pos[i] = { x = p[1], y = p[2], z = p[3], yaw = p[4], v = p[5] } bend[i - 1] = 0 end local s = setmetatable({ list = list(G.list), pos = list(pos), bend = arr(bend), vel = table.create(#G.pos, 0), parts = L, next = 0 }, Gates)
	for i, p in pos do local col = if G.list[(i - 1) // 2 + 1].red then RED else BLUE local a = part(V3(0.12, 2.3, 0.12) * K, CFrame.identity, col, SP, parent) local b = part(V3(0.85, 0.75, 0.05) * K, CFrame.identity, col, SP, parent) L[i] = { a, b } s:place(i) end
	s.arrow = part(V3(0.9, 0.9, 0.9) * K, CFrame.identity, Color3.fromRGB(255, 210, 63), Enum.Material.Neon, parent, "WedgePart") s.arrow.Size = V3(0.5, 0.9, 0.9) * K return s
end
function Gates.place(s, i: number) local p = s.pos[i - 1] local f = CF(p.x * K, p.y * K, p.z * K) * CFrame.Angles(0, p.yaw, 0) * CFrame.Angles(-s.bend[i - 1], 0, 0) s.parts[i][1].CFrame = f * CF(0, 1.1 * K, 0) s.parts[i][2].CFrame = f * CF(0, 1.55 * K, 0) end
function Gates.reset(s) s.next = 0 for i = 1, s.pos.length do s.bend[i - 1] = 0 s.vel[i] = 0 s:place(i) end end
function Gates.hit(s, i, v) s.vel[i + 1] = min(14, 3 + v * 0.45) end
function Gates.update(s, dt, t, terrain)
	for i = 1, s.pos.length do local b = s.bend[i - 1] if s.vel[i] ~= 0 or math.abs(b) > 0.002 then s.vel[i] += (-60 * b - 5 * s.vel[i]) * dt b = math.clamp(b + s.vel[i] * dt, -1.4, 1.45) if math.abs(b) < 0.003 and math.abs(s.vel[i]) < 0.03 then b = 0 s.vel[i] = 0 end s.bend[i - 1] = b s:place(i) end end
	local g = s.list[s.next] s.arrow.Transparency = if g then 0 else 1 if g then s.arrow.CFrame = CF(g.x * K, (terrain:height(g.x, g.z) + 3.4 + sin(t * 5) * 0.25) * K, g.z * K) * CFrame.Angles(math.pi, t * 2, 0) end
end

-------------------------------------------------------------------- WYCIĄG
local LX, SEAT = 2.35, -3.12 local Lift = {} Lift.__index = Lift
local function lift(L: any, models: any, parent: Instance): any
	local n = #L.loop local len = { 0 } for i = 1, n do local a, b = L.loop[i], L.loop[i % n + 1] len[i + 1] = len[i] + math.sqrt((a[1] - b[1]) ^ 2 + (a[2] - b[2]) ^ 2 + (a[3] - b[3]) ^ 2) end
	local s = setmetatable({ loop = L.loop, len = len, n = n, total = len[n + 1], up = L.up, count = L.count, gap = len[n + 1] / L.count, v = L.v, boost = 0, phase = 0, hide = -1, held = false, lx = L.lx, dTop = L.dTop, dBot = L.dBot, boardAt = L.board, exitAt = L.exit, seats = L.seats, chairs = {}, people = {}, wheels = {}, models = models, parent = parent }, Lift) :: any
	for i, w in L.wheels do for _, k in { "body" } do local t = models:FindFirstChild("bullwheel_" .. k) if t then local p = t:Clone() p.Parent = parent s.wheels[#s.wheels + 1] = { p = p, at = V3(w[1], w[2], w[3]) * K, c = CF(p:GetAttribute("c")), a = 0 } end end end return s
end
function Lift.get(s, pool: { any }, i: number, name: string): any local p = pool[i] if not p then p = {} for _, k in { "body", "tint" } do local t = s.models:FindFirstChild(`{name}_{k}`) if t then local q = t:Clone() q:SetAttribute("k", k) q.Parent = s.parent p[#p + 1] = { q, CF(q:GetAttribute("c")), k } end end pool[i] = p end return p end
function Lift.at(s, d: number): (number, number, number, number, number) local L, n = s.len, s.n d %= s.total local a, b = 1, n + 1 while b - a > 1 do local m = (a + b) // 2 if L[m] <= d then a = m else b = m end end local p, q = s.loop[a], s.loop[a % n + 1] local t = (d - L[a]) / max(1e-4, L[a + 1] - L[a]) local dx, dz = q[1] - p[1], q[3] - p[3] local l = max(1e-6, math.sqrt(dx * dx + dz * dz)) return p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, p[3] + (q[3] - p[3]) * t, dx / l, dz / l end
function Lift.board(s): number local b, m = 0, 1e9 for i = 0, s.count - 1 do local q = math.abs((s.phase + i * s.gap) % s.total - 5) if q < m then m = q b = i end end s.hide = b return b end
function Lift.chair(s, i, pos, dir): number local d = (s.phase + i * s.gap) % s.total local x, y, z, dx, dz = s:at(d) pos:set(x, y + SEAT, z) dir:set(dx, 0, dz) return d end
function Lift.update(s, dt, eye)
	s.phase = (s.phase + dt * (s.v + s.boost)) % s.total local nc, np = 0, 0 local ex, ey, ez = if eye then eye.x else 0, if eye then eye.y else 0, if eye then eye.z else 0 local cf, parts = {}, {} local rot = {}
	for i = 0, s.count - 1 do local x, y, z, dx, dz = s:at(s.phase + i * s.gap) local q = (x - ex) ^ 2 + (y - ey) ^ 2 + (z - ez) ^ 2 if q > 360000 then continue end local f = CF(x * K, y * K, z * K) * CFrame.Angles(0, math.atan2(dx, dz), 0) rot[i] = f if q > 302500 then continue end nc += 1 for _, p in ipairs(s:get(s.chairs, nc, "chair")) do parts[#parts + 1] = p[1] cf[#cf + 1] = f * p[2] end end
	for _, q in s.seats do local f = rot[q[1]] if not f or q[1] == s.hide or (s.phase + q[1] * s.gap) % s.total >= s.up - 6 then continue end local d = f.Position / K if (d.X - ex) ^ 2 + (d.Z - ez) ^ 2 > 62500 then continue end np += 1 for _, p in ipairs(s:get(s.people, np, "person_sit")) do if p[3] == "tint" then p[1].Color = Color3.fromRGB(bit32.rshift(q[3], 16), bit32.band(bit32.rshift(q[3], 8), 255), bit32.band(q[3], 255)) end parts[#parts + 1] = p[1] cf[#cf + 1] = f * CF(q[2] * K, SEAT * K, 0) * CFrame.Angles(0, math.pi, 0) * p[2] end end
	for _, w in s.wheels do w.a += dt * (s.v + s.boost) / LX parts[#parts + 1] = w.p cf[#cf + 1] = CF(w.at) * CFrame.Angles(0, w.a, 0) * w.c end
	local AWAY = CF(0, -5000, 0) for k, L in { s.chairs, s.people } do for i = (if k == 1 then nc else np) + 1, #L do if L[i].off then continue end L[i].off = true for _, p in ipairs(L[i]) do parts[#parts + 1] = p[1] cf[#cf + 1] = AWAY end end for i = 1, if k == 1 then nc else np do L[i].off = nil end end
	if #parts > 0 then workspace:BulkMoveTo(parts, cf, Enum.BulkMoveMode.FireCFrameChanged) end
end

-------------------------------------------------------------------- TRASA
Stage.parts = { crystals = crystals, lift = lift, part = part, list = list }
--- `assets`: gotowe części, `D`: dane fizyki, `def`: opis trasy z data.js. `q`: jakość grafiki.
function Stage.new(assets: any, D: any, def: any, home: Instance, q: string?): any
	local W = World.new(D.meta, D.blob, "freeride") :: any setmetatable(W, Stage) W.def = def W.gem = assets.models.crystal W.course.def = def W.open = false W.t = 0 W.quality = q or "high" W.home = nil
	local src = assets["trail_" .. def.id] local F = Instance.new("Folder") F.Name = "trail" W.group = F W.src = src W.static = {} for _, n in { "terrain", "props", "cable", "far" } do local f = src:FindFirstChild(n) if f then local c = f:Clone() c.Parent = F W.static[n] = c end end
	local kinds = Bake.kinds(assets.trees) local forest = Instance.new("Folder") forest.Name = "forest" forest.Parent = F W.forestDir = forest W.forest = Bake.forest(D, kinds) local live = Instance.new("Folder") live.Name = "live" live.Parent = F W.live = live
	W.lift = lift(D.meta.lift, assets.models, live) local lamps = {} for i, l in D.meta.lamps do lamps[i] = { x = l[1], y = l[2], z = l[3] } end W.lampPos = lamps W.lit = {} for _, p in F:GetDescendants() do if p:GetAttribute("lit") then W.lit[#W.lit + 1] = p end end W.bulbs = {} for i = 1, 3 do local a = part(V3(0.2, 0.2, 0.2), CF(0, -5000, 0), Color3.new(1, 1, 1), SP, live) a.Transparency = 1 local l = Instance.new("PointLight") l.Range = 60 l.Color = Color3.fromRGB(255, 208, 154) l.Brightness = 0 l.Parent = a W.bulbs[i] = { a, l } end
	W.trees3 = Rays.spots(D) W:setMode("freeride") F.Parent = home return W
end
local BASE = { race = "freeride", park = "freeride", freeride = "freeride", trick = "trick", slalom = "slalom" }
function Stage.setMode(W, mode: string)
	local base = BASE[mode] World.setMode(W, base) W.mode = mode if mode == "race" then W.gates = nil end
	local props = W.static.props local same = W.src.props:GetAttribute("same") if props then for _, f in props:GetChildren() do local m = string.match(f.Name, "^mode_(%w+)$") if m and m ~= "all" then W.modes = W.modes or {} W.modes[m] = f end end for m, f in W.modes or {} do local on = m == base or (same and base == "trick" and m == "freeride") f.Parent = if on then props else nil end end
	if W.extra then W.extra:Destroy() end local X = Instance.new("Folder") X.Name = "extra" X.Parent = W.live W.extra = X local src = W.crystals W.crystals = crystals(src or {}, X, { crystals = src or {} }, W.gem) W.gates = W.gates and gates(W.gates, X) or nil if mode == "race" then for i = 1, 3 do W:arch(W.course.len * i * 0.25, `MIĘDZYCZAS {i}`, X) end end
end
--- Łuk międzyczasu nad trasą.
function Stage.arch(W, d: number, text: string, parent: Instance)
	local C, T = W.course, W.terrain local x, z, w, yaw = C:x(d), -d, C:half(d), C:yaw(d) local function at(v) return x + cos(yaw) * v, z - sin(yaw) * v end local ax, az = at(-w) local bx, bz = at(w) local a, b = T:height(ax, az), T:height(bx, bz) local top = max(a, b, T:height(x, z)) + 5.2 local pale = Color3.fromRGB(233, 237, 242)
	for _, q in { { ax, a, az }, { bx, b, bz } } do local H = top + 1.3 - q[2] + 1.5 part(V3(0.22, H, 0.22) * K, CF(q[1] * K, (q[2] - 1.5 + H / 2) * K, q[3] * K), pale, SP, parent) end part(V3(w * 2, 0.12, 0.2) * K, CF(x * K, (top + 1.3) * K, z * K) * CFrame.Angles(0, yaw, 0), pale, SP, parent)
	local p = part(V3(w * 2, 1.3, 0.08) * K, CF(x * K, top * K, z * K) * CFrame.Angles(0, yaw, 0), BLUE, SP, parent) for _, f in { Enum.NormalId.Front, Enum.NormalId.Back } do local g = Instance.new("SurfaceGui") g.Face = f g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud g.PixelsPerStud = 24 local t = Instance.new("TextLabel") t.Size = UDim2.fromScale(1, 1) t.BackgroundTransparency = 1 t.Text = text t.TextColor3 = Color3.new(1, 1, 1) t.TextScaled = true t.FontFace = Font.new("rbxasset://fonts/families/RobotoCondensed.json", Enum.FontWeight.Bold, Enum.FontStyle.Italic) t.Parent = g g.Parent = p end
end
--- Drzewa: bryły blisko kamery, obrazki dalej; najwyżej kilka pól na klatkę, żeby nic nie szarpało.
function Stage.trees(W, eye, all: boolean?)
	local q = W.quality local R = if q == "low" then 70 elseif q == "medium" then 120 elseif q == "ultra" then 320 else 185 local far = if q == "low" then 700 elseif q == "ultra" then 2600 else 1500 local n = 0 local F = W.forestDir
	for _, C in W.forest do local d = math.sqrt((C.x - eye.x) ^ 2 + (C.z - eye.z) ^ 2) local m = if d < R + (if C.mode == 1 then 18 else 0) then 1 elseif d < far + (if C.mode == 2 then 60 else 0) then 2 else 0 if m == C.mode then continue end C.mode = m C.near.Parent = if m == 1 then F else nil C.far.Parent = if m == 2 then F else nil n += 1 if n >= 5 and not all then break end end
end
function Stage.update(W, dt, pos, spray, eye)
	W.t += dt if not W.lift.held then W.lift:update(dt, pos) end eye = eye or pos W:trees(eye, W.fresh) W.fresh = nil W.crystals:update(W.t, pos) if W.gates then W.gates:update(dt, W.t, W.terrain) end
	if spray then for _, c in W.meta.chim or {} do if math.abs(c[3] - pos.z) < 260 and math.random() < dt * 9 then spray:emit(c[1], c[2], c[3], 0.5 + (W.wind or 0) * 2, 3.8 + math.random() * 1.6, 0.3, 1.3, 3.4, 0.24) end end end
end
--- Po zmroku zapalają się okna i najbliższe latarnie.
function Stage.night(W, n: number, pos)
	local on = n > 0.35 if on ~= W.dark then W.dark = on for _, p in W.lit do if on then p:SetAttribute("mat", p.Material.Name) p.Material = Enum.Material.Neon elseif p:GetAttribute("mat") then p.Material = (Enum.Material :: any)[p:GetAttribute("mat")] end end end
	local L = W.lampPos local i, d = 1, -pos.z + 12 while i < #L and -L[i].z < d do i += 1 end for k, b in W.bulbs do local l = L[i + k - 2] b[2].Brightness = if l then n * 1.5 else 0 b[2].Enabled = n > 0.02 if l then b[1].CFrame = CF(l.x * K, (l.y + 8.6) * K, l.z * K) end end
end
function Stage.dispose(W) W.group:Destroy() for _, C in W.forest do C.near:Destroy() C.far:Destroy() end for _, f in W.modes or {} do f:Destroy() end W.group = nil end
return Stage
