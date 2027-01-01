// Buduje moduły Luau z kodu gry: node roblox/tools/build.mjs (wymaga acorn). `--bundle plik` skleja je w jeden skrypt dla programu luau (testy bez Robloxa).
import { translate } from './js2luau.mjs'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, '../../src/'), OUT = path.join(HERE, '../src/shared/phys/'), name = (m) => path.basename(m, '.js');
const MAP = { three: 'require(script.Parent.THREE)', rapier: 'require(script.Parent.Solver).default' }, req = (m) => MAP[m] || `require(script.Parent["${name(m)}"])`;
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
const FILES = [
  ...fs.readdirSync(SRC + 'phys').filter((f) => f.endsWith('.js')).map((f) => ['phys/' + f]), ['player.js'], ['butter.js'], ['util.js', { only: ['DEG', 'damp', 'rng', 'hashStr', 'Noise', 'clamp', 'sat', 'lerp', 'smooth', 'wrapPi'] }], ['data.js'], ['gear.js'], ['props.js', { only: ['RAMP', 'EDGE', 'PIPE', 'rampProfile'] }], ['snowmap.js', { only: ['BUMP', 'bumpAt'], head: true }],
];
/** Miejsca, w których JS porównuje brakujące pole z liczbą (wynik: fałsz); w Luau to błąd. */
const PATCH = {
  'phys/joints.js': [['J.k < 1)', '(J.k ?? 1) < 1)']],
}, TAIL = { 'phys/body.js': BODY, 'util.js': `
local Rng = { __call = function(r) local a = bit32.band(r.a + 0x6d2b79f5, 0xffffffff) r.a = a local im, x, s = imul32, bit32.bxor, bit32.rshift local t = im(x(a, s(a, 15)), bit32.bor(a, 1)) t = x(bit32.band(t + im(x(t, s(t, 7)), bit32.bor(t, 61)), 0xffffffff), t) return x(t, s(t, 14)) / 4294967296 end }
Rng.__index = Rng
function Rng.range(r, lo, hi) return lo + r() * (hi - lo) end function Rng.int(r, lo, hi) return math.floor(lo + r() * (hi - lo + 1)) end function Rng.pick(r, a) return a[math.floor(r() * a.length)] end function Rng.sign(r) return if r() < 0.5 then -1 else 1 end
rng = function(seed) return setmetatable({ a = bit32.band(seed, 0xffffffff) }, Rng) end` };
const HEAD = { 'util.js': 'local function imul32(a: number, b: number): number local al, ah, bl, bh = bit32.band(a, 65535), bit32.rshift(a, 16), bit32.band(b, 65535), bit32.rshift(b, 16) return bit32.band(al * bl + bit32.lshift(bit32.band(ah * bl + al * bh, 65535), 16), 4294967295) end\n' };
export function modules(extra = []) {
  const out = {}; for (const [f, o = {}] of [...FILES, ...extra]) { let s = translate(fs.readFileSync(f.startsWith('/') ? f : SRC + f, 'utf8'), { file: f, req, patch: PATCH[f] || [], ...o }); if (TAIL[f]) { const i = s.lastIndexOf('\nreturn {'); s = s.slice(0, i) + TAIL[f] + s.slice(i); } if (HEAD[f]) s = s.replace(/\n(?=local )/, '\n' + HEAD[f]); out[o.as || name(f)] = s; } return out;
}
export const natives = () => Object.fromEntries(['JS', 'THREE', 'Solver', 'tracks', 'Blob', 'World'].map((n) => [n, fs.readFileSync(OUT + n + '.luau', 'utf8')]));
/** Jeden plik dla programu `luau`: moduły jako funkcje, `require` z własnej tablicy. */
export function bundle(mods, main) { const fix = (s) => s.replace(/^--!.*$/gm, '').replace(/require\(script\.Parent(?:\.(\w+)|\["([^"]+)"\])\)/g, (_, a, b) => `_req("${a || b}")`); return `--!native\n--!optimize 2\nlocal _mod, _done = {}, {}\nlocal function _req(n) if _done[n] == nil then if not _mod[n] then error("brak modułu " .. n) end _done[n] = _mod[n]() end return _done[n] end\n${Object.entries(mods).map(([k, s]) => `_mod["${k}"] = function()\n${fix(s)}\nend`).join('\n')}\n${fix(main)}\n`; }
if (process.argv[1] === fileURLToPath(import.meta.url)) { const M = modules(); for (const [k, s] of Object.entries(M)) fs.writeFileSync(OUT + k + '.luau', s); console.log('moduły:', Object.keys(M).length, 'znaków:', Object.values(M).reduce((a, s) => a + s.length, 0)); }
