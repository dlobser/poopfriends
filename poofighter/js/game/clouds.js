// Farts: a circle that matters in the rules, and the gas simulation that shows it.
import { POO } from '../core/catalog.js';
import { num, sweep } from './util.js';

const GREEN = [0.62, 0.68, 0.22];

export function createClouds(G) {
  const { T, state, rng } = G, list = state.clouds;
  const dye = { wisp: [0, 0, 0, 0] };
  let ids = 0;

  function puff(x, y, vx, vy, r, color, a) {
    dye.wisp[0] = color[0]; dye.wisp[1] = color[1]; dye.wisp[2] = color[2]; dye.wisp[3] = a;
    G.app.gas.splat(x, y, vx, vy, r, dye);
  }

  function add(p, o = {}) {
    const c = { id: ++ids, x: num(o.x, p ? p.x : 800), y: num(o.y, p ? p.y - 30 : 600), r: Math.max(10, num(o.r, T.gas.cloudR)), vx: num(o.vx), vy: num(o.vy), owner: p ? p.i : -1, age: 0, life: num(o.life, T.gas.cloudLife), color: (o.color || GREEN).slice(0, 3), mult: num(o.mult, 1), scored: false };
    if (list.length >= 6) list.shift();
    list.push(c);
    return c;
  }

  /** A whole load of gas: blast, noise, cloud. */
  function fart(p, x, y, dx, dy, load, soft = false) {
    G.blast(x + dx * 40, y + dy * 20, T.gas.blastR, T.gas.blast * (soft ? 0.4 : 1), { by: p, players: !soft });
    add(p, { x: x + dx * 50, y: Math.min(y + dy * 30, T.level.floorY - 40), vx: dx * 130, vy: dy * 40, color: load.color, mult: load.mult });
    for (let i = 0; i < 6; i++) puff(x + dx * i * 16, y + dy * i * 10, dx * 500 + rng.signed() * 160, dy * 400 + rng.signed() * 160, 34, load.color, 0.2);
    state.stats[p.i].farts++;
    G.emit({ type: 'gas', p: p.i, x, y });
    G.fx('shock', x, y, { r: T.gas.blastR * 0.7, owner: p.i });
    G.shake(5);
  }

  function step(dt) {
    if (!(dt > 0)) return;
    const drag = Math.exp(-1.4 * dt);
    for (const c of list) {
      c.age += dt;
      c.x = num(c.x + c.vx * dt, 800); c.y = num(c.y + c.vy * dt, 600);
      c.vx = num(c.vx * drag); c.vy = num(c.vy * drag - 6 * dt);
      const fade = Math.min(1, (c.life - c.age) * 1.2);
      if (fade > 0) {
        const a = rng.next() * 6.283, d = Math.sqrt(rng.next()) * c.r * 0.75;
        puff(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, c.vx * 0.5 + rng.signed() * 40, c.vy * 0.5 - 18, c.r * 0.34, c.color, T.gas.wisp * fade);
      }
      for (const p of state.players) {
        if (p.i === c.owner || p.invuln > 0 || state.phase !== 'play') continue;
        const dx = p.x - c.x, dy = p.y - p.h * 0.6 - c.y, r = c.r + p.w * 0.25;
        if (dx * dx + dy * dy > r * r) continue;
        p.gross = Math.max(p.gross, T.status.grossTime);
        if (c.scored || c.owner < 0) continue;
        c.scored = true;
        G.scoring.add(state.players[c.owner], POO.gas.points * c.mult, { x: p.x, y: p.y - p.h - 14 });
      }
    }
    sweep(list, (c) => c.age >= c.life);
  }
  return { add, fart, puff, step, clear: () => { list.length = 0; } };
}
