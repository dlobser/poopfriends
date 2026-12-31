// Encoded pictures and sound into a file, with nothing but arithmetic: MP4 (H.264 + AAC) and WebM (VP9 or VP8 + Opus).
// video = { w, h, fps, config: Uint8Array (avcC; WebM: none), codec, chunks: [{ data, key, ts (microseconds) }] }
// audio = { rate, channels, config: Uint8Array (AudioSpecificConfig, or OpusHead), chunks: [{ data, ts, dur }] } or null
const str = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0)), be = (n, bytes) => { const o = new Uint8Array(bytes); for (let i = bytes - 1; i >= 0; i--) { o[i] = n % 256; n = Math.floor(n / 256); } return o; };
const join = (parts) => { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let at = 0; for (const p of parts) { o.set(p, at); at += p.length; } return o; };
const u8 = (n) => be(n, 1), u16 = (n) => be(n, 2), u32 = (n) => be(n, 4), box = (tag, ...parts) => { const b = join(parts); return join([u32(b.length + 8), str(tag), b]); }, full = (tag, ver, flags, ...parts) => box(tag, u8(ver), be(flags, 3), ...parts);
const IDENT = join([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32));
const runs = (list) => { const out = []; for (const v of list) { const l = out[out.length - 1]; if (l && l[1] === v) l[0]++; else out.push([1, v]); } return out; };

export function mp4(video, audio) {
  const TS = 90000, step = Math.round(TS / video.fps), nV = video.chunks.length, durV = nV * step, tracks = [{ kind: 'v', chunks: video.chunks, scale: TS, dur: durV }];
  if (audio) tracks.push({ kind: 'a', chunks: audio.chunks, scale: audio.rate, dur: audio.chunks.length * 1024 });
  // one run of pictures, one run of sound, about every half second, so that a player never has to look far
  const plan = [], at = tracks.map(() => 0); for (let t = 0; tracks.some((k, i) => at[i] < k.chunks.length); t += 0.5e6) tracks.forEach((k, i) => { const from = at[i], t0 = k.chunks[0]?.ts || 0; while (at[i] < k.chunks.length && k.chunks[at[i]].ts - t0 < t + 0.5e6) at[i]++; if (at[i] > from) plan.push({ i, from, to: at[i] }); });
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), body = plan.map((p) => join(tracks[p.i].chunks.slice(p.from, p.to).map((c) => c.data))), mdatLen = body.reduce((n, b) => n + b.length, 8), MOVIE = 1000, longest = Math.round(Math.max(...tracks.map((k) => k.dur / k.scale)) * MOVIE);
  const moov = (base) => {
    const where = tracks.map(() => []); let o = base + 8; plan.forEach((p, j) => { where[p.i].push([o, p.to - p.from]); o += body[j].length; });
    return box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(MOVIE), u32(longest), u32(0x10000), u16(0x100), new Uint8Array(10), IDENT, new Uint8Array(24), u32(tracks.length + 1)), ...tracks.map((k, i) => {
      const v = k.kind === 'v', sizes = k.chunks.map((c) => c.data.length), chunksOf = where[i], sc = []; chunksOf.forEach(([, n], j) => { if (!sc.length || sc[sc.length - 1][1] !== n) sc.push([j + 1, n]); });
      const entry = v ? box('avc1', new Uint8Array(6), u16(1), new Uint8Array(16), u16(video.w), u16(video.h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), u16(0xffff), box('avcC', video.config), box('colr', str('nclx'), u16(1), u16(1), u16(1), u8(0)))
        : box('mp4a', new Uint8Array(6), u16(1), new Uint8Array(8), u16(audio.channels), u16(16), u32(0), u32(audio.rate * 65536), full('esds', 0, 0, u8(3), u8(23 + audio.config.length), u16(0), u8(0), u8(4), u8(15 + audio.config.length), u8(0x40), u8(0x15), be(0, 3), u32(160000), u32(160000), u8(5), u8(audio.config.length), audio.config, u8(6), u8(1), u8(2)));
      let late = null; if (v) { const d = video.chunks.map((c, j) => Math.round(c.ts * TS / 1e6) - j * step), low = Math.min(...d); if (d.some((x) => x - low > step / 2)) late = d.map((x) => x - low); }        // pictures that are not in the order they are shown
      const stbl = box('stbl', full('stsd', 0, 0, u32(1), entry), full('stts', 0, 0, u32(1), u32(k.chunks.length), u32(v ? step : 1024)), ...(late ? [(() => { const q = runs(late); return full('ctts', 0, 0, u32(q.length), ...q.flatMap(([n, x]) => [u32(n), u32(x)])); })()] : []),
        ...(v ? [(() => { const q = k.chunks.flatMap((c, j) => (c.key ? [j + 1] : [])); return full('stss', 0, 0, u32(q.length), ...q.map(u32)); })()] : []), full('stsc', 0, 0, u32(sc.length), ...sc.flatMap(([a, n]) => [u32(a), u32(n), u32(1)])), full('stsz', 0, 0, u32(0), u32(sizes.length), ...sizes.map(u32)), full('stco', 0, 0, u32(chunksOf.length), ...chunksOf.map(([a]) => u32(a))));
      return box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(i + 1), u32(0), u32(Math.round(k.dur / k.scale * MOVIE)), new Uint8Array(8), u16(0), u16(0), u16(v ? 0 : 0x100), u16(0), IDENT, u32(v ? video.w * 65536 : 0), u32(v ? video.h * 65536 : 0)),
        box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(k.scale), u32(k.dur), u16(0x55c4), u16(0)), full('hdlr', 0, 0, u32(0), str(v ? 'vide' : 'soun'), new Uint8Array(12), str(v ? 'picture\0' : 'sound\0')), box('minf', v ? full('vmhd', 0, 1, new Uint8Array(8)) : full('smhd', 0, 0, new Uint8Array(4)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl)));
    }));
  };
  const head = moov(0).length;                       // every number in it has a fixed length, so the second try is as long as the first
  return new Blob([ftyp, moov(ftyp.length + head), u32(mdatLen), str('mdat'), ...body], { type: 'video/mp4' });
}

/* ---------- WebM: boxes with their names and lengths written another way ---------- */
const idb = (n) => { const o = []; while (n) { o.unshift(n % 256); n = Math.floor(n / 256); } return Uint8Array.from(o); }, el = (id, ...parts) => { const b = join(parts), l = be(b.length, 8); l[0] = 1; return join([idb(id), l, b]); };
const uint = (n) => { let k = 1; while (n >= 256 ** k) k++; return be(n, k); }, f64 = (v) => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return b; };
export function webm(video, audio) {
  const all = [...video.chunks.map((c) => ({ ...c, track: 1 })), ...(audio ? audio.chunks.map((c) => ({ ...c, key: true, track: 2 })) : [])].map((c) => ({ ...c, ms: Math.max(0, Math.round(c.ts / 1000)) })).sort((a, b) => a.ms - b.ms || b.track - a.track), clusters = [];
  for (const c of all) { let l = clusters[clusters.length - 1]; if (!l || (c.track === 1 && c.key && c.ms > l.ms) || c.ms - l.ms > 30000) clusters.push(l = { ms: c.ms, parts: [], key: c.track === 1 }); l.parts.push(el(0xA3, u8(0x80 | c.track), u16(c.ms - l.ms), u8(c.key ? 0x80 : 0), c.data)); }
  const info = el(0x1549A966, el(0x2AD7B1, uint(1e6)), el(0x4489, f64(video.chunks.length / video.fps * 1000)), el(0x4D80, str('Card Shop')), el(0x5741, str('Card Shop')));
  const tracks = el(0x1654AE6B, el(0xAE, el(0xD7, uint(1)), el(0x73C5, uint(1)), el(0x83, uint(1)), el(0x86, str(video.codec.startsWith('vp8') ? 'V_VP8' : 'V_VP9')), el(0x23E383, uint(Math.round(1e9 / video.fps))), el(0xE0, el(0xB0, uint(video.w)), el(0xBA, uint(video.h)))),
    ...(audio ? [el(0xAE, el(0xD7, uint(2)), el(0x73C5, uint(2)), el(0x83, uint(2)), el(0x86, str('A_OPUS')), el(0x63A2, audio.config), el(0xE1, el(0xB5, f64(audio.rate)), el(0x9F, uint(audio.channels))))] : []));
  const parts = clusters.map((c) => el(0x1F43B675, el(0xE7, uint(c.ms)), ...c.parts)), cuesFor = (base) => { let o = base; return el(0x1C53BB6B, ...clusters.map((c, i) => { const p = o; o += parts[i].length; return el(0xBB, el(0xB3, be(c.ms, 4)), el(0xB7, el(0xF7, uint(1)), el(0xF1, be(p, 5)))); })); };
  const lead = info.length + tracks.length, cues = cuesFor(lead + cuesFor(0).length);
  return new Blob([el(0x1A45DFA3, el(0x4286, uint(1)), el(0x42F7, uint(1)), el(0x42F2, uint(4)), el(0x42F3, uint(8)), el(0x4282, str('webm')), el(0x4287, uint(4)), el(0x4285, uint(2))), el(0x18538067, info, tracks, cues, ...parts)], { type: 'video/webm' });
}
