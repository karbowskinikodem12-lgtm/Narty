--!native
--!optimize 2
-- Budowa świata trasy z danych gry: teren ze sztruksem i puchem, skocznie, budynki, modele, las, Alpy na horyzoncie i wyciąg.
local Blob = require(script.Parent.Parent.phys.Blob) local World = require(script.Parent.Parent.phys.World) local Mesh = require(script.Parent.Mesh)
local K = Mesh.K local V3 = Vector3.new local floor, clamp, abs, min, max = math.floor, math.clamp, math.abs, math.min, math.max
local Bake = {}
local function srgb(v: number): number return if v <= 0.0031308 then v * 12.92 else 1.055 * v ^ (1 / 2.4) - 0.055 end
local function sm(a: number, b: number, x: number): number local t = clamp((x - a) / (b - a), 0, 1) return t * t * (3 - 2 * t) end
local function folder(n: string, p: Instance): Instance local f = Instance.new("Folder") f.Name = n f.Parent = p return f end
Bake.folder = folder
--- Kafelki powierzchni wspólne dla wszystkich tras: sztruks, puch, skała, szorstkość i siatka ochronna.
function Bake.surfaces(data: any): any
	local S: any = {} for k, t in data.meta.surf do S[k] = { W = t.W, H = t.H, c = Mesh.image(k .. "_c", t.w, t.h, Blob.bytes(data.blob, t.c), true), n = Mesh.image(k .. "_n", t.w, t.h, Blob.bytes(data.blob, t.n), true) } end
	local function flat(name: string, w: number, h: number, f: (number, number) -> (number, number, number, number)) local b = buffer.create(w * h * 4) for y = 0, h - 1 do for x = 0, w - 1 do local r, g, bl, a = f(x, y) buffer.writeu32(b, (y * w + x) * 4, r + g * 256 + bl * 65536 + a * 16777216) end end return Mesh.image(name, w, h, b, true) end
	S.r78 = flat("rough78", 16, 16, function() return 200, 200, 200, 255 end) S.r92 = flat("rough92", 16, 16, function() return 235, 235, 235, 255 end)
	S.net = flat("net", 64, 64, function(x, y) local a, b = (x + y) % 16, (x - y) % 16 local on = a < 2 or b < 2 return 255, 255, 255, if on then 255 else 0 end) return S
end

--- Teren: rzędy co 2,6 m, gęsta środkowa część i rzadkie boki. Krawędź trasy biegnie dokładnie po brzegu sztruksu.
local ROWS = 96 -- najwyżej; szerszy teren dostaje krótsze kawałki, bo siatka Robloxa ma limit 20 000 trójkątów
function Bake.terrain(W: any, S: any, parent: Instance)
	local T, C = W.terrain, W.course local nc, nr, off, cr, ds, d0, h, nx, ny, nz, pw, ic, ru, ao, vis = T.nc, T.nr, T.off, T.cr, T.ds, T.d0, T.h, T.nx, T.ny, T.nz, T.pw, T.ic, T.ru, T.ao, T.vis
	-- komórka jest „ratrakowana", gdy oba jej brzegi leżą na trasie; brzegową kolumnę przesuwamy na sam brzeg
	local O, side = table.create(nr), table.create(nr) for r = 0, nr - 1 do local d = d0 + r * ds local hw = C:half(d) local o = table.clone(off) local a, b = 0, 0 if d > -60 and d < C.len + 90 then local bl, br = 1e9, 1e9 for c = 2, nc - 1 do local e = abs(off[c] + hw) if e < bl then bl = e a = c end e = abs(off[c] - hw) if e < br then br = e b = c end end o[a] = -hw o[b] = hw end O[r + 1] = o side[r + 1] = { a, b } end
	local function at(r: number, c: number): (number, number, number, number, number, number) -- położenie i normalna po przesunięciu kolumny
		local i = r * nc + c local o = O[r + 1][c] local x, z = cr[r + 1] + o, -(d0 + r * ds) if o == off[c] then return x, h[i], z, nx[i], ny[i], nz[i] end
		local q = if o < off[c] then c - 1 else c + 1 local t = (o - off[c]) / (off[q] - off[c]) local j = r * nc + q local X, Y, Z = nx[i] + (nx[j] - nx[i]) * t, ny[i] + (ny[j] - ny[i]) * t, nz[i] + (nz[j] - nz[i]) * t local l = 1 / math.sqrt(X * X + Y * Y + Z * Z) return x, h[i] + (h[j] - h[i]) * t, z, X * l, Y * l, Z * l
	end
	local function new() return { P = {}, N = {}, C = {}, U = {}, I = {}, map = {}, n = 0 } end
	local function vert(M: any, r: number, c: number, kind: number, key: number): number
		local k = (r * nc + c) * 8 + key local v = M.map[k] if v then return v end local x, y, z, X, Y, Z = at(r, c) local i = r * nc + c local a = #M.P
		M.P[a + 1] = x * K M.P[a + 2] = y * K M.P[a + 3] = z * K M.N[a + 1] = X M.N[a + 2] = Y M.N[a + 3] = Z
		local cR, cG, cB = 0.905, 0.922, 0.940 local rough, ice, pow = ru[i], ic[i], pw[i] if kind ~= 1 then cR, cG, cB = 0.945, 0.955, 0.968 end
		if kind == 3 then cR, cG, cB = 1, 1, 1 else local p = sm(0.12, 0.62, pow) cR += (0.945 - cR) * p cG += (0.955 - cG) * p cB += (0.968 - cB) * p local q = sm(0.2, 0.7, rough) cR += (0.88 - cR) * q cG += (0.9 - cG) * q cB += (0.925 - cB) * q local e = sm(0.25, 0.75, ice) * (1 - p) * 0.88 cR += (0.655 - cR) * e cG += (0.757 - cG) * e cB += (0.83 - cB) * e local st = sm(0.75, 0.6, Y) * 0.7 if kind == 2 and st > 0 then cR += (0.3 - cR) * st cG += (0.29 - cG) * st cB += (0.28 - cB) * st end end
		local s = (0.72 + 0.28 * ao[i]) * (0.74 + 0.26 * vis[i]) M.C[a + 1] = srgb(cR * s) M.C[a + 2] = srgb(cG * (s + (1 - s) * 0.12)) M.C[a + 3] = srgb(cB * (s + (1 - s) * 0.25))
		local u = #M.U if kind == 1 then M.U[u + 1] = O[r + 1][c] / S.groom.W M.U[u + 2] = z / S.groom.H elseif kind == 2 then M.U[u + 1] = x / S.powder.W M.U[u + 2] = z / S.powder.H else local w = S.rock.W if key == 3 then M.U[u + 1] = z / w M.U[u + 2] = -y / w else M.U[u + 1] = x / w M.U[u + 2] = -y / w end end
		v = M.n + 1 M.n = v M.map[k] = v return v
	end
	-- stromizna ponad próg skały (dodatnia: skała), lekko poszarpana, żeby granica nie była prostą linią
	local W1 = {} local function steep(r: number, c: number): number local i = r * nc + c local v = W1[i] if v then return v end v = 0.66 - ny[i] + math.noise((cr[r + 1] + off[c]) * 0.06, (d0 + r * ds) * 0.06) * 0.08 if abs(v) < 1e-4 then v = -1e-4 end W1[i] = v return v end
	local function cut(M: any, r1: number, c1: number, r2: number, c2: number, w1: number, w2: number, kind: number, key: number): number
		local i, j = r1 * nc + c1, r2 * nc + c2 local k = -((min(i, j) * 1048576 + max(i, j)) * 8 + key) local v = M.map[k] if v then return v end
		local a, b, t = vert(M, r1, c1, kind, key), vert(M, r2, c2, kind, key), math.clamp(w1 / (w1 - w2), 0.06, 0.94) v = M.n + 1 M.n = v M.map[k] = v
		for _, T in { M.P, M.N, M.C } do for q = -2, 0 do local x = T[a * 3 + q] T[v * 3 + q] = x + (T[b * 3 + q] - x) * t end end for q = -1, 0 do local x = M.U[a * 2 + q] M.U[v * 2 + q] = x + (M.U[b * 2 + q] - x) * t end return v
	end
	local zones = { { 1, nc } } for c = 1, nc do if off[c] >= -232 then zones = { { 1, c }, { c, nc + 1 - c }, { nc + 1 - c, nc } } break end end
	for z, Z in zones do local rows = min(if z == 2 then ROWS else ROWS * 2, 16500 // (2 * max(1, Z[2] - Z[1])))
		for r0 = 0, nr - 2, rows do local L = { new(), new(), new() }
			for r = r0, min(r0 + rows, nr - 1) - 1 do local A, B = side[r + 1], side[r + 2]
				for c = Z[1], Z[2] - 1 do
					local function tri(r1, c1, r2, c2, r3, c3) -- trójkąt trafia do sztruksu, puchu albo skały
						local g = A[1] > 0 and B[1] > 0 if g then for _, e in { { r1, c1 }, { r2, c2 }, { r3, c3 } } do local s = if e[1] == r then A else B if e[2] < s[1] or e[2] > s[2] then g = false break end end end
						if g then local M = L[1] local n = #M.I M.I[n + 1] = vert(M, r1, c1, 1, 1) M.I[n + 2] = vert(M, r2, c2, 1, 1) M.I[n + 3] = vert(M, r3, c3, 1, 1) return end
						local w1, w2, w3 = steep(r1, c1), steep(r2, c2), steep(r3, c3) local i = r1 * nc + c1 local key = if abs(nx[i]) > abs(nz[i]) then 3 else 4
						if w1 > 0 and w2 > 0 and w3 > 0 then local M = L[3] local n = #M.I M.I[n + 1] = vert(M, r1, c1, 3, key) M.I[n + 2] = vert(M, r2, c2, 3, key) M.I[n + 3] = vert(M, r3, c3, 3, key) return end
						if w1 <= 0 and w2 <= 0 and w3 <= 0 then local M = L[2] local n = #M.I M.I[n + 1] = vert(M, r1, c1, 2, 2) M.I[n + 2] = vert(M, r2, c2, 2, 2) M.I[n + 3] = vert(M, r3, c3, 2, 2) return end
						-- granica skały biegnie przez trójkąt tam, gdzie zbocze robi się strome: samotny róg z jednej strony, czworokąt z drugiej
						if (w1 > 0) == (w2 > 0) then r1, c1, r2, c2, r3, c3, w1, w2, w3 = r3, c3, r1, c1, r2, c2, w3, w1, w2 elseif (w1 > 0) == (w3 > 0) then r1, c1, r2, c2, r3, c3, w1, w2, w3 = r2, c2, r3, c3, r1, c1, w2, w3, w1 end
						for s = 1, 2 do local lone = s == 1 local kind = if (w1 > 0) == lone then 3 else 2 local k = if kind == 3 then key else 2 local M = L[kind] local p, q = cut(M, r1, c1, r2, c2, w1, w2, kind, k), cut(M, r1, c1, r3, c3, w1, w3, kind, k)
							if lone then local n = #M.I M.I[n + 1] = vert(M, r1, c1, kind, k) M.I[n + 2] = p M.I[n + 3] = q else local u, v = vert(M, r2, c2, kind, k), vert(M, r3, c3, kind, k) local n = #M.I M.I[n + 1] = p M.I[n + 2] = u M.I[n + 3] = v M.I[n + 4] = p M.I[n + 5] = v M.I[n + 6] = q end end end
					-- przekątna tam, gdzie krawędź trasy przechodzi do sąsiedniej kolumny, biegnie razem z krawędzią
					local flip = (A[1] == c and B[1] == c + 1) or (A[2] == c and B[2] == c + 1)
					if flip then tri(r, c, r, c + 1, r + 1, c + 1) tri(r, c, r + 1, c + 1, r + 1, c) else tri(r, c, r, c + 1, r + 1, c) tri(r, c + 1, r + 1, c + 1, r + 1, c) end
				end end
			for k, M in L do if #M.I == 0 then continue end local t = ({ "groom", "powder", "rock" })[k] Mesh.job(function() local p = Mesh.build(`{t}_{z}_{r0}`, M) Mesh.surface(p, S[t].c, S[t].n, if k == 3 then S.r92 else S.r78) p.Parent = parent end) end
			Mesh.breathe()
		end end
end

--- Materiał części według rodzaju materiału z gry.
local function dress(p: any, kind: string, d: any, S: any, tex: any)
	if d.pic and d.pic >= 0 then Mesh.paint(p, tex[d.pic + 1]) p.Material = Enum.Material.SmoothPlastic if kind == "emit" then p:SetAttribute("lit", true) end
	elseif kind == "snowy" then Mesh.surface(p, S.powder.c, S.powder.n, S.r78)
	elseif kind == "net" then Mesh.surface(p, S.net, nil, S.r92, true) p.CastShadow = false
	elseif kind == "metal" then p.Material = Enum.Material.Metal p.Reflectance = 0.08
	elseif kind == "glow" or kind == "emit" then p.Material = Enum.Material.Neon p.CastShadow = false
	elseif kind == "lamp" then p:SetAttribute("lit", true)
	elseif d.rough and d.rough < 0.1 then p.Material = Enum.Material.Glass p.Reflectance = 0.25
	else p.Material = Enum.Material.Plastic end
	if d.tr == 1 and kind ~= "net" then p.Transparency = 0.35 p.CastShadow = false end
end
local function hexC(h: number): Color3 return Color3.fromRGB(bit32.rshift(h, 16), bit32.band(bit32.rshift(h, 8), 255), bit32.band(h, 255)) end
--- Nieruchome siatki trasy i modele ustawione wiele razy.
function Bake.props(D: any, S: any, parent: Instance)
	local V, b = D.meta, D.blob local tex = {} for i, t in V.tex do Mesh.job(function() tex[i] = Mesh.image(`{V.id}_t{i}`, t.w, t.h, Blob.bytes(b, t.d)) end, if t.w * t.h > 400000 then 2 else 1) end Mesh.wait() local modes = {} local function dir(m: string) modes[m] = modes[m] or folder("mode_" .. m, parent) return modes[m] end
	local twin = {} for _, s in V.stat do if s.mode == "freeride" then twin[`{s.kind}_{s.n}_{s.t}_{s.lo[1]}_{s.lo[2]}_{s.lo[3]}`] = s end end local same, all = 0, 0 for _, s in V.stat do if s.mode == "trick" then all += 1 end if s.mode == "trick" and twin[`{s.kind}_{s.n}_{s.t}_{s.lo[1]}_{s.lo[2]}_{s.lo[3]}`] then twin[s] = true same += 1 end end if same < all then twin = {} same = 0 end
	local iseen = {} for _, q in V.inst do if q.mode == "freeride" then iseen[q.g * 1000 + q.n] = true end end
	for i, s in V.stat do if twin[s] then continue end local home = dir(s.mode) Mesh.job(function() local o = Mesh.read(b, s) o.two = s.two == 1 if s.kind == "snowy" then o.U = table.create(#o.P // 3 * 2) for q = 1, #o.P // 3 do o.U[q * 2 - 1] = o.P[q * 3 - 2] / K / S.powder.W o.U[q * 2] = o.P[q * 3] / K / S.powder.H end elseif s.kind == "net" and o.U then for q = 1, #o.U do o.U[q] *= 1 end end local p = Mesh.build(`{V.id}_s{i}_{s.kind}`, o) dress(p, s.kind, s, S, tex) p.Parent = home end) end if same > 0 then parent:SetAttribute("same", same) end
	local protos = {} for i, g in V.geos do Mesh.job(function() local o = Mesh.read(b, g) o.lod = g.t > 400 local p = Mesh.build(`{V.id}_g{i}_{g.kind}`, o) dress(p, g.kind, g, S, tex) protos[i] = { p = p, c = p.Position, s = p.Size } end) end Mesh.wait()
	local flipped = 0 for _, q in V.inst do if same > 0 and q.mode == "trick" and iseen[q.g * 1000 + q.n] then continue end local G = protos[q.g + 1] local m = Blob.get(b, q.m) for i = 0, q.n - 1 do local a = i * 12 local X, Y, Z = V3(m[a + 1], m[a + 2], m[a + 3]), V3(m[a + 4], m[a + 5], m[a + 6]), V3(m[a + 7], m[a + 8], m[a + 9]) local sx, sy, sz = X.Magnitude, Y.Magnitude, Z.Magnitude if X:Cross(Y):Dot(Z) < 0 then flipped += 1 X = -X end
			local R = CFrame.fromMatrix(Vector3.zero, X / sx, Y / sy, Z / sz) local p = G.p:Clone() local s = V3(sx, sy, sz) p.Size = G.s * s p.CFrame = R * CFrame.new(G.c * s) + V3(m[a + 10], m[a + 11], m[a + 12]) * K if q.c then p.Color = hexC(q.c[i + 1]) end p.Parent = dir(q.mode) end end
	if flipped > 0 then warn("odbicia lustrzane: " .. flipped) end return modes
end

--- Gatunki drzew: model z bliska i dwa skrzyżowane obrazki z daleka.
function Bake.trees(lib: any, parent: Instance)
	local L, b = lib.meta, lib.blob local A = L.tex[L.atlas + 1] local atlas, imp = Mesh.image("boughs", A.w, A.h, Blob.bytes(b, A.d), true), Mesh.image("impostor", L.imp.w, L.imp.h, Blob.bytes(b, L.imp.d), true) local out = {}
	for i, t in L.trees do local o = Mesh.read(b, t, 1) o.two = true for j = 1, #o.N, 3 do o.N[j + 1] += 0.35 local l = 1 / math.sqrt(o.N[j] ^ 2 + o.N[j + 1] ^ 2 + o.N[j + 2] ^ 2) o.N[j] *= l o.N[j + 1] *= l o.N[j + 2] *= l end o.lod = true local p = Mesh.build("tree" .. i, o) Mesh.surface(p, atlas, nil, nil, true)
		local P, N, U, I, n, w = {}, {}, {}, {}, #L.trees, 0.5 / 1.5 for q, a in { 0.3, 0.3 + math.pi / 2 } do local x, z, v = math.cos(a) * w, math.sin(a) * w, (q - 1) * 4 for j, e in { { -x, 0, -z, 0, 1 }, { x, 0, z, 1, 1 }, { -x, 1, -z, 0, 0 }, { x, 1, z, 1, 0 } } do P[#P + 1] = e[1] P[#P + 1] = e[2] P[#P + 1] = e[3] local s = if j % 2 == 1 then -1 else 1 local nn = V3(x / w * s * 0.6, if j < 3 then 0.75 else 1, z / w * s * 0.6).Unit N[#N + 1] = nn.X N[#N + 1] = nn.Y N[#N + 1] = nn.Z U[#U + 1] = (i - 1 + e[4] * 0.98 + 0.01) / n U[#U + 1] = e[5] end for _, k in { 1, 2, 3, 2, 4, 3 } do I[#I + 1] = v + k end end
		local f = Mesh.build("far" .. i, { P = P, N = N, U = U, I = I, two = true }) Mesh.surface(f, imp, nil, nil, true) f.CastShadow = false p.Name = "near" .. i f.Name = "far" .. i for _, q in { p, f } do q:SetAttribute("c", q.Position) q.Parent = parent end end
end
--- Szablony drzew odczytane z folderu (w grze siatki są już wgrane).
function Bake.kinds(dir: any): any local o = {} local i = 1 while dir:FindFirstChild("near" .. i) do local n, f = dir["near" .. i], dir["far" .. i] o[i] = { near = n, far = f, c = n:GetAttribute("c"), s = n.Size, fc = f:GetAttribute("c"), fs = f.Size } i += 1 end return o end
--- Modele wyciągu: krzesełko, pasażer i koło, każdy jako jedna siatka (kurtka pasażera osobno, bo ma różne kolory).
function Bake.models(lib: any, parent: Instance)
	for name, list in lib.meta.models do if name == "person_stand" or name == "person_cheer" then continue end local groups = {} for _, d in list do local k = if d.mat == "carpaint" then "tint" else "body" local G = groups[k] if not G then G = { P = {}, N = {}, C = {}, I = {} } groups[k] = G end local o = Mesh.read(lib.blob, d) local n = #G.P // 3 for i = 1, #o.P do G.P[#G.P + 1] = o.P[i] G.N[#G.N + 1] = o.N[i] G.C[#G.C + 1] = if k == "tint" then 1 elseif o.C then o.C[i] else 0.9 end for i = 1, #o.I do G.I[#G.I + 1] = o.I[i] + n end end
		for k, G in groups do local p = Mesh.build(`{name}_{k}`, G) p.Material = Enum.Material.Plastic p:SetAttribute("c", p.Position) p.Parent = parent end end
	-- kryształ: ośmiościan z płaskimi ściankami
	local P, N, I = {}, {}, {} for _, y in { 1, -1 } do for q = 0, 3 do local a, b = q * math.pi / 2, (q + 1) * math.pi / 2 local A, B, T = V3(math.cos(a) * 0.5, 0, math.sin(a) * 0.5), V3(math.cos(b) * 0.5, 0, math.sin(b) * 0.5), V3(0, y * 0.5, 0) local m = (A + B + T).Unit for _, v in if y > 0 then { A, T, B } else { A, B, T } do P[#P + 1] = v.X P[#P + 1] = v.Y P[#P + 1] = v.Z N[#N + 1] = m.X N[#N + 1] = m.Y N[#N + 1] = m.Z I[#I + 1] = #I + 1 end end end
	local c = Mesh.build("crystal", { P = P, N = N, I = I }) c.CastShadow = false c.Parent = parent
end
--- Lina wyciągu: cienka wstęga w dwóch płaszczyznach, pocięta na odcinki.
function Bake.cable(loop: { { number } }, parent: Instance)
	local n, w = #loop, 0.035 local i0 = 1 while i0 <= n do local P, N, I, C = {}, {}, {}, {} for i = i0, min(n, i0 + 69) do local a, b = loop[i], loop[i % n + 1] for _, q in { { w, 0 }, { 0, w } } do local v = #P // 3 for _, e in { { a, 1 }, { a, -1 }, { b, 1 }, { b, -1 } } do P[#P + 1] = (e[1][1] + q[1] * e[2]) * K P[#P + 1] = (e[1][2] + q[2] * e[2]) * K P[#P + 1] = e[1][3] * K N[#N + 1] = 0 N[#N + 1] = 1 N[#N + 1] = 0 C[#C + 1] = 0.12 C[#C + 1] = 0.13 C[#C + 1] = 0.15 end for _, k in { 1, 2, 3, 2, 4, 3 } do I[#I + 1] = v + k end end end local nm = "cable" .. i0 Mesh.job(function() local p = Mesh.build(nm, { P = P, N = N, I = I, C = C, two = true }) p.CastShadow = false p.Parent = parent end) i0 += 70 end
end
--- Las trasy: pola 60 × 90 m jak w grze; każde ma drzewa `near` (bryły) i `far` (obrazki), a scena pokazuje jedne albo drugie.
function Bake.forest(D: any, kinds: any): any
	local v = Blob.get(D.blob, D.meta.trees.v) local cells, all = {}, {} for i = 0, D.meta.trees.n - 1 do local a = i * 9 local x, y, z, h, fat, kind, rot, tint, warm = v[a + 1], v[a + 2], v[a + 3], v[a + 4], v[a + 5], v[a + 6], v[a + 7], v[a + 8], v[a + 9] local G = kinds[kind + 1] local key = `{floor(-z / 60)}_{floor(x / 90)}` local C = cells[key] if not C then local near, far = Instance.new("Folder"), Instance.new("Folder") near.Name = "near" .. key far.Name = "far" .. key C = { near = near, far = far, x = (floor(x / 90) + 0.5) * 90, z = -(floor(-z / 60) + 0.5) * 60, y = y, mode = 0 } cells[key] = C all[#all + 1] = C end
		local R, s, o = CFrame.Angles(0, rot, 0), V3(h * fat, h, h * fat) * K, V3(x, y - 0.25, z) * K local col = Color3.new(min(1, srgb(tint * (1 + warm * 0.1))), min(1, srgb(tint)), min(1, srgb(tint * (1.01 - warm * 0.12))))
		for _, q in { { "near", G.near, G.c, G.s }, { "far", G.far, G.fc, G.fs } } do local p = q[2]:Clone() p.Size = q[4] * s p.CFrame = R * CFrame.new(q[3] * s) + o p.Color = col local sa = p:FindFirstChildOfClass("SurfaceAppearance") if sa then sa.Color = col end p.Parent = C[q[1]] end if i % 400 == 399 then task.wait() end end return all
end

--- Alpy na horyzoncie: prawdziwa rzeźba z kolorem wypalonym z gry. Siatka Robloxa ma najwyżej 2048 studs, więc daleko za trasą odległości są zagęszczone
--- (kierunek i wysokość nad horyzontem zostają), a pierścień jest pocięty na kawałki, które się w tym mieszczą.
local NEAR, SOFT, LIMIT = 900, 1700, 2000
function Bake.far(D: any, parent: Instance)
	local f = D.meta.far if not f then return end local p, A = Blob.get(D.blob, f.p), f.A for i = 1, #p do p[i] *= f.k end
	local x0, x1, z0, z1, y0 = 1e9, -1e9, 1e9, -1e9, 0 for a = 1, A * 3, 3 do x0 = min(x0, p[a]) x1 = max(x1, p[a]) z0 = min(z0, p[a + 2]) z1 = max(z1, p[a + 2]) y0 += p[a + 1] / A end local mid = V3((x0 + x1) / 2, y0, (z0 + z1) / 2)
	local function raw(r, a) local i = (r * A + a % A) * 3 return V3(p[i + 1], p[i + 2], p[i + 3]) end
	local pos = table.create(f.R * A) for r = 0, f.R - 1 do for a = 0, A - 1 do local q = raw(r, a) - mid local d = math.sqrt(q.X * q.X + q.Z * q.Z) local e = if d > NEAR then (NEAR + SOFT * (1 - math.exp((NEAR - d) / SOFT))) / d else 1 pos[r * A + a + 1] = (q * e + mid) * K end end
	local function pt(r, a) return pos[r * A + a % A + 1] end
	local pics = {} for i, t in f.tex do Mesh.job(function() pics[i] = Mesh.image(`{D.meta.id}_far{t.r0}_{t.s}`, t.w, t.h, Blob.bytes(D.blob, t.d)) end) end Mesh.wait()
	for i, t in f.tex do local im = pics[i] local n, s0 = 0, t.s * 85 local eu, ev = (t.g or 0.5) / t.w, 0.5 / t.h local turn = 0 for r = t.r0, t.r1 - 1, 3 do for a = s0, s0 + 84, 3 do local q0 = pt(r, a) turn += math.sign((pt(r, a + 1) - q0):Cross(pt(r + 1, a) - q0).Y) end end local up = turn > 0
		-- pola siatki dzielone na kawałki mieszczące się w limicie Robloxa; im mniej kawałków, tym krótsze wczytywanie
		local function build(L: { number })
			local P, N, U, I, id, c = {}, {}, {}, {}, {}, 0
			local function vert(r: number, a: number): number
				local k = r * 1000 + a local v = id[k] if v then return v end c += 1 id[k] = c local q = pt(r, a) P[c * 3 - 2] = q.X P[c * 3 - 1] = q.Y P[c * 3] = q.Z
				local m = (raw(r, a + 1) - raw(r, a - 1)):Cross(raw(min(r + 1, f.R - 1), a) - raw(max(r - 1, 0), a)) if m.Y < 0 then m = -m end m = m.Unit N[c * 3 - 2] = m.X N[c * 3 - 1] = m.Y N[c * 3] = m.Z U[c * 2 - 1] = eu + (a - s0) / 85 * (1 - 2 * eu) U[c * 2] = ev + (r - t.r0) / (t.r1 - t.r0) * (1 - 2 * ev) return c
			end
			for _, k in L do local r, a = k // 1000, k % 1000 local i, j, l, m = vert(r, a), vert(r, a + 1), vert(r + 1, a), vert(r + 1, a + 1) for _, v in if up then { i, j, l, j, m, l } else { i, l, j, j, l, m } do I[#I + 1] = v end end
			n += 1 local nm = `{D.meta.id}_far{t.r0}_{t.s}_{n}` Mesh.job(function() local o = Mesh.build(nm, { P = P, N = N, U = U, I = I }) Mesh.paint(o, im) o.CastShadow = false o.Parent = parent end)
		end
		local function split(L: { number })
			local lo, hi, big = V3(1e9, 1e9, 1e9), V3(-1e9, -1e9, -1e9), Vector3.zero for _, k in L do local r, a = k // 1000, k % 1000 local p1, p2, p3, p4 = pt(r, a), pt(r, a + 1), pt(r + 1, a), pt(r + 1, a + 1) local u, v = p1:Min(p2):Min(p3):Min(p4), p1:Max(p2):Max(p3):Max(p4) lo = lo:Min(u) hi = hi:Max(v) big = big:Max(v - u) end
			local e = hi - lo local m = max(e.X, e.Y, e.Z) if m <= LIMIT or #L < 2 then return build(L) end local ax = if m == e.X then "X" elseif m == e.Z then "Z" else "Y"
			local parts = max(2, math.ceil((e :: any)[ax] / max(LIMIT * 0.5, LIMIT - (big :: any)[ax]))) local G = {} for i = 1, parts do G[i] = {} end for _, k in L do local r, a = k // 1000, k % 1000 local c = ((pt(r, a) + pt(r + 1, a + 1)) / 2 :: any)[ax] local g = G[math.clamp(floor((c - (lo :: any)[ax]) / (e :: any)[ax] * parts) + 1, 1, parts)] g[#g + 1] = k end
			for _, g in G do if #g > 0 and #g < #L then split(g) elseif #g > 0 then build(g) end end
		end
		local L = {} for r = t.r0, t.r1 - 1 do for a = s0, s0 + 84 do L[#L + 1] = r * 1000 + a end end split(L)
	end
end

--- Cała trasa w jednym folderze. `D`: dane fizyki, `V`: dane obrazu. Drzewa stawia dopiero gra (Bake.forest), bo to same kopie.
function Bake.trail(D: any, V: any, S: any, parent: Instance, log: any?): Instance
	local F = folder("trail_" .. D.meta.id, parent) local W = World.new(D.meta, D.blob, "trick") local function step(n: string, f: (Instance) -> ()) local t = os.clock() f(folder(n, F)) Mesh.wait() if log then log(`{n} {math.floor((os.clock() - t) * 1000)} ms`) end end
	step("terrain", function(f) Bake.terrain(W, S, f) end) step("props", function(f) Bake.props(V, S, f) end) step("cable", function(f) Bake.cable(D.meta.lift.loop, f) end) step("far", function(f) Bake.far(V, f) end) return F
end
--- Grafiki interfejsu: logo, ikony, mapki i rysunki na wspólnych arkuszach.
function Bake.ui(data: any, parent: Instance)
	local F = folder("ui", parent) for i, d in data.meta.sheets do Mesh.job(function() local im = Mesh.image("ui" .. i, 1024, 1024, Blob.bytes(data.blob, d)) local t = Instance.new("Decal") :: any t.Name = "ui" .. i pcall(function() t.TextureContent = im.content end) t:SetAttribute("tex", im.name) t.Parent = F end, 2) end Mesh.wait()
	local v = Instance.new("StringValue") v.Name = "map" v.Value = game:GetService("HttpService"):JSONEncode({ map = data.meta.map, drop = data.meta.drop }) v.Parent = F return F
end
return Bake
