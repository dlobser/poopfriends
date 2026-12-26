// Small byte helpers shared by the file and export code. No DOM: runs in node too.

/** Let the page breathe. Not setTimeout: a hidden tab throttles that to once a second. */
export const pause = typeof setImmediate === 'function'
  ? () => new Promise(ok => setImmediate(ok))
  : () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });

/** A tick() to await inside long loops: it only really yields when `ms` have gone by. */
export function ticker(ms = 24) {
  let t = performance.now();
  return { due: () => performance.now() - t > ms, async yield() { await pause(); t = performance.now(); } };
}

export const bytesOf = a => a instanceof Uint8Array ? a : new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

export function toBase64(a) {
  const b = bytesOf(a); if (typeof b.toBase64 === 'function') return b.toBase64();
  const parts = [], N = 0x6000;                     // a multiple of 3, so the pieces join without padding
  for (let i = 0; i < b.length; i += N) parts.push(btoa(String.fromCharCode.apply(null, b.subarray(i, i + N))));
  return parts.join('');
}
export function fromBase64(s) {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(s);
  const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b;
}

/* CRC32, eight bytes at a time */
const T = new Uint32Array(2048);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c; }
for (let n = 0; n < 256; n++) for (let t = 1; t < 8; t++) { const p = T[(t - 1) * 256 + n]; T[t * 256 + n] = T[p & 255] ^ (p >>> 8); }
/** Pass the previous result as `crc` to continue over several pieces. */
export function crc32(b, crc = 0) {
  let c = ~crc, i = 0; const n = b.length, n8 = n - 7;
  for (; i < n8; i += 8) {
    c ^= b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24);
    c = T[1792 + (c & 255)] ^ T[1536 + ((c >>> 8) & 255)] ^ T[1280 + ((c >>> 16) & 255)] ^ T[1024 + (c >>> 24)]
      ^ T[768 + b[i + 4]] ^ T[512 + b[i + 5]] ^ T[256 + b[i + 6]] ^ T[b[i + 7]];
  }
  for (; i < n; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}
export function adler32(bytes, prev = 1) {
  let a = prev & 65535, b = prev >>> 16;
  for (let i = 0; i < bytes.length;) { const end = Math.min(bytes.length, i + 3800); for (; i < end; i++) { a += bytes[i]; b += a; } a %= 65521; b %= 65521; }
  return ((b << 16) | a) >>> 0;
}
export function concat(parts) { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); n = 0; for (const p of parts) { o.set(p, n); n += p.length; } return o; }

/** Compress an (async) iterable of byte pieces. format: 'deflate' (zlib, for PNG) | 'deflate-raw' (ZIP). null when this browser cannot. */
export async function deflate(pieces, format) {
  let cs; try { cs = new CompressionStream(format); } catch { return null; }
  const w = cs.writable.getWriter(), out = [], r = cs.readable.getReader();
  const reading = (async () => { for (;;) { const { done, value } = await r.read(); if (done) return; out.push(value); } })();
  reading.catch(() => {});                          // awaited below
  for await (const p of pieces) { await w.ready; w.write(p).catch(() => {}); }
  w.close().catch(() => {}); await reading;
  return concat(out);
}
/** Can this platform compress and decompress by itself? */
export function canDeflate() { return typeof CompressionStream === 'function' && typeof DecompressionStream === 'function'; }
/** One zlib stream back into bytes. Throws when it is damaged or gives more than `max` bytes. */
export async function inflate(bytes, max) {
  const ds = new DecompressionStream('deflate'), w = ds.writable.getWriter(), r = ds.readable.getReader(), out = []; let n = 0;
  w.write(bytes).catch(() => {}); w.close().catch(() => {});          // a failure shows up in read()
  for (;;) { const { done, value } = await r.read(); if (done) return concat(out); out.push(value); if ((n += value.length) > max) { r.cancel().catch(() => {}); throw new Error('too long'); } }
}
/** zlib stream made of stored blocks, for when there is no CompressionStream. */
export async function zlibStored(pieces) {
  const all = []; for await (const p of pieces) all.push(p);
  const data = concat(all), out = [new Uint8Array([0x78, 0x01])];
  for (let i = 0; i < data.length || i === 0; i += 65535) { const p = data.subarray(i, i + 65535), n = p.length; out.push(new Uint8Array([i + 65535 >= data.length ? 1 : 0, n & 255, n >> 8, ~n & 255, (~n >> 8) & 255]), p); }
  const a = adler32(data); out.push(new Uint8Array([a >>> 24, a >>> 16, a >>> 8, a]));
  return concat(out);
}
