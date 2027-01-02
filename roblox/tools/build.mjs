// Buduje moduły Luau z kodu gry: node roblox/tools/build.mjs (wymaga acorn). `--bundle plik` skleja je w jeden skrypt dla programu luau (testy bez Robloxa).
import { translate } from './js2luau.mjs'; import fs from 'node:fs'; import { data as blanc } from './blanc.mjs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, '../../src/'), OUT = path.join(HERE, '../src/shared/phys/'), name = (m) => path.basename(m, '.js');
const MAP = { three: 'require(script.Parent.THREE)', rapier: 'require(script.Parent.Solver).default', './massif-data.js': 'require(script.Parent.blanc)', './secrets.js': 'require(script.Parent.blanc)' }, HAVE = new Set(['save', 'camera', 'npc', 'demo', 'dev', 'skier', 'input', 'effects', 'terrain', 'crags']), req = (m) => MAP[m] || (/^\.\//.test(m) && !fs.existsSync(path.join(SRC, 'phys', path.basename(m))) && !['player', 'butter', 'util', 'data', 'gear', 'props', 'snowmap', 'tracks'].includes(name(m)) && !HAVE.has(name(m)) ? null : `require(script.Parent["${name(m)}"])`);
/** Te fragmenty ciała wołają silnik tysiące razy na sekundę, więc w Luau podają mu wektory wprost, bez tworzenia tabel. */
const BODY = `
local create = vector.create
function RiderPhysics.force(self, i, F, at) local O = self.O if at then self.b[i]:hit(create(F.x * DT, F.y * DT, F.z * DT), create(at.x - O.x, at.y - O.y, at.z - O.z)) else local b = self.b[i] b:hit(create(F.x * DT, F.y * DT, F.z * DT), b:com()) end end
function RiderPhysics.torque(self, i, T_, k) local s = DT * (k or 1) local o = self.b[i].s local x, y, z = T_.x * s, T_.y * s, T_.z * s o.w += o.I * x + o.J * y + o.K * z end
function RiderPhysics.read(self)
	local O, m, com, cv = self.O, 0, vector.zero, vector.zero
	for i = 0, NP - 1 do
		local b = self.b[i] local s = b.s local x, v, w, M, p, q = b:origin(), b:vel(), s.w, MASS[i][0], self.p[i], self.q[i]
		p.x, p.y, p.z = x.x + O.x, x.y + O.y, x.z + O.z q.x, q.y, q.z, q.w = s.qx, s.qy, s.qz, s.qw local V, W = self.v[i], self.o[i] V.x, V.y, V.z = v.x, v.y, v.z W.x, W.y, W.z = w.x, w.y, w.z m += M com += b:com() * M cv += v * M
	end
	com /= m cv /= m self.com:set(com.x + O.x, com.y + O.y, com.z + O.z) self.cv:set(cv.x, cv.y, cv.z)
end`;
/** Mapa wysokości jest wycięta i leży w buforze (ćwiartki metra), więc próbkuje ją własny kod; wynik jak w src/relief.js. Poza wycinkiem powtarza się brzeg. */
const RELIEF = `
--- Domy stoją tam, gdzie postawiła je gra w przeglądarce (losowanie zależy od całego świata, a tu jest wycinek).
function Relief.houses(self) local L = _arr({ length = 0 }) for _, h in HOUSES do self:pad(h[1], h[2], 8.5, 8) L:push({ x = h[1], z = h[2], yaw = h[3], model = h[4], name = h[5], r = 8 }) end return L end
function Relief.base(self, x: number, z: number): number
	local D = self.D local buf: buffer, w: number, n: number = D.b, D.w, D.n local u, v = self.uc - x / CELL - D.u0, self.vc - z / CELL - D.v0 if u < 1 then u = 1 elseif u > w - 3 then u = w - 3 end if v < 1 then v = 1 elseif v > n - 3 then v = n - 3 end
	local i, j = math.floor(u), math.floor(v) local a, b = u - i, v - j local a2, b2 = a * a, b * b local a3, b3 = a2 * a, b2 * b
	local X0, X1, X2, X3 = 1 - 3 * a + 3 * a2 - a3, 4 - 6 * a2 + 3 * a3, 1 + 3 * a + 3 * a2 - 3 * a3, a3 local d0, d1, d2, d3 = -1 + 2 * a - a2, -4 * a + 3 * a2, 1 + 2 * a - 3 * a2, a2
	local o = ((j - 1) * w + i - 1) * 2 local r = buffer.readi16 w *= 2
	local p0, p1, p2, p3 = r(buf, o), r(buf, o + 2), r(buf, o + 4), r(buf, o + 6) local e0, f0 = p0 * X0 + p1 * X1 + p2 * X2 + p3 * X3, p0 * d0 + p1 * d1 + p2 * d2 + p3 * d3 o += w
	p0, p1, p2, p3 = r(buf, o), r(buf, o + 2), r(buf, o + 4), r(buf, o + 6) local e1, f1 = p0 * X0 + p1 * X1 + p2 * X2 + p3 * X3, p0 * d0 + p1 * d1 + p2 * d2 + p3 * d3 o += w
	p0, p1, p2, p3 = r(buf, o), r(buf, o + 2), r(buf, o + 4), r(buf, o + 6) local e2, f2 = p0 * X0 + p1 * X1 + p2 * X2 + p3 * X3, p0 * d0 + p1 * d1 + p2 * d2 + p3 * d3 o += w
	p0, p1, p2, p3 = r(buf, o), r(buf, o + 2), r(buf, o + 4), r(buf, o + 6) local e3, f3 = p0 * X0 + p1 * X1 + p2 * X2 + p3 * X3, p0 * d0 + p1 * d1 + p2 * d2 + p3 * d3
	local Y0, Y1, Y2, Y3 = 1 - 3 * b + 3 * b2 - b3, 4 - 6 * b2 + 3 * b3, 1 + 3 * b + 3 * b2 - 3 * b3, b3
	self.bx = -(f0 * Y0 + f1 * Y1 + f2 * Y2 + f3 * Y3) * VK / 48 self.bz = -(e0 * (-1 + 2 * b - b2) + e1 * (-4 * b + 3 * b2) + e2 * (1 + 2 * b - 3 * b2) + e3 * b2) * VK / 48
	local h = ((e0 * Y0 + e1 * Y1 + e2 * Y2 + e3 * Y3) / 144 - AREA.sea) * VS self.b = h return h
end`;
const UTIL = `
function Noise.get(self, x: number, y: number): number
	local xi, yi = math.floor(x), math.floor(y) local fx, fy = x - xi, y - yi local p, gx, gy = self.p, self.gx, self.gy local X, Y = xi % 256, yi % 256 local A, B = p[X] + Y, p[X + 1] + Y local a, b, c, d = p[A], p[B], p[A + 1], p[B + 1]
	local u, v = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10) local n0, n1 = gx[a] * fx + gy[a] * fy, gx[b] * (fx - 1) + gy[b] * fy local n2, n3 = gx[c] * fx + gy[c] * (fy - 1), gx[d] * (fx - 1) + gy[d] * (fy - 1)
	local q = n0 + (n1 - n0) * u return (q + (n2 + (n3 - n2) * u - q) * v) * 1.5
end
-- położenie bryły zamiast macierzy: x, y, z, trzy obroty i trzy skale
local function T(x, y, z, rx, ry, rz, sx, sy, sz) return { x, y, z, rx or 0, ry or 0, rz or 0, sx or 1, sy or sx or 1, sz or sx or 1 } end`;
/** Te części gry rysują obraz, ładują świat albo dotyczą otwartego masywu, więc w Robloksie mają własną wersję (src/client) albo ich nie ma. */
const GAME_DROP = ['constructor', 'setup', 'physicsView', 'use', 'loadTrail', 'warm', 'start', 'jumpTo', 'topOpen', 'roam', 'discover', 'secrets', 'press', 'dents', 'shadeWorld', 'shadeSkier', 'lights', 'perf', 'swoop', 'cycleCamera', 'cameraVariant'];
/** Profil: zamiast localStorage jest `sink`, przez który klient wysyła zapis na serwer. */
const SAVE = { skip: ['KEY', 'OLD', 'split', 'touch', 'today'], drop: { Profile: ['old', 'old2'] }, patch: [['touch ?', 'false ?'], ['  constructor() {', '  constructor() { this.d = fresh(); this.sink = null; this.rollDaily(); }\n  load(o) { this.d = merge(fresh(), o); this.rollDaily(); }\n  old() {'], ['  save() {', '  save() { if (this.sink) this.sink(this.d); }\n  old2() {']] };
/** Otwarty masyw i opóźnienia przeglądarki. */
const GAME = [['m.trick?.(t)', 'm.trick?.({ deg: 0, back: 0, front: 0, slide: 0, held: 0, turn: 0, ...t })'], ["this.ui.fade(() => this.world.moveTo(s).then(() => { if (this.state === 'loading') this.begin(); }));", ''], ['setTimeout(() =>', 'later(() =>'], ['this.end(', 'this.stop('], ['this.end(', 'this.stop('], ['  end(crossed)', '  stop(crossed)'],
  ['this.perf(raw); ', ''], ['this.lights(); ', ''], [/\n    \{ const R = P\.rider, H = NET\.hit\.value;[^\n]*/, '\n    this.view.render(dt);'], ['W = innerWidth, H = innerHeight', 'W = this.view.w, H = this.view.h'], ['innerHeight > innerWidth', 'this.view.h > this.view.w']];
/** Siatkę, materiał i kości rysuje Rig; zostaje szkielet, pozycje i sprężyny. */
const SKIER = [['i.comp > s.comp', '(i.comp ?? 0) > s.comp'], ['parts(); this.width = lod || ghost ? Skier.size.npc : Skier.size.me; ', ''], [" this.root.updateMatrixWorld = function (f) { if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, f); };", ''], ["this.skeleton = new THREE.Skeleton(this.bones, INV.map((m) => m.clone())); this.mat = skierMaterial();", ''], [/\n    if \(ghost\) Object\.assign\(this\.mat, [^\n]*/, '']];
const FILES = [
  ...fs.readdirSync(SRC + 'phys').filter((f) => f.endsWith('.js')).map((f) => ['phys/' + f]), ['player.js'], ['butter.js'], ['util.js', { only: ['DEG', 'damp', 'rng', 'hashStr', 'Noise', 'clamp', 'sat', 'lerp', 'smooth', 'wrapPi'] }], ['data.js'], ['gear.js'], ['save.js', SAVE], ['camera.js', { drop: { CameraRig: ['swap', 'variant', 'changed', 'pov', 'spin', 'film'] } }], ['npc.js'], ['demo.js'], ['dev.js', { only: ['TAU', 'stunt'], head: true }], ['skier.js', { patch: SKIER, only: ['NAMES', 'BONE', 'COM', 'Skier', 'Spring', 'V', '_I', 'q', 'aim', 'randomOutfit', 'POV_HAND'], head: true, drop: { Skier: ['dress', 'cords', 'drape', 'setLight', 'flex', 'reachOut', 'dispose', 'size'] } }], ['game.js', { patch: GAME, natives: {}, drop: { Game: GAME_DROP } }], ['props.js', { only: ['RAMP', 'EDGE', 'PIPE', 'rampProfile'] }], ['snowmap.js', { only: ['BUMP', 'bumpAt'], head: true }],
  ['relief.js', { drop: { Relief: ['houses'] } }], ['massif.js', { as: 'wild', only: ['CH', '_o', 'rockSpots', 'cragSpots', 'onLine'], head: true, patch: [['const CH = 64, SB = 256, CELLT = 7.1, tick = () => new Promise((r) => setTimeout(r)), _o = { full: true }, _v = new THREE.Vector3(), _p = {}, NONE = [];', 'const CH = 64, _o = { full: true };'], ['function rockSpots(', 'export function rockSpots('], ['function cragSpots(', 'export function cragSpots('], ['function onLine(', 'export function onLine(']] }], ['crags.js', { only: ['SHAPES', 'place'], head: true }],
];
/** Miejsca, w których JS porównuje brakujące pole z liczbą (wynik: fałsz); w Luau to błąd. */
const PATCH = {
  'save.js': [["d.text.replace('{n}', n.toLocaleString('pl-PL'))", "d.text.gsub('{n}', fmtN(n))"], ["k.startsWith('secret:')", "k.sub(1, 7) === 'secret:'"]],
  'relief.js': [['c.area === this.area', 'true'], ['w.id.length * 17.3', 'strlen(w.id) * 17.3'], ['w.kicks = (c.kicks || []).map(([s, o, H, drop = 0]) => (', 'w.kicks = (c.kicks || []).map(([s, o, H, d0]) => { const drop = d0 || 0; return ('], ['W: drop ? 60 : 3.4 + H })); }', 'W: drop ? 60 : 3.4 + H }); }); }'], ['lerp(h, q.cy + (h - b) * 0.3, 0.8', 'lerp(h, q.cy + (h - b) * 0.3, 0.8']],
  'phys/joints.js': [['J.k < 1)', '(J.k ?? 1) < 1)']],
}, TAIL = { 'phys/body.js': BODY, 'relief.js': RELIEF, 'util.js': UTIL + `
local Rng = { __call = function(r) local a = bit32.band(r.a + 0x6d2b79f5, 0xffffffff) r.a = a local im, x, s = imul32, bit32.bxor, bit32.rshift local t = im(x(a, s(a, 15)), bit32.bor(a, 1)) t = x(bit32.band(t + im(x(t, s(t, 7)), bit32.bor(t, 61)), 0xffffffff), t) return x(t, s(t, 14)) / 4294967296 end }
Rng.__index = Rng
function Rng.range(r, lo, hi) return lo + r() * (hi - lo) end function Rng.int(r, lo, hi) return math.floor(lo + r() * (hi - lo + 1)) end function Rng.pick(r, a) return a[math.floor(r() * a.length)] end function Rng.sign(r) return if r() < 0.5 then -1 else 1 end
rng = function(seed) return setmetatable({ a = bit32.band(seed, 0xffffffff) }, Rng) end
local function fmtTime(s) if s == nil or s ~= s or math.abs(s) == math.huge then return "--:--.--" end local m = math.floor(s / 60) return string.format("%d:%05.2f", m, s - m * 60) end
local function fmtInt(n) local v = math.floor((n or 0) + 0.5) local q = string.format("%d", math.abs(v)):reverse():gsub("(%d%d%d)", "%1\\xA0\\xC2"):reverse() q = q:gsub("^\\xC2\\xA0", "") return (if v < 0 then "-" else "") .. q end` };
const HEAD = { 'relief.js': 'local function strlen(s: string): number return #s end local HOUSES = (require(script.Parent.blanc) :: any).HOUSES\n', 'save.js': 'local function fmtN(n) return (require(script.Parent.util) :: any).fmtInt(n) end local function today() return os.date("!%Y-%m-%d") end\n', 'game.js': 'local function later(f, ms) task.delay(ms / 1000, f) end\n', 'util.js': 'local function imul32(a: number, b: number): number local al, ah, bl, bh = bit32.band(a, 65535), bit32.rshift(a, 16), bit32.band(b, 65535), bit32.rshift(b, 16) return bit32.band(al * bl + bit32.lshift(bit32.band(ah * bl + al * bh, 65535), 16), 4294967295) end\n' };
/** Jeden przetłumaczony moduł. */
const SWAP = { 'relief.js': (s) => s.replace(/Float(64|32)Array\.from\(/g, 'Array.from(') };
export function one(f, o = FILES.find((q) => q[0] === f)?.[1] || {}) { let s = translate((SWAP[f] || ((q) => q))(fs.readFileSync(f.startsWith('/') ? f : SRC + f, 'utf8')), { file: f, req, ...o, patch: [...(PATCH[f] || []), ...(o.patch || [])] }); if (TAIL[f]) { const i = s.lastIndexOf('\nreturn {'); s = s.slice(0, i) + TAIL[f] + s.slice(i); if (f === 'util.js') s = s.replace('for i = 0, s.length - 1 do\n\t\th = JS.imul(JS.bxor(h, s:charCodeAt(i)), 16777619)', 'for i = 1, #s do\n\t\th = JS.imul(JS.bxor(h, string.byte(s, i)), 16777619)').replace('\nreturn {', '\nreturn {T = T, fmtTime = fmtTime, fmtInt = fmtInt, '); } if (HEAD[f]) s = s.replace(/\n(?=local )/, '\n' + HEAD[f]); return s; }
export function modules(extra = []) { const out = {}; for (const [f, o = {}] of [...FILES, ...extra]) out[o.as || name(f)] = one(f, o); return out; }
export const natives = () => Object.fromEntries(['JS', 'THREE', 'Solver', 'tracks', 'Blob', 'World'].map((n) => [n, fs.readFileSync(OUT + n + '.luau', 'utf8')]));
/** Jeden plik dla programu `luau`: moduły jako funkcje, `require` z własnej tablicy. */
export function bundle(mods, main) { const fix = (s) => s.replace(/^--!.*$/gm, '').replace(/require\(script\.Parent(?:\.(\w+)|\["([^"]+)"\])\)/g, (_, a, b) => `_req("${a || b}")`); return `--!native\n--!optimize 2\nlocal _mod, _done = {}, {}\nlocal function _req(n) if _done[n] == nil then if not _mod[n] then error("brak modułu " .. n) end _done[n] = _mod[n]() end return _done[n] end\n${Object.entries(mods).map(([k, s]) => `_mod["${k}"] = function()\n${fix(s)}\nend`).join('\n')}\n${fix(main)}\n`; }
if (process.argv[1] === fileURLToPath(import.meta.url)) { const M = modules(); for (const [k, s] of Object.entries(M)) fs.writeFileSync(OUT + k + '.luau', s); fs.writeFileSync(OUT + 'blanc.luau', blanc()); console.log('moduły:', Object.keys(M).length, 'znaków:', Object.values(M).reduce((a, s) => a + s.length, 0)); }
