--!strict
-- Budowa gry u gracza z danych w ReplicatedStorage.PeaklineData: grafiki menu, sprzęt, drzewa i modele przy starcie, trasa dopiero przy wejściu na nią.
-- Potrzebny jest przełącznik „Allow Mesh / Image APIs" (Experience Settings → Security). Folder PeaklineAssets z atrybutem `gotowe` (siatki wgrane wcześniej) ma pierwszeństwo.
local RS, AS = game:GetService("ReplicatedStorage"), game:GetService("AssetService")
local View = script.Parent
local Data, Mesh, Bake, Rig = require(View.Data) :: any, require(View.Mesh) :: any, require(View.Bake) :: any, require(View.Rig) :: any
local Live = { dir = nil :: any, surf = nil :: any, last = nil :: string?, keep = {} :: { any }, pool = {} :: { any }, times = {} :: { string } }
local t0 = os.clock()
--- Notuje, ile trwał etap budowy; lista trafia do konsoli po wczytaniu.
function Live.mark(n: string) local t = os.clock() Live.times[#Live.times + 1] = string.format("%s %.1f", n, t - t0) t0 = t end
--- Pakiet danych o danej nazwie, który jest już u gracza.
local function load(n: string): any return Data.load(RS:WaitForChild("PeaklineData"), n) end
--- Czy projekt pozwala budować siatki w trakcie gry.
function Live.allowed(): boolean
	local ok, m = pcall(function() return AS:CreateEditableMesh() end) if not ok or not m then return false end
	local can = pcall(function() (m :: any):AddVertex(Vector3.zero) end) pcall(function() (m :: any):Destroy() end) return can
end
--- Folder z gotowymi częściami wgranymi wcześniej albo nic.
function Live.found(): any local A = RS:FindFirstChild("PeaklineAssets") if A and A:GetAttribute("gotowe") then Live.dir = A return A end return nil end
--- Części wspólne dla wszystkich tras. `say(postęp, napis)`, `menu()` po zbudowaniu grafik menu.
function Live.base(say: (number, string) -> (), menu: (any) -> ()): any
	Live.mark("start") Mesh.live = true Mesh.scope = Live.keep local A = Instance.new("Folder") A.Name = "PeaklineAssets" Live.dir = A
	menu(Bake.ui(load("ui"), A)) Live.mark("menu") say(0.12, "Śnieg i skały") task.wait() Live.surf = Bake.surfaces(load("surf")) Rig.surf = Live.surf Live.mark("śnieg i skały") for _, k in { "plain", "puff" } do Rig.folds(k, load("fold_" .. k)) end say(0.25, "Sprzęt i postacie") task.wait() local gear = load("gear") Live.mark("dane sprzętu") Rig.bake(gear, A) Live.mark("postacie") say(0.5, "Drzewa") local lib = load("lib") Bake.trees(lib, Bake.folder("trees", A), Live.surf) Bake.models(lib, Bake.folder("models", A), Live.surf) Live.mark("drzewa") Live.times[#Live.times + 1] = string.format("obrazy materiałów %.1f MB", Mesh.used) A.Parent = RS return A
end
--- Nazwy tras, które są w tym projekcie.
function Live.ids(): { [string]: boolean } local o = {} local d = RS:WaitForChild("PeaklineData") for id in string.gmatch(d:GetAttribute("trasy") or "", "[^,]+") do o[id] = true end for _, m in d:GetChildren() do local id = string.match(m.Name, "^(%w+)_v_1$") if id then o[id] = true end end return o end
--- Prosi serwer o dane trasy i czeka, aż dotrą wszystkie części.
function Live.fetch(id: string): any
	local d = RS:WaitForChild("PeaklineData") local net = RS:FindFirstChild("PeaklineNet") local f = net and net:FindFirstChild("Trail") :: any
	if f then local n = f:InvokeServer(id) local t = os.clock() while true do local k = 0 for _, m in d:GetChildren() do if string.match(m.Name, "^" .. id .. "_%d+$") or string.match(m.Name, "^" .. id .. "_[vm]_%d+$") then k += 1 end end if k >= n then break end if os.clock() - t > 60 then error("Trasa " .. id .. " nie dotarła z serwera") end task.wait(0.1) end end
	Live.mark("przesłanie trasy") local o = Data.load(d, id) Live.mark("dane trasy") return o
end
Live.load = load
--- Czy strój gracza jest już zbudowany.
function Live.idle(): boolean return Rig.idle() end
--- Zwalnia części poprzedniej trasy.
function Live.release() local A = Live.dir if not Live.last then return end local o = A:FindFirstChild("trail_" .. Live.last) if o then o:Destroy() end Mesh.free(Live.pool) for _, im in Mesh.own do Mesh.drop(im) end table.clear(Mesh.own) Live.last = nil end
--- Trasa: jedna naraz, poprzednia zwalnia pamięć. Zwraca folder z częściami.
function Live.trail(id: string, D: any): any
	local A = Live.dir local have = A:FindFirstChild("trail_" .. id) if have then return have end
	Live.release() Mesh.live = true Mesh.scope = Live.pool local V = load(id .. "_v") Live.mark("dane brył") local F = Bake.trail(D, V, Live.surf, A, function(t) Live.times[#Live.times + 1] = t end) Live.mark("trasa") Mesh.scope = Live.keep Live.last = id return F
end
return Live
