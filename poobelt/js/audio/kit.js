// The band's instruments: every note is a short recording made here once (in the worker), so that playing the tune costs the page a buffer and a gain a note. Plain arithmetic, see dsp.js.
// The notes with a pitch are made every five half tones and played a little faster or slower in between.
import { SR, Svf, TAU, buf, burst, drive, each, finish, glide, lerp, noise, pulse, smooth, sweep, wander } from './dsp.js';
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** a saw without the fizz a drawn one has: it steps down softly */
function saw(out, f, amp, ph = 0) { for (let i = 0; i < out.length; i++) { const d = (typeof f === 'function' ? f(i / SR) : f) / SR; ph += d; if (ph >= 1) ph -= 1; let y = 2 * ph - 1; if (ph < d) { const t = ph / d; y -= 2 * t - t * t - 1; } else if (ph > 1 - d) { const t = (ph - 1) / d; y -= t * t + 2 * t + 1; } out[i] += y * amp; } return out; }

const DRUMS = {
  kick() { const x = buf(0.3); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; ph += TAU * (50 + 130 * Math.exp(-t / 0.022)) / SR; x[i] = Math.sin(ph) * Math.exp(-t / 0.1) * Math.min(1, i / 16); } pulse(x, 0, 0.45, 0.004); drive(x, 1.8); return finish(x, 0.2, 0.9, 0.03); },
  snare(r) { const x = buf(0.26), n = sweep(noise(0.26, r), 'hp', 1300, 0.7); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = n[i] * 0.55 * Math.exp(-t / 0.055) + (Math.sin(TAU * 186 * t) + 0.6 * Math.sin(TAU * 331 * t)) * 0.6 * Math.exp(-t / 0.045); } drive(x, 1.5); return finish(x, 0.24, 0.9, 0.03); },
  hat(r) { const x = sweep(sweep(noise(0.07, r), 'hp', 6200, 0.8), 'hp', 5000, 0.8); each(x, (i, t) => x[i] * Math.exp(-t / 0.014)); return finish(x, 0.12, 0.7, 0.01); },
  open(r) { const x = sweep(sweep(noise(0.3, r), 'hp', 5600, 0.8), 'hp', 5000, 0.8); each(x, (i, t) => x[i] * Math.exp(-t / 0.085)); return finish(x, 0.12, 0.7, 0.05); },
  tom() { const x = buf(0.36); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; ph += TAU * (118 + 60 * Math.exp(-t / 0.03)) / SR; x[i] = Math.sin(ph) * Math.exp(-t / 0.11) * Math.min(1, i / 20) + 0.25 * Math.sin(ph * 1.59) * Math.exp(-t / 0.05); } return finish(x, 0.2, 0.9, 0.05); },
  /** a hand on a skin */
  conga(r) { const x = buf(0.2); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; ph += TAU * (262 + 40 * Math.exp(-t / 0.01)) / SR; x[i] = Math.sin(ph) * Math.exp(-t / 0.05) * Math.min(1, i / 12); } burst(x, 0, 0.3, 0.001, 0.006, r); return finish(x, 0.17, 0.8, 0.03); },
  block() { const x = buf(0.1); each(x, (i, t) => (Math.sin(TAU * 910 * t) + 0.6 * Math.sin(TAU * 1370 * t)) * Math.exp(-t / 0.018) * Math.min(1, i / 10)); return finish(x, 0.15, 0.7, 0.02); },
  /** an old dustbin lid on a string */
  gong(r) { const x = buf(2.6), P = [[98, 1, 1.1], [151, 0.8, 0.9], [207, 0.7, 0.8], [263, 0.8, 0.7], [352, 0.6, 0.6], [447, 0.6, 0.5], [598, 0.5, 0.4], [811, 0.4, 0.3], [1130, 0.3, 0.22]]; for (const [f, a, d] of P) { const p = r() * TAU, b = 1.5 + r() * 2; for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] += a * Math.sin(TAU * f * t * (1 + 0.004 * Math.exp(-t * 3)) + p) * Math.exp(-t / d) * smooth(t / (0.012 + 0.00006 * f)) * (1 + 0.3 * Math.sin(TAU * b * t)); } } burst(x, 0, 0.6, 0.003, 0.05, r); return finish(x, 0.2, 0.85, 0.4); },
  /** a breath going up: before something big */
  rise(r) { const x = noise(1.1, r); sweep(x, 'bp', (t) => glide(300, 3600, t / 1.05), 2.5); each(x, (i, t) => x[i] * smooth(t / 1.0) * smooth((1.1 - t) / 0.06)); return finish(x, 0.15, 0.7, 0.02); },
};
const TUNED = {
  bass(r, m) { const f = hz(m), x = buf(0.55), y = saw(buf(0.55), f, 0.6); saw(y, f * 1.004, 0.4, 0.4); const q = new Svf(800, 1.6); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; if (!(i & 15)) q.set(180 + f * 2 + 1500 * Math.exp(-t / 0.07), 1.7); q.run(y[i]); ph += TAU * f / SR; x[i] = (q.lp * 0.8 + Math.sin(ph) * 0.55) * Math.min(1, i / 40) * Math.exp(-t / 0.5); } drive(x, 1.6); return finish(x, 0.16, 0.8, 0.06); },
  /** a wire, plucked: a click that runs round and round a string and gets duller */
  pluck(r, m) {
    const f = hz(m), x = buf(0.8), len = SR / f, n = Math.floor(len), line = new Float32Array(n + 2), frac = len - n; let lp = 0; for (let i = 0; i < n; i++) { lp += ((r() * 2 - 1) - lp) * 0.75; line[i] = lp; }
    let at = 0, last = 0, ap = 0, ax = 0; const c = (1 - (frac + 0.5) % 1) / (1 + (frac + 0.5) % 1), keep = 0.996 - 0.000002 * f; for (let i = 0; i < x.length; i++) { const v = line[at], s = (0.62 * v + 0.38 * last) * keep; last = v; ap = c * s + ax - c * ap; ax = s; line[at] = ap; at = (at + 1) % n; x[i] = v; }
    const b = new Svf(1500, 1.2); each(x, (i) => { b.run(x[i]); return x[i] * 0.7 + b.bp * 0.7; }); drive(x, 1.5); return finish(x, 0.17, 0.8, 0.12);
  },
  /** three horns that do not quite agree */
  horn(r, m) { const f = hz(m), x = buf(0.75), v = wander(r, 5, 1); for (const [d, a] of [[0.995, 0.4], [1, 0.45], [1.006, 0.4]]) saw(x, (t) => f * d * (1 - 0.045 * Math.exp(-t / 0.022)) * (1 + 0.006 * smooth((t - 0.18) / 0.15) * Math.sin(TAU * 5.6 * t) + 0.002 * v(t)), a, r()); const q = new Svf(900, 0.9); for (let i = 0; i < x.length; i++) { const t = i / SR; if (!(i & 15)) q.set(Math.min(6500, f * (1.4 + 5.5 * smooth(t / 0.045) * (0.55 + 0.45 * Math.exp(-t / 0.16)))), 0.9); q.run(x[i]); x[i] = q.lp * smooth(t / 0.012); } drive(x, 1.4); return finish(x, 0.17, 0.8, 0.09); },
  /** the house instrument: a tuned one, from behind */
  toot(r, m) { const f = hz(m), x = buf(0.45), w = wander(r, 22, 0.45); let t = 0.002; while (t < 0.4) { pulse(x, t, 0.8 + 0.3 * r(), 0.0016 + 0.0009 * r()); t += 1 / (f * (1 + 0.012 * w(t))); } const a = new Svf(620, 2.5), b = new Svf(1500, 3); each(x, (i) => { a.run(x[i]); b.run(x[i]); return a.bp + 0.8 * b.bp + 0.12 * x[i]; }); drive(x, 1.6); return finish(x, 0.15, 0.8, 0.05); },
  bell(r, m) { const f = hz(m), x = buf(0.9); each(x, (i, t) => Math.sin(TAU * f * t + 1.6 * Math.exp(-t / 0.12) * Math.sin(TAU * f * 3.01 * t)) * Math.exp(-t / 0.24) * Math.min(1, i / 30)); return finish(x, 0.15, 0.75, 0.15); },
};
/** a guitar chopped through a pedal that says "wah": minor seventh, seventh, major */
const chop = (tones) => (r) => { const x = buf(0.2); for (const s of tones) saw(x, hz(62 + s), 0.3, r()); const q = new Svf(500, 3); for (let i = 0; i < x.length; i++) { const t = i / SR; if (!(i & 15)) q.set(lerp(520, 2300, smooth(t / 0.07)) * (1 - 0.45 * smooth((t - 0.07) / 0.1)), 3.2); q.run(x[i]); x[i] = q.bp * Math.exp(-t / 0.075) * smooth(t / 0.003); } drive(x, 1.4); return finish(x, 0.15, 0.7, 0.03); };
const CHOPS = { wahm: chop([0, 3, 7, 10]), wah7: chop([0, 4, 7, 10]), wahM: chop([0, 4, 7, 12]), chk(r) { const x = noise(0.045, r); sweep(x, 'bp', 1900, 2); each(x, (i, t) => x[i] * Math.exp(-t / 0.011)); return finish(x, 0.1, 0.6, 0.01); } };

/** what is made, and at which notes */
const RANGE = { bass: [33, 53], pluck: [55, 90], horn: [50, 85], toot: [43, 68], bell: [74, 89] };
export const KIT = {}; for (const n in DRUMS) KIT[n] = (r) => DRUMS[n](r); for (const n in CHOPS) KIT[n] = (r) => CHOPS[n](r); for (const n in TUNED) for (let m = RANGE[n][0]; m <= RANGE[n][1]; m += 5) KIT[`${n}${m}`] = (r) => TUNED[n](r, m);
export const KIT_NAMES = Object.keys(KIT);
/** which recording to use for this note of this instrument, and how fast to play it */
export function pick(name, midi) {
  if (RANGE[name]) { const [a, b] = RANGE[name], m = Math.max(a, Math.min(b, a + Math.round((midi - a) / 5) * 5)); return [name + m, 2 ** ((midi - m) / 12)]; }
  return [name, midi ? 2 ** ((midi - 62) / 12) : 1];
}
