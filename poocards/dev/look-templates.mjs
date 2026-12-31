// Pictures of every template at a given size, a few occasions to a sheet: node poocards/dev/look-templates.mjs <sizeId> [w]
// -> dev/shots/look-<sizeId>-<n>.jpg (front and inside right of each). The dev server on 8377 must be running.
import { open } from './browser.mjs';
import { OCCASIONS } from '../js/core/catalog.js';
const size = process.argv[2] || 'square', w = process.argv[3] || '150', ids = OCCASIONS.map((o) => o.id), per = Math.ceil(ids.length / 5);
const b = await open({ tag: 'look' });
try {
  await b.size(1500, 1400);
  for (let n = 0; n * per < ids.length; n++) {
    const group = ids.slice(n * per, n * per + per);
    await b.go(`dev/templates.html?size=${size}&w=${w}&o=${group.join(',')}`, 'window.done');
    await new Promise((r) => setTimeout(r, 2500));      // sets and paint that came late
    const h = await b.run('return document.documentElement.scrollHeight');
    await b.size(1500, Math.min(2600, h)); await new Promise((r) => setTimeout(r, 400));
    await b.shot(new URL(`./shots/look-${size}-${n + 1}.jpg`, import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
    console.log(n + 1, group.join(','), h, b.errors.length ? b.errors.slice(0, 2) : '');
    await b.size(1500, 1400);
  }
} finally { await b.close(); }
