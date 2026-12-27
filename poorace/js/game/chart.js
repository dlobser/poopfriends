// The Runs: the track of a song. defaultTrack (a believable song when the audio module has none), solve (can it be run by half-beat
// presses?) and buildChart. A chart is written as the steps of an ideal runner: phrases of 8 beats, each with a figure (a zig-zag, a slalom,
// jumps, a weave), on the hits of the tune. A part of the song that comes back brings its figure back, mirrored the second time.
import { RACE, SONGS } from '../core/catalog.js';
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
/** What stands in each lane at each half-beat: 0 nothing, 1 can be jumped, 2 cannot. */
export function grid(things, slots) {
  const g = new Uint8Array((slots + 2) * 3);
  for (const t of things) {
    const s = Math.round(t.beat * 2); if (t.kind === 'snack' || s < 0 || s > slots || (t.state && t.state !== 'there')) continue;
    for (const l of t.lane < 0 ? LANES : [t.lane]) g[s * 3 + l] = Math.max(g[s * 3 + l], t.kind === 'block' ? 2 : 1);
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

/* ------------------------------------------------------------------ the chart */
// What an ideal runner does at each hit, over and over: M a lane change, J a low in the lane, W a wall. go: which way the lane changes run.
const FIGURES = {
  zigzag: { k: 'MMMM', go: 'flip' }, slalom: { k: 'MMMM', go: 'sweep' }, weave: { k: 'MJ', go: 'sweep' }, twostep: { k: 'MMJ', go: 'flip' },
  hops: { k: 'JJM', go: 'sweep' }, walls: { k: 'WMM', go: 'flip' }, drum: { k: 'WMJM', go: 'sweep' },
};
const QUIET = [null, ['slalom', 'weave', 'walls'], ['zigzag', 'weave', 'hops', 'walls'], ['zigzag', 'weave', 'walls', 'twostep']];
const LOUD = [null, ['zigzag', 'twostep', 'walls'], ['slalom', 'twostep', 'drum', 'zigzag'], ['slalom', 'drum', 'weave', 'twostep', 'hops']];

/** extra: beats of track past the song's own finish line (the race keeps some in hand); they follow the song's last 32 beats again. */
export function buildChart(track, { level, seed = 1, extra = 0 } = {}) {
  const T = track && track.beats > 0 ? track : defaultTrack(track && track.id), S = SONGS[T.id];
  const L = clamp(Math.round(level || (S && S.level) || 1), 1, 3), K = CHART[L], rng = seeded(seed, L, hash(T.id));
  const end = T.beats - RACE.finishTail, last = end + extra - 3, fold = (q) => { while (q >= end) q -= 32; return q; }, out = [], acc = Array.isArray(T.accents) ? T.accents : [], secs = Array.isArray(T.sections) ? T.sections : [];
  let id = 1, lane = RACE.startLane, dir = rand(rng) < 0.5 ? -1 : 1, hit = -9, jumped = false, wall = -9;      // hit, wall: where the last thing, the last wall was
  const accent = (s) => { s = fold(s / 2) * 2; const v = +acc[s]; return v >= 0 ? v : s % 8 === 0 ? 1 : s % 2 === 0 ? 0.6 : 0.2; };
  const put = (beat, l, kind, snack) => { if (beat > last || out.some((t) => t.beat === beat && (t.lane === l || t.lane < 0 || l < 0))) return false; out.push({ id: id++, beat, lane: l, kind, ...(snack ? { snack } : {}) }); return true; };
  const section = (b) => (b = fold(b), 0) || secs.find((s) => b >= s.from && b < s.to) || { energy: 0.5, name: 'song' };
  const paths = [];                              // [beat, lane]: where the ideal runner is from then on
  const move = (beat, go) => {                   // a block where they are; go: 'flip' to and fro, 'sweep' across and back
    if (lane + dir < 0 || lane + dir > 2) dir = -dir;
    put(beat, lane, 'block'); const was = lane; lane += dir; if (go === 'flip') dir = -dir; paths.push([beat - 0.5, lane]); return 3 - was - lane;      // the third lane
  };

  /* the first lessons, one thing at a time */
  let b = RACE.lead;
  move(b, 'sweep'); b += K.teach; if (L === 1) { move(b, 'flip'); b += K.teach; }
  put(b, lane, 'low'); b += K.teach;
  put(b, -1, 'wall'); hit = wall = b; jumped = true; b += K.teach;
  const first = pickSnack(); for (let i = 0; i < 3; i++) put(b + i * (L === 1 ? 1 : 0.5), lane, 'snack', first);
  b += 4; if (b % 8) { move(b, 'sweep'); hit = b; jumped = false; } b = Math.ceil(b / 8) * 8;
  function pickSnack() { return SNACKS[randInt(rng, 3)]; }

  /* the phrases */
  const seen = {}; let phrase = 0;
  for (; b < last; b += 8, phrase++) {
    const sec = section(b + 2), e = clamp(+sec.energy || 0, 0, 1), key = String(sec.name).replace(/ again$/, ''), turn = (seen[key] = (seen[key] == null ? -1 : seen[key]) + 1);
    const tune = seeded(seed, L, hash(key), turn >> 1), list = (e >= 0.65 ? LOUD : QUIET)[L], F = FIGURES[list[(randInt(tune, list.length) + (turn >> 1)) % list.length]];
    const loud = e >= K.loud, gap = loud ? K.gap[1] : K.gap[0], half = e >= K.half && b >= K.halfFrom, want = Math.round(mix(K.each, e));
    if (turn & 1) dir = -dir;                    // the answer: the same figure the other way
    // the hits: the hardest accents of these 8 beats, far enough apart
    const can = [];
    for (let i = 0; i < 14; i++) { if (i % 2 && !half) continue;      // the last beat of a phrase is a breath
      const beat = b + i / 2; if (beat > last) break; can.push([accent(beat * 2) + (i % 2 ? 0 : 0.25) + (i % 4 ? 0 : 0.15) + rand(tune) * 0.2, beat]); }
    can.sort((x, y) => y[0] - x[0] || x[1] - y[1]);
    const hits = []; for (const [, q] of can) { if (hits.length >= want) break; if (q - hit >= Math.max(gap, jumped ? 1 : 0) && hits.every((h) => Math.abs(h - q) >= gap)) hits.push(q); }
    hits.sort((x, y) => x - y);
    let n = 0;
    hits.forEach((q, i) => {
      const next = i + 1 < hits.length ? hits[i + 1] : q + 2, before = q - hit;
      let k = F.k[n++ % F.k.length];
      if (next - q < 1) k = 'M';                 // no time to land before the next: a lane change
      else if (i === hits.length - 1 && turn & 1 && before >= 1) k = 'W';      // the end of the answer: everybody jumps
      if (k === 'W' && before < (L === 3 ? 1 : 1.5)) k = L === 1 ? 'M' : 'J';      // a wall wants a breath before it
      if (k === 'W' && q - wall < 4) k = 'M';
      if (k === 'W' && out.some((t) => t.kind === 'low' && q - t.beat <= 1)) k = 'M';
      if (k === 'W') { put(q, -1, 'wall'); wall = q; }
      else if (k === 'J') { put(q, lane, 'low'); if (rand(rng) < K.squeeze) for (const l of LANES) if (Math.abs(l - lane) === 1) put(q, l, 'block'); }
      else {
        const third = move(q, F.go);
        if (rand(rng) < mix(K.wide, e) && (L > 1 || lane === 1)) put(q, third, 'block'); else if (L > 1 && rand(rng) < 0.35) put(q, third, 'low');
      }
      hit = q; jumped = k !== 'M';
    });
    /* snacks: on the way of somebody who does it right, or a row behind a low in another lane for somebody who dares */
    const at = (q) => { let l = RACE.startLane; for (const [t, v] of paths) if (t <= q) l = v; return l; };
    const clear = (q, l) => !out.some((t) => t.kind !== 'snack' && t.beat === q && (t.lane === l || t.lane < 0));
    if (e < 0.4 || phrase % 3 === 1) {
      const q = b + 2 + 2 * randInt(rng, 2), side = [0, 1, 2].filter((l) => l !== at(q) && l !== at(q + 2)), l = side.length ? side[randInt(rng, side.length)] : 0, s = pickSnack();
      if (clear(q - 1, l) && (L > 1 || !out.some((t) => t.beat === q - 1))) put(q - 1, l, 'low');
      for (let i = 0; i < 3; i++) if (clear(q + i, l)) put(q + i, l, 'snack', s);
    } else for (let want = Math.floor(K.snacks + rand(rng)), i = 0; want > 0 && i < 12; i++) { const q = b + randInt(rng, 8) + (L > 1 ? 0.5 : 0), l = at(q); if (clear(q, l) && put(q, l, 'snack', pickSnack())) want--; }
  }

  /* proof: if somebody pressing only on half-beats cannot get through, what stopped them goes */
  out.sort((x, y) => x.beat - y.beat || x.lane - y.lane);
  const rest = Math.round(K.rest * 2);
  for (let tries = 0; tries < 60; tries++) {
    let r = solve(out, { rest, to: end + extra });
    if (r.ok) for (let q = RACE.lead; q < last && r.ok; q++) for (const l of LANES) if (r.ok) r = solve(out, { from: q, to: Math.min(q + 8, last + 1), lane: l, rest, grace: 2 * rest + 1, end: 1 });      // and from any lane at any moment
    if (r.ok) break;
    const q = r.at + 0.5; let k = out.length; while (k--) if (out[k].beat === q && out[k].kind !== 'snack') out.splice(k, 1);
  }
  out.forEach((t, i) => { t.id = i + 1; });
  return out;
}
