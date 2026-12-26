// A small ZIP writer: UTF-8 names, deflated where that helps, no ZIP64 (under 4 GB and 65535 files).
import { crc32, deflate } from './bytes.js';

const put = (n, fill) => { const b = new Uint8Array(n), v = new DataView(b.buffer); fill(v, b); return b; };

/** files: [{ name, blob }] -> Blob */
export async function zip(files, when = new Date()) {
  const date = ((Math.max(1980, when.getFullYear()) - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate(), time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const body = [], dir = []; let at = 0, dirSize = 0;
  for (const f of files) {
    const raw = new Uint8Array(await f.blob.arrayBuffer()), name = new TextEncoder().encode(f.name), crc = crc32(raw);
    let data = raw, method = 0;
    if (raw.length > 64 && !/\.(png|jpe?g|webp)$/i.test(f.name)) { const d = await deflate([raw], 'deflate-raw'); if (d && d.length < raw.length) { data = d; method = 8; } }
    const common = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 4, method, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, date, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, raw.length, true); v.setUint16(o + 22, name.length, true); };
    const local = put(30, v => { v.setUint32(0, 0x04034b50, true); common(v, 4); });
    const entry = put(46, v => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, at, true); });
    body.push(local, name, data); dir.push(entry, name); at += 30 + name.length + data.length; dirSize += 46 + name.length;
  }
  if (at + dirSize > 0xfffffff0) throw new Error('The export is too big for one ZIP file. Choose a smaller scale.');
  const end = put(22, v => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, dirSize, true); v.setUint32(16, at, true); });
  return new Blob([...body, ...dir, end], { type: 'application/zip' });
}
