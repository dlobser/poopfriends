// Throats. A buzz (the vocal folds) rung through three or four resonances (the mouth): enough for "ugh",
// "eww", a moo and a goose, not enough for words, which is the point.
//
// Every fighter gets its own throat from its weight in the catalog: light ones have short necks and high
// voices, the elephant rumbles.
import { CAST } from '../core/catalog.js';
import { SR, Svf, TAU, buf, bubble, burst, clamp, drive, finish, glide, lerp, mix, noise, pulse, rand, smooth, sweep, wander } from './dsp.js';

/** first three resonances of a grown-up saying it */
const VOWELS = {
  a: [740, 1150, 2450], ae: [680, 1700, 2450], e: [530, 1800, 2480], i: [290, 2250, 2950], o: [560, 860, 2400], u: [320, 850, 2240],
  uh: [640, 1190, 2390], er: [490, 1330, 1750], m: [250, 950, 2100], ng: [280, 1500, 2300],
};

const throats = CAST.map((c) => {
  const w = clamp(+c.weight || 1, 0.4, 3);
  return { f0: clamp(225 * Math.pow(w, -1.5), 74, 480), k: clamp(Math.pow(w, -0.5), 0.66, 1.3), rasp: clamp(0.08 + 0.16 * (w - 0.6), 0.05, 0.35) };
});
export const throatOf = (who) => throats[clamp(who | 0, 0, throats.length - 1)];
/** pitch of a fighter relative to a middling one, for the held loops */
export const pitchOf = (who) => clamp(throatOf(who).f0 / 190, 0.5, 2.1);

/** One noise from throat v = {f0, k (mouth size: 1 = human), rasp 0..1}. All curves get k = 0..1 through it.
 *  o: {dur, f(k) pitch multiplier, a(k) loudness, say: [[k, vowel], ...], breath 0..1, rasp, trill (Hz), trillDepth, bright} */
export function speak(r, v, o) {
  const { dur, say } = o, out = buf(dur), n = out.length;
  const slow = wander(r, 6, dur), fast = wander(r, 28, dur), rasp = o.rasp ?? v.rasp;
  const F = [new Svf(), new Svf(), new Svf(), new Svf()], bright = o.bright ?? 1;
  let ph = 0, last = 0, hit = 1, odd = 0, seg = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, k = t / dur;
    const f = v.f0 * o.f(k) * (1 + 0.035 * slow(t) + 0.012 * fast(t));
    if ((i & 15) === 0) {
      while (seg < say.length - 2 && k > say[seg + 1][0]) seg++;
      const [k0, v0] = say[seg], [k1, v1] = say[Math.min(seg + 1, say.length - 1)];
      const m = k1 > k0 ? smooth((k - k0) / (k1 - k0)) : 1, A = VOWELS[v0], B = VOWELS[v1];
      // a high voice opens its mouth so the first resonance stays above the note
      F[0].set(Math.max(lerp(A[0], B[0], m) * v.k, f * 1.08), 5);
      F[1].set(lerp(A[1], B[1], m) * v.k, 8);
      F[2].set(Math.min(4200, lerp(A[2], B[2], m) * v.k), 9);
      F[3].set(Math.min(5200, 3500 * v.k), 8);
    }
    ph += f / SR;
    if (ph >= 1) { ph -= 1; odd ^= 1; hit = clamp(1 + rasp * (0.9 * (r() * 2 - 1) - (odd ? 0.55 : 0)), 0.1, 1.8); }
    // the folds open slowly and snap shut; the snap is what rings the mouth
    const flow = ph < 0.42 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.42) : ph < 0.6 ? Math.cos((ph - 0.42) / 0.18 * Math.PI / 2) : 0;
    const snap = (flow - last) * SR / f * 0.18 * hit;
    last = flow;
    const x = snap + (r() * 2 - 1) * (o.breath ?? 0.12) * (0.35 + 0.65 * flow);
    for (const q of F) q.run(x);
    let y = F[0].bp - F[1].bp * 0.75 * bright + F[2].bp * 0.42 * bright - F[3].bp * 0.15 * bright + 0.12 * x;
    if (o.trill) y *= 1 - (o.trillDepth ?? 0.7) * (0.5 + 0.5 * Math.sin(TAU * o.trill * t));
    out[i] = y * Math.max(0, o.a(k));
  }
  return out;
}

/** quick in, gentle out */
const arch = (up, down) => (k) => smooth(k / up) * (1 - smooth((k - 1 + down) / down));
/** pitch through points [k, multiplier] */
const line = (...p) => (k) => {
  let i = 0;
  while (i < p.length - 2 && k > p[i + 1][0]) i++;
  return lerp(p[i][1], p[i + 1][1], smooth((k - p[i][0]) / (p[i + 1][0] - p[i][0])));
};
const j = (r, by = 0.12) => 1 + by * (r() * 2 - 1);

/* What a fighter can say. (r, wet, who) like every other shot, wet is ignored. */
export const VOICES = {
  /** short effort */
  grunt(r, _, who) {
    const p = j(r), x = speak(r, throatOf(who), { dur: rand(r, 0.13, 0.24), f: line([0, 1.05 * p], [0.3, 1.25 * p], [1, 0.85 * p]), a: arch(0.08, 0.5),
      say: r() < 0.5 ? [[0, 'er'], [1, 'uh']] : [[0, 'ng'], [0.4, 'uh'], [1, 'er']], breath: 0.2, rasp: 0.35 });
    return finish(x, 0.13, 0.7, 0.03);
  },
  /** letting go of a big one: "hnnGAH" */
  heave(r, _, who) {
    const p = j(r), x = speak(r, throatOf(who), { dur: rand(r, 0.32, 0.46), f: line([0, 1.05 * p], [0.35, 1.3 * p], [0.45, 1.75 * p], [1, 0.95 * p]),
      a: (k) => (k < 0.38 ? 0.35 * smooth(k / 0.05) : 1) * (1 - smooth((k - 0.6) / 0.4)), say: [[0, 'ng'], [0.36, 'ng'], [0.44, 'a'], [1, 'uh']], breath: 0.28, rasp: 0.35 });
    return finish(x, 0.17, 0.8, 0.04);
  },
  ugh(r, _, who) {
    const p = j(r), dur = rand(r, 0.24, 0.4), x = buf(dur + 0.08);
    mix(x, speak(r, throatOf(who), { dur, f: line([0, 1.15 * p], [0.25, 1.3 * p], [1, 0.72 * p]), a: arch(0.06, 0.25), say: [[0, 'uh'], [0.5, 'uh'], [1, 'er']], breath: 0.2 }));
    burst(x, dur - 0.01, 0.12, 0.002, 0.014, r); // the g
    return finish(x, 0.17, 0.8, 0.03);
  },
  eww(r, _, who) {
    const p = j(r), x = speak(r, throatOf(who), { dur: rand(r, 0.5, 0.85), f: line([0, 1.15 * p], [0.3, rand(r, 1.45, 1.8) * p], [0.65, 1.2 * p], [1, 0.8 * p]),
      a: arch(0.08, 0.4), say: [[0, 'i'], [0.25, 'i'], [0.6, 'u'], [1, 'u']], breath: 0.16 });
    return finish(x, 0.17, 0.8, 0.06);
  },
  /** tongue right out */
  bleh(r, _, who) {
    const p = j(r), x = speak(r, throatOf(who), { dur: rand(r, 0.45, 0.7), f: line([0, 1.25 * p], [0.3, 1.1 * p], [1, 0.7 * p]), a: arch(0.05, 0.35),
      say: [[0, 'e'], [0.3, 'ae'], [1, 'uh']], breath: 0.3, trill: rand(r, 21, 29), trillDepth: 0.75, rasp: 0.4 });
    const n = 4 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) bubble(x, 0.05 + r() * 0.35, rand(r, 400, 1100), rand(r, 0.03, 0.12), 0.6, 1.3);
    return finish(x, 0.17, 0.8, 0.05);
  },
  yelp(r, _, who) {
    const p = j(r, 0.18), x = speak(r, throatOf(who), { dur: rand(r, 0.17, 0.28), f: line([0, 1.3 * p], [0.35, 2.15 * p], [1, 1.3 * p]), a: arch(0.08, 0.4),
      say: [[0, 'i'], [0.3, 'ae'], [1, 'a']], breath: 0.14, rasp: 0.05 });
    return finish(x, 0.17, 0.8, 0.03);
  },
  ow(r, _, who) {
    const p = j(r), x = speak(r, throatOf(who), { dur: rand(r, 0.28, 0.45), f: line([0, 1.5 * p], [0.2, 1.75 * p], [1, 0.95 * p]), a: arch(0.05, 0.45),
      say: [[0, 'a'], [0.4, 'a'], [1, 'u']], breath: 0.14 });
    return finish(x, 0.17, 0.8, 0.04);
  },
  /** all of it, through a lot of poo */
  mmph(r, _, who) {
    const p = j(r), v = throatOf(who), n = 2 + Math.floor(r() * 2), one = rand(r, 0.14, 0.2), x = buf(n * one * 1.15 + 0.1);
    for (let i = 0; i < n; i++) mix(x, speak(r, v, { dur: one, f: line([0, 1.2 * p], [0.4, rand(r, 1.3, 1.7) * p], [1, p]), a: arch(0.15, 0.4), say: [[0, 'm'], [0.5, 'ng'], [1, 'm']], breath: 0.1 }), 1, i * one * 1.15);
    sweep(x, 'lp', 900 * Math.sqrt(v.k), 0.8);
    return finish(x, 0.15, 0.75, 0.04);
  },
  cough(r, _, who) {
    const v = throatOf(who), n = 2 + Math.floor(r() * 2), x = buf(0.2 * n + 0.15);
    for (let i = 0; i < n; i++) {
      const t = i * rand(r, 0.17, 0.21), a = 1 - 0.18 * i;
      mix(x, speak(r, v, { dur: rand(r, 0.11, 0.16), f: line([0, 1.5], [1, 0.85]), a: (k) => Math.min(1, k / 0.04) * (1 - k) ** 1.5, say: [[0, 'uh'], [1, 'er']], breath: 0.9, rasp: 0.6 }), a, t);
      burst(x, t, 0.35 * a, 0.001, 0.012, r);
    }
    return finish(x, 0.16, 0.8, 0.03);
  },
  /** breathing in, fast, in horror */
  gasp(r, _, who) {
    const v = throatOf(who), x = speak(r, { ...v, f0: v.f0 * 1.4 }, { dur: rand(r, 0.26, 0.36), f: line([0, 1], [1, 1.6]), a: (k) => smooth(k / 0.6) * (1 - smooth((k - 0.85) / 0.15)),
      say: [[0, 'u'], [1, 'ae']], breath: 1.6, rasp: 0.5 });
    return finish(x, 0.12, 0.7, 0.02);
  },
  /** that is better */
  ahh(r, _, who) {
    const p = j(r), x = speak(r, throatOf(who), { dur: rand(r, 0.6, 0.85), f: line([0, 1.15 * p], [0.2, 1.35 * p], [1, 0.75 * p]), a: arch(0.15, 0.7), say: [[0, 'a'], [0.7, 'a'], [1, 'uh']], breath: 0.5 });
    return finish(x, 0.13, 0.7, 0.08);
  },
  woohoo(r, _, who) {
    const p = j(r, 0.08), x = speak(r, throatOf(who), { dur: rand(r, 0.8, 1), f: line([0, 1.2 * p], [0.25, 1.9 * p], [0.45, 1.35 * p], [0.6, 2.2 * p], [1, 1.5 * p]),
      a: (k) => arch(0.05, 0.3)(k) * (1 - 0.85 * Math.exp(-(((k - 0.43) / 0.035) ** 2))), say: [[0, 'u'], [0.2, 'u'], [0.5, 'u'], [1, 'o']], breath: 0.14, rasp: 0.05 });
    return finish(x, 0.18, 0.8, 0.08);
  },
  aww(r, _, who) {
    const p = j(r, 0.08), x = speak(r, throatOf(who), { dur: rand(r, 0.8, 1.1), f: line([0, 1.35 * p], [0.25, 1.4 * p], [1, 0.65 * p]), a: arch(0.1, 0.5), say: [[0, 'a'], [0.4, 'o'], [1, 'u']], breath: 0.18 });
    return finish(x, 0.16, 0.8, 0.08);
  },
  wheee(r, _, who) {
    const p = j(r, 0.08), x = speak(r, throatOf(who), { dur: rand(r, 0.7, 0.95), f: line([0, 1.2 * p], [0.3, 2.1 * p], [0.8, 1.9 * p], [1, 1.5 * p]), a: arch(0.12, 0.3), say: [[0, 'u'], [0.2, 'i'], [1, 'i']], breath: 0.14, rasp: 0.05 });
    return finish(x, 0.15, 0.75, 0.08);
  },
  burp(r, _, who) {
    const v = throatOf(who), dur = rand(r, 0.28, 0.6), f = clamp(v.f0 * 0.55, 58, 150), w = wander(r, 9, dur);
    const x = speak(r, { f0: f, k: v.k, rasp: 0.6 }, { dur, f: (k) => (1.1 - 0.3 * k) * (1 + 0.25 * w(k * dur)), a: arch(0.05, 0.25), say: [[0, 'o'], [0.3, 'a'], [0.8, 'o'], [1, 'u']], breath: 0.4 });
    drive(x, 1.5);
    return finish(x, 0.18, 0.8, 0.03);
  },
};
export const VOICE_SHOTS = Object.keys(VOICES);

/* The animals themselves. */
export const CALLS = {
  /** A goose starts in the wrong register and breaks upward: "a-HONK". Reedy, hollow around 1 kHz. */
  honk(r) {
    const x = buf(0.86), v = { f0: rand(r, 385, 440), k: 1, rasp: 0.3 };
    const one = (at, dur, g) => {
      const y = buf(dur), brk = rand(r, 0.14, 0.2);
      let ph = 0, hit = 1, odd = 0;
      const w = wander(r, 14, dur), A = new Svf(1080, 4), B = new Svf(1900, 5), C = new Svf(3000, 5);
      for (let i = 0; i < y.length; i++) {
        const t = i / SR, k = t / dur;
        const f = v.f0 * (k < brk ? lerp(0.6, 0.68, k / brk) : lerp(1.06, 0.9, (k - brk) / (1 - brk))) * (1 + 0.02 * w(t));
        ph += f / SR;
        if (ph >= 1) { ph -= 1; odd ^= 1; hit = 1 + 0.16 * (r() * 2 - 1) - (odd ? 0.2 : 0); }
        const s = (ph < 0.3 ? Math.sin(Math.PI * ph / 0.3) : -0.35 * Math.sin(Math.PI * (ph - 0.3) / 0.7)) * hit + (r() * 2 - 1) * 0.1;
        if ((i & 15) === 0) { const m = 0.8 + 0.28 * smooth(k / 0.3) - 0.14 * smooth((k - 0.6) / 0.4); A.set(1080 * m, 4); B.set(1900 * m, 5); }
        A.run(s); B.run(s); C.run(s);
        y[i] = (A.bp * 1.5 - B.bp * 0.9 + C.bp * 1.6 + s * 0.2) * smooth(k / 0.05) * (1 - smooth((k - 0.72) / 0.28));
      }
      mix(x, y, g, at);
      return y;
    };
    one(0, rand(r, 0.1, 0.13), 0.5);
    const main = one(rand(r, 0.14, 0.17), rand(r, 0.36, 0.44), 1);
    for (const [d, g] of [[0.055, 0.2], [0.11, 0.13], [0.19, 0.07]]) mix(x, sweep(main.slice(), 'lp', 2200, 0.7), g, 0.16 + d); // it fills the room
    drive(x, 1.6);
    sweep(x, 'lp', 5000, 0.7);
    return finish(x, 0.25, 0.9, 0.08);
  },
  moo(r) {
    const p = j(r, 0.08), x = speak(r, { f0: 128 * p, k: 0.82, rasp: 0.18 }, { dur: rand(r, 0.95, 1.25), f: line([0, 0.85], [0.3, 1.15], [0.75, 1.25], [1, 0.85]),
      a: arch(0.12, 0.25), say: [[0, 'm'], [0.16, 'm'], [0.35, 'u'], [0.75, 'o'], [1, 'u']], breath: 0.12, bright: 1.2 });
    return finish(x, 0.18, 0.8, 0.08);
  },
  /** pigeon: "coo-ROOO-coo", the middle one rolled */
  coo(r) {
    const x = buf(0.95), f = rand(r, 400, 460);
    for (const [at, dur, up, trill] of [[0, 0.16, 0.92, 0], [0.2, 0.4, 1.12, 25], [0.66, 0.2, 0.88, 0]]) {
      mix(x, speak(r, { f0: f, k: 1, rasp: 0.03 }, { dur, f: line([0, up * 0.92], [0.4, up], [1, up * 0.9]), a: arch(0.2, 0.4), say: [[0, 'u'], [1, 'u']], breath: 0.15, trill, trillDepth: 0.6, bright: 0.5 }), 1, at);
    }
    return finish(x, 0.13, 0.7, 0.05);
  },
  /** elephant */
  trumpet(r) {
    const dur = rand(r, 0.85, 1.1), p = j(r, 0.07), w = wander(r, 17, dur);
    const x = speak(r, { f0: 350 * p, k: 1.15, rasp: 0.45 }, { dur, f: (k) => line([0, 0.75], [0.12, 1.25], [0.45, 1.55], [0.7, 1.4], [1, 0.95])(k) * (1 + 0.05 * w(k * dur)),
      a: arch(0.05, 0.3), say: [[0, 'o'], [0.2, 'ae'], [0.7, 'ae'], [1, 'o']], breath: 0.45, bright: 1.3 });
    drive(x, 1.8);
    sweep(x, 'lp', 4300, 0.7);
    return finish(x, 0.21, 0.85, 0.08);
  },
};
