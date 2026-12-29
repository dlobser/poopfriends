// Players for the shaft. PLAYERS.x(sim, seed) -> { aim() -> [aim, power], act(o) }: act is called 30 times a second with what the player SEES of the poo: { x, y, vx, vy, mode, def, gates }.
// dev/run.mjs decides how old that picture is. Every press goes through `tap`/`hold`, which keep count.
import { rng } from '../js/shaft/sim.js';
const throwAny = (r) => [-1 + r() * 1.7, 0.1 + r() * 0.9];
/** Somebody who shoves with a purpose: towards the next gold gate below, and over the throne at the end. */
const GATES = [[1868, 720], [2620, 342, 0, 420], [2610, 762, 420, 900], [3432, 534], [4236, 716], [5985, 420], [6700, 420]];
const steer = (sim, io) => { let last = -9; return (o, busy) => { if (o.mode === 'cup' || o.mode !== 'air' || sim.cool > 0 || sim.t < last + 0.25) return; const g = GATES.find((g) => g[0] > o.y && (g[2] == null || o.x > g[2] && o.x < g[3])); if (!g || g[0] - o.y > 700 || busy) return; const e = g[1] - (o.x + o.vx * 0.35); if (Math.abs(e) < 75) return; last = sim.t; io.shove(e, -Math.abs(e) * 0.35); }; };
export const PLAYERS = {
  /** never touches a part: only shoves */
  nudger(sim, seed, io) { const r = rng(seed * 31 + 5), go = steer(sim, io); return { aim: () => throwAny(r), act(o) { go(o, false); if (o.mode === 'cup' && o.cup.id === 'cave') io.pick(-1); } }; },
  /** parts and shoves: a shove only where no part is about to do the job */
  both(sim, seed, io) { const k = PLAYERS.knows(sim, seed, io), go = steer(sim, io); return { aim: k.aim, act(o) { k.act(o); const p = sim.next(o.x, o.y); go(o, p && p.zone && p.ready >= 1 && o.x > p.zone[0] - 20 && o.x < p.zone[2] + 20 && o.y > p.zone[1] - 160 && o.y < p.zone[3] || (p && p.kind === 'flipper' && Math.hypot(o.x - p.x, o.y - p.y) < p.len + 60)); } }; },
  /** beats every part in sight and the screen between them */
  mashall(sim, seed, io) { const m = PLAYERS.masher(sim, seed, io), r = rng(seed * 17 + 3); return { aim: m.aim, act(o) { m.act(o); if (o.mode === 'air' && sim.cool <= 0) { const a = r() * Math.PI * 2; io.shove(Math.cos(a), Math.sin(a)); } } }; },
  nothing(sim, seed) { const r = rng(seed * 31 + 5); return { aim: () => throwAny(r), act() {} }; },
  random(sim, seed, io) { const r = rng(seed * 31 + 5); let next = 0; return { aim: () => throwAny(r), act(o) { if (o.t < next) return; next = o.t + 0.3 + r() * 0.7; const near = sim.parts.filter((p) => !p.auto && p.knob[1] > o.y - 250 && p.knob[1] < o.y + 700); if (near.length) io.tap(near[Math.floor(r() * near.length)].id, r() < 0.5 ? -1 : 1); } }; },
  /** beats every part in sight, as fast as fingers go */
  masher(sim, seed, io, down = 900) { const r = rng(seed * 31 + 5); let next = 0; return { aim: () => throwAny(r), act(o) { if (o.t < next) return; next = o.t + 0.14 + r() * 0.05; for (const p of sim.parts) if (!p.auto && p.knob[1] > o.y - 200 && p.knob[1] < o.y + down) io.tap(p.id, r() < 0.5 ? -1 : 1); } }; },
  /** knows every part and every slot: waits for the moment when a kick would carry the poo into the mouth, and makes do with a plain kick if that moment does not come */
  knows(sim, seed, io) {
    const P = sim.by, r = rng(seed * 31 + 5), last = {}, slotOf = {}; for (const q of sim.rides) if (q.kind === 'chute') slotOf[q.by] = q; let shots = 0, held = null;
    const once = (id, f, gap = 0.3) => { if (sim.t < (last[id] ?? -9) + gap) return; last[id] = sim.t; f(); }, ready = (p) => p.ready >= 1 && !(p.t > 0);
    const tap = (id, side) => once(id, () => io.tap(id, side)), let_ = () => { if (held) { io.hold(held, false); held = null; } }, grab = (id) => { if (held !== id) { let_(); held = id; io.hold(id, true); } };
    /** would a poo thrown from here reach the mouth? */
    const flies = (x, y, v, def, m) => { const k = Math.pow(def.lift, 0.3); let vx = v[0] * k, vy = v[1] * k; for (let i = 0; i < 130; i++) { vx *= 0.9982; vy = vy * 0.9982 + 11; x += vx / 100; y += vy / 100; if (Math.hypot(x - m.from[0], y - m.from[1]) < m.from[2] * 0.7 && vx * m.dir[0] > 180) return true; if ((x - m.from[0]) * m.dir[0] > m.from[2]) return false; } return false; };
    return {
      aim: () => throwAny(r),
      act(o) {
        const { x, y, vx, vy, def } = o; if (o.mode === 'cup' && o.cup.id === 'cave') once('pick', () => io.pick(-1), 0.8); if (o.mode !== 'air') { let_(); return; }
        const inz = (p) => x < p.zone[2] && x > p.zone[0] && y > p.zone[1] && y < p.zone[3];
        const throwIt = (id, plain = true) => { const p = P[id], m = slotOf[id]; if (!inz(p) || !ready(p)) return; if (m && !m.used && flies(x + vx * 0.03, y + vy * 0.03, p.v, def, m)) tap(id); else if (plain && (!m || m.used || y > p.zone[3] - 45 || vy < -60)) tap(id); };
        const flick = (id, arch) => { const p = P[id], s = Math.cos(p.a[0]) > 0 ? 1 : -1, u = (x - p.x) * s; if (y < p.y - 90 || y > p.y + 110 || u < 0 || u > p.len + 20 || Math.abs(vy) > 420 && y < p.y - 55 || shots > 2) return; const m = slotOf[id]; if (m && !m.used ? u < 92 : arch && u > 96 && u < 150) once(id, () => { shots++; io.tap(id); }, 0.7); };
        if (y < 1700) { shots = y < 1050 ? 0 : shots; if (y > 1330 && y < 1640 && x > 240 && x < 720 && P.board.side < 0) tap('board', 1); if (y < 1350 && x > 430) flick('flipB', false); throwIt('kickL'); return; }
        if (y < 2650 && x < 420) { shots = 0; throwIt('puff'); if (y > 1900 && y < 2380 && !P.fork.on && x > 60) tap('fork'); if (y > 2470 && x < 240) once('nose', () => io.tap('nose')); return; }
        if (y < 2650) { shots = 0; throwIt('kickS'); if (vx < 200) throwIt('draft'); const d = Math.hypot(x - 704, y - 2480); if (y > 2330 && y < 2560 && d < 230) grab('flipA'); else let_(); return; }
        let_();
        if (y < 2980 && Math.abs(x - 420) < 130 && Math.hypot(vx, vy) < 260) tap('wheel', 1);
        if (y < 3460) { throwIt('kickC'); if (y > 3215 && x + vx * 0.12 > 480 && x + vx * 0.12 < 625 && ready(P.hatch)) tap('hatch'); throwIt('kickP'); return; }
        if (y < 4260) { if (x < 330) { if (y > 3770 && y < 3950 && ready(P.jet)) tap('jet'); if (y > 3880 && y < 4080 && !P.ladderflap.on && !P.ladderflap.worn && x > 150) tap('ladderflap'); } else throwIt('gust'); return; }
        if (y < 5160) { throwIt('kickU'); flick('flipL', !sim.spots.find((g) => g.id === 'arch').gone); flick('flipR', !sim.spots.find((g) => g.id === 'arch').gone); return; }
        if (y < 5800) { shots = 0; throwIt('kickT'); throwIt('kickG'); const s = x < 420 ? -1 : 1; if (y > 5300 && (y < 5500 || Math.abs(x - 420) < 50) && P.seesaw.side !== s) tap('seesaw', s); if (y > 5540 && y < 5740 && Math.abs(x + vx * 0.2 - 420) > 190 && P.guard.u === 0) once('guard', () => io.tap('guard', s), 1.2); return; }
        if (y < 6010) { throwIt('burp'); throwIt('kickG'); return; }
        if (y < 6480) { throwIt('kickA'); throwIt('kickB'); return; }
        const land = x + vx * 0.25; if (land < 350) throwIt('windL'); if (land > 490) throwIt('windR'); if (Math.abs(land - 420) < 150 && y > 6470 && y < 6720 && ready(P.arms)) tap('arms');
      },
    };
  },
};
