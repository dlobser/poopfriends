// Brown Belt's band (poobelt/js/audio/score.js says what is played on a step, kit.js makes the instruments), played here by a plain mixer instead of the page:
// the same loudness and place for everybody as in band.js. The arrangement goes through what the fight does to the tune: rounds, heat, a Code Brown, the last ten seconds.
import { readFileSync } from 'node:fs';
const DIR = new URL('../../poobelt/js/audio/', import.meta.url);
const HELD = new Set(['bass', 'pluck', 'horn', 'toot']), FORM = ['A', 'B', 'A2', 'C', 'B2', 'D', 'B', 'C', 'B2'], ALL = null;
export async function make(t) {
  const [{ KIT, pick }, S, { SR, rngFrom }] = await Promise.all(['kit.js', 'score.js', 'dsp.js'].map((f) => import(new URL(f, DIR).href))), MIX = Function('return ' + /const MIX = (\{.*?\});/s.exec(readFileSync(new URL('band.js', DIR), 'utf8'))[1])();
  const kit = new Map(), clip = (n) => { if (!kit.has(n)) { let h = 7; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; const x = KIT[n](rngFrom(h)); kit.set(n, Array.isArray(x) ? x[0] : x); } return kit.get(n); }, luck = rngFrom(12345);
  const notes = [], marks = []; let at = .1;
  const note = (sec, inst, midi, len, vel) => notes.push([sec, inst, midi, len, vel]), fixed = new Set(['tom', 'conga', 'block']);
  /** n bars; each(i) -> { w, bar, bpm, key, only, no, steps, count } */
  const run = (what, unit, pass, n, each) => { const from = at; for (let i = 0; i < n; i++) { const b = each(i), beat = 15 / b.bpm; for (let s = b.from || 0; s < (b.steps || 16); s++) { const put = (inst, m, len, v) => { const name = inst.startsWith('wah') ? 'wah' : inst; if (b.only && !b.only.includes(name) || b.no && b.no.includes(name)) return; note(at + (s & 1 ? beat * .12 : 0), inst, m && !fixed.has(inst) ? m + (b.key || 0) : m, len * beat * .92, v * (.93 + .07 * luck())); }; if (b.count) S.countIn(put, s, b.count); else S.score(put, b.bar, s, b.w); at += beat; } } marks.push({ at: from, dur: at - from, what, unit, pass }); };
  const sting = (list, key = 0, g = 1, only) => { for (const [s, inst, m, len, v] of list) note(at + s, inst, m && inst !== 'tom' ? m + key : m, len, v * g); };
  const fight = (k, heat, o = {}) => (i) => ({ w: { mode: 'fight', heat, code: 0, round: 1, first: 0, since: 0, ...(o.w ? o.w(i) : {}) }, bar: k * 4 + i, bpm: S.BPM, key: o.key || 0, ...(o.each ? o.each(i) : {}) });
  if (t.plan === 'fight') {
    run('intro: bass, sticks, skins', 'A', 0, 8, (i) => fight(i > 3 ? 2 : 0, 0, { each: () => ({ only: i < 2 ? ['bass'] : i < 4 ? ['bass', 'hat', 'conga'] : ['bass', 'hat', 'kick', ...(i > 5 ? ['snare', 'tom', 'wah', 'chk'] : [])] }) })(i % 4)); run('hands, sticks, everybody in', 'count', 0, 1, () => ({ count: 1, steps: 14, bpm: S.BPM }));
    for (let k = 0; k < 9; k++) run('round 1, nobody dirty yet', FORM[k], 1, 4, fight(k, 0));
    run('dead even: heartbeat and a clock', 'even', 2, 4, (i) => ({ w: { mode: 'sudden', heat: i > 1 ? 2 : 0, code: 0, round: 2, first: 0 }, bar: i, bpm: S.BPM, key: 1 }));
    for (const k of [1, 2, 3, 4, 5, 6, 7, 8]) run('round 2, a half tone up, guitar and hands', FORM[k], 2, 4, fight(k, 1, { key: 1 }));
    run('breakdown', 'C', 2, 4, fight(3, 1, { key: 1, each: () => ({ only: ['bass', 'conga', 'horn', 'hat'] }) })); run('breakdown', 'B', 2, 4, fight(1, 1, { key: 1, each: (i) => ({ only: ['pluck', 'conga', 'wah', 'chk', ...(i > 1 ? ['bass', 'kick'] : [])] }) }));
    for (const k of [4, 5, 3]) run('round 3, everything on', FORM[k], 3, 4, fight(k, 2, { key: 2 }));
    run('a Code Brown winds up and goes off', 'A2', 3, 4, (i) => ({ ...fight(2, 2, { key: 2 })(i), w: { mode: 'fight', heat: 2, code: i < 2 ? 1 : 2, since: i * 5, round: 1, first: 0 } }));
    for (const k of [6, 7, 8]) run('round 3, everything on', FORM[k], 3, 4, fight(k, 2, { key: 2 }));
    run('the last ten seconds, two half tones up again', 'rush', 3, 12, (i) => ({ w: { mode: 'rush', heat: 2, code: 0, round: 3, first: 0 }, bar: i, bpm: S.BPM, key: 4 }));
    run('last time, thinning out', 'B2', 9, 4, (i) => ({ ...fight(8, 0, { key: 4 })(i), no: i < 2 ? ['toot'] : ['toot', 'snare', 'tom', 'open'], bpm: [S.BPM, 140, 130, 112][i] }));
    marks.push({ at, dur: 0, what: 'home: the hook in the major', unit: null, pass: 9 }); sting(S.STINGS.win, 4, 1.1); at += 4.6; sting([[0, 'gong', 0, 2.6, .5], [0, 'bass', 38, 1, .8], [0, 'kick', 0, .3, .8], ...[50, 57, 62, 66].map((m) => [0, 'horn', m, 1.2, .35]), ...[62, 66, 69, 74].map((m, i) => [i * .04, 'pluck', m, 2, .5])], 4);
  } else if (t.plan === 'calm') {
    const T = S.CALM, calm = (k, o = {}) => (i) => ({ w: { mode: 'calm' }, bar: k * 4 + i, bpm: T, ...o }), slow = (k, heat, o = {}) => (i) => ({ ...fight(k, heat)(i), bpm: T, ...o });
    run('intro', 'groove', 0, 8, (i) => ({ w: { mode: 'calm' }, bar: 4 + (i % 4), bpm: T, only: i < 2 ? ['bass'] : i < 4 ? ['bass', 'hat'] : i < 6 ? ['bass', 'hat', 'kick', 'conga'] : ALL }));
    run('through: wire, groove, toot', 'wire', 1, 4, calm(0)); run('through', 'groove', 1, 4, calm(1)); run('through', 'toot', 1, 4, calm(2));
    run('the fight\'s own sections, slow', 'A', 1, 4, slow(0, 0, { no: ['snare', 'gong'] })); run('slow', 'C', 1, 4, slow(3, 1, { no: ['snare', 'tom'] })); run('slow', 'B2', 1, 4, slow(4, 0, { no: ['snare', 'tom', 'open'] }));
    run('breakdown: the wire alone, then the bass', 'wire', 2, 4, (i) => ({ ...calm(0)(i), only: i < 2 ? ['pluck', 'block'] : ['pluck', 'block', 'bass'] })); run('groove', 'groove', 2, 4, calm(1, { no: ['kick'] }));
    run('slow', 'D', 1, 4, slow(5, 0, { no: ['snare'] })); run('slow', 'B', 1, 4, slow(1, 1)); run('slow', 'C', 2, 4, slow(3, 1)); run('slow', 'B2', 2, 4, slow(4, 1));
    run('toot over hands', 'toot', 2, 4, calm(2, { only: ['toot', 'conga', 'bass'] })); run('wire', 'wire', 2, 4, calm(0, { no: ['wah'] })); run('slow', 'A2', 1, 4, slow(2, 1)); run('slow', 'D', 2, 4, slow(5, 1)); run('slow', 'B', 2, 4, slow(6, 0));
    run('groove', 'groove', 2, 4, calm(1, { only: ['bass', 'conga', 'wah', 'hat'] })); run('everybody, slow', 'B2', 2, 4, slow(8, 2, { no: ['snare'] })); run('toot', 'toot', 2, 4, calm(2));
    run('last time', 'wire', 9, 4, calm(0)); run('thinning out', 'wire', 9, 4, (i) => ({ ...calm(0)(i), no: ['kick', 'hat', 'wah', ...(i > 1 ? ['conga', 'block'] : [])], bpm: [T, 96, 88, 74][i] }));
    marks.push({ at, dur: 0, what: 'home', unit: null, pass: 9 }); for (const [g, b] of [[1, 0], [.6, 2.6]]) sting([[b, 'bass', 38, 1.4, .8 * g], ...[62, 65, 69, 74].map((m, i) => [b + i * .05, 'pluck', m, 2, .6 * g]), ...[50, 57].map((m) => [b, 'horn', m, 1.2, .22 * g]), [b + .9, 'bell', b ? 86 : 81, .9, .3 * g]]);
  } else {
    const gap = 1.4, put = (what, list, len, key) => { marks.push({ at, dur: len, what, unit: null, pass: 1 }); sting(list, key); at += len + gap; };
    run('the start of a round', 'count', 1, 1, () => ({ count: 1, steps: 14, bpm: S.BPM })); at += gap; put('somebody is down', S.STINGS.down, .5); put('a poop power is back', S.LOADED[0], .9); put('the other one\'s', S.LOADED[1], .9); put('on the clock', S.STINGS.time, 1.4); put('covered', S.STINGS.covered, 2.6); put('dead even', S.STINGS.even, 2); put('the winner of it all', S.STINGS.win, 4);
  }
  const n = Math.ceil((at + 5) * SR), L = new Float32Array(n), R = new Float32Array(n);
  for (const [sec, inst, m, len, vel] of notes) {
    const [name, rate] = pick(inst, m && !/^(kick|snare|hat|open|gong|rise|chk)$/.test(inst) ? m : 0), x = clip(name), [g0, p] = MIX[inst.startsWith('wah') ? 'wah' : inst], a = (p + 1) * Math.PI / 4, gl = p ? Math.cos(a) * g0 * vel : g0 * vel * Math.SQRT1_2, gr = p ? Math.sin(a) * g0 * vel : gl, s0 = Math.round(sec * SR), hold = HELD.has(inst) ? len : Infinity, stop = Math.min((x.length - 1) / rate, (hold + .16) * SR);
    for (let i = 0; i < stop && s0 + i < n; i++) { const q = i * rate, k = q | 0, f = q - k, e = i / SR > hold ? Math.exp(-(i / SR - hold) / .025) : 1, y = (x[k] + (x[k + 1] - x[k]) * f) * e; L[s0 + i] += y * gl; R[s0 + i] += y * gr; }
  }
  const words = []; for (const k of marks) if (words.at(-1)?.what === k.what) words.at(-1).units.push(k.unit); else words.push({ what: k.what, units: k.unit ? [k.unit] : [] });
  const { trim } = await import('./encode.mjs'), c = trim([L, R], SR); return { chs: c.chs, rate: SR, cut: c.cut, marks, words: words.map((w) => w.what + (w.units.length ? ': ' + w.units.join(' ') : '')), loop: t.plan === 'fight' ? 36 * 60 / S.BPM * 4 : t.plan === 'calm' ? 12 * 60 / S.CALM * 4 : 0 };
}
