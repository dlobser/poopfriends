// STUB art: placeholder drawings that implement the PLAN.md §7 art contract exactly.
// The real drawings live in js/art/index.js; js/deps.js decides which one the app uses.
// No imports from the rest of the app.

const INK = '#1A1023', PAPER = '#FFF8E7', VIO = '#2B1055', PUR = '#7C3AED', MID = '#5B2A9D', LIL = '#C4B5FD',
  PINK = '#FF4FA3', YEL = '#FFD23F', MINT = '#3DDC97', SKY = '#38BDF8', TAN = '#FF8A3D', W = '#fff';

// ---------- tiny drawing kit ----------
const p = (d, f, w = 3.2) => `<path d="${d}" fill="${f || 'none'}" stroke="${INK}" stroke-width="${w}"/>`;
const ln = (d, w = 2, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const el = (cx, cy, rx, ry, f, w = 2.6) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${INK}" stroke-width="${w}"/>`;
const dot = (cx, cy, r, f = INK) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}"/>`;
const limb = (d, c, w = 8) => ln(d, w + 5.4) + ln(d, w, c);
const wrap = (vb, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><g stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
const toURL = (svg) => 'data:image/svg+xml,' + encodeURIComponent(svg);
const tint = (hue) => `hsl(${hue} 88% 78%)`;

// ---------- characters ----------
// The head drawings are made on a rough 100x100 sheet whose ears poke out a little, so a head sticker
// shrinks the sheet to sit inside the contract's exact 0 0 100 100 viewBox.
const CAT_HEAD = { cx: 50, cy: 57, r: 26 };               // photo hole on the raw sheet
const STICKER = { x: 6, y: 8, k: 0.88 };
const HEAD_AT = { idle: [55, 38], play1: [51, 33], play2: [59, 33] };   // where the head sticker sits in a pose
const HEAD_SCALE = 0.9;
const poseFace = (pose) => ({
  cx: HEAD_AT[pose][0] + CAT_HEAD.cx * HEAD_SCALE,
  cy: HEAD_AT[pose][1] + CAT_HEAD.cy * HEAD_SCALE,
  r: CAT_HEAD.r * HEAD_SCALE,
});

// back(fill) is drawn behind the head blob, front(fill) on top of it. prop is the instrument colour.
const DRAW = {
  fox: { color: TAN, prop: PINK,
    back: (f) => p('M18 38 L11 7 L40 24Z', f) + p('M60 24 L90 5 L84 38Z', f),
    front: () => p('M30 66 Q50 58 70 65 Q62 90 50 91 Q38 90 30 66Z', PAPER, 2) },
  trike: { color: MINT, prop: TAN,
    back: () => p('M5 52 Q2 8 50 5 Q98 8 95 52Z', YEL),
    front: () => p('M28 32 L24 8 L40 27Z', PAPER, 2.4) + p('M62 27 L76 6 L73 32Z', PAPER, 2.4) },
  raccoon: { color: LIL, prop: YEL,
    back: (f) => p('M17 38 L12 9 L38 23Z', f) + p('M62 23 L89 7 L85 38Z', f),
    mask: true },
  hedgehog: { color: YEL, prop: PINK,
    back: () => p('M8 62 L2 46 L13 47 L8 29 L21 34 L21 15 L33 25 L40 7 L50 21 L60 5 L66 23 L79 13 L78 32 L91 26 L87 45 L98 43 L92 62Z', MID) },
  bear: { color: SKY, prop: YEL,
    back: (f) => el(21, 24, 13, 12, f, 3.2) + el(80, 22, 14, 13, f, 3.2) + el(21, 25, 6, 5, PINK, 1.6) + el(80, 23, 7, 6, PINK, 1.6) },
  frog: { color: MINT, prop: TAN,
    back: (f) => el(27, 25, 16, 15, f, 3.2) + el(73, 23, 15, 14, f, 3.2) + dot(27, 22, 4) + dot(73, 20, 4) },
  owl: { color: YEL, prop: SKY,
    back: (f) => p('M14 40 L8 6 L38 22Z', f) + p('M62 22 L93 5 L88 40Z', f),
    front: () => p('M44 58 Q50 54 57 58 L50 70Z', TAN, 2.2) },
  trex: { color: PINK, prop: SKY,
    back: () => p('M26 28 L30 8 L40 20 L50 5 L57 20 L68 9 L72 28Z', YEL, 2.6) },
  witch: { color: MINT, prop: PUR,
    back: () => p('M20 46 Q8 62 11 88 L19 72 L24 90 L30 56Z', TAN, 2.4) + p('M76 46 Q92 60 90 86 L83 72 L78 90 L70 56Z', TAN, 2.4),
    front: () => p('M3 38 Q50 22 97 36 Q98 44 50 42 Q3 46 3 38Z', PUR) + p('M26 33 Q36 8 62 1 Q60 14 74 32 Q50 26 26 33Z', PUR) },
  bat: { color: LIL, prop: MINT,
    back: (f) => p('M22 40 L14 2 L42 24Z', f) + p('M58 24 L88 0 L80 40Z', f) +
      p('M13 52 L-3 40 L1 54 L-4 66 L13 68Z', MID, 2.4) + p('M88 52 L103 40 L99 54 L104 66 L88 68Z', MID, 2.4) },
  snail: { color: TAN, prop: YEL,
    back: (f) => limb('M38 28 L29 9', f, 4) + limb('M62 28 L72 7', f, 4) + el(28, 8, 6.5, 6.5, W) + el(73, 6, 7.5, 7.5, W) + dot(29, 9, 2.6) + dot(72, 7, 3) },
  moose: { color: SKY, prop: PINK,
    back: () => limb('M26 30 L12 12 M19 21 L4 22 M15 15 L9 3', PAPER, 4) + limb('M74 30 L88 10 M82 19 L97 19 M86 13 L92 1', PAPER, 4) },
  cat: { color: PAPER, prop: null,
    back: (f) => p('M17 37 L12 7 L40 22Z', f) + p('M61 22 L89 5 L85 38Z', f) + p('M20 29 L18 15 L31 23Z', PINK, 1.4) + p('M70 22 L83 13 L81 29Z', PINK, 1.4),
    front: () => ln('M12 55 l-12 -3 M12 60 l-13 2 M88 55 l12 -4 M88 60 l13 1', 1.4) },
};

function headInner(id, hue) {
  const d = DRAW[id];
  const fill = hue == null ? d.color : tint(hue);
  let s = d.back ? d.back(fill) : '';
  s += p('M12 57 Q10 24 50 22 Q90 22 89 57 Q90 92 50 93 Q11 93 12 57Z', fill);
  if (d.mask) s += p('M15 48 Q50 36 86 47 Q84 62 50 59 Q17 62 15 48Z', MID, 1.6);
  if (d.front) s += d.front(fill);
  // every face is happy and a bit wonky: one big eye, one small, a wide open smile, pink cheeks
  s += el(38, 50, 9, 10, W) + dot(40, 52, 3.8) + dot(38.8, 50.6, 1.2, W);
  s += el(62, 48, 6.5, 7, W) + dot(61, 49.5, 3) + dot(60, 48.4, 1, W);
  s += p('M35 66 Q50 82 67 64 Q50 70 35 66Z', W, 2.2);
  s += `<circle cx="27" cy="64" r="4" fill="${PINK}" opacity=".55"/><circle cx="74" cy="62" r="4" fill="${PINK}" opacity=".55"/>`;
  return s;
}

function poseInner(id, pose, hue) {
  const d = DRAW[id];
  const fill = hue == null ? d.color : tint(hue);
  const [hx, hy] = HEAD_AT[pose];
  let s = `<ellipse cx="100" cy="250" rx="54" ry="7" fill="${INK}" opacity=".25"/>`;
  s += limb('M82 214 L80 244', fill, 12) + limb('M118 214 L120 244', fill, 12);
  s += el(75, 247, 15, 6, fill) + el(125, 247, 15, 6, fill);
  s += p('M62 140 Q44 190 62 228 Q100 240 138 228 Q156 190 138 140 Q100 126 62 140Z', fill);
  s += el(100, 192, 24, 27, PAPER, 2);
  if (id === 'cat') {
    // no instrument: both arms straight up, waving a little between frames
    const l = pose === 'play1' ? 22 : 28, r = pose === 'play2' ? 178 : 172;
    s += limb(`M66 152 Q36 142 31 102 L${l} 52`, fill, 10) + limb(`M134 152 Q164 142 169 102 L${r} 50`, fill, 10);
    s += el(l, 46, 10, 9, fill, 2.8) + el(r, 44, 10, 9, fill, 2.8) + dot(l, 47, 3, PINK) + dot(r, 45, 3, PINK);
  } else {
    const tilt = pose === 'play1' ? -9 : pose === 'play2' ? 9 : 0;
    s += `<g transform="rotate(${tilt} 100 186)">` + p('M66 172 Q100 158 134 172 Q138 200 100 208 Q62 200 66 172Z', d.prop) +
      ln('M80 180 h40 M78 190 h44', 1.6) + '</g>';
    s += pose === 'play1' ? limb('M66 152 Q30 142 38 108', fill, 10) + el(38, 104, 9, 8, fill, 2.6)
      : limb('M66 152 Q42 176 66 194', fill, 10) + el(69, 195, 9, 8, fill, 2.6);
    s += pose === 'play2' ? limb('M134 152 Q170 142 162 108', fill, 10) + el(162, 104, 9, 8, fill, 2.6)
      : limb('M134 152 Q158 176 134 194', fill, 10) + el(131, 195, 9, 8, fill, 2.6);
  }
  s += `<g transform="translate(${hx} ${hy}) scale(${HEAD_SCALE})">${headInner(id, hue)}</g>`;
  return s;
}

export const CHARACTERS = Object.fromEntries(Object.keys(DRAW).map((id) => [id, {
  color: DRAW[id].color,
  face: id === 'cat'
    ? { idle: poseFace('idle'), play1: poseFace('play1'), play2: poseFace('play2'),
        head: { cx: STICKER.x + CAT_HEAD.cx * STICKER.k, cy: STICKER.y + CAT_HEAD.cy * STICKER.k, r: CAT_HEAD.r * STICKER.k } }
    : null,
}]));

export const POSE = { w: 200, h: 260 };

const memo = new Map();
function cached(key, make) {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key);
}
const known = (id) => (DRAW[id] ? id : 'cat');
const hueOf = (opts) => (opts && Number.isFinite(opts.hue) ? Math.round(opts.hue) : null);

export function headURL(characterId, opts = {}) {
  const id = known(characterId), hue = hueOf(opts);
  return cached(`h|${id}|${hue}`, () => toURL(wrap('0 0 100 100',
    `<g transform="translate(${STICKER.x} ${STICKER.y}) scale(${STICKER.k})">${headInner(id, hue)}</g>`)));
}

export function poseURL(characterId, pose = 'idle', opts = {}) {
  const id = known(characterId), hue = hueOf(opts), ps = HEAD_AT[pose] ? pose : 'idle';
  return cached(`p|${id}|${ps}|${hue}`, () => toURL(wrap(`0 0 ${POSE.w} ${POSE.h}`, poseInner(id, ps, hue))));
}

// ---------- backdrops (1600x900, stage floor's top edge at y = 640) ----------
function lcg(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
function floor() {
  let planks = '';
  for (let i = 1; i < 16; i++) {
    const x = i * 100, xb = 800 + (x - 800) * 1.7;
    planks += `M${x} 640L${xb} 900`;
  }
  return `<rect x="-20" y="640" width="1640" height="280" fill="${TAN}" stroke="${INK}" stroke-width="9"/>` + ln(planks, 5);
}
function sunFace(cx, cy, r, f) {
  return el(cx, cy, r, r * 0.96, f, 9) + el(cx - r * 0.32, cy - r * 0.12, r * 0.2, r * 0.22, W, 5) + dot(cx - r * 0.28, cy - r * 0.08, r * 0.08) +
    el(cx + r * 0.3, cy - r * 0.16, r * 0.14, r * 0.16, W, 5) + dot(cx + r * 0.28, cy - r * 0.13, r * 0.07) +
    p(`M${cx - r * 0.4} ${cy + r * 0.28} Q${cx} ${cy + r * 0.72} ${cx + r * 0.45} ${cy + r * 0.24} Q${cx} ${cy + r * 0.44} ${cx - r * 0.4} ${cy + r * 0.28}Z`, W, 5);
}
const SCENES = {
  forest: { night: false, draw() {
    const r = lcg(11);
    let s = `<rect x="-20" y="-20" width="1640" height="700" fill="${LIL}"/>` + sunFace(1180, 170, 90, YEL);
    s += p('M-20 470 Q200 360 420 440 Q640 340 860 430 Q1100 340 1320 440 Q1480 380 1620 430 V660 H-20Z', PUR, 9);
    [150, 420, 690, 960, 1230, 1480].forEach((x, i) => {
      const h = 210 + r() * 90, c = [PINK, SKY, YEL, MINT][i % 4];
      s += p(`M${x - 22} 600 L${x - 14} ${600 - h} L${x + 14} ${600 - h} L${x + 24} 600Z`, MID, 8) + el(x + 4, 600 - h - 50, 105 + r() * 20, 82 + r() * 14, c, 9);
    });
    s += p('M-20 590 Q400 550 800 580 Q1200 550 1620 590 V660 H-20Z', MINT, 9);
    return s;
  } },
  swamp: { night: true, draw() {
    const r = lcg(23);
    let s = `<rect x="-20" y="-20" width="1640" height="700" fill="${VIO}"/>`, st = '';
    for (let i = 0; i < 60; i++) { const x = r() * 1600, y = 30 + r() * 380; st += `M${x - 6} ${y}h12M${x} ${y - 6}v12`; }
    s += ln(st, 4, PAPER) + sunFace(420, 190, 84, YEL);
    s += p('M-20 500 Q260 400 520 470 Q800 390 1080 470 Q1340 400 1620 480 V660 H-20Z', MID, 9);
    s += `<rect x="-20" y="540" width="1640" height="120" fill="${SKY}" stroke="${INK}" stroke-width="9"/>`;
    [200, 520, 900, 1180, 1440].forEach((x, i) => { s += el(x, 590 + (i % 2) * 22, 60, 17, MINT, 7); });
    return s;
  } },
  volcano: { night: false, draw() {
    let s = `<rect x="-20" y="-20" width="1640" height="700" fill="${TAN}"/>` + sunFace(1320, 200, 80, YEL);
    s += p('M420 640 Q620 420 720 180 L800 150 L880 180 Q980 420 1180 640Z', PINK, 10);
    s += p('M720 180 Q740 300 730 380 Q760 400 770 300 Q800 240 830 320 Q850 400 880 360 Q870 260 880 180 L800 150Z', YEL, 7);
    s += el(760, 90, 60, 30, LIL, 7) + el(850, 50, 44, 24, LIL, 7);
    s += p('M-20 590 Q400 550 800 580 Q1200 550 1620 590 V660 H-20Z', PUR, 9);
    return s;
  } },
};

export const BACKDROPS = Object.keys(SCENES).map((id) => ({
  id,
  night: SCENES[id].night,
  get url() {
    return cached(`b|${id}`, () => toURL(wrap('0 0 1600 900', SCENES[id].draw() + floor())));
  },
}));

// ---------- icons (48x48) ----------
const padlock = (body, open) =>
  ln(open ? 'M15 23 L15 13 Q15 4 24 4 Q32 4 33 11' : 'M15 23 L15 15 Q15 6 24 6 Q33 6 33 15 L33 23', 4.6) +
  p('M9 22 Q24 19 39 22 Q41 32 39 42 Q24 45 9 42 Q7 32 9 22Z', body, 3.5);
const keyhole = dot(24, 30, 3.6) + ln('M24 31 L24 37', 3.6);
const clapper = p('M7 20 L41 20 L40 41 L8 41Z', PAPER, 3.5) + p('M5 12 L40 5 L41.5 12.5 L6.5 19.5Z', PAPER, 3.2) +
  p('M11 11 L17.5 9.7 L15 17.6 L8.5 19Z', INK, 1) + p('M23 8.6 L29.5 7.2 L27 15.2 L20.5 16.6Z', INK, 1) + p('M35 6.2 L40 5 L41.5 12.5 L32.5 14.2Z', INK, 1);
const arrow = (d) => p(d, YEL, 3.4);
const tile = (x, y, c, n = 14) => p(`M${x} ${y} h${n} v${n} h${-n}Z`, c, 2.6);
const star = 'M24 5 L29 18 L43 19 L32 28 L36 42 L24 34 L12 42 L16 28 L5 19 L19 18Z';

const IC = {
  play: p('M15 8 Q13 24 15 40 Q31 33 41 24 Q30 14 15 8Z', PINK, 4),
  stop: p('M11 12 Q24 9 37 12 Q39 24 37 37 Q24 39 11 36 Q9 24 11 12Z', PINK, 4),
  mic: p('M17 9 Q24 2 31 9 L31 23 Q24 31 17 23Z', PAPER, 3.5) + ln('M20 12 h8 M20 17 h8 M20 22 h8', 1.6) + ln('M10 21 Q11 36 24 36 Q37 36 38 21', 3.5) + ln('M24 36 L24 44 M15 44 L33 44', 3.5),
  camera: p('M5 16 L15 16 L18 9 L30 9 L33 16 L43 16 Q44 28 43 39 L5 39 Q4 27 5 16Z', PAPER, 3.5) + el(24, 27, 8, 8, SKY, 3.5) + dot(21.5, 24.5, 2, W) + el(38, 21, 1.8, 1.8, PINK, 1.4),
  movie: clapper + p('M20 25 L20 36 L31 30.5Z', PINK, 2.6),
  movieExit: clapper + tile(13, 24, PINK, 8) + tile(26, 24, YEL, 8) + ln('M13 37 h22', 3),
  lock: padlock(PAPER, false) + keyhole,
  unlock: padlock(PAPER, true) + keyhole + ln('M37 4 l3 -3 M40 9 l4 -1 M38 14 l4 2', 1.8),
  lockSong: padlock(PINK, false) + dot(20, 36, 3.6) + ln('M23 36 L23 26 L31 28', 3),
  lockSound: padlock(YEL, false) + ln('M13 32 q3 -8 6 0 t6 0 t6 0 t6 0', 3),
  lockGrid: padlock(MINT, false) + dot(19, 28, 3) + dot(29, 28, 3) + dot(19, 37, 3) + dot(29, 37, 3),
  lockSlicer: padlock(SKY, false) + ln('M16 27 L32 38 M32 27 L16 38', 3) + dot(16, 38, 2.6, PAPER) + dot(32, 38, 2.6, PAPER),
  plus: ln('M24 10 L24 38 M10 24 L38 24', 6),
  minus: ln('M10 24 L38 24', 6),
  trash: p('M12 15 L36 15 L33 43 L15 43Z', LIL, 3.2) + ln('M8 15 H40 M19 15 V9 H29 V15 M20 22 L21 37 M28 22 L27 37', 3),
  undo: ln('M14 20 Q30 10 38 24 Q42 36 26 40', 5) + p('M18 9 L8 22 L23 25Z', YEL, 3),
  check: ln('M9 25 L20 37 L40 11', 6.5),
  cross: ln('M11 11 L37 37 M37 11 L11 37', 6),
  ear: p('M16 30 Q8 10 24 6 Q40 6 38 22 Q37 30 30 34 Q28 44 20 42 Q16 38 16 30Z', PINK, 3.2) + ln('M22 26 Q18 14 27 13 Q33 15 30 23', 2.4),
  turtle: ln('M15 31 l-2 8 M33 31 l2 8', 4.2) + ln('M9 30 l-5 2', 3) + p('M38 27 Q46 20 47 27 Q46 32 39 32Z', MINT, 2.6) + dot(44, 25.5, 1.1) + p('M9 31 Q11 14 25 14 Q38 15 40 31Z', MINT, 3) + ln('M17 30 L21 18 M26 30 L26 15 M34 30 L31 18', 1.6),
  rabbit: ln('M2 20 h8 M0 27 h6 M3 39 h7', 2.2) + ln('M16 40 l-5 4 M30 40 l6 3', 3.6) + el(22, 32, 13, 9, PAPER, 3) + el(9, 29, 4, 4, PINK, 2.4) + p('M33 19 Q28 4 34 4 Q38 8 37 18Z', PAPER, 2.6) + p('M38 18 Q40 5 45 7 Q46 12 41 20Z', PAPER, 2.6) + el(37, 24, 7.5, 6.5, PAPER, 3) + dot(39, 23, 1.5) + dot(44, 25, 1.2, PINK),
  echo: p('M3 41 L15 15 L22 27 L30 10 L45 41Z', PAPER, 3) + ln('M37 9 q5 4 2 10 M42 5 q8 8 3 17', 2.4),
  reverb: p('M4 42 Q3 8 24 8 Q45 8 44 42Z', PAPER, 3) + p('M14 42 Q14 21 24 21 Q34 21 34 42Z', INK, 1) + dot(21, 32, 2, W) + dot(28, 31, 1.5, W),
  crunch: p('M27 3 L9 27 L21 27 L17 45 L39 19 L26 19Z', YEL, 3) + ln('M38 6 l4 -3 M41 12 l5 0', 1.8),
  underwater: p('M6 26 Q24 14 42 26 Q24 40 6 26Z', SKY, 3) + p('M40 26 L47 19 L47 33Z', SKY, 3) + dot(15, 25, 2) + el(30, 9, 3, 3, W, 2) + el(37, 14, 2, 2, W, 1.6),
  wobble: ln('M4 18 q5 -10 10 0 t10 0 t10 0 t10 0', 3.8) + ln('M4 32 q5 -10 10 0 t10 0 t10 0 t10 0', 3.8),
  pitchUp: arrow('M24 5 L41 24 L31 24 L31 42 L17 42 L17 24 L7 24Z'),
  pitchDown: arrow('M24 43 L41 24 L31 24 L31 6 L17 6 L17 24 L7 24Z'),
  volume: p('M6 18 L15 18 L26 8 L26 40 L15 30 L6 30Z', PAPER, 3.2) + ln('M32 17 q5 7 0 14 M37 11 q10 13 0 26', 3),
  split: p('M20 9 Q5 12 5 25 Q5 38 20 41Z', PAPER, 3) + p('M28 9 Q43 12 43 25 Q43 38 28 41Z', PAPER, 3) + ln('M24 3 l-2 6 l4 5 l-4 6 l4 6 l-4 6 l4 6 l-2 6', 2) + dot(13, 25, 3, PINK) + dot(35, 25, 3, SKY),
  addBar: p('M4 12 Q16 9 27 11 L28 39 Q15 41 5 39Z', PINK, 3) + dot(11, 19, 3, PAPER) + dot(21, 19, 3, PAPER) + dot(11, 31, 3, PAPER) + dot(21, 31, 3, PAPER) + ln('M39 17 L39 33 M31 25 L47 25', 4.6),
  zoom: el(20, 20, 13, 13, PAPER, 3.6) + ln('M30 30 L43 43', 6) + ln('M14 20 h12 M20 14 v12', 3),
  save: p('M12 14 Q5 19 6 29 Q6 43 14 45 L34 45 Q42 43 42 29 Q43 19 36 14Z', PAPER, 3) + p('M12 5 L36 5 L36 14 L12 14Z', PINK, 3) + dot(20, 37, 4) + ln('M23.5 37 L23.5 22 L32 25', 3),
  newSong: p('M10 5 L29 5 L39 15 L38 43 L10 43Z', PAPER, 3) + ln('M29 5 L29 15 L39 15', 2.4) + p('M23 18 L25.6 25 L33 27 L25.6 29.4 L23 37 L20.4 29.4 L13 27 L20.4 25Z', YEL, 2),
  chain: `<ellipse cx="16" cy="24" rx="11" ry="8" fill="none" stroke="${INK}" stroke-width="8"/><ellipse cx="16" cy="24" rx="11" ry="8" fill="none" stroke="${YEL}" stroke-width="3.4"/><ellipse cx="32" cy="24" rx="11" ry="8" fill="none" stroke="${INK}" stroke-width="8"/><ellipse cx="32" cy="24" rx="11" ry="8" fill="none" stroke="${PINK}" stroke-width="3.4"/>`,
  chainStart: ln('M10 6 V44', 4.6) + p('M12 7 L40 13 L12 24Z', MINT, 3.2),
  chainEnd: ln('M10 6 V44', 4.6) + p('M12 7 H40 V25 H12Z', PAPER, 3.2) + p('M12 7 h9 v6 h-9Z M21 13 h9 v6 h-9Z M30 7 h10 v6 h-10Z M12 19 h9 v6 h-9Z M30 19 h10 v6 h-10Z', INK, 1),
  bug: p('M22 22 C8 6 2 16 6 24 C10 30 18 28 24 26Z', SKY, 2.5) + p('M26 22 C40 4 48 16 43 24 C38 30 30 28 24 26Z', SKY, 2.5) +
    el(24, 30, 10, 12, PINK, 3) + dot(20, 32, 2) + dot(28, 34, 2) + dot(25, 27, 1.6) + el(24, 17, 7, 6, YEL, 2.6) + dot(21.5, 16, 1.4) + dot(26.5, 16, 1.4) +
    ln('M21 19.5 q3 2.4 6 0', 1.4) + ln('M20 12 q-3 -6 -7 -6 M28 12 q3 -6 7 -6', 1.8),
  sack: p('M14 16 Q4 28 8 40 Q24 47 40 40 Q44 28 34 16Z', TAN, 3.2) + p('M15 16 Q24 20 33 16 L36 6 Q24 11 12 6Z', TAN, 3) + ln('M14 16 Q24 20 34 16', 3.4),
  recordDot: el(24, 24, 15, 15, PINK, 4) + dot(19, 19, 3.4, W),
  faceGuide: `<ellipse cx="24" cy="24" rx="16" ry="19" fill="none" stroke="${INK}" stroke-width="3.4" stroke-dasharray="6 5"/>` + dot(18, 21, 2.4) + dot(30, 21, 2.4) + ln('M17 30 q7 6 14 0', 2.6),
  arrowLeft: arrow('M5 24 L24 7 L24 17 L42 17 L42 31 L24 31 L24 41Z'),
  arrowRight: arrow('M43 24 L24 7 L24 17 L6 17 L6 31 L24 31 L24 41Z'),
  emblem0: p('M19 26 L18 42 Q24 45 30 42 L29 26Z', PAPER, 3) + p('M5 27 Q7 6 24 6 Q41 6 43 27 Q24 31 5 27Z', PINK, 3.2) + dot(16, 17, 3, PAPER) + dot(30, 14, 3.6, PAPER),
  emblem1: p('M8 12 Q3 6 9 5 Q15 4 15 10 L36 30 Q43 29 43 36 Q43 42 37 41 Q36 46 31 43 Q28 40 31 36 L11 17 Q5 18 8 12Z', PAPER, 3.2),
  emblem2: p('M30 5 Q12 8 12 25 Q12 42 32 43 Q20 36 20 24 Q20 12 30 5Z', YEL, 3.2) + dot(35, 14, 2, PAPER) + dot(40, 26, 1.6, PAPER),
  emblem3: p('M8 40 Q6 12 40 8 Q42 38 8 40Z', MINT, 3.2) + ln('M8 40 L34 14 M18 30 L18 21 M25 23 L33 24', 2),
  emblem4: p(star, YEL, 3.2),
  emblem5: p('M24 5 Q38 14 39 30 Q38 44 24 44 Q10 44 9 30 Q10 14 24 5Z', PAPER, 3.2) + dot(19, 22, 3, SKY) + dot(29, 30, 3.6, PINK) + dot(21, 35, 2.4, MINT),
  emblem6: p('M14 5 H28 V26 Q42 28 43 38 V43 H12 Q9 24 14 5Z', TAN, 3.2) + ln('M12 43 H43 M17 12 h8 M17 18 h8', 2.4),
  emblem7: p('M6 38 Q4 10 26 8 Q44 8 43 26 Q42 40 28 40Z', LIL, 3.2) + ln('M28 40 Q16 38 17 26 Q18 16 27 17 Q34 18 33 26 Q32 31 27 30', 2.8),
};

export const ICONS = Object.keys(IC);

export function iconSVG(name) {
  const inner = IC[name] ?? el(24, 24, 15, 15, LIL, 3.2);
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
}
