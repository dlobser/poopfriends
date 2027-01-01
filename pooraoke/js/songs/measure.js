// Listens to a song and writes down where its beats are, how loud it is and which parts are big (CONTRACT.md, section 7). Pure:
// no DOM, runs in a Worker, in slices on the page, and under node.
//
//   measure(samples: Float32Array (mono), sampleRate, opts?) -> pulseData
//   steps(samples, sampleRate, opts?)                        -> the same as a generator: call next() until it is done; `value` is 0..1 on the way
//   opts.beats, opts.bar: a song whose score is known: its beats are taken as they are and only the rest is measured
//   mono(channels: Float32Array[]) -> Float32Array
//
// How: the sound is brought down to about 11 kHz and cut into frames, a hundred a second. Where the bands get louder is the onset
// curve. Its self-similarity in windows of ten seconds says how far apart the beats are there; the best smooth path through all the
// windows is the tempo as it wanders; dynamic programming then lays beats along the curve at about that distance. A song played to a
// click is given an exactly even grid at the end.

export const VERSION = 1;
const RATE = 20, SIZE = 512, HALF = SIZE / 2, LOW_HZ = 160;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function mono(channels) {
  if (channels.length === 1) return channels[0];
  const n = channels[0].length, out = new Float32Array(n), k = 1 / channels.length;
  for (const c of channels) for (let i = 0; i < n; i++) out[i] += c[i] * k;
  return out;
}

/** an in-place FFT of `n` complex numbers */
function makeFFT(n) {
  const cos = new Float32Array(n / 2), sin = new Float32Array(n / 2), rev = new Uint32Array(n), bits = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
  return (re, im) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, step = n / len;
      for (let i = 0; i < n; i += len) for (let k = 0, a = i, b = i + h, w = 0; k < h; k++, a++, b++, w += step) {
        const c = cos[w], s = sin[w], xr = re[b] * c + im[b] * s, xi = im[b] * c - re[b] * s;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  };
}
const hann = (n) => Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));

/** down to about 11 kHz: a low-pass, then every k-th sample */
function* lower(x, rate) {
  const k = Math.max(1, Math.round(rate / 11025));
  if (k === 1) return { x, rate };
  const half = 8 * k, h = new Float32Array(half * 2 + 1); let sum = 0;
  for (let i = -half; i <= half; i++) { const a = Math.PI * i * 0.9 / k; h[i + half] = (i ? Math.sin(a) / a : 1) * (0.5 + 0.5 * Math.cos(Math.PI * i / (half + 1))); sum += h[i + half]; }
  for (let i = 0; i < h.length; i++) h[i] /= sum;
  const n = Math.floor(x.length / k), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const c = i * k, a = Math.max(0, c - half), b = Math.min(x.length - 1, c + half); let s = 0;
    for (let j = a, m = a - c + half; j <= b; j++, m++) s += x[j] * h[m];
    out[i] = s;
    if ((i & 8191) === 8191) yield 0.1 * i / n;
  }
  return { x: out, rate: rate / k };
}

/** the running mean of `a` over 2r + 1 values */
function mean(a, r) {
  const n = a.length, out = new Float32Array(n); let s = 0, c = 0;
  for (let i = 0; i < Math.min(r, n); i++) { s += a[i]; c++; }
  for (let i = 0; i < n; i++) { if (i + r < n) { s += a[i + r]; c++; } if (i - r - 1 >= 0) { s -= a[i - r - 1]; c--; } out[i] = s / c; }
  return out;
}
const pick = (a, q) => { const s = Float32Array.from(a).sort(); return s.length ? s[Math.round((s.length - 1) * q)] : 0; };

/** an onset curve as it comes off the bands -> even across loud and quiet parts, about 1 in spread */
function level0(raw, fps) {
  const n = raw.length, slow = mean(raw, Math.round(fps * 0.4)), o = new Float32Array(n), sq = new Float32Array(n); let all = 0;
  for (let i = 0; i < n; i++) { o[i] = Math.max(0, raw[i] - slow[i]); sq[i] = o[i] * o[i]; all += sq[i]; }
  all = Math.sqrt(all / (n || 1)); const near = mean(sq, Math.round(fps * 4));
  // `near` is a running sum: after a loud song its silent tail comes out a hair under zero, and the root of that is not a number, which
  // then spoils the whole onset curve (found 2026-12-31 on real discs: three songs in four came back with no beats at all)
  for (let i = 0; i < n; i++) o[i] /= Math.sqrt(Math.max(0, near[i])) * 0.7 + all * 0.3 + 1e-9;
  return o;
}

/** what the frames say: the onset curves (all bands, the low ones), the loudness of all and of the low part, the brightness */
function* listen(x, rate) {
  const hop = Math.round(rate / 100), fps = rate / hop, frames = Math.floor(x.length / hop) + 1, fft = makeFFT(SIZE), win = hann(SIZE), re = new Float32Array(SIZE), im = new Float32Array(SIZE);
  const edges = [1]; for (let hz = 60; edges[edges.length - 1] < HALF - 1;) { const b = Math.max(edges[edges.length - 1] + 1, Math.round(hz * SIZE / rate)); edges.push(Math.min(HALF - 1, b)); hz = Math.max(hz * 1.13, hz + 24); }
  const B = edges.length - 1, lowBin = Math.max(2, Math.round(LOW_HZ * SIZE / rate)), airBin = Math.round(2500 * SIZE / rate), bands = new Float32Array(frames * B), loud = new Float32Array(frames), low = new Float32Array(frames), air = new Float32Array(frames);
  const take = (f, pr, pi) => {        // one frame's bins, as power
    let p = 0, l = 0, a = 0; const at = f * B;
    for (let b = 0, k = 1; b < B; b++) { let s = 0; for (; k < edges[b + 1]; k++) { const w = pr(k), v = pi(k), e = w * w + v * v; s += e; p += e; if (k <= lowBin) l += e; if (k >= airBin) a += e; } bands[at + b] = Math.sqrt(s); }
    loud[f] = Math.sqrt(p); low[f] = Math.sqrt(l); air[f] = Math.sqrt(a);
  };
  for (let f = 0; f < frames; f += 2) {                            // two frames in one transform
    const a = f * hop - HALF, b = a + hop;
    for (let i = 0; i < SIZE; i++) { re[i] = (x[a + i] || 0) * win[i]; im[i] = (x[b + i] || 0) * win[i]; }
    fft(re, im);
    take(f, (k) => (re[k] + re[SIZE - k]) / 2, (k) => (im[k] - im[SIZE - k]) / 2);
    if (f + 1 < frames) take(f + 1, (k) => (im[k] + im[SIZE - k]) / 2, (k) => (re[SIZE - k] - re[k]) / 2);
    if ((f & 255) === 0) yield 0.1 + 0.6 * f / frames;
  }
  // louder than two frames ago, in any band: the old value is the loudest of the band and its neighbours, so a voice that slides is not an onset
  let ref = 0; for (let i = 0; i < bands.length; i++) ref += bands[i]; ref = ref / (bands.length || 1) + 1e-9;
  yield 0.7;
  for (let i = 0; i < bands.length; i++) { bands[i] = Math.log1p(8 * bands[i] / ref); if ((i & 65535) === 65535) yield 0.7; }
  yield 0.7;
  const all = new Float32Array(frames), deep = new Float32Array(frames), LAG = 2, lows = Math.max(1, edges.findIndex((e) => e > lowBin) - 1);
  for (let f = LAG; f < frames; f++) {
    const c = f * B, p = c - LAG * B; let s = 0, d = 0;
    for (let b = 0; b < B; b++) { const v = bands[c + b] - Math.max(bands[p + b], b ? bands[p + b - 1] : 0, b < B - 1 ? bands[p + b + 1] : 0); if (v > 0) { s += v; if (b < lows) d += v; } }
    all[f] = s / B; deep[f] = d / lows;
    if ((f & 2047) === 0) yield 0.72;
  }
  return { fps, frames, all, deep, loud, low, air };
}

/* ------------------------------------------------------------------ the tempo */
const SLOW = 60, FAST = 200, STEP = 0.005, N = Math.floor(Math.log(FAST / SLOW) / STEP) + 1, BPM = Float32Array.from({ length: N }, (_, i) => SLOW * Math.exp(i * STEP));
/** between 90 and 140 as good as any; further away needs better evidence */
const LIKE = BPM.map((b) => { const d = b < 90 ? Math.log2(90 / b) : b > 140 ? Math.log2(b / 140) : 0; return Math.exp(-0.5 * (d / 0.7) ** 2); });

/** -> { at: the period in frames at every frame, sure } */
function* tempo(o, fps) {
  const n = o.length, W = Math.round(fps * 10), H = Math.round(fps * 2), maxLag = Math.ceil(4 * 60 / SLOW * fps) + 2, wins = Math.max(1, Math.ceil((n - W) / H) + 1), S = [], trust = [];
  let power = 0; for (let i = 0; i < n; i++) power += o[i] * o[i]; power /= n || 1;
  for (let w = 0; w < wins; w++) {
    const a = Math.max(0, Math.min(w * H, n - W)), b = Math.min(n, a + W), len = b - a, seg = new Float32Array(len); let m = 0;
    for (let i = 0; i < len; i++) m += o[a + i]; m /= len || 1; for (let i = 0; i < len; i++) seg[i] = o[a + i] - m;
    const r = new Float32Array(maxLag + 1); let r0 = 0; for (let i = 0; i < len; i++) r0 += seg[i] * seg[i];
    for (let l = 12; l <= maxLag && l < len - 50; l++) { let s = 0; for (let i = 0; i + l < len; i++) s += seg[i] * seg[i + l]; r[l] = s / (len - l) * len / (r0 + 1e-9); }
    // an onset is a few frames wide and nobody plays to the hundredth: let near misses count
    const soft = new Float32Array(maxLag + 1); for (let l = 1; l < maxLag; l++) soft[l] = 0.25 * r[l - 1] + 0.5 * r[l] + 0.25 * r[l + 1];
    const s = new Float32Array(N);
    for (let i = 0; i < N; i++) { const p = 60 * fps / BPM[i]; let v = 0; for (let k = 1; k <= 4; k++) { const l = p * k, j = Math.floor(l), u = l - j; v += j + 1 < maxLag ? (soft[j] * (1 - u) + soft[j + 1] * u) * [0, 0.3, 0.3, 0.15, 0.25][k] : 0; } s[i] = v * LIKE[i]; }
    const t = Math.min(1, r0 / (len || 1) / (power + 1e-9)) ** 1.5; for (let i = 0; i < N; i++) s[i] *= t; S.push(s); trust.push(t);
    if (w % 4 === 3) yield 0.74 + 0.12 * w / wins;
  }
  // the smooth path through the windows: a small change of tempo is cheap, a leap to double or half is dear
  const cost = (d) => Math.min(d * 0.015, 0.9), best = [S[0]], from = [];
  for (let w = 1; w < S.length; w++) {
    const p = best[w - 1], c = new Float32Array(N), f = new Uint16Array(N);
    for (let i = 0; i < N; i++) { let v = -1e9, k = i; for (let j = 0; j < N; j++) { const q = p[j] - cost(Math.abs(i - j)); if (q > v) { v = q; k = j; } } c[i] = v + S[w][i]; f[i] = k; }
    best.push(c); from.push(f);
    if (w % 8 === 7) yield 0.87;
  }
  let i = 0; const last = best[best.length - 1]; for (let j = 0; j < N; j++) if (last[j] > last[i]) i = j;
  const path = new Float32Array(S.length); let sure = 0, sw = 0;
  for (let w = S.length - 1; w >= 0; w--) {
    let d = 0; if (i > 0 && i < N - 1) { const a = S[w][i - 1], b = S[w][i], c = S[w][i + 1], q = a - 2 * b + c; if (q < 0) d = clamp(0.5 * (a - c) / q, -0.5, 0.5); }
    path[w] = 60 * fps / (SLOW * Math.exp((i + d) * STEP)); sure += S[w][i] / LIKE[i]; sw += trust[w]; if (w) i = from[w - 1][i];
  }
  const at = new Float32Array(n); for (let f = 0; f < n; f++) { const w = clamp((f - W / 2) / H, 0, S.length - 1), a = Math.floor(w), b = Math.min(S.length - 1, a + 1); at[f] = path[a] + (path[b] - path[a]) * (w - a); }
  return { at, sure: sw ? sure / sw : 0 };
}

/* ------------------------------------------------------------------ the beats */
/** dynamic programming: the row of beats that lies best on the curve while keeping about the period. -> frames */
function* lay(o, period) {
  const n = o.length, C = new Float32Array(n), back = new Int32Array(n).fill(-1), TIGHT = 250, LN = new Float32Array(1024); for (let i = 1; i < 1024; i++) LN[i] = Math.log(i);
  for (let f = 0; f < n; f++) {
    const p = period[f], lp = Math.log(p), a = Math.max(0, Math.ceil(f - p * 1.8)), b = Math.floor(f - p * 0.55); let v = 0, k = -1;
    for (let g = a; g <= b; g++) { const d = LN[f - g] - lp, s = C[g] - TIGHT * d * d; if (s > v || (k < 0 && f > p * 1.8)) { v = s; k = g; } }
    C[f] = o[f] + v; back[f] = k;
    if ((f & 1023) === 0) yield 0.88 + 0.06 * f / n;
  }
  let f = n - 1; for (let g = n - 1; g >= Math.max(0, n - Math.ceil(period[n - 1])); g--) if (C[g] > C[f]) f = g;
  const out = []; while (f >= 0) { out.push(f); f = back[f]; }
  return out.reverse();
}

/** How strong the low drums and everything are half way between the beats, against on them */
function between(at, L) {
  const n = at.length - 1, top = (a, f) => { let v = 0; for (let g = Math.max(0, f - 3); g <= Math.min(L.frames - 1, f + 3); g++) v = Math.max(v, a[g]); return v; };
  let on = 0, off = 0, aon = 0, aoff = 0; for (let i = 0; i < n; i++) { const m = Math.round((at[i] + at[i + 1]) / 2); on += top(L.low0, at[i]); off += top(L.low0, m); aon += top(L.all0, at[i]); aoff += top(L.all0, m); }
  return { bpm: n > 7 ? 60 * L.fps * n / (at[n] - at[0]) : 0, low: off / (on + 1e-6), all: aoff / (aon + 1e-6), deep: n > 7 ? off / n : 0 };
}
/** Was a fast song counted at half speed? A tempo and its half look the same from the distances alone. If what falls half way between
 *  the beats is nearly as strong as what falls on them, above all in the low drums, those are beats too. A slow song with eighths on a
 *  hat stays slow: they are weak and have no lows. The nearer the double comes to 170 a minute, the more it takes. */
const twice = (b) => b.bpm > 0 && b.bpm <= 85 && b.low + b.all > 0.8 + 0.4 * clamp((b.bpm - 75) / 10, 0, 1);

/** a weighted straight line through (i, y[i]) for i in a..b -> { v: its value at `at`, slope } */
function line(y, w, a, b, at) {
  let s = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; for (let i = a; i <= b; i++) { const k = w[i], x = i - at; s += k; sx += k * x; sy += k * y[i]; sxx += k * x * x; sxy += k * x * y[i]; }
  const d = s * sxx - sx * sx; if (d < 1e-9) return { v: y[at], slope: 0 }; const slope = (s * sxy - sx * sy) / d; return { v: (sy - slope * sx) / s, slope };
}
/** beats on whole frames -> seconds, evened out: exactly even where the song was played to a click, else as the players went */
function even(frames, o, fps) {
  const n = frames.length, y = new Float64Array(n), w = new Float64Array(n);
  for (let i = 0; i < n; i++) {      // each beat to the top of its onset, if there is one within 3 hundredths
    let f = frames[i]; for (let g = Math.max(1, frames[i] - 3); g <= Math.min(o.length - 2, frames[i] + 3); g++) if (o[g] > o[f]) f = g;
    const a = o[f - 1] || 0, b = o[f], c = o[f + 1] || 0, q = a - 2 * b + c; y[i] = (b > 0.3 ? f + (q < 0 ? clamp(0.5 * (a - c) / q, -0.5, 0.5) : 0) : frames[i]) / fps; w[i] = 0.02 + Math.min(2, b);
  }
  if (n < 4) return { times: y, steady: false };
  // one straight line through the whole song, thrown stones left out
  let k = Float64Array.from(w), L; for (let turn = 0; turn < 5; turn++) { L = line(y, k, 0, n - 1, 0); for (let i = 0; i < n; i++) { const e = (y[i] - L.v - L.slope * i) / 0.02; k[i] = w[i] / (1 + e * e); } }
  // ... does it hold everywhere? In every stretch of 16 beats the middle of the beats must lie on it
  let steady = true; for (let a = 0; a < n && steady; a += 8) { const b = Math.min(n, a + 16); let s = 0, c = 0; for (let i = Math.max(0, b - 16); i < b; i++) { s += w[i] * clamp(y[i] - L.v - L.slope * i, -0.06, 0.06); c += w[i]; } if (Math.abs(s / c) > 0.012 && c > 3) steady = false; }
  if (steady) return { times: y.map((_, i) => L.v + L.slope * i), steady };
  let z = y; for (let turn = 0; turn < 2; turn++) {
    const u = new Float64Array(n), src = z;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 6), b = Math.min(n - 1, i + 6), q = new Float64Array(n); let m; for (let j = a; j <= b; j++) q[j] = w[j] / (1 + (j - i) * (j - i) / 9);
      for (let r = 0; r < 3; r++) { m = line(src, q, a, b, i); for (let j = a; j <= b; j++) { const e = (src[j] - m.v - m.slope * (j - i)) / 0.025; q[j] = w[j] / (1 + (j - i) * (j - i) / 9) / (1 + e * e); } }
      u[i] = m.v;
    }
    z = u;
  }
  for (let i = 1; i < n; i++) if (z[i] < z[i - 1] + 0.15) return { times: y, steady };
  return { times: z, steady };
}

/** which of the first four beats is a "one": where the chords change, the bass drum falls and the parts begin; the snare is on two and four */
function* one(x, rate, beats, L) {
  const M = 4096, fft = makeFFT(M), win = hann(M), re = new Float32Array(M), im = new Float32Array(M), n = beats.length, notes = [];
  if (n < 8) return 0;
  const bin = new Int8Array(M / 2).fill(-1); for (let k = 1; k < M / 2; k++) { const hz = k * rate / M; if (hz > 55 && hz < 1800) bin[k] = ((Math.round(12 * Math.log2(hz / 440)) % 12) + 12) % 12; }
  const split = Math.round(230 * M / rate);
  for (let b = 0; b < n; b++) {
    const mid = (beats[b] + (beats[b + 1] ?? beats[b] + 0.5)) / 2, a = Math.round(mid * rate) - M / 2, c = new Float32Array(24);
    for (let i = 0; i < M; i++) { re[i] = (x[a + i] || 0) * win[i]; im[i] = 0; } fft(re, im);
    for (let k = 2; k < M / 2; k++) if (bin[k] >= 0) c[bin[k] + (k < split ? 0 : 12)] += Math.sqrt(re[k] * re[k] + im[k] * im[k]);
    for (const [p, q] of [[0, 12], [12, 24]]) { let s = 0; for (let i = p; i < q; i++) s += c[i] * c[i]; s = Math.sqrt(s) + 1e-6; for (let i = p; i < q; i++) c[i] /= s; }
    notes.push(c); if (b % 16 === 15) yield 0.94 + 0.05 * b / n;
  }
  const peak = (a, t) => { const f = Math.round(t * L.fps); let v = 0; for (let g = Math.max(0, f - 3); g <= Math.min(L.frames - 1, f + 3); g++) v = Math.max(v, a[g]); return v; };
  const f = { chord: [], kick: [], snare: [], swell: [] };
  for (let b = 0; b < n; b++) {
    let d = 0; if (b >= 2 && b < n - 1) for (const [p, q] of [[0, 12], [12, 24]]) { let s = 0, u = 0, v = 0; for (let i = p; i < q; i++) { const A = notes[b][i] + notes[b + 1][i], Z = notes[b - 1][i] + notes[b - 2][i]; s += A * Z; u += A * A; v += Z * Z; } d += 1 - s / Math.sqrt(u * v + 1e-9); }
    f.chord.push(d); f.kick.push(peak(L.low0, beats[b])); f.snare.push(Math.max(0, peak(L.all0, beats[b]) - 0.6 * peak(L.low0, beats[b])));
    const a = Math.round(beats[b] * L.fps), w = Math.round(L.fps * 2); let after = 0, before = 0; for (let g = 0; g < w; g += 5) { after += L.loud[Math.min(L.frames - 1, a + g)]; before += L.loud[Math.max(0, a - g - 5)]; } f.swell.push(Math.min(1.2, Math.abs(Math.log((after + 1e-3) / (before + 1e-3)))) ** 2);
  }
  const by = (a) => { const s = [0, 0, 0, 0], c = [0, 0, 0, 0]; let m = 0, v = 0; for (let b = 0; b < n; b++) { s[b % 4] += a[b]; c[b % 4]++; m += a[b]; } m /= n; for (const q of a) v += (q - m) ** 2; v = Math.sqrt(v / n) + 1e-9; return s.map((q, i) => (q / c[i] - m) / v); };
  const chord = by(f.chord), kick = by(f.kick), snare = by(f.snare), swell = by(f.swell); let best = 0, top = -1e9;
  for (let k = 0; k < 4; k++) { const v = 1.2 * chord[k] + 0.4 * kick[k] + 0.2 * kick[(k + 2) % 4] - 0.35 * (snare[k] + snare[(k + 2) % 4]) + 3 * swell[k]; if (v > top + 1e-6) { top = v; best = k; } }
  return best;
}

/* ------------------------------------------------------------------ all of it */
// Added to every time. Nought: against clicks the times come out 8 ms early, against real drums and our own songs 2 to 14 ms late (dev/songs-test.mjs).
const LATE = 0;

export function* steps(samples, sampleRate, opts = {}) {
  const duration = samples.length / sampleRate, low = yield* lower(samples, sampleRate), x = low.x, rate = low.rate, L = yield* listen(x, rate), { fps, frames } = L;
  L.all0 = level0(L.all, fps); L.low0 = level0(L.deep, fps); yield 0.73;
  const o = new Float32Array(frames); for (let i = 0; i < frames; i++) o[i] = L.all0[i] + 1.2 * L.low0[i];
  for (let i = frames - 1; i > 0; i--) o[i] = 0.5 * o[i] + 0.5 * o[i - 1];      // two passes of a two-frame mean: about 20 ms wide, not moved
  for (let i = 0; i < frames - 1; i++) o[i] = 0.5 * o[i] + 0.5 * o[i + 1];
  const loudest = pick(L.loud, 0.98), silent = !(loudest > 1e-3), given = opts.beats?.length > 1;
  for (let i = 0; i < frames; i++) o[i] = o[i] === o[i] ? 20 * (1 - Math.exp(-o[i] / 20)) : 0;      // one great crash off the beat must not pull a row of beats after it
  let beats, sure = 0, bar = 0;
  if (given) { beats = Array.from(opts.beats); sure = 1; bar = opts.bar || 0; }
  else if (silent || duration < 3) { beats = []; for (let t = 0; t < duration; t += 0.5) beats.push(t); }
  else {
    const T = yield* tempo(o, fps); let at = yield* lay(o, T.at);
    if (twice(between(at, L))) { for (let i = 0; i < T.at.length; i++) T.at[i] /= 2; at = yield* lay(o, T.at); }
    const B = between(at, L); if (B.low > 1.1 && B.deep > 0.5) at = at.map((f, i) => Math.round((f + (at[i + 1] ?? f + T.at[f])) / 2)).filter((f) => f < frames);      // the bass falls between them: they were laid on the off-beats
    const E = even(at, o, fps); beats = Array.from(E.times, (t) => t + LATE);
    let on = 0, off = 0; for (const f of at) { on += o[f]; off += o[Math.min(frames - 1, Math.round(f + T.at[f] / 2))]; }
    sure = clamp((T.sure - 0.08) / 0.4, 0, 1) * clamp((on / at.length - 0.4) / 0.8, 0, 1) * (off > on ? 0.6 : 1); if (E.steady) sure = Math.sqrt(sure);
    // to both ends of the song, whatever the ends sound like
    const gap = (a, b) => (beats[b] - beats[a]) / (b - a), k = Math.min(8, beats.length - 1);
    if (k > 0) { for (let p = gap(0, k); beats[0] - p >= 0;) beats.unshift(beats[0] - p); for (let p = gap(beats.length - 1 - k, beats.length - 1); beats[beats.length - 1] + p <= duration;) beats.push(beats[beats.length - 1] + p); }
    beats = beats.filter((t) => t >= 0 && t <= duration);
    bar = yield* one(x, rate, beats, L);
  }
  const gaps = []; for (let i = 1; i < beats.length; i++) gaps.push(beats[i] - beats[i - 1]);
  const mid = pick(gaps, 0.5) || 0.5, near = gaps.filter((g) => Math.abs(g - mid) < mid * 0.04), bpm = 60 / (near.length ? near.reduce((a, b) => a + b, 0) / near.length : mid);

  // loudness and bass, twenty a second, each against its own loudest
  const n = Math.max(1, Math.ceil(duration * RATE)), level = new Uint8Array(n), bass = new Uint8Array(n), topLow = Math.max(pick(L.low, 0.98), loudest * 0.05);
  const around = (a, i) => { const f = i / RATE * fps, p = Math.max(0, Math.round(f - fps * 0.03)), q = Math.min(frames - 1, Math.round(f + fps * 0.03)); let s = 0; for (let g = p; g <= q; g++) s += a[g] * a[g]; return Math.sqrt(s / Math.max(1, q - p + 1)); };
  if (!silent) for (let i = 0; i < n; i++) { level[i] = Math.round(255 * clamp(around(L.loud, i) / loudest, 0, 1) ** 0.7); bass[i] = Math.round(255 * clamp(around(L.low, i) / topLow, 0, 1) ** 0.7); }
  yield 0.99;

  return { v: VERSION, duration, bpm, beats: Float32Array.from(beats), bar, rate: RATE, level, bass, energy: parts(L, beats, n, silent), hits: strong(L, silent), sure };
}

/** how big each part of the song is: loudness, highs, lows and how much is being struck, beat by beat, then evened over bars */
function parts(L, beats, n, silent) {
  const out = new Uint8Array(n).fill(127), B = beats.length - 1; if (silent || B < 8) return out;
  const feel = new Float32Array(B), db = (v, top) => 20 * Math.log10(Math.max(v / top, 0.003)), tops = [pick(L.loud, 0.9), pick(L.low, 0.9) + 1e-9, pick(L.air, 0.9) + 1e-9], hitTop = pick(L.all, 0.9) + 1e-9;
  for (let b = 0; b < B; b++) {
    const p = Math.floor(beats[b] * L.fps), q = Math.max(p + 1, Math.min(L.frames, Math.floor(beats[b + 1] * L.fps))); let s = 0, l = 0, a = 0, h = 0;
    for (let f = p; f < q; f++) { s += L.loud[f] ** 2; l += L.low[f] ** 2; a += L.air[f] ** 2; h += L.all[f]; } const c = q - p;
    feel[b] = 0.55 * db(Math.sqrt(s / c), tops[0]) + 0.15 * db(Math.sqrt(l / c), tops[1]) + 0.2 * db(Math.sqrt(a / c), tops[2]) + 3 * Math.min(1.5, h / c / hitTop);
  }
  const med = Float32Array.from(feel, (_, b) => pick(feel.subarray(Math.max(0, b - 6), Math.min(B, b + 7)), 0.5)), soft = mean(mean(med, 2), 2);   // the median of three bars keeps the edges where the parts change
  const lo = pick(soft, 0.1), hi = pick(soft, 0.9), usual = 0.5 * pick(soft, 0.5) + 0.25 * (lo + hi), wide = Math.max(2.5, (hi - lo) / 2);
  for (let i = 0, b = 0; i < n; i++) { const t = i / RATE; while (b < B - 1 && beats[b + 1] <= t) b++; const u = clamp((t - beats[b]) / (beats[b + 1] - beats[b]) - 0.5, -0.5, 0.5), c = clamp(b + (u < 0 ? -1 : 1), 0, B - 1), v = soft[b] + (soft[c] - soft[b]) * Math.abs(u); out[i] = Math.round(clamp(127 + 118 * (v - usual) / wide, 0, 255)); }
  return out;
}

/** the times of the strong onsets */
function strong(L, silent) {
  const hits = []; if (silent) return new Float32Array(0);
  const o = L.all, slow = mean(o, Math.round(L.fps * 1.5)), bar = Math.max(pick(o, 0.9), 0.02), gap = Math.round(L.fps * 0.14), S = Math.round(L.fps * 2), tops = []; let last = -1e9, lv = 0;
  for (let f = 0; f < L.frames; f += S) { let v = 0; for (let g = f; g < Math.min(L.frames, f + S); g++) v = Math.max(v, o[g]); tops.push(v); }      // strong for where it stands: six tenths of the strongest within some four seconds
  const near = tops.map((_, i) => 0.6 * Math.max(...tops.slice(Math.max(0, i - 2), i + 3)));
  for (let f = 2; f < L.frames - 2; f++) {
    const v = o[f]; if (v < bar || v < near[Math.floor(f / S)] || v < slow[f] * 2.2 || v < o[f - 1] || v <= o[f + 1] || v < o[f - 2] || v < o[f + 2]) continue;
    if (f - last < gap) { if (v > lv) { hits[hits.length - 1] = f / L.fps + LATE; last = f; lv = v; } continue; }
    hits.push(f / L.fps + LATE); last = f; lv = v;
  }
  return Float32Array.from(hits, (t) => Math.max(0, t));
}

export function measure(samples, sampleRate, opts) { const g = steps(samples, sampleRate, opts); for (;;) { const r = g.next(); if (r.done) return r.value; } }
