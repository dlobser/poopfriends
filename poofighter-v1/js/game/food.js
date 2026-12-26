// Dinner: it appears, it lies there for a while, and touching it is eating it.
import { FOODS, WORLD } from '../core/catalog.js';
import { num, sweep } from './util.js';
import { makeLoad } from './moves.js';

export function createFood(G) {
  const { T, state, rng } = G, F = T.food, list = state.foods;
  const box = { dens: 0, stiff: 0, slip: 0, own: 0 };
  let ids = 0, wait = 0, side = 1, lastId = '';

  function choose(meal) {
    let sum = 0;
    const ok = (f) => f.id !== lastId && !(meal && !f.poo);
    for (const f of FOODS) if (ok(f)) sum += f.weight;
    let r = rng.next() * sum;
    for (const f of FOODS) if (ok(f) && (r -= f.weight) <= 0) { lastId = f.id; return f.id; }
    return 'banana';
  }

  function put(food, x, top) {
    const f = { id: ++ids, food, x, y: Math.max(F.r, top - F.drop), vy: 0, age: 0, landed: false }; // x, y = its middle
    list.push(f);
    G.emit({ type: 'food', id: food, x, y: f.y });
  }

  function spawn() {
    const ps = state.level.platforms;
    // turn and turn about between the halves, so neither side of the arena starves
    if (rng.next() < 0.75) side = -side;
    for (let t = 0; t < 14; t++) {
      const s = rng.next() < F.floorShare ? ps[0] : ps[1 + Math.floor(rng.next() * (ps.length - 1))] || ps[0];
      const x = rng.range(s.x + 40, s.x + s.w - 40);
      if (t < 10 && (x - WORLD.w / 2) * side < 0) continue;
      if (list.some((f) => Math.hypot(f.x - x, f.y - s.y) < 130)) continue;
      if (state.players.some((p) => Math.abs(p.x - x) < 90 && Math.abs(p.y - s.y) < 60)) continue;
      if (state.boulders.some((b) => Math.abs(b.x - x) < b.r + 30 && Math.abs(b.y - s.y) < b.r + 40)) continue;
      box.dens = 0;
      G.app.sim.boxFill(x - 24, s.y - 60, x + 24, s.y - 1, box);
      if (num(box.dens) > F.clear) continue;
      put(choose(false), x, s.y);
      return;
    }
  }

  /** The first meal is the same for both. */
  function starters() {
    const a = choose(true), d = rng.range(140, 260), y = T.level.floorY;
    put(a, WORLD.w / 2 - d, y); put(a, WORLD.w / 2 + d, y);
    wait = 1.2;
  }

  /** true = it is gone from the floor */
  function eat(p, f) {
    const k = p.int;
    if (f.food === 'tp') {
      p.slime = 0; p.gross = 0;
      G.emit({ type: 'wipe', p: p.i }); G.fx('wipe', p.x, p.y - p.h * 0.5, { owner: p.i });
      return true;
    }
    if (p.gut.length >= p.char.gut) {
      if (!(k.fullT > 0)) { k.fullT = 1.2; G.emit({ type: 'full', p: p.i }); G.popup(p.x, p.y - p.h - 20, 'FULL!', 'info', p.i); }
      return false;
    }
    const load = makeLoad(f.food);
    if (!load) return true;
    p.gut.push(load);
    k.eatT = F.eatPose;
    state.stats[p.i].eaten++;
    G.emit({ type: 'eat', p: p.i, food: f.food });
    G.fx('eat', p.x + p.facing * p.w * 0.4, p.y - p.h * 0.7, { owner: p.i, dir: p.facing });
    return true;
  }

  function step(dt) {
    if (state.phase === 'play') {
      wait -= dt;
      if (wait <= 0) {
        const hungry = !state.players[0].gut.length && !state.players[1].gut.length;
        wait = hungry ? F.everyHungry : F.every;
        if (list.length < F.max) spawn();
      }
    }
    for (const f of list) {
      f.age += dt;
      const y0 = num(f.y, 0) + F.r;
      f.x = num(f.x, 800);
      f.vy = Math.min(700, num(f.vy) + F.gravity * dt);
      let y1 = y0 + f.vy * dt, on = false;
      for (const s of state.level.platforms) {
        if (f.x > s.x - 10 && f.x < s.x + s.w + 10 && y0 <= s.y + 1 && y1 >= s.y) { y1 = s.y; f.vy = 0; on = true; break; }
      }
      // it floats up out of poo that lands on it
      if ((on || f.landed) && num(G.app.sim.densAt(f.x, y0 - 4)) > 0.5) { y1 = y0 - 70 * dt; f.vy = 0; on = true; }
      f.y = y1 - F.r; f.landed = on;
      if (f.y > WORLD.h) f.age = Infinity;
      if (state.phase !== 'play') continue;
      const first = rng.next() < 0.5 ? 0 : 1; // both reach it in the same step: a fair coin
      for (let q = 0; q < 2; q++) {
        const p = state.players[q ^ first];
        if (G.helpless(p) || Math.abs(p.x - f.x) > p.w / 2 + F.r * 0.7 + F.reach || f.y + F.r < p.y - p.h - F.reach || f.y - F.r > p.y + F.reach) continue;
        if (eat(p, f)) { f.age = Infinity; break; }
      }
    }
    sweep(list, (f) => f.age >= F.life);
  }

  return { step, starters, clear: () => { list.length = 0; wait = 0; lastId = ''; } };
}
