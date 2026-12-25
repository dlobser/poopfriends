// PNG chunk surgery: CRC32, walking the chunks, slipping our private `poOp` chunks in before IEND and
// getting their contents out again. Pure byte work, no DOM.
//
// The name: lowercase 1st letter = ancillary (viewers must skip it), lowercase 2nd = private,
// uppercase 3rd = required by the spec, lowercase 4th = safe for editors to copy.
import { PoopFileError } from './errors.js';

export const CHUNK = 'poOp';
const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
/** One chunk carries at most this many bytes; a bigger payload is spread over several. */
export const MAX_CHUNK = 64 * 1024 * 1024;
const MAX_PARTS = 64;

/* ── CRC32, eight bytes at a time (payloads run to tens of megabytes) ── */
const T = new Uint32Array(256 * 8);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  T[n] = c;
}
for (let n = 0; n < 256; n++) for (let t = 1; t < 8; t++) {
  const p = T[(t - 1) * 256 + n];
  T[t * 256 + n] = T[p & 255] ^ (p >>> 8);
}
/** CRC32 of `bytes`; pass the previous result as `crc` to continue over several pieces. */
export function crc32(bytes, crc = 0) {
  let c = ~crc, i = 0;
  const n = bytes.length, n8 = n - 7;
  for (; i < n8; i += 8) {
    c ^= bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16) | (bytes[i + 3] << 24);
    c = T[1792 + (c & 255)] ^ T[1536 + ((c >>> 8) & 255)] ^ T[1280 + ((c >>> 16) & 255)] ^ T[1024 + (c >>> 24)]
      ^ T[768 + bytes[i + 4]] ^ T[512 + bytes[i + 5]] ^ T[256 + bytes[i + 6]] ^ T[bytes[i + 7]];
  }
  for (; i < n; i++) c = T[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

const u32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const putU32 = (b, o, v) => { b[o] = v >>> 24; b[o + 1] = v >>> 16; b[o + 2] = v >>> 8; b[o + 3] = v; };
const nameAt = (b, o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

export function isPNG(b) {
  if (!b || b.length < 8) return false;
  for (let i = 0; i < 8; i++) if (b[i] !== SIG[i]) return false;
  return true;
}

/** List the chunks: [{name, start, dataStart, length}]. Throws unless the file is whole, IHDR to IEND. */
export function walk(b) {
  if (!isPNG(b)) throw new PoopFileError('not-png', 'no PNG signature');
  const list = [];
  let o = 8;
  while (o + 12 <= b.length) {
    const length = u32(b, o), name = nameAt(b, o + 4);
    if (length > b.length - o - 12) throw new PoopFileError('corrupt', `chunk ${JSON.stringify(name)} runs past the end`);
    if (!list.length && (name !== 'IHDR' || length !== 13)) throw new PoopFileError('corrupt', 'no IHDR');
    list.push({ name, start: o, dataStart: o + 8, length });
    o += 12 + length;
    if (name === 'IEND') return list;
  }
  throw new PoopFileError('corrupt', 'no IEND: the file is cut short');
}

/** {width, height} from the header, or null */
export function pngSize(b) {
  return isPNG(b) && b.length >= 24 && nameAt(b, 12) === 'IHDR' ? { width: u32(b, 16), height: u32(b, 20) } : null;
}

/** The pieces of one finished chunk, ready for a Blob. `pieces` are concatenated to form its data. */
export function makeChunk(name, pieces) {
  let length = 0;
  for (const p of pieces) length += p.length;
  const head = new Uint8Array(8), tail = new Uint8Array(4);
  putU32(head, 0, length);
  for (let i = 0; i < 4; i++) head[4 + i] = name.charCodeAt(i);
  let crc = crc32(head.subarray(4));
  for (const p of pieces) crc = crc32(p, crc);
  putU32(tail, 0, crc);
  return [head, ...pieces, tail];
}

/** Each chunk starts with 'POOP' | u16 index | u16 count (little-endian), then its slice of the payload. */
const PART_HEAD = 8;

/**
 * Put `payload` into a PNG. Any poOp already there is dropped.
 * @returns {Uint8Array[]} pieces of the new file: new Blob(pieces, {type: 'image/png'})
 */
export function embed(png, payload, maxChunk = MAX_CHUNK) {
  const chunks = walk(png);
  const room = maxChunk - PART_HEAD;
  const count = Math.max(1, Math.ceil(payload.length / room));
  if (count > MAX_PARTS) throw new PoopFileError('too-big', 'payload too big');
  const out = [png.subarray(0, 8)];
  for (const c of chunks) {
    if (c.name === CHUNK) continue;
    if (c.name === 'IEND') {
      for (let i = 0; i < count; i++) {
        const h = new Uint8Array(PART_HEAD);
        h.set([0x50, 0x4f, 0x4f, 0x50, i & 255, i >> 8, count & 255, count >> 8]);
        out.push(...makeChunk(CHUNK, [h, payload.subarray(i * room, Math.min(payload.length, (i + 1) * room))]));
      }
    }
    out.push(png.subarray(c.start, c.start + 12 + c.length));
  }
  return out;
}

/** The payload inside a PNG, or null when it is an ordinary picture. Throws when it is there but damaged. */
export function extract(png) {
  const found = walk(png).filter((c) => c.name === CHUNK);
  if (!found.length) return null;
  const parts = [];
  let total = 0;
  for (const c of found) {
    const o = c.dataStart;
    if (c.length < PART_HEAD || nameAt(png, o) !== 'POOP') throw new PoopFileError('corrupt', 'bad poOp header');
    const index = png[o + 4] | (png[o + 5] << 8), count = png[o + 6] | (png[o + 7] << 8);
    if (count !== found.length || count > MAX_PARTS || index >= count || parts[index]) {
      throw new PoopFileError('corrupt', 'poOp parts missing or repeated');
    }
    if (crc32(png.subarray(c.start + 4, o + c.length)) !== u32(png, o + c.length)) {
      throw new PoopFileError('corrupt', 'poOp checksum is wrong');
    }
    parts[index] = png.subarray(o + PART_HEAD, o + c.length);
    total += c.length - PART_HEAD;
  }
  if (parts.length === 1) return parts[0];
  const all = new Uint8Array(total);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}
