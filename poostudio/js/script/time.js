// The lines, one after the other, as a performance with times: who is where, how long everything takes, what has to happen first (walking over,
// picking the thing up, getting off the floor). The account kept here is what the cues say; the stage follows it.
//
// Channels: a friend has a body, a mouth and eyes. One line can use the mouth while another (a `meanwhile`) uses the body. Two things for the same
// channel queue: the second starts when the first is done, even if the line said meanwhile.
import { TIME, STAGE, PLACES, ACTS, POOPS, PROPS, ANIMALS, ANIMAL_IDS, CAMERA } from '../core/catalog.js';
import { propName, inSet } from './words.js';

const GRID = TIME.beat / 4;                                    // every length is a multiple of this
const snap = (s) => Math.max(GRID, Math.ceil(s / GRID - 1e-6) * GRID);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const OUT = 0.12;                                              // how far past the edge somebody starts or ends
const APART = 0.155, BESIDE = 0.17, NEAR = 0.2;                // least gap between two friends; where "to Momo" stops; close enough to touch
const DUR = { turn: 0.375, look: 0.5, take: 0.625, give: 0.75, throw: 1, putdown: 0.5, eat: 1.5, sit: 0.75, bonk: 0.875, hug: 1.5, shove: 0.875, kick: 0.875, tickle: 1.5, slip: 1.375, fall: 1, rise: 1.5, poof: GRID, title: 2, sound: 0.5 };
const CAM = { cut: 0.25, push: 1.25, pull: 1.25, pan: 1, follow: 0.25, shake: 0.625, wide: 1 };
const LONG_SOUND = { drumroll: 1.5, 'sad trombone': 1.75, applause: 1.5, crickets: 1.5, fanfare: 1.5 };
export const readTime = (text) => { const w = Math.max(text.split(/\s+/).filter(Boolean).length, Math.ceil([...text].length / 7)); return snap(Math.max(TIME.sayMin, TIME.word * w) + TIME.sayTail); };

class Stop { constructor(error, fix) { this.error = error; this.fix = fix || []; } }
const stop = (error, fix) => { throw new Stop(error, fix); };

export function perform(parsed, names) {
  const cues = [], lines = [], snaps = [];
  const S = { fr: {}, props: [], poops: [], zoom: 1, now: 0, prev: 0, last: [], other: null, thing: null, recent: [], follow: null, count: {} };
  for (const id of ANIMAL_IDS) S.fr[id] = { id, on: false, x: 0.5, face: 'right', post: 'up', body: 0, mouth: 0, eyes: 0, hold: null, seat: null, loop: null };
  const cast = [], seen = (id) => { if (!cast.includes(id)) cast.push(id); };
  let L = null, scale = 1, own = 0, speaking = false;          // the line being done: its cues, how it is stretched, the length it asked for
  const who = (id) => names.show[id] || ANIMALS[id].name;

  const emit = (kind, f, t0, dur) => { const c = { i: 0, line: L.n, kind, t0, dur, ...f }; cues.push(c); L.list.push(c); return t0 + dur; };
  const len = (s) => snap(s * scale);
  const mine = (s) => (own ? snap(own) : len(s));              // the main thing on the line takes "for 3 seconds"; the walking over does not
  const onStage = () => ANIMAL_IDS.filter((id) => S.fr[id].on);
  const present = (type) => S.props.filter((p) => p.on && (!type || p.type === type));
  const px = (p) => (p.by ? S.fr[p.by].x : p.x);

  /* ---- a friend's body: closes a dance that was going on, gets them off the floor first ---- */
  const free = (fr, t, ch = 'body') => { t = Math.max(t, fr[ch]); return t; };
  const cut = (fr, t) => { if (fr.loop) { fr.loop.dur = Math.max(GRID, t - fr.loop.t0); fr.loop = null; } };
  function up(fr, t, always = true) {
    cut(fr, t);
    if (fr.post === 'down' || fr.post === 'sleep' || (always && fr.post === 'sit')) { const act = fr.post === 'sleep' ? 'wake' : fr.post === 'sit' ? 'stand' : 'getup'; t = emit('act', { who: fr.id, act, target: null, times: 1, implicit: true }, t, len(ACTS[act].dur)); fr.body = t; fr.seat = null; fr.post = 'up'; }
    if (fr.post === 'hide') fr.post = 'up';
    return t;
  }

  /* ---- places ---- */
  const taken = (x, me, gap = APART) => onStage().some((id) => id !== me && Math.abs(S.fr[id].x - x) < gap - 1e-6);
  /** The nearest free place to x (a friend's default place). */
  function freePlace(x, me) {
    if (!taken(x, me)) return x; let best = x, bd = 9;
    for (const p of [0.1, 0.26, 0.42, 0.5, 0.58, 0.74, 0.9]) { const d = Math.abs(p - x) + Math.abs(p - 0.5) * 0.01; if (!taken(p, me) && d < bd) { bd = d; best = p; } }
    return best;
  }
  function beside(x, me, fromX, gap = BESIDE) {
    const side = fromX <= x ? -1 : 1, a = x + side * gap, b = x - side * gap, ok = (v) => v >= 0.05 && v <= 0.95;
    if (ok(a) && !taken(a, me, 0.1)) return a; if (ok(b) && !taken(b, me, 0.1)) return b; return clamp(ok(a) ? a : b, 0.05, 0.95);
  }
  const placeX = (name) => PLACES[name] ?? PLACES[String(name).replace(/^top /, '')] ?? 0.5;
  /** Where a spot is for this friend -> { x, cue: what the cue's `to` says }. */
  function where(spot, fr, t, fromX = fr.x) {
    if (spot.place) { let x = placeX(spot.place); if (spot.toward && fr.on) { const all = Object.values(PLACES).sort((a, b) => a - b); if (spot.place === 'left') x = all.filter((p) => p < fr.x - 0.03).pop() ?? 0.1; else if (spot.place === 'right') x = all.find((p) => p > fr.x + 0.03) ?? 0.9; } else if (fr.on && Math.abs(x - fr.x) < 0.03 && /^(left|right)$/.test(spot.place)) x = placeX('far ' + spot.place); if (taken(x, fr.id, 0.1)) x = beside(x, fr.id, fromX, APART); return { x, cue: x }; }
    if (spot.ref) { const r = spot.ref; if (r.us) return { x: 0.5, cue: 0.5 }; if (r.poop) { const p = S.poops[S.poops.length - 1]; if (p == null) stop('There is no poop yet.', []); const x = beside(p, fr.id, fromX, 0.12); return { x, cue: x }; } const g = thing(r, fr, t); if (g.who) { if (g.who === fr.id) stop(`${who(fr.id)} is already where ${who(fr.id)} is.`); const x = beside(S.fr[g.who].x, fr.id, fromX); return { x, cue: { who: g.who } }; } const x = beside(px(g.p), fr.id, fromX, 0.14); return { x, cue: { prop: g.prop } }; }
    if (spot.side) { const g = thing(spot.of, fr, t), x = clamp((g.who ? S.fr[g.who].x : px(g.p)) + spot.side * BESIDE, 0.05, 0.95); return { x, cue: x }; }
    if (spot.between) { const [a, b] = spot.between.map((r) => { const g = thing(r, fr, t); return g.who ? S.fr[g.who].x : px(g.p); }); return { x: (a + b) / 2, cue: (a + b) / 2 }; }
    if (spot.away) { const g = thing(spot.away, fr, t), o = g.who ? S.fr[g.who].x : px(g.p), x = fr.x >= o ? Math.min(0.92, Math.max(fr.x + 0.2, o + 0.4)) : Math.max(0.08, Math.min(fr.x - 0.2, o - 0.4)); return { x, cue: x }; }
    if (spot.past) { const g = thing(spot.past, fr, t), o = g.who ? S.fr[g.who].x : px(g.p), x = clamp(o + (fr.x < o ? 1 : -1) * 0.26, 0.06, 0.94); return { x, cue: x }; }
    if (spot.step) { const x = clamp(fr.x + (fr.face === 'left' ? -1 : 1) * spot.step * 0.15, 0.06, 0.94); return { x, cue: x }; }
    const x = fr.x < 0.5 ? 0.9 : 0.1; return { x, cue: x };
  }

  /* ---- finding who and what a line means ---- */
  function people(list, t) {
    const out = [];
    for (const w of list) {
      if (w[0] !== '@') { if (!out.includes(w)) out.push(w); continue; }
      let l = w === '@they' ? S.last : w === '@all' ? onStage() : onStage().filter((id) => !S.last.includes(id));
      if (!l.length) { if (w === '@they') { l = onStage().slice(0, 1); if (!l.length) stop('Who? Start the line with a name.', []); } else stop(w === '@all' ? 'There is nobody on stage yet.' : 'There is nobody else on stage.', []); }
      for (const id of l) if (!out.includes(id)) out.push(id);
    }
    return out;
  }
  /** A target -> { who } or { prop, p }. A friend who is not here yet walks in first; a thing that is not here yet was there all along. */
  function thing(r, fr, t, want = '') {
    if (r.who) {
      let id = r.who;
      if (id === '@it') { if (want !== 'who' && S.thing && S.thing.on) return { prop: S.thing.id, p: S.thing }; const h = fr.hold || present()[0]; if (want !== 'who' && h) return { prop: h.id, p: h }; id = '@other'; }
      if (id === '@other' || id === '@each') { const l = [S.other, ...S.recent].filter((q) => q && q !== fr.id && S.fr[q].on); const g = id === '@each' ? S.group.find((q) => q !== fr.id) : 0; id = g || l[0]; if (!id) stop('Who? There is nobody else on stage.', []); }
      if (id === '@self') id = fr.id; if (id === '@all') { id = onStage().find((q) => q !== fr.id); if (!id) stop('There is nobody else on stage.', []); }
      if (!S.fr[id].on) S.wait = Math.max(S.wait, bringIn(S.fr[id], t)); if (id !== fr.id) S.other = id; seen(id); return { who: id };
    }
    if (r.prop) { let p = find(r); if (!p) p = conjure(r.prop, fr, t); S.thing = p; return { prop: p.id, p }; }
    return stop('There is nothing like that here.', []);
  }
  function find(r) { const l = present(r.prop); if (r.n === -1) return l[l.length - 1]; if (r.n > 0) return l.find((p) => p.id === `${r.prop} ${r.n}`) || l[r.n - 1] || (r.n === 1 ? null : stop(`There is no ${r.n === 2 ? 'second' : 'other'} ${propName(r.prop)}.`, [`!a ${propName(r.prop)} appears`])); return (S.thing && S.thing.on && S.thing.type === r.prop && S.thing) || l[l.length - 1]; }
  function propSpot() { let best = 0.74, bd = -1; for (const x of [0.74, 0.26, 0.5, 0.9, 0.1, 0.62, 0.38]) { let d = 1; for (const p of present()) d = Math.min(d, Math.abs(px(p) - x)); for (const id of onStage()) d = Math.min(d, Math.abs(S.fr[id].x - x) + 0.03); d = Math.min(d, 0.22); if (d > bd + 1e-6) { bd = d; best = x; } } return best; }
  function newProp(type, x) { if (present().length >= STAGE.maxProps) stop(`The stage is full of things (${STAGE.maxProps} at most). Make something disappear first.`, present().slice(0, 2).map((p) => `!the ${propName(p.type)} disappears`)); const n = (S.count[type] = (S.count[type] || 0) + 1), p = { id: n > 1 ? `${type} ${n}` : type, type, x, on: true, by: null, words: '' }; S.props.push(p); return p; }
  /** Somebody uses a thing nobody has put there: it was there from the first frame, unless there was one and it is gone. */
  function conjure(type, fr, t) { const again = S.count[type] > 0, p = newProp(type, propSpot()); if (again) S.wait = Math.max(S.wait, emit('prop', { prop: p.id, type, do: 'appear', at: p.x, text: '', implicit: true }, t, len(0.5))); else emit('prop', { prop: p.id, type, do: 'here', at: p.x, text: '', implicit: true }, 0, 0); return p; }
  const drop = (fr, x) => { if (fr.hold) { fr.hold.by = null; if (x != null) fr.hold.x = x; fr.hold = null; } };

  /* ---- coming in ---- */
  const EDGE_PLACE = { left: 0.26, right: 0.74, top: 0.5, bottom: 0.5, 'top left': 0.26, 'top right': 0.74 };
  function enter(fr, o, t) {
    if (onStage().length >= STAGE.maxOnStage) stop(`The stage is full: ${STAGE.maxOnStage} friends at once. Somebody has to leave first.`, S.recent.slice(-2).reverse().map((id) => `!${who(id)} leaves`));
    t = free(fr, free(fr, t, 'mouth')); const gait = o.gait || 'walk'; let edge = o.from || '', x = null, cueTo;
    if (o.out) { const g = thing(o.out, fr, t); x = clamp(g.who ? S.fr[g.who].x : px(g.p), 0.05, 0.95); edge = 'bottom'; cueTo = x; t = Math.max(t, S.wait); }
    if (o.there && o.to) for (const r of [o.to.ref, o.to.of, ...(o.to.between || [])]) if (r && r.who && r.who[0] !== '@' && r.who !== fr.id && !S.fr[r.who].on) enter(S.fr[r.who], { poof: true, there: true, implicit: true }, 0);      // "X is next to Y": then Y is there too
    if (o.to) { const from = edge.includes('left') ? 0 : edge.includes('right') ? 1 : S.fr[onStage()[0]] ? (S.fr[onStage()[0]].x > 0.5 ? 0 : 1) : 0, w = where(o.to, fr, t, from); x = w.x; t = Math.max(t, S.wait); }
    if (!edge) { if (x != null) edge = x < 0.5 || (x === 0.5 && !taken(0.26, fr.id, 0.2)) ? 'left' : 'right'; else { let l = 0, r = 0; for (const id of onStage()) S.fr[id].x < 0.5 ? l++ : S.fr[id].x > 0.5 ? r++ : 0; edge = l > r ? 'right' : 'left'; } }
    if (x == null) x = freePlace(o.poof ? (o.from ? EDGE_PLACE[edge] : S.recent.length ? EDGE_PLACE[edge] : 0.5) : EDGE_PLACE[edge], fr.id);
    const side = edge === 'left' || edge === 'right', startX = edge === 'left' ? -OUT : 1 + OUT;
    const d = o.there ? 0 : o.poof ? DUR.poof : side ? (o.main ? mine : len)(Math.abs(x - startX) * TIME.cross[gait]) : (o.main ? mine : len)(edge === 'bottom' ? DUR.rise : DUR.fall);
    const f = { who: fr.id, from: edge, to: x, gait }; if (o.poof) f.poof = o.there ? 'there' : 'puff'; if (o.implicit) f.implicit = true;
    const end = emit('enter', f, t, d); Object.assign(fr, { on: true, x, face: edge.includes('left') ? 'right' : edge.includes('right') ? 'left' : x > 0.5 ? 'left' : 'right', post: 'up', hold: null, seat: null, loop: null, body: end, mouth: end, eyes: end });
    seen(fr.id); touch(fr.id); return end;
  }
  const bringIn = (fr, t) => enter(fr, { gait: 'walk', implicit: true }, t);
  const touch = (id) => { S.recent = [id, ...S.recent.filter((q) => q !== id)]; };
  /** Make sure they are here. -> when they are */
  const here = (fr, t) => { if (!fr.on) t = bringIn(fr, t); return t; };
  const move = (fr, x, cueTo, gait, t, main, extra) => { t = up(fr, free(fr, t)); const d = Math.abs(x - fr.x), dur = (main ? mine : len)(Math.max(0.25, d * TIME.cross[gait])); const end = emit('go', { who: fr.id, to: cueTo, gait, x, ...extra }, t, dur); if (d > 0.01) fr.face = x > fr.x ? 'right' : 'left'; fr.x = x; fr.body = end; return end; };
  /** Walk over to a target unless they are beside it. */
  function reach(fr, g, t) { const tx = g.who ? S.fr[g.who].x : px(g.p), d = Math.abs(fr.x - tx); if (d <= NEAR || (g.p && g.p.by === fr.id)) { t = up(fr, free(fr, t), !(g.p && fr.seat === g.p.id)); fr.face = tx > fr.x ? 'right' : tx < fr.x ? 'left' : fr.face; return t; } const w = beside(tx, fr.id, fr.x, g.p ? 0.14 : BESIDE); return move(fr, w, g.who ? { who: g.who } : { prop: g.prop }, 'walk', t, false, { implicit: true }); }
  /** Make sure they are holding it (whoever had it loses it). */
  function hold(fr, g, t) { if (fr.hold === g.p) return free(fr, t); if (!PROPS[g.p.type].hold) stop(`Nobody can carry the ${propName(g.p.type)}.`, []); if (fr.hold) { emit('throw', { who: fr.id, prop: fr.hold.id, at: clamp(fr.x + 0.06, 0.04, 0.96), putdown: true, implicit: true }, (t = up(fr, free(fr, t))), len(DUR.putdown)); t += len(DUR.putdown); fr.body = t; drop(fr, clamp(fr.x + 0.06, 0.04, 0.96)); } t = reach(fr, g, t); if (g.p.by) S.fr[g.p.by].hold = null; const end = emit('take', { who: fr.id, prop: g.prop }, t, len(DUR.take)); g.p.by = fr.id; fr.hold = g.p; fr.body = end; return end; }

  /** "X is on the left" before anything has taken any time: there when the film starts. Later on it is a puff. */
  const opening = (n, t) => !!n.here && t === 0 && S.now === 0;

  /* ---- one node, one friend, from time t -> when it is done (for the next line) ---- */
  function act(n, fr, t, k) {
    S.wait = t; let g, end;
    if (n.op === 'enter') { if (!fr.on || (n.poof && !fr.on)) return enter(fr, { ...n, main: true, there: opening(n, t) }, opening(n, t) ? 0 : t + k * TIME.beat); if (n.maybe) return n.to ? act({ op: 'go', to: n.to, gait: n.gait }, fr, t, k) : act({ op: 'go', to: { across: true }, gait: n.gait }, fr, t, k); if (n.here && n.to) return act({ op: 'go', to: n.to, gait: 'walk' }, fr, t, k); if (n.here) return t; stop(`${who(fr.id)} is already on stage.`, [`!${who(fr.id)} walks to the middle`, `!${who(fr.id)} runs off to the ${fr.x < 0.5 ? 'left' : 'right'}`]); }
    if (n.op === 'go' && !fr.on) { const to = n.to.across && n.vague ? null : n.to; if (!to || to.place || to.ref || to.side || to.between) { if (to && to.ref && !to.ref.us) { const g0 = thing(to.ref, fr, t); t = Math.max(t, S.wait); if (g0.who) return enter(fr, { gait: n.gait, to, main: true }, t); } return enter(fr, { gait: n.gait, to, main: true }, t); } }
    t = here(fr, t); S.wait = t; touch(fr.id);
    const target = (r, want) => { const q = thing(r, fr, t, want); t = Math.max(t, S.wait); return q; };
    const notSelf = (q, verb) => { if (q.who === fr.id) stop(`${who(fr.id)} cannot ${verb} themselves.`, []); return q; };
    switch (n.op) {
      case 'exit': {
        t = up(fr, free(fr, t)); const to = n.to || (fr.x < 0.5 ? 'left' : 'right'), side = to === 'left' || to === 'right' || to.includes(' '), edge = side && to.includes(' ') ? to : to;
        const d = n.poof ? DUR.poof : side ? mine(Math.abs(fr.x - (to.includes('left') ? -OUT : 1 + OUT)) * TIME.cross[n.gait]) : mine(DUR.rise), f = { who: fr.id, to: edge, gait: n.gait }; if (n.poof) f.poof = 'puff';
        end = emit('exit', f, t, d); if (fr.hold) { fr.hold.on = false; fr.hold.by = null; fr.hold = null; } fr.on = false; fr.body = end; if (S.other === fr.id) S.other = null; S.recent = S.recent.filter((q) => q !== fr.id); return end;
      }
      case 'go': {
        if (n.to.around) { const a = fr.x, b = a < 0.5 ? 0.9 : 0.1; const m = move(fr, b, b, n.gait, t, false); return move(fr, a, a, n.gait, m, false); }
        const w = where(n.to, fr, t); t = Math.max(t, S.wait); return move(fr, w.x, w.cue, n.gait, t, true);
      }
      case 'turn': {
        let f = n.face, face = f; if (f === 'around') face = { left: 'right', right: 'left', front: 'back', back: 'front' }[fr.face];
        else if (f.away) { g = target(f.away); face = (g.who ? S.fr[g.who].x : px(g.p)) > fr.x ? 'left' : 'right'; } else if (f.poop) { face = (S.poops[S.poops.length - 1] ?? 0.5) > fr.x ? 'right' : 'left'; } else if (typeof f === 'object') { g = target(f); fr.face = (g.who ? S.fr[g.who].x : px(g.p)) > fr.x ? 'right' : 'left'; face = g.who ? { who: g.who } : { prop: g.prop }; }
        t = up(fr, free(fr, t), false); if (typeof face === 'string') fr.face = face; return (fr.body = emit('turn', { who: fr.id, face }, t, mine(DUR.turn)));
      }
      case 'look': {
        let at = n.at; if (at === 'away') at = fr.face === 'left' ? 'right' : 'left'; else if (at.poop) { const p = S.poops[S.poops.length - 1]; at = p == null || Math.abs(p - fr.x) < 0.06 ? 'down' : p > fr.x ? 'right' : 'left'; } else if (typeof at === 'object') { g = target(at); at = g.who ? { who: g.who } : { prop: g.prop }; if (g.who === fr.id) at = 'down'; }
        t = free(fr, t, 'eyes'); return (fr.eyes = emit('look', { who: fr.id, at }, t, mine(DUR.look)));
      }
      case 'act': {
        const A = ACTS[n.act]; let tg = null; if (n.target) { if (n.target.poop) { const p = S.poops[S.poops.length - 1]; if (p != null && Math.abs(p - fr.x) > 0.16 && n.act === 'sniff') t = move(fr, beside(p, fr.id, fr.x, 0.11), beside(p, fr.id, fr.x, 0.11), 'walk', t, false, { implicit: true }); } else { g = target(n.target); if (g.who !== fr.id) tg = g.who ? { who: g.who } : { prop: g.prop }; } }
        t = free(fr, t); const rising = n.act === 'getup' || n.act === 'wake' || n.act === 'stand', sitting = fr.post === 'sit' && !/^(jump|spin|bow|dance|twerk|wiggle|moonwalk|worm)$/.test(n.act);
        if (rising) cut(fr, t); else if (n.act === 'sleep' && fr.post !== 'up') cut(fr, t); else t = up(fr, t, !sitting);
        const times = own ? 1 : Math.max(1, S.times), c = { who: fr.id, act: n.act, target: tg, times };
        end = emit('act', c, t, own ? snap(own) : len(A.dur * times)); if (A.loop && !own && times === 1) fr.loop = cues[cues.length - 1]; if (rising) { fr.post = 'up'; fr.seat = null; } else if (A.stays) fr.post = A.stays; if (n.act === 'faint') { drop(fr, fr.x + 0.07); fr.seat = null; } return (fr.body = end);
      }
      case 'poop': {
        let on = null, dir = n.dir || 'down', x;
        if (n.on) {
          if (n.on.poop) { const p = S.poops[S.poops.length - 1]; if (p != null && Math.abs(p - fr.x) > 0.16) { const w = beside(p, fr.id, fr.x, 0.09); t = move(fr, w, w, 'walk', t, false, { implicit: true }); } }
          else { g = notSelf(target(n.on), 'poop on'); const toilet = g.p && PROPS[g.p.type].sit; t = reach(fr, g, t); if (toilet && fr.seat !== g.prop) { fr.body = t = emit('sit', { who: fr.id, on: { prop: g.prop }, implicit: true }, t, len(DUR.sit)); fr.seat = g.prop; fr.post = 'sit'; fr.x = px(g.p); } x = g.who ? S.fr[g.who].x : px(g.p); on = g.who ? { who: g.who } : { prop: g.prop }; dir = Math.abs(x - fr.x) < 0.03 ? 'down' : x > fr.x ? 'right' : 'left'; }
        } else if (fr.seat && !n.dir) on = { prop: fr.seat };
        t = up(fr, free(fr, t), false); end = emit('poop', { who: fr.id, poop: n.poop, dir, on }, t, mine(POOPS[n.poop].dur)); S.poops.push(x ?? clamp(fr.x + (dir === 'left' ? -0.12 : dir === 'right' ? 0.12 : 0), 0.04, 0.96)); return (fr.body = end);
      }
      case 'say': {
        let to; if (n.to && !n.to.us && !n.to.poop) { g = target(n.to); if (g.who !== fr.id) to = g.who ? { who: g.who } : { prop: g.prop }; }
        t = free(fr, t, 'mouth'); if (!speaking) { t = Math.max(t, fr.body); if (n.how !== 'think') cut(fr, t); } const d = own ? snap(own) : len(readTime(n.text)), f = { who: fr.id, how: n.how, text: n.text }; if (to) { f.to = to; emit('look', { who: fr.id, at: to, implicit: true }, t, DUR.look); }
        if (n.how !== 'think' && fr.post === 'sleep') fr.post = 'down'; return (fr.mouth = emit('say', f, t, d));
      }
      case 'take': g = target(n.prop); if (!g.p) stop('Friends are too heavy to pick up.', []); if (fr.hold === g.p) return free(fr, t); return hold(fr, g, t);
      case 'putdown': { g = target(n.prop); if (!g.p) stop('Only things can be put down.', []); t = up(fr, hold(fr, g, t), false); const x = clamp(fr.x + (fr.face === 'left' ? -0.06 : 0.06), 0.04, 0.96); drop(fr, x); return (fr.body = emit('throw', { who: fr.id, prop: g.prop, at: x, putdown: true }, t, mine(DUR.putdown))); }
      case 'eat': {
        if (n.prop) g = target(n.prop); else { const p = fr.hold && PROPS[fr.hold.type].eat ? fr.hold : present().find((q) => PROPS[q.type].eat && !q.by); if (!p) stop('Eats what?', [`!${who(fr.id)} eats the chili`, `!${who(fr.id)} eats the donut`, `!${who(fr.id)} eats the beans`]); g = { prop: p.id, p }; S.thing = p; }
        if (!g.p) stop('Friends do not eat friends.', []); if (!PROPS[g.p.type].eat) stop(`Nobody can eat the ${propName(g.p.type)}.`, []); t = up(fr, reach(fr, g, t), false); if (g.p.by) { S.fr[g.p.by].hold = null; g.p.by = null; } g.p.on = false; return (fr.body = emit('eat', { who: fr.id, prop: g.prop }, t, mine(DUR.eat)));
      }
      case 'give': { const p = target(n.prop); if (!p.p) stop('Only things can be given.', []); g = notSelf(target(n.to, 'who'), 'give things to'); if (!g.who) stop('To who?', []); t = hold(fr, p, t); t = reach(fr, g, t); const b = S.fr[g.who]; t = free(b, t); drop(b, clamp(b.x + 0.07, 0.04, 0.96)); end = emit('give', { who: fr.id, prop: p.prop, to: { who: g.who } }, t, mine(DUR.give)); fr.hold = null; p.p.by = g.who; b.hold = p.p; b.body = Math.max(b.body, end); S.thing = p.p; return (fr.body = end); }
      case 'throw': {
        const p = target(n.prop); if (!p.p) stop('Friends are too heavy to throw.', []); t = hold(fr, p, t); let at, x;
        if (n.at && n.at.ref) { if (n.at.ref.poop) at = x = S.poops[S.poops.length - 1] ?? 0.5; else { g = notSelf(target(n.at.ref), 'throw things at'); x = g.who ? S.fr[g.who].x : px(g.p); at = g.who ? { who: g.who } : { prop: g.prop }; } } else if (n.at && n.at.place) at = x = placeX(n.at.place); else if (n.at) { const w = where(n.at, fr, t); at = x = w.x; } else at = x = fr.face === 'left' ? Math.max(0.05, fr.x - 0.4) : Math.min(0.95, fr.x + 0.4);
        t = up(fr, free(fr, t), false); drop(fr, clamp(x + (x > fr.x ? 0.05 : -0.05), 0.04, 0.96)); S.thing = p.p; if (Math.abs(x - fr.x) > 0.02) fr.face = x > fr.x ? 'right' : 'left'; return (fr.body = emit('throw', { who: fr.id, prop: p.prop, at }, t, mine(DUR.throw)));
      }
      case 'sit': {
        if (!n.on) { t = free(fr, t); if (fr.post === 'sit') return t; t = up(fr, t); fr.post = 'sit'; return (fr.body = emit('sit', { who: fr.id, on: null }, t, mine(DUR.sit))); }
        g = target(n.on); if (!g.p || !PROPS[g.p.type].sit) stop('Nobody can sit on that.', []); if (fr.seat === g.prop) return free(fr, t); t = up(fr, reach(fr, g, t)); fr.seat = g.prop; fr.post = 'sit'; fr.x = px(g.p); return (fr.body = emit('sit', { who: fr.id, on: { prop: g.prop } }, t, mine(DUR.sit)));
      }
      case 'touch': { if (n.using) { const p = target(n.using); if (p.p) t = hold(fr, p, t); } g = notSelf(target(n.target, 'who'), n.how); if (!g.who) stop('It has to be a friend.', []); t = up(fr, reach(fr, g, t)); t = Math.max(t, n.how === 'hug' ? S.fr[g.who].body : 0); const f = { who: fr.id, how: n.how, target: { who: g.who } }; if (n.how === 'bonk' && fr.hold) f.with = { prop: fr.hold.id }; end = emit('touch', f, t, mine(DUR[n.how])); if (n.how === 'hug') S.fr[g.who].body = Math.max(S.fr[g.who].body, end); return (fr.body = end); }
      case 'slip': { t = up(fr, free(fr, t)); let x = null; if (n.on) { g = target(n.on); x = px(g.p); } else for (const p of S.poops) if (x == null || Math.abs(p - fr.x) < Math.abs(x - fr.x)) x = p; if (x != null && Math.abs(x - fr.x) > 0.04) t = move(fr, x, x, 'walk', t, false, { implicit: true }); drop(fr, clamp(fr.x + 0.12, 0.04, 0.96)); fr.post = 'down'; return (fr.body = emit('slip', { who: fr.id }, t, mine(DUR.slip))); }
    }
    return t;
  }

  /* ---- things that are not friends ---- */
  function other(n, t) {
    switch (n.op) {
      case 'wait': return emit('wait', {}, t, snap(n.dur));
      case 'card': return emit('card', { how: n.how, text: n.text }, t, own ? snap(own) : n.how === 'title' ? DUR.title : readTime(n.text));
      case 'sound': return emit('sound', { name: n.name }, t, own ? snap(own) : LONG_SOUND[n.name] || DUR.sound);
      case 'camera': {
        let on = null; const dummy = { id: '', x: 0.5, on: true, hold: null }; S.wait = t;
        if (n.on && n.move !== 'shake') { if (n.on.place) on = placeX(n.on.place); else if (n.on.ref.poop) on = S.poops[S.poops.length - 1] ?? 0.5; else if (n.on.ref.us) on = null; else if (n.on.ref.who === '@all') { n = { ...n, move: 'wide' }; } else { const g = thing(n.on.ref.who === '@it' && !S.thing ? { who: '@other' } : n.on.ref, dummy, t); t = Math.max(t, S.wait); on = g.who ? { who: g.who } : { prop: g.prop }; } }
        else if (n.move === 'push' && S.recent[0]) on = { who: S.recent[0] };
        const m = n.move, near = n.near > 0 ? CAMERA.near : n.near < 0 ? 1.3 : CAMERA.push; let z = S.zoom;
        if (m === 'cut' || m === 'push') z = near; else if (m === 'pull') z = Math.max(1, S.zoom / 1.6); else if (m === 'wide') { z = 1; on = null; } else if (m === 'pan') z = Math.max(1.4, S.zoom); else if (m === 'follow') z = Math.max(1.35, S.zoom);
        S.zoom = z = +z.toFixed(2); if (S.follow && m !== 'shake') { S.follow.dur = Math.max(GRID, t - S.follow.t0); S.follow = null; }
        const end = emit('camera', { move: m, on, zoom: z }, t, mine(CAM[m])); if (m === 'follow') S.follow = cues[cues.length - 1]; return end;
      }
      case 'prop': {
        const r = n.ref; if (!r.prop) stop('What is that?', []); const old = r.fresh ? null : find(r), dummy = { id: '', x: 0.5, on: true, hold: null, face: 'right' }; let p;
        if (n.do === 'vanish') { if (!old) stop(`There is no ${propName(r.prop)} on the stage.`, [`!a ${propName(r.prop)} appears`]); if (old.by) { S.fr[old.by].hold = null; old.by = null; } for (const id of onStage()) if (S.fr[id].seat === old.id) { S.fr[id].seat = null; S.fr[id].post = 'down'; } old.on = false; return emit('prop', { prop: old.id, type: old.type, do: 'vanish', at: old.x, text: '' }, t, len(0.5)); }
        if (n.words && !n.do && old) { old.words = n.text; S.thing = old; return emit('prop', { prop: old.id, type: old.type, do: 'appear', at: old.x, text: n.text, words: true }, t, readTime(n.text)); }      // new words on the same sign
        if (old && n.do && !r.fresh && (n.do === 'here' || n.do === 'appear') ) { if (n.at) { S.wait = t; } S.thing = old; if (!n.words) { if (n.do === 'here' && !n.at) return t; stop(`The ${propName(r.prop)} is already there.`, [`!another ${propName(r.prop)} appears`, `!the ${propName(r.prop)} disappears`]); } }
        S.wait = t; let x = null; if (n.at) { x = n.at.ref && n.at.ref.prop === r.prop ? null : where(n.at, dummy, t).x; if (n.at.place) x = placeX(n.at.place); t = Math.max(t, S.wait); } if (x == null) x = propSpot();
        const how = n.do || 'appear'; p = newProp(r.prop, x); p.words = n.text || ''; S.thing = p;
        const end = how === 'here' ? emit('prop', { prop: p.id, type: p.type, do: 'here', at: x, text: p.words }, 0, 0) : emit('prop', { prop: p.id, type: p.type, do: how, at: x, text: p.words }, t, len(p.words ? readTime(p.words) : how === 'drop' ? 1 : 0.5)); return how === 'here' ? t : end;
      }
    }
    return t;
  }

  /* ---- every line ---- */
  const out = { set: '', music: '', title: '' };
  for (const p of parsed) {
    const row = { n: p.n, text: p.text, kind: p.kind, error: p.error || '', fix: p.fix || [], t0: -1, dur: 0, cues: [] }; L = { n: p.n, list: [] };
    snaps.push({ on: S.recent.slice(), props: present().map((q) => ({ id: q.id, type: q.type, by: q.by })), last: S.last.slice(), poop: S.poops.length > 0, cast: cast.slice(), set: out.set, music: out.music, cued: cues.length > 0, begun: S.now > 0, low: ANIMAL_IDS.filter((id) => S.fr[id].on && /^(down|sleep|sit)$/.test(S.fr[id].post)) });
    lines.push(row);
    if (p.kind === 'setup') {
      for (const n of p.nodes) {
        if (n.op === 'name') { seen(n.id); continue; } const k = n.op, v = n[k];
        if (out[k] && out[k] !== v) { row.kind = 'error'; row.error = k === 'set' ? `One film, one set. This one is ${inSet(out.set)}.` : `One film, one tune. This one has "${out.music}".`; row.fix = k === 'set' ? [`caption: Meanwhile, ${inSet(v)}`] : []; } else out[k] = v;
      }
      continue;
    }
    if (p.kind !== 'cue') continue;
    const keep = save(S), nCues = cues.length, nCast = cast.length, start = p.together ? S.prev : S.now;
    scale = p.speed < 0 ? TIME.slowly : p.speed > 0 ? TIME.quickly : 1; own = p.dur || 0; speaking = p.together || p.nodes.some((n) => n.with);
    try {
      let t = start, from = start, end = start, rest = null; const reps = p.times > 1 && !p.nodes.some((n) => n.op === 'act') ? p.times : 1; S.times = p.times || 1;
      for (let r = 0; r < reps; r++) for (const n of p.nodes) {
        const t0 = n.with ? from : r || n !== p.nodes[0] ? end : start; from = t0; let e = t0;
        if (n.who) { const others = n.who[0] === '@others', group = others && rest ? rest : people(n.who, t0); if (others) rest = group; S.group = group;      // "everybody else" is the same friends to the end of the line
          if (n.op === 'touch' && n.target.who === '@each') { if (group.length < 2) stop('It takes two.', []); e = act({ ...n, target: { who: group[1] } }, S.fr[group[0]], t0, 0); } else group.forEach((id, k) => { seen(id); e = Math.max(e, act(n, S.fr[id], t0, k)); }); S.last = group; }
        else e = Math.max(e, other(n, t0));
        if (n.op === 'card' && n.how === 'title' && !out.title) out.title = n.text; end = Math.max(end, e);
      }
      t = end; const only0 = L.list.length && L.list.every((c) => c.kind === 'prop' && c.do === 'here');
      row.t0 = only0 ? 0 : start; row.dur = only0 ? 0 : t - start; row.list = L.list; if (!only0) S.prev = start; S.now = Math.max(S.now, t);
    } catch (err) {
      restore(S, keep, cues); cues.length = nCues; cast.length = nCast; for (const [c, d] of keep.durs) c.dur = d; row.kind = 'error'; row.t0 = -1; row.dur = 0; delete row.list;
      if (err instanceof Stop) { row.error = err.error; row.fix = err.fix.map((f) => f.replace(/^!/, p.together ? 'meanwhile ' : '')); } else { row.error = 'The studio could not work out how to do this.'; row.crash = String((err && err.stack) || err); }
    }
  }
  snaps.push({ on: S.recent.slice(), props: present().map((q) => ({ id: q.id, type: q.type, by: q.by })), last: S.last.slice(), poop: S.poops.length > 0, cast: cast.slice(), set: out.set, music: out.music, cued: cues.length > 0, begun: S.now > 0, low: ANIMAL_IDS.filter((id) => S.fr[id].on && /^(down|sleep|sit)$/.test(S.fr[id].post)) });

  /* ---- the end: what is still going on goes on, everything in order ---- */
  let end = S.now; for (const c of cues) end = Math.max(end, c.t0 + c.dur); const duration = end + 1;
  for (const id of ANIMAL_IDS) if (S.fr[id].loop) S.fr[id].loop.dur = duration - S.fr[id].loop.t0; if (S.follow) S.follow.dur = Math.max(GRID, duration - S.follow.t0);
  const rank = (c) => (c.kind === 'prop' && c.do === 'here' ? 0 : c.poof === 'there' ? 1 : 2);
  cues.forEach((c, i) => { c.i = i; }); cues.sort((a, b) => a.t0 - b.t0 || rank(a) - rank(b) || a.i - b.i); cues.forEach((c, i) => { c.i = i; });
  for (const r of lines) if (r.list) { r.cues = r.list.map((c) => c.i).sort((a, b) => a - b); delete r.list; }
  return { ok: lines.every((l) => l.kind !== 'error'), lines, cues, duration, cast: cast.map((id) => ({ id, name: who(id) })), set: out.set || 'bathroom', music: out.music || 'none', title: out.title, tooLong: duration > TIME.maxFilm, snaps };
}

/* A line that turns out to be impossible leaves no trace: the account is put back as it was before it. */
function save(S) {
  const props = S.props.map((p) => ({ ...p })), fr = {}; for (const id in S.fr) fr[id] = { ...S.fr[id] };
  const durs = []; for (const id in S.fr) if (S.fr[id].loop) durs.push([S.fr[id].loop, S.fr[id].loop.dur]); if (S.follow) durs.push([S.follow, S.follow.dur]);
  return { S: { ...S, fr: undefined, props: undefined, poops: S.poops.slice(), recent: S.recent.slice(), last: S.last.slice(), count: { ...S.count } }, props, fr, durs, refs: S.props.slice() };
}
function restore(S, k) {
  const { fr, props } = S; Object.assign(S, k.S); S.fr = fr; S.props = props; props.length = k.refs.length; k.refs.forEach((p, i) => { props[i] = p; Object.assign(p, k.props[i]); }); for (const id in fr) Object.assign(fr[id], k.fr[id]);
}
