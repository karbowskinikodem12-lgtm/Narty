// Ubrania: prawdziwa geometria kurtki i spodni z modelu narciarza, prowadzona jazdą z symulacji, bez przeglądarki.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { FRAME, V, slope, ride } from './lab.mjs';
import { Cloth, buildCage, CAPS } from '../src/cloth.js';
import { Skier } from '../src/skier.js';

// ---- mały czytnik GLB: potrzebne są tylko położenia i wagi kości
const file = fs.readFileSync(new URL('../assets/skier.glb', import.meta.url)), size = file.readUInt32LE(12), J = JSON.parse(file.subarray(20, 20 + size)), BIN = file.subarray(28 + size), view = new DataView(BIN.buffer, BIN.byteOffset);
const READ = { 5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767], 5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 1], 5126: [4, 'getFloat32', 1] }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function attribute(i) { const a = J.accessors[i], b = J.bufferViews[a.bufferView], k = SIZE[a.type], [w, get, one] = READ[a.componentType], step = b.byteStride || w * k, at = (b.byteOffset || 0) + (a.byteOffset || 0), out = new Float32Array(a.count * k); for (let j = 0; j < a.count; j++) for (let c = 0; c < k; c++) out[j * k + c] = view[get](at + j * step + c * w, true) / (a.normalized ? one : 1); return new THREE.BufferAttribute(out, k); }
function geometry(name) { const A = J.meshes.find((m) => m.name === name).primitives[0].attributes, g = new THREE.BufferGeometry(); g.setAttribute('position', attribute(A.POSITION)); if (A.JOINTS_0 !== undefined) { g.setAttribute('skinIndex', attribute(A.JOINTS_0)); g.setAttribute('skinWeight', attribute(A.WEIGHTS_0)); } return g; }
const inverse = attribute(J.skins[0].inverseBindMatrices), INV = Array.from({ length: inverse.count }, (_, i) => new THREE.Matrix4().fromArray(inverse.array, i * 16));
const cage = buildCage(geometry('jacket'), geometry('pants'), ['L', 'R'].flatMap((e) => ['boot.shell', 'boot.cuff', 'boot.strap', 'boot.buckle'].map((q) => geometry(q + e))));
/** Narciarz z kośćmi i tkaniną, ale bez rysowania. */
function dressed() {
  const S = Object.create(Skier.prototype); S.root = new THREE.Group(); S.pivot = new THREE.Group(); S.rig = new THREE.Group(); S.root.add(S.pivot); S.pivot.add(S.rig); S.pivot.position.y = 0.92; S.rig.position.y = -0.92; S.bones = INV.map(() => new THREE.Bone()); S.pdir = [V(0, -1, 0.4), V(0, -1, 0.4)]; S.view = { dist: 0, floor: null, lo: false }; S.pose = () => {};
  S.mat = { userData: { u: { uFlexF: { value: [0, 1].map(() => V()) }, uFlexR: { value: [0, 1].map(() => new THREE.Vector2()) }, uTwist: { value: new THREE.Vector4() }, uClT: { value: null }, uCl: { value: 0 }, uPom: { value: V() }, uHair: { value: V() } } } }; S.cloth = new Cloth(cage, S.mat.userData.u, INV, null); return S;
}
/** Części siatki po 16 punktów w rzędzie: tułów, rękawy, nogawki. */
const PART = { jacket: [0, 8], armL: [8, 16], armR: [16, 24], legL: [24, 33], legR: [33, 42] }, NU = 16;
/** Jaka część dołu kurtki (%) wchodzi głębiej niż 3 cm w uda, które są kapsułami prowadzonymi przez kości. */
function inside(C) {
  let deep = 0, n = 0; const p = V(); for (const c of [0, 1]) { const o = c * 6, a = V().fromArray(C.cap1, o), u = V().fromArray(C.cap1, o + 3).sub(a), [, , ra, rb] = CAPS[c];
    for (let q = 4 * NU; q < PART.jacket[1] * NU; q++) { p.fromArray(C.x, q * 3).sub(a); const t = Math.min(1, Math.max(0, p.dot(u) / u.lengthSq())); n++; if (ra + (rb - ra) * t - p.addScaledVector(u, -t).length() > 0.03) deep++; } } return (deep / n) * 100;
}
/** Jazda w ubraniu: największe i średnie odsunięcie od ciała (cm), ruch względem ciała (cm/s) i udział drgających punktów. */
function wear(world, input, { v, T = 5, from = 1 }) {
  const S = dressed(), C = S.cloth, max = {}, mean = {}, move = {}; for (const k in PART) max[k] = mean[k] = move[k] = 0; let n = 0, bad = 0, shake = 0, all = 0, a = null, b = null, long = 0, air = 0, hits = 0, deep = 0;
  ride(world, { v, T, skier: S, input, each: (t, P) => {
    if (t < from) return; const N = C.x.length, o = new Float64Array(N); for (let i = 0; i < N; i++) o[i] = C.x[i] - C.A1[i]; if (o.some((x) => !(Math.abs(x) < 1))) bad++; n++; if (P.air) air++; hits += C.hits; deep += inside(C);
    for (const k in PART) for (let q = PART[k][0] * NU; q < PART[k][1] * NU; q++) { const c = (PART[k][1] - PART[k][0]) * NU, d = Math.hypot(o[q * 3], o[q * 3 + 1], o[q * 3 + 2]) * 100; max[k] = Math.max(max[k], d); mean[k] += d / c; if (a) move[k] += (Math.hypot(o[q * 3] - a[q * 3], o[q * 3 + 1] - a[q * 3 + 1], o[q * 3 + 2] - a[q * 3 + 2]) * 100) / FRAME / c; }
    if (b) for (let i = 0; i < N; i++) { const p = o[i] - a[i], r = a[i] - b[i]; all++; if (Math.abs(p) > 0.006 && Math.abs(r) > 0.006 && p * r < 0) shake++; } b = a; a = o;
    let s = 0; for (let q = 0; q < C.ca.length; q++) { if (C.ck[q] < 1) continue; const i = C.ca[q], j = C.cb[q]; if (Math.hypot(C.x[i] - C.x[j], C.x[i + 1] - C.x[j + 1], C.x[i + 2] - C.x[j + 2]) / C.ce[q] > 1.06) s++; } long += s / C.ca.length;
  } }); for (const k in PART) { mean[k] /= n; move[k] /= n; } return { max, mean, move, bad, shake: (shake / all) * 100, long: (long / n) * 100, air, hits: hits / n, deep: deep / n };
}
const RUN = { stand: [slope(0), () => ({ hold: 1 }), { v: 0, T: 4 }], cruise: [slope(14), () => ({}), { v: 12 }], fast: [slope(14), () => ({ ly: 1 }), { v: 26 }], slalom: [slope(14), (t) => ({ lx: Math.sign(Math.sin(t * 3.6)) }), { v: 12, T: 6 }], flip: [slope(14, { ramp: 'mega', at: 40 }), (t, P) => ({ crouch: t > 1 && t < 2 ? 1 : 0, ry: P.air && P.airT < 0.8 ? -1 : 0 }), { v: 20 }], spin: [slope(14, { ramp: 'big', at: 40 }), (t, P) => ({ crouch: t > 1 && t < 2 ? 1 : 0, rx: P.air && P.airT < 1 ? 1 : 0 }), { v: 19 }] };
const W = Object.fromEntries(Object.entries(RUN).map(([k, a]) => [k, wear(...a)])), sum = (m) => Object.values(m).reduce((x, y) => x + y, 0), say = (r) => JSON.stringify(r, (k, x) => (typeof x === 'number' ? +x.toFixed(2) : x));

test('ubrania: tkanina jest stabilna, nie drga i nie rozciąga się w żadnej sytuacji', () => { for (const [k, r] of Object.entries(W)) { assert.equal(r.bad, 0, `${k}: błędne położenia`); assert.ok(r.shake < 1, `${k}: drgania ${r.shake.toFixed(2)}%`); assert.ok(r.long < 6, `${k}: rozciągnięte ${r.long.toFixed(1)}% nici`); assert.ok(Math.max(...Object.values(r.max)) < 22, `${k}: ${say(r.max)}`); } });
test('ubrania: na postoju wiszą spokojnie, a wiatr przy prędkości porusza kurtką coraz mocniej', () => { assert.ok(sum(W.stand.move) < sum(W.cruise.move) && sum(W.cruise.move) < sum(W.fast.move), [W.stand, W.cruise, W.fast].map((r) => sum(r.move).toFixed(1)).join(' < ')); assert.ok(W.fast.mean.jacket > W.stand.mean.jacket, 'pęd powietrza odsuwa kurtkę'); });
test('ubrania: nogawki reagują na pracę nóg, rękawy na ruch ramion', () => { assert.ok(W.slalom.move.legL > W.cruise.move.legL * 1.12 && W.slalom.move.legR > W.cruise.move.legR * 1.12, `nogawki ${say(W.slalom.move)} / ${say(W.cruise.move)}`); assert.ok(W.slalom.move.armL + W.slalom.move.armR > W.stand.move.armL + W.stand.move.armR); });
test('ubrania: podczas salta i obrotu materiał pracuje mocniej niż w spokojnej jeździe', () => { for (const k of ['flip', 'spin']) { assert.ok(W[k].air > 40, 'był lot'); assert.ok(W[k].move.jacket > W.cruise.move.jacket, `${k}: ${say(W[k].move)} / ${say(W.cruise.move)}`); } });
test('ubrania: kurtka opiera się na ciele i nie wchodzi w uda', () => { for (const [k, r] of Object.entries(W)) { assert.ok(r.hits > 0, `${k}: brak kontaktu z ciałem`); assert.ok(r.deep < (['flip', 'spin'].includes(k) ? 1.5 : 0.4), `${k}: ${r.deep.toFixed(2)}% dołu kurtki w udach`); } });
