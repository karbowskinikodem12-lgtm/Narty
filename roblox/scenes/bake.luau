-- Podgląd w trybie edycji: buduje trasę z danych i zostawia ją w workspace.PEAKLINE_PODGLAD (nie zapisuje się z projektem).
local opt = ... 
local RS, SS = game:GetService("ReplicatedStorage"), game:GetService("ServerStorage")
local t0 = os.clock() local function ms() local t = math.floor((os.clock() - t0) * 1000) t0 = os.clock() return t .. " ms" end local out = {}
for _, n in { "PROBA", "PEAKLINE_PODGLAD" } do local o = workspace:FindFirstChild(n) if o then o:Destroy() end end
local P = RS.Peakline:Clone() P.Name = "PeaklinePodglad" local old = RS:FindFirstChild("PeaklinePodglad") if old then old:Destroy() end P.Archivable = false P.Parent = RS
local Data, Mesh, Bake = require(P.view.Data), require(P.view.Mesh), require(P.view.Bake)
local F = Instance.new("Folder") F.Name = "PEAKLINE_PODGLAD" F.Archivable = false F.Parent = workspace
local D, V, lib, surf = Data.load(RS.PeaklineData, opt.trail), Data.load(SS.PeaklineBake, opt.trail .. "_v"), Data.load(SS.PeaklineBake, "lib"), Data.load(SS.PeaklineBake, "surf") table.insert(out, "dane " .. ms())
local S = Bake.surfaces(surf) table.insert(out, "powierzchnie " .. ms()) local kinds = Bake.trees(lib) table.insert(out, "drzewa " .. ms())
local G = Instance.new("Folder") G.Name = "trail" G.Parent = F local W = require(P.phys.World).new(D.meta, D.blob, "trick") table.insert(out, "świat " .. ms())
for _, q in { { "terrain", function(f) Bake.terrain(W, S, f) end }, { "props", function(f) Bake.props(V, S, f) end }, { "forest", function(f) Bake.forest(V, kinds, f) end }, { "far", function(f) Bake.far(V, f) end } } do local f = Bake.folder(q[1], G) local ok, e = xpcall(function() q[2](f) end, debug.traceback) table.insert(out, q[1] .. " " .. ms() .. (if ok then "" else " BŁĄD " .. tostring(e)) .. " części " .. #f:GetDescendants()) end
_G.PK = { P = P, Mesh = Mesh, Bake = Bake, W = W, F = F, S = S, D = D, V = V } table.insert(out, `siatek {#Mesh.meshes}, obrazów {#Mesh.images}, trójkątów {Mesh.tris}`)
return table.concat(out, "\n")
