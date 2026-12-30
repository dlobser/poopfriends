// One round, from "find yourself" to who won it and how. Fixed steps; the same seed and the same presses give the same round.
import { TUNE as T } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
import { makeRoom } from './room.js';
import { makeBody, stepBodies, leave, inFront } from './body.js';
import { Brain } from './brain.js';
import { createWatch } from './watch.js';
import { createCpu } from './cpu.js';
import { cellX, cellY } from './path.js';

export function createRound({ seed = 1, tall = false, friend = 'rabbit', first = true, cpu = [0, 0], place } = {}) {
  const r = createRng(mix(seed, 1)), room = makeRoom({ seed: mix(seed, 2), tall, place }), H = 1 / T.hz, N = T.crowd, bodies = [], brains = [];
  // everybody somewhere: a few already sitting, the rest apart from each other
  const seats = r.shuffle(room.spots.map((_, i) => i).filter((i) => room.spots[i].seat)).slice(0, 4);
  for (let i = 0; i < N; i++) {
    let b; if (i < seats.length) { const s = room.spots[seats[i]]; b = makeBody(i, s.x, s.y, s.face); b.spot = seats[i]; b.seat = true; s.by = i; b.pose = 'sit'; }
    else for (let k = 0; k < 400; k++) { let c; do c = r.int(room.grid.n); while (room.grid.shut[c]); const x = cellX(room.grid, c) + r.range(-10, 10), y = cellY(room.grid, c) + r.range(-10, 10); b = makeBody(i, x, y, r.int(8)); if (k > 300 || bodies.every((o) => Math.hypot(o.x - x, o.y - y) > (k < 150 ? 105 : 60))) break; }
    b.idle = r.range(0, 5); bodies.push(b); brains.push(new Brain(createRng(mix(seed, 100 + i)), room, i));
  }
  const ia = r.int(N); let ib = r.int(N - 1); if (ib >= ia) ib++; const me = [ia, ib];
  const round = {
    seed, friend, room, bodies, clouds: [], me, input: [0, 1].map(() => ({ dir: -1, hold: false, accuse: false })), events: [], phase: 'find', time: 0, left: T.time, findLeft: first ? T.findFirst : T.find, findAll: first ? T.findFirst : T.find,
    gasT: T.gasEvery, shown: [0, 0], over: null, overT: 0, verdict: null, cpu, first,
    /** what the players themselves know, and the tests. Nothing on the screen may use it before the round is over */
    hidden: { gas: [0, 0], charge: [0, 0], pts: [0, 0], deals: [0, 0], accused: [0, 0], waitT: [0, 0], held: [false, false] },
  };
  const hid = round.hidden, due = [], tells = [], decoys = [], ev = (type, o) => round.events.push(o ? { type, ...o } : { type }); let cloudId = 0, acc = 0, saidTick = 99;
  const eyes = createWatch(N), minds = [0, 1].map((p) => (cpu[p] ? createCpu({ level: cpu[p], p, id: me[p], brain: brains[me[p]], room, r: createRng(mix(seed, 50 + p)) }) : null));
  const isPlayer = (b) => b.id === ia || b.id === ib, alive = (b) => !b.gone && !b.huff;

  function deal(b, big, p) {
    const a = r() * 6.283, d = T.scatter * r();      // it does not show exactly where it was dealt
    due.push({ t: round.time + T.cloudDelay, x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, big, p }); if (big) b.wobbleT = T.wobble; ev('deal', { hidden: true, p, big });
    if (p >= 0) { hid.deals[p]++; hid.gas[p] -= big ? 2 : 1; }
  }
  function gasIn() {
    for (const p of [0, 1]) hid.gas[p] = Math.min(T.gasMost, hid.gas[p] + 1); ev('gas'); round.gasT = T.gasEvery;
    // the game's animals have gas of their own, and are as likely to be quick with it as a player
    const crowd = bodies.filter((b) => alive(b) && !isPlayer(b)), want = T.decoys * crowd.length / (N - 2); let n = Math.floor(want) + (r() < want % 1 ? 1 : 0); if (n && r() < 0.18) n--; else if (r() < 0.18) n++;
    for (; n > 0 && crowd.length; n--) decoys.push({ t: round.time + 0.2 + T.gasEvery * 0.95 * r() ** 1.35, id: crowd[r.int(crowd.length)].id, big: r() < T.decoyBig });
  }
  function hands(p, dt) {
    const I = round.input[p], b = bodies[me[p]]; b.want = I.dir;
    if (round.phase !== 'run' || b.blushT > 0) { hid.charge[p] = 0; hid.held[p] = I.hold; I.accuse = false; return; }
    hid.waitT[p] = Math.max(0, hid.waitT[p] - dt);
    // a press that began before play does not count: let go first
    if (I.hold && !hid.held[p]) { if (hid.gas[p] > 0) hid.charge[p] += dt; if (hid.charge[p] >= T.maxHold) { deal(b, hid.gas[p] > 1, p); hid.charge[p] = 0; hid.held[p] = true; } }
    else if (!I.hold) { if (hid.charge[p] > 0) deal(b, hid.charge[p] >= T.bigHold && hid.gas[p] > 1, p); hid.charge[p] = 0; hid.held[p] = false; }
    if (I.accuse) { I.accuse = false; if (hid.waitT[p] <= 0) accuse(p, b); }
  }
  const target = (b) => inFront(b, bodies);
  function accuse(p, b) {
    const o = target(b); if (!o || round.phase !== 'run') return; hid.accused[p]++; leave(b, room.spots); b.pointT = T.point; b.pose = 'point'; b.poseT = 0;
    round.phase = 'point'; round.verdict = { by: b.id, target: o.id, right: o.id === me[1 - p], p, t: T.point }; ev('point', { by: b.id, target: o.id, x: b.x, y: b.y });
  }
  function judge() {
    const v = round.verdict, b = bodies[v.by], o = bodies[v.target];
    if (v.right) { ev('right', { x: o.x, y: o.y }); end(v.p, 'caught', v); return; }
    ev('wrong', { x: b.x, y: b.y }); b.pointT = 0; b.blushT = T.blush; hid.waitT[v.p] = T.again; round.phase = 'run'; walkOut(o, 'huff'); ev('huff', { id: o.id, x: o.x, y: o.y });
  }
  function walkOut(b, how) { leave(b, room.spots); b[how] = true; b.act = ''; b.waveT = b.waveIn = 0; const m = brains[b.id]; if (!m.go(b, room.exit.x, room.exit.y, { stop: 14, order: true })) { b.gone = true; ev('out', { id: b.id }); } m.slack = 0.45; }
  function end(winner, why, v = null) {
    round.phase = 'over'; round.over = { winner, why, by: v ? v.by : -1, target: v ? v.target : -1, pts: [...hid.pts] }; round.overT = 0;
    for (const p of [0, 1]) { const b = bodies[me[p]]; if (b.gone) continue; b.blushT = b.pointT = b.wobbleT = b.waveT = 0; if (b.seat || b.spot >= 0) leave(b, room.spots); keep(b); b.act = winner < 0 ? 'shrug' : p === winner ? (why === 'caught' ? 'cheer' : 'bow') : 'down'; b.aim = 2; b.pose = b.act; b.poseT = 0; }
    if (why === 'dealt') { const w = bodies[me[winner]]; for (const b of bodies) if (b !== w && !b.gone && !b.huff) walkOut(b, 'flee'); }
    ev('over', { ...round.over });
  }
  const keep = (b) => { b.vx = b.vy = 0; b.moving = false; };

  function one(dt) {
    round.time += dt;
    if (round.phase === 'point') { const v = round.verdict; v.t -= dt; bodies[v.by].poseT += dt; if (v.t <= 0) judge(); return; }      // everything holds its breath
    if (round.phase === 'find') { round.findLeft -= dt; if (round.findLeft <= 0) { round.phase = 'run'; ev('go'); gasIn(); } }
    else if (round.phase === 'run') { round.left -= dt; round.gasT -= dt; if (round.gasT <= 0) gasIn(); const s = Math.ceil(round.left); if (s <= 5 && s < saidTick && s > 0) { saidTick = s; ev('tick', { n: s }); } }
    else round.overT += dt;
    const live = round.phase !== 'over';
    if (live) { if (minds[0] || minds[1]) { eyes.look(round); for (const p of [0, 1]) if (minds[p]) minds[p].step(dt, eyes, bodies[me[p]], bodies, round.input[p]); } hands(0, dt); if (round.phase === 'run') hands(1, dt); else if (round.phase === 'find') hands(1, dt); if (round.phase === 'point') return; }
    for (const b of bodies) {
      if (b.gone || (isPlayer(b) && !b.huff && !b.flee)) { if (!live) b.want = -1; continue; }
      b.want = !live && !b.huff && !b.flee ? -1 : brains[b.id].think(b, bodies, dt);
      if ((b.huff || b.flee) && (Math.hypot(b.x - room.exit.x, b.y - room.exit.y) < 30 || brains[b.id].mode === 'stay')) { b.gone = true; b.want = -1; ev('out', { id: b.id, x: room.exit.x, y: room.exit.y }); }
    }
    stepBodies(bodies, room, dt);
    for (let i = decoys.length - 1; i >= 0; i--) if (round.time >= decoys[i].t) { const d = decoys[i], b = bodies[d.id]; decoys.splice(i, 1); if (live && alive(b) && round.phase === 'run') { deal(b, d.big, -1); if (r() < 0.6) brains[b.id].hurry(r.range(0.2, 1.6)); } }
    for (let i = 0; i < due.length; i++) {
      const d = due[i]; if (round.time < d.t) continue; due.splice(i--, 1); if (!live || round.phase !== 'run') continue; const life = d.big ? T.bigLife : T.cloudLife;
      const pub = { id: cloudId++, x: d.x, y: d.y, big: d.big, at: round.time }, c = { ...pub, pub, t: 0, life }; round.clouds.push(c); ev('cloud', { x: d.x, y: d.y, big: d.big });
      const R = d.big ? T.bigSmell : T.smell; for (const b of bodies) { if (!alive(b)) continue; if (!b.moving && Math.hypot(b.x - d.x, b.y - d.y) < R) b.waveIn = r.range(0.1, 0.7); if (!isPlayer(b)) brains[b.id].smell(b, pub); }
      for (const p of [0, 1]) if (minds[p]) minds[p].smell(bodies[me[p]], pub);
      if (d.p >= 0) { const n = d.big ? 2 : 1; hid.pts[d.p] += n; tells.push({ t: round.time + r.range(T.tellMin, T.tellMax), p: d.p, n }); if (hid.pts[d.p] >= T.need) { end(d.p, 'dealt'); break; } }
    }
    for (let i = round.clouds.length - 1; i >= 0; i--) { const c = round.clouds[i]; c.t += dt; if (c.t >= c.life) round.clouds.splice(i, 1); }
    for (let i = tells.length - 1; i >= 0; i--) if (round.time >= tells[i].t) { const t = tells[i]; tells.splice(i, 1); if (live) { round.shown[t.p] += t.n; ev('score', { p: t.p, n: round.shown[t.p] }); } }
    if (round.phase === 'run' && round.left <= 0) { round.left = 0; const [a, b] = hid.pts; end(a === b ? -1 : a > b ? 0 : 1, a === b ? 'draw' : 'time'); }
    if (round.phase === 'over') { round.shown[0] = hid.pts[0]; round.shown[1] = hid.pts[1]; }
  }
  round.step = (dt) => { round.events.length = 0; acc += Math.min(0.1, dt); while (acc >= H - 1e-9) { acc -= H; one(H); } };
  round.target = (p) => target(bodies[me[p]]);
  round.minds = minds; round.brains = brains;
  round.debug = { deal: (p, big) => { hid.gas[p] = 2; deal(bodies[me[p]], !!big, p); }, end, accuse: (p, id) => { const b = bodies[me[p]], o = bodies[id]; leave(b, room.spots); b.x = o.x - 60; b.y = o.y; b.face = b.aim = 0; keep(b); hid.waitT[p] = 0; const was = target(b); if (was !== o) { b.x = o.x + 60; b.face = b.aim = 4; } accuse(p, b); return round.verdict; } };
  return round;
}
