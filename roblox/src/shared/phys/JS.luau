--!native
--!optimize 2
-- Kawałek biblioteki JavaScriptu potrzebny przetłumaczonej fizyce: tablice liczone od zera (pole `length`), Map, Set, Object.assign.
local JS = {}
local Array = {}
Array.__index = Array
function JS.arr(t: any): any return setmetatable(t, Array) end
local arr = JS.arr

function Array.push(a, ...) local n = a.length for i = 1, select("#", ...) do a[n] = (select(i, ...)) n += 1 end a.length = n return n end
function Array.pop(a) local n = a.length - 1 if n < 0 then return nil end local v = a[n] a[n] = nil a.length = n return v end
function Array.shift(a) local n = a.length if n == 0 then return nil end local v = a[0] for i = 1, n - 1 do a[i - 1] = a[i] end a[n - 1] = nil a.length = n - 1 return v end
function Array.map(a, f) local o = { length = a.length } for i = 0, a.length - 1 do o[i] = f(a[i], i, a) end return arr(o) end
function Array.forEach(a, f) for i = 0, a.length - 1 do f(a[i], i, a) end end
function Array.filter(a, f) local o, n = {}, 0 for i = 0, a.length - 1 do local v = a[i] if JS.T(f(v, i, a)) then o[n] = v n += 1 end end o.length = n return arr(o) end
function Array.some(a, f) for i = 0, a.length - 1 do if JS.T(f(a[i], i, a)) then return true end end return false end
function Array.every(a, f) for i = 0, a.length - 1 do if not JS.T(f(a[i], i, a)) then return false end end return true end
function Array.find(a, f) for i = 0, a.length - 1 do if JS.T(f(a[i], i, a)) then return a[i] end end return nil end
function Array.findIndex(a, f) for i = 0, a.length - 1 do if JS.T(f(a[i], i, a)) then return i end end return -1 end
function Array.findLast(a, f) for i = a.length - 1, 0, -1 do if JS.T(f(a[i], i, a)) then return a[i] end end return nil end
function Array.reduce(a, f, s) local i0 = 0 if s == nil then s = a[0] i0 = 1 end for i = i0, a.length - 1 do s = f(s, a[i], i, a) end return s end
function Array.indexOf(a, v) for i = 0, a.length - 1 do if a[i] == v then return i end end return -1 end
function Array.includes(a, v) return a:indexOf(v) >= 0 end
function Array.at(a, i) return a[if i < 0 then a.length + i else i] end
function Array.fill(a, v, s, e) for i = s or 0, (e or a.length) - 1 do a[i] = v end return a end
function Array.slice(a, s, e) local n = a.length s = s or 0 if s < 0 then s = math.max(0, n + s) end e = e or n if e < 0 then e = n + e end e = math.min(e, n) local o, k = {}, 0 for i = s, e - 1 do o[k] = a[i] k += 1 end o.length = k return arr(o) end
function Array.splice(a, s, c, ...) local out, n = a:slice(s, s + c), a.length local tail = a:slice(s + c) for i = s, n - 1 do a[i] = nil end a.length = s a:push(...) for i = 0, tail.length - 1 do a:push(tail[i]) end return out end
function Array.concat(a, b) return JS.concat(a, b) end
function Array.reverse(a) local n = a.length for i = 0, n // 2 - 1 do a[i], a[n - 1 - i] = a[n - 1 - i], a[i] end return a end
function Array.join(a, s) local t = table.create(a.length) for i = 0, a.length - 1 do t[i + 1] = tostring(a[i]) end return table.concat(t, s or ",") end
function Array.flat(a) local o = arr({ length = 0 }) for i = 0, a.length - 1 do local v = a[i] if JS.isArray(nil, v) or (type(v) == "table" and getmetatable(v) == Array) then for k = 0, v.length - 1 do o:push(v[k]) end else o:push(v) end end return o end
function Array.flatMap(a, f) return a:map(f):flat() end
function Array.sort(a, f) for i = 1, a.length - 1 do local v, k = a[i], i - 1 while k >= 0 and (if f then f(a[k], v) > 0 else a[k] > v) do a[k + 1] = a[k] k -= 1 end a[k + 1] = v end return a end
function Array.set(a, b, at) at = at or 0 for i = 0, b.length - 1 do a[at + i] = b[i] end end
Array.subarray = Array.slice

function JS.T(x) return x ~= nil and x ~= false and x ~= 0 and x ~= "" end
function JS.concat(...) local o, n = {}, 0 for i = 1, select("#", ...) do local a = JS.list((select(i, ...))) for k = 0, a.length - 1 do o[n] = a[k] n += 1 end end o.length = n return arr(o) end
function JS.typed(n) if type(n) == "table" then local o = {} for i = 0, n.length - 1 do o[i] = n[i] end o.length = n.length return arr(o) end local o = table.create(n, 0) o[0] = 0 o[n] = nil o.length = n return arr(o) end
function JS.unpack(a) return unpack(a, 0, a.length - 1) end
function JS.pack(...) local o = { length = select("#", ...) } for i = 1, o.length do o[i - 1] = (select(i, ...)) end return arr(o) end
function JS.setLength(a, n) for i = n, a.length - 1 do a[i] = nil end a.length = n end
function JS.num(x) return if x == true then 1 elseif x == false or x == nil then 0 else tonumber(x) end
function JS.log2(x) return math.log(x, 2) end function JS.cbrt(x) return math.sign(x) * math.abs(x) ^ (1 / 3) end
function JS.now() return os.clock() * 1000 end
function JS.typeof(x) local t = type(x) return if t == "table" then "object" elseif t == "nil" then "undefined" else t end
function JS.assign(o, ...) for i = 1, select("#", ...) do local s = select(i, ...) if s then for k, v in s do o[k] = v end end end return o end
function JS.keys(o) local t, n = {}, 0 for k in o do n += 1 t[n] = k end table.sort(t, function(a, b) return tostring(a) < tostring(b) end) local r = { length = n } for i = 1, n do r[i - 1] = t[i] end return arr(r) end
function JS.values(o) return JS.keys(o):map(function(k) return o[k] end) end
function JS.entries(o) return JS.keys(o):map(function(k) return arr({ [0] = k, o[k], length = 2 }) end) end
function JS.from(s, f) local o = { length = s.length } for i = 0, s.length - 1 do if f then o[i] = f(s[i], i) else o[i] = s[i] end end return arr(o) end
function JS.isArray(x, y) local v = if y ~= nil then y else x return type(v) == "table" and getmetatable(v) == Array end
function JS.isFinite(x) return type(x) == "number" and x == x and x ~= math.huge and x ~= -math.huge end
function JS.is(a, c) local m = type(a) == "table" and getmetatable(a) return m == c end
function JS.fromEntries(a) local o = {} for i = 0, a.length - 1 do o[a[i][0]] = a[i][1] end return o end
local band, bor, bxor = bit32.band, bit32.bor, bit32.bxor
local function i32(x) x = band(x, 0xffffffff) return if x >= 0x80000000 then x - 0x100000000 else x end
local function u32(x) return band(if x < 0 then math.ceil(x) else math.floor(x), 0xffffffff) end
function JS.imul(a, b) a, b = u32(a), u32(b) local ah, al = bit32.rshift(a, 16), band(a, 0xffff) return i32(band(ah * band(b, 0xffff) + al * bit32.rshift(b, 16), 0xffff) * 65536 + al * band(b, 0xffff)) end
function JS.band(a, b) return i32(band(u32(a), u32(b))) end function JS.bor(a, b) return i32(bor(u32(a), u32(b))) end function JS.bxor(a, b) return i32(bxor(u32(a), u32(b))) end
function JS.lshift(a, b) return i32(bit32.lshift(u32(a), b)) end function JS.arshift(a, b) return i32(bit32.arshift(u32(a), b)) end function JS.rshift(a, b) return bit32.rshift(u32(a), b) end

local Map = {} Map.__index = Map JS.Map = Map -- kolejność dodawania jak w JS
function Map.new(s) local m = setmetatable({ d = {}, o = {}, size = 0 }, Map) if s then s = JS.list(s) for i = 0, s.length - 1 do m:set(s[i][0], s[i][1]) end end return m end
function Map.get(m, k) return m.d[k] end
function Map.has(m, k) return m.d[k] ~= nil end
function Map.set(m, k, v) if m.d[k] == nil then m.size += 1 table.insert(m.o, k) end m.d[k] = v return m end
function Map.delete(m, k) if m.d[k] == nil then return false end m.d[k] = nil m.size -= 1 table.remove(m.o, table.find(m.o, k) :: number) return true end
function Map.clear(m) table.clear(m.d) table.clear(m.o) m.size = 0 end
function Map.keys(m) local r = { length = #m.o } for i, k in m.o do r[i - 1] = k end return arr(r) end
function Map.values(m) local r = { length = #m.o } for i, k in m.o do r[i - 1] = m.d[k] end return arr(r) end
function Map.entries(m) local r = { length = #m.o } for i, k in m.o do r[i - 1] = arr({ [0] = k, m.d[k], length = 2 }) end return arr(r) end
local Set = setmetatable({}, { __index = Map }) Set.__index = Set JS.Set = Set
function Set.new(s) local m = setmetatable({ d = {}, o = {}, size = 0 }, Set) if s then s = JS.list(s) for i = 0, s.length - 1 do m:add(s[i]) end end return m end
function Set.add(m, k) return Map.set(m, k, true) end
Set.entries = Map.keys Set.values = Map.keys
--- Cokolwiek, po czym chodzi pętla for-of, jako tablica.
function JS.list(x) local m = getmetatable(x) if m == Map or m == Set then return x:entries() end return x end
function JS.pairs(o) return next, o end
return JS
