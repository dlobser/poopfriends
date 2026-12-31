// The small games' music (poodrain, poohockey, poowho, pootube, poopigeon, poosnake, poopatrol): notes in js/audio/tunes.js, rendered by the game's
// own renderTune(). It only knows one loop, so a copy of the module is loaded with a few hooks added (who plays when, a clock that can slow down, a
// last chord); every hook must find its line, or this stops: then the game's file has changed and the list below needs a look.
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const ROOT = new URL('../../', import.meta.url);
const HOOKS = [
  ["from './dsp.js'", (dir) => `from '${new URL('dsp.js', dir).href}'`],
  ['n = Math.round(S.beats * k * SR)', () => 'at_ = S.clock ? (b) => S.clock(b, k) : (b) => b * k, on_ = S.on || (() => true), n = Math.round(at_(S.beats) * SR)'],
  ['const drip = (t, f, len, a, pan) => {', () => 'const drip = (t, f, len, a, pan) => { if (S.dripGain) a *= S.dripGain;'],
  ['const pipe = (t, f, a, pan) => {', () => "const pipe = (t, f, a, pan) => { if (!on_('pipes', t)) return;"],
  ['const bass = (t, f, len, a) => voice(', () => "const bass = (t, f, len, a) => on_('bass', t) && voice("],
  ['of parse(S.tune)) drip(t * k,', () => 'of parse(S.tune)) drip(at_(t),'], ['of parse(S.reed)) reed(t * k,', () => 'of parse(S.reed)) reed(at_(t),'],
  ['{ drip(t * k, hz(x), d, .26, -.15); reed(t * k,', () => '{ drip(at_(t), hz(x), d, .26, -.15); reed(at_(t),'], ['const at = (t + b) * k,', () => 'const at = at_(t + b),'],
  [/if \(name === '(play|race)'\) \{ const h = at/, (dir, m) => `if (name === '${m[1]}' && on_('drums', at)) { const h = at`],
  ['if (!S.once) { for (const c of [L, R])', () => 'if (S.last) S.last({ voice, reed, drip, k, hz, CHORD, at: at_ }); if (!S.once) { for (const c of [L, R])'],
];
export async function loadTunes(game, scratch) {
  const file = new URL(`${game}/js/audio/tunes.js`, ROOT); let src = readFileSync(file, 'utf8');
  for (const [find, put] of HOOKS) { const m = typeof find === 'string' ? (src.split(find).length === 2 ? [find] : null) : find.exec(src); if (!m) throw new Error(`${game}/js/audio/tunes.js has changed: "${find}" is not there once`); src = src.replace(m[0], () => put(file, m)); }
  const tmp = join(scratch, `tunes-${game}-${Date.now()}.mjs`); writeFileSync(tmp, src + '\nexport { SR as RATE };\n'); try { return await import(pathToFileURL(tmp).href); } finally { rmSync(tmp, { force: true }); }
}
const LANES = ['tune', 'reed', 'both'];
/**
 * name: which score. block: beats in a phrase. home: the chord it comes to rest on. target: seconds.
 * A pass is every phrase in turn; a later pass changes who has the tune (drips, reed, both an octave apart) and who keeps quiet.
 */
export function arrangeTune(mod, name, { block = 32, home, target = 236 }) {
  const S = mod.SCORES[name], keep = { ...S }, k = 60 / S.bpm, src = Object.fromEntries([...LANES, 'chords'].map((l) => [l, mod.parse(S[l])])), N = S.beats / block, has = (b, l) => src[l].some(([t]) => t >= b * block && t < (b + 1) * block);
  const out = { tune: [], reed: [], both: [], chords: [] }, quiet = [], marks = []; let at = 0;
  const put = (b, what, { move = {}, no = '', mute = [], from = 0, to = block, drop = [] } = {}, pass = 1) => {
    for (const l of Object.keys(out)) for (const [t, d, x] of src[l]) { const u = t - b * block; if (u < from || u >= to || drop.includes(l)) continue; out[move[l] || l].push([at + u - from, Math.min(d, to - u), x]); }
    for (const p of no.split(' ').filter(Boolean)) quiet.push([p, at, at + to - from]); for (const [p, a, z] of mute) quiet.push([p, at + a, at + z]);
    marks.push({ beat: at, what, unit: 'ABCDEF'[b], dur: 0, len: to - from, pass, mask: [no && 'without ' + no, Object.keys(move).length && 'tune on ' + [...new Set(Object.values(move))].join('+'), drop.length && 'no tune', mute.length && 'one after another'].filter(Boolean).join(', ') }); at += to - from;
  };
  const wood = name === 'play' || name === 'race', q = block / 4;
  put(0, 'intro', { drop: LANES, mute: wood ? [['pipes', 0, q], ['drums', 0, 2 * q]] : [['pipes', 0, 2 * q]] }, 0);
  for (let b = 0; b < N; b++) put(b, 'through');
  const swap = (b) => (has(b, 'both') ? (has(b, 'reed') ? {} : { both: 'tune' }) : has(b, 'tune') && has(b, 'reed') ? { tune: 'reed', reed: 'tune' } : has(b, 'tune') ? { tune: 'reed' } : { reed: 'tune' }), full = (b) => (has(b, 'both') ? {} : has(b, 'tune') ? (has(b, 'reed') ? {} : { tune: 'both' }) : { reed: 'both' });
  const ways = [(b) => ({ no: wood ? 'drums bass' : 'bass', move: swap(b) }), (b) => ({ move: swap(b), no: 'pipes' }), (b) => ({ move: full(b), mute: wood ? [['drums', 0, 2 * q]] : [['bass', 0, 2 * q]] }), (b) => ({ drop: LANES, mute: [['pipes', 0, q]] }), (b) => ({ move: full(b) }), (b) => ({ move: swap(b), mute: [['bass', 0, 2 * q]] }), (b) => ({ no: wood ? 'drums' : 'pipes' }), (b) => ({ move: swap(b) }), (b) => ({ no: 'pipes', mute: [['bass', 0, q]] }), () => ({})];
  const total = Math.round(target / k), tag = block / 2 + 8, seen = new Set(); let n = 0;
  while (at + block * 2 + tag <= total + block / 2) { const b = n % N; let j = n; while (seen.has(`${b}/${j % ways.length}`) && j < n + ways.length) j++; seen.add(`${b}/${j % ways.length}`); const w = ways[j % ways.length](b); put(b, n === 0 ? 'breakdown' : 'again', w, 2 + Math.floor(n / N)); n++; }
  put(0, 'again', { move: full(0) }, 8); put(N - 1, 'last time', {}, 9);
  put(N - 1, 'thinning out', { from: block / 2, move: swap(N - 1), no: wood ? 'drums' : '', mute: [['pipes', q, 2 * q]] }, 9);
  const end = at, bar = S.bar || 4, slow = 2 * bar; at += 8;            // the last two bars slow down; then the chord
  const clock = (b, k1) => { if (b <= end - slow) return b * k1; const u = Math.min(b, end) - (end - slow), v = u / slow; return ((end - slow) + u * (1 + .22 * v)) * k1 + (b > end ? (b - end) * k1 * 1.45 : 0); };
  const text = (l) => { const ev = out[l].sort((a, b) => a[0] - b[0]); let t = 0, s = []; for (const [a, d, x] of ev) { if (a < t - 1e-9) throw new Error(`${name}: two notes at once in ${l} at ${a}`); if (a > t + 1e-9) s.push(`r:${a - t}`); s.push(`${x}:${d}`); t = a + d; } if (at - t > 1e-9) s.push(`r:${at - t}`); return s.join(' '); };
  Object.assign(S, { beats: at, tune: text('tune'), reed: text('reed'), both: text('both'), chords: text('chords'), clock, dripGain: 1,
    on: (p, sec) => !quiet.some(([w, a, z]) => w === p && sec >= clock(a, k) - 1e-6 && sec < clock(z, k) - 1e-6),
    last: ({ voice, reed, drip, hz, CHORD, k: k1, at: clk }) => {
      const [lo, , notes] = CHORD[home], P = notes.split(' ').map(hz), root = hz(lo), T = clk(end), b = k1 * 1.45, long = [[1, 1], [2, .3], [3, .12]], up = P.reduce((a, f) => (Math.abs(Math.log2(f / root) % 1) < .01 || Math.abs(Math.log2(f / root) % 1) > .99 ? f : a), P[0]);
      for (const [t, a] of [[0, .5], [4 * b, .36]]) { voice(T + t, root, 2.4, .3 * a, [[1, 1], [2, .5], [3, .22]], { att: .012, dec: .9, rel: .3 }); P.forEach((f, j) => voice(T + t + j * .03, f, 2.6, .1 * a, long, { att: .01, dec: .9, rel: .3, pan: -.4 + .4 * j })); }
      P.forEach((f, j) => reed(T, f, 3.4 * b / k1, name === 'title' ? .035 : .05, [-.2, .25, .05][j])); drip(T, up * 2, 2, .15, -.12); drip(T + 2 * b, up * 4 / (up > 500 ? 2 : 1), 1, .11, -.12); drip(T + 4 * b, up * 2, 2, .1, -.12);
    } });
  const chs = mod.renderTune(name), words = marks.map((m) => `${m.what}: ${m.unit}${m.mask ? ` (${m.mask})` : ''}`); for (const m of marks) { m.at = clock(m.beat, k); m.dur = clock(m.beat + m.len, k) - m.at; } marks.push({ at: clock(end, k), what: 'home', unit: null, dur: 0, pass: 9, mask: '' });
  for (const x of Object.keys(S)) delete S[x]; Object.assign(S, keep); return { chs, rate: mod.RATE, marks, words: [...words, 'home'], loop: keep.beats * k };
}
export const onceTune = (mod, name) => ({ chs: mod.renderTune(name), rate: mod.RATE, marks: [], words: ['as it is'], loop: 0 });
