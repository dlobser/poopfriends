// The song's measurements turned into what the show wants to know at a moment (CONTRACT.md, sections 3.1 and 7). Pure, no DOM; both
// windows use it.
//
//   createPulse(pulseData | null) -> { at(t, out?) -> out, measured, bpm, duration, beatAt(t), timeOf(beat) }
//   packPulse(pulseData) -> the same with plain arrays, for JSON      readPulse(anything) -> pulseData with typed arrays, or null

const list = (a) => (a && typeof a === 'object' && Number.isFinite(a.length) ? a : a && typeof a === 'object' ? Object.values(a) : null);   // a typed array that went through JSON is an object with numbered keys
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function packPulse(d) {
  const r = (a, k) => Array.from(a, (v) => Math.round(v * k) / k);
  return { v: d.v, duration: r([d.duration], 1000)[0], bpm: r([d.bpm], 1000)[0], beats: r(d.beats, 1e4), bar: d.bar, rate: d.rate, level: Array.from(d.level), bass: Array.from(d.bass), energy: Array.from(d.energy), hits: r(d.hits, 1000), sure: r([d.sure], 1000)[0] };
}
export function readPulse(d) {
  if (!d || typeof d !== 'object') return null;
  const raw = list(d.beats); if (!raw) return null;
  const beats = []; for (const t of Array.from(raw)) if (Number.isFinite(t) && (!beats.length || t > beats[beats.length - 1] + 0.02)) beats.push(t);
  if (beats.length < 2) return null;
  const bytes = (a) => Uint8Array.from(list(a) || [], (v) => clamp(Math.round(v) || 0, 0, 255));
  return { v: d.v || 1, duration: +d.duration || beats[beats.length - 1], bpm: d.bpm > 0 ? +d.bpm : 60 * (beats.length - 1) / (beats[beats.length - 1] - beats[0]), beats: Float32Array.from(beats), bar: ((Math.round(d.bar) || 0) % 4 + 4) % 4, rate: d.rate > 0 ? +d.rate : 20, level: bytes(d.level), bass: bytes(d.bass), energy: bytes(d.energy), hits: Float32Array.from(Array.from(list(d.hits) || []).filter(Number.isFinite)).sort(), sure: clamp(+d.sure || 0, 0, 1) };
}

export function createPulse(data) {
  const d = readPulse(data), last = new WeakMap();
  const now = (t) => (Number.isFinite(t) ? t : 0);
  if (!d) return {
    measured: false, bpm: 120, duration: 0, beatAt: (t) => now(t) * 2, timeOf: (b) => b / 2,
    at(t, out = {}) { out.beat = now(t) * 2; out.bpm = 120; out.level = 0.5; out.bass = 0.5; out.energy = 1; out.hit = 0; out.measured = false; return out; },
  };
  const T = Float64Array.from(d.beats), n = T.length;
  // the slope (beats a second) at every beat: the harmonic mean of its neighbours keeps the curve rising everywhere and its speed without corners
  const S = new Float64Array(n), rate = (i) => 1 / (T[i + 1] - T[i]);
  for (let i = 0; i < n; i++) { if (i === 0) S[i] = rate(0); else if (i === n - 1) S[i] = rate(n - 2); else S[i] = 2 / (1 / rate(i - 1) + 1 / rate(i)); }
  let hint = 0;
  const find = (t) => { let i = hint; if (!(T[i] <= t && t < T[i + 1])) { let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; } i = a; } hint = i; return i; };
  const raw = (t) => {
    if (t <= T[0]) return (t - T[0]) * S[0];
    if (t >= T[n - 1]) return n - 1 + (t - T[n - 1]) * S[n - 1];
    const i = find(t), h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u;
    return i + (3 * u2 - 2 * u3) + h * ((u3 - 2 * u2 + u) * S[i] + (u3 - u2) * S[i + 1]);
  };
  // beat numbers divisible by four are "ones", and the song does not start below nought
  let first = (4 - d.bar) % 4; while (raw(0) + first < -1e-6) first += 4;
  const beatAt = (t) => raw(t) + first;
  const tempo = (t) => { const c = clamp(raw(t), 0, n - 1), a = clamp(c - 4, 0, Math.max(0, n - 9)), b = Math.min(n - 1, a + 8), at = (x) => { const i = Math.min(n - 2, Math.floor(x)); return T[i] + (T[i + 1] - T[i]) * (x - i); }; return 60 * (b - a) / (at(b) - at(a)); };
  const curve = (a, t, none) => { if (!a.length) return none; const x = clamp(t * d.rate, 0, a.length - 1), i = Math.floor(x), j = Math.min(a.length - 1, i + 1); return (a[i] + (a[j] - a[i]) * (x - i)) / 255; };
  const smooth = (a, t, none) => (curve(a, t - 0.04, none) + curve(a, t, none) * 2 + curve(a, t + 0.04, none)) / 4;
  const H = d.hits, hitIn = (a, b) => { let lo = 0, hi = H.length; while (lo < hi) { const m = (lo + hi) >> 1; if (H[m] <= a) lo = m + 1; else hi = m; } return lo < H.length && H[lo] <= b; };
  return {
    measured: true, bpm: d.bpm, duration: d.duration, sure: d.sure, beatAt,
    timeOf(b) { const x = b - first; if (x <= 0) return T[0] + x / S[0]; if (x >= n - 1) return T[n - 1] + (x - n + 1) / S[n - 1]; const i = Math.floor(x); return T[i] + (T[i + 1] - T[i]) * (x - i); },
    /** `hit` looks at the time since the last call WITH THE SAME `out`: give each clock its own object */
    at(t, out = {}) {
      t = now(t); const p = last.get(out), from = p !== undefined && t >= p && t - p < 0.25 ? p : t - 1 / 60; last.set(out, t);
      out.beat = beatAt(t); out.bpm = tempo(t); out.level = smooth(d.level, t, 0.5); out.bass = smooth(d.bass, t, 0.5); out.energy = Math.min(2, curve(d.energy, t, 0.5) * 255 / 127.5);
      out.hit = t > from && hitIn(from, t) ? 0.6 + 0.4 * out.level : 0; out.measured = true; return out;
    },
  };
}
