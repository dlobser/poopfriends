// The Runs, the rules (CONTRACT.md sections 1 and 3). Pure and deterministic: no page, no clock, no Math.random.
//   index.js  createRace and its debug helpers      play.js  the race, a tick at a time      chart.js  the track of a song, and its proof
//   cpu.js    the computer      tune.js  the numbers (CHANGED: where they differ from the catalog)      rng.js  luck
import { newRace, step, press, hand, setCpu, dropSpot } from './play.js';
import { THINGS } from '../core/catalog.js';
import { TUNE } from './tune.js';
import { solve, covers } from './chart.js';
export { buildChart, defaultTrack } from './chart.js';

const LETTER = { block: '#', low: '_', wall: '|', poo: 'o', flyer: '<', roller: '>', jet: '~', lob: 'O' };

export function createRace(options = {}) {
  const M = newRace(options), here = (p) => p === 0 || (p === 1 && !M.solo), who = (p) => (here(p) ? p : 0);      // options.solo: a fun run, with one runner
  const race = {
    step: (dt = 1 / 60) => step(M, dt),
    press: (p, key, t) => { if (here(p) && !M.B[p].mind) hand(M, p, key, t); },      // the computer's hands are its own
    get time() { return M.time; }, get beat() { return M.beat; }, get length() { return M.length; },
    track: M.track, chart: M.chart, runners: M.runners, things: M.things, state: M.state, events: M.events, seed: M.seed, solo: M.solo, tune: TUNE,
  };
  race.debug = {
    auto(p, level = 2) { setCpu(M, who(p), level); },      // 0: hands off again. level may be a table like tune.js CPU's
    run(seconds) { const all = []; for (let n = Math.round(seconds * 60); n > 0; n--) { step(M, 1 / 60); all.push(...M.events); } return all; },
    /** A few lines of the track ahead, a character a half-beat: # block, _ low, | wall, < flyer, > roller, ~ jet, O a poo in the air, o one on the floor, * snack; > the runner. */
    text(beats = 16) {
      const out = [];
      for (let p = 0; p < M.runners.length; p++) {
        const r = M.runners[p], from = Math.floor(r.pos * 2) / 2; out.push(`${p} ${r.friend} at ${r.pos.toFixed(2)} ${r.state} gut ${r.gut.toFixed(2)}`);
        for (let l = 0; l < 3; l++) { let s = r.lane === l ? '>' : ' '; for (let i = 0; i <= beats * 2; i++) { const q = from + i / 2, t = M.things[p].find((x) => covers(x, q, l) && x.state === 'there'); s += t ? LETTER[t.kind] || '*' : i % 2 ? ' ' : '.'; } out.push(s); }
      }
      return out.join('\n');
    },
    /** set(p, { gut, lane, lead (whole beats ahead of the other; in a fun run, of the song), streak, score }). */
    set(p, o = {}) {
      const r = M.runners[who(p)], q = M.B[who(p)];
      if (o.gut != null) r.gut = Math.max(0, Math.min(1, +o.gut)); if (o.streak != null) r.streak = o.streak | 0; if (o.score != null) r.score = o.score | 0;
      if (o.lane != null) { r.lane = r.from = r.to = Math.max(0, Math.min(2, o.lane | 0)); r.laneT = 1; q.next = null; }
      if (o.lead != null) shift(who(p), (M.solo ? 0 : M.B[1 - who(p)].off) + Math.round(o.lead));
    },
    /** Puts them on their last beat before the line. */
    finish(p) { shift(who(p), Math.floor(M.length - Math.max(0, M.beat) - 1e-6)); },
    trip(p) { fallNow(who(p), 'block'); }, slip(p) { fallNow(who(p), 'poo'); }, splat(p) { fallNow(who(p), M.solo ? 'jet' : 'lob'); },
    /** A throw by p, gut or no gut: where it goes, or false. */
    drop(p) { const r = M.runners[who(p)]; r.gut = Math.max(r.gut, TUNE.dropCost); return press(M, who(p), 'drop', M.time); },
    /** Puts a thing on p's floor: { kind, beat (of track), lane, len, look }. For looking at one. */
    put(p, t) { const L = M.things[who(p)], q = M.B[who(p)]; let i = q.head; while (i < L.length && L[i].beat <= t.beat) i++; L.splice(i, 0, { id: M.nextId++, look: 0, by: -1, state: 'there', rate: THINGS[t.kind].rate, ...t }); },
    /** Takes everything off p's floor between two beats of track. */
    clear(p, from, to) { const L = M.things[who(p)], q = M.B[who(p)]; for (let i = L.length; i-- > q.head;) if (L[i].beat >= from && L[i].beat <= to) L.splice(i, 1); },
    boost(p) { const r = M.runners[who(p)]; r.gut = 1; return press(M, who(p), 'boost', M.time); },
    dropSpot: (p) => dropSpot(M, who(p)), solve,
  };
  function shift(p, off) {      // to another whole number of beats
    const q = M.B[p], L = M.things[p]; q.hold = q.glide = q.doom = q.snack = null; q.jets = []; q.off = off; const pos = Math.max(0, M.beat) + off; q.head = 0;
    while (q.head < L.length && L[q.head].beat <= pos) { if (L[q.head].state === 'there') L[q.head].state = 'passed'; q.head++; } for (let i = q.head; i < L.length; i++) L[i].state = 'there';
    q.safeTo = M.beat + 1.5; const r = M.runners[p]; r.pos = pos; if (M.beat >= 0 && !r.finished) { r.state = r.air ? 'jump' : 'run'; r.speed = 1; }
  }
  function fallNow(p, kind) {
    const r = M.runners[p], q = M.B[p]; if (r.finished || q.hold || q.glide || M.beat < 0) return; r.pos = M.beat + q.off;
    const t = { id: M.nextId++, beat: r.pos, lane: r.lane, kind, look: 0, len: kind === 'jet' ? 1.5 : undefined, snack: undefined, by: (kind === 'poo' || kind === 'lob') && !M.solo ? 1 - p : -1, state: 'there' }; M.things[p].splice(q.head, 0, t); q.head++; q.doom = { t, cb: M.beat, at: M.beat };
  }
  return race;
}
