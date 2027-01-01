// Made-up music whose beats are known, for dev/songs-test.mjs and dev/songs-view.html. Pure.
export const SR = 22050;
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
/** the times of `n` beats at bpm(i), from `from` seconds */
export function clock(n, bpm, from = 0.4) { const t = []; let at = from; for (let i = 0; i < n; i++) { t.push(at); at += 60 / (typeof bpm === 'function' ? bpm(i / n) : bpm); } return t; }
export function blank(beats, tail = 1) { return new Float32Array(Math.ceil((beats[beats.length - 1] + tail) * SR)); }
export function click(out, t, gain = 0.8) { const a = Math.round(t * SR); for (let i = 0; i < SR * 0.03 && a + i < out.length; i++) out[a + i] += gain * Math.exp(-i / SR / 0.006) * Math.sin(2 * Math.PI * 1500 * i / SR); }
export function kick(out, t, gain = 0.8) { const a = Math.round(t * SR); let p = 0; for (let i = 0; i < SR * 0.22 && a + i < out.length; i++) { const s = i / SR; p += 2 * Math.PI * (48 + 110 * Math.exp(-s / 0.03)) / SR; out[a + i] += gain * Math.exp(-s / 0.08) * Math.sin(p) * Math.min(1, s / 0.001); } }
export function snare(out, t, gain = 0.5) { const a = Math.round(t * SR); for (let i = 0; i < SR * 0.18 && a + i < out.length; i++) { const s = i / SR; out[a + i] += gain * (Math.exp(-s / 0.045) * (rnd() * 2 - 1) * 0.8 + Math.exp(-s / 0.03) * Math.sin(2 * Math.PI * 190 * s) * 0.6); } }
export function hat(out, t, gain = 0.15) { const a = Math.round(t * SR); let z = 0; for (let i = 0; i < SR * 0.05 && a + i < out.length; i++) { const v = rnd() * 2 - 1; out[a + i] += gain * Math.exp(-i / SR / 0.015) * (v - z); z = v; } }
export function tone(out, t, len, hz, gain = 0.12, attack = 0.01) { const a = Math.round(t * SR); for (let i = 0; i < len * SR && a + i < out.length; i++) { const s = i / SR, e = Math.min(1, s / attack) * Math.min(1, (len - s) / 0.03); let v = 0; for (let k = 1; k < 6; k++) v += Math.sin(2 * Math.PI * hz * k * s) / k; out[a + i] += gain * e * v; } }
const HZ = (n) => 440 * 2 ** ((n - 69) / 12), CHORDS = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]];
/** a band: kick on one and three, snare on two and four, eighths on the hat, a bass and a chord that change on the bar. gain(i): how loud beat i is; skip(i): silence */
export function band(beats, { one = 0, gain = () => 1, skip = () => false, chords = true, hats = 2, voice = false } = {}) {
  const out = blank(beats);
  for (let i = 0; i < beats.length; i++) {
    if (skip(i)) continue; const t = beats[i], len = (beats[i + 1] ?? t + 0.5) - t, b = (((i - one) % 4) + 4) % 4, bar = Math.floor((i - one) / 4), g = gain(i), c = CHORDS[((bar % 4) + 4) % 4];
    if (b === 0 || b === 2) kick(out, t, 0.8 * g); else snare(out, t, 0.5 * g);
    for (let h = 0; h < hats; h++) hat(out, t + len * h / hats, 0.15 * g);
    if (chords) { if (b === 0) for (const n of c) tone(out, t, len * 3.9, HZ(n + 12), 0.05 * g, 0.03); tone(out, t, len * 0.9, HZ(c[0] - 12), 0.16 * g); if (i % 2) tone(out, t + len / 2, len * 0.4, HZ(c[1] + 12), 0.05 * g); }
    if (voice) tone(out, t + len * (rnd() * 0.5), len * 0.6, HZ(c[i % 3] + 24), 0.1 * g, 0.05);      // somebody who does not sing on the beat
  }
  return out;
}
export function clicks(beats) { const out = blank(beats); for (const t of beats) click(out, t); return out; }
export { SR as rate };
