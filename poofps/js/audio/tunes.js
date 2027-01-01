// The tunes, as notes. Ours, every one written for this game. Read by score.js, played by band.js; nothing here knows about sound.
//
// How to read it
//   bars      are parted by |. A note is a name and its length in steps (sixteenths; in Round and Round, thirds of a beat): `F5/3`; no length = `unit` steps; r = rest.
//   sections  eight bars each. `chords`: one a bar, or two (`Fm/Bb7`). A section can be another one with some bars written anew: { from: 'A', 3: '...', 8: '...' }.
//   form      what comes when: 'section, who has the tune while it is calm, who has it in a fight, groove [duet]'. `-` = nobody. duet: a horn below it.
//   grooves   one or two bars, spaces for the eye. Hits: X loud, x plain, o soft, ',' a ghost.
//             base = always there; calm = gives way to the fight; fight = joins with game.heat.
//             bass, run: 1 root, 3 third, 5 fifth, 7 seventh, 8 the root above, a = the note of the scale just below the next root, - = hold, . = rest
//             chop, stab: the whole chord struck. arp: 1 2 3 4 = the notes of the chord from the bottom up.
//   scale     the notes a tune lives in; `spice` = the ones it borrows on purpose.
export const TUNES = {

  title: {
    name: 'Number Two, Please', key: 'G', mode: 'mixolydian', scale: 'G A B C D E F', bpm: 106, swing: .22, unit: 2, heat: .75,
    what: 'a strut with its tail in the air: rude reed, hand claps, a bass that swaggers',
    sections: {
      A: { chords: 'G F C G G Em F G', tune: `B4/3 D5/1 G5 D5 B4 A4 B4/4 | A4/3 C5/1 F5 C5 A4/4 r/4 | C5/3 E5/1 A5 G5 E5 D5 C5/4 | D5 B4 G4/4 r D4 G4 A4 |
        B4 D5 G5/3 F5/1 D5 B4 G4/4 | E5 G5 B5/3 A5/1 G5/4 E5/4 | A5/3 G5/1 F5 C5 A4 C5 F5/4 | D5/3 F5/1 D5 B4 G4/4 r/4` },
      A2: { from: 'A', 4: 'D5 B4 G4 B4 D5/3 E5/1 F5/4', 7: 'A5/3 G5/1 F5 A5 C6 A5 F5/4', 8: 'G5/3 F5/1 D5 B4 G4/4 r/4' },
      B: { chords: 'C G F G C Em Am Dm', tune: `G5/6 E5 C5/4 E5/4 | D5/6 B4 G4/8 | F5/6 C5 A4/4 C5/4 | B4 D5 B4 D5 G5/8 |
        E5 G5 C6/3 B5/1 A5/4 G5/4 | B5/3 A5/1 G5 E5 B4/8 | C5 E5 A5/3 G5/1 E5/4 C5/4 | D5/3 F5/1 A5/4 F5 D5 r/4` },
      C: { chords: 'G G F F C C G G', tune: `G4 r B4/1 C5/1 D5 r/8 | G5 F5 D5 F5 G5/4 r/4 | F4 r A4/1 B4/1 C5 r/8 | F5 E5 C5 E5 F5/4 r/4 |
        E5 r E5/1 F5/1 G5 r/4 C5/4 | A5 G5 E5 C5 D5 E5 G5/4 | D5/3 D5/1 B4 D5 F5/3 F5/1 D5 F5 | G5/8 r/8` },
    },
    form: ['A, pluck, rude, strut', 'B, lead, horn, strut', 'A2, pluck, rude, strut duet', 'C, bell, toot, stop', 'B, lead, rude, strut duet', 'A2, bell, horn, strut'],
    grooves: {
      strut: {
        base: { kick: 'X..o ..x. ..X. ....', hat: '..x. ..x. ..x. ..x.', shaker: 'o,o, o,o, o,o, o,o,' }, calm: { rim: '.... x... .... x...' },
        fight: { clap: '.... X... .... X...', snare: '.... x..o .o.. x..,', conga: '..x. .... ..xo ..x.', parp: '.... .... .... .... .... .... .... ..x.' },
        bass: '1--. ..5. 8-.. 5.a.', run: '1-.1 ..5. 8-.7 5.a-', chop: '.... x..x .... x...', stab: '.... .... .... ..xx .... .... .... ....', arp: '',
      },
      stop: {
        base: { kick: 'X... .... X... .... X.x. X.x. .... ....', clap: '.... .... ..x. x... .... .... .... x.x.', hat: 'x.x. x.x. x.x. x.x.' }, calm: {},
        fight: { snare: '.... .... ..x. x... .... .... .... xoxo', tom: '.... .... .... .... x..x ..x. .... ....' },
        bass: '1-.. .... .... .... 1-7- 5-7- 1-.. ....', run: '1-.. .... .... ..a. 1-7- 5-7- 8-.. ..a.', chop: 'x... .... .... .... x... .... x... ....', stab: '.... .... ..x. x... .... .... .... ....', arp: '',
      },
    },
  },

  inter: {
    name: 'Wash Your Hands', key: 'Eb', mode: 'major', scale: 'Eb F G Ab Bb C D', bpm: 90, swing: .3, unit: 2, heat: .25,
    what: 'feet up, pleased with itself: a whistler over a squeeze box and a lazy walking bass',
    sections: {
      A: { chords: 'Eb Cm Fm Bb7 Eb Ab Fm/Bb7 Eb', tune: `Bb4/4 Eb5 G5 F5/3 Eb5/1 G5/4 | Eb5/6 C5 G4/8 | Ab4/4 C5 F5 Eb5/3 D5/1 F5/4 | D5/6 Bb4 F4/8 |
        G4 Bb4 Eb5/4 G5/3 Ab5/1 Bb5/4 | C6/4 Ab5/4 Eb5/8 | F5 G5 Ab5 F5 D5/4 Bb4/4 | Eb5/10 r/6` },
      A2: { from: 'A', 4: 'D5/3 Eb5/1 F5 Ab5 Bb5/8', 7: 'F5/3 Ab5/1 C6 Ab5 F5 D5 C5 D5', 8: 'Eb5/4 G4/4 Eb5/4 r/4' },
      B: { chords: 'Ab Eb Fm Cm Ab Gm Fm Bb7', tune: `C5/6 Eb5 Ab5/6 G5 | G5/4 Eb5/4 Bb4/8 | F5/6 Ab5 C6/4 Ab5/4 | G5/3 F5/1 Eb5/4 C5/8 |
        Eb5/4 Ab5/4 C6/4 Bb5/4 | Bb5/6 G5 D5/8 | Ab5 G5 F5 C5 F5/4 Ab5/4 | F5/6 D5 Bb4/4 r/4` },
    },
    form: ['A, lead, -, stroll', 'A2, bell, -, stroll', 'B, pluck, -, stroll', 'A2, lead, -, stroll'],
    grooves: {
      stroll: {
        base: { kick: 'x... .... o.x. ....', rim: '.... x... .... x..o', shaker: 'o.x. o.x. o.x. o.x.' }, calm: {}, fight: {},
        bass: '1--- 3--- 5--- 7-a-', run: '', chop: '..x- .... ..x- ..o.', stab: '', arp: '1... ..2. 3... ..2.',
      },
    },
  },

  m1: {
    name: 'Out of Order', key: 'F', mode: 'major', scale: 'F G A Bb C D E', spice: 'C# B', bpm: 122, swing: .08, unit: 2,
    what: 'a cheeky march for a very small soldier: oom-pah, a whistle, snare drum and a bugle that is not sure',
    sections: {
      A: { chords: 'F Dm Gm C7 F Bb C7 F', tune: `C5/3 C5/1 F5/4 A5 G5 F5 D5 | F5/4 D5/4 A4/6 r | Bb4/3 D5/1 G5/4 F5 E5 D5 Bb4 | C5/4 E5 G5 Bb5/6 r |
        A5/3 A5/1 F5 C5 A5 Bb5 C6/4 | D6/4 Bb5 F5 D5/6 F5 | E5 G5 C6 Bb5 G5 E5 D5 E5 | F5/4 r C5 F5/4 r/4` },
      A2: { from: 'A', 3: 'Bb4 D5 G5 Bb5 A5 G5 F5 D5', 7: 'E5/3 G5/1 C6/4 Bb5 G5 E5 G5', 8: 'F5 A4 C5 E5 F5/4 r/4' },
      B: { chords: 'Dm Dm A7 A7 Dm Gm C7 C7', tune: `D5 r D5 r F5 E5 D5/4 | A5 r A5 r G5 F5 D5/4 | C#5 E5 A5 E5 G5/4 E5/4 | C#5 r E5 r A4/4 r/4 |
        D5 r D5 F5 A5/6 F5 | Bb5/4 A5 G5 D5/4 G5/4 | E5/3 F5/1 G5/4 C6/3 Bb5/1 A5/4 | G5 E5 C5 D5 E5 F5 G5/4` },
      B2: { from: 'B', 2: 'A5 r F5 r D5 E5 F5/4', 6: 'Bb5 A5 G5 Bb5 D6/4 Bb5/4', 8: 'E5/1 F5/1 G5 C6 G5 E5 G5 C6/4' },
      C: { chords: 'Bb Bb F F C7 C7 F F', tune: `D5/6 F5 Bb5/8 | A5/4 G5/4 F5/6 D5 | C5/6 F5 A5/8 | G5/4 F5/4 C5/8 |
        E5/6 G5 Bb5/6 G5 | A5/4 G5/4 E5/4 C5/4 | F5/4 A5/4 C6/6 A5 | F5/12 r/4` },
      C2: { from: 'C', 2: 'Bb5/3 A5/1 G5/4 F5/6 D5', 6: 'C6/4 Bb5/4 G5/4 E5/4', 7: 'F5 A5 C6 F6 E6 C6 A5 G5', 8: 'F5/8 r/8' },
      D: { chords: 'F F Gm Gm C7 C7 F C7', tune: `F5 F5/1 F5/1 A5 F5 C5/4 r/4 | r/8 A4 C5 F5/4 | G5 G5/1 G5/1 Bb5 G5 D5/4 r/4 | r/8 Bb4 D5 G5/4 |
        E5/1 F5/1 G5 C5/4 E5/1 F5/1 G5 C5/4 | Bb5 A5 G5 F5 E5 D5 C5/4 | F5 A5 F5 D5 C5/4 A4/4 | B4/4 C5/4 D5/4 E5/4` },
    },
    form: ['A, pluck, lead, march', 'A2, lead, lead, march duet', 'B, pluck, rude, tiptoe', 'A, bell, horn, march', 'C, lead, horn, march', 'C2, pluck, lead, march duet', 'D, horn, horn, drums', 'B2, bell, rude, tiptoe', 'A2, lead, rude, march duet'],
    grooves: {
      march: {
        base: { kick: 'X... .... x... ....', rim: '.... x... .... x.,,', tamb: '..o. ..o. ..o. ..o.' }, calm: { shaker: 'o.,. o.,. o.,. o.,.' },
        fight: { snare: 'x.ox x.,, x.ox x,x,', kick: '.... x... .... x.o.', hat: '..x. ..x. ..x. ..x.', block: '.... .... .... .... .... .... ..x. x...' },
        bass: '1--. .... 5--. ....', run: '1-.. 3-.. 5-.. 8-a-', chop: '.... x... .... x...', stab: '..x. ..x. ..x. ..xx', arp: '',
      },
      tiptoe: {
        base: { kick: 'x... .... x... ....', block: '.... o... .... o.o.', shaker: 'o.,. o.,. o.,. o.,.' }, calm: {},
        fight: { snare: '..,, x... ..,, x.ox', tom: 'x..x .... x..x ....', hat: 'x.x. x.x. x.x. x.x.', parp: '.... .... .... .... .... .... .... x...' },
        bass: '1-.. 5-.. 1-.. 5-..', run: '1-1. 5-5. 8-8. 5-a-', chop: '', stab: 'x... .... .... ..x.', arp: '1.2. 3.2. 1.2. 3.2.',
      },
      drums: {
        base: { kick: 'X... x... X... x...', rim: '..oo ..oo ..oo ..oo' }, calm: {},
        fight: { snare: 'x,ox x,ox x,ox xxxx', tom: '.... .... .... .... .... .... x.x. xx..', clap: '.... X... .... X...' },
        bass: '1--- .... .... ....', run: '1-.. 1-.. 5-.. 5-a-', chop: '', stab: '.... .... ..x. x... .... .... .... ....', arp: '',
      },
    },
  },

  m2: {
    name: 'Mind the Gauge', key: 'E', mode: 'dorian', scale: 'E F# G A B C# D', bpm: 138, swing: 0, unit: 2,
    what: 'an engine that will not stop: a chugging bass, pipes struck with spanners, a low reed and steam whistles',
    sections: {
      A: { chords: 'Em Em A Em G A Em Bm', tune: `E4 G4/1 A4/1 r B4 r A4 G4 E4 | r/4 D4 E4 G4/4 F#4/4 | E4 A4/1 B4/1 r C#5 r B4 A4 E4 | r/4 G4 F#4 E4/8 |
        G4 B4/1 C#5/1 r D5 r B4 G4/4 | C#5/4 B4 A4 E4 A4 C#5/4 | B4 B4/1 B4/1 r D5 B4 A4 F#4 G4 | F#4 r F#4 A4 B4/8` },
      A2: { from: 'A', 2: 'r/4 D4 E4 G4 A4 B4 D5', 4: 'r/4 B4 A4 G4 F#4 E4/4', 8: 'F#4 A4 B4 D5 F#5/8' },
      B: { chords: 'G A Bm Em G A Bm Bm', tune: `D5/8 G5/8 | F#5/4 E5/4 C#5/8 | D5/4 F#5/4 B5/6 A5 | G5/12 r/4 |
        B5/6 A5 G5/4 D5/4 | E5/4 C#5/4 A5/8 | F#5 G5 F#5 D5 B4/4 D5/4 | F#5/10 r/6` },
      B2: { from: 'B', 1: 'D5/6 E5 G5/8', 4: 'G5/6 F#5 E5/4 B4/4', 6: 'C#6/6 B5 A5/4 E5/4', 8: 'B5/6 F#5 D5/4 r/4' },
      C: { chords: 'Em D A Em Em D A Bm', tune: `r E5 r E5 D5/1 E5/1 G5 r/4 | r D5 r D5 C#5/1 D5/1 F#5 r/4 | r C#5 r E5 A5 G5 E5 C#5 | B4 E5 r B4 G4/4 r/4 |
        r G5 r G5 F#5/1 G5/1 B5 r/4 | r F#5 r F#5 E5/1 F#5/1 A5 r/4 | E5 G5 E5 C#5 A4 C#5 E5 A5 | F#5/3 D5/3 B4 r/8` },
      C2: { from: 'C', 3: 'r E5 r C#5 A4 C#5 E5 G5', 7: 'A5 G5 E5 G5 C#5 E5 A4 C#5', 8: 'D5/3 F#5/3 B5 r/8' },
      D: { chords: 'Em Em Em A G A Em Bm', tune: `E4/6 r G4 E4 r/4 | D4/6 r B3/4 r/4 | E4/6 r G4 A4 B4/4 | C#5/6 B4 G4 E4 r/4 |
        D5/6 r B4 G4 r/4 | C#5/6 r A4 E4 r/4 | G4/3 A4/3 B4 D5/3 E5/3 F#5 | F#5/3 F#5/3 F#5 D5 C#5 B4 A4` },
    },
    form: ['A, toot, toot, chug', 'A2, pluck, rude, chug', 'B, lead, horn, steam', 'C, bell, rude, chug', 'A, toot, toot, chug duet', 'D, toot, horn, tank', 'B2, lead, horn, steam duet', 'C2, bell, rude, chug', 'A2, pluck, toot, chug duet'],
    grooves: {
      chug: {
        base: { kick: 'X... x... X... x...', clank: '.... x... .... x..o', shaker: 'x,o, x,o, x,o, x,o,' }, calm: {},
        fight: { snare: '.... X... .... X..,', kick: '..x. ..x. ..x. ..x.', hat: 'x,x, x,x, x,x, x,x,', clank: '..x. ..x. .x.. x.x.', tom: '.... .... .... .... .... .... ..x. xx..' },
        bass: '1.11 1.1. 1.11 5.7.', run: '1111 8.11 1111 57a.', chop: '', stab: '.... ..x. .... ..x.', arp: '3.1. 2.1. 3.1. 2.1.',
      },
      steam: {
        base: { kick: 'X... x... X... x...', hiss: '.... ..x. .... ..x.', clank: 'o... .... .... ..x.' }, calm: { shaker: 'o,o, o,o, o,o, o,o,' },
        fight: { snare: '.... X... .... X.ox', hat: 'x.x. x.x. x.x. x.x.', open: '.... .... .... .... .... .... .... ..x.', conga: '..x. .x.. ..x. .xx.' },
        bass: '1-.1 ..1. 5-.5 ..a.', run: '1.81 .18. 5.85 .5a.', chop: 'x--- ---- .... ....', stab: 'x..x ..x. .... ....', arp: '1.2. 3.2. 4.3. 2.3.',
      },
      tank: {
        base: { kick: 'X..x ..x. X..x ....', tom: '.... x... ..x. x...', clank: '.... .... x... .... .... .... x.o. ....' }, calm: {},
        fight: { snare: '..,, x,,. ..,, x,xx', hat: '..x. ..x. ..x. ..x.', hiss: 'x... .... .... .... .... .... .... x...', clap: '.... X... .... X...' },
        bass: '1--- --.1 7-5- ....', run: '1.1. 11.1 7.5. 7.a.', chop: '', stab: '.... .... .... xx.. .... .... .... x...', arp: '',
      },
    },
  },

  m3: {
    name: 'Round and Round', key: 'A', mode: 'mixolydian and major', scale: 'A B C# D E F# G#', spice: 'G', bpm: 128, steps: 12, swing: 0, unit: 1,
    what: 'the big drum turns: twelve-eight, a tune that goes in circles, washboard and a loose sock of a bass',
    sections: {
      A: { chords: 'A D A E F#m D Bm/E A', tune: `A4/2 C#5 E5/2 A5 G#5/2 F#5 E5/3 | F#5/2 D5 A4/2 D5 F#5/2 G#5 A5/3 | E5/2 C#5 A4/2 C#5 E5 F#5 E5 C#5/3 | B4/2 C#5 D5/2 C#5 B4/6 |
        A5/2 F#5 C#5/2 F#5 A5/2 B5 A5/3 | F#5/2 A5 D6/2 A5 F#5/2 E5 D5/3 | B4 C#5 D5 F#5/3 E5 D5 C#5 B4/3 | A4/3 r/2 E5 A5/3 r/3` },
      A2: { from: 'A', 3: 'E5/2 A5 G#5/2 E5 C#5/2 B4 A4/3', 4: 'B4/2 D5 G#5/2 D5 B4/6', 7: 'D5 C#5 B4 F#5/3 G#5 F#5 E5 D5/3', 8: 'C#5/2 B4 A4/2 E5 A5/3 r/3' },
      B: { chords: 'Bm E A F#m Bm E A A7', tune: `D5 F#5 B5 F#5/3 D5 F#5 B5 A5/3 | G#5 B5 G#5 E5/3 D5 E5 G#5 B5/3 | C#6/2 B5 A5/2 E5 C#5/2 E5 A5/3 | A5/2 G#5 F#5/2 C#5 A4/2 C#5 F#5/3 |
        D5/3 F#5/3 B5/2 A5 F#5/3 | E5/3 G#5/3 D6/2 B5 G#5/3 | C#6/3 A5/2 E5 F#5/2 E5 C#5/3 | A4/2 C#5 E5/2 G5 A5/6` },
      C: { chords: 'D D A A E D A E', tune: `F#5/5 D5 F#5/2 A5 F#5/3 | E5/2 D5 B4/2 D5 A4/6 | C#5/5 A4 C#5/2 E5 C#5/3 | B4/2 A4 F#4/2 A4 E4/6 |
        G#4/3 B4/3 E5/3 G#5/3 | F#5/2 E5 D5/2 A4 F#4/6 | A4/2 C#5 E5/2 C#5 F#5/2 E5 C#5/3 | B4/6 E5/3 r/3` },
      C2: { from: 'C', 2: 'G#5/2 F#5 D5/2 F#5 A5/6', 4: 'E5/2 C#5 B4/2 C#5 A4/6', 8: 'B4/3 E5/3 G#5/3 B5/3' },
      D: { chords: 'A G D A A G E E', tune: `A4 C#5 E5 A4 C#5 E5 A5/3 E5/3 | G4 B4 D5 G4 B4 D5 G5/3 D5/3 | F#4 A4 D5 F#4 A4 D5 F#5/3 A5/3 | E5/2 D5 C#5/2 B4 A4/3 r/3 |
        C#5 E5 A5 C#5 E5 A5 C#6/3 A5/3 | B4 D5 G5 B4 D5 G5 B5/3 G5/3 | G#5/3 F#5/3 E5/3 D5/3 | E5 E5 E5 G#5 G#5 G#5 B5 B5 B5 D6/3` },
      D2: { from: 'D', 4: 'C#5/2 E5 A5/2 E5 C#5/3 r/3', 7: 'B5/3 G#5/3 F#5/3 D5/3', 8: 'E5 G#5 B5 E5 G#5 B5 D6/3 B5/3' },
    },
    form: ['A, bell, lead, turn', 'B, pluck, rude, turn', 'A2, lead, lead, turn duet', 'C, horn, horn, wobble', 'D, pluck, rude, spin', 'B, bell, lead, turn duet', 'A, pluck, toot, turn', 'C2, lead, horn, wobble duet', 'D2, bell, rude, spin duet'],
    grooves: {
      turn: {
        base: { kick: 'X.. ..o x.. ...', scrub: 'x.o x.o x.o x.o', rim: '... x.. ... x..' }, calm: {},
        fight: { snare: '... X.. ... X.,', kick: '... ... ..x ..x', hat: 'x.x x.x x.x x.x', clap: '... X.. ... X..', tom: '... ... ... ... ... ... x.x x.x' },
        bass: '1-. 5-. 8-. 5-.', run: '1-1 3-3 5-5 8-a', chop: '..x ... ..x ...', stab: '... ..x x.. ...', arp: '123 212 323 212',
      },
      wobble: {
        base: { kick: 'X.. ... ..x ...', scrub: 'x.. o.. x.. o..', conga: '... ..x ... x.x' }, calm: {},
        fight: { snare: '... ... X.. ...', hat: 'x.x x.x x.x x.x', tom: 'x.. ..x ... ... x.. ..x ... x.x', parp: '... ... ... ... ... ... ... x..' },
        bass: '1-- --. 5-- --a', run: '1-. 1.8 5-. 5.a', chop: 'x-- ... ... ...', stab: '... ... x.. x..', arp: '1.2 3.2 1.2 3.2',
      },
      spin: {
        base: { kick: 'X.. x.. X.. x..', scrub: 'xoo xoo xoo xoo' }, calm: {},
        fight: { snare: '..x ..x ..x ..x', clap: '... X.. ... X..', hat: 'x.x x.x x.x x.x', tom: '... ... ... ... ... ... xxx xxx' },
        bass: '1-. 1-. 5-. 5-.', run: '1.8 1.8 5.8 7.a', chop: '', stab: 'x.. ... x.. ...', arp: '',
      },
    },
  },

  m4: {
    name: 'Too Many Cooks', key: 'G', mode: 'minor, sharp seventh', scale: 'G A Bb C D Eb F F#', bpm: 172, swing: 0, unit: 2,
    what: 'pans, steam and shouting: very fast, offbeat chops, hand claps, everybody running with something hot',
    sections: {
      A: { chords: 'Gm Gm D7 Gm Cm Gm D7 Gm', tune: `G4 Bb4 D5 G5/4 F#5 G5 D5 | Eb5/4 D5 Bb4 r G4 Bb4 C5 | D5 F#5 A5 C6/4 Bb5 A5 F#5 | G5/4 r D5 Bb4/4 r/4 |
        C5 Eb5 G5 C6/4 Bb5 G5 Eb5 | D5/4 G5 D5 Bb4 C5 D5/4 | F#5 G5 A5 F#5 Eb5 D5 C5 A4 | Bb4 A4 G4/4 r D5 G5/4` },
      A2: { from: 'A', 2: 'Bb5/4 A5 G5 r D5 Eb5 D5', 4: 'Bb5 A5 G5 D5 Bb4/4 r/4', 6: 'D5 G5 Bb5 D6/4 Bb5 G5 D5', 8: 'G5 F#5 G5/4 r/8' },
      B: { chords: 'Eb Bb Cm D7 Eb Bb Cm D7', tune: `Bb5/1 Bb5/1 G5 Eb5 G5 Bb5/4 C6 Bb5 | F5/1 F5/1 D5 Bb4 D5 F5/4 G5 F5 | Eb5/1 Eb5/1 C5 G4 C5 Eb5/4 F5 Eb5 | D5 C5 A4 C5 F#5/4 A5/4 |
        G5/4 Bb5/4 Eb6/6 D6 | D6 C6 Bb5 F5 D5/4 F5/4 | Eb5 G5 C6 G5 A5 G5 Eb5 C5 | D5 r D5 r F#5 A5 D6/4` },
      B2: { from: 'B', 4: 'D5 F#5 A5 C6 A5/4 F#5/4', 7: 'C6 G5 Eb5 G5 C5 Eb5 G5 A5', 8: 'F#5 r F#5 r A5 F#5 D5/4' },
      C: { chords: 'Gm Cm F Bb Eb Cm D7 D7', tune: `D6 r/6 Bb5 r/6 | G5 r Eb5 r C5/4 r/4 | C6 r/6 A5 r/6 | F5 r D5 r Bb4/4 r/4 |
        G5 r G5 Bb5 Eb5/4 r/4 | C6 r G5 r Eb5 D5 C5/4 | F#5 r A5 r C6 r A5 r | D6/6 C6 A5 F#5 D5/4` },
      C2: { from: 'C', 2: 'G5 r Eb5 G5 C6/4 r/4', 4: 'F5 r D5 F5 Bb5/4 r/4', 7: 'C6 r A5 r F#5 r D5 r' },
      D: { chords: 'Gm F Eb Bb Gm F Cm D7', tune: `G5 A5 Bb5 A5 G5 D5 Bb4 D5 | F5 G5 A5 G5 F5 C5 A4 C5 | Eb5 F5 G5 F5 Eb5 Bb4 G4 Bb4 | D5 Bb4 D5 F5 Bb5/4 F5/4 |
        D6/3 Bb5/3 G5 r Bb5 D6 Bb5 | C6/3 A5/3 F5 r A5 C6 A5 | G5/3 Eb5/3 C5 r Eb5 G5 C6 | A5 F#5 D5 C5 A4 C5 Eb5 F#5` },
      D2: { from: 'D', 4: 'Bb5 F5 D5 F5 Bb5 C6 D6/4', 7: 'Eb6/3 C6/3 G5 r C6 Bb5 G5', 8: 'F#5 A5 C6 A5 F#5 Eb5 D5 C5' },
    },
    form: ['A, pluck, rude, sizzle', 'A2, bell, lead, sizzle', 'B, pluck, horn, sizzle', 'C, bell, bell, cold', 'A, lead, rude, sizzle duet', 'D, pluck, lead, chase', 'B2, toot, horn, sizzle duet', 'C2, bell, horn, cold', 'D2, lead, rude, chase duet', 'A2, pluck, rude, sizzle duet'],
    grooves: {
      sizzle: {
        base: { kick: 'X... .... X... ....', clap: '.... o... .... o...', shaker: 'x.o. x.o. x.o. x.o.' }, calm: { pan: '.... .... .... ..x. .... .... ..x. ....' },
        fight: { snare: '.... X... .... X...', kick: '.... ..x. .... ..x.', hat: '..x. ..x. ..x. ..x.', conga: 'x..x ..x. x..x ..xx', pan: '.... ..x. ..x. .... ..x. ..x. ..x. x...' },
        bass: '1--. .... 5--. ....', run: '1-.. 8-.. 5-.. 8-a-', chop: '..x. ..x. ..x. ..x.', stab: '.... .... .... .... x... ..x. .... ....', arp: '',
      },
      cold: {
        base: { kick: 'x... .... .... ....', pan: '.... x... .... x...', drip: '.... .... ..x. .... .... .... .... ....' }, calm: {},
        fight: { kick: '.... .... x..x ....', snare: '.... x... .... x.oo', hat: 'x.x. x.x. x.x. x.x.', tom: '..x. ..x. ..x. ....' },
        bass: '1--- .... .... ....', run: '1-.. ..1- ..5- ..a-', chop: '', stab: '.... .... ..xx ....', arp: '..1. ..2. ..3. ..2.',
      },
      chase: {
        base: { kick: 'X... x... X... x...', shaker: 'xoxo xoxo xoxo xoxo' }, calm: { clap: '.... o... .... o...' },
        fight: { snare: '.... X..o .o.. X.oo', hat: 'x.x. x.x. x.x. x.x.', clap: '.... X... .... X...', tom: '.... .... .... .... .... .... x.x. xxxx' },
        bass: '1-.. 5-.. 1-.. 5-..', run: '1-1- 8-8- 5-5- 7-a-', chop: '..x. ..x. ..x. ..x.', stab: 'x... .... x... ....', arp: '',
      },
    },
  },

  m5: {
    name: 'Something in the Pipe', key: 'B', mode: 'minor', scale: 'B C# D E F# G A A#', spice: 'F Bb G#', bpm: 96, swing: .26, unit: 2,
    what: 'low and slinky, on tiptoe through something warm: a bass that slides, drips for a drum kit, a reed with a blocked nose',
    sections: {
      A: { chords: 'Bm Bm Em Bm G F#7 Bm Bm', tune: `r B3 D4/3 C#4/1 E4 F4/1 E4/1 D4 r | B3/4 A3 F#3/4 r/6 | r E4 G4/3 F#4/1 A4 Bb4/1 A4/1 G4 r | F#4/4 D4 B3/6 r/4 |
        r G4 B4/3 A4/1 G4 F#4 D4/4 | E4/3 D4/1 C#4 F#3 A#3/4 C#4/4 | D4/3 C#4/1 B3 F#4/6 r/4 | F#4/1 E4/1 D4/1 C#4/1 B3/4 r/8` },
      A2: { from: 'A', 2: 'B3 D4 A3 B3 F#3/4 r/4', 4: 'F#4/4 A4/3 F#4/1 D4/4 r/4', 7: 'D4/3 F#4/1 B4 F#4/6 r/4', 8: 'F#4 E4/1 D4/1 B3/4 r/8' },
      B: { chords: 'Em Em Bm Bm Em F#7 Bm F#7', tune: `B4/6 G4 E5/6 r | D5/3 C#5/3 B4 G4/8 | F#4/6 D4 B4/6 r | A4/3 G4/3 F#4 D4/8 |
        G4/4 B4 E5 G5/6 F#5 | E5/3 C#5/3 A#4 F#4/8 | B4/3 D5/3 F#5 B5/4 A5/4 | F#5/6 E5 C#5/4 r/4` },
      B2: { from: 'B', 2: 'D5/3 E5/3 D5 B4/8', 4: 'D5/3 C#5/3 B4 F#4/8', 8: 'C#5/6 A#4 F#4/4 r/4' },
      C: { chords: 'G A D Bm G A F#7 F#7', tune: `r/3 D5/1 r B4 r/3 G4/1 B4/4 | r/3 E5/1 r C#5 r/3 A4/1 C#5/4 | r/3 F#5/1 r D5 A4 D5 F#5/4 | F#5/3 E5/1 D5/4 B4/4 r/4 |
        r/3 G5/1 r D5 r/3 B4/1 D5/4 | r/3 A5/1 r E5 r/3 C#5/1 E5/4 | F#5 r E5 r C#5 r A#4 r | F#4/6 G4/1 G#4/1 A#4/8` },
      D: { chords: 'Bm Em A D G Em F#7 Bm', tune: `F#4/1 G4/1 F#4 B4 D5 C#5/3 B4/1 F#4/4 | G4/1 A4/1 G4 E4 B4 G4/8 | E4/1 F#4/1 E4 A4 C#5 B4/3 A4/1 E4/4 | F#4/1 G4/1 F#4 D4 A4 F#4/8 |
        B4 D5 G5/3 F#5/1 D5 B4 G4/4 | E5 r B4 r G4 A4 B4/4 | C#5/3 A#4/3 F#4 E5/3 C#5/3 A#4 | B4/4 r F#4 B3/4 r/4` },
      D2: { from: 'D', 2: 'G4/1 A4/1 B4 E5 B4 G4/8', 4: 'F#4/1 G4/1 A4 D5 F#5 D5/8', 8: 'B4 F#4 D4 F#4 B3/4 r/4' },
    },
    form: ['A, toot, toot, creep', 'B, lead, horn, creep', 'A2, pluck, rude, creep', 'C, bell, lead, drips', 'D, pluck, rude, rats', 'A, toot, toot, creep duet', 'B2, lead, horn, creep duet', 'D2, bell, rude, rats duet'],
    grooves: {
      creep: {
        base: { kick: 'X... ..o. ..x. ....', rim: '.... x... .... x...', drip: '.... .... .... ..x. ..o. .... .... ....' }, calm: { shaker: '..o. ..o. ..o. ..o.' },
        fight: { snare: '.... X..o .o.. X...', kick: '..o. .... ...x ....', hat: 'x.xo x.xo x.xo x.xo', conga: '...x ..x. ...x .xx.', parp: '.... .... .... .... .... .... .... ..x.' },
        bass: '1--. ..7. 8-.. 5.a-', run: '1-.1 .87. 8-.7 5.a-', chop: '', stab: '.... ...x .... ....', arp: '.... 1.2. ..3. ....',
      },
      drips: {
        base: { kick: 'x... .... ..o. ....', drip: '..x. .... x... ..x. .... ..x. .... x...', rim: '.... .... x... ....' }, calm: {},
        fight: { kick: '.... x... .... x..o', snare: '.... .... X... ....', hat: '..x. ..x. ..x. ..xx', tom: 'x..x .... .... .... x..x .... ..x. x...' },
        bass: '1--- --.. 5-.. ....', run: '1-.1 ..8. 5-.5 ..a-', chop: 'x--- ---- .... ....', stab: '.... .... ..x. ..x.', arp: '',
      },
      rats: {
        base: { kick: 'x... x... x... x...', block: '..o. ..oo ..o. ..oo', shaker: 'o,o, o,o, o,o, o,o,' }, calm: {},
        fight: { snare: '.... x.,, .... x.ox', hat: '..x. ..x. ..x. ..x.', clap: '.... X... .... X...', tom: '.... .... .... .... .... .... .... xxxx' },
        bass: '1-.. 5-.. 1-.. 5-..', run: '1-1. 5-5. 8-7. 5-a.', chop: '..x. ..x. ..x. ..x.', stab: 'x... .... .... ..x.', arp: '',
      },
    },
  },

  m6: {
    name: 'The Last Flush', key: 'C', mode: 'minor, sharp seventh', scale: 'C D Eb F G Ab Bb B', bpm: 152, swing: 0, unit: 2,
    what: 'the last stand: horns in two rows, big skins, a hymn to the golden toilet in the middle and no time to sit down',
    sections: {
      A: { chords: 'Cm Ab Fm G7 Cm Ab Bb G7', tune: `C5/3 G4/1 C5/4 Eb5/3 D5/1 C5/4 | Ab5/6 G5 Eb5/4 C5/4 | F5/3 C5/1 F5/4 Ab5/3 G5/1 F5/4 | D6/4 B5/4 G5/6 r |
        Eb6/4 D6 C6 G5/4 Eb5/4 | C6/4 Bb5 Ab5 Eb5/4 Ab5/4 | Bb5/3 Ab5/1 F5/4 D5 F5 Bb5 D6 | B5/6 G5 D5 F5 G5 B5` },
      A2: { from: 'A', 2: 'Ab5/4 C6/4 Eb5/4 C5/4', 4: 'D6 B5 G5 B5 D6/6 r', 7: 'D6/3 C6/1 Bb5/4 F5 Ab5 Bb5 D6', 8: 'B5/4 D6/4 G5/4 r/4' },
      B: { chords: 'Cm Cm Fm Cm Ab Bb G7 G7', tune: `C5 C5/1 C5/1 Eb5 C5 F5 Eb5 C5 G4 | C5 C5/1 C5/1 Eb5 G5 F5/4 Eb5/4 | F5 F5/1 F5/1 Ab5 F5 Bb5 Ab5 F5 C5 | Eb5 G5 C6 G5 Eb5/4 r/4 |
        C6 C6/1 C6/1 Ab5 C6 Eb6/4 C6/4 | D6 D6/1 D6/1 Bb5 D6 F6/4 D6/4 | B5 G5 D5 G5 B5 D6 B5 G5 | G5/4 Ab5/4 B5/6 r` },
      B2: { from: 'B', 2: 'C5 C5/1 C5/1 G5 Eb5 Ab5/4 G5/4', 4: 'C6 G5 Eb5 G5 C6/4 r/4', 7: 'D6 B5 G5 B5 F6 D6 B5 D6', 8: 'G5 G5/1 G5/1 B5 D6 G6/6 r' },
      C: { chords: 'Eb Gm Ab Bb Cm Fm Bb G7', tune: `G5/8 Bb5/6 Ab5 | G5/4 F5/4 D5/8 | C5/4 Eb5/4 Ab5/6 G5 | F5/12 r/4 |
        Eb5/8 C6/6 Bb5 | Ab5/4 G5/4 F5/4 C5/4 | D5/4 F5/4 Bb5/4 D6/4 | B5/12 r/4` },
      C2: { from: 'C', 2: 'Bb5/4 F5/4 G5/8', 4: 'F5/4 Ab5/4 D6/4 r/4', 6: 'C6/4 Ab5/4 F5/4 Ab5/4', 8: 'D6/8 B5/4 r/4' },
      D: { chords: 'Fm G7 Cm Ab Fm G7 Ab G7', tune: `F5 Ab5 C6 Ab5 F5 Ab5 C6 F6 | D6 B5 G5 B5 D6 F6 D6 B5 | C6 G5 Eb5 G5 C6 Eb6 D6 C6 | Ab5/4 r Eb5 Ab5/4 C6/4 |
        F5/1 G5/1 Ab5 F5 C5 Ab5/1 Bb5/1 C6 Ab5 F5 | G5/1 Ab5/1 B5 G5 D5 B5/1 C6/1 D6 B5 G5 | C6/3 C6/3 C6 Eb6/3 C6/3 Ab5 | B5/3 B5/3 B5 D6 F6 G6/4` },
      D2: { from: 'D', 3: 'Eb6 C6 G5 C6 Eb6 G6 F6 Eb6', 4: 'C6/4 r Ab5 C6/4 Eb6/4', 7: 'Eb6/3 Eb6/3 C6 Ab5/3 C6/3 Eb6' },
    },
    form: ['A, horn, horn, stand', 'B, pluck, rude, ride', 'A2, lead, horn, stand duet', 'C, lead, lead, hymn duet', 'B2, toot, rude, ride duet', 'D, bell, lead, siren', 'A, horn, rude, stand duet', 'C2, horn, horn, hymn duet', 'D2, pluck, lead, siren duet', 'B2, toot, horn, ride duet'],
    grooves: {
      stand: {
        base: { kick: 'X..x ..x. X... x...', tom: 'x... ..x. ..x. ....', rim: '.... x... .... x...' }, calm: { shaker: 'x.o. x.o. x.o. x.o.' },
        fight: { snare: '.... X..o .... X.oo', hat: 'x.x. x.x. x.x. x.x.', kick: '.... .... ..x. ..x.', bigtom: 'x... .... .... .... .... .... x.x. x...', open: '.... .... .... ..x.' },
        bass: '1-.. 1-.. 1-.. 5-a-', run: '1-11 8-11 1-11 5-a-', chop: '', stab: 'x..x ..x. .... ....', arp: '1.2. 3.2. 4.3. 2.3.',
      },
      ride: {
        base: { kick: 'X... x... X... x...', shaker: 'xoxo xoxo xoxo xoxo', rim: '.... x... .... x...' }, calm: {},
        fight: { snare: '.... X... .... X...', hat: '..x. ..x. ..x. ..x.', clap: '.... X... .... X...', conga: 'x..x ..x. x..x .xx.', bigtom: '.... .... .... .... .... .... .... xxxx' },
        bass: '1.1. 1.1. 1.1. 5.a.', run: '1.81 .18. 1.81 .5a.', chop: '', stab: '.... ..x. .... ..xx', arp: '',
      },
      hymn: {
        base: { kick: 'X... .... .... ....', rim: '.... .... x... ....', tamb: '..o. ..o. ..o. ..o.' }, calm: {},
        fight: { kick: '.... ..x. .... ..x.', snare: '.... .... X... ....', hat: 'x.x. x.x. x.x. x.x.', bigtom: 'x... .... .... ..x. .... .... x.x. x.x.' },
        bass: '1--- ---- 5--- ----', run: '1--1 ..1. 5--5 ..a-', chop: 'x--- ---- ---- --..', stab: '', arp: '1.2. 3.2. 4.3. 2.3.',
      },
      siren: {
        base: { kick: 'X... x... X... x...', tom: '..x. ..x. ..x. ..x.' }, calm: { shaker: 'x.o. x.o. x.o. x.o.' },
        fight: { snare: 'x.ox x.ox x.ox xxxx', hat: '..x. ..x. ..x. ..x.', clap: '.... X... .... X...', bigtom: 'x... .... x... .... x... .... x.x. xxxx' },
        bass: '1-.. 1-.. 1-.. 1-..', run: '1-8- 1-8- 1-8- 1-a-', chop: '', stab: 'x... .... x... ....', arp: '',
      },
    },
  },
};

/** The two short ones: [seconds, instrument, midi note (or half tones, for a drum), length in seconds, loudness] */
const all = (t, inst, len, v, ...notes) => notes.map((m) => [t, inst, m, len, v]), run = (inst, v, ...l) => l.map(([t, m, d]) => [t, inst, m, d, v]);
export const STINGS = {
  /** Kengo is covered. C minor: the horns climb one step too far, sit down on it, and something lets go. 2.9 s */
  flop: { name: 'Oh, Number Twos', key: 'C', mode: 'minor', scale: 'C D Eb F G Ab Bb B', spice: 'F#', secs: 2.9, notes: [
    ...run('horn', .62, [0, 67, .13], [.16, 68, .13], [.32, 72, .34], [.74, 66, .3], [1.12, 65, .2], [1.36, 60, .95]), ...run('rude', .5, [.32, 60, .34], [.74, 54, .3], [1.12, 56, .2], [1.36, 51, .95]),
    ...run('bass', .9, [0, 43, .25], [.32, 44, .36], [.74, 42, .3], [1.12, 43, .2], [1.36, 36, .9]), [0, 'kick', 0, .3, .8], [.32, 'bigtom', 0, .4, .8], [.74, 'bigtom', -2, .4, .8], [1.12, 'snare', 0, .2, .5], [1.24, 'snare', 0, .2, .6], [1.36, 'kick', 0, .3, 1], [1.36, 'crash', 0, 1, .5], [2.28, 'parp', -5, .4, .95]] },
  /** The level is done. D major: a scramble up the stairs and a bow. 3.1 s */
  clear: { name: 'Flushed with Pride', key: 'D', mode: 'major', scale: 'D E F# G A B C#', secs: 3.1, notes: [
    ...run('horn', .62, [0, 62, .1], [.12, 66, .1], [.24, 71, .1], [.36, 69, .3], [.72, 67, .1], [.84, 71, .1], [.96, 76, .1], [1.08, 74, .3], [1.44, 73, .16], [1.62, 76, .16], [1.8, 74, 1.1]), ...run('pluck', .8, [0, 74, .2], [.12, 78, .2], [.24, 83, .2], [.36, 81, .3], [.72, 79, .2], [.84, 83, .2], [.96, 88, .2], [1.08, 86, .3], [1.44, 85, .2], [1.62, 88, .2], [1.8, 86, .8]),
    ...all(.36, 'chop', .3, .5, 62, 66, 69), ...all(1.08, 'chop', .3, .5, 62, 67, 71), ...all(1.44, 'chop', .3, .5, 61, 64, 69), ...all(1.8, 'horn', 1.1, .42, 54, 57, 66), ...all(1.8, 'chop', 1, .5, 62, 66, 69),
    ...run('bass', .9, [0, 38, .3], [.36, 42, .3], [.72, 43, .3], [1.08, 40, .3], [1.44, 45, .3], [1.8, 38, .9]), ...[0, .36, .72, 1.08, 1.44, 1.8].map((t) => [t, 'kick', 0, .3, .9]), ...[.18, .54, .9, 1.26, 1.62, 1.68, 1.74].map((t) => [t, 'snare', 0, .2, .55]), [1.8, 'crash', 0, 1, .8], ...run('bell', .5, [1.8, 86, .5], [1.91, 90, .5], [2.02, 93, .5]), [2.62, 'parp', 2, .3, .8]] },
};
