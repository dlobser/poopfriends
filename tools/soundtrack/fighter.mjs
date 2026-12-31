// Poofighter's band plays live in the game, bar by bar, from who is winning. These are its bars written out as pieces with a beginning and an end, all of
// them asked from the game's own arrange(): scene, section, bar, which singer (turn), how full (level 0..4), tempo and key.
const all = (n, from = 0) => Array.from({ length: n }, (_, i) => i + from);
const LEADS = ['ocarina', 'cat', 'marimba', 'box', 'chip', 'chip2', 'banjo', 'glock', 'bubble', 'parp'];
function book() {
  const bars = [], marks = [];
  const add = (what, unit, pass, list) => { marks.push({ bar: bars.length, bars: list.length, what, unit, pass }); bars.push(...list); };
  const sect = (what, scene, section, turn, bpm, o = {}) => add(what, section, o.pass ?? 2, (o.bars || all(8)).map((bar) => { const { bars: _, pass, each, ...rest } = o; return { scene, section, bar, turn, bpm, ...rest, ...(each ? each(bar) : {}) }; }));
  const home = (bpm, key, low = false) => add('home', null, 9, [{ bpm, key, len: 24, extra: [
    { part: 'tuba', m: 48, pos: 0, len: 6, v: 1 }, { part: 'boom', m: 0, pos: 0, len: 1, v: .8 }, ...[60, 64, 67].map((m) => ({ part: 'uke', m, pos: 0, len: 4, v: 1 })), { part: 'box', m: 72, pos: 0, len: 4, v: .9 }, { part: 'ocarina', m: 72, pos: 0, len: 12, v: .8 },
    { part: 'box', m: 79, pos: 4, len: 2, v: .6 }, { part: 'box', m: 84, pos: 8, len: 4, v: .6 }, ...[60, 64, 67].map((m) => ({ part: 'uke', m, pos: 12, len: 4, v: .7 })), { part: 'tuba', m: low ? 43 : 48, pos: 12, len: 6, v: .8 }] }]);
  return { bars, marks, add, sect, home };
}
export const PLANS = {
  title() {
    const b = book(), T = 112;
    b.sect('intro', 'title', 'chorus', 0, T, { pass: 0, each: (i) => ({ without: [...LEADS, ...(i < 2 ? ['tuba', 'egg', 'kick', 'brush'] : i < 4 ? ['kick', 'brush'] : i < 6 ? ['brush'] : [])] }) });
    for (const [s, t] of [['chorus', 0], ['verse', 0], ['chorus', 1], ['verse', 1]]) b.sect('through', 'title', s, t, T, { pass: 1 });
    b.sect('the break of the fight, played softly', 'play', 'break', 0, T, { level: 0, without: ['snare'] });
    b.sect('claps and hats, as when choosing fighters', 'select', 'chorus', 0, T); b.sect('claps and hats', 'select', 'verse', 1, T);
    b.sect('breakdown', 'results', 'verse', 0, T, { without: ['egg'] }); b.sect('music box', 'results', 'chorus', 0, T, { each: (i) => (i < 4 ? { without: ['tuba'] } : {}) });
    b.sect('building', 'select', 'chorus', 1, T, { each: (i) => (i < 4 ? { without: ['kick', 'clap', 'hat', 'brush'] } : {}) }); b.sect('the fight peeps in', 'play', 'verse', 0, T, { level: 1 }); b.sect('the fight peeps in', 'play', 'chorus', 2, T, { level: 1 });
    b.sect('last time', 'title', 'chorus', 0, T, { pass: 9, each: (i) => (i < 4 ? {} : { without: ['kick', 'brush', ...(i > 5 ? ['egg'] : [])], bpm: [T, T, 104, 90][i - 4] }) }); b.home(78, 0);
    return b;
  },
  fight() {
    const b = book();
    b.sect('intro: the crowd waits', 'play', 'verse', 0, 124, { pass: 0, level: 0, each: (i) => ({ without: [...LEADS, 'snare', ...(i < 2 ? ['uke', 'tuba', 'clap'] : i < 4 ? ['uke', 'clap'] : i < 6 ? ['clap'] : [])] }) });
    b.add('3, 2, 1, POOP!', 'count', 0, [{ scene: 'count', section: 'count', bar: 0, bpm: 112 }]);
    b.sect('level 1 of 5', 'play', 'verse', 0, 124, { pass: 1, level: 0 }); b.sect('level 1', 'play', 'chorus', 0, 126, { pass: 1, level: 0 });
    b.sect('level 2', 'play', 'verse', 1, 130, { pass: 1, level: 1 }); b.sect('level 2', 'play', 'chorus', 1, 132, { pass: 1, level: 1 });
    b.sect('the break', 'play', 'break', 0, 134, { pass: 1, level: 1 }); b.sect('level 3', 'play', 'chorus', 2, 137, { pass: 1, level: 2 });
    b.sect('level 3', 'play', 'verse', 0, 138, { level: 2 }); b.sect('level 3', 'play', 'chorus', 0, 139, { level: 2 });
    b.sect('the break, stripped', 'play', 'break', 0, 140, { level: 0, without: ['tom', 'boom'] });
    b.sect('level 4', 'play', 'verse', 1, 144, { level: 3 }); b.sect('level 4', 'play', 'chorus', 1, 146, { level: 3 });
    b.add('the lift', 'lift', 3, [{ scene: 'lift', section: 'lift', bar: 0, bpm: 148, level: 4 }]);
    for (const [s, t] of [['chorus', 0], ['break', 0], ['chorus', 2], ['verse', 1], ['chorus', 1]]) b.sect('match point, a tone up', 'play', s, t, 150, { pass: 3, level: 4, key: 2 });
    b.sect('the fanfare', 'fanfare', 'fanfare', 0, 138, { pass: 9, key: 2, bars: all(4), each: (i) => (i === 2 ? { bpm: 128 } : i === 3 ? { bpm: 112 } : {}) });
    b.home(84, 2); return b;
  },
  results() {
    const b = book(), T = 104;
    b.sect('intro', 'results', 'verse', 0, T, { pass: 0, each: (i) => ({ without: [...LEADS, ...(i < 2 ? ['tuba', 'egg'] : i < 5 ? ['egg'] : [])] }) });
    b.sect('through', 'results', 'verse', 0, T, { pass: 1 }); b.sect('through', 'results', 'chorus', 0, T, { pass: 1 });
    b.sect('marimba, as on the title', 'title', 'verse', 0, T, { without: ['kick'] }); b.sect('ocarina, as on the title', 'title', 'chorus', 0, T);
    b.sect('the break of the fight, softly', 'play', 'break', 0, T, { level: 0, without: ['snare', 'boom', 'tom', 'parp'] });
    b.sect('breakdown', 'results', 'verse', 0, T, { without: ['tuba', 'egg'] }); b.sect('music box and strings', 'results', 'chorus', 0, T, { without: ['egg'] });
    b.sect('music box', 'title', 'verse', 1, T, { without: ['kick', 'brush'] }); b.sect('the cat', 'title', 'chorus', 1, T);
    b.sect('again', 'results', 'verse', 0, T, { each: (i) => (i < 4 ? { without: ['egg'] } : {}) });
    b.sect('last time', 'results', 'chorus', 0, T, { pass: 9 }); b.sect('thinning out', 'results', 'chorus', 0, T, { pass: 9, bars: all(4, 4), without: ['egg'], each: (i) => (i > 5 ? { bpm: i === 6 ? 96 : 82, without: ['egg', 'bubble'] } : {}) }); b.home(70, 0);
    return b;
  },
  stings() {
    const b = book(), gap = (n = 1) => b.bars.push(...all(n).map(() => ({ bpm: 120, len: 12 })));
    b.add('the countdown', 'count', 1, [{ scene: 'count', section: 'count', bar: 0, bpm: 60 / .7 }]); gap();
    for (const c of ['C', 'F', 'G', 'Am']) { b.add(`a deposit in ${c}`, null, 1, [{ sting: 'deposit', chord: c, bpm: 132 }]); gap(); }
    b.add('match point', null, 1, [{ sting: 'matchpoint', chord: 'C', bpm: 132 }]); b.add('the lift', 'lift', 1, [{ scene: 'lift', section: 'lift', bar: 0, bpm: 148, level: 4 }]); gap();
    b.sect('the fanfare', 'fanfare', 'fanfare', 0, 138, { pass: 1, bars: all(4) }); return b;
  },
};
