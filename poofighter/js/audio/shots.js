// Every short sound, rendered to samples. Each function takes (r, wet, who) and returns an array of channels
// (one or two) at the SR of dsp.js. The dice are thrown inside, so call it again for another take.
import { SR, Svf, TAU, buf, bubble, burst, clamp, drop, drive, each, finish, glide, lerp, mix, noise, pulse, rand, smooth, sweep, wander } from './dsp.js';
import { renderFart, slaps } from './fart.js';
import { CALLS, VOICES } from './voice.js';

const pick = (r, a) => a[Math.floor(r() * a.length)];

/** Wet noise pushed through a narrow throat whose size changes: "skwelch". The source comes in rough
 *  stick-slip grains, because two wet surfaces peel apart in little jerks, not smoothly. */
function squelch(r, dur, f0, f1, f2, q, grain) {
  const src = buf(dur), env = (t) => Math.sin(Math.PI * Math.pow(clamp(t / dur, 0, 1), 0.6));
  let t = 0;
  while (t < dur) {
    const a = env(t) * rand(r, 0.3, 1);
    pulse(src, t, a, rand(r, 0.0008, 0.002));
    burst(src, t, a * 0.7, 0.001, rand(r, 0.002, 0.007), r);
    t += rand(r, 0.35, 1.7) / grain;
  }
  const n = noise(dur, r);
  for (let i = 0; i < src.length; i++) src[i] += n[i] * 0.13 * env(i / SR);
  const mid = rand(r, 0.35, 0.6);
  const f = (t) => { const k = t / dur; return k < mid ? glide(f0, f1, k / mid) : glide(f1, f2, (k - mid) / (1 - mid)); };
  const a = sweep(src.slice(), 'bp', f, q), b = sweep(src.slice(), 'bp', (u) => f(u) * 2.6, q * 0.8);
  return mix(mix(sweep(src, 'lp', 900, 0.7), a, 2.4), b, 0.9);
}

/** Flecks landing after the main hit. */
function flecks(out, r, n, t0, spread, lo, hi, amp) {
  for (let i = 0; i < n; i++) {
    const k = r() * r();
    bubble(out, t0 + k * spread, glide(lo, hi, r()), amp * rand(r, 0.25, 1) * (1 - k * 0.7), rand(r, 0.3, 1.2), rand(r, 0.8, 1.5));
  }
}

/** Slide whistle: nearly a sine, a bit of breath, and a hand that is not steady. */
function whistle(r, dur, f) {
  const out = buf(dur), air = noise(dur, r), w = wander(r, 9, dur), bp = new Svf(1000, 4), p = rand(r, 0.92, 1.08);
  let ph = 0;
  return each(out, (i, t) => {
    const k = t / dur, hz = f(k) * p * (1 + 0.012 * w(t) + 0.015 * Math.sin(TAU * 7 * t));
    ph += TAU * hz / SR;
    if ((i & 15) === 0) bp.set(hz, 4);
    bp.run(air[i]);
    return (Math.sin(ph) + 0.16 * Math.sin(2 * ph) + 0.09 * Math.sin(3 * ph) + bp.bp * 0.25) * smooth(k / 0.06) * (1 - smooth((k - 0.8) / 0.2));
  });
}

/** Wet rubber: a rough reed whose pitch slides, sticks and slips. */
function rubber(r, dur, f0, f1) {
  const out = buf(dur), w = wander(r, 30, dur), slow = wander(r, 9, dur), a = new Svf(900, 3), b = new Svf(2000, 4);
  let ph = 0;
  each(out, (i, t) => {
    const k = t / dur;
    ph += glide(f0, f1, smooth(k)) * (1 + 0.06 * w(t) + 0.05 * slow(t)) / SR;
    const p = ph % 1, x = (p < 0.4 ? Math.sin(Math.PI * p / 0.4) : -0.45 * Math.sin(Math.PI * (p - 0.4) / 0.6)) * (0.8 + 0.3 * w(t));
    a.run(x); b.run(x);
    return (x * 0.35 + a.bp + b.bp * 0.35) * smooth(k / 0.08) * (1 - smooth((k - 0.7) / 0.3));
  });
  return sweep(out, 'lp', 4200, 0.7);
}

export const SHOTS = {
  plop(r, wet) {
    const out = buf(0.42), f = rand(r, 230, 420);
    burst(out, 0, 0.35, 0.0006, 0.0025, r);
    drop(out, 0.001, f * 1.7, f * 0.45, 0.045, 0.028, 0.75);       // goes in
    bubble(out, rand(r, 0.032, 0.05), f * rand(r, 0.85, 1.1), 1, rand(r, 1, 1.7), 1.5); // "op": air closing behind it
    drop(out, 0, 130, 55, 0.05, 0.04, 0.5);
    flecks(out, r, Math.round(wet * 7), 0.09, 0.24, 700, 2300, 0.28 * wet);
    return finish(out, 0.2);
  },

  splat(r, wet) {
    const dur = lerp(0.26, 0.5, wet), out = buf(dur), hit = buf(dur);
    burst(hit, 0, 1, 0.0008, lerp(0.022, 0.05, r()), r);
    if (r() < 0.6) burst(hit, rand(r, 0.018, 0.045), 0.55, 0.002, 0.03, r); // the edge folds over after
    const top = lerp(1900, 4200, wet) * rand(r, 0.8, 1.2);
    mix(out, sweep(hit.slice(), 'lp', (t) => glide(top, 330, t / 0.09), 0.9), 1.5);
    // the wet smack: a throat closing fast
    mix(out, sweep(hit, 'bp', (t) => glide(1700, 380, t / 0.07) * (0.7 + 0.5 * wet), 4), 2.2 * (0.4 + wet));
    drop(out, 0, rand(r, 130, 190), 55, 0.06, lerp(0.045, 0.03, wet), 0.5);
    if (wet > 0.25) mix(out, squelch(r, 0.14, 1100, 420, 700, 5, 90), 0.35 * wet, 0.02);
    flecks(out, r, Math.round(2 + wet * 16), 0.035, dur * 0.6, 550, 2800, 0.12 + 0.12 * wet);
    return finish(out, 0.2, 0.9, 0.04);
  },

  squish(r, wet) {
    const dur = rand(r, 0.17, 0.42), up = r() < 0.5;
    const lo = rand(r, 280, 480), hi = rand(r, 900, 1700);
    const out = up ? squelch(r, dur, lo * 1.3, lo, hi, 5.5, lerp(55, 130, r())) : squelch(r, dur, hi, lo, lo * 1.8, 5.5, lerp(55, 130, r()));
    const all = buf(dur + 0.12);
    mix(all, out, 1);
    flecks(all, r, Math.round(1 + wet * 9), dur * 0.3, dur * 0.8, 350, 1500, 0.25 + 0.2 * wet);
    if (r() < 0.5) bubble(all, dur * 0.95, rand(r, 320, 640), 0.7 * (0.4 + wet), 1.4, 1.8); // lets go with a pop
    return finish(all, 0.19, 0.85, 0.03);
  },

  drip(r, wet) {
    const out = buf(0.24), f = rand(r, 620, 1250) * lerp(0.75, 1.1, wet);
    burst(out, 0, 0.22, 0.0004, 0.0014, r);
    bubble(out, 0.004, f * 0.9, 0.35, 0, 0.7);
    bubble(out, rand(r, 0.014, 0.03), f, 1, rand(r, 0.7, 1.5), 1.6);
    if (r() < 0.45) bubble(out, rand(r, 0.06, 0.11), f * rand(r, 1.2, 1.8), 0.35, 1, 1.6);
    return finish(out, 0.13);
  },

  pellet(r) {
    const out = buf(0.09), f = rand(r, 900, 1800);
    burst(out, 0, 0.3, 0.0003, 0.0012, r);
    drop(out, 0, f, f * 0.96, 0.02, 0.0055, 1);
    drop(out, 0, f * rand(r, 1.55, 1.9), f * 1.5, 0.02, 0.003, 0.4);
    drop(out, 0, rand(r, 260, 380), 210, 0.02, 0.008, 0.6); // the knock of the thing it hit
    if (r() < 0.4) { const t = rand(r, 0.026, 0.05); drop(out, t, f * 1.12, f, 0.02, 0.004, 0.35); drop(out, t, 280, 220, 0.02, 0.007, 0.25); }
    return finish(out, 0.1, 0.75);
  },

  toot: (r, wet) => renderFart(r, { size: rand(r, 0.02, 0.28), wet: wet * 0.8 }),
  fart: (r, wet) => renderFart(r, { size: rand(r, 0.35, 1), wet }),

  pop(r) {
    const out = buf(0.34), f = rand(r, 170, 240);
    burst(out, 0, 0.7, 0.0008, 0.006, r);
    drop(out, 0, f, f * 4.2, 0.05, 0.03, 1);       // cork: the pitch jumps up
    drop(out, 0.002, 95, 50, 0.08, 0.06, 0.6);
    mix(out, sweep(noise(0.16, r).map((v, i) => v * Math.exp(-i / SR / 0.03)), 'bp', (t) => glide(1500, 420, t / 0.1), 3), 0.7, 0.012);
    flecks(out, r, 7, 0.05, 0.22, 500, 1700, 0.3);
    return finish(out, 0.21, 0.9, 0.03);
  },

  rumble(r) {
    const dur = 1.25, out = noise(dur, r), w = wander(r, 13, dur), slow = wander(r, 4, dur);
    sweep(out, 'lp', (t) => 170 + 70 * slow(t), 1.4);
    each(out, (i, t) => out[i] * 3 * (0.55 + 0.45 * w(t)) * Math.min(1, t / 0.04) * Math.pow(1 - t / dur, 1.3));
    // loose things in the room: these are what a phone speaker can actually play
    for (let i = 0; i < 17; i++) {
      const t = Math.pow(r(), 1.3) * dur * 0.8, a = (1 - t / dur) * rand(r, 0.1, 0.35), f = pick(r, [310, 420, 560, 760, 980]);
      drop(out, t, f, f * 0.98, 0.05, 0.014, a);
      burst(out, t, a * 0.6, 0.0005, 0.004, r);
    }
    drive(out, 1.6);
    return finish(out, 0.21, 0.9, 0.1);
  },

  wipe(r) {
    const dur = rand(r, 0.2, 0.32), out = noise(dur, r), rough = wander(r, 130, dur), c = rand(r, 1700, 2600);
    sweep(out, 'bp', (t) => c * (1 + 0.45 * Math.sin(Math.PI * t / dur)), 0.9);
    each(out, (i, t) => out[i] * Math.pow(Math.sin(Math.PI * clamp(t / dur, 0, 1)), 0.8) * (0.6 + 0.4 * rough(t)));
    mix(out, squelch(r, dur * 0.8, 500, 800, 450, 4, 70), 0.14, dur * 0.1); // paper is not all you hear
    return finish(out, 0.1, 0.6, 0.03);
  },

  /** an open hand, or a belly, on something juicy */
  slap(r) {
    const out = buf(0.34), air = noise(0.075, r);
    each(air, (i, t) => air[i] * Math.pow(t / 0.075, 2));
    mix(out, sweep(air, 'bp', (t) => glide(700, 2600, t / 0.075), 1.5), 0.6);
    const hit = buf(0.2);
    burst(hit, 0, 1, 0.0004, 0.016, r);
    mix(out, sweep(hit, 'lp', (t) => glide(4200, 700, t / 0.05), 0.8), 1.3, 0.076);
    drop(out, 0.076, 210, 85, 0.04, 0.03, 0.9);
    mix(out, squelch(r, 0.09, 1500, 700, 500, 5, 160), 0.6, 0.095); // it was a juicy one
    return finish(out, 0.2, 0.9, 0.03);
  },

  sparkle(r) {
    const out = buf(0.95), root = pick(r, [1046, 1174, 1318]), scale = [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25];
    const n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const f = root * scale[clamp(i + Math.floor(r() * 2), 0, 6)], t = i * rand(r, 0.045, 0.07), a = 0.8 - i * 0.07;
      drop(out, t, f, f, 1, 0.13, a);
      drop(out, t, f * 2.76, f * 2.76, 1, 0.035, a * 0.16);
    }
    return finish(out, 0.09, 0.5, 0.15);
  },

  bubble(r, wet) {
    const out = buf(0.4), n = 1 + Math.floor(r() * 3), f = rand(r, 190, 430);
    let t = 0.002;
    for (let i = 0; i < n; i++) {
      bubble(out, t, f * rand(r, 0.9, 1.45) * (1 + i * 0.18), 1 - i * 0.2, rand(r, 0.9, 1.7), 1.4);
      burst(out, t + 0.03, 0.05 + 0.08 * wet, 0.001, 0.004, r);
      t += rand(r, 0.045, 0.1);
    }
    return finish(out, 0.16, 0.85, 0.03);
  },

  boing(r) {
    const dur = 0.75, out = buf(dur), f = rand(r, 125, 175), wr = rand(r, 11, 15);
    let ph = 0;
    each(out, (i, t) => {
      const w = Math.sin(TAU * (wr * t + 5 * t * t));
      ph += TAU * f * (1 + 0.55 * Math.exp(-t / 0.05) + 0.32 * w * Math.exp(-t / 0.4)) / SR;
      return (Math.sin(ph) + 0.5 * Math.sin(ph * 2.02 + w) + 0.32 * Math.sin(ph * 3.9 + 1.5 * w) + 0.14 * Math.sin(ph * 6.1)) *
        Math.exp(-t / 0.19) * Math.min(1, t / 0.002);
    });
    burst(out, 0, 0.3, 0.0005, 0.003, r);
    return finish(out, 0.17, 0.85, 0.08);
  },

  click(r) {
    const out = buf(0.07), f = rand(r, 480, 600);
    burst(out, 0, 0.18, 0.0003, 0.001, r);
    bubble(out, 0, f, 1, 0.9, 1.1); // a rubbery button, slightly damp
    return finish(out, 0.09, 0.6);
  },

  tick(r) {
    const out = buf(0.03), f = rand(r, 1300, 1600);
    burst(out, 0, 0.2, 0.0003, 0.0008, r);
    drop(out, 0, f, f * 0.85, 0.01, 0.003, 0.8);
    return finish(out, 0.05, 0.4);
  },

  whoosh(r) {
    const dur = rand(r, 0.36, 0.5), out = noise(dur, r), top = rand(r, 1100, 1700);
    const f = (t) => { const k = t / dur; return k < 0.45 ? glide(260, top, k / 0.45) : glide(top, 330, (k - 0.45) / 0.55); };
    const low = sweep(out.slice(), 'bp', (t) => f(t) * 0.5, 1);
    sweep(out, 'bp', f, 2);
    mix(out, low, 0.9);
    each(out, (i, t) => out[i] * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t / dur, 0, 1), 0.8)), 1.6));
    return finish(out, 0.14, 0.8, 0.05);
  },

  stick(r) {
    const out = buf(0.2);
    mix(out, squelch(r, 0.075, 800, 520, 1300, 4, 200), 0.6);
    drop(out, 0, 230, 120, 0.03, 0.018, 0.8);
    burst(out, 0, 0.3, 0.0005, 0.003, r);
    const t = rand(r, 0.06, 0.08);
    burst(out, t, 0.35, 0.0004, 0.002, r);
    bubble(out, t, rand(r, 650, 850), 0.7, 1.2, 1.5);
    return finish(out, 0.15, 0.8, 0.03);
  },

  /** Many small landings at once. Used for the sim's events, so a thousand drops cost one voice. */
  spatter(r, wet) {
    const dur = 0.34, out = buf(dur), n = Math.round(lerp(14, 26, wet));
    for (let i = 0; i < n; i++) {
      const t = Math.pow(r(), 1.2) * 0.22, a = rand(r, 0.2, 1);
      burst(out, t, a * 0.35, 0.0005, rand(r, 0.002, 0.007), r);
      bubble(out, t, glide(320, 1900, r()), a * (0.3 + 0.7 * wet), rand(r, 0.2, 1.2), 1.1);
      if (r() < 0.3) drop(out, t, 200, 90, 0.03, 0.02, a * 0.6);
    }
    sweep(out, 'lp', lerp(2400, 5000, wet), 0.7);
    return finish(out, 0.13, 0.8, 0.04);
  },

  /** The same for a handful of dry pellets. */
  rattle(r) {
    const out = buf(0.3), n = 7 + Math.floor(r() * 6);
    for (let i = 0; i < n; i++) {
      const t = Math.pow(r(), 1.1) * 0.21, a = rand(r, 0.25, 1), f = rand(r, 800, 1900);
      drop(out, t, f, f * 0.96, 0.02, 0.005, a);
      drop(out, t, rand(r, 230, 360), 200, 0.02, 0.009, a * 0.7);
      burst(out, t, a * 0.25, 0.0003, 0.0012, r);
    }
    return finish(out, 0.11, 0.75);
  },

  /** Right on the head. */
  ding() {
    const out = buf(1.3);
    drop(out, 0, 1318, 1318, 1, 0.32, 1);
    drop(out, 0, 1318 * 2.74, 1318 * 2.74, 1, 0.06, 0.18);
    drop(out, 0, 1323, 1323, 1, 0.28, 0.4);
    return finish(out, 0.09, 0.5, 0.2);
  },

  flush,

  /* ── the game ── */

  bigfart: (r, wet) => renderFart(r, { size: rand(r, 0.85, 1.15), wet: 0.15 + 0.7 * wet }),

  /** jumping: a very small spring. Heard all the time, so it is short and round. */
  hop(r) {
    const dur = 0.16, out = buf(dur), f = rand(r, 190, 250), wr = rand(r, 24, 32);
    let ph = 0;
    each(out, (i, t) => {
      ph += TAU * f * (1 + 1.1 * smooth(t / 0.09)) * (1 + 0.12 * Math.sin(TAU * wr * t)) / SR;
      return (Math.sin(ph) + 0.3 * Math.sin(2 * ph + 0.5) + 0.1 * Math.sin(3.02 * ph)) * Math.min(1, t / 0.004) * Math.exp(-t / 0.05);
    });
    return finish(out, 0.12, 0.6, 0.03);
  },
  thud(r) {
    const out = buf(0.17);
    drop(out, 0, rand(r, 230, 300), rand(r, 125, 150), 0.035, 0.022, 0.8);
    drop(out, 0, rand(r, 420, 560), 290, 0.02, 0.014, 0.8);
    mix(out, sweep(noise(0.06, r).map((v, i) => v * Math.exp(-i / SR / 0.01)), 'lp', 1100, 0.7), 0.8);
    return finish(out, 0.13, 0.7, 0.03);
  },
  flap(r) {
    const out = buf(0.26);
    for (const [t0, a] of [[0, 1], [rand(r, 0.085, 0.11), 0.75]]) {
      const n = noise(0.085, r);
      each(n, (i, t) => n[i] * Math.pow(Math.sin(Math.PI * clamp(t / 0.085, 0, 1)), 1.5));
      mix(out, sweep(n, 'bp', (t) => glide(520, 1250, t / 0.08), 1.2), a, t0);
      drop(out, t0 + 0.02, 230, 120, 0.04, 0.022, 0.3 * a);
    }
    return finish(out, 0.11, 0.6, 0.03);
  },

  /** eating: crunch, crunch, and something wet in between */
  chomp(r) {
    const n = 2 + Math.floor(r() * 2), out = buf(0.13 * n + 0.1);
    for (let c = 0; c < n; c++) {
      const t0 = c * rand(r, 0.105, 0.13), a = 1 - 0.2 * c, bits = 7 + Math.floor(r() * 6);
      const jaw = buf(0.12);
      for (let i = 0; i < bits; i++) {
        const t = Math.pow(r(), 1.6) * 0.055;
        burst(jaw, t, rand(r, 0.4, 1), 0.0004, rand(r, 0.0015, 0.005), r);
        drop(jaw, t, rand(r, 500, 1300), 450, 0.01, 0.005, 0.4);
      }
      mix(out, sweep(jaw, 'bp', (t) => glide(1700, 800, t / 0.08), 1), 1.6 * a, t0);
      drop(out, t0, 240, 120, 0.03, 0.022, 0.8 * a);
      mix(out, squelch(r, 0.06, 700, 1300, 600, 4, 140), 0.3 * a, t0 + 0.05);
    }
    return finish(out, 0.17, 0.8, 0.03);
  },
  gulp(r) {
    const out = buf(0.34), f = rand(r, 210, 270);
    drop(out, 0, f * 1.4, f * 0.6, 0.06, 0.04, 0.7);
    bubble(out, 0.07, f, 1, 1.8, 2.6);
    bubble(out, rand(r, 0.13, 0.17), f * 1.6, 0.45, 1.4, 2);
    mix(out, squelch(r, 0.1, 420, 300, 900, 5, 120), 0.3, 0.04);
    return finish(out, 0.17, 0.8, 0.04);
  },
  /** a belly with opinions */
  gurgle(r) {
    const dur = rand(r, 0.7, 1), out = buf(dur + 0.15), w = wander(r, 7, dur);
    let t = 0;
    while (t < dur) {
      const k = t / dur, f = 240 * (1 + 0.6 * w(t)) * (1 + 0.5 * Math.sin(Math.PI * k));
      bubble(out, t, f, rand(r, 0.5, 1) * Math.sin(Math.PI * (0.1 + 0.85 * k)), rand(r, 0.4, 1), 2.2);
      t += rand(r, 0.018, 0.05);
    }
    mix(out, squelch(r, dur * 0.8, 300, 650, 280, 6, 60), 0.3, 0.05);
    return finish(out, 0.17, 0.8, 0.06);
  },
  foodpop(r) {
    const out = buf(0.2), f = rand(r, 420, 560);
    drop(out, 0, f * 0.7, f * 1.5, 0.045, 0.03, 1);
    bubble(out, 0.05, f * 1.4, 0.4, 0.8, 2);
    return finish(out, 0.1, 0.5, 0.04);
  },
  tally(r) {
    const out = buf(0.12), f = rand(r, 640, 700);
    bubble(out, 0, f, 1, 0.5, 2.2);
    drop(out, 0.03, f * 1.5, f * 1.5, 1, 0.018, 0.35);
    return finish(out, 0.09, 0.5, 0.03);
  },

  /** nothing in there: a dry little squeak that gives up, and a puff of dust */
  drytoot(r) {
    const dur = rand(r, 0.28, 0.5), src = buf(dur + 0.25), f0 = rand(r, 190, 300), w = wander(r, 9, dur);
    let end = slaps(src, r, 0.004, dur, { freq: (t) => f0 * glide(1.25, 0.45, t / dur) * (1 + 0.12 * w(t)), amp: (t) => 0.9 - 0.55 * t / dur,
      jitter: 0.03, sub: 0.15, breath: 0.7, choke: 0.35, wet: 0, width: 0.0009 });
    for (let i = 0, gap = 0.03; i < 2; i++, gap *= 1.6) { end += gap; pulse(src, end, 0.35 - 0.12 * i, 0.0012); }
    const out = src.slice(), a = new Svf(900, 5), b = new Svf(2100, 5);
    for (let i = 0; i < out.length; i++) { if ((i & 31) === 0) a.set(glide(1050, 620, i / SR / dur), 5); a.run(src[i]); b.run(src[i]); out[i] = src[i] * 0.3 + a.bp * 1.6 + b.bp * 0.8; }
    const puff = noise(0.2, r);
    each(puff, (i, t) => puff[i] * smooth(t / 0.03) * Math.exp(-t / 0.05));
    mix(out, sweep(puff, 'bp', 850, 0.8), 0.22, Math.min(dur, end - 0.02));
    return finish(out, 0.14, 0.75, 0.05);
  },

  /** feet leave the floor */
  slidewhistle(r) {
    const out = whistle(r, rand(r, 0.42, 0.55), (k) => (k < 0.35 ? glide(620, 1500, smooth(k / 0.35)) : glide(1500, 380, smooth((k - 0.35) / 0.65))));
    return finish(out, 0.13, 0.6, 0.05);
  },
  /** bum first, from a height */
  dive(r) {
    const top = rand(r, 1250, 1500);
    return finish(whistle(r, rand(r, 0.5, 0.65), (k) => glide(top, 420, k)), 0.09, 0.45, 0.06);
  },
  /** coconut */
  bonk(r) {
    const out = buf(0.26), f = rand(r, 430, 540);
    drop(out, 0, f * 1.06, f, 0.015, 0.045, 1);
    drop(out, 0, f * 2.32, f * 2.3, 0.02, 0.014, 0.5);
    drop(out, 0, 210, 130, 0.03, 0.03, 0.6);
    burst(out, 0, 0.4, 0.0004, 0.0025, r);
    return finish(out, 0.18, 0.85, 0.05);
  },
  /** going round and round the head */
  birdies(r) {
    const dur = 1.15, out = buf(dur), n = 6, base = rand(r, 1350, 1600);
    for (let i = 0; i < n; i++) {
      const t0 = i * 0.17 + rand(r, 0, 0.02), i0 = Math.round(t0 * SR), f = base * (i % 2 ? 1.19 : 1), a = 1 - i * 0.11;
      let ph = 0;
      for (let q = 0; q < 0.11 * SR && i0 + q < out.length; q++) {
        const t = q / SR;
        ph += TAU * f * (1 + 0.28 * Math.sin(Math.PI * t / 0.11) + 0.05 * Math.sin(TAU * 42 * t)) / SR;
        out[i0 + q] += a * Math.sin(ph) * Math.sin(Math.PI * t / 0.11);
      }
    }
    return finish(out, 0.08, 0.4, 0.06);
  },
  /** a wet thumb on a balloon */
  squeak(r) { return finish(rubber(r, rand(r, 0.14, 0.24), rand(r, 520, 700), rand(r, 900, 1250)), 0.12, 0.6, 0.03); },
  /** what is left in the accordion */
  wheeze(r) {
    const dur = rand(r, 0.6, 0.8), out = rubber(r, dur, rand(r, 520, 620), rand(r, 210, 260)), air = noise(dur, r);
    each(air, (i, t) => air[i] * Math.sin(Math.PI * Math.pow(t / dur, 0.5)));
    mix(out, sweep(air, 'bp', (t) => glide(1500, 600, t / dur), 1.2), 0.35);
    return finish(out, 0.12, 0.6, 0.1);
  },

  /** both hands in it */
  dig(r) {
    const out = buf(0.24), up = r() < 0.5;
    mix(out, squelch(r, rand(r, 0.1, 0.16), up ? 380 : 800, 600, up ? 1000 : 400, 4.5, rand(r, 110, 190)), 1);
    drop(out, 0, 200, 110, 0.03, 0.02, 0.5);
    flecks(out, r, 5, 0.03, 0.16, 400, 1300, 0.3);
    return finish(out, 0.15, 0.75, 0.03);
  },
  /** the last shovelful, heard from underneath */
  bury(r) {
    const out = buf(0.95);
    for (let i = 0; i < 5; i++) {
      const t = i * rand(r, 0.075, 0.1), a = 1 - i * 0.13;
      drop(out, t, rand(r, 210, 290), 115, 0.05, 0.045, a);
      mix(out, squelch(r, 0.16, 900 - i * 110, 320, 260, 4, 100), 0.8 * a, t);
    }
    for (let i = 0; i < 6; i++) bubble(out, 0.5 + r() * 0.3, rand(r, 200, 480), 0.25, 1, 2);
    sweep(out, 'lp', (t) => glide(2600, 520, t / 0.45), 0.8); // the light goes out
    return finish(out, 0.19, 0.85, 0.1);
  },
  /** out again: cork, spray */
  burst(r) {
    const out = buf(0.75), f = 180;
    mix(out, squelch(r, 0.16, 320, 500, 1400, 5, 120), 0.7);
    drop(out, 0.13, f, f * 5, 0.06, 0.045, 1.4);
    burst(out, 0.13, 0.9, 0.001, 0.02, r);
    flecks(out, r, 34, 0.16, 0.5, 380, 2300, 0.5);
    for (let i = 0; i < 14; i++) burst(out, 0.17 + r() * r() * 0.45, 0.2 * r(), 0.0005, 0.006, r);
    return finish(out, 0.2, 0.9, 0.06);
  },

  /** direct deposit: the seal, the whole load, the last word */
  deposit(r) {
    const out = buf(1.75);
    drop(out, 0, 230, 80, 0.06, 0.055, 1.2);
    const hit = buf(0.3); burst(hit, 0, 1, 0.0008, 0.05, r);
    mix(out, sweep(hit, 'bp', (t) => glide(1500, 340, t / 0.12), 2.5), 2.4);
    mix(out, squelch(r, 0.34, 1300, 380, 620, 5, 85), 1.1, 0.03);
    const [f] = renderFart(r, { size: rand(r, 0.35, 0.55), wet: 0.95 });
    mix(out, f, 1.15, 0.16);
    mix(out, squelch(r, 0.4, 420, 900, 340, 6, 60), 0.9, 0.42);
    for (let i = 0, t = 0.5; i < 8; i++, t += rand(r, 0.06, 0.13)) bubble(out, t, rand(r, 170, 420), 0.65 * (1 - i * 0.07), rand(r, 0.8, 1.6), 2.2);
    flecks(out, r, 20, 0.05, 1, 450, 2000, 0.25);
    drive(out, 1.4);
    return finish(out, 0.23, 0.9, 0.15);
  },
  /** ta-daa, on the only instrument available */
  tada(r) {
    const out = buf(0.95), root = rand(r, 148, 164);
    for (const [t, d, m, a] of [[0, 0.09, 1, 0.8], [0.12, 0.09, 1, 0.8], [0.25, 0.5, 1.335, 1]]) for (const h of [1, 1.26]) {
      slaps(out, r, t, t + d, { freq: (u) => root * m * h * (1 + 0.012 * Math.sin(TAU * 6.5 * (u - t))), amp: (u) => a * (1 - 0.4 * (u - t) / d) * Math.min(1, (t + d - u) / 0.05 + 0.1),
        jitter: 0.006, sub: 0.05, breath: 0.3, choke: 0, wet: 0.1, width: 0.0018 });
    }
    const src = out.slice(), a = new Svf(620, 2.5), b = new Svf(1500, 3);
    for (let i = 0; i < out.length; i++) { a.run(src[i]); b.run(src[i]); out[i] = src[i] * 0.35 + a.bp * 1.2 + b.bp * 0.8; }
    return finish(out, 0.16, 0.8, 0.1);
  },
  /** flat */
  squash(r) {
    const out = buf(0.7);
    drop(out, 0, 270, 105, 0.05, 0.06, 1);
    drop(out, 0, 480, 230, 0.03, 0.035, 0.9);
    burst(out, 0, 0.8, 0.0006, 0.012, r);
    mix(out, squelch(r, 0.2, 1200, 420, 300, 4.5, 110), 1, 0.015);
    mix(out, rubber(r, 0.26, 420, 1150), 0.5, 0.17);
    flecks(out, r, 8, 0.05, 0.3, 500, 1700, 0.3);
    return finish(out, 0.21, 0.9, 0.06);
  },

  /** out comes the big one: creeeak ... POK */
  boulderdrop(r) {
    const out = buf(0.62), dur = 0.24;
    let t = 0;
    while (t < dur) { const k = t / dur; pulse(out, t, 0.4 + 0.5 * k, 0.0017); burst(out, t, 0.2, 0.001, 0.005, r); t += lerp(0.021, 0.0075, k) * rand(r, 0.85, 1.15); }
    const src = out.slice(), a = new Svf(500, 4);
    for (let i = 0; i < out.length; i++) { if ((i & 31) === 0) a.set(glide(380, 900, i / SR / dur), 4); a.run(src[i]); out[i] = src[i] * 0.4 + a.bp * 1.7; }
    drop(out, dur + 0.01, 190, 760, 0.05, 0.04, 1.5);
    burst(out, dur + 0.01, 0.6, 0.0006, 0.005, r);
    drop(out, dur + 0.05, 170, 85, 0.05, 0.05, 0.9);
    return finish(out, 0.2, 0.9, 0.05);
  },
  boulderland(r) {
    const out = buf(0.6);
    drop(out, 0, rand(r, 220, 260), 108, 0.06, 0.055, 1);
    drop(out, 0, rand(r, 380, 480), 245, 0.03, 0.04, 1.1);
    burst(out, 0, 0.7, 0.0007, 0.01, r);
    for (let i = 0; i < 9; i++) { const t = 0.03 + r() * r() * 0.35, a = rand(r, 0.1, 0.35); drop(out, t, rand(r, 420, 1100), 400, 0.03, 0.01, a); burst(out, t, a * 0.5, 0.0005, 0.004, r); }
    mix(out, squelch(r, 0.12, 700, 350, 300, 4, 100), 0.4, 0.02);
    return finish(out, 0.2, 0.9, 0.06);
  },
  /** shoulder to it */
  grind(r) {
    const dur = rand(r, 0.24, 0.36), out = buf(dur);
    let t = 0;
    while (t < dur) { const a = Math.sin(Math.PI * t / dur) * rand(r, 0.3, 1); burst(out, t, a, 0.001, rand(r, 0.004, 0.012), r); pulse(out, t, a * 0.6, 0.002); t += rand(r, 0.006, 0.02); }
    sweep(out, 'lp', 900, 1);
    return finish(out, 0.12, 0.7, 0.04);
  },
  crumble(r) {
    const out = buf(0.75);
    drop(out, 0, 220, 90, 0.05, 0.05, 0.8);
    for (let i = 0; i < 34; i++) {
      const t = Math.pow(r(), 1.7) * 0.55, a = rand(r, 0.2, 1) * (1 - t);
      drop(out, t, rand(r, 280, 1000), 260, 0.03, rand(r, 0.006, 0.016), a * 0.7);
      burst(out, t, a * 0.6, 0.0006, rand(r, 0.003, 0.012), r);
    }
    sweep(out, 'lp', 3200, 0.7);
    return finish(out, 0.18, 0.85, 0.06);
  },

  /** 3, 2, 1: a bathroom tile and a tiny toot under it */
  beep(r) {
    const out = buf(0.36);
    drop(out, 0, 660, 660, 1, 0.075, 1);
    drop(out, 0, 1320, 1320, 1, 0.03, 0.35);
    slaps(out, r, 0.01, 0.12, { freq: () => 165, amp: () => 0.35, jitter: 0.02, sub: 0.1, breath: 0.4, choke: 0, wet: 0.2, width: 0.0016 });
    return finish(out, 0.14, 0.7, 0.05);
  },
  /** "POOP!": the handle, the rush, gone */
  go(r) {
    const dur = 1.35, out = noise(dur, r), w = wander(r, 12, dur);
    const f = (t) => (t < 0.3 ? glide(420, 1500, t / 0.3) : glide(1500, 260, (t - 0.3) / 0.9));
    const whirl = sweep(out.slice(), 'bp', (t) => f(t) * 1.5 * (1 + 0.2 * Math.sin(TAU * (2 * t + 4 * t * t))), 5);
    sweep(out, 'bp', f, 0.8);
    mix(out, whirl, 1.1);
    each(out, (i, t) => out[i] * smooth(t / 0.09) * (1 - smooth((t - 0.65) / 0.65)) * (0.88 + 0.16 * w(t)));
    drop(out, 0, 880, 880, 1, 0.13, 0.75); drop(out, 0, 1320, 1320, 1, 0.09, 0.35);
    for (let i = 0, t = 0.78; i < 5; i++, t += rand(r, 0.07, 0.11)) bubble(out, t, rand(r, 200, 330), 0.6 - i * 0.08, 1.4, 2.2);
    return finish(out, 0.2, 0.85, 0.1);
  },
  /** somebody is nearly there: a belly rumble and three toots climbing a ladder */
  matchpoint(r) {
    const out = buf(1.2), g = SHOTS.gurgle(r, 0.5)[0];
    mix(out, g, 0.6);
    for (let i = 0; i < 3; i++) {
      const t = 0.3 + i * 0.17, d = i === 2 ? 0.34 : 0.1;
      slaps(out, r, t, t + d, { freq: (u) => 130 * [1, 1.26, 1.5][i] * (1 + (i === 2 ? 0.45 * smooth((u - t) / d) : 0)), amp: () => 0.75, jitter: 0.012, sub: 0.1, breath: 0.35, choke: 0, wet: 0.2, width: 0.0016 });
    }
    const src = out.slice(), a = new Svf(700, 3);
    for (let i = 0; i < out.length; i++) { a.run(src[i]); out[i] = src[i] * 0.5 + a.bp; }
    return finish(out, 0.18, 0.85, 0.1);
  },

  /* ── abilities ── */

  /** one enormous flap */
  gust(r) {
    const dur = 0.62, out = noise(dur, r), w = wander(r, 18, dur);
    const low = sweep(out.slice(), 'bp', (t) => glide(260, 620, t / 0.18), 1);
    sweep(out, 'bp', (t) => (t < 0.16 ? glide(420, 1700, t / 0.16) : glide(1700, 500, (t - 0.16) / 0.45)), 1.1);
    mix(out, low, 0.9);
    each(out, (i, t) => out[i] * smooth(t / 0.12) * Math.exp(-Math.max(0, t - 0.14) / 0.14) * (0.8 + 0.3 * w(t)));
    drop(out, 0.09, 260, 95, 0.07, 0.05, 0.9);
    return finish(out, 0.19, 0.85, 0.08);
  },
  /** winding up the giant hop */
  thump(r) {
    const dur = 0.8, out = buf(dur), f = rand(r, 135, 165), wr = rand(r, 9, 11);
    let ph = 0;
    each(out, (i, t) => {
      const w = Math.sin(TAU * (wr * t + 9 * t * t));
      ph += TAU * f * (1 + 1.4 * smooth(t / 0.45) + 0.3 * w * Math.exp(-t / 0.35)) / SR;
      return (Math.sin(ph) + 0.5 * Math.sin(2.02 * ph + w) + 0.3 * Math.sin(3.9 * ph + 1.5 * w)) * Math.exp(-t / 0.24) * Math.min(1, t / 0.003);
    });
    return finish(out, 0.17, 0.8, 0.08);
  },
  /** and coming down again: the floor, everything on it, and the crockery */
  boom(r) {
    const out = buf(0.95), n = noise(0.5, r);
    drop(out, 0, 260, 98, 0.08, 0.09, 1);
    drop(out, 0, 460, 215, 0.05, 0.06, 1);
    each(n, (i, t) => n[i] * Math.exp(-t / 0.08));
    mix(out, sweep(n, 'lp', (t) => glide(2600, 340, t / 0.22), 0.9), 1.5);
    for (let i = 0; i < 14; i++) { const t = 0.08 + r() * r() * 0.6, a = rand(r, 0.08, 0.25) * (1 - t); drop(out, t, pick(r, [330, 440, 620, 820, 1080]), 320, 0.4, 0.014, a); }
    drive(out, 1.4);
    return finish(out, 0.21, 0.9, 0.1);
  },
  /** iron bum: a frying pan with a bit of give */
  clang(r) {
    const out = buf(0.95), k = rand(r, 0.94, 1.06);
    for (const [f, d, a] of [[247, 0.2, 0.7], [412, 0.24, 1], [655, 0.16, 0.7], [981, 0.1, 0.55], [1433, 0.06, 0.4], [2140, 0.03, 0.25]]) drop(out, 0, f * k * 1.01, f * k, 0.02, d, a);
    burst(out, 0, 0.5, 0.0004, 0.003, r);
    drop(out, 0, 180, 110, 0.03, 0.03, 0.7);
    return finish(out, 0.16, 0.75, 0.15);
  },
  /** squeeze ... clonk. Square. */
  cubelay(r) {
    const out = buf(0.52);
    mix(out, rubber(r, 0.2, 330, 780), 0.6);
    const t = 0.21;
    for (const [dt, a] of [[0, 1], [0.062, 0.5], [0.1, 0.25]]) {
      drop(out, t + dt, 540, 500, 0.02, 0.016, a); drop(out, t + dt, 860, 820, 0.02, 0.009, a * 0.5); drop(out, t + dt, 210, 140, 0.03, 0.025, a);
      burst(out, t + dt, a * 0.35, 0.0004, 0.002, r);
    }
    return finish(out, 0.18, 0.85, 0.05);
  },
  /** thirty kilos at once */
  cowpie(r) {
    const out = buf(1.1), [s] = SHOTS.splat(r, 1);
    mix(out, squelch(r, 0.22, 380, 700, 320, 5, 90), 0.9);
    mix(out, s, 2.4, 0.18);
    drop(out, 0.18, 200, 75, 0.07, 0.07, 1);
    mix(out, squelch(r, 0.35, 1000, 330, 520, 4.5, 65), 1, 0.24);
    flecks(out, r, 30, 0.22, 0.7, 350, 1900, 0.4);
    for (let i = 0; i < 5; i++) bubble(out, 0.45 + r() * 0.45, rand(r, 170, 340), 0.4, 1.2, 2.2);
    return finish(out, 0.22, 0.9, 0.12);
  },
  /** a hippo, flat */
  flop(r) {
    const out = buf(0.95), hit = buf(0.3);
    burst(hit, 0, 1, 0.0005, 0.03, r); burst(hit, 0.014, 0.8, 0.0005, 0.03, r); burst(hit, 0.03, 0.5, 0.0005, 0.04, r); // belly, chins, cheeks
    mix(out, sweep(hit, 'lp', (t) => glide(3600, 420, t / 0.1), 0.9), 2.4);
    drop(out, 0, 270, 105, 0.07, 0.07, 0.8);
    drop(out, 0, 520, 260, 0.03, 0.03, 0.7);
    const jelly = wander(r, 16, 0.7), wob = noise(0.6, r);
    each(wob, (i, t) => wob[i] * Math.exp(-t / 0.16) * (0.5 + 0.5 * Math.sin(TAU * 13 * t)) * (1 + 0.3 * jelly(t)));
    mix(out, sweep(wob, 'bp', 520, 2), 2.2, 0.05);
    return finish(out, 0.22, 0.9, 0.1);
  },
  /** out of the trunk, everything */
  blow(r) {
    const dur = 0.75, out = noise(dur, r), w = wander(r, 40, dur);
    sweep(out, 'bp', (t) => glide(520, 1400, t / 0.12) * (1 - 0.45 * smooth((t - 0.15) / 0.5)), 1.4);
    each(out, (i, t) => out[i] * smooth(t / 0.025) * (1 - smooth((t - 0.2) / 0.5)) * (0.75 + 0.45 * w(t)));
    mix(out, squelch(r, 0.4, 500, 1100, 420, 4, 120), 0.9);
    flecks(out, r, 24, 0.04, 0.5, 400, 1900, 0.35);
    drop(out, 0, 200, 110, 0.06, 0.05, 0.9);
    return finish(out, 0.2, 0.9, 0.08);
  },
  /** the fridge arrives */
  megadrop(r) {
    const out = buf(1.4);
    mix(out, renderFart(r, { size: 0.4, wet: 0.3 })[0], 0.7);
    drop(out, 0.06, 150, 560, 0.07, 0.06, 1.5);
    const t = 0.2; // it is laid, not thrown: the floor is right there
    mix(out, SHOTS.boom(r, 0.5)[0], 1.5, t);
    mix(out, SHOTS.rumble(r, 0.5)[0], 0.8, t + 0.03);
    return finish(out, 0.22, 0.9, 0.15);
  },

  ...VOICES,
  ...CALLS,
};

/** The long one: somebody has won. The pull peaks around 2 s, the bowl swallows, the cistern fills quietly. */
function flush(r) {
  const dur = 5.7, L = buf(dur), R = buf(dur), swirlEnd = 2.25;
  const clunk = (t, a, k) => {
    for (const c of [L, R]) {
      for (const f of [185, 415, 760, 1290]) drop(c, t, f * k, f * k * 0.97, 0.05, 6 / f, a * 0.5);
      burst(c, t, a * 0.6, 0.0005, 0.006, r);
    }
  };
  // water: the same rush for both ears, each with its own noise, going round faster and faster
  const wob = wander(r, 11, dur);
  const rate = (t) => 1.1 * t + 1.15 * t * t; // turns so far
  const body = (t) => smooth((t - 0.06) / 0.4) * (1 - smooth((t - 1.75) / 0.95)) * (0.75 + 0.35 * smooth((t - 0.5) / 1.4));
  const centre = (t) => (t < 0.55 ? glide(380, 1250, t / 0.55) : glide(1250, 250, (t - 0.55) / (swirlEnd - 0.4)));
  for (const [c, side] of [[L, 1], [R, -1]]) {
    const wide = new Svf(800, 0.7), whirl = new Svf(900, 5), low = new Svf(190, 1), hiss = new Svf(3800, 0.8);
    for (let i = 0; i < 3.1 * SR; i++) {
      const t = i / SR, ph = TAU * rate(Math.min(t, 2.9)), around = Math.sin(ph) * side;
      if ((i & 15) === 0) {
        const f = centre(t);
        wide.set(f, 0.75); whirl.set(f * 1.45 * (1 + 0.22 * Math.sin(ph + 1)), 5.5); hiss.set(2200 + f * 1.6, 0.8);
      }
      const n = r() * 2 - 1, b = body(t) * (0.88 + 0.16 * wob(t));
      wide.run(n); whirl.run(n); low.run(n); hiss.run(n);
      c[i] += b * (wide.bp * 0.75 + whirl.bp * 1.15 * (0.7 + 0.45 * around) + low.lp * 0.9 + hiss.bp * 0.2) * (1 + 0.28 * around);
    }
  }
  clunk(0.0, 0.7, 1); clunk(0.13, 0.35, 0.82);
  // swallowing: glugs, closer to a throat than a pipe, then the last slurp
  let t = 1.75;
  while (t < 3.15) {
    const f = rand(r, 150, 300), a = 0.75 * smooth((t - 1.6) / 0.6) * (1 - 0.5 * smooth((t - 2.5) / 0.8)), pan = r();
    for (const [c, g] of [[L, 1 - pan * 0.5], [R, 0.5 + pan * 0.5]]) {
      drop(c, t, f * 1.5, f * 0.6, 0.06, 0.035, a * g * 0.7);
      bubble(c, t + 0.045, f * rand(r, 1, 1.25), a * g, 1.5, 2.2);
      bubble(c, t + rand(r, 0.02, 0.09), rand(r, 500, 1100), a * g * 0.35, 1, 1.4);
    }
    t += lerp(0.07, 0.24, smooth((t - 1.8) / 1.4)) * rand(r, 0.75, 1.35);
  }
  const slurp = squelch(r, 0.42, 320, 620, 1700, 6, 75);
  mix(L, slurp, 0.5, 2.5); mix(R, slurp, 0.42, 2.503);
  // refill
  const wobble = wander(r, 3, dur);
  for (const c of [L, R]) {
    const h = new Svf(3200, 0.9), sing = new Svf(1500, 9), i0 = Math.round(2.6 * SR);
    for (let i = i0; i < c.length; i++) {
      const u = i / SR, n = r() * 2 - 1, e = smooth((u - 2.6) / 0.7) * (1 - smooth((u - 5.2) / 0.4));
      if ((i & 15) === 0) { h.set(3000 + 350 * wobble(u), 0.9); sing.set(1350 + 130 * (u - 2.6), 9); }
      c[i] += e * (h.run(n) * 0.075 + sing.run(n) * 0.09);
    }
  }
  clunk(5.42, 0.1, 1.3);
  return finish([L, R], 0.21, 0.9, 0.1);
}

/** Every name audio.oneShot() knows. */
export const PUBLIC_SHOTS = Object.keys(SHOTS);
