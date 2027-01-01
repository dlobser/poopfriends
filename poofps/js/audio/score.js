// Reads the tunes (tunes.js) and says what is played on one step of one bar. Pure: no sound, no DOM; band.js plays it and dev/audio-test.mjs checks it.
//   compile(id) -> { id, steps (a bar), bars, step (seconds), swing, heat, slots, notes(put, bar, s) }
//   put(layer, instrument, midi note (a drum: half tones up or down), length in steps, loudness)     layer: 'base' | 'calm' | 'fight'
import { TUNES } from './tunes.js';
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, acc = (a) => (a === '#' ? 1 : a === 'b' ? -1 : 0);
export const pc = (n) => (STEP[n[0]] + acc(n[1]) + 12) % 12;
export const midi = (n) => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); if (!m) throw new Error('no such note: ' + n); return STEP[m[1]] + acc(m[2]) + 12 * (+m[3] + 1); };
/** one bar of a tune -> [[step, midi, length], ...] */
function bar(text, unit, steps, where) { const out = []; let t = 0; for (const w of text.trim().split(/\s+/)) { const [n, d] = w.split('/'), len = d ? +d : unit; if (n !== 'r') out.push([t, midi(n), len]); t += len; } if (t !== steps) throw new Error(`${where}: ${t} steps of ${steps}: ${text}`); return out; }

/** 'F#7' -> { root, notes: the intervals of it, minor } */
function chord(name) { const m = /^([A-G][#b]?)(m?)(7?)$/.exec(name); if (!m) throw new Error('no such chord: ' + name); const third = m[2] ? 3 : 4; return { name, root: pc(m[1]), minor: !!m[2], ivs: m[3] ? [0, third, 7, 10] : [0, third, 7] }; }
/** the chord's notes from the bottom up, turned so that they lie round `mid`, four of them */
function voice(c, mid) { let best = null; for (let inv = 0; inv < c.ivs.length; inv++) for (const o of [3, 4, 5]) { const l = []; for (let i = 0; i < 4; i++) { const k = inv + i; l.push(c.root + 12 * (o + 1) + c.ivs[k % c.ivs.length] + 12 * Math.floor(k / c.ivs.length)); } const off = Math.abs((l[0] + l[1] + l[2]) / 3 - mid); if (!best || off < best[0]) best = [off, l]; } return best[1]; }

const LOUD = { X: 1, x: .72, o: .46, ',': .24 }, KEYS = ['base', 'calm', 'fight'];
const strip = (s) => s.replace(/\s+/g, '');
/** a hit pattern -> [[loudness or 0] by step], one or two bars */
function hits(p, steps, where) { const s = strip(p); if (!s) return null; if (s.length !== steps && s.length !== 2 * steps) throw new Error(`${where}: ${s.length} steps: ${p}`); return [...s].map((c) => { if (c === '.' || c === '-') return 0; if (!(c in LOUD)) throw new Error(`${where}: ${c}?`); return LOUD[c]; }); }
/** how long a stroke at i is held: itself and the dashes after it */
const held = (s, i) => { let n = 1; while (s[i + n] === '-') n++; return n; };

/** where each voice likes to sit: the middle of a tune is moved there by whole octaves */
const SEAT = { bell: 77, pluck: 73, lead: 76, horn: 66, rude: 66, toot: 52 };
export const isDrum = (n) => !(n in SEAT) && !['bass', 'chop', 'pick', 'sub'].includes(n);

const made = new Map();
export function compile(id) {
  if (made.has(id)) return made.get(id); const T = TUNES[id]; if (!T) return null; const steps = T.steps || 16, beat = steps === 12 ? 3 : 4, scale = T.scale.split(' ').map(pc), S = {};
  const sectionOf = (n) => {
    if (S[n]) return S[n]; const X = T.sections[n]; if (!X) throw new Error(`${id}: no section ${n}`); let tune, chords;
    if (X.from) { const F = sectionOf(X.from); tune = F.tune.slice(); chords = F.chords; for (let b = 1; b <= 8; b++) if (X[b]) tune[b - 1] = bar(X[b], T.unit, steps, `${id} ${n} bar ${b}`); }
    else { tune = X.tune.split('|').map((t, b) => bar(t, T.unit, steps, `${id} ${n} bar ${b + 1}`)); chords = X.chords.split(' ').map((c) => c.split('/').map(chord)); }
    if (tune.length !== 8 || chords.length !== 8) throw new Error(`${id} ${n}: ${tune.length} bars, ${chords.length} chords`); const all = tune.flat(); return S[n] = { name: n, tune, chords, mean: all.reduce((a, q) => a + q[1] * q[2], 0) / all.reduce((a, q) => a + q[2], 0) };
  };
  const G = {}; for (const g in T.grooves) { const R = T.grooves[g], o = G[g] = { drums: [], bass: strip(R.bass), run: strip(R.run), arp: strip(R.arp), chop: hits(R.chop, steps, g + ' chop'), chopText: strip(R.chop), stab: hits(R.stab, steps, g + ' stab') }; for (const l of KEYS) for (const d in R[l]) o.drums.push([l, d, hits(R[l][d], steps, `${id} ${g} ${d}`)]); for (const k of ['bass', 'run', 'arp']) if (o[k] && o[k].length % steps) throw new Error(`${id} ${g} ${k}: ${o[k].length}`); }
  const slots = T.form.map((f) => { const [sec, calm, fight, g] = f.split(',').map((w) => w.trim()), [groove, duet] = g.split(/\s+/), X = sectionOf(sec); if (!G[groove]) throw new Error(`${id}: no groove ${groove}`); const seat = (w) => (w === '-' ? 0 : 12 * Math.round((SEAT[w] - X.mean) / 12)); return { sec, X, calm, fight, groove: G[groove], grooveName: groove, duet: !!duet, up: { [calm]: seat(calm), [fight]: seat(fight) } }; });
  const bars = slots.length * 8, at = (b) => { b = (b + bars) % bars; return slots[b >> 3].X.chords[b & 7]; }, inScale = (p) => scale.includes((p + 120) % 12);
  const low = (c) => { let r = c.root + 24; while (r < 28) r += 12; return r; };                     // the bass: from the low E up to the D sharp above
  const under = (r) => (inScale(r - 1) ? r - 1 : r - 2);
  function bassLine(put, layer, line, b, s, c, next, inst, v) {
    if (!line) return; const two = line.length > steps ? (b & 1) * steps : 0, i = two + s, k = line[i]; if (k === '.' || k === '-') return; const r = low(c), third = c.minor ? 3 : 4, sev = inScale(r + 10) ? 10 : inScale(r + 11) ? 11 : 12;
    const m = k === '1' ? r : k === '3' ? r + third : k === '5' ? r + 7 : k === '7' ? r + sev : k === '8' ? r + 12 : k === 'a' ? under(low(next)) : NaN; if (!Number.isFinite(m)) throw new Error(`${id}: bass ${k}?`);
    put(layer, inst, m, Math.max(1.5, held(line.slice(two, two + steps), s)), v * (s % beat ? .86 : 1));
  }
  const chopAt = new Map(), voiced = (c, mid) => { const k = c.name + mid; if (!chopAt.has(k)) chopAt.set(k, voice(c, mid)); return chopAt.get(k); };
  const C = {
    id, T, steps, beat, bars, slots, sections: S, scale, step: 60 / T.bpm / beat, swing: T.swing || 0, heat: T.heat, seconds: bars * steps * 60 / T.bpm / beat,
    notes(put, b, s) {
      b %= bars; const Q = slots[b >> 3], X = Q.X, g = Q.groove, i = b & 7, cs = X.chords[i], half = cs.length > 1 && s >= steps / 2, c = half ? cs[1] : cs[0], next = cs.length > 1 && !half ? cs[1] : at(b + 1)[0], fill = i === 7 && s >= steps - beat;
      for (const [layer, d, p] of g.drums) { const v = p[(p.length > steps ? (b & 1) * steps : 0) + s]; if (v && !(fill && layer === 'fight' && (d === 'snare' || d === 'tom' || d === 'clap'))) put(layer, d, 0, 1, v); }
      if (fill && T.grooves[Q.grooveName].run) { const k = s - steps + beat; put('fight', k < 2 ? 'snare' : 'tom', k < 2 ? 0 : 6 - 3 * k, 1, .6 + .1 * k); } if (i === 0 && s === 0) put('fight', 'crash', 0, 8, .55);
      bassLine(put, g.run ? 'calm' : 'base', g.bass, b, s, c, next, 'bass', .88); bassLine(put, 'fight', g.run, b, s, c, next, 'bass', .92); if (g.run && s === 0) put('fight', 'sub', low(c) + 12, beat * 2, .5);
      if (g.chop) { const two = g.chop.length > steps ? (b & 1) * steps : 0, v = g.chop[two + s]; if (v) for (const m of voiced(c, 64).slice(0, 3)) put('base', 'chop', m, Math.max(1.6, held(g.chopText.slice(two, two + steps), s)), v * .62); }
      if (g.arp) { const k = g.arp[(g.arp.length > steps ? (b & 1) * steps : 0) + s]; if (k !== '.' && k !== '-') put('base', 'pick', voiced(c, 62)[+k - 1], 3, s % beat ? .5 : .62); }
      if (g.stab) { const v = g.stab[(g.stab.length > steps ? (b & 1) * steps : 0) + s]; if (v) for (const m of voiced(c, 61).slice(0, 3)) put('fight', 'horn', m, 1.4, v * .5); }
      for (const [t, m, len] of X.tune[i]) if (t === s) {
        const same = Q.calm === Q.fight, v = s % beat ? .86 : 1; if (Q.calm !== '-') put(same || Q.fight === '-' ? 'base' : 'calm', Q.calm, m + Q.up[Q.calm], len, v); if (Q.fight !== '-' && !same) put('fight', Q.fight, m + Q.up[Q.fight], len, v);
        if (Q.fight !== '-') { const d = Q.fight === 'pluck' || Q.calm === 'pluck' && same ? 'bell' : 'pluck', up = 12 * Math.round((SEAT[d] - X.mean) / 12); put('fight', d, m + up, len, .5 * v);        // somebody else has it too, quietly
          if (Q.duet) { const w = Q.fight === 'horn' ? 'rude' : 'horn', top = m + Q.up[Q.fight], l = voiced(c, 64).flatMap((n) => [n - 12, n, n + 12]).filter((n) => n <= top - 3 && n >= top - 10).sort((x, y) => x - y).pop(); if (l) put('fight', w, l, len, .5 * v); } }
      }
    },
  };
  made.set(id, C); return C;
}
/** which notes each instrument will be asked for: [instrument, midi] */
export function needs(id) { const C = compile(id), m = new Map(); if (C) for (let b = 0; b < C.bars; b++) for (let s = 0; s < C.steps; s++) C.notes((l, inst, n) => m.set(inst + '/' + n, [inst, n]), b, s); return [...m.values()]; }
