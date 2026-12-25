// The payload of the poOp chunk(s): a 12-byte header, then the container, squashed.
//
//   0  u8  payload version (1)
//   1  u8  method: 0 = stored, 1 = raw deflate
//   2  u16 zero
//   4  u32 container length before squashing
//   8  u32 CRC32 of the container before squashing
//   12 ... data
import { crc32 } from './png.js';
import { encodeParts, decode } from './container.js';
import { PoopFileError } from './errors.js';

const PAYLOAD_VERSION = 1;
const HEAD = 12;
/** Nothing we make comes near this; a file that claims more is lying or broken. */
export const MAX_RAW = 320 * 1024 * 1024;

const breathe = () => new Promise((r) => setTimeout(r, 0));
const bad = (m) => new PoopFileError('corrupt', m);

function codec(Ctor) {
  try { return new Ctor('deflate-raw'); } catch { return null; } // missing, or too old for raw deflate
}

/** Copy the state into a Blob NOW (synchronously), so the simulation can go on while it is squashed. */
export const freeze = (state) => new Blob(encodeParts(state));

/** CRC in slices, letting the page draw a frame now and then. */
async function slowCrc(bytes) {
  const STEP = 8 << 20;
  let crc = 0;
  for (let o = 0; o < bytes.length; o += STEP) {
    if (o) await breathe();
    crc = crc32(bytes.subarray(o, o + STEP), crc);
  }
  return crc;
}

/** Read a stream to one array; gives up as soon as it is longer than `limit`. */
async function drain(stream, limit) {
  const reader = stream.getReader(), list = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > limit) { reader.cancel().catch(() => {}); throw bad('unpacks to more than it said'); }
    list.push(value);
  }
  const all = new Uint8Array(n);
  let at = 0;
  for (const c of list) { all.set(c, at); at += c.length; }
  return all;
}

/** @param {Blob} frozen from freeze() */
export async function pack(frozen) {
  if (frozen.size > MAX_RAW) throw new PoopFileError('too-big', 'painting too big');
  const raw = new Uint8Array(await frozen.arrayBuffer());
  const crc = await slowCrc(raw);
  let data = raw, method = 0;
  const z = codec(globalThis.CompressionStream);
  if (z) {
    try {
      const packed = await drain(frozen.stream().pipeThrough(z), Infinity);
      if (packed.length < raw.length) { data = packed; method = 1; }
    } catch (err) { console.warn('[io] storing uncompressed:', err); }
  }
  const out = new Uint8Array(HEAD + data.length), dv = new DataView(out.buffer);
  out[0] = PAYLOAD_VERSION; out[1] = method;
  dv.setUint32(4, raw.length, true);
  dv.setUint32(8, crc, true);
  out.set(data, HEAD);
  return out;
}

export async function unpack(payload) {
  if (payload.length < HEAD) throw bad('payload too short');
  const dv = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  if (payload[0] > PAYLOAD_VERSION) throw new PoopFileError('version', `payload version ${payload[0]}`);
  if (payload[0] < 1) throw bad('payload version 0');
  const method = payload[1], rawLen = dv.getUint32(4, true), crc = dv.getUint32(8, true);
  if (rawLen > MAX_RAW) throw new PoopFileError('too-big', 'claims to be huge');
  const data = payload.subarray(HEAD);
  let raw;
  if (method === 0) raw = data;
  else if (method === 1) {
    // deflate cannot do better than about 1032:1
    if (rawLen > data.length * 1040 + 64) throw bad('claims to unpack to more than it can');
    const z = codec(globalThis.DecompressionStream);
    if (!z) throw new PoopFileError('unsupported', 'no DecompressionStream');
    try { raw = await drain(new Blob([data]).stream().pipeThrough(z), rawLen); } catch (err) {
      throw err instanceof PoopFileError ? err : bad('will not decompress');
    }
  } else throw bad('unknown squashing method');
  if (raw.length !== rawLen || (await slowCrc(raw)) !== crc) throw bad('contents do not match their checksum');
  return decode(raw);
}
