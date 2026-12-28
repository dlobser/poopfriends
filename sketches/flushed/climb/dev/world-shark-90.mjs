// The Disposal once more, with the lowest ledges 90 px over the water, as contract R9.2 wants the real room: world-shark-test.mjs has them at 48 (it was written when he got no higher out of the water).
// That file is read, its room is raised in memory (nothing is written) and all its groups run.      node dev/world-shark-90.mjs [word in a group's name]      WORLD, SECS and SEEDS as there
import { registerHooks } from 'node:module';
const SWAPS = [
  ['[[150, 120, 48], [120, 306, 124], [120, 104, 204], [120, 306, 284], [132, 110, 364], [120, 310, 444]]', '[[150, 120, 90], [120, 306, 166], [120, 104, 240], [120, 306, 304], [132, 110, 368], [120, 310, 446]]'],
  ['put(w, 306, W - 124); w.debug.boss(state)', 'put(w, 350, W - 124); w.debug.boss(state)'], ['w.hero.x > 306 ? -1', 'w.hero.x > 350 ? -1'],       // from the end of the ledge: from its middle the ledge is in the way of a shot down into the mouth
  ['[[306, 124], [974, 124], [104, 204], [1176, 204]]', '[[306, 166], [974, 166], [104, 240], [1176, 240]]'], ['W - 124', 'W - 166'], ['W - 204', 'W - 240'], ['W - 48', 'W - 90'], ['W - hi > 48', 'W - hi > 100'], ['Y - 70', 'Y - 112'], ['W - 364', 'W - 368'], ['W - 444', 'W - 446'], ["argv[1]?.endsWith('world-shark-test.mjs')", 'true'],
];
registerHooks({ load(url, ctx, next) { const r = next(url, ctx); if (!/world-shark-test\.mjs$/.test(url)) return r; let s = String(r.source); for (const [a, b] of SWAPS) { if (!s.includes(a)) throw new Error('world-shark-test.mjs has changed: no ' + a); s = s.replaceAll(a, b); } return { ...r, source: s }; } });
await import('./world-shark-test.mjs');
