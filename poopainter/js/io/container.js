// The container: any plain object, with typed arrays anywhere inside it, to bytes and back.
//
//   0   'PPNT'
//   4   u32 version (1)
//   8   u32 length of the JSON, bytes
//   12  u32 length of the blob area, bytes
//   16  JSON, UTF-8: {root: <tree>, blobs: [[type, offset, elementCount], ...]}
//   ..  zeros up to the next multiple of 8
//   ..  blob area; each blob starts on a multiple of 8, offsets count from the start of the area
//
// All little-endian (as is every machine this runs on). In the tree {"$t": i} stands for blob i,
// {"$n": "NaN" | "Infinity" | "-Infinity"} for a number JSON cannot say, and {"$o": {...}} wraps a
// real object that happens to have a key starting with "$". ArrayBuffers are blobs of type "ArrayBuffer".
import { PoopFileError } from './errors.js';

export const VERSION = 1;
const MAGIC = 0x544e5050; // 'PPNT' read as little-endian u32
const HEAD = 16;
const MAX_JSON = 48 * 1024 * 1024;
const MAX_BLOBS = 20000;
const MAX_DEPTH = 64;

const TYPES = { ArrayBuffer: Uint8Array };
for (const n of ['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array',
  'Uint32Array', 'Float16Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array']) {
  if (typeof globalThis[n] === 'function') TYPES[n] = globalThis[n];
}
const bad = (m) => new PoopFileError('corrupt', m);
const pad8 = (n) => (n + 7) & ~7;

/**
 * @returns {Uint8Array[]} pieces. They are VIEWS of the arrays in `root`: copy them (new Blob(pieces)
 *   does) in the same task, before anything moves on and writes to them.
 */
export function encodeParts(root) {
  const blobs = [], table = [], seen = new Map();
  let size = 0;
  const ref = (view, type) => {
    // the same array twice in the tree is stored once
    if (seen.has(view)) return { $t: seen.get(view) };
    const i = table.length;
    const bytes = type === 'ArrayBuffer' ? new Uint8Array(view) : new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    table.push([type, size, type === 'ArrayBuffer' ? bytes.length : view.length]);
    blobs.push(bytes);
    size = size + bytes.length;
    const gap = -size & 7;
    if (gap) { blobs.push(new Uint8Array(gap)); size += gap; }
    seen.set(view, i);
    return { $t: i };
  };
  const conv = (v, depth) => {
    if (depth > MAX_DEPTH) throw new TypeError('too deep, or it contains itself');
    if (typeof v === 'number') return Number.isFinite(v) ? v : { $n: String(v) };
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v !== 'object') return undefined; // functions, undefined, symbols: dropped, as JSON does
    if (v instanceof ArrayBuffer) return ref(v, 'ArrayBuffer');
    if (ArrayBuffer.isView(v)) {
      const type = v[Symbol.toStringTag];
      if (!TYPES[type]) throw new TypeError(`cannot store a ${type}`);
      return ref(v, type);
    }
    if (Array.isArray(v)) return v.map((x) => conv(x, depth + 1) ?? null);
    const out = {};
    let odd = false;
    for (const k of Object.keys(v)) {
      const c = conv(v[k], depth + 1);
      if (c === undefined || k === '__proto__') continue;
      out[k] = c;
      if (k[0] === '$') odd = true;
    }
    return odd ? { $o: out } : out;
  };
  const tree = conv(root, 0);
  const json = new TextEncoder().encode(JSON.stringify({ root: tree ?? null, blobs: table }));
  const head = new Uint8Array(HEAD), dv = new DataView(head.buffer);
  dv.setUint32(0, MAGIC, true);
  dv.setUint32(4, VERSION, true);
  dv.setUint32(8, json.length, true);
  dv.setUint32(12, size, true);
  return [head, json, new Uint8Array(pad8(json.length) - json.length), ...blobs];
}

/** Bytes back to the object. Every array comes back as its own copy, of the type it had. */
export function decode(bytes) {
  if (bytes.length < HEAD) throw bad('container too short');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== MAGIC) throw bad('not a Poopainter container');
  const version = dv.getUint32(4, true);
  if (version > VERSION) throw new PoopFileError('version', `container version ${version}`);
  if (version < 1) throw bad('container version 0');
  const jsonLen = dv.getUint32(8, true), blobLen = dv.getUint32(12, true);
  if (jsonLen > MAX_JSON) throw new PoopFileError('too-big', 'header too big');
  // exact, so nothing below can be asked to reach (or allocate) beyond what is really here
  const base = HEAD + Math.ceil(jsonLen / 8) * 8;
  if (base + blobLen !== bytes.length) throw bad('container lengths do not add up');

  let doc;
  try {
    doc = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(HEAD, HEAD + jsonLen)));
  } catch { throw bad('container header is not JSON'); }
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.blobs)) throw bad('container header is wrong');
  if (doc.blobs.length > MAX_BLOBS) throw new PoopFileError('too-big', 'too many arrays');

  let sum = 0;
  const views = doc.blobs.map((e) => {
    if (!Array.isArray(e) || typeof e[0] !== 'string') throw bad('bad array entry');
    const [type, off, len] = e;
    const C = Object.hasOwn(TYPES, type) ? TYPES[type] : null;
    if (!C) throw type === 'Float16Array' ? new PoopFileError('unsupported', type) : bad('unknown array type');
    if (!Number.isSafeInteger(off) || !Number.isSafeInteger(len) || off < 0 || len < 0 || off % 8) throw bad('bad array range');
    const n = len * C.BYTES_PER_ELEMENT;
    if (n > blobLen || off > blobLen - n) throw bad('array out of range');
    // overlapping entries could make a small file unpack into a huge one
    if ((sum += n) > blobLen) throw bad('arrays overlap');
    return { type, C, off: base + off, n, value: null };
  });
  const fetchBlob = (i) => {
    const v = Number.isInteger(i) ? views[i] : null;
    if (!v) throw bad('reference to an array that is not there');
    if (!v.value) {
      const copy = bytes.slice(v.off, v.off + v.n).buffer;
      v.value = v.type === 'ArrayBuffer' ? copy : new v.C(copy);
    }
    return v.value;
  };
  const back = (v, depth) => {
    if (depth > MAX_DEPTH * 2) throw bad('nested too deep');
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map((x) => back(x, depth + 1));
    if (Object.hasOwn(v, '$t')) return fetchBlob(v.$t);
    if (Object.hasOwn(v, '$n')) {
      if (v.$n === 'NaN') return NaN;
      if (v.$n === 'Infinity') return Infinity;
      if (v.$n === '-Infinity') return -Infinity;
      throw bad('bad number');
    }
    if (Object.hasOwn(v, '$o')) {
      v = v.$o;
      if (v === null || typeof v !== 'object' || Array.isArray(v)) throw bad('bad object');
    }
    const out = {};
    for (const k of Object.keys(v)) if (k !== '__proto__') out[k] = back(v[k], depth + 1);
    return out;
  };
  return back(doc.root, 0);
}
