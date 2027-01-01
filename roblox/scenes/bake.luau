-- Tryb edycji: buduje z danych siatki i obrazy gry i zostawia je w ReplicatedStorage.PeaklineAssets. `what`: lista części do zbudowania od nowa (surf, trees, models, gear, ui albo identyfikatory tras).
local opt = ...
local RS, _ = game:GetService("ReplicatedStorage"), nil local out = {}
local A = RS:FindFirstChild("PeaklineAssets") or Instance.new("Folder") A.Name = "PeaklineAssets" A.Parent = RS
local P = RS.Peakline:Clone() P.Name = "PeaklineBudowa" P.Archivable = false local old = RS:FindFirstChild("PeaklineBudowa") if old then old:Destroy() end P.Parent = RS
local Data, Mesh, Bake, Rig = require(P.view.Data), require(P.view.Mesh), require(P.view.Bake), require(P.view.Rig) _G.PK = _G.PK or {} local keep = _G.PK Mesh.live = opt.live == true if opt.live ~= keep.live then keep.surf = nil keep.live = opt.live end
local function clear(n: string) local o = A:FindFirstChild(n) if o then o:Destroy() end end local function load(n: string): any return Data.load(RS.PeaklineData, n) end
for _, w in opt.what do
	local t = os.clock() local ok, e = xpcall(function()
		if w == "trees" then clear(w) Bake.trees(load("lib"), Bake.folder(w, A)) elseif w == "models" then clear(w) Bake.models(load("lib"), Bake.folder(w, A)) elseif w == "gear" then clear(w) Rig.bake(load("gear"), A) elseif w == "ui" then clear(w) Bake.ui(load("ui"), A)
		else clear("trail_" .. w) keep.surf = keep.surf or Bake.surfaces(load("surf")) Bake.trail(Data.load(RS.PeaklineData, w), load(w .. "_v"), keep.surf, A, function(s) out[#out + 1] = "  " .. s end) end
	end, debug.traceback) out[#out + 1] = `{w}: {math.floor((os.clock() - t) * 1000)} ms{if ok then "" else " BŁĄD " .. tostring(e)}`
end
keep[#keep + 1] = Mesh.scope out[#out + 1] = `siatek i obrazów {#Mesh.scope}, trójkątów {Mesh.tris}` P:Destroy() return table.concat(out, "\n")
