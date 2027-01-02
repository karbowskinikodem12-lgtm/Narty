--!native
--!optimize 2
-- Narty tną śnieg. Wokół nart rysowany stok dostaje prawdziwą grubość: pas siatki w tych samych kolorach i wzorach co śnieg obok, a w nim wycięcie dokładnie tam, gdzie spód narty wchodzi pod powierzchnię.
-- Kształt bierze się z położenia nart w tej samej klatce: płaska narta wyciska koryto, postawiona na krawędzi nacina skos, a ustawiona w poprzek zgarnia szeroki pas.
local A = game:GetService("AssetService")
local Mesh = require(script.Parent.Mesh) local Look = require(script.Parent.Look)
local K = Mesh.K local V3, V2, CF, C3 = Vector3.new, Vector2.new, CFrame.new, Color3.new local min, max, abs, sqrt, clamp = math.min, math.max, math.abs, math.sqrt, math.clamp
local srgb, sm = Look.srgb, Look.sm
local Cut = {} Cut.__index = Cut
local PTS, SEC, CHUNKS, STEP, AHEAD, BACK = 17, 28, 16, 0.24, 0.95, 0.6
-- spód narty: dziób, środek i piętka z obu stron, w metrach (wzdłuż i połowa szerokości), jak w fizyce
local EDGE = { { -0.88, 0.03, 0.026 }, { -0.74, 0.051, 0.006 }, { -0.5, 0.045, 0 }, { -0.12, 0.041, 0 }, { 0.3, 0.045, 0 }, { 0.64, 0.053, 0 } } local NE = #EDGE
-- Punkty przekroju od lewej: 1–3 dojście do śniegu, 4 odsyp, 5–8 lewy rowek (krawędź, dno, dno, krawędź), 9 środek, 10–13 prawy rowek, 14 odsyp, 15–17 dojście.
-- Krawędzie rowka mają osobną normalną i barwę od strony ścianki (numery 18–21), dzięki temu brzeg cięcia jest ostry.
local WALL = { [5] = 18, [6] = 6, [7] = 7, [8] = 19, [10] = 20, [11] = 11, [12] = 12, [13] = 21 } local INNER = { [5] = true, [6] = true, [7] = true, [10] = true, [11] = true, [12] = true }
local TOP = { 1, 2, 3, 4, 5, 8, 9, 10, 13, 14, 15, 16, 17 } local SKIN = {} for i, k in TOP do SKIN[k] = i end

-------------------------------------------------------------------- SIATKI
-- Siatka, do której można dokładać punkty, zajmuje w pamięci tyle co największa możliwa, więc powstaje tylko wzór, a w grze są jego kopie o stałym rozmiarze.
local E, H = 52, 44
local function pattern(over: boolean): any
	local m = nil for _ = 1, 1800 do m = A:CreateEditableMesh() if m then break end task.wait(0.1) end if not m then return nil end
	for _, q in { V3(-E, -H, -E), V3(E, H, E) } do m:AddTriangle(m:AddVertex(q), m:AddVertex(q + V3(0.003, 0, 0)), m:AddVertex(q + V3(0, 0, 0.003))) end -- dwa punkty mniejsze niż milimetr: wyznaczają rozmiar części
	local np, na = if over then #TOP else PTS, if over then #TOP else PTS + 4 local v, n, c, u = {}, {}, {}, {} for i = 1, SEC * np do v[i] = m:AddVertex(Vector3.zero) end for i = 1, SEC * na do n[i] = m:AddNormal(Vector3.yAxis) c[i] = m:AddColor(C3(1, 1, 1), if over then 0 else 1) u[i] = m:AddUV(Vector2.zero) end
	for s = 0, SEC - 2 do for k = 1, PTS - 1 do
		local p, q, a, b = k, k + 1, k, k + 1 if over then if INNER[k] then continue end p = SKIN[k] q = SKIN[k + 1] a = p b = q elseif INNER[k] then a = WALL[k] b = WALL[k + 1] end
		local P, Q, R, S = s * np + p, s * np + q, (s + 1) * np + p, (s + 1) * np + q local X, Y, Z, W = s * na + a, s * na + b, (s + 1) * na + a, (s + 1) * na + b
		for _, t in { { P, Q, R, X, Y, Z }, { Q, S, R, Y, W, Z } } do local f = m:AddTriangle(v[t[1]], v[t[2]], v[t[3]]) m:SetFaceNormals(f, { n[t[4]], n[t[5]], n[t[6]] }) m:SetFaceColors(f, { c[t[4]], c[t[5]], c[t[6]] }) m:SetFaceUVs(f, { u[t[4]], u[t[5]], u[t[6]] }) end end end
	return { m = m, v = v, n = n, c = c, u = u, np = np, na = na }
end
local AWAY = CF(0, -5000, 0)
local function copy(T: any, home: Instance, name: string): any
	local m = A:CreateEditableMeshAsync(Content.fromObject(T.m), { FixedSize = true }) if not m then return nil end
	local p = A:CreateMeshPartAsync(Content.fromObject(m), { CollisionFidelity = Enum.CollisionFidelity.Box, RenderFidelity = Enum.RenderFidelity.Precise }) p.Name = name p.Material = Enum.Material.SmoothPlastic p.Color = C3(1, 1, 1) p.CastShadow = false if name ~= "cut" then p.Transparency = 0.02 end Mesh.still(p) p.CFrame = AWAY p.Parent = home
	return { m = m, p = p, v = T.v, n = T.n, c = T.c, u = T.u, np = T.np, na = T.na, sa = {}, kind = 0 }
end
--- Nakłada na część materiał wybranego rodzaju śniegu.
local function wear(s: any, M: any, kind: number) if M.kind == kind then return end local old = M.sa[M.kind] if old then old.Parent = nil end local q = M.sa[kind] if q then q.Parent = M.p else local T = s.S[Look.TILES[kind]] M.sa[kind] = Mesh.surface(M.p, T.c, T.n, T.r, if kind == 4 then "Transparency" else "Overlay") end M.kind = kind end

--- `surf`: kafelki śniegu, `home`: folder na części. Siatki powstają w tle.
function Cut.new(surf: any, home: Instance): any
	local s = setmetatable({ S = surf, list = {}, at = 0, live = {}, past = {}, open = false, ready = false, dir = nil, old = {}, g = {}, left = 1, done = 0 }, Cut) :: any
	task.spawn(function() local ok, e = pcall(function()
		local X = pattern(false) if not X then return end local L = {} for i = 1, CHUNKS do L[i] = { copy(X, home, "cut") } end X.m:Destroy()
		local Y = pattern(true) if not Y then return end for i = 1, CHUNKS do for j = 2, 3 do L[i][j] = copy(Y, home, "cut" .. j) end if L[i][1] and L[i][2] and L[i][3] then s.list[#s.list + 1] = { base = L[i][1], over = { L[i][2], L[i][3] }, k = 0, o = Vector3.zero, kind = 1 } end end Y.m:Destroy()
	end) if not ok then warn("cięcie śniegu: " .. tostring(e)) end if s.dead then s:dispose() return end s.ready = #s.list > 2 end) return s
end
function Cut.dispose(s) s.dead = true for _, C in s.list do for _, M in { C.base, C.over[1], C.over[2] } do M.p:Destroy() M.m:Destroy() end end table.clear(s.list) s.ready = false end
--- Usuwa wszystkie ślady.
function Cut.clear(s) s.open = false table.clear(s.live) s.old = {} s.past = {} s.dir = nil for _, C in s.list do for _, M in { C.base, C.over[1], C.over[2] } do M.p.CFrame = AWAY end C.k = 0 C.wiped = nil end end

-------------------------------------------------------------------- PRZEKRÓJ
--- Powierzchnia śniegu i narysowany stok w punkcie. Na skoczni stokiem jest jej wierzch.
local function probe(s: any, x: number, z: number, y0: number?, u: number): (number, number, any)
	local o = s.W:ground(x, z, s.g) local h, lo = o.h, 0 local r = o.ramp if r and not r.box then lo = h - min(o.add, 0.015) else if r then h -= o.add end lo = s.look:base(x, z) end
	if y0 then local m = abs(u) * 1.7 + 0.06 if h > y0 + m or h < y0 - m then h = clamp(h, y0 - m, y0 + m) lo = h - 0.05 end end -- brzeg skoczni: pas nie spada w przepaść
	return h + (0.022 + 0.012 * (o.pw or 0)) * (1 - 0.72 * (o.ic or 0)), lo, o
end
--- Rozkłada punkty przekroju `q` wokół tego, co wycięły narty. Zwraca prawdę, gdy punkty wyraźnie się przesunęły.
local function shape(s: any, q: any): boolean
	local c, U, D = q.c, q.u, q.d local l, r = s.left, 3 - s.left if c[1] and c[2] then l = if c[1].a + c[1].b <= c[2].a + c[2].b then 1 else 2 r = 3 - l q.l = l elseif q.l then l = q.l r = 3 - l end
	local P, Q = c[l], c[r] local gl, gr = q.guess[l], q.guess[r] local a1, b1, x1, y1 = if P then P.a else gl - 0.04, if P then P.b else gl + 0.04, if P then P.x else 0, if P then P.y else 0 local a2, b2, x2, y2 = if Q then Q.a else gr - 0.04, if Q then Q.b else gr + 0.04, if Q then Q.x else 0, if Q then Q.y else 0
	if not P and b1 > a2 - 0.05 then b1 = a2 - 0.05 a1 = min(a1, b1 - 0.03) elseif not Q and a2 < b1 + 0.05 then a2 = b1 + 0.05 b2 = max(b2, a2 + 0.03) end
	local one = false if a2 - b1 < 0.035 then one = true local lo, hi = min(a1, a2), max(b1, b2) if hi - lo < 0.06 then local o = (0.06 - hi + lo) / 2 lo -= o hi += o end local m = clamp((b1 + a2) / 2, lo + 0.02, hi - 0.02) a1 = lo b2 = hi b1 = m a2 = m end
	local dl, dr = max(x1, y1), max(x2, y2) local pw = q.pw local flat, slope = 0.2 + 0.12 * pw, 0.5 + 0.7 * pw
	local e1, e2 = min((b1 - a1) * 0.3, 0.008 + dl * 0.22), min((b2 - a2) * 0.3, 0.008 + dr * 0.22) local wide = max(0, max(b1 - a1, b2 - a2) - 0.16) local h1, h2 = min(0.05, dl * 0.34 + wide * 0.03) * q.r1, min(0.05, dr * 0.34 + wide * 0.03) * q.r2 local w1, w2 = 0.03 + h1 * 1.6, 0.03 + h2 * 1.6
	local moved = abs(a1 - q.a1) + abs(b2 - q.b2) + abs(b1 - q.b1) + abs(a2 - q.a2) > 0.03 if moved then q.a1 = a1 q.b1 = b1 q.a2 = a2 q.b2 = b2 end
	U[1] = a1 - w1 - flat - slope U[2] = a1 - w1 - flat - slope * 0.5 U[3] = a1 - w1 - flat U[4] = a1 - w1 U[5] = a1 - 0.005 U[6] = a1 + e1 U[7] = b1 - e1 U[8] = b1 + 0.005 U[9] = (b1 + a2) / 2 U[10] = a2 - 0.005 U[11] = a2 + e2 U[12] = b2 - e2 U[13] = b2 + 0.005 U[14] = b2 + w2 U[15] = b2 + w2 + flat U[16] = b2 + w2 + flat + slope * 0.5 U[17] = b2 + w2 + flat + slope
	-- D: ile punkt leży nad (+) albo pod (−) powierzchnią śniegu
	D[1] = 0 D[2] = 0 D[3] = 0 D[4] = h1 D[5] = h1 * 0.45 D[6] = -x1 D[7] = -y1 D[8] = h1 * 0.25 D[9] = 0 D[10] = h2 * 0.25 D[11] = -x2 D[12] = -y2 D[13] = h2 * 0.45 D[14] = h2 D[15] = 0 D[16] = 0 D[17] = 0
	if one then U[7] = b1 - 0.008 U[8] = b1 - 0.004 U[9] = b1 U[10] = b1 + 0.004 U[11] = b1 + 0.008 local m = -max(y1, x2) for k = 7, 11 do D[k] = m end end q.one = one q.dl = dl q.dr = dr
	for k = 1, PTS do local u = U[k] local x, z = q.x + q.sx * u, q.z + q.sz * u local hs, hv, o = probe(s, x, z, q.y, u) q.hs[k] = hs q.hv[k] = hv q.nx[k] = o.nx q.ny[k] = o.ny q.nz[k] = o.nz if k == 9 then q.ramp = o.ramp end end return moved
end
--- Zapisuje położenia punktów przekroju w siatkach, w których leży.
local function place(s: any, q: any)
	local U, D, hs, hv, r = q.u, q.d, q.hs, q.hv, q.r local Y = s.Y for k = 1, PTS do local t = hv[k] - 0.035 local y = if k == 1 or k == 17 then t else max(hs[k] + D[k], hv[k] + 0.004) if k == 2 or k == 16 then y = hs[k] * 0.55 + hv[k] * 0.45 end Y[k] = t + (y - t) * r end
	for _, L in q.at do local C, i = L[1], L[2] if L[3] ~= C.age then continue end local o, B = C.o, C.base local m, v, i0 = B.m, B.v, (i - 1) * PTS for k = 1, PTS do m:SetPosition(v[i0 + k], V3((q.x + q.sx * U[k]) * K - o.X, Y[k] * K - o.Y, (q.z + q.sz * U[k]) * K - o.Z)) end
		for j, M in C.over do if M.from > i then continue end local up = Look.LIFT[M.kind] * 0.8 m = M.m v = M.v i0 = (i - 1) * #TOP for a, k in TOP do m:SetPosition(v[i0 + a], V3((q.x + q.sx * U[k]) * K - o.X, (Y[k] + up) * K - o.Y, (q.z + q.sz * U[k]) * K - o.Z)) end end end
end
--- Zapisuje normalne, barwy i współrzędne wzoru.
local function paint(s: any, q: any)
	local look, S = s.look, s.S local U = q.u local N, T, O, W, R = s.N, s.T, s.O, s.w, s.R
	for k = 1, PTS do local x, z = q.x + q.sx * U[k], q.z + q.sz * U[k] T[k] = V2(x, z) N[k] = V3(q.nx[k], q.ny[k], q.nz[k]) local r, c, a, b, e, f = look:cell(x, z) R[k] = r O[k] = c W[k * 4 - 3] = a W[k * 4 - 2] = b W[k * 4 - 1] = e W[k * 4] = f end
	local side = V3(q.sx, 0, q.sz) local wl, wr = clamp(q.dl / 0.022, 0, 1), clamp(q.dr / 0.022, 0, 1)
	for _, L in q.at do local C, i = L[1], L[2] if L[3] ~= C.age then continue end local B, kind = C.base, C.kind local Z = S[Look.TILES[kind]] local m, n0 = B.m, (i - 1) * B.na
		for k = 1, PTS do local r, c = R[k], O[k] local g = look:tint(kind, r, c) * W[k * 4 - 3] + look:tint(kind, r, c + 1) * W[k * 4 - 2] + look:tint(kind, r + 1, c) * W[k * 4 - 1] + look:tint(kind, r + 1, c + 1) * W[k * 4]
			local p = T[k] local off, v = p.X, p.Y / Z.H if kind == 1 then if look.uv then off, v = look:uv(p.X, p.Y) v /= Z.H else off = p.X - look.T.cr[r + 1] - (look.T.cr[r + 2] - look.T.cr[r + 1]) * (W[k * 4 - 1] + W[k * 4]) end end local inner = WALL[k] local left = k < 9 local w = if left then wl else wr if q.one and k > 6 and k < 12 then w = 0 end
			if inner ~= k then local t = if k == 4 then -0.2 * wl elseif k == 14 then 0.2 * wr elseif k == 5 then 0.3 * wl elseif k == 13 then -0.3 * wr else 0 m:SetNormal(B.n[n0 + k], (N[k] + side * t).Unit) m:SetColor(B.c[n0 + k], C3(g.X, g.Y, g.Z)) m:SetUV(B.u[n0 + k], V2(off / Z.W, v)) end
			if inner then local turn = if k == 5 or k == 6 or k == 10 or k == 11 then 1 else -1 local rim = inner ~= k local e = 1 - (if rim then 0.1 else 0.2) * w local ic = q.ic * 0.5 -- ubity śnieg na dnie jest odrobinę ciemniejszy i chłodniejszy, lód sinieje
				m:SetNormal(B.n[n0 + inner], (N[k] + side * (turn * w * (if rim then 0.95 else 0.5))).Unit) m:SetColor(B.c[n0 + inner], C3(g.X * e * (1 - 0.2 * ic), g.Y * (e + (1 - e) * 0.2) * (1 - 0.1 * ic), g.Z * (e + (1 - e) * 0.42))) m:SetUV(B.u[n0 + inner], V2(Z.flat + U[k] * 0.02 / Z.W, v)) end end
		for j, M in C.over do if M.from > i then continue end local kd = M.kind local G = S[Look.TILES[kd]] m = M.m n0 = (i - 1) * M.na
			for a, k in TOP do local r, c = R[k], O[k] local w1, w2, w3, w4 = W[k * 4 - 3], W[k * 4 - 2], W[k * 4 - 1], W[k * 4] local g = look:tint(kd, r, c) * w1 + look:tint(kd, r, c + 1) * w2 + look:tint(kd, r + 1, c) * w3 + look:tint(kd, r + 1, c + 1) * w4 local p = T[k]
				local al = if q.ramp or (q.one and k > 7 and k < 11) then 0 elseif kd == 8 and q.out[k] then 1 else look:kinds(r, c)[kd - 3] * w1 + look:kinds(r, c + 1)[kd - 3] * w2 + look:kinds(r + 1, c)[kd - 3] * w3 + look:kinds(r + 1, c + 1)[kd - 3] * w4
				m:SetNormal(M.n[n0 + a], N[k]) m:SetColor(M.c[n0 + a], C3(g.X, g.Y, g.Z)) m:SetColorAlpha(M.c[n0 + a], clamp(al, 0, 1)) m:SetUV(M.u[n0 + a], V2(p.X / G.W, p.Y / G.H)) end end end
end

-------------------------------------------------------------------- PAS
local LOW = V3(0, -0.9, 0)
--- Najstarszy odcinek zwija się w punkt, zanim będzie znowu potrzebny: po jednej siatce na klatkę, bo Roblox po każdej zmianie przesyła całą siatkę na kartę graficzną.
local function wipe(s: any, all: boolean?)
	local C = s.list[s.at % #s.list + 1] local a = C.wiped or 0 if a >= 3 then return end local L = { C.base, C.over[1], C.over[2] } if a == 0 then for _, M in L do M.p.CFrame = AWAY end C.age = (C.age or 0) + 1 end
	repeat a += 1 local M = L[a] if M.used ~= false then for i = 1, SEC * M.np do M.m:SetPosition(M.v[i], LOW) end M.used = false end until not all or a == 3 C.wiped = a
end
--- Zaczyna (albo odnawia najstarszy) odcinek pasa. `kind`: sztruks albo puch.
local function fresh(s: any, q: any, kind: number): any
	wipe(s, true) s.at = s.at % #s.list + 1 local C = s.list[s.at] C.k = 0 C.wiped = nil C.kind = kind C.o = V3(q.x, q.y, q.z) * K
	wear(s, C.base, kind) C.base.used = true C.base.p.CFrame = CF(C.o) for _, M in C.over do M.from = 1e9 M.p.CFrame = AWAY end return C
end
--- Włącza nakładkę (ślady innych, lód, świeży śnieg…) od podanego przekroju.
local function arm(s: any, C: any, j: number, kind: number, q: any, i: number) local M = C.over[j] wear(s, M, kind) if i > 1 then local p = V3(q.x, q.hv[9] - 0.12, q.z) * K - C.o for k = 1, #TOP do M.m:SetPosition(M.v[(i - 2) * #TOP + k], p) end end M.from = i M.used = true M.p.CFrame = CF(C.o) end
--- Jakie nakładki są potrzebne w przekroju: najmocniejsza z każdej grupy.
local function wants(s: any, q: any, kind: number): (number, number)
	if q.ramp then return 0, 0 end local b1, b2, k2 = 0, 0.04, 0 for _, k in { 1, 5, 9, 13, 17 } do local u = q.u[k] local r, c = s.look:cell(q.x + q.sx * u, q.z + q.sz * u) local Q = s.look:kinds(r, c) b1 = max(b1, Q[if kind == 1 then 1 else 2]) for e = 3, 5 do if e == 5 and kind == 2 then continue end if Q[e] > b2 then b2 = Q[e] k2 = e + 3 end end end
	if kind == 1 then for k = 1, PTS do if q.out[k] then k2 = 8 end end end return if b1 > 0.03 then (if kind == 1 then 4 else 5) else 0, k2
end
--- Dokłada przekrój na końcu pasa.
local function push(s: any, q: any, prev: any)
	local o = abs(q.off) - q.hw local C = s.list[s.at] if prev and C then o += if C.kind == 1 then -0.4 else 0.4 end local kind = if q.ramp or o > 0 then 2 else 1 local k1, k2 = wants(s, q, kind)
	if not prev or not C or C.k >= SEC or C.kind ~= kind or (k2 ~= 0 and C.over[2].from < 1e9 and C.over[2].kind ~= k2 and C.k >= 14) then C = fresh(s, prev or q, kind) if prev then C.k = 1 prev.at[#prev.at + 1] = { C, 1, C.age } local a, b = wants(s, prev, kind) if a ~= 0 then arm(s, C, 1, a, prev, 1) end if b ~= 0 then arm(s, C, 2, b, prev, 1) end place(s, prev) paint(s, prev) end end
	C.k += 1 q.at = { { C, C.k, C.age } } if k1 ~= 0 and C.over[1].from > SEC then arm(s, C, 1, k1, q, C.k) end if k2 ~= 0 and C.over[2].from > SEC then arm(s, C, 2, k2, q, C.k) end
	place(s, q) paint(s, q)
	-- następny, jeszcze pusty rząd zwija się pod śniegiem przy bieżącym, żeby nic się nie rozciągało
	if C.k < SEC then local p = V3(q.x, q.hv[9] - 0.12, q.z) * K - C.o for k = 1, PTS do C.base.m:SetPosition(C.base.v[C.k * PTS + k], p) end for _, M in C.over do if M.from <= C.k then for k = 1, #TOP do M.m:SetPosition(M.v[C.k * #TOP + k], p) end end end end
end
--- Nowy przekrój w punkcie (x, z) z kierunkiem (fx, fz).
local function section(s: any, x: number, z: number, fx: number, fz: number, back: number): any
	local hs, hv, o = probe(s, x, z, nil, 0) if o.ramp and o.ramp.box then return nil end
	local q = { x = x, z = z, y = o.h, fx = fx, fz = fz, sx = -fz, sz = fx, c = {}, u = table.create(PTS, 0), d = table.create(PTS, 0), hs = table.create(PTS, 0), hv = table.create(PTS, 0), nx = table.create(PTS, 0), ny = table.create(PTS, 1), nz = table.create(PTS, 0), out = {}, a1 = 9, b1 = 9, a2 = 9, b2 = 9, guess = { -0.18, 0.18 }, r = 0, r0 = back, r1 = 0.6 + math.random() * 0.7, r2 = 0.6 + math.random() * 0.7, pw = o.pw or 0, ic = o.ic or 0, hw = o.w or 1e9, off = o.o or 0, ox = o.ox or 1, oz = o.oz or 0, ramp = o.ramp, at = {} } return q
end
local function guess(s: any, q: any) for e = 1, 2 do local p = s.mid[e] if p then local f = (q.x - p[1]) * q.fx + (q.z - p[3]) * q.fz local u = (p[1] - q.x) * q.sx + (p[3] - q.z) * q.sz local a = p[4] * q.fx + p[5] * q.fz local b = p[4] * q.sx + p[5] * q.sz if abs(a) > 0.5 then u += clamp(b / a, -0.6, 0.6) * f end q.guess[e] = clamp(u, -0.8, 0.8) end end end
local function borders(q: any) for k = 1, PTS do q.out[k] = abs(q.off + (q.sx * q.ox + q.sz * q.oz) * q.u[k]) > q.hw and not q.ramp or nil end end

local function level(q: any, u: number): number local U, H = q.u, q.hs local k = 2 while k < PTS and U[k] < u do k += 1 end local w = U[k] - U[k - 1] return if w < 1e-4 then H[k] else H[k - 1] + (H[k] - H[k - 1]) * clamp((u - U[k - 1]) / w, 0, 1) end
--- Co narta wycina w przekroju `q`: zakres w poprzek i głębokość przy obu brzegach. `P`: obrys spodu narty (12 punktów dookoła).
local function slice(s: any, q: any, e: number, P: { any }): boolean
	local fx, fz, n = q.fx, q.fz, #P local ua, ya, ub, yb = 1e9, 0, -1e9, 0 local p = P[n] local f0 = (p.X - q.x) * fx + (p.Z - q.z) * fz
	for i = 1, n do local r = P[i] local f1 = (r.X - q.x) * fx + (r.Z - q.z) * fz if (f0 > 0) ~= (f1 > 0) then local t = f0 / (f0 - f1) local x, y, z = p.X + (r.X - p.X) * t, p.Y + (r.Y - p.Y) * t, p.Z + (r.Z - p.Z) * t local u = (x - q.x) * q.sx + (z - q.z) * q.sz if u < ua then ua = u ya = y end if u > ub then ub = u yb = y end end p = r f0 = f1 end
	if ub - ua < 0.004 then return false end if abs(ua) > 2.2 or abs(ub) > 2.2 then return false end
	local da, db = level(q, ua) - ya, level(q, ub) - yb if da < 0.003 and db < 0.003 then return false end
	if da < 0 then ua += (ub - ua) * da / (da - db) da = 0 elseif db < 0 then ub += (ua - ub) * db / (db - da) db = 0 end if ub - ua < 0.012 then local m = (ua + ub) / 2 ua = m - 0.006 ub = m + 0.006 end da = min(da, 0.24) db = min(db, 0.24)
	local c = q.c[e] if not c then q.c[e] = { a = ua, b = ub, x = da, y = db } return true end
	local big = false if ua < c.a - 0.002 then c.a = ua big = true end if ub > c.b + 0.002 then c.b = ub big = true end if da > c.x + 0.003 then c.x = da big = true end if db > c.y + 0.003 then c.y = db big = true end return big
end

--- Wygładza krawędź przekroju, z którego narta już zjechała: przy jeździe bokiem kolejne przekroje kończą się skokami, więc każdy brzeg staje się ważoną średnią z dwóch sąsiadów z każdej strony.
local TAPS = { 0.0625, 0.25, 0.375, 0.25, 0.0625 }
local function smooth(s: any, q: any, n1: any, n2: any)
	local past = s.past local raw = { q.c[1], q.c[2], l = q.l } local R = { past[2] or raw, past[1] or raw, raw, n1 and n1.c or raw, n2 and n2.c or raw } past[2] = past[1] past[1] = raw if not q.cut then return end
	local out, moved = {}, 0 for e = 1, 2 do local c = raw[e] if not c then continue end local a, b, x, y = 0, 0, 0, 0 for i, w in TAPS do local o = R[i][e] or c if abs(o.a - c.a) > 0.6 or abs(o.b - c.b) > 0.6 then o = c end a += o.a * w b += o.b * w x += o.x * w y += o.y * w end
		moved = max(moved, abs(a - c.a), abs(b - c.b)) out[e] = { a = a, b = b, x = x, y = y } end
	if moved > 0.012 then q.c = out shape(s, q) place(s, q) paint(s, q) end
end

--- Kończy bieżący ślad. To, co wycięte, zostaje na stoku, a nieprzecięty śnieg sprzed nart wraca do poziomu stoku, żeby nie zakrył ich przy lądowaniu.
function Cut.close(s) for _, q in s.live do if not q.cut and q.r > 0 then q.r = 0 place(s, q) end end s.open = false table.clear(s.live) s.old = {} s.past = {} end
--- Jedna klatka: `g` to gra po przeliczeniu postaci.
function Cut.update(s, g: any)
	if not s.ready then return end local P, W = g.player, g.world if not P or not W or g.loadingTrail or P.seat or P.still or P.crashed or not P.rider then if s.open then s:close() end return end
	if s.W ~= W then s.W = W s.look = Look.of(W) s:clear() end if not s.Y then s.Y = {} s.N = {} s.T = {} s.O = {} s.w = {} s.R = {} end
	-- obrys spodu obu nart w świecie
	local V, M = P.vel, {} s.mid = M local now = {} local touch = false local x0, z0, n = 0, 0, 0
	for e = 1, 2 do local b = g.skier.bones[14 + e] local m = b.matrixWorld.e local X, Y, Z, T = V3(m[1], m[2], m[3]), V3(m[5], m[6], m[7]), V3(m[9], m[10], m[11]), V3(m[13], m[14], m[15]) local L = table.create(NE * 2) for i, q in EDGE do local c = T + Z * q[1] + Y * q[3] L[i] = c - X * q[2] L[NE * 2 + 1 - i] = c + X * q[2] end now[e] = L M[e] = { T.X, T.Y, T.Z, -Z.X, -Z.Z } x0 += T.X / 2 z0 += T.Z / 2
		local S = P.rider.ski[e - 1] if S.box then now[e] = false else local o = W:ground(T.X, T.Z, s.g) if T.Y - o.h < 0.3 then touch = true end end end
	if not touch then if s.open then s:close() end return end
	local sp = sqrt(V.x * V.x + V.z * V.z) local dx, dz if sp > 0.9 then dx = V.x / sp dz = V.z / sp elseif s.dir then dx = s.dir[1] dz = s.dir[2] else local a, b = M[1][4] + M[2][4], M[1][5] + M[2][5] local l = max(1e-3, sqrt(a * a + b * b)) dx = a / l dz = b / l end s.dir = { dx, dz }
	local hi, lo, thin = -1e9, 1e9, 9 for e = 1, 2 do local a, b = -1e9, 1e9 for _, p in now[e] or {} do local f = (p.X - x0) * dx + (p.Z - z0) * dz a = max(a, f) b = min(b, f) end if a > b then hi = max(hi, a) lo = min(lo, b) thin = min(thin, a - b) end end if hi < lo then if s.open then s:close() end return end
	if M[1][1] * -dz + M[1][3] * dx <= M[2][1] * -dz + M[2][3] * dx then s.left = 1 else s.left = 2 end
	-- przedłużenie pasa przed dzioby nart
	local live = s.live local last = live[#live] if last then local ex, ez = x0 + dx * hi - last.x, z0 + dz * hi - last.z if last.fx * dx + last.fz * dz < 0.3 or ex * dx + ez * dz > 1.5 or abs(ex * last.sx + ez * last.sz) > 2.5 or (ex * dx + ez * dz) < -4 then s:close() last = nil end end
	if not last then s.open = true local q = section(s, x0 + dx * (lo - BACK), z0 + dz * (lo - BACK), dx, dz, 0) if not q then s:close() return end guess(s, q) shape(s, q) borders(q) push(s, q, nil) live[1] = q last = q s.count = 1 end
	for _ = 1, 40 do local ax, az = x0 + dx * (hi + AHEAD) - last.x, z0 + dz * (hi + AHEAD) - last.z if ax * dx + az * dz < STEP then break end local l = sqrt(ax * ax + az * az) local fx, fz = ax / l * 0.6 + last.fx * 0.4, az / l * 0.6 + last.fz * 0.4 l = sqrt(fx * fx + fz * fz) fx /= l fz /= l
		local q = section(s, last.x + fx * STEP, last.z + fz * STEP, fx, fz, min(1, s.count * 0.34)) if not q or abs(q.y - last.y) > STEP * 1.9 then break end guess(s, q) shape(s, q) borders(q) push(s, q, last) live[#live + 1] = q last = q s.count += 1 end
	-- cięcie: przy jeździe bokiem narta przesuwa się o więcej niż własna szerokość, więc ruch z tej klatki dzieli się na kawałki
	local old = s.old local step = if old.x then sqrt((x0 - old.x) ^ 2 + (z0 - old.z) ^ 2) else 0 local parts = if step > 3 then 1 else clamp(math.ceil(step / max(0.08, thin * 0.7)), 1, 6)
	for i = 1, #live do local q = live[i] local f = (q.x - x0) * dx + (q.z - z0) * dz if f < lo - 0.4 - step then continue end local big = false
		if f < hi + 0.3 + step then for e = 1, 2 do local B = now[e] if not B then continue end local A0 = old[e] for j = 1, parts do local R = B if j < parts and A0 then R = table.create(#B) for v = 1, #B do R[v] = A0[v]:Lerp(B[v], j / parts) end elseif j < parts then continue end if slice(s, q, e, R) then big = true end end end end
		local r = min(q.r0, 1 - sm(0.05, AHEAD - 0.1, f - hi)) if q.c[1] or q.c[2] then r = max(r, min(1, q.r0 + 0.5)) end local up = r > q.r + 0.05 or (r > q.r and r == 1) if up then q.r = r end
		if up and not big then place(s, q) elseif big then q.cut = true local m = shape(s, q) place(s, q) if m or not q.done then borders(q) paint(s, q) q.done = q.cut end end end
	while live[1] and #live > 1 and (live[1].x - x0) * dx + (live[1].z - z0) * dz < lo - 0.5 do local q = table.remove(live, 1) smooth(s, q, live[1], live[2]) end
	wipe(s) old[1] = now[1] old[2] = now[2] old.x = x0 old.z = z0
end
return Cut
