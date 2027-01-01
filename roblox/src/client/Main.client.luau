--!strict
-- Start gry u gracza: zapis, grafiki, świat, menu i główna pętla.
local t0 = os.clock()
local Players, RS, Run, Http = game:GetService("Players"), game:GetService("ReplicatedStorage"), game:GetService("RunService"), game:GetService("HttpService") local me = Players.LocalPlayer local pg = me:WaitForChild("PlayerGui")
pcall(function() game:GetService("StarterGui"):SetCoreGuiEnabled(Enum.CoreGuiType.All, false) end) pcall(function() (pg :: any).ScreenOrientation = Enum.ScreenOrientation.LandscapeSensor end) task.spawn(function() for _ = 1, 20 do if pcall(function() game:GetService("StarterGui"):SetCore("ResetButtonCallback", false) end) then break end task.wait(0.5) end end)
-- domyślny ekran ładowania Robloxa potrafi zostać pod naszym menu jako ciemne tło, więc wyłączamy go sami
pcall(function() game:GetService("ReplicatedFirst"):RemoveDefaultLoadingScreen() end)
local P = RS:WaitForChild("Peakline") local Dir = script.Parent local Kit, Ui = require(Dir:WaitForChild("Kit")) :: any, require(Dir:WaitForChild("Ui")) :: any Kit.fit(workspace.CurrentCamera.ViewportSize)
local Live = require(P:WaitForChild("view"):WaitForChild("Live")) :: any
local function sheets(ui: any) local J = Http:JSONDecode((ui:WaitForChild("map") :: any).Value) Kit.map = J.map or J Kit.drop = J.drop or {} Kit.sheet = function(p: any, m: any) local d = ui:FindFirstChild("ui" .. m[1]) :: any if d then p.ImageContent = d.TextureContent p.ImageRectOffset = Vector2.new(m[2], m[3]) p.ImageRectSize = Vector2.new(m[4], m[5]) end end end
Kit.map = {} Kit.drop = {} local loader = Ui.Loader.new(pg) loader:on("Wczytywanie") task.wait()
-- bez zgody na siatki gra nie ma z czego zbudować gór: zamiast białych klocków pokazujemy, co włączyć
local A = Live.found() if not A and not Live.allowed() then loader:stop("Gra potrzebuje jednej zgody", "W Roblox Studio otwórz: File → Experience Settings → Security, włącz „Allow Mesh / Image APIs”, zapisz i uruchom grę jeszcze raz.") repeat task.wait(15) A = Live.found() until A or Live.allowed() loader:on("Wczytywanie") end
-- gdy budowa się nie uda, ekran wczytywania mówi o tym wprost, a pełny błąd trafia do konsoli
local function try(f: () -> ()) local ok, e = xpcall(f, debug.traceback) if not ok then loader:stop("Nie udało się wczytać gry", "Zatrzymaj grę i uruchom ją jeszcze raz. Jeśli to się powtarza, treść błędu jest w oknie Output.") error(e, 0) end end
if A then sheets(A:WaitForChild("ui")) else try(function() A = Live.base(function(k, t) loader:set(k * 0.6, t) end, function(ui) sheets(ui) loader:on("Wczytywanie") end) end) end
-- przyciemnienie rogów pod napisami: okrąg, który od środka do brzegu znika
do local n = 64 local b = buffer.create(n * n * 4) for y = 0, n - 1 do for x = 0, n - 1 do local r = math.sqrt((x + 0.5 - n / 2) ^ 2 + (y + 0.5 - n / 2) ^ 2) / (n / 2) buffer.writeu32(b, (y * n + x) * 4, 0x00ffffff + math.floor(math.clamp(1 - r, 0, 1) * 255) * 0x1000000) end end local ok, im = pcall(function() return (require(P.view.Mesh) :: any).image("vig", n, n, b) end) if ok then Kit.vig = im.content end end
local save, JS = require(P.phys.save) :: any, require(P.phys.JS) :: any local profile = save.profile

-------------------------------------------------------------------- ZAPIS POSTĘPU
--- Tablice liczone od zera zamienia na listę `{ "#": [...] }`, żeby przetrwały JSON.
local function enc(v: any): any if type(v) ~= "table" then return if v ~= v or v == math.huge or v == -math.huge then nil else v end if JS.isArray(nil, v) then local o = {} for i = 0, v.length - 1 do local q = enc(v[i]) o[i + 1] = if q == nil then false else q end return { ["#"] = o } end local o = {} for k, q in v do o[tostring(k)] = enc(q) end return o end
local function dec(v: any): any if type(v) ~= "table" then return v end if type(v["#"]) == "table" then local o = { length = #v["#"] } :: any for i, q in v["#"] do o[i - 1] = dec(q) end return JS.arr(o) end local o = {} for k, q in v do o[k] = dec(q) end return o end
local net = RS:WaitForChild("PeaklineNet", 15) local stored = nil if net then local ok, t = pcall(function() return (net :: any).Load:InvokeServer() end) if ok and type(t) == "string" and t ~= "" then pcall(function() stored = dec(Http:JSONDecode(t)) end) end end
if stored then pcall(function() profile:load(stored) end) else profile.d.name = string.sub(me.DisplayName, 1, 16) end if profile.d.look.hair == nil then profile.d.look.hair = "none" end
local dirty = false profile.sink = function() dirty = true end task.spawn(function() while true do task.wait(4) if dirty and net then dirty = false pcall(function() (net :: any).Save:FireServer(Http:JSONEncode(enc(profile.d))) end) end end end)

-------------------------------------------------------------------- ŚWIAT I MENU
local Play, Controls, Sound = require(Dir.Play) :: any, require(Dir.Controls) :: any, require(Dir.Sound) :: any local input, audio = Controls.new(), Sound.new() audio:setVolume({ master = profile.d.settings.master, sfx = profile.d.settings.sfx }) Play.assets = A local trails = Play.trails()
local menu = Ui.new(pg, input, audio, trails, loader) local g = Play.new(input, audio, menu) menu.g = g menu:quality(g.quality) try(function() g:loadTrail(trails[1], function(k, t) loader:set(0.6 + k * 0.4, t) end) end) g:applyInput() menu.h:sticks() g:showMenu("main") menu:show("title") menu.ready = true while not Live.idle() do task.wait() end loader:off() print(string.format("PEAKLINE: gotowe po %.1f s (%s)", os.clock() - t0, table.concat(Live.times, ", ")))
local acc, n = 0, 0 local bad = 0
Run:BindToRenderStep("Peakline", Enum.RenderPriority.Camera.Value + 1, function(dt) local ok, e = xpcall(function() g:update(math.min(dt, 0.1)) end, debug.traceback) if not ok then bad += 1 if bad <= 5 then warn("PEAKLINE: " .. tostring(e)) end end acc += dt n += 1 if acc >= 0.5 then if profile.d.settings.fps then menu.h.fps.Text = `{math.round(n / acc)} kl./s` end acc = 0 n = 0 end end)
