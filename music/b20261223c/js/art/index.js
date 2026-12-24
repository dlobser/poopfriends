// Scraggle Band art module: the PLAN.md §7 "Art" contract.
// Everything is an SVG string built in JS: characters and backdrops come out as memoised
// data: URLs (the browser rasterises them once, the app animates them with CSS transforms),
// icons come out as inline <svg> markup. No DOM use, no imports from the rest of the app.

import { INK, PAPER, PUR, LIL, PINK, YEL, MINT, SKY, TAN, F_INK, F_STK, F_WOB, g, seed, svgDoc, toURL, cached, f1 } from './kit.js';
import { HEAD, CAT_FACE, PHOTO_HEAD, catFur, catFace, catRing, faceDisc } from './heads.js';
import { BODY, PHOTO_BODY } from './bodies.js';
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

// Photo animals (a recorded voice wearing any cast member): the head turns about the centre of its
// face hole too, so the hole only shifts. `o` is half the side of the square that faceOverURL()
// covers: the hole, its ring, and the bits of the head drawn over the photo's edge.
const over = (r, s) => f1(Math.ceil((r + 4 * s) * 10) / 10);
const photoPoseFace = (id, k) => {
  const f = PHOTO_HEAD[id].face, [dx, dy] = PHOTO_BODY[id].head(k), r = S * f.r;
  return { cx: f1(TX + S * (20 + dx + f.cx)), cy: f1(TY + S * (dy + f.cy)), r: f1(r), o: over(r, S) };
};
const photoFaces = (id) => {
  const f = PHOTO_HEAD[id].face, r = HS * f.r;
  return {
    idle: photoPoseFace(id, 0), play1: photoPoseFace(id, 1), play2: photoPoseFace(id, 2),
    head: { cx: f1(HX + HS * f.cx), cy: f1(HY + HS * f.cy), r: f1(r), o: over(r, HS) },
  };
};

// face: where the photo goes, for every character, in its photo-animal drawings (opts.bare). The cat
// is always a photo animal. Built-in instruments (not bare) have no photo hole.
export const CHARACTERS = Object.fromEntries(IDS.map((id) => [id, { color: COLORS[id], face: id === 'cat' ? CAT_FACES : photoFaces(id) }]));

const known = (id) => (COLORS[id] ? id : 'cat');
const isBare = (id, o) => id === 'cat' || !!o?.bare;
const hueOf = (id, o) => (isBare(id, o) && o && Number.isFinite(o.hue) ? ((Math.round(o.hue) % 360) + 360) % 360 : null);
const round = ' stroke-linecap="round" stroke-linejoin="round"';

// A recorded voice's hue replaces the animal's own colour (the cat's fur is tinted the same way).
const tintOf = (hue) => `hsl(${hue},84%,72%)`;
const tinter = (id, hue) => (hue == null ? (s) => s : (s) => s.split(PHOTO_HEAD[id].main).join(tintOf(hue)));

function headInner(id, k, hue, opts) {
  seed(31 + IDS.indexOf(id) * 7);
  return id === 'cat' ? catFur(catTint(hue).fur) + catFace(k) : HEAD[id](k, opts);
}

// The pieces of a photo animal's head: { under, disc, over } in head units. Made once per look, so the
// over-the-photo bits come out identical in the drawing and in its overlay.
function photoHead(id, k, hue, opts) {
  return cached(`ph|${id}|${k}|${hue}|${opts?.shell === false ? 0 : 1}`, () => {
    const H = PHOTO_HEAD[id], t = tinter(id, hue);
    seed(37 + IDS.indexOf(id) * 7 + k);
    const under = t(H.under(k, opts));
    const ov = t(H.over(k, opts));
    return { under, disc: faceDisc(k, H.face), over: ov };
  });
}

/** SVG markup of a head sticker (100×100). opts.bare: the photo-animal head, with its face hole. */
export function headSVG(characterId, opts = {}) {
  const id = known(characterId), h = hueOf(id, opts);
  if (id !== 'cat' && opts.bare) {
    const ph = photoHead(id, 0, h), f = CHARACTERS[id].face.head, T = `translate(${HX} ${HY}) scale(${HS})`;
    return svgDoc('0 0 100 100',
      `<defs>${F_STK}</defs><g filter="url(#stk)"${round}>${g(T, ph.under + ph.disc + ph.over)}</g>${catRing(f.cx, f.cy, f.r, HS)}` +
      `<g${round}>${g(T, ph.over)}</g>`,
      ' width="100" height="100"');
  }
  const ring = id === 'cat' ? catRing(CAT_FACES.head.cx, CAT_FACES.head.cy, CAT_FACES.head.r, HS) : '';
  return svgDoc('0 0 100 100',
    `<defs>${F_STK}</defs><g filter="url(#stk)"${round}>${g(`translate(${HX} ${HY}) scale(${HS})`, headInner(id, 0, h))}</g>${ring}`,
    ' width="100" height="100"');
}

// A photo animal's pose, in pieces: the drawing behind and in front of the head, the head's transform
// and its pieces (body units).
function photoPose(id, k, hue) {
  return cached(`pp|${id}|${k}|${hue}`, () => {
    const B = PHOTO_BODY[id], [dx, dy, rot] = B.head(k), f = PHOTO_HEAD[id].face, t = tinter(id, hue);
    seed(137 + IDS.indexOf(id) * 7 + k);
    const back = t(B.b(k)), front = t(B.f(k));
    return { back, front, head: photoHead(id, k, hue, B.headOpts), at: `translate(${20 + dx} ${dy}) rotate(${rot} ${f.cx} ${f.cy})` };
  });
}

/** SVG markup of a full-body pose (200×260). opts.bare: the photo animal (no instrument, arms up when playing). */
export function poseSVG(characterId, pose = 'idle', opts = {}) {
  const id = known(characterId), h = hueOf(id, opts), k = Math.max(0, POSES.indexOf(pose));
  const shadow = `<defs>${F_INK}</defs><ellipse cx="100" cy="250.5" rx="56" ry="6.5" fill="${INK}" opacity=".22"/>`;
  if (id !== 'cat' && opts.bare) {
    const pp = photoPose(id, k, h), f = CHARACTERS[id].face[POSES[k]], T = `translate(${TX} ${TY}) scale(${S})`;
    return svgDoc(`0 0 ${POSE.w} ${POSE.h}`,
      shadow + `<g filter="url(#ink)"${round}>${g(T, pp.back + g(pp.at, pp.head.under + pp.head.disc + pp.head.over) + pp.front)}</g>` +
      catRing(f.cx, f.cy, f.r, S) + `<g${round}>${g(T, g(pp.at, pp.head.over))}</g>`,
      ` width="${POSE.w}" height="${POSE.h}"`);
  }
  const B = BODY[id], [dx, dy, rot] = B.head(k), o = id === 'cat' ? catTint(h) : {};
  const pivot = id === 'cat' ? [CAT_FACE.cx, CAT_FACE.cy] : NECK;
  seed(131 + IDS.indexOf(id) * 7);
  const back = B.b(k, o), front = B.f(k, o);
  const head = g(`translate(${20 + dx} ${dy}) rotate(${rot} ${pivot[0]} ${pivot[1]})`, headInner(id, k, h, B.headOpts));
  const face = id === 'cat' ? CAT_FACES[POSES[k]] : null;
  return svgDoc(`0 0 ${POSE.w} ${POSE.h}`,
    shadow + `<g filter="url(#ink)"${round}>${g(`translate(${TX} ${TY}) scale(${S})`, back + head + front)}</g>` +
    (face ? catRing(face.cx, face.cy, face.r, S) : ''),
    ` width="${POSE.w}" height="${POSE.h}"`);
}

/** SVG markup of what a photo animal draws over its photo's edge (ears, horns, a fringe, a hat brim),
 * cut to the square of side 2 * face[where].o round the face hole. null for the cat (nothing goes over). */
export function faceOverSVG(characterId, where = 'head', opts = {}) {
  const id = known(characterId);
  if (id === 'cat') return null;
  const h = hueOf(id, { ...opts, bare: true }), f = CHARACTERS[id].face[where] ?? CHARACTERS[id].face.head;
  const vb = `${f1(f.cx - f.o)} ${f1(f.cy - f.o)} ${f1(2 * f.o)} ${f1(2 * f.o)}`;
  let inner;
  if (where === 'head' || !POSES.includes(where)) inner = g(`translate(${HX} ${HY}) scale(${HS})`, photoHead(id, 0, h).over);
  else { const pp = photoPose(id, POSES.indexOf(where), h); inner = g(`translate(${TX} ${TY}) scale(${S})`, g(pp.at, pp.head.over)); }
  return svgDoc(vb, `<g${round}>${inner}</g>`, ' width="100" height="100"');
}

/** data: URL of faceOverSVG (memoised), or null. */
export function faceOverURL(characterId, where = 'head', opts = {}) {
  const id = known(characterId);
  if (id === 'cat') return null;
  const h = hueOf(id, { ...opts, bare: true }), w = where === 'head' || POSES.includes(where) ? where : 'head';
  return cached(`o|${id}|${w}|${h}`, () => toURL(faceOverSVG(id, w, { hue: h })));
}

/** data: URL of a square (100×100 viewBox) head sticker, transparent background. opts: { hue, bare } */
export function headURL(characterId, opts = {}) {
  const id = known(characterId), h = hueOf(id, opts), bare = id !== 'cat' && !!opts.bare;
  return cached(`h|${id}|${h}|${bare ? 1 : 0}`, () => toURL(headSVG(id, { hue: h, bare })));
}

/** data: URL of a full-body pose. pose: 'idle' | 'play1' | 'play2'. opts: { hue, bare } */
export function poseURL(characterId, pose = 'idle', opts = {}) {
  const id = known(characterId), h = hueOf(id, opts), ps = POSES.includes(pose) ? pose : 'idle', bare = id !== 'cat' && !!opts.bare;
  return cached(`p|${id}|${ps}|${h}|${bare ? 1 : 0}`, () => toURL(poseSVG(id, ps, { hue: h, bare })));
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
