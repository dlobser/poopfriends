// What a card plays when it is opened (SOUNDS in core/catalog.js). Every one is worked out sample by sample from nothing (dsp.js), so the
// same numbers are played live, laid under a video and measured in a test. pcm(id) -> [left, right] at SR, or null for silence.
// Every sound ends in finish(), which sets its loudness and rounds off anything over PEAK: nothing can come out louder than that.
import { SOUND } from '../core/catalog.js';
import { SR, Svf, TAU, bubble, buf, burst, clamp, drop, each, finish, glide, lerp, mix, noise, puff, rand, ring, rngFrom, room, smooth, sweep, vox, wander } from './dsp.js';
import { cavity, renderFart, slaps } from './fart.js';

const PEAK = 0.7, LOUD = 0.17, LEVEL = 0.9;
const hump = (k, a = 0.12, b = 0.3) => smooth(k / a) * (1 - smooth((k - 1 + b) / b));

/* ---------- parts ---------- */
/** a fart that holds a note. f: a number or f(k 0..1) in Hz */
function toot(r, f, dur, { a = 1, wet = 0, rough = 0.008, body = 560 } = {}) {
  const src = buf(dur + 0.12), at = typeof f === 'number' ? () => f : f, w = wander(r, 7, dur + 0.2);
  slaps(src, r, 0.004, dur, { freq: (t) => at(clamp(t / dur, 0, 1)) * (1 + 0.01 * w(t)) * (1 - 0.12 * Math.exp(-t / 0.018)), amp: (t) => hump(t / dur, Math.min(0.3, 0.02 / dur), 0.28), jitter: rough, sub: 0.1, breath: 0.26, choke: wet * 0.5, wet, width: 0.0017 });
  const o = cavity(src, { f1: body, q1: 2.6, f2: body * 2.3, f3: 2700, g2: 0.8, g3: 0.45 }, wander(r, 4, dur + 0.2), -1, 0);
  let m = 1e-6; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] *= a / m; return o;
}
/** brass, seen through a plunger where wah > 0 */
function horn(r, f, dur, { a = 1, wah = 0 } = {}) {
  const o = buf(dur), q = new Svf(900, 1.2); let p = 0;
  for (let i = 0; i < o.length; i++) { const t = i / SR, k = t / dur; p += f(k, t) / SR; let y = 0; for (let h = 1; h < 10; h++) y += Math.sin(TAU * h * p) / h; if ((i & 15) === 0) q.set(wah ? 330 + 1500 * Math.pow(Math.sin(Math.PI * clamp(k * 1.05, 0, 1)), 1.4) : 500 + 1900 * smooth(t / 0.05) * (0.5 + 0.5 * Math.exp(-t / 0.25)), wah ? 1.8 : 1); q.run(y); o[i] = q.lp * a * 0.6 * hump(k, 0.03 / dur, Math.min(0.5, 0.09 / dur)); }
  return o;
}
function squelch(r, dur, f0, f1, q = 4) { const x = noise(dur, r), w = wander(r, 45, dur), y = x.slice(); const f = (t) => glide(f0, f1, t / dur); sweep(x, 'bp', f, q); sweep(y, 'bp', (t) => f(t) * 2.4, q); return each(x, (i, t) => (x[i] + y[i] * 0.35) * hump(t / dur, 0.2, 0.5) * (0.55 + 0.45 * w(t))); }
const plop = (o, t, f, a = 1) => { drop(o, t, f * 1.7, f * 0.8, 0.05, 0.035, a * 0.7); bubble(o, t + 0.035, f, a, 1.5, 2.6); bubble(o, t + 0.11, f * 2.1, a * 0.25, 1, 1.8); };
const wing = (r, size, wet) => renderFart(r, { size, wet })[0];
/** notes: [Hz, beats, ...]; plays them in toots and says when it ended */
function tune(o, r, notes, t, beat, opt = {}) { for (const [f, b, more] of notes) { if (f) mix(o, toot(r, f, Math.max(0.1, b * beat * 0.88), { ...opt, ...more }), 1, t); t += b * beat; } return t; }
const N = (n) => 261.626 * Math.pow(2, n / 12);        // semitones from middle C
const AH = [730, 1090, 2500], OO = [330, 800, 2300], OH = [480, 880, 2400], EE = [310, 2100, 2900], say = (a, b, k) => a.map((v, i) => glide(v, b[i], k));

/* ---------- the twelve ---------- */
const MAKE = {
  fanfare(r) {
    const o = buf(3.5); let t = tune(o, r, [[N(-5), .5], [N(-5), .5], [N(-5), .5], [N(0), 1.6], [N(-5), .7], [N(0), .8], [N(4), .8]], 0.02, 0.21);
    for (const [n, a] of [[7, .8], [4, .6], [0, .65], [-12, .8]]) mix(o, toot(r, (k) => N(n) * (1 + 0.012 * Math.sin(TAU * 6 * k) * smooth(k * 2) - 0.08 * smooth((k - 0.86) / 0.14)), 1.1, { a }), 0.8, t);
    mix(o, toot(r, (k) => N(9) * lerp(1, 1.4, k), 0.11), 0.4, t + 1.32); return room(o, 0.2);
  },
  birthday(r) {
    const o = buf(5.35), T = -5, b = 0.42, line = (n) => n.map(([s, d]) => [N(s + T), d]); let t = 0.02;
    const a = t; t = tune(o, r, line([[-5, .75], [-5, .25], [-3, 1], [-5, 1], [0, 1], [-1, 1.9]]), t, b); t += b * 0.1; const c = t; t = tune(o, r, line([[5, .75], [5, .25], [4, 1], [0, 1], [2, 1], [0, 1.9]]), t, b);
    for (const [s, n] of [[a, [0, 0, 0, -5, -5]], [c, [5, 0, 0, -5, 0]]]) n.forEach((q, i) => { if (i % 3 !== 2) mix(o, toot(r, N(q + T - 12), 0.24, { body: 380 }), 0.5, s + b * (1 + i)); });
    return room(o, 0.18);
  },
  plop(r) {
    const o = buf(5.1); plop(o, 0.05, 420, 0.8); plop(o, 0.62, 350, 0.9); plop(o, 1.3, 230, 1.25); for (let i = 0; i < 6; i++) bubble(o, 1.42 + r() * 0.3, rand(r, 500, 1300), 0.12, 0.8, 1.3);
    const t0 = 2.0, D = 2.3, w = wander(r, 9, D), x = noise(D, r), y = x.slice(), z = x.slice(), mid = (t) => (t < 0.7 ? glide(380, 1050, t / 0.7) : glide(1050, 230, (t - 0.7) / 1.5)), turn = (t) => TAU * (0.9 * t + 0.95 * t * t);
    sweep(x, 'bp', mid, 0.8); sweep(y, 'bp', (t) => mid(t) * 1.45 * (1 + 0.24 * Math.sin(turn(t))), 5); sweep(z, 'lp', 210, 1);
    each(x, (i, t) => (x[i] * 0.7 + y[i] * 1.2 * (0.7 + 0.4 * Math.sin(turn(t))) + z[i] * 0.9) * smooth(t / 0.3) * (1 - smooth((t - 1.35) / 0.9)) * (0.85 + 0.2 * w(t))); mix(o, x, 0.9, t0);
    [[3.5, 300], [3.68, 262], [3.9, 220], [4.18, 175], [4.55, 131]].forEach(([t, f], i) => plop(o, t, f, 0.55 + 0.07 * i)); return room(o, 0.16);
  },
  choir(r) {
    const o = buf(4.6), D = 2.9; for (const n of [-12, -5, 0, 4, 7, 12]) for (const d of [-0.05, 0.04]) { const v = rand(r, 4.8, 5.8), p = r() * 6; mix(o, vox(r, D, (t) => N(n + d - 5) * (1 + 0.006 * Math.sin(TAU * v * t + p) * smooth(t)), (t) => say(OO, AH, smooth((t - 0.25) / 0.8)), (t) => smooth(t / 0.8) * (1 - smooth((t - 2.1) / 0.8)), 0.05), 0.3, 0.02); }
    for (const [t, n] of [[0.5, 19], [0.75, 23], [1, 26]]) ring(o, t, N(n), [[1, .5, 1], [2, .25, .2]], 0.07);
    mix(o, toot(r, (k) => N(-9) * (1 - 0.1 * k + 0.7 * smooth((k - 0.7) / 0.3)), 0.62), 0.95, 3.45); return room(o, 0.42, 0.7);
  },
  party(r) {
    const o = buf(3.6), blow = (t, f, d) => { const x = buf(d), A = new Svf(f * 2, 3), B = new Svf(1500, 2); let p = 0; const w = wander(r, 18, d); for (let i = 0; i < x.length; i++) { const s = i / SR, k = s / d; p += f * (0.8 + 0.25 * smooth(s / 0.09) - 0.3 * smooth((k - 0.82) / 0.18)) * (1 + 0.03 * w(s)) / SR; p -= Math.floor(p); const y = (p < 0.3 ? Math.sin(Math.PI * p / 0.3) : -0.43) * (0.75 + 0.25 * Math.sin(TAU * 27 * s)); A.run(y); B.run(y); x[i] = (A.bp + 0.4 * B.bp + 0.15 * y) * hump(k, 0.1, 0.22); } mix(o, x, 0.5, t); for (let i = 0; i < 9; i++) burst(o, t + 0.02 + i * 0.012, 0.09, 0.001, 0.003, r); };
    blow(0.03, 300, 0.75); mix(o, toot(r, (k) => 260 * lerp(1, 1.5, k), 0.16), 0.55, 0.9); mix(o, toot(r, (k) => 300 * lerp(1, 1.6, k), 0.13), 0.5, 1.12); blow(1.36, 370, 0.5); mix(o, toot(r, (k) => 340 * (1 + 0.5 * k), 0.1), 0.45, 1.98); mix(o, toot(r, (k) => 390 * (1 + 0.5 * k), 0.1), 0.45, 2.13); blow(2.32, 330, 1.05); mix(o, toot(r, (k) => 125 * (1 - 0.2 * k), 0.8, { wet: 0.2, rough: 0.03 }), 0.7, 2.5); return room(o, 0.18);
  },
  cheer(r) {
    const D = 4, o = buf(D), env = (t) => smooth(t / 0.35) * (1 - smooth((t - 2.5) / 1.4)), x = noise(D, r), y = x.slice(), w = wander(r, 5, D); sweep(x, 'bp', (t) => 720 * (1 + 0.15 * w(t)), 1.6); sweep(y, 'bp', 1250, 2); each(x, (i, t) => (x[i] + y[i] * 0.5) * env(t) * (0.8 + 0.25 * w(t))); mix(o, x, 0.34);
    for (let i = 0; i < 16; i++) { const d = rand(r, 0.5, 1.3), t = 0.05 + r() * 2.2, f = rand(r, 165, 420), up = rand(r, 1.2, 1.7), kind = i % 3, a = rand(r, 0.16, 0.34); mix(o, vox(r, d, (s) => f * (1 + (up - 1) * Math.sin(Math.PI * clamp(s / d, 0, 1))), kind ? (s) => say(OO, kind === 1 ? OH : AH, smooth(s / d * 2)) : (s) => say(EE, AH, smooth(s / d * 3)), (s) => hump(s / d, 0.15, 0.4), 0.12), a, t); }
    for (let i = 0; i < 95; i++) { const t = 0.15 + r() * 3.2, a = rand(r, 0.1, 0.34) * env(t); puff(o, r, t, a, 0.001, rand(r, 0.006, 0.013), rand(r, 850, 1500), 700, 1.3); }
    mix(o, toot(r, (k) => 150 * (1 + 0.35 * smooth((k - 0.7) / 0.3)), 0.5, { rough: 0.02 }), 0.7, 3.25); return room(o, 0.26);
  },
  sad(r) {
    const o = buf(4.7); let t = 0.03; for (const [n, d] of [[-2, .5], [-3, .5], [-4, .5]]) { mix(o, horn(r, (k) => N(n) * (1 - 0.035 * k), d * 0.92, { wah: 1 }), 0.8, t); t += d; }
    mix(o, horn(r, (k, s) => N(-5) * (1 - 0.07 * k * k + 0.028 * Math.sin(TAU * 5.2 * s) * smooth(s / 0.4)), 1.75, { wah: 1 }), 0.9, t); mix(o, toot(r, (k) => 118 * (1 - 0.35 * k), 0.7, { wet: 0.35, rough: 0.05 }), 0.75, t + 2.05); return room(o, 0.22);
  },
  kiss(r) {
    const o = buf(3.4); for (const [t, a] of [[0.05, .8], [0.42, 1]]) { mix(o, toot(r, (k) => 620 * (1 + 0.9 * k * k), 0.15, { rough: 0.02, body: 1300 }), 0.3 * a, t); mix(o, squelch(r, 0.14, 1300, 2100, 5), 0.8 * a, t); drop(o, t + 0.15, 950, 420, 0.03, 0.02, 0.9 * a); puff(o, r, t + 0.15, 0.5 * a, 0.001, 0.008, 1500, 800, 1); }
    mix(o, vox(r, 0.34, (s) => 330 * (1 - 0.15 * s), (s) => say(OO, AH, smooth(s / 0.15)), (s) => hump(s / 0.34, 0.12, 0.6), 0.2), 0.5, 0.58);
    const D = 1.45; mix(o, vox(r, D, (s) => 330 * (1 + 0.28 * Math.sin(Math.PI * clamp(s / 0.7, 0, 1))) * (1 - 0.36 * smooth(s / D)), (s) => say(AH, OO, smooth((s - 0.3) / 1)), (s) => hump(s / D, 0.2, 0.6), 0.4), 0.6, 1.15); puff(o, r, 1.3, 0.12, 0.3, 0.3, 1500, 600, 0.8);
    mix(o, toot(r, (k) => 210 * (1 + 0.5 * k), 0.17), 0.38, 2.85); return room(o, 0.22);
  },
  spooky(r) {
    const o = buf(5.4), D = 1.8, s = buf(D + 0.2), w = wander(r, 3.5, D), src = (t) => 26 + 34 * Math.sin(Math.PI * t / D) * (0.75 + 0.4 * w(t)); slaps(s, r, 0.02, D, { freq: src, amp: (t) => hump(t / D, 0.15, 0.25), jitter: 0.06, sub: 0.3, breath: 0.12, choke: 0.12, wet: 0, width: 0.0011 }); mix(o, cavity(s, { f1: 760, q1: 8, f2: 1330, f3: 2300, g2: 1, g3: 0.4 }, w, -1, 0), 0.8); drop(o, 1.95, 120, 62, 0.06, 0.09, 0.9); puff(o, r, 1.95, 0.6, 0.003, 0.04, 500, 200, 0.7, 'lp');
    let p = 0, q = 0; for (let i = 0; i < 2.7 * SR; i++) { const t = i / SR, k = t / 2.7, f = 330 * Math.pow(2, 0.55 * Math.sin(Math.PI * k * 1.4) - 0.25 * k) * (1 + 0.022 * Math.sin(TAU * 5.4 * t)); p += f / SR; q += f * 1.5 / SR; o[Math.round(2.1 * SR) + i] += (Math.sin(TAU * p) + 0.18 * Math.sin(TAU * 2 * p) + 0.12 * Math.sin(TAU * q)) * 0.32 * hump(k, 0.25, 0.4); }
    mix(o, toot(r, (k) => 92 * (1 + 0.07 * Math.sin(TAU * 7 * k) + 0.35 * smooth((k - 0.6) / 0.4)), 1.5, { rough: 0.03, body: 420 }), 0.85, 3.7); return room(o, 0.5, 0.55);
  },
  jingle(r) {
    const b = 0.25, o = buf(b * 16 + 0.5), T = -5; for (let i = 0; i < 32; i++) { const a = [0.2, 0.09, 0.14, 0.09][i % 4] * (i > 28 ? 0.6 : 1); for (let j = 0; j < 4; j++) ring(o, 0.02 + i * b / 2 + rand(r, 0, 0.012), rand(r, 2900, 4300), [[1, .045, 1], [1.52, .03, .5]], a * 0.5); puff(o, r, 0.02 + i * b / 2, a * 0.5, 0.002, 0.018, 4200, 3600, 1.2); }
    tune(o, r, [[4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, .5], [4, 3.6]].map(([n, d]) => [N(n + T), d]), 0.02, b); for (let i = 0; i < 8; i++) mix(o, toot(r, N([0, 0, 0, 0, 0, -5, 0, 0][i] + T - 12), 0.17, { body: 380 }), 0.5, 0.02 + i * b * 2); return room(o, 0.2);
  },
  lullaby(r) {
    const o = buf(5.45), q = 0.38, box = (t, n, a) => { ring(o, t + rand(r, 0, 0.008), N(n), [[1, .42, 1], [2, .22, .3], [3.01, .1, .16], [5.4, .035, .12]], a); puff(o, r, t, a * 0.12, 0.001, 0.004, 2200, 1500, 1); }; let t = 0.02;
    for (const [n, d] of [[4, .5], [4, .5], [7, 2], [4, .5], [4, .5], [7, 2], [4, .5], [7, .5], [12, 1], [11, 1.5], [9, .5], [9, 1], [7, 1.6]]) { box(t, n + 12, 0.7); t += d * q; }
    for (const [at, n] of [[1, 0], [2, 4], [4, 0], [5, 4], [7, -5], [8, -1], [10, 5], [10.6, 0], [11.4, 4]]) box(0.02 + at * q, n, 0.38); mix(o, toot(r, (k) => N(12) * (1 + 0.3 * k), 0.1), 0.14, 5.1); return room(o, 0.3, 0.45);
  },
  drumroll(r) {
    const o = buf(3.7), D = 1.75; let t = 0.02, i = 0; while (t < D) { const k = t / D, a = (0.18 + 0.6 * k * k) * rand(r, 0.8, 1.1) * (i & 1 ? 0.85 : 1); drop(o, t, 215, 165, 0.03, 0.022, a * 0.6); puff(o, r, t, a * 0.8, 0.001, 0.016, 1900, 1200, 0.7); t += 0.042 * rand(r, 0.92, 1.08); i++; }
    const s = 2.12; drop(o, s, 190, 58, 0.07, 0.1, 1.3); puff(o, r, s, 1.1, 0.002, 0.035, 900, 260, 0.7, 'lp'); mix(o, squelch(r, 0.42, 1300, 330, 3), 1.5, s); mix(o, wing(rngFrom(77), 0.45, 0.8), 0.55, s + 0.12); for (let j = 0; j < 9; j++) bubble(o, s + 0.1 + r() * 0.5, rand(r, 280, 1000), 0.3 * r() + 0.1, 0.8, 1.4); plop(o, 3.08, 520, 0.35); plop(o, 3.32, 430, 0.25); return room(o, 0.18);
  },
};

/* ---------- playing them ---------- */
const kept = new Map(), mute = () => { try { return new URLSearchParams(location.search).has('mute'); } catch { return false; } };
export function pcm(id) { if (!MAKE[id]) return null; if (!kept.has(id)) { let seed = 7; for (const c of id) seed = seed * 31 + c.charCodeAt(0) | 0; kept.set(id, finish(MAKE[id](rngFrom(seed)), LOUD, PEAK, 0.12)); } return kept.get(id); }
export const secondsOf = (id) => { const p = pcm(id); return p ? p[0].length / SR : 0; };
const into = (ctx, p) => { const b = ctx.createBuffer(2, p[0].length, SR); p.forEach((c, i) => b.copyToChannel(c, i)); return b; };
/** what would be heard, worked out without sounding it: `seconds` of silence with the sound starting at `at` */
export async function offline(id, { at = 0, seconds = 0, rate = 48000 } = {}) {
  const p = pcm(id), len = seconds || at + (p ? p[0].length / SR : 0.1), ctx = new OfflineAudioContext(2, Math.ceil(len * rate), rate);
  if (p) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = into(ctx, p); g.gain.value = LEVEL; if (seconds) { g.gain.setValueAtTime(LEVEL, Math.max(0, len - 0.25)); g.gain.linearRampToValueAtTime(0, len); } s.connect(g).connect(ctx.destination); s.start(at); }
  return ctx.startRendering();
}
export function createSpeaker() {
  let ctx = null, now = null;
  const hush = () => { if (!now) return; const { s, g } = now; now = null; try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); s.stop(ctx.currentTime + 0.2); } catch { /* it had ended */ } };
  return {
    hush, get playing() { return !!now; },
    /** call it from a press: browsers allow no sound otherwise. Answers whether there is something to hear. */
    play(id) {
      hush(); if (mute() || !SOUND[id] || !MAKE[id]) return false; const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return false;
      try { ctx ||= new AC(); if (ctx.state !== 'running') ctx.resume(); const s = ctx.createBufferSource(), g = ctx.createGain(), me = { s, g }; s.buffer = into(ctx, pcm(id)); g.gain.value = LEVEL; s.connect(g).connect(ctx.destination); s.onended = () => { g.disconnect(); if (now === me) now = null; }; s.start(); now = me; return true; } catch (e) { console.log('no sound: ' + e.message); return false; }
    },
    close() { hush(); const c = ctx; ctx = null; if (c) setTimeout(() => c.close().catch(() => {}), 260); },
  };
}
