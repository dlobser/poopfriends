// The stage: turns a race (js/game) into what is on the screen (CONTRACT.md section 4). Shape taken from poopuzzle/js/stage/index.js.
//
// THE CAMERAS (1.7). Together, both floors use one camera, the leader's: the leader is at runnerX, the other as far to the left of it as he is behind.
//   Apart (`split` 1), each floor has its own runner at runnerX. In between the camera of the one behind slides from the first to the second; the leader's never does.
//   Comes apart when the gap passes APART, together again when it is under JOIN (both nearer to 1 in a song with a faster pace, where a beat is longer: he must not leave the picture), not within REST beats of coming apart. The slide is a critically damped spring in beats.
//   Both cameras take a change of speed softly (a trip, a boost): the runner drifts at most a quarter of a beat from his place and back. A thing and a runner are always placed with
//   the same camera, so whatever the camera does a thing at beat q is at the feet when `pos` is q.
import { VIEW, THEMES, ANIMALS, SONGS } from '../core/catalog.js';
import { createLayout } from './layout.js';
import { DrawList, Fx, Spring, createChance, clamp, num, pooOf, PUFF, SPARK } from './parts.js';
import { Runner } from './runner.js';
import { Track } from './track.js';
import { Finale } from './finale.js';
// A FUN RUN (race.solo): one runner on one floor (N is 1). The camera is his, nothing ever comes apart, there is no slab, and the end scene is the winner's half of it.

const APART = 1.3, JOIN = 1.2, REST = 2, SLIDE = 3, SOFT = 3.2, PUSH = 0.18, NONE = [];

export function createStage({ race, players, theme = 'bathroom', point = null } = {}) {
  race = race || {}; const who = players || race.players || [], rs = () => race.runners || NONE, idOf = (p) => { const a = (who[p] && who[p].friend) || (rs()[p] && rs()[p].friend); return ANIMALS[a] ? a : p ? 'cow' : 'rabbit'; }, N = race.solo ? 1 : 2, both = N < 2 ? [0] : [0, 1], ids = both.map(idOf);
  const track = race.track || {}, pace = clamp(num((SONGS[track.id] || {}).pace, 1), 0.5, 3), seed = num(race.seed, 1) * 7919 + 17, fx = new Fx(seed), D = new DrawList();
  const S = {
    W: VIEW.w, H: VIEW.h, theme: THEMES[theme] ? theme : 'bathroom', cam: { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }, strips: [], items: D.items, itemN: 0, fx: fx.out, figures: [], fluids: [], events: [], state: { busy: false, scene: 'count', split: 0 }, layout: null,
  };
  // what the parts below share
  const I = { race, strips: S.strips, D, fx, R: createChance(seed), ask: point, time: 0, beat: num(race.beat, -4), bps: clamp(num(track.bpm, 120), 40, 260) / 60, length: num(race.length, num(track.beats, 100) - 8), pulse: 0, runners: null, n: N, pace,
    emit(type, p, more) { S.events.push({ type, p, ...more }); }, jolt(p) { shake[p] = 1; }, cheer };
  const shake = [0, 0], runners = I.runners = both.map((p) => new Runner(p, ids[p], I)), tracks = both.map((p) => new Track(p, I, ids)), fin = new Finale(I);
  S.figures = runners.map((r) => r.fig);
  const split = new Spring(0), tilt = new Spring(0), soft = [new Spring(), new Spring(), new Spring()], lastTop = [0, 0, 0], lastV = [0, 0, 0]; let settle = false, apart = false, changed = -99, first = true, lastRace = NaN, lost = 0, phase = '', counted = 0, half = -1e9, oops = 0, leader = -1, lead = 0, slabJolt = 0, wide = 1;

  function cheer(p, big) {
    const L = S.strips[p], r = runners[p], x = big ? r.fig.x : L.x + I.length * L.beatPx - L.scroll, k = L.laneK[1]; for (let i = 0; i < (big ? 26 : 34); i++) { const q = fx.part(p, i % 3 ? SPARK[0] : 'star', x - L.x + L.scroll + I.R.range(-60, 60) * k, L.laneY[0] - I.R.range(60, 170) * k, I.R.range(-260, 260) * k, -I.R.range(60, 420) * k, 1.4, (i % 3 ? 0.9 : 0.45) * k, 0.4 * k, i % 3 ? [0xffd24a, 0xf0227a, 0x56c8c2][i % 9 % 3] : 0, 700 * k, 0.6, 1, 4); q.floor = L.laneY[i % 3]; }
    fx.text(L.w / 2, Math.max(L.top + 64, L.laneY[0] - 130 * k), big ? 'Relief!' : N < 2 ? 'Made it!' : `${ANIMALS[ids[p]].name} is first!`, 'finish', p, 64 * k + 14, 1.7, p);
  }
  function say(e) {
    const p = e.p === 0 || e.p === 1 ? e.p : -1;
    switch (e.type) {
      case 'count': count(e.n); return;
      case 'go': { const C = S.layout.count; fx.text(C.x, C.y, 'Go!', 'go', -1, C.size, 0.9 / I.bps, -1); return; }
      case 'finish': if (p >= 0) fin.finish(p, e.place); return;
      case 'lead': if (p >= 0 && I.beat > 2) { const L = S.strips[p]; fx.text(L.w / 2, Math.max(L.top + 60, L.laneY[0] - 130 * L.laneK[0]), `${ANIMALS[ids[p]].name} leads!`, 'lead', p, 50 * L.laneK[2] + 10, 1.1, p); } return;
    }
    if (p >= 0 && !fin.on) { runners[p].handle(e); if (e.type === 'splat' && e.lob && N > 1) runners[1 - p].gotThem(); }
  }
  function count(n) { const C = S.layout.count; counted = n; fx.text(C.x, C.y, String(n), 'count', -1, C.size, 0.9 / I.bps, -1); }

  /* ---------------------------------------------------------------- a step */
  S.step = (dt = 1 / 60) => step(dt, false);
  function step(dt, quiet) {                                          // quiet: nothing new has happened, only draw it again (a new shape of sheet, a skip)
    S.events.length = 0; dt = clamp(num(dt), 0, 0.25); const st = race.state || {}, was = I.beat, raw = num(race.beat, lastRace); I.time += dt; I.length = num(race.length, I.length);
    // the rules may stop their clock when it is over; the scene goes on in the same time
    if (Number.isFinite(raw) && raw !== lastRace) { I.beat = Math.max(first ? -1e9 : was, raw + lost); lastRace = raw; } else if (st.phase === 'over') { lost += dt * I.bps; I.beat = was + dt * I.bps; }
    const db = first ? 0 : I.beat - was, frac = I.beat - Math.floor(I.beat); I.pulse = Math.exp(-frac * 5.5);
    const f = Math.floor(I.beat * 2 + 1e-6), foot = !first && f > half; half = f;
    for (const L of S.strips) L.beat = I.beat;
    if (st.phase !== phase) { phase = st.phase; if (phase === 'count' || !phase) S.state.scene = 'count'; else if (phase !== 'over') S.state.scene = 'run'; }
    if (!quiet) for (const e of race.events || NONE) if (e) try { say(e); } catch (err) { if (oops++ < 4) console.error('[stage]', e.type, err); }
    if (phase === 'count' && st.count > 0 && st.count !== counted) count(st.count);
    const list = rs(); for (let p = 0; p < N; p++) { const r = list[p] || NONE, a = runners[p]; a.read(r); a.vp = Math.max(0, num(fin.where(p, r), a.vp)); }
    if (phase === 'over' && !fin.on) { fin.start(); if (N > 1) { fin.puddle.fluid.color = pooOf(ids[1 - fin.w]).slice(); S.fluids = [fin.puddle.fluid]; } S.state.busy = true; S.state.scene = 'finish'; }
    fin.step(dt); cameras(db, dt, list);
    D.start(); for (let p = 0; p < N; p++) {
      const r = list[p] || NONE, a = runners[p]; if (fin.on) tracks[p].fade = Math.max(0, tracks[p].fade - dt * 4); tracks[p].step(race.things && race.things[p], r, a);
      if (fin.act(p, a, r)) { const o = D.add('shadow', a.fig.x, a.Y() + 3, p, 0, 0.8 * a.K()); o.al = 0.6; a.fx(dt, foot, a.fig.pose === 'run', a.K(), a.W(a.vp), a.Y(), 0, 0); } else a.step(r, dt, foot);
    }
    fin.draw(dt); if (N > 1) slab(dt); D.end(); S.itemN = D.n; fx.step(dt); fx.place(S.strips);
    if (fin.ended && S.state.busy) { S.state.busy = false; S.state.scene = 'result'; } first = false;
  }

  function cameras(db, dt, list) {
    const a = Math.min(runners[0].vp, I.length), b = N < 2 ? a : Math.min(runners[1].vp, I.length), top = Math.max(a, b), gap = Math.abs(a - b), at = [a, b, top]; lead = gap; leader = gap < 0.5 ? -1 : a > b ? 0 : 1; runners[0].ahead = a - b; if (N > 1) runners[1].ahead = b - a;
    if (!apart && gap > 1 + (APART - 1) * wide * wide) { apart = true; changed = I.beat; S.events.push({ type: 'split', p: leader, on: true }); burstSlab(); } else if (apart && gap < 1 + (JOIN - 1) * wide * wide && I.beat - changed > REST) { apart = false; changed = I.beat; S.events.push({ type: 'split', p: leader, on: false }); }
    if (settle) { settle = false; if (apart) S.events.push({ type: 'split', p: leader, on: false }); apart = false; split.set(0); tilt.set(0); for (let i = 0; i < 3; i++) { soft[i].set(0); lastTop[i] = at[i]; lastV[i] = 0; } }      // a skip: everything is at once where it would have come to rest
    const s = clamp(split.step(apart ? 1 : 0, SLIDE / wide, db), 0, 1); S.state.split = s < 0.002 ? 0 : s > 0.998 ? 1 : s;                  // what others read; the cameras go by the spring itself, so nothing snaps
    const front = a >= b ? 0 : 1, push = (p) => (list[p] && list[p].state === 'boost' && !fin.on ? PUSH : 0);
    for (let i = 0; i < 3; i++) {
      if (first) { lastTop[i] = at[i]; lastV[i] = 0; soft[i].set(0); continue; }
      if (db > 1e-6) { const d = at[i] - lastTop[i], v = clamp(d / db, 0, 4), rest = d < 0 && d > -1 ? 0 : d - v * db;      // washed back by a jet: the camera goes back with him
        soft[i].v += v - lastV[i]; soft[i].x += Math.abs(rest) > 1e-9 ? clamp(rest, -3, 3) : 0; lastV[i] = v; lastTop[i] = at[i]; soft[i].step(push(i === 2 ? front : i), SOFT, db); }
    }
    for (let p = 0; p < N; p++) { const L = S.strips[p], sp = split.x, cam = (top - soft[2].x) * (1 - sp) + (at[p] - soft[p].x) * sp; L.cam = cam; L.scroll = cam * L.beatPx - L.runnerX; }
    if (N < 2) return; const up = S.strips[0].y < S.strips[1].y ? 0 : 1; tilt.step(apart && leader >= 0 ? (leader === up ? 1 : -1) : 0, 2.6, db || dt);
  }

  function burstSlab() { const G = S.layout.slab; slabJolt = 1; for (let i = 0; i < 12; i++) { const x = S.W * (i + 0.5) / 12; fx.part(-1, PUFF[i % 3], x, G.y + (i & 1 ? 16 : -16) * G.k, I.R.range(-60, 60), (i & 1 ? 1 : -1) * I.R.range(20, 90), 0.6, 0.3, 0.9, 0xe9ddc6, 0, 2, 0.6, 3); } }
  /** The slab between the floors, and the tag on it. */
  function slab(dt) {
    const G = S.layout.slab, T = S.layout.gap, a = tilt.x * G.tilt; slabJolt *= Math.exp(-dt * 7); const y = G.y + Math.sin(I.time * 70) * 3 * slabJolt; D.add('divider', G.x, y, -1, 3, G.k, a);
    const n = Math.floor(num((race.state || NONE).gap, lead) + 0.01), show = S.state.split * clamp(split.x * 1.6 - 0.4, 0, 1); T.a = a; T.x = G.x; T.y = y; T.al = n > 0 ? show : 0; T.lead = n; T.leader = leader; T.text = '+' + n; T.k = G.k * 1.05 * (0.6 + 0.4 * show) * (1 + 0.06 * I.pulse); if (T.al > 0.01) { const o = D.add('gap.tag', T.x, T.y, -1, 4, T.k, a); o.al = T.al; }
  }

  S.resize = () => {
    S.W = VIEW.w; S.H = VIEW.h; S.cam.x = VIEW.w / 2; S.cam.y = VIEW.h / 2; const L = S.layout = createLayout(N < 2, pace); wide = 1 / S.layout.pace; fx.clear();
    for (let p = 0; p < N; p++) { const q = L.strips[p], o = S.strips[p] || (S.strips[p] = {}); Object.assign(o, q); o.theme = S.theme; o.beat = I.beat; o.scroll = num(o.cam) * o.beatPx - o.runnerX; }
    if (!first) step(0, true);
  };
  S.skip = () => { if (!S.state.busy || !fin.on) return; const ev = S.events.slice(); fin.finishNow(); settle = true; fx.clear(); step(0, true); S.events.unshift(...ev); S.state.busy = false; S.state.scene = 'result'; };
  S.debug = { runners, tracks, fin, split, soft, inner: I };
  S.resize(); step(0, true); return S;
}
