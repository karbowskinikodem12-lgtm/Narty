--!strict
-- Budowa gry u gracza z danych w ReplicatedStorage.PeaklineData: grafiki menu, sprzęt, drzewa i modele przy starcie, trasa dopiero przy wejściu na nią.
-- Potrzebny jest przełącznik „Allow Mesh / Image APIs" (Experience Settings → Security). Folder PeaklineAssets z atrybutem `gotowe` (siatki wgrane wcześniej) ma pierwszeństwo.
local RS, AS = game:GetService("ReplicatedStorage"), game:GetService("AssetService")
local View = script.Parent
local Data, Mesh, Bake, Rig = require(View.Data) :: any, require(View.Mesh) :: any, require(View.Bake) :: any, require(View.Rig) :: any
local Live = { dir = nil :: any, surf = nil :: any, last = nil :: string?, keep = {} :: { any }, pool = {} :: { any } }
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
	Mesh.live = true Mesh.scope = Live.keep local A = Instance.new("Folder") A.Name = "PeaklineAssets" Live.dir = A
	menu(Bake.ui(load("ui"), A)) say(0.12, "Sprzęt i postacie") task.wait() Rig.bake(load("gear"), A) say(0.5, "Drzewa") local lib = load("lib") Bake.trees(lib, Bake.folder("trees", A)) Bake.models(lib, Bake.folder("models", A)) Live.surf = Bake.surfaces(load("surf")) A.Parent = RS return A
end
--- Nazwy tras, które są w tym projekcie.
function Live.ids(): { [string]: boolean } local o = {} local d = RS:WaitForChild("PeaklineData") for id in string.gmatch(d:GetAttribute("trasy") or "", "[^,]+") do o[id] = true end for _, m in d:GetChildren() do local id = string.match(m.Name, "^(%w+)_v_1$") if id then o[id] = true end end return o end
--- Prosi serwer o dane trasy i czeka, aż dotrą wszystkie części.
function Live.fetch(id: string): any
	local d = RS:WaitForChild("PeaklineData") local net = RS:FindFirstChild("PeaklineNet") local f = net and net:FindFirstChild("Trail") :: any
	if f then local n = f:InvokeServer(id) local t = os.clock() while true do local k = 0 for _, m in d:GetChildren() do if string.match(m.Name, "^" .. id .. "_%d+$") or string.match(m.Name, "^" .. id .. "_v_%d+$") then k += 1 end end if k >= n then break end if os.clock() - t > 60 then error("Trasa " .. id .. " nie dotarła z serwera") end task.wait(0.1) end end
	return Data.load(d, id)
end
--- Czy strój gracza jest już zbudowany.
function Live.idle(): boolean return Rig.idle() end
--- Trasa: jedna naraz, poprzednia zwalnia pamięć. Zwraca folder z częściami.
function Live.trail(id: string, D: any): any
	local A = Live.dir local have = A:FindFirstChild("trail_" .. id) if have then return have end
	if Live.last then local o = A:FindFirstChild("trail_" .. Live.last) if o then o:Destroy() end Mesh.free(Live.pool) Live.last = nil end
	Mesh.live = true Mesh.scope = Live.pool local F = Bake.trail(D, load(id .. "_v"), Live.surf, A) Mesh.scope = Live.keep Live.last = id return F
end
return Live
