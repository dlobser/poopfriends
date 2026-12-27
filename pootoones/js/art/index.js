// PooToones art module: the "Art" contract of /music (PLAN.md section 7), with the figures in clay (js/band/) instead of SVG stickers.
//   POSE, CHARACTERS, headURL, poseURL, faceOverURL    pictures of the band, as short URLs, there as soon as they are asked for
//   propURL(name, px)                                  clay things for the stage (names: js/band/README.md)
//   band                                               the live figures; see CONTRACT.md, "BAND"
//   ready                                              resolves when the clay can be photographed (or is known not to)
//   ICONS, iconSVG, BACKDROPS                          CHROME's: icons.js, backdrops.js, kit.js
// The ids are /music's internal names (fox, trike, ...); band/look.js says who plays whom.
import { F_WOB, svgDoc, toURL, cached } from './kit.js';
import { SCENES } from './backdrops.js';
import { WHO, LOOK } from '../band/look.js';
import { stills } from '../band/index.js';
import { POSE, layout } from '../band/stills.js';

export { ICONS, iconSVG } from './icons.js';
export { band, ready } from '../band/index.js';
export { POSE };

const who = (id) => WHO[id] ?? 'sponge', POSES = ['idle', 'play1', 'play2'];
const hueOf = (o) => (o && Number.isFinite(o.hue) ? ((Math.round(o.hue) % 360) + 360) % 360 : null);

/** color: his plate on the page. face: where a photograph goes, per picture, in that picture's units: middle, radius, and `o`, half the side of
    the square faceOverURL() covers. Any of them can wear one; the cat (the sponge) always may. */
export const CHARACTERS = Object.fromEntries(Object.keys(WHO).map((id) => {
  const face = {}; for (const w of ['head', ...POSES]) Object.defineProperty(face, w, { enumerable: true, get: () => layout(who(id), w).face });
  return [id, { color: LOOK[WHO[id]].tile, face }];
}));

// `bare` (a photo animal) makes no difference to the picture: nobody holds an instrument, and until there is a photograph he wears his own face,
// which the photograph then covers completely.
/** A head, 100 x 100, transparent. */
export const headURL = (id, opts) => stills.head(who(id), hueOf(opts));
/** A whole figure, POSE.w x POSE.h, feet at y 250. */
export const poseURL = (id, pose = 'idle', opts) => stills.pose(who(id), POSES.includes(pose) ? pose : 'idle', hueOf(opts));
/** What lies over the photograph's edge: the hood's rim, a beak, a trunk. The square of side 2 * o round the face. */
export const faceOverURL = (id, where = 'head', opts) => stills.over(who(id), POSES.includes(where) ? where : 'head', hueOf(opts));
/** A clay thing, px square, standing on the picture's bottom edge. */
export const propURL = (name, px = 128) => stills.prop(name, px);

const round = ' stroke-linecap="round" stroke-linejoin="round"';
/** [{ id, url, night }]  1600×900, stage floor's top edge at y = 640. */
export const BACKDROPS = SCENES.map((sc) => ({
  id: sc.id,
  night: sc.night,
  get url() {
    return sc.photo?.() ?? cached(`b|${sc.id}`, () => toURL(svgDoc('0 0 1600 900',
      `<defs>${F_WOB}</defs><g filter="url(#wob)"${round}>${sc.draw()}</g>`,
      ' width="1600" height="900" preserveAspectRatio="xMidYMid slice"')));
  },
}));
