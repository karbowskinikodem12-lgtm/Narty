// Prosty serwer lokalny bez zależności: node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), port = +process.argv[2] || 8080;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
createServer(async (q, s) => {
  try {
    const p = normalize(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname))); if (p !== root && !p.startsWith(root.endsWith(sep) ? root : root + sep)) throw 0;
    const f = p.endsWith(sep) || p === root ? join(p, 'index.html') : p; s.writeHead(200, { 'content-type': T[extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); s.end(await readFile(f));
  } catch { if (!s.headersSent) s.writeHead(404); s.end('404'); }
}).listen(port, '127.0.0.1', () => console.log(`Gra działa: http://localhost:${port}`));
