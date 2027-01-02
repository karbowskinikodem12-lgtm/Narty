--!native
--!optimize 2
-- Pora dnia, pogoda, światło i mgła: te same klucze kolorów i wzory co w src/sky.js, przełożone na oświetlenie Robloxa.
local Lighting = game:GetService("Lighting") local V3 = Vector3.new local sin, cos, rad = math.sin, math.cos, math.rad
local Env = {} Env.__index = Env
local function lin(h: string): { number } local o = {} for i = 0, 2 do local v = (tonumber(string.sub(h, i * 2 + 1, i * 2 + 2), 16) :: number) / 255 o[i + 1] = if v <= 0.04045 then v / 12.92 else ((v + 0.055) / 1.055) ^ 2.4 end return o end
local function srgb(c: { number }, k: number?): Color3 local o = {} for i = 1, 3 do local v = math.clamp(c[i] * (k or 1), 0, 1) o[i] = if v <= 0.0031308 then v * 12.92 else 1.055 * v ^ (1 / 2.4) - 0.055 end return Color3.new(o[1], o[2], o[3]) end
local function mix(a, b, t) return { a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t } end
local function mul(a, k) return { a[1] * k, a[2] * k, a[3] * k } end
local function lerp(a: number, b: number, t: number): number return a + (b - a) * t end
local function sm(a: number, b: number, x: number): number local t = math.clamp((x - a) / (b - a), 0, 1) return t * t * (3 - 2 * t) end
local KEYS = {
	{ e = -12, top = lin("060b1c"), hor = lin("1a2745"), sun = lin("b4c6ee"), si = 1.25, sky = lin("46598a"), gnd = lin("2a3450"), ai = 0.95 },
	{ e = -4, top = lin("14224f"), hor = lin("a5627a"), sun = lin("93b0f0"), si = 0.12, sky = lin("5068a8"), gnd = lin("4c3f5c"), ai = 0.85 },
	{ e = 1, top = lin("2c4f96"), hor = lin("f09a62"), sun = lin("ff8b4a"), si = 1.3, sky = lin("7f94cf"), gnd = lin("9a7a7a"), ai = 0.95 },
	{ e = 8, top = lin("2f69b5"), hor = lin("f3cfa6"), sun = lin("ffc48a"), si = 3.0, sky = lin("8fb2ec"), gnd = lin("b5aaa4"), ai = 1.0 },
	{ e = 22, top = lin("2468bd"), hor = lin("b4d3ee"), sun = lin("fff6ea"), si = 3.7, sky = lin("a9c8f0"), gnd = lin("cdd5df"), ai = 1.12 },
}
local GREY_TOP, GREY_HOR, GREY_SUN, WHITE = lin("8c9cb0"), lin("c3ced9"), lin("dfe6ee"), { 1, 1, 1 }
local function one(class: string, parent: Instance): any local o = parent:FindFirstChildOfClass(class) if not o then o = Instance.new(class) o.Parent = parent end return o end
--- `W`: WEATHERS z data.js, `shared`: wspólny wiatr.
function Env.new(W: any, shared: any, quality: string?): any
	local s = setmetatable({ W = W, shared = shared, hour = 11, speed = 0, night = 0, w = table.clone(W.clear), target = W.clear, weatherId = "clear", dynamic = false, nextChange = 70, q = quality or "high", reach = 1, good = 60, clear = 0, valley = -200, light = 1, t = 0, next = 0, ct = 14, lat = 20 }, Env) :: any
	s.sun = { intensity = 3 } s.hemi = { intensity = 1 } s.atm = one("Atmosphere", Lighting) s.bloom = one("BloomEffect", Lighting) s.cc = one("ColorCorrectionEffect", Lighting) s.rays = one("SunRaysEffect", Lighting) local T = workspace:FindFirstChildOfClass("Terrain") if T then s.clouds = one("Clouds", T) end
	for _, d in Lighting:GetChildren() do if d:IsA("DepthOfFieldEffect") then d.Enabled = false end end Lighting.GlobalShadows = true Lighting.ShadowSoftness = 0.12 Lighting.EnvironmentDiffuseScale = 0.55 Lighting.EnvironmentSpecularScale = 1 s.bloom.Intensity = 0.35 s.bloom.Size = 16 s.bloom.Threshold = 1.6 return s
end
-- Roblox na niższych poziomach nie rysuje dalekich części, więc góry kończyły się uciętą krawędzią. Mgła w oddali zakrywa to miejsce; każdy poziom odsuwa ją dalej.
-- Dla poziomów 1–4: gęstość powietrza i zamglenie nieba przy horyzoncie.
local LEVEL = { low = 1, medium = 2, high = 3, ultra = 4 } local DENS, HAZE = { 0.28, 0.2, 0.11, 0 }, { 2.2, 1.4, 0.5, 0 }
-- na otwartej mapie widać góry oddalone o kilka kilometrów, więc powietrze jest rzadsze; `map`: miniatura masywu
local DENS_OPEN, HAZE_OPEN = { 0.27, 0.17, 0.085, 0.04 }, { 2, 1.2, 0.6, 0.35 }
-- poświata, promienie i kontrast dla poziomów 1–4
local GLOW, WIDE, SHAFT, PUNCH = { 0.25, 0.32, 0.4, 0.55 }, { 12, 16, 20, 28 }, { 0, 0.05, 0.09, 0.15 }, { 0, 0, 0.01, 0.03 }
local Saved: any = nil pcall(function() Saved = (UserSettings() :: any):GetService("UserGameSettings") end)
--- Do którego poziomu sięga teraz obraz: ustawienie gry, suwak grafiki Robloxa, a przy suwaku automatycznym płynność (Roblox zaczyna wtedy od krótkiego zasięgu i wydłuża go stopniowo).
local function reach(s, dt: number): number
	local top = LEVEL[s.q] or 3 local n = 0 pcall(function() n = Saved.SavedQualityLevel.Value end) s.good += ((if dt > 0 then 1 / dt else 60) - s.good) * math.min(1, dt * 0.7)
	if n > 0 then s.reach = math.min(top, if n <= 2 then 1 elseif n <= 5 then 2 elseif n <= 7 then 3 else 4) else s.reach = math.clamp(s.reach + (if s.good > 50 then dt / 9 elseif s.good < 32 then -dt / 5 else 0), 1, top) end return s.reach
end
local function at(L: { number }, v: number): number local i = math.clamp(v // 1, 1, 3) return lerp(L[i], L[i + 1], v - i) end
--- Powietrze dla obrazu dalekich gór przy pogodnym niebie: barwa przy horyzoncie i poświata słońca podzielone przez światło, jakie dostaje płaski śnieg (obraz i tak oświetli Roblox), kierunek słońca, gęstość i mgła doliny od wysokości `y`.
function Env.air(hour: number, y: number): any
	local f = (hour - 7) / 10 local el = if hour > 5 and hour < 19 then sin(f * math.pi) * 34 else -30 local E = math.clamp(el, -12, 22) local i = 1 while i < 4 and KEYS[i + 1].e < E do i += 1 end local A, B = KEYS[i], KEYS[i + 1] local k = math.clamp((E - A.e) / (B.e - A.e), 0, 1)
	local night, moon = 1 - sm(-7, 1.5, el), el < -4 local er, az = rad(math.max(el, -14)), lerp(-1.05, 1.05, math.clamp(f, 0, 1)) local d = if moon then V3(-0.42, 0.5, -0.76).Unit else V3(sin(az) * cos(er), sin(er), -cos(az) * cos(er) * 0.8).Unit
	local li, hi = lerp(A.si, B.si, k) * sm(0, 2.2, math.abs(el + 4)), lerp(A.ai, B.ai, k) * 1.25 local hor, sky, sun = mix(A.hor, B.hor, k), mix(A.sky, B.sky, k), mix(A.sun, B.sun, k) local c, g = {}, {} for q = 1, 3 do local flat = math.max(0.05, (sun[q] * li * math.max(0.12, d.Y) + sky[q] * hi) / math.pi) c[q] = math.min(1, hor[q] / flat) g[q] = sun[q] * li * 0.12 / flat * (1 - night * 0.7) end
	return { col = V3(c[1], c[2], c[3]), sun = V3(g[1], g[2], g[3]), dir = d, y = y, d = 0.00019, h = lerp(0.0005, 0.0012, sm(20, 6, el) * (1 - night)) * lerp(1, 0.6, night) }
end
function Env.set(s, hour, weather, instant) s.hour = hour s:setWeather(weather, instant ~= false) s.next = 0 s.ct = nil end
function Env.setWeather(s, id, instant) s.weatherId = id s.target = s.W[id] if instant then for k, v in s.target do s.w[k] = v end end end
function Env.autoWeather(s, dt): any s.nextChange -= dt if s.nextChange > 0 then return nil end s.nextChange = 55 + math.random() * 60 local o = {} for _, k in { "clear", "clear", "cloudy", "snow", "fog", "blizzard" } do if k ~= s.weatherId then o[#o + 1] = k end end s:setWeather(o[math.random(#o)], false) return s.target.name end
--- Ustawia zegar i szerokość geograficzną tak, żeby słońce (albo księżyc) stało tam, gdzie w grze internetowej.
local function aim(s, d: Vector3, moon: boolean)
	local function err(ct: number, lat: number): number Lighting.ClockTime = ct % 24 Lighting.GeographicLatitude = math.clamp(lat, -90, 90) local v = if moon then Lighting:GetMoonDirection() else Lighting:GetSunDirection() return (v - d).Magnitude end
	local ct, lat, best = s.ct, s.lat, 1e9 if not ct then for q = if moon then 18 else 6, if moon then 30 else 18 do for l = -75, 75, 15 do local e = err(q, l) if e < best then best = e ct = q lat = l end end end else best = err(ct, lat) end
	local a, b = if s.ct then 0.1 else 0.5, if s.ct then 1.5 else 8 for _ = 1, if s.ct then 6 else 12 do for _, q in { { a, 0 }, { -a, 0 }, { 0, b }, { 0, -b } } do local e = err(ct + q[1], lat + q[2]) if e < best then best = e ct += q[1] lat += q[2] end end a *= 0.6 b *= 0.6 end
	s.ct = ct s.lat = lat Lighting.ClockTime = ct % 24 Lighting.GeographicLatitude = math.clamp(lat, -90, 90)
end
function Env.update(s, dt, focus, cam)
	s.t += dt s.hour = (s.hour + dt * s.speed) % 24 local w, t = s.w, s.target local q = 1 - math.exp(-0.22 * dt) for _, k in { "cloud", "snow", "fog", "wind", "sun", "amb" } do w[k] += (t[k] - w[k]) * q end s.shared.uWind.value = w.wind
	local lv = reach(s, dt) if s.t < s.next then return end s.next = s.t + 0.25
	local f = (s.hour - 7) / 10 local el = if s.hour > 5 and s.hour < 19 then sin(f * math.pi) * 34 else -30 local E = math.clamp(el, -12, 22) local i = 1 while i < 4 and KEYS[i + 1].e < E do i += 1 end local A, B = KEYS[i], KEYS[i + 1] local k = math.clamp((E - A.e) / (B.e - A.e), 0, 1)
	local night, moon = 1 - sm(-7, 1.5, el), el < -4 s.night = night local er, az = rad(math.max(el, -14)), lerp(-1.05, 1.05, math.clamp(f, 0, 1)) local d = if moon then V3(-0.42, 0.5, -0.76).Unit else V3(sin(az) * cos(er), sin(er), -cos(az) * cos(er) * 0.8).Unit s.dir = d aim(s, d, moon)
	local grey, dark = sm(0.35, 0.95, w.cloud), lerp(1, 0.1, night) local hor = mix(mix(A.hor, B.hor, k), mul(GREY_HOR, dark), grey * 0.8) local top = mix(mix(A.top, B.top, k), mul(GREY_TOP, dark), grey * 0.85) local sunC = mix(mix(A.sun, B.sun, k), GREY_SUN, grey * 0.6)
	local li = lerp(A.si, B.si, k) * lerp(1, w.sun, if night > 0.5 then 0.6 else 1) * sm(0, 2.2, math.abs(el + 4)) local sky = mix(mix(A.sky, B.sky, k), mul(GREY_HOR, lerp(1, 0.25, night)), grey * 0.6) local hi = lerp(A.ai, B.ai, k) * w.amb * lerp(1, 1.35, grey * (1 - night)) * 1.25
	s.sun.intensity = li s.hemi.intensity = hi s.light = lerp(1, 0.2, night) * lerp(1, 0.8, grey) s.grey = grey s.hor = hor s.top = top
	Lighting.Brightness = li * 0.86 Lighting.ColorShift_Top = srgb(mul(sunC, 0.42)) Lighting.OutdoorAmbient = srgb(mul(mix(sky, mix(A.gnd, B.gnd, k), 0.35), 0.47 * hi)) Lighting.Ambient = srgb(mul(mix(A.gnd, B.gnd, k), 0.3 * hi)) Lighting.ExposureCompensation = lerp(lerp(0.05, -0.28, sm(8, 30, el)), 0.6, night)
	local fog = w.fog * (1 - (s.clear or 0)) local thick = math.clamp(fog / 0.0085, 0, 1) s.atm.Color = srgb(hor) s.atm.Decay = srgb(mix(hor, top, 0.35)) s.atm.Density = if s.map then 0.3 elseif s.open then math.max(lerp(0.03, 0.62, thick ^ 0.55), at(DENS_OPEN, lv)) else math.max(lerp(0.075, 0.62, thick ^ 0.55), at(DENS, lv)) s.atm.Offset = lerp(0.12, 0, thick) s.atm.Haze = math.max(lerp(0.35, 7, thick ^ 0.6), if s.map then 1.1 else at(if s.open then HAZE_OPEN else HAZE, lv)) s.atm.Glare = (1 - grey) * (1 - night) * 0.12
	if s.clouds then s.clouds.Cover = lerp(0.34, 0.95, w.cloud) s.clouds.Density = lerp(0.16, 0.85, w.cloud) s.clouds.Color = srgb(mix(hor, WHITE, 0.55 * (1 - night)), lerp(1, 0.5, night)) end
	s.cc.Saturation = lerp(0.06, -0.06, grey) local top = LEVEL[s.q] or 3 s.cc.Contrast = lerp(0.06, 0.02, grey) + PUNCH[top] s.bloom.Intensity = GLOW[top] s.bloom.Size = WIDE[top] s.bloom.Threshold = if top == 4 then 1.45 else 1.6
	-- im niżej słońce i czystsze niebo, tym mocniejsze promienie
	local sun = (1 - night) * (1 - sm(0.3, 0.8, w.cloud)) * sm(-1, 3, el) * lerp(1.5, 0.85, sm(6, 30, el)) s.shine = sun * (1 - thick * 0.5) s.sunCol = srgb(mix(sunC, WHITE, 0.25)) s.rays.Intensity = SHAFT[top] * sun s.rays.Spread = lerp(0.7, 1, sm(1, 4, top)) s.rays.Enabled = top > 1 and sun > 0.02 s.snowCol = srgb(mix(mul(hor, 1), WHITE, 0.72), lerp(1, 0.75, night)) s.fogCol = srgb(hor)
end
return Env
