// One run: six cards over the park (CONTRACT.md section 1). Pure: the same seed and the same hands give the same run.
//   run.hands[p] = { x: -1|0|1, y: -1 (dive) | 0 | 1 (flap), poop: bool };  run.step(dt);  run.events: what happened in this step, [{ type, a, x, y, b }]
//   run.state = { phase: 'ready' (on the first branch, the clock waits) | 'play' | 'settled' | 'over', n (the card, 0..5), clock, score, time, slow }
import { BODY, CARDS, PACES, POINTS, SPECIALS, TUNE as T, WORLDS } from '../core/catalog.js';
import { createRng } from './rng.js';
import { covered, createPark, gap } from './park.js';
import { HELD, createPeople, feetY, headX, headY, heldR, heldX, heldY, hitPerson, stepPeople } from './people.js';
import { createBird, sit, stepBird } from './flight.js';
import { cards, deal, fits, thingOf } from './cards.js';

const H = 1 / T.hz, G = T.gravity, DOTS = 64;

export function createRun({ world: worldId = 'park', pace: paceId = 'regular', seed = 1, first = false, card = '', at = 0 } = {}) {
  const rng = createRng(seed), world = WORLDS[worldId] || WORLDS.park, park = createPark(world), pace = PACES[paceId] || PACES.regular, people = createPeople(rng, park, pace, world, { first }), ground = world.at, home = park.perches.find((q) => q.t.more.home);
  const run = {
    seed, world, worldId: world.id, paceId, pace, rng, park, people, things: park.things, birds: [createBird(0, home.x, home.y + 26)], hands: [{ x: 0, y: 0, poop: false }], poops: [], splats: [], events: [], used: new Set(), specials: {}, results: [], card: null,
    state: { phase: 'ready', n: 0, clock: pace.time, score: 0, time: 0, t: 0, slow: 1, dropped: 0, landed: 0, rings: 0, best: '', wait: T.wait }, arc: { n: 0, x: new Float32Array(DOTS), y: new Float32Array(DOTS), hit: '', ex: 0, ey: 0, time: 0, person: -1 }, frozen: false,
  };
  const S = run.state, ev = run.events; run.emit = (type, a = 0, x = 0, y = 0, b = 0) => { ev.push({ type, a, x, y, b }); };
  sit(run.birds[0], home); if (at) { const b = run.birds[0]; b.sat = null; b.x = at; b.y = 700 + ground(at); b.s = T.cruise; b.since = 0; }

  /* ------------------------------------------------------------------ what a poop at x, y touches */
  const HIT = { type: '', i: -1, shape: null, head: false };
  function touch(x, y) {
    HIT.i = -1; HIT.shape = null; HIT.head = false; const r0 = T.r, aim = run.card && !run.card.result && run.card.kind === 'person' ? run.card.who : -1;
    for (const p of people) {
      const dx = x - p.x; if (dx > 300 || dx < -300) continue; const up = p.open, f = feetY(p), r = p.i === aim ? r0 + T.kind : r0;
      if (up > 0.5 && Math.abs(dx - p.d * 8) < 74 && y > f + 186 && y < f + 226) { HIT.type = 'cover'; HIT.i = p.i; return HIT; }
      const what = HELD[p.item];
      if (what && !run.specials[what]) { const hx = x - heldX(p), hy = y - heldY(p), R = heldR(p); if (hx * hx + hy * hy < (R + r) * (R + r)) { HIT.type = 'held'; HIT.i = p.i; return HIT; } }
      const ax = x - headX(p), ay = y - headY(p), R = BODY.r + r; if (ax * ax + ay * ay < R * R) { HIT.type = 'person'; HIT.i = p.i; HIT.head = true; return HIT; }
      if (Math.abs(dx) < BODY.w + r * 0.6 && y < f + p.sit + BODY.shoulder + 12 && y > f) { HIT.type = 'person'; HIT.i = p.i; return HIT; }
    }
    const r = r0; for (const c of park.near(x)) if (gap(c, x, y) < r) { HIT.type = 'thing'; HIT.shape = c; return HIT; }
    if (park.mover && gap(park.mover.shape, x, y) < r) { HIT.type = 'thing'; HIT.shape = park.mover.shape; return HIT; }
    if (y <= ground(x) - 8) { HIT.type = 'ground'; return HIT; } return null;
  }
  const outX = (b) => b.x + (b.sat ? -26 * b.d : T.tail[0] * b.h), outY = (b) => b.y + T.tail[1];
  /** the dots: the same steps a real one takes, against the park as it stands this moment */
  run.aim = (b = run.birds[0]) => {
    const A = run.arc; let x = outX(b), y = outY(b), vx = b.vx, vy = b.vy, i = 0; A.n = 0; A.hit = ''; A.person = -1;
    for (; i < 600; i++) { if (i % 9 === 0 && A.n < DOTS) { A.x[A.n] = x; A.y[A.n++] = y; } vy -= G * H; x += vx * H; y += vy * H; const h = touch(x, y); if (h) { A.hit = h.type; A.person = h.type === 'person' || h.type === 'held' ? h.i : -1; A.shape = h.shape; break; } }
    A.ex = x; A.ey = y; A.time = i * H; return A;
  };
  function drop(b) {
    if (b.cool > 0) return; b.cool = T.again; if (b.belly <= 0) { run.emit('empty', b.p, b.x, b.y); return; }
    b.belly--; S.dropped++; run.poops.push({ x: outX(b), y: outY(b), vx: b.vx, vy: b.vy, p: b.p, t: 0, id: S.dropped }); run.emit('drop', b.p, b.x, b.y, b.s);
  }

  /* ------------------------------------------------------------------ it lands */
  function mark(x, y, size, who = -1, shape = null) {      // a splat that stays. On a person it goes along with them: dx, dy from their feet, as they face
    const L = run.splats, p = who >= 0 ? people[who] : null; const q = { x, y, size, who, dx: 0, dy: 0, thing: shape ? shape.t.id : -1, t: S.time, g: ground(x), ride: !!(shape && shape.rides), turn: rng() * 6.28, id: ++run.marks }; if (q.ride) { q.dx = x - park.mover.x; q.dy = y - park.mover.y; } if (p) { q.dx = Math.max(-34, Math.min(34, (x - p.x) * p.d)); q.dy = y - feetY(p); }
    L.push(q); if (L.length > T.splats) { let k = L.findIndex((s) => s.who < 0 && s.thing < 0); if (k < 0) k = 0; L.splice(k, 1); }
  }
  run.marks = 0;
  const seen = new Set();
  function land(q, h) {
    const { x, y } = q, type = h.type, who = h.i, shape = h.shape, c = run.card, on = c && !c.result, v = Math.hypot(q.vx, q.vy); let pts = 0, word = '', settle = ''; S.landed++;
    const p = who >= 0 ? people[who] : null, special = type === 'held' ? HELD[p.item] : shape ? shape.special : '';
    // was it what the card asked for?
    if (on && c.kind === 'thing') { if ((shape && shape.name && shape.name === c.what) || (c.what === 'coffee' && special === 'coffee' && (type === 'held' ? who === c.who : shape.owner === c.who)) || (type === 'held' && special === c.what && who === c.who)) { settle = 'named'; pts = Math.max(POINTS.named, SPECIALS[special].points); word = SPECIALS[special].word; } }
    else if (on && p && who === c.who && (type === 'person' || type === 'held')) { settle = h.head ? 'head' : 'body'; pts = POINTS[settle]; }
    if (special && !run.specials[special]) { const sp = SPECIALS[special]; run.specials[special] = sp.points; if (settle !== 'named') pts += sp.points; if (!S.best || SPECIALS[S.best].points < sp.points) S.best = special; run.emit('special', special, x, y, sp.points); }
    if (!settle && on && type === 'person') { settle = 'wrong'; pts = POINTS.wrong; }
    if (type === 'cover') { p.alert = Math.max(p.alert, 1); }
    /* the ring of splatter */
    const R = T.ring + v * T.ringFast; let n = 0; seen.clear(); if (shape) seen.add(shape.t.id);
    for (const o of people) { if (o === p) continue; const f = feetY(o), top = f + o.hy, dx = Math.max(0, Math.abs(x - o.x) - BODY.w), dy = y > top ? y - top : y < f ? f - y : 0; if (dx * dx + dy * dy > R * R || o.item === 'pram') continue; n++; o.jump = 0.55; if (o.hit <= 0) o.alert = Math.max(o.alert, 0.9); mark(o.x + Math.sign(x - o.x) * (14 + rng() * 14), Math.max(f + 40, Math.min(top + 12, y + rng.range(-40, 50))), 0.36, o.i); run.emit('jump', o.i, o.x, top); if (on && !settle && c.kind === 'person' && c.who === o.i) run.emit('close', o.i, o.x, top); }
    for (const o of park.near(x)) { if (seen.has(o.t.id) || o.roof) continue; if (gap(o, x, y) < R) { seen.add(o.t.id); n++; const sx = Math.max(o.lo, Math.min(o.hi, x)); mark(sx, o.r ? o.y : Math.min(o.y1, Math.max(o.y0, y)), 0.4, -1, o); } }
    S.rings += n; pts += n * POINTS.ring; const hitPart = type === 'person' || type === 'held'; mark(x, y, type === 'ground' ? 0.9 : 1, hitPart || type === 'cover' ? who : -1, shape);
    for (let i = 0; i < 4; i++) { const a = rng.range(-1, 1); if (type === 'ground') mark(x + a * R * 0.9, ground(x + a * R * 0.9) - 8 - rng() * 34, 0.22 + 0.16 * rng()); } if (hitPart) hitPerson(p);
    run.emit('splat', type, x, y, v); if (n) run.emit('ring', n, x, y);
    if (settle === 'wrong') word = 'wrong'; else if (settle === 'head' || settle === 'body') word = settle;
    if (settle) { if (settle !== 'wrong') { const more = Math.floor(Math.max(0, S.clock)) * POINTS.second; c.more = more; pts += more; } finish(settle, pts, word, x, y); } else if (pts) { S.score += pts; run.emit('points', pts, x, y); if (c && on) c.points += pts; else if (run.results.length) run.results[run.results.length - 1].points += pts; }
  }
  function finish(result, pts, word, x, y) { const c = run.card; c.result = result; c.points += pts; c.time = c.limit - Math.max(0, S.clock); S.score += pts; run.results.push({ n: c.n, text: c.text, result, points: c.points, time: c.time }); S.phase = 'settled'; S.t = 0; run.emit('settle', result, x, y, pts); if (word) run.emit('word', word, x, y); }
  function next(want) { run.card = deal(run, want); S.clock = run.card.limit; S.phase = S.phase === 'ready' ? 'ready' : 'play'; S.t = 0; run.emit('card', S.n); }

  function tick() {
    const dt = H; S.time += dt; S.t += dt; const b = run.birds[0], hand = run.hands[0];
    if (b.cool > 0) b.cool -= dt;
    // the button: a tap drops when it is let go of; held, it aims, slowly, for so long
    if (hand.poop && !b.held) { b.held = true; b.aimT = 0; b.aiming = b.belly > 0; if (b.belly <= 0) drop(b); } else if (!hand.poop && b.held) { b.held = false; if (b.aiming) { b.aiming = false; drop(b); } }
    if (b.aiming) { b.aimT += dt / S.slow; if (b.aimT > T.aimMax) { b.aiming = false; drop(b); } } S.slow = b.aiming && b.aimT > T.slowAfter ? T.slow : 1;
    stepBird(run, b, hand, dt);      // after the button: what the last picture's dots showed is what drops
    if (!run.frozen) { stepPeople(run, dt); if (park.mover) park.mover.step(dt); }
    for (let i = run.poops.length - 1; i >= 0; i--) { const q = run.poops[i]; q.t += dt; q.vy -= G * dt; q.x += q.vx * dt; q.y += q.vy * dt; const h = touch(q.x, q.y); if (h) { run.poops.splice(i, 1); land(q, h); } }
    if (S.phase === 'ready') { S.wait -= dt; if (!b.sat || S.wait <= 0) { S.phase = 'play'; run.emit('go'); } }
    else if (S.phase === 'play' && !run.stopped) { const was = S.clock; S.clock = Math.max(0, S.clock - dt); if (S.clock < 10 && Math.ceil(S.clock) !== Math.ceil(was) && S.clock > 0) run.emit('tick', Math.ceil(S.clock)); if (S.clock <= 0 && !run.poops.length) finish('late', 0, 'late', b.x, b.y + 90); }      // one that is still in the air counts
    else if (S.phase === 'settled' && S.t > T.settled && !run.poops.length) { if (S.n + 1 >= CARDS) { S.phase = 'over'; S.t = 0; run.emit('over', S.score); } else { S.n++; next(); } }
  }
  let left = 0;
  run.step = (dt) => { ev.length = 0; if (S.phase === 'over') { S.t += dt; return; } left += Math.min(0.1, dt) * S.slow; while (left >= H - 1e-9 && S.phase !== 'over') { left -= H; tick(); } };
  /* run.debug: for the tests, ?debug, and target(): where the thing or the person of the card is now (the stage puts the marker over it) */
  run.debug = { touch, land, next: (want) => { if (run.card && !run.card.result) run.results.push({ n: S.n, text: run.card.text, result: 'late', points: 0, time: 0 }); next(want); }, target() { const c = run.card; if (!c) return null; if (c.who < 0) { const q = thingOf(run, c.what), s = q.shape; return { x: s.r ? s.x : (s.x0 + s.x1) / 2, y: s.r ? s.y + s.r : s.y1, v: q.mover ? q.mover.vx : 0 }; } const p = people[c.who]; if (c.what === 'coffee') { const s = park.shapes.find((q) => q.special === 'coffee' && q.owner === c.who); if (s) return { x: s.x, y: s.y + 10, v: 0 }; } if (c.what) return { x: heldX(p), y: heldY(p) + 12, v: 0 }; return { x: headX(p), y: headY(p) + 26, v: p.hit > 0 || (p.t > 0 && p.flee <= 0) || !p.speed ? 0 : p.d * (p.flee > 0 ? T.flee : p.speed) }; }, covered: (p) => covered(park, headX(p), headY(p)), cards: () => cards(run), fits, finish };
  next(card || (first ? 'redhead' : '')); return run;
}
