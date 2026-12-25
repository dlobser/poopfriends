// The Poofighter theme, as data. No audio in here, so node can print and check it.
//
// C major, 4/4. A melody bar is 8 tokens (eighths) or 16 (sixteenths): a note name, '-' = hold the
// note before, '.' = rest. The tune stays on C D E G A (the ladder Scraggle Band is built on), except
// for one F in the break; the chords and the counter-melody use the whole scale.
//
// THE HOOK is a rhythm and a shape: "short short up back": G G A G | E C. Bars 2 to 4 of the chorus
// are the same figure walked down the scale, bar 6 kicks it up instead of down, bar 7 is the top note
// and bar 8 comes home. The break is made of its first four notes; so are the fanfare and the lift.

const PC = { C: 0, 'C#': 1, D: 2, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
export const midi = (name) => PC[name.slice(0, -1)] + 12 * (Number(name.slice(-1)) + 1);

/** One bar of tokens -> [[pos, len, midi], ...] in sixteenths. */
export function line(text) {
  const tok = text.trim().split(/\s+/), step = 16 / tok.length, out = [];
  if (step !== 1 && step !== 2) throw new Error(`bar has ${tok.length} tokens: ${text}`);
  tok.forEach((t, i) => {
    if (t === '.') return;
    if (t === '-') { if (out.length) out[out.length - 1][1] += step; } else out.push([i * step, step, midi(t)]);
  });
  return out;
}
const bars = (text) => text.split('|').map(line);

// root / fifth: where the tuba plays them. tones: the comping voicing (close, common tones held).
export const CHORDS = {
  C:  { pcs: [0, 4, 7],      root: 48, fifth: 43, tones: [60, 64, 67] },
  Dm: { pcs: [2, 5, 9],      root: 38, fifth: 45, tones: [62, 65, 69] },
  Em: { pcs: [4, 7, 11],     root: 40, fifth: 47, tones: [59, 64, 67] },
  F:  { pcs: [5, 9, 0],      root: 41, fifth: 48, tones: [60, 65, 69] },
  G:  { pcs: [7, 11, 2],     root: 43, fifth: 38, tones: [59, 62, 67] },
  Am: { pcs: [9, 0, 4],      root: 45, fifth: 40, tones: [60, 64, 69] },
  A7: { pcs: [9, 1, 4, 7],   root: 45, fifth: 40, tones: [61, 64, 67] },
};

// chords: one per bar, 'G/C' = half a bar each.
export const SECTIONS = {
  verse: {
    chords: 'C Am F G C Am F G'.split(' '),
    lead: bars(`. C5 C5 D5 E5 - D5 C5 | A4 - C5 - . . A4 G4 | . A4 A4 C5 A4 - C5 D5 | D5 - D5 E5 D5 - - . |
                . C5 C5 D5 E5 - G5 E5 | E5 - C5 D5 C5 - A4 - | . A4 C5 D5 C5 - A4 C5 | D5 D5 E5 D5 G5 - - .`),
  },
  chorus: {
    chords: 'C G Am F C G F G/C'.split(' '),
    lead: bars(`G5 G5 A5 G5 E5 - C5 - | D5 D5 E5 D5 G4 - - . | E5 E5 G5 E5 C5 - A4 - | C5 C5 D5 C5 A4 - - . |
                G5 G5 A5 G5 E5 - C5 - | D5 D5 E5 D5 G5 - - . | A5 A5 G5 A5 C6 - A5 - | G5 - E5 D5 C5 - - .`),
    // a third or so under the lead
    harm: bars(`E5 E5 F5 E5 C5 - G4 - | B4 B4 C5 B4 D4 - - . | C5 C5 E5 C5 A4 - E4 - | A4 A4 B4 A4 F4 - - . |
                E5 E5 F5 E5 C5 - G4 - | B4 B4 C5 B4 D5 - - . | F5 F5 E5 F5 A5 - F5 - | D5 - C5 B4 G4 - - .`),
    // slow, on top, walking down while the hook bounces
    counter: bars(`C6 - - - - - - - | B5 - - - - - - - | C6 - - - A5 - - - | A5 - - - C6 - - - |
                   C6 - - - - - - - | B5 - - - D6 - - - | C6 - - - A5 - - - | B5 - - - C6 - - -`),
    // who fills the hole at the end of the even bars
    answer: { 1: 'parp', 3: 'cat', 5: 'parp' },
  },
  break: {
    chords: 'F G Em Am F G Dm G'.split(' '),
    lead: bars(`A5 A5 C6 A5 . . . . | G5 G5 B5 G5 . . . . | E5 E5 G5 E5 . . . . | C5 C5 E5 C5 . . . . |
                A5 A5 C6 A5 . . . . | G5 G5 B5 G5 . . . . | D5 D5 F5 D5 D5 D5 F5 D5 | G4 G4 B4 G4 D5 D5 G5 -`),
    reply: bars(`. . . . C5 C5 F5 - | . . . . B4 B4 D5 - | . . . . G4 G4 B4 - | . . . . A4 A4 C5 - |
                 . . . . C5 C5 F5 - | . . . . B4 B4 D5 - | . . . . . . . . | . . . . . . . .`),
  },
  // one bar of A7 (still in C) that opens the door to D major when somebody is about to win
  lift: { chords: ['A7'], lead: bars('A4 A4 B4 A4 C#5 - E5 G5') },
  // the countdown: G7 climbing, four beats, then the match starts on C
  count: { chords: ['G'], lead: bars('G4 - B4 - D5 - F5 -') },
  fanfare: {
    chords: ['C', 'G', 'F/G', 'C'],
    lead: bars('G5 G5 A5 G5 E5 - C5 - | D5 D5 E5 D5 G5 - - - | A5 - A5 - B5 - B5 - | C6 - - - - - - .'),
    harm: bars('E5 E5 F5 E5 C5 - G4 - | B4 B4 C5 B4 D5 - - - | F5 - F5 - G5 - G5 - | G5 - - - - - - .'),
    low: bars('C5 C5 C5 C5 G4 - E4 - | G4 G4 G4 G4 B4 - - - | C5 - C5 - D5 - D5 - | E5 - - - - - - .'),
  },
};

/** The chord sounding at a sixteenth of a bar. */
export function chordAt(section, bar, pos = 0) {
  const s = SECTIONS[section], c = s.chords[bar % s.chords.length].split('/');
  return c[c.length > 1 && pos >= 8 ? 1 : 0];
}

// The order of play. `v` is which time round: it picks who sings.
export const FORMS = {
  title: [['chorus', 0], ['verse', 0], ['chorus', 1], ['verse', 1]],
  results: [['verse', 0], ['chorus', 0]],
  play: [['verse', 0], ['chorus', 0], ['verse', 1], ['chorus', 1], ['break', 0], ['chorus', 2]],
  match: [['chorus', 0], ['chorus', 1], ['break', 0], ['chorus', 2], ['verse', 1]],
};
export const barsOf = (section) => SECTIONS[section].chords.length;

// Tempo map (beats per minute).
export const TEMPO = { title: 112, results: 104, fanfare: 138, lift: 148, match: 150, from: 124, to: 146 };
/** Play tempo creeps with the leader's share of the target; match point takes over at about 0.85. */
export const playTempo = (intensity) => Math.round(TEMPO.from + (TEMPO.to - TEMPO.from) * Math.min(1, Math.max(0, intensity) / 0.85));
/** Arrangement level 0..3 during play (4 is match point). */
export const playLevel = (x) => (x >= 0.62 ? 3 : x >= 0.4 ? 2 : x >= 0.18 ? 1 : 0);
export const MATCH_KEY = 2;        // semitones up at match point: C major to D major
