// Pakowanie danych gry do modułów Luau: jeden bufor ściśnięty zstd (Roblox rozpakowuje go sam w JSONDecode) i spis pól obok.
import zlib from 'node:zlib'; import fs from 'node:fs'; import path from 'node:path';
const SIZE = { u8: 1, i8: 1, u16: 2, i16: 2, i32: 4, f32: 4 };
export class Pack {
  constructor() { this.parts = []; this.len = 0; }
  /** Zapisuje tablicę i oddaje jej opis [rodzaj, początek, liczba, krok różnic]. Krok > 0: zapisane są różnice między kolejnymi wartościami, bo lepiej się ściskają. */
  put(type, arr, delta = 0) {
    const s = SIZE[type], n = arr.length, b = Buffer.alloc(n * s), dv = new DataView(b.buffer, b.byteOffset), m = s === 1 ? 0xff : s === 2 ? 0xffff : 0xffffffff; while (this.len % 4) { this.parts.push(Buffer.alloc(1)); this.len++; }
    for (let i = 0; i < n; i++) { let v = arr[i]; if (type === 'f32') { dv.setFloat32(i * 4, v, true); continue; } if (delta) v = v - (i >= delta ? arr[i - delta] : 0); v = (v & m) >>> 0; if (s === 1) b[i] = v; else if (s === 2) dv.setUint16(i * 2, v, true); else dv.setUint32(i * 4, v, true); }
    // bajty starsze i młodsze osobno: dwa spokojne ciągi zamiast jednego poszarpanego
    let out = b; if (s === 2) { out = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) { out[i] = b[i * 2]; out[n + i] = b[i * 2 + 1]; } }
    const at = this.len; this.parts.push(out); this.len += out.length; return [type, at, n, delta];
  }
  blob() { return Buffer.concat(this.parts); }
}
/** Zapisuje `nazwa.pk`: długość opisu (4 bajty), opis JSON i bufor zstd. W module Luau staje się to napisem JSON, który rozpakowuje HttpService (patrz modules). */
export function save(dir, name, meta, pack) {
  const blob = pack.blob(), z = zlib.zstdCompressSync(blob, { params: { [zlib.constants.ZSTD_c_compressionLevel]: 19 } }), j = Buffer.from(JSON.stringify(meta)), n = Buffer.alloc(4); n.writeUInt32LE(j.length); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name + '.pk'), Buffer.concat([n, j, z])); return { raw: blob.length, z: z.length + j.length };
}
/** Moduły Luau z pliku .pk: [[nazwa, kod], …], każdy najwyżej 180 tysięcy znaków. */
export function modules(file) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(0), json = `{"meta":${b.toString('utf8', 4, 4 + n)},"blob":{"m":null,"t":"buffer","zbase64":"${b.toString('base64', 4 + n)}"}}`, L = [], N = 180000, name = path.basename(file, '.pk'); for (let i = 0; i < json.length; i += N) L.push([`${name}_${L.length + 1}`, `return [==[${json.slice(i, i + N)}]==]\n`]); return L;
}
/** Opis i rozpakowany bufor, do sprawdzania w Node. */
export const load = (file) => { const b = fs.readFileSync(file), n = b.readUInt32LE(0); return { meta: JSON.parse(b.toString('utf8', 4, 4 + n)), blob: zlib.zstdDecompressSync(b.subarray(4 + n)) }; };
