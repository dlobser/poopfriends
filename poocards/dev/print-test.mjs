// Card Shop, PRINT: folds the paper in code. node poocards/dev/print-test.mjs
// The simulator knows nothing of how layout.js thinks. It has a sheet in space with ink on it: every printed face is a rectangle with a
// middle, an "up" and a "right" and the way it looks (its normal). Paper goes into the printer standing up, a landscape page is laid on it
// a quarter turn round (either way: printers differ), the printer turns the sheet over its long or its short edge and prints again. Then
// the sheet is cut, folded away from the reader as the fold lines say, looked at from the front, turned over, and opened.
import { SIZES, PAPERS } from '../js/core/catalog.js';
import { newCard, faceInches } from '../js/core/model.js';
import { plan, methods, pageList, openSize, SHEET_MARGIN } from '../js/print/layout.js';

let checks = 0; const bad = [];
const ok = (c, msg) => { checks++; if (!c) bad.push(msg); return c; };
const EPS = 1e-6, near = (a, b, e = 3e-4  /* inches: a hundredth of a millimetre; layout.js rounds */) => Math.abs(a - b) <= e;

/* ---------- vectors and half turns ---------- */
const V = (x, y, z = 0) => [x, y, z];
const spinZ = (q) => ([x, y, z]) => (q === 1 ? [-y, x, z] : q === -1 ? [y, -x, z] : q === 2 ? [-x, -y, z] : [x, y, z]);
const turnV = ([x, y, z]) => [-x, y, -z];                 // over a side edge, like the page of a book
const turnH = ([x, y, z]) => [x, -y, -z];                 // over the top edge, like the sheet of a wall calendar
const inkOf = (p, W, H) => { const s = p.rot === 180 ? -1 : 1; return { face: p.face, c: V(p.x + p.w / 2 - W / 2, H / 2 - p.y - p.h / 2), up: V(0, s), right: V(s, 0), n: V(0, 0, 1), w: p.w, h: p.h }; };
const move = (ink, f, about = V(0, 0)) => { const g = ([x, y, z]) => { const r = f([x - about[0], y - about[1], z]); return [r[0] + about[0], r[1] + about[1], r[2]]; }; return { ...ink, c: g(ink.c), up: f(ink.up), right: f(ink.right), n: f(ink.n) }; };

/** both sides of one sheet, as ink in space: the first side looks at us, the right way up as that page was drawn */
function printBoth(a, b, turn, quarter) {
  const q = a.landscape ? quarter : 0, lay = (side) => side.places.map((p) => move(inkOf(p, side.w, side.h), spinZ(q)));
  const over = turn === 'long' ? turnV : turnH;           // the paper stands up in the printer: its long edges are the ones at the sides
  let ink = lay(a);
  if (b) { ink = ink.map((i) => move(i, over)); ink = [...ink, ...lay(b)]; ink = ink.map((i) => move(i, over)); }      // turned over, printed on, turned back
  return ink.map((i) => move(i, spinZ(-q)));
}
/** the pieces the fold lines make, each with the ink on it (either side) */
function pieces(ink, folds, W, H) {
  const lines = folds.map((f) => (near(f.x1, f.x2) ? { v: true, at: f.x1 - W / 2 } : { v: false, at: H / 2 - f.y1 })), map = new Map();
  for (const i of ink) { const key = lines.map((l) => (l.v ? i.c[0] > l.at : i.c[1] > l.at)).join(); if (!map.has(key)) map.set(key, { layer: 0, ink: [] }); map.get(key).ink.push(i); }
  return { lines, list: [...map.values()] };
}
/** fold at a line, away from us: the pieces that do not hold `keep` go behind the ones that do */
function foldBack(list, line, keep) {
  const side = (p) => (line.v ? p.ink[0].c[0] > line.at : p.ink[0].c[1] > line.at), home = side(list.find((p) => p.ink.some((i) => i.face === keep)));
  const stay = list.filter((p) => side(p) === home), go = list.filter((p) => side(p) !== home), low = Math.min(...stay.map((p) => p.layer)), deep = Math.min(...go.map((p) => p.layer));      // what was nearest us ends up furthest away
  const f = line.v ? turnV : turnH, about = line.v ? V(line.at, 0) : V(0, line.at);
  return [...stay, ...go.map((p) => ({ layer: low - 1 - (p.layer - deep), ink: p.ink.map((i) => move(i, f, about)) }))];
}
/** what is seen from the front: the ink on the nearest piece at each place, if that piece's near side has ink */
function seen(list) {
  const out = [];
  for (const p of list) { const c = p.ink[0].c, over = list.some((q) => q !== p && q.layer > p.layer && near(q.ink[0].c[0], c[0], 0.01) && near(q.ink[0].c[1], c[1], 0.01)); if (!over) for (const i of p.ink) if (i.n[2] > 0) out.push(i); }
  return out;
}
const upright = (i) => near(i.up[1], 1) && near(i.right[0], 1) && i.n[2] > 0;
const turnOver = (list) => list.map((p) => ({ layer: -p.layer, ink: p.ink.map((i) => move(i, turnV)) }));

/** the whole life of a sheet. want: the faces that must be there. Returns what went wrong. */
function life(ink, side, fold, want) {
  const err = [], { lines, list } = pieces(ink, side.folds, side.w, side.h), say = (c, m) => { if (!c) err.push(m); };
  if (fold === 'none') {
    const a = seen(list); say(a.length === 1 && a[0].face === 'front' && upright(a[0]), 'the front is not upright');
    if (want.includes('back')) { const b = seen(turnOver(list)); say(b.length === 1 && b[0].face === 'back' && upright(b[0]), 'the back is not upright when the card is turned over like a page'); say(near(a[0].c[0], -b[0].c[0]) && near(a[0].c[1], b[0].c[1]), 'front and back do not lie on each other'); }
    return err;
  }
  // before any fold on a sheet with two sides: the same patch of paper
  let now = list; for (const l of lines) now = foldBack(now, l, 'front');
  let s = seen(now); const front = s.find((i) => i.face === 'front');
  say(s.length === 1 && front && upright(front), 'closed: we see ' + s.map((i) => i.face + (upright(i) ? '' : ' (not upright)')));
  if (!front) return err;
  const spine = lines[lines.length - 1];
  say(fold === 'side' ? spine.v && near(front.c[0] - front.w / 2, spine.at) : !spine.v && near(front.c[1] + front.h / 2, spine.at), 'the fold is not on the ' + (fold === 'side' ? 'left' : 'top') + ' of the front');
  s = seen(turnOver(now)); say(s.length === 1 && s[0].face === 'back' && upright(s[0]), 'turned over: we see ' + s.map((i) => i.face + (upright(i) ? '' : ' (not upright)')));
  // open it: the cover (the nearer half of the layers) swings over the spine
  const layers = [...new Set(now.map((p) => p.layer))].sort((a, b) => b - a), cover = new Set(layers.slice(0, layers.length / 2)), f = spine.v ? turnV : turnH, about = spine.v ? V(spine.at, 0) : V(0, spine.at);
  const open = now.map((p) => (cover.has(p.layer) ? { layer: 100 - p.layer, ink: p.ink.map((i) => move(i, f, about)) } : p));
  s = seen(open);
  if (!want.includes('inL')) { say(s.length === 0, 'the inside should be blank'); return err; }
  const L = s.find((i) => i.face === 'inL'), R = s.find((i) => i.face === 'inR');
  say(s.length === 2 && L && R && upright(L) && upright(R), 'open: we see ' + s.map((i) => i.face + (upright(i) ? '' : ' (not upright)')));
  if (L && R) {
    say(fold === 'side' ? near(L.c[0] + L.w / 2, spine.at) && near(R.c[0] - R.w / 2, spine.at) && near(L.c[1], R.c[1]) : near(L.c[1] - L.h / 2, spine.at) && near(R.c[1] + R.h / 2, spine.at) && near(L.c[0], R.c[0]), 'open: the two insides do not meet at the fold in the right order');
    const at = (face) => now.flatMap((p) => p.ink).find((i) => i.face === face).c;
    say(near(at('front')[0], at('inL')[0]) && near(at('front')[1], at('inL')[1]), 'the front is not backed by inside-left'); say(near(at('back')[0], at('inR')[0]) && near(at('back')[1], at('inR')[1]), 'the back is not backed by inside-right');
  }
  return err;
}

/* ---------- things true of every page ---------- */
const crosses = (m, r) => Math.max(m.x1, m.x2) > r.x + EPS && Math.min(m.x1, m.x2) < r.x + r.w - EPS && Math.max(m.y1, m.y2) > r.y + EPS && Math.min(m.y1, m.y2) < r.y + r.h - EPS;
function pageChecks(p, opts, card, tag) {
  const f = faceInches(card);
  for (const s of p.sheets) {
    ok(near(Math.min(s.w, s.h), p.paper.w) && near(Math.max(s.w, s.h), p.paper.h) && s.landscape === s.w > s.h, tag + ' the page is not the paper');
    const m = opts.edge === 'margin' ? SHEET_MARGIN : 0;
    for (const a of s.places) {
      ok(a.x >= m - 1e-4 && a.y >= m - 1e-4 && a.x + a.w <= s.w - m + 1e-4 && a.y + a.h <= s.h - m + 1e-4, `${tag} ${a.face} is too near the paper's edge`);
      ok(near(a.w, f.w * p.scale, 1e-4) && near(a.h, f.h * p.scale, 1e-4), `${tag} ${a.face} is out of shape`);
      const inked = { x: a.x - s.bleed.x, y: a.y - s.bleed.y, w: a.w + 2 * s.bleed.x, h: a.h + 2 * s.bleed.y };
      for (const k of s.marks) ok(!crosses(k, inked), `${tag} a ${k.kind} mark lies on ${a.face}`);
      for (const b of s.places) if (b !== a) ok(a.x + a.w <= b.x + 1e-4 || b.x + b.w <= a.x + 1e-4 || a.y + a.h <= b.y + 1e-4 || b.y + b.h <= a.y + 1e-4, `${tag} ${a.face} lies on ${b.face}`);
    }
    for (const k of s.marks) ok([k.x1, k.x2].every((x) => x >= 0 && x <= s.w) && [k.y1, k.y2].every((y) => y >= 0 && y <= s.h), tag + ' a mark is off the paper');
    if (!opts.marks) ok(s.marks.length === 0, tag + ' marks though none were asked for');
    // cutting takes off everything that is not card, and nothing that is
    const x0 = Math.min(...s.places.map((a) => a.x)), x1 = Math.max(...s.places.map((a) => a.x + a.w)), y0 = Math.min(...s.places.map((a) => a.y)), y1 = Math.max(...s.places.map((a) => a.y + a.h));
    for (const c of s.cuts) ok(near(c.x1, c.x2) ? near(c.x1, x0, 1e-4) || near(c.x1, x1, 1e-4) : near(c.y1, y0, 1e-4) || near(c.y1, y1, 1e-4), tag + ' a cut is not on the card\'s edge');
  }
  if (p.scale < 0.9999) ok(p.warnings.some((w) => w.includes(Math.round(p.scale * 100) + '%')), tag + ' is scaled and does not say by how much');
  ok(p.steps.length >= 2 && p.steps.every((t) => t.length > 10 && !/undefined|NaN|\[object/.test(t)) && p.warnings.every((t) => !/undefined|NaN/.test(t)), tag + ' has broken words');
}

/* ---------- every size, paper, method, turn ---------- */
const cards = [];
for (const s of SIZES) { const c = newCard(s.id); c.faces.back.items.push({ t: 'x' }); c.faces.inR.items.push({ t: 'x' }); cards.push([s.id, c]); }
for (const [w, h, fold] of [[3, 3, 'side'], [3, 3, 'top'], [7, 4, 'side'], [4, 8, 'top'], [2, 9, 'side'], [5, 5, 'none'], [8.5, 11, 'none']]) { const c = newCard('custom', { unit: 'in', w, h, fold }); c.faces.back.items.push({ t: 'x' }); c.faces.inR.items.push({ t: 'x' }); cards.push([`custom ${w}x${h} ${fold}`, c]); }
let lives = 0, refused = 0; const four = [], tight = [];
for (const [name, card] of cards) for (const paper of PAPERS) {
  const list = methods(card, paper.id), fold = card.size.fold, all = fold === 'none' ? ['front', 'back'] : ['front', 'inL', 'inR', 'back'];
  if (!list.length) {
    refused++; const p = plan(card, { paper: paper.id, method: 'duplex' }); ok(p.sheets.length === 0 && p.refused && p.warnings[0] === p.refused && /too big/.test(p.refused), `${name} on ${paper.id}: refused without a reason`);
    const o = openSize(card); ok(Math.max(o.w, o.h) > paper.h / (paper.unit === 'mm' ? 25.4 : 1) - 0.5 || Math.min(o.w, o.h) > paper.w / (paper.unit === 'mm' ? 25.4 : 1) - 0.5, `${name} on ${paper.id}: refused though it fits`); continue;
  }
  for (const m of list) for (const way of m.ways ? m.ways.map((w) => w.id) : [null]) for (const edge of ['margin', 'bleed']) for (const flip of ['long', 'short', undefined]) for (const crossed of [false, true]) for (const marks of [true, false]) {
    const opts = { paper: paper.id, method: m.id, single: way, flip, crossed, edge, marks, copies: 1 }, p = plan(card, opts), tag = `${name} on ${paper.id}, ${m.id}${way ? '/' + way : ''}, ${flip || 'auto'}${crossed ? ' crossed' : ''}, ${edge}:`;
    pageChecks(p, opts, card, tag);
    if (way === 'four' && edge === 'margin' && !flip && !crossed && marks) four.push(name + '/' + paper.id);
    if (p.scale < 1 && edge === 'margin' && !flip && !crossed && marks && !way) tight.push(`${name}/${paper.id}/${m.id} ${(p.scale * 100).toFixed(1)}%`);
    for (const quarter of [1, -1]) {
      let err;
      if (m.id !== 'single') {
        // what the printer really does: what its setting says, or the opposite if the test sheet found that out
        const real = crossed ? (p.flip === 'long' ? 'short' : 'long') : p.flip; if (flip) ok(p.flip === flip, tag + ' the turn asked for is not the turn used');
        ok(p.sheets.length === 2, tag + ' should have two sides'); err = life(printBoth(p.sheets[0], p.sheets[1], real, quarter), p.sheets[0], fold, all);
      } else if (way === 'four') { ok(p.sheets.length === 1 && p.sheets[0].places.length === 4, tag + ' should be four faces on one side'); err = life(printBoth(p.sheets[0], null, null, quarter), p.sheets[0], fold, all); }
      else if (way === 'glue') { // the second sheet is turned over and stuck on, the pages meeting as the steps say: over a side edge, or over the top edge for a card that opens upward
        const a = printBoth(p.sheets[0], null, null, quarter), b = printBoth(p.sheets[1], null, null, quarter).map((i) => move(i, fold === 'top' ? turnH : turnV)); err = life([...a, ...b], p.sheets[0], fold, all);
      } else { ok(p.sheets.length === 1, tag + ' should be one side'); err = life(printBoth(p.sheets[0], null, null, quarter), p.sheets[0], fold, fold === 'none' ? ['front'] : ['front', 'back']); }
      lives++; ok(!err.length, tag + ' ' + err.join('; '));
    }
  }
}

/* ---------- the simulator can tell wrong from right ---------- */
{ const card = newCard('half-letter'); card.faces.inR.items.push({ t: 'x' }); const p = plan(card, { paper: 'letter', method: 'duplex', flip: 'short', edge: 'margin' }), q = plan(card, { paper: 'letter', method: 'duplex', flip: 'long', edge: 'margin' });
  ok(life(printBoth(...p.sheets, 'long', 1), p.sheets[0], 'side', ['front', 'inL', 'inR', 'back']).length > 0, 'the simulator passes a card whose inside is upside down');
  ok(life(printBoth(...q.sheets, 'short', 1), q.sheets[0], 'side', ['front', 'inL', 'inR', 'back']).length > 0, 'the simulator passes a card whose inside is upside down (2)');
  const w = JSON.parse(JSON.stringify(p.sheets)); w[1].places[0].face = 'inR'; w[1].places[1].face = 'inL'; ok(life(printBoth(...w, 'short', 1), w[0], 'side', ['front', 'inL', 'inR', 'back']).length > 0, 'the simulator passes swapped insides');
  // the book generator's rule: Letter on its side, the back upright for the short edge and turned for the long one
  ok(p.sheets[1].places.every((a) => a.rot === 0) && q.sheets[1].places.every((a) => a.rot === 180), 'half Letter does not match the booklet it copies');
}
/* ---------- known answers, by hand ---------- */
{ const at = (s, f) => s.places.find((p) => p.face === f), c = newCard('quarter-letter'); c.faces.inR.items.push({ t: 'x' });
  const s = plan(c, { paper: 'letter', method: 'single', edge: 'bleed' }).sheets[0]; ok(!s.landscape && s.places.length === 4, 'a quarter Letter card folds from an upright sheet');
  ok(at(s, 'front').x === 4.25 && at(s, 'front').y === 5.5 && !at(s, 'front').rot && at(s, 'back').x === 0 && at(s, 'back').y === 5.5 && at(s, 'inL').x === 4.25 && at(s, 'inL').y === 0 && at(s, 'inL').rot === 180 && at(s, 'inR').x === 0 && at(s, 'inR').rot === 180, 'the four quarters are not where a folded-twice card has them');
  const t = plan(newCard('half-letter-top'), { paper: 'letter', method: 'duplex', edge: 'bleed', flip: 'short' }).sheets; ok(!t[0].landscape && at(t[0], 'back').y === 0 && at(t[0], 'back').rot === 180 && at(t[0], 'front').y === 5.5 && at(t[1], 'inL').y === 0 && !at(t[1], 'inL').rot, 'a card that opens upward is laid out wrongly');
  ok(plan(newCard('dl'), { paper: 'a4', method: 'duplex' }).flip === 'long', 'DL stands upright on A4 with an upright fold: that is the long edge'); }
/* ---------- too big; copies; an empty back ---------- */
{ const p = plan(newCard('custom', { unit: 'in', w: 12, h: 12, fold: 'side' }), { paper: 'letter', method: 'duplex' }); ok(/too big for Letter/.test(p.refused || ''), 'no plain reason'); ok(methods(newCard('a7'), 'letter').length === 3, '5 x 7 on Letter');
  const c = newCard('half-letter'), d = plan(c, { paper: 'letter', method: 'duplex', copies: 3 }), m = plan(c, { paper: 'letter', method: 'manual', copies: 3 });
  ok(pageList(d).map((s) => s.name[0]).join('') === 'OIOIOI', 'copies, by itself'); ok(pageList(m).map((s) => s.name[0]).join('') === 'OOOIII' && pageList(m, 'first').length === 3 && pageList(m, 'second').every((s) => s.name === 'Inside'), 'copies, by hand');
  const f = newCard('post-5x7'); ok(methods(f, 'letter').length === 1 && plan(f, { paper: 'letter', method: 'duplex' }).sheets.length === 1, 'a flat card with a bare back needs one side'); f.faces.back.bg.id = 'dots'; ok(methods(f, 'letter').length === 3, 'a flat card with a back'); }

console.log(`${checks} checks, ${lives} cards printed, folded and opened, ${refused} pairs refused as too big`);
console.log('folded twice from one side: ' + four.join(', ')); console.log('made smaller to keep the margin: ' + tight.filter((t) => /duplex/.test(t)).join(', '));
if (bad.length) { console.log(`\n${bad.length} WRONG`); for (const b of bad.slice(0, 25)) console.log(' - ' + b); process.exit(1); }
console.log('all right');
