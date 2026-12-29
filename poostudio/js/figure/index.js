// The cast comes in two versions. This is the only file the rest of the Studio imports.
//   version 2, the redesign of December 2026 (dev/cast-v2/reference.png): live.js and the files beside it. What a studio opened the ordinary way shows.
//   version 1, the cast as it was: ../figure-v1/, frozen. Put ?cast=1 in the page's address to have it back.
// Both take the same entries and answer the same questions: how to use them is at the top of live.js.
const old = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cast') === '1';
const cast = await (old ? import('../figure-v1/index.js') : import('./live.js'));
export const CAST = old ? 1 : 2, { createFigures, STRIDE, MOMENTS, POSES } = cast;
