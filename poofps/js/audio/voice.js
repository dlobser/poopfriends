// The friends' voices: a buzz (the folds) rung through a mouth, and a shape for every cry. Short, sung or squeaked; no words.
// speak() is from The Runs (by way of Poop Dig, poodig/js/audio/voice.js); the throats and every cry here are this game's.
import { SR, Svf, TAU, bubble, buf, clamp, finish, lerp, mix, rand, smooth, wander } from './dsp.js';
/** f0: how high it talks, Hz. k: the size of its mouth (1 = a grown-up). rasp: how rough. */
export const THROAT = {
  rabbit: { f0: 520, k: 1.42, rasp: .03 }, penguin: { f0: 330, k: 1.2, rasp: .1 }, goose: { f0: 285, k: 1.06, rasp: .34 }, bird: { f0: 760, k: 1.5, rasp: .05 },
  cow: { f0: 148, k: .84, rasp: .1 }, wombat: { f0: 196, k: .98, rasp: .26 }, elephant: { f0: 236, k: .74, rasp: .2 }, hippo: { f0: 92, k: .7, rasp: .3 }, kengo: { f0: 245, k: 1.1, rasp: .08 },
};
const VOWELS = { a: [740, 1150, 2450], ae: [680, 1700, 2450], e: [530, 1800, 2480], i: [290, 2250, 2950], o: [560, 860, 2400], u: [320, 850, 2240], uh: [640, 1190, 2390], er: [490, 1330, 1750], m: [250, 950, 2100], ng: [280, 1500, 2300] };
function speak(r, v, o) {
  const { dur, say } = o, out = buf(dur), n = out.length, slow = wander(r, 6, dur), rasp = o.rasp ?? v.rasp, F = [new Svf(), new Svf(), new Svf()];
  let ph = 0, last = 0, hit = 1, seg = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, k = t / dur, f = v.f0 * o.f(k) * (1 + 0.025 * slow(t) + (o.vib || 0) * Math.sin(TAU * (o.vibrate || 6) * t));
    if ((i & 15) === 0) {
      while (seg < say.length - 2 && k > say[seg + 1][0]) seg++;
      const [k0, v0] = say[seg], [k1, v1] = say[Math.min(seg + 1, say.length - 1)], m = k1 > k0 ? smooth((k - k0) / (k1 - k0)) : 1, A = VOWELS[v0], B = VOWELS[v1];
      F[0].set(Math.max(lerp(A[0], B[0], m) * v.k, f * 1.05), 5); F[1].set(Math.max(lerp(A[1], B[1], m) * v.k, f * 1.6), 8); F[2].set(Math.min(4200, lerp(A[2], B[2], m) * v.k), 8);
    }
    ph += f / SR; if (ph >= 1) { ph -= 1; hit += (1 + rasp * 1.4 * (r() - 0.5) - hit) * 0.7; }
    const flow = ph < 0.42 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.42) : ph < 0.7 ? 0.5 + 0.5 * Math.cos((ph - 0.42) / 0.28 * Math.PI) : 0;
    const x = (flow - last) * SR / f * 0.18 * hit + (r() * 2 - 1) * (o.breath ?? 0.08) * (0.35 + 0.65 * flow); last = flow;
    for (const q of F) q.run(x);
    let y = F[0].bp - F[1].bp * 0.75 + F[2].bp * 0.4 + 0.12 * x;
    if (o.trill) y *= 1 - (o.trillDepth ?? 0.6) * (0.5 + 0.5 * Math.sin(TAU * o.trill * t));
    out[i] = y * Math.max(0, o.a(k));
  }
  return out;
}
const arch = (up, down) => (k) => smooth(k / up) * (1 - smooth((k - 1 + down) / down));
const line = (p) => (k) => { let i = 0; while (i < p.length - 2 && k > p[i + 1][0]) i++; return lerp(p[i][1], p[i + 1][1], smooth((k - p[i][0]) / (p[i + 1][0] - p[i][0]))); };

/* A cry is one or more syllables: [starts at, lasts, pitch along the way (1 = its own), vowels along the way, extras]. Places run 0..1 through the syllable. */
const up = (a, b) => [[0, a], [1, b]], arc = (a, b, c) => [[0, a], [.4, b], [1, c]], say = (...v) => v.map((x, i) => [v.length > 1 ? i / (v.length - 1) : 0, x]).concat(v.length > 1 ? [] : [[1, v[0]]]);
const CRY = {
  rabbit: {      // tiny and indignant: squeaks in twos and threes
    woke: [[0, .09, up(1, 1.5), say('i')], [.11, .16, up(1.25, 1.9), say('i', 'e')]], throw: [[0, .12, up(1.7, 1.15), say('i', 'a')]],
    hurt: [[0, .11, arc(1.4, 2, 1.5), say('e', 'i')]], flop: [[0, .1, up(1.9, 1.6), say('i')], [.12, .1, up(1.6, 1.3), say('i')], [.24, .3, up(1.35, .7), say('i', 'u'), { vib: .05, vibrate: 11 }]] },
  penguin: {     // a small brass band of one: "wak"
    woke: [[0, .1, up(.9, 1.15), say('uh', 'a'), { trill: 34 }], [.13, .2, arc(1.1, 1.45, 1.2), say('a', 'ae'), { trill: 34 }]], throw: [[0, .17, up(1, 1.5), say('u', 'a'), { trill: 30, trillDepth: .4 }]],
    hurt: [[0, .16, up(1.5, .95), say('ae', 'uh'), { trill: 38 }]], flop: [[0, .5, arc(1.35, 1.1, .55), say('a', 'o', 'u'), { trill: 24, vib: .03 }]] },
  goose: {       // honks: a crack in the middle of each
    woke: [[0, .22, [[0, .8], [.3, 1.35], [.36, 1.02], [1, .95]], say('ng', 'a', 'er')]], throw: [[0, .06, up(1, 1.3), say('er')], [.07, .14, up(1.45, 1.05), say('ae', 'er'), { breath: .5 }]],
    hurt: [[0, .17, [[0, 1.5], [.4, 1.55], [.46, 1.05], [1, .9]], say('ae', 'ng')]], flop: [[0, .2, arc(1, 1.4, 1), say('ng', 'a')], [.22, .38, [[0, 1.15], [.3, 1.05], [.36, .7], [1, .5]], say('a', 'o', 'er')]] },
  bird: {        // a whistle that has been sat on
    woke: [[0, .07, up(1, 1.6), say('i')], [.09, .07, up(1, 1.6), say('i')], [.18, .12, up(1.1, 1.9), say('i')]], throw: [[0, .2, up(1.9, .8), say('i', 'u')]],
    hurt: [[0, .13, arc(1.2, 1.8, 1), say('i', 'e'), { trill: 46, trillDepth: .8 }]], flop: [[0, .55, up(1.9, .42), say('i', 'e', 'u'), { vib: .06, vibrate: 13 }]] },
  cow: {         // takes its time
    woke: [[0, .42, arc(.85, 1.2, 1.05), say('m', 'u', 'u')]], throw: [[0, .3, up(.95, 1.4), say('m', 'o')]],
    hurt: [[0, .26, arc(1.3, 1.5, 1.05), say('m', 'ae', 'er')]], flop: [[0, .8, [[0, 1.2], [.2, 1.3], [.6, .95], [1, .6]], say('m', 'u', 'o', 'u'), { vib: .02 }]] },
  wombat: {      // grunts, from behind closed teeth
    woke: [[0, .12, up(1, .85), say('er', 'ng')], [.15, .16, up(1, 1.35), say('er', 'e')]], throw: [[0, .3, up(.8, 1.7), say('ng', 'er', 'a'), { trill: 21, trillDepth: .5 }]],
    hurt: [[0, .15, up(1.25, .8), say('uh', 'er'), { breath: .2 }]], flop: [[0, .16, up(1.3, 1), say('er')], [.18, .42, up(1.1, .5), say('uh', 'er', 'm'), { trill: 15, trillDepth: .5 }]] },
  elephant: {    // a trumpet, full of soup
    woke: [[0, .46, [[0, .9], [.2, 1.7], [.7, 1.85], [1, 1.5]], say('u', 'ae', 'e'), { trill: 27, trillDepth: .45 }]], throw: [[0, .24, up(1.1, 1.75), say('u', 'e'), { trill: 30, trillDepth: .5 }]],
    hurt: [[0, .26, arc(1.9, 1.6, 1.3), say('e', 'ae'), { trill: 36 }]], flop: [[0, .95, [[0, 1.7], [.15, 1.9], [.5, 1.2], [1, .45]], say('ae', 'a', 'u'), { trill: 18, trillDepth: .5, vib: .03 }]] },
  hippo: {       // the floor talks
    woke: [[0, .2, up(1.1, .9), say('o')], [.24, .2, up(1.1, .9), say('o')], [.48, .5, arc(1.2, 1.5, .8), say('a', 'a', 'o')]], throw: [[0, .36, up(.9, 1.6), say('m', 'a'), { trill: 16, trillDepth: .4 }]],
    hurt: [[0, .28, up(1.5, 1), say('a', 'uh')]], flop: [[0, .3, arc(1.3, 1.7, 1.4), say('a', 'ae')], [.34, 1.2, [[0, 1.5], [.3, 1.2], [1, .42]], say('o', 'a', 'u', 'm'), { trill: 9, trillDepth: .35, vib: .02 }]] },
};
export const WHO = Object.keys(CRY), MOODS = ['woke', 'throw', 'hurt', 'flop'];
/** loudness of each mood */
const LOUD = { woke: .11, throw: .085, hurt: .09, flop: .125 };
function cry(r, v, list, loud, tail) {
  const p = 1 + .07 * (r() * 2 - 1), q = 1 + .08 * (r() * 2 - 1), end = Math.max(...list.map(([t, d]) => t + d)) * q, o = buf(end + tail);
  for (const [t, d, f, s, x = {}] of list) { const bend = 1 + .05 * (r() * 2 - 1), F = line(f); mix(o, speak(r, v, { dur: d * q, f: (k) => F(k) * p * bend, a: arch(Math.min(.3, .014 / d + .05), .35), say: s, ...x }), 1, t * q); }
  return [o, end, loud];
}
/** (r, who) -> channels. A friend that flops ends with something wet. */
export const CRIES = Object.fromEntries(WHO.flatMap((w) => MOODS.map((m) => [`${w}_${m}`, (r) => {
  const [o, end, loud] = cry(r, THROAT[w], CRY[w][m], LOUD[m], m === 'flop' ? .12 : .03); if (m === 'flop') { let e = 0; for (const x of o) e = Math.max(e, Math.abs(x)); for (let i = 0; i < 3; i++) bubble(o, end - .05 + i * .04, clamp(THROAT[w].f0, 180, 420) * rand(r, .8, 1.5), e * .6, 1.2, 2); } return finish(o, loud, .62, .05);
}])));
/** Kengo himself. ouch: step 0 a nudge, 1 a good one. flop: "ohh-hh-hoo" */
export const KENGO = {
  ouch: (r, s) => finish(cry(r, THROAT.kengo, s ? [[0, .24, arc(1.3, 1.65, 1), say('a', 'ae', 'uh')]] : [[0, .13, up(1.35, 1), say('uh', 'er')]], 0, .02)[0], .1, .55, .05),
  flopped: (r) => cry(r, THROAT.kengo, [[0, .2, arc(1.4, 1.7, 1.4), say('o', 'a')], [.24, .2, up(1.35, 1.1), say('o')], [.48, .6, up(1.1, .55), say('o', 'u'), { vib: .03 }]], 0, .3)[0],
  cheer: (r) => cry(r, THROAT.kengo, [[0, .14, up(1.1, 1.4), say('i', 'a')], [.16, .42, arc(1.6, 2.1, 1.6), say('a', 'ae', 'i'), { vib: .02 }]], 0, .05)[0],
};
