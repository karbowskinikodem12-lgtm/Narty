--!native
--!optimize 2
-- Teren otwartej mapy: kafle z rzeźby gór, gęste pod nartami i coraz rzadsze w oddali, a za nimi cały masyw z obrazem policzonym wcześniej (roblox/tools/wild.mjs).
-- Kafel gęsty zastępuje rzadki dopiero, gdy jest gotowy, więc w terenie nigdy nie ma dziur. Najgęstsze kafle są zarazem powierzchnią dla fizyki i dla śniegu rozcinanego nartami.
local P = script.Parent.Parent.phys local Blob = require(P.Blob) local bumpAt = require(P.snowmap).bumpAt local Mesh = require(script.Parent.Mesh) local Look = require(script.Parent.Look)
local K = Mesh.K local V3 = Vector3.new local floor, clamp, abs, sqrt, min, max, noise = math.floor, math.clamp, math.abs, math.sqrt, math.min, math.max, math.noise
local srgb, sm = Look.srgb, Look.sm
local N, M, DS, TOP = 40, 41, 2, 3 -- komórki w kaflu, punkty w boku, bok komórki najgęstszego kafla (m), najrzadszy poziom kafli
local Ground = {} Ground.__index = Ground
-- do jakiej odległości (m) sięgają poziomy 0–3 i daleki widok
Ground.RANGE = { low = { 70, 150, 210, 560, 2200 }, medium = { 90, 210, 310, 900, 4500 }, high = { 120, 290, 450, 1300, 9000 }, ultra = { 150, 380, 640, 1900, 16000 } }
--- Przyciemnienie skał: ta sama barwa z bliska i w oddali.
Ground.ROCK = Color3.new(0.8, 0.79, 0.78)
local LOW_FIRM, LOW_SOFT, LOW_BUMP = 0.014, 0.115, 0.02

-------------------------------------------------------------------- SKAŁA I ŚNIEG
-- Ten sam szum co w wild.mjs, więc granice skał zgadzają się z obrazem dalekich gór.
local grid: buffer? = nil
local function mul(a: number, b: number): number local ah, al, bh, bl = a // 65536, a % 65536, b // 65536, b % 65536 return ((ah * bl + al * bh) % 65536 * 65536 + al * bl) % 4294967296 end
local function table2(): buffer local x, s = bit32.bxor, bit32.rshift local o = buffer.create(65536 * 4) for j = 0, 255 do for i = 0, 255 do local h = x(mul(i, 374761393), mul(j, 668265263)) h = mul(x(h, s(h, 13)), 1274126177) buffer.writef32(o, (j * 256 + i) * 4, x(h, s(h, 16)) / 4294967296) end end grid = o return o end
local function vn(G: buffer, x: number, y: number): number
	local X, Y = floor(x), floor(y) local a, b = x - X, y - Y a = a * a * (3 - 2 * a) b = b * b * (3 - 2 * b) local i0, i1, j0, j1 = X % 256, (X + 1) % 256, Y % 256 * 256, (Y + 1) % 256 * 256 local r = buffer.readf32
	local p, q = r(G, (j0 + i0) * 4), r(G, (j1 + i0) * 4) p += (r(G, (j0 + i1) * 4) - p) * a q += (r(G, (j1 + i1) * 4) - q) * a return p + (q - p) * b
end
local X0, Y0 = -28 * 640, -24 * 640 Ground.X0 = X0 Ground.Y0 = Y0
--- Dodatnia liczba: skała. `nx`, `l`, `nz`: normalna zbocza. Żleby i półki ze śniegiem wynikają z szumu rozciągniętego w dół i w poprzek ściany.
local function rocky(x: number, z: number, h: number, nx: number, l: number, nz: number): number
	if l > 0.93 then return -0.2 end local G = grid or table2() local X, Y = (x - X0) * 0.1, (-z - Y0) * 0.1 local n1, n2 = vn(G, X * 0.21, Y * 0.21), vn(G, X * 0.6 + 9, Y * 0.6) local ax = abs(nx) / (abs(nx) + abs(nz) + 1e-6)
	local band = vn(G, h * 0.041 + n1 * 3.4, X * 0.035 + Y * 0.022) local rib = vn(G, Y * 0.34 + n1 * 1.6, h * 0.007) * ax + vn(G, X * 0.34 + n1 * 1.6, h * 0.007 + 40) * (1 - ax)
	return 0.675 - l - (band - 0.5) * 0.11 - (rib - 0.5) * 0.24 - (n2 - 0.5) * 0.1 - (n1 - 0.5) * 0.1 - 0.07 * sm(0.66, 0.8, band) * sm(0.30, 0.5, l) + noise(x * 0.31, z * 0.31, 6.2) * 0.05
end

-------------------------------------------------------------------- DANE KAFLA
local function key(L: number, i: number, j: number): number return (L * 4096 + i + 2048) * 4096 + j + 2048 end
local tmp: any = { full = true }
--- Liczy punkty kafla: wysokość, normalną i rodzaj śniegu. Rząd zapasu z każdej strony daje normalne zgodne z sąsiadem. `wait`: w tle oddaje czas między wierszami.
local function measure(R: any, L: number, i: number, j: number, wait: boolean): any
	local ds = DS * 2 ^ L local S = ds * N local n = M * M local Q = M + 2 local H = table.create(Q * Q, 0) local function arr(): { number } return table.create(n, 0) end
	local D = { L = L, i = i, j = j, x = i * S, d = j * S, ds = ds, h = arr(), nx = arr(), ny = arr(), nz = arr(), pw = arr(), ic = arr(), ru = arr(), o = arr(), s = arr(), hw = arr(), t = arr(), f = arr(), ao = arr(), low = arr(), way = table.create(n, false), rk = arr(), Q = {}, col = { {}, {}, {}, {}, {}, {}, {}, {} } } :: any
	local o = { full = true } :: any
	for r = -1, M do local z = -(D.d + r * ds)
		for c = -1, M do local x = D.x + c * ds local q = (r + 1) * Q + c + 2 R:at(x, z, o) H[q] = o.h
			if r >= 0 and c >= 0 and r < M and c < M then local k = r * M + c + 1 D.pw[k] = o.pw D.ic[k] = o.ic D.ru[k] = o.ru D.f[k] = o.f D.t[k] = o.t D.o[k] = o.o D.s[k] = o.s D.hw[k] = o.w if o.t < 12 and o.way and o.way.kind ~= "secret" then D.way[k] = o.way end end if wait and c == 20 then Mesh.breathe() end end
		if wait then Mesh.breathe() end end
	local e = 1 / (2 * ds)
	for r = 0, N do for c = 0, N do local k, q = r * M + c + 1, (r + 1) * Q + c + 2 local h = H[q] local a, b, u, v = H[q - 1], H[q + 1], H[q - Q], H[q + Q] local gx, gz = (b - a) * e, (u - v) * e local l = 1 / sqrt(gx * gx + 1 + gz * gz) D.h[k] = h D.nx[k] = -gx * l D.ny[k] = l D.nz[k] = -gz * l D.ao[k] = clamp(1 - ((a + b + u + v) / 4 - h) * 1.6 / ds, 0.45, 1) D.low[k] = LOW_FIRM + LOW_SOFT * D.pw[k] + LOW_BUMP * D.ru[k] end end
	for k = 1, n do local r, c = (k - 1) // M, (k - 1) % M D.rk[k] = if D.t[k] < 0.5 and D.way[k] then -0.2 else rocky(D.x + c * ds, -(D.d + r * ds), D.h[k], D.nx[k], D.ny[k], D.nz[k]) end if wait then Mesh.breathe() end return D
end
--- Krycie nakładek: ślady innych, zaspy, śnieg rozjeżdżony, lód i świeży opad (jak Look.kinds).
local function kinds(D: any, k: number): { number }
	local q = D.Q[k] if q then return q end local r, c = (k - 1) // M, (k - 1) % M local x, z = D.x + c * D.ds, -(D.d + r * D.ds) local brk = noise(x * 0.16, z * 0.16, 3.1) * 0.34 + noise(x * 0.43, z * 0.43, 8.7) * 0.2 local pw, ic, ru = D.pw[k], D.ic[k], D.ru[k]
	local p = sm(0.12, 0.62, pw + (if pw > 0.02 then brk * 0.5 else 0)) local e = sm(0.25, 0.75, ic + (if ic > 0.02 then brk else 0)) * (1 - p) local u = sm(0.2, 0.7, ru + (if ru > 0.02 then brk * 0.8 else 0)) * (1 - e) local out = if D.way[k] then D.t[k] else 1e3
	local wear = sm(-0.25, 0.3, noise(x * 0.05, z * 0.03, 1.7)) local wild = sm(0.5, 9, out) * sm(0.7, 0.82, D.ny[k]) local over = if out > 0 then sm(0.11, 0, D.rk[k]) * (if D.rk[k] > -0.15 then 1 else 0) else 0
	q = { if out > 0 then 0 else (0.35 + 0.65 * wear) * (1 - p) * (1 - 0.5 * e) * (1 - 0.6 * u), if out > 0 then sm(-0.05, 0.3, noise(x * 0.016, z * 0.016, 5.5) + noise(x * 0.05, z * 0.05, 2.2) * 0.4) * wild else 0, u, e, if out > 0 then over else max(p, sm(-2.6, -0.2, out + brk * 4)) } D.Q[k] = q return q
end
local BASE = { { 0.905, 0.922, 0.94 }, { 0.945, 0.955, 0.968 }, { 1, 1, 1 }, { 0.9, 0.92, 0.942 }, { 0.94, 0.951, 0.966 }, { 0.885, 0.903, 0.927 }, { 0.62, 0.727, 0.802 }, { 0.945, 0.955, 0.968 } }
local function tint(D: any, kind: number, k: number): Vector3
	local v = D.col[kind][k] if v then return v end local r, c = (k - 1) // M, (k - 1) % M local x, z = D.x + c * D.ds, -(D.d + r * D.ds) local B = BASE[kind] local cR, cG, cB = B[1], B[2], B[3]
	if kind == 7 then local t = clamp(0.5 + noise(x * 0.11, z * 0.07, 4.4) * 0.9, 0, 1) cR += 0.132 * t cG += 0.101 * t cB += 0.078 * t elseif kind == 1 and (D.o[k] / 9.4) % 1 >= 0.5 then cR *= 0.962 cG *= 0.972 cB *= 0.985 end
	local s = (0.8 + 0.2 * D.ao[k]) * (1 + 0.03 * noise(x * 0.03, z * 0.03, 9.9)) if D.L > 1 and D.f[k] > 0.12 and kind == 2 then s *= 1 - 0.55 * sm(0.12, 0.7, D.f[k]) end v = V3(min(1, srgb(cR * s)), min(1, srgb(cG * (s + (1 - s) * 0.14))), min(1, srgb(cB * (s + (1 - s) * 0.32)))) D.col[kind][k] = v return v
end

-------------------------------------------------------------------- SIATKA KAFLA
local NAMES, TILES, LIFT = Look.NAMES, Look.TILES, Look.LIFT
--- Zamienia kafel na części: sztruks, puch, skała i nakładki, z ostrą granicą skały biegnącą przez trójkąty.
local function carve(S: any, D: any, keep: (any) -> ())
	local L, ds, fine = D.L, D.ds, D.L < 2 local snowy, stony = if L > 1 then 3 else 1, ({ 2.4, 6 })[L] or 1 local rk, way, t = D.rk, D.way, D.t
	local lo, hi = 1e9, -1e9 for k = 1, M * M do local h = D.h[k] lo = min(lo, h) hi = max(hi, h) end local cut2 = (hi - lo) * K > 1900 local half = if cut2 then N // 2 else N
	for r0 = 0, N - 1, half do for c0 = 0, N - 1, half do
		local X: { any } = {} for k = 1, if fine then 8 else 3 do X[k] = { P = {}, N = {}, C = {}, A = {}, U = {}, I = {}, map = {}, n = 0 } end
		local function vert(kind: number, k: number, side: number, down: boolean?): number
			local G = X[kind] local id = k * 8 + side + (if down then 4 else 0) local v = G.map[id] if v then return v end v = G.n + 1 G.n = v G.map[id] = v local r, c = (k - 1) // M, (k - 1) % M local x, z, y = D.x + c * ds, -(D.d + r * ds), D.h[k] - D.low[k] local nx, ny, nz, up = D.nx[k], D.ny[k], D.nz[k], LIFT[kind] if down then y -= ds * 0.8 + 0.4 end
			local a = v * 3 G.P[a - 2] = (x + nx * up) * K G.P[a - 1] = (y + ny * up) * K G.P[a] = (z + nz * up) * K G.N[a - 2] = nx G.N[a - 1] = ny G.N[a] = nz local q = tint(D, if kind == 2 and way[k] and t[k] < 0 then 1 else kind, k) G.C[a - 2] = q.X G.C[a - 1] = q.Y G.C[a] = q.Z
			local T = S[TILES[kind]] local big = if kind == 3 then stony else snowy local W, H = T.W * big, T.H * big if kind == 1 then G.U[v * 2 - 1] = D.o[k] / W G.U[v * 2] = -D.s[k] / H elseif kind == 3 then G.U[v * 2 - 1] = (if side == 1 then z else x) / W G.U[v * 2] = -y / H else G.U[v * 2 - 1] = x / W G.U[v * 2] = z / H end
			G.A[v] = if kind > 3 then kinds(D, k)[kind - 3] else 1 return v
		end
		local function mid(kind: number, a: number, b: number, side: number): number
			local G = X[kind] local id = -((min(a, b) * 2048 + max(a, b)) * 8 + side) local v = G.map[id] if v then return v end local p, q, e = vert(kind, a, side), vert(kind, b, side), clamp(rk[a] / (rk[a] - rk[b]), 0.06, 0.94) v = G.n + 1 G.n = v G.map[id] = v
			for _, T in { G.P, G.N, G.C } do for w = -2, 0 do local x = T[p * 3 + w] T[v * 3 + w] = x + (T[q * 3 + w] - x) * e end end G.A[v] = 1 for w = -1, 0 do local x = G.U[p * 2 + w] G.U[v * 2 + w] = x + (G.U[q * 2 + w] - x) * e end return v
		end
		local function push(G: any, a: number, b: number, c: number) local I = G.I local n = #I I[n + 1] = a I[n + 2] = b I[n + 3] = c end
		local function over(kind: number, a: number, b: number, c: number) local e = kind - 3 if kinds(D, a)[e] + kinds(D, b)[e] + kinds(D, c)[e] > 0.04 then push(X[kind], vert(kind, a, 0), vert(kind, b, 0), vert(kind, c, 0)) end end
		local function tri(a: number, b: number, c: number)
			if fine and way[a] and way[a] == way[b] and way[b] == way[c] and t[a] <= 0 and t[b] <= 0 and t[c] <= 0 then over(4, a, b, c) over(6, a, b, c) over(7, a, b, c) over(8, a, b, c) return push(X[1], vert(1, a, 0), vert(1, b, 0), vert(1, c, 0)) end
			local w1, w2, w3 = rk[a], rk[b], rk[c] local side = if abs(D.nx[a]) > abs(D.nz[a]) then 1 else 0 if fine and (w1 > 0 or w2 > 0 or w3 > 0) then over(8, a, b, c) end
			if w1 > 0 and w2 > 0 and w3 > 0 then return push(X[3], vert(3, a, side), vert(3, b, side), vert(3, c, side)) end
			if w1 <= 0 and w2 <= 0 and w3 <= 0 then if fine then over(5, a, b, c) over(6, a, b, c) over(7, a, b, c) end return push(X[2], vert(2, a, 0), vert(2, b, 0), vert(2, c, 0)) end
			if (w1 > 0) == (w2 > 0) then a, b, c, w1, w2, w3 = c, a, b, w3, w1, w2 elseif (w1 > 0) == (w3 > 0) then a, b, c, w1, w2, w3 = b, c, a, w2, w3, w1 end
			for q = 1, 2 do local kind = if (w1 > 0) == (q == 1) then 3 else 2 local e = if kind == 3 then side else 0 local u, v = mid(kind, a, b, e), mid(kind, a, c, e) if q == 1 then push(X[kind], vert(kind, a, e), u, v) else local x, y = vert(kind, b, e), vert(kind, c, e) push(X[kind], u, x, y) push(X[kind], u, y, v) end end return nil
		end
		for r = r0, r0 + half - 1 do for c = c0, c0 + half - 1 do local k = r * M + c + 1 tri(k, k + 1, k + M) tri(k + 1, k + M + 1, k + M) end if r % 4 == 3 then Mesh.breathe() end end
		-- listwy w dół przy brzegach zasłaniają szczeliny między kaflami o różnej gęstości
		local function skirt(a: number, b: number) local kind = if rk[a] > 0 and rk[b] > 0 then 3 else 2 local G = X[kind] local p, q, u, v = vert(kind, a, 0), vert(kind, b, 0), vert(kind, a, 0, true), vert(kind, b, 0, true) push(G, p, u, q) push(G, q, u, v) end
		for e = 0, half - 1 do if r0 == 0 then skirt(c0 + e + 2, c0 + e + 1) end if r0 + half == N then skirt(N * M + c0 + e + 1, N * M + c0 + e + 2) end if c0 == 0 then skirt((r0 + e) * M + 1, (r0 + e + 1) * M + 1) end if c0 + half == N then skirt((r0 + e + 1) * M + M, (r0 + e) * M + M) end end
		for k, G in X do if #G.I == 0 then continue end if k <= 3 then G.A = nil end local p = Mesh.build(`g{L}_{NAMES[k]}`, G) local T = S[TILES[k]] if k > 3 then p.Transparency = 0.02 p.CastShadow = false elseif L > 2 then p.CastShadow = false end local a = Mesh.surface(p, T.c, T.n, T.r, if k == 4 then "Transparency" else "Overlay") if k == 3 then a.Color = Ground.ROCK end keep(p) end
	end end
end

-------------------------------------------------------------------- DALEKI WIDOK
local B = 640
--- Barwy obrazu: osiem stopni od śniegu do skały, sztruks, lód i cztery gęstości lasu, każda w szesnastu jasnościach.
local function palette(): { number }
	local o = {} local snow, rock, wood0, wood1 = V3(0.93, 0.945, 0.965), V3(0.20, 0.188, 0.18), V3(0.30, 0.33, 0.32), V3(0.045, 0.066, 0.05)
	for k = 0, 15 do local c = if k < 8 then snow:Lerp(rock, (k / 7) ^ 0.9) elseif k == 8 then V3(0.86, 0.885, 0.915) elseif k == 9 then V3(0.72, 0.82, 0.89) else wood0:Lerp(wood1, min(1, (k - 10) / 3)) for s = 0, 15 do local e = 0.5 + s / 15 * 0.7 local function f(v: number, cool: number): number return clamp(srgb(v * (e + (1 - min(1, e)) * cool)) * 255, 0, 255) // 1 end o[k * 16 + s + 1] = f(c.X, 0) + f(c.Y, 0.14) * 256 + f(c.Z, 0.32) * 65536 + 4278190080 end end return o
end
--- Dziewięć obrazów masywu widzianego z góry.
function Ground.pictures(V: any): { any }
	local pal, L = palette(), {} for n, d in V.meta.tex do Mesh.job(function() local src = Blob.bytes(V.blob, d) local o = buffer.create(1024 * 1024 * 4) for i = 0, 1048575 do buffer.writeu32(o, i * 4, pal[buffer.readu8(src, i) + 1]) if i % 65536 == 0 then Mesh.breathe() end end L[n] = Mesh.image("masyw" .. n, 1024, 1024, o) end, 2) end Mesh.wait() return L
end
--- Kawałek dalekiego widoku: komórki od (a0, b0) po `n` w bok, bok komórki `e`, w układzie od południowo-zachodniego rogu obrazu. `k`: skala, `at`: przesunięcie w studs (miniatura mapy), `drop`: o ile niżej leży od terenu.
function Ground.sheet(R: any, name: string, im: { any }, x: number, d: number, n: number, e: number, k: number, at: Vector3, drop: number, skirt: boolean, fine: boolean?): any
	local m, Q = n + 1, n + 3 local H = table.create(Q * Q, 0) for r = -1, n + 1 do for c = -1, n + 1 do H[(r + 1) * Q + c + 2] = if fine then R:height(x + c * e, -(d + r * e)) else R:base(x + c * e, -(d + r * e)) end if fine or r % 6 == 0 then Mesh.breathe() end end
	local lo, hi = 1e9, -1e9 for _, h in H do lo = min(lo, h) hi = max(hi, h) end if (hi - lo + (if skirt then e * 0.5 else 0)) * k > 2040 and n > 2 then return nil end -- wyższej części Roblox nie przyjmie: trzeba podzielić kawałek
	local ix, iy = clamp(floor((x - X0) / 10240), 0, 2), clamp(floor((d - Y0) / 10240), 0, 2) local ux, uy = X0 + ix * 10240, Y0 + iy * 10240 local P, NN, U, I = {}, {}, {}, {} local function put(r: number, c: number, y: number) local q = (r + 1) * Q + c + 2 local gx, gz = (H[q + 1] - H[q - 1]) / (2 * e), (H[q - Q] - H[q + Q]) / (2 * e) local l = 1 / sqrt(gx * gx + 1 + gz * gz) local a = #P P[a + 1] = (x + c * e) * k + at.X P[a + 2] = y * k + at.Y P[a + 3] = -(d + r * e) * k + at.Z NN[a + 1] = -gx * l NN[a + 2] = l NN[a + 3] = -gz * l local u = #U U[u + 1] = clamp((x + c * e - ux) / 10240, 0.0006, 0.9994) U[u + 2] = clamp((d + r * e - uy) / 10240, 0.0006, 0.9994) end
	for r = 0, n do for c = 0, n do put(r, c, H[(r + 1) * Q + c + 2] - drop) end end for r = 0, n - 1 do for c = 1, n do local i = r * m + c local a = #I I[a + 1] = i I[a + 2] = i + 1 I[a + 3] = i + m I[a + 4] = i + 1 I[a + 5] = i + m + 1 I[a + 6] = i + m end end
	if skirt then local function edge(r1: number, c1: number, r2: number, c2: number) local v = #P // 3 for _, q in { { r1, c1 }, { r2, c2 } } do local y = H[(q[1] + 1) * Q + q[2] + 2] put(q[1], q[2], y - drop) put(q[1], q[2], y - drop - e * 0.5) end for _, q in { 1, 2, 3, 3, 2, 4 } do I[#I + 1] = v + q end end for c = 0, n - 1 do edge(0, c + 1, 0, c) edge(n, c, n, c + 1) edge(c, 0, c + 1, 0) edge(c + 1, n, c, n) end end
	local p = Mesh.build(name, { P = P, N = NN, U = U, I = I }) Mesh.paint(p, im[iy * 3 + ix + 1]) p.CastShadow = false return p
end
local function far(G: any, T: any)
	local near = T.L == TOP local e = if near then 16 else 32 -- bliższy pas ma gęstszą siatkę z pełną rzeźbą
	local function add(x: number, d: number, n: number) local p = Ground.sheet(G.R, "daleko", G.im, x, d, n, e, K, Vector3.zero, if near then 0.1 else 1.2, true, near) if p then T.parts[#T.parts + 1] = p return end local q = n // 2 for r = 0, 1 do for c = 0, 1 do add(x + c * q * e, d + r * q * e, q) end end end
	add(T.x, T.d, B // e)
end

-------------------------------------------------------------------- KAFLE WOKÓŁ GRACZA
--- `R`: rzeźba, `S`: kafelki śniegu i skał, `im`: obrazy dalekiego widoku, `home`: folder na części.
function Ground.new(R: any, S: any, im: { any }, home: Instance, q: string): any
	local s = setmetatable({ R = R, S = S, im = im, home = home, range = Ground.RANGE[q] or Ground.RANGE.high, map = {}, data = {}, want = {}, busy = 0, built = 0, t = 0, last = nil }, Ground) :: any
	s.look = setmetatable({ id = "masyw", G = s, T = { cr = setmetatable({}, { __index = function() return 0 end }) } }, { __index = Ground.Skin }) return s
end
--- Najgęstsze dane kafla (i, j); brakujące liczy od razu.
function Ground.fetch(G, i: number, j: number): any local k = key(0, i, j) local D = G.data[k] if not D then D = measure(G.R, 0, i, j, false) G.data[k] = D end return D end
function Ground.ensure(G, x: number, z: number) G:fetch(floor(x / 80), floor(-z / 80)) end
local function node(G: any, L: number, i: number, j: number): any local k = key(L, i, j) local T = G.map[k] if not T then local S = if L > TOP then B else DS * 2 ^ L * N T = { L = L, i = i, j = j, k = k, x = i * S, d = j * S, S = S, parts = {}, ready = false, on = false, used = 0 } G.map[k] = T end T.used = G.t return T end
local function dist(T: any, x: number, y: number, z: number): number local dx, dz = max(T.x - x, 0, x - T.x - T.S), max(T.d + z, 0, -z - T.d - T.S) return sqrt(dx * dx + dz * dz) end
local function show(G: any, T: any, on: boolean) if T.on == on then return end T.on = on local h = if on then G.home else nil for _, p in T.parts do p.Parent = h end end
--- Przegląda kafel i jego części: dokłada brakujące do listy, a na ekranie zostawia najgęstsze gotowe.
local function visit(G: any, T: any, x: number, y: number, z: number): boolean
	local L = T.L local d = dist(T, x, y, z) if not T.ready and not T.busy then T.pri = d + (3 - L) * 40 + (if L > TOP then 0 else 20) G.want[#G.want + 1] = T end
	local open = L > 0 and d < G.range[if L > TOP then 4 else L] local kids: { any } = {} if open then if L > TOP then kids[1] = node(G, TOP, T.i, T.j) else for a = 0, 1 do for b = 0, 1 do kids[#kids + 1] = node(G, L - 1, T.i * 2 + a, T.j * 2 + b) end end end end
	local all = open for _, c in kids do if not visit(G, c, x, y, z) then all = false end end T.split = all T.kids = kids return T.ready or all
end
local function draw(G: any, T: any, on: boolean) if on and T.split then show(G, T, false) for _, c in T.kids do draw(G, c, true) end else show(G, T, on and T.ready) for _, c in T.kids or {} do draw(G, c, false) end end end
local function build(G: any, T: any)
	T.busy = true G.busy += 1 local ok, e = xpcall(function() if T.L >= TOP then far(G, T) else local D = T.L == 0 and G.data[T.k] or measure(G.R, T.L, T.i, T.j, true) if T.L == 0 then G.data[T.k] = D end carve(G.S, D, function(p) T.parts[#T.parts + 1] = p end) end end, debug.traceback) G.busy -= 1 T.busy = false
	if not ok then warn("kafel terenu: " .. tostring(e)) end if G.dead or T.gone then for _, p in T.parts do p:Destroy() end table.clear(T.parts) return end T.ready = true T.on = false G.built += 1 G.fresh = true
end
local function near(T: any, x: number, z: number): number return sqrt((T.x + T.S / 2 - x) ^ 2 + (T.d + T.S / 2 + z) ^ 2) end
--- Układa listę potrzebnych kafli wokół punktu i przełącza gotowe.
function Ground.plan(G, x: number, y: number, z: number)
	G.t += 1 table.clear(G.want) local V = G.range[5] local R0, d = {}, -z for i = max(-28, floor((x - V) / B)), min(19, floor((x + V) / B)) do for j = max(-24, floor((d - V) / B)), min(23, floor((d + V) / B)) do local cx, cd = (i + 0.5) * B - x, (j + 0.5) * B - d if cx * cx + cd * cd < V * V then R0[#R0 + 1] = node(G, 4, i, j) end end end
	for _, T in R0 do visit(G, T, x, y, z) end for _, T in R0 do draw(G, T, true) end table.sort(G.want, function(a, b) return a.pri < b.pri end) G.fresh = false G.last = V3(x, y, z)
	for k, T in G.map do if T.used == G.t or T.busy then continue end local m = near(T, x, z) if m > (if T.L > TOP then V + 1200 else G.range[T.L + 1] * 1.25 + T.S * 1.6) then for _, p in T.parts do p:Destroy() end T.gone = true G.map[k] = nil elseif T.on then show(G, T, false) end end
	for k, D in G.data do if abs(D.x + 40 - x) > 260 or abs(D.d + 40 + z) > 260 then G.data[k] = nil end end
end
--- Co klatkę: nowa lista po przejechaniu kilkunastu metrów albo po zbudowaniu kafla; dwa kafle naraz powstają w tle.
function Ground.update(G, x: number, y: number, z: number)
	local L = G.last G.wait = (G.wait or 0) - 1 if not L or (L.X - x) ^ 2 + (L.Z - z) ^ 2 > 200 or (G.fresh and G.wait <= 0) then G:plan(x, y, z) G.wait = 12 end
	while G.busy < 2 and #G.want > 0 do local T = table.remove(G.want, 1) if not T.ready and not T.busy and not T.gone then task.spawn(build, G, T) end end
end
function Ground.has(G, x: number, z: number): boolean return G.data[key(0, floor(x / 80), floor(-z / 80))] ~= nil end
--- Buduje wszystko w promieniu `r` przed wpuszczeniem gracza. `say(0–1)`. Po `soft` sekundach wystarczy okolica 3 km, a reszta doczyta się w trakcie jazdy.
function Ground.prime(G, x: number, y: number, z: number, r: number, say: (number) -> (), soft: number?)
	local t0, was = os.clock(), nil local lim = soft or 1e9 repeat G:plan(x, y, z) if os.clock() - t0 > lim then r = min(r, 3000) end local L = {} for _, T in G.want do if dist(T, x, y, z) < r then L[#L + 1] = T end end if #L == 0 then break end was = was or #L local done = 0
		for _, T in L do if os.clock() - t0 > lim and dist(T, x, y, z) > 3000 then continue end while G.busy >= 6 do task.wait() end if not T.ready and not T.busy then task.spawn(build, G, T) end done += 1 if done % 8 == 0 then say(clamp(done / #L, 0, 1)) end end while G.busy > 0 do task.wait() end until os.clock() - t0 > 60 G:plan(x, y, z) say(1)
end
function Ground.clear(G) for _, T in G.map do T.gone = true for _, p in T.parts do p:Destroy() end end table.clear(G.map) table.clear(G.data) table.clear(G.want) G.last = nil end
function Ground.dispose(G) G.dead = true G:clear() end

-------------------------------------------------------------------- PYTANIA FIZYKI
local bump = { b = 0, bx = 0, bz = 0 }
function Ground.sample(G, x: number, z: number, out: any): any
	local i, j = floor(x / 80), floor(-z / 80) local D = G.data[key(0, i, j)] or G:fetch(i, j) local fc, fr = (x - D.x) / DS, (-z - D.d) / DS local c, r = min(N - 1, fc // 1), min(N - 1, fr // 1) local u, t = fc - c, fr - r local k = r * M + c + 1 local q = k + M local a, b, e, f = (1 - u) * (1 - t), u * (1 - t), (1 - u) * t, u * t
	local h = D.h out.h = if u + t <= 1 then h[k] + u * (h[k + 1] - h[k]) + t * (h[q] - h[k]) else h[q + 1] + (1 - u) * (h[q] - h[q + 1]) + (1 - t) * (h[k + 1] - h[q + 1]) local A = D.nx local X = A[k] * a + A[k + 1] * b + A[q] * e + A[q + 1] * f A = D.ny local Y = A[k] * a + A[k + 1] * b + A[q] * e + A[q + 1] * f A = D.nz local Z = A[k] * a + A[k + 1] * b + A[q] * e + A[q + 1] * f local l = 1 / sqrt(X * X + Y * Y + Z * Z) X *= l Y *= l Z *= l
	A = D.pw out.pw = A[k] * a + A[k + 1] * b + A[q] * e + A[q + 1] * f A = D.ic out.ic = A[k] * a + A[k + 1] * b + A[q] * e + A[q + 1] * f A = D.ru local ru = A[k] * a + A[k + 1] * b + A[q] * e + A[q + 1] * f out.ru = ru out.d = -z
	-- `o`, `w`: odległość od osi trasy i jej połowa szerokości; według nich śnieg pod nartą jest sztruksem albo puchem
	local w = D.way[k] if w and w == D.way[k + 1] and w == D.way[q] and w == D.way[q + 1] then A = D.o out.o = A[k] * a + A[k + 1] * b + A[q] * e + A[q + 1] * f out.w = D.hw[k] out.ox = (A[k + 1] - A[k]) / DS out.oz = (A[k] - A[q]) / DS else out.o = 1e6 out.w = 0 out.ox = 1 out.oz = 0 end
	if ru > 0.02 then bumpAt(x, z, ru, bump) out.h += bump.b local gx, gz = -X / Y + bump.bx, -Z / Y + bump.bz local g = 1 / sqrt(gx * gx + 1 + gz * gz) X = -gx * g Y = g Z = -gz * g end out.nx = X out.ny = Y out.nz = Z return out
end
local hs = {} :: any
--- Wysokość; daleko od gracza liczona wprost z rzeźby.
function Ground.height(G, x: number, z: number): number if G.data[key(0, floor(x / 80), floor(-z / 80))] then return G:sample(x, z, hs).h end return G.R:height(x, z) end

-------------------------------------------------------------------- WYGLĄD DLA ŚNIEGU POD NARTAMI
-- To samo co Look, ale na nieskończonej siatce co 2 m: wiersz = −z / 2, kolumna = x / 2.
local Skin = {} Ground.Skin = Skin
local function spot(s: any, r: number, c: number): (any, number) local i, j = c // N, r // N local D = s.G.data[key(0, i, j)] or s.G:fetch(i, j) return D, (r - j * N) * M + c - i * N + 1 end
function Skin.kinds(s, r: number, c: number): { number } local D, k = spot(s, r, c) return kinds(D, k) end
function Skin.tint(s, kind: number, r: number, c: number): Vector3 local D, k = spot(s, r, c) return tint(D, kind, k) end
function Skin.steep(s, r: number, c: number): number local D, k = spot(s, r, c) return D.rk[k] end
function Skin.cell(_s, x: number, z: number): (number, number, number, number, number, number) local fc, fr = x / DS, -z / DS local c, r = floor(fc), floor(fr) local u, t = fc - c, fr - r return r, c, (1 - u) * (1 - t), u * (1 - t), (1 - u) * t, u * t end
function Skin.base(s, x: number, z: number): number local r, c = floor(-z / DS), floor(x / DS) local D, k = spot(s, r, c) local u, t = x / DS - c, -z / DS - r if k % M == 0 then k -= 1 u += 1 end local h, H, q = D.h, D.low, k + M if u + t <= 1 then local a = h[k] - H[k] return a + u * (h[k + 1] - H[k + 1] - a) + t * (h[q] - H[q] - a) end local a = h[q + 1] - H[q + 1] return a + (1 - u) * (h[q] - H[q] - a) + (1 - t) * (h[k + 1] - H[k + 1] - a) end
--- Układ sztruksu: w poprzek trasy i wzdłuż niej.
function Skin.uv(s, x: number, z: number): (number, number) local r, c, a, b, e, f = s:cell(x, z) local D, k = spot(s, r, c) local q = k + M local A, Z = D.o, D.s return A[k] * a + A[k + 1] * b + A[q] * e + A[q + 1] * f, -(Z[k] * a + Z[k + 1] * b + Z[q] * e + Z[q + 1] * f) end
--- Mapa wysokości z pakietu (zapisane są różnice z sąsiadami) w postaci, którą czyta Relief.base.
function Ground.dem(D: any): any
	local m = D.meta local w, n = m.w, m.n local q = Blob.get(D.blob, m.h) local b = buffer.create(w * n * 2) for y = 0, n - 1 do local left = 0 for x = 0, w - 1 do local i = y * w + x left += q[i + 1] q[i + 1] = left + (if y > 0 then q[i + 1 - w] else 0) buffer.writei16(b, i * 2, q[i + 1]) end end return { b = b, w = w, n = n, u0 = m.u0, v0 = m.v0 }
end
return Ground
