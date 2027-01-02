--!strict
-- Sterownik interfejsu: pokazuje ekrany, zbiera działania przycisków i odbiera zdarzenia z rozgrywki. Zasady jak w src/ui.js.
local RS, Gui, UIS, Light = game:GetService("ReplicatedStorage"), game:GetService("GuiService"), game:GetService("UserInputService"), game:GetService("Lighting") local Phys = RS:WaitForChild("Peakline").phys
local D, util, JS = require(Phys.data) :: any, require(Phys.util) :: any, require(Phys.JS) :: any local profile: any = require(Phys.save).profile local CAM: any = require(Phys.save).CAM_DEFAULTS
local Kit, S, G, Hud = require(script.Parent.Kit), require(script.Parent.Screens), require(script.Parent.Guide), require(script.Parent.Hud) local Rig = require(RS.Peakline.view.Rig) :: any local Atlas, Open = require(script.Parent.Atlas) :: any, require(script.Parent.Open) :: any local box, text, C, L = Kit.box, Kit.text, Kit.C, S.L local int = util.fmtInt
local Ui = {} Ui.__index = Ui local FIT = { "jacket", "pants", "helmet", "lens", "ski", "gear" } local CONTROL = { sens = true, assist = true, trickSens = true, stickCurve = true, deadzone = true, stickMode = true, stickSide = true, stickSize = true, touch = true }
local function layer(name: string, order: number, parent: Instance): any local g = Instance.new("ScreenGui") g.Name = name g.DisplayOrder = order g.IgnoreGuiInset = true g.ResetOnSpawn = false g.ZIndexBehavior = Enum.ZIndexBehavior.Sibling g.Parent = parent return g end

-------------------------------------------------------------------- EKRAN WCZYTYWANIA
local Loader = {} Loader.__index = Loader
function Loader.new(parent: Instance): any local s = setmetatable({ gui = layer("PeaklineLoader", 60, parent) }, Loader) :: any return s end
function Loader.on(s: any, name: string)
	Kit.fit(workspace.CurrentCamera.ViewportSize) s.gui:ClearAllChildren() s.up = true s.gui.Enabled = true s.txt = text(name, 19, { f = "b", c = C.g2, x = 0.5 }) s.bar = Kit.bar(0, 3, { w = 300 }) local m = Kit.map.logomid local p = box({ name = "loader", w = "f", h = "f", btn = true, bg = C.w, a = 1, box({ col = true, ax = 0.5, gap = 22, pos = { 0.5, 0, 0.5, 0 }, at = { 0.5, 0.5 }, if m then Kit.pic("logomid", 190 * m[4] / m[5], 190) else text("PEAKLINE", 96, { f = "i", h = 110 }), s.bar, s.txt }) })
	p.Selectable = false Kit.grad(p, 90, { { 0, 1 }, { 1, 1 } }, ColorSequence.new({ ColorSequenceKeypoint.new(0, Color3.fromRGB(7, 9, 13)), ColorSequenceKeypoint.new(0.45, Color3.fromRGB(11, 15, 21)), ColorSequenceKeypoint.new(1, Color3.fromRGB(28, 42, 56)) })) p.Parent = s.gui s.p = p
end
function Loader.set(s: any, k: number, t: string?) if s.bar and s.bar.Parent then Kit.tween(s.bar.fill, 0.2, { Size = UDim2.fromScale(k, 1) }) if t then s.txt.Text = t end end end
--- Zamiast paska pokazuje wiadomość, co trzeba zrobić.
function Loader.stop(s: any, title: string, body: string) s:on(title) s.txt.TextSize = math.round(Kit.S * 34) s.txt.TextColor3 = C.w local b = text(body, 26, { c = C.g2, x = 0.5, w = 820, wrap = true }) b.LayoutOrder = 99 b.Parent = s.bar.Parent s.bar.Visible = false end
function Loader.off(s: any) if not s.up then return end s.up = false local p = s.p for _, o in p:GetDescendants() do if o:IsA("TextLabel") then Kit.tween(o, 0.3, { TextTransparency = 1 }) elseif o:IsA("ImageLabel") then Kit.tween(o, 0.3, { ImageTransparency = 1 }) elseif o:IsA("Frame") then Kit.tween(o, 0.3, { BackgroundTransparency = 1 }) end end Kit.tween(p, 0.5, { BackgroundTransparency = 1 }) task.delay(0.52, function() if not s.up then s.gui.Enabled = false s.gui:ClearAllChildren() end end) end
Ui.Loader = Loader

-------------------------------------------------------------------- BUDOWA
--- `input`, `audio`: moduły klienta, `trails`: trasy dostępne w tym miejscu.
function Ui.new(parent: Instance, input: any, audio: any, trails: { string }, loader: any): any
	local s = setmetatable({ input = input, audio = audio, trails = trails, loader = loader, screen = "", sel = { mode = "freeride", trail = trails[1], weather = "def", time = "def", by = {} }, shopCat = "skis", lookCat = "fits", filter = {}, toastQ = {} }, Ui) :: any
	s.hg, s.tg, s.mg = layer("PeaklineHud", 5, parent), layer("PeaklineTouch", 6, parent), layer("PeaklineMenu", 10, parent) s.fg, s.og, s.dg = layer("PeaklineFade", 18, parent), layer("PeaklineToasts", 40, parent), layer("PeaklineModal", 50, parent) s.hg.Enabled = false
	s.black = box({ w = "f", h = "f", bg = C.k, a = 0 }) s.black.Parent = s.fg s.white = box({ w = "f", h = "f", bg = Color3.fromRGB(223, 234, 244), a = 0 }) local cut = layer("PeaklineCut", 1, parent) s.white.Parent = cut s.toastBox = box({ w = "f", h = 60, pos = { 0, 0, 0, 22 } }) s.toastBox.Parent = s.og
	-- funkcje, które ekrany wołają bez obiektu
	s.touch = function(): boolean local t = profile.d.settings.touch return t == "on" or (t == "auto" and input.isTouch == true) end s.has = function(id: string): boolean return table.find(trails, id) ~= nil end s.careerMax = function(): number local n = 0 for _, e in L(D.CAREER_EVENTS) do if D.CAREER[e.chapter].map == "kleinalp" then n += 3 end end return n end
	s.icon = function(id: string): any return function(p: any) local q = Rig.icon(id) if q then p.ImageContent = Rig.content("icons" .. q[1]) p.ImageRectOffset = Vector2.new(q[2], q[3]) p.ImageRectSize = Vector2.new(q[4], q[5]) end end end s.drop = function(id: string): any return Kit.drop and Kit.drop[id] end
	Kit.hover = function() if UIS:GetLastInputType() == Enum.UserInputType.MouseMovement then audio:hover() end end Kit.click = function() audio:start() audio:click() end
	s.hud = Hud.new(s.hg, s.tg, s) :: any s.h = s.hud s.hud = nil input:attach(s.h:link()) s:wire() return s
end
--- Klawisze, pad, przeciąganie suwaków i obracanie postaci.
function Ui.wire(s: any)
	local on = s.input.on on.pause = function() if s.g.state == "paused" then s:back() elseif s.g.run and s.screen == "" then s.g:pause() end end on.restart = function() if s.g.run and s.screen == "" then s.g:restart() end end on.rewind = function() if s.g.run and s.screen == "" then s.g:rewind() end end on.back = function() if s.screen ~= "" then s:back() end end on.map = function() if s.screen == "mountain" then s:back() elseif s.g.run and s.screen == "" and s.g.world.open then s:mountain() end end
	UIS.InputBegan:Connect(function(i, done)
		local t = i.UserInputType if s.screen == "title" and (t == Enum.UserInputType.Keyboard or t == Enum.UserInputType.Gamepad1) then s.audio:start() s:show("main") return end
		if i.KeyCode == Enum.KeyCode.M and not done and not UIS:GetFocusedTextBox() then on.map() return end if s.screen ~= "" and s.screen ~= "mountain" and not UIS:GetFocusedTextBox() then if i.KeyCode == Enum.KeyCode.Backspace then return s:back() end local k = i.KeyCode if (k == Enum.KeyCode.Up or k == Enum.KeyCode.Down or k == Enum.KeyCode.Left or k == Enum.KeyCode.Right or t == Enum.UserInputType.Gamepad1) and not Gui.SelectedObject then s:focus() end end
		if (t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.Touch) and not done and (s.screen == "shop" or s.screen == "customize") then s.turn = i.Position.X end
	end)
	UIS.InputChanged:Connect(function(i) local t = i.UserInputType if t ~= Enum.UserInputType.MouseMovement and t ~= Enum.UserInputType.Touch then return end if s.slide then s.slide(i.Position.X) elseif s.turn then s.g.spin -= (i.Position.X - s.turn) * 0.01 s.turn = i.Position.X end end)
	UIS.InputEnded:Connect(function(i) local t = i.UserInputType if t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.Touch then s.turn = nil if s.slide then s.slide = nil if s.body then s.body.ScrollingEnabled = true end profile:save() end end end)
	local n = 0 workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(function() n += 1 local k = n task.delay(0.3, function() if k == n then s:resize() end end) end) Gui.MenuOpened:Connect(function() if s.g and s.g.run and s.screen == "" and s.g.state ~= "paused" then s.g:pause() end end)
end
function Ui.resize(s: any) Kit.fit(workspace.CurrentCamera.ViewportSize) s.h:build() if s.g and s.g.run and s.h.riding then s.h:start(s.g) end if s.screen ~= "" and s.screen ~= "res" then s:refresh() elseif s.screen == "res" then s:mount(S.results(s, s.last)) end end
function Ui.drag(s: any, f: (number) -> ()) s.slide = f s.body = s.mg:FindFirstChild("body", true) if s.body and s.body:IsA("ScrollingFrame") then s.body.ScrollingEnabled = false else s.body = nil end end
--- Zaznaczenie pierwszego przycisku, gdy ktoś steruje menu klawiszami albo padem.
function Ui.focus(s: any) local ring = s.ring if not ring then ring = Instance.new("Frame") ring.BackgroundTransparency = 1 ring.Size = UDim2.new(1, 6, 1, 6) ring.Position = UDim2.fromOffset(-3, -3) local l = Instance.new("UIStroke") l.Color = C.ice l.Thickness = 3 l.Parent = ring s.ring = ring end for _, o in (if #s.dg:GetChildren() > 0 then s.dg else s.mg):GetDescendants() do if o:IsA("GuiObject") and o.Selectable and o.Interactable then o.SelectionImageObject = ring Gui.SelectedObject = o return end end end

-------------------------------------------------------------------- EKRANY
local function draw(s: any, k: string): any if k == "help" or k == "grabs" or k == "butters" then return (G :: any)[k](s) elseif k == "res" then return S.results(s, s.last) end return S[k](s) end
function Ui.mount(s: any, p: any) for _, o in s.mg:GetChildren() do o:Destroy() end p.Name = "screen" p.Parent = s.mg if s.ring then for _, o in p:GetDescendants() do if o:IsA("GuiObject") and o.Selectable then o.SelectionImageObject = s.ring end end end end
function Ui.show(s: any, k: string)
	s:closeModal() if k ~= "mountain" then Atlas.close(s.g) end if k ~= "shop" and (s.tryOn or s.trySet) then s.tryOn = nil s.trySet = nil s.g:redress() end local old = s.screen s.screen = k local pad = Gui.SelectedObject ~= nil Gui.SelectedObject = nil if k == "" then for _, o in s.mg:GetChildren() do o:Destroy() end s:touchMode() return end
	if s.g.state == "menu" then s.g:showMenu(if k == "shop" or k == "customize" then "shop" else "main") end local p = draw(s, k) s:mount(p) s:touchMode() if old ~= "" and old ~= k then if old ~= "res" then s.audio:swoosh() end p.Position = UDim2.fromOffset(Kit.px(26), 0) Kit.tween(p, 0.28, { Position = UDim2.new() }) end if k == "shop" or k == "customize" then s:toItem() end if pad then s:focus() end
end
--- Ten sam ekran z nowymi danymi: zachowuje przewinięcie i zaznaczenie. `item`: przewiń listę do wybranego przedmiotu.
function Ui.refresh(s: any, item: boolean?)
	if s.screen == "" then return end local pos, sel = {}, Gui.SelectedObject local name = sel and sel.Name for _, o in s.mg:GetDescendants() do if o:IsA("ScrollingFrame") then pos[#pos + 1] = o.CanvasPosition end end s:mount(draw(s, s.screen)) if name then local o = s.mg:FindFirstChild(name, true) if o and o:IsA("GuiObject") then Gui.SelectedObject = o end end
	if item then return s:toItem() end local function put() local i = 0 for _, o in s.mg:GetDescendants() do if o:IsA("ScrollingFrame") then i += 1 if pos[i] then o.CanvasPosition = pos[i] end end end end put() task.defer(put)
end
function Ui.toItem(s: any) local r = s.itemRow or 0 if s.screen ~= "shop" then return end task.defer(function() local b = s.mg:FindFirstChild("list", true) if b and b:IsA("ScrollingFrame") then b.CanvasPosition = Vector2.new(0, math.max(0, (r - 0.6) * Kit.px(134))) end end) end
function Ui.back(s: any)
	if #s.dg:GetChildren() > 0 then return s:closeModal() end local k, g = s.screen, s.g if k == "grabs" or k == "butters" then local f = s.grabFrom if f == "pauseScreen" then return s:showPause(true) end return s:show(f or "main") end
	if g.state == "paused" then if k ~= "pauseScreen" and g.introHelp ~= true then return s:showPause(true) end return s:resume() end if g.state ~= "menu" then return end if k == "mountain" then s:show("main") elseif k == "trails" then s:show(s.sel.from or "play") elseif k == "park" and s.sel.from == "play" then s.sel.from = "main" s:show("play") elseif k ~= "main" and k ~= "title" then s:show("main") end
end
function Ui.go(s: any, k: string) if k == "mountain" then return s:mountain() end if (k == "grabs" or k == "butters") and s.screen ~= "grabs" and s.screen ~= "butters" then s.grabFrom = s.screen end if k == "park" then s.sel.from = if s.screen == "play" then "play" else "main" end s:show(k) end
--- Mapa gór: pierwsze otwarcie buduje miniaturę masywu. Działa w menu i podczas przejazdu (wtedy gra stoi na pauzie).
function Ui.mountain(s: any)
	if s.busy or not s.has(Open.id) then return end local g = s.g if g.state == "ride" or g.state == "countdown" then g:pause() end if g.state ~= "menu" and g.state ~= "paused" then return end
	if not Atlas.dir then s.busy = true s.loader:on("Mont Blanc") task.wait() local ok, e = xpcall(function() Open.relief(function(k, t) s.loader:set(k * 0.8, t) end) Atlas.build(function(k) s.loader:set(0.8 + k * 0.2, "Rysowanie mapy") end) end, debug.traceback) s.loader:off() s.busy = false if not ok then warn("PEAKLINE: mapa: " .. tostring(e)) return s:toast("Mapa się nie wczytała", "Spróbuj jeszcze raz") end end
	Atlas.open(g) if not Atlas.sel then Atlas.sel = Open.first end s:show("mountain")
end
--- Zrzut w zaznaczone miejsce.
function Ui.dropIn(s: any, at: any)
	local q, g = s.sel, s.g if g.state == "paused" and g.world.open then if s.busy then return end s.busy = true s:show("") s.loader:on(at.name) task.wait() Open.jump(g, at, function(k, t) s.loader:set(k, t) end) s.loader:off() s.busy = false s:touchMode() return end
	s:launch({ mode = "freeride", trail = Open.id, spot = at, weather = if q.weather == "def" or q.weather == "dyn" then nil else q.weather, hour = if q.time == "def" then nil else D.TIMES[q.time].hour, dynamic = q.weather == "dyn" })
end
function Ui.trailList(s: any, m: string): { any } local o = {} for _, t in L(D.TRAILS) do if s.has(t.id) and (m == "freeride" or t.gold[m] ~= nil) then o[#o + 1] = t end end return o end
function Ui.mode(s: any, m: string, from: string) local q = s.sel q.by[q.mode] = q.trail q.mode = m local list = s:trailList(m) if #list == 0 then return s:toast("Brak trasy", "Ten tryb nie ma jeszcze żadnej trasy") end q.trail = list[1].id for _, t in list do if t.id == q.by[m] then q.trail = t.id end end q.from = from s:show("trails") end
function Ui.startRun(s: any) local q = s.sel s:launch({ mode = q.mode, trail = q.trail, weather = if q.weather == "def" or q.weather == "dyn" then nil else q.weather, hour = if q.time == "def" then nil else D.TIMES[q.time].hour, dynamic = q.weather == "dyn" }) end
function Ui.event(s: any, id: string) for _, e in L(D.CAREER_EVENTS) do if e.id == id then return s:launch({ mode = e.mode, trail = e.trail, weather = e.weather, hour = e.hour, event = e }) end end end
function Ui.launch(s: any, cfg: any)
	if s.busy then return end s.busy = true s:show("") local t = D.trailById(cfg.trail) local load = s.g.trail ~= t or cfg.spot ~= nil if load then s.loader:on(if cfg.spot then cfg.spot.name else t.name) task.wait() end s.g:start(cfg, function(k, x) s.loader:set(k, x) end) if load then s.loader:off() end s.busy = false
	if not profile.d.seenHelp then profile.d.seenHelp = true profile:save() s.g:pause() s.g.introHelp = true s:show("help") end
end
function Ui.resume(s: any) s.g.introHelp = false s.g:resume() end
function Ui.toMenu(s: any, k: string?) s:hideOverlays() s.h:stop() s.g.state = "x" s.g.run = nil s.g:showMenu() s:show(k or "main") end
function Ui.touchMode(s: any) s.h.riding = s.g ~= nil and s.g.run ~= nil and s.hg.Enabled and s.screen == "" s.h:mode() s.toastBox.Position = UDim2.fromOffset(0, Kit.px(if s.h.riding then 96 else 22)) end

-------------------------------------------------------------------- DZIAŁANIA
function Ui.pinCamera(_s: any) local V = profile.d.settings V.camera = "chase" V.camTp = "chase" end
function Ui.setting(s: any, k: string, v: any)
	local V, g = profile.d.settings, s.g V[k] = v if CAM[k] ~= nil then g.rig.F.shot = "" g.camSnap = true end if not s.slide then profile:save() end if k == "master" or k == "sfx" then s.audio:setVolume({ [k] = v }) end if CONTROL[k] then g:applyInput() s.h:sticks() end if k == "quality" then s:quality(v) end if k == "fps" and not v then s.h.fps.Text = "" end
end
function Ui.quality(s: any, v: string) local g = s.g g.quality = v if g.env then g.env.q = v g.env.next = 0 end if g.world then g.world.quality = v end Light.GlobalShadows = v ~= "low" end
function Ui.claim(s: any, id: string) local r = profile:claimDaily(id) if JS.T(r) then s.audio:buy() s:toast("Wyzwanie ukończone", `+{r.coins} monet`) s:levelToasts(r) end s:refresh() end
function Ui.pick(s: any, id: string) s.tryOn = id local e = table.clone(profile.d.equip) e[s.shopCat] = id if s.shopCat == "pants" and D.itemById("jackets", e.jackets).full then e.jackets = "j0" end e.look = profile.d.look s.g:redress(e) s:refresh() end
function Ui.pickSet(s: any, id: string) s.trySet = id local e = table.clone(profile.d.equip) for _, x in L(D.SETS) do if x.id == id then for k, v in x.parts do e[k] = v end end end local l = table.clone(profile.d.look) for _, k in { "jacket", "pants", "helmet", "lens" } do l[k] = nil end e.look = l s.g:redress(e) s:refresh() end
function Ui.sold(s: any, r: any, name: string) if r == "bought" then s.audio:buy() s:toast("Kupiono i założono", name) s:achToasts(profile:checkAchievements()) elseif r ~= "equipped" then s.audio:deny() end s.tryOn = nil s.g:redress() s:refresh() end
function Ui.buy(s: any) local c = s.shopCat local id = s.tryOn or profile.d.equip[c] s:sold(profile:buyOrEquip(c, id), D.itemById(c, id).name) end
function Ui.buySet(s: any, x: any) s:sold(profile:buySet(x), "Komplet " .. x.name) end
function Ui.fit(s: any, a: string, i: number?)
	local d = profile.d local O, l = d.outfits, d.look if a == "save" then if O.length >= 12 then return end local n, look = `Zestaw {O.length + 1}`, {} for _, k in FIT do look[k] = l[k] end O:push({ n = n, e = table.clone(d.equip), look = look }) s:toast("Zapisano zestaw", n)
	elseif a == "wear" then local f = O[i] if not f then return end for _, q in L(D.SLOTS) do if profile:owns(f.e[q[0]]) then d.equip[q[0]] = f.e[q[0]] end end for _, k in FIT do l[k] = f.look and f.look[k] end elseif a == "del" then O:splice(i, 1)
	else for _, q in L(D.SLOTS) do if q[0] ~= "skis" then local have = {} for _, x in L(D.SHOP[q[0]]) do if profile:owns(x.id) then have[#have + 1] = x.id end end if #have > 0 then d.equip[q[0]] = have[math.random(#have)] end end end end profile:save() s.g:redress() s:refresh()
end
function Ui.confirm(s: any, t: string, p: string, yes: string, f: () -> ())
	s:closeModal() local m = box({ w = "f", h = "f", btn = true, bg = C.k, a = 0.76, box({ w = 440, col = true, gap = 16, bg = C.k2, pad = { 24, 26, 24, 26 }, pos = { 0.5, 0, 0.5, 0 }, at = { 0.5, 0.5 }, text(t, 34, { f = "i" }), Kit.para(p, 18, { c = C.g1 }), box({ row = true, gap = 10, Kit.cta(yes, function() s:closeModal() f() end), Kit.opt("Anuluj", false, function() s:closeModal() end, { h = 54, size = 20, px = 20 }) }) }) }) m.Selectable = false m.Parent = s.dg
end
function Ui.closeModal(s: any) for _, o in s.dg:GetChildren() do o:Destroy() end end

-------------------------------------------------------------------- ZDARZENIA Z ROZGRYWKI
function Ui.showPause(s: any, on: any) if on then s:show("pauseScreen") else s:show("") end end
function Ui.hideOverlays(s: any) s:show("") for _, k in { s.h.pops, s.h.big_ } do for _, o in k:GetChildren() do if o:IsA("GuiObject") then o:Destroy() end end end end
function Ui.rideStart(s: any, g: any) s:show("") s.h:start(g) s:touchMode() end
function Ui.results(s: any, r: any) s.last = r s.h:stop() s.screen = "res" s:mount(S.results(s, r)) s:touchMode() s:levelToasts(r.up) s:achToasts(r.ach) end
--- `ui:hud(g)` woła gra w każdej klatce.
function Ui.hud(s: any, g: any) s.h:update(g or s.g) end
function Ui.levelToasts(s: any, u: any) if u.ups then for _, x in L(u.ups) do s:toast(`Poziom {x.level}`, `+{x.bonus} monet`) end end if u.trails then for _, t in L(u.trails) do if s.has(t.id) then s:toast("Nowa trasa", t.name) end end end end
function Ui.achToasts(s: any, list: any) if list and list.length then for _, a in L(list) do s:toast("Osiągnięcie: " .. a.name, `+{a.coins} monet`) end end end
function Ui.lost(s: any, why: string, n: any) s.h:pop(why, if n and n ~= 0 then "−" .. int(n) else "", "bad") end
function Ui.missionDone(s: any, m: any) s:toast("Wyzwanie: " .. m.name, `+{int(m.coins)} monet`) s.h:info() end
function Ui.found(s: any, S0: any) s:toast("Ukryta trasa: " .. S0.name, `+{S0.coins} monet. Na końcu czeka skrzynia`) end
function Ui.zone(s: any, z: any) s:toast(z.name, "") end function Ui.crystal(s: any) s.h:info() end
function Ui.gate(s: any, _h: any, _m: any, ok: any) s.h:info() if ok == false then s.h:pop("Ominięta bramka", "+2 s", "bad") end end
function Ui.split(s: any, i: any, t: number, d: number?) s.h:pop(`Międzyczas {i}`, util.fmtTime(t), if d == nil then "" elseif d <= 0 then "perfect" else "bad", if d == nil then "" else string.format("%s%.2f s", if d <= 0 then "−" else "+", math.abs(d))) end
for _, k in { "big", "bank", "pop", "count", "lift", "grabTip", "trickLive", "trickDone" } do (Ui :: any)[k] = function(s: any, ...) return s.h[k](s.h, ...) end end
function Ui.fade(s: any, f: () -> ()) Kit.tween(s.black, 0.38, { BackgroundTransparency = 0 }) task.delay(0.42, function() f() task.delay(0.12, function() Kit.tween(s.black, 0.38, { BackgroundTransparency = 1 }) end) end) end
function Ui.cut(s: any, f: () -> ()) Kit.tween(s.white, 0.3, { BackgroundTransparency = 0 }) task.delay(0.3, function() f() task.delay(0.06, function() Kit.tween(s.white, 0.3, { BackgroundTransparency = 1 }) end) end) end
function Ui.toast(s: any, a: string, b: string?) local Q = s.toastQ Q[#Q + 1] = { a, b or "" } if s.toasting then return end s.toasting = true task.spawn(function() while #Q > 0 do if #s.h.big_:GetChildren() > 0 then task.wait(0.25) continue end local t = table.remove(Q, 1) :: any
	local p = box({ name = "toast", row = true, pos = { 0.5, 0, 0, -18 }, at = { 0.5, 0 }, box({ row = true, ay = 0.5, gap = 12, h = 44, bg = C.w, pad = { 0, 14, 0, 20 }, text(t[1], 22, { f = "i", c = C.k }), if t[2] ~= "" then text(t[2], 18, { f = "b", c = C.dim }) else false }), Kit.cap(14, 44, C.w) }) p.Parent = s.toastBox Kit.tween(p, 0.25, { Position = UDim2.fromScale(0.5, 0) }) task.wait(if #Q > 2 then 1.3 else 2.1) Kit.tween(p, 0.2, { Position = UDim2.new(0.5, 0, 0, -Kit.px(150)) }) task.wait(0.2) p:Destroy() end s.toasting = false end) end
return Ui
