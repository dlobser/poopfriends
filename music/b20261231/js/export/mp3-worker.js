// Encodes one MP3 away from the main thread, then is thrown away. A CLASSIC worker (not a module): the
// library is a plain script and comes in through importScripts. Started only by ./mp3.js.
//
// In:  { channels: [Float32Array] or [left, right], sampleRate, kbps }
// Out: { progress: 0..1 } now and then, and finally { done: ArrayBuffer } or { error: 'text' }

const BLOCK = 1152;                 // samples in one MP3 frame

// -1..1 to 16 bits. Louder than full scale is held there, not wrapped round; not-a-number becomes silence.
function toInt16(from, start, out) {
  for (let i = 0; i < out.length; i++) {
    const v = from[start + i];
    out[i] = v >= 1 ? 32767 : v <= -1 ? -32767 : Math.round(v * 32767);
  }
}

self.onmessage = ({ data }) => {
  try {
    // From this file's own address, so the app works from any folder of a site.
    importScripts(new URL('../vendor/lamejs/lame.min.js', self.location.href).href);
  } catch (err) {
    self.postMessage({ error: `the encoder library did not load (${err?.message ?? err})` });
    return;
  }
  try {
    const { channels, sampleRate, kbps } = data;
    const [left, right] = channels, total = left.length;
    const encoder = new self.lamejs.Mp3Encoder(channels.length, sampleRate, kbps);
    const parts = [];
    let told = 0;
    for (let at = 0; at < total; at += BLOCK) {
      const n = Math.min(BLOCK, total - at);
      const l = new Int16Array(n), r = right ? new Int16Array(n) : l;
      toInt16(left, at, l);
      if (right) toInt16(right, at, r);
      const bytes = encoder.encodeBuffer(l, r);
      if (bytes.length) parts.push(bytes);
      const progress = (at + n) / total;
      if (progress - told >= 0.01 && progress < 1) { told = progress; self.postMessage({ progress }); }
    }
    const tail = encoder.flush();
    if (tail.length) parts.push(tail);

    const all = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
    let to = 0;
    for (const p of parts) { all.set(p, to); to += p.length; }
    self.postMessage({ done: all.buffer }, [all.buffer]);
  } catch (err) {
    self.postMessage({ error: String(err?.message ?? err) });
  }
};
