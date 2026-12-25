// The endless material the held-down loops are made of: seamless buffers, a few seconds each.
// Two of them ('gate', 'drift') are not heard at all: they are slow random curves that the loops
// plug into volume and pitch, so a held note keeps changing even while nothing moves.
import { SR, TAU, buf, bubble, burst, drop, fold, glide, level, lerp, noise, pulse, rand, sweep, wander } from './dsp.js';
import { renderReed } from './fart.js';
import { wing } from './shots.js';

/** A steady machine: a periodic wave with wandering pitch that still ends exactly where it began. */
function machine(r, sec, f, dep, rate, wave) {
  const out = buf(sec), w = wander(r, rate, sec, true), ph = new Float64Array(out.length);
  let p = 0;
  for (let i = 0; i < out.length; i++) { p += f * (1 + dep * w(i / SR)) / SR; ph[i] = p; }
  const k = Math.round(p) / p;
  for (let i = 0; i < out.length; i++) out[i] = wave(ph[i] * k * TAU, i / SR);
  return out;
}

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
  /** slow separate drops */
  drops(r) {
    const sec = 6.1, out = buf(sec);
    let t = 0;
    while (t < sec - 0.05) {
      const f = rand(r, 560, 1250), a = rand(r, 0.4, 1);
      burst(out, t, a * 0.2, 0.0004, 0.0014, r, true);
      bubble(out, t + 0.02, f, a, rand(r, 0.7, 1.5), 2.2, true);
      if (r() < 0.35) bubble(out, t + rand(r, 0.07, 0.12), f * 1.5, a * 0.35, 1, 1.6, true);
      t += rand(r, 0.13, 0.52);
    }
    return level(out, 0.06);
  },

  fly(r) {
    const sec = 5.9, j = wander(r, 19, sec, true), s = wander(r, 3.1, sec, true);
    return level(machine(r, sec, 190, 0.05, 6, (p, t) => wing(p) * (0.72 + 0.16 * j(t) + 0.22 * s(t))), 0.2);
  },
  motor(r) {
    const sec = 3.1, w = wander(r, 9, sec, true);
    return level(machine(r, sec, 118, 0.006, 5, (p, t) => (Math.sin(p) + 0.7 * Math.sin(2 * p + 1) + 0.35 * Math.sin(4 * p) +
      0.5 * Math.sin(7 * p + 2) + 0.22 * Math.sin(14 * p) + 0.12 * Math.sin(21 * p + 1)) * (0.93 + 0.07 * w(t))), 0.2);
  },
  mains(r) {
    const sec = 4, w = wander(r, 2, sec, true);
    return level(machine(r, sec, 60, 0.001, 1, (p, t) => 0.5 * Math.sin(p) + Math.sin(2 * p) + 0.45 * Math.sin(4 * p + 1) +
      0.3 * Math.sin(6 * p) + (0.16 + 0.08 * w(t)) * Math.sin(10 * p + 2) + 0.1 * Math.sin(16 * p)), 0.2);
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
};
