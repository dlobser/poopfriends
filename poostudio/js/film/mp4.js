// What is really in a recorded MP4: how many pictures and how long they last, read from its boxes (a MediaRecorder writes moof / traf /
// trun). The page can draw 60 pictures a second and the encoder still lose most of them, and nothing says so but the file.
/** ArrayBuffer -> [{ kind: 'vide' | 'soun', samples, seconds, perSecond, longestMs }] */
export function mp4(ab) {
  const v = new DataView(ab), u32 = (a) => v.getUint32(a), tag = (a) => String.fromCharCode(v.getUint8(a), v.getUint8(a + 1), v.getUint8(a + 2), v.getUint8(a + 3)), tr = {}; let cur = 0, trex = {};
  const T = (id) => (tr[id] ||= { samples: 0, ticks: 0, scale: 0, kind: '', longest: 0 });
  (function walk(a, b, id) { while (a + 8 <= b) { let n = u32(a); const k = tag(a + 4); let h = 8; if (n === 1) { n = Number(v.getBigUint64(a + 8)); h = 16; } if (n === 0) n = b - a; if (n < 8) break; const p = a + h;
    if (k === 'trak') { cur = 0; walk(p, a + n); } else if (['moov', 'mdia', 'moof', 'traf', 'minf', 'stbl', 'mvex'].includes(k)) walk(p, a + n);
    else if (k === 'tkhd') cur = u32(p + (v.getUint8(p) ? 20 : 12)); else if (k === 'mdhd') T(cur).scale = u32(p + (v.getUint8(p) ? 20 : 12)); else if (k === 'hdlr') { if (cur) T(cur).kind = tag(p + 8); } else if (k === 'trex') trex[u32(p + 4)] = u32(p + 12);
    else if (k === 'stts' && cur) { const c = u32(p + 4); for (let i = 0; i < c; i++) { T(cur).samples += u32(p + 8 + 8 * i); T(cur).ticks += u32(p + 8 + 8 * i) * u32(p + 12 + 8 * i); T(cur).longest = Math.max(T(cur).longest, u32(p + 12 + 8 * i)); } }
    else if (k === 'tfhd') { const f = u32(p) & 0xffffff; cur = u32(p + 4); let q = p + 8; if (f & 1) q += 8; if (f & 2) q += 4; T(cur).def = f & 8 ? u32(q) : trex[cur] || 0; }
    else if (k === 'trun') { const f = u32(p) & 0xffffff, c = u32(p + 4); let q = p + 8; if (f & 1) q += 4; if (f & 4) q += 4; T(cur).samples += c; for (let i = 0; i < c; i++) { let d = T(cur).def; if (f & 0x100) { d = u32(q); q += 4; } if (f & 0x200) q += 4; if (f & 0x400) q += 4; if (f & 0x800) q += 4; T(cur).ticks += d; T(cur).longest = Math.max(T(cur).longest, d); } }
    a += n; } })(0, ab.byteLength);
  return Object.values(tr).map((t) => ({ kind: t.kind, samples: t.samples, seconds: +(t.ticks / t.scale).toFixed(3), perSecond: +(t.samples / (t.ticks / t.scale)).toFixed(2), longestMs: +(t.longest / t.scale * 1000).toFixed(1) }));
}
