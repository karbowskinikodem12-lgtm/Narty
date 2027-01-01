--!native
--!optimize 2
-- Odczyt spakowanych danych gry: bufor i opisy pól [rodzaj, początek, liczba, krok różnic] zapisane przez roblox/tools/pack.mjs.
local Blob = {}
local SIZE = { u8 = 1, i8 = 1, u16 = 2, i16 = 2, i32 = 4, f32 = 4 }
--- Pole jako tabela liczona od 1.
function Blob.get(b: buffer, f: any): { number }
	local kind, at, n, d = f[1], f[2], f[3], f[4] local o = table.create(n, 0)
	if kind == "f32" then for i = 0, n - 1 do o[i + 1] = buffer.readf32(b, at + i * 4) end return o end
	if kind == "i32" then for i = 0, n - 1 do o[i + 1] = buffer.readi32(b, at + i * 4) end
	elseif SIZE[kind] == 2 then for i = 0, n - 1 do o[i + 1] = buffer.readu8(b, at + i) + buffer.readu8(b, at + n + i) * 256 end
	else for i = 0, n - 1 do o[i + 1] = buffer.readu8(b, at + i) end end
	if d > 0 then local m = if SIZE[kind] == 1 then 255 else 65535 for i = d + 1, n do o[i] = bit32.band(o[i] + o[i - d], m) end end
	if kind == "i16" then for i = 1, n do local v = o[i] if v > 32767 then o[i] = v - 65536 end end elseif kind == "i8" then for i = 1, n do local v = o[i] if v > 127 then o[i] = v - 256 end end end
	return o
end
--- Pole bajtów jako bufor (obrazy).
function Blob.bytes(b: buffer, f: any): buffer
	local at, n, d = f[2], f[3], f[4] local o = buffer.create(n) if d == 0 then buffer.copy(o, 0, b, at, n) return o end
	for i = 0, n - 1 do local v = buffer.readu8(b, at + i) if i >= d then v = bit32.band(v + buffer.readu8(o, i - d), 255) end buffer.writeu8(o, i, v) end return o
end
return Blob
