--!native
--!optimize 2
-- Postać narciarza: te same modele, stroje i narty co w grze internetowej, na szkielecie z 19 kości prowadzonych przez fizykę. Narty gną się na dodatkowych kościach.
local Http = game:GetService("HttpService") local Blob = require(script.Parent.Parent.phys.Blob) local Mesh = require(script.Parent.Mesh)
local K = Mesh.K local V3, CF = Vector3.new, CFrame.new
local Rig = {} Rig.__index = Rig
--- Strefy grafiki każdego rodzaju wyposażenia: wycinek atlasu 1024 × 512 wspólny dla wszystkich przedmiotów.
local CROP = { skis = { 0, 0, 193, 512 }, jackets = { 193, 0, 642, 271 }, pants = { 193, 270, 282, 242 }, helmets = { 475, 271, 350, 129 }, goggles = { 835, 287, 186, 33 }, gloves = { 835, 0, 101, 141 }, boots = { 835, 141, 146, 146 } }
local SUIT = { 193, 0, 642, 512 }
local function cropOf(cat: string, it: any): { number } return if cat == "jackets" and #it.zones > 2 then SUIT else CROP[cat] end
local STEEL, FIT = 0x9aa3ad, { { 0, 0 }, { 0.009, 0 }, { 0.019, 0.042 } }
--- Węzły nart: z (m), przód albo tył.
local NODES = { { -0.88, true }, { -0.70, true }, { -0.52, true }, { -0.34, true }, { 0.34, false }, { 0.49, false }, { 0.64, false } }
local function bindOf(m: { number }): CFrame return CF(m[13] * K, m[14] * K, m[15] * K, m[1], m[5], m[9], m[2], m[6], m[10], m[3], m[7], m[11]) end
local function sm(a: number, b: number, x: number): number local t = math.clamp((x - a) / (b - a), 0, 1) return t * t * (3 - 2 * t) end
local function bindings(meta: any): { [string]: CFrame } local o = {} for i, m in meta.inv do o["b" .. (i - 1)] = bindOf(m) end for e = 0, 1 do for k, n in NODES do o[`f{e}{k}`] = CF((if e == 0 then -0.1768 else 0.1768) * K, 0, n[1] * K) end end return o end

-------------------------------------------------------------------- BUDOWA (raz, w Studio)
--- Kawałki modelu z pakietu pogrupowane według grafiki: `art` – wycinek atlasu, liczba – jednolity kolor.
local function cut(data: any, id: number, crop: { number }?, zones: any): { [any]: any }
	local d, b = data.meta.pieces[id + 1], data.blob local o = Mesh.read(b, d, 1) local a, u, B, W = Blob.get(b, d.a), Blob.get(b, d.u), Blob.get(b, d.b), Blob.get(b, d.w) local P, N, I = o.P, o.N, o.I local A, H = data.meta.W, data.meta.W / 2 local sw = data.meta.sw
	local out = {} for t = 1, #I, 3 do local v = I[t] local x, y = u[v * 2 - 1] / 65535 * A, u[v * 2] / 65535 * H local g: any = nil if zones then for _, z in zones do if x >= z.x - 0.6 and x <= z.x + z.w + 0.6 and y >= z.y - 0.6 and y <= z.y + z.h + 0.6 then g = "art" break end end end if not g then local best = 1e9 for R, s in sw do local q = (s[1] - x) ^ 2 + (s[2] - y) ^ 2 if q < best then best = q g = R - 1 end end end
		local G = out[g] if not G then G = { I = {}, R = d.R } out[g] = G end for i = 0, 2 do G.I[#G.I + 1] = I[t + i] end end
	for g, G in out do G.src = { P = P, N = N, a = a, u = u, B = B, W = W } G.crop = crop end return out
end
--- Siatka jednej grupy z kośćmi. `fit`: luz ubrania jak w shaderze gry.
local function weld(name: string, groups: { any }, bind: any, fit: { number }?, atlas: boolean?): any
	local P, N, C, U, I, B, W, used, n = {}, {}, {}, {}, {}, {}, {}, {}, 0
	local bones, idx = {}, {} local function bone(k: string): number if not idx[k] then bones[#bones + 1] = { Name = k, Virtual = false, CFrame = bind[k] } idx[k] = #bones end return idx[k] end
	for _, G in groups do local S, map = G.src, {} for _, v in G.I do local w = map[v] if not w then n += 1 w = n map[v] = w local a = v * 3 - 2 local x, y, z, X, Y, Z = S.P[a], S.P[a + 1], S.P[a + 2], S.N[a], S.N[a + 1], S.N[a + 2]
				if fit and (G.R == 0 or G.R == 1 or G.R == 24) then local fm = sm(0.24, 0.42, y) * sm(1.47, 1.36, y) local k = if G.R == 0 then fit[1] elseif G.R == 1 then fit[1] * sm(0.85, 0.67, y) else 0 x += X * k * fm y += Y * k * fm z += Z * k * fm if G.R == 0 and fit[2] > 0 then local hem = fit[2] * sm(0.31, 0.27, math.abs(x)) y -= hem * sm(1.04, 0.83, y) local l = math.max(1e-3, math.sqrt(X * X + Z * Z)) local q = hem * 0.75 * sm(1, 0.84, y) x += X / l * q z += Z / l * q end end
				P[w * 3 - 2] = x * K P[w * 3 - 1] = y * K P[w * 3] = z * K N[w * 3 - 2] = X N[w * 3 - 1] = Y N[w * 3] = Z local s = S.a[v] / 255 C[w * 3 - 2] = s C[w * 3 - 1] = s C[w * 3] = s
				local u, t = S.u[v * 2 - 1] / 65535 * 1024, S.u[v * 2] / 65535 * 512 if atlas then U[w * 2 - 1] = u / 1024 U[w * 2] = t / 512 elseif G.crop then U[w * 2 - 1] = (u - G.crop[1]) / G.crop[3] U[w * 2] = (t - G.crop[2]) / G.crop[4] else U[w * 2 - 1] = 0 U[w * 2] = 0 end
				if (G.R == 8 or G.R == 9) and not atlas then local e = if x < 0 then 0 else 1 local base = "b" .. (15 + e) local front = z < 0 local s0, k0, lo = if front then -0.17 else 0.19, nil, nil if (front and z < s0) or (not front and z > s0) then local q = if front then { 4, 3, 2, 1 } else { 5, 6, 7 } local pz, pk = s0, base for _, i in q do local nz = NODES[i][1] if math.abs(z) <= math.abs(nz) then k0 = pk lo = { `f{e}{i}`, (math.abs(z) - math.abs(pz)) / (math.abs(nz) - math.abs(pz)) } break end pz = nz pk = `f{e}{i}` end if not lo then k0 = pk lo = { pk, 0 } end else k0 = base lo = { base, 0 } end
					if lo[2] > 0.001 and lo[1] ~= k0 then B[w] = { bone(k0), bone(lo[1]) } W[w] = { 1 - lo[2], lo[2] } else B[w] = { bone(k0) } W[w] = { 1 } end
				else local bs, ws, sum = {}, {}, 0 for j = 1, 4 do local q = S.W[v * 4 - 4 + j] if q > 0 then bs[#bs + 1] = bone("b" .. S.B[v * 4 - 4 + j]) ws[#ws + 1] = q sum += q end end for j = 1, #ws do ws[j] /= sum end B[w] = bs W[w] = ws end end I[#I + 1] = w end end
	local p = Mesh.build(name, { P = P, N = N, C = C, U = U, I = I, bones = bones, B = B, W = W }) local c = p.Position
	for _, q in bones do local b = Instance.new("Bone") b.Name = q.Name b.CFrame = CF(-c) * q.CFrame b.Parent = p end p:SetAttribute("c", c) return p
end
--- Obraz grafiki przedmiotu (wycinek atlasu) i całe atlasy pozostałych narciarzy.
local function sheet(data: any, it: any, c: { number }): buffer
	local w, h = c[3], c[4] local o = buffer.create(w * h * 4) for i = 0, w * h - 1 do buffer.writeu32(o, i * 4, 0xff1e1815) end for _, z in it.zones do local b = Blob.bytes(data.blob, z.d) local zx, zy = z.x - c[1], z.y - c[2] if zx < 0 or zy < 0 or zx + z.w > w or zy + z.h > h then continue end for y = 0, z.h - 1 do buffer.copy(o, ((y + zy) * w + zx) * 4, b, y * z.w * 4, z.w * 4) end end return o
end
local NPC = { { "s3", "j1", "p1", "h1", "g1" }, { "s5", "j3", "p3", "h3", "g3" }, { "s8", "j5", "p5", "h5", "g5" }, { "s11", "j7", "p7", "h7", "g7" }, { "s14", "j9", "p9", "h9", "g9" }, { "s17", "j11", "p11", "h2", "g2" } }
local lazy: { [string]: any } = {} local made: any = nil -- przedmioty do zbudowania w grze na żądanie i opis gotowych
--- Buduje części wszystkich przedmiotów. Opis, z czego składa się każdy z nich, trafia do wartości `map`.
function Rig.bake(data: any, parent: Instance, log: any?)
	local F = Instance.new("Folder") F.Name = "gear" F.Parent = parent local parts = Instance.new("Folder") parts.Name = "parts" parts.Parent = F local npc = Instance.new("Folder") npc.Name = "npc" npc.Parent = F local M, bind = data.meta, bindings(data.meta) local map, done = { items = {}, heads = {}, tones = M.tones, hairs = M.hairs }, {}
	local function use(id: number, cat: string?, it: any, f: number): { any } -- części jednego kawałka: [nazwa, kolor albo "art"]
		local crop = cat and cropOf(cat, it) local key = `{id}_{f}{if crop == SUIT then "s" else ""}` local L = done[key] if not L then L = {} done[key] = L for g, G in cut(data, id, crop, it and it.zones) do local nm = `gear_{key}_{g}` L[#L + 1] = { nm, g } Mesh.job(function() local p = weld(nm, { G }, bind, if cat == "jackets" or cat == "pants" then FIT[f] else nil) p.Parent = parts end) end end return L end
	local A = Instance.new("Folder") A.Name = "art" A.Parent = F local function decal(n: string, im: any) local t = Instance.new("Decal") :: any t.Name = n t.TextureContent = im.content t:SetAttribute("tex", im.name) t.Parent = A end
	local function make(cat: string, it: any) local f = 1 if it.fit then local v = it.fit[1] f = if v < 0.004 then 1 elseif v < 0.0125 then 2 else 3 end local o = {} for _, id in it.hi do for _, q in use(id, cat, it, f) do local g = q[2] local c = if g == "art" then it.id elseif g == 29 then STEEL else it.pal[tostring(g)] or it.pal[g] or (cat == "skis" and 0x1a1d23) or 0x1a1d23 o[#o + 1] = { q[1], c, if g == "art" then M.pieces[id + 1].R else g } end end
			local c = cropOf(cat, it) decal(it.id, Mesh.image("art_" .. it.id, c[3], c[4], sheet(data, it, c))) Mesh.wait() map.items[it.id] = o end
	for cat, list in M.items do for _, it in list do if Mesh.live then lazy[it.id] = { make, cat, it } else make(cat, it) end end end
	map.base = {} for _, id in M.base.skis.hi do for _, q in use(id, nil, nil, 1) do map.base[#map.base + 1] = { q[1], q[2], q[2] } end end for h, o in M.base.heads do local L = {} for _, id in o.hi do for _, q in use(id, nil, nil, 1) do L[#L + 1] = { q[1], q[2], q[2] } end end map.heads[h] = L end map.ski = {} for _, it in M.items.skis do map.ski[it.id] = it.pal end
	-- pozostali narciarze: cały strój to jedna siatka i jeden obraz
	local function find(cat: string, id: string): any for _, it in M.items[cat] do if it.id == id then return it end end return M.items[cat][1] end
	for n, L in NPC do local w, h = 512, 256 local o = buffer.create(w * h * 4) local G, pal = {}, {} local S = { skis = L[1], jackets = L[2], pants = L[3], helmets = L[4], goggles = L[5], gloves = "w" .. (n % 5), boots = "b" .. (n % 5) }
		for cat, id in S do local it = find(cat, id) for R, c in it.pal do pal[tonumber(R) :: number] = c end for _, z in it.zones do local b = Blob.bytes(data.blob, z.d) for y = z.y // 2, (z.y + z.h) // 2 - 1 do for x = z.x // 2, (z.x + z.w) // 2 - 1 do local sx, sy = math.clamp(x * 2 - z.x, 0, z.w - 1), math.clamp(y * 2 - z.y, 0, z.h - 1) buffer.writeu32(o, (y * w + x) * 4, buffer.readu32(b, (sy * z.w + sx) * 4)) end end end for _, q in it.lo do for _, g in cut(data, q, nil, nil) do G[#G + 1] = g end end end
		for _, q in M.base.skis.lo do for _, g in cut(data, q, nil, nil) do G[#G + 1] = g end end for _, q in M.base.heads[if n % 3 == 0 then "pony" else "none"].lo do for _, g in cut(data, q, nil, nil) do G[#G + 1] = g end end pal[29] = STEEL pal[3] = 0xe2b08c pal[20] = 0x6b4226
		for R, s in M.sw do local c = pal[R - 1] or 0x1a1d23 local v = 0xff000000 + bit32.lshift(bit32.band(c, 255), 16) + bit32.band(c, 0xff00) + bit32.rshift(c, 16) for y = s[2] // 2 - 6, s[2] // 2 + 6 do for x = s[1] // 2 - 6, s[1] // 2 + 6 do if x >= 0 and y >= 0 and x < w and y < h then buffer.writeu32(o, (y * w + x) * 4, v) end end end end
		Mesh.job(function() local im = Mesh.image("npc" .. n, w, h, o) local p = weld("npc" .. n, G, bind, nil, true) Mesh.paint(p, im) p.Parent = npc end) end Mesh.wait()
	-- ikony sklepu na wspólnych arkuszach
	local IW, IH, PER = 130, 90, 7 local L = {} for cat, list in M.items do for _, it in list do L[#L + 1] = it end end table.sort(L, function(a, b) return a.id < b.id end) local icons = {} for s = 0, (#L - 1) // 77 do local b = buffer.create(1024 * 1024 * 4) for i = s * 77 + 1, math.min(#L, s * 77 + 77) do local it = L[i] local k = i - s * 77 - 1 local X, Y = k % PER * 146, k // PER * 93 local q = Blob.bytes(data.blob, it.icon.d) for y = 0, it.icon.h - 1 do buffer.copy(b, ((Y + y) * 1024 + X) * 4, q, y * it.icon.w * 4, it.icon.w * 4) end icons[it.id] = { s + 1, X, Y, it.icon.w, it.icon.h } end decal("icons" .. (s + 1), Mesh.image("icons" .. (s + 1), 1024, 1024, b)) end map.icons = icons
	local v = Instance.new("StringValue") v.Name = "map" v.Value = Http:JSONEncode(map) v.Parent = F local bs = Instance.new("StringValue") bs.Name = "inv" bs.Value = Http:JSONEncode(M.inv) bs.Parent = F made = if Mesh.live then map else nil return F
end

-------------------------------------------------------------------- W GRZE
local src: any, map: any, binds: any, inverse: any
--- Podłącza gotowe części (folder `gear`).
function Rig.setup(folder: Instance) src = folder map = made or Http:JSONDecode((folder :: any).map.Value) binds = bindings({ inv = Http:JSONDecode((folder :: any).inv.Value) }) inverse = {} for k, c in binds do inverse[k] = c:Inverse() end Rig.map = map end
function Rig.icon(id: string): any return map.icons[id] end
function Rig.content(name: string): any local d = src.art:FindFirstChild(name) return d and d.TextureContent end
local function hexC(h: any): Color3 if type(h) == "string" then return Color3.fromHex(h) end return Color3.fromRGB(bit32.rshift(h, 16), bit32.band(bit32.rshift(h, 8), 255), bit32.band(h, 255)) end
local function shade(p: any, R: number) -- wykończenie powierzchni według rodzaju części
	p.Material = Enum.Material.SmoothPlastic if R == 17 then p.Reflectance = 0.32 elseif R == 29 or R == 10 or R == 11 then p.Material = Enum.Material.Metal p.Reflectance = 0.06 elseif R == 14 or R == 25 or R == 8 or R == 6 or R == 23 then p.Reflectance = 0.05 end
end
function Rig.new(): any local o = setmetatable({ parts = {}, model = Instance.new("Model"), on = true, flexF = { { 0, 0, 0 }, { 0, 0, 0 } }, flexR = { { 0, 0 }, { 0, 0 } }, tw = { 0, 0, 0, 0 }, T = {} }, Rig) :: any o.model.Name = "skier" return o end
function Rig.clear(s) for _, q in s.parts do q.p:Destroy() end table.clear(s.parts) end
local function attach(s, p: any) p.Anchored = true p.Parent = s.model local bones = {} for _, b in p:GetChildren() do if b:IsA("Bone") then bones[#bones + 1] = b end end s.parts[#s.parts + 1] = { p = p, c = CF(p:GetAttribute("c")), b = bones } return p end
-- przedmioty budują się dopiero, gdy ktoś je zakłada albo ogląda w sklepie; `late` to postacie czekające na swoje części
local queue, late, working = {} :: { string }, {} :: { [any]: any }, false
local CATS = { "skis", "jackets", "pants", "helmets", "goggles", "gloves", "boots" }
local function missing(cfg: any): { string } local o = {} for _, cat in CATS do local id = cfg[cat] if id and lazy[id] then o[#o + 1] = id end end return o end
local function work()
	while #queue > 0 do local id = table.remove(queue, 1) :: string local q = lazy[id] if q then local ok, e = pcall(q[1], q[2], q[3]) lazy[id] = nil if not ok then warn("PEAKLINE: nie udało się zbudować " .. id .. ": " .. tostring(e)) end end
		for s, cfg in table.clone(late) do if #missing(cfg) == 0 then late[s] = nil s:dress(cfg) end end end working = false
end
--- Czy wszystkie zamówione przedmioty są gotowe.
function Rig.idle(): boolean return not working and #queue == 0 end
--- Ubiera narciarza gracza. `cfg`: identyfikatory przedmiotów i `look`.
function Rig.dress(s, cfg: any)
	local M = missing(cfg) late[s] = nil if #M > 0 then late[s] = table.clone(cfg) for i, id in M do local k = table.find(queue, id) if k then table.remove(queue, k) end table.insert(queue, i, id) end if not working then working = true task.defer(work) end if #s.parts > 0 then return end end
	s:clear() local look = cfg.look or {} local L = {} local function add(list: any, fix: any?) for _, q in list do local c = if fix then fix(q) else q[2] L[#L + 1] = { q[1], c, q[3] } end end local pal = map.ski[cfg.skis] or {}
	for _, cat in CATS do local I = map.items[cfg[cat]] if I then add(I, function(q) local R = q[3] if R == 17 and look.lens then return look.lens end if look.gear and (R == 5 or R == 7) then return look.gear end return q[2] end) end end
	add(map.base, function(q) return if look.gear and (q[3] == 13 or q[3] == 11) then look.gear else pal[tostring(q[2])] or 0x15171c end) add(map.heads[look.hair or "none"] or map.heads.none, function(q) return if q[2] == 20 then map.hairs[(look.hairColor or 0) + 1] elseif q[2] == 3 then map.tones[(look.skin or 1) + 1] else 0x15171c end)
	for _, q in L do local t = src.parts:FindFirstChild(q[1]) if not t then continue end local p = t:Clone() if type(q[2]) == "string" and string.sub(q[2], 1, 1) ~= "#" then p.Color = Color3.new(1, 1, 1) local d = src.art:FindFirstChild(q[2]) if d then p.TextureContent = d.TextureContent end else p.Color = hexC(q[2]) end shade(p, q[3]) attach(s, p) end
end
--- Gotowy strój innego narciarza albo półprzezroczysty duch rekordu.
function Rig.extra(s, n: number, ghost: boolean?) s:clear() local L = src.npc:GetChildren() local t = src.npc:FindFirstChild("npc" .. (n % #L + 1)) if not t then return end local p = t:Clone() if ghost then p.Transparency = 0.62 p.Color = Color3.fromRGB(90, 190, 255) p.TextureContent = Content.none p.CastShadow = false end attach(s, p) end
--- Ugięcie nart prosto z fizyki, tym samym wzorem co shader w grze.
local function flexAt(s, e: number, z: number, front: boolean): CFrame
	local d, m = if front then -0.17 - z else z - 0.19, if front then 0.71 else 0.45 if d <= 0 then return CFrame.identity end local q = math.min(d, m) local c = if front then s.flexF[e + 1] else s.flexR[e + 1] local a, b, g = c[1], c[2], if front then c[3] else 0
	local u, k = q * q * (a + q * (b + q * g)), q * (2 * a + q * (3 * b + 4 * q * g)) local w = s.tw[e * 2 + (if front then 1 else 2)] * math.min(1, d / m) return CF(0, (u + k * (d - q)) * K, -math.sign(z) * k * k * d / 6 * K) * CFrame.Angles(-math.atan(if front then -k else k), 0, math.atan(w))
end
--- Ustawia kości części. `skier`: przetłumaczona postać z gry (root → pivot → rig → bones).
function Rig.draw(s, skier: any)
	local root, piv = skier.root, skier.pivot local on = root.visible if on ~= s.on then s.on = on s.model.Parent = if on then s.home else nil end if not on then return end
	local p, q, v, w = root.position, root.quaternion, piv.position, piv.quaternion local at = V3(p.x, p.y, p.z) * K local R = CF(0, 0, 0, q.x, q.y, q.z, q.w) * CF(v.x * K, v.y * K, v.z * K, w.x, w.y, w.z, w.w) * CF(0, -0.92 * K, 0) local T = s.T
	local B = skier.bones for i = 0, 18 do local b = B[i] local o, r = b.position, b.quaternion local n = "b" .. i local W = R * CF(o.x * K, o.y * K, o.z * K, r.x, r.y, r.z, r.w) T[n] = inverse[n] * W if (i == 15 or i == 16) and not s.plain then local e = i - 15 for k, z in NODES do local f = `f{e}{k}` T[f] = inverse[f] * (W * inverse[n] * binds[f] * flexAt(s, e, z[1], z[2])) end end end
	local base = CF(at) for _, P in s.parts do P.p.CFrame = base * P.c for _, b in P.b do local t = T[b.Name] if t then b.Transform = t end end end
end
function Rig.destroy(s) late[s] = nil s:clear() s.model:Destroy() end
return Rig
