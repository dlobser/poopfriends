// The whole script in a link. First letter: d = deflated, p = plain UTF-8, u = UTF-16 (only for text that is not proper Unicode). Then base64url.
// A browser without DecompressionStream can still read a 'd' link: there is a small inflate at the bottom.
const LIMIT = 200000;       // the longest text a link may unfold to
const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const BACK = new Uint8Array(128).fill(255); for (let i = 0; i < 64; i++) BACK[AB.charCodeAt(i)] = i; BACK[43] = 62; BACK[47] = 63;
function toText(b) { let s = ''; for (let i = 0; i < b.length; i += 3) { const v = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0), left = b.length - i; s += AB[v >> 18] + AB[(v >> 12) & 63] + (left > 1 ? AB[(v >> 6) & 63] : '') + (left > 2 ? AB[v & 63] : ''); } return s; }
function toBytes(s) {
  s = s.replace(/=+$/, ''); if (s.length % 4 === 1) return null; const out = new Uint8Array(Math.floor((s.length * 3) / 4)); let v = 0, bits = 0, o = 0;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i), q = c < 128 ? BACK[c] : 255; if (q === 255) return null; v = ((v << 6) | q) & 0xffffff; bits += 6; if (bits >= 8) { bits -= 8; out[o++] = (v >> bits) & 255; } } return out;
}
const proper = (s) => { try { encodeURIComponent(s); return true; } catch { return false; } };
async function through(bytes, stream) { const w = stream.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {}); const r = stream.readable.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > LIMIT * 4) { r.cancel().catch(() => {}); throw new Error('too long'); } parts.push(value); } const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; }

export async function pack(text) {
  text = String(text == null ? '' : text);
  if (!proper(text)) { const b = new Uint8Array(text.length * 2); for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); b[i * 2] = c & 255; b[i * 2 + 1] = c >> 8; } return 'u' + toText(b); }
  const plain = new TextEncoder().encode(text);
  if (typeof CompressionStream === 'function') { try { const z = await through(plain, new CompressionStream('deflate-raw')); if (z.length < plain.length) return 'd' + toText(z); } catch { /* no deflate-raw here */ } }
  return 'p' + toText(plain);
}
export async function unpack(s) {
  try {
    s = String(s || '').trim(); const kind = s[0], b = toBytes(s.slice(1)); if (!b || !/^[dpu]$/.test(kind)) return null;
    if (kind === 'u') { if (b.length % 2) return null; let t = ''; for (let i = 0; i < b.length; i += 2) t += String.fromCharCode(b[i] | (b[i + 1] << 8)); return t; }
    let raw = b; if (kind === 'd') { raw = null; if (typeof DecompressionStream === 'function') { let D = null; try { D = new DecompressionStream('deflate-raw'); } catch { /* too old for raw */ } if (D) raw = await through(b, D); } if (!raw) raw = inflate(b); }
    const t = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw); return t.length > LIMIT ? null : t;
  } catch { return null; }
}

/** RFC 1951, small and unhurried. */
export function inflate(src) {
  let pos = 0, bit = 0; const out = []; const bits = (n) => { let v = 0; for (let i = 0; i < n; i++) { if (pos >= src.length) throw new Error('short'); v |= ((src[pos] >> bit) & 1) << i; if (++bit === 8) { bit = 0; pos++; } } return v; };
  const tree = (lens) => { const count = new Uint16Array(16), at = new Uint16Array(16), sym = []; for (const l of lens) count[l]++; count[0] = 0; for (let i = 1; i < 16; i++) at[i] = at[i - 1] + count[i - 1]; lens.forEach((l, i) => { if (l) sym[at[l]++] = i; }); return { count, sym }; };
  const read = (t) => { let code = 0, first = 0, index = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.count[l]; if (code - c < first) return t.sym[index + code - first]; index += c; first = (first + c) << 1; code <<= 1; } throw new Error('bad code'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = DB.map((_, i) => (i < 4 ? 0 : (i >> 1) - 1));
  for (let last = 0; !last;) {
    last = bits(1); const type = bits(2); let L, D;
    if (type === 0) { if (bit) { bit = 0; pos++; } const n = src[pos] | (src[pos + 1] << 8); pos += 4; if (!(pos + n <= src.length)) throw new Error('short'); for (let i = 0; i < n; i++) out.push(src[pos++]); continue; }
    if (type === 1) { L = tree(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); D = tree(Array(30).fill(5)); }
    else if (type === 2) { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = Array(19).fill(0); for (let i = 0; i < nc; i++) cl[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3); const C = tree(cl), lens = []; while (lens.length < nl + nd) { const s = read(C); if (s < 16) lens.push(s); else { const v = s === 16 ? lens[lens.length - 1] : 0; for (let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); n--;) lens.push(v); } } L = tree(lens.slice(0, nl)); D = tree(lens.slice(nl)); }
    else throw new Error('bad block');
    for (;;) { const s = read(L); if (s < 256) out.push(s); else if (s === 256) break; else { const n = LB[s - 257] + bits(LX[s - 257]), d = read(D), back = DB[d] + bits(DX[d]); if (!(back <= out.length)) throw new Error('bad distance'); for (let i = 0; i < n; i++) out.push(out[out.length - back]); } if (out.length > LIMIT * 4) throw new Error('too long'); }
  }
  return new Uint8Array(out);
}
