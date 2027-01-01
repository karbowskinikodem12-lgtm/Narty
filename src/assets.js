// Wczytywanie modeli GLB i tekstur. W wersji jednoplikowej dane są wbudowane w stronę (window.__PACK).
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';

/** `dem`, `far`: mapy wysokości i wyglądu z daleka dla każdego regionu otwartego świata. */
export const assets = { tex: {}, glb: {}, dem: {}, far: {}, near: null };
const GLB = { skier: 'skier.glb', resort: 'resort.glb' };
const TEX = { skier: ['skier.webp'], snow: ['snow.webp', 'r'], rock: ['rock.webp', 'r'], wood: ['wood.webp', 'rs'], woodN: ['wood_n.webp', 'r'], boulder: ['boulder.webp', 's'], boulderN: ['boulder_n.webp'] };
/** Region: wysokości, normalne z cieniem, las z trasami i obraz mapy do menu. Drugi region wczytuje się dopiero przy pierwszym otwarciu. */
const AREA = { massif: ['alps_h.webp', 'massif_n.webp', 'massif_c.webp', 'massif_map.webp'], oberland: ['oberland_h.webp', 'oberland_n.webp', 'oberland_c.webp', 'oberland_map.webp'] };

async function bytes(f) {
  const p = globalThis.__PACK?.[f];
  if (p) { const s = atob(p), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); delete globalThis.__PACK[f]; return u.buffer; }
  const r = await fetch(new URL(`../assets/${f}`, import.meta.url)); if (!r.ok) throw new Error(`Nie można wczytać ${f} (${r.status})`); return r.arrayBuffer();
}
const bitmap = async (f) => createImageBitmap(new Blob([await bytes(f)], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
async function texture([f, flags = '']) {
  const t = new THREE.Texture(await bitmap(f)); t.flipY = false; t.colorSpace = flags.includes('s') ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (flags.includes('r')) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** Mapa wysokości prawdziwych Alp, komórki po 53,1 m: 16 bitów w kanałach R i G, 1/4 m na jednostkę. */
async function heights(f) {
  const b = await bitmap(f), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, h = new Float32Array(c.width * c.height);
  for (let i = 0; i < h.length; i++) h[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 4; return { h, w: c.width, n: c.height };
}
const areas = {};
export const loadArea = (id) => (areas[id] ||= (async () => { const [h, n, c] = AREA[id], [H, N, C] = await Promise.all([heights(h), texture([n]), texture([c])]); assets.dem[id] = H; assets.far[id] = { n: N, c: C }; })().catch((e) => { delete areas[id]; throw e; }));
/** Kwadratowy wycinek mapy: panorama za pojedynczymi trasami. */
function cut({ h, w }, u, v, n) { const o = new Float32Array(n * n); for (let j = 0; j < n; j++) o.set(h.subarray((v + j) * w + u, (v + j) * w + u + n), j * n); return { h: o, n }; }
export async function loadAssets(onProgress = () => {}) {
  const L = new GLTFLoader(), jobs = [], n = Object.keys(GLB).length + Object.keys(TEX).length + 1; let k = 0; const done = () => onProgress(++k / n);
  for (const id in GLB) jobs.push(bytes(GLB[id]).then((b) => L.parseAsync(b, '')).then((g) => { assets.glb[id] = g; done(); }));
  for (const id in TEX) jobs.push(texture(TEX[id]).then((t) => { assets.tex[id] = t; done(); })); jobs.push(loadArea('massif').then(() => { assets.near = cut(assets.dem.massif, 960, 0, 768); done(); }));
  await Promise.all(jobs); return assets;
}
/** Obraz mapy regionu do menu, wczytywany dopiero przy pierwszym otwarciu mapy. */
const mapImg = {};
export const mapImage = (id) => (mapImg[id] ||= bitmap(AREA[id][3]).catch((e) => { mapImg[id] = null; throw e; }));
const cache = new Map();
/** Prymitywy modelu z resort.glb: [{material, geometry}] */
export function model(name) {
  if (cache.has(name)) return cache.get(name); const g = assets.glb.resort, J = g.parser.json, out = [];
  g.scene.traverse((o) => { if (!o.isMesh) return; const a = g.parser.associations.get(o), m = J.meshes[a.meshes]; if (m.name !== name) return; const p = m.primitives[a.primitives ?? 0]; out.push({ material: p.material == null ? null : J.materials[p.material].name, geometry: o.geometry }); });
  if (!out.length) throw new Error(`Brak modelu ${name}`); cache.set(name, out); return out;
}
