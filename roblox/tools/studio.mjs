// Rozmowa z otwartym Roblox Studio przez wbudowany StudioMCP.
// node tools/studio.mjs list                     – lista narzędzi
// node tools/studio.mjs wywołania.json [katalog] – kolejne wywołania: [{"name": "...", "arguments": {...}}], obrazy trafiają do katalogu
// {"push": true}              – wysyła src/ do projektu: shared → ReplicatedStorage.Peakline, server → ServerScriptService, client → StarterPlayerScripts.Peakline
// {"need": "Edit"}            – przerywa, gdy Studio jest w innym trybie (nie zatrzymujemy gry, którą włączył ktoś inny)
// {"data": ["a"], "to": "…"}  – wysyła data/a.pk jako moduły do folderu (PeaklineData w ReplicatedStorage albo PeaklineBake w ServerStorage)
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
import { modules } from './pack.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), PLACE = '116541473990955';
const root = join(process.env.LOCALAPPDATA, 'Roblox', 'Versions');
const exe = readdirSync(root).map((d) => join(root, d, 'StudioMCP.exe')).filter(existsSync).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
if (!exe) throw new Error('Brak StudioMCP.exe');
const p = spawn(exe, [], { stdio: ['pipe', 'pipe', 'pipe'] });
let buf = '', id = 0; const wait = new Map();
p.stderr.on('data', (d) => process.env.DEBUG && process.stderr.write(d));
p.on('exit', (c) => { for (const w of wait.values()) w.reject(new Error('StudioMCP zakończył się: ' + c)); });
p.stdout.setEncoding('utf8'); p.stdout.on('data', (d) => {
  buf += d; let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue;
    let m; try { m = JSON.parse(line); } catch { continue; }
    const w = wait.get(m.id); if (w && !m.method) { wait.delete(m.id); m.error ? w.reject(new Error(JSON.stringify(m.error))) : w.resolve(m.result); }
  }
});
const send = (o) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...o }) + '\n');
const call = (method, params, ms = 110000) => new Promise((resolve, reject) => {
  const n = ++id; const t = setTimeout(() => { wait.delete(n); reject(new Error('Brak odpowiedzi: ' + method)); }, ms);
  wait.set(n, { resolve: (v) => { clearTimeout(t); resolve(v); }, reject: (e) => { clearTimeout(t); reject(e); } }); send({ id: n, method, params });
});
const quote = (s) => `[=====[\n${s.replace(/\r/g, '')}]=====]`, HEAD = `local function dir(p, n) local f = p:FindFirstChild(n) or Instance.new('Folder') f.Name = n f.Parent = p return f end\nlocal k = 0\nlocal function put(p, c, n, s) local o = p:FindFirstChild(n) if not o or o.ClassName ~= c then o = Instance.new(c) o.Name = n end o.Source = s o.Parent = p k += 1 end\n`;

let code = 0;
try {
  const info = await call('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'peakline', version: '1' } }, 20000);
  send({ method: 'notifications/initialized' });
  for (let i = 0; i < 3 && !(await call('tools/list', {})).tools.length; i++) await new Promise((r) => setTimeout(r, 500)); // Studio zgłasza się po chwili
  if (process.argv[2] === 'list') {
    console.log(JSON.stringify(info.serverInfo), info.instructions || '');
    for (const t of (await call('tools/list', {})).tools) console.log('\n##', t.name, '\n', t.description, '\n', JSON.stringify(t.inputSchema));
  } else {
    const file = resolve(process.argv[2]), out = process.argv[3] ? resolve(process.argv[3]) : dirname(file); let n = 0, sid = null;
    for (let i = 0; i < 30 && !sid; i++) {
      const t = (await call('tools/call', { name: 'list_roblox_studios', arguments: {} })).content?.[0]?.text || '{}'; const L = JSON.parse(t).studios || [];
      if (L.length > 1) throw new Error('Kilka otwartych projektów: ' + t); if (L.length) { sid = L[0].id; console.log('Studio:', JSON.stringify(L[0])); } else await new Promise((r) => setTimeout(r, 500));
    }
    if (!sid) throw new Error('Studio się nie zgłosiło');
    const luau = async (src) => { const r = await call('tools/call', { name: 'execute_luau', arguments: { studio_id: sid, datamodel_type: 'Edit', code: src } }); if (r.isError) throw new Error(r.content?.[0]?.text); return r.content?.[0]?.text; };
    if (!(await luau('return tostring(game.PlaceId)'))?.includes(PLACE)) throw new Error('Otwarty jest inny projekt niż PEAKLINE'); // nigdy nie zmieniaj cudzego projektu
    /** Wysyła moduły porcjami do 900 tysięcy znaków. */
    const put = async (L) => { let s = '', k = 0; const go = async () => { if (s) await luau(`${HEAD}${s}return k`); s = ''; }; for (const [where, cls, name, src] of L) { s += `put(${where}, '${cls}', '${name}', ${quote(src)})\n`; k++; if (s.length > 900000) await go(); } await go(); return k; };
    for (const c of JSON.parse(readFileSync(file, 'utf8'))) {
      const t0 = Date.now();
      if (c.sleep) { await new Promise((r) => setTimeout(r, c.sleep)); continue; }
      if (c.need) { const L = JSON.parse((await call('tools/call', { name: 'list_roblox_studios', arguments: {} })).content?.[0]?.text || '{}').studios || []; if (L[0]?.mode !== c.need) throw new Error(`Studio jest w trybie ${L[0]?.mode}, a potrzebny jest ${c.need}: nic nie ruszam, bo w grę może teraz grać właściciel`); continue; }
      if (c.push) {
        const L = [], walk = (d, where) => { if (existsSync(d)) for (const f of readdirSync(d)) { const q = join(d, f); if (statSync(q).isDirectory()) walk(q, `dir(${where}, '${f}')`); else if (f.endsWith('.luau')) L.push([where, f.endsWith('.server.luau') ? 'Script' : f.endsWith('.client.luau') ? 'LocalScript' : 'ModuleScript', f.replace(/(\.server|\.client)?\.luau$/, ''), readFileSync(q, 'utf8')]); } };
        walk(join(ROOT, 'src/shared'), "dir(game:GetService('ReplicatedStorage'), 'Peakline')"); if (c.push !== 'shared') { walk(join(ROOT, 'src/server'), "game:GetService('ServerScriptService')"); walk(join(ROOT, 'src/client'), "dir(game:GetService('StarterPlayer').StarterPlayerScripts, 'Peakline')"); }
        console.log('wysłano skryptów:', await put(L), Date.now() - t0, 'ms'); continue;
      }
      if (c.data) { const where = c.to === 'ReplicatedStorage' ? "dir(game:GetService('ReplicatedStorage'), 'PeaklineData')" : "dir(game:GetService('ServerStorage'), 'PeaklineBake')"; for (const d of c.data) { const L = modules(join(ROOT, 'data', d + '.pk')); await luau(`${HEAD}for _, m in ${where}:GetChildren() do if m.Name:match('^${d}_%d+$') then m:Destroy() end end return k`); console.log('dane', d, 'modułów:', await put(L.map(([name, src]) => [where, 'ModuleScript', name, src])), Date.now() - t0, 'ms'); } continue; }
      if (c.file) { c.name ||= 'execute_luau'; let s = readFileSync(resolve(dirname(file), c.file), 'utf8'); if (c.args) s = s.replace('= ...', () => '= ' + c.args); c.arguments = { ...(c.name === 'execute_luau' ? { datamodel_type: 'Edit' } : {}), ...c.arguments, [c.as || 'code']: s }; }
      const r = await call('tools/call', { name: c.name, arguments: { studio_id: sid, ...c.arguments } });
      for (const x of r.content || []) {
        if (x.type === 'image') { const f = join(out, `shot_${n++}.${(x.mimeType || 'image/png').split('/')[1]}`); writeFileSync(f, Buffer.from(x.data, 'base64')); console.log(`[${c.name}] obraz ${f}`); }
        else console.log(`[${c.name}]${r.isError ? ' BŁĄD' : ''}`, x.text ?? JSON.stringify(x), Date.now() - t0, 'ms');
      }
    }
  }
} catch (e) { console.error('BŁĄD', e.message); code = 1; }
p.kill(); process.exit(code);
