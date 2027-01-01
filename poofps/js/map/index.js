// The map kernel: the level kit, the questions, and loading a level. See CONTRACT.md section 4.
import { level } from './build.js';
export { level };
export { sectorAt, trace, sight, gap, linesIn, slide, stand } from './query.js';

/** builds js/levels/<id>.js; throws with every mistake in it */
export async function loadLevel(id) {
  if (!/^[a-z0-9_-]+$/i.test(id)) throw new Error(`not a level name: "${id}"`);
  const { default: build } = await import(`../levels/${id}.js`);
  const map = build({ level }); if (!map || !map.sectors) throw new Error(`level ${id}: its build() must return L.done()`);
  return map;
}
