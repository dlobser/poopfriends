// The clay cast comes in two versions. This is the only file the rest of the game imports the camera from.
//   version 2, the redesign of December 2026 (the same nine designs as poostudio/js/figure, less Kengo): live.js and the files beside it.
//   version 1, the cast as it was: ../clay-v1/, frozen. Put ?cast=1 in the page's address to have it back.
const old = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cast') === '1';
const clay = await (old ? import('../clay-v1/index.js') : import('./live.js'));
export const VERSION = old ? 1 : 2, { createClay } = clay;
