// A small made-up race with exactly the shapes of CONTRACT.md section 3, to build and test the stage against before (or without) the real rules.
// Not the rules: runners play themselves, `slack` is how often each gets something wrong.
import { RACE, SONGS, ANIMALS } from '../js/core/catalog.js';

export function fakeRace({ song = 'dash', friends = ['rabbit', 'cow'], seed = 3, slack = [0.06, 0.14] } = {}) {
  const T = SONGS[song], bps = T.bpm / 60, length = T.beats - RACE.finishTail; let s = seed * 7919 + 5; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const chart = []; let id = 0; const KINDS = ['block', 'low', 'wall', 'block', 'snack', 'block', 'snack'];
  for (let q = RACE.lead; q < length - 1; q += rnd() < 0.25 * (T.level - 1) ? 0.5 : rnd() < 0.5 ? 1 : 2) {
    const kind = q < 10 ? 'block' : KINDS[Math.floor(rnd() * KINDS.length)], lane = kind === 'wall' ? -1 : Math.floor(rnd() * 3); chart.push({ id: id++, beat: q, lane, kind, snack: kind === 'snack' ? ['beans', 'chili', 'donut'][id % 3] : undefined });
    if (kind === 'block' && rnd() < 0.5) chart.push({ id: id++, beat: q, lane: (lane + 1) % 3, kind: rnd() < 0.5 ? 'low' : 'block' });
  }
  const mk = (p) => ({ friend: friends[p], lane: 1, from: 1, to: 1, laneT: 1, y: 0, air: false, state: 'wait', stateT: 0, pos: 0, speed: 0, safe: 0, gut: 0, streak: 0, best: 0, clean: 0, near: 0, off: 0, score: 0, trips: 0, snacks: 0, finished: false, finishBeat: null, _next: -1, _for: 0, _plan: new Set() });
  const R = { time: -RACE.countIn / bps, beat: -RACE.countIn, seed, track: { id: song, bpm: T.bpm, beats: T.beats, accents: [], sections: [] }, chart, length, runners: [mk(0), mk(1)], things: [0, 1].map(() => chart.map((c) => ({ ...c, state: 'there' }))), state: { phase: 'count', leader: -1, gap: 0, winner: null, count: 4 }, events: [], players: friends.map((f) => ({ friend: f, name: ANIMALS[f].name, cpu: 2 })) };
  const ev = (type, p, m) => R.events.push({ type, p, ...m }); let lastBeat = -5, lastGap = 0;
  const set = (r, st) => { r.state = st; r.stateT = 0; r._for = 0; };
  const act = {
    move(p, d) { const r = R.runners[p], to = r.lane + d; if (r.laneT < 1 || !['run', 'jump'].includes(r.state)) return; if (to < 0 || to > 2) { ev('bump', p); return; } r.from = r.lane; r.to = to; r.laneT = 0; good(p); ev('move', p, { from: r.from, to, judge: 'clean' }); },
    jump(p) { const r = R.runners[p]; if (r.state !== 'run') return; set(r, 'jump'); good(p); ev('jump', p, { judge: 'clean' }); },
    trip(p, t) { const r = R.runners[p]; if (r.finished) return; set(r, 'trip'); r.trips++; r.streak = 0; ev('trip', p, { id: t ? t.id : -1, kind: t ? t.kind : 'low' }); },
    slip(p, t) { const r = R.runners[p]; if (r.finished) return; set(r, 'slip'); r.streak = 0; ev('slip', p, { id: t ? t.id : -1 }); },
    boost(p, n = 2) { const r = R.runners[p]; if (r.finished || r.state === 'wait') return; set(r, 'boost'); r._len = n; r.gut = 0; r.y = 0; ev('boost', p, { beats: n, judge: n > 1 ? 'clean' : 'near' }); },
    drop(p) { const r = R.runners[p], o = R.runners[1 - p]; r.gut = Math.max(0, r.gut - 0.5); const t = { id: 'poo' + id++, beat: Math.ceil(Math.max(o.pos + RACE.dropAhead, r.pos)), lane: r.lane, kind: 'poo', by: p, state: 'there' }; R.things[1 - p].push(t); ev('drop', p, { to: 1 - p, id: t.id, beat: t.beat, lane: t.lane }); },
    gut(p, g = 1) { R.runners[p].gut = g; if (g >= 1) ev('gut', p, { full: true }); },
    lead(p, n) { R.runners[p].pos += n; }, end(p) { const r = R.runners[p], d = Math.floor(length - 3 - r.pos); if (d > 0) for (const q of R.runners) q.pos += d; },
  };
  const good = (p) => { const r = R.runners[p]; r.streak++; r.clean++; r.score++; const was = r.gut; r.gut = Math.min(1, r.gut + RACE.gutClean); if (was < 1 && r.gut >= 1) ev('gut', p, { full: true }); if (r.streak >= RACE.streak) ev('streak', p, { n: r.streak }); };
  function sub(dt) {
    if (R.state.phase === 'over') return; R.time += dt; R.beat = R.time * bps; const db = dt * bps, b = Math.floor(R.beat + 1e-9);
    if (b !== lastBeat) { lastBeat = b; ev('beat', -1, { n: b, bar: b % 4 === 0 }); if (b < 0) { R.state.count = -b; ev('count', -1, { n: -b }); } if (b === 0) { R.state.phase = 'run'; R.state.count = 0; ev('go', -1); for (const r of R.runners) set(r, 'run'); } }
    if (R.beat < 0) { for (const r of R.runners) r.stateT += dt; return; }
    for (let p = 0; p < 2; p++) {
      const r = R.runners[p]; r.stateT += dt; if (r.finished) continue; const t = r.stateT * bps, stop = r.state === 'trip' || r.state === 'slip', was = r.pos; r.safe = Math.max(0, r.safe - db);
      r.speed = stop ? 0 : r.state === 'boost' ? 2 : 1; r.pos += db * r.speed; if (r.laneT < 1) { r.laneT = Math.min(1, r.laneT + db / RACE.switch); if (r.laneT >= 0.5) r.lane = r.to; if (r.laneT >= 1) r.from = r.to; }
      if (r.state === 'jump') { const u = Math.min(1, t / RACE.jump); r.y = 4 * u * (1 - u); if (u >= 1) { r.y = 0; set(r, 'run'); ev('land', p); } } r.air = r.y > 0;
      const snap = () => { r.pos = R.beat + Math.round(r.pos - R.beat); };
      if (stop && t >= (r.state === 'trip' ? RACE.trip : RACE.slip)) { set(r, 'run'); r.safe = RACE.tripSafe; snap(); ev('up', p); } if (r.state === 'boost' && t >= r._len) { set(r, 'run'); snap(); ev('boostend', p); }
      for (const c of R.things[p]) {
        if (c.state !== 'there') continue; const d = c.beat - r.pos, mine = c.lane < 0 || c.lane === r.lane;
        if (d > 0.36 && d < 0.5 && r.state === 'run' && r.laneT >= 1 && mine && !r._plan.has(c.id) && c.kind !== 'snack') { r._plan.add(c.id); if (rnd() > slack[p]) { if (c.kind === 'block' || (c.kind === 'low' && rnd() < 0.4)) act.move(p, r.lane === 0 ? 1 : r.lane === 2 ? -1 : rnd() < 0.5 ? -1 : 1); else act.jump(p); } }
        if (was < c.beat && r.pos >= c.beat) { const over = r.y > 0.3 && c.kind !== 'block'; if (!mine) c.state = 'passed'; else if (c.kind === 'snack') { c.state = 'taken'; r.snacks++; act.gut(p, Math.min(1, r.gut + RACE.gutSnack)); ev('snack', p, { id: c.id, snack: c.snack }); } else if (over || r.state === 'boost' || r.safe > 0) { c.state = 'passed'; ev('clear', p, { id: c.id, kind: c.kind }); } else if (r.state === 'run' || r.state === 'jump') { c.state = 'hit'; r.y = 0; r.pos = c.beat; act[c.kind === 'poo' ? 'slip' : 'trip'](p, c); break; } }
      }
      if (r.gut >= 1 && r.state === 'run' && rnd() < db * 0.4) act.boost(p, rnd() < 0.6 ? 2 : 1); else if (r.gut >= 0.6 && r.state === 'run' && rnd() < db * 0.12) act.drop(p);
      if (r.pos >= length) { r.finished = true; r.finishBeat = R.beat; set(r, 'done'); const place = R.runners[1 - p].finished ? 2 : 1; if (place === 1) { R.state.winner = p; R.state.phase = 'finish'; R._end = R.beat + RACE.finishTail; } ev('finish', p, { place }); }
    }
    const [a, c] = R.runners, gap = Math.min(RACE.maxGap, Math.abs(a.pos - c.pos)); R.state.gap = gap; if (Math.round(gap) !== lastGap) { lastGap = Math.round(gap); ev('gap', a.pos > c.pos ? 0 : 1, { beats: lastGap }); } const l = gap < 0.5 ? R.state.leader : a.pos > c.pos ? 0 : 1; if (l !== R.state.leader) { R.state.leader = l; ev('lead', l); }
    if (R.state.phase === 'finish' && ((a.finished && c.finished) || R.beat > R._end)) { R.state.phase = 'over'; ev('over', -1, { winner: R.state.winner }); }
  }
  R.step = (dt) => { R.events.length = 0; for (let n = Math.max(1, Math.ceil(dt / 0.02)), i = 0; i < n; i++) sub(dt / n); }; R.press = () => {}; R.act = act; return R;
}
