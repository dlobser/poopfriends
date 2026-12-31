// Card Shop, PRINT: where every face goes on the paper. Pure: no DOM, no drawing. Proved by dev/print-test.mjs, which folds the paper.
//
// A page is drawn as it is read: x to the right, y down, inches, W x H (wide when the side is landscape). What matters about the paper:
//  - A card laid open, outside towards us: a side fold has [back | front]; a top fold has the back ABOVE the front and upside down (its top
//    edge is the fold). The inside, turned to us over the fold, is [inL | inR], or inL above inR, both upright.
//  - So if the sheet is turned over an edge that runs ALONG the fold, the second page is drawn upright; over the other edge, half a turn round.
//  - "Long edge" on a page that stands upright is a side edge; on a landscape page it is the top edge. Hence `axis` below.
import { PAPERS, inches } from '../core/catalog.js';
import { faceInches } from '../core/model.js';

export const SHEET_MARGIN = 0.25;          // what a home printer cannot be trusted to reach
const SMALLEST = 0.88;                     // a card a little too big for the paper (half Letter on A4) may be printed this much smaller; beyond that it is refused
const SAME = 0.02, OVERPRINT = 0.0625;     // inches: "as big as the paper"; how far the picture runs past the cut, so a cut that is a hair off shows no white
const MARK = { gap: 0.05, len: 0.25, edge: 0.03, least: 0.05 };
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const other = (flip) => (flip === 'long' ? 'short' : 'long');

/** the card laid open, in inches */
export function openSize(card) { const f = faceInches(card), k = card.size.fold; return { w: k === 'side' ? f.w * 2 : f.w, h: k === 'top' ? f.h * 2 : f.h }; }
const twice = (card) => { const f = faceInches(card); return { w: f.w * 2, h: f.h * 2 }; };
/** the paper in inches, standing upright as it goes into the printer */
export function paperOf(id, card) {
  const p = PAPERS.find((q) => q.id === id) || PAPERS[0], s = p.id === 'exact' ? openSize(card) : { w: inches(p.w, p.unit), h: inches(p.h, p.unit) };
  return { id: p.id, name: p.name, w: Math.min(s.w, s.h), h: Math.max(s.w, s.h) };
}
export const hasInk = (face) => !!face && ((face.items || []).length > 0 || !!(face.bg && face.bg.id && face.bg.id !== 'none'));
const bareInside = (card) => !hasInk(card.faces.inL) && !hasInk(card.faces.inR);

/** a block of card on this paper: which way round the page lies and how much smaller it must be to stay clear of the edges; null = too big */
function fit(size, paper) {
  let best = null;
  for (const landscape of [size.w > size.h, size.w <= size.h]) {
    const W = landscape ? paper.h : paper.w, H = landscape ? paper.w : paper.h, s = Math.min(1, (W - 2 * SHEET_MARGIN) / size.w, (H - 2 * SHEET_MARGIN) / size.h), full = Math.min(1, W / size.w, H / size.h), room = Math.min(W - size.w, H - size.h);
    if (s >= SMALLEST && (!best || s > best.s + 1e-6 || (s > best.s - 1e-6 && room > best.room + 1e-6))) best = { landscape: landscape && W > H, W, H, s, full, room };
  }
  return best;
}

/* ---------- words ---------- */
const trim = (v, d) => String(+v.toFixed(d));
export const measure = (w, h, unit) => (unit === 'mm' ? `${Math.round(w * 25.4)} x ${Math.round(h * 25.4)} mm` : `${trim(w, 2)} x ${trim(h, 2)} in`);
const sheetName = (paper, unit) => (paper.id === 'exact' ? `your card stock (${measure(paper.w, paper.h, unit)})` : paper.name);
/** why this card cannot be printed on this paper, or null */
export function refusal(card, paperId) {
  const paper = paperOf(paperId, card); if (fit(openSize(card), paper)) return null;
  const o = openSize(card), u = card.size.unit, does = PAPERS.filter((p) => p.id !== 'exact' && fit(o, paperOf(p.id, card))).map((p) => p.name);
  return `This card is too big for ${sheetName(paper, u)}. ${card.size.fold === 'none' ? 'It' : 'Laid open it'} is ${measure(o.w, o.h, u)} and the paper is ${measure(paper.w, paper.h, u)}. ` + (does.length ? `It fits on ${does.join(' or ')}, or pick a smaller card.` : 'Pick a smaller card, or card stock cut to its size.');
}

/** which ways of printing this card on this paper are possible: [{ id, name, why, ways? }]. `ways` (on 'single'): [{ id: 'four' | 'outside' | 'glue', name, why }] */
export function methods(card, paperId) {
  const paper = paperOf(paperId, card); if (!fit(openSize(card), paper)) return [];
  const flat = card.size.fold === 'none', out = [], back = !flat || hasInk(card.faces.back);
  if (back) {
    out.push({ id: 'duplex', name: 'Both sides, by itself', why: 'The printer turns the paper over for you.' });
    out.push({ id: 'manual', name: 'Both sides, with your help', why: 'It prints one side. You put the paper back in and it prints the other.' });
  }
  const ways = [];
  if (!flat && fit(twice(card), paper)) ways.push({ id: 'four', name: 'Fold it twice', why: 'All four pages on one side of one sheet. No glue.' });
  if (flat) { ways.push({ id: 'outside', name: 'Front only', why: back ? 'The back stays blank.' : 'There is nothing on the back of this card.' }); if (back) ways.push({ id: 'glue', name: 'Two sheets, glued', why: 'Front on one sheet, back on another, stuck back to back.' }); }
  else { ways.push({ id: 'outside', name: 'Outside only', why: 'The inside stays blank, to write in by hand.' }); ways.push({ id: 'glue', name: 'Two sheets, glued', why: 'Outside on one sheet, inside on another, stuck back to back.' }); }
  out.push({ id: 'single', name: 'One side only', why: ways[0].id === 'four' ? 'One sheet, one side, folded twice.' : flat ? (back ? 'Just the front, or two sheets glued together.' : 'All this card needs: its back is blank.') : 'A blank inside to write in, or two sheets glued together.', ways });
  return out;
}

/* ---------- the plan ---------- */
/** the turn that leaves the second page upright on the screen: the edge that runs along the fold */
const easyFlip = (fold, landscape) => ((fold === 'top') === landscape ? 'long' : 'short');
const axisOf = (flip, landscape) => ((flip === 'long') === !landscape ? 'V' : 'H');      // V: over a side edge of the page as read; H: over its top edge

export function plan(card, opts = {}) {
  const o = { paper: 'letter', edge: 'margin', marks: true, copies: 1, reverseBacks: false, crossed: false, ...opts }, u = card.size.unit, fold = card.size.fold, flat = fold === 'none';
  const paper = paperOf(o.paper, card), no = refusal(card, o.paper), copies = Math.min(99, Math.max(1, Math.round(+o.copies || 1)));
  const base = { paper, sheets: [], steps: [], warnings: [], scale: 1, copies, reverseBacks: !!o.reverseBacks, method: null, single: null, flip: null, turned: null, refused: null, card: { fold, unit: u } };
  if (no) return { ...base, refused: no, warnings: [no] };
  const can = methods(card, o.paper), m = can.find((x) => x.id === o.method) || (o.method === 'single' || flat ? can[can.length - 1] : can[0]), method = m.id;
  const single = method === 'single' ? (m.ways.find((w) => w.id === o.single) || m.ways[0]).id : null, four = single === 'four';
  const f = faceInches(card), size = four ? twice(card) : openSize(card), at = fit(size, paper), { W, H, landscape } = at, scale = o.edge === 'bleed' ? at.full : at.s;
  const whole = Math.abs(W - size.w) <= 2 * SAME && Math.abs(H - size.h) <= 2 * SAME;        // the sheet IS the card: nothing to cut off
  const w = f.w * scale, h = f.h * scale, bw = size.w * scale, bh = size.h * scale, x0 = (W - bw) / 2, y0 = (H - bh) / 2;
  const cutX = !whole && x0 > SAME, cutY = !whole && y0 > SAME, bleed = { x: cutX ? r4(Math.min(OVERPRINT, x0 / 2)) : 0, y: cutY ? r4(Math.min(OVERPRINT, y0 / 2)) : 0 };

  const foldV = { x1: W / 2, y1: y0, x2: W / 2, y2: y0 + bh }, foldH = { x1: x0, y1: H / 2, x2: x0 + bw, y2: H / 2 };
  const folds = flat ? [] : four ? (fold === 'side' ? [foldH, foldV] : [foldV, foldH]) : [fold === 'side' ? foldV : foldH];       // in the order they are folded
  const cuts = []; if (cutX) for (const x of [x0, x0 + bw]) cuts.push({ x1: x, y1: 0, x2: x, y2: H }); if (cutY) for (const y of [y0, y0 + bh]) cuts.push({ x1: 0, y1: y, x2: W, y2: y });
  const marks = []; if (o.marks !== false) {
    // a mark on an upright line stands in the paper above and below the picture; on a level line, to its left and right
    const put = (kind, line) => { const v = line.x1 === line.x2, room = v ? y0 : x0, a = (v ? bleed.y : bleed.x) + MARK.gap, b = Math.min(a + MARK.len, room - MARK.edge), far = v ? H : W; if (b - a < MARK.least) return;
      for (const [p, q] of [[room - b, room - a], [far - room + a, far - room + b]]) marks.push(v ? { kind, x1: line.x1, y1: p, x2: line.x1, y2: q } : { kind, x1: p, y1: line.y1, x2: q, y2: line.y1 }); };
    for (const c of cuts) put('cut', c); for (const l of folds) put('fold', l);
  }
  const place = (face, col, row, rot = 0) => ({ face, x: r4(x0 + col * w), y: r4(y0 + row * h), w: r4(w), h: r4(h), rot });
  const side = (name, title, places) => ({ name, title, w: W, h: H, landscape, places, folds, cuts, marks, bleed });
  const around = (s) => ({ ...s, places: s.places.map((p) => ({ ...p, x: r4(W - p.x - p.w), y: r4(H - p.y - p.h), rot: p.rot ? 0 : 180 })) });       // the page half a turn round (all lines are symmetrical)

  const outside = side('Outside', flat ? 'Front' : 'Outside', flat ? [place('front', 0, 0)] : fold === 'side' ? [place('back', 0, 0), place('front', 1, 0)] : [place('back', 0, 0, 180), place('front', 0, 1)]);
  const inside = side('Inside', flat ? 'Back' : 'Inside', flat ? [place('back', 0, 0)] : fold === 'side' ? [place('inL', 0, 0), place('inR', 1, 0)] : [place('inL', 0, 0), place('inR', 0, 1)]);
  let sheets, flip = null, turned = null;
  if (four) sheets = [side('Sheet', 'The sheet', fold === 'side' ? [place('inR', 0, 0, 180), place('inL', 1, 0, 180), place('back', 0, 1), place('front', 1, 1)] : [place('back', 0, 0, 180), place('inR', 1, 0, 180), place('front', 0, 1), place('inL', 1, 1, 180)])];
  else if (single === 'outside') sheets = [outside];
  else if (single === 'glue') sheets = [outside, inside];
  else {
    flip = o.flip === 'long' || o.flip === 'short' ? o.flip : method === 'manual' ? 'long' : easyFlip(fold, landscape);
    turned = axisOf(o.crossed ? other(flip) : flip, landscape); sheets = [outside, turned === (fold === 'top' ? 'H' : 'V') ? inside : around(inside)];
  }
  const out = { ...base, sheets, scale, method, single, flip, turned, whole, landscape, cut: cutX || cutY, finished: whole ? { w: f.w, h: f.h } : { w, h } };
  out.warnings = warn(card, o, out); out.steps = tell(card, o, out); return out;
}

function warn(card, o, p) {
  const u = card.size.unit, list = [], pct = Math.round(p.scale * 100) + '%';
  if (p.scale < 0.9999) {
    if (p.whole) list.push(`Home printers cannot print right to the edge of the paper, so the picture is made a little smaller (${pct}) and gets a white edge.`);
    else list.push(`This card only just fits on this paper, so it is made a little smaller: ${pct}. It comes out ${measure(p.finished.w, p.finished.h, u)} instead of ${measure(inches(card.size.w, u), inches(card.size.h, u), u)}.`);
  }
  if (o.edge === 'bleed') { const s = p.sheets[0], x = Math.min(...s.places.map((a) => a.x)), y = Math.min(...s.places.map((a) => a.y)); if (Math.min(x, y) < 0.2) list.push('Edge to edge needs a printer with "borderless" printing. Other printers leave the outer quarter inch (6 mm) blank.'); }
  if (p.method !== 'single' && card.size.fold !== 'none' && bareInside(card)) list.push('There is nothing on the inside of this card yet. If you mean to write in it by hand, "One side only" is easier.');
  if (p.single === 'outside' && card.size.fold !== 'none' && !bareInside(card)) list.push('This card has something on the inside, and this way does not print it.');
  if (p.single === 'outside' && card.size.fold === 'none' && hasInk(card.faces.back)) list.push('This card has something on the back, and this way does not print it.');
  return list;
}

const EDGE_WORDS = { long: 'the paper turns over its long side, like the page of a book', short: 'the paper turns over its short side, like the page of a notepad' };
export const edgeWords = (flip) => EDGE_WORDS[flip];
function tell(card, o, p) {
  const u = card.size.unit, fold = card.size.fold, flat = fold === 'none', name = sheetName(p.paper, u), S = [], n = p.copies, glue = p.single === 'glue', four = p.single === 'four';
  const need = n * (glue ? 2 : 1); S.push(`Put ${need === 1 ? 'one sheet' : need + ' sheets'} of ${name} in the printer.${glue ? ' Ordinary paper is fine, because two sheets are stuck together.' : !four ? ' Thick paper makes a better card, if your printer takes it.' : ' Ordinary paper is best here, because it is folded twice.'}`);
  const set = `In the print window choose: paper size ${p.paper.id === 'exact' ? measure(p.paper.w, p.paper.h, u) + ' (a custom size)' : p.paper.name}; ${p.landscape ? 'Landscape (sideways)' : 'Portrait (upright)'}; Scale 100% or "Actual size", never "Fit"; Margins: None; Background graphics: on.${o.edge === 'bleed' ? ' Turn on Borderless if you see it.' : ''}`;
  const real = o.crossed ? p.method === 'manual' ? ' Do it exactly as you did with the test sheet: the pages are laid out for that.' : ' (Your test sheet showed that your printer turns paper the other way from what it says. The pages are already laid out for that.)' : '';
  if (p.method === 'duplex') S.push(set, `Also choose: print on both sides, "flip on ${p.flip} edge". That means ${EDGE_WORDS[p.flip]}.${real}`);
  else if (p.method === 'manual') {
    const [a, b] = p.sheets.map((s) => s.title.toLowerCase());
    S.push(`Print the ${a} first. ${set} Leave "both sides" off.`,
      `Wait a minute for the ink to dry, then put the paper back in so that the blank side gets printed. ` + (p.flip === 'long' ? 'Turn it over sideways, like the page of a book: the same end goes in first.' : 'Turn it over end for end, like the page of a notepad: the other end goes in first.') + real,
      `If the paper goes in at the top or the back, the printed side usually faces away from you. If it lies in a tray at the front, the printed side usually faces up. The test sheet tells you for certain.`,
      `Print the ${b} with the same settings.`);
  } else if (glue) S.push(`Print both pages, each on its own sheet. ${set} Leave "both sides" off.`); else S.push(`${set} Leave "both sides" off.`);

  const marks = o.marks !== false && p.sheets[0].marks.some((m) => m.kind === 'cut'), ticks = o.marks !== false && p.sheets[0].marks.some((m) => m.kind === 'fold');
  const join = flat ? 'the front and the back are both the right way up when you turn the card over like a page' : fold === 'side' ? 'the left half of the inside is behind the front' : 'the top half of the inside is behind the front';
  if (p.cut) S.push(`${glue ? 'Cut out both pages' : 'Cut the card out'}: ${marks ? 'lay a ruler from one small corner line to the next and cut along it' : 'cut along the edge of the picture'}${four ? '' : p.landscape ? ', the two short ends first, then the long sides' : ', the top and bottom first, then the sides'}. ${glue ? 'Each' : 'It'} comes out ${measure(four ? p.finished.w * 2 : openW(card, p).w, four ? p.finished.h * 2 : openW(card, p).h, u)}${flat ? '' : ' before folding'}.${marks ? ' If a line is missing, the edge of the picture is your guide.' : ''}`);
  if (glue) S.push(`Stick the two pages together with their blank sides touching, so that ${join}. A glue stick wrinkles less than wet glue.`);
  if (four) S.push(fold === 'side' ? 'Fold the sheet in half with the print on the outside: the top half goes behind the bottom half.' : 'Fold the sheet in half with the print on the outside: the right half goes behind the left half.', fold === 'side' ? 'Fold it in half again like a book, with the front on the outside and the fold on the left. Press both folds flat with a spoon.' : 'Fold it in half again with the front on the outside and the fold at the top. Press both folds flat with a spoon.');
  else if (!flat) S.push(`Lay a ruler ${ticks ? 'between the two small dashed lines' : 'down the middle'} and draw along it with an empty ballpoint, on the inside. Then fold it with the front on the outside and the fold ${fold === 'side' ? 'on the left' : 'at the top'}: it folds straight and does not crack.`);
  return S;
}
const openW = (card, p) => { const o = openSize(card); return { w: o.w * p.scale, h: o.h * p.scale }; };

/** the pages in the order they are printed, copies and all. part: 'first' | 'second' (by hand: one side at a time) or nothing for everything */
export function pageList(p, part) {
  const rep = (s) => Array.from({ length: p.copies }, () => s), [a, b] = p.sheets;
  if (!a) return []; if (part === 'first') return rep(a); if (part === 'second') return b ? rep(b) : [];
  if (p.method === 'manual' && b) return [...rep(a), ...(p.reverseBacks ? rep(b).reverse() : rep(b))];
  return rep(p.sheets).flat();
}
