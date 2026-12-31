// Copied from poopainter/js/audio/fart.js; cavity() is exported as well, for the toots that are played as notes.
// Farts. Recordings of real ones look nothing like a synth tone: they are a string of separate sharp
// slaps (50 to 200 a second), each one ringing a resonance around 400 to 800 Hz for a few thousandths
// of a second, with a puff of air and near silence in between. The spacing wanders, every other slap is
// weaker, the thing chokes and restarts, and at the end the slaps come apart: plap, plap ... plap.
// So that is what is built here, slap by slap.
import { SR, Svf, TAU, buf, bubble, burst, clamp, drive, finish, gauss, lerp, pulse, rand, smooth, wander } from './dsp.js';

/** Write a train of slaps into `out` from t0 to t1. o:
 *   freq(t) slaps per second, amp(t) 0..1, jitter, sub 0..1 (every other slap weaker),
 *   breath 0..1 (air), choke 0..1 (how often it cuts out), wet 0..1, width (s), wrap
 *  Returns the time of the last slap. */
export function slaps(out, r, t0, t1, o) {
  const wrap = !!o.wrap;
  let t = t0, k = 0, last = t0, g = 1;
  let gateEnd = t0 + rand(r, 0.05, 0.25), open = true;
  while (t < t1) {
    const f = Math.max(12, o.freq(t));
    const T = 1 / f;
    if (t > gateEnd) {
      open = !open;
      if (open || r() > o.choke) { open = true; gateEnd = t + rand(r, 0.03, lerp(0.35, 0.1, o.choke)); }
      else {
        gateEnd = t + rand(r, 0.012, lerp(0.03, 0.09, o.wet));
        // it chokes on something wet
        if (r() < o.wet) bubble(out, t + rand(r, 0, 0.02), rand(r, 260, 900), 0.5 * rand(r, 0.4, 1), 0.55, 1.3, wrap);
      }
    }
    // the gate has soft edges: a couple of slaps to open or shut
    g += ((open ? 1 : 0.05) - g) * 0.55;
    const alt = (k & 1) ? 1 - o.sub : 1;
    const a = o.amp(t) * g * alt * clamp(1 + 0.22 * gauss(r), 0.25, 1.7);
    if (a > 0.004) {
      const w = Math.min(o.width * rand(r, 0.75, 1.35), T * 0.7);
      pulse(out, t, a, w, wrap);
      // air: a puff that starts just before the slap and trails after it
      const b = a * o.breath * 1.5;
      if (b > 0.004) burst(out, Math.max(0, t - 0.0012), b, 0.0012, Math.min(0.0045, T * 0.35) * rand(r, 0.6, 1.4), r, wrap);
      // spit: flecks thrown off by wet slaps
      if (o.wet > 0.2 && r() < o.wet * 0.3) bubble(out, t + r() * T, rand(r, 500, 2200), a * 0.35 * o.wet * r(), 0.8, 1, wrap);
      last = t;
    }
    t += Math.max(0.0015, T * (1 + o.jitter * gauss(r)));
    k++;
  }
  return last;
}

/** Ring the slaps through three moving cavities plus a little of the raw source. */
export function cavity(src, tone, wob, squeakAt, extra) {
  const a = new Svf(), b = new Svf(), c = new Svf(), low = new Svf(700, 0.7), out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) {
    if ((i & 15) === 0) {
      const t = i / SR, m = 1 + 0.22 * wob(t) + (squeakAt >= 0 ? extra * smooth((t - squeakAt) / 0.15) : 0);
      a.set(tone.f1 * m, tone.q1);
      b.set(tone.f2 * (1 + (m - 1) * 0.7), 5);
      c.set(tone.f3 * (1 + (m - 1) * 0.3), 3.5);
    }
    const x = src[i];
    low.run(x);
    out[i] = a.run(x) * 1.0 + b.run(x) * tone.g2 + c.run(x) * tone.g3 + low.lp * 0.25 + x * 0.32;
  }
  return out;
}

/** One whole fart. size 0..1 (toot .. ripper), wet 0..1. Everything else is dealt by the dice. */
export function renderFart(r, { size = 0.6, wet = 0.4 } = {}) {
  const kind = r();
  const squeaker = size < 0.75 && kind < lerp(0.3, 0.1, wet); // tight, high, desperate
  const dur = size < 0.3 ? rand(r, 0.1, 0.32) : lerp(0.35, 1.9, size) * rand(r, 0.6, 1.25);
  const f0 = squeaker ? rand(r, 170, 300) : lerp(rand(r, 85, 150), rand(r, 55, 105), size * 0.8 + wet * 0.2);
  const sag = squeaker ? rand(r, 0.8, 1.6) : rand(r, 0.5, 0.95);
  const ending = squeaker ? (r() < 0.5 ? 'blip' : 'squeak')
    : ['plaps', 'plaps', 'squeak', 'blip', 'cut', 'plaps'][Math.floor(r() * 6)];
  const sq = ending === 'squeak' ? Math.min(dur * 0.45, rand(r, 0.09, 0.3)) : 0;
  const tailRoom = 0.75;
  const src = buf(dur + tailRoom);
  const slow = wander(r, 2.2, dur + tailRoom), fast = wander(r, 9, dur + tailRoom), push = wander(r, 4, dur + tailRoom);
  const vib = rand(r, 0, 0.05), vr = rand(r, 5, 8);
  const up = rand(r, 2, 3.6);
  const strain = r() < 0.35 ? rand(r, 0.1, 0.35) : 0; // one hard push somewhere in the middle
  const strainAt = rand(r, 0.3, 0.8) * dur;
  const freq = (t) => {
    const k = clamp(t / dur, 0, 1);
    let f = f0 * lerp(1, sag, k * k * 0.5 + k * 0.5) * (1 + 0.14 * slow(t) + 0.05 * fast(t) + vib * Math.sin(TAU * vr * t));
    f *= 1 + strain * Math.exp(-(((t - strainAt) / 0.12) ** 2));
    f *= 1 - 0.25 * Math.exp(-t / 0.03); // gets going
    if (sq) f *= Math.pow(up, smooth((t - (dur - sq)) / sq));
    return f;
  };
  const amp = (t) => {
    const k = t / dur;
    let a = Math.min(1, 0.55 + t / 0.03) * (1 - 0.35 * k * k) * (0.85 + 0.25 * push(t));
    if (sq) a *= lerp(1, 0.4, smooth((t - (dur - sq)) / sq));
    return Math.max(0, a);
  };
  const o = {
    freq, amp, wet,
    jitter: squeaker ? 0.02 : lerp(0.035, 0.13, wet) * rand(r, 0.6, 1.3),
    sub: squeaker ? 0.1 : rand(r, 0, 0.6),
    breath: lerp(0.28, 0.6, r()) * (squeaker ? 0.6 : 1),
    choke: clamp(lerp(0.05, 0.85, wet) * rand(r, 0.5, 1.3), 0, 0.92) * (size < 0.3 ? 0.4 : 1),
    width: squeaker ? 0.0008 : lerp(0.0008, 0.0017, r()),
  };
  let end = slaps(src, r, 0.004, dur, o);

  if (ending === 'plaps') { // the last bits come one by one, slower and slower
    const n = 2 + Math.floor(r() * 4);
    let gap = 1.35 / Math.max(35, freq(dur)), t = end;
    for (let i = 0; i < n; i++) {
      t += gap; gap *= rand(r, 1.2, 1.65);
      const a = 0.8 * Math.pow(0.82, i) * rand(r, 0.6, 1.1);
      pulse(src, t, a, o.width * 1.1);
      burst(src, t, a * 0.4, 0.001, 0.006, r);
      if (r() < wet) bubble(src, t + 0.004, rand(r, 350, 900), a * 0.5, 0.55, 1.2);
    }
    end = t;
  } else if (ending === 'blip') { // you thought it was over
    const t = end + rand(r, 0.07, 0.24), d = rand(r, 0.03, 0.09), fb = freq(dur * 0.9) * rand(r, 1.1, 1.8);
    end = slaps(src, r, t, t + d, { ...o, choke: 0, freq: (u) => fb * lerp(1, 1.35, (u - t) / d), amp: () => 0.6 });
  }
  if (wet > 0.3) { // aftermath
    const n = Math.floor(r() * 5 * wet);
    for (let i = 0; i < n; i++) bubble(src, end + rand(r, 0.02, 0.22), rand(r, 300, 1100), rand(r, 0.1, 0.35), 0.55, 1.2);
  }

  const tone = {
    f1: (squeaker ? rand(r, 620, 950) : lerp(rand(r, 430, 720), rand(r, 330, 560), size)),
    q1: rand(r, 2.4, 4.6), f2: rand(r, 1050, 1750), f3: rand(r, 2500, 3600),
    g2: rand(r, 0.7, 1.3), g3: rand(r, 0.6, 1.3),
  };
  const out = cavity(src, tone, wander(r, 5, dur + tailRoom), sq ? dur - sq : -1, 0.7);
  drive(out, 1.3);
  const n = Math.min(out.length, Math.round((end + 0.16) * SR));
  return finish(out.slice(0, n), 0.2, 0.9, 0.05);
}

/** Raw slaps for the held-down loops: no cavity (the live filters do that), steady `base` pitch that
 *  playbackRate then plays. style: 'dry' (strained, creaky), 'wet' (chokes and spits), 'tone' (the Fart Brush). */
export function renderReed(r, sec, base, style) {
  const out = buf(sec), slow = wander(r, 1.5, sec, true), fast = wander(r, 8, sec, true), push = wander(r, 3, sec, true);
  const o = {
    dry: { jitter: 0.045, sub: 0.38, breath: 0.3, choke: 0.18, wet: 0, width: 0.0015, dep: 0.1 },
    wet: { jitter: 0.12, sub: 0.3, breath: 0.42, choke: 0.72, wet: 0.9, width: 0.0019, dep: 0.16 },
    tone: { jitter: 0.012, sub: 0.07, breath: 0.42, choke: 0.03, wet: 0.05, width: 0.0022, dep: 0.03 },
  }[style];
  slaps(out, r, 0, sec, {
    ...o, wrap: true,
    freq: (t) => base * (1 + o.dep * slow(t) + o.dep * 0.4 * fast(t)),
    amp: (t) => 0.85 + 0.25 * push(t),
  });
  return out;
}
