// node dev/stage-test.mjs [drains]     Whole races through the stage: names, numbers, the cameras, the ghosts, the end. The made-up drain always; the real rules as soon as js/game is there.
import * as C from '../js/core/catalog.js';
import { createStage } from '../js/stage/index.js';
import { fakeDrain, fakeRace } from './stage-fake.mjs';
const { VIEW, SPRITES, TUNE, ZONES } = C, NAMES = new Set(SPRITES), KINDS = new Set(['count', 'go', 'zone', 'hit', 'pick', 'lead', 'stuck', 'out']), EVENTS = new Set(['swirl', 'plunge', 'splash', 'scrape', 'whoosh']);
let game = null; try { game = await import('../js/game/index.js'); } catch (e) { console.log('no real rules yet:', String(e.message).split('\n')[0]); }
let fails = 0, checks = 0; const why = new Map(), ok = (c, m, more = '') => { checks++; if (!c) { fails++; if (!why.has(m)) why.set(m, [0, more]); why.get(m)[0]++; } };
const SHAPES = { wide: [1600, 900], tall: [900, 2000], squat: [900, 1035] }, P = { x: 0, y: 0 }, bad = (v) => !Number.isFinite(v);
const fresh = () => ({ ms: 0, n: 0, worst: 0, items: 0, parts: 0, inside: 9999, rate: 0, jolt: 0, tilt: [], see: [], under: 0, blind: 0, ghosts: 0, texts: new Set(), events: {}, sprites: new Set(), zoom: [9, 0] });

/** How many seconds of pipe ahead of the poop stay inside the view (following the arm it takes, or the first one). */
function ahead(S, v, q) {
  const V = S.views[v], segs = S.drain.segs, speed = TUNE.speed * ZONES[q.zone].speed; let id = q.seg, u = 0, i = q.i;
  while (u < speed * 3) { const s = segs[id]; if (i > s.n - 1) { if (!s.next.length) return 9; id = s.next[0]; i = 0; continue; } const j = Math.min(s.n - 1, Math.round(i)); C.toView(V, s.x[j], s.y[j], P); if (P.x < V.x || P.x > V.x + V.w || P.y < V.y || P.y > V.y + V.h) break; i++; u += s.ds; }
  return u / speed;
}
/** The bridges that really cover a poop right now, worked out the slow way. */
function covering(drain, q) { const out = []; if (drain.segs[q.seg].bridge) return out; const near = new Set([...drain.segs[q.seg].next, ...drain.segs[q.seg].prev]); for (const b of drain.segs) if (b.bridge) { if (near.has(b.id) && (q.i < 12 || q.i > drain.segs[q.seg].n - 13)) continue; for (let i = 0; i < b.n; i++) if (Math.hypot(b.x[i] - q.x, b.y[i] - q.y) < b.w[i]) { out.push(b.id); break; } } return out; }

function race(make, mode, shape, M, act) {
  [VIEW.w, VIEW.h] = SHAPES[shape]; const R = make(), S = createStage({ race: R, drain: R.drain, mode }), rot = [], rv = []; let i = 0, ended = 0, turned = false;
  while (i++ < 60 * 200) {
    const dt = i % 97 === 0 ? 0.05 : 1 / 60; R.step(dt); if (act) act(R, i, S); const t0 = performance.now(); S.step(dt); const ms = performance.now() - t0; M.ms += ms; M.n++; if (i > 300) M.worst = Math.max(M.worst, ms);
    M.items = Math.max(M.items, S.itemN); M.parts = Math.max(M.parts, S.partN); ok(S.partN <= 500, 'too many parts');
    let lay = 0; for (let k = 0; k < S.itemN; k++) { const o = S.items[k], r = (o.over ? 4 : 0) + o.layer; ok(r >= lay, 'items not in order'); lay = r; M.sprites.add(o.s); if (!NAMES.has(o.s)) ok(false, 'unknown sprite', o.s); if (bad(o.x + o.y + o.a + o.k + o.kx + o.ky + o.al + o.tint + o.glow)) ok(false, 'NaN in an item', o.s); ok(o.view >= -1 && o.view < S.views.length, 'item view'); }
    for (let k = 0; k < S.partN; k++) { const o = S.parts[k]; if (!NAMES.has(o.s) || bad(o.x + o.y + o.a + o.k + o.al)) ok(false, 'bad part', o.s); }
    for (const t of S.texts) { M.texts.add(t.kind); ok(KINDS.has(t.kind) && t.t >= 0 && t.t < 1 && !bad(t.x + t.y + t.size), 'bad text', t.kind); const V = S.views[t.view]; ok(V && t.x > V.x && t.x < V.x + V.w && t.y > V.y && t.y < V.y + V.h, 'text outside its view'); }
    for (const e of S.events) { M.events[e.type] = (M.events[e.type] || 0) + 1; ok(EVENTS.has(e.type), 'bad event', e.type); }
    for (const p of S.layout.gauge.pips) ok(p.f >= 0 && p.f <= 1, 'pip');
    S.views.forEach((V, v) => {
      const q = R.poops[V.player], c = V.cam, pv = S.poops[V.player], bx = pv.free ? pv.free.x : pv.x, by = pv.free ? pv.free.y : pv.y; ok(!bad(c.x + c.y + c.rot + c.zoom + V.dim), 'NaN in a camera'); C.toView(V, bx, by, P);
      const m = Math.min(P.x - V.x, V.x + V.w - P.x, P.y - V.y, V.y + V.h - P.y); M.inside = Math.min(M.inside, m); ok(m > 20, 'poop not well inside its view', `${mode} ${shape} ${q.state} t${R.time.toFixed(2)} ${m.toFixed(0)}`);
      if (rot[v] != null) { const w = (c.rot - rot[v]) / dt; M.rate = Math.max(M.rate, Math.abs(w)); if (rv[v] != null) M.jolt = Math.max(M.jolt, Math.abs(w - rv[v])); ok(Math.abs(c.rot - rot[v]) < 0.35, 'the camera snaps round', `t${R.time.toFixed(2)} seg${q.seg} i${q.i.toFixed(1)} ${(c.rot - rot[v]).toFixed(2)}`); rv[v] = w; } rot[v] = c.rot;
      if (q.state === 'swim' && R.time > 0.6 && R.state.phase === 'run') {
        const s = R.drain.segs[q.seg], j = Math.min(s.n - 1, Math.round(q.i)); let d = Math.atan2(s.ty[j], s.tx[j]) + c.rot - Math.PI / 2; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); M.tilt.push(d); const a = ahead(S, v, q); if (a < 9) { M.see.push(a); if (a < 1.9 && process.argv.includes('say')) console.log(`sees ${a.toFixed(2)} s: ${mode} ${shape} drain ${R.drain.seed} seg ${q.seg} i ${q.i.toFixed(0)}/${s.n} v ${q.v.toFixed(0)} state ${q.state} safe ${q.safe.toFixed(1)} tilt ${(d * 57).toFixed(0)}`); } if (d > 0.8 && process.argv.includes('say')) console.log(`tilt ${(d * 57).toFixed(0)}: ${mode} ${shape} drain ${R.drain.seed} seg ${q.seg} i ${q.i.toFixed(0)}/${s.n} v ${q.v.toFixed(0)} safe ${q.safe.toFixed(1)} flush ${q.flush.toFixed(1)}`); M.zoom[0] = Math.min(M.zoom[0], c.zoom); M.zoom[1] = Math.max(M.zoom[1], c.zoom);
        for (const b of covering(R.drain, q)) { M.under++; if (!S.ghost[v].includes(b)) { M.blind++; ok(false, 'under a bridge that is not see-through', `bridge ${b} seg ${q.seg} i ${q.i.toFixed(1)} of ${s.n}`); } }
        if (S.ghost[v].length) M.ghosts++;
      }
    });
    if (shape === 'wide' && mode === 'one' && !turned && R.time > 9) { turned = true; [VIEW.w, VIEW.h] = SHAPES.tall; S.resize(); S.step(0); ok(S.views.length === 1, 'upright, one player: one view'); rot.length = rv.length = 0; }
    if (R.state.phase === 'over') { ended += dt; if (!S.state.busy) break; ok(ended < 4, 'the end scene does not end'); }
  }
  ok(R.state.phase === 'over', 'the race ends', `${mode} ${shape}`); ok(S.state.scene === 'result', 'the stage gets to its result', S.state.scene); return S;
}
const q = (l, f) => { l.sort((a, b) => a - b); return l.length ? l[Math.min(l.length - 1, Math.floor(l.length * f))] : 0; }, deg = (r) => (r * 180 / Math.PI).toFixed(0);
function tell(name, M) {
  console.log(`\n${name}: ${M.n} steps, ${(M.ms / M.n).toFixed(3)} ms each (worst ${M.worst.toFixed(1)}), items ${M.items}, parts ${M.parts}, zoom ${M.zoom.map((z) => z.toFixed(2)).join(' to ')}`);
  console.log(`  poop to the edge of its view: at least ${M.inside.toFixed(0)}   camera turns at most ${deg(M.rate)} deg/s, changes by at most ${deg(M.jolt)} deg/s in a step`);
  console.log(`  pipe at the poop off straight down: half the time under ${deg(q(M.tilt, 0.5))}, 95% ${deg(q(M.tilt, 0.95))}, 99% ${deg(q(M.tilt, 0.99))}, worst ${deg(q(M.tilt, 1))} deg   pipe in view ahead: median ${q(M.see, 0.5).toFixed(1)}, 5% ${q(M.see, 0.05).toFixed(2)}, 1% ${q(M.see, 0.01).toFixed(2)}, worst ${q(M.see, 0).toFixed(2)} s`);
  console.log(`  under a bridge ${M.under} steps, blind ${M.blind}, ghosts on ${M.ghosts}   texts ${[...M.texts].join(' ')}   events ${JSON.stringify(M.events)}`); M.see.length = M.tilt.length = 0;
}
const pester = (R, i) => { if (i === 500) R.debug.hit(0); if (i === 900) R.debug.hit(1); if (i === 1100) R.debug.give(0, 'chili'); if (i === 1300) R.debug.give(1, 'prune'); };
const stick = (R, i) => { if (i > 400 && i % 40 === 0) R.debug.hit(i % 80 ? 0 : 1); };
for (const [mode, shape] of [['two', 'wide'], ['two', 'tall'], ['two', 'squat'], ['one', 'tall'], ['one', 'wide']]) { const M = fresh(); race(() => fakeRace(), mode, shape, M, pester); race(() => fakeRace(), mode, shape, M, stick); tell(`made-up drain, ${mode} ${shape}`, M); }
{ // a skip in the middle of the end scene
  [VIEW.w, VIEW.h] = SHAPES.wide; const R = fakeRace(), S = createStage({ race: R, drain: R.drain, mode: 'two' }); R.debug.finish(0); for (let i = 0; i < 600 && !S.state.busy; i++) { R.step(1 / 60); S.step(1 / 60); } ok(S.state.busy, 'end scene starts'); S.step(0.1); S.skip(); ok(!S.state.busy && S.state.scene === 'result', 'skip ends it'); }
if (globalThis.gc) { // node --expose-gc: what the stage's own step leaves for the rubbish collector, with two poops swimming on the spot
  [VIEW.w, VIEW.h] = SHAPES.wide; const R = fakeRace(), S = createStage({ race: R, drain: R.drain, mode: 'two' }); R.debug.warp(0, 3900); R.debug.warp(1, 3950); for (let i = 0; i < 200; i++) { R.step(1 / 60); S.step(1 / 60); } R.events.length = 0; for (let i = 0; i < 4000; i++) S.step(1 / 60);
  gc(); const a = process.memoryUsage().heapUsed, N = 1200; for (let i = 0; i < N; i++) S.step(1 / 60); const b = process.memoryUsage().heapUsed; console.log(`\nheap: ${((b - a) / N).toFixed(0)} bytes a step (numbers boxed by the engine included)`); }
if (game && game.createRace && game.buildDrain) {
  const total = Number(process.argv[2] || 12), sizes = ['short', 'normal', 'long'];
  for (const [mode, shape] of [['two', 'wide'], ['two', 'squat'], ['one', 'tall']]) { const M = fresh(); for (let k = 1; k <= total; k++) race(() => { const drain = game.buildDrain({ seed: k * 977, size: sizes[k % 3] }), R = game.createRace({ drain, diff: 'easy', seed: k, players: [{ friend: 'rabbit', name: 'a', cpu: 0 }, { friend: 'penguin', name: 'b', cpu: 1 + (k % 3) }] }); R.debug.auto(0, 1 + ((k + 1) % 3)); return R; }, mode, shape, M, null); tell(`REAL rules, ${total} drains, ${mode} ${shape}`, M); const no = SPRITES.filter((s) => !M.sprites.has(s) && /^(thing|pick|poop|face)/.test(s)); if (no.length) console.log('  never seen as an item: ' + no.join(' ')); }
}
for (const [m, [n, more]] of why) console.log(`FAIL x${n}: ${m} ${more}`);
console.log(`\n${checks - fails} of ${checks} checks right`); process.exitCode = fails ? 1 : 0;
