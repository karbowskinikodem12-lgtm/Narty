// Testy chodzą w samym Node: te same moduły co w grze, tylko „three” i „rapier” wskazują na katalog vendor, jak w importmapie strony.
import { register } from 'node:module';
const root = new URL('../', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
const R = ${JSON.stringify(root)}, MAP = { three: 'vendor/three.module.js', rapier: 'vendor/rapier.js' };
export async function resolve(s, c, n) { const m = MAP[s] || (s.startsWith('three/addons/') ? 'vendor/addons/' + s.slice(13) : null); if (m) return { url: R + m, shortCircuit: true, format: 'module' }; const r = await n(s, c); if (r.url.startsWith(R) && r.url.endsWith('.js')) r.format = 'module'; return r; }
export async function load(u, c, n) { return n(u, u.startsWith(R) && u.endsWith('.js') ? { ...c, format: 'module' } : c); }`));
