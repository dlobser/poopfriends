// What can come next. The language as completion sees it is a small tree of phrases; the finished words before the caret are walked through it and
// whatever could follow is offered. (parse.js understands far more ways of saying things than this offers; this offers the good ones.)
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
const PLACE = A(P('the middle', 'place', 90, '', ['the center', 'the centre', 'middle']), P('the left', 'place', 80, '', ['left']), P('the right', 'place', 79, '', ['right']), P('the far left', 'place', 60, '', ['far left']), P('the far right', 'place', 59, '', ['far right']));
const AT_PLACE = A(P('on the right', 'place', 80), P('on the left', 'place', 79), P('in the middle', 'place', 78, '', ['on the middle']), P('on the far left', 'place', 50), P('on the far right', 'place', 49));
const EDGE = A(P('the left', 'edge', 90, '', ['left']), P('the right', 'edge', 89, '', ['right']), P('the top', 'edge', 80, 'they drop in', ['top']), P('the top left', 'edge', 70, 'they drop in', ['top left']), P('the top right', 'edge', 69, 'they drop in', ['top right']), P('the bottom', 'edge', 60, 'up through the floor', ['bottom']));
const SIDE_EDGE = A(P('the left', 'edge', 90, '', ['left']), P('the right', 'edge', 89, '', ['right']));
const TOPS = A(P('the top', 'edge', 90, '', ['top', 'the ceiling', 'the sky']), P('the top left', 'edge', 80, '', ['top left', 'the left']), P('the top right', 'edge', 79, '', ['top right', 'the right']));
const friends = (c, not, base = 70) => c.friends.filter((f) => f.id !== not).map((f) => P(f.name, 'friend', base + f.w, f.hint, f.syn));
const OTHER = D((c) => A(friends(c, c.subject)));
const props = (c, ok, lead = 'the ') => PROP_IDS.filter((p) => ok(p, c)).map((p) => P(lead + W.propName(p), 'prop', 40 + (c.types.has(p) ? 25 : 0) + (c.held === p ? 10 : 0), '', PROPS[p].words.map((w) => lead + w)));
const THINGS = D((c) => A(props(c, (p) => c.types.has(p) || p === 'toilet')));
const FOODS = D((c) => A(props(c, (p) => PROPS[p].eat))), HOLDS = D((c) => A(props(c, (p) => PROPS[p].hold))), SEATS = D((c) => A(props(c, (p) => PROPS[p].sit)));
const POOPLEFT = D((c) => (c.poop ? P('the poop', 'poop', 66) : A()));
const NUM = A(...['2', '3', '4', '5'].map((n, i) => P(n, 'word', 60 - i, '', { 2: ['two', 'a couple of'], 3: ['three', 'a few'], 4: ['four'], 5: ['five', '1', '6', '7', '8', '9', '10'] }[n])));
const LONG = S(P('for', 'word', 22, 'how long'), A(S(NUM, A(P('seconds', 'word', 60), P('beats', 'word', 50, 'half a second each'))), P('a second', 'word', 40), P('a beat', 'word', 39)));
const HOW = A(P('slowly', 'word', 24, 'takes longer'), P('quickly', 'word', 23, 'takes less time')), TIMES = A(P('twice', 'word', 20), P('three times', 'word', 19));

const TO_WHERE = A(PLACE, OTHER, THINGS, POOPLEFT);
const TO = S(P('to', 'word', 70), PLACE);
const SPEAK = Object.entries({ say: [92, 'a speech bubble'], think: [66, 'a thought bubble'], shout: [58, 'big and spiky'], whisper: [54, 'small'], sing: [50, 'with notes'] });
const actW = { laugh: 62, dance: 61, fart: 60, faint: 57, cry: 55, gasp: 53, wave: 52, bigfart: 51, twerk: 49, sit: 48, sniff: 47, strain: 46, tremble: 45, point: 44, jump: 43, worm: 42, shrug: 41, sleep: 40, love: 39, angry: 38, moonwalk: 37 };
const MOVES = { walk: 'walks', run: 'runs', sneak: 'sneaks', hop: 'hops', waddle: 'waddles' }, gw = { walk: 10, run: 8, sneak: 6, hop: 3, waddle: 2 }, goW = { walk: 96, run: 80, sneak: 65, hop: 52, waddle: 47 };

/** Everything somebody can do. `on` / `off`: how likely when they are on the stage or not. */
const DOES = D((c) => {
  const on = c.subject ? c.onStage.has(c.subject) : c.onStage.size > 0, y = (a, b) => (on ? a : b), sitting = c.subject && c.held;
  const verb = (text, a, b, hint, syn) => P(text, 'verb', y(a, b), hint, syn), l = [];
  l.push(S(verb('enters', 12, 100, 'comes in', W.ENTER_WORDS.slice(1)), O(S(P('from', 'word', 80), EDGE)), O(TO), O(HOW)));
  for (const g in MOVES) {
    const v = MOVES[g], syn = W.GAIT_WORDS[g].slice(1), many = (t) => syn.map((s) => s + t);
    l.push(S(verb(v + ' in', 8 + gw[g] / 5, 80 + gw[g], '', many(' in')), P('from', 'word', 80), SIDE_EDGE, O(TO), O(HOW)));
    l.push(S(verb(v + ' to', goW[g], 20 + gw[g], 'a place, a friend, a thing', [...many(' to'), v + ' over to']), TO_WHERE, O(HOW)));
    l.push(S(verb(v + ' off', 30 + gw[g], 6, 'leaves', [...many(' off'), v + ' away']), O(S(P('to', 'word', 70), SIDE_EDGE)), O(HOW)));
  }
  l.push(S(verb('drops in', 7, 84, 'from the top', ['falls in']), O(S(P('from', 'word', 80), TOPS)), O(TO)), verb('rises through the floor', 6, 72, ''), S(verb('is here', 3, 60, c.begun ? 'poof' : 'from the first frame', ['is']), O(AT_PLACE)), S(verb('is', 2, 58, c.begun ? 'poof' : 'there from the first frame'), AT_PLACE), S(verb('appears', 4, 56, 'poof'), O(AT_PLACE)));
  for (const [how, [w, hint]] of SPEAK) { const syn = W.SAY_WORDS[how].slice(1).map((s) => s + ':'); l.push(S(P(W.SAY_WORDS[how][0] + ':', 'verb', y(w + 3, w - 30), hint, syn), FREE(how))); }
  const AIM = O(A(S(P('to', 'word', 60), A(P('the left', 'edge', 70, '', ['left']), P('the right', 'edge', 69, '', ['right']))), S(P('on', 'word', 58), A(OTHER, THINGS))));
  for (const p of POOP_IDS) { const t = p === 'poop' ? 'poops' : p === 'squirt' ? 'does a squirt' : 'poops ' + W.POOP_NOUNS[p][0], syn = p === 'poop' ? ['poos', 'does a poop', 'takes a dump'] : p === 'squirt' ? ['squirts', 'poops a squirt'] : [t.replace('poops', 'does'), t.replace('poops', 'drops')]; l.push(S(P(t, 'poop', y(p === 'poop' ? 94 : 64 - POOP_IDS.indexOf(p), 26), W.POOP_HINTS[p], syn), AIM, O(HOW), p === 'poop' ? O(TIMES) : O(A()))); }
  l.push(S(verb('turns', 85, 5, '', ['faces']), A(P('left', 'word', 80), P('right', 'word', 79), P('around', 'word', 75), P('to face us', 'word', 70, '', ['to us']), P('away', 'word', 65, 'their back to us'), S(P('toward', 'word', 60, '', ['towards', 'to']), A(OTHER, THINGS)))));
  l.push(S(verb('looks', 83, 5, 'just the head and eyes', ['stares', 'glances']), A(S(P('at', 'word', 80), A(P('us', 'word', 85, 'the camera', ['the camera']), OTHER, THINGS, POOPLEFT)), P('up', 'word', 60), P('down', 'word', 59), P('left', 'word', 58), P('right', 'word', 57), P('around', 'word', 50))));
  for (const id of ACT_IDS) {
    const words = W.ACT_WORDS[id], extra = id === 'getup' || id === 'stand' || id === 'wake' ? 14 : 0, head = P(words[0], 'act', y((actW[id] || 30) + (c.lying && extra ? 60 : 0) - (extra && !c.lying ? 10 : 0), (actW[id] || 30) / 3), W.ACT_HINTS[id] || '', words.slice(1));
    const at = ACTS[id].target && id !== 'sit' ? O(S(P({ love: 'with', sniff: '' }[id] ?? 'at', 'word', 60), id === 'laugh' || id === 'love' || id === 'angry' ? OTHER : A(OTHER, THINGS, POOPLEFT))) : null;
    if (id === 'sniff') l.push(S(head, O(A(OTHER, THINGS, POOPLEFT)))); else l.push(S(head, ...(at ? [at] : []), O(A(LONG, HOW, TIMES))));
  }
  l.push(S(verb('sits on', c.types.has('toilet') || c.types.has('box') ? 78 : 50, 12, ''), SEATS));
  l.push(S(verb('picks up', c.anyHold ? 72 : 36, 10, '', ['grabs', 'takes', 'gets', 'holds']), HOLDS), S(verb('throws', sitting ? 88 : 35, 10, '', W.THROW_WORDS.slice(1)), HOLDS, O(S(P('at', 'word', 70), A(OTHER, THINGS)))), S(verb('eats', c.anyFood ? 76 : 34, 10, '', W.EAT_WORDS.slice(1)), FOODS), S(verb('gives', sitting ? 84 : 32, 9, '', ['hands', 'passes']), HOLDS, P('to', 'word', 70), OTHER));
  if (c.held) l.push(S(verb('puts down', 40, 4, '', ['drops']), HOLDS));
  Object.keys(W.TOUCH_WORDS).forEach((h, i) => l.push(S(verb(W.TOUCH_WORDS[h][0], (c.onStage.size > 1 ? 56 : 31) - i, 8 - i, '', W.TOUCH_WORDS[h].slice(1)), OTHER, O(HOW))));
  l.push(S(verb('slips on', c.poop ? 74 : 20, c.poop ? 30 : 5, 'feet up, flat on their back'), P('the poop', 'poop', 80)));
  l.push(S(verb('leaves', 34, 2, '', ['goes away']), O(HOW)), S(verb('exits', 33, 2, ''), O(A(P('left', 'edge', 80), P('right', 'edge', 79)))), verb('vanishes', 16, 1, 'poof', ['disappears']));
  return A(l);
});

const APPEAR = D(() => A(S(P('appears', 'verb', 80, ''), O(AT_PLACE)), S(P('drops in', 'verb', 70, 'from above', ['falls in']), O(AT_PLACE)), S(P('is', 'verb', 75, 'there from the first frame'), A(AT_PLACE, P('here', 'place', 40)))));
const LEAD = A(P('meanwhile', 'word', 21, 'together with the line before', ['while', 'at the same time', 'and']), P('then', 'word', -9));
const LINE = D((c) => {
  const l = [], none = !c.onStage.size;
  for (const f of c.friends) l.push(S(P(f.name, 'friend', 100 + f.w, f.hint, f.syn), D((q) => { q.subject = f.id; q.held = f.held; q.lying = f.lying; return DOES; })));
  if (c.onStage.size > 1) l.push(S(P('everybody', 'friend', 62, 'all of them', ['everyone']), D((q) => { q.subject = null; return DOES; })));
  l.push(S(P('camera', 'camera', none ? 40 : 60, 'moves the picture', ['the camera']), A(S(P('pushes in on', 'camera', 80, 'slowly closer', ['zooms in on']), A(OTHER, THINGS, POOPLEFT)), S(P('cuts to', 'camera', 78, 'suddenly close'), A(OTHER, THINGS, PLACE)), S(P('follows', 'camera', 70, ''), OTHER), S(P('pans to', 'camera', 60, 'slides across'), A(PLACE, OTHER, THINGS)), P('goes wide', 'camera', 72, 'the whole stage'), P('pulls back', 'camera', 65, 'a little further', ['zooms out']), P('shakes', 'camera', 68, 'boom'))));
  l.push(S(P('wait', 'word', none ? 30 : 58, 'nothing happens for a moment'), O(A(P('a beat', 'word', 90, 'half a second'), S(NUM, A(P('beats', 'word', 60, 'half a second each'), P('seconds', 'word', 59))))))); l.push(P('pause', 'word', -5, 'one second'));
  l.push(S(P('caption:', 'word', 50, 'words along the bottom'), FREE('caption')), S(P('title:', 'word', c.cued ? 25 : 70, 'a title card'), FREE('title')));
  if (!c.cued) l.push(S(P('set:', 'word', c.set ? -5 : 75, 'where it happens', ['scene:']), A(...Object.keys(W.SET_WORDS).map((s, i) => P(s, 'word', 60 - i))))); else l.push(S(P('set:', 'word', c.set ? -5 : 24, 'where it happens'), A(...Object.keys(W.SET_WORDS).map((s, i) => P(s, 'word', 60 - i)))));
  l.push(S(P('music:', 'word', c.music ? -5 : c.cued ? 23 : 74, 'a tune for the whole film'), A(...Object.keys(W.TUNE_WORDS).map((s, i) => P(s, 'word', 60 - i)))));
  l.push(S(P('sound:', 'word', 48, 'one noise'), A(...c.sounds.map((s, i) => P(s, 'word', 60 - i * 0.1)), ...(c.sounds.length ? [] : [P('thunder', 'word', 50)]))));
  l.push(S(P('the sign says:', 'prop', c.types.has('sign') ? 57 : 22, 'words on a wooden sign', ['sign says:', 'a sign says:']), FREE('sign')));
  for (const p of PROP_IDS) { const n = W.propName(p), a = /^[aeiou]/.test(n) ? 'an ' : 'a '; l.push(S(P(a + n, 'prop', 40 - PROP_IDS.indexOf(p) * 0.5, '', PROPS[p].words.map((w) => a + w)), APPEAR)); if (c.types.has(p)) l.push(S(P('the ' + n, 'prop', 44 - PROP_IDS.indexOf(p) * 0.5, '', PROPS[p].words.map((w) => 'the ' + w)), P('disappears', 'verb', 80, 'poof', ['vanishes', 'goes away']))); }
  l.push(D((q) => { if (!q.onStage.size || !q.partial && !q.n) return A(); q.subject = q.last; q.quiet = 60; return DOES; }));      // no name: whoever it was last ("turns left")
  return A(l);
});
const ROOT = S(O(LEAD), LINE), NEWNAME = S(WORD, S(P('is the', 'word', 60, 'give them a name', ['is a', 'is']), D((c) => A(ANIMAL_IDS.filter((id) => !c.given.has(id)).map((id, i) => P(ANIMALS[id].words[0], 'friend', 60 - i, c.show[id] + ' until now', ANIMALS[id].words.slice(1)))))));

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
      case 'd': { if (probing) return; const keep = ctx.subject, h = ctx.held, l = ctx.lying, q = ctx.quiet; go(node.fn(ctx), i, k); ctx.subject = keep; ctx.held = h; ctx.lying = l; ctx.quiet = q; return; }
      case 'w': if (i < n) k(i + 1); return;
      case 'f': if (probing) return; if (i <= n) { free = free || { how: node.how, started: i < n }; } return;
      case 'p': {
        if (probing) return; let shown = false;
        for (let a = 0; a < node.keys.length; a++) {
          const ks = node.keys[a]; let j = 0; while (j < ks.length && i + j < n && keys[i + j] === ks[j]) j++;
          if (j === ks.length) { k(i + j); continue; }
          if (i + j !== n || shown) continue; const rest = node.ways[a].slice(j); if (!fits(rest)) continue; if (a && !partial && !j) continue;
          shown = true; const text = rest.join(' '), old = found.get(text), w = node.w - (a ? 6 : 0) - (ctx.quiet || 0) + (partial && key(rest[0]).startsWith(partial) ? 15 : 0); if (old && old.w >= w) continue;
          found.set(text, { text, w, kind: node.kind, hint: node.hint, more: !canEnd(k) });
        }
      }
    }
  }
  go(root, 0, (i) => { if (i === n) { if (probing) reached = true; else if (n) whole = true; } });
  return { found, whole, free };
}

/**
 * `before`: what the script module knows about the moment this line starts (time.js snaps). `line`: the line's text; `at`: the caret within it.
 * -> { from, to (within the line), options, expects, whole }
 */
export function completeLine(line, at, before, info) {
  const head = line.slice(0, at), after = line.slice(at), start = head.search(/\S*$/), indent = head.search(/\S|$/), words = head.slice(indent, start).split(/\s+/).filter(Boolean);
  const typed = head.slice(start), more = /^\S*/.exec(after)[0], res = { from: start, to: typed ? at + more.length : at, options: [], expects: '', whole: false };
  if (/^\s*(#|\/\/)/.test(line) || line.length > 2000) return res;
  const { names, sounds } = info, seen = new Set(before.on), given = names.given, lastId = before.last[0];
  const heldBy = {}; for (const p of before.props) if (p.by) heldBy[p.by] = p.type;
  const list = ANIMAL_IDS.map((id, i) => { const on = seen.has(id), k = before.on.indexOf(id), called = [...names.map].filter(([, v]) => v === id).map(([n]) => n); return { id, name: names.show[id], held: heldBy[id], lying: false, w: (on ? 40 - k * 4 : given.has(id) ? 24 : before.cast.includes(id) ? 16 : 6) - i * 0.3, hint: names.show[id] === ANIMALS[id].name || !given.has(id) ? 'the ' + ANIMALS[id].words[0] + (on ? ', on stage' : '') : 'the ' + ANIMALS[id].words[0] + (on ? ', on stage' : ''), syn: [...new Set([...called, names.show[id].replace(/-/g, ' '), ...ANIMALS[id].words.map((w) => 'the ' + w)])] }; });
  const make = (partial, n) => ({ friends: list, onStage: seen, types: new Set(before.props.map((p) => p.type)), anyHold: before.props.some((p) => PROPS[p.type].hold), anyFood: before.props.some((p) => PROPS[p.type].eat), poop: before.poop, cued: before.cued, begun: before.begun, set: before.set, music: before.music, given, show: names.show, sounds, last: lastId, subject: null, held: null, lying: false, quiet: 0, partial, n });
  const keysOf = (ws) => { const k = ws.map(key); return k.filter((w, i) => w && !((W.SLOW.has(w) || W.QUICK.has(w)) && i < k.length - 1 && i > 0)); };
  const partial = key(typed), done = keysOf(words), run = (ks, part) => { let r = walk(ROOT, ks, make(part, ks.length), part); if (!r.found.size && !r.whole && !r.free && ks.length && !names.map.has(ks[0]) && /^\p{L}/u.test(ks[0])) r = walk(NEWNAME, ks, make(part, ks.length), part); return r; };

  const one = run(done, partial), opts = [...one.found.values()].filter((o) => !(typed && key(o.text) === partial && (o.more ? !/:$/.test(o.text) || typed.endsWith(':') : true)));
  let whole = false, free = one.free;
  if (!typed) whole = one.whole;
  else {      // the word being typed may be finished already: what would follow it?
    const two = run([...done, partial], ''); whole = two.whole; free = free || (typed.endsWith(':') ? two.free : null);
    if (two.found.size && (typed.endsWith(':') || !/[:]$/.test([...two.found.keys()][0]))) { for (const o of two.found.values()) opts.push({ ...o, text: typed + ' ' + o.text, w: o.w - (one.found.size > 1 ? 40 : 0) - 1 }); }
  }
  if (free && /:$/.test(typed || words[words.length - 1] || '')) { opts.length = 0; whole = false; }      // "thinks:" wants words now, though "thinks" alone is a line
  res.whole = whole; opts.sort((a, b) => b.w - a.w); const once = new Set(); for (let i = 0; i < opts.length; i++) { const k = opts[i].text.toLowerCase(); if (once.has(k)) opts.splice(i--, 1); else once.add(k); }
  const spaced = /^\s/.test(line.slice(res.to)), rest = line.slice(res.to).trim();
  res.options = opts.map((o) => ({ text: o.text + (o.more && !spaced ? ' ' : ''), label: o.text + (o.more ? (/:$/.test(o.text) ? ' ...' : ' ...') : ''), kind: o.kind, hint: o.hint }));
  if (free && !free.started) { const colon = typed.endsWith(':'); if (!typed || colon) res.options.push(...(W.FUNNY[free.how] || NONE).map((t) => ({ text: (colon ? typed + ' ' : '') + t, label: t, kind: 'line', hint: '' }))); }
  if (whole && !rest) { const next = { text: typed + '\n', label: 'next line', kind: 'line', hint: 'this line is done' }; if (typed) res.options.unshift(next); else res.options.push(next); }
  res.expects = free ? 'anything you like' : !words.length && !typed ? (seen.size ? 'a friend, camera, a thing, wait ...' : 'a friend, set:, music:, title:, a thing ...') : whole ? 'a new line, or a little more' : 'more';
  return res;
}
