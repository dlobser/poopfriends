// One line of the script -> what it asks for. No timing and no memory of the lines before it: who "they" are, where anybody stands and how long
// things take is time.js's business. A line becomes { kind, lead, nodes, error }; a node is one thing to do ({ op, who, ... }, see the bottom).
//
// How a sentence is read: names and things are found first and become single tokens; then how-long and how-fast words are taken out; then it is
// read clause by clause: who, then a verb phrase from the table (longest wins), then whatever that verb takes. Anything left over is an error.
import { ANIMALS, ANIMAL_IDS, PROPS, PROP_IDS, ACTS } from '../core/catalog.js';
import * as W from './words.js';

const { lemma } = W;
const has = Object.hasOwn;

/* ------------------------------------------------------------------ tokens */
const TOK = /\d+(?:[.,]\d+)?(?![\p{L}\p{N}])|[\p{L}\p{N}\p{M}_]+(?:['’][\p{L}]+)*|\p{Extended_Pictographic}|[:,;&]|\s[-–—]+\s|=/gu;
export function tokenize(s) {
  const out = []; let m, comma = false; TOK.lastIndex = 0;
  while ((m = TOK.exec(s))) {
    let w = m[0].toLowerCase().replace(/’/g, "'"); const at = m.index, end = at + m[0].length;
    if (w === ',' || w === ';' || /^\s/.test(w)) { comma = true; continue; }
    if (w === '&') w = 'and';
    if (w.endsWith("'s") && w.length > 2) { out.push({ w: w.slice(0, -2), l: lemma(w.slice(0, -2)), s: at, e: end - 2, comma }, { w: 'is', l: 'be', s: end - 2, e: end, apos: true, comma: false }); comma = false; continue; }
    if (w.endsWith("'re") || w.endsWith("'ll")) w = w.slice(0, -3);
    out.push({ w, l: lemma(w), s: at, e: end, comma }); comma = false;
  }
  return out;
}

/** A table of phrases, longest first, found by the first word. `key` is the token field they are compared by ('l': plain forms, 'w': as typed). */
function table(key) {
  const map = new Map();
  return {
    add(phrase, value) {
      const words = tokenize(phrase).map((t) => t[key]); if (!words.length) return;
      const list = map.get(words[0]) || []; if (list.some((q) => q.words.length === words.length && q.words.every((x, i) => x === words[i]))) return;
      list.push({ words, value }); list.sort((a, b) => b.words.length - a.words.length); map.set(words[0], list);
    },
    at(toks, i) {
      const t = toks[i]; if (!t || t.who || t.prop) return null; const list = map.get(t[key]); if (!list) return null;
      for (const q of list) { let ok = i + q.words.length <= toks.length; for (let j = 1; ok && j < q.words.length; j++) { const u = toks[i + j]; if (u[key] !== q.words[j]) ok = false; } if (ok) return { value: q.value, n: q.words.length }; }
      return null;
    },
    all() { return [...map.values()].flat().map((q) => ({ phrase: q.words.join(' '), value: q.value })); },
    words() { const s = new Set(); for (const l of map.values()) for (const q of l) for (const w of q.words) s.add(w); return s; },
  };
}

/* ---- verbs: phrase -> { op, ... } */
const VERBS = table('l');
const verbs = (list, value) => list.forEach((p) => VERBS.add(p, value));
verbs(['kicks the bucket'], { op: 'act', act: 'faint' });                     // of course it does
verbs(['is here', 'is there', 'is on stage', 'is standing', 'is waiting', 'is already here', 'appears', 'pops in', 'materialises', 'materializes'], { op: 'appear' });
verbs(['disappears', 'vanishes'], { op: 'vanish' });
verbs(['flies away', 'flies off', 'flies up', 'floats away', 'floats up'], { op: 'exit', to: 'top' });
verbs(['sinks'], { op: 'exit', to: 'bottom' }); verbs(['falls through', 'sinks into', 'falls into'], { op: 'exit', to: 'bottom', back: 1 });
verbs(['drops from', 'falls from', 'falls out', 'drops out'], { op: 'enter', from: 'top', back: 1 }); verbs(['climbs out', 'pops out', 'bursts out', 'crawls out'], { op: 'enter', from: 'bottom', back: 1 });      // back: the last word is read again
verbs(['floods the room', 'floods the bathroom', 'floods the kitchen', 'floods the garden', 'floods the sewer', 'floods the forest', 'floods the cave', 'floods the moon', 'floods the theatre', 'floods tokyo', 'floods the place', 'floods the stage', 'floods the floor', 'floods everything', 'floods'], { op: 'poop', poop: 'flood' });
for (const how in W.SAY_WORDS) if (how !== 'think') verbs(W.SAY_WORDS[how], { op: 'say', how });
verbs(['thinks', 'wonders', 'dreams', 'thinks about', 'dreams about', 'dreams of', 'thinks of'], { op: 'say', how: 'think' });
for (const id in W.ACT_WORDS) verbs(W.ACT_WORDS[id], id === 'sit' ? { op: 'sit' } : { op: 'act', act: id });
verbs(['falls'], { op: 'act', act: 'faint' });
verbs(W.POOP_WORDS, { op: 'poop', poop: 'poop' }); verbs(W.SQUIRT_WORDS, { op: 'poop', poop: 'squirt' });
verbs(['has diarrhea', 'has diarrhoea', 'has the runs', 'gets the runs', 'gets diarrhea'], { op: 'poop', poop: 'squirt' });
verbs(['does', 'makes', 'lays', 'produces', 'squeezes out', 'lets out', 'pushes out', 'shoots out', 'has'], { op: 'produce' });
verbs(['gets on'], { op: 'sit' });
verbs(W.ENTER_WORDS, { op: 'enter' }); verbs(W.EXIT_WORDS, { op: 'exit' });
verbs(W.DROP_WORDS, { op: 'enter', from: 'top' }); verbs(W.RISE_WORDS, { op: 'enter', from: 'bottom' });
for (const g in W.GAIT_WORDS) verbs(W.GAIT_WORDS[g], { op: 'gait', gait: g });
verbs(['chases', 'runs after'], { op: 'chase', gait: 'run' }); verbs(['follows', 'walks after'], { op: 'chase', gait: 'walk' });
verbs(['stops', 'stays'], { op: 'stop' }); verbs(['is'], { op: 'appear', bare: true });
verbs(W.TURN_WORDS, { op: 'turn' }); verbs(['turns their back', 'turns their back to', 'turns their back on'], { op: 'turn', back: true });
verbs(W.LOOK_WORDS, { op: 'look' });
for (const how in W.TOUCH_WORDS) verbs(W.TOUCH_WORDS[how], { op: 'touch', how });
verbs(W.PUTDOWN_WORDS, { op: 'putdown' }); verbs(W.TAKE_WORDS, { op: 'take' }); verbs(W.EAT_WORDS, { op: 'eat' }); verbs(W.GIVE_WORDS, { op: 'give' }); verbs(W.THROW_WORDS, { op: 'throw' }); verbs(W.SLIP_WORDS, { op: 'slip' });
verbs(['throws up', 'vomits', 'pukes'], { op: 'act', act: 'wince' });
/** An act that is also a way of getting about when a direction follows ("moonwalks off to the right"). */
const ACT_GAIT = { jump: 'hop', dance: 'waddle', twerk: 'waddle', wiggle: 'waddle', moonwalk: 'walk', worm: 'sneak', spin: 'hop' };
const AUX = new Set(['be', 'will', 'start', 'begin', 'decide', 'want', 'keep', 'continue', 'to', 'going', 'gonna', 'then', 'try', 'proceeds', 'manages', 'can', 'would', 'have', 'feel', 'get', 'look', 'become', 'seem', 'go', 'who', 'that', 'both', 'all']);

const CAMERA = table('l'); for (const m in W.CAMERA_WORDS) for (const p of W.CAMERA_WORDS[m]) CAMERA.add(p, m);
const CAMERA_BARE = table('l');        // said without "camera"
for (const [m, l] of Object.entries({ cut: ['cut to', 'close up on', 'close up of', 'close up', 'closeup on', 'closeup of', 'closeup'], push: ['zoom in on', 'zoom in', 'zoom to', 'push in on', 'push in'], pull: ['zoom out', 'pull back'], pan: ['pan to', 'pan'], follow: ['follow'], wide: ['wide shot', 'go wide'], shake: ['the screen shakes', 'screen shakes', 'the room shakes', 'everything shakes', 'the ground shakes', 'the floor shakes', 'the stage shakes', 'earthquake', 'an earthquake'] })) for (const p of l) CAMERA_BARE.add(p, m);
const POOPNOUN = table('w'); for (const id in W.POOP_NOUNS) for (const p of W.POOP_NOUNS[id]) POOPNOUN.add(p, id);

/* ------------------------------------------------------------------ names */
const ANIMAL_OF = new Map(); for (const id of ANIMAL_IDS) for (const w of ANIMALS[id].words.concat(id)) if (!ANIMAL_OF.has(w)) ANIMAL_OF.set(w, id);
const PROP_OF = []; for (const id of PROP_IDS) for (const w of new Set([PROPS[id].name, ...PROPS[id].words])) PROP_OF.push({ words: w.toLowerCase().split(' '), id }); PROP_OF.sort((a, b) => b.words.length - a.words.length);
const RESERVED = new Set(('the a an and or then while meanwhile to from in on at of off for with is are left right top bottom middle center centre up down camera wait pause beat set music title caption sound narrator us they them he she it him her '
  + 'everybody everyone all both there this that what who sign nobody').split(' '));
const splitName = (s) => tokenize(s).map((t) => t.w);
const NAMING = /^\s*(.+?)\s*(?:\bis\b|\bare\b|\bplays\b|\bwill be\b|=|:)\s*(?:called\s+|named\s+)?(?:the\s+|a\s+|an\s+|our\s+)?(.+?)\s*[.!]*\s*$/iu;
const CALLING = /^\s*(?:please\s+)?(?:call|name)\s+(?:the\s+)?(\S+)\s+(.+?)\s*[.!]*\s*$/iu;

/** Is this line "X is the rabbit"? -> { id, name } or null. */
function namingOf(line) {
  let m = CALLING.exec(line), id;
  if (m && (id = ANIMAL_OF.get(m[1].toLowerCase()))) return { id, name: m[2] };
  m = NAMING.exec(line); if (!m) return null;
  const left = m[1].replace(/^(the|a|an)\s+/i, ''), a = ANIMAL_OF.get(left.toLowerCase()), b = ANIMAL_OF.get(m[2].toLowerCase());
  if (b && /[:]/.test(line) && ANIMAL_IDS.some((q) => ANIMALS[q].name.toLowerCase() === m[1].toLowerCase())) return null;      // "Honk: duck" is something Honk says
  if (b && !a) return { id: b, name: m[1] };
  if (a && /\b(called|named)\b/i.test(line)) return { id: a, name: m[2] };
  if (a && b) return { id: b, name: m[1], bad: true };
  return null;
}
/** "Bob the wombat enters ...": a name given in passing. -> { id, name } or null */
const PASSING = /^\s*(?:meanwhile,?\s+|then\s+|and\s+)?([^\s:,]+(?:\s+[^\s:,]+)?)\s+the\s+([\p{L}]+)\b\s*\S/iu;
function passingName(line) {
  const m = PASSING.exec(line), id = m && ANIMAL_OF.get(m[2].toLowerCase()); if (!id) return null; const w = splitName(m[1]);
  if (!w.length || w.some((x) => RESERVED.has(x) || W.isVerb(x) || W.FILLER.has(x) || W.SLOW.has(x) || W.QUICK.has(x) || ANIMAL_OF.has(x) || has(W.DIRECTIVES, x) || (x.length > 5 && x.endsWith('ly')))) return null;
  return m[1].length <= 24 ? { id, name: m[1] } : null;
}
/** Everybody's names in this script: found before anything else, so the order of the lines does not matter. */
export function readNames(lines) {
  const map = new Map(), show = {}, given = {}, at = new Map(); let key = '';
  const put = (name, id) => { const w = splitName(name); map.set(w.join(' '), id); if (w.length > 1) map.set(w.join(''), id); };
  for (const id of ANIMAL_IDS) { show[id] = ANIMALS[id].name; put(ANIMALS[id].name, id); }
  const catalogNames = new Set(map.keys());
  for (let n = 0; n < lines.length; n++) {
    const raw = lines[n];
    if (raw.length > 120 || !/\b(is|are|plays|be|call|name)\b|[=:]/i.test(raw) || /^\s*(#|\/\/)/.test(raw)) continue;
    const g = namingOf(raw); if (!g) continue;
    const words = splitName(g.name), joined = words.join(' '); let error = '', fix = [];
    const free = ANIMAL_IDS.find((q) => !given[q] && q !== g.id), the = ANIMALS[g.id].words[0];
    if (g.bad) { error = 'A friend can only be one animal.'; }
    else if (!words.length || words.length > 3 || g.name.length > 24) { error = 'That name is too long: three short words at most.'; if (words.length) fix = [`${g.name.split(/\s+/)[0].slice(0, 20)} is the ${the}`]; }
    else if (words.some((w) => w === ':' || w === '=') || RESERVED.has(words[0]) || (words.length === 1 && PROP_OF.some((p) => p.words[0] === words[0]))) { error = `"${g.name}" already means something here. Pick another name.`; fix = [`Unko is the ${the}`]; }
    else if (given[g.id] && given[g.id] !== joined) { error = `The ${the} is already called ${show[g.id]}.`; if (free) fix = [`${g.name} is the ${ANIMALS[free].words[0]}`]; }
    else if (map.has(joined) && !catalogNames.has(joined) && map.get(joined) !== g.id) { error = `${g.name} is already the ${ANIMALS[map.get(joined)].words[0]}.`; }
    else { given[g.id] = joined; show[g.id] = g.name; put(g.name, g.id); catalogNames.delete(joined); key += `|${joined}>${g.id}`; }
    at.set(n, { id: g.id, name: g.name, error, fix });
  }
  // names given in passing come second: "X is the rabbit" wins, and the other is one more name for the same friend
  for (const raw of lines) {
    const by = raw.length < 400 && / the /i.test(raw) ? passingName(raw) : null; if (!by) continue; const k = splitName(by.name).join(' '); if (map.has(k)) continue;
    if (!given[by.id]) { given[by.id] = k; show[by.id] = by.name; } put(by.name, by.id); key += `|${k}>${by.id}`;
  }
  let maxWords = 1; for (const k of map.keys()) maxWords = Math.max(maxWords, k.split(' ').length);
  return { map, show, given: new Set(Object.keys(given)), at, key: key + JSON.stringify(show), maxWords };
}

/* ------------------------------------------------------------------ the parser */
class Oops { constructor(error, extra) { this.error = error; Object.assign(this, extra); } }
const oops = (error, extra) => { throw new Oops(error, extra); };

/** Names and things become single tokens; words that change nothing go away. */
function digest(toks, names) {
  const out = [];
  for (let i = 0; i < toks.length;) {
    const t = toks[i], prev = out[out.length - 1], afterDet = !!prev && (W.DET.has(prev.w) || W.BIG.has(prev.w) || W.SMALL.has(prev.w));
    let hit = 0; const nth = !!prev && has(W.ORDINALS, prev.w);
    for (const p of PROP_OF) {
      if (p.words[0] !== t.w && p.words[0] + 's' !== t.w) continue; if (i + p.words.length > toks.length) continue;
      let ok = true; for (let j = 0; j < p.words.length; j++) { const w = toks[i + j].w; if (w !== p.words[j] && !(j === p.words.length - 1 && w === p.words[j] + 's')) ok = false; }
      if (!ok || (t.w === 'can' && !afterDet && !nth) || ((t.w === 'fly' || t.w === 'flies') && !(afterDet || nth || !prev || has(W.NUMBERS, prev.w) || /^(at|as|to)$/.test(prev.w)))) continue;
      const e = toks[i + p.words.length - 1]; out.push({ w: p.words.join(' '), l: p.words.join(' '), prop: p.id, s: t.s, e: e.e, comma: t.comma }); hit = p.words.length; break;
    }
    if (!hit) for (let n = Math.min(names.maxWords, toks.length - i); n >= 1 && !hit; n--) {
      const k = n === 1 ? t.w : toks.slice(i, i + n).map((q) => q.w).join(' '), id = names.map.get(k); if (!id) continue;
      if (n === 1 && afterDet && (t.l !== t.w || POOPNOUN.at(toks, i) || W.isVerb(t.w))) continue;                              // "does a squirt" is not about Squirt
      out.push({ w: k, l: '', who: id, s: t.s, e: toks[i + n - 1].e, comma: t.comma }); hit = n; if (toks[i + n] && toks[i + n].w === 'the' && toks[i + n + 1] && ANIMAL_OF.get(toks[i + n + 1].w) === id) hit += 2;       // "Bob the wombat"
    }
    if (!hit && ANIMAL_OF.has(t.w)) { out.push({ w: t.w, l: '', who: ANIMAL_OF.get(t.w), s: t.s, e: t.e, comma: t.comma }); hit = 1; }
    if (!hit) { out.push(t); hit = 1; }
    i += hit;
  }
  return out;
}
const number = (t) => (!t || t.who || t.prop ? NaN : /^\d/.test(t.w) ? parseFloat(t.w.replace(',', '.')) : has(W.NUMBERS, t.w) ? W.NUMBERS[t.w] : NaN);
/** "3 seconds", "half a second", "a couple of beats" at i -> { dur, n (tokens) } or null. */
function howLong(toks, i) {
  const t = toks[i]; if (!t) return null; let j = i, v, m;
  if ((m = /^(\d+)(s|sec|secs)$/.exec(t.w))) return { dur: clampDur(+m[1]), n: 1 };
  if (t.w === 'half') { v = 0.5; j++; if (toks[j] && /^(a|an)$/.test(toks[j].w)) j++; }
  else { if (t.w === 'a' && toks[i + 1] && /^(few|couple|long|short|little|good|whole)$/.test(toks[i + 1].w)) j++; if (/^(long|good)$/.test(toks[j].w)) { v = 2.5; j++; } else if (/^(short|little|whole)$/.test(toks[j].w)) { v = 1; j++; } else { v = number(toks[j]); j++; } if (toks[j] && toks[j].w === 'of') j++; }
  const u = toks[j]; if (!u || !has(W.UNITS, u.w) || !(v >= 0)) return null;
  if (toks[j + 1] && toks[j + 1].w === 'and' && toks[j + 2] && toks[j + 2].w === 'a' && toks[j + 3] && toks[j + 3].w === 'half') { v += 0.5; j += 3; }
  return { dur: clampDur(v * W.UNITS[u.w]), n: j - i + 1 };
}
const clampDur = (d) => Math.min(60, Math.max(0.125, d));
/** Takes "slowly", "for 3 seconds", "twice" and empty words out. -> { toks, slow, dur, times } */
function modifiers(toks) {
  const out = []; let speed = 0, dur = 0, times = 0, m;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]; if (t.who || t.prop) { out.push(t); continue; }
    const pass = () => { if (t.comma && toks[i + 1]) toks[i + 1] = { ...toks[i + 1], comma: true }; };
    if (W.SLOW.has(t.w)) { speed = -1; pass(); continue; } if (W.QUICK.has(t.w)) { speed = 1; pass(); continue; }
    if (t.w === 'in' && toks[i + 1] && toks[i + 1].w === 'a' && toks[i + 2] && /^(hurry|rush|flash)$/.test(toks[i + 2].w)) { speed = 1; i += 2; continue; }
    if (/^(for|over|during)$/.test(t.w)) { const h = howLong(toks, i + 1); if (h) { dur = h.dur; i += h.n; continue; } }
    if (t.w === 'twice') { times = 2; continue; } if (t.w === 'thrice') { times = 3; continue; }
    if ((m = /^x(\d+)$|^(\d+)x$/.exec(t.w))) { times = +(m[1] || m[2]); continue; }
    if (toks[i + 1] && /^times?$/.test(toks[i + 1].w) && number(t) > 0) { times = number(t); i++; continue; }
    if (t.w === 'a' && toks[i + 1] && /^(few|couple)$/.test(toks[i + 1].w)) { const k = toks[i + 2] && toks[i + 2].w === 'of' ? 3 : 2; if (toks[i + k] && toks[i + k].w === 'times') { times = number(toks[i + 1]); i += k; continue; } }
    if (t.w === 'a' && toks[i + 1] && (toks[i + 1].w === 'bit' || toks[i + 1].w === 'lot' || (toks[i + 1].w === 'little' && (!toks[i + 2] || toks[i + 2].comma)))) { i++; continue; }
    if (W.FILLER.has(t.w) || (t.w.length > 4 && t.w.endsWith('ly') && !W.NOT_ADVERBS.has(t.w) && !W.isVerb(t.w))) { pass(); continue; }
    if (t.w === 'like' && toks[i + 1] && /^(crazy|mad)$/.test(toks[i + 1].w)) { i++; continue; }
    out.push(t);
  }
  return { toks: out, speed, dur, times: Math.min(20, Math.max(0, Math.round(times))) };
}

const PRONOUN = { he: '@they', she: '@they', they: '@they', it: '@they' }, OBJECT = { him: '@other', her: '@other', them: '@other', it: '@it', each: '@each', everybody: '@all', everyone: '@all', themselves: '@self', themself: '@self', himself: '@self', herself: '@self', itself: '@self' };
const BODY = new Set(['head', 'face', 'foot', 'feet', 'shoes', 'shoe', 'back', 'bum', 'butt', 'tummy', 'belly', 'hat', 'lap', 'leg', 'nose', 'toes']);

class Reader {
  constructor(toks, names, raw) { this.t = toks; this.names = names; this.raw = raw; }
  w(i) { const t = this.t[i]; return t && !t.who && !t.prop ? t.w : ''; }
  l(i) { const t = this.t[i]; return t && !t.who && !t.prop ? t.l : ''; }
  end(i) { return i >= this.t.length; }
  name(i) { const t = this.t[i]; return t ? this.raw.slice(t.s, t.e) : ''; }

  /** A friend, a thing, us, the poop, "it": -> { ref, i } or null. */
  thing(i) {
    let j = i, nth = 0, fresh = false;
    if (this.w(j) === 'each' && this.w(j + 1) === 'other') return { ref: { who: '@each' }, i: j + 2 };
    if (this.w(j) === 'one' && this.w(j + 1) === 'another') return { ref: { who: '@each' }, i: j + 2 };
    const direct = this.t[j]; if (!direct) return null;
    if (W.DET.has(this.w(j)) && !(this.w(j) === 'her' && !this.t[j + 1])) { fresh = /^(a|an|another|one)$/.test(this.w(j)); j++; if (this.w(j) === 'can' && this.w(j + 1) === 'of' && this.t[j + 2] && this.t[j + 2].prop) j += 2; }
    while (this.w(j) && (W.BIG.has(this.w(j)) || W.SMALL.has(this.w(j)) || /^(wooden|clay|old|new|whole|poor|dirty|hot|red|yellow)$/.test(this.w(j)))) j++;
    if (has(W.ORDINALS, this.w(j)) && this.t[j + 1] && this.t[j + 1].prop) { nth = W.ORDINALS[this.w(j)]; j++; }
    const t = this.t[j];
    if (t && t.who) { j++; if (this.t[j] && this.t[j].apos && BODY.has(this.w(j + 1))) j += 2; return { ref: { who: t.who }, i: j }; }
    if (t && t.prop) { const n = number(this.t[j + 1]); if (/^\d+$/.test(this.w(j + 1)) && !has(W.UNITS, this.w(j + 2))) { nth = n; j++; } return { ref: { prop: t.prop, n: nth, fresh }, i: j + 1 }; }
    const w = this.w(j);
    if (W.US.has(w)) return { ref: { us: true }, i: j + 1 };
    if (j > i || /^(poop|poo|cube|pellets|puddle)$/.test(w)) { const p = POOPNOUN.at(this.t, j); if (p) return { ref: { poop: true }, i: j + p.n }; if (w === 'mess') return { ref: { poop: true }, i: j + 1 }; }
    if (j === i && has(OBJECT, w)) return { ref: { who: OBJECT[w] }, i: j + 1 };
    if (this.w(i) === 'her') return { ref: { who: '@other' }, i: i + 1 };
    if (j > i && BODY.has(w) && this.w(i) !== 'the') return { ref: { who: '@other' }, i: j + 1 };
    return null;
  }
  /** Somewhere across the frame: -> { name: a place or an edge, of?: thing, i } or null. */
  place(i, edgeWords = false) {
    let j = i; if (/^(the|their|our|his|her)$/.test(this.w(j))) j++; if (this.w(j) === 'stage' && /^(left|right)$/.test(this.w(j + 1))) j++;
    let far = false, vert = '', side = '', mid = false, any = false;
    for (;; j++) {
      const w = this.w(j);
      if (/^(far|extreme|furthest)$/.test(w) && /^(left|right|side)$/.test(this.w(j + 1))) far = true;
      else if (/^(left|right)$/.test(w) && !side) { side = w; any = true; }
      else if (/^(middle|center|centre|centrestage|midstage)$/.test(w) && !any) { mid = any = true; }
      else if (/^(top|upper)$/.test(w) && !vert) { vert = 'top'; any = true; }
      else if (/^(bottom|lower)$/.test(w) && !vert) { vert = 'bottom'; any = true; }
      else if (any && /^(hand|side|corner|edge|end|wall|stage)$/.test(w) && !(this.t[j].comma)) continue;
      else if (edgeWords && !any && /^(above|sky|ceiling|roof|heavens)$/.test(w)) { vert = 'top'; any = true; }
      else if (edgeWords && !any && (/^(below|underneath|underground|drain)$/.test(w) || W.FLOOR_WORDS.has(w))) { vert = 'bottom'; any = true; }
      else break;
    }
    if (!any) return null;
    let of = null;
    if (this.w(j) === 'of') { const k = this.w(j + 1) === 'the' ? j + 2 : j + 1; if (W.FRAME_WORDS.has(this.w(k))) j = k + 1; else { const q = side && !vert ? this.thing(j + 1) : null; if (q) { of = q.ref; j = q.i; } } }
    const name = mid ? 'middle' : vert ? (vert === 'top' && side ? `top ${side}` : vert) : far ? `far ${side}` : side;
    return { name, of, i: j };
  }
  frame(i) { let j = i; if (/^(the|our|this)$/.test(this.w(j))) j++; if (/^(outer|crystal)$/.test(this.w(j)) && W.FRAME_WORDS.has(this.w(j + 1))) j++; return W.FRAME_WORDS.has(this.w(j)) ? j + 1 : 0; }
  /** "to the middle", "next to Momo", "between X and Y", "left": -> { to: spot, i, prep } or null. A spot: { place } | { side, of } | { ref } | { between } | { edge } */
  spot(i, bare = true) {
    let j = i, prep = '', m;
    if (this.w(j) === 'all' && this.w(j + 1) === 'the' && this.w(j + 2) === 'way') j += 3;
    while (/^(over|up|back|down|right|straight|across|along)$/.test(this.w(j)) && /^(to|towards?|by|in|on|near|next|beside|behind|at|up)$/.test(this.w(j + 1))) j++;
    if (this.w(j) === 'between') { const a = this.thing(j + 1); if (a && this.w(a.i) === 'and') { const b = this.thing(a.i + 1); if (b) return { to: { between: [a.ref, b.ref] }, i: b.i, prep: 'between' }; } oops('Between who and who?'); }
    if (/^(next|close|closer|near)$/.test(this.w(j)) && this.w(j + 1) === 'to') { prep = 'by'; j += 2; }
    else if (this.w(j) === 'in' && this.w(j + 1) === 'front' && this.w(j + 2) === 'of') { prep = 'by'; j += 3; }
    else if (this.w(j) === 'to' && this.w(j + 1) === 'be' ) { prep = 'by'; j += 2; if (/^(with|by|near)$/.test(this.w(j))) j++; }
    else if (/^(to|towards?|in|on|at|by|near|beside|behind|into|onto|inside|until|over|under|for|against|after|with|around)$/.test(this.w(j))) { prep = this.w(j); j++; }
    if (!prep && !bare) return null;
    if ((m = this.place(j))) return { to: m.of ? { side: m.name.endsWith('left') ? -1 : 1, of: m.of } : { place: m.name }, i: m.i, prep };
    if (prep && (m = this.thing(j))) return { to: { ref: m.ref }, i: m.i, prep };
    return null;
  }
  /** Everything a way of moving can take after it. */
  route(i) {
    const R = { in: false, off: false, from: '', out: null, to: null, away: null, around: false, across: false, past: null, step: 0, i };
    for (let guard = 0; guard < 8 && !this.end(R.i); guard++) {
      const w = this.w(R.i), n = this.w(R.i + 1); let m;
      if (w === 'from' || w === 'through' || w === 'via') {
        if ((m = this.place(R.i + 1, true))) { R.from = m.name.replace('far ', ''); R.i = m.i; if (R.from === 'middle') oops('Nobody can come out of the middle of the floor. Say an edge: left, right, top or bottom.'); }
        else if (this.w(R.i + 1) === 'behind' && (m = this.thing(R.i + 2))) { R.out = m.ref; R.i = m.i; }
        else if ((m = this.thing(R.i + 1))) { R.out = m.ref; R.i = m.i; } else oops('From where? Say an edge: left, right, top, bottom, top left or top right.', { at: R.i + 1 });
      } else if (w === 'out' && n === 'of' ) { const f = this.frame(R.i + 2); if (f) { R.off = true; R.i = f; } else if ((m = this.thing(R.i + 2))) { R.out = m.ref; R.i = m.i; } else if ((m = this.place(R.i + 2, true))) { R.from = m.name; R.i = m.i; } else oops('Out of what?', { at: R.i + 2 }); }
      else if (w === 'away' && n === 'from') { m = this.thing(R.i + 2); if (!m) oops('Away from who?', { at: R.i + 2 }); R.away = m.ref; R.i = m.i; }
      else if (/^(off|out|away|offstage|offscreen|outside)$/.test(w)) { R.off = true; R.i++; const f = this.frame(R.i); if (f) R.i = f; }
      else if (w === 'around' || w === 'about' || (w === 'in' && n === 'circles') || (w === 'back' && n === 'and' && this.w(R.i + 2) === 'forth') || (w === 'up' && n === 'and' && this.w(R.i + 2) === 'down')) { R.around = true; R.i += w === 'in' ? 2 : n === 'and' ? 3 : 1; if (n === 'in' && this.w(R.i + 1) === 'circles') R.i += 2; else if (w === 'around') { const f = this.frame(R.i); if (f) R.i = f; else if ((m = this.thing(R.i))) R.i = m.i; } }
      else if (w === 'across' && !(m = this.spot(R.i))) { R.across = true; R.i++; const f = this.frame(R.i); if (f) R.i = f; }
      else if (w === 'past' || (w === 'over' && n !== 'to' && this.thing(R.i + 1))) { m = this.thing(R.i + 1); if (!m) oops('Past who?', { at: R.i + 1 }); R.past = m.ref; R.i = m.i; }
      else if (/^(forwards?|closer|backwards?)$/.test(w)) { R.step = /^b/.test(w) ? -1 : 1; R.i++; }
      else if (/^(here|there|along|back|over)$/.test(w) && !this.spot(R.i)) R.i++;
      else if ((m = this.spot(R.i))) { if (R.to && !R.from) { R.from = R.to.place || R.from; } R.to = m.to; R.toPrep = m.prep; R.i = m.i; }
      else if (/^(in|on|into|onto|inside)$/.test(w)) { R.in = true; R.i++; const f = this.frame(R.i); if (f) R.i = f; }
      else if (/^(the|our)$/.test(w) || W.FRAME_WORDS.has(w)) { const f = this.frame(R.i); if (!f) break; R.in = true; R.i = f; }
      else if (w === 'to' || /^towards?$/.test(w)) { if (this.w(R.i + 1) && this.place(R.i + 1, true)) { m = this.place(R.i + 1, true); R.to = { place: m.name }; R.i = m.i; } else oops('To where? Say a place (left, middle, right), a friend or a thing.', { at: R.i + 1 }); }
      else break;
    }
    return R;
  }

  /** One or more friends at the start of a clause -> { who: [...], i } or null. */
  subject(i) {
    let j = i; const who = [];
    if (this.w(j) === 'both' && this.w(j + 1) === 'of' && this.w(j + 2) === 'them') return { who: ['@all'], i: j + 3 };
    if (this.w(j) === 'all' && this.w(j + 1) === 'of' && this.w(j + 2) === 'them') return { who: ['@all'], i: j + 3 };
    if (W.FRIENDS_ALL.has(this.w(j))) { j++; if (this.w(j) === 'else') { return { who: ['@others'], i: j + 1 }; } return { who: ['@all'], i: j }; }
    if (this.w(j) === 'the' && this.w(j + 1) === 'others') return { who: ['@others'], i: j + 2 };
    if (this.w(j) === 'others') return { who: ['@others'], i: j + 1 };
    if (has(PRONOUN, this.w(j))) { j++; if (/^(both|all)$/.test(this.w(j))) j++; return { who: ['@they'], i: j }; }
    for (;;) {
      let k = j; if (/^(the|a|an|and|our)$/.test(this.w(k)) && (this.w(k) !== 'and' || who.length)) k++; if (/^(the|a|an|our)$/.test(this.w(k))) k++;
      while (W.BIG.has(this.w(k)) || W.SMALL.has(this.w(k)) || /^(poor|old)$/.test(this.w(k))) k++;
      const t = this.t[k]; if (!t || !t.who || (who.length && !(k > j && this.w(j) === 'and') && !t.comma)) break;
      if (!who.includes(t.who)) who.push(t.who); j = k + 1;
    }
    return who.length ? { who, i: j } : null;
  }

  /** What they do. -> { nodes, i } */
  predicate(i, who) {
    let j = i, hit = null, feeling = '';
    for (let guard = 0; guard < 6; guard++) {
      if (this.end(j)) break;
      const t = this.t[j], two = `${this.w(j)} ${this.w(j + 1)}`;
      if (j > i && has(W.FEELINGS, two)) { feeling = W.FEELINGS[two]; j += 2; break; }
      if (j > i && has(W.FEELINGS, this.w(j))) { feeling = W.FEELINGS[this.w(j)]; j++; break; }
      hit = VERBS.at(this.t, j);
      if (hit && hit.value.bare && has(W.FEELINGS, `${this.w(j + 1)} ${this.w(j + 2)}`)) hit = null;
      if (hit && hit.value.bare && !/^(in|on|at|by|near|next|beside|behind|between)$/.test(this.w(j + 1))) hit = null;
      if (hit && (this.l(j) === 'look' || this.l(j) === 'get' || this.l(j) === 'go' || this.l(j) === 'have') && (has(W.FEELINGS, this.w(j + 1)) || has(W.FEELINGS, `${this.w(j + 1)} ${this.w(j + 2)}`)) && hit.value.op !== 'act') hit = null;
      if (hit && this.l(j) === 'go' && hit.n === 1) { const nx = VERBS.at(this.t, j + 1); if (nx && this.t[j + 1].w !== this.t[j + 1].l) hit = null; }        // "goes running"
      if (hit) break;
      if (AUX.has(t.l) || AUX.has(t.w)) { j++; continue; }
      break;
    }
    if (feeling) return this.after({ op: 'act', who, act: feeling, target: null }, j);
    if (!hit) {
      const word = this.t[j]; if (!word) oops(who[0] === '@they' ? 'Then what?' : 'Does what? Say something for them to do.', { at: j });
      oops(word.who || word.prop ? `There is no word for what they do before "${this.name(j)}".` : `Nobody here knows how to "${this.name(j)}".`, { at: j, bad: 'verb' });
    }
    const v = hit.value, after = j + hit.n - (v.back || 0);
    switch (v.op) {
      case 'enter': case 'exit': case 'gait': case 'stop': return this.move(v, who, after);
      case 'appear': { const s = this.spot(after); if (this.w(after) === 'from') return this.move({ op: 'enter' }, who, after); if (this.w(after) === 'out') return this.move({ op: 'enter', from: 'bottom' }, who, after); return { nodes: [{ op: 'enter', who, poof: true, here: this.l(j) === 'be', from: '', to: s ? s.to : null, gait: 'walk' }], i: s ? s.i : after }; }
      case 'vanish': { const R = this.route(after); return { nodes: [{ op: 'exit', who, to: '', gait: 'walk', poof: true }], i: R.i }; }
      case 'act': {
        const g = ACT_GAIT[v.act], w = this.w(after), n = this.w(after + 1);
        if (g && (/^(off|out|to|from|over|towards?|away|across|past)$/.test(w) || (w === 'in' && (!n || n === 'from' || this.frame(after + 1))) || (w === 'back' && /^(in|to|and)$/.test(n)))) return this.move({ op: 'gait', gait: g }, who, after);
        return this.after({ op: 'act', who, act: v.act, target: null }, after);
      }
      case 'say': return this.speech(v.how, who, after);
      case 'poop': return this.poop(v.poop, who, after, true);
      case 'produce': return this.poop('', who, after, false);
      case 'chase': { const m = this.thing(after); if (!m || m.ref.us || m.ref.poop) oops(`${cap(this.name(j))} who?`, { at: after }); return { nodes: [{ op: 'go', who, to: { ref: m.ref }, gait: v.gait }], i: m.i }; }
      case 'turn': return this.turn(v, who, after);
      case 'look': return this.look(who, after, this.l(j));
      case 'sit': return this.sit(who, after);
      default: return this.deal(v, who, after, j);
    }
  }
  move(v, who, i) {
    const R = this.route(i), edge = (s) => (s && s.place && s.place !== 'middle' ? s.place.replace('far ', '') : ''), gait = v.gait || 'walk', end = R.i;
    const node = (n) => ({ nodes: [n], i: end });
    if (v.op === 'exit' || (R.off && !R.in)) {
      if (R.to && !edge(R.to) && R.to.place) oops('Leave by an edge: left, right, top or bottom.');
      return node({ op: 'exit', who, to: v.to || edge(R.to) || R.from || '', gait: v.op === 'exit' && !v.gait ? 'walk' : gait, plain: v.op === 'exit' && !v.to });
    }
    if (v.op === 'stop') { if (!R.to) oops('Where?', { at: i }); return node({ op: 'go', who, to: R.to, gait: 'walk' }); }
    if (v.op === 'enter' || R.in || (R.from && !R.off) || R.out) {
      let from = R.from || '', to = R.to;
      if (v.from === 'top') from = from === 'left' ? 'top left' : from === 'right' ? 'top right' : from.startsWith('top') ? from : 'top'; else if (v.from === 'bottom') from = 'bottom';
      if (!from && to && /^(|on|in|at|to)$/.test(R.toPrep || '') && edge(to) && !R.out && v.from == null) { from = edge(to); to = null; }
      if (v.from === 'top' && !R.from && to && to.place && to.place.startsWith('top')) { from = to.place; to = null; }
      if (to && to.place && /^(top|bottom)/.test(to.place)) to = to.place.includes(' ') ? { place: to.place.split(' ')[1] } : null;
      return node({ op: 'enter', who, from, to, gait, out: R.out, verb: v.op === 'enter' && v.from == null, maybe: v.op === 'gait' });
    }
    if (R.away) return node({ op: 'go', who, to: { away: R.away }, gait });
    if (R.past) return node({ op: 'go', who, to: { past: R.past }, gait });
    if (R.around) return node({ op: 'go', who, to: { around: true }, gait });
    if (R.to) {
      if (R.to.place === 'top') return node({ op: 'exit', who, to: 'top', gait }); if (R.to.place === 'bottom') return node({ op: 'exit', who, to: 'bottom', gait });
      if (R.to.place && R.to.place.startsWith('top ')) R.to = { place: R.to.place.slice(4) };
      return node({ op: 'go', who, to: R.toPrep || !/^(left|right)$/.test(R.to.place || '') ? R.to : { ...R.to, toward: true }, gait });
    }
    if (R.step) return node({ op: 'go', who, to: { step: R.step }, gait });
    return node({ op: 'go', who, to: { across: true }, gait, vague: !R.across });
  }
  /** After an act: who it is aimed at, or where they go to do it. */
  after(node, i) {
    const w = this.w(i), can = ACTS[node.act] && ACTS[node.act].target; let m;
    if (this.end(i)) return { nodes: [node], i };
    if (/^(at|to|towards?|for|with|about|by|because|from|goodbye|hello)$/.test(w) || (can && (m = this.thing(i)))) {
      if (w === 'because') return { nodes: [node], i: this.t.length };
      let k = m ? i : i + 1; if (!m && this.w(k) === 'to') k++; if (!m && this.w(k) === 'of') k++;
      m = m || this.thing(k); const s = m ? null : this.place(k);
      if (!m && !s) { if (this.end(k)) oops(`${this.name(i)} who?`.replace(/^./, (c) => c.toUpperCase()), { at: k }); return { nodes: [node], i }; }
      if (s) { if (node.act === 'point' || node.act === 'wave') return { nodes: [{ op: 'turn', who: node.who, face: s.name.includes('left') ? 'left' : s.name.includes('right') ? 'right' : 'front' }, node], i: s.i }; return { nodes: [node], i: s.i }; }
      if (w === 'with' && m.ref.who && !can && !m.ref.who.startsWith('@')) return { nodes: [{ ...node, who: [...node.who, m.ref.who] }], i: m.i };
      if (w === 'by') return { nodes: [{ op: 'go', who: node.who, to: { ref: m.ref }, gait: 'walk' }, node], i: m.i };
      if (can && !m.ref.us) node.target = m.ref;
      return { nodes: [node], i: m.i };
    }
    if (/^(on|in|to)$/.test(w) && /^(the|a|their)$/.test(this.w(i + 1)) && (W.FLOOR_WORDS.has(this.w(i + 2)) || /^(air|spot|corner)$/.test(this.w(i + 2)))) return { nodes: [node], i: i + 3 };
    if (/^(in|on|at)$/.test(w) && this.frame(i + 1)) return { nodes: [node], i: this.frame(i + 1) };      // "dances on the moon": they are there anyway
    m = this.spot(i); if (m && m.prep && !(m.to.ref && m.to.ref.us)) return { nodes: node.act === 'stand' ? [{ op: 'enter', who: node.who, poof: true, here: true, from: '', to: m.to, gait: 'walk' }] : [{ op: 'go', who: node.who, to: m.to, gait: 'walk' }, node], i: m.i };
    return { nodes: [node], i };
  }
  poop(kind, who, i, isVerb) {
    let j = i, n = null, big = false, pre = null; const node = { op: 'poop', who, poop: kind || 'poop', dir: '', on: null };
    if (isVerb && this.w(j) === 'out') j++;
    { let k = j; if (W.DET.has(this.w(k)) || has(W.NUMBERS, this.w(k))) k++; if (this.w(k) === 'few') k++; if (this.w(k) === 'of') k++; while (W.BIG.has(this.w(k)) || W.SMALL.has(this.w(k))) { big = big || W.BIG.has(this.w(k)); k++; }
      n = POOPNOUN.at(this.t, k) || POOPNOUN.at(this.t, j);
      if (!n && this.w(k) === 'fart') return this.after({ op: 'act', who, act: big ? 'bigfart' : 'fart', target: null }, k + 1);
      if (n) { node.poop = n.value === 'poop' && big ? 'mountain' : n.value; j = (POOPNOUN.at(this.t, k) ? k : j) + n.n; if (this.w(j) === 'of' && (POOPNOUN.at(this.t, j + 1) || /^(poop|poo)$/.test(this.w(j + 1)))) j += 2; else if (POOPNOUN.at(this.t, j)) { const x = POOPNOUN.at(this.t, j); if (node.poop === 'poop') node.poop = x.value; j += x.n; } } }
    if (!n && !isVerb) oops(this.end(j) ? 'Does what?' : `Nobody here knows how to do "${this.raw.slice(this.t[j].s).trim()}".`, { at: j, bad: 'verb' });
    for (let guard = 0; guard < 3 && !this.end(j); guard++) {
      const w = this.w(j), x = this.w(j + 1); let m;
      if (/^(everywhere|sideways)$/.test(w)) { if (w === 'everywhere') node.poop = node.poop === 'poop' ? 'flood' : node.poop; else node.dir = 'right'; j++; }
      else if (w === 'all' && x === 'over') { m = this.thing(j + 2); if (m && !m.ref.us) { node.on = m.ref; j = m.i; } else if (this.w(j + 2) === 'the' && this.w(j + 3)) { node.poop = 'flood'; j += 4; } else { node.poop = 'flood'; j += 2; if (this.w(j) === 'the' || W.FRAME_WORDS.has(this.w(j))) j++; } }
      else if (/^(on|onto|in|at)$/.test(w) && /^(the|their)$/.test(x) && (W.FLOOR_WORDS.has(this.w(j + 2)) || this.w(j + 2) === 'spot' || this.w(j + 2) === 'pants')) { node.dir = 'down'; j += 3; }
      else if (w === 'down' || w === 'downwards') { node.dir = 'down'; j++; }
      else if (/^(here|there)$/.test(w)) j++;
      else if ((m = this.spot(j))) {
        const to = m.to; j = m.i;
        if (to.ref && to.ref.us) node.dir = 'down';
        else if (to.ref && /^(on|onto|in|into|inside|at|over|to|towards?|for|against|with)$/.test(m.prep)) node.on = to.ref;
        else if (to.place === 'left' || to.place === 'right') node.dir = to.place;
        else pre = { op: 'go', who, to, gait: 'walk' };
      } else if (isVerb && !n && (m = this.thing(j)) && !m.ref.poop) { node.on = m.ref; j = m.i; }        // "squirts Momo"
      else if (/^(on|onto|in|into|at|to)$/.test(w)) oops(w === 'to' ? 'Poops which way? Say left or right.' : 'Poops on what? Say a friend or a thing.', { at: j + 1 });
      else break;
    }
    return { nodes: pre ? [pre, node] : [node], i: j };
  }
  turn(v, who, i) {
    const w = this.w(i), n = this.w(i + 1), out = (face, k) => ({ nodes: [{ op: 'turn', who, face }], i: k }); let m;
    if (v.back) { m = this.thing(i) || (/^(to|on)$/.test(w) ? this.thing(i + 1) : null); return !m || m.ref.us ? out('back', m ? m.i : i) : out({ away: m.ref }, m.i); }
    if (w === 'around' || w === 'round') { let k = i + 1; if (/^(to)$/.test(this.w(k)) && this.w(k + 1) === 'face') k += 2; else if (this.w(k) === 'to') k++; if (k > i + 1 && (m = this.thing(k))) return out(m.ref.us ? 'front' : m.ref, m.i); return out('around', i + 1); }
    if (w === 'away' || (w === 'their' && n === 'back')) { if (n === 'from' && (m = this.thing(i + 2))) return m.ref.us ? out('back', m.i) : out({ away: m.ref }, m.i); return out('back', w === 'away' ? i + 1 : i + 2); }
    if (/^(back|backwards)$/.test(w) && !n) return out('around', i + 1);
    if (/^(front|forwards?|frontwards)$/.test(w)) return out('front', i + 1);
    let k = i; if (this.w(k) === 'back') k++; if (/^(to|towards?|at|on)$/.test(this.w(k))) k++; if (this.l(k) === 'face' || this.l(k) === 'look') { k++; if (/^(at|to|towards?)$/.test(this.w(k))) k++; }
    if ((m = this.place(k))) { if (m.of) return out({ ...m.of }, m.i); if (/left/.test(m.name)) return out('left', m.i); if (/right/.test(m.name)) return out('right', m.i); return out('front', m.i); }
    if (this.w(k) === 'the' && /^(front|back|wall)$/.test(this.w(k + 1))) return out(this.w(k + 1) === 'front' ? 'front' : 'back', k + 2);
    if ((m = this.thing(k))) return out(m.ref.us ? 'front' : m.ref, m.i);
    if (this.end(k)) oops('Turns which way? Left, right, around, away, to face us, or toward a friend.', { at: k });
    return oops(`"${this.name(k)}" is not a way to turn.`, { at: k });
  }
  look(who, i, verb) {
    const w = this.w(i), out = (at, k) => ({ nodes: [{ op: 'look', who, at }], i: k }); let m, k = i;
    if (w === 'around') return { nodes: [{ op: 'look', who, at: 'left' }, { op: 'look', who, at: 'right' }], i: i + 1 };
    if (w === 'away') { if (this.w(i + 1) === 'from' && (m = this.thing(i + 2))) k = m.i; else k = i + 1; return out('away', k); }
    if (/^(up|down)$/.test(w)) { k++; const p = this.w(k); if (/^(at|to|into)$/.test(p)) { m = this.thing(k + 1); if (m) return out(m.ref.us ? 'us' : m.ref, m.i); if (this.place(k + 1, true)) k = this.place(k + 1, true).i; } return out(w, k); }
    if (/^(at|to|towards?|into|over|in)$/.test(w)) { k++; if (/^(at|to)$/.test(this.w(k))) k++; }
    if (this.w(k) === 'the' && /^(sky|ceiling)$/.test(this.w(k + 1))) return out('up', k + 2); if (this.w(k) === 'the' && W.FLOOR_WORDS.has(this.w(k + 1))) return out('down', k + 2);
    if ((m = this.place(k))) return out(m.of ? m.of : /left/.test(m.name) ? 'left' : /right/.test(m.name) ? 'right' : m.name === 'top' ? 'up' : m.name === 'bottom' ? 'down' : 'us', m.i);
    if ((m = this.thing(k))) return out(m.ref.us ? 'us' : m.ref, m.i);
    if (this.end(k)) { if (k === i && verb !== 'see' && verb !== 'watch') return out('us', k); oops('Looks at what? A friend, a thing, us, up, down, left or right.', { at: k }); }
    return oops(`There is nothing called "${this.name(k)}" to look at.`, { at: k });
  }
  sit(who, i) {
    let k = i, m; if (this.w(k) === 'down') k++;
    if (/^(on|in|at|onto)$/.test(this.w(k)) || this.t[k] && this.t[k].prop) { const p = this.t[k].prop ? k : k + 1; if (this.w(p) === 'the' && W.FLOOR_WORDS.has(this.w(p + 1))) return { nodes: [{ op: 'sit', who, on: null }], i: p + 2 }; m = this.thing(p); if (m && m.ref.prop) { if (!PROPS[m.ref.prop] || PROPS[m.ref.prop].sit) return { nodes: [{ op: 'sit', who, on: m.ref }], i: m.i }; oops(`Nobody can sit on the ${W.propName(m.ref.prop)}. Try the ${W.SEATS.map(W.propName).join(' or the ')}.`, { fixes: W.SEATS.map((q) => ['sits on the ' + W.propName(q)]) }); }
      if (m && m.ref.who === '@it') return { nodes: [{ op: 'sit', who, on: m.ref }], i: m.i };
      if (this.end(p)) oops('Sits on what?', { at: p }); }
    m = this.spot(k); if (m && m.prep) return { nodes: [{ op: 'go', who, to: m.to, gait: 'walk' }, { op: 'sit', who, on: null }], i: m.i };
    return { nodes: [{ op: 'sit', who, on: null }], i: k };
  }
  speech(how, who, i) {
    const to = this.w(i) === 'to' || this.w(i) === 'at' ? this.thing(i + 1) : null, bare = to || this.thing(i), node = { op: 'say', who, how, text: '', to: null };
    if (to && this.end(to.i)) { node.to = to.ref; i = to.i; } else if (bare && !to && bare.ref.who && this.end(bare.i)) { node.to = bare.ref; i = bare.i; }
    if (how === 'sing' && this.w(i) === 'a' && this.w(i + 1) === 'song') i += 2;
    if (this.end(i)) {
      if (how === 'think') return { nodes: [{ op: 'act', who, act: 'think', target: null }], i };
      if (has(W.WORDLESS, how)) { node.text = W.WORDLESS[how]; return { nodes: [node], i }; }
      oops('Says what? Put a colon and then the words.', { at: i });
    }
    // no colon: everything after the verb is what they say
    node.text = cleanText(this.raw.slice(this.t[i - 1].e)); node.free = true; return { nodes: [node], i: this.t.length };
  }
  /** Handing, throwing, eating, hitting. */
  deal(v, who, i, vi) {
    const verb = this.name(vi), node = { who }, need = (m, msg) => m || oops(msg, { at: i }); let m = this.thing(i), k;
    const isProp = (r) => r && (r.prop || r.who === '@it'), isFriend = (r) => r && r.who, done = (n, j) => ({ nodes: [{ ...node, ...n }], i: j });
    switch (v.op) {
      case 'take': {
        if (this.l(vi) === 'pick' && !m && this.w(i) === 'up') m = this.thing(++i);
        need(m, `${cap(verb)} what?`); if (!isProp(m.ref)) oops(m.ref.who ? 'Friends are too heavy to pick up.' : 'Nobody wants to pick that up.', { fixes: ['picks up the plunger'] });
        k = m.i; if (/^(up|down)$/.test(this.w(k))) k++; if (this.w(k) === 'from' || this.w(k) === 'off') { const f = this.thing(k + 1); if (f) k = f.i; else if (W.FLOOR_WORDS.has(this.w(k + 2))) k += 3; }
        return done({ op: 'take', prop: holdable(m.ref) }, k);
      }
      case 'putdown': need(m, `${cap(verb)} what?`); if (m.ref.poop) return this.poop('', who, i, false); if (!isProp(m.ref)) oops('Only things can be put down.'); k = m.i; { const s = this.spot(k); if (s) k = s.i; else if (/^(down)$/.test(this.w(k))) k++; else if (this.w(k) === 'on' && W.FLOOR_WORDS.has(this.w(k + 2))) k += 3; return done({ op: 'putdown', prop: holdable(m.ref) }, k); }
      case 'eat': if (this.end(i)) return done({ op: 'eat', prop: null }, i); need(m, `There is no "${this.raw.slice(this.t[i].s).trim()}" to eat. Food here: ${W.FOOD.map(W.propName).join(', ')}.`);
        if (m.ref.poop) oops('Even this studio has limits. Nobody eats the poop.', { fixes: ['eats the chili', 'eats the donut', 'sniffs'] });
        if (m.ref.who && m.ref.who !== '@it') oops('Friends do not eat friends.', { fixes: ['hugs $', 'eats the cake'] });
        if (m.ref.prop && PROPS[m.ref.prop] && !PROPS[m.ref.prop].eat) oops(`Nobody can eat the ${W.propName(m.ref.prop)}. Food here: ${W.FOOD.map(W.propName).join(', ')}.`, { fixes: W.FOOD.map((f) => 'eats the ' + W.propName(f)) });
        return done({ op: 'eat', prop: m.ref }, m.i);
      case 'give': {
        need(m, `${cap(verb)} what to who?`); let prop, to;
        if (isProp(m.ref) && !(isFriend(m.ref) && this.thing(m.i))) { prop = m.ref; k = m.i; if (/^(over|back)$/.test(this.w(k))) k++; if (this.w(k) !== 'to') oops(`To who? Say: ${verb} the ${m.ref.prop ? W.propName(m.ref.prop) : 'donut'} to somebody.`, { at: k }); to = this.thing(k + 1); if (!to || !isFriend(to.ref)) oops('To who?', { at: k + 1 }); k = to.i; to = to.ref; }
        else if (isFriend(m.ref)) { to = m.ref; if (this.t[m.i] && !this.t[m.i].prop && this.thing(m.i) == null && /^(a|the)$/.test(this.w(m.i)) && has({ hug: 1, cuddle: 1, kick: 1, shove: 1, push: 1, punch: 1, slap: 1, tickle: 1 }, this.w(m.i + 1))) { const t = VERBS.at(this.t, m.i + 1); return done({ op: 'touch', how: t.value.how, target: to, using: null }, m.i + 2); } const p = this.thing(m.i); if (!p || !isProp(p.ref)) oops(`${cap(verb)} them what?`, { at: m.i }); prop = p.ref; k = p.i; }
        else oops('Only things can be given.');
        return done({ op: 'give', prop: holdable(prop), to }, k);
      }
      case 'throw': {
        need(m, `${cap(verb)} what?`); if (!isProp(m.ref)) oops(m.ref.who ? 'Friends are too heavy to throw.' : 'Nobody can throw that.', { fixes: ['throws the plunger at $'] });
        k = m.i; let at = null; const w = this.w(k);
        if (/^(away|up|down|sideways)$/.test(w)) k++;
        else { const s = this.spot(k); if (s) { k = s.i; at = s.to; if (at.ref && at.ref.us) at = null; } else if (/^(at|to|into|on)$/.test(w)) oops(`${cap(verb)} it at who?`, { at: k + 1 }); }
        return done({ op: 'throw', prop: holdable(m.ref), at }, k);
      }
      case 'touch': {
        if (!m && v.how === 'shove' && this.end(i)) return this.after({ op: 'act', who, act: 'strain', target: null }, i);
        need(m, `${cap(verb)} who?`); if (!isFriend(m.ref) && !m.ref.prop) oops('It has to be a friend.'); if (m.ref.prop) oops(`Only friends can be ${{ bonk: 'bonked', hug: 'hugged', shove: 'shoved', kick: 'kicked', tickle: 'tickled' }[v.how]}.`, { fixes: [`${W.TOUCH_WORDS[v.how][0]} $`] });
        k = m.i; let using = null; if (/^(with|using)$/.test(this.w(k))) { const p = this.thing(k + 1); if (p && isProp(p.ref)) { using = holdable(p.ref); k = p.i; } else if (this.w(k + 1) && this.w(k + 2) && this.w(k + 1) === 'their') k += 3; else oops('With what?', { at: k + 1 }); }
        else if (this.w(k) === 'on' || this.w(k) === 'in') { if (/^(the|their)$/.test(this.w(k + 1)) && BODY.has(this.w(k + 2))) k += 3; } else if (/^(away|over)$/.test(this.w(k))) k++;
        return done({ op: 'touch', how: v.how, target: m.ref, using }, k);
      }
      case 'slip': { k = i; if (/^(on|over|in)$/.test(this.w(k))) { m = this.thing(k + 1); if (m) k = m.i; else if (this.w(k + 1) === 'the' && W.FLOOR_WORDS.has(this.w(k + 2))) k += 3; else oops('Slips on what? The poop, usually.', { at: k + 1 }); } else if ((m = this.thing(k))) k = m.i; return done({ op: 'slip', on: m && m.ref.prop ? m.ref : null }, k); }
    }
    return oops('That is not a thing friends do.', { at: vi });
  }
  /** A thing that appears, goes, or says something (a sign). */
  propLine(ref, i, mustBe = '') {
    const node = { op: 'prop', ref, do: mustBe || '', at: null, text: null }; let j = i, m;
    for (let guard = 0; guard < 6 && !this.end(j); guard++) {
      const l = this.l(j), w = this.w(j), n = this.l(j + 1);
      if (/^(that|which|and|saying)$/.test(w) && (/^(say|read)$/.test(n) || w === 'saying')) { j += w === 'saying' ? 1 : 2; node.text = this.t[j] ? cleanText(this.raw.slice(this.t[j - 1].e)) : ''; node.words = true; j = this.t.length; break; }
      if (/^(say|read)$/.test(l)) { if (ref.prop !== 'sign') oops('Things cannot talk. Only a sign has words on it.', { fixes: ['!the sign says: hello'] }); j++; node.words = true; node.text = this.t[j] ? cleanText(this.raw.slice(this.t[j - 1].e)) : ''; j = this.t.length; break; }
      if (l === 'be' && this.w(j + 1) === 'gone') { node.do = 'vanish'; j += 2; continue; }
      if (/^(be|will|start|begin|to|then|suddenly|that)$/.test(l) && !/^(go|flush)$/.test(n) && w !== 'to') { if (l === 'be' && !node.do) node.do = 'here'; j++; continue; }
      if (/^(appear|show|pop|materialises|materializes|arrive|enter|emerge|rise|come)$/.test(l) && node.do !== 'vanish') { node.do = 'appear'; j++; if (/^(up|out|in)$/.test(this.w(j))) j++; continue; }
      if (/^(drop|fall|land|crash|fly)$/.test(l) && !/^(away|off)$/.test(this.w(j + 1))) { node.do = 'drop'; j++; if (/^(in|down)$/.test(this.w(j)) && !this.spot(j)) j++; continue; }
      if (/^(disappear|vanish|leave|explode|flush|go|fly|exit|melt)$/.test(l)) { node.do = 'vanish'; j++; if (/^(away|off|poof)$/.test(this.w(j))) j++; continue; }
      if (/^(here|there|standing|sitting|waiting)$/.test(w)) { if (!node.do) node.do = 'here'; j++; continue; }
      if (w === 'from' && (m = this.place(j + 1, true))) { if (m.name.startsWith('top')) { node.do = 'drop'; } if (/left|right/.test(m.name)) node.at = { place: m.name.replace('top ', '') }; j = m.i; continue; }
      if ((m = this.spot(j))) { node.at = m.to; if (m.to.place && /^(top|bottom)/.test(m.to.place)) node.at = m.to.place.includes(' ') ? { place: m.to.place.split(' ')[1] } : null; j = m.i; continue; }
      if (/^(in|on|into)$/.test(w) && this.frame(j + 1)) { j = this.frame(j + 1); continue; }
      break;
    }
    if (!node.do && !node.words) node.do = 'here';
    if (node.words && !node.text) oops('What does the sign say? Put a colon and then the words.', { at: j });
    return { nodes: [node], i: j };
  }
  camera(i) {
    const hit = CAMERA.at(this.t, i); let j = i, move = 'push', near = 0, m;
    if (hit) { move = hit.value; j += hit.n; } else if (this.end(i)) oops('What does the camera do? It cuts to, pushes in on, pulls back, pans to, follows, shakes or goes wide.', { at: i });
    else oops(`The camera cannot "${this.name(i)}".`, { at: i, bad: 'camera' });
    return this.cameraOn(move, j, near, m);
  }
  cameraOn(move, j) {
    const node = { op: 'camera', move, on: null, near: 0 }; let m;
    for (let guard = 0; guard < 8 && !this.end(j); guard++) {
      const w = this.w(j);
      if (/^(close|closer|tight|right|extreme|extremely|closely|all|way)$/.test(w) && !this.place(j)) { node.near = 1; j++; continue; }
      if (/^(little|slightly|bit)$/.test(w)) { node.near = -1; j++; continue; }
      if (w === 'a' && /^(little|bit)$/.test(this.w(j + 1))) { j++; continue; }
      if (/^(in|on|to|at|of|onto|up|over|back|out|away|towards?|from|again|here|around)$/.test(w) && !(m = this.thing(j + 1)) && !(m = this.place(j + 1))) { j++; continue; }
      if (/^(in|on|to|at|of|onto|up|over|back|towards?|from)$/.test(w)) { j++; continue; }
      if (this.l(j) === 'wide' || w === 'wide') { node.move = 'wide'; j++; continue; }
      if (/^(everybody|everyone|everything)$/.test(w)) { node.move = 'wide'; j++; continue; }
      if ((m = this.place(j))) { node.on = m.of ? { ref: m.of } : { place: m.name }; j = m.i; continue; }
      if (this.frame(j)) { node.move = node.move === 'cut' || node.move === 'pan' ? 'wide' : node.move; j = this.frame(j); continue; }
      if ((m = this.thing(j))) { node.on = { ref: m.ref }; j = m.i; continue; }
      break;
    }
    if (/^(cut|pan|follow)$/.test(node.move) && !node.on) { if (!this.end(j)) oops(`The camera cannot find "${this.name(j)}".`, { at: j }); oops({ cut: 'Cuts to who, or what?', pan: 'Pans to where?', follow: 'Follows who?' }[node.move], { at: j }); }
    return { nodes: [node], i: j };
  }

  /** A whole sentence: clauses joined with and / then / while / commas. */
  sentence() {
    const nodes = []; let i = 0, who = null, first = true;
    while (!this.end(i)) {
      let join = '', r = null;
      if (!first) { let moved = false; if (this.t[i].comma) { join = 'then'; moved = true; } while (/^(and|then|but|while|as|before|after|so|when|until)$/.test(this.w(i))) { const w = this.w(i); join = w === 'and' && join !== 'then' ? 'and' : /^(while|as|when)$/.test(w) ? 'while' : 'then'; i++; moved = true; } if (this.w(i) === 'that' && moved) i++; if (!moved) oops(`"${this.raw.slice(this.t[i].s, this.t[this.t.length - 1].e)}" does not fit there.`, { at: i, leftover: true }); if (this.end(i)) break; }
      const start = i, w = this.w(i), s = this.subject(i), cam = this.cameraStart(i);
      if (cam) { r = cam.bare ? this.cameraOn(cam.move, cam.i) : this.camera(cam.i); if (join === 'while' || join === 'and') r.nodes[0].with = true; }
      else if (s && !(s.who[0] === '@they' && w === 'it' && this.t.length === i + 1)) {
        const same = who && s.who.join() === who.join(), together = join === 'while' || (join === 'and' && !same); who = s.who;
        r = this.predicate(s.i, who); if (together) r.nodes[0].with = true;
      } else {
        let k = i, make = ''; const th = this.w(i) === 'there' ? 2 : 0;
        if (th && this.l(i + 1) === 'be') k = i + 2; else if (/^(put|add|place|bring|drop|make|show|give)$/.test(w) && this.thing(i + 1) && this.thing(i + 1).ref.prop && !who) { k = i + 1; make = w === 'drop' ? 'drop' : 'appear'; if (this.w(k) === 'in') k++; }
        else if (/^(let|make|have)$/.test(w) && this.subject(i + 1)) { i++; first = true; continue; }
        const friend = th && this.t[k + 1] && this.t[k + 1].who ? this.t[k + 1].who : th && this.t[k] && this.t[k].who, m = friend ? null : this.thing(k);
        if (friend) { const j = this.t[k].who ? k + 1 : k + 2, sp = this.spot(j); who = [friend]; r = { nodes: [{ op: 'enter', who, poof: true, here: true, from: '', to: sp ? sp.to : null, gait: 'walk' }], i: sp ? sp.i : j }; }
        else if (m && m.ref.prop && !(who && !make && !th && join !== 'then' && join !== 'and' && join !== 'while' && !first)) { r = this.propLine(m.ref, m.i, make || (th ? 'here' : '')); if (join === 'while' || join === 'and') r.nodes[0].with = true; }
        else if (VERBS.at(this.t, i) || (AUX.has(this.l(i)) && who)) { r = this.predicate(i, who || ['@they']); if (join === 'while') r.nodes[0].with = true; }      // no name: whoever it was last
        else this.stranger(i);
      }
      nodes.push(...r.nodes); i = Math.max(r.i, start + 1); first = false;
    }
    return nodes;
  }
  cameraStart(i) {
    let k = i; if (/^(the|our)$/.test(this.w(k))) k++; if (this.w(k) === 'camera') { k++; if (this.w(k) === ':') k++; if (/^(will|then)$/.test(this.w(k))) k++; return { i: k }; }
    const b = CAMERA_BARE.at(this.t, i); return b ? { bare: true, move: b.value, i: i + b.n } : null;
  }
  /** The line starts with somebody (or something) nobody has heard of. */
  stranger(i) {
    let n = 1; while (n < 3 && this.w(i + n) && !VERBS.at(this.t, i + n) && this.w(i + n) !== ':') n++;
    if (this.end(i + n) || /^(the|a|an)$/.test(this.w(i))) { let j = /^(the|a|an)$/.test(this.w(i)) ? i + 1 : i; if (this.end(j)) j = i; oops(j > i ? `There is no "${this.name(j)}" in the studio.` : `The studio does not know "${this.name(i)}".`, { at: j, bad: 'start' }); }
    const name = this.raw.slice(this.t[i].s, this.t[i + n - 1].e);
    oops(`Nobody is called ${name} yet.`, { at: i, bad: 'name', stranger: name, strangerEnd: this.t[i + n - 1].e });
  }
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function holdable(ref) { if (ref.prop && PROPS[ref.prop] && !PROPS[ref.prop].hold) oops(`Nobody can carry the ${W.propName(ref.prop)}.`, { fixes: W.HOLDABLE.slice(0, 3).map((p) => 'picks up the ' + W.propName(p)) }); return ref; }

/** The words somebody says or a card shows: outer quotes and spaces go, the rest is left exactly as typed. */
export function cleanText(s) {
  s = s.replace(/^[\s:]+|\s+$/g, ''); const m = /^(["“”«„])([\s\S]*?)(["“”»])\.?$/.exec(s) || /^(['‘])([\s\S]*)(['’])\.?$/.exec(s);
  return m ? m[2].trim() : s;
}

const LEADS = /^(?:(meanwhile|at the same time|at that moment|simultaneously|while|as|and)|(then|next|after that|afterwards|finally|suddenly|now|so|but|later))\b[\s,:]*/i;
const WAITS = /^(?:\(?\s*(?:a |an |the )?(?:(?:long|short|awkward|dramatic|tiny|big|little) )?(?:beat|pause|silence|moment)\s*\)?|\.{2,}|…+|nothing happens|nobody moves|nobody says anything|everybody waits|everyone waits)$/i;
const compileDirective = (list) => new RegExp(`^(?:the\\s+)?(${[...list].sort((a, b) => b.length - a.length).join('|')})\\b\\s*(?:is\\b|to\\b|=)?\\s*(:?)\\s*(.*)$`, 'isu');
const DIR = {}; for (const k in W.DIRECTIVES) DIR[k] = compileDirective(W.DIRECTIVES[k]);
const plainWords = (s) => tokenize(s).map((t) => t.w);
const findIn = (dict, words) => { for (const w of words) for (const id in dict) if (dict[id].includes(w)) return id; return ''; };
const quoted = /^["“”'‘]/;

/** The lines that are not sentences about friends: set, music, title, caption, sound, wait. -> a result or null */
function directive(s, soundIsKnown) {
  let m;
  const res = (kind, nodes) => ({ kind, nodes });
  if (WAITS.test(s)) return res('cue', [{ op: 'wait', dur: /long|awkward|silence|nothing|nobody|every/i.test(s) ? 2 : /pause|moment/i.test(s) ? 1 : 0.5 }]);
  if ((m = /^(?:wait|pause|hold on|hold|freeze)\b[\s:]*(?:for\b)?\s*(.*)$/i.exec(s)) && !/:\s*\S/.test(s)) {
    const t = tokenize(m[1]); if (!t.length) return res('cue', [{ op: 'wait', dur: 1 }]);
    const h = howLong(t, 0) || (t.length === 1 && number(t[0]) > 0 ? { dur: clampDur(number(t[0])), n: 1 } : null); if (h && h.n === t.length) return res('cue', [{ op: 'wait', dur: h.dur }]);
    if (/^(it|for it|a bit)$/.test(m[1].trim().toLowerCase())) return res('cue', [{ op: 'wait', dur: 1 }]);
    oops('Wait how long? A beat, 2 beats, 3 seconds.', { bad: 'wait' });
  }
  if (/^(the end|fin|end)$/i.test(s)) return res('cue', [{ op: 'card', how: 'title', text: cap(s) }]);
  for (const how of ['title', 'caption']) if ((m = DIR[how].exec(s)) && (m[2] || quoted.test(m[3]) || how === 'title')) {
    const text = cleanText(m[3]); if (!text) oops(how === 'title' ? 'What is the title?' : 'What does the caption say?', { bad: how }); return res('cue', [{ op: 'card', how, text }]);
  }
  if ((m = DIR.set.exec(s)) && (m[2] || /^(set|scene|the set|the scene|place|location|setting)\b/i.test(s) && !/^(set|place)\s+(a|an|the)\s/i.test(s.replace(/^set the (scene|stage)/i, 'set')))) {
    const w = plainWords(m[3]), id = findIn(W.SET_WORDS, w); if (id) return res('setup', [{ op: 'set', set: id }]);
    oops(w.length ? `There is no set called "${m[3].trim()}". There is: ${Object.keys(W.SET_WORDS).join(', ')}.` : 'Which set?', { bad: 'set', word: m[3], whole: Object.keys(W.SET_WORDS).map((x) => 'set: ' + x) });
  }
  if ((m = /^(we are |we're |it is |it's )?(in|inside|at|on) (?:the |a )?([\w ]+)$/i.exec(s)) && (m[1] || !/^on$/i.test(m[2]))) { const w = plainWords(m[3]), id = findIn(W.SET_WORDS, w); if (id && w.every((x) => W.SET_WORDS[id].includes(x) || W.SET_ADJECTIVES.has(x))) return res('setup', [{ op: 'set', set: id }]); }
  const mus = /^(?:play\s+)?(?:some\s+|a\s+)?(\w+)\s+(?:music|tune|song)(?:\s+(?:plays|starts|playing))?$/i.exec(s);
  if (mus) { const id = findIn(W.TUNE_WORDS, [mus[1].toLowerCase()]); if (id) return res('setup', [{ op: 'music', music: id }]); }
  if ((m = DIR.music.exec(s))) {
    const w = plainWords(m[3]), id = findIn(W.TUNE_WORDS, w); if (id) return res('setup', [{ op: 'music', music: id }]);
    oops(w.length ? `There is no tune called "${m[3].trim()}". There is: ${Object.keys(W.TUNE_WORDS).join(', ')}.` : 'Which tune?', { bad: 'music', word: m[3], whole: Object.keys(W.TUNE_WORDS).map((x) => 'music: ' + x) });
  }
  if ((m = DIR.sound.exec(s)) && (m[2] || !/^sounds/i.test(s))) {
    let text = m[3], dur = 0; const f = /\s+for\s+(.+)$/i.exec(text); if (f) { const t = tokenize(f[1]), h = howLong(t, 0); if (h && h.n === t.length) { dur = h.dur; text = text.slice(0, f.index); } }
    const w = plainWords(text.replace(/^(a|an|the|some)\s+/i, '')).filter((x) => x !== ':'); if (!w.length) oops('Which sound?', { bad: 'sound' });
    const name = soundIsKnown(w.join(' ')); if (name && name.unknown) oops(`There is no sound called "${w.join(' ')}".`, { bad: 'sound', whole: name.near.map((x) => 'sound: ' + x) });
    return res('cue', [{ op: 'sound', name, dur }]);
  }
  return null;
}

/** "Momo says: ...", "Momo (angrily): ...", "Momo laughs: ha": the words after the first colon (or in quotes) are free. -> nodes or null */
function spoken(s, names) {
  const c = s.search(/[:：]/), q = s.search(/["“«]/); let cut = c >= 0 && (q < 0 || c < q) ? c : q; if (cut < 0) return null;
  const isColon = cut === c, head = s.slice(0, cut), text = cleanText(s.slice(cut + (isColon ? 1 : 0)));
  const mod = modifiers(digest(tokenize(head.replace(/\(.*?\)/g, ' ')), names)), R = new Reader(mod.toks, names, head), sub = R.subject(0) || (VERBS.at(mod.toks, 0) ? { who: ['@they'], i: 0 } : null); if (!sub) return null;
  let i = sub.i; const node = { op: 'say', who: sub.who, how: 'say', text, to: null };
  const empty = () => oops('Says what? Write the words after the colon.', { bad: 'say' });
  if (R.end(i)) { if (!isColon) return null; if (!text) empty(); return { nodes: [node], mod }; }
  while (R.l(i) === 'be' || (AUX.has(R.l(i)) && !VERBS.at(mod.toks, i))) i++;
  const hit = VERBS.at(mod.toks, i);
  if (hit && hit.value.op === 'say') {
    let j = i + hit.n; if (/^(out|back|aloud)$/.test(R.w(j))) j++; if (/^(to|at)$/.test(R.w(j))) j++; const to = R.thing(j); if (to) { node.to = to.ref.us ? null : to.ref; j = to.i; } if (R.w(j) === 'that') j++;
    if (!R.end(j)) return null;
    if (!text) empty(); node.how = hit.value.how; return { nodes: [node], mod };
  }
  if (!text) return null;
  // some other verb and then words: they do it while they say it
  let r; try { r = R.predicate(sub.i, sub.who); } catch (err) { if (err instanceof Oops) return null; throw err; }
  let j = r.i; if (R.w(j) === 'and') { const h = VERBS.at(mod.toks, j + 1); if (h && h.value.op === 'say') { node.how = h.value.how; j += 1 + h.n; node.after = true; } }
  if (!R.end(j)) return null;
  if (!node.after) node.with = true; delete node.after; return { nodes: [...r.nodes, node], mod };
}

/**
 * Read one line. -> { kind: 'blank' | 'comment' | 'setup' | 'cue' | 'error', together, nodes, speed, dur, times, error, ... }. Throws nothing.
 * `sound(name)` says whether a sound exists: its proper name, or { unknown, near }.
 */
export function parseLine(raw, names, sound = (n) => n) {
  if (raw.length > 2000) return { kind: 'error', nodes: [], error: 'That line is far too long.', together: false, speed: 0, dur: 0, times: 0, whole: [] };
  let s = raw.trim(); if (!s) return { kind: 'blank', nodes: [] }; if (/^(#|\/\/)/.test(s)) return { kind: 'comment', nodes: [] };
  s = s.replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '').replace(/^\((.*)\)$/, '$1'); if (!/\.\.+$/.test(s) && !/[:"“].*\S/.test(s)) s = s.replace(/[.!;,\s]+$/, ''); s = s.trim();
  let together = false, lead = ''; const out = { kind: 'cue', together: false, nodes: [], speed: 0, dur: 0, times: 0, error: '' };
  try {
    if (!/[\p{L}\p{N}]|\p{Extended_Pictographic}|\.\.|…/u.test(s)) oops('There are no words on this line.');
    for (let k = 0; k < 3; k++) { const m = LEADS.exec(s); if (!m || names.map.has(m[0].trim().toLowerCase())) break; const rest = s.slice(m[0].length); if (!rest) { oops(m[1] ? 'Meanwhile, what? Say who does what.' : 'Then what?', { bad: 'lead' }); } if (m[1]) together = true; lead += m[0]; s = rest; }
    out.together = together; out.lead = lead; out.body = s;
    let d = directive(s, sound); if (d) { if (d.nodes[0].dur && d.nodes[0].op === 'sound') out.dur = d.nodes[0].dur; return { ...out, ...d }; }
    d = spoken(s, names); if (d) return { ...out, nodes: d.nodes, speed: d.mod.speed, dur: d.mod.dur, times: 0 };
    const ds = digest(tokenize(s), names), colon = s.search(/[:：]/), told = colon < 0 ? null : ds.filter((t) => t.e <= colon).pop();
    // "... while Momo says: walk slowly": what comes after the colon is hers, and says nothing about how
    const own = told && /^(say|tell|ask|reply|answer|announce|explain|add|shout|yell|scream|whisper|mutter|think|wonder|sing|read)$/.test(told.l), mod = modifiers(own ? ds.filter((t) => t.e <= colon) : ds); if (own) mod.toks.push(...ds.filter((t) => t.e > colon)); if (!mod.toks.length) oops('Who does what?', { bad: 'start' });
    const R = new Reader(mod.toks, names, s), nodes = [];
    try { nodes.push(...R.sentence()); } catch (err) { if (err instanceof Oops && err.at != null) { const t = mod.toks[Math.min(err.at, mod.toks.length - 1)]; err.char = err.at >= mod.toks.length ? s.length : t.s; } throw err; }
    return { ...out, nodes, speed: mod.speed, dur: mod.dur, times: mod.times };
  } catch (err) {
    if (err instanceof Oops) return { ...out, kind: 'error', nodes: [], ...err };
    return { ...out, kind: 'error', nodes: [], error: 'The studio could not make sense of this line.', crash: String(err && err.stack || err) };
  }
}

/** Every single word the parser knows (as people type them), for putting spelling right. */
export function vocabulary() {
  const s = new Set(); const add = (list) => { for (const p of list) for (const w of tokenize(p)) if (w.w.length > 1) s.add(w.w); };
  for (const d of [W.GAIT_WORDS, W.ACT_WORDS, W.SAY_WORDS, W.TOUCH_WORDS, W.POOP_NOUNS, W.CAMERA_WORDS, W.SET_WORDS, W.TUNE_WORDS, W.DIRECTIVES]) for (const k in d) add(d[k]);
  for (const l of [W.ENTER_WORDS, W.EXIT_WORDS, W.DROP_WORDS, W.RISE_WORDS, W.TAKE_WORDS, W.PUTDOWN_WORDS, W.EAT_WORDS, W.GIVE_WORDS, W.THROW_WORDS, W.SLIP_WORDS, W.LOOK_WORDS, W.TURN_WORDS, W.POOP_WORDS, W.SQUIRT_WORDS, Object.keys(W.FEELINGS), Object.keys(W.UNITS), Object.keys(W.NUMBERS)]) add(l);
  add(['appears disappears vanishes is here left right middle center far top bottom from to the at on in next around away toward us camera face off out with for again meanwhile while then and slowly quickly twice three times wait pause beat everybody everyone floor']);
  for (const p of PROP_OF) add(p.words); for (const w of ANIMAL_OF.keys()) s.add(w);
  return s;
}
/** The parser's own tables, for the test that completion can reach all of it. */
export const TABLES = { verbs: VERBS, camera: CAMERA, bare: CAMERA_BARE, poops: POOPNOUN };
export { ANIMAL_OF, PROP_OF };
