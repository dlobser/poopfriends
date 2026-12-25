// Every short sound, rendered to samples. Each function takes (r, wet) and returns an array of channels
// (one or two) at the SR of dsp.js. The dice are thrown inside, so call it again for another take.
import { SR, Svf, TAU, buf, bubble, burst, clamp, drop, drive, each, finish, glide, lerp, mix, noise, pulse, rand, smooth, sweep, wander } from './dsp.js';
import { renderFart } from './fart.js';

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

  swat(r) {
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

  shutter(r) {
    const out = buf(0.2), hit = (t, a) => {
      burst(out, t, a, 0.0004, 0.003, r);
      for (const f of [820, 1480, 2350]) drop(out, t, f * rand(r, 0.96, 1.04), f * 0.95, 0.02, 0.0045, a * 0.35);
      drop(out, t, 260, 180, 0.02, 0.01, a * 0.6);
    };
    hit(0, 0.9); hit(0.022, 0.35); hit(rand(r, 0.085, 0.1), 0.8);
    return finish(out, 0.13, 0.8);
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

  zap(r) {
    const dur = 0.32, out = buf(dur), rough = wander(r, 90, dur);
    let ph = 0;
    each(out, (i, t) => {
      ph += glide(620, 85, t / 0.2) * (1 + 0.25 * rough(t)) / SR;
      const s = 2 * (ph % 1) - 1;
      return s * Math.exp(-t / 0.075) * (0.65 + 0.35 * rough(t)) * Math.min(1, t / 0.003);
    });
    sweep(out, 'lp', (t) => glide(3200, 600, t / 0.22), 1.4);
    drop(out, 0.015, 1568, 1568, 1, 0.07, 0.25); // a hint of microwave ping
    bubble(out, 0.13, 380, 0.45, 1.3, 1.8);      // and what it did to the contents
    return finish(out, 0.14, 0.7, 0.04);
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

  buzzby(r) {
    const dur = rand(r, 0.8, 1.25), out = buf(dur), mid = rand(r, 0.42, 0.56) * dur, v = rand(r, 0.055, 0.1);
    const jit = wander(r, 26, dur), slow = wander(r, 6, dur);
    let ph = 0;
    each(out, (i, t) => {
      const u = (t - mid) / (dur * 0.16), d = 1 / Math.sqrt(1 + u * u); // distance -> loudness, doppler from approach speed
      ph += TAU * 196 * (1 - v * u * d + 0.02 * jit(t) + 0.03 * slow(t)) / SR;
      return wing(ph) * (Math.pow(d, 1.7) - 0.03) * (0.85 + 0.15 * jit(t));
    });
    return finish(out, 0.1, 0.6, 0.12);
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

  /** Microwave's "done". */
  ding() {
    const out = buf(1.3);
    drop(out, 0, 1318, 1318, 1, 0.32, 1);
    drop(out, 0, 1318 * 2.74, 1318 * 2.74, 1, 0.06, 0.18);
    drop(out, 0, 1323, 1323, 1, 0.28, 0.4);
    return finish(out, 0.09, 0.5, 0.2);
  },

  flush,
};

/** One wing beat. Both strokes push air, so the second harmonic is as loud as the first. */
export function wing(ph) {
  return Math.sin(ph) + 0.95 * Math.sin(2 * ph + 0.6) + 0.55 * Math.sin(3 * ph + 1.9) + 0.42 * Math.sin(4 * ph + 0.4) +
    0.26 * Math.sin(5 * ph + 2.2) + 0.2 * Math.sin(6 * ph) + 0.12 * Math.sin(7 * ph + 1) + 0.09 * Math.sin(8 * ph + 3) + 0.05 * Math.sin(10 * ph);
}

/** The long one. The painting is gone at 2.2 s (main.js): the pull has to peak just before and the
 *  bowl has to swallow just after. Then the cistern fills quietly. */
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

/** The loops' tails and the sim layer use names of their own; these are the ones other modules may ask for. */
export const PUBLIC_SHOTS = ['plop', 'splat', 'squish', 'drip', 'pellet', 'toot', 'fart', 'pop', 'flush', 'rumble', 'wipe',
  'swat', 'sparkle', 'bubble', 'boing', 'shutter', 'click', 'tick', 'whoosh', 'zap', 'buzzby', 'stick'];
