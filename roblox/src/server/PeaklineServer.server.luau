--!strict
-- Serwer: gracze nie mają zwykłej postaci Robloxa, a ich postęp trafia do DataStore. Bez dostępu do DataStore gra działa dalej, tylko nic nie zapamiętuje.
local Players, RS, Stores = game:GetService("Players"), game:GetService("ReplicatedStorage"), game:GetService("DataStoreService") Players.CharacterAutoLoads = false for _, p in Players:GetPlayers() do if p.Character then p.Character:Destroy() p.Character = nil end end
local net = Instance.new("Folder") net.Name = "PeaklineNet" local load, save = Instance.new("RemoteFunction"), Instance.new("RemoteEvent") load.Name = "Load" save.Name = "Save" load.Parent = net save.Parent = net
local ok, store = pcall(function() return Stores:GetDataStore("PeaklineProfil_1") end) local last: { [Player]: string }, written: { [Player]: string }, ready: { [Player]: boolean } = {}, {}, {} local MAX = 400000
-- trasy leżą na serwerze (każda to kilka megabajtów) i trafiają do graczy dopiero, gdy ktoś na nie wchodzi
local data, depot = RS:WaitForChild("PeaklineData"), game:GetService("ServerStorage"):FindFirstChild("PeaklineTrasy") local sizes: { [string]: number } = {}
for _, dir in { data, depot } :: { any } do for _, m in dir:GetChildren() do local id = string.match(m.Name, "^(%w+)_[vm]_%d+$") or string.match(m.Name, "^(%w+)_%d+$") if id then sizes[id] = (sizes[id] or 0) + 1 end end end
do local L = {} for id in sizes do if (depot and depot:FindFirstChild(id .. "_v_1")) or data:FindFirstChild(id .. "_v_1") then L[#L + 1] = id end end data:SetAttribute("trasy", table.concat(L, ",")) end
local trail = Instance.new("RemoteFunction") trail.Name = "Trail" trail.Parent = net
trail.OnServerInvoke = function(_: Player, id: any): number if type(id) ~= "string" or not sizes[id] then return 0 end if depot and not data:FindFirstChild(id .. "_1") then for _, m in depot:GetChildren() do if string.match(m.Name, "^" .. id .. "_%d+$") or string.match(m.Name, "^" .. id .. "_[vm]_%d+$") then m:Clone().Parent = data end end end return sizes[id] end
load.OnServerInvoke = function(p: Player): string
	if last[p] then return last[p] end if not ok then return "" end local got, v = pcall(function() return (store :: any):GetAsync("u" .. p.UserId) end) if got then ready[p] = true if type(v) == "string" then last[p] = v written[p] = v return v end else warn("PEAKLINE: nie udało się odczytać zapisu: " .. tostring(v)) end return ""
end
save.OnServerEvent:Connect(function(p: Player, v: any) if type(v) == "string" and #v < MAX and string.sub(v, 1, 1) == "{" then last[p] = v end end)
--- Zapis tylko wtedy, gdy wcześniejszy odczyt się udał, żeby nie nadpisać postępu pustym profilem.
local function write(p: Player) local v = last[p] if not ok or not ready[p] or not v or written[p] == v then return end local done = pcall(function() (store :: any):SetAsync("u" .. p.UserId, v, { p.UserId }) end) if done then written[p] = v end end
Players.PlayerRemoving:Connect(function(p) write(p) last[p] = nil written[p] = nil ready[p] = nil end) task.spawn(function() while true do task.wait(90) for _, p in Players:GetPlayers() do write(p) end end end) game:BindToClose(function() for _, p in Players:GetPlayers() do task.spawn(write, p) end task.wait(2) end) net.Parent = RS
