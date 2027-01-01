--!native
--!optimize 2
-- Przetłumaczone automatycznie z src/save.js (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.
local function fmtN(n) return (require(script.Parent.util) :: any).fmtInt(n) end local function today() return os.date("!%Y-%m-%d") end
local JS = require(script.Parent.JS)
local _arr = JS.arr
local function _T(x: any): boolean return x ~= nil and x ~= false and x ~= 0 and x ~= "" end
local function clamp(v: number, a: number, b: number): number return if v < a then a elseif v > b then b else v end
local function sat(v: number): number return if v < 0 then 0 elseif v > 1 then 1 else v end
local function lerp(a: number, b: number, t: number): number return a + (b - a) * t end
local function smooth(a: number, b: number, v: number): number local t = (v - a) / (b - a) t = if t < 0 then 0 elseif t > 1 then 1 else t return t * t * (3 - 2 * t) end
local function wrapPi(a: number): number a = math.fmod(a + math.pi, math.pi * 2) return (if a < 0 then a + math.pi * 2 else a) - math.pi end
local function _hypot(a: number, b: number): number return math.sqrt(a * a + b * b) end
local function _hypot3(a: number, b: number, c: number): number return math.sqrt(a * a + b * b + c * c) end
local function _round(x: number): number return math.floor(x + 0.5) end
local function _trunc(x: number): number return if x < 0 then math.ceil(x) else math.floor(x) end
local _m1 = require(script.Parent["data"])
local TRAILS, TRACKS, SHOP, CAREER, CAREER_EVENTS, CHAPTER_STARS, ACHIEVEMENTS, DAILIES, MISSIONS, RATING, START_GEAR, itemById, perksOf, setPrice, rankOf, levelFromXp, levelXp = _m1.TRAILS, _m1.TRACKS, _m1.SHOP, _m1.CAREER, _m1.CAREER_EVENTS, _m1.CHAPTER_STARS, _m1.ACHIEVEMENTS, _m1.DAILIES, _m1.MISSIONS, _m1.RATING, _m1.START_GEAR, _m1.itemById, _m1.perksOf, _m1.setPrice, _m1.rankOf, _m1.levelFromXp, _m1.levelXp
local _m2 = require(script.Parent["util"])
local rng, hashStr = _m2.rng, _m2.hashStr
local CAM_DEFAULTS = {povFov = 116, camFov = 86, camSens = 1, camShake = 1, camTilt = 1, camDist = 1, camHeight = 1, camStab = 0.75, povLens = 0.5, povTrick = "real"}
local function fresh()
	local _5 = JS.values(START_GEAR)
	local _3 = {}
	JS.assign(_3, START_GEAR)
	local _6 = _3
	local _7 = {skin = 1, hair = "none", hairColor = 1, body = "norm", jacket = nil, pants = nil, gear = nil, ski = nil, helmet = nil, lens = nil}
	local _8 = {}
	local _9 = {}
	local _10 = {}
	local _11 = {}
	local _12 = {runs = 0, topSpeed = 0, tricks = 0, flips = 0, maxSpin = 0, maxAir = 0, golds = 0, medals = 0, cleanSlaloms = 0, wins = 0, crystals = 0, km = 0, crashes = 0, maxCombo = 0, points = 0, airTime = 0, gates = 0, bestScore = 0, bestTrick = 0, bestTrickName = "", bestCombo = 0, bestComboPts = 0, bestJump = 0, bestHeight = 0, lifts = 0, slides = 0, grabs = 0}
	local _13 = {score = _arr({length = 0}), trick = _arr({length = 0}), combo = _arr({length = 0})}
	local _14 = {}
	local _15 = {day = "", base = {}, claimed = _arr({length = 0})}
	local _4 = {}
	_4.quality = (if false then "medium" else "high")
	_4.master = 0.8
	_4.music = 0.5
	_4.sfx = 0.9
	_4.camera = "chase"
	_4.camTp = "chase"
	_4.filmShot = "auto"
	JS.assign(_4, CAM_DEFAULTS)
	_4.sens = 1
	_4.trickSens = 1
	_4.deadzone = 0.06
	_4.stickCurve = 1.2
	_4.stickMode = "float"
	_4.stickSide = "left"
	_4.stickSize = 1
	_4.assist = "medium"
	_4.slowmo = false
	_4.feel = 2
	_4.touch = "auto"
	_4.speedFx = true
	_4.dynamic = true
	_4.fps = false
	_4.physView = false
	return {name = "Narciarz", xp = 0, coins = 300, owned = _5, equip = _6, look = _7, records = _8, ghosts = _9, splits = _10, career = _11, achieved = _arr({length = 0}), stats = _12, top = _13, missions = _arr({length = 0}), mission = nil, found = _arr({length = 0}), clues = _arr({length = 0}), secrets = _14, outfits = _arr({length = 0}), daily = _15, settings = _4, seenHelp = false}
end
local function merge(base, over)
	for k, _16 in JS.pairs(over) do
		if ((((_T(over[k]) and (JS.typeof(over[k]) == "object")) and (not JS.isArray(over[k]))) and _T(base[k])) and (JS.typeof(base[k]) == "object")) then
			merge(base[k], over[k])
		else
			if (over[k] ~= nil) then
				base[k] = over[k]
			end
		end
	end
	do return base end
end
local Profile
Profile = {}
Profile._get = {}
Profile.__index = function(o, k) local g = Profile._get[k] if g then return g(o) end return Profile[k] end
function Profile.ctor(self)
	self.d = fresh()
	self.sink = nil
	self:rollDaily()
end
function Profile.new(...) local o = setmetatable({}, Profile) Profile.ctor(o, ...) return o end
function Profile.load(self, o)
	self.d = merge(fresh(), o)
	self:rollDaily()
end
function Profile.save(self)
	if _T(self.sink) then
		self:sink(self.d)
	end
end
function Profile.reset(self)
	local s = self.d.settings
	self.d = fresh()
	self.d.settings = s
	self:rollDaily()
	self:save()
end
function Profile._get.level(self)
	do return levelFromXp(self.d.xp) end
end
function Profile._get.levelProgress(self)
	local l = self.level
	local a = levelXp(l)
	local b = levelXp((l + 1))
	do return {have = (self.d.xp - a), need = (b - a), k = ((self.d.xp - a) / (b - a))} end
end
function Profile._get.stars(self)
	do return CAREER_EVENTS:reduce(function(s, e)
		local _17 = self.d.career[e.id]
		return (s + (if _T(_17) then _17 else 0))
	end, 0) end
end
function Profile.trailUnlocked(self, t)
	do return ((self.level >= t.unlock.level) or (self.stars >= t.unlock.stars)) end
end
function Profile.starsOn(self, map)
	do return CAREER_EVENTS:reduce(function(s, e)
		local _19
		if (CAREER[e.chapter].map == map) then
			local _18 = self.d.career[e.id]
			_19 = (if _T(_18) then _18 else 0)
		else
			_19 = 0
		end
		return (s + _19)
	end, 0) end
end
function Profile.chapterUnlocked(self, i)
	local c = CAREER[i]
	do return (self:starsOn(c.map) >= (if c.need ~= nil then c.need else CHAPTER_STARS[i])) end
end
function Profile._get.secretCount(self)
	do return self.d.found:filter(function(k) return (k:sub(1, 7) == "secret:") end).length end
end
function Profile.eventUnlocked(self, e)
	if _T(e.secret) then
		do return self.d.found:includes(("secret:" .. tostring(e.secret))) end
	end
	if (not _T(self:chapterUnlocked(e.chapter))) then
		do return false end
	end
	local list = CAREER[e.chapter].events
	local i = list:findIndex(function(x) return (x.id == e.id) end)
	local _21 = (i == 0)
	if not _21 then
		local _20 = self.d.career[list[(i - 1)].id]
		_21 = ((if _T(_20) then _20 else 0) > 0)
	end
	do return _21 end
end
function Profile.owns(self, id)
	do return self.d.owned:includes(id) end
end
function Profile.buyOrEquip(self, cat, id)
	local it = SHOP[cat]:find(function(i) return (i.id == id) end)
	if (not _T(it)) then
		do return "none" end
	end
	if (not _T(self:owns(id))) then
		if (_T(it.sec) and (self.secretCount < it.sec)) then
			do return "secret" end
		end
		if (self.level < it.lvl) then
			do return "level" end
		end
		if (self.d.coins < it.price) then
			do return "coins" end
		end
		self.d.coins = self.d.coins - it.price
		self.d.owned:push(id)
		self.d.equip[cat] = id
		self:save()
		do return "bought" end
	end
	self.d.equip[cat] = id
	self:save()
	do return "equipped" end
end
function Profile.buySet(self, s)
	local miss = JS.entries(s.parts):filter(function(_22)
			local id = _22[1]
			return (not _T(self:owns(id)))
		end):map(function(_23)
			local k, id = _23[0], _23[1]
			return itemById(k, id)
		end)
	local price = setPrice(s, self.d.owned)
	if miss:some(function(i) return (if _T(i.sec) then (self.secretCount < i.sec) else i.sec) end) then
		do return "secret" end
	end
	if miss:some(function(i) return (self.level < i.lvl) end) then
		do return "level" end
	end
	if (self.d.coins < price) then
		do return "coins" end
	end
	self.d.coins = self.d.coins - price
	self.d.owned:push(JS.unpack(miss:map(function(i) return i.id end)))
	do
		local _24 = self.d.equip
		JS.assign(_24, s.parts)
	end
	self:save()
	do return (if _T(miss.length) then "bought" else "equipped") end
end
function Profile._get.perks(self)
	do return perksOf(self.d.equip) end
end
function Profile.addXp(self, n)
	local before = self.level
	local locked = (JS.concat(TRAILS, TRACKS)):filter(function(t) return (not _T(self:trailUnlocked(t))) end)
	self.d.xp = self.d.xp + _round(n)
	local ups = _arr({length = 0})
	for l = (before + 1), self.level do
		local bonus = (100 + (l * 50))
		self.d.coins = self.d.coins + bonus
		ups:push({level = l, bonus = bonus})
	end
	do return {ups = ups, trails = locked:filter(function(t) return self:trailUnlocked(t) end)} end
end
function Profile.recKey(self, mode, trail)
	do return (tostring(mode) .. ":" .. tostring(trail)) end
end
function Profile.best(self, mode, trail)
	local _25 = self.d.records[self:recKey(mode, trail)]
	do return (if _25 ~= nil then _25 else nil) end
end
function Profile.submit(self, mode, trail, v)
	local k = self:recKey(mode, trail)
	local old = self.d.records[k]
	local better = ((old == nil) or (if ((mode == "race") or (mode == "slalom")) then (v < old) else (v > old)))
	if _T(better) then
		self.d.records[k] = v
	end
	do return {better = (if _T(better) then (old ~= nil) else better), first = (old == nil), old = old} end
end
function Profile.top(self, kind, v, name)
	if (not _T(v)) then
		do return end
	end
	local L = self.d.top[kind]
	if ((kind == "trick") and L:some(function(x) return ((x.n == name) and (x.v >= v)) end)) then
		do return end
	end
	if (kind == "trick") then
		local i = L:findIndex(function(x) return (x.n == name) end)
		if (i >= 0) then
			L:splice(i, 1)
		end
	end
	L:push({v = _round(v), n = name, t = today()})
	L:sort(function(a, b) return (b.v - a.v) end)
	JS.setLength(L, math.min(5, L.length))
end
function Profile._get.rating(self)
	local s = self.d.stats
	local x
	do
		local _26 = {}
		JS.assign(_26, s)
		_26.stars = self.stars
		_26.missions = self.d.missions.length
		x = _26
	end
	local sum = 0
	local rows = RATING:map(function(r)
			local p
			do
				local _28 = r.max
				local _27 = x[r.k]
				p = _round(math.min(_28, math.max(0, r:f((if _T(_27) then _27 else 0)))))
			end
			sum = sum + p
			local _29 = {}
			JS.assign(_29, r)
			local _30 = x[r.k]
			_29.v = (if _T(_30) then _30 else 0)
			_29.p = p
			do return _29 end
		end)
	local _31 = {}
	_31.rows = rows
	_31.sum = sum
	JS.assign(_31, rankOf(sum))
	do return _31 end
end
function Profile._get.mission(self)
	local M = MISSIONS:filter(function(m) return (not self.d.missions:includes(m.id)) end)
	local _32 = M:find(function(m) return (m.id == self.d.mission) end)
	local _33 = (if _T(_32) then _32 else M[0])
	do return (if _T(_33) then _33 else nil) end
end
function Profile.completeMission(self, m)
	if self.d.missions:includes(m.id) then
		do return nil end
	end
	self.d.missions:push(m.id)
	self.d.coins = self.d.coins + m.coins
	if (self.d.mission == m.id) then
		self.d.mission = nil
	end
	local r = self:addXp(_round((m.coins * 0.6)))
	self:save()
	do return r end
end
function Profile.rollDaily(self)
	local day = today()
	if (self.d.daily.day ~= day) then
		do
			local _35 = day
			local _34 = {}
			JS.assign(_34, self.d.stats)
			self.d.daily = {day = _35, base = _34, claimed = _arr({length = 0})}
		end
	end
end
function Profile._get.dailies(self)
	self:rollDaily()
	local r = rng(hashStr(("peakline" .. tostring(self.d.daily.day))))
	local pool = JS.concat(DAILIES)
	local out = _arr({length = 0})
	for i = 0, 2 do
		local d = pool:splice(math.floor((r() * pool.length)), 1)[0]
		local tier = math.min(2, math.floor((self.level / 6)))
		local n = d.n[tier]
		local have
		do
			local _36 = self.d.stats[d.stat]
			local _38 = (if _T(_36) then _36 else 0)
			local _37 = self.d.daily.base[d.stat]
			have = math.min(n, math.max(0, (_38 - (if _T(_37) then _37 else 0))))
		end
		out:push({id = d.id, text = d.text:gsub("{n}", fmtN(n)), n = n, have = have, coins = _round((d.coins * (1 + (tier * 0.6)))), done = (have >= n), claimed = self.d.daily.claimed:includes(d.id)})
	end
	do return out end
end
function Profile.claimDaily(self, id)
	local d = self.dailies:find(function(x) return (x.id == id) end)
	if (((not _T(d)) or (not _T(d.done))) or _T(d.claimed)) then
		do return 0 end
	end
	self.d.daily.claimed:push(id)
	self.d.coins = self.d.coins + d.coins
	local r = self:addXp(120)
	self:save()
	local _39 = {}
	_39.coins = d.coins
	JS.assign(_39, r)
	do return _39 end
end
function Profile.checkAchievements(self)
	local ctx = self.context
	local got = _arr({length = 0})
	local _40 = JS.list(ACHIEVEMENTS)
	for _41 = 0, _40.length - 1 do
		local a = _40[_41]
		if ((not self.d.achieved:includes(a.id)) and (a:v(self.d.stats, ctx) >= a.goal)) then
			self.d.achieved:push(a.id)
			self.d.coins = self.d.coins + a.coins
			got:push(a)
		end
	end
	if _T(got.length) then
		self:save()
	end
	do return got end
end
function Profile.achievementProgress(self, a)
	do return a:v(self.d.stats, self.context) end
end
function Profile._get.context(self)
	do return {owned = self.d.owned, trailCount = TRAILS:filter(function(t) return self:trailUnlocked(t) end).length, starCount = self.stars, secretCount = self.secretCount, secretDone = JS.keys(self.d.secrets).length, oberland = self:starsOn("oberland")} end
end
local profile = Profile.new()
return {CAM_DEFAULTS = CAM_DEFAULTS, profile = profile}
