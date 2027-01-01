import test from 'node:test';
import assert from 'node:assert/strict';
import { slope, ride } from './lab.mjs';
import { SHOP, SLOTS, SKI_CATS, SKI_STATS, SETS, PERKS, START_GEAR, itemById, perksOf, setPrice, wornSet } from '../src/gear.js';
import { ZONES, halfWidth } from '../src/art.js';
import { skiParts, rocker } from '../src/gear3d.js';

const all = Object.entries(SHOP).flatMap(([cat, l]) => l.map((i) => ({ ...i, slot: cat })));
test('sklep: każdy przedmiot ma własny numer, nazwę, kolory i własną grafikę', () => {
  assert.equal(new Set(all.map((i) => i.id)).size, all.length); for (const [c] of SLOTS) assert.equal(new Set(SHOP[c].map((i) => i.name)).size, SHOP[c].length, c);
  assert.ok(SHOP.skis.length >= 30 && SHOP.jackets.length >= 20 && SHOP.pants.length >= 19 && SHOP.helmets.length >= 16);
  for (const i of all) { assert.ok(i.price >= 0 && i.lvl >= 1 && i.c?.length, i.id); if (i.perk) assert.ok(PERKS[i.perk[0]] && i.perk[1] > 0, i.id); for (const a of i.art || []) for (const z of [a[1]].flat()) for (const q of String(z).split(/[ ,+]/)) assert.ok(ZONES[q] || 'S B J P HS AL AR'.split(' ').includes(q), `${i.id}: strefa ${q}`); }
  for (const c of ['skis', 'jackets']) assert.equal(new Set(SHOP[c].map((i) => JSON.stringify([i.c, i.art]))).size, SHOP[c].length, `${c}: powtórzona grafika`);
});
test('narty: pięć kategorii, każda narta ma inny kształt, a kategoria własny charakter', () => {
  const mean = (c, j) => { const L = SHOP.skis.filter((s) => s.cat === c); assert.ok(L.length >= 4, c); return L.reduce((a, s) => a + s.st[j], 0) / L.length; }, top = (j) => Object.keys(SKI_CATS).sort((a, b) => mean(b, j) - mean(a, j))[0];
  assert.equal(SKI_STATS.length, 5); assert.equal(top(1), 'carving'); assert.equal(top(2), 'freestyle'); assert.equal(top(4), 'powder');
  const waist = (c) => { const L = SHOP.skis.filter((s) => s.cat === c); return L.reduce((a, s) => a + s.shape[3], 0) / L.length; }; assert.ok(waist('carving') < waist('allmtn') && waist('allmtn') < waist('freeride') && waist('freeride') < waist('powder'));
  assert.ok(new Set(SHOP.skis.map((s) => JSON.stringify(s.shape))).size >= 28);
});
test('narty: siatka każdego modelu jest poprawna i zgodna z podanymi wymiarami', () => {
  for (const s of SHOP.skis) for (const lod of [false, true]) { const P = [skiParts(s.shape, lod)].flat(2); assert.ok(P.length, s.id); let w = 0, lo = 1e9, hi = -1e9; for (const g of P) { const q = (g.g || g.geo || g).attributes?.position; if (!q) continue; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i); assert.ok(Number.isFinite(x + y + z), s.id); lo = Math.min(lo, z); hi = Math.max(hi, z); } w++; } assert.ok(w > 0, s.id); assert.ok(hi - lo > 1.2 && hi - lo < 2.3, `${s.id}: długość ${(hi - lo).toFixed(2)}`); assert.ok(halfWidth(s.shape, 0) > 25 && halfWidth(s.shape, 0) < 75, s.id); assert.ok(rocker(s.shape, 0) < 0.004, s.id); }
});
test('narty: kategoria naprawdę zmienia jazdę', () => {
  const go = (id, pw, T = 6) => { const w = slope(18, { pw }), r = ride(w, { v: 12, T, setup: (P) => { P.setSkis(id); P.place(0, 0, 0, 12); } }); assert.equal(r.falls?.length ?? 0, 0, id); return r.P.speed; };
  const carve = SHOP.skis.filter((s) => s.cat === 'carving').at(-1).id, powder = SHOP.skis.filter((s) => s.cat === 'powder').at(-1).id; const a = go(powder, 1), b = go(carve, 1); assert.ok(a > b + 0.4, `w puchu powder ${a.toFixed(1)}, carving ${b.toFixed(1)} m/s`);
});
test('komplety: części istnieją, razem są tańsze, a premia działa dopiero w całości', () => {
  for (const s of SETS) { assert.ok(Object.keys(s.parts).length >= 4, s.id); for (const [k, id] of Object.entries(s.parts)) assert.equal(itemById(k, id).id, id); const sum = Object.entries(s.parts).reduce((a, [k, id]) => a + itemById(k, id).price, 0); assert.ok(setPrice(s, []) < sum); const e = { ...START_GEAR, ...s.parts }, full = perksOf(e), part = perksOf({ ...e, jackets: 'j0' }); assert.equal(wornSet(e), s); assert.equal(wornSet({ ...e, jackets: 'j0' }), null); assert.ok(full[s.bonus[0]] >= part[s.bonus[0]] + s.bonus[1] / 100 - 1e-9); }
});
test('zapis: stary strój zamienia się w kurtkę i spodnie, a nagrody czekają na odkrycia', async () => {
  const M = new Map(); globalThis.localStorage = { getItem: (k) => M.get(k) ?? null, setItem: (k, v) => M.set(k, v) }; M.set('peakline-v2', JSON.stringify({ coins: 90000, xp: 400000, owned: ['s0', 'u0', 'h0', 'g0', 'u3'], equip: { skis: 's0', suits: 'u3', helmets: 'h0', goggles: 'g0' } }));
  const { profile: p } = await import('../src/save.js'), d = p.d; assert.equal(d.equip.jackets, 'j3'); assert.equal(d.equip.pants, 'pt3'); assert.equal(d.equip.suits, undefined); for (const [k] of SLOTS) assert.ok(d.owned.includes(d.equip[k]), k); assert.equal(d.coins, 90000);
  const sec = all.find((i) => i.sec); d.found = []; assert.equal(p.buyOrEquip(sec.slot, sec.id), 'secret'); d.found = Array.from({ length: sec.sec }, (_, i) => `secret:t${i}`); assert.equal(p.buyOrEquip(sec.slot, sec.id), 'bought'); assert.equal(d.equip[sec.slot], sec.id);
  const s = SETS[0], had = d.coins, price = setPrice(s, d.owned); assert.equal(p.buySet(s), 'bought'); assert.equal(d.coins, had - price); assert.equal(wornSet(d.equip), s); assert.equal(JSON.parse(M.get('peakline-v2')).equip.jackets, s.parts.jackets);
});
