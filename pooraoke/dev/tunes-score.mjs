// The karaoke's own three songs, as data: words, tunes, chords, the order of the parts. Every note and every word is ours.
// Read by tunes-build.mjs (which plays them: tunes-synth.mjs) and by tunes-test.mjs. Change a song here, then: node dev/tunes-build.mjs
//
// A line is [bar, words, notes]. bar: where in its part the line starts. Words: syllables joined with '-' ('=-' where the hyphen is written too); one syllable, one note.
// Notes: 'A4:2' lasts two eighths (no number: one), '-' rests, '|' is a bar line (every bar is checked: eight eighths), '>' ends an upbeat
// that belongs to the bar before. Chords: one a bar, or two with a comma. key: semitones added to everything written here. loud: how hard a part is played (1).
const COUNT = [
  [0, 'One, two, plop! Do the bot-tom bop!', 'A4:2 D5:2 D4:3 - | F#4 G4 A4 F#4 B4:2 -:2'],
  [2, 'Three, four, more! Put it on the floor!', 'B4:2 D5:2 G4:3 - | A4 G4 F#4 G4 E4:2 -:2'],
  [4, 'Five, six, squish! Make a lit-tle wish!', 'A4:2 D5:2 F#4:3 - | D5 C#5 B4 C#5 B4:2 -:2'],
  [6, 'Sev-en, eight, great! It was worth the wait!', 'B4 A4 G4:2 C#5:3 - | F#4 G4 A4 C#5 D5:2 -:2'],
];
const TURBO = [
  [0, 'Tur-bo bum! Tur-bo bum!', 'G4:2 B4:2 D5:3 - | C5:2 D5:2 E5:3 -'],
  [2, 'Fast-er than a rock-et, loud-er than a drum!', 'D5 D5 C5 B4 D5:2 B4:2 | F#4 G4 A4 B4 A4:3 -'],
  [4, 'Tur-bo bum! Tur-bo bum!', 'G4:2 B4:2 D5:3 - | C5:2 D5:2 E5:3 -'],
  [6, 'Hold on to your trou-sers, look out, here we come!', 'C5 C5 B4 A4 D5:2 C5:2 | B4 B4 A4 F#4 G4:2 -:2'],
];
const FIRST1 = 'F4:2 C5:2 A4:4 | A4 Bb4 G4:4 -:2', CROSS = 'D4 E4 F4:2 G4 A4:2 F4 | D5 C5 Bb4 A4 G4:3 -', FIRST2 = 'F4:2 D5:2 C5:4 | C5 Bb4 A4:4 -:2', FRIEND = 'F4 D5:2 C5 Bb4:3 -';

export const SONGS = [
  {
    id: 'one-two-plop', title: 'One, Two, Plop', bpm: 120, key: -2, band: 'bouncy', ring: 2.2,
    parts: [
      { name: 'intro', loud: .85, chords: 'D Bm G,A D', play: 'A4:2 D5:2 D4:3 - | F#4 G4 A4 F#4 B4:2 -:2 | B4 A4 G4:2 C#5:3 - | F#4 G4 A4 C#5 D5:2 -:2' },
      { name: 'verse', loud: 0.80, chords: 'D A Bm G G D Em A', lines: [
        [0, 'Bun=-Bun had a big-ger lunch than a-ny-bo-dy should,', 'D4 E4 F#4 G4 A4 A4 F#4 D4 | E4 F#4 G4 F#4 E4:2 -:2'],
        [2, 'Cub-by heard a rum-ble and it sound-ed ve-ry good.', 'F#4 G4 A4 F#4 B4 B4 A4 F#4 | G4 F#4 G4 A4 B4:2 -:2'],
        [4, 'Squirt be-gan to wig-gle from the bot-tom to the top,', 'B4 B4 A4 G4 B4 B4 A4 G4 | D4 F#4 A4 B4 D5:2 -:2'],
        [6, 'Ev-\'ry-bo-dy count-ed, \'cause you have to count the plop!', 'B4 B4 G4 E4 G4 G4 F#4 E4 | C#4 C#4 E4 G4 A4:2 -:2']] },
      { name: 'chorus', chords: 'D Bm G A D Bm G,A D', lines: COUNT },
      { name: 'break', chords: 'D A G A', play: 'D5 F#5 A5 F#5 D5:2 A4:2 | C#5 E5 A5 E5 C#5:2 A4:2 | B4 D5 G5 B5 A5 G5 F#5 E5 | E5:2 C#5 D5 E5:3 -' },
      { name: 'verse', again: true, loud: 0.84, chords: 'D A Bm G G D Em A', lines: [
        [0, 'Pat-ty did a pir-ou-ette and paint-ed half the wall,', 'D4 E4 F#4 G4 A4 A4 F#4 D4 | E4 F#4 G4 F#4 E4:2 -:2'],
        [2, 'Dump-y did a lit-tle one, the big-gest of them all.', 'F#4 G4 A4 F#4 B4 B4 A4 F#4 | G4 F#4 G4 A4 B4:2 -:2'],
        [4, 'Splat came fly-ing o-ver and we heard the whis-tle stop,', 'B4 B4 A4 G4 B4 B4 A4 G4 | D4 F#4 A4 B4 D5:2 -:2'],
        [6, 'Ev-\'ry-bo-dy un-der-neath was wait-ing for the plop!', 'B4 B4 G4 E4 G4 G4 F#4 E4 | C#4 C#4 E4 G4 A4:2 -:2']] },
      { name: 'chorus', again: true, chords: 'D Bm G A D Bm G,A D', lines: COUNT },
      { name: 'tag', chords: 'D G D D', lines: [
        [0, 'One, two, plop! One, two, plop!', 'A4:2 D5:2 D4:3 - | B4:2 D5:2 G4:3 -'],
        [2, 'One... two... PLOP!', 'A4:2 -:2 D5:2 -:2 | D4:4 -:4']] },
    ],
  },
  {
    id: 'you-go-first', title: 'You Go First', bpm: 78, key: -2, band: 'ballad', ring: 2.6,
    parts: [
      { name: 'intro', loud: .6, chords: 'F Bb,C', play: 'F4:2 C5:2 A4:4 | A4 Bb4 G4:4 -:2' },
      { name: 'verse', loud: 0.62, chords: 'F C Dm Bb Gm F Bb C', lines: [
        [0, 'There\'s one lit-tle bath-room at the end of the hall.', 'C4 > F4:2 F4 G4 A4 G4 F4 E4 | G4:2 F4 E4 C4:2 -'],
        [2, 'You\'re hop-ping on one leg, I\'m hug-ging the wall.', 'C4 > A4:2 G4 F4 A4:2 Bb4 A4 | Bb4:2 A4 G4 F4:2 -'],
        [4, 'My tum-my is sing-ing a ter-ri-ble tune,', 'F4 > Bb4:2 A4 G4 Bb4:2 C5 Bb4 | C5:2 Bb4 A4 F4:2 -'],
        [6, 'And one of us, some-one, had bet-ter go soon.', 'F4 > G4:2 A4 Bb4 Bb4:2 A4 G4 | C5:2 Bb4 G4 C5:3 -']].map(up) },
      { name: 'chorus', chords: 'F C Dm Bb,C F Dm Bb C,F', lines: [
        [0, 'You go first! I can wait.', FIRST1],
        [2, 'I\'ll just cross my legs and think of some-thing great.', CROSS],
        [4, 'You go first! I\'ll be strong,', FIRST2],
        [6, 'But oh, my friend, please don\'t be long!', FRIEND + ' | G4:2 Bb4 G4 F4:2 -:2']] },
      { name: 'verse', again: true, loud: 0.72, chords: 'F C Bb C,D', lines: [
        [0, 'Now Honk\'s in the line, and there\'s Dump-y and Squirt.', 'C4 > F4:2 F4 G4 A4:2 G4 F4 | G4:2 F4 E4 C4:2 -'],
        [2, 'A small one es-caped, but it did-n\'t much hurt.', 'F4 > G4:2 A4 Bb4 Bb4:2 A4 G4 | C5:2 Bb4 G4 A4:3 -']].map(up) },
      { name: 'chorus', again: true, loud: 1.12, key: 2, chords: 'F C Dm Bb,C F Dm Bb C F', lines: [
        [0, 'You go first! I can wait.', FIRST1],
        [2, 'It\'s been for-ty min-utes and it\'s ve-ry late.', CROSS],
        [4, 'You go first! I was strong,', FIRST2],
        [6, 'But oh, my friend...', FRIEND],
        [7, 'You took too long!', 'G4:2 A4:2 Bb4:3 - | C5:7 -']] },
    ],
  },
  {
    id: 'turbo-bum', title: 'Turbo Bum', bpm: 150, key: -2, band: 'fast', ring: 1.8,
    parts: [
      { name: 'intro', chords: 'G C Am,D G', play: 'G4:2 B4:2 D5:3 - | C5:2 D5:2 E5:3 - | C5 C5 B4 A4 D5:2 C5:2 | B4 B4 A4 F#4 G4:2 -:2' },
      { name: 'verse', loud: 0.80, chords: 'G D Em C C G Am D', lines: [
        [0, 'Pro-pel-ler missed the bus to-day,', 'D4 > G4:3 A4 B4:3 A4 | A4:3 G4 F#4:2 -'],
        [2, 'And school was ve-ry far a-way.', 'F#4 > G4:3 A4 B4:3 G4 | C5:3 B4 G4:2 -'],
        [4, 'Then came a rum-ble, then a boom,', 'G4 > C5:3 B4 C5:3 D5 | B4:3 A4 G4:2 -'],
        [6, 'And zoom! Pro-pel-ler left the room!', 'G4 > A4:3 B4 C5:3 A4 | F#4:3 A4 D5:2 -:2']].map(up) },
      { name: 'chorus', chords: 'G C G D G C Am,D G', lines: TURBO },
      { name: 'break', chords: 'Em C D D', play: 'E5:3 D5 B4:2 G4:2 | C5:3 B4 G4:2 E4:2 | F#4 G4 A4 B4 C5 B4 A4 G4 | A4:2 D5:2 D5:2 -:2' },
      { name: 'verse', again: true, loud: 0.84, chords: 'G D Em C C G Am D', lines: [
        [0, 'We passed a ve-ry star-tled plane,', 'D4 > G4:3 A4 B4:3 A4 | A4:3 G4 F#4:2 -'],
        [2, 'The pi-lot won\'t eat beans a-gain.', 'F#4 > G4:3 A4 B4:3 G4 | C5:3 B4 G4:2 -'],
        [4, 'A pi-geon coughed and lost its hat,', 'G4 > C5:3 B4 C5:3 D5 | B4:3 A4 G4:2 -'],
        [6, 'And Ken-go shout-ed, "I did that!"', 'G4 > A4:3 B4 C5:3 A4 | F#4:3 A4 D5:2 -:2']].map(up) },
      { name: 'chorus', again: true, chords: 'G C G D G C Am,D G', lines: TURBO },
      { name: 'bridge', loud: .62, chords: 'Em Bm C G Am Em C D', lines: [
        [0, 'But Cub-by, what do we do now?', 'E4 > G4:3 F#4 E4:3 F#4 | B4:3 A4 F#4:2 -'],
        [2, 'We can-not stop. We don\'t know how.', 'E4 > E4:3 G4 C5:3 B4 | B4:3 A4 G4:2 -'],
        [4, 'We\'re run-ning out! The tank is low!', 'G4 > A4:3 B4 C5:3 C5 | B4:3 A4 G4:2 -'],
        [6, 'So eat a bean, and off we go!', 'G4 > C5:3 B4 C5:3 D5 | A4:3 C5 D5:3 -']].map(up) },
      { name: 'chorus', again: true, last: true, loud: 1.06, chords: 'G C G D G C Am,D G', lines: TURBO },
      { name: 'tag', chords: 'C D C,D G', lines: [
        [0, 'Tur-bo bum! Tur-bo bum!', 'G4:2 C5:2 E5:3 - | F#4:2 A4:2 D5:3 -'],
        [2, 'Ev-\'ry-bo-dy\'s got a tur-bo bum!', 'E5 E5 D5 C5 A4 A4 F#4 A4 | G4:6 -:2']] },
    ],
  },
];
// a line with an upbeat: its last bar gives the last eighth away to the next line's upbeat, so it is written one short; fill it up
function up(line) { const n = line[2].split('|').pop().trim().split(/\s+/).reduce((a, w) => a + +(w.split(':')[1] || 1), 0); return n === 7 ? [line[0], line[1], line[2] + ' -'] : line; }

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); if (!m) throw new Error('what note is ' + n); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
export const LEAD_IN = .25;                                  // seconds of quiet before the first beat (an mp3's first moments are not to be trusted with a drum)
/** 'A4:2 D5 - | ...' -> [{ s: eighths from the line's first full bar, d, m }] */
export function notes(text, what = '') {
  let [pick, rest] = text.includes('>') ? text.split('>') : ['', text]; const read = (t) => t.trim().split(/\s+/).filter(Boolean).map((w) => { const [n, d = '1'] = w.split(':'); return { m: n === '-' ? null : midi(n), d: +d }; });
  const p = read(pick), out = []; let s = -p.reduce((a, x) => a + x.d, 0); for (const x of p) { out.push({ s, ...x }); s += x.d; }
  rest.split('|').forEach((b, i) => { const l = read(b), n = l.reduce((a, x) => a + x.d, 0); if (n !== 8) throw new Error(`${what}: bar ${i + 1} of "${text}" has ${n} eighths`); for (const x of l) { out.push({ s, ...x }); s += x.d; } });
  return out.filter((x) => x.m != null);
}
/** the whole song on one time line, seconds: { lead: notes with their syllables, lines: [{ t, end, text, words: [{ t, end, text }] }], play, bars: [{ chords, part, n }], beats, end } */
export function layout(song) {
  const e = 30 / song.bpm, bars = [], lead = [], lines = [], play = []; let at = 0; const time = (bar, s) => LEAD_IN + (bar * 8 + s) * e;
  for (const [pi, part] of song.parts.entries()) {
    const key = song.key + (part.key || 0), ch = part.chords.split(' ');
    ch.forEach((c, i) => bars.push({ part, pi, i, of: ch.length, n: at + i, key, chords: c.split(','), t: time(at + i, 0) }));
    if (part.play) for (const n of notes(part.play, song.id)) play.push({ t: time(at, n.s), d: n.d * e, m: n.m + key, part });
    for (const [bar, text, tune] of part.lines || []) {
      const ns = notes(tune, song.id), words = text.split(' ').map((w) => w.split('-')), count = words.reduce((a, w) => a + w.length, 0); if (count !== ns.length) throw new Error(`${song.id}: "${text}" has ${count} syllables and ${ns.length} notes`);
      let k = 0; const ws = words.map((w) => { const own = w.map((syl) => { const n = ns[k++], x = { t: time(at + bar, n.s), d: n.d * e, m: n.m + key, syl, part }; lead.push(x); return x; }); return { t: own[0].t, end: own.at(-1).t + own.at(-1).d, text: w.join('').replace('=', '-') }; });
      if (lines.length && ws[0].t < lines.at(-1).end + e * .9) throw new Error(`${song.id}: no breath before "${text}"`); lines.push({ t: ws[0].t, end: ws.at(-1).end, text: ws.map((w) => w.text).join(' '), words: ws });
    }
    at += ch.length;
  }
  const end = time(at, 0), beats = []; for (let i = 0; LEAD_IN + i * 2 * e < end + song.ring; i++) beats.push(LEAD_IN + i * 2 * e);
  return { e, bars, lead, lines, play, beats, end, seconds: end + song.ring };
}
