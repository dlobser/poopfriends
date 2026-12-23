// Scraggle Band art module: the PLAN.md §7 "Art" contract.
// Everything is an SVG string built in JS: characters and backdrops come out as memoised
// data: URLs (the browser rasterises them once, the app animates them with CSS transforms),
// icons come out as inline <svg> markup. No DOM use, no imports from the rest of the app.

import { INK, PAPER, PUR, LIL, PINK, YEL, MINT, SKY, TAN, F_INK, F_STK, F_WOB, g, seed, svgDoc, toURL, cached, f1 } from './kit.js';
import { HEAD, CAT_FACE, catFur, catFace, catRing } from './heads.js';
import { BODY } from './bodies.js';
import { SCENES } from './backdrops.js';

export { ICONS, iconSVG } from './icons.js';

export const POSE = { w: 200, h: 260 };   // every pose uses this viewBox, feet on y = 250, centred on x = 100

// signature colours, in cast order
const COLORS = {
  fox: TAN, trike: MINT, raccoon: LIL, hedgehog: YEL, bear: SKY, frog: MINT, owl: YEL,
  trex: PINK, witch: PUR, bat: LIL, snail: TAN, moose: SKY, cat: PAPER,
};
const IDS = Object.keys(COLORS);
const POSES = ['idle', 'play1', 'play2'];

// body space (140 wide, feet at y = 196) -> pose box
const S = 1.15, TX = 19.5, TY = 24.6;
// head space (100×100) -> head sticker (room for the die-cut border and shadow)
const HS = 0.83, HX = 8.5, HY = 7.5;
const NECK = [50, 88];

const catTint = (hue) => (hue == null
  ? { fur: PAPER, belly: PINK }
  : { fur: `hsl(${hue},86%,77%)`, belly: PAPER });

const catPoseFace = (k) => {
  const [dx, dy] = BODY.cat.head(k);   // the cat's head turns about the centre of its face, so the centre only shifts
  return { cx: f1(TX + S * (20 + dx + CAT_FACE.cx)), cy: f1(TY + S * (dy + CAT_FACE.cy)), r: f1(S * CAT_FACE.r) };
};
const CAT_FACES = {
  idle: catPoseFace(0), play1: catPoseFace(1), play2: catPoseFace(2),
  head: { cx: f1(HX + HS * CAT_FACE.cx), cy: f1(HY + HS * CAT_FACE.cy), r: f1(HS * CAT_FACE.r) },
};

export const CHARACTERS = Object.fromEntries(IDS.map((id) => [id, { color: COLORS[id], face: id === 'cat' ? CAT_FACES : null }]));

const known = (id) => (COLORS[id] ? id : 'cat');
const hueOf = (id, o) => (id === 'cat' && o && Number.isFinite(o.hue) ? ((Math.round(o.hue) % 360) + 360) % 360 : null);
const round = ' stroke-linecap="round" stroke-linejoin="round"';

function headInner(id, k, hue, opts) {
  seed(31 + IDS.indexOf(id) * 7);
  return id === 'cat' ? catFur(catTint(hue).fur) + catFace(k) : HEAD[id](k, opts);
}

/** SVG markup of a head sticker (100×100). */
export function headSVG(characterId, { hue } = {}) {
  const id = known(characterId), h = hueOf(id, { hue });
  const ring = id === 'cat' ? catRing(CAT_FACES.head.cx, CAT_FACES.head.cy, CAT_FACES.head.r, HS) : '';
  return svgDoc('0 0 100 100',
    `<defs>${F_STK}</defs><g filter="url(#stk)"${round}>${g(`translate(${HX} ${HY}) scale(${HS})`, headInner(id, 0, h))}</g>${ring}`,
    ' width="100" height="100"');
}

/** SVG markup of a full-body pose (200×260). */
export function poseSVG(characterId, pose = 'idle', { hue } = {}) {
  const id = known(characterId), h = hueOf(id, { hue }), k = Math.max(0, POSES.indexOf(pose));
  const B = BODY[id], [dx, dy, rot] = B.head(k), o = id === 'cat' ? catTint(h) : {};
  const pivot = id === 'cat' ? [CAT_FACE.cx, CAT_FACE.cy] : NECK;
  seed(131 + IDS.indexOf(id) * 7);
  const back = B.b(k, o), front = B.f(k, o);
  const head = g(`translate(${20 + dx} ${dy}) rotate(${rot} ${pivot[0]} ${pivot[1]})`, headInner(id, k, h, B.headOpts));
  const face = id === 'cat' ? CAT_FACES[POSES[k]] : null;
  return svgDoc(`0 0 ${POSE.w} ${POSE.h}`,
    `<defs>${F_INK}</defs><ellipse cx="100" cy="250.5" rx="56" ry="6.5" fill="${INK}" opacity=".22"/>` +
    `<g filter="url(#ink)"${round}>${g(`translate(${TX} ${TY}) scale(${S})`, back + head + front)}</g>` +
    (face ? catRing(face.cx, face.cy, face.r, S) : ''),
    ` width="${POSE.w}" height="${POSE.h}"`);
}

/** data: URL of a square (100×100 viewBox) head sticker, transparent background. */
export function headURL(characterId, opts = {}) {
  const id = known(characterId), h = hueOf(id, opts);
  return cached(`h|${id}|${h}`, () => toURL(headSVG(id, { hue: h })));
}

/** data: URL of a full-body pose. pose: 'idle' | 'play1' | 'play2'. */
export function poseURL(characterId, pose = 'idle', opts = {}) {
  const id = known(characterId), h = hueOf(id, opts), ps = POSES.includes(pose) ? pose : 'idle';
  return cached(`p|${id}|${ps}|${h}`, () => toURL(poseSVG(id, ps, { hue: h })));
}

/** [{ id, url, night }]  1600×900, stage floor's top edge at y = 640. */
export const BACKDROPS = SCENES.map((sc) => ({
  id: sc.id,
  night: sc.night,
  get url() {
    return cached(`b|${sc.id}`, () => toURL(svgDoc('0 0 1600 900',
      `<defs>${F_WOB}</defs><g filter="url(#wob)"${round}>${sc.draw()}</g>`,
      ' width="1600" height="900" preserveAspectRatio="xMidYMid slice"')));
  },
}));
