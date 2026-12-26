// Proves the campaign: node angrypoop/dev/levels-solve.mjs [ids or numbers ...] [--write] [--fast] [--jobs n] [--quiet]
// For each level: does everything rest before the first shot; can every goal toilet be reached with the level's own queue (a beam search
// over shots, tricks and food with world.debug.simulate, then the best run played for real from the start); the best score found.
// --write puts the rolls into js/levels/rolls.js and the winning shots into dev/levels-solved.json.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { TOILETS } from '../js/core/catalog.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const { LEVELS } = await import('../js/levels/index.js');
export const DT = 1 / 60;

/* ---- one world, played by a list of shots */
let createWorld;
export async function game() { if (!createWorld) ({ createWorld } = await import('../js/game/index.js')); return createWorld; }
export function open(L) {
  const w = createWorld({ level: L, mode: 'solo', players: [{ animal: L.queue[0], name: 'Solver', cpu: 0 }], seed: 1 });
  toAim(w);
  return w;
}
export function toAim(w, log) {
  for (let k = 0; k < 60 * 40; k++) {
    if (w.state.phase === 'aim' || w.state.done) return w.state.phase;      // 'won' is done when the spare shooters have been counted
    w.step(DT);
    if (log) for (const e of w.events) log(e);
  }
  return 'stuck in ' + w.state.phase;
}
export function shoot(w, s, log) {
  const food = [];
  for (const f of s.food || []) { const i = w.state.held[0].indexOf(f); if (i >= 0) { w.useFood(i); food.push(f); } }
  for (let k = 0; k < (food.length ? 60 : 0) && w.state.phase !== 'aim'; k++) w.step(DT);
  w.debug.fire(s.a, s.p, { trickAt: s.t ?? null, trickX: s.tx, trickY: s.ty });
  for (let k = 0; k < 3; k++) { w.step(DT); if (log) for (const e of w.events) log(e); }
  return toAim(w, log);
}
export function replay(L, shots, log) {
  const w = open(L);
  let end = w.state.phase;
  shots.forEach((s, i) => { end = shoot(w, s, log && ((e) => log(e, i))); });
  return { w, end };
}

/* ---- does it stand still? */
export function rest(L) {           // measured against the places the level itself gives
  const w = createWorld({ level: L, mode: 'solo', players: [{ animal: L.queue[0], name: 'Solver', cpu: 0 }], seed: 1 });
  let worst = 0, who = 'nothing', broke = 0;
  for (let k = 0; k < 60 * 6; k++) { w.step(DT); for (const e of w.events) if (e.type === 'break' || e.type === 'explode' || e.type === 'plop') broke++; }
  const see = (e, x, y, name) => { const b = e && e.b, d = b ? Math.hypot(b.x - x, b.y - y) : 999; if (d > worst) { worst = d; who = `${name} at ${Math.round(x)}, ${Math.round(y)}`; } };
  const S = w.debug.sim();
  L.blocks.forEach((o, i) => see(S.blocks[i], o.x, o.y, `${o.m}.${o.s}`));
  L.critters.forEach((o, i) => { if (o.t === 'duck') see(S.critters[i], o.x, o.y, 'duck'); });
  L.gadgets.forEach((o, i) => { if (o.t === 'beans') see(S.gadgets[i], o.x, o.y, 'beans'); });
  return { worst: Math.round(worst * 10) / 10 + broke * 1000, who };
}

/* ---- the search */
/** What a shot was worth: its score, a lot for each goal toilet, and something for a lid or a gate it opened or a weight it dropped (seen on the world's ghost). */
const worth = (r, L, done, w) => {
  let v = r.score;
  const g = w.ghost, now = w.debug.sim();
  if (g) {
    g.toilets.forEach((t, i) => { if (t.goal && !t.used && t.lidOpen && !now.toilets[i].lidOpen) v += 4000; });
    g.gadgets.forEach((o, i) => { if (o.t === 'gate' && o.on && !now.gadgets[i].on) v += 4000; if (o.t === 'balloon' && o.gone && !now.gadgets[i].gone && o.holds && o.holds.kind === 'block') v += 4000; });
  }
  for (const i of new Set(r.plops)) if (L.toilets[i] && L.toilets[i].goal && !done.has(i)) v += 12000;
  return v;
};
function candidates(w, L, done, opt) {
  const all = [], sim = (s) => {
    const r = w.debug.simulate(s.a, s.p, { trickAt: s.t ?? null, trickX: s.tx, trickY: s.ty, food: s.food || [] });
    opt.n++;
    const c = { ...s, v: worth(r, L, done, w), plops: [...new Set(r.plops)], score: r.score, time: r.time, end: r.end };
    all.push(c); return c;
  };
  const foods = [[]];
  for (const f of new Set(w.state.held[0])) foods.push([f]);
  const da = opt.fast ? 0.1 : 0.06, dp = opt.fast ? 0.1 : 0.07;
  for (const food of foods) for (let a = -1.44; a <= 0.25; a += da * (food.length ? 1.6 : 1)) for (let p = 0.24; p <= 1.001; p += dp * (food.length ? 1.6 : 1)) sim({ a, p, food });
  const best = (n, f = () => true) => all.filter(f).sort((x, y) => y.v - x.v).slice(0, n);
  // tricks on the most promising plain shots and on a spread of others
  const animal = w.state.shooter;
  const seeds = [...best(opt.fast ? 5 : 10), ...all.filter((_, i) => i % (opt.fast ? 41 : 17) === 0)];
  for (const s of seeds) for (const t of animal === 'bird' ? [0.5, 0.9, 1.3] : [0.35, 0.6, 0.9, 1.25]) {
    if (animal === 'bird') { for (const g of L.toilets.filter((g, i) => g.goal && !done.has(i))) sim({ ...s, t, tx: g.x, ty: g.y - 220 }); } else sim({ ...s, t });
  }
  // climb from the best few, and from the best for each toilet still open
  const tops = best(opt.fast ? 3 : 5);
  L.toilets.forEach((g, i) => { if (!done.has(i)) tops.push(...best(2, (c) => c.plops.includes(i))); });
  for (const s of new Set(tops)) {
    let cur = s, sa = da / 2, sp = dp / 2;
    for (let k = 0; k < (opt.fast ? 2 : 3); k++) {
      const at = cur;
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = sim({ ...at, v: 0, a: at.a + x * sa, p: Math.min(1, Math.max(0.05, at.p + y * sp)) });
        if (n.v > cur.v) cur = n;
      }
      if (cur === at) { sa /= 2; sp /= 2; }
    }
  }
  all.sort((x, y) => y.v - x.v);
  return all;
}
/** Different shots only: another toilet, or a clearly different score. */
function spread(all, n) {
  const out = [], seen = new Set();
  for (const c of all) { const key = c.plops.join() + '|' + Math.round(c.score / 700) + '|' + (c.food || []).join(); if (seen.has(key)) continue; seen.add(key); out.push(c); if (out.length >= n) break; }
  return out;
}
export function solve(L, opt = {}) {
  opt.n = 0;
  const beam = opt.fast ? 2 : 4, goals = L.toilets.filter((t) => t.goal).length, hit = new Set(), wins = [], direct = {};
  let front = [{ shots: [], score: 0, used: 0 }], worstWin = Infinity;
  for (let d = 0; d < L.queue.length && front.length; d++) {
    const next = [];
    for (const f of front) {
      const { w } = replay(L, f.shots);
      if (w.state.phase !== 'aim') continue;
      const done = new Set(); (w.debug.toilets() || []).forEach((t, i) => { if (t.used) done.add(i); });
      const all = candidates(w, L, done, opt);
      if (d === 0) { opt.first = {}; L.toilets.forEach((g, i) => { opt.first[i] = all.filter((c) => c.plops.includes(i)).length / all.length; }); }
      for (const c of all) for (const i of c.plops) { hit.add(i); if (!direct[i]) direct[i] = { ...pickShot(c), after: f.shots.length }; }
      for (const c of spread(all, beam)) {
        const shots = [...f.shots, pickShot(c)], r = replay(L, shots);
        const s = { shots, score: r.w.state.score[0], used: r.w.state.toilets.used, phase: r.w.state.phase };
        if (s.phase === 'won') { wins.push(s); worstWin = Math.min(worstWin, s.score); } else if (s.phase === 'aim') next.push(s);
      }
    }
    next.sort((a, b) => (b.used - a.used) * 12000 + b.score - a.score);
    front = next.slice(0, beam);
  }
  wins.sort((a, b) => b.score - a.score);
  return { id: L.id, goals, hit: [...hit].sort(), shotFor: direct, cleared: wins.length > 0, best: wins[0] || null, worst: wins.length ? worstWin : null, wins: wins.length, chance: opt.first, sims: opt.n };
}
const r4 = (n) => (n == null ? undefined : Math.round(n * 1e4) / 1e4);
const pickShot = (c) => JSON.parse(JSON.stringify({ a: r4(c.a), p: r4(c.p), t: r4(c.t), tx: c.tx, ty: c.ty, food: c.food && c.food.length ? c.food : undefined }));

export function story(L, shots) {
  const plops = [];
  const { w, end } = replay(L, shots, (e, i) => { if (e.type === 'plop') plops.push({ shot: i + 1, toilet: e.toilet, points: e.points, bounces: e.bounces, swish: !!e.swish }); });
  return { end, score: w.state.score[0], plops };
}
/* ---- a careful player: looks for a shot that still works when the aim is a little off, then shoots it a little off */
const AIM = 0.012;           // spread of the angle (radians) and of the power (0..1)
export function careful(L, runs = 12, opt = {}) {
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const off = () => (rnd() + rnd() + rnd() - 1.5) * 2 * AIM, out = [];
  opt.n = 0;
  const choose = (w) => {
    const done = new Set(); w.debug.toilets().forEach((t, i) => { if (t.used) done.add(i); });
    const all = candidates(w, L, done, opt), list = spread(all, 14); let best = null;
    L.toilets.forEach((g, i) => { if (!done.has(i) && g.goal) for (const c of all.filter((c) => c.plops.includes(i) && !list.includes(c)).slice(0, 6)) list.push(c); });
    for (const c of list) {
      let v = 0;
      for (let k = 0; k < 8; k++) { opt.n++; v += worth(w.debug.simulate(c.a + off(), c.p + off(), { trickAt: c.t ?? null, trickX: c.tx, trickY: c.ty, food: c.food || [] }), L, done, w); }
      if (!best || v > best.v) best = { ...pickShot(c), v };
    }
    return best;
  };
  let first = null;
  for (let r = 0; r < runs; r++) {
    const w = open(L); let end = 'aim', shots = 0;
    while (end === 'aim') {
      const c = shots === 0 && first ? first : choose(w); if (shots === 0) first = c; shots++;
      if (opt.log) opt.log(r, w, c);
      end = shoot(w, { ...c, a: c.a + off(), p: Math.min(1, Math.max(0, c.p + off())) });
    }
    if (opt.log) opt.log(r, w, null, end);
    out.push({ end, shots, score: w.state.score[0] });
  }
  const won = out.filter((o) => o.end === 'won').map((o) => o.score).sort((a, b) => a - b);
  return { runs, cleared: won.length, scores: won, shots: out.map((o) => o.shots) };
}
/** One roll for any clear at all; three for a little under the careful player's middle score; two halfway. Gentler in the first places. Never above 85% of the best run found. */
export function rolls(L, res, care) {
  const least = L.toilets.filter((t) => t.goal).reduce((s, t) => s + TOILETS[t.t].points, 0), r = (n) => Math.round(n / 500) * 500, S = care.scores;
  const three = Math.max(least + 2000, r(Math.min(res.best.score * 0.85, (S.length ? S[S.length >> 1] : res.best.score * 0.6) * ({ bathroom: 0.75, kitchen: 0.85 }[L.theme] || 0.9))));
  return [least, r((least + three) / 2), three];
}

/* ---- the pool */
if (!isMainThread && workerData && workerData.solve) {
  await game();
  parentPort.on('message', (i) => {
    const L = LEVELS[i], t0 = Date.now();
    let out;
    try {
      const still = rest(L), res = solve(L, { fast: workerData.fast });
      out = { i, still, res, story: res.best && story(L, res.best.shots), care: careful(L), sec: Math.round((Date.now() - t0) / 1000) };
    } catch (e) { out = { i, error: e.stack }; }
    parentPort.postMessage(out);
  });
} else if (isMainThread && process.argv[1] && process.argv[1].endsWith('levels-solve.mjs')) {
  const args = process.argv.slice(2), flag = (f) => args.includes(f), jobs = flag('--jobs') ? +args[args.indexOf('--jobs') + 1] : Math.max(1, Math.min(20, cpus().length - 8));
  const names = args.filter((a, k) => !a.startsWith('--') && args[k - 1] !== '--jobs');
  const todo = LEVELS.map((_, i) => i).filter((i) => !names.length || names.includes(String(i)) || names.includes(LEVELS[i].id));
  const got = []; let left = todo.length;
  await new Promise((ok) => {
    for (let k = 0; k < Math.min(jobs, todo.length); k++) {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { solve: true, fast: flag('--fast') } });
      const more = () => { if (todo.length) w.postMessage(todo.shift()); else w.terminate(); };
      w.on('message', (m) => {
        got.push(m); print(m); left--; more(); if (!left) ok();
      });
      w.on('error', (e) => { console.log('worker failed', e); left--; if (!left) ok(); });
      more();
    }
  });
  function print({ i, still, res, story, care, error, sec }) {
    const L = LEVELS[i];
    if (error) return console.log(`${L.id} ERROR ${error}`);
    console.log(`${res.cleared ? 'CLEARED ' : 'NOT CLEARED'} ${L.id} "${L.name}" rest ${still.worst}${still.worst > 4 ? ' MOVES: ' + still.who : ''} | goals ${res.goals}, reached ${res.hit.join(',') || 'none'} | share of first shots that land ${JSON.stringify(Object.values(res.chance || {}).map((x) => +(x * 100).toFixed(1)))}% | ${res.sims} sims, ${sec}s`);
    if (story) console.log(`     best ${story.score} (${story.end}) in ${res.best.shots.length}/${L.queue.length} shots, worst clear ${res.worst}; ${story.plops.map((p) => `shot ${p.shot} -> toilet ${p.toilet} ${p.bounces} bounce${p.bounces === 1 ? '' : 's'}${p.swish ? ' swish' : ''} ${p.points}`).join('; ')}`);
    console.log(`     careful player: cleared ${care.cleared} of ${care.runs}, scores ${care.scores.join(' ')}; rolls ${res.best ? rolls(L, res, care).join(' / ') : '-'}`);
    if (!flag('--quiet') && res.best) console.log('     ' + JSON.stringify(res.best.shots));
  }
  const ok = got.filter((m) => m.res && m.res.cleared && m.still.worst <= 4 && m.story.end === 'won');
  console.log(`${ok.length} of ${got.length} proved clearable and at rest`);
  if (flag('--write')) {
    const { ROLLS } = await import('../js/levels/rolls.js'), out = { ...ROLLS }, file = here + 'levels-solved.json', old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    for (const m of ok) { const L = LEVELS[m.i]; out[L.id] = rolls(L, m.res, m.care); old[L.id] = { score: m.story.score, shots: m.res.best.shots, careful: `${m.care.cleared} of ${m.care.runs}`, plops: m.story.plops }; }
    writeFileSync(here + '../js/levels/rolls.js', '// Scores for one, two and three toilet rolls. Written by dev/levels-solve.mjs --write; do not edit by hand.\nexport const ROLLS = {\n' + LEVELS.filter((L) => out[L.id]).map((L) => `  '${L.id}': ${JSON.stringify(out[L.id])},`).join('\n') + '\n};\n');
    writeFileSync(file, JSON.stringify(old, null, 1));
  }
}
