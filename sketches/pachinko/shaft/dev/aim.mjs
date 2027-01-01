// Do the flippers aim? node dev/aim.mjs [pace = 0.8]
// Every flipper, every poo: the flipper is held up, the poo dropped into its crook until it lies still, then let go; it rolls towards the tip and the flipper is flipped after eight different waits.
// Printed: where along the bar it was (% of its length), and which way it went (degrees from straight up; + is the way the flipper points). Each is done twice and must be the same to the last bit.
import { LEVEL, NO, ARGS } from './level.mjs';
import { Sim, setPace, DT } from '../js/shaft/sim.js'; import { QUEUE } from '../js/shaft/layout.js';
const pace = +ARGS[0] || 0.8, all = ARGS.includes('all'); setPace(pace);
/** the poo lies in the crook of flipper id */
export function caught(id, animal, level = LEVEL) {
  const sim = new Sim({ level, seed: 5, lumps: false }), p = sim.by[id], q = sim.table(p.table, animal); q.pins = false; sim.hold(id, true); for (let i = 0; i < 60; i++) { q.b.x = p.x; q.b.y = p.y - 400; q.b.vx = q.b.vy = 0; sim.step(); } q.b.x = p.x + p.dir * p.len * 0.34; q.b.y = p.y - p.len * 0.34 - 60; q.b.vx = q.b.vy = 0; if (!p.seg) p.up = 0;
  let n = 0, s = 0; while (n < 600 && s < 12) { sim.step(); p.up = Math.min(p.up, 1); q.tt = 0; n++; s = Math.hypot(q.b.vx, q.b.vy) < 12 ? s + 1 : 0; } return { sim, p, q, rest: s >= 12, n };
}
export function flick(id, animal, wait, level) { const c = caught(id, animal, level), { sim, p, q } = c, y0 = q.b.y, u0 = sim.along(p, q).u; sim.hold(id, false); for (let i = 0; i < Math.round(wait / DT); i++) { sim.step(); q.tt = 0; } const u = sim.along(p, q).u; sim.hold(id, true); let k = 0; while ((!p.hit || q.carry) && k++ < 40) sim.step();      /* off the end of a whip it goes a moment later */ return { u: u / p.len, u0: u0 / p.len, hit: !!p.hit, deg: Math.atan2(q.b.vx * p.dir, -q.b.vy) * 180 / Math.PI, v: Math.hypot(q.b.vx, q.b.vy), rest: c.rest, bits: [q.b.x, q.b.y, q.b.vx, q.b.vy].join() }; }
/** how long it takes to roll off the tip */
export function roll(id, animal, level) { const { sim, p, q } = caught(id, animal, level); sim.hold(id, false); let n = 0; while (n < 900 && sim.along(p, q).u < p.len - 4 && Math.abs(sim.along(p, q).h) < 40) { sim.step(); q.tt = 0; n++; } return n * DT; }
/** when it has rolled clear of the crook for good (a sixth of the bar; while the bar comes down it first slides back): before that a flip only knocks it against the post */
export function leaves(id, animal, level) { const { sim, p, q } = caught(id, animal, level); sim.hold(id, false); let n = 0, last = 0; while (n < 900 && sim.along(p, q).u < p.len - 4 && Math.abs(sim.along(p, q).h) < 40) { sim.step(); q.tt = 0; n++; if (sim.along(p, q).u < p.len * 0.16) last = n; } return last * DT; }
if (process.argv[1].endsWith('aim.mjs')) {
  let bad = 0, sweeps = 0; const ids = new Sim({ level: LEVEL }).flippers.map((p) => p.id);
  for (const id of ids) for (const a of all ? QUEUE : ['rabbit', 'wombat', 'elephant']) {
    const T = roll(id, a), from = leaves(id, a), R = [...Array(8)].map((_, i) => { const w = from + (T - from) * (0.02 + 0.138 * i), x = flick(id, a, w), y = flick(id, a, w); if (x.bits !== y.bits) { bad++; } return { w, ...x }; }), up = R.every((r, i) => !i || r.deg > R[i - 1].deg - 0.5); if (!up || R.some((r) => !r.hit || !r.rest)) bad++; else sweeps++;
    console.log(`${id.padEnd(6)} ${a.padEnd(9)} rolls clear ${(from / pace).toFixed(2)} s, off the tip ${(T / pace).toFixed(2)} s  ` + R.map((r) => `${(r.w / pace).toFixed(2)}s ${Math.round(r.u * 100)}% ${r.hit ? (r.deg > 0 ? '+' : '') + r.deg.toFixed(0) : 'miss'}`.padEnd(17)).join('') + (up ? '' : '  NOT STEADY') + (R[0].rest ? '' : '  never came to rest'));
  }
  console.log(`\n${sweeps} steady sweeps, ${bad} wrong. Every flick was done twice: ${bad ? 'see above' : 'the same to the last bit'}`); process.exitCode = bad ? 1 : 0;
}
