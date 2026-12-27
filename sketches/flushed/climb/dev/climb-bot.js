// A whole climb of ANY generated shaft by a bot, in the real game: enemies on, no god mode, no teleporting.
// Run in the page (with ?manual):   (await import('./dev/climb-bot.js?' + Date.now())).run(app, { seed, mode, fight })
// The bot does not know the level; it looks at the terrain grid around it, as a player looks at the screen:
//   1. somewhere to stand higher up within a jump (or a jump boosted by pooping downward)? go there;
//   2. clay overhead? eat up through it (a full gut is emptied downward, which lifts him);
//   3. open air and nothing in reach? poop a pile underfoot; with an empty gut, eat the nearest thing first.
// With `fight` it shoots the second cannon at enemies that come close. It answers: can this shaft be finished, in
// roughly how long, and how rough is the ride? It is a careful, unimaginative player, not a good one.
const DT = 1 / 60, C = 4, GW = 320;

export async function run(app, { seed = null, mode = 'easy', maxSeconds = 420, fight = true, loadout = null } = {}) {
  if (seed != null) await app.newLevel(seed, false);
  app.go(mode);
  const w = app.world, L = app.level, h = w.hero, ex = L.exit, G = w.grid, GH = G.h;
  if (loadout) loadout.forEach((c, i) => c.forEach((id, k) => { if (id && !w.library.includes(id)) w.library.push(id); w.equip(i, k, id); }));
  const log = [], ev = {}, hurts = [], t0 = performance.now(), how = { hop: 0, boost: 0, eat: 0, pile: 0, refill: 0, shots: 0 };
  let steps = 0, deaths = 0, minHearts = h.hearts, bestY = h.y, markY = h.y, bestAt = 0, flail = 0, side = 1, maxS = maxSeconds;
  const full = (x, y) => { const gx = x / C | 0, gy = y / C | 0; return gx < 0 || gx >= GW || gy < 0 || gy >= GH || G.mat[gy * GW + gx] !== 0; };
  const gut = () => { let n = 0; for (const g of h.gut) if (g) n++; return n; };
  const say = s => { if (log.length < 400) log.push(`${(steps / 60).toFixed(1)}s  ${s}`); };
  /** the nearest living enemy within r, or null */
  function foe(r) {
    const S = w.sprites; let best = null, bd = r;
    for (let j = 0; j < S.n; j++) { const f = S.frame[j]; if (!/^(soap|bubble|sponge|duck|dduck|shroomling|slimer|puff)\.[01]$/.test(f)) continue; const d = Math.hypot(S.x[j] - h.x, S.y[j] - 20 - (h.y - 30)); if (d < bd) { bd = d; best = { x: S.x[j], y: S.y[j] - 20 }; } }
    return best;
  }
  function step(inp) {
    const k = { x: 0, y: 0, jump: false, eat: false, fire1: false, fire2: false, aim: null, ...inp };
    if (fight && !k.fire1 && gut() > 0 && steps % 30 < 9) { const f = foe(170); if (f) { k.fire2 = true; k.eat = false; k.aim = f; how.shots++; } }   // short bursts at what is close
    w.step(DT, k); steps++;
    for (const e of w.events) { ev[e.type] = (ev[e.type] || 0) + 1; if (e.type === 'hurt') hurts.push(`${(steps / 60).toFixed(1)}s at ${h.x | 0},${h.y | 0}`); if (e.type === 'die') { deaths++; say(`flushed at ${h.x | 0}, ${h.y | 0}`); } }
    w.events.length = 0; minHearts = Math.min(minHearts, h.hearts);
    if (h.y < bestY) bestY = h.y;
    if (h.y < markY - 30 || h.y > markY + 200) { markY = h.y; bestAt = steps; }   // has he gained height lately (or fallen a long way: start counting again)
    return w.state === 'play';
  }
  const hold = (keys, until, secs) => { for (let k = 0; k < secs * 60; k++) { if (!step(typeof keys === 'function' ? keys(k) : keys)) return false; if (until(k)) return true; } return false; };
  /** can he stand with his feet at (x, y)? ground just under, room for his body above */
  const stand = (x, y) => full(x, y + 2) && !full(x, y - 6) && !full(x, y - 30) && !full(x, y - 56) && !full(x - 12, y - 30) && !full(x + 12, y - 30);
  /** the best place to stand that is higher than he is and within `rise` px: the highest, nearest the exit's side */
  function perch(rise) {
    let best = null, score = -1e9;
    for (let dy = 28; dy <= rise; dy += 8) for (let dx = -230; dx <= 230; dx += 12) {
      const x = h.x + dx, y = Math.floor((h.y - dy) / C) * C; if (x < 20 || x > L.W - 20 || y < 40) continue;
      if (!stand(x, y)) continue;
      // the way there must be open: straight up from him to that height, then across
      let open = true; for (let yy = h.y - 60; yy > y - 58 && open; yy -= 12) if (full(h.x, yy)) open = false;
      for (let t = .2; t <= 1 && open; t += .2) if (full(h.x + dx * t, y - 30)) open = false;
      if (!open) continue;
      const s = dy - Math.abs(dx) * .25 - Math.abs(x - ex.x) * .03; if (s > score) { score = s; best = { x, y, dy, dx }; }
    }
    return best;
  }
  /** is there something to eat straight overhead within `reach` px? */
  const roof = reach => { for (let d = 58; d <= reach; d += 8) if (full(h.x, h.y - d)) return d; return 0; };

  while (w.state !== 'won' && steps < maxS * 60) {
    if (w.state !== 'play') { step({}); if (w.state === 'play') { markY = h.y; bestAt = steps; } continue; }
    const g = gut(), dxE = ex.x - h.x, dyE = h.y - ex.y;
    // close to the way out: go for it
    if (dyE < 190 && Math.abs(dxE) < 260) { hold(k => ({ x: Math.abs(ex.x - h.x) > 10 ? Math.sign(ex.x - h.x) : 0, jump: k % 50 < 30, eat: true, fire1: gut() > 0 && !h.onGround && h.vy > -120, aim: gut() > 0 && !h.onGround ? { x: h.x, y: h.y + 200 } : { x: ex.x, y: ex.y } }), () => w.state === 'won', 1.5); continue; }
    if ((steps - bestAt) / 60 > 7) {   // no height gained for a while: flail to one side, then carry on
      flail++; side = -side; bestAt = steps; say(`no gain for 7 s at ${h.x | 0}, ${h.y | 0} (gut ${g}): going ${side > 0 ? 'right' : 'left'}`);
      hold(k => ({ x: side, jump: k % 40 < 24, eat: true, aim: { x: h.x + side * 150, y: h.y - 90 } }), k => k > 100, 2); continue;
    }
    if (!h.onGround && !h.swim) { step({ x: Math.abs(dxE) > 30 ? Math.sign(dxE) : 0 }); continue; }
    if (h.swim) { hold(k => ({ x: Math.abs(dxE) > 30 ? Math.sign(dxE) : side, jump: k % 34 < 22 }), () => h.onGround && !h.swim, 2); continue; }
    // 1. a higher place to stand
    const p = perch(92 + 88 * Math.min(g, 3));
    if (p) {
      const boost = p.dy > 86; if (boost) how.boost++; else how.hop++;
      const y0 = h.y, dir = Math.sign(p.dx) || 1;
      hold(k => { const up = h.y - p.y, need = boost && !h.onGround && h.vy > -160 && up > 6 && gut() > 0;
        return { x: Math.abs(p.x - h.x) > 8 ? Math.sign(p.x - h.x) : 0, jump: k < 34, fire1: need, aim: need ? { x: h.x - dir * 4, y: h.y + 200 } : null }; }, k => k > 14 && h.onGround, 2.6);
      if (h.y > y0 - 12) { how.miss = (how.miss || 0) + 1; hold(k => ({ x: Math.abs(dxE) > 30 ? Math.sign(dxE) : side, jump: k % 40 < 20, eat: true, aim: { x: h.x + (Math.sign(dxE) || side) * 60, y: h.y - 150 } }), k => k > 40, 1); }
      continue;
    }
    // 2. clay overhead: eat up through it (toward the exit's side a little); a full gut goes out downward and lifts him
    const r = roof(230);
    if (r) {
      how.eat++;
      if (g >= 7) { hold({ fire1: true, aim: { x: h.x, y: h.y + 200 } }, () => gut() <= 3, 5); continue; }
      hold(k => ({ x: Math.abs(dxE) > 40 ? Math.sign(dxE) : 0, jump: k % 46 < 26, eat: true, aim: { x: h.x + Math.max(-60, Math.min(60, dxE * .4)), y: h.y - 170 } }), k => k > 50, 1.2); continue;
    }
    // 3. open air: poop a pile underfoot; with nothing in the gut, eat what is underfoot or beside him first
    if (g > 0) { how.pile++; hold({ fire1: true, aim: { x: h.x, y: h.y + 200 } }, k => k > 54 || gut() === 0, 1.2); continue; }
    how.refill++;
    hold(k => ({ x: side * (k % 80 < 40 ? 1 : 0), eat: true, aim: { x: h.x + side * 60, y: h.y - 20 + (k % 60 < 30 ? 0 : 50) } }), () => gut() >= 3, 3); side = -side;
  }
  app.step(1);
  return { won: w.state === 'won', seed: app.seed, seconds: +(steps / 60).toFixed(1), clock: +w.time.toFixed(1), top: Math.round(bestY), deaths, minHearts, hero: [h.x | 0, h.y | 0], stats: { ...w.stats, simMs: undefined },
    how, flail, events: ev, hurts: hurts.length, wallMs: Math.round(performance.now() - t0), log };
}
