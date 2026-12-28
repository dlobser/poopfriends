// The Runs: the race, a tick at a time. How a place on the track is computed (nothing is ever integrated):
//   running   pos = beat + off                                  off: a whole number, 0 at the start
//   a trip    pos = the thing's own place for a whole number of beats counted from the moment it was met; then off is that much less
//   a glide   pos = beat + off + (beats since it began)          a boost, or being carried: double speed for a whole number of beats, then off is that much more
//   a splat   as a trip; from the middle of a jet they are washed back to where it starts, so it costs the beats they had come as well (always a whole number)
// Each of them joins the next without a jump, whatever the size of dt, because the beats at which they begin and end are worked out, not noticed.
import { RACE, THINGS, THING_IDS } from '../core/catalog.js';
import { TUNE as T } from './tune.js';
import { seeded, rand } from './rng.js';
import { buildChart, defaultTrack, solve, covers, endOf } from './chart.js';
import { newMind, think } from './cpu.js';

const TICK = 1 / 120, EPS = 1e-6, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const KEYS = ['up', 'down', 'jump', 'boost', 'drop'];

const newRunner = (o, p) => ({
  p, friend: o.friend || 'rabbit', name: o.name || '', cpu: clamp(o.cpu | 0, 0, 3),
  lane: T.startLane, from: T.startLane, to: T.startLane, laneT: 1, y: 0, air: false, state: 'wait', stateT: 0, pos: 0, speed: 0, safe: 0,
  gut: 0, streak: 0, best: 0, clean: 0, near: 0, off: 0, score: 0, trips: 0, slips: 0, splats: 0, smear: 0, down: 0, snacks: 0, thrown: 0, hits: 0, finished: false, finishBeat: null, place: 0, boostBeats: 0, carried: false,
});
// what only the rules need to know of a runner
const newBody = () => ({ off: 0, since: 0, head: 0, home: false, hold: null, glide: null, safeTo: -99, jumpAt: -99, landAt: -99, clearA: -99, clearB: -99, laneAt: -99, leftLane: -1, leftAt: -99, rattle: false, next: null, kept: null, doom: null, snack: null, mind: null, jets: [] });

/** solo: a fun run. There is one runner, `runners`, `things` and B have one entry, and whatever needs a rival (the lead, a dropped poo) does not happen. */
export function newRace({ track, players = [], seed = 1, level, solo = false } = {}) {
  const Tr = track && track.beats > 0 && track.bpm > 0 ? track : defaultTrack(track && track.id), chart = buildChart(Tr, { level, seed, extra: T.extra });
  const R = (solo ? [0] : [0, 1]).map((p) => newRunner(players[p] || {}, p)), B = R.map(newBody);
  const M = {
    track: Tr, chart, seed, solo: !!solo, spb: 60 / Tr.bpm, length: Tr.beats - T.finishTail, line0: Tr.beats - T.finishTail, time: -T.countIn * 60 / Tr.bpm, beat: -T.countIn,
    runners: R, B, things: R.map(() => chart.map((t) => ({ id: t.id, beat: t.beat, lane: t.lane, kind: t.kind, look: t.look, rate: THINGS[t.kind].rate, len: t.len, snack: t.snack, by: -1, state: 'there' }))),
    state: { phase: 'count', leader: -1, gap: 0, winner: null, count: T.countIn }, events: [], seen: 0, inbox: [], nextId: 1000,
    beatN: -T.countIn - 1, lastLeader: -1, gapN: 0, ahead: [0, 0], lineSet: false, deadline: 0, coin: seeded(seed, 77),
  };
  R.forEach((r, p) => setCpu(M, p, r.cpu));
  return M;
}
export function setCpu(M, p, level) { M.B[p].mind = level ? newMind(level, M.seed, p) : null; }
const emit = (M, type, p, more) => { M.events.push({ type, p, ...more }); };
const set = (M, r, state) => { r.state = state; r.stateT = 0; M.B[r.p].since = M.beat; };

/* ------------------------------------------------------------------ where somebody is */
function posAt(M, p, b) {
  const q = M.B[p];
  if (b < 0) return 0;
  if (q.hold && b >= q.hold.until) return b + q.off - q.hold.n;
  if (q.hold) return q.hold.at + q.hold.over * (1 - ease((b - q.hold.b0) / q.hold.wash));
  if (q.glide) return b + q.off + clamp(b - q.glide.b0, 0, q.glide.n);
  return b + q.off;
}
/** The beat of the song at which a runner who is moving gets (or got) to a place. */
function beatOf(q, at) {
  const b = at - q.off, g = q.glide;
  if (!g || b <= g.b0) return b;
  const half = (b + g.b0) / 2; return half <= g.b0 + g.n ? half : b - g.n;
}
/** Beats ahead of the song once everything going on is over. */
const settled = (q) => q.off + (q.glide ? q.glide.n : 0) - (q.hold ? q.hold.n : 0);

/* ------------------------------------------------------------------ meeting things */
// Squarely in a lane, or not: between two lanes they are in neither (so a clean press, however early or late, never trips anybody), unless both of
// those are shut, or they changed lanes a moment ago already: rattling up and down is no way through, there it goes by the half-way mark.
const between = (M, r, q, t) => { if (r.laneT >= 1 || q.rattle) return false; const o = r.from === t.lane ? r.to : r.from, L = M.things[r.p], i = L.indexOf(t); return !(shut(L, i, 1, o) || shut(L, i, -1, o) || q.jets.some((j) => j !== t && j.lane === o && endOf(j) > t.beat)); };
const shut = (L, i, d, lane) => { for (let k = i + d; L[k] && L[k].beat === L[i].beat; k += d) if (L[k].lane === lane && L[k].kind !== 'snack') return true; return false; };
const inLane = (M, r, q, t) => t.lane < 0 || (r.lane === t.lane && !between(M, r, q, t));
const jumped = (q, cb) => cb >= q.clearA - EPS && cb <= q.clearB + EPS;
function cleared(M, r, t, how) { if (t.kind !== 'jet') t.state = 'passed'; emit(M, 'clear', r.p, { id: t.id, kind: t.kind, how }); if (t.kind === 'lob') landed(M, r, t); }
function take(M, r, t) {
  t.state = 'taken'; r.snacks++; emit(M, 'snack', r.p, { id: t.id, snack: t.snack }); fill(M, r, T.gutSnack);
}
/** The other one's poo comes down and nobody is under it: it stays where it fell. */
function landed(M, r, t) { t.kind = 'poo'; t.look = 0; t.state = 'there'; emit(M, 'miss', r.p, { id: t.id, by: t.by, beat: t.beat, lane: t.lane }); }
function meet(M, r, q, t, cb) {
  if (t.kind === 'jet') { q.jets.push(t); if (!q.glide && cb >= q.safeTo - EPS && inLane(M, r, q, t)) { if (!q.doom) q.doom = { t, cb, at: cb + T.late / M.spb }; } else if (q.leftLane === t.lane && cb - q.leftAt <= T.dodge + EPS) cleared(M, r, t, 'dodge'); return; }
  if (t.kind === 'lob' && !(!q.doom && !q.glide && cb >= q.safeTo - EPS && inLane(M, r, q, t))) { if (q.leftLane === t.lane && cb - q.leftAt <= T.dodge + EPS) cleared(M, r, t, 'dodge'); else landed(M, r, t); return; }
  if (t.kind === 'snack') {
    if (r.from === t.lane || r.to === t.lane || r.lane === t.lane) take(M, r, t); else { t.state = 'passed'; q.snack = t; }
    return;
  }
  if (q.glide) { if (inLane(M, r, q, t)) cleared(M, r, t, 'boost'); else t.state = 'passed'; return; }
  if (!inLane(M, r, q, t)) { if (q.leftLane === t.lane && cb - q.leftAt <= T.dodge + EPS) cleared(M, r, t, 'dodge'); else t.state = 'passed'; return; }
  if (cb < q.safeTo - EPS) { t.state = 'passed'; return; }
  if (THINGS[t.kind].jump && jumped(q, cb)) { cleared(M, r, t, 'jump'); return; }
  if (!q.doom) q.doom = { t, cb, at: cb + T.late / M.spb };      // the verdict waits a moment for a press already on its way
}
function fall(M, r, q) {
  const { t, cb } = q.doom, kind = THINGS[t.kind].hurts, lob = t.kind === 'lob', deep = Math.max(0, cb - beatOf(q, t.beat)), stop = kind === 'slip' ? T.slip : lob ? T.lobHit : kind === 'splat' ? T.splat : T.trip; q.doom = null;
  const n = deep > EPS ? Math.max(1, Math.ceil(deep + stop - 0.5 - EPS)) : stop, cb0 = cb - deep, over = Math.max(0, r.pos - t.beat);      // deep: beats into a jet they got before it caught them
  t.state = 'hit'; q.hold = { at: t.beat, over, b0: M.beat, wash: Math.min(T.bounce + 0.2 * Math.max(0, over - T.bounce), 0.8 * (cb0 + n - M.beat)), n, until: cb0 + n }; q.clearA = q.clearB = q.landAt = -99;
  r.air = false; r.y = 0; r.trips += kind === 'trip' ? 1 : 0; r.slips += kind === 'slip' ? 1 : 0; r.streak = 0; q.kept = null; r.down = q.hold.until - M.beat;
  if (lob && t.by === 1 - r.p) M.runners[t.by].hits++;
  if (kind === 'splat') { r.splats++; r.smear = Math.min(1, r.smear + T.smear); }
  if (deep > EPS) rewind(M, r, q, t);
  if (r.laneT < 1) { r.lane = r.from = r.to; r.laneT = 1; } q.next = null;
  r.speed = 0; set(M, r, kind); emit(M, kind, r.p, { id: t.id, kind: t.kind, beats: n - deep, ...(kind === 'splat' ? { by: t.by, lob } : {}) });
}
/** Washed back: what stands beside the jet is met again. What moves has gone by. */
function rewind(M, r, q, jet) {
  const L = M.things[r.p]; q.jets = q.jets.filter((t) => t.beat <= jet.beat);
  while (q.head > 0 && L[q.head - 1].beat > jet.beat) { const t = L[--q.head]; if (t.state === 'passed' && !THINGS[t.kind].rate) t.state = 'there'; }
}
/** The jets they are beside, or in. The start of one is judged like anything else (meet); this is for walking into it half-way, or being in it when the safe moment is over. */
function spray(M, r, q) {
  for (let i = q.jets.length - 1; i >= 0; i--) {
    const t = q.jets[i], out = r.pos >= endOf(t) - T.jetTail - EPS; if (out && !(q.doom && q.doom.t === t) && r.pos >= endOf(t) - EPS) { if (t.state === 'there') t.state = 'passed'; q.jets.splice(i, 1); continue; }
    if (out || t.state !== 'there' || q.doom || q.glide || q.hold || r.finished || M.beat < q.safeTo - EPS || r.pos < t.beat + 0.5 * T.switch) continue;
    if (r.lane === t.lane && r.to === t.lane && (r.laneT >= 1 || q.rattle)) q.doom = { t, cb: M.beat, at: M.beat };
  }
}
/** What rolls up from behind is announced. */
function warn(M, r, q) {
  const L = M.things[r.p]; for (let i = q.head; i < L.length && L[i].beat <= r.pos + 4; i++) { const t = L[i], w = THINGS[t.kind].warn; if (w && !t.warned && t.state === 'there' && t.beat - r.pos <= w + EPS) { t.warned = true; emit(M, 'warn', r.p, { id: t.id, lane: t.lane, kind: t.kind }); } }
}

/* ------------------------------------------------------------------ the gut, the judge */
function fill(M, r, by) {
  const was = r.gut, behind = M.state.leader === 1 - r.p && M.state.gap >= 1 - EPS;
  r.gut = Math.min(1, r.gut + by * (behind ? T.gutBehind : 1)); if (r.gut > 1 - EPS) r.gut = 1;
  if (was < 1 && r.gut === 1) emit(M, 'gut', r.p, { full: true });
}
/** clean | near | off, by how far beat b is from a half-beat. */
export const judgeAt = (spb, b) => { const d = Math.abs(b * 2 - Math.round(b * 2)) / 2 * spb; return d <= T.clean + EPS ? 'clean' : d <= T.near + EPS ? 'near' : 'off'; };
/** The thing a press deals with (each pays once), or null: then it was a press at nothing. */
function purpose(M, r, q, key, to) {
  for (let i = q.head, L = M.things[r.p]; i < L.length; i++) {
    const t = L[i], d = t.beat - r.pos; if (d > (key === 'jump' ? T.jumpClear[1] + 0.1 : T.useAhead)) break;
    if (t.paid || t.state !== 'there') continue;
    if (key === 'jump' ? t.kind !== 'snack' && THINGS[t.kind].jump && (t.lane < 0 || t.lane === r.to) : t.kind === 'snack' ? t.lane === to : t.lane === r.to) return t;
  }
  return q.doom ? q.doom.t : null;
}
function reward(M, r, judge, why) {      // why: null when the press was at nothing
  if (judge === 'off') { r.off++; r.streak = 0; return; }
  if (judge === 'near') { r.near++; return; }
  if (!why) { fill(M, r, T.gutIdle); return; }
  why.paid = true; r.clean++; r.streak++; r.best = Math.max(r.best, r.streak); r.score += r.streak > T.streak ? 2 : 1;
  if (r.streak % T.streak === 0) emit(M, 'streak', r.p, { n: r.streak });
  fill(M, r, T.gutClean);
}

/* ------------------------------------------------------------------ pressing */
/** What the outside calls. A press that is a little ahead of the race (it came after the last frame) waits for its moment inside the next step. */
export function hand(M, p, key, t) {
  if (!(t > M.time + 1e-9)) { press(M, p, key, t); return; }
  let i = M.inbox.length; while (i && M.inbox[i - 1].t > t) i--; M.inbox.splice(i, 0, { p, key, t });
}
/** A key went down at race time t. The rhythm goes by t; what it does begins now; what it saves you from goes by t. */
export function press(M, p, key, t) {
  const r = M.runners[p], q = M.B[p]; if (!r || !KEYS.includes(key) || r.finished || M.beat < 0 || M.state.phase === 'over') return false;
  const time = Number.isFinite(t) ? clamp(t, M.time - 0.5, M.time + 0.15) : M.time, tb = time / M.spb;
  if (q.hold) { if (key !== 'drop') { if (q.hold.until - M.beat <= T.buffer + EPS) q.kept = { key, tb }; return false; } return drop(M, r, q, tb); }
  return key === 'boost' ? boost(M, r, q, tb) : key === 'drop' ? drop(M, r, q, tb) : key === 'jump' ? jump(M, r, q, tb) : change(M, r, q, key, tb);
}
function change(M, r, q, key, tb) {
  const d = key === 'up' ? -1 : 1;
  if (r.laneT < 1) { if (q.next !== null || r.to + d < 0 || r.to + d >= T.lanes) return false; q.next = { key, tb }; save(M, r, q, tb); return true; }      // the second of two quick ones: straight after the first
  const to = r.lane + d; if (to < 0 || to >= T.lanes) { emit(M, 'bump', r.p, { dir: d }); return false; }
  const judge = judgeAt(M.spb, tb), why = purpose(M, r, q, key, to);
  q.rattle = M.beat - q.laneAt < T.rattle; q.leftLane = r.lane; q.leftAt = Math.min(tb, M.beat); r.from = r.lane; r.to = to; r.laneT = 0; q.laneAt = M.beat;
  emit(M, 'move', r.p, { from: r.from, to, judge, idle: !why }); reward(M, r, judge, why); save(M, r, q, tb);
  return true;
}
const save = (M, r, q, tb) => { if (q.doom && q.doom.t.lane >= 0 && tb <= q.doom.cb + EPS) { cleared(M, r, q.doom.t, 'dodge'); q.doom = null; } };
function jump(M, r, q, tb) {
  if (q.glide || (r.air && M.beat - q.jumpAt < T.rejump)) return false;
  const judge = judgeAt(M.spb, tb), why = purpose(M, r, q, 'jump');
  if (r.air) emit(M, 'land', r.p);
  q.y0 = r.y; q.jumpAt = M.beat; q.landAt = M.beat + T.jump; r.air = true;
  q.clearA = Math.min(tb, M.beat) + T.jumpClear[0]; q.clearB = Math.max(tb, M.beat) + T.jumpClear[1];
  set(M, r, 'jump'); emit(M, 'jump', r.p, { judge, idle: !why }); reward(M, r, judge, why);
  if (q.doom && THINGS[q.doom.t.kind].jump && jumped(q, q.doom.cb)) { cleared(M, r, q.doom.t, 'jump'); q.doom = null; }
  return true;
}
function glide(M, r, q, n) { q.glide = { b0: M.beat, n }; if (q.doom && q.doom.t.kind === 'lob') landed(M, r, q.doom.t); q.doom = null; r.speed = 2; }
function boost(M, r, q, tb) {
  if (r.gut < T.boostCost - EPS || q.glide) return false;
  const judge = judgeAt(M.spb, tb), n = judge === 'clean' ? T.boostClean : T.boost;
  if (q.doom) { cleared(M, r, q.doom.t, 'boost'); q.doom = null; }
  r.gut = Math.max(0, r.gut - T.boostCost); glide(M, r, q, n); r.boostBeats = n; r.carried = false; r.air = false; r.y = 0; q.landAt = -99;
  set(M, r, 'boost'); emit(M, 'boost', r.p, { beats: n, judge }); reward(M, r, judge, {});
  return true;
}
/** Where a poo thrown by p now would come down on the other floor: { beat, lane, from }, or null if there is no fair place. In the lane they are in or already changing to, `dropAhead` beats on. */
export function dropSpot(M, p) {
  if (M.solo) return null;
  const o = 1 - p, they = M.runners[o], q = M.B[o], L = M.things[o], lane = they.to; if (they.finished) return null;
  let beat = Math.ceil(they.pos + T.dropAhead - EPS);
  for (let i = 0; i <= T.dropTries; i++, beat++) {
    if (beat > M.length - 2) return null;
    let bad = false; const near = q.jets.filter((t) => t.state === 'there'), open = [0, 1, 2];
    for (let k = q.head; k < L.length && L[k].beat <= beat + 5; k++) if (L[k].state === 'there') near.push(L[k]);
    for (const t of near) {
      const d = Math.abs(t.beat - beat);
      if (covers(t, beat, lane) || (d < 0.75 && (t.lane === lane || t.lane < 0) && t.kind !== 'snack')) bad = true;      // something is there already
      if (d <= 1 && (t.kind === 'wall' || t.kind === 'flyer' || t.kind === 'roller' || t.kind === 'lob')) bad = true;      // enough to do there as it is
      if (t.kind !== 'snack') for (const l of open) if (covers(t, beat, l)) open[l] = -1;
    }
    if (bad || !open.some((l) => l >= 0 && Math.abs(l - lane) === 1)) continue;
    near.push({ beat, lane, kind: 'lob' });
    // fair: whichever lane they are in when they see it, half-beat presses still get them through
    const from = Math.max(Math.ceil(they.pos), beat - 3); let fair = true;
    for (let l = 0; l < 3 && fair; l++) fair = solve(near, { from, to: beat + 4, lane: l, grace: 2, end: 1 }).ok;
    if (fair) return { beat, lane, from: they.pos };
  }
  return null;
}
function drop(M, r, q, tb) {
  if (M.solo || r.gut < T.dropCost - EPS || M.state.phase !== 'run') return false;
  const at = dropSpot(M, r.p); if (!at) return false;
  const judge = judgeAt(M.spb, tb), o = 1 - r.p, L = M.things[o], id = M.nextId++; r.gut = Math.max(0, r.gut - T.dropCost); r.thrown++;
  let i = M.B[o].head; while (i < L.length && L[i].beat <= at.beat) i++;
  L.splice(i, 0, { id, beat: at.beat, lane: at.lane, kind: 'lob', look: 0, rate: undefined, len: undefined, snack: undefined, by: r.p, state: 'there', from: at.from, born: M.beat });
  emit(M, 'drop', r.p, { to: o, id, beat: at.beat, lane: at.lane, judge }); reward(M, r, judge, {});
  return true;
}

/* ------------------------------------------------------------------ a tick */
const arc = (q, b) => { const x = clamp((b - q.jumpAt) / T.jump, 0, 1); return Math.max(4 * x * (1 - x), (q.y0 || 0) * (1 - 3 * x)); };
function advance(M, p) {
  const r = M.runners[p], q = M.B[p], b = M.beat;
  if (r.finished) { const x = Math.max(0, b - r.finishBeat); r.pos = Math.max(r.pos, M.length + 1.5 * (1 - Math.exp(-x / 1.5))); r.speed = 0; r.stateT = x * M.spb; if (r.laneT < 1) lanes(M, r, q); r.y = 0; r.air = false; return; }
  if (q.hold && b >= q.hold.until - EPS) {
    const h = q.hold; q.off -= h.n; q.hold = null; q.safeTo = h.until + T.tripSafe; set(M, r, 'run'); q.since = h.until; emit(M, 'up', p);
    if (q.kept) { const k = q.kept; q.kept = null; r.pos = posAt(M, p, b); press(M, p, k.key, k.tb * M.spb); }
  }
  if (q.glide && b >= q.glide.b0 + q.glide.n - EPS) {
    const g = q.glide; meetAll(M, r, q, p, g.b0 + g.n); q.off += g.n; q.glide = null; q.safeTo = g.b0 + g.n + T.boostSafe;
    if (r.state === 'boost') { set(M, r, r.air ? 'jump' : 'run'); emit(M, 'boostend', p); } r.carried = false; r.boostBeats = 0;
  }
  lanes(M, r, q);
  meetAll(M, r, q, p, b); if (q.jets.length) spray(M, r, q); warn(M, r, q);
  if (r.air) {
    r.y = arc(q, b);
    if (b >= q.landAt - EPS) { r.air = false; r.y = 0; if (r.state === 'jump') set(M, r, 'run'); emit(M, 'land', p); }
  }
  if (q.doom && b >= q.doom.at - EPS) fall(M, r, q);
  if (q.snack) { if (r.pos - q.snack.beat > T.snackReach) q.snack = null; else if (r.to === q.snack.lane) { take(M, r, q.snack); q.snack = null; } }
  r.pos = posAt(M, p, b); r.speed = q.hold ? 0 : q.glide ? 2 : 1; r.stateT = (b - q.since) * M.spb;
  r.safe = q.hold ? q.hold.until - b + T.tripSafe : q.glide ? q.glide.b0 + q.glide.n - b + T.boostSafe : Math.max(0, Math.min(99, q.safeTo - b));
  carry(M, r, q, p);
}
function meetAll(M, r, q, p, b) {
  r.pos = posAt(M, p, b); if (q.hold) return;
  for (const L = M.things[p]; q.head < L.length && L[q.head].beat <= r.pos + 1e-9; q.head++) { const t = L[q.head]; if (t.state === 'there') meet(M, r, q, t, beatOf(q, t.beat)); }
}
function lanes(M, r, q) {
  if (r.laneT >= 1) return;
  r.laneT = Math.min(1, (M.beat - q.laneAt) / T.switch); if (r.laneT >= 0.5) r.lane = r.to;
  if (r.laneT >= 1) { r.from = r.to; if (q.next) { const n = q.next; q.next = null; change(M, r, q, n.key, n.tb); } }
}
/** The lead is capped: whoever is more than maxGap behind is carried along at double speed; and once the race is won the other hurries home.
 *  A fun run has no other: there it is the song that must not be missed. The line stands still for the last beats, so somebody who falls again and again in them is hurried home. */
function carry(M, r, q, p) {
  if (q.hold || q.glide || r.finished) return;
  let n = 0;
  if (M.solo) {
    const left = M.track.beats - T.home - M.beat; if (M.lineSet) n = Math.min(Math.ceil(M.length - r.pos - left - EPS), Math.floor(left));
    if (n > 0) q.home = true; if (q.home) q.safeTo = 1e9;
  } else if (M.state.phase === 'run') n = Math.round(settled(M.B[1 - p]) - settled(q)) - T.maxGap;
  else if (M.state.phase === 'finish') { q.safeTo = 1e9; n = Math.min(Math.ceil(M.length - r.pos - (M.deadline - M.beat) - EPS), Math.floor(M.deadline - M.beat)); }
  if (n > 0) { glide(M, r, q, n); r.carried = true; }
}
function line(M) {      // who is over it
  const { runners: R, B, state: S } = M, over = [];
  for (let p = 0; p < R.length; p++) if (!R[p].finished && !B[p].hold && R[p].pos >= M.length - EPS) over.push([p, beatOf(B[p], M.length)]);
  if (S.phase === 'finish' && !over.length && M.beat >= M.deadline - EPS) for (let p = 0; p < R.length; p++) if (!R[p].finished) over.push([p, M.deadline]);
  if (!over.length) return;
  over.sort((a, b) => a[1] - b[1]);
  if (S.winner === null && over.length === 2 && Math.abs(over[0][1] - over[1][1]) < 1e-4) {      // level on the line
    const d = R[1].score - R[0].score || M.ahead[1] - M.ahead[0] || rand(M.coin) - 0.5; if ((d > 0) !== (over[0][0] === 1)) over.reverse();
  }
  for (const [p, b] of over) {
    const r = R[p], q = B[p], first = S.winner === null;
    if (first) { S.winner = p; S.phase = 'finish'; M.deadline = b + T.finishTail; S.gap = M.solo ? 0 : Math.min(T.maxGap, Math.abs(Math.round(settled(B[p]) - settled(B[1 - p])))); S.leader = S.gap ? p : -1; }
    r.finished = true; r.finishBeat = b; r.place = first ? 1 : 2; q.doom = q.next = q.kept = q.glide = q.hold = null; r.air = false; r.y = 0; r.speed = 0; r.carried = false; r.pos = Math.max(r.pos, M.length); set(M, r, 'done'); q.since = b;
    emit(M, 'finish', p, { place: r.place });
  }
  if (R.every((r) => r.finished)) { S.phase = 'over'; emit(M, 'over', -1, { winner: S.winner }); }
}
function standings(M, db) {
  const { state: S, runners: R } = M; if (M.solo || S.phase !== 'run') return;
  let d = R[0].pos - R[1].pos; if (Math.abs(d - Math.round(d)) < EPS) d = Math.round(d);
  S.gap = Math.min(T.maxGap, Math.abs(d)); S.leader = S.gap < 0.5 ? -1 : d > 0 ? 0 : 1;
  if (S.leader >= 0) { M.ahead[S.leader] += db; if (S.gap >= 0.95 && S.leader !== M.lastLeader) { M.lastLeader = S.leader; emit(M, 'lead', S.leader); } }
  const n = Math.round(S.gap); if (n !== M.gapN) { M.gapN = n; emit(M, 'gap', S.leader >= 0 ? S.leader : M.lastLeader, { beats: n }); }
}
/** Where the line is: whoever leads gets there when the song says so. It stops moving before anybody can see it, and what lies past it goes. */
function moveLine(M) {
  if (M.lineSet) return;
  const lead = Math.max(...M.runners.map((r) => r.pos)), off = Math.max(...M.B.map(settled));
  const want = M.line0 + Math.min(off, T.extra), least = Math.ceil(lead - EPS) + T.view; M.length = Math.max(want, least);
  if (want > least) return;
  M.lineSet = true;
  for (const L of [M.chart, ...M.things]) for (let i = L.length; i--;) if (endOf(L[i]) > M.length - 2) L.splice(i, 1);
}
function clock(M, time) { M.time = time; M.beat = time / M.spb; if (Math.abs(M.beat - Math.round(M.beat)) < 1e-9) M.beat = Math.round(M.beat); }
function tick(M, time) {
  const was = M.beat, S = M.state; clock(M, time);
  for (; M.beatN + 1 <= M.beat + 1e-9;) {
    const n = ++M.beatN;
    if (n < 0) { S.count = -n; emit(M, 'count', -1, { n: -n }); continue; }
    if (n === 0) { S.phase = 'run'; S.count = 0; emit(M, 'go', -1); for (const r of M.runners) { set(M, r, 'run'); r.speed = 1; } }
    if (n < M.track.beats) emit(M, 'beat', -1, { n, bar: n % 4 === 0 });
  }
  if (M.beat < 0) { for (const r of M.runners) r.stateT += (M.beat - was) * M.spb; return; }
  const N = M.runners.length; for (let p = 0; p < N; p++) if (!M.runners[p].finished) M.runners[p].pos = posAt(M, p, M.beat);
  while (M.inbox.length && M.inbox[0].t <= time + 1e-9) { const a = M.inbox.shift(); press(M, a.p, a.key, a.t); }
  if (S.phase !== 'over') for (let p = 0; p < N; p++) if (M.B[p].mind && !M.runners[p].finished) think(M, p);
  for (let p = 0; p < N; p++) advance(M, p);
  if (S.phase !== 'over') { line(M); standings(M, M.beat - Math.max(0, was)); moveLine(M); }
}
/** Between two ticks nothing is decided, only shown: where they are to the instant. */
function show(M, time) {
  const was = M.beat; clock(M, time);
  for (let p = 0; p < M.runners.length; p++) {
    const r = M.runners[p], q = M.B[p]; if (r.finished) continue;
    r.pos = posAt(M, p, M.beat); r.speed = q.hold && M.beat < q.hold.until ? 0 : q.glide && M.beat < q.glide.b0 + q.glide.n ? 2 : 1; r.stateT += (M.beat - was) * M.spb; if (r.air) r.y = arc(q, M.beat);
    if (r.laneT < 1) r.laneT = clamp((M.beat - q.laneAt) / T.switch, 0, 0.9999);
  }
}
/** The race is decided 120 times a second at fixed moments, so it comes out the same however uneven the frames are. */
export function step(M, dt) {
  M.events.splice(0, M.seen);                    // what the last step told; what presses have done since then is still news
  const to = M.time + clamp(+dt || 0, 0, 1);
  for (let n = Math.floor(M.time / TICK + 1e-6) + 1; n * TICK <= to + 1e-9; n++) tick(M, n * TICK);
  if (to > M.time + 1e-9) show(M, to);
  while (M.inbox.length) { const a = M.inbox.shift(); press(M, a.p, a.key, a.t); }
  M.seen = M.events.length;
}
