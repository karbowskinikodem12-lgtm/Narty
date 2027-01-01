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
--- Kafelki powierzchni wspólne dla wszystkich tras: sztruks, puch, śnieg rozjeżdżony, lód, zaspy, ślady i skała, a do tego szorstkości i siatka ochronna.
--- Z danych przychodzą dwa spadki i krycie barwy; tu powstają z nich obrazy koloru, wypukłości i szorstkości oraz iskry: kryształki ustawione w losową stronę, które łapią słońce.
function Bake.surfaces(data: any): any
	local S: any = {} local rnd = Random.new(7)
	for _, k in { "groom", "powder", "ice", "rough", "rock", "wind", "tracks" } do local t = data.meta.surf[k] local w, h = t.w, t.h local m = w * h local d, src = Blob.bytes(data.blob, t.d), t.c and Blob.bytes(data.blob, t.c) local st = if src then 2 else 3 local D = if t.D then t.D[1] + t.D[2] * 256 + t.D[3] * 65536 else 0 local r0, r1 = t.r[1] * 255, t.r[2]
		local n = buffer.create(m * 4) for i = 0, m - 1 do local x, y = buffer.readu8(d, i * st), buffer.readu8(d, i * st + 1) local fx, fy = x / 127.5 - 1, y / 127.5 - 1 buffer.writeu32(n, i * 4, x + y * 256 + (math.sqrt(max(0.02, 1 - fx * fx - fy * fy)) * 127.5 + 127.5) // 1 * 65536 + 4278190080) end Mesh.breathe()
		local full = src or t.mask local W, H = if full then w else w // 2, if full then h else h // 2 local c = buffer.create(W * H * 4) local hw, hh = w // 2, h // 2 local r = buffer.create(hw * hh * 4) -- barwa i szorstkość są łagodniejsze niż wypukłości, więc wystarczy im połowa punktów
		if src then for i = 0, m - 1 do buffer.writeu32(c, i * 4, buffer.readu8(src, i * 3) + buffer.readu8(src, i * 3 + 1) * 256 + buffer.readu8(src, i * 3 + 2) * 65536 + 4278190080) end elseif full then for i = 0, m - 1 do local a = buffer.readu8(d, i * 3 + 2) buffer.writeu32(c, i * 4, D + (if a > 250 then 255 else a) * 16777216) end end
		for y = 0, hh - 1 do for x = 0, hw - 1 do local i = (y * 2 * w + x * 2) * 3 local a = if src then 0 else (buffer.readu8(d, i + 2) + buffer.readu8(d, i + 5) + buffer.readu8(d, i + w * 3 + 2) + buffer.readu8(d, i + w * 3 + 5)) // 4 if a > 250 then a = 255 end local j = (y * hw + x) * 4 if not full then buffer.writeu32(c, j, D + a * 16777216) end buffer.writeu32(r, j, min(255, r0 + r1 * a) // 1 * 65793 + 4278190080) end end Mesh.breathe()
		for _ = 1, min(floor((t.glint or 0) * t.W * t.H), m // 40) do local x, y = rnd:NextInteger(0, w - 1), rnd:NextInteger(0, h - 1) local q, e = rnd:NextNumber() * 6.283, math.sqrt(rnd:NextNumber()) * 0.42 buffer.writeu32(n, (y * w + x) * 4, (math.cos(q) * e * 127.5 + 127.5) // 1 + (math.sin(q) * e * 127.5 + 127.5) // 1 * 256 + (math.sqrt(1 - e * e) * 127.5 + 127.5) // 1 * 65536 + 4278190080) buffer.writeu32(r, (y // 2 * hw + x // 2) * 4, 36 * 65793 + 4278190080) end
		S[k] = { W = if k == "rock" then t.W * 2.4 else t.W, H = if k == "rock" then t.H * 2.4 else t.H, n = Mesh.keep(k .. "_n", w, h, n), c = Mesh.keep(k .. "_c", W, H, c), r = Mesh.keep(k .. "_r", hw, hh, r) } Mesh.breathe() end
	local function flat(name: string, w: number, h: number, f: (number, number) -> (number, number, number, number)) local b = buffer.create(w * h * 4) for y = 0, h - 1 do for x = 0, w - 1 do local r, g, bl, a = f(x, y) buffer.writeu32(b, (y * w + x) * 4, r + g * 256 + bl * 65536 + a * 16777216) end end return Mesh.keep(name, w, h, b) end
	for _, v in { 12, 30, 45, 60, 78, 92 } do S["r" .. v] = flat("rough" .. v, 8, 8, function() local q = v * 255 // 100 return q, q, q, 255 end) end S.metal = flat("metal", 8, 8, function() return 255, 255, 255, 255 end) S.clear = flat("clear", 8, 8, function() return 255, 255, 255, 0 end)
	S.net = flat("net", 64, 64, function(x, y) local a, b = (x + y) % 16, (x - y) % 16 local on = a < 2 or b < 2 return 255, 255, 255, if on then 255 else 0 end) return S
end
local ROWS = 96 -- najwyżej; szerszy teren dostaje krótsze kawałki, bo siatka Robloxa ma limit 20 000 trójkątów
function Bake.terrain(W: any, S: any, parent: Instance)
	local T, C = W.terrain, W.course local nc, nr, off, cr, ds, d0, h, nx, ny, nz, pw, ic, ru, ao, vis = T.nc, T.nr, T.off, T.cr, T.ds, T.d0, T.h, T.nx, T.ny, T.nz, T.pw, T.ic, T.ru, T.ao, T.vis
	-- komórka jest „ratrakowana", gdy oba jej brzegi leżą na trasie; brzegową kolumnę przesuwamy na sam brzeg
	local O, side = table.create(nr), table.create(nr) for r = 0, nr - 1 do local d = d0 + r * ds local hw = C:half(d) local o = table.clone(off) local a, b = 0, 0 if d > -60 and d < C.len + 90 then local bl, br = 1e9, 1e9 for c = 2, nc - 1 do local e = abs(off[c] + hw) if e < bl then bl = e a = c end e = abs(off[c] - hw) if e < br then br = e b = c end end o[a] = -hw o[b] = hw end O[r + 1] = o side[r + 1] = { a, b } end
	local function at(r: number, c: number): (number, number, number, number, number, number) -- położenie i normalna po przesunięciu kolumny
		local i = r * nc + c local o = O[r + 1][c] local x, z = cr[r + 1] + o, -(d0 + r * ds) if o == off[c] then return x, h[i], z, nx[i], ny[i], nz[i] end
		local q = if o < off[c] then c - 1 else c + 1 local t = (o - off[c]) / (off[q] - off[c]) local j = r * nc + q local X, Y, Z = nx[i] + (nx[j] - nx[i]) * t, ny[i] + (ny[j] - ny[i]) * t, nz[i] + (nz[j] - nz[i]) * t local l = 1 / math.sqrt(X * X + Y * Y + Z * Z) return x, h[i] + (h[j] - h[i]) * t, z, X * l, Y * l, Z * l
	end
	local function new() return { P = {}, N = {}, C = {}, A = {}, U = {}, I = {}, map = {}, n = 0 } end
	local noise = math.noise
	-- rodzaje śniegu w punkcie siatki: krycie każdej nakładki. Granice są poszarpane szumem, a nie równe, jak w shaderze gry
	local Q = {} local function kinds(r: number, c: number): { number }
		local i = r * nc + c local q = Q[i] if q then return q end local o = O[r + 1][c] local x, z = cr[r + 1] + o, -(d0 + r * ds) local brk = noise(x * 0.16, z * 0.16, 3.1) * 0.34 + noise(x * 0.43, z * 0.43, 8.7) * 0.2
		local p = sm(0.12, 0.62, pw[i] + (if pw[i] > 0.02 then brk * 0.5 else 0)) local e = sm(0.25, 0.75, ic[i] + (if ic[i] > 0.02 then brk else 0)) * (1 - p) local u = sm(0.2, 0.7, ru[i] + (if ru[i] > 0.02 then brk * 0.8 else 0)) * (1 - e)
		local sd = side[r + 1] local hw = if sd[1] > 0 then O[r + 1][sd[2]] else 0 local out = abs(o) - hw -- metry poza brzegiem trasy
		local wear = sm(-0.25, 0.3, noise(x * 0.05, z * 0.03, 1.7)) local wild = sm(0.5, 9, out) * sm(0.7, 0.82, ny[i])
		q = { if out > 0 then 0 else (0.35 + 0.65 * wear) * (1 - p) * (1 - 0.5 * e) * (1 - 0.6 * u), if out > 0 then sm(-0.05, 0.3, noise(x * 0.016, z * 0.016, 5.5) + noise(x * 0.05, z * 0.05, 2.2) * 0.4) * wild * sm(170, 120, abs(o)) else 0, u, e, if out > 0 then 0 else max(p, sm(-2.6, -0.2, out + brk * 4)) } Q[i] = q return q
	end
	local LIFT = { 0, 0, 0, 0.005, 0.005, 0.008, 0.011, 0.014 } local TILE = { S.groom, S.powder, S.rock, S.tracks, S.wind, S.rough, S.ice, S.powder }
	local BASE = { { 0.905, 0.922, 0.94 }, { 0.945, 0.955, 0.968 }, { 1, 1, 1 }, { 0.9, 0.92, 0.942 }, { 0.94, 0.951, 0.966 }, { 0.885, 0.903, 0.927 }, { 0.6, 0.715, 0.8 }, { 0.945, 0.955, 0.968 } }
	local function vert(M: any, r: number, c: number, kind: number, key: number): number
		local k = (r * nc + c) * 8 + key local v = M.map[k] if v then return v end local x, y, z, X, Y, Z = at(r, c) local i = r * nc + c local a = #M.P local up = LIFT[kind]
		M.P[a + 1] = (x + X * up) * K M.P[a + 2] = (y + Y * up) * K M.P[a + 3] = (z + Z * up) * K M.N[a + 1] = X M.N[a + 2] = Y M.N[a + 3] = Z
		local B = BASE[kind] local cR, cG, cB = B[1], B[2], B[3] if kind == 7 then local t = clamp(0.5 + noise(x * 0.11, z * 0.07, 4.4) * 0.9, 0, 1) cR += 0.12 * t cG += 0.09 * t cB += 0.065 * t elseif kind == 1 and (O[r + 1][c] / 9.4) % 1 >= 0.5 then cR *= 0.962 cG *= 0.972 cB *= 0.985 end
		local s = (0.66 + 0.34 * ao[i]) * (0.74 + 0.26 * vis[i]) * (1 + 0.03 * noise(x * 0.03, z * 0.03, 9.9)) M.C[a + 1] = min(1, srgb(cR * s)) M.C[a + 2] = min(1, srgb(cG * (s + (1 - s) * 0.14))) M.C[a + 3] = min(1, srgb(cB * (s + (1 - s) * 0.32)))
		local T = TILE[kind] local u = #M.U if kind == 1 then M.U[u + 1] = O[r + 1][c] / T.W elseif kind == 3 then M.U[u + 1] = (if key == 3 then z else x) / T.W else M.U[u + 1] = x / T.W end M.U[u + 2] = (if kind == 3 then -y else z) / T.H
		v = M.n + 1 M.n = v M.map[k] = v M.A[v] = if kind > 3 then kinds(r, c)[kind - 3] else 1 return v
	end
	-- stromizna ponad próg skały (dodatnia: skała), lekko poszarpana, żeby granica nie była prostą linią
	local W1 = {} local function steep(r: number, c: number): number local i = r * nc + c local v = W1[i] if v then return v end v = 0.66 - ny[i] + math.noise((cr[r + 1] + off[c]) * 0.06, (d0 + r * ds) * 0.06) * 0.08 if abs(v) < 1e-4 then v = -1e-4 end W1[i] = v return v end
	local function cut(M: any, r1: number, c1: number, r2: number, c2: number, w1: number, w2: number, kind: number, key: number): number
		local i, j = r1 * nc + c1, r2 * nc + c2 local k = -((min(i, j) * 1048576 + max(i, j)) * 8 + key) local v = M.map[k] if v then return v end
		local a, b, t = vert(M, r1, c1, kind, key), vert(M, r2, c2, kind, key), math.clamp(w1 / (w1 - w2), 0.06, 0.94) v = M.n + 1 M.n = v M.map[k] = v
		for _, T in { M.P, M.N, M.C } do for q = -2, 0 do local x = T[a * 3 + q] T[v * 3 + q] = x + (T[b * 3 + q] - x) * t end end M.A[v] = 1 for q = -1, 0 do local x = M.U[a * 2 + q] M.U[v * 2 + q] = x + (M.U[b * 2 + q] - x) * t end return v
	end
	local zones = { { 1, nc } } for c = 1, nc do if off[c] >= -232 then zones = { { 1, c }, { c, nc + 1 - c }, { nc + 1 - c, nc } } break end end
	local NAMES = { "groom", "powder", "rock", "tracks", "wind", "rough", "ice", "fresh" }
	local function put(k: number, tag: string, M: any) if #M.I == 0 then return end local T = TILE[k] if k <= 3 then M.A = nil end Mesh.job(function() local p = Mesh.build(`{NAMES[k]}_{tag}`, M) if k > 3 then p.Transparency = 0.02 p.CastShadow = false end Mesh.surface(p, T.c, T.n, T.r, if k == 4 then "Transparency" else "Overlay") p.Parent = parent end) end
	for z, Z in zones do local rows = min(if z == 2 then ROWS else ROWS * 2, 16500 // (2 * max(1, Z[2] - Z[1]))) local X: { any } = {}
		for r0 = 0, nr - 2, rows do local L = { new(), new(), new() } for k = 4, 8 do if not X[k] then X[k] = new() X[k].from = r0 end end
			for r = r0, min(r0 + rows, nr - 1) - 1 do local A, B = side[r + 1], side[r + 2]
				for c = Z[1], Z[2] - 1 do
					local function tri(r1, c1, r2, c2, r3, c3) -- trójkąt trafia do sztruksu, puchu albo skały
						local g = A[1] > 0 and B[1] > 0 if g then for _, e in { { r1, c1 }, { r2, c2 }, { r3, c3 } } do local s = if e[1] == r then A else B if e[2] < s[1] or e[2] > s[2] then g = false break end end end
						local function over(k: number) local a, b, e = kinds(r1, c1)[k - 3], kinds(r2, c2)[k - 3], kinds(r3, c3)[k - 3] if a + b + e > 0.04 then local M = X[k] local n = #M.I M.I[n + 1] = vert(M, r1, c1, k, 2) M.I[n + 2] = vert(M, r2, c2, k, 2) M.I[n + 3] = vert(M, r3, c3, k, 2) end end
						if g then over(4) over(6) over(7) over(8) local M = L[1] local n = #M.I M.I[n + 1] = vert(M, r1, c1, 1, 1) M.I[n + 2] = vert(M, r2, c2, 1, 1) M.I[n + 3] = vert(M, r3, c3, 1, 1) return end
						local w1, w2, w3 = steep(r1, c1), steep(r2, c2), steep(r3, c3) local i = r1 * nc + c1 local key = if abs(nx[i]) > abs(nz[i]) then 3 else 4
						if w1 > 0 and w2 > 0 and w3 > 0 then local M = L[3] local n = #M.I M.I[n + 1] = vert(M, r1, c1, 3, key) M.I[n + 2] = vert(M, r2, c2, 3, key) M.I[n + 3] = vert(M, r3, c3, 3, key) return end
						if w1 <= 0 and w2 <= 0 and w3 <= 0 then over(5) over(6) over(7) local M = L[2] local n = #M.I M.I[n + 1] = vert(M, r1, c1, 2, 2) M.I[n + 2] = vert(M, r2, c2, 2, 2) M.I[n + 3] = vert(M, r3, c3, 2, 2) return end
						-- granica skały biegnie przez trójkąt tam, gdzie zbocze robi się strome: samotny róg z jednej strony, czworokąt z drugiej
						if (w1 > 0) == (w2 > 0) then r1, c1, r2, c2, r3, c3, w1, w2, w3 = r3, c3, r1, c1, r2, c2, w3, w1, w2 elseif (w1 > 0) == (w3 > 0) then r1, c1, r2, c2, r3, c3, w1, w2, w3 = r2, c2, r3, c3, r1, c1, w2, w3, w1 end
						for s = 1, 2 do local lone = s == 1 local kind = if (w1 > 0) == lone then 3 else 2 local k = if kind == 3 then key else 2 local M = L[kind] local p, q = cut(M, r1, c1, r2, c2, w1, w2, kind, k), cut(M, r1, c1, r3, c3, w1, w3, kind, k)
							if lone then local n = #M.I M.I[n + 1] = vert(M, r1, c1, kind, k) M.I[n + 2] = p M.I[n + 3] = q else local u, v = vert(M, r2, c2, kind, k), vert(M, r3, c3, kind, k) local n = #M.I M.I[n + 1] = p M.I[n + 2] = u M.I[n + 3] = v M.I[n + 4] = p M.I[n + 5] = v M.I[n + 6] = q end end end
					-- przekątna tam, gdzie krawędź trasy przechodzi do sąsiedniej kolumny, biegnie razem z krawędzią
					local flip = (A[1] == c and B[1] == c + 1) or (A[2] == c and B[2] == c + 1)
					if flip then tri(r, c, r, c + 1, r + 1, c + 1) tri(r, c, r + 1, c + 1, r + 1, c) else tri(r, c, r, c + 1, r + 1, c) tri(r, c + 1, r + 1, c + 1, r + 1, c) end
				end end
			for k = 1, 3 do put(k, `{z}_{r0}`, L[k]) end
			-- nakładki leżą rzadko, więc jedna siatka zbiera ich kilka odcinków (do limitu trójkątów i długości części)
			local done = r0 + rows >= nr - 1 for k = 4, 8 do local M = X[k] if done or #M.I > 10000 or (r0 + 2 * rows - M.from) * ds > 560 then put(k, `{z}_{r0}`, M) X[k] = nil end end
			Mesh.breathe()
		end end
end

--- Obraz szorstkości najbliższy liczbie z gry internetowej.
local function rough(S: any, v: number): any local best, e = nil, 9 for _, q in { 12, 30, 45, 60, 78, 92 } do local d = abs(q / 100 - v) if d < e then e = d best = S["r" .. q] end end return best end
--- Materiał części według rodzaju materiału z gry: kolory siatki zostają, a do nich dochodzi szorstkość, metal i wypukłości skał.
local function dress(p: any, kind: string, d: any, S: any, tex: any)
	local r = d.rough or 0.8
	if d.pic and d.pic >= 0 then local im = tex[d.pic + 1] if im.im and kind ~= "emit" and d.tr ~= 1 then Mesh.surface(p, im, if kind == "pic" and d.rough then S.rock.n else nil, rough(S, r)) else Mesh.paint(p, im) p.Material = Enum.Material.SmoothPlastic end if kind == "emit" then p:SetAttribute("lit", true) end
	elseif kind == "snowy" then Mesh.surface(p, S.powder.c, S.powder.n, S.powder.r)
	elseif kind == "net" then Mesh.surface(p, S.net, nil, S.r92, true) p.CastShadow = false
	elseif kind == "glow" or kind == "emit" then p.Material = Enum.Material.Neon p.CastShadow = false
	elseif kind == "lamp" then p:SetAttribute("lit", true)
	elseif r < 0.1 then p.Material = Enum.Material.Glass p.Reflectance = 0.35
	elseif d.tr == 1 then p.Material = Enum.Material.Plastic
	elseif kind == "metal" or (r > 0.3 and r < 0.45) then Mesh.surface(p, S.clear, nil, S.r45, "Overlay", S.metal)
	else Mesh.surface(p, S.clear, nil, rough(S, r)) if r < 0.3 then p.Reflectance = 0.06 end end
	if d.tr == 1 and kind ~= "net" then p.Transparency = 0.35 p.CastShadow = false end
end
local function hexC(h: number): Color3 return Color3.fromRGB(bit32.rshift(h, 16), bit32.band(bit32.rshift(h, 8), 255), bit32.band(h, 255)) end
--- Nieruchome siatki trasy i modele ustawione wiele razy.
function Bake.props(D: any, S: any, parent: Instance)
	local V, b = D.meta, D.blob local tex, used = {}, {} for _, L in { V.stat, V.geos } do for _, q in L do if q.pic and q.pic >= 0 and q.kind ~= "emit" and q.tr ~= 1 and q.rough then used[q.pic + 1] = true end end end
	for i, t in V.tex do Mesh.job(function() local name, px = `{V.id}_t{i}`, Blob.bytes(b, t.d) local im = if used[i] and t.w * t.h <= 262144 and Mesh.used + t.w * t.h / 262144 <= Mesh.cap - 1 then Mesh.keep(name, t.w, t.h, px) else nil if im then Mesh.own[#Mesh.own + 1] = im end tex[i] = im or Mesh.image(name, t.w, t.h, px) end, if t.w * t.h > 400000 then 2 else 1) end Mesh.wait() local modes = {} local function dir(m: string) modes[m] = modes[m] or folder("mode_" .. m, parent) return modes[m] end
	local twin = {} for _, s in V.stat do if s.mode == "freeride" then twin[`{s.kind}_{s.n}_{s.t}_{s.lo[1]}_{s.lo[2]}_{s.lo[3]}`] = s end end local same, all = 0, 0 for _, s in V.stat do if s.mode == "trick" then all += 1 end if s.mode == "trick" and twin[`{s.kind}_{s.n}_{s.t}_{s.lo[1]}_{s.lo[2]}_{s.lo[3]}`] then twin[s] = true same += 1 end end if same < all then twin = {} same = 0 end
	local iseen = {} for _, q in V.inst do if q.mode == "freeride" then iseen[q.g * 1000 + q.n] = true end end
	for i, s in V.stat do if twin[s] then continue end local home = dir(s.mode) Mesh.job(function() local o = Mesh.read(b, s) o.two = s.two == 1 if s.kind == "snowy" then o.U = table.create(#o.P // 3 * 2) for q = 1, #o.P // 3 do o.U[q * 2 - 1] = o.P[q * 3 - 2] / K / S.powder.W o.U[q * 2] = o.P[q * 3] / K / S.powder.H end elseif s.kind == "net" and o.U then for q = 1, #o.U do o.U[q] *= 1 end end local p = Mesh.build(`{V.id}_s{i}_{s.kind}`, o) dress(p, s.kind, s, S, tex) p.Parent = home end) end if same > 0 then parent:SetAttribute("same", same) end
	local protos = {} for i, g in V.geos do Mesh.job(function() local o = Mesh.read(b, g) o.lod = g.t > 400 local p = Mesh.build(`{V.id}_g{i}_{g.kind}`, o) dress(p, g.kind, g, S, tex) protos[i] = { p = p, c = p.Position, s = p.Size } end) end Mesh.wait()
	local flipped = 0 for _, q in V.inst do if same > 0 and q.mode == "trick" and iseen[q.g * 1000 + q.n] then continue end local G = protos[q.g + 1] local m = Blob.get(b, q.m) for i = 0, q.n - 1 do local a = i * 12 local X, Y, Z = V3(m[a + 1], m[a + 2], m[a + 3]), V3(m[a + 4], m[a + 5], m[a + 6]), V3(m[a + 7], m[a + 8], m[a + 9]) local sx, sy, sz = X.Magnitude, Y.Magnitude, Z.Magnitude if X:Cross(Y):Dot(Z) < 0 then flipped += 1 X = -X end
			local R = CFrame.fromMatrix(Vector3.zero, X / sx, Y / sy, Z / sz) local p = G.p:Clone() local s = V3(sx, sy, sz) p.Size = G.s * s p.CFrame = R * CFrame.new(G.c * s) + V3(m[a + 10], m[a + 11], m[a + 12]) * K if q.c then p.Color = hexC(q.c[i + 1]) end p.Parent = dir(q.mode) end end
	if flipped > 0 then warn("odbicia lustrzane: " .. flipped) end return modes
end

--- Gatunki drzew: model z bliska i dwa skrzyżowane obrazki z daleka.
function Bake.trees(lib: any, parent: Instance, S: any)
	local L, b = lib.meta, lib.blob local A = L.tex[L.atlas + 1] local atlas, imp = Mesh.keep("boughs", A.w, A.h, Blob.bytes(b, A.d)), Mesh.keep("impostor", L.imp.w, L.imp.h, Blob.bytes(b, L.imp.d)) local out = {}
	for i, t in L.trees do local o = Mesh.read(b, t, 1) o.two = true for j = 1, #o.N, 3 do o.N[j + 1] += 0.35 local l = 1 / math.sqrt(o.N[j] ^ 2 + o.N[j + 1] ^ 2 + o.N[j + 2] ^ 2) o.N[j] *= l o.N[j + 1] *= l o.N[j + 2] *= l end o.lod = true local p = Mesh.build("tree" .. i, o) Mesh.surface(p, atlas, nil, S.r92, true)
		local P, N, U, I, n, w = {}, {}, {}, {}, #L.trees, 0.5 / 1.5 for q, a in { 0.3, 0.3 + math.pi / 2 } do local x, z, v = math.cos(a) * w, math.sin(a) * w, (q - 1) * 4 for j, e in { { -x, 0, -z, 0, 1 }, { x, 0, z, 1, 1 }, { -x, 1, -z, 0, 0 }, { x, 1, z, 1, 0 } } do P[#P + 1] = e[1] P[#P + 1] = e[2] P[#P + 1] = e[3] local s = if j % 2 == 1 then -1 else 1 local nn = V3(x / w * s * 0.6, if j < 3 then 0.75 else 1, z / w * s * 0.6).Unit N[#N + 1] = nn.X N[#N + 1] = nn.Y N[#N + 1] = nn.Z U[#U + 1] = (i - 1 + e[4] * 0.98 + 0.01) / n U[#U + 1] = e[5] end for _, k in { 1, 2, 3, 2, 4, 3 } do I[#I + 1] = v + k end end
		local f = Mesh.build("far" .. i, { P = P, N = N, U = U, I = I, two = true }) Mesh.surface(f, imp, nil, S.r92, true) f.CastShadow = false p.Name = "near" .. i f.Name = "far" .. i for _, q in { p, f } do q:SetAttribute("c", q.Position) q.Parent = parent end end
end
--- Szablony drzew odczytane z folderu (w grze siatki są już wgrane).
function Bake.kinds(dir: any): any local o = {} local i = 1 while dir:FindFirstChild("near" .. i) do local n, f = dir["near" .. i], dir["far" .. i] o[i] = { near = n, far = f, c = n:GetAttribute("c"), s = n.Size, fc = f:GetAttribute("c"), fs = f.Size } i += 1 end return o end
--- Modele wyciągu: krzesełko, pasażer i koło, każdy jako jedna siatka (kurtka pasażera osobno, bo ma różne kolory).
function Bake.models(lib: any, parent: Instance, S: any)
	for name, list in lib.meta.models do if name == "person_stand" or name == "person_cheer" then continue end local groups = {} for _, d in list do local k = if d.mat == "carpaint" then "tint" else "body" local G = groups[k] if not G then G = { P = {}, N = {}, C = {}, I = {} } groups[k] = G end local o = Mesh.read(lib.blob, d) local n = #G.P // 3 for i = 1, #o.P do G.P[#G.P + 1] = o.P[i] G.N[#G.N + 1] = o.N[i] G.C[#G.C + 1] = if k == "tint" then 1 elseif o.C then o.C[i] else 0.9 end for i = 1, #o.I do G.I[#G.I + 1] = o.I[i] + n end end
		for k, G in groups do local p = Mesh.build(`{name}_{k}`, G) Mesh.surface(p, S.clear, nil, if string.find(name, "person") then S.r78 else S.r45) p:SetAttribute("c", p.Position) p.Parent = parent end end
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
-- Powtarzalny szum do faktury dalekich gór: trzy gęstości razem.
local grain: buffer? = nil local GN = 256
local function speckle(): buffer
	if grain then return grain end local o, rnd = buffer.create(GN * GN * 4), Random.new(3)
	for _, q in { { 16, 0.55 }, { 40, 0.5 }, { 96, 0.45 } } do local p, amp = q[1], q[2] * 1.5 local gx, gy = table.create(p * p), table.create(p * p) for i = 1, p * p do local a = rnd:NextNumber() * 2 * math.pi gx[i] = math.cos(a) gy[i] = math.sin(a) end
		for y = 0, GN - 1 do local Y = (y + 0.5) * p / GN local j = Y // 1 local e = Y - j local v = e * e * (3 - 2 * e) local j0, j1 = j % p * p, (j + 1) % p * p
			for x = 0, GN - 1 do local X = (x + 0.5) * p / GN local i = X // 1 local f = X - i local u = f * f * (3 - 2 * f) local i0, i1 = i % p + 1, (i + 1) % p + 1
				local a, b = gx[j0 + i0] * f + gy[j0 + i0] * e, gx[j0 + i1] * (f - 1) + gy[j0 + i1] * e local c, d = gx[j1 + i0] * f + gy[j1 + i0] * (e - 1), gx[j1 + i1] * (f - 1) + gy[j1 + i1] * (e - 1) a += (b - a) * u c += (d - c) * u local at = (y * GN + x) * 4 buffer.writef32(o, at, buffer.readf32(o, at) + (a + (c - a) * v) * amp) end end end
	grain = o return o
end
--- Obraz gór dwa razy gęstszy niż w danych: granice skał i śniegu stają się ostre i poszarpane, a skała dostaje ziarno.
local function crisp(src: buffer, w: number, h: number): buffer
	local N, W = speckle(), w * 2 local row = W * 4 local o = buffer.create(W * h * 8) local u32, w32, rf, band, bxor, shr = buffer.readu32, buffer.writeu32, buffer.readf32, bit32.band, bit32.bxor, bit32.rshift
	for sy = 0, h - 1 do local A0, up, dn = sy * w * 4, math.max(sy - 1, 0) * w * 4, math.min(sy + 1, h - 1) * w * 4
		for sx = 0, w - 1 do local q = sx * 4 local a0, at = u32(src, A0 + q), sy * 2 * row + sx * 8
			if band(a0, 0xff00) > 0xdc00 then w32(o, at, a0) w32(o, at + 4, a0) w32(o, at + row, a0) w32(o, at + row + 4, a0) continue end -- gładki śnieg
			local lf, rt = if sx > 0 then q - 4 else q, if sx < w - 1 then q + 4 else q
			for dy = 0, 1 do local B = if dy == 1 then dn else up local y = sy * 2 + dy local ny, nz = y % GN * GN, (y + 31) % GN * GN local b0 = u32(src, B + q) local a1 = band(a0, b0) + shr(band(bxor(a0, b0), 0xfefefefe), 1) a1 = band(a1, a0) + shr(band(bxor(a1, a0), 0xfefefefe), 1)
				for dx = 0, 1 do local tx, x = if dx == 1 then rt else lf, sx * 2 + dx
					-- cztery sąsiednie punkty wymieszane 9:3:3:1, wszystkie barwy naraz
					local c0, d = u32(src, A0 + tx), u32(src, B + tx) local c = band(c0, d) + shr(band(bxor(c0, d), 0xfefefefe), 1) c = band(c, c0) + shr(band(bxor(c, c0), 0xfefefefe), 1) c = band(a1, c) + shr(band(bxor(a1, c), 0xfefefefe), 1) local a = band(a1, c) + shr(band(bxor(a1, c), 0xfefefefe), 1)
					local r, g, l = band(a, 255), band(shr(a, 8), 255), band(shr(a, 16), 255) local L = (0.3 * r + 0.59 * g + 0.11 * l) / 255 local n, n2 = rf(N, (ny + x % GN) * 4), rf(N, (nz + (x + 97) % GN) * 4)
					local m = (L - 0.38) / 0.46 if m < 0 then m = 0 elseif m > 1 then m = 1 end local t = (m + n * 0.55 * (4 * m * (1 - m) + 0.12) - 0.34) / 0.44 if t < 0 then t = 0 elseif t > 1 then t = 1 end t = 0.75 * t * t * (3 - 2 * t) + 0.25 * m
					local f = (1 + (t - m) * 0.46 / (if L > 0.2 then L else 0.2)) * (1 + n2 * 0.5 * (1 - m)) if f < 0.45 then f = 0.45 elseif f > 1.9 then f = 1.9 end r *= f g *= f l *= f
					w32(o, at + dy * row + dx * 4, (if r < 255 then r // 1 else 255) + (if g < 255 then g // 1 else 255) * 256 + (if l < 255 then l // 1 else 255) * 65536 + 4278190080) end end end if sy % 8 == 0 then Mesh.breathe() end end
	return o
end
function Bake.far(D: any, parent: Instance)
	local f = D.meta.far if not f then return end local p, A = Blob.get(D.blob, f.p), f.A for i = 1, #p do p[i] *= f.k end
	local x0, x1, z0, z1, y0 = 1e9, -1e9, 1e9, -1e9, 0 for a = 1, A * 3, 3 do x0 = min(x0, p[a]) x1 = max(x1, p[a]) z0 = min(z0, p[a + 2]) z1 = max(z1, p[a + 2]) y0 += p[a + 1] / A end local mid = V3((x0 + x1) / 2, y0, (z0 + z1) / 2)
	local function raw(r, a) local i = (r * A + a % A) * 3 return V3(p[i + 1], p[i + 2], p[i + 3]) end
	local pos = table.create(f.R * A) for r = 0, f.R - 1 do for a = 0, A - 1 do local q = raw(r, a) - mid local d = math.sqrt(q.X * q.X + q.Z * q.Z) local e = if d > NEAR then (NEAR + SOFT * (1 - math.exp((NEAR - d) / SOFT))) / d else 1 pos[r * A + a + 1] = (q * e + mid) * K end end
	local function pt(r, a) return pos[r * A + a % A + 1] end
	local pics = {} for i, t in f.tex do Mesh.job(function() pics[i] = Mesh.image(`{D.meta.id}_far{t.r0}_{t.s}`, t.w * 2, t.h * 2, crisp(Blob.bytes(D.blob, t.d), t.w, t.h)) end, 2) end Mesh.wait()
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
