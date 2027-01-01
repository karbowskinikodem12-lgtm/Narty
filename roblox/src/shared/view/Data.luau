--!strict
-- Dane z gry internetowej: skleja moduły `nazwa_1`, `nazwa_2`… i rozpakowuje je (JSON z buforem zstd).
local Http = game:GetService("HttpService")
local Data = {}
local cache: { [string]: any } = {}
--- Opis (`meta`) i bufor (`blob`) pakietu o danej nazwie.
function Data.load(dir: Instance, name: string, keep: boolean?): any
	if cache[name] then return cache[name] end
	local parts, i = {}, 1
	while true do
		local m = dir:FindFirstChild(name .. "_" .. i)
		if not m then break end
		parts[i] = (require :: any)(m)
		i += 1
	end
	if i == 1 then return nil end
	local o = Http:JSONDecode(table.concat(parts))
	if keep then cache[name] = o end
	return o
end
return Data
