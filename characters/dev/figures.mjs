// Everybody, posed, by the games' own code: angrypoop/js/figure (the eight; the same clay as poofighter/js/clay, with more poses) and
// sketches/flushed/climb/sprites.js (the hero, the monkey). figure(id, pose) -> { lumps, vent } with every lump tagged: what it is called,
// and which lumps are one piece. Units are the game's own (Poofighter's body boxes; Flushed's sculpting units).
import { readFileSync } from 'node:fs';
import { LOOK } from '../../angrypoop/js/figure/cast.js';
import { memory, recall, sculpt, dims } from '../../angrypoop/js/figure/figure.js';
import { ANIMALS } from '../../angrypoop/js/core/catalog.js';
import { recordCast, recordFlushed, hexOf } from './lumps.mjs';

// the hero's sculpture is not exported by sprites.js: read the file as it is and hand it out
const src = new URL('../../sketches/flushed/climb/sprites.js', import.meta.url), text = readFileSync(src, 'utf8').replace(/from '(\.[^']+)'/g, (_, p) => `from '${new URL(p, src).href}'`) + '\nexport { kengo, duck, soap, sponge, bubble };';
const FL = await import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'));
export const FLUSHED = FL.C, MONKEY = FL.MONKEY, POSES = FL.POSES, FUR = { fur: [104, 60, 42], dark: [58, 31, 26], putty: [222, 190, 156], puttyLight: [238, 214, 184] };

/* ------------------------------------------------------------------ the eight: names for the lumps, from the function that made each */
const HEAD = {
  rabbit: { suit: ['ear', 'ear'], trim: ['inner ear', 'ear'] }, wombat: { suit: ['ear', 'ear'], trim: ['inner ear', 'ear'], foot: ['hood snout'] }, cow: { horn: ['horn', 'horn'], choc: ['fringe'] }, bird: { trim: ['crest feather'], white: ['cere'] },
  hippo: { suit: ['jowl', 'jowl'], trim: ['inner ear', 'ear'], ink: ['hood nostril', 'nostril'] }, penguin: { trim: ['face mask'], horn: ['brow feather'] }, goose: { horn: ['beak knob'] }, elephant: { suit: ['ear', 'ear'], trim: ['inner ear', 'ear'], horn: ['tusk', 'tusk'] },
};
function tagger(id) {
  const n = {}, up = (k) => (n[k] = (n[k] || 0) + 1), T = (name, key, side, o) => ({ name, key, side, ...o }), L = LOOK[id], role = Object.fromEntries(['toe', 'foot', 'hand', 'horn', 'skin', 'trim', 'suit'].map((k) => [linHex(L[k]), k]));
  const name = (names, l) => {
    const f = names[0] === 'line' || names[0] === 'maw' || names[0] === 'ball' || names[0] === 'brow' || names[0] === 'arc' || names[0] === 'gt' ? names.find((v) => v === 'eyes' || v === 'mouth') || names[0] : names[0], was = f !== n.last || names[0] !== n.lastTop; n.last = f; n.lastTop = names[0]; const c = l.col, r = role[c], half = (k) => Math.floor((up(k) - 1) / 2);
    switch (f) {
      case 'hose': { const i = up('hose'); return i <= 2 ? T('leg', '', { kind: 'leg', n: i }, { part: 'leg', fuse: 3 }) : T('arm', '', { kind: 'arm', n: i }, { part: 'arm' }); }
      case 'foot': { const per = L.kind === 'bird' ? 3 : L.kind === 'hoof' ? 2 : 4, i = Math.floor((up('foot') - 1) / per); return L.kind === 'bird' ? T('foot toe', '', { kind: 'leg', n: i + 1 }, { part: 'foot' }) : l.cut ? T('hoof split', '', { kind: 'leg', n: i + 1 }, { part: 'foot', on: /hoof/, lift: 4 }) : (n.foot - 1) % 4 && per === 4 ? T('toe', '', { kind: 'leg', n: i + 1 }, { part: 'toe' }) : T(per === 2 ? 'hoof' : 'foot', '', { kind: 'leg', n: i + 1 }, { part: 'foot', lift: per === 2 ? 4 : 0 }); }
      case 'hand': { const i = L.kind === 'hoof' ? up('hand') : Math.floor((up('hand') - 1) / 4) + 1; return T(L.kind === 'hoof' ? 'hand hoof' : 'hand', 'hand' + i, { kind: 'arm', n: i + 2 }, { part: 'hand' }); }
      case 'wing': { const per = id === 'penguin' ? 1 : 4, i = Math.floor((up('wing') - 1) / per); return T((n.wing - 1) % per ? 'wing feather' : 'wing', '', { kind: 'arm', n: i + 3 }, { part: 'arm', fuse: (n.wing - 1) % per ? 1.2 : 2.5 }); }
      case 'tail': return id === 'rabbit' ? T('tail', 'tail', null, { part: 'tail' }) : (id === 'cow' || id === 'elephant') && n.tailed ? T('tail tuft', 'tuft', null, { part: 'tuft' }) : (n.tailed = 1, id === 'hippo' && r === 'trim' ? T('tail paddle', '', null, { part: 'tail' }) : T(L.kind === 'bird' ? 'tail feather' : 'tail', '', null, { part: 'tail' }));
      case 'eyes': if (l.t === 'tube' && c === C('sweat')) return T('tear', '', null, { part: 'sweat' });
        if (l.t === 'tube') return T(l.pts[0].b[1] > 0 && names.includes('brow') ? 'brow' : 'eye line', '', { kind: 'eye' + Math.sign(up('eyeline')), n: names.includes('brow') ? 'b' + up('brow') : 'e' + n.eyeline }, { part: 'line', plain: true });
        return c === C('ink') ? T('eye', '', { kind: 'eye', n: up('eye') }, { part: 'eye' }) : c === C('white') ? T('eye glint', '', { kind: 'eye', n: n.eye }, { part: 'glint' }) : T('eyelid', '', { kind: 'eye', n: n.eye }, { part: 'skin' });
      case 'mouth': return c === C('white') ? (l.r[1] > l.r[0] * 1.2 ? T('front tooth', '', null, { part: 'glint' }) : T('teeth', '', null, { part: 'glint', within: /^mouth$/ })) : c === C('maw') ? T('mouth', '', null, { part: 'maw' }) : l.t === 'tube' && c === C('ink') ? T('mouth line', '', null, { part: 'line' }) : c === C('ink') ? T('mouth', '', null, { part: 'line' }) : l.t === 'ball' && l.k > 1 ? T('puffed cheek', '', null, { part: 'skin' }) : T('tongue', '', null, { part: 'tongue', within: l.t === 'ball' ? /^mouth$/ : null });
      case 'beak': return l.t === 'ball' ? T('nostril', '', null, { part: 'line' }) : T(up('beak') === 1 ? 'beak' : 'lower beak', '', null, { part: 'horn' });
      case 'trunk': return l.t === 'tube' ? T('trunk', '', null, { part: 'suit', fuse: 2.5 }) : T('trunk tip', '', null, { part: 'skin' });
      case 'extras': return T(c === C('sweat') ? 'sweat drop' : c === C('steam') ? 'steam' : 'fly', c === C('steam') ? 'steam' + (up('steam') + 1 >> 1) : c === C('sweat') ? '' : 'fly' + Math.floor(up('fly') / 3), null, { part: c === C('sweat') ? 'sweat' : c === C('steam') ? 'steam' : 'line' });
      case 'sculptHead': if (r === 'suit' && l.t === 'ball') return T('hood', 'hood', null, { part: 'suit', fuse: 1.5 }); if (l.ring) return T('hood rim', '', null, { part: r === 'trim' ? 'trim' : 'suit', whole: true, fuse: 0.2 }); if (c === C('flush') || n.face) return T('blush', '', { kind: 'blush', n: up('blush') }, { part: 'blush' }); n.face = 1; return T('face', '', null, { part: 'skin' });
      case 'sculpt': break;
      default: if (HEAD[id] && f === id) {
        if (id === 'wombat' && l.t === 'box' && r !== 'foot' && c === linHex(L.suit)) return T('hood', 'hood', null, { part: 'suit' });
        if (id === 'cow' && l.t === 'ball') return up('cowear') <= 4 ? T(n.cowear % 2 ? 'ear' : 'inner ear', '', { kind: 'ear', n: Math.ceil(n.cowear / 2) }, { part: n.cowear % 2 ? (r || 'suit') : 'skin' }) : T('hood patch', '', null, { part: 'trim' });
        if (id === 'hippo' && c === linHex(L.suit)) { const i = up('hip') - 1; return [T('jowl', 'hood', null, { part: 'suit' }), T('hood snout', '', { kind: 'snout', n: i }, { part: 'suit' }), T('ear', '', { kind: 'ear', n: i }, { part: 'suit' })][i % 3]; }
        if (id === 'hippo' && r === 'trim') return T('inner ear', '', { kind: 'ear', n: n.hip - 1 }, { part: 'trim' });
        const key = c === C('choc') && id === 'cow' ? 'choc' : c === C('white') && id === 'bird' ? 'white' : c === C('ink') && id === 'hippo' ? 'ink' : id === 'wombat' && l.t === 'box' ? 'foot' : id === 'rabbit' ? (c === linHex(L.suit) ? 'suit' : 'trim') : ['suit', 'trim', 'horn', 'foot'].find((k) => c === linHex(L[k])), h = HEAD[id][key] || ['hood part'];
        const paired = h[1]; return T(h[0], '', paired ? { kind: h[1], n: Math.sign(l.t === 'tube' ? l.pts[0].a[0] - n.hx : 1) + ':' + half(key + 'x') * 0 + (up(key + 'y')) } : null, { part: key === 'choc' ? 'fringe' : key === 'white' ? 'glint' : key === 'ink' ? 'line' : key });
      }
    }
    // sculpt() itself: body, belly, cheeks, neck, in the order they are made
    if (l.cut) return l.col === C('navel') ? T('navel', '', null, { part: 'navel', on: /belly/ }) : T('bum crease', '', null, { part: 'crease', on: /cheek/ });
    if (l.ring) return T(up('ring') === 2 ? 'lower collar' : 'collar', '', null, { part: id === 'bird' && n.ring === 2 ? 'collar2' : 'collar', lift: id === 'goose' ? 12 : 3 });
    if (c === C('flush')) return T('udder', 'udder', null, { part: 'blush' });
    if (id === 'cow' && r !== 'suit' && c === linHex(L.trim)) return T(up('patch') === 1 ? 'rump patch' : 'chest patch', '', null, { part: 'trim' });
    if (c === linHex(L.skin)) return up('bare') === 1 ? T('belly', '', null, { part: 'skin' }) : T('bum cheek', '', { kind: 'bum', n: n.bare }, { part: 'bum', fuse: 0.4 });
    if (id === 'penguin' && c === linHex(L.trim)) return T('white front', '', null, { part: 'trim' });
    if (id === 'goose' && l.t === 'tube' && up('gt') === 2) return T('neck', '', null, { part: 'suit', fuse: 3 });
    return T('body', 'body', null, { part: 'suit' });
  };
  return (names, l) => { const t = name(names, l); t.head = names.includes('sculptHead'); return t; };
}
const linHex = (c) => hexOf(c.map((v) => 255 * Math.pow(v, 1 / 2.2)));
import { C as CL } from '../../angrypoop/js/figure/cast.js';
const C = (k) => linHex(CL[k]);

/* ------------------------------------------------------------------ the eight: poses */
/** o: { pose, t, mood, look: a function that may change the numbers of the pose (see angrypoop/js/figure/poses.js KEYS) before it is modelled } */
function animal(id, o) {
  const D = dims(id), m = memory(id), f = { id, x: 0, y: 0, face: o.face || 1, pose: o.pose || 'idle', poseT: o.t ?? 0.4, pull: 0, aim: 0, away: true, mood: o.mood, scale: 1, ...o.fig }, T = o.clock ?? 0.4; let r = recall(m, f, 0, T, 0, true);
  if (o.settle) for (let i = 0; i < o.settle; i++) { f.poseT = f.poseT + 0; r = recall(m, f, 0, T, 1 / 60); }
  m.eo = m.mo = r.eo = r.mo = 1; r.shake = 0; r.lagX = r.lagY = 0; if (o.look) o.look(r, D); if (o.eyes) r.eyes = o.eyes; if (o.mouth) r.mouth = o.mouth;
  const k = recordCast(tagger(id)), s = sculpt(k, id, r, T, o.extras !== false); { const d = D.rr * (o.head ?? (o.bum ? 0.2 : 0.35)); for (const l of k.list) if (l.tag.head) l.tag.lift = (l.tag.lift || 0) + d; }       // the head comes before the chest: big ones would hide their mouths
  if (!o.bum && (id === 'bird' || id === 'goose')) for (const l of k.list) if (l.ring && !l.tag.whole) for (const s of l.pts) for (const q of ['a', 'b', 'c']) s[q] = [s[q][0], s[q][1] + (id === 'bird' ? -8 : 3), s[q][2]];       // a drawing has no underside of a chin: the collar is moved to where it can be seen
  if (o.bum) bumOut(k.list, D.rr * o.bum[0], o.bum[1]); return { lumps: o.drop ? k.list.filter((l) => !o.drop.test(l.tag.name)) : k.list.slice(), bum: s.bum, D };
}
/** The games sink the cheeks into the suit. For the pose that is about them they are pushed out a little and made a little bigger, crease and all. */
function bumOut(L, out, big) {
  const ch = L.filter((l) => l.tag.name === 'bum cheek'), body = L.find((l) => l.tag.name === 'body'), at = [0, 1, 2].map((i) => (ch[0].c[i] + ch[1].c[i]) / 2), d = [0, 1, 2].map((i) => at[i] - body.c[i]), n = Math.hypot(...d);
  for (const l of L) if (/^bum/.test(l.tag.name)) { l.c = l.c.map((v, i) => at[i] + (v - at[i]) * big + d[i] / n * out); l.r = l.r.map((v) => v * big); }
}
/** The model sheet: feet together, arms down, straight at us. */
export function front(r, D) {
  const w = D.rr * 0.52, x = D.cr * 0.78 + D.H * (D.wing ? 0.20 : 0.13);
  Object.assign(r, { yr: 0, yb: 0, yh: 0, tilt: -0.12, px: 0, cx: 0, hx: 0, ha: 0, hp: 0, lx: 0, ly: 0, nfx: -w, ffx: w, nfy: 0, ffy: 0, nfz: -D.rr * 0.4, ffz: -D.rr * 0.4, nfa: -0.28, ffa: 0.28, nfp: 0, ffp: 0, nw: 0, fw: 0, nhx: -x, fhx: x, nhz: D.cr * 0.4, fhz: D.cr * 0.4, ear: 0, fat: 1, cheek: 1 });
  r.nhy = r.fhy = D.H * (D.wing ? 0.32 : 0.27);
}
/** Seen from behind, bent over, bum out, looking back at us over his shoulder. */
export function poop(r, D, { turn = 152, bend = 0.5, x = D.id === 'goose' ? 0.62 : 0.46, hy = D.id === 'goose' ? 1.0 : 0.5 } = {}) {
  const R = Math.PI / 180; Object.assign(r, { yr: -turn * R, yb: -(turn - 22) * R, yh: 6 * R, tilt: bend, px: D.W * 0.10, cx: -D.W * (x - 0.1), hx: -D.W * (x + 0.08), hy: D.hr + hy * (D.H - 2 * D.hr), ha: -0.12, hp: 0.05, nfy: 0, ffy: 0 });
  Object.assign(r, { nw: 0, fw: 0, nhx: -D.W * (x + 0.02), fhx: -D.W * (x - 0.16), nhy: D.H * 0.04, fhy: D.H * 0.06, nhz: D.rr * 0.5, fhz: -D.rr * 0.5 });
  r.py = D.rr * 0.8 + 0.42 * (D.H - 1.6 * D.rr); r.cy = Math.max(D.cr + 0.34 * (D.H - 2 * D.cr) * 0.9, D.cr); r.red = 0.45; r.sweat = 0.7; r.brow = 0.5; r.lx = 0.35;
}

export const animals = Object.keys(LOOK);
export { ANIMALS, LOOK, dims, animal };

/* ------------------------------------------------------------------ Flushed's two */
const hx = hexOf;
export function hero(p) {
  const k = recordFlushed(); FL.kengo(p)(k); const L = k.list, F = FLUSHED, is = (l, c) => l.col === hx(c), T = (name, key, side, part, o) => ({ name, key, side, part, ...o }); let i = 0; const next = () => L[i++];
  next().tag = T('body', 'body', null, 'suit'); next().tag = T('body', 'body', null, 'suit'); next().tag = T('belly', '', null, 'skin'); next().tag = T('body', 'body', null, 'suit');
  for (const n of [1, 2]) { const s = { kind: 'leg', n }; next().tag = T('leg', '', s, 'suit', { fuse: 6 }); next().tag = T('foot', '', s, 'suit', { fuse: 5 }); for (let j = 0; j < 3; j++) next().tag = T('toe', '', s, 'toe'); }
  if (p.butt) { for (const n of [1, 2]) next().tag = T('bum cheek', '', { kind: 'bum', n }, 'bum', { fuse: 1 }); next().tag = T('bum crease', '', null, 'crease', { on: /cheek/ }); }
  for (const n of [1, 2]) { const s = { kind: 'arm', n }; next().tag = T('arm', '', s, 'suit', { fuse: 4 }); for (let j = 0; j < 4; j++) next().tag = T('hand', 'hand' + n, s, 'suit'); }
  next().tag = T('hood', '', null, 'suit'); next().tag = T('face', '', null, 'skin'); next().tag = T('hood rim', '', null, 'suit', { whole: true, fuse: 0.3 });
  const tail = L.length - 2 * (2 + 3 + 2 + 5); let e = 0, b = 0;
  while (i < tail) { const l = next(), y = l.t === 'tube' ? l.pts[0].b : l.c; void y;
    if (l.cut) l.tag = T('mouth', '', null, 'maw', { skip: true }); else if (is(l, F.sweat)) l.tag = T('sweat drop', '', null, 'sweat'); else if (is(l, F.flush)) l.tag = T('blush', '', { kind: 'blush', n: ++b }, 'blush'); else if (is(l, F.white)) l.tag = l.t === 'box' ? T('teeth', '', null, 'glint') : T('eye glint', '', { kind: 'eye', n: e }, 'glint');
    else if (is(l, F.ink) && l.mat === 1) l.tag = T('eye', '', { kind: 'eye', n: ++e }, 'eye'); else if (is(l, F.rose)) l.tag = T('tongue', '', null, 'tongue'); else if (is(l, [26, 10, 18])) l.tag = T('mouth', '', null, 'maw'); else if (is(l, F.face)) l.tag = T('lips', '', null, 'skin'); else l.tag = T(l.t === 'tube' && p.smile > 3 && l.pts[0].r0 > 1.8 ? 'eye line' : l.t === 'tube' && p.smile === 5 ? 'tooth line' : 'mouth line', '', null, 'line'); }
  for (const n of [1, 2]) { const s = { kind: 'ear', n }, a = { kind: 'antler', n }; next().tag = T('ear', '', s, 'suit'); next().tag = T('inner ear', '', s, 'skin'); for (let j = 0; j < 3; j++) next().tag = T('little prong', '', a, 'horn'); for (let j = 0; j < 7; j++) next().tag = T('antler', 'antler' + n, a, 'horn', { fuse: 3 }); }
  if (p.butt) { for (const l of L) if (l.tag.name === 'bum cheek') l.col = hx(F.face); else if (l.tag.name === 'bum crease') l.col = '#781e3e'; bumOut(L, 5, 1.12); }      // bare on the sheet; in Flushed it is the suit's teal
  return { lumps: openMouth(L), vent: p.vent };
}

export function monkey(p) {
  const k = recordFlushed(); FL.monkey(p)(k); const L = k.list, F = FLUSHED, is = (l, c) => l.col === hx(c), T = (name, key, side, part, o) => ({ name, key, side, part, ...o }); let i = 0; const next = (n = 1) => { for (let j = 1; j < n; j++) i++; return L[i++]; };
  const give = (n, f) => { for (let j = 0; j < n; j++) { const l = next(); l.tag = f(l, j); } };
  give(1, () => T('tail', '', null, 'suit')); give(4, () => T('tail tuft', 'tuft', null, 'dark'));
  give(2, () => T('body', 'body', null, 'suit')); give(2, (l, j) => T('belly', 'belly', null, 'skin', { j })); give(1, () => T('navel', '', null, 'navel', { on: /belly/ })); give(2, (l, j) => T('bum cheek', '', { kind: 'bum', n: j }, 'bum')); give(1, () => T('bum crease', '', null, 'crease', { on: /cheek/ }));
  give(6, () => T('body', 'body', null, 'suit')); give(5, () => T('chest hair', '', null, 'dark')); give(2, () => T('mange patch', '', null, 'mange')); give(3, () => T('sticking plaster', 'plaster', null, 'plaster'));
  for (const n of [1, 2]) { const s = { kind: 'leg', n }; give(1, () => T('leg', '', s, 'suit', { fuse: 8 })); give(2, () => T('foot', 'foot' + n, s, 'skin')); give(5, () => T('toe', '', s, 'finger', { fuse: 0.6 })); }
  for (const n of [1, 2]) { const s = { kind: 'arm', n }; give(1, () => T('arm', '', s, 'suit', { fuse: 8 })); give(2, () => T('elbow hair', '', s, 'suit', { fuse: 3 })); give(1, () => T('wrist', '', s, 'suit', { fuse: 4 })); give(1, () => T('hand', '', s, 'skin')); give(5, (l, j) => T(j === 4 ? 'thumb' : 'finger', '', s, 'finger', { fuse: 0.6 })); }
  // the head
  give(1, () => T('head', 'head', null, 'suit')); for (const n of [1, 2]) { give(1, () => T('ear', '', { kind: 'ear', n }, 'suit')); give(1, () => T('inner ear', '', { kind: 'ear', n }, 'mange')); give(2, () => T('head', 'head', null, 'suit')); }
  give(1, () => T('bitten ear', '', null, 'suit', { skip: true })); give(4, () => T('head', 'head', null, 'suit')); give(2, () => T('face', 'face', null, 'skin'));
  let e = 0, nose = 0, brows = 0;
  while (i < L.length) { const l = next(), c = (v) => is(l, v), late = i > L.length - 6 && l.t !== 'box';
    if (l.cut) l.tag = c(F.ink) ? T('nostril', '', null, 'line', { on: /nose/ }) : T('mouth', '', null, 'maw', { skip: true });
    else if (c(F.plum)) l.tag = T('fez', 'fez', null, 'fez'); else if (c(F.gold)) l.tag = T('fez tassel', 'tassel', null, 'gold');
    else if (c(FUR.puttyLight) && !nose) l.tag = T('muzzle', 'muzzle', null, 'finger'); else if (c(F.choc)) { nose = 1; l.tag = T('nose', '', null, 'nose'); }
    else if (c(FUR.puttyLight)) l.tag = T('puffed cheek', '', null, 'finger'); else if (c(FUR.putty)) l.tag = T('eyelid', '', { kind: 'eye', n: e }, 'skin'); else if (c(FUR.dark)) l.tag = T('eyebrow', '', { kind: 'brow', n: ++brows }, 'dark', { fuse: 1 });
    else if (c(F.white) && l.t === 'ball' && l.r[0] > 12) l.tag = T('eye white', '', { kind: 'eye', n: ++e }, 'glint'); else if (c(F.white) && l.t === 'ball') l.tag = T('eye glint', '', { kind: 'eye', n: e }, 'glint', { lift: 10 }); else if (c(F.white)) l.tag = T(l.t === 'tube' ? 'fang' : 'tooth', '', null, 'glint');
    else if (c(F.ink) && l.t === 'ball' && e && l.r[0] < 12) l.tag = T('pupil', '', { kind: 'eye', n: e }, 'eye', { lift: 6 }); else if (c(F.ink)) l.tag = T(l.t === 'tube' && !brows ? 'eye line' : l.t === 'tube' ? 'mouth line' : 'mouth', '', null, 'line'); else if (c([40, 14, 26])) l.tag = T('mouth', '', null, 'maw');
    else if (c(F.flush)) l.tag = T('blush', '', null, 'blush'); else if (c(F.rose) || c(F.gum)) l.tag = T('tongue', '', null, 'tongue'); else if (c(F.sweat)) l.tag = T('sweat drop', '', null, 'sweat'); else l.tag = T('melon', '', null, null); void late; }
  return { lumps: openMouth(L), vent: null };
}

/** A mouth that is cut out of the head becomes a dark piece lying in the face, with the tongue and the teeth on it: a drawing has no inside. */
function openMouth(L) {
  const hole = L.find((l) => l.cut && l.tag.skip && l.tag.name === 'mouth'); if (!hole) return L.filter((l) => !(l.cut && l.tag.skip));
  return L.filter((l) => !(l.tag.name === 'mouth' && l !== hole) && !(l.cut && l.tag.skip && l !== hole)).map((l) => {
    if (l === hole) return { ...l, cut: false, col: '#28101a', tag: { ...l.tag, skip: false, lift: 60, h: 1.5, fuse: 0 } };
    if (l.tag.name === 'tongue') return { ...l, tag: { ...l.tag, lift: 100, h: 5 } }; if (l.tag.name === 'tooth' || l.tag.name === 'fang') return { ...l, tag: { ...l.tag, lift: 140, h: 6 } }; return l;
  });
}

/** The small ones of Flushed. Named by colour: a creature's rubber is one piece, its face is not. */
const SMALL = { duck: () => FL.duck({ bob: 0, lean: -5, feet: [[-9, 0, 0], [9, 0, 0]] }), soap: () => FL.soap({ bob: 0, lean: -2, feet: [[-15, 0, 0], [13, 0, 0]] }), sponge: () => FL.sponge({ w: 26, h: 12, y: 17, lean: -3, look: 1, gape: 3, bend: 5, feet: [[-15, 0, 0], [14, 0, 0]] }), bubble: () => FL.bubble(1, 1, 0) };
export function creature(id) {
  const k = recordFlushed(); SMALL[id]()(k); const F = FLUSHED, L = k.list.filter((l) => !(l.cut && l.t === 'tube')); let e = 0, late = false;
  for (const l of L) { const is = (c) => l.col === hx(c), T = (name, key, part, o) => { l.tag = { name, key, side: null, part, ...o }; };
    if (l.cut) T('hole', '', 'hole', { on: /body/ });
    else if (is(F.ink) && l.t === 'ball' && l.mat === 1) { e++; late = true; T('pupil', '', 'eye', { lift: 5 }); l.tag.side = { kind: 'eye', n: e }; }
    else if (is(F.white)) T(l.t === 'box' ? 'tooth' : l.r[0] > 3 ? 'eye white' : 'eye glint', '', 'glint', { lift: l.t === 'box' ? 0 : l.r[0] > 3 ? 1 : 8 }); else if (is(F.ink)) T(l.t === 'tube' ? l.pts[0].b[1] > l.pts[0].a[1] && id === 'soap' ? 'mouth line' : 'brow' : 'mouth', '', 'line'); else if (is(F.void)) T('mouth', '', 'maw', { lift: 1 });
    else if (is(F.cheek)) T('cheek', '', 'blush'); else if (is(F.foam)) T(id === 'bubble' ? 'shine' : 'foam', id === 'bubble' ? '' : 'foam', id === 'bubble' ? 'glint' : 'foam');
    else if (id === 'duck' && is(F.beak)) T(late || l.c && l.c[1] > 25 ? 'beak' : l.t === 'tube' ? 'leg' : 'foot', '', 'beak'); else if (is(F.duck) || is(F.soap) || is(F.film) || is(F.sponge)) T('body', 'body', 'body');
    else if (id === 'sponge') T(l.t === 'tube' ? 'leg' : l.t === 'box' ? 'scourer' : l.c[1] > 20 ? 'scourer' : 'foot', l.t === 'box' || l.t === 'ball' && l.c[1] > 20 ? 'scourer' : '', 'scourer');
    else T(late ? 'brow' : l.t === 'tube' ? 'leg' : 'foot', '', 'limb'); }
  return { lumps: L };
}
