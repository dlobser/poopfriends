// The Washer in real generated Laundries, by the careful player of world-laundry-test.mjs. node dev/world-laundry-real.mjs [seeds: 1-24 or 3,5,9]      SECS, LATE, WORLD, LEVEL, ROOMS, BRIEF: see world-rooms.mjs
const { rooms } = await import('./world-rooms.mjs'), { fight } = await import('./world-laundry-test.mjs');
rooms('laundry', (seed, w, secs, late) => fight(seed, late, {}, w, secs), { t: [120, 200], h: [6, 8] });
