// What can come next. The language as completion sees it is a small tree of phrases; the finished words before the caret are walked through it and
// whatever could follow is offered. parse.js understands many ways of saying each thing and this offers one good one, but EVERYTHING that can be said
// can be reached from here: dev/script-test.mjs takes the parser's own tables, has describe() say each line in the studio's words (tell.js), and
// checks that those words can be chosen one after another. A new thing in parse.js needs a phrase in tell.js and the same phrase here.
import { ANIMALS, ANIMAL_IDS, PROPS, PROP_IDS, ACTS, ACT_IDS, POOP_IDS } from '../core/catalog.js';
import * as W from './words.js';

const NONE = [], CUT = new Map(), KEYS = new Map();
const memo = (map, fn) => (s) => { let v = map.get(s); if (!v) { if (map.size > 4000) map.clear(); map.set(s, (v = fn(s))); } return v; };
const cut = memo(CUT, (s) => s.split(' ')), cutKeys = memo(KEYS, (s) => s.split(' ').map((w) => key(w)));
/* ---- the tree: a phrase (with other ways of saying it), one after another, one of several, or perhaps nothing ---- */
const P = (text, kind = 'word', w = 50, hint = '', syn = NONE) => ({ t: 'p', text, kind, w, hint, ways: [text, ...syn].map(cut), keys: [text, ...syn].map(cutKeys) });
const S = (...n) => ({ t: 's', n }), A = (...n) => ({ t: 'a', n: n.flat() }), O = (n) => ({ t: 'o', n });
const D = (fn) => ({ t: 'd', fn }), FREE = (how) => ({ t: 'f', how }), WORD = { t: 'w' };       // from the context; free text; any one word
function key(w) { return w.toLowerCase().replace(/’/g, "'").replace(/^["“(]+|[:,.;!?"”)]+$/g, ''); }

/* ---- the words of the language ---- */
const LEFT = (w, hint = '') => P('the left', 'edge', w, hint, ['left']), RIGHT = (w, hint = '') => P('the right', 'edge', w, hint, ['right']);
const PLACE = A(P('the middle', 'place', 90, '', ['the center', 'the centre', 'middle']), P('the left', 'place', 80, '', ['left']), P('the right', 'place', 79, '', ['right']), P('the far left', 'place', 60, '', ['far left']), P('the far right', 'place', 59, '', ['far right']));
const EDGE = A(LEFT(90), RIGHT(89), P('the top', 'edge', 80, 'they drop in', ['top']), P('the top left', 'edge', 70, 'they drop in', ['top left']), P('the top right', 'edge', 69, 'they drop in', ['top right']), P('the bottom', 'edge', 60, 'up through the floor', ['bottom']));
const TOPS = A(P('the top', 'edge', 90, '', ['top', 'the ceiling', 'the sky']), P('the top left', 'edge', 80, '', ['top left', 'the left']), P('the top right', 'edge', 79, '', ['top right', 'the right']));
const ORD = ['', 'the ', 'the second ', 'the third ', 'the fourth '];
const plural = (s) => { const i = s.indexOf(' '), v = i < 0 ? s : s.slice(0, i), colon = v.endsWith(':') ? ':' : '', w = colon ? v.slice(0, -1) : v; return (w === 'is' ? 'are' : W.lemma(w)) + colon + (i < 0 ? '' : s.slice(i)); };
const friends = (c, all = false, base = 70, end = '') => c.friends.filter((f) => all || !c.group.includes(f.id)).map((f) => P(f.name + end, 'friend', base + f.w, f.hint, f.syn));
const OTHER = D((c) => A(friends(c), c.many ? P('each other', 'friend', 125, 'both of them') : A()));
/** Things by name; those on the stage first. A second one of a kind has its own name. */
const props = (c, ok) => PROP_IDS.filter((p) => ok(p)).flatMap((p, i) => { const l = [P('the ' + W.propName(p), 'prop', 40 - i * 0.1 + (c.count[p] ? 25 : p === 'toilet' ? 8 : 0) + (c.held === p ? 10 : 0), c.count[p] ? '' : 'it was there all along', PROPS[p].words.map((w) => 'the ' + w))]; for (let n = 2; n <= Math.min(4, c.count[p] || 0); n++) l.push(P(ORD[n] + W.propName(p), 'prop', 62 - n, '', PROPS[p].words.map((w) => ORD[n] + w))); return l; });
const THINGS = D((c) => A(props(c, () => true))), FOODS = D((c) => A(props(c, (p) => PROPS[p].eat))), HOLDS = D((c) => A(props(c, (p) => PROPS[p].hold))), SEATS = D((c) => A(props(c, (p) => PROPS[p].sit)));
const POOPLEFT = D((c) => (c.poop ? P('the poop', 'poop', 66) : A()));
const ANY = A(OTHER, THINGS, POOPLEFT), SOLID = A(OTHER, THINGS);

/* ---- the little things that may follow almost anything ---- */
const NUMBER = (n, w) => P(n, 'word', w, 'how long', { 2: ['two', 'a couple of'], 3: ['three', 'a few'], 4: ['four'], 5: ['five', 'six', 'seven', 'eight', 'nine'], 10: ['ten'] }[n]);
const NUM = A(NUMBER('2', 60), NUMBER('3', 59), NUMBER('4', 58), NUMBER('5', 57), NUMBER('10', 56));
const TIME = (end = '') => A(S(NUM, A(P('seconds' + end, 'word', 60, '', ['second' + end]), P('beats' + end, 'word', 50, 'half a second each'))), P('a second' + end, 'word', 48, 'how long'), P('a beat' + end, 'word', 47, 'half a second'));
const LONG = S(P('for', 'word', 22, 'how long'), TIME());
const HOW = A(P('slowly', 'word', 24, 'takes longer'), P('quickly', 'word', 23, 'takes less time'));
const TIMES = A(P('twice', 'word', 20, 'again and again', ['two times']), P('3 times', 'word', 19, 'again and again', ['three times']), P('4 times', 'word', 18, 'again and again', ['four times']), P('5 times', 'word', 17, 'again and again', ['five times', 'six times', 'seven times', 'eight times', 'nine times', '10 times', 'ten times']));
/** What may be added depends on what it changes: nothing makes a puff slower, and nobody comes in twice. */
const TAIL = { all: S(O(A(HOW, LONG)), O(TIMES)), once: O(A(HOW, LONG)), how: O(HOW), howmany: S(O(HOW), O(TIMES)), none: S() };
const JOIN = O(D((c) => (c.joined > 2 ? A() : A(c.actor ? S(P('and', 'word', 15, 'and then does more'), D((q) => { q.joined++; return DOES; })) : A(), S(P('while', 'word', 14, 'at the same time'), D((q) => { q.joined++; q.group = NONE; q.many = false; q.actor = false; return A(whoDoes(q, 70), CAMERA_LINE, THING_LINES, S(P('the sign says:', 'prop', 20, 'new words on it'), FREE('sign'))); }))))));
const END = Object.fromEntries(Object.entries(TAIL).map(([k, t]) => [k, S(t, JOIN)]));

/* ---- where ---- */
const PAIR = D((c) => A([...friends(c), ...props(c, () => true)])), BETWEEN = S(P('between', 'word', 30, 'two of them'), PAIR, P('and', 'word', 70), PAIR);
const BESIDE = A(S(P('the left of', 'place', 28, 'beside somebody'), SOLID), S(P('the right of', 'place', 27, 'beside somebody'), SOLID));
const TO = A(S(P('to', 'word', 70, 'where they stop'), A(PLACE, ANY, BESIDE)), BETWEEN);
const AT_PLACE = A(P('on the right', 'place', 80), P('on the left', 'place', 79), P('in the middle', 'place', 78, '', ['on the middle']), P('on the far left', 'place', 50), P('on the far right', 'place', 49));
const AT = A(AT_PLACE, S(P('next to', 'place', 45, 'beside somebody', ['by', 'beside', 'near', 'behind']), ANY), S(P('on the left of', 'place', 32, 'beside somebody'), SOLID), S(P('on the right of', 'place', 31, 'beside somebody'), SOLID), BETWEEN);
const GO_AND = A(P('in the middle', 'place', 34, 'walks there first'), P('on the left', 'place', 33, 'walks there first'), P('on the right', 'place', 32, 'walks there first'), P('on the far left', 'place', 28, 'walks there first'), P('on the far right', 'place', 27, 'walks there first'), S(P('next to', 'place', 31, 'walks there first', ['by', 'beside', 'near', 'behind']), ANY), S(P('on the left of', 'place', 26, 'walks there first'), SOLID), S(P('on the right of', 'place', 25, 'walks there first'), SOLID), BETWEEN);

const SPEAK = Object.entries({ say: [92, 'a speech bubble'], think: [66, 'a thought bubble'], shout: [58, 'big and spiky'], whisper: [54, 'small'], sing: [50, 'with notes'] });
const actW = { laugh: 62, dance: 61, fart: 60, faint: 57, cry: 55, gasp: 53, wave: 52, bigfart: 51, twerk: 49, sit: 48, sniff: 47, strain: 46, tremble: 45, point: 44, jump: 43, worm: 42, shrug: 41, sleep: 40, love: 39, angry: 38, moonwalk: 37 };
const MOVES = { walk: 'walks', run: 'runs', sneak: 'sneaks', hop: 'hops', waddle: 'waddles' }, gw = { walk: 10, run: 8, sneak: 6, hop: 3, waddle: 2 }, goW = { walk: 96, run: 80, sneak: 65, hop: 52, waddle: 47 };
/** An act's own word for who it is aimed at. */
const AIMED = { love: 'with', sniff: '' };

/** Everything somebody can do. `on` / `off`: how likely when they are on the stage or not. */
const DOES = D((c) => {
  const on = c.subject ? c.onStage.has(c.subject) : c.onStage.size > 0, y = (a, b) => (on ? a : b), sitting = c.subject && c.held, l = [], addTo = (end, ...n) => l.push(S(...n, end)), add = (...n) => addTo(END.all, ...n), once = (...n) => addTo(END.once, ...n), still = (...n) => addTo(END.none, ...n); c.actor = true;
  const V = (text, kind, w, hint = '', syn = NONE) => (c.many ? P(plural(text), kind, w, hint, [...syn.map(plural), text, ...syn]) : P(text, kind, w, hint, syn)), verb = (text, a, b, hint, syn) => V(text, 'verb', y(a, b), hint, syn);
  once(verb('enters', 12, 100, 'comes in', W.ENTER_WORDS.slice(1)), O(S(P('from', 'word', 80, 'which side'), EDGE)), O(TO));
  for (const g in MOVES) {
    const v = MOVES[g], syn = W.GAIT_WORDS[g].slice(1), many = (t) => syn.map((s) => s + t);
    once(verb(v + ' in', 8 + gw[g] / 5, 80 + gw[g], 'comes in', many(' in')), O(S(P('from', 'word', 80, 'which side'), A(EDGE, D((q) => A(friends(q, false, 10), props(q, () => true)))))), O(TO));
    once(verb(v + ' to', goW[g], 20 + gw[g], 'a place, a friend, a thing', [...many(' to'), v + ' over to', ...(g === 'run' ? ['chases'] : g === 'walk' ? ['follows'] : [])]), A(PLACE, ANY, BESIDE, P('us', 'word', 12, 'the very middle')));
    once(verb(v + ' off', 30 + gw[g], 6, 'leaves', [...many(' off'), v + ' away']), O(S(P('to', 'word', 70, 'which side'), A(LEFT(90), RIGHT(89), P('the top left', 'edge', 50), P('the top right', 'edge', 49), P('the top', 'edge', 48, 'up and out'), P('the bottom', 'edge', 47, 'down and out')))));
    add(verb(v, 26 + gw[g], 3, 'across, around, past ...', syn), O(A(P('across', 'word', 80, 'to the other side'), P('around', 'word', 78, 'there and back', ['in circles', 'back and forth']), P('left', 'word', 70, 'a few steps'), P('right', 'word', 69, 'a few steps'), P('forwards', 'word', 60, 'one step', ['forward']), P('backwards', 'word', 59, 'one step', ['backward']), S(P('past', 'word', 58), SOLID), S(P('away from', 'word', 57), SOLID), BETWEEN)));
  }
  once(verb('drops in', 7, 84, 'from the top', ['falls in']), O(S(P('from', 'word', 80, 'which side'), TOPS)), O(TO)); once(verb('rises through the floor', 6, 72, 'from below'), O(TO)); once(verb('climbs out of', 5, 55, 'the toilet, the box ...', ['crawls out of', 'comes out of']), D((q) => A(friends(q), props(q, () => true))));
  still(verb('is here', 3, 60, c.begun ? 'poof' : 'from the first frame')); still(verb('is', 2, 58, c.begun ? 'poof' : 'there from the first frame'), AT); still(verb('appears', 4, 56, 'poof', ['pops in']), O(AT));
  for (const [how, [w, hint]] of SPEAK) {
    const word = W.SAY_WORDS[how][0], others = W.SAY_WORDS[how].slice(1), alone = W.WORDLESS[how], colon = D((q) => A([...friends(q, false, 70), ...props(q, () => true)].map((f) => P('to ' + f.text + ':', f.kind, f.w, how === 'think' ? 'thinks it at them' : 'says it to them', f.ways.slice(1).map((k) => 'to ' + k.join(' ') + ':'))), P('slowly:', 'word', 40, 'stays longer'), P('quickly:', 'word', 39, 'gone sooner'), S(P('for', 'word', 38, 'how long it stays'), TIME(':'))));
    l.push(S(V(word + ':', 'verb', y(w + 3, w - 30), hint, others.map((s) => s + ':')), FREE(how)));
    l.push(S(V(word, 'verb', y(w - 26, w - 60), alone || (how === 'think' ? 'how long ...' : 'to somebody, how long ...'), others), S(colon, FREE(how)))); if (alone) add(V(word, 'verb', y(w - 26, w - 60), alone, others), O(S(P('to', 'word', 30, 'to somebody'), SOLID)));
  }
  const SPOT = O(A(S(P('to', 'word', 60, 'which way it goes'), A(LEFT(70), RIGHT(69))), S(P('on', 'word', 58, 'on somebody or something'), ANY), P('on the floor', 'place', 40, 'not in the toilet'), P('in the middle', 'place', 34, 'walks there first'), P('on the far left', 'place', 28, 'walks there first'), P('on the far right', 'place', 27, 'walks there first'), S(P('next to', 'place', 33, 'walks there first', ['by', 'beside', 'near', 'behind']), ANY), S(P('on the left of', 'place', 26, 'walks there first'), SOLID), S(P('on the right of', 'place', 25, 'walks there first'), SOLID), BETWEEN));
  for (const p of POOP_IDS) { const t = p === 'poop' ? 'poops' : p === 'squirt' ? 'does a squirt' : 'poops ' + W.POOP_NOUNS[p][0], syn = p === 'poop' ? ['poos', 'does a poop', 'takes a dump'] : p === 'squirt' ? ['squirts', 'poops a squirt'] : [t.replace('poops', 'does'), t.replace('poops', 'drops')]; add(V(t, 'poop', y(p === 'poop' ? 94 : 64 - POOP_IDS.indexOf(p), 26), W.POOP_HINTS[p] || '', syn), SPOT); }
  add(verb('turns', 85, 5, 'the whole body', ['faces']), A(P('left', 'word', 80), P('right', 'word', 79), P('around', 'word', 75), P('to face us', 'word', 70, '', ['to us']), P('away', 'word', 65, 'their back to us'), S(P('toward', 'word', 60, '', ['towards', 'to']), ANY), S(P('away from', 'word', 50, 'their back to them'), SOLID)));
  add(verb('looks', 83, 5, 'just the head and eyes', ['stares', 'glances']), A(S(P('at', 'word', 80), A(P('us', 'word', 85, 'the camera', ['the camera']), ANY)), P('up', 'word', 60), P('down', 'word', 59), P('left', 'word', 58), P('right', 'word', 57), P('around', 'word', 50), P('away', 'word', 49)));
  for (const id of ACT_IDS) {
    const words = W.ACT_WORDS[id], extra = id === 'getup' || id === 'stand' || id === 'wake', head = V(words[0], 'act', y((actW[id] || 30) + (c.lying && extra ? 60 : 0) - (extra && !c.lying ? 10 : 0), (actW[id] || 30) / 3), W.ACT_HINTS[id] || '', words.slice(1));
    const aim = !ACTS[id].target || id === 'sit' ? null : AIMED[id] === '' ? D((q) => A([...friends(q), ...props(q, () => true)], POOPLEFT)) : S(P(AIMED[id] || 'at', 'word', 60, 'at whom, at what'), ANY), way = id === 'wave' || id === 'point' ? S(P('to', 'word', 50, 'which way'), A(LEFT(70), RIGHT(69))) : null;
    add(head, O(A(...[aim, way].filter(Boolean), GO_AND)));
  }
  add(verb('sits on', c.count.toilet || c.count.box ? 78 : 50, 12, 'the toilet, the box'), SEATS);
  addTo(END.how, verb('picks up', c.anyHold ? 72 : 36, 10, 'and holds it', ['grabs', 'takes', 'gets', 'holds']), HOLDS); add(verb('throws', sitting ? 88 : 35, 10, '', W.THROW_WORDS.slice(1)), HOLDS, O(A(S(P('at', 'word', 70, 'at whom, at what'), ANY), S(P('to', 'word', 50, 'where it lands'), PLACE)))); add(verb('eats', c.anyFood ? 76 : 34, 10, '', W.EAT_WORDS.slice(1)), FOODS); add(verb('gives', sitting ? 84 : 32, 9, 'to somebody', ['hands', 'passes']), HOLDS, P('to', 'word', 70), OTHER);
  add(verb('puts down', c.held ? 40 : 21, 4, '', ['drops']), HOLDS);
  Object.keys(W.TOUCH_WORDS).forEach((h, i) => add(verb(W.TOUCH_WORDS[h][0], (c.onStage.size > 1 ? 56 : 31) - i, 8 - i, '', W.TOUCH_WORDS[h].slice(1)), OTHER, O(S(P('with', 'word', h === 'bonk' ? 60 : 12, 'a thing in their hand'), HOLDS))));
  add(verb('slips on', c.poop ? 74 : 24, c.poop ? 30 : 5, 'feet up, flat on their back'), A(P('the poop', 'poop', 80), THINGS)); add(verb('slips', 3, 1, 'on nothing at all', ['trips']));
  once(verb('leaves', 34, 2, '', ['goes away'])); once(verb('exits', 33, 2, 'which side ...'), O(A(P('left', 'edge', 80), P('right', 'edge', 79), P('top left', 'edge', 50), P('top right', 'edge', 49)))); once(verb('flies away', 23, 1, 'up and out')); once(verb('sinks through the floor', 22, 1, 'down and out')); still(verb('vanishes', 25, 1, 'poof', ['disappears']));
  return A(l);
});
/** Somebody, or several of them, and what they do. */
const whoDoes = (c, base, only = null) => c.friends.map((f) => S(P(f.name, 'friend', base + f.w, f.hint, f.syn), D((q) => {
  q.subject = f.id; q.held = f.held; q.lying = f.lying; q.group = [f.id];
  const more = (depth) => S(P('and', 'word', 45, 'two of them together'), D((r) => A(r.friends.filter((g) => !r.group.includes(g.id)).map((g) => S(P(g.name, 'friend', 70 + g.w, g.hint, g.syn), D((m) => { m.group = [...m.group, g.id]; m.many = true; m.held = null; return depth < 3 ? A(DOES, more(depth + 1)) : DOES; }))))));
  return A(DOES, more(1));
})));

const CAMERA_LINE = D((c) => {
  const w = c.onStage.size ? 70 : 60, TARGET = A(ANY, PLACE, BESIDE), on = S(P('on', 'word', 60, 'on whom, on what'), TARGET);
  return S(P('camera', 'camera', c.joined ? 24 : w, 'moves the picture', ['the camera']), A(
    S(P('pushes in on', 'camera', 80, 'slowly closer', ['zooms in on']), TARGET), S(P('cuts to', 'camera', 78, 'suddenly close'), TARGET), P('goes wide', 'camera', 72, 'the whole stage'), S(P('follows', 'camera', 70, 'keeps them in the picture'), A(ANY, PLACE)), P('shakes', 'camera', 68, 'boom'), S(P('pulls back', 'camera', 65, 'a little further', ['zooms out']), O(S(P('from', 'word', 60, 'from whom, from what'), TARGET))), S(P('pans to', 'camera', 60, 'slides across'), TARGET),
    S(P('pushes in close', 'camera', 58, 'as close as it goes'), O(on)), S(P('pushes in a little', 'camera', 57, 'only a bit closer'), O(on)), S(P('pushes in', 'camera', 56, 'whoever it was last', ['zooms in']), O(on)), S(P('cuts close to', 'camera', 55, 'as close as it goes'), TARGET), S(P('cuts a little to', 'camera', 54, 'not so close'), TARGET)), END.once);
});
/** Things that appear, drop in, are there, and go. */
const THING_LINES = D((c) => {
  const l = [], low = c.joined ? 30 : 0;
  PROP_IDS.forEach((p, i) => {
    const n = W.propName(p), a = /^[aeiou]/.test(n) ? 'an ' : 'a ', words = p === 'sign' ? O(S(P('that says:', 'word', 60, 'words on it'), FREE('sign'))) : A(S());
    l.push(S(P(a + n, 'prop', (i ? 42 - i * 0.5 : 69) - low, 'a thing on the stage', PROPS[p].words.map((w) => a + w)), A(S(P('appears', 'verb', 80, 'poof'), O(AT)), S(P('drops in', 'verb', 70, 'from above', ['falls in']), O(AT))), A(words, END.howmany)), S(P(a + n, 'prop', 0), P('is', 'verb', 75, 'there from the first frame'), A(AT, P('here', 'place', 40)), A(words, END.none)));
    for (let k = 1; k <= Math.min(4, c.count[p] || 0); k++) l.push(S(P(ORD[k] + n, 'prop', 49 - i * 0.2 - low, 'on stage now', PROPS[p].words.map((w) => ORD[k] + w)), P('disappears', 'verb', 80, 'poof', ['vanishes', 'goes away']), END.how));
  });
  return A(l);
});
const PICK = (words, hints = {}, w = 60) => A(Object.keys(words).map((s, i) => P(s, 'word', w - i, hints[s] || '', words[s].slice(1))));
const NEWNAMES = ['Unko', 'Momo', 'Kevin', 'Captain Plop', 'Barbara', 'Mister Whiff', 'Dave', 'Princess'];
const ROLE = D((c) => A(ANIMAL_IDS.filter((id) => !c.given.has(id)).map((id, i) => P(ANIMALS[id].words[0], 'friend', 60 - i, c.show[id] + ' until now', ANIMALS[id].words.slice(1)))));
/** Is anybody on stage besides whoever did the last thing? (time.js means the same by "everybody else".) */
const OTHERS = (c) => { const did = c.joined && c.actor ? (c.group.length ? c.group : c.subject ? [c.subject] : null) : c.lately; return !!did && c.onStage.size > 1 && [...c.onStage].some((id) => !did.includes(id)); };
const LINE = D((c) => {
  const l = [...whoDoes(c, 100)], several = c.onStage.size > 1, all = D((q) => { q.subject = null; q.group = NONE; return DOES; });
  if (c.onStage.size) l.push(S(P('everybody', 'friend', several ? 76 : 12, 'all of them', ['everyone']), all)); if (OTHERS(c)) l.push(S(P('everybody else', 'friend', 46, 'all but the last one', ['everyone else']), all));
  l.push(CAMERA_LINE, THING_LINES); if (c.cued && c.last) l.push(S(P('they', 'friend', 11, 'whoever it was last'), D((q) => { q.subject = q.last; q.group = NONE; q.many = true; return DOES; })));
  l.push(S(P('wait', 'word', 67, 'nothing happens for a moment'), O(TIME()))); l.push(P('pause', 'word', 4, 'one second'));
  l.push(S(P('caption:', 'word', 63, 'words along the bottom'), FREE('caption')), S(P('title:', 'word', c.cued ? 57 : 72, 'big words over the picture'), FREE('title')));
  l.push(S(P('sound:', 'word', 59, 'one noise'), A(c.sounds.length ? c.sounds.map((s, i) => P(s, 'word', 60 - i * 0.1)) : P('thunder', 'word', 50)), O(LONG)));
  l.push(S(P('the sign says:', 'prop', 61, c.count.sign ? 'new words on it' : 'words on a wooden sign', ['sign says:', 'a sign says:']), FREE('sign')));
  if (c.led) return A(l);
  if (!c.music) l.push(S(P('music:', 'word', c.cued ? 55 : 74, 'a tune for the whole film'), PICK(W.TUNE_WORDS, { none: 'silence' }))); if (!c.set) l.push(S(P('set:', 'word', c.cued ? 53 : 75, 'where it happens', ['scene:']), PICK(W.SET_WORDS, W.SET_HINTS)));
  if (c.given.size < ANIMAL_IDS.length) { const name = NEWNAMES.find((n) => !c.taken(n)); if (name) l.push(S(P(name + ' is the', 'word', c.cued ? 51 : 66, 'your own name for a friend'), ROLE)); }
  l.push(D((q) => { if (!q.onStage.size || !q.partial && !q.n) return A(); q.subject = q.last; q.quiet = 60; return DOES; }));      // no name: whoever it was last ("turns left")
  return A(l);
});
const ROOT = A(LINE, P('#', 'word', 1, 'a note to yourself'), D((c) => S(P('meanwhile', 'word', c.cued ? 65 : 5, 'together with the line before', ['while', 'at the same time', 'and']), D((q) => { q.led = true; return LINE; }))), S(P('then', 'word', -9, 'after the line before'), LINE));
const NEWNAME = A(S(WORD, P('is the', 'word', 60, 'your own name for a friend', ['is a', 'is']), ROLE), S(WORD, WORD, P('is the', 'word', 60, 'your own name for a friend', ['is a', 'is']), ROLE));
/** After words this tree does not follow but the parser does ("Unko looks scared"): what may be added to anything. */
const AFTER = S(D((c) => (c.acted ? O(GO_AND) : O(A()))), END.all);

const HINTS = { place: 'where', edge: 'which side', prop: 'a thing' };

/** Walk the finished words through the tree. -> { options: Map, whole, free } */
function walk(root, keys, ctx, partial) {
  const n = keys.length, found = new Map(); let whole = false, free = null;
  const fits = (words) => !partial || words.some((w) => key(w).startsWith(partial));
  let probing = false, reached = false;
  /** Could the line stop right after this phrase? */
  const canEnd = (k) => { probing = true; reached = false; const keep = { ...ctx }; k(n); Object.assign(ctx, keep); probing = false; return reached; };
  function go(node, i, k) {
    if (probing && reached) return;
    switch (node.t) {
      case 's': { const step = (j, at) => (j === node.n.length ? k(at) : go(node.n[j], at, (q) => step(j + 1, q))); step(0, i); return; }
      case 'a': for (const m of node.n) go(m, i, k); return;
      case 'o': k(i); go(node.n, i, k); return;
      case 'd': { if (probing) return; const { subject, held, lying, quiet, group, many, joined, led, actor } = ctx; go(node.fn(ctx), i, k); Object.assign(ctx, { subject, held, lying, quiet, group, many, joined, led, actor }); return; }
      case 'w': if (i < n) k(i + 1); return;
      case 'f': if (probing) return; if (i <= n && (!free || (free.started && i === n))) free = { how: node.how, started: i < n }; return;
      case 'p': {
        if (probing) return; let shown = false;
        for (let a = 0; a < node.keys.length; a++) {
          const ks = node.keys[a]; let j = 0; while (j < ks.length && i + j < n && keys[i + j] === ks[j]) j++;
          if (j === ks.length) { k(i + j); continue; }
          if (i + j !== n || shown) continue; const rest = node.ways[a].slice(j); if (!fits(rest)) continue; if (a && !partial && !j) continue;
          shown = true; const text = rest.join(' '), old = found.get(text), w = node.w - (a ? 6 : 0) - (ctx.quiet || 0) + (partial && key(rest[0]).startsWith(partial) ? 15 : 0); const more = !canEnd(k) && (!old || old.more); if (old && old.w >= w) { old.more = more; continue; }
          found.set(text, { text, w, kind: node.kind, hint: node.hint, more });
        }
      }
    }
  }
  go(root, 0, (i) => { if (i === n) { if (probing) reached = true; else if (n) whole = true; } });
  return { found, whole, free };
}

/**
 * `before`: what the script module knows about the moment this line starts (time.js snaps). `line`: the line's text; `at`: the caret within it.
 * -> { from, to (within the line), options: [{ text, label, kind, hint, optional }], expects, whole }
 * whole: the line works as it stands at the caret. optional: this choice only adds to a line that already works; nobody needs it.
 */
export function completeLine(line, at, before, info) {
  const head = line.slice(0, at), after = line.slice(at), start = head.search(/\S*$/), indent = head.search(/\S|$/), words = head.slice(indent, start).split(/\s+/).filter(Boolean);
  const typed = head.slice(start), more = /^\S*/.exec(after)[0], res = { from: start, to: typed ? at + more.length : at, options: [], expects: '', whole: false };
  if (/^\s*(#|\/\/)/.test(line)) { res.expects = 'anything you like'; return res; } if (line.length > 2000) return res;
  const { names, sounds } = info, seen = new Set(before.on), given = names.given, heldBy = {}, count = {}; for (const p of before.props) { count[p.type] = (count[p.type] || 0) + 1; if (p.by) heldBy[p.by] = p.type; }
  const list = ANIMAL_IDS.map((id, i) => { const on = seen.has(id), k = before.on.indexOf(id), called = [...names.map].filter(([, v]) => v === id).map(([n]) => n); return { id, name: names.show[id], held: heldBy[id], lying: !!before.low && before.low.includes(id), w: (on ? 40 - k * 4 : given.has(id) ? 24 : before.cast.includes(id) ? 16 : 6) - i * 0.3, hint: 'the ' + ANIMALS[id].words[0] + (on ? ', on stage' : ''), syn: [...new Set([...called, names.show[id].replace(/-/g, ' '), ...ANIMALS[id].words.map((w) => 'the ' + w)])] }; });
  const make = (partial, n) => ({ friends: list, onStage: seen, count, anyHold: before.props.some((p) => PROPS[p.type].hold), anyFood: before.props.some((p) => PROPS[p.type].eat), poop: before.poop, cued: before.cued, begun: before.begun, set: before.set, music: before.music, given, show: names.show, taken: (n1) => names.map.has(n1.toLowerCase()), sounds, last: before.last[0], lately: before.last, subject: null, held: null, lying: false, quiet: 0, group: NONE, many: false, actor: false, joined: 0, led: false, acted: false, partial, n });
  const keysOf = (ws) => { const k = ws.map(key); return k.filter((w, i) => w && !((W.SLOW.has(w) || W.QUICK.has(w)) && i < k.length - 1 && i > 0 && !/^(and|while|twice|\d+)$/.test(k[i + 1]))); };
  const run = (ws, part) => {
    const ks = keysOf(ws).map((w) => (/^\d+([.,]\d+)?$/.test(w) && !/^([2345]|10)$/.test(w) ? '5' : w));      // any number will do where one is wanted
    let r = walk(ROOT, ks, make(part, ks.length), part); if (r.found.size || r.whole || r.free || !ks.length) return r;
    if (!names.map.has(ks[0]) && /^\p{L}/u.test(ks[0])) { r = walk(NEWNAME, ks, make(part, ks.length), part); if (r.found.size) return r; }
    for (let n = ws.length; n > 0 && n > ws.length - 6; n--) { const nodes = info.understood(ws.slice(0, n).join(' ')); if (!nodes) continue; const c = make(part, ws.length - n), last = nodes[nodes.length - 1]; c.acted = last.op === 'act'; c.actor = !!last.who; c.subject = last.who && last.who.length === 1 ? last.who[0] : null; c.group = last.who || NONE; if (!last.who && last.op !== 'camera' && last.op !== 'prop') break; r = walk(AFTER, keysOf(ws.slice(n)), c, part); r.whole = r.whole || n === ws.length; if (r.found.size || r.whole) return r; break; }
    return r;
  };
  const partial = key(typed), one = run(words, partial), opts = [...one.found.values()].filter((o) => !(typed && key(o.text) === partial && (o.more ? !/:$/.test(o.text) || typed.endsWith(':') : true)));
  let whole = false, free = one.free;
  if (!typed) { whole = one.whole; if (whole) for (const o of opts) o.optional = true; }
  else {      // the word being typed may be finished already: what would follow it?
    const two = run([...words, typed], ''); whole = two.whole; if (typed.endsWith(':') && two.free) free = two.free;
    if (two.found.size && (typed.endsWith(':') || !/[:]$/.test([...two.found.keys()][0]) || two.whole)) for (const o of two.found.values()) opts.push({ ...o, text: typed + ' ' + o.text, w: o.w - 1, optional: two.whole });
  }
  if (free && /:$/.test(typed || words[words.length - 1] || '')) { opts.length = 0; whole = false; }      // "thinks:" wants words now, though "thinks" alone is a line
  if (whole && typed) for (const o of opts) if (o.text.toLowerCase().startsWith(typed.toLowerCase() + ' ')) o.optional = true;      // "poops" and then "poops pellets": as optional as " pellets"
  const said = /[:：]\s*\S/.test(head) && info.spoken(head); if (said) { whole = true; opts.length = 0; }      // somebody's own words: any words will do
  res.whole = whole; opts.sort((a, b) => b.w - a.w); const once = new Set(); for (let i = 0; i < opts.length; i++) { const k = opts[i].text.toLowerCase(); if (once.has(k)) opts.splice(i--, 1); else once.add(k); }
  const spaced = /^\s/.test(line.slice(res.to)), rest = line.slice(res.to).trim();
  res.options = opts.map((o) => ({ text: o.text + (o.more && !spaced ? ' ' : ''), label: o.text + (o.more ? ' ...' : ''), kind: o.kind, hint: o.hint || HINTS[o.kind] || '', optional: !!o.optional }));
  if (free && !free.started) { const colon = typed.endsWith(':'); if (!typed || colon) res.options.push(...(W.FUNNY[free.how] || NONE).map((t) => ({ text: (colon ? typed + ' ' : '') + t, label: t, kind: 'line', hint: '', optional: false }))); }
  if (whole && !rest && !said) { const next = { text: typed + '\n', label: 'next line', kind: 'line', hint: 'this line is done', optional: false }; if (typed) res.options.unshift(next); else res.options.push(next); }
  res.expects = free || said ? 'anything you like' : !words.length && !typed ? (seen.size ? 'a friend, camera, a thing, wait ...' : 'a friend, set:, music:, title:, a thing ...') : whole ? 'a new line, or a little more' : 'more';
  return res;
}
