// Proves the campaign: node dev/levels-solve.mjs [ids or numbers ...] [--write] [--jobs n] [--runs n] [--from campaign.js]
//   --sweep           only the map of first shots: what every shooter of the queue can do on its own (for designing)
//   --trace a,p[,t]   play one shot of the first shooter (--as animal) and tell what happened
// For each level: does everything rest before the first shot; is there a PERFECT SHOT (one poo that fills every goal); does the machine run its whole
// course on 20 runs with the trigger shot varied a little; a careful player and an ordinary one (whose first shots go wide, and who gets better at it), how many shooters they need; bad first shots, after which
// every goal must still take a plain poo and the level must still be cleared; how heavy it is.
// --write puts the rolls into js/levels/rolls.js and the shots into dev/levels-solved.json.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const args = process.argv.slice(2), flag = (f) => args.includes(f), val = (f, d) => (flag(f) ? args[args.indexOf(f) + 1] : d);
const from = isMainThread ? val('--from', 'campaign.js') : workerData.from;
const { LEVELS } = await import(pathToFileURL(here + '../js/levels/' + from).href);
export const DT = 1 / 60; const ROLLS_ = {};
const { TOILETS, ANIMALS } = await import('../js/core/catalog.js');

/* ================================================================ one world, played by a list of shots (in the workers) */
let createWorld;
async function game() { if (!createWorld) ({ createWorld } = await import('../js/game/index.js')); return createWorld; }
function open(L) { const w = createWorld({ level: L, mode: 'solo', players: [{ animal: L.queue[0], name: 'Solver', cpu: 0 }], seed: 1 }); toAim(w); return w; }
function toAim(w, log) {
  for (let k = 0; k < 60 * 60; k++) { if (w.state.phase === 'aim' || w.state.done) return w.state.phase; w.step(DT); if (log) for (const e of w.events) log(e); }
  return 'stuck in ' + w.state.phase;
}
function shoot(w, s, log) {
  for (const f of s.food || []) { const i = w.state.held[0].indexOf(f); if (i >= 0) w.useFood(i); }
  w.debug.fire(s.a, s.p, { trickAt: s.t ?? null, trickX: s.tx, trickY: s.ty });
  for (let k = 0; k < 3; k++) { w.step(DT); if (log) for (const e of w.events) log(e); }
  return toAim(w, log);
}
const cache = new Map();
function worldAfter(i, shots) {
  const key = i + '|' + JSON.stringify(shots); let w = cache.get(key); if (w) return w;
  w = open(LEVELS[i]); for (const s of shots) if (w.state.phase === 'aim') shoot(w, s);
  if (cache.size > 2) cache.delete(cache.keys().next().value); cache.set(key, w); return w;
}
/** Which stages of the level (proof.stages) are done in a sim: what opens the way to a goal without filling it. */
const stagesOf = (L, S) => ((L.proof || {}).stages || []).map(({ done: [k, n] }) => { const g = S.gadgets[n]; return k === 'rope' ? !!S.ropes[n].gone : k === 'block' ? !!S.blocks[n].gone || Math.hypot(S.blocks[n].b.x - L.blocks[n].x, S.blocks[n].b.y - L.blocks[n].y) > 90 : k === 'lid' ? !!S.toilets[n].lidOpen : k === 'flat' ? !!(S.wreck[n].down >= 0.6 * S.wreck[n].total) : k === 'gate' ? !!(g.on || Math.abs(g.b.y - L.gadgets[n].y) > 80) : k === 'on' ? !!g.run : !!g.on; });
const look = (w) => ({ phase: w.state.phase, score: w.state.score[0], used: w.debug.toilets().map((t) => t.used), held: w.state.held[0].slice(), shooter: w.state.shooter, left: w.state.queue[0].length, things: w.debug.things().map((t) => t.sunk), wreck: w.state.wreck.map((q) => +(q.down / q.total).toFixed(2)), stages: stagesOf(w.level, w.debug.sim()) });
/** Does everything stand where the level puts it? */
function rest(L) {
  const w = createWorld({ level: L, mode: 'solo', players: [{ animal: L.queue[0], name: 'Solver', cpu: 0 }], seed: 1 }); let broke = 0, worst = 0, who = 'nothing', slow = 0;
  for (let k = 0; k < 60 * 8; k++) { const t = performance.now(); w.step(DT); if (k > 60) slow = Math.max(slow, performance.now() - t); for (const e of w.events) if (['break', 'explode', 'plop', 'trigger', 'snip', 'lost'].includes(e.type)) broke++; }
  const S = w.debug.sim(), tied = new Set(); for (const l of [L.ropes, L.pulleys]) for (const r of l || []) for (const q of [r.a, r.b]) if (q) tied.add(q.join()); for (const p of L.pins || []) tied.add(p.on.join());
  const see = (kind, list, name) => (L[kind + 's'] || []).forEach((o, i) => { const e = list[i], b = e && e.b; if ((kind === 'critter' && o.t !== 'duck') || (kind === 'gadget' && o.t !== 'beans' && o.t !== 'bucket')) return; const d = b ? Math.hypot(b.x - o.x, b.y - o.y) : 999, da = b ? Math.abs(b.a - (o.a || 0)) * 40 : 0, m = Math.max(d, da) / (tied.has(`${kind},${i}`) ? 3 : 1); if (m > worst) { worst = m; who = `${name(o)} at ${Math.round(o.x)}, ${Math.round(o.y)}`; } });
  see('block', S.blocks, (o) => `${o.m}.${o.s}`); see('critter', S.critters, (o) => o.t); see('gadget', S.gadgets, (o) => o.t); see('thing', S.things, (o) => o.id);
  return { worst: +(worst + broke * 1000).toFixed(1), who, bodies: S.phys.bodies.length, loose: S.phys.bodies.filter((b) => b.type === 'dynamic').length };
}
if (!isMainThread && workerData && workerData.pool) {
  await game();
  parentPort.on('message', (m) => {
    let out; try {
      if (m.do === 'rest') out = rest(LEVELS[m.i]);
      else if (m.do === 'look') out = look(worldAfter(m.i, m.shots));
      else if (m.do === 'sims') {
        const w = worldAfter(m.i, m.shots); out = w.state.phase !== 'aim' ? m.list.map(() => null) : m.list.map((s) => { const r = w.debug.simulate(s.a, s.p, { trickAt: s.t ?? null, trickX: s.tx, trickY: s.ty, food: s.food || [], animal: s.as }); return { ...s, plops: [...new Set(r.plops)], score: r.score, time: r.time, things: r.things, wreck: r.wreck.map((x) => +x.toFixed(2)), steps: r.steps, chain: r.chain, stages: stagesOf(LEVELS[m.i], w.ghost), end: [Math.round(r.end.x), Math.round(r.end.y)] }; });
      } else if (m.do === 'story') {
        const w = open(LEVELS[m.i]), ev = []; let worst = 0, sum = 0, n = 0, t0 = performance.now(); const log = (e) => { const t = performance.now(); worst = Math.max(worst, t - t0); void sum; void n; t0 = t; ev.push({ t: +w.time.toFixed(2), type: e.type, x: Math.round(e.x), y: Math.round(e.y), what: e.what, thing: e.thing, toilet: e.toilet, points: e.points, n: e.n, g: e.g, material: e.material, speed: e.speed && Math.round(e.speed), kind: e.kind }); };
        if (m.as) w.debug.setShooter(m.as); for (const s of m.shots) if (w.state.phase === 'aim') shoot(w, s, log);
        const S = w.debug.sim(); out = { look: look(w), ev, where: S.things.map((e) => (e.gone ? `${e.t} ${e.sunk >= 0 ? 'in ' + e.sunk : 'lost'}` : `${e.t} ${Math.round(e.b.x)},${Math.round(e.b.y)}`)) };
      } else if (m.do === 'cost') {          // the physics of the heaviest seconds after a shot
        const w = worldAfter(m.i, []), S = w.makeGhost ? w.makeGhost(w.debug.sim().save()) : null; S.fire({ angle: m.shot.a, power: m.shot.p, animal: w.state.shooter, fed: [], x: w.sling.x, y: w.sling.y, player: 0, trickAt: m.shot.t ?? -1, trickX: m.shot.tx, trickY: m.shot.ty, trickAt2: -1 });
        const ts = []; for (let k = 0; k < 120 * 25 && !S.settled; k++) { const t = performance.now(); S.step(); ts.push(performance.now() - t); }
        let best = 0; for (let k = 0; k + 60 < ts.length; k += 10) best = Math.max(best, ts.slice(k, k + 60).reduce((a, b) => a + b, 0) / 60); out = { ms: +best.toFixed(3), time: +(ts.length / 120).toFixed(1) };
      }
    } catch (e) { out = { error: e.stack }; }
    parentPort.postMessage({ id: m.id, out });
  });
}

/* ================================================================ the pool (main thread) */
export class Pool {
  constructor(n) {
    this.n = n; this.id = 0; this.wait = new Map(); this.todo = []; this.sims = 0;
    this.w = Array.from({ length: n }, () => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { pool: true, from } }); w.free = true; w.on('message', (m) => { const ok = this.wait.get(m.id); this.wait.delete(m.id); w.free = true; this.next(); if (m.out && m.out.error) { console.log('WORKER', m.out.error); ok(null); } else ok(m.out); }); w.on('error', (e) => { console.log('worker died', e); process.exit(1); }); return w; });
  }
  next() { for (const w of this.w) { if (!this.todo.length) return; if (w.free) { w.free = false; w.postMessage(this.todo.shift()); } } }
  ask(m) { return new Promise((ok) => { m.id = ++this.id; this.wait.set(m.id, ok); this.todo.push(m); this.next(); }); }
  async sims_(i, shots, list) { this.sims += list.length; const k = Math.max(1, Math.min(12, Math.ceil(list.length / this.n / 3))), parts = []; for (let j = 0; j < list.length; j += k) parts.push(this.ask({ do: 'sims', i, shots, list: list.slice(j, j + k) })); return (await Promise.all(parts)).flat().filter(Boolean); }
  close() { for (const w of this.w) w.terminate(); }
}
const r4 = (n) => (n == null ? undefined : Math.round(n * 1e4) / 1e4);
const plain = (c) => JSON.parse(JSON.stringify({ a: r4(c.a), p: r4(c.p), t: r4(c.t), tx: c.tx && Math.round(c.tx), ty: c.ty && Math.round(c.ty), food: c.food && c.food.length ? c.food : undefined }));
const goalsOf = (L) => L.toilets.map((t, i) => (t.goal ? i : -1)).filter((i) => i >= 0);
const grid = (da, dp, more = {}) => { const o = []; for (let a = -1.44; a <= 0.3; a += da) for (let p = 0.2; p <= 1.001; p += dp) o.push({ a: r4(a), p: r4(p), ...more }); return o; };
const trickTimes = [0.3, 0.5, 0.75, 1.05];
function tricksFor(L, animal, s, open) { return animal === 'bird' ? open.flatMap((g) => [0.4, 0.8, 1.2].map((t) => ({ ...s, t, tx: L.toilets[g].x, ty: L.toilets[g].y - 200 }))) : trickTimes.map((t) => ({ ...s, t })); }
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const off = (A) => (rnd() + rnd() + rnd() - 1.5) * 2 * A;
const jit = (s, A) => ({ ...s, a: r4(s.a + off(A)), p: r4(Math.min(1, Math.max(0.02, s.p + off(A)))) });

/** What a shot is worth to a player who wants to clear the level: goals first, then the wreck and the score. */
const steps = (r, open, st, L) => ((L.proof || {}).stages || []).filter((q, k) => open.includes(q.goal) && r.stages[k] && !st.stages[k] && !r.plops.includes(q.goal)).length;
const worth = (r, open, st, L) => r.plops.filter((i) => open.includes(i)).length * 14000 + 7000 * steps(r, open, st, L) + Math.min(4000, r.score * 0.25);
/** Shots worth thinking about in this state, best first. */
async function think(P, i, shots, st, fine = false) {
  const L = LEVELS[i], open = goalsOf(L).filter((g) => !st.used[g]); let list = grid(fine ? 0.045 : 0.07, fine ? 0.05 : 0.08);
  for (const f of new Set(st.held)) list = list.concat(grid(0.12, 0.12, { food: [f] }));
  const first = await P.sims_(i, shots, list), all = first.slice(), rank = (l) => l.sort((x, y) => worth(y, open, st, L) - worth(x, open, st, L));
  rank(first); const seeds = [...first.slice(0, 6), ...first.filter((_, k) => k % (fine ? 13 : 23) === 7)]; all.push(...await P.sims_(i, shots, seeds.flatMap((s) => tricksFor(L, st.shooter, plain(s), open)))); rank(all);
  return { all, open };
}
/** The shot that still works when the aim is a little off. */
async function choose(P, i, shots, st, A) {
  const { all, open } = await think(P, i, shots, st), list = all.slice(0, 7); for (const g of open) list.push(...all.filter((c) => c.plops.includes(g) && !list.includes(c)).slice(0, 5));
  const tries = list.flatMap((c, k) => Array.from({ length: 7 }, () => ({ ...jit(plain(c), A), k }))), got = await P.sims_(i, shots, tries), v = list.map(() => 0); for (const r of got) v[r.k] += worth(r, open, st, LEVELS[i]) / 7;
  let b = 0; v.forEach((x, k) => { if (x > v[b]) b = k; }); return plain(list[b]);
}
const LEARN = [0.12, 0.08, 0.055, 0.045, 0.035];
/** Plays the level `runs` times with a hand that is off by A. */
async function player(P, i, runs, A, start = []) {
  const out = []; let first = null; const learns = Array.isArray(A), noise = (k) => (learns ? A[Math.min(k, A.length - 1)] : A);
  for (let r = 0; r < runs; r++) {
    const shots = start.slice(); let st = await P.ask({ do: 'look', i, shots });
    while (st.phase === 'aim') { const c = shots.length === start.length && first ? first : await choose(P, i, shots, st, noise(9)); if (shots.length === start.length) first = c; shots.push(jit(c, noise(shots.length - start.length))); st = await P.ask({ do: 'look', i, shots }); }
    out.push({ end: st.phase, n: shots.length, score: st.score, shots, sunk: st.things.filter((x) => x >= 0).length });
  }
  return out;
}
/** Is there one shot that fills every goal? The most forgiving one, and how often it works with a careful hand. */
async function perfect(P, i, tell) {
  const L = LEVELS[i], goals = goalsOf(L), full = (r) => goals.every((g) => r.plops.includes(g)), n = (r) => goals.filter((g) => r.plops.includes(g)).length;
  let all = await P.sims_(i, [], grid(0.03, 0.035)); const st = await P.ask({ do: 'look', i, shots: [] });
  if (all.filter(full).length < 12) { const s = all.slice().sort((x, y) => n(y) - n(x) || y.score - x.score).slice(0, 60); all = all.concat(await P.sims_(i, [], s.flatMap((c) => tricksFor(L, st.shooter, plain(c), goals)))); }
  let wins = all.filter(full); if (tell) tell(all);
  for (let k = 0; k < 2 && !wins.length; k++) { const s = all.slice().sort((x, y) => n(y) - n(x) || y.score - x.score).slice(0, 40), near = await P.sims_(i, [], s.flatMap((c) => Array.from({ length: 12 }, () => jit(plain(c), 0.02)))); all = all.concat(near); wins = near.filter(full); }
  if (!wins.length) return { all, wins: 0, shot: null, most: Math.max(...all.map(n)) };
  const list = wins.sort((x, y) => y.score - x.score).filter((_, k) => k % Math.ceil(wins.length / 24) === 0), got = await P.sims_(i, [], list.flatMap((c, k) => Array.from({ length: 10 }, () => ({ ...jit(plain(c), 0.012), k })))), ok = list.map(() => 0); for (const r of got) if (full(r)) ok[r.k]++;
  let b = 0; ok.forEach((x, k) => { if (x > ok[b]) b = k; }); return { all, wins: wins.length, of: all.length, shot: plain(list[b]), sure: ok[b] / 10, score: list[b].score, steps: list[b].steps };
}
/** The machine: `proof.machine` = { first: a step that shows it was set off, sink: toilet, thing: index | null (any) }. Every shot of the map that set it off must have finished it; then 20 runs of the best trigger. */
async function machine(P, i, all) {
  const L = LEVELS[i], goals = goalsOf(L), out = []; for (const m of [].concat((L.proof || {}).machine || [])) {
    // `after`: the stages that were set off before, each by a shot of its own that fills nothing
    const shots = []; let lost = false; for (const k of m.after || []) { const st = await P.ask({ do: 'look', i, shots }); if (st.stages[k]) continue; let map = await P.sims_(i, shots, grid(0.03, 0.035)); const want = (r) => r.stages[k] && !r.plops.some((g) => goals.includes(g)) && !(m.stage != null ? r.stages[m.stage] : m.first.every((q) => r.steps.includes(q))) && !(m.thing != null && r.things.includes(m.thing)); let c = map.filter(want); if (!c.length) c = (await P.sims_(i, shots, map.filter((_, q) => q % 5 === 0).flatMap((q) => tricksFor(L, st.shooter, plain(q), goals)))).filter(want); if (!c.length) { lost = true; break; } shots.push(plain(c[c.length >> 1])); }
    if (lost) { out.push({ m, set: 0, done: 0, runs: 0 }); continue; }
    const sims = (list) => P.sims_(i, shots, list); let map = all; if (shots.length) { map = await sims(grid(0.03, 0.035)); const st = await P.ask({ do: 'look', i, shots }); map = map.concat(await sims(map.filter((_, q) => q % 9 === 0).flatMap((q) => tricksFor(L, st.shooter, plain(q), goals)))); }
    const hits = (r) => (m.stage != null ? r.stages[m.stage] : m.first.every((s) => r.steps.includes(s))), did = (r) => r.plops.includes(m.sink) && (m.thing == null || r.things.includes(m.thing)), set = map.filter(hits), done = set.filter(did);
    if (!done.length) { out.push({ m, set: set.length, done: 0, runs: 0 }); continue; }
    const list = done.filter((_, k) => k % Math.ceil(done.length / 20) === 0), got = await sims(list.flatMap((c, k) => Array.from({ length: 8 }, () => ({ ...jit(plain(c), 0.012), k })))), ok = list.map(() => 0); for (const r of got) if (did(r)) ok[r.k]++;
    const top = list.map((_, k) => k).sort((x, y) => ok[y] - ok[x]).slice(0, 6), more = await sims(top.flatMap((k) => Array.from({ length: 24 }, () => ({ ...jit(plain(list[k]), 0.012), k })))); for (const r of more) if (did(r)) ok[r.k]++; let b = top[0]; for (const k of top) if (ok[k] > ok[b]) b = k;
    const tried = await sims(Array.from({ length: 120 }, () => jit(plain(list[b]), 0.012))), hit = tried.filter(hits), runs = hit.slice(0, 20);
    out.push({ m, set: set.length, of: map.length, done: done.length, shot: plain(list[b]), before: shots, runs: runs.filter(did).length, aim: hit.length, chain: list[b].steps.join(' > '), time: +list[b].time.toFixed(1) });
  }
  return out;
}
/** Bad first shots: into every part of what stands there, too short, too far, straight up. After each: can every open goal still take a plain poo, and is the level still cleared? */
async function bad(P, i, all, n = 6) {
  const L = LEVELS[i], goals = goalsOf(L), miss = all.filter((r) => r.t == null && !r.plops.some((g) => goals.includes(g))), pick = [];
  const by = [(x, y) => Math.max(0, ...y.wreck) - Math.max(0, ...x.wreck), (x, y) => y.score - x.score, (x, y) => y.steps.length - x.steps.length || y.score - x.score]; for (const f of by) { const s = miss.slice().sort(f); for (const r of s) if (!pick.some((q) => Math.abs(q.a - r.a) + Math.abs(q.p - r.p) < 0.15)) { pick.push(r); break; } }
  for (let k = 0; pick.length < n && k < 60; k++) { const r = miss[Math.floor(rnd() * miss.length)]; if (r && !pick.includes(r)) pick.push(r); }
  const out = []; for (const r of pick) {
    const shots = [plain(r)], st = await P.ask({ do: 'look', i, shots }); if (st.phase !== 'aim') { out.push({ shot: shots[0], end: st.phase, ways: [], cleared: st.phase === 'won' }); continue; }
    const map = (await Promise.all([...new Set(['rabbit', ...L.queue])].map((as) => P.sims_(i, shots, grid(0.05, 0.05, { as }))))).flat(), ways = goals.map((g) => (st.used[g] ? -1 : map.filter((q) => q.plops.includes(g) || steps(q, [g], st, L)).length)), run = await player(P, i, 1, 0.012, shots);
    out.push({ shot: shots[0], wreck: r.wreck, ways, of: map.length, cleared: run[0].end === 'won', n: run[0].n, shots: [run[0].end, ...run[0].shots] });
  }
  return out;
}
/** One roll for clearing it; three for a little under what the careful player makes in the middle; two halfway. */
export function rolls(L, care, best) {
  const least = L.toilets.filter((t) => t.goal).reduce((s, t) => s + TOILETS[t.t].points, 0), r = (n) => Math.round(n / 500) * 500, S = care.filter((o) => o.end === 'won').map((o) => o.score).sort((a, b) => a - b), mid = S.length ? S[S.length >> 1] : least * 2;
  const three = Math.max(least + 2000, r(Math.min(Math.max(best || 0, S[S.length - 1] || 0) * 0.85, mid * ({ bathroom: 0.85, kitchen: 0.92 }[L.theme] || 1)))); const one = Math.min(least, r(three * 0.4)); return [one, r((one + three) / 2), three];
}
const mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

/* ================================================================ the command */
if (isMainThread && process.argv[1] && /levels-solve/.test(process.argv[1])) {
  const jobs = +val('--jobs', Math.max(1, Math.min(14, cpus().length - 8))), takes = new Set(['--jobs', '--from', '--runs', '--trace', '--as', '--rolls']), names = args.filter((a, k) => !a.startsWith('--') && !takes.has(args[k - 1]));
  const todo = LEVELS.map((_, i) => i).filter((i) => !names.length || names.includes(String(i)) || names.includes(LEVELS[i].id)), P = new Pool(jobs), RUNS = +val('--runs', 8), good = [];
  const pc = (n, of) => `${(100 * n / of).toFixed(1)}%`;
  for (const i of todo) {
    const L = LEVELS[i], t0 = Date.now(), goals = goalsOf(L);
    if (flag('--trace')) {
      const [a, p, t, tx, ty] = val('--trace').split(',').map(Number), r = await P.ask({ do: 'story', i, shots: [{ a, p, t: isFinite(t) ? t : undefined, tx, ty }], as: val('--as') }); const skip = new Set(['score', 'hit', 'bounce', 'walk', 'squat', 'load', 'combo', 'stretch', 'crumble', 'splat', 'shooterOut']);
      console.log(L.id, JSON.stringify(r.look)); console.log(r.where.join(' | ')); console.log(r.ev.filter((e) => flag('--all') ? e.type !== 'score' : !skip.has(e.type)).map((e) => `${e.t} ${e.type} ${e.x},${e.y}${e.what ? ' ' + e.what : ''}${e.material ? ' ' + e.material : ''}${e.thing ? ' ' + e.thing : ''}${e.toilet != null ? ' toilet ' + e.toilet : ''}${e.points ? ' ' + e.points : ''}${e.speed ? ' v' + e.speed : ''}`).join('\n')); continue;
    }
    const still = await P.ask({ do: 'rest', i }); console.log(`\n== ${i} ${L.id} "${L.name}"  ${L.queue.length} shooters, ${L.blocks.length} blocks, ${(L.things || []).length} things, ${L.gadgets.length} gadgets, bodies ${still.bodies} (${still.loose} loose); rest ${still.worst}${still.worst > 4 ? '  MOVES: ' + still.who : ''}`);
    if (flag('--sweep')) {
      for (const as of val('--as') ? [val('--as')] : new Set(L.queue)) {
        const all = await P.sims_(i, [], grid(0.045, 0.05, { as })), N = all.length, step = {}, th = {}, sinks = {}; for (const r of all) { for (const s of new Set(r.steps)) step[s] = (step[s] || 0) + 1; for (const q of r.things) th[q] = (th[q] || 0) + 1; } void sinks;
        console.log(`  ${as}: ` + L.toilets.map((t, g) => `T${g} ${pc(all.filter((r) => r.plops.includes(g)).length, N)}`).join(' ') + ` ALL ${pc(all.filter((r) => goals.every((g) => r.plops.includes(g))).length, N)} | things ${L.things ? L.things.map((t, k) => `${t.id} ${pc(th[k] || 0, N)}`).join(' ') : ''} | wreck ${(all[0].wreck || []).map((_, g) => `${pc(all.filter((r) => r.wreck[g] >= 0.85).length, N)} flat, mean ${mean(all.map((r) => r.wreck[g])).toFixed(2)}`).join('; ')} | ${Object.entries(step).map(([k, v]) => `${k} ${v}`).join(' ')} of ${N}; longest ${Math.max(...all.map((r) => r.time)).toFixed(1)}s`);
        for (const g of goals) { const by = all.filter((r) => r.plops.includes(g)).sort((x, y) => y.chain - x.chain)[0]; if (by) console.log(`     T${g} e.g. ${by.a},${by.p} things ${by.things} ${by.steps.join('>')} ${by.score}`); }
        if (flag('--map')) { const A = [...new Set(all.map((r) => r.a))], Pw = [...new Set(all.map((r) => r.p))]; console.log('       power ' + Pw.map((p) => String(Math.round(p * 100)).padStart(4)).join('')); for (const a of A) console.log(`     ${a.toFixed(3).padStart(7)} ` + Pw.map((p) => { const r = all.find((q) => q.a === a && q.p === p); let s = r.plops.join('') || (r.things.length ? 't' : r.steps.some((x) => x !== 'bounce') ? '+' : r.wreck.some((x) => x > 0.5) ? 'w' : '.'); return s.padStart(4); }).join('')); }
      }
      continue;
    }
    if (flag('--quick')) {                      // for designing: the plain sweep of every shooter, and three games of the careful and the ordinary player, told
      const SG = (L.proof || {}).stages || []; for (const as of new Set(L.queue)) { const q = await P.sims_(i, [], grid(0.05, 0.05, { as })), N = q.length; console.log(`  ${as}: any ${pc(q.filter((x) => x.plops.some((g) => goals.includes(g))).length, N)} all ${pc(q.filter((x) => goals.every((g) => x.plops.includes(g))).length, N)} | ${goals.map((g) => `T${g} ${pc(q.filter((x) => x.plops.includes(g)).length, N)}`).join(' ')} | ${SG.map((z, k) => `${z.done.join('')} ${pc(q.filter((x) => x.stages[k]).length, N)}`).join(' ')} | wreck ${(q[0].wreck || []).map((_, g) => pc(q.filter((x) => x.wreck[g] >= 0.6).length, N)).join(' ')}`); }
      for (const [name, A] of [['careful', 0.012], ['ordinary', LEARN]]) { const o = await player(P, i, +val('--runs', 3), A); console.log(`  ${name}: ${o.map((x) => (x.end === 'won' ? x.n : 'x')).join(' ')}`); const x = o[0]; for (let k = 1; k <= x.shots.length; k++) { const st = await P.ask({ do: 'look', i, shots: x.shots.slice(0, k) }); console.log(`     ${JSON.stringify(x.shots[k - 1])} -> used ${st.used.map(Number).join('')} stages ${st.stages.map(Number).join('')} wreck ${st.wreck} things ${st.things} ${st.score}`); } }
      continue;
    }
    const perf = await perfect(P, i), mach = await machine(P, i, perf.all), care = await player(P, i, RUNS, 0.012), clumsy = await player(P, i, RUNS, LEARN), worst = await bad(P, i, perf.all);
    const heavy = perf.all.slice().sort((x, y) => Math.max(0, ...y.wreck) - Math.max(0, ...x.wreck)).slice(0, 3), cost = []; for (const s of heavy) cost.push(await P.ask({ do: 'cost', i, shot: plain(s) }));
    const sw = await P.sims_(i, [], grid(0.05, 0.05)), anyG = sw.filter((q) => q.plops.some((g) => goals.includes(g))).length, allG = sw.filter((q) => goals.every((g) => q.plops.includes(g))).length;
    const won = care.filter((o) => o.end === 'won'), okBad = worst.filter((o) => o.cleared), claim = (L.proof || {}).perfect === true, R = rolls(L, care, perf.score);
    const fails = [still.worst > 4 && 'does not rest', claim && !perf.shot && 'no perfect shot', mach.some((m) => m.runs < 20) && 'machine', won.length < care.length && 'careful player', !/bathroom-b[12]$/.test(L.id) && mean(clumsy.map((o) => o.n)) < 2.8 && 'too easy: ordinary player', !/bathroom-b[123]$/.test(L.id) && anyG > 0.105 * sw.length && 'too easy: any goal', !/bathroom-b[12]$/.test(L.id) && allG >= 0.01 * sw.length && 'too easy: one shot clears it', okBad.length < worst.length && 'bad first shot'].filter(Boolean); if (!fails.length) good.push(i);
    console.log(`  ${fails.length ? 'PROBLEM: ' + fails.join(', ') : 'PROVED'}`);
    console.log(`  plain sweep: any goal ${pc(anyG, sw.length)}, everything ${pc(allG, sw.length)} of ${sw.length}`);
    console.log(`  perfect shot: ${perf.shot ? `${perf.wins} of ${perf.of} shots tried; best ${JSON.stringify(perf.shot)} works ${Math.round(perf.sure * 10)} of 10, ${perf.score} points, ${perf.steps.join(' > ')}` : `none (most goals with one shot: ${perf.most} of ${goals.length})`}`);
    for (const m of mach) console.log(`  machine -> toilet ${m.m.sink}: ${m.done} of ${m.set} shots that set it off finished it; ${m.runs} of 20 varied runs of ${JSON.stringify(m.shot)}${m.before && m.before.length ? ' after ' + JSON.stringify(m.before) : ''} (${m.time}s; ${m.aim} of 120 aims hit the trigger) ${m.chain}`);
    console.log(`  careful: cleared ${won.length} of ${care.length}, shooters ${mean(care.map((o) => o.n)).toFixed(1)} of ${L.queue.length} (${care.map((o) => o.n).join(' ')}), scores ${care.map((o) => o.score).join(' ')}; ordinary: ${clumsy.filter((o) => o.end === 'won').length} of ${clumsy.length}, ${mean(clumsy.map((o) => o.n)).toFixed(1)} shooters (${clumsy.map((o) => (o.end === 'won' ? o.n : 'x')).join(' ')})`);
    console.log(`  bad first shots: ${okBad.length} of ${worst.length} fine; ${worst.map((o) => `[${o.shot.a},${o.shot.p} wreck ${o.wreck} ways ${o.ways} ${o.cleared ? 'cleared in ' + o.n : 'NOT CLEARED ' + JSON.stringify(o.shots)}]`).join(' ')}`);
    console.log(`  physics ${Math.max(...cost.map((c) => c.ms))} ms a step at worst, longest shot ${Math.max(...perf.all.map((r) => r.time)).toFixed(1)}s; rolls ${R.join(' / ')}; ${Math.round((Date.now() - t0) / 1000)}s`);
    if (flag('--write') && !fails.length) {
      const file = here + 'levels-solved.json', rf = here + '../js/levels/' + val('--rolls', 'rolls.js'), old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, { ROLLS } = existsSync(rf) ? await import(pathToFileURL(rf).href + '?' + Date.now()) : { ROLLS: {} };
      ROLLS_[L.id] = R; const all = { ...ROLLS, ...ROLLS_ }; old[L.id] = { rolls: R, ordinary: +mean(clumsy.map((o) => o.n)).toFixed(1), anyGoal: pc(anyG, sw.length), allGoals: pc(allG, sw.length), perfect: perf.shot && { ...perf.shot, sure: perf.sure, score: perf.score, steps: perf.steps }, machine: mach.map((m) => ({ before: m.before, shot: m.shot, runs: m.runs, done: `${m.done} of ${m.set}`, chain: m.chain })), careful: `${won.length} of ${care.length}`, shooters: +mean(care.map((o) => o.n)).toFixed(1), clear: (won.sort((x, y) => y.score - x.score)[0] || {}).shots };
      for (const k of Object.keys(old)) if (!LEVELS.some((q) => q.id === k)) delete old[k];
      writeFileSync(rf, '// Scores for one, two and three toilet rolls. Written by dev/levels-solve.mjs --write; do not edit by hand.\nexport const ROLLS = {\n' + LEVELS.filter((q) => all[q.id]).map((q) => `  '${q.id}': ${JSON.stringify(all[q.id])},`).join('\n') + '\n};\n'); writeFileSync(file, JSON.stringify(old, null, 1));
    }
  }
  if (!flag('--sweep') && !flag('--trace')) console.log(`\n${good.length} of ${todo.length} proved; ${P.sims} shots tried`);
  P.close(); void ANIMALS;
}
