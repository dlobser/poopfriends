// Who plays what: turns one bar of the score into notes for the band at a given level.
// Pure: node can call it, and the clip bank runs it over every case to know which sounds to prepare.
import { SECTIONS, CHORDS, chordAt } from './score.js';

// Everybody in the band: the toy's preset, level, place in the room, and how much echo / room.
export const PARTS = {
  kick:    { preset: 'kick-thump', gain: 0.7 },
  boom:    { preset: 'kick-boom', gain: 0.65 },
  tom:     { preset: 'kick-tom', gain: 0.5, pan: -0.15, room: 0.15 },
  clap:    { preset: 'snare-clap', gain: 0.8, pan: 0.08, room: 0.25 },
  snare:   { preset: 'snare-pop', gain: 0.4, pan: -0.05, room: 0.12 },
  brush:   { preset: 'snare-brush', gain: 0.7, pan: 0.1 },
  hat:     { preset: 'hat-tss', gain: 0.65, pan: 0.3 },
  open:    { preset: 'hat-shh', gain: 0.42, pan: 0.3 },
  crash:   { preset: 'hat-crash', gain: 1.1, pan: -0.25, room: 0.2 },
  shaker:  { preset: 'shaker-maraca', gain: 0.3, pan: -0.4 },
  egg:     { preset: 'shaker-egg', gain: 0.32, pan: -0.4 },
  tamb:    { preset: 'shaker-tamb', gain: 0.32, pan: 0.45 },
  tuba:    { preset: 'bass-tuba', gain: 0.5 },
  synth:   { preset: 'bass-synth', gain: 0.45 },
  parp:    { preset: 'bass-parp', gain: 0.7, pan: 0.12, room: 0.12 },
  parrrp:  { preset: 'bass-parrrp', gain: 0.85, room: 0.2 },
  uke:     { preset: 'pluck-uke', gain: 0.26, pan: -0.3, room: 0.1 },
  organ:   { preset: 'organ-squeeze', gain: 0.28, pan: 0.28, room: 0.1 },
  brass:   { preset: 'keytar-brass', gain: 0.28, pan: -0.2, room: 0.2 },
  tada:    { preset: 'keytar-tada', gain: 0.7, room: 0.3 },
  marimba: { preset: 'bell-marimba', gain: 0.24, pan: 0.35, room: 0.15 },
  glock:   { preset: 'bell-glock', gain: 0.55, pan: 0.2, echo: 0.2, room: 0.2 },
  box:     { preset: 'bell-musicbox', gain: 0.85, echo: 0.2, room: 0.35 },
  ocarina: { preset: 'flute-ocarina', gain: 0.95, echo: 0.2, room: 0.25 },
  chip:    { preset: 'keytar-chip', gain: 1.1, echo: 0.18, room: 0.1 },
  chip2:   { preset: 'keytar-chip', gain: 0.5, pan: 0.3, echo: 0.1 },
  cat:     { preset: 'meow-kitten', gain: 1.7, pan: -0.12, echo: 0.2, room: 0.15 },
  banjo:   { preset: 'pluck-banjo', gain: 0.7, pan: -0.15, echo: 0.2, room: 0.1 },
  ghost:   { preset: 'theremin-long', gain: 0.55, pan: 0.15, room: 0.4 },
  bubble:  { preset: 'bubble-bloop', gain: 0.35, pan: 0.4, echo: 0.3 },
  coin:    { preset: 'keytar-coin', gain: 0.5, echo: 0.25 },
  drop:    { preset: 'theremin-drop', gain: 0.8, room: 0.3 },
  whoop:   { preset: 'theremin-whoop', gain: 0.8, room: 0.3 },
};

// Drum patterns by level (0..4), sixteenths: x = hit, o = soft hit.
const DRUMS = {
  kick: ['x.......x.......', 'x.......x.x.....', 'x...x...x...x...', 'x...x...x...x.o.', 'x...x...x...x...'],
  clap: ['....x.......x...', '....x.......x...', '....x.......x...', '....x.......x..o', '....x.......x...'],
  // at match point the snare lands on every off-beat: polka time, twice the pulse
  snare: ['', '', '....o.......o...', '....x..o.o..x...', '..x...x...x...xo'],
  hat: ['', '..x...x...x...x.', 'x.o.x.o.x.o.x.o.', 'x.ooxoo.x.ooxoo.', 'xoxoxoxoxoxoxoxo'],
  open: ['', '', '', '..............x.', '..x...x...x...x.'],
  shaker: ['', 'o.x.o.x.o.x.o.x.', 'o.x.o.x.o.x.o.x.', 'oox.oox.oox.oox.', 'oxoxoxoxoxoxoxox'],
  egg: ['o.x.o.x.o.x.o.x.', '', '', '', ''],
  tamb: ['', '', '', '....x.......x...', '..x...x...x...x.'],
};
const FILL = ['', '............x.x.', '........x...x.xx', '........x.x.xxxx', '........xxxxxxxx'];
const STAB = '..x...x...x...x.';                          // the "chick" in boom-chick

// Tuba and synth figures in eighths: R root, 5 fifth, 8 the octave above.
const BASS = ['R...5...', 'R.8.5.8.', 'RR8R558R', 'R...5.R.', 'R.5.R.5.'];
const DISCO = 'R8R8R8R8';

const answers = { parp: [[10, 1], [12, 0], [13, 0]], cat: [[10, 0], [12, 1], [14, 0]] };

/**
 * The notes of one bar: [{ part, m (midi, 0 for drums), pos, len (sixteenths), v }].
 * scene: 'title' | 'select' | 'results' | 'play' | 'lift' | 'count' | 'fanfare'
 */
export function arrange(scene, section, bar, turn, level) {
  const out = [], S = SECTIONS[section], last = bar === S.chords.length - 1;
  const put = (part, pos, m = 0, len = 1, v = 1) => out.push({ part, m, pos, len, v });
  const drums = (part, pat, v = 1) => { for (let i = 0; i < pat.length; i++) if (pat[i] !== '.') put(part, i, 0, 1, pat[i] === 'o' ? v * 0.5 : v); };
  const tune = (part, notes, v = 1, up = 0) => { if (notes) for (const [pos, len, m] of notes) put(part, pos, m + up, len, pos % 8 ? v * 0.9 : v); };
  const chord = (pos) => CHORDS[chordAt(section, bar, pos)];
  const comp = (part, pat, v = 1) => { for (let i = 0; i < 16; i++) if (pat[i] !== '.') for (const m of chord(i).tones) put(part, i, m, 2, v); };
  const bass = (part, pat, v = 1) => {
    for (let i = 0; i < 8; i++) {
      if (pat[i] === '.') continue;
      const c = chord(i * 2), len = pat[i + 1] === '.' ? 3 : 2;
      put(part, i * 2, pat[i] === 'R' ? c.root : pat[i] === '5' ? c.fifth : c.root + 12, len, i ? v * 0.9 : v);
    }
  };
  // keeps the answering voices on chord notes: a = lower tone, b = higher
  const answer = (who, v = 1) => {
    const c = chord(12);
    for (const [pos, k] of answers[who]) {
      if (who === 'parp') put('parp', pos, k ? c.fifth : c.root, 1, v);
      else put('cat', pos, c.tones[k + 1] + 12, 2, v * 0.7);
    }
  };

  if (scene === 'count') {                                 // 3, 2, 1, POOP! The match cuts in just before pos 15
    tune('brass', S.lead[0]);
    drums('tom', 'x...x...x.x.....'); drums('clap', 'x...x...x...x...');
    bass('tuba', 'R.R.RR..');
    [[8, 0.4], [9, 0.45], [10, 0.5], [11, 0.6]].forEach(([p, v]) => put('snare', p, 0, 1, v));
    put('crash', 12); put('parrrp', 12, 43, 4);
    for (let i = 0; i < 6; i++) put('snare', 12 + i / 2, 0, 1, 0.6 + 0.07 * i);
    return out;
  }
  if (scene === 'lift') {
    tune('chip', S.lead[0]); tune('glock', S.lead[0], 0.8, 12); tune('brass', S.lead[0], 0.9);
    bass('synth', DISCO); drums('kick', 'x...x...x.x.x.x.'); put('crash', 0);
    for (let i = 0; i < 16; i++) put('snare', i, 0, 1, 0.25 + 0.05 * i);
    return out;
  }
  if (scene === 'fanfare') {
    tune('tada', S.lead[bar]); tune('tada', S.harm[bar], 0.75); tune('tada', S.low[bar], 0.65);
    tune('glock', S.lead[bar], 0.9, 12);
    if (bar < 3) {
      bass('tuba', bar === 2 ? 'R.R.R.R.' : 'R...5.5.');
      drums('snare', ['x.xxx.x.x.x.x...', 'x.xxx.x.x...xxxx', 'x...x...x.x.xxxx'][bar], 0.8);
      drums('boom', 'x.......x.......'); drums('clap', '....x.......x...');
      if (!bar) put('crash', 0);
    } else {
      put('crash', 0); put('boom', 0); put('clap', 0); put('tuba', 0, 48, 6);
      put('cat', 8, 72, 2, 0.8); put('cat', 10, 76, 2, 0.9);
      put('parrrp', 12, 36, 4, 1);                          // the last word
    }
    return out;
  }
  if (scene === 'title' || scene === 'select' || scene === 'results') {
    const calm = scene === 'results';
    comp('uke', calm ? '....x.......x...' : STAB, calm ? 0.8 : 1);
    bass('tuba', calm && bar % 2 ? 'R.......' : 'R...5...', 0.85);
    drums('egg', calm ? '..o...o...o...o.' : 'o.x.o.x.o.x.o.x.');
    if (!calm) { drums('brush', '....x.......x...'); drums('kick', 'x.......x.......', 0.6); }
    if (scene === 'select') { drums('clap', '....x.......x...', 0.7); drums('hat', STAB, 0.8); }
    if (section === 'chorus') {
      tune(calm ? 'box' : turn ? 'cat' : 'ocarina', S.lead[bar], turn && !calm ? 0.8 : 1);
      if (!calm && S.answer[bar] === 'parp') answer('parp', 0.7);
      if (calm && bar === 5) put('bubble', 12, 67, 2, 0.8);
    } else {
      tune(calm ? 'ocarina' : turn ? 'box' : 'marimba', S.lead[bar], calm ? 0.8 : turn ? 1 : 1.9);
      if (!calm && bar === 3) put('bubble', 14, 67, 2);
    }
    return out;
  }

  /* ------------------------------------------------------------- the match */
  const L = level, inBreak = section === 'break', chorus = section === 'chorus';
  if (inBreak) {
    // the floor drops out, the hook's first four notes are passed round, then it winds up again
    const wind = bar >= 6;
    drums('boom', wind ? 'x...x...x...x...' : 'x.......x.......', 0.9);
    drums('tom', bar % 2 ? '..........x.x.x.' : '', 0.8);
    if (L >= 1) drums('shaker', DRUMS.shaker[L]);
    if (L >= 2) drums('hat', DRUMS.hat[L], 0.8);
    if (L === 4) drums('snare', DRUMS.snare[4], 0.8);
    bass('tuba', wind ? 'RRRRRRRR' : L >= 2 ? 'R.R.5.R.' : 'R...5...');
    comp('uke', STAB);
    tune('banjo', S.lead[bar]);
    if (L >= 2) tune('glock', S.lead[bar], 0.7, 12);
    tune(bar % 2 ? 'cat' : 'chip2', S.reply[bar], bar % 2 ? 1 : 1.5);
    if (bar < 6 && bar % 2 === 0) put('parp', 14, chord(14).root);
    if (wind) for (let i = bar === 6 ? 8 : 0; i < 16; i += L >= 3 || bar === 7 && i >= 8 ? 1 : 2) put('snare', i, 0, 1, 0.3 + 0.022 * (i + (bar - 6) * 16));
    if (L >= 3 && !wind) comp('organ', '....x.......x...', 0.8);
    return out;
  }

  const fill = last && FILL[L];
  const cut = (pat) => (fill ? pat.slice(0, L >= 3 ? 8 : 12) : pat);
  drums(L >= 2 ? 'kick' : 'boom', DRUMS.kick[L]);
  drums('clap', cut(DRUMS.clap[L]));
  drums('snare', cut(DRUMS.snare[L]));
  if (fill) for (let i = 0; i < 16; i++) if (fill[i] === 'x') put('snare', i, 0, 1, 0.55 + 0.03 * i);
  for (const p of ['hat', 'open', 'shaker', 'egg', 'tamb']) drums(p, DRUMS[p][L]);
  if (bar === 0 && L >= 1) put('crash', 0, 0, 1, 0.6 + 0.1 * L);

  bass('tuba', BASS[L]);
  if (L >= 3) bass('synth', DISCO);

  comp('uke', STAB, L >= 3 ? 0.7 : 1);
  if (L >= 2) comp('organ', STAB);
  if (L >= 3 && chorus) comp('brass', 'x.....x.....x...');
  if (L >= 1) {                                            // plinks climbing through the chord
    const pat = L >= 2 ? '0.12.10.0.12.12.' : '0...1...2...1...';
    for (let i = 0; i < 16; i++) if (pat[i] !== '.') put('marimba', i, chord(i).tones[+pat[i]] + (chorus ? 0 : 12), 1, 0.9);
  }

  if (chorus) {
    const who = ['chip', 'cat', 'chip'][turn];
    tune(who, S.lead[bar], L >= 3 ? 1.2 : 1);             // stay on top of the crowd
    if (turn === 1) tune('chip2', S.lead[bar], 1.1);
    if (turn === 2 && L < 2) tune('ocarina', S.lead[bar], 0.6);
    if (L >= 2) { tune('ghost', S.counter[bar]); if (S.answer[bar]) answer(S.answer[bar]); } else if (S.answer[bar] === 'parp') answer('parp', 0.9);
    if (L >= 3) { tune('glock', S.lead[bar], 1, 12); tune('chip2', S.harm[bar]); }
  } else {
    tune(turn ? 'cat' : 'ocarina', S.lead[bar], turn ? 0.9 : 1);
    if (L >= 2) tune('banjo', S.lead[bar], 0.55);
    if (L >= 3) tune('glock', S.lead[bar], 0.7, 12);
    if (bar === 3) { put('bubble', 14, 67, 2); if (L >= 1) put('parp', 12, chord(12).root); }
  }
  return out;
}

/** Stingers on game events, built on the chord that is sounding. pos in sixteenths from the start. */
export function stinger(kind, chordName) {
  const c = CHORDS[chordName] || CHORDS.C, t = c.tones;
  switch (kind) {
    case 'headshot': return [{ part: 'coin', m: t[1] + 12, pos: 0, len: 1, v: 0.8 }, { part: 'coin', m: t[2] + 12, pos: 1, len: 2, v: 1 }];
    case 'deposit': return [
      ...[t[2], t[1], t[0]].map((m, i) => ({ part: 'tada', m, pos: i * 2, len: i === 2 ? 6 : 2, v: 1 })),
      ...[t[1], t[0], t[2] - 12].map((m, i) => ({ part: 'tada', m, pos: i * 2, len: i === 2 ? 6 : 2, v: 0.7 })),
      { part: 'parrrp', m: c.root, pos: 4, len: 6, v: 1 }];
    case 'squash': return [{ part: 'drop', m: t[0] + 12, pos: 0, len: 4, v: 0.8 }];
    case 'matchpoint': return [{ part: 'whoop', m: t[2] + 12, pos: 0, len: 4, v: 1 }, { part: 'crash', m: 0, pos: 0, len: 1, v: 0.9 }];
    default: return [];
  }
}
export const STINGERS = ['headshot', 'deposit', 'squash', 'matchpoint'];
