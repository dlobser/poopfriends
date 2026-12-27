// node dev/script-test.mjs     the language: everything CONTRACT.md section 3 says must hold, and a good deal more. Add -v to see what was offered.
import { createScript } from '../js/script/index.js';
import { inflate } from '../js/script/pack.js';
import * as C from '../js/core/catalog.js';
import * as W from '../js/script/words.js';
import { TABLES, parseLine, readNames } from '../js/script/parse.js';

const V = process.argv.includes('-v'); let good = 0; const failed = [];
const ok = (cond, what) => { if (cond) good++; else { failed.push(what); console.log('  NOT', what); } return cond; };
const part = (name, fn) => { const g = good, f = failed.length, r = fn(), done = () => console.log(`${failed.length === f ? 'ok ' : 'BAD'} ${name}: ${good - g} checks`); return r && r.then ? r.then(done) : done(); };
const s = createScript(), HEAD = 'Unko is the rabbit\nMomo is the goose\n';
const errors = (p) => p.lines.filter((l) => l.kind === 'error').map((l) => `"${l.text}": ${l.error}${l.crash ? ' ' + l.crash : ''}`);
/** What one line does after the usual two names (and, with `before`, some lines first): the cues of that line. */
const cuesOf = (line, before = '') => { const text = HEAD + (before ? before + '\n' : '') + line, p = s.compile(text), n = text.split('\n').length - 1; return { p, l: p.lines[n], cues: p.cues.filter((c) => c.line === n) }; };

const EXAMPLES = `set: bathroom
music: sneaky
title: The Incident
Unko is the rabbit
Unko enters from the left
Unko enters from the left to the middle
Unko runs in from the right
Unko drops in from the top left
Unko walks to the middle
Unko walks to Momo
Unko walks to the toilet
Unko runs off to the right
Unko exits right
Unko leaves
Unko sneaks off
Unko turns left
Unko turns around
Unko turns to face us
Unko turns away
Unko turns toward Momo
Unko looks at Momo
Unko looks at us
Unko looks up
Unko waves at Momo
Unko poops
Unko does a squirt
Unko poops pellets
Unko poops a mountain
Unko poops to the right
Unko poops on Momo
Unko says: not again
Unko shouts: not again
Unko whispers: not again
Unko thinks: not again
Unko sings: not again
a toilet appears on the right
a toilet drops in
a toilet is here
the toilet disappears
Unko sits on the toilet
Unko picks up the plunger
Unko throws the plunger at Momo
Unko eats the chili
Unko gives the donut to Momo
Unko bonks Momo
Unko hugs Momo
Unko shoves Momo
Unko kicks Momo
Unko tickles Momo
Unko slips on the poop
the sign says: wet floor
camera pushes in on Momo
camera cuts to Momo
camera pulls back
camera pans to Momo
camera follows Momo
camera shakes
camera goes wide
caption: Later that day
sound: thunder
wait a beat
wait
wait 2 beats
wait 3 seconds
pause`.split('\n');

part('every example line compiles', () => { for (const e of EXAMPLES) { const pre = e === 'the toilet disappears' ? 'a toilet appears\n' : '', p = s.compile((e.startsWith('Unko is') ? '' : HEAD) + pre + e); ok(p.ok, `${e} -> ${errors(p)}`); } });
part('every act, poop, prop, theme, tune, place, edge and gait can be said', () => {
  for (const a in C.ACTS) for (const w of s.words.acts[a]) { const { l, cues } = cuesOf('Unko ' + w, 'Unko enters'), c = cues[cues.length - 1]; ok(l.kind === 'cue' && c && (c.act === a || (a === 'sit' && c.kind === 'sit')), `Unko ${w} is ${a}: ${l.error || JSON.stringify(c)}`); }
  for (const q in C.POOPS) for (const w of s.words.poops[q]) { const { cues, l } = cuesOf('Unko ' + w, 'Unko enters'); ok(cues[0] && cues[0].kind === 'poop' && cues[0].poop === q, `Unko ${w} is ${q} ${l.error}`); }
  for (const q in C.PROPS) for (const w of C.PROPS[q].words) { const { cues, l } = cuesOf(`a ${w} appears`); ok(cues[0] && cues[0].type === q, `a ${w} appears: ${l.error}`); }
  for (const t in C.THEMES) ok(s.compile('set: ' + t).set === t, t); for (const t in C.TUNES) ok(s.compile('music: ' + t).music === t, t); ok(s.compile('music: none').music === 'none', 'none');
  for (const e of C.EDGES) { const { cues } = cuesOf(`Unko enters from the ${e}`); ok(cues[0].from === e, 'from ' + e); }
  for (const e of Object.keys(C.PLACES)) { const { cues } = cuesOf(`Unko walks to the ${e}`, 'Unko enters from the left to the middle'); ok(cues[0].kind === 'go' && (e === 'middle' || cues[0].to === C.PLACES[e]), 'to ' + e); }
  for (const g in s.words.gaits) for (const w of s.words.gaits[g]) { const { cues, l } = cuesOf(`Unko ${w} to the right`, 'Unko enters'); ok(cues[0] && cues[0].gait === g, `${w} ${l.error}`); }
  for (const g of s.words.groups) { for (const l of g.lines) { const p = s.compile((/^the toilet/.test(l) ? 'a toilet appears\n' : '') + l); ok(p.ok, `how-to: ${errors(p)}`); } }
});

/* the owner's own way of writing, and many other ways of saying things: [line, the last cue has these fields, lines before] */
const SAYS = [
  ['unko enters screen from the top left', { kind: 'enter', from: 'top left' }], ['turns to the left', { kind: 'turn', who: 'rabbit', face: 'left' }, 'Unko enters'], ['poops to the right', { kind: 'poop', dir: 'right' }, 'Unko enters'],
  ['- turns left', { kind: 'turn', face: 'left' }, 'Unko enters'], ['UNKO ENTERS FROM THE LEFT.', { kind: 'enter', from: 'left', to: 0.26 }], ['Unko enters left', { kind: 'enter', from: 'left' }], ['Unko enters on the left side', { kind: 'enter', from: 'left' }], ['Unko comes in from the left hand side of the screen', { kind: 'enter', from: 'left' }],
  ['Unko walks onto the stage', { kind: 'enter' }], ['Unko arrives', { kind: 'enter' }], ['the rabbit enters', { kind: 'enter', who: 'rabbit' }], ['The bunny is sneaking in from the right', { kind: 'enter', gait: 'sneak', from: 'right' }], ['Unko tiptoes in', { kind: 'enter', gait: 'sneak' }], ['Unko falls from the sky', { kind: 'enter', from: 'top' }], ['Unko pops up in the middle', { kind: 'enter', from: 'bottom', to: 0.5 }], ['Unko comes up through the floor', { kind: 'enter', from: 'bottom' }], ['Unko climbs out of the toilet', { kind: 'enter', from: 'bottom' }], ['Unko is on the right', { kind: 'enter', poof: 'there', to: 0.74, t0: 0, dur: 0 }], ['Unko appears in the middle', { kind: 'enter', poof: 'puff', to: 0.5, dur: 0.125 }], ['there is a rabbit in the middle', { kind: 'enter', who: 'rabbit', to: 0.5 }],
  ['Unko walks over to Momo', { kind: 'go', to: { who: 'goose' } }, 'Unko enters\nMomo enters from the right'], ['Unko goes up to Momo', { kind: 'go', to: { who: 'goose' } }, 'Unko enters\nMomo enters'], ['Unko walks left', { kind: 'go', to: 0.26 }, 'Unko enters to the middle'], ['Unko walks to the left side of the screen', { kind: 'go', to: 0.26 }, 'Unko enters to the middle'], ['Unko moves to the centre', { kind: 'go', to: 0.5 }, 'Unko enters'], ['Unko runs across the stage', { kind: 'go', gait: 'run', to: 0.9 }, 'Unko enters'], ['Unko walks away from Momo', { kind: 'go' }, 'Unko enters\nMomo enters'], ['Unko stands next to Momo', { kind: 'go', to: { who: 'goose' } }, 'Unko enters\nMomo enters'], ['Unko hops back to the middle', { kind: 'go', gait: 'hop' }, 'Unko enters'], ['Unko runs around in circles', { kind: 'go', gait: 'run' }, 'Unko enters'],
  ['Unko chases Momo', { kind: 'go', gait: 'run', to: { who: 'goose' } }, 'Unko enters\nMomo enters'], ['Unko is smiling', { act: 'cheer' }],
  ['Unko walks off', { kind: 'exit' }], ['Unko runs away', { kind: 'exit', gait: 'run' }], ['Unko exits stage left', { kind: 'exit', to: 'left' }], ['Unko walks off to the left side', { kind: 'exit', to: 'left' }], ['Unko flies away', { kind: 'exit', to: 'top' }], ['Unko sinks through the floor', { kind: 'exit', to: 'bottom' }], ['Unko leaves the room', { kind: 'exit' }], ['Unko goes away', { kind: 'exit' }], ['Unko vanishes', { kind: 'exit', poof: 'puff', dur: 0.125 }],
  ['Unko faces left', { kind: 'turn', face: 'left' }], ['Unko turns to the camera', { kind: 'turn', face: 'front' }], ['Unko turns to face Momo', { kind: 'turn', face: { who: 'goose' } }], ['Unko turns his back on Momo', { kind: 'turn' }], ['Unko turns away from Momo', { kind: 'turn' }], ['Unko stares at the audience', { kind: 'look', at: 'us' }], ['Unko looks up at the ceiling', { kind: 'look', at: 'up' }], ['Unko looks to the left', { kind: 'look', at: 'left' }], ['Unko looks at the poop', { kind: 'look', at: 'down' }, 'Unko poops'], ['Unko looks at the toilet', { kind: 'look', at: { prop: 'toilet' } }],
  ['Unko waves to Momo', { act: 'wave', target: { who: 'goose' } }], ['Unko laughs at Momo', { act: 'laugh', target: { who: 'goose' } }], ['Unko bursts into tears', { act: 'cry' }], ['Unko is angry', { act: 'angry' }], ['Unko looks scared', { act: 'tremble' }], ['Unko is dancing', { act: 'dance' }], ['Unko starts to dance', { act: 'dance' }], ['Unko goes to sleep', { act: 'sleep' }], ['Unko dances in the middle', { act: 'dance' }], ['Unko shakes his head', { act: 'shake' }], ['Unko shakes her bum', { act: 'twerk' }], ['Unko jumps up and down', { act: 'jump' }], ['Unko kicks the bucket', { act: 'faint' }], ['Unko does a huge fart', { act: 'bigfart' }], ['Unko farts loudly', { act: 'fart' }], ['Unko moonwalks off to the right', { kind: 'exit', to: 'right' }], ['Unko is in love with Momo', { act: 'love' }], ['Unko tries to poop', { act: 'strain' }], ['Unko thinks hard', { act: 'think' }], ['Unko farts three times', { act: 'fart', times: 3 }], ['Unko sits down', { kind: 'sit', on: null }], ['Unko plays dead', { act: 'faint' }],
  ['Unko does a poo', { kind: 'poop', poop: 'poop' }], ['Unko takes a dump', { kind: 'poop' }], ['Unko does a giant poop', { poop: 'mountain' }], ['Unko drops some pellets', { poop: 'pellets' }], ['Unko poops out a cube', { poop: 'cube' }], ['Unko lays a brick', { poop: 'cube' }], ['Unko floods the bathroom', { poop: 'flood' }], ['Unko poops everywhere', { poop: 'flood' }], ['Unko poops left', { dir: 'left' }], ['Unko squirts to the left', { poop: 'squirt', dir: 'left' }], ['Unko squirts Momo', { poop: 'squirt', on: { who: 'goose' } }], ["Unko poops on Momo's head", { on: { who: 'goose' } }], ['Unko poops all over Momo', { on: { who: 'goose' } }], ['Unko poops on the floor', { dir: 'down' }], ['Unko poops in the toilet', { on: { prop: 'toilet' } }], ['Unko poops a mountain to the left', { poop: 'mountain', dir: 'left' }], ['Unko poops in the middle', { kind: 'poop' }], ['Unko pooped', { kind: 'poop' }], ['Unko poops on the donut', { on: { prop: 'donut' } }],
  ['Unko says "not again"', { kind: 'say', text: 'not again' }], ['Unko says not again', { kind: 'say', text: 'not again' }], ['Unko: not again', { kind: 'say', text: 'not again' }], ['Unko says to Momo: hi', { text: 'hi', to: { who: 'goose' } }], ['Unko yells: HEY: YOU', { how: 'shout', text: 'HEY: YOU' }], ['Unko asks Momo: why?', { how: 'say', text: 'why?' }], ['Unko wonders: what is that', { how: 'think' }], ['Unko screams', { how: 'shout' }], ['Unko sings a song', { how: 'sing' }], ['Unko says: 日本語 💩 ok', { text: '日本語 💩 ok' }], ['Unko (angrily): no', { text: 'no' }], ['Unko laughs: ha ha', { kind: 'say', text: 'ha ha' }], ['Unko says: # not a comment', { text: '# not a comment' }], ['Unko says: wait...', { text: 'wait...' }], ['Unko says: Momo poops. on the toilet for 3 seconds', { text: 'Momo poops. on the toilet for 3 seconds' }],
  ['there is a toilet on the right', { kind: 'prop', do: 'here', at: 0.74, t0: 0 }], ['a toilet on the left', { do: 'here', at: 0.26 }], ['a donut falls from the sky', { do: 'drop', type: 'donut' }], ['put a toilet in the middle', { do: 'appear', at: 0.5 }], ['a rubber duck appears next to Momo', { type: 'duck', do: 'appear' }], ['a can of beans appears', { type: 'beans' }], ['some flies appear', { type: 'fly' }], ['the toilet vanishes', { do: 'vanish' }, 'a toilet appears'], ['the toilet is gone', { do: 'vanish' }, 'a toilet appears'], ['a sign appears on the left that says: keep out', { type: 'sign', text: 'keep out', at: 0.26 }], ['the sign reads "no poop"', { text: 'no poop' }, 'a sign appears'],
  ['Unko sits down on the loo', { kind: 'sit', on: { prop: 'toilet' } }], ['Unko grabs the plunger', { kind: 'take', prop: 'plunger' }], ['Unko picks it up', { kind: 'take', prop: 'plunger' }, 'a plunger appears'], ['Unko chucks the toilet roll at Momo', { kind: 'throw', prop: 'roll', at: { who: 'goose' } }], ['Unko throws it at him', { kind: 'throw', at: { who: 'goose' } }, 'Momo enters\nUnko picks up the plunger'], ['Unko throws the plunger away', { kind: 'throw' }], ['Unko gives Momo the donut', { kind: 'give', prop: 'donut', to: { who: 'goose' } }], ['Unko gives Momo a hug', { kind: 'touch', how: 'hug' }], ['Unko puts down the plunger', { kind: 'throw', putdown: true }], ['Unko gobbles up the cake', { kind: 'eat', prop: 'cake' }], ['Unko eats', { kind: 'eat', prop: 'cake' }, 'a cake appears'], ['Unko hits Momo with the plunger', { kind: 'touch', how: 'bonk', target: { who: 'goose' } }], ['Unko punches Momo', { how: 'bonk' }], ['Unko pushes Momo over', { how: 'shove' }], ['Unko slips', { kind: 'slip' }], ['Unko trips over the donut', { kind: 'slip' }],
  ['the camera zooms in on Momo', { move: 'push', on: { who: 'goose' } }], ['zoom in on Unko', { move: 'push', on: { who: 'rabbit' } }], ['camera: close up on Momo', { move: 'cut' }], ['cut to Momo', { move: 'cut' }], ['camera zooms out', { move: 'pull' }], ['wide shot', { move: 'wide' }], ['camera pans left', { move: 'pan', on: 0.26 }], ['camera pushes in close on Unko', { move: 'push', zoom: C.CAMERA.near }], ['the room shakes', { move: 'shake' }], ['camera pushes in', { move: 'push' }], ['camera looks at the toilet', { move: 'pan', on: { prop: 'toilet' } }],
  ['caption "Later"', { how: 'caption', text: 'Later' }], ['narrator: Meanwhile...', { how: 'caption', text: 'Meanwhile...' }], ['the end', { how: 'title', text: 'The end' }], ['sound effect: sad trombone', { kind: 'sound', name: 'sad trombone' }], ['we hear thunder', { name: 'thunder' }], ['wait a moment', { kind: 'wait', dur: 1 }], ['wait for 3 seconds', { kind: 'wait', dur: 3 }], ['(beat)', { kind: 'wait', dur: 0.5 }], ['...', { kind: 'wait' }], ['an awkward silence', { kind: 'wait', dur: 2 }], ['wait half a second', { dur: 0.5 }], ['wait 2.5 seconds', { dur: 2.5 }],
  ['everybody laughs', { act: 'laugh' }, 'Unko enters\nMomo enters'], ['Unko and Momo dance', { act: 'dance' }], ['they hug each other', { kind: 'touch', how: 'hug', target: { who: 'goose' } }, 'Unko and Momo enter'], ['he poops', { kind: 'poop', who: 'rabbit' }, 'Unko enters'], ['Unko walks to the middle and poops', { kind: 'poop' }], ['Unko enters from the left, looks at us, and poops a cube', { poop: 'cube' }], ['Unko laughs while Momo cries', { act: 'cry', who: 'goose' }], ['then Unko farts', { act: 'fart' }], ['suddenly, Unko farts', { act: 'fart' }], ['let Unko dance', { act: 'dance' }],
];
const same = (a, b) => (a && b && typeof b === 'object' ? Object.keys(b).every((k) => same(a[k], b[k])) : a === b);
part('other ways of saying it', () => { for (const [line, want, before] of SAYS) { const { l, cues } = cuesOf(line, before), c = cues[cues.length - 1]; ok(l.kind === 'cue' && cues.some((q) => same(q, want)), `${line} -> ${l.error || JSON.stringify(c)} wanted ${JSON.stringify(want)}`); } });
part('setting up, in other words', () => {
  for (const [t, k, v] of [['set the scene: kitchen', 'set', 'kitchen'], ['scene: garden', 'set', 'garden'], ['Set kitchen', 'set', 'kitchen'], ['the set is the sewer', 'set', 'sewer'], ['we are in the kitchen', 'set', 'kitchen'], ['music: none', 'music', 'none'], ['sneaky music', 'music', 'sneaky'], ['play some sad music', 'music', 'sad'], ['music sneaky', 'music', 'sneaky'], ['title: X', 'title', 'X']]) ok(s.compile(t)[k] === v, `${t} -> ${k} ${s.compile(t)[k]} ${errors(s.compile(t))}`);
  for (const t of ['Unko is the rabbit', 'unko is a bunny.', 'call the rabbit Unko', 'the rabbit is called Unko', 'Unko = rabbit', 'Unko: rabbit', 'Captain Unko is the rabbit', '💩 is the rabbit', 'Ünkö is the rabbit']) { const p = s.compile(t); ok(p.ok && p.cast[0].id === 'rabbit' && !/bun/i.test(p.cast[0].name), `${t} ${errors(p)}`); }
  let p = s.compile('Unko enters\nUnko is the rabbit'); ok(p.ok, 'a name can be given after it is used'); p = s.compile('Captain Poo is the goose\ncaptain poo enters\nHonk poops'); ok(p.ok && p.cues.every((c) => c.who === 'goose') && p.cast[0].name === 'Captain Poo', 'two words in a name, and the old name still works');
  p = s.compile('Unko the rabbit enters\nUnko poops\nHonk hugs the rabbit'); ok(p.ok && p.cast[0].name === 'Unko' && p.cues[1].who === 'rabbit', 'named in passing ' + errors(p)); p = s.compile('Unko is the rabbit\nUnko the rabbit poops\nfollow the goose\nlook at the rabbit'); ok(p.ok, 'and again ' + errors(p)); p = s.compile('Bob the rabbit enters\nUnko is the rabbit\nBob poops'); ok(p.ok && p.cast[0].name === 'Unko' && p.cast.length === 1, 'the plain naming wins ' + errors(p));
  ok(!s.compile('Unko is the rabbit\nMomo is the rabbit').ok, 'one rabbit'); ok(!s.compile('camera is the rabbit').ok, 'a name that is taken'); ok(s.compile('Squirt enters\nSquirt does a squirt').cues.pop().poop === 'squirt', 'Squirt does a squirt');
});

part('time', () => {
  let r = cuesOf('Unko enters from the left'); ok(r.cues[0].dur === 1.625 && r.p.duration === 2.625, 'enter takes the distance times the gait'); r = cuesOf('Unko runs in from the left'); ok(r.cues[0].dur === 0.75, 'running is quicker ' + r.cues[0].dur);
  ok(cuesOf('Unko enters from the left slowly').cues[0].dur > 2.7 && cuesOf('Unko slowly enters from the left').cues[0].dur > 2.7 && cuesOf('Unko enters from the left quickly').cues[0].dur <= 1, 'slowly, quickly'); ok(cuesOf('Unko laughs for 3 seconds', 'Unko enters').cues[0].dur === 3 && cuesOf('Unko laughs for 4 beats', 'Unko enters').cues[0].dur === 2, 'for ...'); ok(cuesOf('Unko poops twice', 'Unko enters').cues.length === 2, 'twice');
  let p = s.compile(HEAD + 'Unko enters\nMomo enters\nUnko laughs\nmeanwhile Momo cries\nwhile Momo looks up\nUnko poops'); const at = (n) => p.lines[n]; ok(at(4).t0 === at(5).t0 && at(6).t0 === at(5).t0 && at(7).t0 === at(5).t0 + 2.5, 'meanwhile starts together; the next line waits for the longest');
  p = s.compile(HEAD + 'Unko enters\nUnko dances\nMomo enters\nMomo laughs\nUnko stops in the middle\nMomo laughs'); let c = p.cues.find((q) => q.act === 'dance'); ok(c.t0 + c.dur === p.lines[6].t0 && p.lines[4].t0 === c.t0 + 4, 'a dance goes on until their next line'); p = s.compile('Bun-Bun dances'); c = p.cues[1]; ok(c.t0 + c.dur === p.duration, 'or until the end');
  p = s.compile(HEAD + 'Unko enters\nUnko walks to the right\nmeanwhile Unko says: hi\nmeanwhile Unko poops'); ok(p.lines[4].t0 === p.lines[3].t0 && p.cues.find((q) => q.kind === 'say').t0 === p.lines[3].t0 && p.cues.find((q) => q.kind === 'poop').t0 === p.lines[3].t0 + p.lines[3].dur, 'walk and talk; but a second thing for the same body waits its turn');
  c = cuesOf('Unko says: ' + 'word '.repeat(20)).cues.pop(); ok(c.dur >= 20 * C.TIME.word + C.TIME.sayTail && c.dur < 20 * C.TIME.word + C.TIME.sayTail + 0.2, 'a bubble stays as long as it takes to read'); ok(cuesOf('Unko says: hi').cues.pop().dur === 2, 'a short one too');
  p = s.compile(HEAD + 'Unko poops\nMomo waves at Unko'); ok(p.ok && p.cues[0].kind === 'enter' && p.cues[0].who === 'rabbit' && p.cues.filter((q) => q.kind === 'enter').length === 2, 'somebody used first walks in');
  p = s.compile('Bun-Bun enters\nCubby enters\nSquirt enters\nHonk enters\nPatty enters\nBun-Bun waves'); ok(p.lines[4].kind === 'error' && p.lines[5].kind === 'cue' && p.cues.filter((q) => q.kind === 'enter').length === 4 && p.lines[4].fix.length, 'the fifth friend is marked and skipped'); const xs = p.cues.filter((q) => q.kind === 'enter').map((q) => q.to).sort(); ok(xs.every((x, i) => !i || x - xs[i - 1] > 0.12), 'nobody stands in anybody ' + xs);
  p = s.compile('Bun-Bun enters\nBun-Bun faints\nBun-Bun walks to the right'); ok(p.cues.some((q) => q.act === 'getup'), 'gets up before walking'); p = s.compile('Unko is the rabbit\nMomo is the goose\nMomo is on the right\nUnko poops on Momo'); ok(p.cues.map((q) => q.kind).join() === 'enter,enter,go,poop' && p.cues[3].dir === 'right', 'walks over first ' + p.cues.map((q) => q.kind));
  p = s.compile('Bun-Bun enters\ngarbage zzz qqq\nBun-Bun poops'); ok(!p.ok && p.lines[1].t0 === -1 && p.lines[2].t0 === p.lines[0].dur && p.cues.length === 2, 'a bad line changes nothing around it'); ok(s.compile('wait 60 seconds\nwait 60 seconds').tooLong, 'too long is said'); ok(s.compile('').duration === 1 && s.compile('').ok, 'nothing at all');
  p = s.compile('Bun-Bun throws the plunger at Honk\nHonk throws the plunger at Bun-Bun\na plunger appears\nHonk picks up the second plunger'); ok(p.ok && p.cues.filter((q) => q.kind === 'prop').length === 2 && p.cues.at(-1).prop === 'plunger 2', 'things have ids ' + errors(p));
});

const SHAPES = { enter: ['who', 'from', 'to', 'gait'], exit: ['who', 'to', 'gait'], go: ['who', 'to', 'gait'], turn: ['who', 'face'], look: ['who', 'at'], act: ['who', 'act', 'target', 'times'], poop: ['who', 'poop', 'dir', 'on'], say: ['who', 'how', 'text'], prop: ['prop', 'type', 'do', 'at', 'text'], take: ['who', 'prop'], give: ['who', 'prop', 'to'], throw: ['who', 'prop', 'at'], eat: ['who', 'prop'], sit: ['who', 'on'], touch: ['who', 'how', 'target'], slip: ['who'], camera: ['move', 'on', 'zoom'], card: ['how', 'text'], sound: ['name'], wait: [] };
/** Is this programme exactly what the contract says a programme is? */
function shape(p, text) {
  const n = String(text).split('\n').length; if (p.lines.length !== n) return 'lines'; if (!(p.duration >= 1)) return 'duration'; let t = 0; const props = new Set();
  for (let i = 0; i < p.cues.length; i++) { const c = p.cues[i]; if (c.i !== i || !(c.t0 >= t) || !(c.dur >= 0) || !isFinite(c.dur) || !(c.line >= 0 && c.line < n)) return `cue ${i} ${JSON.stringify(c)}`; t = c.t0; if (!SHAPES[c.kind]) return 'kind ' + c.kind; for (const k of SHAPES[c.kind]) if (c[k] === undefined) return `${c.kind} without ${k}`; if (c.who !== undefined && !C.ANIMALS[c.who]) return 'who ' + c.who; if (c.t0 + c.dur > p.duration + 1e-9) return 'past the end'; if (c.kind !== 'prop' && c.poof !== 'there' && c.dur <= 0) return 'no time ' + c.kind;
    if ((c.kind === 'enter' && !(c.to >= 0 && c.to <= 1)) || (typeof c.to === 'number' && !(c.to >= 0 && c.to <= 1))) return 'to ' + c.to; for (const k of ['to', 'at', 'on', 'target', 'face']) if (c[k] && typeof c[k] === 'object' && !(C.ANIMALS[c[k].who] || c[k].prop)) return `${k} ${JSON.stringify(c[k])}`; if (c.kind === 'prop') props.add(c.prop); }
  for (const l of p.lines) { if (l.kind === 'error' ? !l.error || l.t0 !== -1 : l.error) return `line ${l.n}`; if (l.crash) return l.crash; for (const i of l.cues) if (!p.cues[i] || p.cues[i].line !== l.n) return 'line cues'; if (l.kind === 'cue' && !(l.t0 >= 0 && l.dur >= 0)) return 'line time'; }
  return p.crash || '';
}
part('there from the start, or in a puff', () => {
  const enters = (t) => { const p = s.compile(t); ok(p.ok && !shape(p, t), `${t}: ${errors(p)} ${shape(p, t)}`); return p; }, there = (c) => c.kind === 'enter' && c.poof === 'there' && c.t0 === 0 && c.dur === 0, puff = (c) => c.poof === 'puff' && c.dur === 0.125;
  let p = enters('set: garden\nBun-Bun is on the left\nHonk is on the right\na toilet is in the middle\nCubby stands on the far left\nDumpy is here\nHonk laughs'), e = p.cues.filter((c) => c.kind === 'enter'); ok(e.length === 4 && e.every(there), 'four of them, all there'); ok(p.cues.find((c) => c.act === 'laugh').t0 === 0 && p.lines[2].t0 === 0 && p.lines[2].dur === 0, 'and it takes no time');
  for (const t of ['Bun-Bun and Honk are here', 'Bun-Bun is next to Honk', 'there is a rabbit in the middle\nHonk is standing on the right', 'Bun-Bun is on the left and Honk is on the right', 'meanwhile Bun-Bun is here\nmeanwhile Honk is here']) { p = enters(t); ok(p.cues.length === 2 && p.cues.every(there) && p.duration === 1, `${t}: ${JSON.stringify(p.cues)}`); }
  p = enters('Bun-Bun appears\nHonk is on the right'); ok(p.cues.every(puff) && p.cues[0].t0 === 0 && p.cues[1].t0 === 0.125, '"appears" is a puff even at the very start, and takes time'); p = enters('title: X\nBun-Bun is on the left'); ok(puff(p.cues[1]) && p.cues[1].t0 === 2, 'after a line that takes time "is" is a puff'); p = enters('Bun-Bun is here\nBun-Bun vanishes\nBun-Bun pops in on the left\nHonk enters\nCubby stands in the middle'); ok(there(p.cues[0]) && puff(p.cues[1]) && puff(p.cues[2]) && p.cues[3].poof === undefined && puff(p.cues[4]), 'vanishes, pops in, enters, stands'); p = enters('Bun-Bun is on the left\nBun-Bun stands in the middle'); ok(p.cues[1].kind === 'go', 'already here: walks there');
});

part('starters', () => { ok(s.starters.length >= 6, 'six'); for (const st of s.starters) { const p = s.compile(st.text), n = st.text.split('\n').length; ok(p.ok && !shape(p, st.text) && !p.tooLong, `${st.id}: ${errors(p)} ${shape(p, st.text)}`); ok(st.id && st.name && n <= 11 && p.duration < 25, `${st.id}: ${n} lines, ${p.duration} s`); if (V) console.log(`    ${st.name}: ${n} lines, ${p.duration} s`); } });
part('a thousand surprises', () => { const all = new Set(); let sum = 0, long = 0; for (let i = 0; i < 1000; i++) { const t = s.surprise(i), p = s.compile(t), bad = p.ok ? shape(p, t) : errors(p).join(); if (bad) ok(false, `surprise ${i}: ${bad}`); else good++; all.add(t); sum += p.duration; long = Math.max(long, p.duration); } ok(all.size > 980, `they differ (${all.size})`); ok(s.surprise(7) === s.surprise(7), 'the same seed is the same gag'); for (let i = 0; i < 200; i++) ok(s.compile(s.surprise()).ok, 'surprise()'); console.log(`    ${all.size} different, mean ${(sum / 1000).toFixed(1)} s, longest ${long} s`); });

part('slips of the finger', () => {
  for (const [bad, want] of [['Unko wlaks to the middle', 'Unko walks to the middle'], ['Unko walks to teh middle', 'Unko walks to the middle'], ['Unko walks to the midle', 'Unko walks to the middle'], ['Unko entres from the lfet', 'Unko enters from the left'], ['Unco enters from the left', 'Unko enters from the left'], ['Unko pops', 'Unko poops'], ['Unko popps to the rihgt', 'Unko poops to the right'], ['Unko sits on the toilte', 'Unko sits on the toilet'], ['Unko throws the pluger at Momo', 'Unko throws the plunger at Momo'], ['camera pushs in on Mommo', 'camera pushes in on Momo'], ['Unko dnaces', 'Unko dances'], ['set: bathrom', 'set: bathroom'], ['music: sneeky', 'music: sneaky'], ['a toilt appears', 'a toilet appears'], ['Unko eats the chilli', 'Unko eats the chili'], ['Unko eats the toilet', 'Unko eats the chili'], ['Unko does the wrom', 'Unko does the worm'], ['Unko walks to', 'Unko walks to the middle'], ['Unko', 'Unko walks to the middle'], ['wiat a beat', 'wait a beat'], ['meanwhile Unko lauhgs', 'meanwhile Unko laughs']]) {
    const { l } = cuesOf(bad), i = l.fix.indexOf(want); ok(l.kind === 'error' && l.error && i >= 0 && i < 3, `${bad} -> ${l.kind} ${l.error} ${JSON.stringify(l.fix)}`); if (V) console.log(`    ${bad}: ${l.error} ${JSON.stringify(l.fix)}`);
  }
  for (const bad of ['Unko poops the moon', 'Unko flibbers', 'Unko walks to the moon', 'Unko poops on', 'asdf', 'Unko dances like an octopus', 'the toilet says: hi', 'Bob poops', 'camera explodes', 'Unko picks up the toilet', 'Unko eats Momo', 'Unko eats the poop', 'a dragon appears', 'Unko turns', 'Unko gives the donut', 'wait for the bus', 'Unko says:', 'Unko hugs himself']) { const { l } = cuesOf(bad); ok(l.kind === 'error' && l.error, `${bad} is an error`); for (const f of l.fix) ok(s.compile(HEAD + f).ok, `the fix works: ${f}`); if (V) console.log(`    ${bad}: ${l.error} ${JSON.stringify(l.fix)}`); }
  ok(s.compile('Unko enters from the left').lines[0].fix[0] === 'Unko the rabbit enters from the left', 'somebody new gets a part ' + JSON.stringify(s.compile('Unko enters from the left').lines[0]));
});

part('completion offers what was typed next, at every prefix of every example', () => {
  const more = ['meanwhile Momo laughs', 'Unko throws the rubber duck at us', 'Unko dances for 3 seconds', 'Unko farts twice', 'Unko walks to the middle slowly', 'the toilet disappears', 'Unko rises through the floor', 'Unko hops to the far right', 'Unko waddles off to the left', 'the rabbit enters from the top right', 'Unko is on the left', 'a donut drops in on the left', 'everybody dances', 'Unko sniffs the toilet', 'camera follows Unko'];
  for (const line of EXAMPLES.concat(more)) {
    if (/ at us$/.test(line)) continue; const before = HEAD + 'Unko enters\nMomo enters from the right\na toilet appears\nUnko poops\n', colon = line.search(/: /), free = colon >= 0 && !/^(set|music|sound):/.test(line) ? colon + 1 : line.length;
    for (let i = 0; i < line.length; i++) {
      if (i > free) break; const from = line.lastIndexOf(' ', i - 1) + 1; if (line === 'Unko is the rabbit' && i < 5) continue; if (i === free) continue;
      const word = line.slice(from).split(' ')[0], naming = line === 'Unko is the rabbit', text = (naming ? 'Momo is the goose\n' : before) + line.slice(0, i), r = s.complete(text, text.length), at = text.length - i;
      const hit = r.options.some((o) => { const now = (text.slice(at, r.from) + o.text).trim().toLowerCase(), full = line.toLowerCase(); return o.text.trim() && (full.startsWith(now) || now.startsWith(full.slice(0, from) + word.toLowerCase())) && now.length > i - 1; });
      if (!hit) ok(false, `"${line.slice(0, i)}|" does not offer "${word}": ${r.options.slice(0, 6).map((o) => o.text)}${r.crash || ''}`); else good++;
    }
  }
});
part('completion is orderly', () => {
  const top = (t, k = 6) => s.complete(t, t.length).options.slice(0, k).map((o) => o.text); if (V) for (const t of ['', HEAD, HEAD + 'Unko ', HEAD + 'Unko enters\n', HEAD + 'Unko enters\nUnko ', HEAD + 'Unko enters\nUnko walks to ', HEAD + 'Unko p', HEAD + 'Unko poops', HEAD + 'Unko poops ', HEAD + 'Unko says: ', 'Unko ', 'Cubby enters from the t']) console.log('    ' + JSON.stringify(t.slice(-24)), JSON.stringify(top(t, 9)));
  for (const t of [HEAD + 'Unko poops', HEAD + 'Unko enters from the top', HEAD + 'Unko ']) { const l = top(t, 999); ok(new Set(l).size === l.length, 'nothing is offered twice after ' + t.slice(-10)); }
  ok(top(HEAD + 'Unko ')[0] === 'enters', 'off stage: enters first ' + top(HEAD + 'Unko ')); const on = top(HEAD + 'Unko enters\nUnko ', 6).join('|'); ok(/^walks to \|says: \|poops/.test(on), 'on stage: ' + on); ok(top(HEAD + 'Momo enters\n')[0] === 'Momo ', 'friends on stage first ' + top(HEAD + 'Momo enters\n')); ok(top('Unko is the rabbit\n')[0] === 'Unko ', 'named friends before the rest');
  let r = s.complete('Cubby poops', 11); ok(r.whole && r.options[0].text === 'poops\n' && r.options.some((o) => o.text.startsWith('poops to ')), 'a finished line: Enter goes on ' + JSON.stringify(r.options.slice(0, 3))); r = s.complete('Cubby wa to the middle\nCubby poops', 8); ok(r.from === 6 && r.to === 8 && r.options[0].text === 'walks in', 'in the middle of the text ' + JSON.stringify([r.from, r.to, r.options[0]])); r = s.complete('Cubby enters from the lefty', 24); ok(r.to === 27, 'takes the rest of the word'); ok(s.complete('Cubby says: hello th', 20).options.length === 0, 'free text is left alone'); ok(s.complete('Cubby sprints to ', 17).options.some((o) => o.text === 'the middle'), 'other words are followed too'); ok(s.complete('# a note', 8).options.length === 0, 'comments');
  for (const o of s.complete('', 0).options) ok(o.text && o.label && typeof o.hint === 'string' && ['friend', 'verb', 'place', 'edge', 'prop', 'act', 'poop', 'camera', 'word', 'line'].includes(o.kind), 'option shape'); ok(s.complete('', 0).expects, 'expects');
});
/* Everything the parser understands can be reached by choosing, from an empty line. The lines come from the parser's own tables: every phrase in them with
 * every sort of thing that could follow it, kept when the parser takes it. describe() says each one the studio's way; those words must be on offer, one
 * choice after another, and mean the same. Something new in parse.js that tell.js or complete.js has not heard of fails here. */
const REACH_BEFORE = 'Unko enters\nMomo enters from the right\nCubby enters to the far left\na toilet appears\na sign appears\na plunger appears\na donut appears\nUnko poops\nUnko and Momo laugh';
const strip = (cues) => JSON.stringify(cues.map(({ i, line, ...c }) => c));
const ASKED = new Map();      // most sentences begin the same way
/** The choices that spell `want` after `before`. -> true, or how far it got */
function reach(want, before) {
  const goal = want.toLowerCase(); let far = '', steps = 0; const dead = new Set();
  const ask = (text) => { let r = ASKED.get(text); if (!r) ASKED.set(text, (r = s.complete(text, text.length))); return r; }, go = (at) => {
    if (at.length > far.length) far = at; if (dead.has(at) || ++steps > 60) return false; dead.add(at);
    const text = before + at, r = ask(text), line = r.from - before.length; if (at.trimEnd().toLowerCase() === goal && r.whole) return true;
    if (!/\s$/.test(at) && at && goal.startsWith(at.toLowerCase() + ' ') && go(at + ' ')) return true;
    if (r.expects === 'anything you like' && /:\s*$/.test(at)) { const all = want, t = before + all; return s.complete(t, t.length).whole; }
    const nexts = r.options.filter((o) => !o.text.endsWith('\n')).map((o) => at.slice(0, line) + o.text), num = /^\d+(\.\d+)?/.exec(goal.slice(line)); if (num && r.options.some((o) => /^\d+( |$)/.test(o.text))) nexts.push(at.slice(0, line) + num[0] + ' ');
    return nexts.filter((n) => n.length > at.length && (goal + ' ').startsWith(n.toLowerCase().trimEnd() + ' ') || /:\s*$/.test(n) && goal.startsWith(n.toLowerCase().trimEnd())).sort((a, b) => b.length - a.length).some((n) => go(n.trimEnd().toLowerCase() === goal ? n.trimEnd() : n));
  };
  return go('') || far;
}
part('everything the parser knows can be reached by choosing', () => {
  const before = HEAD + REACH_BEFORE + '\n', n = before.split('\n').length - 1, base = s.compile(before); ok(base.ok, 'the scene is set ' + errors(base)); const does = (l, b = before) => { const p = s.compile(b + l), k = b.split('\n').length - 1; return !p.lines[k] || p.lines[k].kind === 'error' ? null : { kind: p.lines[k].kind, cues: strip(p.cues.filter((c) => c.line === k)), all: p }; };
  const PLACES = ['the middle', 'the far left', 'the left', 'the far right', 'the right'], things = ['Momo', 'the toilet', 'the donut', 'the plunger', 'the poop', 'us'], who = ['Momo', 'the toilet'];
  const after = ['', ...things, ...things.flatMap((t) => ['at', 'to', 'on', 'with', 'away from', 'past', 'next to', 'toward', 'out of'].map((p) => `${p} ${t}`)), ...PLACES.flatMap((p) => ['to ' + p, (p === 'the middle' ? 'in ' : 'on ') + p]), ...who.flatMap((t) => [`to the left of ${t}`, `on the right of ${t}`]), 'between Momo and the toilet',
    ...['the left', 'the right', 'the top', 'the top left', 'the top right', 'the bottom'].flatMap((e) => ['from ' + e, 'from ' + e + ' to the middle', 'from ' + e + ' to Momo', 'off to ' + e, 'in from ' + e]), 'in', 'in to the middle', 'off', 'left', 'right', 'up', 'down', 'top left', 'around', 'away', 'across', 'in circles', 'forwards', 'backwards', 'everywhere', 'all over Momo', 'on the floor', 'to face us', 'each other',
    'the plunger at Momo', 'the plunger to the left', 'the plunger away', 'the donut to Momo', 'Momo the donut', 'Momo with the plunger', ...TABLES.poops.all().map((p) => p.phrase), 'pellets on Momo', 'a cube to the left', 'a flood on the floor', 'a big fart', ': hello there', 'to Momo: hello there'];
  // one line for every different meaning, not for every different wording: two things that are only said back the same must both be reached
  const from = new Map(), known = readNames(HEAD.split('\n')), take = (l) => { const m = parseLine(l, known); if (m.kind !== 'cue') return; const key = JSON.stringify([m.nodes, m.together, m.speed, m.dur, m.times]); if (from.has(key)) return; const d = does(l); if (!d || d.kind !== 'cue') return; const t = s.describe(l); if (/ (out of|in from) (us|the poop)\b/.test(t)) return;      // read, but time.js will not have it
    if (/^(meanwhile )?sound:/.test(t) && !/thunder/.test(t)) return; from.set(key, [t, l]); };
  for (const { phrase } of TABLES.verbs.all()) for (const a of after) take(`Unko ${phrase}${a[0] === ':' ? '' : ' '}${a}`.trim());
  const cam = ['', ...['on', 'to', 'close on', 'a little on', 'in on'].flatMap((p) => ['Momo', 'the toilet', 'the poop', ...PLACES].map((t) => `${p} ${t}`)), 'Momo', 'close', 'a little'];
  for (const { phrase } of TABLES.camera.all()) for (const a of cam) take(`camera ${phrase} ${a}`.trim()); for (const { phrase } of TABLES.bare.all()) for (const a of cam) take(`${phrase} ${a}`.trim());
  for (const id of C.PROP_IDS) { const p = C.PROPS[id].name; for (const a of ['appears', 'drops in', 'is here', 'is in the middle', 'appears on the left', 'drops in on the far right', 'appears next to Momo', 'is on the left of Momo', 'drops in between Momo and the toilet']) take(`a ${p} ${a}`); } for (const p of ['toilet', 'sign', 'plunger']) take(`the ${p} disappears`);
  // how, how long, how often, together with what, who: on one of everything
  const MODS = ['slowly', 'quickly', 'for 3 seconds', 'for 1.5 seconds', 'for a beat', 'for 5 beats', 'twice', '3 times', '7 times', 'slowly twice', 'and laughs', 'and walks to the middle', 'while Momo cries', 'while camera shakes', 'while a cake drops in', 'and laughs while Momo cries'];
  for (const l of ['laughs', 'dances', 'poops', 'poops pellets on Momo', 'kicks Momo', 'throws the plunger at Momo', 'runs around', 'turns left', 'looks at Momo', 'gives the donut to Momo']) for (const m of MODS) take(`Unko ${l} ${m}`);
  for (const l of ['enters', 'leaves', 'walks to the middle', 'runs off to the left', 'sits on the toilet', 'eats the donut']) for (const m of ['slowly', 'quickly', 'for 3 seconds']) { take(`Unko ${l} ${m}`); take(`Squirt ${l} ${m}`); } take('Unko picks up the plunger slowly'); take('a cake appears slowly'); take('a cake drops in 3 times'); take('the toilet disappears quickly');
  for (const c of ['pushes in on Momo', 'shakes', 'goes wide', 'cuts to Momo', 'pans to the left']) for (const m of ['slowly', 'quickly', 'for 3 seconds', 'while Unko laughs', 'while Momo says: no']) take(`camera ${c} ${m}`);
  for (const h in W.SAY_WORDS) for (const m of ['', ' to Momo', ' slowly', ' quickly', ' for 3 seconds', ' for 2 beats']) take(`Unko ${W.SAY_WORDS[h][0]}${m}: hello there`); take('Unko says to the toilet: hello there');
  for (const w of ['everybody', 'everybody else', 'they', 'Unko and Momo', 'Unko, Momo and Cubby', 'Squirt', 'the others']) for (const a of ['laugh', 'walk to the middle', 'poop', 'say: hello there', 'look at the toilet', 'leave']) take(`${w} ${a}`); take('Unko and Momo hug each other');
  for (const l of ['wait', 'wait a beat', 'wait 2 beats', 'wait 2.5 seconds', 'wait half a second', '...', 'an awkward silence', 'pause', 'the end', 'caption: Later', 'title: Something', 'sound: thunder', 'sound: thunder for 3 seconds', 'the sign says: hello', 'a sign appears that says: wet floor', 'a sign drops in on the left that says: wet floor', 'the second toilet disappears']) take(l);
  for (const l of ['Momo laughs', 'camera shakes', 'a cake appears', 'caption: Later', 'sound: thunder', 'Unko says: oh no', 'wait 2 seconds', 'they laugh', 'everybody dances']) take('meanwhile ' + l);
  for (const l of EXAMPLES.concat(SAYS.map((q) => q[0]), s.words.groups.flatMap((g) => g.lines), s.starters.flatMap((t) => t.text.split('\n')))) take(l);
  let checked = 0; const missed = [];
  for (const [t, l] of from.values()) {
    const want = does(l), colon = t.search(/: /), head = colon < 0 ? t : t.slice(0, colon), tail = colon < 0 ? '' : t.slice(colon), name = /^(?:meanwhile )?(\w+)/.exec(t)[1];
    const ways = [t, head.replace(/, /g, ' and ') + tail, t.replace(/^(.*?)(?<! says| say)(: .*)$/, `$1 while ${name} says$2`), head.replace(/\bthem\b/, 'Momo').replace(/\bit\b/, 'the donut') + tail, head.replace(/\bthem\b/, 'Unko') + tail,
      head.replace(/\beach other\b/, 'Momo') + tail, head.replace(/ is next to us\b/, ' walks to us') + tail, (head + tail).replace(/ to (us|the poop|each other)(?=:)/, ''), head.replace(/picks it up/, 'picks up the donut') + tail, head.replace(/ top (left|right)/, ' $1') + tail, head.replace(/ eats$/, ' eats the donut') + tail, `${head.replace(/ eats$/, ' eats the donut')} while ${name} says${tail}`].filter((w, i, all) => all.indexOf(w) === i);
    let far = '', hit = false; for (const h of [false, true]) for (let w of hit ? [] : ways) { let to = want; if (h) { if (!/^Unko /.test(l) || !(to = does(l.replace(/^Unko/, 'Squirt')))) continue; w = w.replace(/^Unko/, 'Squirt'); }      // coming in is for somebody who is not here yet
      const d = does(w); if (!d || d.cues !== to.cues) continue; const r = reach(w, before); if (r === true) { hit = true; break; } if (r.length > far.length) far = r; }
    checked++; if (hit) good++; else missed.push(`"${l}" = "${t}", got as far as "${far}"`);
  }
  if (missed.length) ok(false, `${missed.length} of ${checked} things cannot be reached by choosing:\n      ` + missed.slice(0, process.env.ALL ? 9999 : 25).join('\n      ')); console.log(`    ${checked} different things to say`);
  // setting up
  const setups = [...Object.keys(C.THEMES).map((x) => 'set: ' + x), ...Object.keys(C.TUNES).map((x) => 'music: ' + x), 'music: none', ...C.ANIMAL_IDS.map((id) => `Unko is the ${C.ANIMALS[id].words[0]}`)]; for (const l of setups) { const r = reach(l, ''); ok(r === true, `"${l}" only as far as "${r}"`); }
  const q = createScript(); q.setSounds(['thunder', 'sad trombone', 'record scratch']); ok(['thunder', 'sad trombone', 'record scratch'].every((x) => q.complete('sound: ', 7).options.some((o) => o.text.trim() === x)), 'every sound');
  ok(n > 0);
});
part('what may be added is marked, and what is needed is not', () => {
  const at = (t) => s.complete(HEAD + 'Unko enters\nMomo enters\n' + t, 1e9), adds = (t) => at(t).options.filter((o) => !o.text.endsWith('\n'));
  for (const t of ['Unko poops', 'Unko poops ', 'Unko laughs', 'Unko laughs ', 'Unko walks to the middle ', 'Momo enters', 'Unko kicks Momo ', 'camera pushes in on Momo ', 'a cake appears ', 'wait ', 'sound: thunder ', 'Unko runs off ', 'Unko throws the plunger ', 'Unko looks at us ']) { const r = at(t), l = adds(t); ok(r.whole && l.length, `"${t}" is a line and more can be added`); ok(l.filter((o) => t.endsWith(' ') || o.text.includes(' ') && o.text.startsWith(t.split(' ').pop() + ' ')).every((o) => o.optional && o.hint), `"${t}": every addition is optional and has a hint: ${JSON.stringify(l.find((o) => !o.optional || !o.hint))}`); }
  for (const t of ['', 'Unko ', 'Unko walks to ', 'Unko throws ', 'set: ', 'camera ', 'Unko says: ']) ok(!at(t).whole && at(t).options.length && at(t).options.every((o) => o.optional === false), `"${t}" is not finished: nothing is optional`);
  const texts = (t) => adds(t).map((o) => o.text.trim()); for (const w of ['slowly', 'quickly', 'for', 'twice', 'and', 'while']) ok(texts('Unko laughs ').includes(w), 'laughs ' + w); ok(adds('Unko poops ').some((o) => o.text === 'pellets') === false || adds('Unko poops ').find((o) => o.text === 'pellets').optional, 'pellets'); ok(at('Unko poops').options.find((o) => o.text === 'poops pellets').optional, 'the same before the space');
  for (const t of ['Unko says: hi', 'Unko says: h', 'title: X', 'the sign says: wet floor', 'Unko laughs while Momo says: no']) { const r = at(t); ok(r.whole && !r.options.length && r.expects === 'anything you like', `"${t}" works as it stands ${JSON.stringify(r).slice(0, 200)}`); } for (const t of ['Unko says:', 'Unko thinks:', 'title: ']) ok(!at(t).whole, `"${t}" wants words`);
  const kinds = s.complete(HEAD + 'Unko enters\n', 1e9).options, cold = s.complete('', 0).options; for (const w of ['Unko', 'Momo', 'Cubby', 'camera', 'a toilet', 'wait', 'meanwhile', 'caption:', 'title:', 'sound:', 'music:', 'set:', 'the sign says:', 'Kevin is the', '#']) ok(kinds.some((o) => o.text.trim() === w && o.hint), 'an empty line offers ' + w); ok(cold.every((o) => o.hint) && cold.slice(0, 20).some((o) => o.text.trim() === 'set:'), 'an empty film too, all with hints ' + JSON.stringify(cold.filter((o) => !o.hint)));
  ok(s.complete('set: ', 5).options.length === 9 && s.complete('music: ', 7).options.length === Object.keys(C.TUNES).length + 1, 'nine sets, every tune');
});
part('five new places', () => {
  for (const [t, id] of [['set: tokyo', 'tokyo'], ['set: japan', 'tokyo'], ['set: the city', 'tokyo'], ['set: forest', 'forest'], ['set: the woods', 'forest'], ['set: cave', 'cave'], ['set: the crystal cave', 'cave'], ['set: crystal caves', 'cave'], ['set: the caves', 'cave'], ['set: crystals', 'cave'], ['set: space', 'space'], ['set: outer space', 'space'], ['set: the moon', 'space'], ['set: stage', 'stage'], ['set: the theatre', 'stage'], ['set: theater', 'stage'], ['set: a stage', 'stage'], ['scene: tokyo', 'tokyo'], ['we are in outer space', 'space'], ['we are on the moon', 'space'], ['in the crystal cave', 'cave'], ['we are in the woods', 'forest'], ['set: kitchen', 'kitchen']]) { const p = s.compile(t); ok(p.ok && p.set === id, `${t} -> ${p.set} ${errors(p)}`); ok(s.compile(s.describe(t)).set === id, `${t} said back: ${s.describe(t)}`); }
  for (const t of ['Unko walks to the left of the stage', 'Momo enters to the middle of the stage', 'Unko is on stage', 'Unko dances on the stage', 'Unko runs off the stage', 'Unko floods the stage', 'Unko dances on the moon', 'camera pans to the left of the stage', 'everybody leaves the stage']) { const p = s.compile(HEAD + 'Unko enters\n' + t); ok(p.set === 'bathroom' && p.lines[3].kind === 'cue', `${t} is not about the set: ${p.set} ${errors(p)}`); }
  for (const [bad, want] of [['set: tokio', 'set: tokyo'], ['set: forrest', 'set: forest'], ['set: crystl cave', 'set: cave'], ['set: spcae', 'set: space'], ['set: theatr', 'set: stage'], ['set: kichen', 'set: kitchen']]) { const p = s.compile(bad), l = p.lines[0]; ok(p.ok && p.set === want.slice(5) || l.fix[0] === want, `${bad}: ${JSON.stringify(l.fix)}`); }
  ok(s.words.sets.length === 9, 'WORDS.sets'); const used = new Set(); for (let i = 0; i < 400; i++) used.add(s.compile(s.surprise(i)).set); ok(used.size === 9, 'surprises go everywhere: ' + [...used]); ok(s.starters.some((q) => s.compile(q.text).set === 'space'), 'a starter in space');
  for (const id of ['incident', 'wet-floor', 'hot-chili', 'any-day-now', 'romantic-gift', 'dance-off', 'plunger', 'sewer-song']) ok(s.starters.some((q) => q.id === id), 'still there: ' + id);
});
part('a script built only by tapping choices is always right', () => {
  let a = 12345; const rnd = (n) => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return Math.floor((a / 4294967296) * n); }; let lines = 0, worst = 0; const muddles = new Map();
  for (let k = 0; k < 250; k++) { let t = ''; for (let j = 0; j < 60 && t.split('\n').length < 7; j++) { const r = s.complete(t, t.length), o = r.options[rnd(rnd(2) ? 8 : r.options.length) % Math.max(1, r.options.length)]; if (!o) { if (r.expects !== 'anything you like') { ok(false, `nothing to tap after "${t.split('\n').pop()}"`); break; } t += '\n'; continue; } t = t.slice(0, r.from) + o.text + t.slice(r.to); }
    t = t.slice(0, t.lastIndexOf('\n') + 1); const p = s.compile(t); worst = Math.max(worst, p.duration); ok(!shape(p, t), shape(p, t)); for (const l of p.lines) { if (l.kind !== 'blank') lines++; if (l.kind === 'error' && !/already|full|One film|themselves|yet|no .* on the stage|carry|no (second|other)|only one|Friends can|where/i.test(l.error)) muddles.set(l.text, l.error); } }
  ok(!muddles.size, 'lines built by tapping that were not understood: ' + JSON.stringify([...muddles].slice(0, 12))); console.log(`    ${lines} lines`);
});

part('said back tidily, and the same when read again', () => { let n = 0; for (const [line, , before] of SAYS) { const one = cuesOf(line, before), tidy = s.describe(line.replace(/Unko|unko|UNKO/g, 'Unko')); if (V && n++ < 400) console.log(`    ${line}  =>  ${tidy}`); const two = cuesOf(tidy, before), strip = (c) => JSON.stringify(c.map(({ i, line: l, ...r }) => r)); ok(strip(one.cues) === strip(two.cues) || /because/.test(line), `${line} => ${tidy} (${two.l.error})`); } });

part('nothing makes it throw', () => {
  const bits = EXAMPLES.concat(SAYS.map((q) => q[0])).join(' ').split(' ').concat(['', ':', '"', '“', '...', "'s", '💩', '\u0000', '\ud83d', '(', '))', '#', '-', ' - ', ',', '&', '=', '0', '-1', '1e99', '99999999999', 'constructor', '__proto__', 'toString', 'hasOwnProperty', 'the', 'a', 'of', 'and', 'and', '\t', '日本', 'שלום', '\r']); let a = 99; const rnd = (n) => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return Math.floor((a / 4294967296) * n); };
  for (let k = 0; k < 4000; k++) { let t = rnd(3) ? HEAD : ''; const n = 1 + rnd(6); for (let j = 0; j < n; j++) { for (let q = 1 + rnd(9); q--;) t += bits[rnd(bits.length)] + (rnd(12) ? ' ' : ''); t += '\n'; } try { const p = s.compile(t), bad = shape(p, t.replace(/\r\n?/g, '\n')); if (bad) ok(false, `${JSON.stringify(t)}: ${bad}`); else good++; const c = rnd(t.length + 1), r = s.complete(t, c); if (r.crash || !(r.from <= c && r.to >= c)) ok(false, `complete ${JSON.stringify(t)} ${c} ${r.crash}`); if (k % 10 === 0) s.describe(t); } catch (err) { ok(false, `threw on ${JSON.stringify(t)}: ${err.stack}`); } }
  for (const t of [null, undefined, 5, {}, 'x'.repeat(50000), 'Unko '.repeat(3000), ('and ').repeat(4000), '"'.repeat(9999), 'a is '.repeat(4000)]) { try { const t0 = performance.now(); s.compile(t); s.complete(t, 1e9); s.describe(t); const ms = performance.now() - t0; ok(ms < 1500, `slow ${ms.toFixed(0)} ms on ${String(t).slice(0, 12)}`); } catch (err) { ok(false, 'threw: ' + err.stack); } }
});

part('sounds', () => { const q = createScript(); ok(q.compile('sound: anything').ok, 'any sound until they are known'); q.setSounds(['thunder', 'sad trombone', 'record scratch', 'rimshot']); ok(q.compile('sound: sad-trombone').cues[0].name === 'sad trombone' && q.compile('sound: trombone').cues[0].name === 'sad trombone', 'by part of the name'); const l = q.compile('sound: tunder').lines[0]; ok(l.kind === 'error' && l.fix[0] === 'sound: thunder', JSON.stringify(l)); ok(q.complete('sound: r', 8).options.map((o) => o.text).join().includes('record scratch') && q.words.sounds.length === 4, 'offered'); q.setSounds(['laugh track'], { laughter: 'laugh track', nope: 'gone' }); ok(q.compile('sound: laughter').cues[0].name === 'laugh track' && !q.compile('sound: nope').ok, 'other names for sounds'); });

await part('links', async () => {
  const texts = ['', 'a', HEAD, s.starters[0].text, 'Unko says: 💩👩‍👩‍👧 日本語 العربية\nñ', '\ufeffbom', '\ud83d broken', 'x'.repeat(5000), '\u0000\n\r\n\t', ...Array.from({ length: 50 }, (_, i) => s.surprise(i))];
  for (const t of texts) { const z = await s.pack(t); ok(/^[A-Za-z0-9_-]+$/.test(z) && (await s.unpack(z)) === t, 'round trip ' + JSON.stringify(t.slice(0, 30))); }
  const long = Array.from({ length: 30 }, (_, i) => EXAMPLES[(i * 7 + 5) % EXAMPLES.length].replace('not again', 'I have had enough of you ' + i)).join('\n'), z = await s.pack(long), gags = Array.from({ length: 6 }, (_, i) => s.surprise(i)).join('\n').split('\n').slice(0, 30).join('\n'); ok(z.length < 900 && (await s.pack(gags)).length < 900, `30 lines: ${z.length}`); console.log(`    30 mixed lines (${long.length} letters) -> ${z.length}; 30 lines of gags (${gags.length}) -> ${(await s.pack(gags)).length}; the first starter (${s.starters[0].text.length}) -> ${(await s.pack(s.starters[0].text)).length}`);
  for (const junk of ['', 'd', 'zzz', 'dAAAA', 'p*', 'd' + 'A'.repeat(200), null, 'p_w', z.slice(0, 40)]) { const u = await s.unpack(junk); ok(u === null || typeof u === 'string', 'junk ' + junk); }
  const CS = globalThis.CompressionStream, DS = globalThis.DecompressionStream; try { globalThis.DecompressionStream = undefined; for (const t of [long, gags, 'x'.repeat(5000)]) { const q = await s.pack(t); ok(q[0] === 'd' && (await s.unpack(q)) === t, 'read without DecompressionStream'); } globalThis.CompressionStream = undefined; const q = await s.pack(long); ok(q[0] === 'p' && (await s.unpack(q)) === long, 'written without CompressionStream'); globalThis.DecompressionStream = DS; ok((await s.unpack(q)) === long, 'and read with it'); } finally { globalThis.CompressionStream = CS; globalThis.DecompressionStream = DS; } ok(typeof inflate === 'function', 'inflate');
});

part('speed', () => {
  const lines = EXAMPLES.filter((l) => !/^(set|music|Unko is)/.test(l)).slice(0, 58), text = HEAD + lines.join('\n'), time = (fn, n) => { const l = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); fn(i); l.push(performance.now() - t0); } l.sort((a, b) => a - b); return { mid: +l[n >> 1].toFixed(2), high: +l[Math.floor(n * 0.95)].toFixed(2) }; };
  const cold = time((i) => createScript().compile(text), 60), typing = time((i) => s.compile(text + '\nUnko says: ' + 'x'.repeat(i % 60)), 200), wrong = time((i) => s.compile(text + '\nUnko wlaks tto the midle' + i), 100), comp = time((i) => { const t = text + '\nUnko ' + 'walks to the m'.slice(0, i % 15); s.complete(t, t.length); }, 200);
  console.log(`    60 lines never seen before: ${cold.mid} ms (95%: ${cold.high}); one letter typed: ${typing.mid} (${typing.high}); a new mistake: ${wrong.mid} (${wrong.high}); compile + complete: ${comp.mid} (${comp.high})`); ok(cold.mid < 5 && typing.high < 5 && wrong.mid < 8 && comp.mid < 5, 'fast enough');
});

console.log(failed.length ? `\n${failed.length} FAILED, ${good} passed` : `\nall ${good} passed`); process.exit(failed.length ? 1 : 0);
