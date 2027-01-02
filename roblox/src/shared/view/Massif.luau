--!native
--!optimize 2
-- Otwarty świat: masyw Mont Blanc z gry internetowej (src/massif.js). Teren daje Ground, a tu powstają lasy, głazy, turnie, seraki, wyciągi, trasy, snowparki, sekretne trasy, szczyty i wioski.
-- Wszystko poza rzeźbą pojawia się dopiero w pobliżu narciarza i zawsze tak samo dla danego miejsca.
local P = script.Parent.Parent.phys local JS = require(P.JS) local Blob = require(P.Blob) local World = require(P.World) :: any local Rl = require(P.relief) :: any local Wild = require(P.wild) :: any local Crags = require(P.crags) :: any local Blanc = require(P.blanc) :: any local util = require(P.util) :: any local Props = require(P.props) :: any
local Mesh, Bake, Stage, Ground = require(script.Parent.Mesh) :: any, require(script.Parent.Bake) :: any, require(script.Parent.Stage) :: any, require(script.Parent.Ground) :: any
local K = Mesh.K local V3, CF = Vector3.new, CFrame.new local floor, sqrt, abs, sin, cos, min, max, clamp, pi = math.floor, math.sqrt, math.abs, math.sin, math.cos, math.min, math.max, math.clamp, math.pi
local arr, rng, smooth, lerp, rampProfile = JS.arr, util.rng, util.smooth, util.lerp, Props.rampProfile local part, list = Stage.parts.part, Stage.parts.list local altitude = Blanc.altitude
local Massif = {} Massif.__index = function(_, k) local v = (Massif :: any)[k] if v ~= nil then return v end return World[k] end
local CH, CELLT, SP = 64, 7.1, Enum.Material.SmoothPlastic local NONE = list({}) local function hyp(a: number, b: number): number return sqrt(a * a + b * b) end
local function jl(a: any): { any } local o = {} for i = 0, a.length - 1 do o[i + 1] = a[i] end return o end
local hex = Color3.fromHex local RED, PALE, INK = hex("e4002b"), hex("e9edf2"), hex("15181f")
-- zasięgi (m) dla poziomów jakości: bryły drzew, obrazki drzew, głazy, turnie, budynki i znaki, wyciągi
local REACH = { low = { 50, 330, 70, 300, 420, 900 }, medium = { 80, 500, 130, 480, 650, 1500 }, high = { 120, 740, 210, 760, 950, 2400 }, ultra = { 190, 980, 320, 1100, 1250, 3400 } }

-------------------------------------------------------------------- WSPÓLNE DANE
local Base: any = nil -- rzeźba, obrazy i modele: jedne na całą grę
--- Rzeźba i obrazy masywu. Wystarczą do mapy, a świat dokłada do nich modele. `D`, `V`: pakiety blanc i blanc_v.
function Massif.base(D: any, V: any): any
	if Base then return Base end local R = Rl.Relief.new(Ground.dem(D)) R:rebase(Blanc.AT[1], Blanc.AT[2]) Base = { R = R, im = Ground.pictures(V) } return Base
end
function Massif.ready(): any return Base end
--- Modele stawiane w terenie. `M`: pakiet blanc_m, `S`: kafelki śniegu i skał.
function Massif.models(M: any, S: any): any
	local B = Base if B.models then return B.models end local b, m = M.blob, M.meta local tex = {} for i, t in m.tex do local px = Blob.bytes(b, t.d) tex[i] = Mesh.keep("blanc_t" .. i, t.w, t.h, px) or Mesh.image("blanc_i" .. i, t.w, t.h, px) end
	local T = {} for name, L in m.models do local q = {} T[name] = q for i, d in L do Mesh.job(function()
		local o = Mesh.read(b, d) o.lod = d.t > 400 o.two = d.two == 1 local p = Mesh.build(`{name}_{i}`, o) Bake.dress(p, d.kind, d, S, tex) q[#q + 1] = { p = p, c = p.Position, s = p.Size } if string.find(name, "^rock") then local sa = p:FindFirstChildOfClass("SurfaceAppearance") if sa then sa.Color = Color3.new(0.93, 0.93, 0.93) end local c = Bake.cap(name .. "_snow", o, S, 0.014 * K, 0.43, 0.66, 1.5) if c then q[#q + 1] = { p = c, c = c.Position, s = c.Size } end end end) end end
	-- formacje powstają w dwóch wielkościach, żeby faktura skały miała wszędzie podobną skalę
	local F = {} for name, d in m.forms do F[name] = {} for _, h in if name == "arch" then { 6 } else { 4.5, 10 } do Mesh.job(function() local o = Mesh.read(b, d, K * h) local dir = Instance.new("Folder") Bake.crag(name, o, S, dir) local q = { h = h, L = {} } for _, p in dir:GetChildren() do local r: any = p for _, a in r:GetChildren() do if a:IsA("SurfaceAppearance") and string.find(r.Name, "_1$") then a.Color = Ground.ROCK end end q.L[#q.L + 1] = { p = r, c = r.Position, s = r.Size } end F[name][#F[name] + 1] = q end) end end Mesh.wait()
	B.models = { T = T, F = F } return B.models
end
--- Kopia modelu w miejscu `at` (metry) z obrotem `rot` i skalą `s`.
local function put(L: { any }, at: Vector3, rot: CFrame, s: Vector3, home: Instance, lit: { any }?) for _, q in L do local p = q.p:Clone() p.Size = q.s * s p.CFrame = rot * CF(q.c * s) + at * K p.Parent = home if lit and p:GetAttribute("lit") then lit[#lit + 1] = p end end end
local ONE = Vector3.one

-------------------------------------------------------------------- BUDOWA
--- `assets`: wspólne części, `S`: kafelki, `def`: opis trasy z data.js.
function Massif.new(assets: any, S: any, def: any, home: Instance, q: string): any
	local R = Base.R local F = Instance.new("Folder") F.Name = "masyw" F.Parent = home local function dir(n: string): Instance local f = Instance.new("Folder") f.Name = n f.Parent = F return f end
	local W = setmetatable({ open = true, def = def, meta = { id = "masyw", chim = {} }, relief = R, group = F, quality = q, assets = assets, S = S, M = Base.models, t = 0, cells = {}, ramps = NONE, hash = {}, sites = {}, lifts = {}, lampPos = {}, chim = {}, lit = {}, rays = {}, rayId = 0, ch = {}, want = nil, track = nil, gates = nil, mist = nil, nets = NONE, busy = 0, nextW = 0, nextS = 0, mode = "freeride", home = { x = Blanc.SPOTS[1].x, z = Blanc.SPOTS[1].z, yaw = Blanc.SPOTS[1].yaw }, vx = 0, vz = 0 }, Massif) :: any
	W.src = W W.tiles = Ground.new(R, S, Base.im, dir("teren"), q) W.terrain = W.tiles W.look = W.tiles.look W.dirs = { near = dir("drzewa"), far = dir("las"), solid = dir("skaly"), site = dir("obiekty") } W.kinds = Bake.kinds(assets.trees)
	local low = R:base(0, 0) W.course = { def = def, len = 1e9, d0 = -1e9, d1 = 1e9, routes = list({ 1 }), x = function() return 0 end, y = function() return low - 1500 end, half = function() return 30 end, yaw = function() return 0 end, dx = function() return 0 end, slope = function() return 0.25 end, closest = function(s) return s end }
	W.idle = { boost = 0, hide = -1, held = false, boardAt = { x = 1e9, z = 1e9 }, exitAt = { x = 0, z = 0 }, up = 1, total = 1, lx = 1e9, update = function() end, board = function() return 0 end } W.lift = W.idle W.bulbs = {} for i = 1, 3 do local a = part(V3(0.2, 0.2, 0.2), CF(0, -5000, 0), Color3.new(1, 1, 1), SP, W.dirs.site) a.Transparency = 1 local l = Instance.new("PointLight") l.Range = 60 l.Color = Color3.fromRGB(255, 208, 154) l.Brightness = 0 l.Parent = a W.bulbs[i] = { a, l } end
	W:plan() W.crystals = { reset = function() for _, s in W.sites do if s.cr then s.cr:reset() end end end, collect = function(_, p) local o = {} for _, s in W.sites do if s.cr and hyp(s.x - p.x, s.z - p.z) < s.R + 60 then for _, c in jl(s.cr:collect(p)) do o[#o + 1] = c end end end return list(o) end } return W
end
function Massif.setMode(W, mode: string) W.mode = mode end
function Massif.lay(_W) end
function Massif.trackSpot(W) return W.home end
local function reach(W: any): { number } return (REACH :: any)[W.quality] or REACH.high end

-------------------------------------------------------------------- ROZKŁAD OBIEKTÓW
function Massif.site(W, s: any) W.sites[#W.sites + 1] = s end
function Massif.plan(W)
	local R = W.relief local ways = jl(R.ways) local ramps = {} W.rampL = ramps
	for _, w in ways do if w.kind == "park" then local L = {} for _, q in jl(w.def.set) do L[#L + 1] = W:ramp(w, q) end local m = w:at(w.len / 2) W:site({ x = m.x, z = m.z, R = w.len / 2, make = function(S) W:park(w, L, S) end })
		elseif w.kind == "piste" then for s = 0, w.len - 61, 480 do local e = min(w.len, s + 480) local m = w:at((s + e) / 2) W:site({ x = m.x, z = m.z, R = 250, make = function(S) W:piste(w, s, e, S) end }) end
		elseif w.kind == "chute" then local p = w:at(0) W:site({ x = p.x, z = p.z, R = 20, make = function(S) W:board(S, p.x + cos(p.yaw) * (w.wid + 3), p.z - sin(p.yaw) * (w.wid + 3), p.yaw, w.name, "ukryty żleb") end })
		elseif w.kind == "secret" then for _, q in jl(w.def.set) do W:ramp(w, q) end for s = 0, w.len - 61, 480 do local e = if w.len - s < 540 then w.len else s + 480 local m = w:at((s + e) / 2) W:site({ x = m.x, z = m.z, R = 260, make = function(S) W:secret(w, s, e, S) end }) if e == w.len then break end end end end
	for _, s in Blanc.SPOTS do if s.kind == "zone" then local c, n = cos(s.yaw), sin(s.yaw) W:site({ x = s.x, z = s.z, R = 20, make = function(S) W:board(S, s.x + c * 7 - n * 9, s.z - n * 7 - c * 9, s.yaw, s.name, if s.type then `{s.type} · {s.diff}` else "") end }) end end
	for _, p in jl(R.peaks) do W:site({ x = p.x, z = p.z, R = 10, make = function(S) local y, yaw = W.tiles:height(p.x, p.z), R:down(p.x, p.z) put(W.M.T.cross, V3(p.x, y, p.z), CFrame.Angles(0, yaw, 0), ONE, S.dir) W:sign(S, p.x + sin(yaw) * 0.25, y + 1.5, p.z + cos(yaw) * 0.25, yaw, 2.2, 0.55, p.name, `{p.alt} m`) end }) end
	for _, l in jl(R.lifts) do W:site({ x = l.x1, z = l.z1, x2 = l.x0, z2 = l.z0, R = 20, big = true, make = function(S) W:chair(l, S) end }) end
	local V = jl(R.villages) local sets = {} for i, v in V do sets[i] = { x = Rl.toX(v.at[0]), z = Rl.toZ(v.at[1]), r = v.r, L = {} } end
	for _, h in jl(R.huts) do if h.name then W:site({ x = h.x, z = h.z, R = 20, make = function(S) W:houses({ h }, S) end }) else for _, v in sets do if hyp(h.x - v.x, h.z - v.z) < v.r + 60 then v.L[#v.L + 1] = h break end end end end
	for _, v in sets do W:site({ x = v.x, z = v.z, R = v.r, make = function(S) W:houses(v.L, S) for i = 1, #v.L, 2 do local h = v.L[i] W:lamp(S, h.x + cos(h.yaw) * 9 + sin(h.yaw) * 6, h.z - sin(h.yaw) * 9 + cos(h.yaw) * 6, h.yaw) end end }) end
	W.ramps = list(ramps)
end
local function hk(x: number, z: number): number return floor(x / 24) * 100003 + floor(z / 24) end
--- Skocznia, rail albo box z listy [s, o, rodzaj, obrót] w układzie trasy.
function Massif.ramp(W, w: any, q: any): any
	local p = w:at(q[0], q[1]) local r = {} :: any for k, v in Props.RAMP[q[2]] do r[k] = v end r.type = q[2] r.d = q[0] r.o = q[1] r.x = p.x r.z = p.z r.yaw = p.yaw + (q[3] or 0) r.park = w.id r.sin = sin(r.yaw) r.cos = cos(r.yaw) W.rampL[#W.rampL + 1] = r
	local seen = {} for u = -1, r.L + 1.5, 2.5 do for v = -r.W / 2 - 1, r.W / 2 + 1, min(2.5, r.W / 2) do local k = hk(r.x - r.sin * u + r.cos * v, r.z - r.cos * u - r.sin * v) if not seen[k] then seen[k] = true local L = W.hash[k] if not L then L = {} W.hash[k] = L end L[#L + 1] = r end end end return r
end
function Massif.pin(W, S: any, x: number, z: number, r: number, top: number, msg: string) local o = { x = x, z = z, r = r, top = top, msg = msg } W:obstacle(o) S.obst[#S.obst + 1] = o end
--- Zdejmuje przeszkody z siatki, z której korzysta fizyka.
function Massif.unpin(W, L: { any }) local gone = {} for _, o in L do gone[o] = true end for _, o in L do for i = floor((o.x - o.r - 2) / 8), floor((o.x + o.r + 2) / 8) do for j = floor((o.z - o.r - 2) / 8), floor((o.z + o.r + 2) / 8) do local k = i * 100003 + j local c = W.cells[k] if not c then continue end local n = {} for _, q in jl(c) do if not gone[q] then n[#n + 1] = q end end W.cells[k] = if #n > 0 then list(n) else nil end end end end

-------------------------------------------------------------------- SIATKI SKŁADANE W LOCIE
local function geo(): any return { P = {}, N = {}, C = {}, I = {} } end
local function quad(G: any, a: Vector3, b: Vector3, d: Vector3, e: Vector3, c: Color3) -- a–b dół, d–e góra
	local n = (b - a):Cross(d - a) n = if n.Magnitude > 1e-9 then n.Unit else Vector3.yAxis local v = #G.P // 3 for _, p in { a, b, d, e } do for _, q in { p.X * K, p.Y * K, p.Z * K } do G.P[#G.P + 1] = q end for _, q in { n.X, n.Y, n.Z } do G.N[#G.N + 1] = q end for _, q in { c.R, c.G, c.B } do G.C[#G.C + 1] = q end end for _, k in { 1, 2, 3, 2, 4, 3 } do G.I[#G.I + 1] = v + k end
end
--- Pręt między dwoma punktami: `n` ścianek.
local function bar(G: any, a: Vector3, b: Vector3, r: number, c: Color3, n: number) local d = (b - a).Unit local u = (if abs(d.Y) > 0.9 then d:Cross(Vector3.xAxis) else d:Cross(Vector3.yAxis)).Unit local w = d:Cross(u) for i = 0, n - 1 do local p, q = i / n * 2 * pi, (i + 1) / n * 2 * pi local s, t = (u * cos(p) + w * sin(p)) * r, (u * cos(q) + w * sin(q)) * r quad(G, a + t, a + s, b + t, b + s, c) end end
local function done(W: any, S: any, name: string, G: any, rough: string, metal: any?) if #G.I == 0 then return end local p = Mesh.build(name, G) Mesh.surface(p, W.S.clear, nil, W.S[rough], "Overlay", metal) p.Parent = S.dir end
--- Bryła skoczni ze śniegu albo przeszkoda do slajdów, z tego samego profilu, po którym jeździ fizyka.
function Massif.jump(W, S: any, r: any)
	local T = W.tiles local function at(u: number, v: number): (number, number) return r.x - r.sin * u + r.cos * v, r.z - r.cos * u - r.sin * v end local function pt(u: number, v: number, e: number): Vector3 local x, z = at(u, v) return V3(x, T:height(x, z) + rampProfile(r, min(u, r.L), if r.box then 0 else v) + e, z) end
	local snow = geo() local G = geo() local blue = hex("1c62d6")
	local function sheet(us: { number }, vs: { number }, f: (number, number, number, number) -> Vector3, skip: number?)
		local m = #vs local H = {} for i, u in us do for k, v in vs do H[(i - 1) * m + k] = f(u, v, i, k) end end local nn = table.create(#H, Vector3.zero) local I = {} for i = 1, #us - 1 do for k = 1, m - 1 do if k == skip then continue end local a = (i - 1) * m + k for _, t in { { a, a + 1, a + m }, { a + 1, a + m + 1, a + m } } do local n = (H[t[2]] - H[t[1]]):Cross(H[t[3]] - H[t[1]]) for _, q in t do nn[q] += n I[#I + 1] = q end end end end
		local base = #snow.P // 3 for i, p in H do local n = if nn[i].Magnitude > 1e-9 then nn[i].Unit else Vector3.yAxis for _, q in { p.X * K, p.Y * K, p.Z * K } do snow.P[#snow.P + 1] = q end for _, q in { n.X, n.Y, n.Z } do snow.N[#snow.N + 1] = q end for _ = 1, 3 do snow.C[#snow.C + 1] = 0.955 end end for _, i in I do snow.I[#snow.I + 1] = base + i end
	end
	if r.rail then local n, u0, rad = if r.arc then 26 else 12, 1.6, if r.log then 0.24 else 0.075
		for i = 0, n - 1 do local a, b = lerp(u0, r.L, i / n), lerp(u0, r.L, (i + 1) / n) if r.log then bar(G, pt(a, 0, -rad), pt(b, 0, -rad), rad * (1 - i * 0.012), hex(if i % 2 == 1 then "4a3524" else "543c28"), 10) bar(G, pt(a, 0, -0.06), pt(b, 0, -0.06), 0.13, hex("f1f5fb"), 6) else for _, e in { -0.13, 0.13 } do bar(G, pt(a, e, -rad), pt(b, e, -rad), rad, if r.arc then hex(if i % 2 == 0 then "8fd3ff" else "e9edf2") else hex("e9b400"), 6) end end end
		local k = if r.log then 2 else 4 for i = 0, k do local t = pt(lerp(u0 + 0.6, r.L - 0.4, i / k), 0, -0.14) bar(G, t - V3(0, r.H + 0.8, 0), t, if r.log then 0.1 else 0.06, hex(if r.log then "3d2a1b" else "3a4048"), 5) end
		local us = {} for i = 0, 5 do us[i + 1] = i * 0.4 end sheet(us, { -1.1, -0.5, 0, 0.5, 1.1 }, function(u, v) local x, z = at(u, v) return V3(x, T:height(x, z) + (if abs(v) > 1 then -0.2 else r.H * (if r.arc then 0.3 else 0.98) * smooth(0, 2.4, u)), z) end) done(W, S, "rail", G, if r.log then "r78" else "r45", if r.log then nil else W.S.metal)
	elseif r.box then local n, w, navy, dn = 10, r.W / 2, hex("1b2f57"), V3(0, -1.4, 0) for i = 0, n - 1 do local a, b = i / n * r.L, (i + 1) / n * r.L local p, q, s, t = pt(a, -w, 0), pt(a, w, 0), pt(b, -w, 0), pt(b, w, 0) quad(G, p, q, s, t, hex(if i % 2 == 1 then "ff7a1a" else "f5f7fa")) quad(G, p + dn, p, s + dn, s, navy) quad(G, q, q + dn, t, t + dn, navy) if i == n - 1 then quad(G, s, t, s + dn, t + dn, navy) end for _, e in { { p, s }, { q, t } } do bar(G, e[1] + V3(0, 0.03, 0), e[2] + V3(0, 0.03, 0), 0.045, hex("c9ced6"), 5) end end done(W, S, "box", G, "r45")
	else
		local us, vs, E = {}, {}, 0.7 local function add(L: { number }, n: number, f: (number) -> number) for i = 0, n do L[#L + 1] = f(i / n) end end
		if r.pipe then add(us, 10, function(k) return k * 24 end) for i = 1, 30 do us[#us + 1] = 24 + i / 30 * (r.L - 40) end for i = 1, 10 do us[#us + 1] = r.L - 16 + i * 1.6 end local side = {} add(side, 10, function(k) return 3.5 + sin(k * 1.19) * (7.42 / sin(1.19)) end) for _, v in { 12, 13.1, 16, 19, 21.5, 22.2 } do side[#side + 1] = v end for i = #side, 1, -1 do vs[#vs + 1] = -side[i] end for _, v in side do vs[#vs + 1] = v end
		else if r.quarter then add(us, 10, function(k) return sin(k * 1.047) * 7.2 end) for _, v in { 7.4, 8.6, 11.4, 14.2, 17 } do us[#us + 1] = v end elseif r.hip then add(us, 10, function(k) return k * r.hip end) add(us, 10, function(k) return r.hip + 0.3 + k * (r.L - r.hip - 0.3) end) else add(us, 20, function(k) return k * r.L end) end
			if r.mound then for i = 0, 14 do vs[#vs + 1] = (i / 7 - 1) * (r.W / 2 + E) end else vs = { -r.W / 2 - E, -r.W / 2, -r.W / 4, 0, r.W / 4, r.W / 2, r.W / 2 + E } end end
		local nu = #us sheet(us, vs, function(u, v, i) local x, z = at(u, v) return V3(x, T:height(x, z) + rampProfile(r, u, v) - (if abs(v) > r.W / 2 or (r.mound and not r.kick and (i == 1 or i == nu)) then 0.25 else -0.02), z) end, if r.pipe then #vs // 2 else nil)
		sheet({ 0, 1 }, vs, function(f, v) local x, z = at(r.L + f * 0.35, v) return V3(x, T:height(x, z) + (if f == 0 then rampProfile(r, r.L, v) - (if abs(v) > r.W / 2 then 0.25 else -0.02) else -0.4), z) end)
		if r.pipe then for _, s in { -1, 1 } do for u = 24, r.L - 18, 6 do bar(G, pt(u, s * 11.05, 0.05), pt(u + 6, s * 11.05, 0.05), 0.05, blue, 4) end end elseif r.quarter then for v = -r.W / 2, r.W / 2 - 1, 3 do local a, b = pt(6.3, v, 0), pt(6.3, v + 3, 0) bar(G, a, b, 0.05, RED, 4) end
		elseif not r.mound then local w = r.W / 2 local function strip(u0: number, u1: number, v0: number, v1: number, n: number) for i = 0, n - 1 do local a, e = lerp(u0, u1, i / n), lerp(u0, u1, (i + 1) / n) quad(G, pt(a, v0, 0.05), pt(a, v1, 0.05), pt(e, v0, 0.05), pt(e, v1, 0.05), blue) end end strip(r.L - 0.45, r.L - 0.12, -w, w, 1) strip(r.L * 0.25, r.L - 0.12, -w + 0.05, -w + 0.25, 12) strip(r.L * 0.25, r.L - 0.12, w - 0.25, w - 0.05, 12)
			local flag = if r.H > 3 then RED else hex("ff7a1a") for _, v in { -1, 1 } do local p = pt(r.L - 0.3, v * (w + 0.35), -0.6) local q = p + V3(0, 2.9, 0) bar(G, p, q, 0.045, RED, 5) local a, b = q + V3(r.cos, 0, -r.sin) * (v * 0.03), q + V3(r.cos, 0, -r.sin) * (v * 0.78) quad(G, a - V3(0, 1.5, 0), b - V3(0, 1.5, 0), a, b, flag) quad(G, b - V3(0, 1.5, 0), a - V3(0, 1.5, 0), b, a, flag) end end
		done(W, S, "linie", G, "r78") end
	if #snow.I > 0 then local Z = W.S.groom local U = {} for i = 1, #snow.P, 3 do U[#U + 1] = (snow.P[i] * r.cos - snow.P[i + 2] * r.sin) / K / Z.W U[#U + 1] = (snow.P[i] * r.sin + snow.P[i + 2] * r.cos) / K / Z.H end snow.U = U local p = Mesh.build("skocznia", snow) Mesh.surface(p, Z.c, Z.n, Z.r, "Overlay") p.Parent = S.dir end
end

-------------------------------------------------------------------- ZNAKI, LATARNIE, DOMY
local function label(p: any, t: string, sub: string?, col: Color3, face: any) local g = Instance.new("SurfaceGui") g.Face = face g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud g.PixelsPerStud = 26 g.LightInfluence = 0.9 local function row(s: string, y: number, h: number, f: any) local l = Instance.new("TextLabel") l.BackgroundTransparency = 1 l.Size = UDim2.fromScale(0.94, h) l.Position = UDim2.fromScale(0.03, y) l.Text = s l.TextColor3 = col l.TextScaled = true l.FontFace = Font.new("rbxasset://fonts/families/RobotoCondensed.json", f) l.Parent = g end if sub and sub ~= "" then row(t, 0.06, 0.58, Enum.FontWeight.Bold) row(sub, 0.64, 0.28, Enum.FontWeight.Medium) else row(t, 0.1, 0.8, Enum.FontWeight.Bold) end g.Parent = p end
--- Drewniana tablica z napisem.
function Massif.sign(_W, S: any, x: number, y: number, z: number, yaw: number, w: number, h: number, t: string, sub: string?) local p = part(V3(w, h, 0.09) * K, CF(x * K, y * K, z * K) * CFrame.Angles(0, yaw, 0), hex("3a2415"), Enum.Material.Wood, S.dir) label(p, string.upper(t), sub, hex("f6ead6"), Enum.NormalId.Back) end
function Massif.board(W, S: any, x: number, z: number, yaw: number, t: string, sub: string?) local y = W.tiles:height(x, z) W:sign(S, x, y + 2.3, z, yaw, 4.2, 0.95, t, sub) put(W.M.T.posts, V3(x, y, z), CFrame.Angles(0, yaw, 0), ONE, S.dir) end
function Massif.lamp(W, S: any, x: number, z: number, yaw: number) local y = W.tiles:height(x, z) for _, o in jl(W:near(x, z)) do if hyp(o.x - x, o.z - z) < o.r + 0.6 then return end end local l = { x = x, y = y, z = z } S.lamps[#S.lamps + 1] = l put(W.M.T.lamp, V3(x, y, z), CFrame.Angles(0, yaw, 0), ONE, S.dir, S.lit) W:pin(S, x, z, 0.25, y + 9, "Latarnia!") end
--- Brama nad trasą. `solid`: z grubymi słupami, na które można wpaść.
function Massif.arch(W, S: any, x: number, z: number, yaw: number, w: number, t: string, sub: string, col: Color3, solid: boolean)
	local T = W.tiles local c, s = cos(yaw), sin(yaw) local ax, az, bx, bz = x - c * w, z + s * w, x + c * w, z - s * w local a, b = T:height(ax, az), T:height(bx, bz) local top = max(a, b, T:height(x, z)) + (if solid then 6.6 else 5.2) local rot = CFrame.Angles(0, yaw, 0) local function box(size: Vector3, px: number, py: number, pz: number, c3: Color3) part(size * K, CF(px * K, py * K, pz * K) * rot, c3, SP, S.dir) end
	for _, q in { { ax, a, az }, { bx, b, bz } } do local H = top + 1.3 - q[2] + 1.5 if solid then box(V3(0.9, H, 0.9), q[1], q[2] - 1.5 + H / 2, q[3], INK) box(V3(1.6, 1, 1.6), q[1], q[2] + 0.2, q[3], col) W:pin(S, q[1], q[3], 0.6, q[2] + 7, "Słup bramy!") else box(V3(0.22, H, 0.22), q[1], q[2] - 1.5 + H / 2, q[3], PALE) end end
	box(V3(w * 2 + (if solid then 1 else 0), if solid then 0.25 else 0.12, if solid then 0.9 else 0.2), x, top + 1.3, z, PALE) local p = part(V3(w * 2, if solid then 2.8 else 1.3, if solid then 0.7 else 0.1) * K, CF(x * K, top * K, z * K) * rot, col, SP, S.dir) for _, f in { Enum.NormalId.Front, Enum.NormalId.Back } do label(p, string.upper(t), sub, Color3.new(1, 1, 1), f) end
end
function Massif.pole(W, S: any, name: string, x: number, z: number, yaw: number, lean: number) put(W.M.T["pole_" .. name], V3(x, W.tiles:height(x, z), z), CFrame.Angles(0, yaw, lean), ONE, S.dir) end
function Massif.gems(W, S: any, L: { any }) if #L == 0 then return end for _, c in L do c.y = W.tiles:height(c.x, c.z) + (c.up or 1) c.got = false end S.cr = Stage.parts.crystals(L, S.dir, { crystals = L }, W.assets.models.crystal) end
local STOVE = { chalet_a = V3(1.6, 9.6, 1.2), chalet_b = V3(1.8, 10.1, 1.2), chalet_c = V3(1.4, 8.2, 1) }
function Massif.houses(W, L: { any }, S: any)
	for _, h in L do local y = W.tiles:height(h.x, h.z) - 0.12 local rot = CFrame.Angles(0, h.yaw, 0) put(W.M.T[h.model], V3(h.x, y, h.z), rot, ONE, S.dir, S.lit) W:pin(S, h.x, h.z, 5.4, y + 7, "Domek!") S.smoke[#S.smoke + 1] = V3(h.x, y, h.z) + rot * STOVE[h.model] if h.name then local p = V3(h.x, y, h.z) + rot * V3(0, 3.35, 6.05) W:sign(S, p.X, p.Y, p.Z, h.yaw, 4, 0.75, h.name) end Mesh.breathe() end
end

-------------------------------------------------------------------- TRASY, PARKI, SEKRETY
function Massif.piste(W, w: any, a: number, b: number, S: any)
	local R, col = W.relief, w.def.color local c = {} for s = max(26, a), b - 1, 26 do for _, e in { -1, 1 } do local q = w:at(s, e * (w:half(s) + 1.4)) local n = R:near(q.x, q.z) if n.way ~= w and n.t < 1 then continue end W:pole(S, col, q.x, q.z, q.yaw, e * -0.05) end Mesh.breathe() end
	local r = rng(a * 7 + #w.id * 131) for s = a + 90, b - 51, 180 do local u, v = r:range(-0.55, 0.55), r:range(-0.55, 0.55) for i = 0, 4 do local q = w:at(s + i * 7, lerp(u, v, i / 4) * w:half(s)) c[#c + 1] = { x = q.x, z = q.z } end end W:gems(S, c)
	if a == 0 then local tone = hex(Blanc.COLORS[col][1]) local s0 = 30 for _, q in Blanc.SPOTS do if q.kind == "piste" and q.id == w.id then s0 = (q.start or 6) + 24 end end local p = w:at(s0) W:arch(S, p.x, p.z, p.yaw, min(15, w:half(s0) * 0.95), w.name, "", tone, false) local q = w:at(s0 + 6, w:half(s0) + 3.5) W:board(S, q.x, q.z, q.yaw - 0.35, w.name, `{Blanc.COLORS[col][0]} · {math.round(w.len)} m`) end
end
function Massif.park(W, w: any, L: { any }, S: any)
	for _, r in L do W:jump(S, r) Mesh.breathe() end local D = w.def local p = w:at(27) W:arch(S, p.x, p.z, p.yaw, min(17, w.wid * 0.6), D.name, `{D.diff} · {math.round(w.len)} m`, INK, true) for d = 30, w.len - 1, 26 do for _, s in { -1, 1 } do local q = w:at(d, s * (w.wid + 1.2)) W:pole(S, "park", q.x, q.z, q.yaw, s * -0.05) end end
	if W.quality ~= "low" then local s = 1 for d = 90, w.len - 1, 120 do local q = w:at(d, s * (w.wid + 6)) W:lamp(S, q.x, q.z, q.yaw + s * pi / 2) s = -s end end
	local c = {} for _, r in L do if not r.box and not r.mound then for i = 0, 2 do local u = r.L + 5 + i * 4.5 c[#c + 1] = { x = r.x - r.sin * u, z = r.z - r.cos * u, up = r.H + 2.2 + ({ 0, 0.7, 0.6 })[i + 1] } end elseif r.box and not r.arc then for i = 0, 1 do local u = r.L * (0.45 + i * 0.35) c[#c + 1] = { x = r.x - r.sin * u, z = r.z - r.cos * u, up = r.H + 1.1 } end end end W:gems(S, c)
end
--- Formacja skalna: gotowa siatka w najbliższej wielkości, ustawiona według macierzy z gry.
local function stone(W: any, e: any, home: Instance) local L, m = W.M.F[e.form], e.m local q = L[1] for _, o in L do if abs(o.h - m[8]) < abs(q.h - m[8]) then q = o end end put(q.L, V3(m[1], m[2], m[3]), CFrame.Angles(m[4], m[5], m[6]), V3(m[7], m[8], m[9]) / q.h, home) end
function Massif.secret(W, w: any, a: number, b: number, S: any)
	local T, D, c = W.tiles, w.def, {} local function inn(s: number): boolean return s >= a and s < b end local function crag(name: string, p: any, h: number, k: number, yaw: number, sink: number) local q = Crags.place(name, p.x, T:height(p.x, p.z) - sink, p.z, h, k, yaw) stone(W, q.e, S.dir) for _, o in jl(q.obst) do W:obstacle(o) S.obst[#S.obst + 1] = o end end
	for _, s in jl(D.gates) do if inn(s) then local p = w:at(s) crag("arch", p, 9.5, D.half * 1.75, p.yaw, 0.5) end end for i, q in jl(D.rocks) do if inn(q[0]) then local p = w:at(q[0], q[1]) crag(if i % 2 == 0 then "slab" else "tower", p, 2.3 + (i - 1) % 3 * 0.5, 0.72, p.yaw + i - 1, 0.3) end end for _, r in W.rampL do if r.park == w.id and inn(r.d) then W:jump(S, r) end end
	local kicks = jl(w.kicks) for _, k in kicks do if inn(k.s) then for i = 0, 3 do local p = w:at(k.s + 4 + i * 4.5, k.o) c[#c + 1] = { x = p.x, z = p.z, up = k.H * 0.8 + 1.6 + ({ 0, 0.9, 0.9, 0.2 })[i + 1] } end end end
	local r = rng(a * 11 + #w.id * 97) for s = a + 70, b - 41, 130 do local clear = true for _, k in kicks do if abs(k.s - s) < 46 then clear = false end end if clear then for i = 0, 3 do local p = w:at(s + i * 6, r:range(-0.3, 0.3) * D.half) c[#c + 1] = { x = p.x, z = p.z } end end end W:gems(S, c)
	if a == 0 then local p, q = w:at(9, D.half + 2.6), w:at(6, D.half + 5) local y, v = T:height(p.x, p.z), T:height(q.x, q.z) put(W.M.T.cairn, V3(p.x, y, p.z), CFrame.Angles(0, p.yaw, 0), ONE, S.dir) put(W.M.T.fire, V3(q.x, v, q.z), CFrame.identity, ONE, S.dir, S.lit) W:pin(S, p.x, p.z, 0.8, y + 1.5, "Kopczyk!") W:pin(S, q.x, q.z, 0.7, v + 0.6, "Ognisko!") S.smoke[#S.smoke + 1] = V3(q.x, v + 0.5, q.z) end
	if b == w.len then local p, n = w:at(w.len - 14, D.half * 0.55), w:at(w.len - 8, -D.half - 2) local y = T:height(p.x, p.z) put(W.M.T.chest, V3(p.x, y, p.z), CFrame.Angles(0, p.yaw + pi, 0), ONE, S.dir) W:pin(S, p.x, p.z, 0.9, y + 1, "Skrzynia!") W:board(S, n.x, n.z, w:at(w.len - 10).yaw, D.name, `koniec trasy, {math.round(w.len)} m`) local l = w:at(w.len - 16, D.half + 2) W:lamp(S, l.x, l.z, l.yaw) end
end
--- Położenie skrzyni na końcu sekretnej trasy.
function Massif.openChest(W, w: any): any local p = w:at(w.len - 14, w.def.half * 0.55) return { x = p.x, y = W.tiles:height(p.x, p.z), z = p.z } end

-------------------------------------------------------------------- WYCIĄG
local LX = 2.35
--- Kolej krzesełkowa ustawiona pod dowolnym kątem (Lift z src/props.js): słupy co ok. 95 m, lina nad garbami, dwie stacje i jeżdżące krzesełka.
function Massif.chair(W, l: any, S: any)
	local T, M = W.tiles, W.M.T local c, s = cos(l.yaw), sin(l.yaw) local function G(x: number, z: number): (number, number) return l.x0 + c * x + s * z, l.z0 - s * x + c * z end local function yS(d: number): number return T:height(G(0, -d)) end local m = max(6, math.round(l.len / 95)) local n = m + 2 local D, H = {}, {} -- pierwszy i ostatni słup stoją tuż za stacją, dzięki temu lina przechodzi nad krawędzią szczytu bez podnoszenia słupów
	for i = 0, n do D[i] = if i == 0 then 0 elseif i == n then l.len else lerp(18, l.len - 18, (i - 1) / m) H[i] = yS(D[i]) + (if i == 0 or i == n then 3.7 else 10.5) end
	local low = {} for i = 0, n - 1 do for k = 1, 11 do low[i * 12 + k] = yS(lerp(D[i], D[i + 1], k / 12)) end Mesh.breathe() end for _ = 1, 6 do for i = 0, n - 1 do for k = 1, 11 do local t = k / 12 local near = min(if i == 0 then t else 1, if i == n - 1 then 1 - t else 1) local miss = low[i * 12 + k] + 3.1 + lerp(1.2, 3.8, clamp(near * 2, 0, 1)) - (lerp(H[i], H[i + 1], t) - sin(t * pi) * 2.2) if miss > 0 then if i > 0 then H[i] += miss * (if i == n - 1 then min(3, 1 / (1 - t)) else 1) end if i < n - 1 then H[i + 1] += miss * (if i == 0 then min(3, 1 / t) else 1) end end end end end
	local rot = CFrame.Angles(0, l.yaw, 0) for i = 1, n - 1 do local x, z = G(0, -D[i]) local y = yS(D[i]) put(M.pylon_head, V3(x, H[i], z), rot, ONE, S.dir) put(M.pylon_tube, V3(x, y - 2.5, z), rot, V3(1, H[i] - y + 2, 1), S.dir) W:pin(S, x, z, 0.55, H[i], "Wyciąg!") end
	for _, e in { 1, -1 } do local i = if e == 1 then n else 0 local x, z = G(0, -D[i]) put(M.station, V3(x, H[i] - 4.6, z), rot * CFrame.Angles(0, if e == 1 then 0 else pi, 0), ONE, S.dir, S.lit) for _, q in { { 0, -3.6 * e }, { 6.4 * e, 0 } } do local a, b = G(q[1], -D[i] + q[2]) W:pin(S, a, b, 2.1, H[i] + 3, "Wyciąg!") end end
	-- pętla liny: w górę po prawej, półkole wokół koła, w dół po lewej
	local line = {} for i = 0, n - 1 do for k = 0, 13 do local t = k / 14 line[#line + 1] = { lerp(H[i], H[i + 1], t) - sin(t * pi) * 2.2, -lerp(D[i], D[i + 1], t) } end end line[#line + 1] = { H[n], -D[n] } local loop = {} local function add(x: number, y: number, z: number) local a, b = G(x, z) loop[#loop + 1] = { a, y, b } end
	for i = #line, 1, -1 do add(LX, line[i][1], line[i][2]) end for k = 1, 9 do local a = k / 10 * pi add(cos(a) * LX, H[0], -D[0] + 2 + sin(a) * LX) end for _, p in line do add(-LX, p[1], p[2]) end for k = 1, 9 do local a = pi + k / 10 * pi add(cos(a) * LX, H[n], -D[n] - 2 + sin(a) * LX) end
	local total, up = 0, 0 for i, a in loop do local b = loop[i % #loop + 1] total += sqrt((a[1] - b[1]) ^ 2 + (a[2] - b[2]) ^ 2 + (a[3] - b[3]) ^ 2) if i == #line - 1 then up = total end end local count = math.round(total / 26) local seats, r, COL = {}, rng(7), { 0x1769d2, 0xf4b400, 0x2f8f5b, 0xe4002b, 0x7a4fd0, 0xe9edf2, 0xff7a1a, 0x22262f } for i = 0, count - 1 do for _, e in { -0.62, 0, 0.62 } do if r() < 0.36 then seats[#seats + 1] = { i, e, COL[floor(r() * 8) + 1] } end end end
	local bx, bz = G(LX, -D[n] + 7) local ex, ez = G(0, -D[0] - 8) local wheels = {} for _, e in { { n, -2 }, { 0, 2 } } do local x, z = G(0, -D[e[1]] + e[2]) wheels[#wheels + 1] = { x, H[e[1]] + 0.12, z } end Bake.cable(loop, S.dir, 42)
	local L = Stage.parts.lift({ loop = loop, count = count, v = 4.6, up = up, lx = 1e9, dTop = 0, dBot = l.len, board = { x = bx, z = bz - 2 }, exit = { x = ex, z = ez }, seats = seats, wheels = wheels }, W.assets.models, S.dir) L.l = l L.name = l.name S.lift = L W.lifts[#W.lifts + 1] = L
	local a, b = G(7, -l.len - 6) W:lamp(S, a, b, l.yaw) a, b = G(-7, 5) W:lamp(S, a, b, l.yaw) a, b = G(LX + 4, -D[n] + 8) W:board(S, a, b, l.yaw + pi, l.name, "wyciąg krzesełkowy")
end
function Massif.pick(W, p: any) if W.lift.held then return end local b, m = W.idle, 1e9 for _, L in W.lifts do local d = hyp(L.boardAt.x - p.x, L.boardAt.z - p.z) if d < m then m = d b = L end end W.lift = b end

-------------------------------------------------------------------- DOCZYTYWANIE OBIEKTÓW
local function away(s: any, p: any): number if s.x2 then local dx, dz = s.x2 - s.x, s.z2 - s.z local t = clamp(((p.x - s.x) * dx + (p.z - s.z) * dz) / (dx * dx + dz * dz), 0, 1) return hyp(p.x - s.x - dx * t, p.z - s.z - dz * t) - s.R end return hyp(s.x - p.x, s.z - p.z) - s.R end
local function raze(W: any, s: any)
	if s.cut then return end s.dir:Destroy() W:unpin(s.obst) if s.lift then local i = table.find(W.lifts, s.lift) if i then table.remove(W.lifts, i) end if W.lift == s.lift then W.lift = W.idle end end s.dir = nil s.cr = nil s.lift = nil s.on = false
end
local function raise(W: any, s: any)
	s.on = true s.cut = true s.dir = Instance.new("Folder") s.obst = {} s.lamps = {} s.smoke = {} s.lit = {} local ok, e = xpcall(s.make, debug.traceback, s) s.cut = false if not ok then warn("obiekt na mapie: " .. tostring(e)) end if W.dead then s.dir:Destroy() return end if W.dark then for _, p in s.lit do p:SetAttribute("mat", p.Material.Name) p.Material = Enum.Material.Neon end end s.dir.Parent = W.dirs.site W:pick(W.at or s)
end
--- Lista obiektów do zbudowania wokół punktu, od najbliższego; dalekie znikają.
function Massif.due(W, p: any): { any } local Q = reach(W) local L = {} for _, s in W.sites do local d = away(s, p) local r = if s.big then Q[6] else Q[5] s.far = d if not s.on then if d < r then L[#L + 1] = s end elseif d > r * 1.4 and not (s.lift and s.lift.held) then raze(W, s) end end table.sort(L, function(a, b) return a.far < b.far end) return L end

-------------------------------------------------------------------- LAS I SKAŁY
local function seed(R: any, ci: number, cj: number, k: number): any return rng(JS.bxor(JS.bxor((ci + R.ox / CH) * 374761393, (cj - R.oz / CH) * 668265263), k)) end
local function spotLine(x: number, z: number, r: number, far: number?): boolean for _, a in Blanc.SPOTS do if Wild.onLine(a, x, z, r, far) then return true end end return false end
--- Drzewa i skały w polu 64 × 64 m: zawsze takie same dla danego miejsca.
local function grow(W: any, ci: number, cj: number, wait: boolean): any
	local R = W.relief local N, ox, oz = R.N, R.ox, R.oz local r = seed(R, ci, cj, 977) local x0, d0 = ci * CH, cj * CH local trees, obst, rocks, crags = {}, {}, {}, {} local mid = altitude(R:base(x0 + CH / 2, -d0 - CH / 2)) local o = { full = true } :: any
	local function busy(x: number, z: number, m: number): boolean for _, q in W.hash[hk(x, z)] or {} do if hyp(q.x - x, q.z - z) < q.L + m then return true end end return false end
	local function plant(x: number, z: number, h: number, kind: number, u: number, e: number, fat: number) local H = o.h trees[#trees + 1] = { x, H, z, h, (0.85 + e * 0.27) * fat, kind + 1, u * 50, 0.80 + 0.30 * e, (u * 977) % 1 * 2 - 1 } obst[#obst + 1] = if kind == 5 then { x = x, z = z, r = 0.5 + h * fat * 0.16, top = H + h * 0.55, tree = true, msg = "Kosodrzewina!" } else { x = x, z = z, r = 0.22 + h * 0.018 * (if kind == 4 then 1.6 else 1), top = H + h * 0.9, tree = true, msg = "Drzewo!" } end
	-- las: w dolinie świerki, wyżej modrzewie i limby w osobnych kępach, na górnej granicy drzewa niższe i rzadsze
	if mid < 2520 then for i = 0, 8 do for j = 0, 8 do local x = x0 + (i + r:range(0.12, 0.88)) * CELLT local z = -d0 - (j + r:range(0.12, 0.88)) * CELLT local u, a, b, e = r(), r(), r(), r() R:at(x, z, o) if o.f <= 0.04 or u > o.f * 1.5 * smooth(-0.12, 0.42, N:get((x + ox) / 31 + 15, (z + oz) / 31 + 4) + (o.f - 0.42) * 0.75) then continue end
			local edge, up = smooth(0.1, 0.7, o.f), smooth(1750, 2150, o.alt) local st, pn = N:get((x + ox) / 170 + 33, (z + oz) / 170) + 0.5 + up * 0.22, N:get((x + ox) / 140 + 71, (z + oz) / 140 + 5) + 0.5 + up * 0.25
			local kind = if b < 0.03 then 6 elseif b < 0.16 then 7 elseif st > 0.78 and b < 0.82 then 3 elseif pn > 0.86 and b < 0.8 then 4 elseif b < 0.48 then 0 elseif b < 0.68 then 1 else 2 plant(x, z, (5.5 + 7.5 * a * a + (if kind == 2 then 1.5 else 0)) * (if kind == 7 then 0.34 elseif kind == 6 then 0.75 elseif kind == 4 then 0.82 else 1) * lerp(0.62, 1.15, edge) * (1 - 0.36 * smooth(1950, 2300, o.alt)), kind, u, e, 1) end if wait then Mesh.breathe() end end end
	-- ponad lasem: samotne limby, modrzewie i suche pnie, a przy nich kosodrzewina
	local q = seed(R, ci, cj, 2213) if mid > 1950 and mid < 2760 and q() < 0.62 * (1 - smooth(2420, 2760, mid)) then local X = x0 + q() * CH local Z = -d0 - q() * CH local n = q:int(1, 6) local lone = q() < 0.5
		for i = 0, n - 1 do local a = q() * 6.28 local l = if i > 0 then 3 + q() * 13 else 0 local x, z = X + cos(a) * l, Z + sin(a) * l local u, e = q(), q() R:at(x, z, o) local ch = R.q.ch if o.f > 0.04 or o.t < 9 or (not o.open or o.open == 0) or o.pk > 0.01 or o.g > 1.1 or R.q.lift < 130 or (ch and ch ~= 0 and R.q.ce < 5) or busy(x, z, 26) or spotLine(x, z, 2) then continue end
			local hi = 1 - 0.45 * smooth(2150, 2700, o.alt) if i > 0 and u < 0.62 then local h = q:range(0.9, 2.1) * hi plant(x, z, h, 5, u, e, q:range(2.0, 3.1)) else local h = q:range(4.2, 8.5) * hi plant(x, z, h, if u > 0.93 then 6 elseif lone then 4 elseif q() < 0.5 then 3 else 2, u, e, if lone then 1.1 else 0.95) end end end
	for _, e in jl(Wild.rockSpots(R, ci, cj)) do if busy(e.x, e.z, 30) or spotLine(e.x, e.z, e.s) then continue end rocks[#rocks + 1] = { V3(e.x, e.h - e.sy * 0.16, e.z), CFrame.Angles(e.t1, e.ry, -e.t1), V3(e.s * 1.1, e.sy, e.s) } obst[#obst + 1] = { x = e.x, z = e.z, r = e.s * 0.95, top = e.h + e.sy * 0.92, msg = "Skała!" } end if wait then Mesh.breathe() end
	for _, c in jl(Wild.cragSpots(R, ci, cj, busy)) do local e, O = c.e, jl(c.obst) local ok = not spotLine(e.x, e.z, e.R + 4, 190) for _, a in O do for _, t in obst do if t.tree and hyp(t.x - a.x, t.z - a.z) < a.r + 1 then ok = false end end end if ok then crags[#crags + 1] = e for _, a in O do obst[#obst + 1] = a end end end
	return { ci = ci, cj = cj, x = x0 + CH / 2, z = -d0 - CH / 2, trees = trees, rocks = rocks, crags = crags, obst = obst, reg = false, mode = 0 }
end
Massif.grow = grow
local function ck(ci: number, cj: number): number return ci * 8192 + cj end
function Massif.cell(W, ci: number, cj: number): any local k = ck(ci, cj) local c = W.ch[k] if not c or c.raw then c = grow(W, ci, cj, false) W.ch[k] = c end return c end
function Massif.root(W, c: any) if not c.reg then c.reg = true for _, o in c.obst do W:obstacle(o) end end end
local srgb = Bake.srgb
local function shade(t: any): Color3 return Color3.new(min(1, srgb(t[8] * (1 + t[9] * 0.1))), min(1, srgb(t[8])), min(1, srgb(t[8] * (1.01 - t[9] * 0.12)))) end
--- Obrazki wszystkich drzew pola w jednej siatce.
local function sheet(W: any, c: any)
	if #c.trees == 0 then return end local P, N, C, U, I, n = {}, {}, {}, {}, {}, #W.kinds for _, t in c.trees do local w, h, col = t[4] * t[5] / 3, t[4], shade(t) for q = 0, 1 do local a = t[7] + 0.3 + q * pi / 2 local x, z = cos(a) * w, -sin(a) * w local v = #P // 3 for j, e in { { -1, 0, 0, 1 }, { 1, 0, 1, 1 }, { -1, 1, 0, 0 }, { 1, 1, 1, 0 } } do P[#P + 1] = (t[1] + x * e[1]) * K P[#P + 1] = (t[2] - 0.25 + h * e[2]) * K P[#P + 1] = (t[3] + z * e[1]) * K local m = V3(x / w * e[1] * 0.6, if j < 3 then 0.75 else 1, z / w * e[1] * 0.6).Unit N[#N + 1] = m.X N[#N + 1] = m.Y N[#N + 1] = m.Z C[#C + 1] = col.R C[#C + 1] = col.G C[#C + 1] = col.B U[#U + 1] = (t[6] - 1 + e[3] * 0.98 + 0.01) / n U[#U + 1] = e[4] end for _, k in { 1, 2, 3, 2, 4, 3 } do I[#I + 1] = v + k end end end
	local p = Mesh.build("las", { P = P, N = N, C = C, U = U, I = I, two = true }) local sa = W.assets.trees.far1:FindFirstChildOfClass("SurfaceAppearance") if sa then sa:Clone().Parent = p else p.TextureContent = W.assets.trees.far1.TextureContent end p.CastShadow = false c.far = p
end
--- Bryły drzew pola: kopie ośmiu gatunków.
local function wood(W: any, c: any)
	local f = Instance.new("Folder") for i, t in c.trees do local G = W.kinds[t[6]] local s, col = V3(t[4] * t[5], t[4], t[4] * t[5]) * K, shade(t) local p = G.near:Clone() p.Size = G.s * s p.CFrame = CFrame.Angles(0, t[7], 0) * CF(G.c * s) + V3(t[1], t[2] - 0.25, t[3]) * K p.Color = col local sa = p:FindFirstChildOfClass("SurfaceAppearance") if sa then sa.Color = col end p.Parent = f if i % 8 == 0 then Mesh.breathe() end end c.near = f
end
local function rayed(W: any, c: any, on: boolean) if on then c.rays = {} for i, t in c.trees do if i % 3 ~= 1 then continue end W.rayId += 1 local a = t[7] local q = { t[1] + cos(a) * 2.6, t[2] - 0.3, t[3] + sin(a) * 2.6, t[4] * (1.5 + (t[9] + 1) * 0.45), 2.2 + (t[8] - 0.8) * 11, t[7] % 9, id = W.rayId } :: any local k = `{q[1] // 30}_{q[3] // 30}` local L = W.rays[k] if not L then L = {} W.rays[k] = L end L[#L + 1] = q c.rays[#c.rays + 1] = { k, q } end else for _, e in c.rays or {} do local L = W.rays[e[1]] local i = L and table.find(L, e[2]) if i then table.remove(L, i) if #L == 0 then W.rays[e[1]] = nil end end end c.rays = nil end end
local function stones(W: any, c: any, big: boolean) local f = Instance.new("Folder") if big then for _, e in c.crags do stone(W, e, f) end c.crag = f else local T = W.M.T for i, e in c.rocks do put(T["rock" .. (c.ci * 7 + c.cj * 3 + i) % 3], e[1], e[2], e[3], f) end c.rock = f end Mesh.breathe() end
--- Czego brakuje polu przy odległości `d`; `w` mówi, co zbudować.
local function lack(W: any, c: any, d: number): string? local Q = reach(W) if #c.crags > 0 and not c.crag and d < Q[4] then return "crag" elseif #c.rocks > 0 and not c.rock and d < Q[3] then return "rock" elseif #c.trees > 0 then if not c.near and d < Q[1] then return "near" elseif not c.far and d < Q[2] then return "far" end end return nil end
local function fill(W: any, c: any, w: string) if w == "crag" then stones(W, c, true) elseif w == "rock" then stones(W, c, false) elseif w == "near" then wood(W, c) rayed(W, c, true) else sheet(W, c) end end
local function span(c: any, x: number, z: number): number local dx, dz = max(abs(c.x - x) - CH / 2, 0), max(abs(c.z - z) - CH / 2, 0) return sqrt(dx * dx + dz * dz) end
--- Pokazuje i chowa to, co już jest zbudowane, a dalekie pola usuwa.
local function sift(W: any, x: number, z: number)
	local Q, D = reach(W), W.dirs local function at(p: any, on: boolean, home: Instance) if p then local h = if on then home else nil if p.Parent ~= h then p.Parent = h end end end
	for k, c in W.ch do if c.raw then continue end local d = span(c, x, z) if c.busy then continue end if d > max(Q[2], Q[4]) + 160 then for _, n in { "near", "far", "rock", "crag" } do if c[n] then c[n]:Destroy() end end rayed(W, c, false) if c.reg then W:unpin(c.obst) end W.ch[k] = nil continue end
		local close = c.near ~= nil and d < Q[1] + 14 at(c.near, close, D.near) at(c.far, not close and d < Q[2] + 40, D.far) at(c.rock, d < Q[3] + 20, D.solid) at(c.crag, d < Q[4] + 40, D.solid) if c.near and d > Q[1] + 90 then c.near:Destroy() c.near = nil rayed(W, c, false) end if c.rock and d > Q[3] + 200 then c.rock:Destroy() c.rock = nil end end
end
--- Pola do posadzenia wokół punktu, od najbliższego.
local function fields(W: any, x: number, z: number, R: number): { any }
	local L = {} for ci = floor((x - R) / CH), floor((x + R) / CH) do for cj = floor((-z - R) / CH), floor((-z + R) / CH) do local c = W.ch[ck(ci, cj)] local dx, dz = max(abs((ci + 0.5) * CH - x) - CH / 2, 0), max(abs(-(cj + 0.5) * CH - z) - CH / 2, 0) local d = sqrt(dx * dx + dz * dz) if d > R or (c and c.busy) then continue end local w = if not c then "new" else lack(W, c, d) if w then L[#L + 1] = { d + (if w == "far" then 60 elseif w == "near" then -40 else 0), ci, cj, c, w } end end end table.sort(L, function(a, b) return a[1] < b[1] end) return L
end
local function work(W: any, q: any)
	W.busy += 1 local k = ck(q[2], q[3]) local c = q[4] local ok, e = xpcall(function() if not c then W.ch[k] = { raw = true, busy = true } c = grow(W, q[2], q[3], true) local was = W.ch[k] if was and not was.raw then c = was else W.ch[k] = c end else c.busy = true fill(W, c, q[5]) end end, debug.traceback) W.busy -= 1 if c then c.busy = nil end if W.ch[k] and W.ch[k].raw then W.ch[k] = nil end if not ok then warn("las: " .. tostring(e)) end if W.dead and c then for _, n in { "near", "far", "rock", "crag" } do if c[n] then c[n]:Destroy() end end end
end

-------------------------------------------------------------------- PRZENOSINY I KAŻDA KLATKA
--- Przygotowuje okolicę punktu, zanim pojawi się tam narciarz. `say(0–1, napis)`.
function Massif.moveTo(W, s: any, say: any)
	local f = say or function() end W.home = { x = s.x, z = s.z, yaw = s.yaw } W.at = { x = s.x, y = W.relief:height(s.x, s.z), z = s.z } W.moving = true local slice = Mesh.slice Mesh.slice = 0.045 local x, z = s.x, s.z local Q = reach(W)
	W.tiles:prime(x, W.at.y, z, 1e9, function(k) f(k * 0.6, "Rzeźbienie gór") end, 25) local R = min(Q[2], 420)
	local t0 = os.clock() for round = 1, 3 do local L = fields(W, x, z, R) for i, q in L do while W.busy >= 6 do task.wait() end task.spawn(work, W, q) if i % 10 == 0 then f(0.6 + 0.1 * (round - 1) + 0.1 * i / #L, "Sadzenie lasu") end end while W.busy > 0 do task.wait() end if os.clock() - t0 > 30 then break end end
	for i, q in W:due(W.at) do if q.far > 500 and not q.big then break end f(0.9 + 0.1 * min(1, i / 12), "Wyciągi i trasy") raise(W, q) end sift(W, x, z) W:pick(W.at) W.fresh = true Mesh.slice = slice W.moving = false f(1, "Gotowe")
end
function Massif.trees(_W) end
function Massif.update(W, dt: number, pos: any, spray: any, eye: any)
	if W.moving then return end W.t += dt Mesh.slice = 0.003 W.tiles.range = Ground.RANGE[W.quality] or W.tiles.range eye = eye or pos W.at = { x = pos.x, y = pos.y, z = pos.z } W.tiles:update(pos.x, pos.y, pos.z) local ci, cj = floor(pos.x / CH), floor(-pos.z / CH) for i = -1, 1 do for j = -1, 1 do W:root(W:cell(ci + i, cj + j)) end end
	W.nextW -= dt if W.nextW <= 0 then W.nextW = 0.2 sift(W, pos.x, pos.z) local Q = reach(W) W.queue = fields(W, pos.x, pos.z, max(Q[2], Q[4])) end while W.busy < 2 and W.queue and #W.queue > 0 do local q = table.remove(W.queue, 1) :: any if q[4] and q[4].busy then continue end task.spawn(work, W, q) end
	W.nextS -= dt if W.nextS <= 0 then W.nextS = 0.5 W:pick(pos) if not W.rising then local s = W:due(pos)[1] if s then W.rising = true task.spawn(function() raise(W, s) W.rising = false W.nextS = 0.05 end) end end end
	if not W.lift.held then W.lift:update(dt, pos) end for _, s in W.sites do if s.cr and s.far < 200 then for i, c in s.cr.list do if not c.got and abs(c.z - pos.z) < 130 and abs(c.x - pos.x) < 130 then local a = W.t * 2.2 + c.z * 0.3 s.cr.parts[i].CFrame = CF(c.x * K, (c.y + sin(a) * 0.14) * K, c.z * K) * CFrame.Angles(0, a, 0) end end end if spray and s.smoke and s.far < 260 and not s.cut then for _, c in s.smoke do if hyp(c.X - pos.x, c.Z - pos.z) < 260 and math.random() < dt * 9 then spray:emit(c.X, c.Y, c.Z, 0.5 + (W.wind or 0) * 2, 3.8 + math.random() * 1.6, 0.3, 1.3, 3.4, 0.24) end end end end
end
--- Po zmroku zapalają się okna i najbliższe latarnie.
function Massif.night(W, n: number, pos: any)
	local on = n > 0.35 if on ~= W.dark then W.dark = on for _, s in W.sites do for _, p in s.lit or {} do if on then p:SetAttribute("mat", p.Material.Name) p.Material = Enum.Material.Neon elseif p:GetAttribute("mat") then p.Material = (Enum.Material :: any)[p:GetAttribute("mat")] end end end end
	if n < 0.02 then if W.lamped then W.lamped = false for _, b in W.bulbs do b[2].Enabled = false end end return end W.lamped = true local L = {} for _, s in W.sites do if s.on and s.far < 120 then for _, l in s.lamps or {} do L[#L + 1] = { hyp(l.x - pos.x, l.z - pos.z), l } end end end table.sort(L, function(a, b) return a[1] < b[1] end) for k, b in W.bulbs do local l = L[k] b[2].Enabled = l ~= nil if l then b[2].Brightness = n * 1.5 b[1].CFrame = CF(l[2].x * K, (l[2].y + 8.6) * K, l[2].z * K) end end
end
function Massif.dispose(W) W.dead = true Mesh.slice = nil W.tiles:dispose() for _, c in W.ch do for _, n in { "near", "far", "rock", "crag" } do if c[n] then c[n]:Destroy() end end end for _, s in W.sites do if s.dir then s.dir:Destroy() end end W.group:Destroy() W.group = nil end

-------------------------------------------------------------------- PYTANIA FIZYKI
local function rampHit(W: any, x: number, z: number, out: any): number
	for _, r in W.hash[hk(x, z)] or {} do local dx, dz, s, c = x - r.x, z - r.z, r.sin, r.cos local u, v = -s * dx - c * dz, c * dx - s * dz if u < 0 or u > r.L or abs(v) > r.W / 2 + 0.7 then continue end local h = rampProfile(r, u, v) if h > 0 then if out then out.ramp = r out.u = u out.v = v end return h end end return 0
end
function Massif.rampAt(W, x, z, out) return rampHit(W, x, z, out) end
function Massif.height(W, x, z) return W.tiles:height(x, z) + rampHit(W, x, z, nil) end
function Massif.ground(W, x, z, out)
	-- daleko od gracza (inni narciarze) wystarczy sama rzeźba, bez budowania gęstego kafla
	if W.at and not W.tiles:has(x, z) and hyp(W.at.x - x, W.at.z - z) > 45 then local R, e = W.relief, 2 local gx, gz = (R:height(x + e, z) - R:height(x - e, z)) / (2 * e), (R:height(x, z + e) - R:height(x, z - e)) / (2 * e) local l = 1 / sqrt(gx * gx + 1 + gz * gz) out.h = R:height(x, z) out.nx = -gx * l out.ny = l out.nz = -gz * l out.pw = 0 out.ic = 0 out.ru = 0 out.d = -z out.o = 1e6 out.w = 0 out.ox = 1 out.oz = 0 out.ramp = nil out.add = 0 return out end
	W.tiles:sample(x, z, out) out.ramp = nil local add = rampHit(W, x, z, out) out.add = add
	if add > 0 then
		local r, e, u, v = out.ramp, 0.12, out.u, out.v out.pw = 0 out.ic = 0 out.ru = 0 out.h += add + (if r.box then 0 else min(add, 0.015)) local u0, u1 = max(0, u - e), min(r.L, u + e) local g, s, k = (rampProfile(r, u1, v) - rampProfile(r, u0, v)) / (u1 - u0), r.sin, r.cos
		local m = if r.steep then 3 else 0.25 local q = if r.box then 0 else clamp((rampProfile(r, u, v + 0.06) - rampProfile(r, u, v - 0.06)) / 0.12, -m, m) local gx, gz = -out.nx / out.ny - s * g + k * q, -out.nz / out.ny - k * g - s * q local l = 1 / sqrt(gx * gx + 1 + gz * gz) out.nx = -gx * l out.ny = l out.nz = -gz * l
	end
	return out
end
--- Spadek w kierunku jazdy, wygładzony: według niego ustawia się kamera.
function Massif.pitch(W, x, z, yaw) local s, c, T = sin(yaw), cos(yaw), W.tiles local a, b, e = T:height(x, z), T:height(x - s * 26, z - c * 26), T:height(x - s * 12, z - c * 12) return clamp((a - b) / 26 * 0.6 + (a - e) / 12 * 0.4, -0.35, 1.15) end
--- Najbliższe miejsce, w którym da się stanąć: z dala od przeszkód i nie na urwisku.
function Massif.free(W, x, z): any local b, m, g = { x, z }, 1e9, {} :: any for k = 0, 119 do local r, a = sqrt(k) * 1.7, k * 2.4 local X, Z = x + cos(a) * r, z + sin(a) * r W.tiles:sample(X, Z, g) local hit = rampHit(W, X, Z, nil) > 0 for _, o in jl(W:near(X, Z)) do if hyp(o.x - X, o.z - Z) < o.r + 1.4 then hit = true end end local s = (if hit then 5 else 0) + max(0, 0.8 - g.ny) * 6 + r * 0.03 if s < m then m = s b = { X, Z } end if not hit and g.ny > 0.8 then break end end return list(b) end
return Massif
