--!strict
-- Dźwięk z plików, które każdy gracz ma już w Robloxie. Szum wiatru przepuszczony przez filtry daje ślizg, krawędzie i pęd powietrza; zmiany głośności i wysokości są takie jak w grze internetowej.
local Root = game:GetService("SoundService") local S = "rbxasset://sounds/"
local Sound = {} Sound.__index = Sound
local function sat(v: number): number return math.clamp(v, 0, 1) end
--- Warstwy ciągłe: [dźwięk, częstotliwość filtru, rodzaj, dobroć].
local LAYERS: { [string]: { any } } = { glide = { "action_falling.ogg", 700, "Bandpass", 0.6 }, carve = { "action_falling.ogg", 2300, "Bandpass", 1.1 }, wind = { "action_falling.ogg", 420, "Lowpass12dB", 0.7 }, high = { "action_falling.ogg", 2600, "Bandpass", 0.7 } }
function Sound.new(): any
	local f = Instance.new("Folder") f.Name = "PeaklineSound" f.Parent = Root local s = setmetatable({ f = f, vol = { master = 0.8, sfx = 0.9 }, lay = {}, t = 0, pool = {}, passT = 0 }, Sound) :: any return s
end
--- Pierwsze uruchomienie: buduje warstwy. Gdyby filtrów nie było, zostają zwykłe dźwięki bez filtru.
function Sound.start(s: any)
	if s.on then return end s.on = true local ok, out = pcall(function() local o = Instance.new("AudioDeviceOutput") o.Parent = s.f return o end)
	local function wire(a: Instance, b: Instance) local w = Instance.new("Wire") w.SourceInstance = a w.TargetInstance = b w.Parent = a end
	for k, d in LAYERS do
		local good = ok and pcall(function()
			local p, fl, fa = Instance.new("AudioPlayer"), Instance.new("AudioFilter"), Instance.new("AudioFader") p.Asset = S .. d[1] p.Looping = true p.Volume = 1 fl.FilterType = (Enum.AudioFilterType :: any)[d[3]] fl.Frequency = d[2] fl.Q = d[4] fa.Volume = 0 p.Parent = s.f fl.Parent = s.f fa.Parent = s.f wire(p, fl) wire(fl, fa) wire(fa, out) p:Play() s.lay[k] = { set = function(v: number, hz: number) fa.Volume = v fl.Frequency = math.clamp(hz, 20, 20000) end }
		end)
		if not good then local q = Instance.new("Sound") q.SoundId = S .. d[1] q.Looped = true q.Volume = 0 q.Parent = s.f q:Play() s.lay[k] = { set = function(v: number, hz: number) q.Volume = v q.PlaybackSpeed = math.clamp(hz / d[2], 0.4, 2.5) end } end
	end
end
function Sound.setVolume(s: any, v: any) for k, x in v do s.vol[k] = x end end
function Sound.playSong(_s: any) end
function Sound.play(s: any, file: string, vol: number, speed: number?, from: number?)
	if not s.on then return end local n = s.n or 0 s.n = (n + 1) % 14 local q = s.pool[n] if not q then q = Instance.new("Sound") q.Parent = s.f s.pool[n] = q end q:Stop() q.SoundId = S .. file q.Volume = vol * s.vol.master * s.vol.sfx q.PlaybackSpeed = speed or 1 q.TimePosition = from or 0 q:Play()
end
function Sound.update(s: any, dt: number, q: any)
	if not s.on then return end s.t += dt local t, M = s.t, s.vol.master * s.vol.sfx local sp = sat(q.speed / 36) local k = q.g or {} local pw, ic, ru = k.pw or 0, k.ic or 0, k.ru or 0 local g = q.riding and not q.air
	s.lay.glide.set(if g then sp ^ 0.7 * 0.5 * (1 - 0.25 * pw + 0.3 * ic) * (1 + ru * 0.7 * math.sin(t * (19 + sp * 30)) * math.sin(t * 7.3)) * M else 0, (380 + sp * 1300) * (1 - 0.5 * pw + 0.9 * ic))
	local c = if g then sat(q.edge * 1.1 + q.slip * 2.2 + q.brake * 1.3) * sat(q.speed / 9) else 0 s.lay.carve.set(c * 0.8 * (1 - 0.55 * pw + 0.35 * ic) * M, (1500 + q.edge * 1500 + q.brake * 700) * (1 - 0.6 * pw + 0.7 * ic))
	local gust = 1 + (0.1 + 0.16 * sp) * math.sin(t * 1.7) * math.sin(t * 4.3) + 0.12 * sp * math.sin(t * 11) local rush = sp ^ 1.7 * (if q.air then 1.25 else 0.85) s.lay.wind.set((rush * 0.9 * gust + 0.05 + (q.wind or 0) * 0.3) * M, 230 + sp * 980 + 60 * math.sin(t * 0.9)) s.lay.high.set(sat((sp - 0.25) / 0.75) ^ 1.5 * (if q.air then 0.4 else 0.22) * gust * M, 1700 + sp * 2300)
	if q.pass and q.pass.k > 0.05 and t > s.passT then s.passT = t + 0.12 s:play("action_swim.mp3", 0.1 + 0.3 * q.pass.k, 1.9 + 0.7 * q.pass.k) end
end
function Sound.jump(s: any) s:play("action_jump.mp3", 0.3, 0.85) end
function Sound.land(s: any, v: number) local k = sat(v / 12) s:play("action_jump_land.mp3", 0.4 + k * 0.8, 0.9 - k * 0.3) end
function Sound.crash(s: any) s:play("impact_explosion_03.mp3", 0.35, 1.5) s:play("action_jump_land.mp3", 1, 0.55) end
function Sound.pole(s: any) s:play("action_footsteps_plastic.mp3", 0.9, 1.6) end
local function ding(s: any, v: number, sp: number, at: number?) if at and at > 0 then task.delay(at, function() s:play("volume_slider.ogg", v, sp) end) else s:play("volume_slider.ogg", v, sp) end end
local STEP = { 1, 1.122, 1.26, 1.498, 1.682 }
function Sound.crystal(s: any, n: number?) ding(s, 0.5, 1.5 * STEP[((n or 0) % 5) + 1]) end
function Sound.gate(s: any, ok: boolean) ding(s, 0.5, if ok then 1.6 else 0.6) end
function Sound.trick(s: any, n: number) for i = 0, math.min(3, n) do ding(s, 0.35, 1.1 * STEP[(i % 5) + 1], i * 0.06) end end
function Sound.bank(s: any) ding(s, 0.4, 1.3) ding(s, 0.4, 1.95, 0.09) end
function Sound.buy(s: any) ding(s, 0.5, 1.2) ding(s, 0.5, 1.8, 0.1) end
function Sound.beep(s: any, go: boolean) ding(s, 0.7, if go then 2 else 1) end
function Sound.fanfare(s: any) for i, v in { 1, 1.26, 1.5, 2 } do ding(s, 0.6, v, (i - 1) * 0.13) end end
function Sound.click(s: any) ding(s, 0.25, 1.5) end
function Sound.hover(s: any) ding(s, 0.08, 2.1) end
function Sound.deny(s: any) ding(s, 0.4, 0.55) end
function Sound.swoosh(s: any) s:play("action_swim.mp3", 0.1, 2.4) end
return Sound
