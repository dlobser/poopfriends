// Two hands made of numbers, for ?auto and dev/game-test.mjs. It knows where the target is only after a while of looking (a person has to find them first),
// then comes over at height, dives, and lets go when the arc ends on them.
import { TUNE as T } from '../core/catalog.js';
export function createBot(run, { skill = 1, seed = 1 } = {}) {
  let r = seed * 7919 % 2147483647 || 1; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647; let card = null, find = 0, wait = 0, way = 1, hold = 0, passes = 0, low = 0, side = 1, blur = 0;
  const S = run.state, M = { mode: '' }, Z = run.world.zone, G = (x) => run.world.at(x);
  M.tick = (dt) => {
    const b = run.birds[0], h = run.hands[0]; if (S.phase === 'over') { h.x = h.y = 0; h.poop = false; return; }
    if (run.card !== card) { card = run.card; find = (1.5 + rnd() * 3.5) / skill; passes = 0; blur = (rnd() - 0.5) * 60 / skill; way = b.x < (Z[0] + Z[1]) / 2 ? 1 : -1; }
    find -= dt; if (wait > 0) wait -= dt; const t = run.debug.target(), dist = t.x - b.x;
    if (h.poop) { hold -= dt; if (hold <= 0) h.poop = false; }
    // nothing left: to the berries
    if (b.belly === 0 && !run.poops.length && S.phase !== 'settled' || (b.belly < 2 && S.phase === 'settled')) {
      let q = null, best = 1e9; for (const c of run.park.perches) if (c.berries) { const d = Math.abs(c.x - b.x); if (d < best) { best = d; q = c; } } M.mode = 'berries'; if (b.sat) { if (b.sat.berries) { h.x = h.y = 0; return; } h.x = Math.sign(q.x - b.x) || 1; return; }
      const dx = q.x - b.x, dy = q.y + 26 - b.y; h.x = Math.abs(dx) > 50 ? Math.sign(dx) : b.d; h.y = dy > 40 + Math.abs(dx) * 0.25 ? 1 : dy < -160 - Math.abs(dx) * 0.9 ? -1 : Math.abs(dx) < 230 && b.s > 800 ? 1 : 0; return;
    }
    if (b.sat) { if (S.phase === 'ready' && S.t < 1.5) return; h.x = Math.sign(dist) || 1; h.y = 1; return; }
    if (find > 0 || S.phase === 'settled') { M.mode = 'look'; const guess = find < 3 ? Math.sign(dist) || 1 : way; if (b.x < Z[0] + 300) way = 1; else if (b.x > Z[1] - 300) way = -1; h.x = find < 3 ? guess : way; const up = b.y - G(b.x); h.y = up < 620 ? 1 : up > 900 ? 0 : h.y > 0 && up < 740 ? 1 : 0; return; }
    /* ---- come over, and let go when the arc ends on them */
    const away = Math.sign(dist) !== b.d, far = Math.abs(dist); M.mode = 'go'; h.y = 0;
    const p = card.who >= 0 && !card.what ? run.people[card.who] : null, roofed = p && run.debug.covered(p);
    if (low > 0) low -= dt; if (away && far < 700 && !low) { h.x = b.d; h.y = b.y < 620 ? 1 : 0; passes += dt; } else { h.x = Math.sign(dist) || b.d; if (away) low = 1.2; }
    const want = roofed ? 250 : 700; if (!away && far > 900 && b.y < want) h.y = 1; else if (!away && roofed && far > 500 && b.y > 330) h.y = -1; else if (!away && !roofed && far < 1050 && far > 420 && b.y > 520) h.y = -1;
    if (wait <= 0 && b.belly > 0 && !h.poop && !run.poops.length && far < 1500) { const A = run.aim(b), lead = t.v * A.time; if (A.ex - lead > t.x - 26 + blur * 0.3 && A.ex - lead < t.x + 26 + blur * 0.3 && Math.abs(A.ey - t.y) < 150 + Math.abs(lead)) { h.poop = true; hold = 0.02; wait = 0.8; blur = (rnd() - 0.5) * 60 / skill; } }
  };
  return M;
}
export { T };
