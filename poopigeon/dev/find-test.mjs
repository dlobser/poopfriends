// node dev/find-test.mjs [folder of an older copy of the game]      how long it takes to FIND somebody: a searcher who knows nothing soars to and fro at 700 over the
// ground and is done with a card when its person (or thing) has come into the picture at the normal zoom (880 either side). 60 runs of six cards in every world.
// An older copy (before there were worlds) is searched over the whole park, which is where its targets were.
import { pathToFileURL } from 'node:url';
const old = process.argv[2], root = old ? pathToFileURL(old.replace(/\\/g, '/').replace(/\/?$/, '/')).href : new URL('../', import.meta.url).href, { createRun } = await import(root + 'js/game/index.js'), cat = await import(root + 'js/core/catalog.js');
for (const world of cat.WORLD_IDS || ['']) {
  const W = world ? cat.WORLDS[world] : cat.WORLD, [a, b] = W.zone || [700, W.w - 700], T = []; let near = 0;
  for (let seed = 1; seed <= 60; seed++) { const r = createRun({ world, seed: seed * 7 }); r.stopped = true; let x = r.birds[0].x, d = seed & 1 ? 1 : -1; r.birds[0].y = 9e3; for (let n = 0; n < 6; n++) { let t = 0; for (; t < 90; t += 1 / 20) { const q = r.debug.target(); if (Math.abs(q.x - (x + d * 170)) < 880) break; x += d * 760 / 20; if (x > b - 300) d = -1; else if (x < a + 300) d = 1; r.step(1 / 20); } T.push(t); if (!t) near++; if (n < 5) { r.birds[0].x = x; r.state.n++; r.debug.next(); } } }
  T.sort((p, q) => p - q); console.log(`${(world || 'before').padEnd(9)} ${W.w} x ${W.top}, targets within ${b - a}: found after ${(T.reduce((p, q) => p + q, 0) / T.length).toFixed(1)} s on average (half within ${T[T.length >> 1].toFixed(1)} s, nine in ten within ${T[Math.floor(T.length * 0.9)].toFixed(1)} s; already in the picture ${Math.round(100 * near / T.length)}%)`);
}
