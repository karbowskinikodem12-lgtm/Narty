--!native
--!optimize 2
-- Mapa gór: miniatura masywu Mont Blanc zbudowana z tej samej rzeźby co świat, oglądana własną kamerą, z miejscami zrzutu na stokach.
local RS, UIS = game:GetService("ReplicatedStorage"), game:GetService("UserInputService") local P = RS:WaitForChild("Peakline") local View = P.view
local Ground, Massif, Blanc = require(View.Ground) :: any, require(View.Massif) :: any, require(P.phys.blanc) :: any local Kit = require(script.Parent.Kit) :: any
local Atlas = { on = false, pins = {} :: { any }, sel = nil :: any, dir = nil :: any, k = 0.06, at = Vector3.new(0, 30000, 0), v = nil :: any, want = nil :: any, off = 0 } local V3 = Vector3.new local rad, sin, cos, clamp = math.rad, math.sin, math.cos, math.clamp
local X0, D0, SIDE, N, E = Ground.X0, Ground.Y0, 5120, 80, 64 local R: any = nil
local function up(x: number, z: number): number return R:base(x, z) end
local function put(x: number, y: number, z: number): Vector3 return V3(x, y, z) * Atlas.k + Atlas.at end
--- Buduje miniaturę. Trwa około sekundy i dzieje się tylko raz na grę.
function Atlas.build(say: (number) -> ())
	if Atlas.dir then return end local B = Massif.ready() R = B.R local F = Instance.new("Folder") F.Name = "mapa" for j = 0, 5 do for i = 0, 5 do Ground.sheet(R, "mini", B.im, X0 + i * SIDE, D0 + j * SIDE, N, E, Atlas.k, Atlas.at, 0, true).Parent = F end say((j + 1) / 6) task.wait() end
	local dots = {} for i = 1, 60 do local p = Instance.new("Part") p.Shape = Enum.PartType.Ball p.Size = V3(4, 4, 4) p.Material = Enum.Material.Neon p.Anchored = true p.CanCollide = false p.CanQuery = false p.CanTouch = false p.CastShadow = false p.Transparency = 1 p.Parent = F dots[i] = p end Atlas.dots = dots Atlas.dir = F
	-- morze chmur wokół brzegów miniatury i kilka obłoków nad dolinami
	local rnd = Random.new(5) local function puff(x: number, z: number, y: number, w: number, a: number) local p = Instance.new("Part") p.Size = V3(1, 1, 1) p.Transparency = 1 p.Anchored = true p.CanCollide = false p.CanQuery = false p.CanTouch = false p.Position = put(x, y, z) p.Parent = F local b = Instance.new("BillboardGui") b.Size = UDim2.fromScale(w, w * 0.5) b.LightInfluence = 0.35 b.MaxDistance = 1e5 b.AlwaysOnTop = false b.Adornee = p b.Parent = p local i = Instance.new("ImageLabel") i.BackgroundTransparency = 1 i.Size = UDim2.fromScale(1, 1) i.Image = "rbxasset://textures/particles/smoke_main.dds" i.ImageColor3 = Color3.fromRGB(244, 248, 255) i.ImageTransparency = a i.Parent = b end
	for i = 0, 55 do local e, t = i // 14, (i % 14 + rnd:NextNumber() * 0.6) / 14 * 30720 local j = rnd:NextNumber() * 1400 - 500 local x = if e == 0 then t elseif e == 1 then 30720 + j elseif e == 2 then t else -j local d = if e == 0 then -j elseif e == 1 then t elseif e == 2 then 30720 + j else t puff(X0 + x, -(D0 + d), -700 + rnd:NextNumber() * 900, 330 + rnd:NextNumber() * 260, 0.12 + rnd:NextNumber() * 0.25) end
	Atlas.v = { x = 2200, z = -1500, d = 21000, a = 0.5, p = 0.5 } Atlas.want = table.clone(Atlas.v)
end
--- Zaznacza miejsce: kamera podlatuje do niego od strony doliny, a trasa dostaje kropkowaną linię.
function Atlas.pick(s: any)
	Atlas.sel = s local q = Atlas.want q.x = s.x q.z = s.z q.d = if s.kind == "village" then 6500 elseif s.len and s.len > 3000 then 9000 else 6000 local a = s.yaw or q.a q.a = Atlas.v.a + (a - Atlas.v.a + math.pi) % (2 * math.pi) - math.pi q.p = 0.42
	local way = nil for i = 0, R.ways.length - 1 do local w = R.ways[i] if w.kind == s.kind and w.id == s.id then way = w end end local col = Color3.fromHex(Blanc.COLORS[s.color or ""] and Blanc.COLORS[s.color][1] or Atlas.tint(s.kind)) if s.color == "black" then col = Color3.fromRGB(40, 44, 54) end
	for i, p in Atlas.dots do p.Transparency = if way then 0 else 1 if way then local e = way:at((i - 0.5) / 60 * way.len) p.Position = put(e.x, way:y((i - 0.5) / 60 * way.len) + 25, e.z) p.Color = col end end
end
local TINT = { piste = "4f9bff", park = "f4b400", zone = "8fd8ff", chute = "ff7a5c", secret = "c79bff", peak = "ffffff", lift = "b9c6d3", village = "7fe3b4", me = "ff3d6e" }
function Atlas.tint(kind: string): string return (TINT :: any)[kind] or "ffffff" end
function Atlas.open(g: any)
	if Atlas.on then return end Atlas.on = true Atlas.dir.Parent = workspace local e = g.env Atlas.was = { e.hour, e.weatherId, e.open, g.ui.hg.Enabled } g.ui.hg.Enabled = false e.open = true e.map = true if g.state == "menu" then e:set(8.5, "clear") end e.next = 0 e:update(0.016)
	local C = workspace.CurrentCamera if C then C.CameraType = Enum.CameraType.Scriptable end if g.run and g.world.open then local p, q = g.player.pos, Atlas.want q.x = p.x q.z = p.z q.d = 9000 end
	local drag, L = nil :: any, {} Atlas.links = L local function free(i: any, done: boolean): boolean return not done and i.Position.X > Atlas.off end
	L[1] = UIS.InputBegan:Connect(function(i, done) local t = i.UserInputType if (t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.MouseButton2 or t == Enum.UserInputType.Touch) and i.Position.X > Atlas.off then drag = { i.Position, t == Enum.UserInputType.MouseButton2 } end end)
	L[2] = UIS.InputEnded:Connect(function(i) local t = i.UserInputType if t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.MouseButton2 or t == Enum.UserInputType.Touch then drag = nil end end)
	L[3] = UIS.InputChanged:Connect(function(i, done) local t, q = i.UserInputType, Atlas.want if t == Enum.UserInputType.MouseWheel and free(i, false) then q.d = clamp(q.d * 0.86 ^ i.Position.Z, 1500, 34000) return end if not drag or (t ~= Enum.UserInputType.MouseMovement and t ~= Enum.UserInputType.Touch) or Atlas.pinch then return end local m = i.Position - drag[1] drag[1] = i.Position if drag[2] then q.a -= m.X * 0.005 q.p = clamp(q.p + m.Y * 0.004, 0.12, 1.35) else Atlas.pan(-m.X, -m.Y) end end)
	L[4] = UIS.TouchPinch:Connect(function(_, scale, _, st) if st == Enum.UserInputState.Begin then Atlas.pinch = Atlas.want.d elseif st == Enum.UserInputState.Change and Atlas.pinch then Atlas.want.d = clamp(Atlas.pinch / scale, 1500, 34000) else Atlas.pinch = nil end end)
	L[5] = UIS.TouchRotate:Connect(function(_, turn, _, st) if st == Enum.UserInputState.Begin then Atlas.turn = Atlas.want.a elseif st == Enum.UserInputState.Change and Atlas.turn then Atlas.want.a = Atlas.turn + turn else Atlas.turn = nil end end)
end
--- Przesuwa widok o piksele ekranu.
function Atlas.pan(x: number, y: number) local q = Atlas.want local m = q.d / workspace.CurrentCamera.ViewportSize.Y * 1.1 local s, c = sin(q.a), cos(q.a) q.x = clamp(q.x + (c * x + s * y) * m, X0 + 1500, X0 + 29200) q.z = clamp(q.z + (-s * x + c * y) * m, -(D0 + 29200), -(D0 + 1500)) end
function Atlas.close(g: any)
	if not Atlas.on then return end Atlas.on = false Atlas.dir.Parent = nil for _, l in Atlas.links or {} do l:Disconnect() end Atlas.links = nil Atlas.pinch = nil Atlas.turn = nil table.clear(Atlas.pins) local w, e = Atlas.was, g.env e.map = nil e.open = w[3] if g.state == "menu" then e:set(w[1], w[2]) end e.next = 0 e:update(0.016) g.ui.hg.Enabled = w[4] g.camSnap = true
end
--- Obraz mapy: kamera krąży wokół punktu na zboczu, a pinezki trzymają się swoich miejsc.
function Atlas.render(g: any, dt: number)
	local v, q, C = Atlas.v, Atlas.want, workspace.CurrentCamera :: any local function held(a: Enum.KeyCode, b: Enum.KeyCode): number return if UIS:IsKeyDown(a) or UIS:IsKeyDown(b) then 1 else 0 end if not UIS:GetFocusedTextBox() then local x, y = held(Enum.KeyCode.D, Enum.KeyCode.Right) - held(Enum.KeyCode.A, Enum.KeyCode.Left), held(Enum.KeyCode.S, Enum.KeyCode.Down) - held(Enum.KeyCode.W, Enum.KeyCode.Up) if x ~= 0 or y ~= 0 then Atlas.pan(x * dt * 700, y * dt * 700) end q.a += (held(Enum.KeyCode.E, Enum.KeyCode.E) - held(Enum.KeyCode.Q, Enum.KeyCode.Q)) * dt * 1.2 end
	local k = 1 - math.exp(-5 * dt) for n, e in q do v[n] += (e - v[n]) * k end local gy = up(v.x, v.z) Atlas.gy = (Atlas.gy or gy) + (gy - (Atlas.gy or gy)) * k local s, c = sin(v.a), cos(v.a) local out = cos(v.p) * v.d local x, z = v.x - s * out, v.z - c * out local y = math.max(Atlas.gy + sin(v.p) * v.d, up(x, z) + 350)
	-- środek kadru przesuwa się w prawo, bo lewą stronę zajmuje panel
	local S = C.ViewportSize local t = math.tan(rad(25)) local eye = put(x, y, z) local cf = CFrame.lookAt(eye, put(v.x, Atlas.gy, v.z)) * CFrame.lookAt(Vector3.zero, V3(-Atlas.off / S.X * t * S.X / S.Y, 0, -1)) C.CFrame = cf C.Focus = CFrame.new(eye) C.FieldOfView = 50
	for _, p in Atlas.pins do if p.kind == "me" then local m = g.player.pos p.at = put(m.x, m.y + 30, m.z) elseif not p.at then p.at = put(p.s.x, up(p.s.x, p.s.z) + 60, p.s.z) end local w = C:WorldToViewportPoint(p.at) local on = w.Z > 0 and w.X > Atlas.off + 14 and w.X < S.X + 20 and w.Y > 60 and w.Y < S.Y + 20 if p.b.Visible ~= on then p.b.Visible = on end if on then p.b.Position = UDim2.fromOffset(w.X // 1, w.Y // 1) p.b.ZIndex = if p.s and p.s == Atlas.sel then 2000 else math.max(2, 1500 - w.Z // 1) end end
end
return Atlas
