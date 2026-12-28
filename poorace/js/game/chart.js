// The Runs: the track of a song. defaultTrack (a believable song when the audio module has none), solve (can it be run by half-beat
// presses?) and buildChart. A chart is written as the steps of an ideal runner: phrases of 8 beats, each with a figure (a zig-zag, a slalom,
// jumps, a weave), on the hits of the tune. A part of the song that comes back brings its figure back, mirrored the second time.
// ROUND 2 (CONTRACT.md 9.1, 9.2, 9.5): fewer hits, each easier to read. Hits stand on whole beats; a half-beat is only ever the second of a PAIR (two lane changes the same
// way, or a lane change and a jump). Some hits are things that move (a flyer, a roller, a jet): the first of each kind stands alone. `deal` says what everything looks like.
import { RACE, SONGS, THINGS, LOOKS } from '../core/catalog.js';
import { CHART } from './tune.js';
import { seeded, rand, randInt, hash } from './rng.js';

const SNACKS = ['beans', 'chili', 'donut'], LANES = [0, 1, 2];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (r, e) => r[0] + (r[1] - r[0]) * e;

/* ------------------------------------------------------------------ a song when there is none */
const BEATS = {      // how hard each half-beat of two bars hits
  intro:  [1, .1, .5, .1, .8, .1, .5, .2, .9, .1, .5, .1, .8, .1, .6, .3],
  verse:  [1, .2, .6, .3, .8, .2, .6, .5, .9, .2, .7, .3, .8, .5, .6, .3],
  chorus: [1, .4, .7, .6, .9, .3, .8, .7, 1, .6, .7, .3, .9, .7, .8, .6],
  break:  [1, .1, .2, .1, .4, .1, .2, .1, .7, .1, .2, .1, .5, .1, .4, .5],
  finale: [1, .5, .8, .6, .9, .6, .8, .5, 1, .5, .8, .7, 1, .7, .9, .7],
};
const ENERGY = { intro: 0.3, verse: 0.5, chorus: 0.8, break: 0.25, finale: 1 };
const FORM = [['intro', 0.14], ['verse', 0.36], ['chorus', 0.55], ['break', 0.62], ['verse', 0.76], ['finale', 1]];
export function defaultTrack(songId) {
  const id = SONGS[songId] ? songId : Object.keys(SONGS)[0], S = SONGS[id], sections = [], accents = [];
  let from = 0;
  for (const [name, f] of FORM) { const to = f === 1 ? S.beats : Math.round(S.beats * f / 8) * 8; if (to > from) sections.push({ from, to, energy: ENERGY[name], name }); from = to; }
  for (const s of sections) for (let i = s.from * 2; i < s.to * 2; i++) accents.push(+(BEATS[s.name][i % 16] * (0.6 + 0.4 * s.energy)).toFixed(3));
  return { id, bpm: S.bpm, beats: S.beats, accents, sections };
}

/* ------------------------------------------------------------------ the solver */
/** The last beat of a thing: a jet lies along its lane, everything else is at one place. */
export const endOf = (t) => (t.kind === 'jet' ? t.beat + (t.len || THINGS.jet.len[0]) : t.beat);
/** Does t shut (or fill) this lane at this beat? */
export const covers = (t, beat, lane) => (t.lane < 0 || lane < 0 || t.lane === lane) && t.beat <= beat && endOf(t) >= beat;
/** What stands in each lane at each half-beat: 0 nothing, 1 can be jumped, 2 cannot. How fast a thing closes does not matter: it is met at its beat. */
export function grid(things, slots) {
  const g = new Uint8Array((slots + 2) * 3);
  for (const t of things) {
    const s = Math.round(t.beat * 2), e = Math.min(slots, Math.round(endOf(t) * 2)); if (t.kind === 'snack' || e < 0 || s > slots || (t.state && t.state !== 'there')) continue;
    const v = THINGS[t.kind].jump ? 1 : 2; for (let k = Math.max(0, s); k <= e; k++) for (const l of t.lane < 0 ? LANES : [t.lane]) g[k * 3 + l] = Math.max(g[k * 3 + l], v);
  }
  return g;
}
// Presses only on half-beats, one at a time, `rest` half-beats apart at least, none in the air (stricter than the game, which allows a lane
// change up there). A lane change at s is in the new lane at s + 1; a jump at s clears s + 1 and is over by s + 2. A state: lane, half-beats still
// busy (0..2). grace: half-beats from the start in which nothing hurts. Returns { ok, at (how far it got), presses: [{ beat, key }] }.
export function solve(things, { from = 0, to, lane = RACE.startLane, rest = 1, grace = 0, end = 0 } = {}) {
  const a = Math.round(from * 2), z = Math.round((to == null ? Math.max(0, ...things.map((t) => t.beat)) + 1 : to) * 2), g = grid(things, z), n = z - a;
  const back = new Int16Array((n + 1) * 9).fill(-1), W = Math.max(1, rest);
  back[lane * 3] = 0; let at = 0;
  for (let i = 0; i < n; i++) {
    let any = false;
    for (let k = 0; k < 9; k++) {                 // k = lane * 3 + busy; the quiet ones first
      if (back[i * 9 + k] < 0) continue;
      const l = (k / 3) | 0, busy = k % 3, free = i + 1 <= grace;
      for (let act = 0; act < (busy ? 1 : 4); act++) {          // nothing, up, down, jump
        const l2 = act === 1 ? l - 1 : act === 2 ? l + 1 : l; if (l2 < 0 || l2 > 2) continue;
        const c = g[(a + i + 1) * 3 + l2]; if (c && !free && !(c === 1 && act === 3)) continue;
        const b2 = act === 0 ? Math.max(0, busy - 1) : act === 3 ? Math.max(1, W - 1) : W - 1, j = (i + 1) * 9 + l2 * 3 + b2;
        if (back[j] < 0) back[j] = k * 4 + act;
        any = true;
      }
    }
    if (!any) break;
    at = i + 1;
  }
  const presses = [];
  if (at === n && !end) { let k = 0; while (back[n * 9 + k] < 0) k++; for (let i = n; i > 0; i--) { const v = back[i * 9 + k]; if (v % 4) presses.push({ beat: (a + i - 1) / 2, key: ['', 'up', 'down', 'jump'][v % 4] }); k = v >> 2; } presses.reverse(); }
  return { ok: at === n, at: (a + at) / 2, presses };
}

/* ------------------------------------------------------------------ what everything looks like */
// More of what belongs to the place, never the same look twice running for a kind, and none more than a third of its kind (a jet has only two looks: turn about).
const LEAN = {
  garden:   { block: ['cactus', 'cactus', 'basket'], low: ['peel', 'duck'], wall: ['hose', 'hose'], flyer: ['pigeon', 'plane'], roller: ['ball'], jet: ['pipe'] },
  bathroom: { block: ['mop', 'sign', 'basket'], low: ['soap', 'duck'], wall: ['ducks', 'tape'], flyer: ['plane'], roller: ['roll'], jet: ['pipe'] },
  kitchen:  { block: ['mop', 'basket', 'sign'], low: ['peel', 'soap'], wall: ['tape', 'pipe'], flyer: ['plane'], roller: ['vac'], jet: ['pipe'] },
  sewer:    { block: ['barrel', 'barrel', 'mop'], low: ['brush', 'plunger'], wall: ['pipe', 'tape'], flyer: ['brush'], roller: ['vac', 'ball'], jet: ['drain'] },
};
export function deal(things, theme, rng) {
  const by = {};
  for (const t of things) {
    const names = LOOKS[t.kind] || ['?'], n = names.length; if (n < 2) { t.look = 0; continue; }
    const m = by[t.kind] || (by[t.kind] = { n: 0, last: -1, had: names.map(() => 0) }), lean = (LEAN[theme] || {})[t.kind] || [], cap = Math.floor(m.n / Math.min(3, n)) + 1;
    const w = names.map((name, i) => (i === m.last || m.had[i] >= cap ? 0 : m.n === 0 && n === 2 ? (lean.includes(name) ? 1 : 0) : 1 + 1.6 * lean.filter((x) => x === name).length));
    let u = rand(rng) * w.reduce((a, b) => a + b, 0), i = 0; while (i < n - 1 && (u -= w[i]) >= 0) i++; while (!w[i]) i = (i + n - 1) % n;
    t.look = i; m.last = i; m.had[i]++; m.n++;
  }
  return things;
}

/* ------------------------------------------------------------------ the chart */
// What an ideal runner does at each hit, over and over: M a lane change, J a low in the lane, W a wall. go: which way the lane changes run.
const FIGURES = {
  zigzag: { k: 'MMMM', go: 'flip' }, slalom: { k: 'MMMM', go: 'sweep' }, weave: { k: 'MJ', go: 'sweep' }, twostep: { k: 'MMJ', go: 'flip' },
  hops: { k: 'JJM', go: 'sweep' }, walls: { k: 'WMM', go: 'flip' }, drum: { k: 'WMJM', go: 'sweep' },
};
const QUIET = [null, ['slalom', 'weave', 'walls'], ['zigzag', 'weave', 'hops', 'walls'], ['zigzag', 'weave', 'walls', 'twostep']];
const LOUD = [null, ['zigzag', 'twostep', 'walls'], ['slalom', 'twostep', 'drum', 'zigzag'], ['slalom', 'drum', 'weave', 'twostep', 'hops']];
const MOVERS = ['flyer', 'roller', 'jet'];

/** extra: beats of track past the song's own finish line (the race keeps some in hand); they follow the song's last 32 beats again. */
export function buildChart(track, { level, seed = 1, extra = 0 } = {}) {
  const T = track && track.beats > 0 ? track : defaultTrack(track && track.id), S = SONGS[T.id];
  const L = clamp(Math.round(level || (S && S.level) || 1), 1, 3), K = CHART[L], rng = seeded(seed, L, hash(T.id));
  const end = T.beats - RACE.finishTail, last = end + extra - 3, fold = (q) => { while (q >= end) q -= 32; return q; }, out = [], acc = Array.isArray(T.accents) ? T.accents : [], secs = Array.isArray(T.sections) ? T.sections : [];
  let id = 1, lane = RACE.startLane, dir = rand(rng) < 0.5 ? -1 : 1, hit = -9, wall = -9, spray = null;      // hit, wall: where the last thing, the last wall was; spray: the last jet
  const accent = (s) => { s = fold(s / 2) * 2; const v = +acc[s]; return v >= 0 ? v : s % 8 === 0 ? 1 : s % 2 === 0 ? 0.6 : 0.2; };
  const put = (beat, l, kind, more) => { const e = beat + ((more && more.len) || 0); if (e > last || out.some((t) => t.beat <= e && endOf(t) >= beat && (t.lane === l || t.lane < 0 || l < 0))) return false; out.push({ id: id++, beat, lane: l, kind, ...more }); return true; };
  const section = (b) => (b = fold(b), 0) || secs.find((s) => b >= s.from && b < s.to) || { energy: 0.5, name: 'song' };
  const paths = [];                              // [beat, lane]: where the ideal runner is from then on
  const wet = (beat, l) => spray && spray.lane === l && beat <= endOf(spray), free = (beat, l) => l >= 0 && l <= 2 && !wet(beat, l);
  /** Something where they are that has to be left; go: 'flip' to and fro, 'sweep' across and back. The third lane, or -1 if there is nowhere to go. */
  const move = (beat, go, kind = 'block', more) => {
    if (!free(beat, lane + dir)) dir = -dir; if (!free(beat, lane + dir)) return -1;
    if (!put(beat, lane, kind, more)) return -1; const was = lane; lane += dir; if (go === 'flip') dir = -dir; paths.push([beat - 0.5, lane]); return 3 - was - lane;
  };
  // where there is something to do. Never more than K.cap of them in 8 beats, never more than three in two
  const busy = [], fits = (q) => {
    if (busy.includes(q)) return true; const h = [...busy.filter((x) => Math.abs(x - q) <= 8), q].sort((x, y) => x - y);
    for (let i = 0; i < h.length; i++) { if (h[i + 3] - h[i] <= 2) return false; if (h[i + K.cap] - h[i] < 8) return false; } return true;
  };
  const note = (q) => { if (!busy.includes(q)) busy.push(q); };

  /* the first lessons, one thing at a time */
  let b = RACE.lead;
  move(b, 'sweep'); note(b); b += K.teach; if (L === 1) { move(b, 'flip'); note(b); b += K.teach; }
  put(b, lane, 'low'); note(b); b += K.teach;
  put(b, -1, 'wall'); note(b); hit = wall = b; b += K.teach;
  const first = pickSnack(); for (let i = 0; i < 3; i++) put(b + i * (L === 1 ? 1 : 0.5), lane, 'snack', { snack: first });
  b += 4; if (b % 8) { move(b, 'sweep'); note(b); hit = b; } b = Math.ceil(b / 8) * 8;
  function pickSnack() { return SNACKS[randInt(rng, 3)]; }

  /* the phrases */
  const seen = {}, made = { flyer: 0, roller: 0, jet: 0 }, luck = seeded(seed, L, 311), from = K.from < 1 ? end * K.from : K.from; let phrase = 0, moving = -1, owed = 0;
  for (; b < last; b += 8, phrase++) {
    const sec = section(b + 2), e = clamp(+sec.energy || 0, 0, 1), key = String(sec.name).replace(/ again$/, ''), turn = (seen[key] = (seen[key] == null ? -1 : seen[key]) + 1);
    const tune = seeded(seed, L, hash(key), turn >> 1), list = (e >= 0.65 ? LOUD : QUIET)[L], F = FIGURES[list[(randInt(tune, list.length) + (turn >> 1)) % list.length]];
    const gap = e >= K.loud ? K.gap[1] : K.gap[0], pairs = e >= K.half && b >= K.halfFrom ? Math.floor(K.pairs + rand(tune)) : 0, want = Math.floor(mix(K.each, e) + rand(tune));
    if (turn & 1) dir = -dir;                    // the answer: the same figure the other way
    // the hits: the hardest accents of these 8 beats, far enough apart. The last beat of a phrase is a breath
    const can = [];
    for (let i = 0; i < 7; i++) { const q = b + i; if (q > last) break; can.push([accent(q * 2) + (i % 2 ? 0 : 0.15) + rand(tune) * 0.2, q]); }
    can.sort((x, y) => y[0] - x[0] || x[1] - y[1]);
    const hits = [], add = (q, k) => { hits.push({ q, k }); note(q); };
    /* what moves: first of all, the rest fits in round it */
    if (b >= from) moving++;
    const lesson = moving >= 0 ? K.lessons[moving] : null;
    if (lesson && b + 5 < last) { add(b + 2, lesson); owed = Math.max(-0.5, owed - 1); }
    else if (moving >= 0) {
      owed += want * K.moving; let kinds = MOVERS.filter((k) => made[k] && (K.only == null || k === K.only)).sort((x, y) => made[x] - made[y] + (rand(luck) - 0.5) * 1.5);
      for (let n = 0; owed >= 1 && n < 2 && kinds.length; n++) {
        const k = kinds.shift(), room = k === 'flyer' ? 2 : 1, spot = can.find(([, q]) => q > b && q - hit >= room && (k !== 'roller' || q - wall > 2) && hits.every((h) => Math.abs(h.q - q) >= 3) && fits(q)); if (!spot) continue;
        add(spot[1], k); owed--;
      }
    }
    for (const [, q] of can) {
      if (hits.length >= want - pairs) break; if (q - hit < gap || !fits(q) || (lesson && q < b + 4)) continue;
      if (hits.every((h) => Math.abs(h.q - q) >= (h.k === 'flyer' ? 2 : Math.max(1, gap)))) add(q, null);
    }
    hits.sort((x, y) => x.q - y.q);
    /* pairs: a second one half a beat after some of them */
    if (pairs) {
      const two = hits.map((h, i) => [h, i]).filter(([h, i]) => !h.k && h.q + 0.5 <= last && (i + 1 >= hits.length || hits[i + 1].q - h.q >= 1.5 + (hits[i + 1].k === 'flyer' ? 0.5 : 0))).sort((x, y) => accent(y[0].q * 2 + 1) - accent(x[0].q * 2 + 1));
      let n = pairs; for (const [h] of two) if (n > 0 && fits(h.q + 0.5)) { h.pair = true; note(h.q + 0.5); n--; }
    }
    let n = 0;
    hits.forEach((h, i) => {
      const q = h.q, before = q - hit; let k = h.k || F.k[n++ % F.k.length];
      if (k === 'jet') { const len = THINGS.jet.len[0] + 0.5 * randInt(luck, L === 1 ? 2 : 4); k = move(q, 'sweep', 'jet', { len }) >= 0 ? (spray = out[out.length - 1], made.jet++, '') : 'M'; }
      else if (k === 'flyer') k = move(q, F.go, 'flyer') >= 0 ? (made.flyer++, '') : 'M';
      else if (k === 'roller') k = put(q, lane, 'roller') ? (made.roller++, '') : 'M';
      else if (h.pair) {                         // one idea: twice the same way, or over and jump
        const far = lane === 1 ? -1 : 2 - lane, twice = far >= 0 && free(q, 1) && free(q + 0.5, far) && rand(rng) < 0.55; if (twice) dir = Math.sign(far - lane);
        if (move(q, 'sweep') < 0) put(q, lane, 'low'); else if (twice) move(q + 0.5, 'sweep'); else put(q + 0.5, lane, 'low');
        hit = q + 0.5; return;
      } else {
        if (i === hits.length - 1 && turn & 1 && before >= 1) k = 'W';      // the end of the answer: everybody jumps
        if (k === 'W' && before < (L === 3 ? 1 : 1.5)) k = L === 1 ? 'M' : 'J';      // a wall wants a breath before it
        if (k === 'W' && (q - wall < 4 || hits.some((x) => x.k === 'roller' && x.q > q && x.q - q <= 2) || (spray && q <= endOf(spray)) || out.some((t) => (t.kind === 'low' || t.kind === 'roller') && q - t.beat <= 1))) k = 'M';
      }
      if (k === 'W' && put(q, -1, 'wall')) wall = q;
      else if (k === 'M' || k === 'W') {
        const third = move(q, F.go);
        if (third < 0) put(q, lane, 'low');      // shut in beside a jet: a jump
        else if (rand(rng) < mix(K.wide, e) && (L > 1 || lane === 1)) put(q, third, 'block'); else if (L > 1 && rand(rng) < K.side) put(q, third, 'low');
      } else if (k === 'J') { put(q, lane, 'low'); if (rand(rng) < K.squeeze && !(spray && q <= endOf(spray))) for (const l of LANES) if (Math.abs(l - lane) === 1) put(q, l, 'block'); }
      hit = q;
    });
    /* snacks: on the way of somebody who does it right, or a row behind a low in another lane for somebody who dares */
    const at = (q) => { let l = RACE.startLane; for (const [t, v] of paths) if (t <= q) l = v; return l; };
    const clear = (q, l) => !out.some((t) => t.kind !== 'snack' && covers(t, q, l));
    if (e < 0.4 || phrase % 3 === 1) {
      const q = b + 2 + 2 * randInt(rng, 2), side = [0, 1, 2].filter((l) => l !== at(q) && l !== at(q + 2)), l = side.length ? side[randInt(rng, side.length)] : 0, s = pickSnack();
      const quiet = !lesson && fits(q - 1) && busy.every((x) => x === q - 1 || Math.abs(x - q + 1) >= 1) && !out.some((t) => (t.kind === 'flyer' && Math.abs(t.beat - q + 1) < 1.5) || covers(t, q - 1, -1) && (t.kind === 'jet' || L === 1));      // a low there would crowd nothing
      if (quiet && clear(q - 1, l) && !out.some((t) => t.kind === 'wall' && t.beat - q + 1 > 0 && t.beat - q + 1 <= 1) && put(q - 1, l, 'low')) note(q - 1);
      for (let i = 0; i < 3; i++) if (clear(q + i, l)) put(q + i, l, 'snack', { snack: s });
    } else for (let want = Math.floor(K.snacks + rand(rng)), i = 0; want > 0 && i < 12; i++) { const q = b + randInt(rng, 8) + (L > 1 ? 0.5 : 0), l = at(q); if (clear(q, l) && put(q, l, 'snack', { snack: pickSnack() })) want--; }
  }

  /* proof: if somebody pressing only on half-beats cannot get through, what stopped them goes */
  out.sort((x, y) => x.beat - y.beat || x.lane - y.lane);
  const rest = Math.round(K.rest * 2);
  for (let tries = 0; tries < 60; tries++) {
    let r = solve(out, { rest, to: end + extra });
    if (r.ok) for (let q = RACE.lead; q < last && r.ok; q++) for (const l of LANES) if (r.ok) r = solve(out, { from: q, to: Math.min(q + 8, last + 1), lane: l, rest, grace: 2 * rest + 1, end: 1 });      // and from any lane at any moment
    if (r.ok) break;
    const q = r.at + 0.5; let k = out.length; while (k--) if (out[k].kind !== 'snack' && covers(out[k], q, -1)) out.splice(k, 1);
  }
  for (let k = out.length; k--;) { const t = out[k]; if (t.beat % 1 && t.kind !== 'snack' && !out.some((o) => o.kind !== 'snack' && o.beat === t.beat - 0.5)) out.splice(k, 1); }      // half a pair is no pair
  out.forEach((t, i) => { t.id = i + 1; });
  return deal(out, S && S.theme, seeded(seed, L, hash(T.id), 5));
}
