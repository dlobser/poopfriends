// The endless material the held-down loops are made of: seamless buffers, a few seconds each.
// A few of them ('gate', 'drift', 'chop') are not heard at all: they are slow random curves that the loops
// plug into volume and pitch, so a held note keeps changing even while nothing moves.
import { SR, TAU, buf, bubble, burst, drop, fold, glide, level, lerp, noise, pulse, rand, sweep, wander } from './dsp.js';
import { renderReed } from './fart.js';
import { speak } from './voice.js';

export const BEDS = {
  reedDry: (r) => level(renderReed(r, 6.3, 80, 'dry'), 0.17),
  reedWet: (r) => level(renderReed(r, 7.1, 80, 'wet'), 0.15),
  reedTone: (r) => level(renderReed(r, 5.7, 100, 'tone'), 0.2),

  noise: (r) => level(fold(noise(3.6, r), 3.4), 0.3),

  /** goo with air in it */
  bubbles(r) {
    const sec = 5.3, out = buf(sec);
    for (let i = 0; i < 150; i++) bubble(out, r() * sec, glide(190, 1300, r() * r()), rand(r, 0.15, 1), rand(r, 0.6, 1.6), rand(r, 1, 2.1), true);
    return level(out, 0.13);
  },
  /** droplets hitting things, dense */
  patter(r) {
    const sec = 4.1, out = buf(sec);
    for (let i = 0; i < 300; i++) {
      const t = r() * sec, a = rand(r, 0.1, 1);
      burst(out, t, a * 0.4, 0.0005, rand(r, 0.002, 0.006), r, true);
      bubble(out, t, glide(420, 2300, r()), a * 0.7, rand(r, 0.2, 1), 1.1, true);
    }
    return level(out, 0.12);
  },
  /** dry grit and pellets */
  gravel(r) {
    const sec = 3.9, out = buf(sec);
    for (let i = 0; i < 110; i++) {
      const t = r() * sec, a = rand(r, 0.15, 1), f = rand(r, 700, 1900);
      drop(out, t, f, f * 0.96, 0.02, 0.004, a, true);
      drop(out, t, rand(r, 230, 350), 200, 0.02, 0.008, a * 0.6, true);
      burst(out, t, a * 0.3, 0.0003, 0.0015, r, true);
    }
    return level(out, 0.09);
  },
  /** stick-slip: a wet finger dragged through something thick */
  creak(r) {
    const sec = 4.7, out = buf(sec), dens = wander(r, 3.2, sec, true);
    let t = 0;
    while (t < sec) {
      const d = 0.5 + 0.5 * dens(t), a = rand(r, 0.2, 1) * (0.35 + 0.65 * d);
      pulse(out, t, a, rand(r, 0.0008, 0.0022), true);
      burst(out, t, a * 0.8, 0.001, rand(r, 0.002, 0.008), r, true);
      t += rand(r, 0.4, 1.7) / lerp(34, 125, d);
    }
    return level(out, 0.13);
  },
  /** 0 = open, -1 = shut: added to a volume, it chokes the sound in soft-edged fits */
  gate(r) {
    const sec = 7.3, out = buf(sec);
    let i = 0;
    while (i < out.length) {
      i += Math.round(rand(r, 0.025, 0.2) * SR);
      const n = Math.round(rand(r, 0.018, 0.075) * SR), depth = rand(r, 0.45, 1);
      if (i + n >= out.length) break; // never shut across the seam
      for (let k = 0; k < n; k++) out[i + k] = -depth * Math.pow(Math.sin(Math.PI * k / n), 0.7);
      i += n;
    }
    return out;
  },
  /** smooth wandering, -1..1 */
  drift(r) {
    const sec = 9.7, out = buf(sec), a = wander(r, 1.3, sec, true), b = wander(r, 5.5, sec, true);
    for (let i = 0; i < out.length; i++) out[i] = 0.7 * a(i / SR) + 0.3 * b(i / SR);
    return out;
  },

  /** a throat straining, pitched at 110 Hz: "nnnnnggggh" that never gets there */
  groan(r) {
    const sec = 4.3, over = 0.5, f = wander(r, 5, sec + over), a = wander(r, 7, sec + over);
    const x = speak(r, { f0: 110, k: 1, rasp: 0.35 }, { dur: sec + over, f: (k) => 1 + 0.05 * f(k * (sec + over)),
      say: [[0, 'er'], [0.25, 'uh'], [0.5, 'er'], [0.75, 'ng'], [1, 'er']], a: (k) => 0.8 + 0.3 * a(k * (sec + over)), breath: 0.25 });
    return level(fold(x, sec), 0.17);
  },
  /** hard round things leaving one at a time: pok, pok, pok, each with a tiny toot behind it */
  pops(r) {
    const sec = 3.7, out = buf(sec);
    let t = 0;
    while (t < sec - 0.03) {
      const f = rand(r, 260, 480), a = rand(r, 0.45, 1);
      drop(out, t, f, f * rand(r, 1.7, 2.6), 0.025, 0.014, a, true);
      burst(out, t, a * 0.35, 0.0004, 0.003, r, true);
      if (r() < 0.45) for (let k = 0, u = t + 0.012; k < 4; k++, u += rand(r, 0.005, 0.008)) pulse(out, u, a * 0.4 * (1 - k * 0.2), 0.0016, true);
      t += rand(r, 0.045, 0.1);
    }
    return level(out, 0.13);
  },
  /** hooves on tiles: ba-da-dum, ba-da-dum */
  hooves(r) {
    const sec = 2.4, out = buf(sec), beat = 0.3;
    for (let b = 0; b < sec / beat - 0.01; b++) for (const [o, a] of [[0, 0.7], [0.075, 0.8], [0.15, 1]]) {
      const t = b * beat + o + rand(r, 0, 0.008), f = rand(r, 330, 520);
      drop(out, t, f, f * 0.8, 0.02, 0.012, a * 0.8, true);
      drop(out, t, rand(r, 140, 180), 90, 0.03, 0.025, a, true);
      burst(out, t, a * 0.35, 0.0005, 0.004, r, true);
    }
    return level(out, 0.13);
  },
  /** a rough ball on a hard floor */
  roll(r) {
    const sec = 4.4, over = 0.4, x = noise(sec + over, r), w = wander(r, 11, sec + over);
    sweep(x, 'bp', (t) => 190 + 60 * w(t), 1.1);
    for (let i = 0; i < x.length; i++) x[i] *= 0.7 + 0.5 * w(i / SR);
    const out = fold(x, sec);
    let t = 0.02;
    while (t < sec) {
      const f = rand(r, 240, 520), a = rand(r, 0.05, 0.3);
      drop(out, t, f, f * 0.9, 0.03, 0.012, a, true); burst(out, t, a * 0.5, 0.0005, 0.004, r, true);
      t += rand(r, 0.03, 0.12);
    }
    return level(out, 0.15);
  },
  /** iron, humming to itself */
  metal(r) {
    const sec = 4, out = buf(sec);
    for (const [f, a] of [[247, 0.5], [412, 1], [655, 0.7], [981, 0.45], [1433, 0.2]]) {
      const whole = Math.round(f * sec) / sec, beat = Math.max(1, Math.round(rand(r, 1.5, 4) * sec)) / sec, p = r() * TAU;
      for (let i = 0; i < out.length; i++) { const t = i / SR; out[i] += a * Math.sin(TAU * whole * t + p) * (0.65 + 0.35 * Math.sin(TAU * beat * t + p)); }
    }
    return level(out, 0.14);
  },
  /** not heard: the blades of a propeller passing, 0 = open, -1 = shut */
  chop(r) {
    const sec = 4, n = 40, out = buf(sec); // 10 a second
    for (let i = 0; i < out.length; i++) { const u = (i / out.length * n) % 1; out[i] = -Math.pow(0.5 + 0.5 * Math.cos(TAU * u), 0.7); }
    return out;
  },
};
