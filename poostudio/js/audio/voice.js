// The friends' voices: a buzz (the folds) rung through a mouth. Enough for "yay", "aww", "hnnng" and for babble, not for words.
// The throat is a copy of poofighter/js/audio/voice.js (speak) by way of the puzzle's; the pitches are the catalog's.
import { SR, Svf, TAU, buf, clamp, drop, each, finish, lerp, mix, noise, puff, rand, smooth, sweep, wander } from './dsp.js';
import { ANIMALS } from '../core/catalog.js';

export const WHO = Object.keys(ANIMALS);
/** size of the mouth (1 = a grown-up), and how rough the voice is */
const MOUTH = { rabbit: [1.24, .03], wombat: [1.02, .12], penguin: [1.18, .06], goose: [1.1, .16], cow: [.86, .1], hippo: [.78, .16], bird: [1.28, .05], elephant: [.72, .18] };
const semis = (n) => Math.pow(2, n / 12);
/** f0: the pitch the catalog gives (babble). For shouts and sobs, which go up an octave from there, the high ones start a little lower. */
const THROAT = WHO.map((id) => { const f0 = 261.63 * semis(+ANIMALS[id].voice || 0), [k, rasp] = MOUTH[id] || [1, .1]; return { f0: 250 * Math.pow(f0 / 250, .72), talk: f0, k, rasp }; });
const VOW = { a: [740, 1150, 2450], ae: [680, 1700, 2450], e: [530, 1800, 2480], i: [290, 2250, 2950], o: [560, 860, 2400], u: [320, 850, 2240], uh: [640, 1190, 2390], er: [490, 1330, 1750], m: [250, 950, 2100], ng: [280, 1500, 2300] };

export function speak(r, v, o) {
  const { dur, say } = o, out = buf(dur), n = out.length, slow = wander(r, 6, dur), rasp = o.rasp ?? v.rasp, F = [new Svf(), new Svf(), new Svf()];
  let ph = 0, last = 0, hit = 1, seg = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, k = t / dur, f = v.f0 * o.f(k) * (1 + 0.025 * slow(t) + (o.vib || 0) * Math.sin(TAU * 6 * t));
    if ((i & 15) === 0) {
      while (seg < say.length - 2 && k > say[seg + 1][0]) seg++;
      const [k0, v0] = say[seg], [k1, v1] = say[Math.min(seg + 1, say.length - 1)], m = k1 > k0 ? smooth((k - k0) / (k1 - k0)) : 1, A = VOW[v0], B = VOW[v1];
      F[0].set(Math.max(lerp(A[0], B[0], m) * v.k, f * 1.05), 5); F[1].set(lerp(A[1], B[1], m) * v.k, 8); F[2].set(Math.min(4000, lerp(A[2], B[2], m) * v.k), 8);
    }
    ph += f / SR; if (ph >= 1) { ph -= 1; hit += (1 + rasp * 1.4 * (r() - 0.5) - hit) * 0.7; }
    const flow = ph < 0.42 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.42) : ph < 0.7 ? 0.5 + 0.5 * Math.cos((ph - 0.42) / 0.28 * Math.PI) : 0;      // both ends of the closing are round
    const x = (flow - last) * SR / f * 0.18 * hit + (r() * 2 - 1) * (o.breath ?? 0.1) * (0.35 + 0.65 * flow); last = flow;
    for (const q of F) q.run(x);
    let y = F[0].bp - F[1].bp * 0.75 + F[2].bp * 0.4 + 0.12 * x;
    if (o.trill) y *= 1 - (o.trillDepth ?? 0.6) * (0.5 + 0.5 * Math.sin(TAU * o.trill * t));
    out[i] = y * Math.max(0, o.a(k));
  }
  return out;
}
const arch = (up, down) => (k) => smooth(k / up) * (1 - smooth((k - 1 + down) / down));
export const line = (...p) => (k) => { let i = 0; while (i < p.length - 2 && k > p[i + 1][0]) i++; return lerp(p[i][1], p[i + 1][1], smooth((k - p[i][0]) / (p[i + 1][0] - p[i][0]))); };
const j = (r, by = 0.07) => 1 + by * (r() * 2 - 1), T = (w) => THROAT[clamp(w | 0, 0, THROAT.length - 1)];


/** several goes of one voice after another: ha ha ha */
const run = (r, x, v, times, dur, f, say, o = {}) => times.forEach((t, i) => mix(x, speak(r, v, { dur: dur * rand(r, .92, 1.08), f: line([0, f(i) * 1.12], [1, f(i) * .86]), a: arch(.12, .6), say, breath: .28, ...o }), Math.pow(.96, i), t));

/* (r, who) -> channels */
export const VOICES = {
  /** "yaa-HAAY" */
  cheer(r, w) {
    const p = j(r), v = T(w), x = buf(1);
    mix(x, speak(r, v, { dur: .22, f: line([0, 1.1 * p], [1, 1.45 * p]), a: arch(.15, .35), say: [[0, 'i'], [.4, 'a'], [1, 'a']] }), .8);
    mix(x, speak(r, v, { dur: rand(r, .5, .62), f: line([0, 1.5 * p], [.2, 1.95 * p], [.7, 1.8 * p], [1, 1.45 * p]), a: arch(.1, .45), say: [[0, 'a'], [.45, 'ae'], [1, 'i']], vib: .015 }), 1, .2);
    return finish(x, .11, .58, .1);
  },
  /** "ohhh-nooo", downhill */
  groan(r, w) {
    const p = j(r); return finish(speak(r, T(w), { dur: rand(r, .75, .95), f: line([0, 1.35 * p], [.2, 1.4 * p], [.45, 1.08 * p], [1, .68 * p]), a: arch(.12, .45), say: [[0, 'a'], [.35, 'o'], [1, 'u']], breath: .16, vib: .012 }), .1, .56, .1);
  },
  /** "hnnnng", going up, and an "ah" when it arrives */
  strain(r, w) {
    const p = j(r), v = T(w), x = buf(.98);
    mix(x, speak(r, v, { dur: .64, f: line([0, 1 * p], [.6, 1.22 * p], [1, 1.55 * p]), a: arch(.2, .2), say: [[0, 'm'], [.5, 'ng'], [1, 'ng']], breath: .2, trill: 19, trillDepth: .35 }), 1);
    mix(x, speak(r, v, { dur: .3, f: line([0, 1.45 * p], [1, .95 * p]), a: arch(.12, .7), say: [[0, 'a'], [1, 'uh']], breath: .4 }), .4, .65);
    return finish(x, .09, .52, .08);
  },
  /** done: "aaahhh", going down, very pleased */
  aah(r, w) {
    const p = j(r); return finish(speak(r, T(w), { dur: rand(r, .6, .72), f: line([0, 1.25 * p], [.18, 1.42 * p], [1, .82 * p]), a: arch(.14, .6), say: [[0, 'a'], [.6, 'a'], [1, 'uh']], breath: .34, vib: .01 }), .1, .52, .1);
  },
  /** "heh heh heh heh" that runs down and catches itself */
  laugh(r, w) {
    const p = j(r), x = buf(1.75), n = 7, t = []; let at = .01; for (let i = 0; i < n; i++) { t.push(at); at += .155 + .012 * i + rand(r, 0, .025); }
    run(r, x, T(w), t, .15, (i) => p * (1.5 - .07 * i + (i === 4 ? .28 : 0)), r() < .5 ? [[0, 'e'], [1, 'a']] : [[0, 'i'], [1, 'e']]); return finish(x, .1, .56, .1);
  },
  /** "wuh-huh-huuuh", wet */
  cry(r, w) {
    const p = j(r), v = T(w), x = buf(2.2); run(r, x, v, [.02, .24, .45], .19, (i) => p * (1.2 + .1 * i), [[0, 'u'], [1, 'uh']], { breath: .3 });
    mix(x, speak(r, v, { dur: 1.1, f: line([0, 1.35 * p], [.2, 1.72 * p], [.55, 1.45 * p], [1, .85 * p]), a: arch(.14, .5), say: [[0, 'u'], [.3, 'a'], [.7, 'uh'], [1, 'u']], breath: .2, vib: .035, trill: 7, trillDepth: .3 }), 1, .7); sniffs(r, x, 1.86, .22, .25); return finish(x, .095, .54, .12);
  },
  /** breath in, sharply, with a squeak in it */
  gasp(r, w) {
    const v = T(w), d = .42, x = noise(d, r), k = v.k; sweep(x, 'bp', (t) => 700 * k * Math.pow(3, t / d), 1.6); each(x, (i, t) => x[i] * smooth(t / .16) * (1 - smooth((t - .27) / .13)) * 2);
    mix(x, speak(r, v, { dur: .32, f: line([0, 1.1], [1, 1.9]), a: (q) => smooth(q / .5) * (1 - smooth((q - .7) / .3)), say: [[0, 'uh'], [1, 'a']], breath: .5 }), .45, .05); return finish(x, .085, .5, .08);
  },
  /** "grrrr" */
  grr(r, w) {
    const p = j(r) * .72; return finish(speak(r, T(w), { dur: rand(r, .9, 1.05), f: line([0, .9 * p], [.4, 1.15 * p], [1, .8 * p]), a: arch(.18, .35), say: [[0, 'er'], [.6, 'er'], [1, 'uh']], breath: .3, trill: 27, trillDepth: .75, rasp: .5 }), .085, .52, .12);
  },
  /** in through the nose, out with a whistle */
  snore(r, w) {
    const v = T(w), x = buf(2.3), a = noise(.95, r); sweep(a, 'bp', (t) => 300 * v.k + 260 * t, 2.2); each(a, (i, t) => a[i] * smooth(t / .4) * (1 - smooth((t - .75) / .2)) * (1 - .8 * Math.pow(.5 + .5 * Math.sin(TAU * (24 + 5 * t) * t), 2))); mix(x, a, 3);
    mix(x, speak(r, v, { dur: .9, f: line([0, .5], [1, .62]), a: arch(.4, .2), say: [[0, 'ng'], [1, 'er']], breath: .4, trill: 24, trillDepth: .7 }), .4);
    const b = noise(.9, r); sweep(b, 'bp', 760 * v.k, 1.4); each(b, (i, t) => b[i] * smooth(t / .15) * (1 - smooth((t - .25) / .65))); mix(x, b, .5, 1.2); let ph = 0; for (let i = 0; i < .75 * SR; i++) { const t = i / SR; ph += TAU * (1150 - 420 * t) / SR; x[Math.round(1.24 * SR) + i] += .2 * Math.sin(ph) * smooth(t / .12) * (1 - smooth((t - .3) / .45)); }
    return finish(x, .055, .42, .12);
  },
  /** snff, snff */
  sniff(r) { const x = buf(.72); sniffs(r, x, .01, .2, 1); sniffs(r, x, .3, .3, 1.1); return finish(x, .055, .4, .06); },
  /** "ow!" */
  ow(r, w) { const p = j(r); return finish(speak(r, T(w), { dur: rand(r, .32, .4), f: line([0, 1.4 * p], [.2, 1.85 * p], [1, .95 * p]), a: arch(.08, .6), say: [[0, 'a'], [.5, 'a'], [1, 'u']], breath: .14 }), .11, .58, .07); },
  /** "waaAAH!": the ground has gone */
  yelp(r, w) { const p = j(r); return finish(speak(r, T(w), { dur: rand(r, .55, .66), f: line([0, 1.1 * p], [.35, 2 * p], [1, 1.4 * p]), a: arch(.12, .4), say: [[0, 'u'], [.25, 'a'], [1, 'ae']], breath: .14, vib: .03 }), .1, .56, .1); },
  /** tickled: high and helpless */
  giggle(r, w) { const p = j(r), x = buf(1.05), t = [0, .1, .19, .29, .38, .48, .59, .7]; run(r, x, T(w), t, .105, (i) => p * (1.65 + .12 * Math.sin(i * 2.1)), [[0, 'i'], [1, 'e']], { breath: .2 }); return finish(x, .085, .5, .08); },
  /** "mmmm" */
  mmm(r, w) { const p = j(r); return finish(speak(r, T(w), { dur: rand(r, .6, .75), f: line([0, 1 * p], [.35, 1.35 * p], [1, .95 * p]), a: arch(.2, .5), say: [[0, 'm'], [.5, 'ng'], [1, 'm']], breath: .06, vib: .01 }), .065, .42, .1); },
  /** somebody turning something over: "hm-hmm" */
  hm(r, w) { const p = j(r, .04), x = buf(.8); mix(x, speak(r, T(w), { dur: .2, f: line([0, 1 * p], [1, 1.04 * p]), a: arch(.2, .5), say: [[0, 'm'], [1, 'm']], breath: .05 }), .8); mix(x, speak(r, T(w), { dur: .45, f: line([0, 1.18 * p], [.4, 1.3 * p], [1, 1.22 * p]), a: arch(.18, .6), say: [[0, 'm'], [1, 'ng']], breath: .05 }), .9, .26); return finish(x, .04, .32, .1); },
  /** "ugh" */
  effort(r, w) { const p = j(r); return finish(speak(r, T(w), { dur: rand(r, .2, .26), f: line([0, 1.15 * p], [1, .85 * p]), a: arch(.1, .6), say: [[0, 'uh'], [1, 'm']], breath: .22 }), .08, .48, .06); },
};
function sniffs(r, x, t, d, a) { const n = noise(d, r); sweep(n, 'bp', (s) => 1050 + 900 * s / d, 1.5); each(n, (i, s) => n[i] * smooth(s / (d * .5)) * (1 - smooth((s - d * .7) / (d * .3)))); mix(x, n, a, t); }

// ---------------------------------------------------------------- babble: one syllable of nothing in particular, at the pitch in the catalog
/** how a syllable starts and what it opens into. b d g: a tiny soft knock first; the rest glide. */
const SYL = [['b', 'uh', 'a'], ['m', 'm', 'o'], ['w', 'u', 'a'], ['y', 'i', 'e'], ['n', 'ng', 'i'], ['d', 'e', 'uh'], ['l', 'er', 'a'], ['b', 'o', 'u'], ['g', 'uh', 'o'], ['m', 'm', 'i'], ['w', 'u', 'e'], ['p', 'a', 'uh']];
const LA = [['l', 'er', 'a'], ['d', 'uh', 'u'], ['n', 'ng', 'a'], ['l', 'er', 'o'], ['m', 'm', 'a'], ['d', 'uh', 'i']];
/** how: 0 say, 1 shout, 2 whisper, 3 sing */
function syllable(r, w, take = 0, how = 0) {
  const v = T(w), list = how === 3 ? LA : SYL, [c, a, b] = list[take % list.length], dur = [rand(r, .125, .165), rand(r, .17, .21), rand(r, .12, .16), .34][how], x = buf(dur + .04), fold = { ...v, f0: v.talk };
  if (how === 2) {          // whisper: the mouth without the folds
    const n = noise(dur, r), A = VOW[a], B = VOW[b], p = sweep(n.slice(), 'bp', (t) => lerp(A[0], B[0], smooth(t / dur * 1.6)) * v.k, 3), q = sweep(n.slice(), 'bp', (t) => lerp(A[1], B[1], smooth(t / dur * 1.6)) * v.k, 4); mix(x, p, 1, .01); mix(x, q, .7, .01); const e = arch(.25, .6); each(x, (i, t) => x[i] * e(clamp((t - .01) / dur, 0, 1))); return finish(x, .032, .24, .04);
  }
  const f = how === 3 ? line([0, .985], [.12, 1], [1, 1]) : how === 1 ? line([0, .95], [.3, 1.07], [1, .92]) : line([0, .97], [.35, 1.03], [1, .95]), e = how === 3 ? arch(.1, .35) : arch(c === 'm' || c === 'n' || c === 'w' ? .22 : .13, .55);
  const y = speak(r, fold, { dur, f, a: e, say: [[0, a], [how === 3 ? .16 : .34, b], [1, b]], breath: how === 1 ? .07 : .05, vib: how === 3 ? .009 : 0, rasp: v.rasp * (how === 1 ? .8 : .45) });
  sweep(y, 'lp', (how === 1 ? 4200 : how === 3 ? 3000 : 2800), .7); mix(x, y, 1, .012);
  // the round part: a plain tone along with the buzz, as if hummed into a jug
  let ph = 0, top = 1e-6; const hum = (how === 1 ? .5 : 1) * lerp(.18, .45, clamp((v.talk - 130) / 300, 0, 1)); for (const q of y) top = Math.max(top, Math.abs(q)); for (let i = 0; i < y.length; i++) { const k = i / y.length; ph += TAU * v.talk * f(k) / SR; x[i + 576] += top * hum * Math.sin(ph) * e(k); }
  if ('bdgp'.includes(c)) { const h = { b: 260, d: 520, g: 380, p: 330 }[c] * v.k; drop(x, .004, h, h * .6, .02, .012, top * .5, .004); puff(x, r, .004, top * .35, .004, .007, h * 3, h * 2, .8); }
  return finish(x, [.062, .1, 0, .07][how], [.4, .54, 0, .42][how], [.05, .06, 0, .1][how]);
}
export const BABBLE = { say: [(r, w, t) => syllable(r, w, t, 0), SYL.length, WHO.length], shout: [(r, w, t) => syllable(r, w, t, 1), 8, WHO.length], whisper: [(r, w, t) => syllable(r, w, t, 2), 8, WHO.length], sing: [(r, w, t) => syllable(r, w, t, 3), LA.length, WHO.length] };

/** a room full of them: n throats saying the same thing, not quite together. make(r, v, i) -> samples; spread: seconds. Two channels. */
export function crowd(r, dur, n, spread, make) {
  const L = buf(dur), R = buf(dur); for (let i = 0; i < n; i++) { const v = { f0: 118 * Math.pow(3, r()), k: rand(r, .85, 1.2), rasp: rand(r, .03, .2) }, x = make(r, v, i), p = rand(r, .15, .85), t = r() * spread, a = rand(r, .6, 1); mix(L, x, a * Math.cos(p * Math.PI / 2), t); mix(R, x, a * Math.sin(p * Math.PI / 2), t); }
  return [L, R];
}
export { arch };
