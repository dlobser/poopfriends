// Finding the sounds in a recorded take and cutting one out as a tight one-shot.
// Pure functions over mono Float32 PCM: no DOM, no audio context, nothing leaves the device.
//
//   findSounds(samples, sampleRate, opts?)  -> [{ start, end, peak, capped }]   sample indices, in time order
//   extractSound(samples, sampleRate, seg)  -> Float32Array   trimmed, faded, peak about 0.9
//   encodeWav(samples, sampleRate)          -> Blob           16-bit mono WAV
//   wavePeaks(samples, buckets)             -> Float32Array   0..1 loudness per bucket, for a tiny drawing

export const TRIM = {
  winMs: 10,        // energy window
  hopMs: 5,         // step between windows
  fineMs: 2,        // a shorter window pins each end of a sound down to a millisecond or two
  hpHz: 70,         // rumble and DC are ignored when listening for sounds
  minLevel: 0.006,  // RMS below this is never a sound (about -44 dBFS)
  onRatio: 4,       // a sound starts this many times above the noise floor ...
  offRatio: 2,      // ... and lasts until the level falls back to this many times the floor
  gapMs: 60,        // quieter gaps shorter than this stay inside one sound
  minMs: 40,        // shorter than this is a click, not a sound
  maxMs: 1500,      // longer sounds are cut off here
  headRel: 0.03,    // a sound's quiet lead-in (under this fraction of its own loudest moment) is trimmed
  tailRel: 0.05,    // and so is its fading tail
  relLoud: 0.2,     // sounds under this fraction of the loudest sound's level are dropped
  preMs: 4,         // extractSound: start this long before the onset so the attack survives
  postMs: 10,       // extractSound: keep this much after the end, inside the fade-out
  fadeInMs: 3,
  fadeOutMs: 15,
  fadeOutCappedMs: 45,   // a sound that was cut off at maxMs gets a longer fade
  peak: 0.9,
};

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// One-pole high-pass copy of the signal (analysis only).
function highPass(x, sampleRate, hz) {
  const y = new Float32Array(x.length);
  if (!x.length) return y;
  const rc = 1 / (2 * Math.PI * hz), dt = 1 / sampleRate, a = rc / (rc + dt);
  let prevX = x[0], prevY = 0;
  for (let i = 1; i < x.length; i++) {
    prevY = a * (prevY + x[i] - prevX);
    prevX = x[i];
    y[i] = prevY;
  }
  return y;
}

// Running sum of squares, so the RMS of any stretch is two look-ups.
function squareSums(x) {
  const sums = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) sums[i + 1] = sums[i] + x[i] * x[i];
  return sums;
}
const rms = (sums, a, b) => (b > a ? Math.sqrt((sums[b] - sums[a]) / (b - a)) : 0);

// RMS of each short window.
function envelope(sums, n, win, hop) {
  const frames = n >= win ? Math.floor((n - win) / hop) + 1 : 0;
  const env = new Float32Array(frames);
  for (let f = 0; f < frames; f++) env[f] = rms(sums, f * hop, f * hop + win);
  return env;
}

function percentile(values, q) {
  if (!values.length) return 0;
  const sorted = Float32Array.from(values).sort();
  return sorted[clamp(Math.floor(q * (sorted.length - 1)), 0, sorted.length - 1)];
}

export function findSounds(samples, sampleRate, opts = {}) {
  const o = { ...TRIM, ...opts };
  const n = samples?.length ?? 0;
  if (!n || !(sampleRate > 0)) return [];
  const win = Math.max(8, Math.round((sampleRate * o.winMs) / 1000));
  const hop = Math.max(4, Math.round((sampleRate * o.hopMs) / 1000));
  const fine = Math.max(4, Math.round((sampleRate * o.fineMs) / 1000));
  const step = Math.max(1, fine >> 2);
  const sums = squareSums(highPass(samples, sampleRate, o.hpHz));
  const env = envelope(sums, n, win, hop);
  if (!env.length) return [];

  let top = 0;
  for (let f = 0; f < env.length; f++) if (env[f] > top) top = env[f];
  if (top < o.minLevel) return [];

  // noise floor: the quiet tenth of the take, never more than a fifth of the loudest moment
  const floor = clamp(percentile(env, 0.1), 1e-5, top * 0.2);
  const on = Math.max(floor * o.onRatio, o.minLevel);
  const off = Math.max(floor * o.offRatio, o.minLevel * 0.5);

  // hysteresis: a run of frames at or above `off` counts if any frame in it reaches `on`
  const runs = [];
  let f = 0;
  while (f < env.length) {
    if (env[f] < off) { f++; continue; }
    let a = f, hot = false;
    while (f < env.length && env[f] >= off) { if (env[f] >= on) hot = true; f++; }
    if (hot) runs.push([a, f - 1]);
  }
  if (!runs.length) return [];

  // glue runs separated by a short gap
  const gapFrames = (sampleRate * o.gapMs) / 1000 / hop;
  const merged = [runs[0]];
  for (let i = 1; i < runs.length; i++) {
    const last = merged[merged.length - 1];
    if (runs[i][0] - last[1] - 1 < gapFrames) last[1] = runs[i][1]; else merged.push(runs[i]);
  }

  const minLen = (sampleRate * o.minMs) / 1000;
  const maxLen = Math.round((sampleRate * o.maxMs) / 1000);
  const found = [];
  for (let [a, b] of merged) {
    let loud = 0;
    for (let i = a; i <= b; i++) if (env[i] > loud) loud = env[i];
    // tighten both ends against the sound's own level, so room echo and breath are left out
    const head = Math.max(off, loud * o.headRel), tail = Math.max(off, loud * o.tailRel);
    while (a < b && env[a] < head) a++;
    while (b > a && env[b] < tail) b--;
    // The windows are wide, so they reach the level a little before the sound starts and hold it
    // a little after it ends. Walk a narrow window in from both sides to find the real edges.
    let start = a * hop, end = Math.min(n, b * hop + win);
    while (start + fine < end && rms(sums, start, start + fine) < head) start += step;
    while (end - fine > start && rms(sums, end - fine, end) < tail) end -= step;
    if (end - start < minLen) continue;                 // a click or a blip
    const capped = end - start > maxLen;
    if (capped) end = start + maxLen;
    found.push({ start, end, peak: 0, capped, loud });
  }
  if (!found.length) return [];

  const loudest = Math.max(...found.map((s) => s.loud));
  return found
    .filter((s) => s.loud >= loudest * o.relLoud)
    .map(({ start, end, capped }) => {
      let peak = 0;
      for (let i = start; i < end; i++) { const v = Math.abs(samples[i]); if (v > peak) peak = v; }
      return { start, end, peak, capped };
    });
}

export function extractSound(samples, sampleRate, seg, opts = {}) {
  const o = { ...TRIM, ...opts };
  const n = samples?.length ?? 0;
  const ms = (t) => Math.round((sampleRate * t) / 1000);
  const a = clamp(Math.round(seg.start) - ms(o.preMs), 0, n);
  const b = clamp(Math.round(seg.end) + (seg.capped ? 0 : ms(o.postMs)), a, n);
  const out = Float32Array.from(samples.subarray(a, b));
  const len = out.length;
  if (!len) return out;

  let mean = 0;
  for (let i = 0; i < len; i++) mean += out[i];
  mean /= len;
  let peak = 0;
  for (let i = 0; i < len; i++) { out[i] -= mean; const v = Math.abs(out[i]); if (v > peak) peak = v; }
  const gain = peak > 1e-6 ? o.peak / peak : 1;

  const fin = Math.min(ms(o.fadeInMs), len >> 1);
  const fout = Math.min(ms(seg.capped ? o.fadeOutCappedMs : o.fadeOutMs), len >> 1);
  for (let i = 0; i < len; i++) {
    let g = gain;
    if (i < fin) g *= i / fin;
    if (i >= len - fout) g *= (len - 1 - i) / fout;
    out[i] *= g;
  }
  return out;
}

export function encodeWav(samples, sampleRate) {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const text = (at, s) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  const rate = Math.round(sampleRate);
  text(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); text(8, 'WAVE');
  text(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);            // PCM
  v.setUint16(22, 1, true);            // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);     // bytes per second
  v.setUint16(32, 2, true);            // bytes per frame
  v.setUint16(34, 16, true);           // bits per sample
  text(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = clamp(samples[i], -1, 1);
    v.setInt16(44 + i * 2, Math.round(s < 0 ? s * 32768 : s * 32767), true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

export function wavePeaks(samples, buckets) {
  const out = new Float32Array(buckets);
  const n = samples.length;
  if (!n) return out;
  for (let k = 0; k < buckets; k++) {
    const a = Math.floor((k * n) / buckets), b = Math.max(a + 1, Math.floor(((k + 1) * n) / buckets));
    let peak = 0;
    for (let i = a; i < b && i < n; i++) { const v = Math.abs(samples[i]); if (v > peak) peak = v; }
    out[k] = Math.min(1, peak);
  }
  return out;
}
