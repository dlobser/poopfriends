// The Hand in real generated Bathrooms, by the careful player of world-hand-test.mjs. He comes in on the floor beside the door. node dev/world-bath-real.mjs [seeds: 1-24 or 3,5,9]      SECS, LATE, WORLD, LEVEL, ROOMS, BRIEF: see world-rooms.mjs
const { rooms } = await import('./world-rooms.mjs'), { fighter } = await import('./world-hand-test.mjs'), { brawl, enter } = await import('./world-shark-test.mjs');
rooms('bath', (seed, w, secs, late) => {
  const A = w.level.arena, D = A.door, x = D.x0 - A.x0 > A.x1 - D.x1 ? D.x0 - 50 : D.x1 + 50, home = () => enter(w, x, A.floor); home();
  return brawl(w, fighter(w, late), home, q => q.boss.flood > 0 ? 'flush' : q.boss.state === 'slap' && q.debug.boss0.shocks.length ? 'shock' : ['slap', 'grab', 'hold'].includes(q.boss.state) ? q.boss.state : 'toy', secs);
}, { t: [120, 200], h: [6, 8] });
