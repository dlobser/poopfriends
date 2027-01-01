// Plays the songs of tunes-score.mjs: every instrument is made here out of sums of sines, plucked strings and noise. Plain node, no libraries, no recordings.
//   render(song) -> { chs: [L, R], lead: Float32Array (the lead alone, dry), rate, map }      The same samples every time (its own seeded noise)
import { layout, midi } from './tunes-score.mjs';
export const SR = 44100;
const TAU = 2 * Math.PI, hz = (m) => 440 * 2 ** ((m - 69) / 12), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
const buf = (d) => new Float32Array(Math.max(1, Math.round(d * SR)));
/** a filter that may move: f in Hz or a function of seconds */
function filt(x, type, f, q = .7) { let a = 0, b = 0; const o = new Float32Array(x.length), mov = typeof f === 'function'; let g = 0, k = 1 / q, d = 0; for (let i = 0; i < x.length; i++) { if (!i || (mov && i % 16 === 0)) { g = Math.tan(Math.PI * Math.min(SR * .45, mov ? f(i / SR) : f) / SR); d = 1 / (1 + g * (g + k)); } const v1 = d * (a + g * (x[i] - b)), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; o[i] = type === 'low' ? v2 : type === 'band' ? v1 * k : x[i] - k * v1 - v2; } return o; }
/** partials held together by one phase: amps[h - 1], pitch in Hz as a function of seconds */
function tone(d, f, amps) { const x = buf(d); let p = 0; const top = Math.min(amps.length, Math.floor(15000 / f(.1))); for (let i = 0; i < x.length; i++) { p += f(i / SR) / SR; if (p > 1) p -= 1; let s = 0; for (let h = 1; h <= top; h++) if (amps[h - 1]) s += Math.sin(TAU * h * p) * amps[h - 1]; x[i] = s; } return x; }
function env(x, a, hold, r, dec = 1e9, sus = 1) { for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] *= sm(t, 0, a) * (sus + (1 - sus) * Math.exp(-Math.max(0, t - a) / dec)) * (1 - sm(t, hold, hold + r)); } return x; }
const mixin = (a, b, g = 1, at = 0) => { const k = Math.round(at * SR); for (let i = 0; i < b.length && i + k < a.length; i++) a[i + k] += b[i] * g; return a; };
const noise = (d) => { const x = buf(d); for (let i = 0; i < x.length; i++) x[i] = rnd(); return x; };
const saw = (n, t = 1) => Array.from({ length: n }, (_, i) => (1 / (i + 1)) * (1 - i / (n + 1)) ** t);
const sing = (f, vib, late, rate = 5.4, scoop = 18) => (t) => f * 2 ** ((-scoop * Math.exp(-t / .018) + vib * sm(t, late, late + .3) * Math.sin(TAU * rate * t)) / 1200);

// ---------------------------------------------------------------- pitched voices: (midi, seconds) -> samples, about as loud as each other
const V = {
  // the three leads: each says its note at once (a word's time is the note's time), holds it plainly, lets go before the next
  whistle(m, d) { const r = .035, x = tone(d + r, sing(hz(m), 14, .22), [1, .42, .5, .16, .2, .07, .06]), n = filt(noise(.05), 'band', hz(m) * 2, 2); env(n, .003, .02, .03); mixin(x, n, .5); return env(x, .011, d, r, .25, .82); },
  reed(m, d) { const r = .06, f = hz(m), x = tone(d + r, sing(f, 20, .35, 5), [1, .72, .55, .42, .26, .2, .13, .1, .07, .05]), y = tone(d + r, sing(f * 1.0022, 17, .4, 4.7), [1, .5, .4, .3, .2, .1]); mixin(x, y, .16); const z = filt(x, 'low', (t) => 1500 + 2600 * sm(t, 0, .12), .8); return env(z, .02, d, r, .5, .88); },
  horn(m, d) { const r = .03, f = hz(m), x = tone(d + r, sing(f, 13, .2, 5.8, 30), saw(18, .6)), y = tone(d + r, sing(f * 1.004, 13, .22, 5.6, 30), saw(18, .6)); mixin(x, y, .2); return env(filt(x, 'low', (t) => 1500 + 3600 * Math.exp(-t / .22) * sm(t, 0, .012) + 1400, .9), .009, d, r, .18, .75); },
  // everybody else
  marimba(m) { const f = hz(m), x = buf(.7); for (const [h, g, t] of [[1, 1, .2], [3.95, .3, .06], [9.2, .08, .02]]) for (let i = 0; i < x.length; i++) x[i] += Math.sin(TAU * f * h * i / SR) * g * Math.exp(-i / SR / t); mixin(x, env(filt(noise(.02), 'band', 2500, 1), .001, .004, .014), .3); return env(x, .0015, .55, .15); },
  glock(m) { const f = hz(m), x = buf(1.2); for (const [h, g, t] of [[1, 1, .4], [2.76, .3, .14], [5.4, .15, .05]]) if (f * h < 16000) for (let i = 0; i < x.length; i++) x[i] += Math.sin(TAU * f * h * i / SR) * g * Math.exp(-i / SR / t); return env(x, .0015, 1, .2); },
  tuba(m, d) { const f = hz(m), x = tone(d + .06, sing(f, 0, 1, 5, 60), [1, .7, .5, .32, .2, .12, .07, .04]); return env(filt(x, 'low', (t) => 260 + 700 * Math.exp(-t / .1)), .014, d, .06, .2, .7); },
  bass(m, d) { const f = hz(m), x = tone(d + .04, () => f, saw(24, .5)); mixin(x, tone(d + .04, () => f, [1]), .6); return env(filt(x, 'low', (t) => 380 + 1500 * Math.exp(-t / .07), 1), .005, d, .04, .3, .7); },
  soft(m, d) { const f = hz(m), x = tone(d + .1, () => f, [1, .45, .2, .1, .05]); return env(x, .012, d, .1, .8, .6); },
  piano(m, d) { const f = hz(m), D = d + .25, x = buf(D), n = Math.min(12, Math.floor(9000 / f)); for (let h = 1; h <= n; h++) { const g = (h === 1 ? 1 : .75 / h) * (h % 7 ? 1 : .3), fh = f * h * Math.sqrt(1 + .0004 * h * h), t = 1.9 / (1 + .35 * h) * (60 / m), ph = h * 1.7; for (let i = 0; i < x.length; i++) x[i] += Math.sin(TAU * fh * i / SR + ph) * g * Math.exp(-i / SR / t); } mixin(x, env(filt(noise(.03), 'band', 1800, .8), .001, .006, .02), .12); return env(x, .003, d, .22); },
  string(m, d) { const r = .35, x = buf(d + r); for (const c of [-9, 1, 8]) mixin(x, tone(d + r, (t) => hz(m) * 2 ** ((c + 5 * Math.sin(TAU * (4.6 + c * .03) * t + c)) / 1200), saw(16, 1)), .4); return env(filt(x, 'low', 2200), .16, d, r); },
  organ(m, d) { return env(tone(d + .05, (t) => hz(m) * (1 + .0025 * Math.sin(TAU * 6 * t)), [1, .8, .5, .35, 0, .22, 0, .16]), .012, d, .05); },
  pluck(m, d) { const N = SR / hz(m), n = Math.ceil(N) + 2, L = new Float32Array(n), x = buf(d + .06), ex = []; let e = 0; for (let i = 0; i < N; i++) { e += (rnd() - e) * .5; ex.push(e * Math.sin(Math.PI * i / N) * 2); } const P = Math.round(N * .22), D = N - .3, fb = 10 ** (-3 / (.9 * hz(m))); let w = 0, last = 0; for (let i = 0; i < x.length; i++) { const r = (w - D + 2 * n) % n, k = Math.floor(r), y = L[k % n] * (1 - r + k) + L[(k + 1) % n] * (r - k), lp = y * .7 + last * .3; last = y; L[w] = lp * fb + (i < ex.length ? ex[i] : 0) - (i >= P && i - P < ex.length ? ex[i - P] : 0); x[i] = L[w]; w = (w + 1) % n; } let p = 1e-6; for (const v of x) p = Math.max(p, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] / p * 1.6); return env(x, .002, d, .06); },
  chug(m, d) { const x = tone(d + .03, () => hz(m), saw(20, .3)); mixin(x, tone(d + .03, () => hz(m + 7) * 1.001, saw(16, .3)), .8); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 2.2); return env(filt(filt(x, 'low', 2600, .8), 'high', 150), .003, d, .03, .12, .45); },
  brass(m, d) { const f = hz(m), x = tone(d + .05, sing(f, 8, .2, 5.5, 45), saw(16, .8)); mixin(x, tone(d + .05, sing(f * 1.005, 8, .2, 5.3, 45), saw(16, .8)), .8); return env(filt(x, 'low', (t) => 700 + 3000 * sm(t, 0, .03) * (.45 + .55 * Math.exp(-t / .15))), .012, d, .05, .2, .7); },
};
// ---------------------------------------------------------------- drums and the friends' own noises
const D = {
  kick() { const x = buf(.32); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += (48 + 110 * Math.exp(-t / .022)) / SR; x[i] = Math.sin(TAU * p) * Math.exp(-t / .11); } mixin(x, env(filt(noise(.012), 'low', 3500), .0008, .003, .008), .35); return env(x, .0015, .26, .06); },
  snare() { const x = filt(noise(.24), 'high', 1300); mixin(x, filt(noise(.24), 'band', 2600, .8), .6); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = x[i] * Math.exp(-t / .055) * .55 + (Math.sin(TAU * 188 * t) + .5 * Math.sin(TAU * 330 * t)) * Math.exp(-t / .045) * .6; } return env(x, .0012, .18, .06); },
  brush() { const x = filt(noise(.16), 'band', 3800, .7); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / SR / .04); return env(x, .006, .11, .05); },
  clap() { const x = buf(.22), n = filt(noise(.22), 'band', 1500, .9); for (let i = 0; i < x.length; i++) { const t = i / SR; let g = 0; for (const s of [0, .011, .022]) if (t >= s) g = Math.max(g, Math.exp(-(t - s) / (s > .02 ? .06 : .005)) * sm(t, s, s + .001)); x[i] = n[i] * g * 1.7; } return env(x, .001, .15, .06); },
  hat() { const x = filt(noise(.07), 'high', 7500); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / SR / .016); return env(x, .0012, .045, .02); },
  open() { const x = filt(noise(.3), 'high', 7000); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / SR / .1); return env(x, .0015, .2, .09); },
  tamb() { const x = filt(noise(.14), 'band', 8500, 1.6); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / SR / .035) * 1.4; return env(x, .004, .09, .04); },
  crash() { const x = filt(noise(1.9), 'high', 4200); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / SR / .5); return env(x, .002, 1.3, .6); },
  swell(d = 1.4) { const x = filt(noise(d), 'high', 5000); for (let i = 0; i < x.length; i++) x[i] *= (i / x.length) ** 2.5; return env(x, .01, d - .06, .06); },
  stick() { const x = buf(.07); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = (Math.sin(TAU * 2100 * t) + .6 * Math.sin(TAU * 3150 * t)) * Math.exp(-t / .011); } return env(x, .001, .05, .02); },
  tom(m = 45) { const x = buf(.34), f = hz(m); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += f * (1 + .5 * Math.exp(-t / .03)) / SR; x[i] = Math.sin(TAU * p) * Math.exp(-t / .12); } return env(x, .002, .28, .06); },
  /** a lump falling in the bowl: the knock, then the bubble closing over it */
  plop(big = 0) { const d = big ? .5 : .28, x = buf(d); let p = 0, q = 0; for (let i = 0; i < x.length; i++) { const t = i / SR, s = Math.max(0, t - .045); p += (big ? 95 : 150) * Math.exp(-t / .1) / SR + 40 / SR; q += (300 + (big ? 500 : 800) * sm(s, 0, big ? .16 : .09)) / SR; x[i] = Math.sin(TAU * p) * Math.exp(-t / .05) + Math.sin(TAU * q) * sm(s, 0, .008) * Math.exp(-s / (big ? .07 : .04)) * .8; } return env(x, .002, d - .06, .06); },
  /** a fart in tune: a low reed that flaps */
  fart(m = 36, d = .3) { const x = buf(d + .03); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += hz(m) * (1.15 - .3 * t / d + .05 * Math.sin(TAU * 23 * t) + .03 * Math.sin(TAU * 61 * t)) / SR; if (p > 1) p -= 1; x[i] = (Math.exp(-p * 5) - .2) * (.75 + .25 * Math.sin(TAU * 31 * t)); } return env(filt(filt(x, 'low', 1300, 1.2), 'high', 70), .008, d, .03, .2, .7); },
};
const LEADS = { bouncy: 'whistle', ballad: 'reed', fast: 'horn' };

// ---------------------------------------------------------------- the desk: dry left and right, and one send to the room
function desk(seconds) {
  const n = Math.round(seconds * SR), L = new Float32Array(n), R = new Float32Array(n), S = new Float32Array(n), cache = new Map();
  const put = (x, t, g = 1, pan = 0, send = .15) => { const k = Math.round(t * SR), a = Math.cos((pan + 1) * Math.PI / 4) * g * 1.414, b = Math.sin((pan + 1) * Math.PI / 4) * g * 1.414; for (let i = 0; i < x.length && i + k < n; i++) { if (i + k < 0) continue; const v = x[i]; L[i + k] += v * a; R[i + k] += v * b; S[i + k] += v * g * send; } };
  const play = (v, m, t, d, g, pan, send) => { const key = v + m + '/' + d.toFixed(4); if (!cache.has(key)) cache.set(key, V[v](m, d)); put(cache.get(key), t, g, pan, send); };
  return { L, R, S, put, play, n };
}
/** a room: eight delays that feed each other */
function room(S, { size = 1, t60 = 1.2, damp = .35 }) {
  const lens = [1187, 1423, 1699, 1931, 2243, 2477, 2711, 3019].map((l) => Math.round(l * size)), n = S.length, L = new Float32Array(n), R = new Float32Array(n), B = lens.map((l) => new Float32Array(l)), lp = new Float32Array(8), at = new Int32Array(8), g = lens.map((l) => 10 ** (-3 * l / SR / t60)), pre = Math.round(.014 * SR), out = new Float32Array(8);
  for (let i = 0; i < n; i++) { const x = i >= pre ? S[i - pre] : 0; let sum = 0; for (let k = 0; k < 8; k++) { out[k] = B[k][at[k]]; sum += out[k]; } sum *= .25; for (let k = 0; k < 8; k++) { lp[k] += (out[k] - sum - lp[k]) * (1 - damp); B[k][at[k]] = x * (k & 1 ? -.5 : .5) + lp[k] * g[k]; if (++at[k] >= lens[k]) at[k] = 0; } L[i] = (out[0] - out[2] + out[4] - out[6]) * .6; R[i] = (out[1] - out[3] + out[5] - out[7]) * .6; } return [L, R];
}
// ---------------------------------------------------------------- chords
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function chord(name, key) { const m = /^([A-G])(b|#)?(m)?(7)?$/.exec(name), r = (SEMI[m[1]] + (m[2] === 'b' ? -1 : m[2] ? 1 : 0) + key + 24) % 12; return { r, pcs: [0, m[3] ? 3 : 4, 7].map((x) => (r + x) % 12) }; }
const above = (pc, low) => low + ((pc - low) % 12 + 12) % 12, voiced = (c, low) => c.pcs.map((p) => above(p, low)).sort((a, b) => a - b);

export function render(song) {
  seed = 4711; const M = layout(song), { e } = M, d = desk(M.seconds), big = song.band === 'ballad'; const lead = desk(M.seconds), who = LEADS[song.band];
  const at = (b, s) => b.t + s * e, on = (b, s) => chord(b.chords[b.chords.length > 1 && s >= 4 ? 1 : 0], b.key), hit = (x, t, g, pan = 0, send = .1) => d.put(x, t, g, pan, send);
  const S = Object.fromEntries(['kick', 'snare', 'brush', 'clap', 'hat', 'open', 'tamb', 'crash', 'stick'].map((k) => [k, D[k]()])), drum = (b, pat) => { for (const [k, [slots, g, pan = 0, send = .08]] of Object.entries(pat)) for (const s of slots) hit(S[k], at(b, s), g * (s % 4 ? .86 : 1), pan, send); };

  // the lead: exactly the sung tune, in the middle, over everything
  const LG = { bouncy: .36, ballad: .3, fast: .27 }[song.band];
  for (const n of M.lead) lead.play(who, n.m, n.t, Math.max(.07, n.d - Math.min(.035, n.d * .15)), LG, 0, big ? .3 : .16);

  if (song.band === 'bouncy') {
    for (const n of M.play) { d.play('marimba', n.m + 12, n.t, 1, .34, -.15, .2); if (n.part.name === 'break') d.play('glock', n.m + 12, n.t, 1, .1, .3, .3); else d.play('marimba', n.m, n.t, 1, .26, .15, .2); }
    for (const b of M.bars) {
      const P = b.part.name, full = P === 'chorus', last = b.i === b.of - 1, stop = P === 'tag' && b.i >= 2; if (stop) continue;
      for (const [s, fifth] of [[0, 0], [4, 1]]) { const c = on(b, s), root = above(c.r, 33), m = fifth && b.chords.length === 1 ? above(c.pcs[2], 31) : root; d.play('tuba', m, at(b, s), e * 1.6, .34, 0, .06); if (full && s === 4 && b.i % 2) d.play('tuba', root, at(b, 6), e * .9, .26, 0, .06); }
      for (const s of full ? [2, 3, 6, 7] : [2, 6]) voiced(on(b, s), 55).forEach((m, k) => d.play('pluck', m, at(b, s) + k * .009, e * (s % 2 ? .6 : 1.1), .13 * (s % 2 ? .6 : 1), -.35 + k * .08, .12));
      if (full) { for (const s of [2, 6]) voiced(on(b, s), 60).forEach((m) => d.play('organ', m, at(b, s), e * .9, .035, .4, .15)); if (b.i % 2) voiced(on(b, 6), 79).slice(0, 2).forEach((m, k) => d.play('glock', m, at(b, 6 + k), 1, .07, .35, .35)); }
      if (b.part.again && P === 'verse') voiced(on(b, 0), 60).forEach((m, k) => d.play('marimba', m, at(b, [1, 3, 5][k]), 1, .1, .35, .2));        // the second verse has somebody rattling along
      if (P === 'intro' && b.i < 2) drum(b, { kick: [[0, 4], .3], stick: [[2, 6], .1] });
      else if (P === 'intro') drum(b, { kick: [[0, 4], .4], brush: [[2, 6], .22], hat: [[1, 3, 5, 7], .07, .3], ...(last ? { stick: [[4, 6], .16] } : {}) });
      else if (P === 'verse') drum(b, { kick: [[0, 4], .42], brush: [[2, 6], .26], hat: [[1, 3, 5, 7], .08, .3], ...(b.part.again ? { tamb: [[2, 6], .1, -.3] } : {}) });
      else drum(b, { kick: [[0, 4], .52], snare: [[2, 6], .24], clap: [full ? [2, 6] : [], .17], hat: [[0, 1, 2, 3, 4, 5, 6, 7], .08, .3], tamb: [full ? [1, 3, 5, 7] : [], .06, -.3] });
      if (last && P !== 'tag') [[6, 48], [6.5, 45], [7, 43], [7.5, 40]].forEach(([s, m]) => hit(D.tom(m), at(b, s), .24, (m - 44) * .08)); if (b.i === 0 && P !== 'verse' && P !== 'intro') hit(S.crash, at(b, 0), .15, .1, .2);
      if (full && b.i % 2 === 0 && b.i < 4 || P === 'tag') hit(D.plop(), at(b, 4), .2, .15, .2);
    }
    const end = M.bars.at(-1), roll = M.bars.at(-2); for (let i = 0; i < 16; i++) hit(S.snare, at(roll, i / 2), .02 + .1 * (i / 16) ** 1.5, i % 2 ? .1 : -.1);          // one ... two ... and the drum holds its breath with everybody
    hit(S.kick, at(end, 0), .6); hit(S.crash, at(end, 0), .22, 0, .3); hit(S.snare, at(end, 0), .26); hit(D.plop(1), at(end, 0), .4, 0, .3); d.play('tuba', above(on(end, 0).r, 24), at(end, 0), e * 3.4, .4, 0, .1); for (const lo of [48, 60]) voiced(on(end, 0), lo).forEach((m, k) => { d.play('pluck', m, at(end, 0) + k * .012, e * 4, .15, -.3 + k * .2, .3); d.play('organ', m, at(end, 0), e * 3.4, .04, .3, .3); });
    [84, 88, 91].forEach((m, k) => d.play('glock', above((on(end, 0).r + [0, 4, 7][k]) % 12, 79), at(end, 0) + .02 * k, 1, .08, .3, .4)); hit(D.plop(), at(end, 6), .16, -.3, .4);
  }

  if (big) {
    for (const n of M.play) d.play('piano', n.m, n.t, n.d + .3, .2, -.1, .4), d.play('piano', n.m + 12, n.t, n.d + .3, .1, .1, .4);
    for (const b of M.bars) {
      const P = b.part.name, C = P === 'chorus', II = C && b.part.again, last = b.i === b.of - 1, final = b.n === M.bars.length - 1, hush = II && b.i === 7;
      if (final) { for (const lo of [48, 60]) voiced(on(b, 0), lo).forEach((m, k) => { d.play('piano', m, at(b, 0) + k * .014, e * 9.5, .16, -.2 + .1 * k, .4); d.play('string', m, at(b, 0), e * 7.6, .085, .3 - .3 * k, .5); }); d.play('soft', above(on(b, 0).r, 28), at(b, 0), e * 8, .5, 0, .1); hit(S.kick, at(b, 0), .6); hit(S.crash, at(b, 0), .22, 0, .4); hit(D.tom(40), at(b, 0), .3); hit(D.plop(1), at(b, 0) + e * 9.2, .3, .1, .5); continue; }       // the last thing anybody hears
      const half = b.chords.length > 1 ? [[0, 4], [4, 4]] : [[0, 8]];
      for (const [s, len] of half) { const c = on(b, s), low = above(c.r, 28); d.play('soft', low, at(b, s), e * (len - .3), .4, 0, .06); if (C && !hush && len === 8) d.play('soft', low, at(b, 5), e * .8, .3, 0, .06), d.play('soft', above(c.pcs[2], low), at(b, 6), e * 1.7, .3, 0, .06);
        if (P !== 'intro') voiced(c, 55).forEach((m, k) => d.play('string', m, at(b, s), e * len, C ? .075 : b.part.again || b.i > 3 ? .04 : .018, -.5 + k * .5, .4)); if (II && !hush) voiced(c, 67).forEach((m, k) => d.play('string', m, at(b, s), e * len, .035, .5 - k * .5, .5)); }
      for (let s = 0; s < 8; s++) { if (hush && s) break; const v = voiced(on(b, s), 53), o = [v[0], v[1], v[2], v[1]][s % 4]; if (C || hush) { if (s % 2 === 0) v.forEach((m, k) => d.play('piano', m, at(b, s) + k * .004, e * 1.9, s % 4 ? .1 : .13, -.25 + .1 * k, .25)); else d.play('piano', o + 12, at(b, s), e * 1.2, .055, .2, .3); } else d.play('piano', s % 8 === 0 ? above(on(b, s).r, 41) : o, at(b, s), e * 1.8, .14, -.25 + .06 * s, .3); }
      if (C && !hush) drum(b, { kick: [II ? [0, 3, 4] : [0, 4], .5], snare: [[2, 6], .3, 0, .4], hat: [[0, 1, 2, 3, 4, 5, 6, 7], .06, .3], tamb: [II ? [2, 6] : [], .12, -.3, .2] }); else if (P === 'verse' && (b.i > 3 || b.part.again)) drum(b, { kick: [[0, 4], .3], stick: [[2, 6], .07, .2, .3], hat: [[1, 3, 5, 7], .035, .3] });
      if (C && b.i === 0) hit(S.crash, at(b, 0), .2, -.1, .3); if (II && b.i === 4) hit(S.crash, at(b, 0), .15, .2, .3);
      if (last && P === 'verse') { [[4, 48], [5, 45], [6, 43], [6.5, 43], [7, 40], [7.5, 40]].forEach(([s, m]) => hit(D.tom(m), at(b, s), .26, (m - 44) * .1, .3)); hit(D.swell(e * 5), at(b, 3), .1, 0, .2); }
      if (hush) hit(D.fart(34, .22), at(b, 7), .16, .25, .3);          // too late
      if (P === 'intro' && last) [2, 4, 6].forEach((s) => hit(S.stick, at(b, s), .05, .2, .3)); if (C && [0, 4].includes(b.i) && !hush) voiced(on(b, 0), 79).forEach((m, k) => d.play('glock', m, at(b, 5 + k), 1, .05, .4, .5));
    }
  }

  if (song.band === 'fast') {
    for (const n of M.play) { d.play('brass', n.m, n.t, n.d - .03, .17, -.2, .2); d.play('organ', n.m + 12, n.t, n.d - .03, .04, .25, .2); }
    for (const b of M.bars) {
      const P = b.part.name, C = P === 'chorus', last = b.i === b.of - 1, calm = P === 'bridge' && b.i < 6, final = b.n === M.bars.length - 1;
      if (final) { for (const lo of [48, 60]) voiced(on(b, 0), lo).forEach((m, k) => { d.play('brass', m, at(b, 0), e * 5.6, .1, -.4 + .4 * k, .25); d.play('organ', m, at(b, 0), e * 5.6, .04, .3, .25); }); d.play('bass', above(on(b, 0).r, 28), at(b, 0), e * 5.6, .36, 0, .05); hit(S.crash, at(b, 0), .22, 0, .3); drum(b, { kick: [[0], .6], snare: [[0], .3] }); for (const s of [6, 6.5, 7]) hit(D.tom(50 - (s - 6) * 8), at(b, s), .28); hit(S.kick, at(b, 8), .6); hit(D.fart(30, .55), at(b, 8), .5, 0, .3); hit(S.crash, at(b, 8), .14, 0, .3); continue; }
      for (let s = 0; s < 8; s++) { const c = on(b, s), low = above(c.r, 28); if (calm) { if (s % 4 === 0) d.play('bass', low, at(b, s), e * 3.4, .26, 0, .05); } else d.play('bass', s % 2 ? low + (C ? 12 : 0) : low, at(b, s), e * .8, s % 2 ? .22 : .3, 0, .04);
        if (!calm && P !== 'intro' || b.i > 1 && P === 'intro') { if (C || s % 2 === 0 || P === 'break') d.play('chug', above(c.r, 41), at(b, s), e * (s % 4 === 2 ? .9 : .6), C ? .085 : .06, s % 2 ? .45 : -.45, .06); } }
      for (const s of calm ? [0] : [2, 6]) voiced(on(b, s), 57).forEach((m, k) => d.play(C && !calm ? 'brass' : 'organ', m, at(b, s), calm ? e * 7.6 : e * .9, calm ? .045 : C ? .05 : .035, .4 - .2 * k, .18)); if (b.chords.length > 1 && C) voiced(on(b, 4), 57).forEach((m) => d.play('organ', m, at(b, 4), e * 3.6, .025, .3, .2));
      if (C) voiced(on(b, 0), 69).forEach((m, k) => d.play('organ', m, at(b, 0), e * (b.chords.length > 1 ? 3.7 : 7.7), .016, -.3 + .3 * k, .3));
      if (P === 'intro' && last) drum(b, { stick: [[0, 2, 4, 6], .17], kick: [[0], .5] }); else if (calm) drum(b, { kick: [[0], .4], stick: [[4], .12, .2, .3], hat: [[2, 6], .06, .3] });
      else if (C || P === 'tag') drum(b, { kick: [[0, 4], .56], snare: [[2, 6], .3], clap: [b.part.last || P === 'tag' ? [2, 6] : [], .16], open: [[1, 3, 5, 7], .075, .3], tamb: [[0, 2, 4, 6], .06, -.3] }); else drum(b, { kick: [[0, 3, 4], .48], snare: [[2, 6], .22], hat: [[0, 1, 2, 3, 4, 5, 6, 7], .085, .3] });
      if (b.i === 0 && P !== 'verse' && P !== 'bridge') hit(S.crash, at(b, 0), .17, .1, .2); if (P === 'bridge' && b.i >= 6) for (let s = 0; s < 8; s++) hit(S.snare, at(b, s), .06 + .02 * s + (b.i - 6) * .06); else if (last && P !== 'intro') [[6, 48], [6.5, 48], [7, 45], [7.5, 41]].forEach(([s, m]) => hit(D.tom(m), at(b, s), .27, (m - 44) * .08));
      if (C && [0, 4].includes(b.i)) hit(D.fart(above(on(b, 0).r, 34), e * .75), at(b, 7), .2, -.3, .12); if (C && [1, 5].includes(b.i)) hit(D.fart(above(on(b, 0).r, 34), e * .75), at(b, 7), .22, .3, .12);      // the engine
      if (P === 'verse' && b.i % 2) voiced(on(b, 4), 74).forEach((m, k) => d.play('glock', m, at(b, 4 + k), 1, .04, .4, .3));
    }
  }
  // how hard each part is played: over the last beat of a part it moves to the next (a bridge that ends with a roll grows for its last two bars)
  const G = new Float32Array(d.n).fill(1); for (const b of M.bars) { const here = b.part.loud || 1, nx = M.bars[b.n + 1], next = nx ? nx.part.loud || 1 : here, from = b.of - b.i, grow = b.part.name === 'bridge' && from <= 2; for (let i = Math.round(b.t * SR), z = nx ? Math.round(nx.t * SR) : d.n; i < z; i++) { const x = (i / SR - b.t) / (8 * e); G[i] = grow ? here + (next - here) * ((2 - from + x) / 2) : from === 1 ? here + (next - here) * sm(x, .8, 1) : here; } }
  for (const k of [d, lead]) for (const c of [k.L, k.R, k.S]) for (let i = 0; i < d.n; i++) c[i] *= G[i];
  for (let i = 0; i < d.n; i++) { d.S[i] += lead.S[i]; } const [rl, rr] = room(d.S, big ? { size: 1.5, t60: 2.1, damp: .3 } : { size: .9, t60: .9, damp: .4 }), back = [new Float32Array(d.n), new Float32Array(d.n)];
  const chs = [d.L, d.R].map((x, k) => { const w = k ? rr : rl, y = new Float32Array(d.n), l = k ? lead.R : lead.L; for (let i = 0; i < d.n; i++) { back[k][i] = x[i] + w[i]; y[i] = back[k][i] + l[i]; } const z = filt(y, 'high', 32), f = Math.round(.5 * SR); for (let i = 0; i < f; i++) z[z.length - 1 - i] *= sm(i, 0, f); return z; });
  return { chs, lead: lead.L, back: back[0], rate: SR, map: M };
}
