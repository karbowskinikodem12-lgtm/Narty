-- Ta sama gra uruchomiona krok po kroku w trybie edycji (do zdjęć i pomiarów). {start="trickpark", mode="park"} → {step=sekundy, lean=…} → {stop=true}. `stop` przywraca światło, kamerę i usuwa wszystko, co powstało.
local opt = ... local RS, L = game:GetService("ReplicatedStorage"), game:GetService("Lighting") _G.PL = _G.PL or {} local S = _G.PL local o = {}
local PROPS = { "ClockTime", "GeographicLatitude", "Brightness", "ColorShift_Top", "ColorShift_Bottom", "OutdoorAmbient", "Ambient", "ExposureCompensation", "GlobalShadows", "ShadowSoftness", "EnvironmentDiffuseScale", "EnvironmentSpecularScale", "FogEnd", "FogStart", "FogColor" }
local FX = { Atmosphere = { "Color", "Decay", "Density", "Offset", "Haze", "Glare" }, BloomEffect = { "Intensity", "Size", "Threshold", "Enabled" }, SunRaysEffect = { "Intensity", "Spread", "Enabled" }, ColorCorrectionEffect = { "Saturation", "Contrast", "TintColor", "Enabled" }, DepthOfFieldEffect = { "Enabled" } }
local function places(): { Instance } return { workspace, L, workspace.Terrain, RS } end
if opt.start then
	if S.g then return "już działa" end S.old = {} S.kids = {} for _, k in PROPS do S.old[k] = (L :: any)[k] end S.fx = {} for _, c in L:GetChildren() do local P = FX[c.ClassName] if P then local q = {} for _, k in P do q[k] = (c :: any)[k] end S.fx[c] = q end end for _, p in places() do for _, c in p:GetChildren() do S.kids[c] = true end end local cam = workspace.CurrentCamera S.cam = { cam.CameraType, cam.CFrame, cam.FieldOfView, cam.Focus }
	local C = game:GetService("StarterPlayer").StarterPlayerScripts.Peakline local Live, Play, Controls = require(RS.Peakline.view.Live), require(C.Play), require(C.Controls) local t0 = os.clock()
	Play.assets = Live.base(function(_, t) o[#o + 1] = string.format("%.2f s %s", os.clock() - t0, t) end, function() end) o[#o + 1] = string.format("%.2f s części wspólne", os.clock() - t0) local log = {} S.log = log
	local ui = setmetatable({}, { __index = function(_, k) return function(_, a, b) if k == "fade" or k == "cut" then if a then a() end return end if k ~= "hud" and k ~= "trickLive" then log[#log + 1] = k .. " " .. tostring(if type(a) == "table" then a.title or a.name or "t" else a) end end end }) local quiet = setmetatable({}, { __index = function() return function() end end })
	local inp = Controls.new() S.ctl = {} inp.read = function(s) local r = { lx = 0, ly = 0, rx = 0, ry = 0, crouch = 0, grabL = 0, grabR = 0, jumpPressed = false, cam = { x = 0, y = 0, held = false } } if s.enabled then for k, v in S.ctl do (r :: any)[k] = v end end return r end
	local g = Play.new(inp, quiet, ui) S.g = g t0 = os.clock() g:loadTrail(opt.start) o[#o + 1] = string.format("%.2f s trasa", os.clock() - t0) g:start({ mode = opt.mode or "park", trail = opt.start, hour = opt.hour, weather = opt.weather }) S.Play = Play S.Live = Live
end
local g = S.g
if opt.step and g then
	S.ctl = opt.ctl or {} local n, top, worst, sum = math.floor(opt.step * 60), 0, 0, 0 for i = 1, n do local t = os.clock() g:update(1 / 60) local e = (os.clock() - t) * 1000 sum += e worst = math.max(worst, e) top = math.max(top, g.player.kmh) if i % 20 == 0 then task.wait() end end
	local p = g.player.pos o[#o + 1] = string.format("%s: %.2f ms/klatkę, najwięcej %.1f, prędkość %.0f (max %.0f) km/h, pozycja %.0f %.0f %.0f, w powietrzu %s", g.state, sum / n, worst, g.player.kmh, top, p.x, p.y, p.z, tostring(g.player.air)) o[#o + 1] = table.concat(S.log, " | "):sub(1, 300) table.clear(S.log)
end
if opt.menu and g then g:showMenu(opt.menu) end
if opt.look then workspace.CurrentCamera.CFrame = CFrame.lookAt(Vector3.new(table.unpack(opt.look, 1, 3)), Vector3.new(table.unpack(opt.look, 4, 6))) end
if opt.stop then
	for _, p in places() do for _, c in p:GetChildren() do if S.kids and not S.kids[c] and not c:IsA("Camera") and c.Name ~= "Peakline" and c.Name ~= "PeaklineData" then c:Destroy() end end end for k, v in S.old or {} do (L :: any)[k] = v end for c, q in S.fx or {} do for k, v in q do (c :: any)[k] = v end end
	if S.cam then local c = workspace.CurrentCamera c.CameraType = S.cam[1] c.CFrame = S.cam[2] c.FieldOfView = S.cam[3] c.Focus = S.cam[4] end if S.Live then S.Live.keep = {} end _G.PL = nil o[#o + 1] = "sprzątnięte"
end
return table.concat(o, "\n")
