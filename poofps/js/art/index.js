// The pictures of the game: loads what dev/art-bake.mjs made. No WebGL, no work: four kinds of file and where things are in them.
import { VERSION, TEX_AT, THINGS_AT, WEAPONS_AT, SKY_NAMES } from './data.js';
const here = (f) => new URL('../../assets/' + f + '?v=' + VERSION, import.meta.url).href;
const load = (f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('could not load ' + f)); i.src = here(f); });
/** -> { tex: { name: { img, x, y, w, h, frames, fps, glow, glows, masked } }, atlas, sky: { day, dusk, night }, things, weapons } (CONTRACT.md, section 5) */
export async function loadArt() {
  const [atlas, things, weapons, ...skies] = await Promise.all([load('tex/walls.png'), load('things/things.png'), load('things/weapons.png'), ...SKY_NAMES.map((n) => load(`tex/sky_${n}.png`))]), tex = {};
  for (const n in TEX_AT) tex[n] = { img: atlas, ...TEX_AT[n] };
  return { tex, atlas, sky: Object.fromEntries(SKY_NAMES.map((n, i) => [n, skies[i]])), things: { img: things, frames: THINGS_AT, scale: 1 }, weapons: { img: weapons, frames: WEAPONS_AT, scale: 1 } };
}
export { VERSION };
