--!strict
-- Sterowanie jak w grze internetowej: lewa gałka to nogi i narty, prawa tułów, do tego przysiad z wybiciem i dwie ręce. Klawiatura z myszą, pad i ekran dotykowy dają te same sygnały.
local UIS, Gui = game:GetService("UserInputService"), game:GetService("GuiService")
local K = Enum.KeyCode local KEYS: { [Enum.KeyCode]: string } = { [K.W] = "up", [K.S] = "down", [K.A] = "left", [K.D] = "right", [K.Up] = "tup", [K.Down] = "tdown", [K.Left] = "tleft", [K.Right] = "tright", [K.Space] = "crouch", [K.Q] = "handL", [K.E] = "handR" }
--- Na dotyku puszczenie prawej gałki to wybicie, więc jej ostatnie wychylenie działa jeszcze przez wyprost nóg.
local THROW = 0.34
local Controls = {} Controls.__index = Controls
local function hyp(x: number, y: number): number return math.sqrt(x * x + y * y) end
--- Wychylenie po promieniowej strefie martwej i krzywej czułości.
local function shape(x: number, y: number, dead: number, curve: number): (number, number)
	local m = hyp(x, y) if m <= dead then return 0, 0 end local k = math.min(1, (m - dead) / (0.97 - dead)) ^ curve / m return x * k, y * k
end
Controls.shape = shape

-------------------------------------------------------------------- GAŁKA NA EKRANIE
local Stick = {} Stick.__index = Stick
local function newStick(ui: any, opt: any): any return setmetatable({ ui = ui, opt = opt, id = nil, x = 0, y = 0, cx = 0, cy = 0 }, Stick) end
function Stick.R(s: any): number return s.ui.size() * 0.36 end
function Stick.grab(s: any, at: Vector2, id: any, mouse: boolean)
	s.id = id local w = workspace.CurrentCamera.ViewportSize if s.opt.stickMode == "fixed" and not mouse then local c = s.ui.rest() s.cx = c.X s.cy = c.Y else local h = s.ui.size() * 0.35 s.cx = math.clamp(at.X, h, math.max(h, w.X - h)) s.cy = math.clamp(at.Y, h, math.max(h, w.Y - h)) end s.ui.on(true) s:to(at)
end
function Stick.to(s: any, at: Vector2)
	local R = s:R() local dx, dy = at.X - s.cx, at.Y - s.cy local d = hyp(dx, dy)
	if d > R then if s.opt.stickMode ~= "fixed" then local k = (d - R) / d s.cx += dx * k s.cy += dy * k end dx *= R / d dy *= R / d end -- podstawa jedzie za palcem, więc zmiana kierunku działa od razu
	s.x = dx / R s.y = -dy / R s.ui.move(s.cx, s.cy, dx, dy)
end
function Stick.free(s: any) s.id = nil s.x = 0 s.y = 0 s.ui.on(false) end

function Controls.new(): any
	local s = setmetatable({ opt = { deadzone = 0.06, curve = 1.18, stickMode = "float", stickSide = "left", stickSize = 1 }, on = {}, enabled = false, isTouch = UIS.TouchEnabled and not UIS.MouseEnabled, k = {}, lx = 0, ly = 0, tx = 0, ty = 0, edge = false, cam = { id = nil, x = 0, y = 0, dx = 0, dy = 0 }, btn = {}, throw = { x = 0, y = 0, t = 0 }, touchTorso = false, look = { x = 0, y = 0, held = false }, gp = nil, prev = {}, gc = 0 }, Controls) :: any return s
end
--- `ui`: gałki i przyciski rąk narysowane przez moduł Ui: `legs`, `torso` (size, rest, on, move) oraz `pads` (rect, press).
function Controls.attach(s: any, ui: any)
	s.ui = ui s.legs = newStick(ui.legs, s.opt) s.torso = newStick(ui.torso, s.opt)
	local function at(i: InputObject): Vector2 local o = Gui:GetGuiInset() return Vector2.new(i.Position.X + o.X, i.Position.Y + o.Y) end local function fire(n: string) local f = s.on[n] if f then f() end end
	UIS.InputBegan:Connect(function(i, done)
		local t = i.UserInputType
		if t == Enum.UserInputType.Keyboard then
			if UIS:GetFocusedTextBox() then return end if i.KeyCode == K.P then return fire("pause") end if not s.enabled then return end local a = KEYS[i.KeyCode] if a then if a == "crouch" and not s.k.crouch then s.edge = true end s.k[a] = 1 end if i.KeyCode == K.R then fire("restart") elseif i.KeyCode == K.T then fire("rewind") end
		elseif t == Enum.UserInputType.Touch or t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.MouseButton2 then
			if done or not s.enabled then return end local p, mouse = at(i), t ~= Enum.UserInputType.Touch if not mouse and s:pads(i, p, true) then return end local w = workspace.CurrentCamera.ViewportSize.X
			local st = if mouse then (if t == Enum.UserInputType.MouseButton1 then s.torso else nil) else if (p.X < w / 2) == (s.opt.stickSide ~= "right") then s.legs else s.torso
			if st and st.id == nil then st:grab(p, if mouse then "mouse" else i, mouse) if st == s.torso and not mouse then s.touchTorso = true s.throw.t = 0 s.edge = true end elseif s.cam.id == nil then s.cam.id = if mouse then "mouse2" else i s.cam.x = p.X s.cam.y = p.Y end
		end
	end)
	UIS.InputChanged:Connect(function(i)
		local t = i.UserInputType if t ~= Enum.UserInputType.Touch and t ~= Enum.UserInputType.MouseMovement then return end local p, touch = at(i), t == Enum.UserInputType.Touch
		for _, st in { s.legs, s.torso } do if st.id ~= nil and st.id == (if touch then i else "mouse" :: any) then return st:to(p) end end local c = s.cam if c.id ~= nil and c.id == (if touch then i else "mouse2" :: any) then c.dx += p.X - c.x c.dy += p.Y - c.y c.x = p.X c.y = p.Y elseif touch then s:pads(i, p, false) end
	end)
	UIS.InputEnded:Connect(function(i)
		local t = i.UserInputType if t == Enum.UserInputType.Keyboard then local a = KEYS[i.KeyCode] if a then s.k[a] = nil end return end
		local id: any = if t == Enum.UserInputType.Touch then i elseif t == Enum.UserInputType.MouseButton1 then "mouse" elseif t == Enum.UserInputType.MouseButton2 then "mouse2" else nil if id == nil then return end
		if s.legs.id == id then s.legs:free() end if s.cam.id == id then s.cam.id = nil end if s.torso.id == id then if s.touchTorso then s.throw.x = s.torso.x s.throw.y = s.torso.y s.throw.t = THROW end s.touchTorso = false s.torso:free() end for _, a in { "handL", "handR" } do if s.btn[a] == id then s.btn[a] = nil ui.pads.press(a, false) end end
	end)
	UIS.WindowFocusReleased:Connect(function() s:clear() end)
end
--- Jeden kciuk wystarcza na obie ręce: środek między przyciskami wciska L i P, a przesunięcie palca zmienia rękę.
function Controls.pads(s: any, id: any, p: Vector2, first: boolean): boolean
	local r = s.ui.pads.rect() if not r then return false end local x, y = (p.X - r.x) / r.w, (p.Y - r.y) / r.h if first then if x < -0.05 or x > 1.05 or y < -0.15 or y > 1.15 then return false end elseif s.btn.handL ~= id and s.btn.handR ~= id then return false end
	for _, a in { "handL", "handR" } do local on = if a == "handL" then x < 0.6 else x > 0.4 if on and s.btn[a] == nil then s.btn[a] = id s.ui.pads.press(a, true) elseif not on and s.btn[a] == id then s.btn[a] = nil s.ui.pads.press(a, false) end end return true
end
function Controls.clear(s: any)
	table.clear(s.k) s.lx = 0 s.ly = 0 s.tx = 0 s.ty = 0 s.edge = false s.throw.t = 0 s.touchTorso = false s.cam.id = nil s.cam.dx = 0 s.cam.dy = 0 if s.legs then s.legs:free() s.torso:free() for _, a in { "handL", "handR" } do s.btn[a] = nil s.ui.pads.press(a, false) end end
end
function Controls.pad(s: any, _dt: number)
	local L = UIS:GetConnectedGamepads() if #L == 0 then s.gp = nil return end local q: any = {} for _, i in UIS:GetGamepadState(L[1]) do q[i.KeyCode] = i end
	local function down(k: Enum.KeyCode): boolean local i = q[k] return i ~= nil and i.UserInputState == Enum.UserInputState.Begin end local function val(k: Enum.KeyCode): number local i = q[k] return if i then i.Position.Z else 0 end local function hit(k: Enum.KeyCode): boolean local d = down(k) local was = s.prev[k] s.prev[k] = d return d and not was end
	local a, b = q[K.Thumbstick1], q[K.Thumbstick2] local rt = val(K.ButtonR2) local c = math.max(if down(K.ButtonA) then 1 else 0, if rt > 0.08 then rt else 0) local function di(x: Enum.KeyCode, y: Enum.KeyCode): number return (if down(x) then 1 else 0) - (if down(y) then 1 else 0) end
	s.gp = { l = if a then a.Position else Vector3.zero, t = if b then b.Position else Vector3.zero, crouch = c, handL = down(K.ButtonL1) or val(K.ButtonL2) > 0.4, handR = down(K.ButtonR1), cx = di(K.DPadRight, K.DPadLeft), cy = di(K.DPadDown, K.DPadUp) }
	local sel, st = hit(K.ButtonSelect), hit(K.ButtonY) if s.enabled then if c > 0.3 and s.gc <= 0.3 then s.edge = true end if sel and s.on.restart then s.on.restart() end if st and s.on.rewind then s.on.rewind() end end if hit(K.ButtonB) and not s.enabled and s.on.back then s.on.back() end s.gc = c
end
--- Klawisze udają gałkę: reakcja jest natychmiastowa, a wychylenie rośnie z czasem, więc stuknięcie daje łagodny ruch.
local function go(c: number, t: number, r: number, dt: number): number
	if t == 0 then return if math.abs(c) < 0.05 then 0 else c * math.exp(-22 * dt) end if c * t < 0 then c = 0 end if math.abs(c) < 0.5 * math.abs(t) then c = 0.5 * t end return c + (t - c) * (1 - math.exp(-r * dt))
end
function Controls.read(s: any, dt: number): any
	s:pad(dt) local k = s.k s.lx = go(s.lx, (k.right or 0) - (k.left or 0), 10, dt) s.ly = go(s.ly, (k.up or 0) - (k.down or 0), 10, dt) s.tx = go(s.tx, (k.tright or 0) - (k.tleft or 0), 18, dt) s.ty = go(s.ty, (k.tup or 0) - (k.tdown or 0), 18, dt)
	local g, C, T, d, cv = s.gp, s.cam, s.throw, s.opt.deadzone, s.opt.curve local jump = s.enabled and s.edge s.edge = false local gx, gy = if g then g.cx else 0, if g then g.cy else 0
	local cam = { x = C.dx + gx * 420 * dt, y = C.dy + gy * 260 * dt, held = C.id ~= nil or gx ~= 0 or gy ~= 0 } C.dx = 0 C.dy = 0 if not s.enabled then return { lx = 0, ly = 0, rx = 0, ry = 0, crouch = 0, grabL = 0, grabR = 0, jumpPressed = false, cam = { x = 0, y = 0, held = false } } end T.t -= dt
	local sw = s.opt.stickSide == "right" local function best(ax: number, ay: number, p: any, bx: number, by: number): (number, number) local px, py = 0, 0 if p then px, py = shape(p.X, p.Y, math.max(d, 0.08), cv) end if hyp(px, py) > hyp(ax, ay) then ax = px ay = py end if hyp(bx, by) > hyp(ax, ay) then ax = bx ay = by end return math.clamp(ax, -1, 1), math.clamp(ay, -1, 1) end
	local ax, ay = 0, 0 local bx, by = 0, 0 if s.legs then ax, ay = shape(s.legs.x, s.legs.y, d, cv) if T.t > 0 and s.torso.id == nil then bx, by = shape(T.x, T.y, d, cv) else bx, by = shape(s.torso.x, s.torso.y, d, cv) end end
	local lx, ly = best(ax, ay, g and (if sw then g.t else g.l), s.lx, s.ly) local rx, ry = best(bx, by, g and (if sw then g.l else g.t), s.tx, s.ty) local function on(a: string): number return if k[a] or s.btn[a] ~= nil or (g and g[a]) then 1 else 0 end
	return { lx = lx, ly = ly, rx = rx, ry = ry, crouch = math.max(k.crouch or 0, if s.touchTorso then 1 else 0, if g then g.crouch else 0), grabL = on("handL"), grabR = on("handR"), jumpPressed = jump, cam = cam }
end
return Controls
