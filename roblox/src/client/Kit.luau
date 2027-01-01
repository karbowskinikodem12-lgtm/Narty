--!strict
-- Klocki interfejsu w stylu PEAKLINE. Wszystkie wymiary podaje się w pikselach projektu 1280 × 720, a `Kit.S` przelicza je na ekran gracza.
local Text = game:GetService("TextService") local Tween = game:GetService("TweenService")
local Kit = { S = 1, W = 1280, H = 720, hover = nil :: any, click = nil :: any, sheet = nil :: any, map = {} :: any } local rgb = Color3.fromRGB
local C = { k = rgb(7, 9, 13), k2 = rgb(16, 21, 28), k3 = rgb(26, 33, 43), w = rgb(255, 255, 255), ice = rgb(143, 216, 255), iced = rgb(63, 178, 238), g1 = rgb(238, 242, 246), g2 = rgb(195, 204, 214), g3 = rgb(147, 160, 174), g4 = rgb(93, 105, 118), gold = rgb(240, 192, 74), bad = rgb(255, 107, 107), ok = rgb(127, 227, 180), glass = rgb(9, 12, 17), bar = rgb(11, 15, 21), blue = rgb(13, 110, 168), dim = rgb(60, 71, 83) } Kit.C = C
local FAM = "rbxasset://fonts/families/RobotoCondensed.json" local W, ST = Enum.FontWeight, Enum.FontStyle
local FONT = { n = Font.new(FAM, W.Regular), b = Font.new(FAM, W.Bold), i = Font.new(FAM, W.Bold, ST.Italic) } Kit.FONT = FONT
local function px(v: number): number return math.round(v * Kit.S) end Kit.px = px
--- Skala do wielkości okna: na małym ekranie litery nie robią się nieczytelne, a menu da się przewijać.
function Kit.fit(v: Vector2) Kit.S = math.clamp(math.min(v.Y / 720, v.X / 1120), 0.72, 1.6) Kit.W = v.X / Kit.S Kit.H = v.Y / Kit.S end
local function hex(h: any): Color3 return if typeof(h) == "Color3" then h elseif type(h) == "string" then Color3.fromHex(h) else C.w end Kit.hex = hex
--- Wymiar: liczba to piksele projektu, "f" cała szerokość, nil dopasowanie do zawartości, {skala, piksele} własny.
local function dim(v: any): UDim if v == nil then return UDim.new(0, 0) elseif v == "f" then return UDim.new(1, 0) elseif type(v) == "table" then return UDim.new(v[1], px(v[2])) end return UDim.new(0, px(v)) end
local AX, AY = { [0] = Enum.HorizontalAlignment.Left, Enum.HorizontalAlignment.Right, [0.5] = Enum.HorizontalAlignment.Center }, { [0] = Enum.VerticalAlignment.Top, Enum.VerticalAlignment.Bottom, [0.5] = Enum.VerticalAlignment.Center }
local function grad(parent: GuiObject, rot: number, a: { { number } }, col: ColorSequence?) local g = Instance.new("UIGradient") g.Rotation = rot local K = {} for _, q in a do K[#K + 1] = NumberSequenceKeypoint.new(q[1], 1 - q[2]) end g.Transparency = NumberSequence.new(K) if col then g.Color = col end g.Parent = parent return g end Kit.grad = grad
local function base(p: any, o: any)
	p.Size = UDim2.new(dim(o.w), dim(o.h)) p.AutomaticSize = if o.w == nil and o.h == nil then Enum.AutomaticSize.XY elseif o.w == nil then Enum.AutomaticSize.X elseif o.h == nil then Enum.AutomaticSize.Y else Enum.AutomaticSize.None
	p.BorderSizePixel = 0 if o.pos then p.Position = UDim2.new(o.pos[1], px(o.pos[2]), o.pos[3], px(o.pos[4])) end if o.at then p.AnchorPoint = Vector2.new(o.at[1], o.at[2]) end if o.z then p.ZIndex = o.z end if o.name then p.Name = o.name end if o.hide then p.Visible = false end if o.rot then p.Rotation = o.rot end
	if o.bg then p.BackgroundColor3 = o.bg p.BackgroundTransparency = 1 - (o.a or 1) else p.BackgroundTransparency = 1 end
	if o.flex then local f = Instance.new("UIFlexItem") f.FlexMode = if o.flex == "shrink" then Enum.UIFlexMode.Shrink else Enum.UIFlexMode.Fill f.Parent = p end if o.max or o.minh then local c = Instance.new("UISizeConstraint") if o.max then c.MaxSize = Vector2.new(px(o.max), math.huge) end if o.minh then c.MinSize = Vector2.new(0, px(o.minh)) end c.Parent = p end
	if o.round then local c = Instance.new("UICorner") c.CornerRadius = if o.round == 1 then UDim.new(0.5, 0) else UDim.new(0, px(o.round)) c.Parent = p end
	if o.line then local l = Instance.new("UIStroke") l.ApplyStrokeMode = Enum.ApplyStrokeMode.Border l.Color = o.line[1] l.Transparency = 1 - (o.line[2] or 1) l.Thickness = math.max(1, px(o.line[3] or 1)) l.Parent = p end
end
local function kids(p: any, o: any) for i, k in o do if type(i) == "number" and k then k.LayoutOrder = i k.Parent = p end end end
--- Pudełko. `row`/`col` układa dzieci po kolei, `gap` to odstęp, `pad` margines wewnętrzny {góra, prawo, dół, lewo}, `press` robi z niego przycisk.
function Kit.box(o: any): any
	local p: any = Instance.new(if o.scroll then "ScrollingFrame" elseif o.press or o.btn then "TextButton" else "Frame") if o.press or o.btn then p.Text = "" p.AutoButtonColor = false end base(p, o) if o.clip then p.ClipsDescendants = true end
	if o.scroll then p.CanvasSize = UDim2.new() p.AutomaticCanvasSize = if o.scroll == "x" then Enum.AutomaticSize.X else Enum.AutomaticSize.Y p.ScrollingDirection = if o.scroll == "x" then Enum.ScrollingDirection.X else Enum.ScrollingDirection.Y p.ScrollBarThickness = px(if o.bar == false then 0 else 5) p.ScrollBarImageColor3 = C.w p.ScrollBarImageTransparency = 0.55 p.ElasticBehavior = Enum.ElasticBehavior.WhenScrollable p.Selectable = false p:SetAttribute("scroll", true) end
	if o.row or o.col then
		local l = Instance.new("UIListLayout") l.SortOrder = Enum.SortOrder.LayoutOrder l.FillDirection = if o.row then Enum.FillDirection.Horizontal else Enum.FillDirection.Vertical l.Padding = UDim.new(0, px(o.gap or 0)) l.HorizontalAlignment = AX[o.ax or 0] l.VerticalAlignment = AY[o.ay or 0] l.Wraps = o.wrap == true
		if o.fillx then l.HorizontalFlex = Enum.UIFlexAlignment.Fill end if o.space then if o.row then l.HorizontalFlex = Enum.UIFlexAlignment.SpaceBetween else l.VerticalFlex = Enum.UIFlexAlignment.SpaceBetween end end if o.stretch then l.ItemLineAlignment = Enum.ItemLineAlignment.Stretch end l.Parent = p
	elseif o.grid then local l = Instance.new("UIGridLayout") l.SortOrder = Enum.SortOrder.LayoutOrder local n = o.grid[1] local g = px(o.gap or 0) l.CellPadding = UDim2.fromOffset(g, g) l.CellSize = UDim2.new(1 / n, -math.ceil(g * (n - 1) / n + 0.01), 0, px(o.grid[2])) l.FillDirectionMaxCells = n l.Parent = p end
	local q = o.pad if q then if type(q) == "number" then q = { q, q, q, q } end local u = Instance.new("UIPadding") u.PaddingTop = UDim.new(0, px(q[1])) u.PaddingRight = UDim.new(0, px(q[2])) u.PaddingBottom = UDim.new(0, px(q[3] or q[1])) u.PaddingLeft = UDim.new(0, px(q[4] or q[2])) u.Parent = p end
	kids(p, o)
	if o.press or o.btn then
		if o.off then p.Active = false p.Selectable = false p.Interactable = false else
			local n = 0 local function hot(d: number) n = math.max(0, n + d) if o.hot then o.hot(n > 0, p) end end p.MouseEnter:Connect(function() if Kit.hover then Kit.hover() end hot(1) end) p.MouseLeave:Connect(function() hot(-1) end) p.SelectionGained:Connect(function() hot(1) end) p.SelectionLost:Connect(function() hot(-1) end)
			if o.press then p.Activated:Connect(function() if Kit.click and not o.quiet then Kit.click() end o.press() end) end end
	end
	return p
end
--- Napis. `f`: "n" zwykły, "b" gruby, "i" gruby pochyły. Wielkość jak w CSS gry.
function Kit.text(t: string, size: number, o: any?): any
	local q: any = o or {} local p = Instance.new("TextLabel") local s = size * 1.1 * Kit.S base(p, q) p.FontFace = (FONT :: any)[q.f or "n"] p.TextColor3 = q.c or C.w p.RichText = q.rich == true p.Text = t p.TextWrapped = q.wrap == true p.TextXAlignment = if q.x == 0.5 then Enum.TextXAlignment.Center elseif q.x == 1 then Enum.TextXAlignment.Right else Enum.TextXAlignment.Left p.TextYAlignment = if q.y == 0 then Enum.TextYAlignment.Top elseif q.y == 1 then Enum.TextYAlignment.Bottom else Enum.TextYAlignment.Center
	if q.lh then p.LineHeight = q.lh end if q.cut then p.TextTruncate = Enum.TextTruncate.AtEnd end if q.sh then p.TextStrokeColor3 = C.k p.TextStrokeTransparency = 1 - q.sh end
	if s > 100 then local u = Instance.new("UIScale") u.Scale = s / 100 u.Parent = p p.TextSize = 100 p.Size = UDim2.new(p.Size.X.Scale * 100 / s, p.Size.X.Offset * 100 / s, p.Size.Y.Scale * 100 / s, p.Size.Y.Offset * 100 / s) else p.TextSize = math.max(8, math.round(s)) end return p
end
--- Akapit zajmujący całą szerokość rodzica.
function Kit.para(t: string, size: number, o: any?): any local q: any = o or {} q.w = q.w or "f" q.wrap = true q.y = 0 q.lh = q.lh or 1.08 return Kit.text(t, size, q) end
--- Grafika z arkusza interfejsu (logo, ikony, mapki, rysunki). Gdy arkusza nie ma, zostaje puste miejsce.
function Kit.pic(name: string, w: number, h: number, o: any?): any
	local q: any = o or {} q.w = w q.h = h local p = Instance.new("ImageLabel") :: any base(p, q) p.ScaleType = Enum.ScaleType.Fit p.ImageColor3 = q.c or C.w local m = Kit.map[name] if m and Kit.sheet then Kit.sheet(p, m) end return p
end
--- Wielkie litery razem z polskimi.
local BIG = { ["ą"] = "Ą", ["ć"] = "Ć", ["ę"] = "Ę", ["ł"] = "Ł", ["ń"] = "Ń", ["ó"] = "Ó", ["ś"] = "Ś", ["ź"] = "Ź", ["ż"] = "Ż" }
function Kit.upper(s: string): string return (string.gsub(string.upper(s), "[\196\195\197][\128-\191]", BIG)) end
--- Obrazek przedmiotu ze sklepu.
function Kit.item(set: any, w: number, h: number, o: any?): any local q: any = o or {} q.w = w q.h = h local p = Instance.new("ImageLabel") base(p, q) p.ScaleType = Enum.ScaleType.Fit if set then set(p) end return p end
--- Ścięta prawa krawędź: wąska ramka z gradientem przeciętym po przekątnej.
function Kit.cap(w: number, h: number, col: Color3, a: number?): any local p = Kit.box({ w = w, h = h, bg = col, a = 1, name = "cap" }) local v = a or 1 grad(p, math.deg(math.atan2(w, h)), { { 0, v }, { 0.47, v }, { 0.53, 0 }, { 1, 0 } }) return p end
--- Duży przycisk ze ściętym bokiem.
function Kit.cta(t: string, press: () -> (), off: any?): any
	local bg = if off then rgb(57, 67, 79) else C.w local body = Kit.box({ h = 54, bg = bg, row = true, ay = 0.5, pad = { 0, 22, 0, 26 }, Kit.text(t, 26, { f = "i", c = if off then rgb(170, 180, 191) else C.k }) }) local cap = Kit.cap(18, 54, bg)
	return Kit.box({ name = "cta", h = 54, row = true, press = press, off = off, hot = function(on) local c = if on then C.ice else C.w body.BackgroundColor3 = c cap.BackgroundColor3 = c end, body, cap })
end
--- Zwykły przycisk z ramką; `on` zaznacza wybraną możliwość.
function Kit.opt(t: string, on: any, press: () -> (), o: any?): any
	local q: any = o or {} local l = Kit.text(t, q.size or 18, { f = "b", c = if on then C.k else q.c or C.w }) local h = q.h or 42
	return Kit.box({ name = "opt", h = h, w = q.w, row = true, ay = 0.5, ax = 0.5, pad = { 0, q.px or 14 }, bg = if on then C.w else C.k, a = if on then 1 else 0.01, line = { C.w, if on then 1 else 0.2 }, press = press, off = q.off, hot = function(h2, p) if not on then p.UIStroke.Transparency = if h2 then 0 else 0.8 end end, l })
end
--- Kreska pod napisem, zawsze tak szeroka jak on (`add`: o ile szersza). Szerokość „na całość” w pudełku dopasowanym do treści rozciągała się na cały ekran.
function Kit.under(l: any, h: number, show: boolean?, add: number?): any
	local u = Kit.box({ w = 0, h = h, bg = C.ice, a = if show == false then 0 else 1 }) local function fit() u.Size = UDim2.fromOffset(l.AbsoluteSize.X + px(add or 0), math.max(1, px(h))) end
	l:GetPropertyChangedSignal("AbsoluteSize"):Connect(fit) task.defer(fit) return u
end
--- Wiersz z podkreśleniem.
function Kit.rule(a: number?): any return Kit.box({ w = "f", h = { 0, 1 }, bg = C.w, a = a or 0.13 }) end
--- Pasek postępu; `k` od 0 do 1.
function Kit.bar(k: number, h: number, o: any?): any local q: any = o or {} return Kit.box({ w = q.w or "f", h = h, bg = C.w, a = q.a or 0.14, flex = q.flex, Kit.box({ name = "fill", w = { math.clamp(k, 0, 1), 0 }, h = "f", bg = q.c or C.ice }) }) end
function Kit.dot(c: any, s: number?): any local d = s or 11 return Kit.box({ w = d, h = d, bg = hex(c), round = 1, line = { C.w, 1, 1.5 } }) end
function Kit.coin(s: number?): any local d = s or 16 return Kit.box({ w = d, h = d, Kit.box({ w = d * 0.62, h = d * 0.62, bg = C.gold, rot = 45, pos = { 0.5, 0, 0.5, 0 }, at = { 0.5, 0.5 }, line = { rgb(250, 225, 165), 1, 1 } }) }) end
function Kit.tween(p: any, t: number, goal: any, style: Enum.EasingStyle?): Tween local w = Tween:Create(p, TweenInfo.new(t, style or Enum.EasingStyle.Quint, Enum.EasingDirection.Out), goal) w:Play() return w end
--- Szerokość napisu w pikselach projektu.
function Kit.width(t: string, size: number, f: string): number local p = Instance.new("GetTextBoundsParams") p.Text = t p.Font = (FONT :: any)[f] p.Size = math.min(100, size * 1.1 * Kit.S) p.Width = 4000 local ok, v = pcall(function() return Text:GetTextBoundsAsync(p) end) return if ok then v.X / Kit.S else #t * size * 0.5 end
return Kit
