--!native
--!optimize 2
-- Wygląd śniegu w dowolnym punkcie trasy: barwa, rodzaje śniegu i wysokość rysowanego stoku. Z tego samego źródła korzysta teren i śnieg rozcinany nartami, dlatego jedno przechodzi w drugie bez szwu.
local Blob = require(script.Parent.Parent.phys.Blob)
local clamp, abs, min, max, noise = math.clamp, math.abs, math.min, math.max, math.noise
local Look = {} Look.__index = Look
local function srgb(v: number): number return if v <= 0.0031308 then v * 12.92 else 1.055 * v ^ (1 / 2.4) - 0.055 end
local function sm(a: number, b: number, x: number): number local t = clamp((x - a) / (b - a), 0, 1) return t * t * (3 - 2 * t) end
Look.srgb = srgb Look.sm = sm
-- kolejno: sztruks, puch, skała i nakładki: ślady innych, zaspy, śnieg rozjeżdżony, lód, świeży opad
Look.NAMES = { "groom", "powder", "rock", "tracks", "wind", "rough", "ice", "fresh" } Look.TILES = { "groom", "powder", "rock", "tracks", "wind", "rough", "ice", "powder" }
Look.LIFT = { 0, 0, 0, 0.005, 0.005, 0.008, 0.011, 0.014 }
local BASE = { { 0.905, 0.922, 0.94 }, { 0.945, 0.955, 0.968 }, { 1, 1, 1 }, { 0.9, 0.92, 0.942 }, { 0.94, 0.951, 0.966 }, { 0.885, 0.903, 0.927 }, { 0.62, 0.727, 0.802 }, { 0.945, 0.955, 0.968 } }
-- Narysowany stok leży trochę niżej niż powierzchnia śniegu, w puchu o tyle, ile zapada się w nim narta. Warstwę do pełnej wysokości dokłada wokół nart `Cut`.
local FIRM, SOFT, BUMP = 0.014, 0.115, 0.02
local last: any = nil
--- Opis trasy `W`; ta sama trasa daje ten sam opis.
function Look.of(W: any): any
	if W.look then return W.look end -- otwarty świat ma własny opis (Ground)
	if last and last.id == W.meta.id then return last end local T, C = W.terrain, W.course local nc, nr, off, cr, ds, d0 = T.nc, T.nr, T.off, T.cr, T.ds, T.d0
	-- komórka jest „ratrakowana", gdy oba jej brzegi leżą na trasie; brzegową kolumnę przesuwamy na sam brzeg
	local O, side = table.create(nr), table.create(nr) for r = 0, nr - 1 do local d = d0 + r * ds local hw = C:half(d) local o = table.clone(off) local a, b = 0, 0 if d > -60 and d < C.len + 90 then local bl, br = 1e9, 1e9 for c = 2, nc - 1 do local e = abs(off[c] + hw) if e < bl then bl = e a = c end e = abs(off[c] - hw) if e < br then br = e b = c end end o[a] = -hw o[b] = hw end O[r + 1] = o side[r + 1] = { a, b } end
	local low = table.create(nc * nr, 0) for i = 1, nc * nr do low[i] = FIRM + SOFT * T.pw[i] + BUMP * T.ru[i] end
	-- pod skoczniami, domkami i słupami stok zostaje na swojej wysokości, żeby nic nie wisiało w powietrzu
	local function firm(x: number, z: number, R: number) for r = max(0, math.floor((-z - R - d0) / ds)), min(nr - 1, math.ceil((-z + R - d0) / ds)) do for c = 1, nc do local dx, dz = cr[r + 1] + off[c] - x, -(d0 + r * ds) - z if dx * dx + dz * dz < R * R then low[r * nc + c] = FIRM end end end end
	local N = W.meta.obst if N and N.n > 0 then local V, Q = Blob.get(W.blob, N.v), Blob.get(W.blob, N.k) for i = 0, N.n - 1 do if Q[i * 2 + 2] ~= 1 then firm(V[i * 4 + 1], V[i * 4 + 2], V[i * 4 + 3] + 3.5) end end end
	for _, M in W.meta.modes or {} do for _, r in M.ramps or {} do local s, c = math.sin(r.yaw), math.cos(r.yaw) for u = -3, r.L + 3, 2.5 do firm(r.x - s * u, r.z - c * u, r.W / 2 + 3) end end end
	last = setmetatable({ id = W.meta.id, T = T, nc = nc, nr = nr, O = O, side = side, low = low, Q = {}, col = { {}, {}, {}, {}, {}, {}, {}, {} } }, Look) return last
end
--- Stromizna ponad próg skały (dodatnia: skała), poszarpana szumem jak w shaderze gry. Ta sama liczba wyznacza granicę skały i śnieg, który na nią zachodzi.
function Look.steep(L, r: number, c: number): number local T = L.T local i = r * L.nc + c local x, z = T.cr[r + 1] + T.off[c], T.d0 + r * T.ds return 0.675 - T.ny[i] + noise(x * 0.06, z * 0.06) * 0.08 + noise(x * 0.31, z * 0.31, 6.2) * 0.05 end
--- Krycie nakładek w punkcie siatki. Granice są poszarpane szumem, a nie równe, jak w shaderze gry.
function Look.kinds(L, r: number, c: number): { number }
	local i = r * L.nc + c local q = L.Q[i] if q then return q end local T = L.T local o = L.O[r + 1][c] local x, z = T.cr[r + 1] + o, -(T.d0 + r * T.ds) local brk = noise(x * 0.16, z * 0.16, 3.1) * 0.34 + noise(x * 0.43, z * 0.43, 8.7) * 0.2 local pw, ic, ru = T.pw[i], T.ic[i], T.ru[i]
	local p = sm(0.12, 0.62, pw + (if pw > 0.02 then brk * 0.5 else 0)) local e = sm(0.25, 0.75, ic + (if ic > 0.02 then brk else 0)) * (1 - p) local u = sm(0.2, 0.7, ru + (if ru > 0.02 then brk * 0.8 else 0)) * (1 - e)
	local sd = L.side[r + 1] local hw = if sd[1] > 0 then L.O[r + 1][sd[2]] else 0 local out = abs(o) - hw -- metry poza brzegiem trasy
	local wear = sm(-0.25, 0.3, noise(x * 0.05, z * 0.03, 1.7)) local wild = sm(0.5, 9, out) * sm(0.7, 0.82, T.ny[i])
	local over = if out > 0 then sm(0.11, 0, L:steep(r, c)) else 0 -- śnieg zachodzi na skałę miękką krawędzią
	q = { if out > 0 then 0 else (0.35 + 0.65 * wear) * (1 - p) * (1 - 0.5 * e) * (1 - 0.6 * u), if out > 0 then sm(-0.05, 0.3, noise(x * 0.016, z * 0.016, 5.5) + noise(x * 0.05, z * 0.05, 2.2) * 0.4) * wild * sm(170, 120, abs(o)) else 0, u, e, if out > 0 then over else max(p, sm(-2.6, -0.2, out + brk * 4)) } L.Q[i] = q return q
end
--- Barwa śniegu danego rodzaju w punkcie siatki, z cieniem w zagłębieniach.
function Look.tint(L, kind: number, r: number, c: number): Vector3
	local i = r * L.nc + c local v = L.col[kind][i] if v then return v end local T = L.T local o = L.O[r + 1][c] local x, z = T.cr[r + 1] + o, -(T.d0 + r * T.ds)
	local B = BASE[kind] local cR, cG, cB = B[1], B[2], B[3] if kind == 7 then local t = clamp(0.5 + noise(x * 0.11, z * 0.07, 4.4) * 0.9, 0, 1) cR += 0.132 * t cG += 0.101 * t cB += 0.078 * t elseif kind == 1 and (o / 9.4) % 1 >= 0.5 then cR *= 0.962 cG *= 0.972 cB *= 0.985 end
	local s = (0.84 + 0.16 * T.ao[i]) * (0.88 + 0.12 * T.vis[i]) * (1 + 0.03 * noise(x * 0.03, z * 0.03, 9.9)) v = Vector3.new(min(1, srgb(cR * s)), min(1, srgb(cG * (s + (1 - s) * 0.14))), min(1, srgb(cB * (s + (1 - s) * 0.32)))) L.col[kind][i] = v return v
end
--- Wysokość narysowanego stoku, bez skoczni.
function Look.base(L, x: number, z: number): number local T, H = L.T, L.low local i, u, t = T.cell(T, x, z) local h, j = T.h, i + L.nc if u + t <= 1 then local a = h[i] - H[i] return a + u * (h[i + 1] - H[i + 1] - a) + t * (h[j] - H[j] - a) end local a = h[j + 1] - H[j + 1] return a + (1 - u) * (h[j] - H[j] - a) + (1 - t) * (h[i + 1] - H[i + 1] - a) end
--- Wagi czterech punktów siatki wokół miejsca: indeks wiersza i kolumny oraz cztery wagi.
function Look.cell(L, x: number, z: number): (number, number, number, number, number, number) local T = L.T local i, u, t = T.cell(T, x, z) i -= 1 return i // L.nc, i % L.nc + 1, (1 - u) * (1 - t), u * (1 - t), (1 - u) * t, u * t end
return Look
