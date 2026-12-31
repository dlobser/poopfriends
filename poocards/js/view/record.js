// The card as a clip: it floats in, waits a beat, opens with its sound, stays open to be read, and shuts again at the end (so that it loops
// well in a chat). Drawn picture by picture on a clock of its own and encoded with WebCodecs, so a slow machine takes longer and the clip is
// as smooth as anywhere else. (The Studio films its page as it plays, with MediaRecorder. That way is kept here only for browsers that have no
// WebCodecs for both picture and sound, such as Safari before 26 and older Firefox: it takes as long as the clip.)
import { createScene } from './scene.js';
import { createMotion } from './motion.js';
import { offline, secondsOf } from './sounds.js';
import { mp4, webm } from './mux.js';

const RATE = 48000, even = (v) => Math.max(2, Math.round(v / 2) * 2), stopped = () => Object.assign(new Error('The video was stopped.'), { name: 'AbortError' });
/** gives the page a turn without waiting for the clock (timers are slowed down in a tab nobody looks at) */
const breathe = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
const H264 = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.64002a', 'avc1.42e01f'], VPX = ['vp09.00.40.08', 'vp8'];

export function timing(card, seconds) {
  const sound = secondsOf(card.sound), len = seconds || Math.min(10, Math.max(8, 1.9 + sound + 1.7)), open = Math.min(1.9, len * 0.24), shut = len - Math.min(1.25, len * 0.2);
  return { seconds: len, open, shut, sound };
}
async function choose(w, h, fps, only) {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined' || typeof VideoFrame === 'undefined' || only === 'recorder') return null;
  const bits = Math.round(Math.max(1.2e6, w * h * fps * 0.14)), can = async (E, c) => { try { return (await E.isConfigSupported(c)).supported ? c : null; } catch { return null; } }, first = async (E, list) => { for (const c of list) { const r = await can(E, c); if (r) return r; } return null; };
  const base = { width: w, height: h, bitrate: bits, framerate: fps }, snd = { sampleRate: RATE, numberOfChannels: 2, bitrate: 160000 };
  if (only !== 'webm') { const v = await first(VideoEncoder, H264.map((codec) => ({ ...base, codec, avc: { format: 'avc' } }))), a = v && await can(AudioEncoder, { ...snd, codec: 'mp4a.40.2' }); if (v && a) return { v, a, ext: 'mp4' }; }
  const v = await first(VideoEncoder, VPX.map((codec) => ({ ...base, codec }))), a = v && await can(AudioEncoder, { ...snd, codec: 'opus' }); return v && a ? { v, a, ext: 'webm' } : null;
}
const bytes = (c) => { const o = new Uint8Array(c.byteLength); c.copyTo(o); return o; }, plain = (d) => (d instanceof ArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)));
const chain = () => { let bad = null; return { get bad() { return bad; }, error: (e) => { bad = e; } }; };

async function encodeSound(cfg, pcm) {
  const got = [], w = chain(); let desc = null; const enc = new AudioEncoder({ output: (c, m) => { if (m?.decoderConfig?.description) desc = plain(m.decoderConfig.description); got.push({ data: bytes(c), ts: c.timestamp, dur: c.duration }); }, error: w.error }); enc.configure(cfg);
  const L = pcm.getChannelData(0), R = pcm.getChannelData(1), N = 4800; for (let i = 0; i < L.length; i += N) { const n = Math.min(N, L.length - i), d = new Float32Array(n * 2); d.set(L.subarray(i, i + n)); d.set(R.subarray(i, i + n), n); const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / RATE * 1e6), data: d }); enc.encode(a); a.close(); }
  await enc.flush(); enc.close(); if (w.bad) throw w.bad;
  if (!desc) desc = cfg.codec === 'opus' ? Uint8Array.from([...'OpusHead'].map((c) => c.charCodeAt(0)).concat([1, 2, 0x38, 1, 0x80, 0xbb, 0, 0, 0, 0, 0])) : Uint8Array.from([0x11, 0x90]);       // AAC-LC, 48 kHz, two channels
  return { rate: RATE, channels: 2, config: desc, chunks: got };
}

/** card, faces: { id: picture } -> { blob, type, name, ext, seconds, width, height, way, hasSound }. signal: an AbortSignal. only: 'webm' | 'recorder' (tests). */
export async function record(card, faces, { seconds, width = 1080, height = 1920, fps = 30, onprogress, signal, only, ears } = {}) {
  const w = even(width), h = even(height), T = timing(card, seconds), frames = Math.round(T.seconds * fps), canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const scene = createScene(canvas, { keep: true }); if (!scene.ok) throw new Error('This browser cannot draw the card in 3D, so it cannot make a video of it.');
  const tell = (p) => { try { onprogress?.(Math.min(1, p)); } catch { /* theirs */ } }, over = () => { if (signal?.aborted) throw stopped(); };
  try {
    const fold = card.size.fold, k = Math.max(card.size.w, card.size.h); scene.size({ w: card.size.w, h: card.size.h, fold }); for (const id in faces) scene.face(id, faces[id]);
    const m = createMotion({ fold, w: card.size.w / k, h: card.size.h / k, seed: 3 }), view = { W: w, H: h, top: [h * 0.04, h * 0.03], bottom: [h * 0.06, h * 0.03], side: [w > h ? 0.6 : 0.76, 0.95], tall: [0.78, 0.96] }; m.start();
    const draw = (i) => { const t = i / fps; if (!m.open && t >= T.open && t < T.shut) m.openIt(); if (m.open && t >= T.shut) m.shutIt(); m.step(1 / fps); scene.draw(m, view); };
    tell(0.01); const pcm = await offline(card.sound, { at: T.open + 0.12, seconds: T.seconds, rate: RATE }), pick = await choose(w, h, fps, only); over();
    const done = (blob, ext, way) => ({ blob, type: blob.type, ext, name: fileName(card.name, ext), seconds: +T.seconds.toFixed(2), width: w, height: h, way, hasSound: true });
    if (!pick) return await live({ ears, canvas, draw, frames, fps, pcm, tell, over, done, w, h });
    const audio = await encodeSound(pick.a, pcm); over(); tell(0.04);
    const got = [], bad = chain(); let config = null; const enc = new VideoEncoder({ output: (c, meta) => { if (meta?.decoderConfig?.description) config = plain(meta.decoderConfig.description); got.push({ data: bytes(c), key: c.type === 'key', ts: c.timestamp }); }, error: bad.error }); enc.configure(pick.v);
    try {
      for (let i = 0; i < frames; i++) { over(); if (bad.bad) throw bad.bad; draw(i); const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); await breathe(); while (enc.encodeQueueSize > 6 && !bad.bad) { over(); await breathe(); } tell(0.04 + 0.94 * (i + 1) / frames); }
      await enc.flush(); if (bad.bad) throw bad.bad;
    } finally { if (enc.state !== 'closed') enc.close(); }
    if (!got.length || (pick.ext === 'mp4' && !config)) throw new Error('The video came out empty.'); const video = { w, h, fps, config, codec: pick.v.codec, chunks: got }; tell(1);
    return done(pick.ext === 'mp4' ? mp4(video, audio) : webm(video, audio), pick.ext, 'codecs ' + pick.v.codec + ' ' + pick.a.codec);
  } finally { scene.lose(); canvas.width = canvas.height = 1; }
}

/** the old way needs a running AudioContext, and browsers start one only straight after a press: make it before the pictures are asked for */
export function needsEars(only) { if (only !== 'recorder' && typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined') return null; const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return null; const ac = new AC(); ac.resume().catch(() => {}); return ac; }
/** the old way: the canvas and the sound into a MediaRecorder while the clip plays once, unheard */
async function live({ ears, canvas, draw, frames, fps, pcm, tell, over, done }) {
  const type = typeof MediaRecorder === 'undefined' || !canvas.captureStream ? null : ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)); if (!type) throw new Error('This browser cannot make a video file. Try a newer Chrome, Edge, Firefox or Safari.');
  const ac = ears || needsEars('recorder'), out = ac.createMediaStreamDestination(), src = ac.createBufferSource(), picture = canvas.captureStream(fps), chunks = []; src.buffer = pcm; src.connect(out);       // never joined to the speakers
  try {
    await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 800))]); draw(0); const rec = new MediaRecorder(new MediaStream([...picture.getVideoTracks(), ...out.stream.getAudioTracks()]), { mimeType: type, videoBitsPerSecond: Math.round(canvas.width * canvas.height * fps * 0.13), audioBitsPerSecond: 160000 }); let bad = null; rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); }; rec.onerror = (e) => { bad = e.error || new Error('the recorder failed'); };
    rec.start(500); const t0 = performance.now(); src.start();
    for (let i = 1; i < frames;) { await new Promise((r) => { let n = 0; const go = () => { clearTimeout(n); r(); }; n = setTimeout(go, 60); requestAnimationFrame(go); }); over(); if (bad) throw bad; const due = Math.min(frames - 1, Math.floor((performance.now() - t0) / 1000 * fps)); if (due >= i) { while (i < due) { draw(i); i++; } draw(i); i++; } tell(i / frames * 0.98); if (i >= frames) break; }
    await new Promise((r) => { rec.onstop = r; rec.stop(); setTimeout(r, 6000); }); if (!chunks.length) throw new Error('The video came out empty.'); tell(1); const kind = type.split(';')[0]; return done(new Blob(chunks, { type: kind }), kind.endsWith('mp4') ? 'mp4' : 'webm', 'recorder ' + type);
  } finally { for (const t of picture.getTracks()) t.stop(); ac.close().catch(() => {}); }
}
export const fileName = (name, ext) => (String(name || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'poop-card') + '.' + ext;
