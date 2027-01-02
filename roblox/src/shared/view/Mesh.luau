--!native
--!optimize 2
-- Budowa siatek i obrazów z danych gry. Każda siatka powstaje raz; kopie to zwykłe klony części, więc Roblox rysuje je razem.
local A = game:GetService("AssetService")
local Blob = require(script.Parent.Parent.phys.Blob)
-- `live`: budowa w trakcie gry (oddaje czas ekranowi i zamraża gotowe siatki, bo limit pamięci na edytowalne jest u gracza mały). `scope`: lista, do której trafiają nowe siatki i obrazy.
local Mesh = { K = 3, scope = {} :: { any }, tris = 0, live = false }
local K = Mesh.K
local V3 = Vector3.new

local last = 0
--- Oddaje sterowanie, gdy budowa trwa dłużej niż jedna klatka ekranu wczytywania.
--- `Mesh.slice`: ile sekund na klatkę mogą razem zająć budowy w tle podczas jazdy; bez niego każda część pracuje do 16 ms.
function Mesh.breathe()
	if not Mesh.live or os.clock() - last <= (Mesh.slice or 0.016) then return end if not Mesh.slice then task.wait() last = os.clock() return end
	repeat task.wait() local t = os.clock() until t - last > Mesh.slice + 0.004 last = os.clock()
end
local busy, fail = 0, nil :: any
-- `freed` rośnie, gdy jakaś siatka albo obraz odda pamięć; `slots` to liczba części budowanych naraz, maleje, gdy pamięć się kończy
local freed, slots = 0, 6
--- W grze uruchamia budowę części obok innych (do sześciu naraz), bo na zamrożenie każdej siatki czeka się klatkę. `w`: ile miejsc zajmuje część (duże obrazy więcej). W edycji buduje od razu.
function Mesh.job(f: () -> (), w: number?) if not Mesh.live then f() return end local k = w or 1 while busy > 0 and busy + k > slots do task.wait() end busy += k task.spawn(function() local ok, e = xpcall(f, debug.traceback) busy -= k if not ok then fail = e end end) end
--- Czeka na wszystkie rozpoczęte części.
function Mesh.wait() while busy > 0 do task.wait() end if fail then local e = fail fail = nil error(e, 0) end end
--- Zwalnia pamięć siatek i obrazów z listy.
function Mesh.free(L: { any }) for _, o in L do pcall(function() o:Destroy() end) end table.clear(L) end
Mesh.slice = nil :: number?
local function still(p: any) p.Anchored = true p.CanCollide = false p.CanQuery = false p.CanTouch = false p.Massless = true p.Locked = true end
Mesh.still = still
--- Zamienia edytowalną siatkę albo obraz na gotową treść, która nie zajmuje limitu pamięci gracza.
local function freeze(c: any, name: string): any local r, o = A:CreateDataModelContentAsync(c) if r ~= Enum.CreateContentResult.Success then error(`Nie udało się zapisać {name}: {r}`) end return o end
--- Nowy obraz albo siatka. Gdy limit pamięci jest chwilowo pełny, czeka, aż zwolnią go inne części.
local function fresh(name: string, f: () -> any): any for _ = 1, 120 do local o = f() if o then return o end if not Mesh.live then break end slots = math.max(2, slots - 1) local n, t = freed, os.clock() while freed == n and os.clock() - t < 0.5 do task.wait() end end error("Brak pamięci na " .. name) end
--- Siatka z list: P położenia (studs), N normalne, C kolory 0–1 (sRGB), A krycie, U współrzędne obrazu, I trójkąty (od 1). `two`: widoczna z obu stron.
function Mesh.build(name: string, o: any): any
	Mesh.breathe() local m = fresh(name, function() return A:CreateEditableMesh() end)
	local P, N, C, U, I, H = o.P, o.N, o.C, o.U, o.I, o.A local n = #P // 3 local lx, ly, lz, hx, hy, hz = 1e9, 1e9, 1e9, -1e9, -1e9, -1e9
	local used = table.create(n, false) for i = 1, #I do used[I[i]] = true end
	local v, nn, c, u = table.create(n), table.create(n), C and table.create(n), U and table.create(n)
	for i = 1, n do if not used[i] then continue end local a = i * 3 - 2 local x, y, z = P[a], P[a + 1], P[a + 2] lx = math.min(lx, x) ly = math.min(ly, y) lz = math.min(lz, z) hx = math.max(hx, x) hy = math.max(hy, y) hz = math.max(hz, z) end
	local cx, cy, cz = (lx + hx) / 2, (ly + hy) / 2, (lz + hz) / 2
	for i = 1, n do if not used[i] then continue end if i % 128 == 0 then Mesh.breathe() end local a = i * 3 - 2 v[i] = m:AddVertex(V3(P[a] - cx, P[a + 1] - cy, P[a + 2] - cz)) nn[i] = m:AddNormal(V3(N[a], N[a + 1], N[a + 2])) if C then c[i] = m:AddColor(Color3.new(C[a], C[a + 1], C[a + 2]), if H then H[i] else 1) end if U then u[i] = m:AddUV(Vector2.new(U[i * 2 - 1], U[i * 2])) end end
	if o.bones then local id = {} for j, b in o.bones do local d = table.clone(b) d.CFrame = CFrame.new(-cx, -cy, -cz) * b.CFrame id[j] = m:AddBone(d) end for i = 1, n do if used[i] then local q = o.B[i] local e = table.create(#q) for j = 1, #q do e[j] = id[q[j]] end m:SetVertexBones(v[i], e) m:SetVertexBoneWeights(v[i], o.W[i]) end end end
	local back = nil if o.two then back = {} for i = 1, n do if used[i] then local a = i * 3 - 2 back[i] = m:AddNormal(V3(-N[a], -N[a + 1], -N[a + 2])) end end end
	for t = 1, #I, 3 do local i, j, k = I[t], I[t + 1], I[t + 2] if i == j or j == k or i == k then continue end if t % 384 == 1 then Mesh.breathe() end
		local f = m:AddTriangle(v[i], v[j], v[k]) m:SetFaceNormals(f, { nn[i], nn[j], nn[k] }) if C then m:SetFaceColors(f, { c[i], c[j], c[k] }) end if U then m:SetFaceUVs(f, { u[i], u[j], u[k] }) end
		if back then f = m:AddTriangle(v[i], v[k], v[j]) m:SetFaceNormals(f, { back[i], back[k], back[j] }) if C then m:SetFaceColors(f, { c[i], c[k], c[j] }) end if U then m:SetFaceUVs(f, { u[i], u[k], u[j] }) end end end
	Mesh.tris += #I // 3 * (if back then 2 else 1)
	local src = Content.fromObject(m) if Mesh.live then src = freeze(src, name) m:Destroy() freed += 1 end
	local p = A:CreateMeshPartAsync(src, { CollisionFidelity = Enum.CollisionFidelity.Box, RenderFidelity = if o.lod then Enum.RenderFidelity.Automatic else Enum.RenderFidelity.Precise })
	p.Name = name p.Material = Enum.Material.SmoothPlastic p.Color = Color3.new(1, 1, 1) p.CFrame = CFrame.new(cx, cy, cz) still(p) p:SetAttribute("mesh", name) if not Mesh.live then Mesh.scope[#Mesh.scope + 1] = m end return p
end
--- Siatka z pakietu: wierzchołki 16-bitowe w pudełku, normalne i kolory w bajtach.
function Mesh.read(blob: buffer, d: any, k: number?): any
	local s = k or K local p, q, I = Blob.get(blob, d.p), Blob.get(blob, d.q), Blob.get(blob, d.i) local lo, st = d.lo, d.st for i = 1, #p, 3 do p[i] = (p[i] * st[1] + lo[1]) * s p[i + 1] = (p[i + 1] * st[2] + lo[2]) * s p[i + 2] = (p[i + 2] * st[3] + lo[3]) * s end for i = 1, #q do q[i] /= 120 end for i = 1, #I do I[i] += 1 end
	local c = d.c and Blob.get(blob, d.c) if c then for i = 1, #c do c[i] /= 255 end end local u = d.us and d.u and Blob.get(blob, d.u) if u then for i = 1, #u, 2 do u[i] = u[i] * d.us[1] + d.ul[1] u[i + 1] = u[i + 1] * d.us[2] + d.ul[2] end end
	return { P = p, N = q, C = c, U = u, I = I }
end
--- Obraz z bufora RGBA. `keep`: zostaje edytowalny, bo tylko takie przyjmuje pełny materiał.
function Mesh.image(name: string, w: number, h: number, data: buffer, keep: boolean?): any
	Mesh.breathe() local im = fresh(name, function() return A:CreateEditableImage({ Size = Vector2.new(w, h) }) end) im:WritePixelsBuffer(Vector2.zero, Vector2.new(w, h), data)
	local src = Content.fromObject(im) if Mesh.live and not keep then src = freeze(src, name) im:Destroy() freed += 1 else Mesh.scope[#Mesh.scope + 1] = im end return { name = name, content = src }
end
--- Obrazy pełnych materiałów muszą zostać w pamięci przez całą grę. `cap` to ich łączny limit w MB: tyle trzymała wersja, która wczytywała wszystkie trasy, więc reszta zostaje na budowę siatek.
Mesh.cap = 18.5 Mesh.used = 0 Mesh.held = {} :: { [string]: any } Mesh.own = {} :: { any } -- `own`: obrazy należące do bieżącej trasy
--- Obraz materiału. Gdy nie mieści się w limicie, `free` może zwolnić coś niepotrzebnego; potem powstaje o połowę mniejszy, a w ostateczności wcale.
function Mesh.keep(name: string, w: number, h: number, data: buffer, free: (() -> boolean)?): any
	Mesh.breathe() local mb = w * h / 262144 while Mesh.live and Mesh.used + mb > Mesh.cap and free and free() do end
	if not Mesh.live or Mesh.used + mb <= Mesh.cap then local im = A:CreateEditableImage({ Size = Vector2.new(w, h) }) if im then im:WritePixelsBuffer(Vector2.zero, Vector2.new(w, h), data) Mesh.used += mb Mesh.held[name] = im return { name = name, content = Content.fromObject(im), im = im, mb = mb } end end
	if w < 64 or h < 64 then return nil end Mesh.small = (Mesh.small or 0) + 1 local W, H = w // 2, h // 2 local o = buffer.create(W * H * 4) for y = 0, H - 1 do for x = 0, W - 1 do buffer.writeu32(o, (y * W + x) * 4, buffer.readu32(data, (y * 2 * w + x * 2) * 4)) end end return Mesh.keep(name, W, H, o)
end
--- Oddaje pamięć obrazu materiału, którego nikt już nie używa.
function Mesh.drop(o: any) if Mesh.held[o.name] ~= o.im then return end Mesh.held[o.name] = nil Mesh.used -= o.mb Mesh.forget(o.name .. "|") o.im:Destroy() end
--- Nakłada obraz na część (`TextureContent`) i zapamiętuje jego nazwę, żeby dało się go potem podmienić na wgrany plik.
function Mesh.paint(p: any, im: any) p.TextureContent = im.content p:SetAttribute("tex", im.name) end
--- Pełny materiał: kolor, wypukłości, szorstkość, metal. Jeden na zestaw obrazów, reszta to kopie.
--- `mode`: "Overlay" (domyślnie; tam, gdzie obraz jest przezroczysty, widać kolory siatki) albo "Transparency" (wycięcie według krycia obrazu).
local looks: { [string]: any } = {}
function Mesh.surface(p: any, col: any, nor: any, rough: any, mode: any?, metal: any?): any
	local m = if mode == true then "Transparency" elseif mode then mode else "Overlay" local key = `{col and col.name}|{nor and nor.name}|{rough and rough.name}|{metal and metal.name}|{m}` local q = looks[key]
	if not q then q = A:CreateSurfaceAppearanceAsync({ ColorMap = col and col.content, NormalMap = nor and nor.content, RoughnessMap = rough and rough.content, MetalnessMap = metal and metal.content }) q.AlphaMode = (Enum.AlphaMode :: any)[m] looks[key] = q end
	local s = q:Clone() s.Parent = p return s
end
--- Zapomina materiały zrobione z obrazów o nazwach zaczynających się od `pre` (obrazy trasy znikają razem z nią).
function Mesh.forget(pre: string) for k in looks do if string.find(k, pre, 1, true) then looks[k] = nil end end end
return Mesh
