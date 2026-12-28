// The Disposal in real generated Kitchen Drains, by the careful player of world-shark-test.mjs. He comes in on the lowest ledge by the door, as if he had just climbed out of the water. node dev/world-drain-real.mjs [seeds: 1-24 or 3,5,9]      SECS, LATE, WORLD, LEVEL, ROOMS, BRIEF: see world-rooms.mjs
const { rooms } = await import('./world-rooms.mjs'), { fighter, brawl, enter } = await import('./world-shark-test.mjs');
rooms('drain', (seed, w, secs, late) => {
  const A = w.level.arena, door = (A.door.x0 + A.door.x1) / 2, l = [...A.ledges].sort((a, b) => b.y - a.y || Math.abs(a.x0 - door) - Math.abs(b.x0 - door))[0], home = () => enter(w, (l.x0 + l.x1) / 2, l.y - 4); home();
  return brawl(w, fighter(w, late), home, q => q.boss.state === 'lunge' || q.boss.state === 'gulp' ? q.boss.state : q.boss.waves.some(v => v.hurt) ? 'wave' : 'rubbish', secs);
}, { t: [120, 200], h: [6, 8] });
