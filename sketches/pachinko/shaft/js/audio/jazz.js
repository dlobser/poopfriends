// The music that answers. It knows the chords of every tune (the charts below are copied from what wrote the songs: angrypoop2/dev/audio-make-songs.mjs) and where the tune is now, so whatever it
// plays is in the key, over the chord of that moment, and on the beat. Plain arithmetic: no Web Audio, so dev/toy-bling.mjs plays it in node.
//   lick(now, n)      a good thing, the n-th of its run: the next note up. At once if the beat is now; else a quick grace note now and the note itself on the next sixteenth
//   fill(now, size)   1: at three (four notes up, one stab, brushes); 2: at the most (walking bass, two stabs, a run on the vibraphone, drums)
//   end(now, n)       the run is over: two soft notes down to the chord
//   turn(now)         a turnaround, a bar long: bass, horns, a line down and up that lands on the next bar
//   due(now, play)    called every frame: play(sound, { step, rate, gain, pan, delay }) for what comes in the next moment. What is further off waits here and not in the engine, so it takes nobody's voice
import { BASS, STAB, VIBE } from './toysounds.js';

/* per: how many eighths (`tempo` a minute) in a bar. Written in C, like the songs; `key` (music.js TUNES) moves it. One chord a bar */
const CHART = {
  title: { tempo: 244, per: 8, a: 'C F C G C F G C', b: 'F C Dm G Em Am Dm G', c: 'C Am Dm G C Am F G', order: 'aabcaa' },
  bathroom: { tempo: 236, per: 8, a: 'C Am Dm G C F G C', b: 'F Em Dm C F G Am G', c: 'C F C G Am Em F G', order: 'aabaca' },
  kitchen: { tempo: 272, per: 8, a: 'C C G G Am F G C', b: 'F C G C F C Dm G', c: 'C F G C Am Dm G C', order: 'aabacba' },
  garden: { tempo: 336, per: 6, a: 'C F C G C F G C', b: 'F F C C Dm G C G', c: 'Am Em F C F C Dm G', order: 'aabacaba' },
  sewer: { tempo: 216, per: 8, a: 'C F C G C Am G C', b: 'F C F C Dm Am F G', c: 'Am F C G F C G C', order: 'aabaca' },
  wars: { tempo: 296, per: 8, a: 'C C F F G G G C', b: 'Am Em F C Dm Am F G', c: 'C C F C Dm Dm G G', order: 'abacbacb' },
};
/** semitones above C, as music.js has them */
const TUNES_KEY = { title: 5, bathroom: 0, kitchen: 2, garden: -2, sewer: -5, wars: 3 };
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** root, the notes a line may use (the chord and its sixth or seventh: white notes all of them), which of the horns' chords */
const CHORDS = Object.fromEntries(['C', 'F', 'G', 'Am', 'Dm', 'Em'].map((c) => { const m = c.endsWith('m'), root = PC[c[0]]; return [c, { root, tones: [0, m ? 3 : 4, 7, c === 'G' || m ? 10 : 9].map((k) => (root + k) % 12), kind: m ? 1 : c === 'G' ? 2 : 0 }]; }));
export const charts = Object.fromEntries(Object.entries(CHART).map(([k, c]) => { const bars = [...c.order].flatMap((s) => c[s].split(' ')), eighth = 60 / c.tempo; return [k, { eighth, per: c.per, bars, bar: eighth * c.per, seconds: eighth * c.per * bars.length }]; }));

const LOW = 69, TOP = 91, AHEAD = 0.09, QUEUE = 48;      // sounding notes: where a run starts (a4), where it turns round (g6)
/** where(): { name, key, t: seconds into the tune } */
export function createJazz(where) {
  const queue = []; let last = 0, lastAt = -9, tail = 0, heard = []; const said = { lick: -9, turn: -9 };
  const at = (now, t) => { const p = where(), c = charts[p.name] || charts.bathroom, s = (((p.t + t - now) % c.seconds) + c.seconds) % c.seconds, b = Math.min(c.bars.length - 1, Math.floor(s / c.bar + 1e-6)); return { c, key: p.key || TUNES_KEY[p.name] || 0, s, b, chord: CHORDS[c.bars[b]] }; };
  /** the first moment at or after t that is on a grid of `g` eighths */
  const beat = (now, t, g) => { const { c, s } = at(now, t), q = c.eighth * g, k = s % c.bar % q; return t + (k < 0.004 ? 0 : q - k); };
  const nextBar = (now, t) => { const { c, s } = at(now, t), k = s % c.bar; return t + c.bar - k; };
  const inChord = (m, a, root) => { const p = (((m - a.key) % 12) + 12) % 12; return root ? p === a.chord.root : a.chord.tones.includes(p); };
  const up = (m, a, root) => { do m++; while (!inChord(m, a, root)); return m; }, down = (m, a, root) => { do m--; while (!inChord(m, a, root)); return m; };
  const put = (t, sound, o) => { if (queue.length < QUEUE) queue.push({ t, sound, ...o }); };
  const pitched = (t, sound, I, midi, gain, tag, pan = 0) => { const s = Math.max(0, Math.min(I.n - 1, Math.round((midi - I.at) / I.every))); put(t, sound, { step: s, rate: Math.pow(2, (midi - I.at - s * I.every) / 12), gain, tag, pan, midi }); };
  const vibe = (t, m, g, tag, pan) => pitched(t, 'vibe', VIBE, m, g, tag, pan), low = (t, m, g, tag) => pitched(t, 'bass', BASS, m, g, tag);
  const horns = (now, t, g, tag) => { const a = at(now, t + 0.01), r = (a.chord.root + a.key + 120) % 12; let i = 0, d = 99; STAB.roots.forEach((q, k) => { const e = ((r - q + 126) % 12) - 6; if (Math.abs(e) < Math.abs(d)) { d = e; i = k; } }); put(t, 'stab', { step: a.chord.kind * 4 + i, rate: Math.pow(2, d / 12), gain: g, tag, pan: 0.25, midi: STAB.roots[i] + d }); };
  const brush = (t, step, g, tag) => put(t, 'brush', { step, rate: 1, gain: g, tag, pan: -0.25 });
  const hush = (...tags) => { for (let i = queue.length; i--;) if (tags.includes(queue[i].tag)) queue.splice(i, 1); };
  const bassNote = (a, k) => { let m = 36; while (!inChord(m, a, true)) m++; if (m > 46) m -= 12; for (let i = 0; i < k; i++) m = up(m, a); return m; };

  const api = {
    queue, charts, said, get heard() { return heard; }, log(on) { heard = on ? [] : null; },
    lick(now, n, pan = 0) {
      said.lick = now; hush('end'); const soon = Math.max(now, lastAt + 0.02), t = beat(now, soon, 0.5); if (t - now > 0.3) return null;      // three sixteenths are spoken for: this one is seen and not heard
      hush('line'); const a = at(now, t + 0.01); if (n <= 1 || !last) last = up(LOW - 1, a); else if (tail > 0) { tail--; last = down(last, a); } else { last = up(last, a); if (last > TOP) { tail = 3; last = down(down(last, a), a); } } if (n <= 1) tail = 0;
      if (t - now > 0.045) vibe(now, last - 1, 0.32, 'grace', pan); vibe(t, last, Math.min(1, 0.72 + 0.05 * n), 'lick', pan); lastAt = t; return { t, midi: last };
    },
    fill(now, size) {
      const t0 = beat(now, Math.max(now, lastAt) + 0.02, 0.5), { c } = at(now, t0), e = c.eighth; let m = last || LOW;
      if (size < 2) { for (let i = 0; i < 4; i++) { const t = t0 + i * e / 2; m = up(m, at(now, t + 0.01)); vibe(t, m, 0.4 + 0.06 * i, 'line', -0.2); } const s = beat(now, t0 + e, 1); horns(now, s, 0.6, 'fill'); for (const [k, d] of [[0, 2], [0.5, 2], [1, 0], [2, 1]]) brush(t0 + k * e, d, 0.75, 'fill'); return; }
      const b = beat(now, t0, 1); m = Math.min(m, 81); for (let i = 0; i < 8; i++) { const t = b + i * e / 2; m = up(m, at(now, t + 0.01)); if (m > 98) m -= 12; vibe(t, m, 0.42 + 0.05 * i, 'line', -0.2); }
      for (let i = 0; i < 6; i++) { const t = b + i * e; low(t, bassNote(at(now, t + 0.01), [0, 1, 2, 3, 2, 1][i]), 0.8, 'fill'); } horns(now, b, 0.8, 'fill'); horns(now, b + 3 * e, 0.9, 'fill'); horns(now, b + 6 * e, 1, 'fill');
      for (const [k, d] of [[0, 1], [1, 0], [2, 2], [2.5, 2], [3, 0], [4, 1], [4.5, 1], [5, 0], [5.5, 0], [6, 1]]) brush(b + k * e, d, 0.85, 'fill');
    },
    end(now, n) { if (n < 2 || !last || now - said.turn < 1.5) { last = 0; return; } hush('line'); const t = beat(now, now, 0.5), e = at(now, t).c.eighth, m = down(Math.min(last, 84), at(now, t + 0.01)), a = at(now, t + e + 0.01); vibe(t, m, 0.3, 'end'); vibe(t + e, down(down(m, a), a, true), 0.26, 'end'); last = 0; },
    turn(now) {
      if (now - said.turn < 0.8) return; said.turn = now; hush('fill', 'line', 'end'); const t0 = beat(now, Math.max(now, lastAt) + 0.03, 1), e = at(now, t0).c.eighth; let land = nextBar(now, t0 + 0.01); if (land - t0 < 3.5 * e) land = nextBar(now, land + 0.01); const n = Math.round((land - t0) / e);      // it always lands on the first beat of a bar
      let m = Math.max(79, Math.min(88, last || 84)); for (let i = 0; i < n; i++) { const t = t0 + i * e, a = at(now, t + 0.01), k = i - (n - 4); m = k < 0 ? down(m, a) : up(m, a); if (m < 65) m = up(m + 7, a); vibe(t, m, 0.45 + 0.3 * Math.max(0, k) / 4, 'turn', -0.15); if (i % 2 === 0) { low(t, bassNote(a, (i / 2) % 3), 0.85, 'turn'); brush(t, 1, 0.7, 'turn'); } else brush(t, 0, 0.7, 'turn'); }
      horns(now, t0, 0.7, 'turn'); if (n > 4) horns(now, t0 + 3 * e, 0.75, 'turn'); horns(now, land - e, 0.8, 'turn'); horns(now, land, 1, 'turn'); const a = at(now, land + 0.01); low(land, bassNote(a, 0), 1, 'turn'); brush(land, 1, 1, 'turn'); brush(land, 0, 0.8, 'turn'); vibe(land, up(m - 1, a, true), 0.95, 'turn'); last = last && m;
    },
    due(now, play) { for (let i = 0; i < queue.length;) { const q = queue[i]; if (q.t > now + AHEAD) { i++; continue; } queue.splice(i, 1); if (q.t < now - 0.06) continue; if (heard) heard.push(q); play(q.sound, q, Math.max(0, q.t - now)); } },
    clear() { queue.length = 0; last = 0; lastAt = -9; tail = 0; },
  };
  api.log(false); return api;
}
