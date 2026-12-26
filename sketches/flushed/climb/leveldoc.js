// Level 1 as a clayCraft document, built in code: buildLevel() -> { doc, paint }. Pure (runs in node: dev/make-level.mjs
// writes the result to level1.claycraft, which is what the game loads and what the user edits). Level pixels, y down.
// Layer names carry the meaning (CONTRACT.md, "How a clayCraft document becomes a Level").
import { newDoc, newItem, newLayer, newMaterial, newLight, newNode, normalizeDoc } from '../../../claycraft/js/core/doc.js';
import { createStore } from '../../../claycraft/js/core/store.js';
import { rectPath, ellipsePath, autoHandles, transformPath } from '../../../claycraft/js/geom/path.js';
import { rng } from '../../../claycraft/js/paint/sim.js';
import { init as initPaint } from '../../../claycraft/js/paint/index.js';

export const W = 1280, H = 3600, FLOOR = 3480;
const EXIT = { x: 648, y: 148 };

// ---- the layout -------------------------------------------------------------------------------------------------
// ledges: name, x0, x1, y of the top, thickness, look. Rises 76 to 80, gaps about 50 to 108 (the rules allow 88 and 110).
export const LEDGES = [
  // 1 the basin
  ['L2', 784, 970, 3328, 34, 'glaze'], ['L3', 500, 702, 3248, 32, 'glaze'], ['L4', 220, 418, 3168, 34, 'choc'], ['L5', 38, 176, 3088, 34, 'glaze'], ['L6', 508, 700, 3106, 32, 'pink'], ['R1', 1096, 1242, 3012, 32, 'choc'],
  // 2 the doorstep of the plug: he walks along it straight into the clay
  ['P1', 250, 470, 3008, 32, 'glaze'],
  // 3 the build: B1 is 200 px over the top of the plug
  ['B1', 790, 1076, 2600, 36, 'glaze'], ['B2', 1128, 1242, 2524, 34, 'choc'], ['B3', 548, 1046, 2444, 36, 'glaze'], ['Z1', 248, 462, 2368, 32, 'pink'], ['Z2', 38, 202, 2292, 34, 'glaze'],
  // 4 over the bleach
  ['C2', 860, 1052, 2064, 32, 'glaze'], ['C3', 592, 776, 1988, 32, 'choc'], ['C4', 300, 536, 1912, 34, 'glaze'],
  // 5 the taffy. He eats left from C4 into a hollow at the wall (T1), climbs the step TW to the shelf TT, and from there eats
  // right, past a lit hollow with a rest (T2), to the top (T9). A tunnel cannot turn back over itself, hence the steps.
  ['T1', 38, 214, 1798, 30, 'glaze'], ['TW', 38, 88, 1732, 28, 'pink'], ['TT', 142, 250, 1690, 28, 'glaze'], ['T2', 664, 786, 1432, 30, 'glaze'], ['T9', 590, 784, 1212, 32, 'glaze'],
  // 6 the last climb
  ['U1', 1106, 1242, 1136, 34, 'glaze'], ['U2', 852, 1022, 1060, 32, 'choc'], ['U3', 556, 768, 980, 34, 'glaze'], ['U4', 304, 472, 904, 32, 'pink'], ['U5', 38, 222, 828, 34, 'glaze'], ['U6', 296, 490, 748, 32, 'glaze'],
  ['U7', 574, 752, 672, 32, 'choc'], ['U8', 836, 1024, 596, 32, 'glaze'], ['U9', 1108, 1242, 520, 34, 'pink'], ['U10', 520, 1024, 444, 34, 'glaze'], ['U11', 256, 436, 368, 32, 'choc'], ['U12', 518, 772, 288, 32, 'glaze'],
];
export const STONES = [540, 684, 830, 956];                      // stepping stones in the bleach: centres; 68 wide, top at 2196
const LAMPS = [                                                    // name, x, y of the glass, colour, power
  ['Lamp basin', 588, 3386, '#ffcf96', .62], ['Lamp right', 1160, 3160, '#ffd9a8', .5], ['Lamp build', 600, 2588, '#ffc890', .62], ['Lamp zigzag', 330, 2512, '#ffd9b0', .5],
  ['Lamp bleach', 700, 2122, '#fff0c4', .6], ['Lamp rim', 492, 2050, '#ffcf9c', .5], ['Lamp pocket', 724, 1346, '#ffb070', .55], ['Lamp over the taffy', 640, 1112, '#ffd2a0', .6], ['Lamp left', 388, 828, '#ffc68c', .5], ['Lamp top', 650, 582, '#ffd9b0', .6],
];
const POINTS = [                                                   // markers: name, x, y (feet, or centre), size of the marker drawing
  ['spawn', 150, FLOOR], ['checkpoint', 940, 2600], ['checkpoint', 352, 2216], ['checkpoint', 490, 1912], ['checkpoint', 1180, 1136],
  // (a tap's mouth is 36 px under what it hangs from)
  // threats: never more than three in one view-height (720 px) that can get at him; the two bubbles shut into the taffy come on top
  ['enemy drip', 350, 3238],                                       // the basin: one tap, to learn it by
  ['enemy soap', 760, 2444],                                       // after the first flag: a soap
  ['enemy bubble', 880, 2130], ['enemy drip', 430, 1982],          // after the second: a tap over the jump to the stones, and a bubble
  ['enemy bubble', 562, 1668], ['enemy bubble', 980, 1572], ['enemy bubble', 330, 1384], ['enemy sponge', 620, 1212],   // in the taffy, and after it a sponge
  ['enemy soap', 660, 980], ['enemy drip', 600, 740], ['enemy sponge', 800, 444], ['enemy bubble', 980, 224],            // after the last flag: a soap under a tap, a sponge, a bubble at the exit
  ['heart', 980, 1612], ['heart', 150, 780],
];
const HINTS = [                                                    // x0 x1 y0 y1 text
  [40, 384, 3400, 3490, 'A and D to move, Space to jump'],
  [384, 904, 3400, 3590, 'You float: jump to climb out'],
  [904, 1242, 3300, 3490, 'Food is fuel: hold J to eat it, hold K to poop it out'],
  [490, 712, 3150, 3260, 'Tab: tune your poop. Q: next recipe'],
  [40, 740, 2830, 3100, 'Hold J with W and D to eat your way up'],
  [420, 786, 2640, 2812, 'Too high to jump: hold S and K to poop a pile under you'],
  [790, 1080, 2540, 2610, 'Soap bites! Land on it, or face it and hold K'],
  [38, 215, 2200, 2300, 'Eat up: you need ammunition. W and S aim, K poops'],
  [280, 1050, 2150, 2272, 'Bleach burns. Hop across the pink stones, and shoot the bubble'],
  [260, 540, 1800, 1920, 'Eat up to the left: hold J with W and A'],
  [40, 250, 1590, 1800, 'Climb the steps, then eat up to the right. Teal taffy is tough: keep holding'],
  [500, 800, 200, 296, 'Jump into the light'],
];
// scraps of food: kind, x, y it lies on, size, flipped. Tall ones in corners and dead ends, only low ones (22 px) where he walks,
// none where he lands or takes off. More of them before the build, the bleach and the last climb.
export const FOOD = [
  ['cheese', 78, 3480, .8], ['peas', 1206, 3404, 1], ['corn', 872, 3328, 1], ['carrot', 84, 3088, .9], ['pizza', 562, 3106, .9], ['doughnut', 660, 3106, .9],                // the basin; L6 is a detour
  ['bread', 118, 2800, 1], ['peas', 280, 2800, 1.1], ['cheese', 900, 2800, 1.15], ['sausage', 1026, 2800, 1.1, 1], ['corn', 1180, 2800, 1.2],                                // on top of the plug: enough to refill for the build
  ['chip', 1206, 2524, 1.1], ['corn', 360, 2368, 1], ['doughnut', 84, 2292, 1.1], ['cheese', 1212, 2140, .62, 1],                                                              // before and after the bleach
  ['peas', 950, 2064, .9], ['chip', 684, 1988, 1],
  ['pizza', 634, 1740, .7], ['cheese', 1136, 1562, .85], ['sausage', 372, 1440, .8],                                                                                          // shut into the taffy
  ['cheese', 110, 1217, 1], ['carrot', 250, 1217, 1, 1], ['bread', 440, 1217, .95], ['corn', 860, 1217, 1.1],                                                                 // on the taffy, away from the way up
  ['chip', 936, 1060, 1], ['peas', 390, 904, .9], ['doughnut', 82, 828, 1], ['corn', 394, 748, 1], ['chip', 664, 672, 1], ['peas', 930, 596, 1], ['cheese', 1200, 520, .9, 1],   // the last climb
  ['sausage', 298, 368, .9], ['pizza', 742, 288, .7],
];
// openings in the back wall: cx, cy, w, h, corner radius, frame material
const WINDOWS = [
  [292, 3318, 330, 210, 90, 'choc'], [1000, 3170, 300, 250, 110, 'teal'], [620, 3160, 170, 90, 45, 'plum'], [312, 2650, 400, 250, 110, 'teal'], [930, 2716, 420, 118, 59, 'pink'], [770, 2368, 330, 96, 48, 'choc'],
  [735, 2088, 610, 210, 100, 'plum'], [160, 2070, 170, 270, 80, 'choc'], [1150, 1958, 130, 230, 62, 'teal'], [1090, 1500, 170, 170, 85, 'pink'], [180, 1420, 170, 230, 80, 'teal'],
  [290, 1070, 380, 220, 100, 'choc'], [800, 806, 500, 250, 116, 'teal'], [1090, 940, 160, 130, 62, 'plum'], [250, 560, 340, 220, 100, 'plum'], [760, 556, 220, 110, 55, 'pink'], [975, 262, 330, 210, 96, 'choc'], [300, 214, 330, 180, 88, 'teal'],
];

// ---- shapes -----------------------------------------------------------------------------------------------------
const K = .5523;
export function buildLevel() {
  const rnd = rng(4071), J = a => (rnd() * 2 - 1) * a, pick = l => l[rnd() * l.length | 0];
  let ids = 0; const id = p => p + 'c' + (++ids).toString(36);
  const N = (x, y, ix = 0, iy = 0, ox = 0, oy = 0, c = 0, w = 1) => newNode(x, y, { ix, iy, ox, oy, c, w });

  /** A hand-shaped slab: local origin = middle of its top edge. The top is flat (people stand on it); ends and underside wander. */
  function slab(w, h, { r = 12, wob = 3, rb = r } = {}) {
    const x = w / 2, rl = r * (1 + J(.3)), rr = r * (1 + J(.3)), n = [], d = (w - rl - rr) / 3, a = K;
    n.push(N(-x + rl, 0, -rl * a, 0, d, 0), N(x - rr, 0, -d, 0, rr * a, 0), N(x, rr, 0, -rr * a, 0, Math.max(1, (h - rr - rb) / 3)));
    const s = Math.max(1, (h - rr - rb) / 3); n.push(N(x + J(wob * .6), h - rb, 0, -s, 0, rb * a), N(x - rb, h + J(wob * .4), rb * a, 0, -8, 0));
    const m = Math.max(0, Math.round((w - 2 * rb) / 95) - 1), step = (w - 2 * rb) / (m + 1); n[n.length - 1].ox = -step / 3;
    for (let i = 1; i <= m; i++) { const k = step * (.28 + rnd() * .12); n.push(N(x - rb - step * i + J(12), h + J(wob), k, J(1), -k, 0)); n[n.length - 1].oy = -n[n.length - 1].iy; }
    n.push(N(-x + rb, h + J(wob * .4), step / 3, 0, -rb * a, 0), N(-x + J(wob * .6), h - rb, 0, rb * a, 0, -s), N(-x, rl, 0, s, 0, -rl * a));
    return { closed: true, nodes: n };
  }
  /** A clay cap for the front of a slab: flat on top, a lazy scalloped lower edge like icing. Local origin = middle of the top. */
  function icing(w, lo, hi) {
    const x = w / 2, n = [N(-x + 8, 0, -5, 0, w / 4, 0), N(x - 8, 0, -w / 4, 0, 5, 0), N(x, 7, 0, -4, 0, 3)], k = Math.max(2, Math.round(w / 34)), step = w / k;
    for (let i = 0; i <= k; i++) { const deep = i % 2 ? hi + J(hi * .3) : lo + J(2), hx = step * .36, at = x - 5 - (w - 10) * i / k; n.push(N(at, deep, i ? hx : 3, 0, i < k ? -hx : -3, 0)); }
    n.push(N(-x, 7, 0, 3, 0, -4)); return { closed: true, nodes: n };
  }
  /** A window opening: a squarish oval, a little uneven. The rounder (r near half the short side), the more oval. */
  function port(w, h, r) {
    const e = 2 / (2.2 + 2.6 * (1 - Math.min(1, r / (Math.min(w, h) / 2)))), k = w / h > 1.8 || h / w > 1.8 ? e * .72 : e; let p = { closed: true, nodes: [] };
    for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 1 + J(.012); p.nodes.push(N(Math.sign(c) * Math.abs(c) ** k * w / 2 * q, Math.sign(s) * Math.abs(s) ** k * h / 2 * q)); }
    for (let i = 0; i < 16; i++) p = autoHandles(p, i); return p;
  }
  /** A lumpy closed blob through n points on an ellipse. */
  function blob(rx, ry, n = 8, wob = .12) {
    let p = { closed: true, nodes: [] }; const ph = rnd() * 6;
    for (let i = 0; i < n; i++) { const a = ph + i / n * Math.PI * 2, k = 1 + J(wob); p.nodes.push(N(Math.cos(a) * rx * k, Math.sin(a) * ry * k)); }
    for (let i = 0; i < n; i++) p = autoHandles(p, i); return p;
  }
  /** A smooth curve through points, open or closed; widths optional ([x, y, w]). */
  function curve(pts, closed = false) { let p = { closed, nodes: pts.map(q => N(q[0], q[1], 0, 0, 0, 0, 0, q[2] == null ? 1 : q[2])) }; for (let i = 0; i < pts.length; i++) p = autoHandles(p, i); return p; }
  /** A pipe run: straight pieces with round elbows of radius r. */
  function run(pts, r = 60) {
    const n = [N(...pts[0])];
    for (let i = 1; i < pts.length - 1; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], u = Math.hypot(a[0] - b[0], a[1] - b[1]), v = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(r, u / 2, v / 2);
      const ux = (a[0] - b[0]) / u, uy = (a[1] - b[1]) / u, vx = (c[0] - b[0]) / v, vy = (c[1] - b[1]) / v, h = q * K;
      n.push(N(b[0] + ux * q, b[1] + uy * q, 0, 0, -ux * h, -uy * h, 1), N(b[0] + vx * q, b[1] + vy * q, -vx * h, -vy * h, 0, 0, 1));
    }
    n.push(N(...pts[pts.length - 1])); return { closed: false, nodes: n };
  }
  /** A filled region between two wavy lines: top(x), bottom(x) sampled every step px. */
  function region(x0, x1, top, bot, step = 80) {
    const a = [], n = Math.round((x1 - x0) / step); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; a.push([x, top(x)]); } for (let i = n; i >= 0; i--) { const x = x0 + (x1 - x0) * i / n; a.push([x, bot(x)]); }
    let p = { closed: true, nodes: a.map(q => N(q[0], q[1])) }; const m = n + 1;
    for (let i = 0; i < a.length; i++) { if (i === 0 || i === m - 1 || i === m || i === 2 * m - 1) { p.nodes[i].c = 1; continue; } p = autoHandles(p, i); } return p;
  }

  // ---- the document ----
  const doc = newDoc(); doc.name = 'Flushed: the climb, level 1'; doc.materials = []; doc.layers = [];
  doc.canvas = { w: W, h: H, bg: { mode: 'color', color: '#33213f', image: null, lit: true } };   // also the colour the far layers fade to
  Object.assign(doc.render, { exposure: 1, ambient: { color: '#d9cfe6', power: .2 }, ao: .7, shadow: .85, bounce: .35, groundShadow: .6, depth: 1, grain: 0 });
  const M = {}, mat = (key, name, color, kind, over = {}) => { const m = { ...newMaterial(name, color, kind), ...over, id: 'm_' + key }; doc.materials.push(m); M[key] = m.id; };
  mat('wall', 'Wall clay', '#b2936c', 'clay', { color2: '#8f6d49', prints: .95, lumps: .55, mottle: .4 });
  mat('wall2', 'Wall clay, pale', '#c4ad8a', 'clay', { color2: '#a3855d', prints: .9, lumps: .5, mottle: .35 });
  mat('putty', 'Putty', '#c7bea9', 'clay', { prints: .6, lumps: .4, rough: .85 });
  mat('kraft', 'Kraft clay', '#8a6440', 'clay', { prints: .7 });
  mat('bone', 'Bone clay', '#e6dcc8', 'clay', { prints: .5, lumps: .35 });
  mat('glaze', 'Glazed white', '#f3efe6', 'shiny', { lumps: .14 });
  mat('teal', 'Teal clay', '#1f9d9c', 'clay', { prints: .45 });
  mat('choc', 'Chocolate', '#5e361d', 'clay', { prints: .5, spec: .4, rough: .6 });
  mat('chocw', 'Dripped paint', '#4e2a15', 'wet', { rough: .34, spec: .5, coat: .22, lumps: .15, grain: 0 });
  mat('pink', 'Hot pink plastic', '#ee4290', 'plastic');
  mat('plum', 'Plum clay (soft, edible)', '#74338a', 'clay', { color2: '#a8407f', mottle: .3, prints: .55, lumps: .6 });
  mat('taffy', 'Teal taffy (tough, edible)', '#14aca6', 'plastic', { color2: '#0d6f8c', mottle: .35, lumps: .3 });
  // food: each its own clay, so it bites open in its own colour. Kind = how tough: shiny and plastic three times clay
  mat('cheese', 'Cheese', '#ffbf1f', 'matte', { color2: '#ffe48a' }); mat('pea', 'Peas', '#6ccb2f', 'matte', { color2: '#b9ee6a' }); mat('corn', 'Sweetcorn', '#ffe23b', 'matte', { color2: '#fff3a0' });
  mat('carrot', 'Carrot (tough)', '#ff7420', 'plastic', { color2: '#ffb04a' }); mat('crust', 'Crust (tough)', '#a4602a', 'shiny', { color2: '#e2b06c' }); mat('dough', 'Dough', '#f3cf94', 'matte', { color2: '#fff0cf' });
  mat('sausage', 'Sausage', '#d0453c', 'matte', { color2: '#f79a86' }); mat('icing', 'Pink icing', '#ff66ad', 'matte', { color2: '#ffd0e6' }); mat('chip', 'Potato chip', '#eeb23c', 'matte', { color2: '#ffe3a0' });
  mat('plumd', 'Dark plum', '#4a2256', 'clay', { prints: .4 });
  mat('fplum', 'Far plum', '#5b2f68', 'clay', { prints: 0, lumps: .4 });
  mat('fdeep', 'Far deep', '#33203f', 'clay', { prints: 0, lumps: .5 });
  mat('fteal', 'Far teal', '#1d7d84', 'clay', { prints: 0 });
  mat('fbone', 'Far bone', '#d8c6a6', 'shiny', { rough: .3, coat: .5 });
  mat('fkraft', 'Far kraft', '#93603c', 'clay', { prints: 0 });
  mat('glow', 'Glow', '#ffd79a', 'matte');
  mat('mark', 'Marker', '#ffe14d', 'matte');

  const layer = (name, over = {}) => { const l = { ...newLayer(name, over), id: id('y') }; doc.layers.push(l); return l; };
  const add = (l, type, name, m, x, y, paths, height, o = {}) => {
    const { bevel = null, round = 1, fuse = 0, soft = 0, ...rest } = o;
    if (l.name.startsWith('far')) height *= .42;   // low, or they would show as bumps through the wall when the whole level is seen in clayCraft; the bake deepens them again
    const it = newItem(type, { id: id('s'), name, material: M[m], x, y, paths: Array.isArray(paths) ? paths : [paths], surface: { height, bevel, round, fuse, soft }, ...rest }); l.items.push(it); return it;
  };
  const out = (l, name, m, x, y, p, h, o) => add(l, 'outline', name, m, x, y, p, h, o), tube = (l, name, m, p, w, h, o = {}) => add(l, 'tube', name, m, 0, 0, p, h, { width: w, ...o });

  // ---- far layers. A layer with parallax p shows only its first 720 + (H - 720) p px; there it is lined up with the level at the top.
  const farH = p => 720 + (H - 720) * p;
  function hangLamp(l, x, y0, y, s, shade) {   // a distant lamp: cord, shade, glowing glass. Items called "glow" really shine in the bake
    tube(l, 'Cord', 'fdeep', curve([[x, y0], [x + 2 * s, (y0 + y) / 2], [x, y - 30 * s]]), 5 * s, 5 * s);
    out(l, 'glow glass', 'glow', x, y, ellipsePath(17 * s, 16 * s), 12 * s);
    out(l, 'Shade', shade, x, y - 17 * s, curve([[-34 * s, 9 * s], [-24 * s, -10 * s], [0, -20 * s], [24 * s, -10 * s], [34 * s, 9 * s], [0, 13 * s]], true), 16 * s);
  }
  function farPipe(l, m, pts, w, h, r, collar) {
    tube(l, 'Pipe', m, run(pts, r), w, h, { caps: 'flat' });
    for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), up = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]); for (let d = r + 50; d < L - r - 20; d += 300 + J(40)) { const t = d / L; out(l, 'Collar', collar || m, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, up ? rectPath(w * 1.28, w * .34, w * .13) : rectPath(w * .34, w * 1.28, w * .13), h * .3); } }
  }
  function tank(l, m, band, x, y, rx, ry, h) {   // a fat hanging tank with two bands and a porthole
    out(l, 'Tank', m, x, y, blob(rx, ry, 8, .05), h); for (const k of [-.42, .42]) out(l, 'Band', band, x, y + ry * k, slab(rx * 1.86, ry * .13, { r: ry * .06, wob: 2 }), h * .25);
    out(l, 'glow port', 'glow', x, y, ellipsePath(rx * .2, rx * .2), 4); out(l, 'Rim', band, x, y, [ellipsePath(rx * .3, rx * .3), ellipsePath(rx * .19, rx * .19)], h * .28);
  }
  {
    const l = layer('far 0.2'), h = farH(.2);
    out(l, 'Back sheet', 'fdeep', W / 2, H / 2, rectPath(W + 120, H + 120), 4, { bevel: 2 });
    for (const [x, w, m] of [[90, 190, 'fplum'], [400, 130, 'fteal'], [700, 230, 'fplum'], [1010, 150, 'fkraft'], [1230, 170, 'fteal']]) farPipe(l, m, [[x, -80], [x, h + 200]], w, 60, 20, m);
    farPipe(l, 'fteal', [[-60, 330], [540, 330], [540, 720], [1340, 720]], 110, 70, 110, 'fbone'); farPipe(l, 'fkraft', [[1340, 1010], [260, 1010], [260, 1400]], 96, 60, 100, 'fbone');
    tank(l, 'fplum', 'fbone', 890, 250, 170, 210, 80); tank(l, 'fteal', 'fkraft', 200, 700, 150, 180, 80); tank(l, 'fkraft', 'fbone', 860, 1130, 170, 190, 80);
    for (let i = 0; i < 46; i++) out(l, 'glow spark', 'glow', 40 + rnd() * 1200, 20 + rnd() * (h - 20), ellipsePath(3 + rnd() * 6), 4, { color: pick(['#ffd79a', '#ffb25e', '#ff7fb4', '#8ff0e4', '#ffe9c4']) });
  }
  {
    const l = layer('far 0.4'), h = farH(.4);
    farPipe(l, 'fteal', [[-60, 180], [300, 180], [300, 760], [-60, 760]], 84, 60, 90, 'fbone'); farPipe(l, 'fplum', [[1340, 90], [820, 90], [820, 560], [1340, 560]], 96, 66, 100, 'fkraft');
    farPipe(l, 'fkraft', [[560, -60], [560, 420], [980, 420], [980, 960], [640, 960], [640, 1320]], 74, 54, 80, 'fbone'); farPipe(l, 'fteal', [[1340, 1230], [1010, 1230], [1010, 1700], [1340, 1700]], 92, 60, 100, 'fbone');
    farPipe(l, 'fplum', [[-60, 1090], [330, 1090], [330, 1560], [760, 1560], [760, 1960]], 88, 60, 95, 'fkraft');
    tank(l, 'fkraft', 'fteal', 520, 700, 105, 130, 60); tank(l, 'fplum', 'fbone', 150, 1360, 110, 140, 60); tank(l, 'fteal', 'fbone', 850, 1350, 110, 130, 60);
    for (const [x0, x1, y, m] of [[60, 460, 480, 'fbone'], [640, 1100, 300, 'fbone'], [700, 1200, 800, 'fbone'], [90, 520, 900, 'fkraft'], [560, 1000, 1130, 'fbone'], [380, 700, 1710, 'fbone'], [900, 1250, 1560, 'fkraft']]) { out(l, 'Shelf', m, (x0 + x1) / 2, y, slab(x1 - x0, 26, { r: 10 }), 34); if (rnd() < .8) hangLamp(l, x0 + (x1 - x0) * (.25 + .5 * rnd()), y + 24, y + 110, 1, pick(['fteal', 'fplum'])); }
    for (let i = 0; i < 16; i++) out(l, 'glow spark', 'glow', 60 + rnd() * 1160, 40 + rnd() * (h - 60), ellipsePath(4 + rnd() * 4), 4, { color: pick(['#ffd79a', '#ff8fc0', '#9af0e6']) });
  }
  {
    const l = layer('far 0.65'), h = farH(.65);
    // galleries: thick shelves with lamps, and pipes that climb between them
    const S = [[-40, 330, 340], [860, 1320, 210], [520, 900, 520], [-40, 420, 720], [930, 1320, 860], [300, 700, 1010], [-40, 260, 1300], [700, 1180, 1330], [260, 640, 1590], [900, 1320, 1700], [-40, 380, 1900], [520, 1000, 2040], [930, 1320, 2290], [80, 560, 2350]];
    for (const [i, [x0, x1, y]] of S.entries()) { const c = (x0 + x1) / 2; out(l, 'Gallery', i % 3 ? 'fbone' : 'fkraft', c, y, slab(x1 - x0, 34, { r: 14, wob: 4 }), 40); out(l, 'Icing', pick(['fteal', 'fplum']), c, y - 2, icing(x1 - x0 - 6, 8, 20), 10); if (i % 4 !== 3) hangLamp(l, x0 + (x1 - x0) * (.3 + .4 * rnd()), y + 30, y + 130 + J(20), 1.35, pick(['fteal', 'pink'])); }
    farPipe(l, 'fteal', [[200, -60], [200, 520], [430, 520], [430, 1240], [130, 1240], [130, 1800]], 60, 48, 70, 'fbone'); farPipe(l, 'fkraft', [[1120, -60], [1120, 600], [760, 600], [760, 1180]], 64, 50, 75, 'fteal');
    farPipe(l, 'fplum', [[1060, 1180], [1060, 1980], [820, 1980], [820, h + 60]], 70, 52, 80, 'fbone'); farPipe(l, 'fteal', [[300, 1800], [300, 2200], [620, 2200], [620, h + 60]], 58, 46, 70, 'fbone');
    for (const [a, b, y, s] of [[-20, 620, 60, 150], [500, 1300, 400, 130], [-20, 760, 860, 120], [600, 1300, 1080, 130], [-20, 900, 1440, 140], [300, 1300, 1840, 120], [-20, 900, 2120, 110]]) {
      tube(l, 'Cable', 'fdeep', curve([[a, y], [a + (b - a) * .28, y + s * .8], [(a + b) / 2, y + s], [a + (b - a) * .74, y + s * .75], [b, y - 10]]), 9, 9);
      for (let t = .06; t < 1; t += 78 / (b - a)) out(l, 'glow bulb', 'glow', a + (b - a) * t, y + 12 + s * (1 - (2 * t - 1) ** 2) * 1.02, ellipsePath(6.5, 8), 6, { color: pick(['#ffd79a', '#ffc070', '#ff8fc0', '#a6f2ea']) });
    }
  }

  // ---- the back wall: big hand-pressed sheets, openings cut through them, frames, pipes and small things pressed on
  {
    const l = layer('wall');
    let y = -60, i = 0;
    while (y < H) { const h = 380 + rnd() * 170, yy = y; out(l, 'Sheet', i % 2 ? 'wall2' : 'wall', 0, 0, region(-50, W + 50, x => yy + 14 * Math.sin(x * .006 + yy) + 6 * Math.sin(x * .021 + yy * 2), x => yy + h + 60, 110), 7, { bevel: 9 }); y += h; i++; }
    const cuts = WINDOWS.map(([cx, cy, w, h, r]) => { return [cx, cy, w, h, port(w, h, r)]; });
    for (const [k, [cx, cy, , , p]] of cuts.entries()) out(l, 'Opening ' + (k + 1), 'wall', cx, cy, p, 60, { op: 'subtract', bevel: 5 });
    for (const [k, [cx, cy, w, h, p]] of cuts.entries()) { const e = 30; out(l, 'Frame ' + (k + 1), WINDOWS[k][5], cx, cy, [transformPath(p, [(w + e) / w, 0, 0, (h + e) / h, 0, 0]), p], 11); }
    const pipe = (m, w, pts, r, cm) => { tube(l, 'Pipe', m, run(pts, r), w, w * .42, { caps: 'flat' });
      for (let q = 0; q < pts.length - 1; q++) { const [a, b] = [pts[q], pts[q + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), up = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]); for (let d = r + 30; d < L - 20; d += 190 + J(30)) out(l, 'Collar', cm, a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L, up ? rectPath(w * 1.35, 15, 6) : rectPath(15, w * 1.35, 6), 6, { bevel: 5 }); }
      for (const [e, f] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) if (e[0] > 0 && e[0] < W && e[1] > 0 && e[1] < H) { const up = Math.abs(e[1] - f[1]) > Math.abs(e[0] - f[0]); out(l, 'Flange', cm, e[0], e[1], up ? rectPath(w * 1.8, 24, 9) : rectPath(24, w * 1.8, 9), 9, { bevel: 7 }); } };
    pipe('bone', 34, [[1200, 3640], [1200, 2880]], 40, 'teal'); pipe('choc', 28, [[470, 3640], [470, 3060], [90, 3060], [90, 2700], [90, 2420]], 46, 'bone');
    pipe('teal', 32, [[1300, 2440], [1110, 2440], [1110, 2660], [700, 2660], [700, 2880]], 50, 'bone'); pipe('bone', 30, [[560, 2560], [560, 2330], [470, 2330], [470, 1860], [250, 1860]], 44, 'choc');
    pipe('choc', 32, [[1065, 2200], [1065, 1880], [930, 1880], [930, 1780]], 48, 'teal'); pipe('bone', 34, [[540, 1230], [540, 700], [90, 700], [90, 300], [90, -40]], 54, 'teal');
    pipe('teal', 30, [[1190, 1240], [1190, 690], [1060, 690], [1060, 420], [1220, 420], [1220, -40]], 46, 'bone'); pipe('choc', 26, [[500, -40], [500, 470], [470, 470], [470, 640]], 30, 'bone');
    // small pressed-on things: leaves, boomerangs, buttons
    const leaf = s => curve([[0, -34 * s], [13 * s, -8 * s], [0, 34 * s], [-13 * s, -8 * s]], true), boom = s => curve([[-40 * s, 16 * s], [-6 * s, -22 * s], [38 * s, 12 * s], [30 * s, 24 * s], [-2 * s, 2 * s], [-32 * s, 28 * s]], true);
    const sprig = (x, y, m, s = 1, n = 5) => { for (let k = 0; k < n; k++) { const a = (k - (n - 1) / 2) * 32; out(l, 'Leaf', k === (n - 1) / 2 ? 'pink' : m, x + Math.sin(a * Math.PI / 180) * 36 * s, y - Math.cos(a * Math.PI / 180) * 36 * s, leaf(s), 7, { rot: a }); } out(l, 'Button', 'bone', x, y + 6, ellipsePath(8 * s), 8); };
    sprig(760, 3440, 'teal'); sprig(860, 3070, 'plumd', .9); sprig(620, 2740, 'choc', .8); sprig(170, 2830, 'teal', .8); sprig(1160, 2330, 'plumd', .8); sprig(560, 2240, 'teal', .7, 3); sprig(840, 1160, 'choc', .9); sprig(610, 900, 'plumd', .8, 3); sprig(520, 1070, 'teal', .8); sprig(1130, 600, 'choc', .8); sprig(420, 80, 'teal', .7, 3); sprig(130, 1200, 'plumd', .8);
    for (const [x, yy, m, r, s] of [[560, 3420, 'pink', 20, .9], [860, 2540, 'plumd', -30, 1], [540, 2690, 'teal', 200, .8], [1010, 2350, 'pink', 10, .8], [240, 1960, 'teal', 40, .9], [720, 1150, 'pink', -20, .8], [140, 900, 'choc', 160, 1], [620, 600, 'teal', 30, .8], [1130, 120, 'plumd', -15, 1], [780, 190, 'choc', 190, .8], [430, 440, 'pink', 60, .7]]) out(l, 'Boomerang', m, x, yy, boom(s), 7, { rot: r });
  }

  // ---- what can be eaten
  {
    const l = layer('eat');
    // each mass has a foot standing on a ledge: he walks into it and tunnels up (world.js only cuts a climbing tunnel into
    // clay that is beside his feet). Nothing solid lies in the way of the tunnel; about 1 up for every 1.8 across.
    const mass = (name, top, bot) => { const p = []; for (let x = 30; x <= 1250; x += 61) p.push([x, top(x)]); return out(l, name, 'plum', 0, 0, curve([...p, ...bot.slice().reverse()], true), 30, { bevel: 26 }); };
    mass('The plug', x => 2800 + 2 * Math.sin(x * .02), [[30, 2922], [120, 2928], [240, 2922], [306, 2930], [330, 2962], [340, 3012], [400, 3020], [476, 3014], [560, 3004], [700, 3012], [840, 3000], [980, 3010], [1110, 2998], [1250, 3006]]);
    mass('The taffy', x => 1217 + 3 * Math.sin(x * .017), [[30, 1850], [130, 1864], [220, 1852], [282, 1872], [296, 1916], [350, 1922], [396, 1916], [408, 1868], [440, 1834], [540, 1828], [680, 1832], [820, 1826], [960, 1836], [1100, 1824], [1250, 1834]]);
    const band = (y, a, k, ph, w, x0 = 20, x1 = 1260) => { const p = []; for (let x = x0; x <= x1; x += (x1 - x0) / 10) p.push([x, y + a * Math.sin(x * k + ph), .85 + .4 * rnd()]); tube(l, 'Tough band', 'taffy', curve(p), w, 8, { bevel: 9 }); };
    band(1722, 16, .008, .6, 32); band(1488, 18, .009, 2.4, 34); band(1326, 14, .010, 4.1, 28, 420, 1260); band(2902, 10, .012, 1, 18, 640, 1260);
    for (const [x, y, rx, ry, wob = .07] of [[122, 1692, 92, 114, .03], [724, 1344, 98, 104, .03], [980, 1590, 82, 52], [330, 1384, 92, 62], [600, 1684, 92, 66, .04], [1130, 1500, 66, 70], [980, 2904, 84, 38]]) out(l, 'Pocket', 'plum', x, y, blob(rx, ry, 8, wob), 60, { op: 'subtract', bevel: 8 });
  }

  // ---- food: bold shapes only, for the game cuts them out of a 4 px grid. (x, y) = the middle of what it lies on; it sinks in 3 px
  {
    const l = layer('eat food'), c4 = pts => ({ closed: true, nodes: pts.map(q => N(q[0], q[1], 0, 0, 0, 0, 1)) }), at = (p, x, y) => transformPath(p, [1, 0, 0, 1, x, y]);
    const FOODS = {
      cheese(o) { o('cheese', [c4([[-44, -13], [36, -54], [43, -52], [43, 4], [-44, 4]]), at(ellipsePath(9.5), 21, -28), at(ellipsePath(7), -5, -15)], 26); },
      peas(o) { for (const [x, m] of [[-31, 0], [0, 1], [31, 0]]) o('pea', at(ellipsePath(11.5, 11.5), x, -8 - m), 22); },
      corn(o) { for (const x of [-29, 0, 29]) o('corn', curve([[x - 10, -16], [x, -20], [x + 10, -16], [x + 6, 1], [x, 4], [x - 6, 1]], true), 22); },
      carrot(o) { for (const [x, y, a] of [[-38, -26, -50], [-44, -16, -80], [-30, -32, -20]]) o('pea', transformPath(curve([[0, 6], [8, -8], [0, -26], [-8, -8]], true), [Math.cos(a / 57.3), Math.sin(a / 57.3), -Math.sin(a / 57.3), Math.cos(a / 57.3), x, y]), 14); o('carrot', curve([[-34, -26], [-10, -28], [32, -20], [36, -8], [32, 3], [-10, 4], [-36, 2], [-41, -12]], true), 26); },
      bread(o) { const slice = k => curve([[-26 * k, 0], [-27 * k, -28], [-31 * k, -42], [-18 * k, -54], [0, -57], [18 * k, -54], [31 * k, -42], [27 * k, -28], [26 * k, 0], [0, 2]], true); o('crust', at(slice(1), 0, 3), 24); o('dough', transformPath(slice(1), [.76, 0, 0, .76, 0, -5]), 6); o('dough', at(blob(13, 12, 7, .08), 30, -52), 60, { op: 'subtract', bevel: 4 }); },
      sausage(o) { o('sausage', curve([[-48, -11], [-42, -22], [-16, -25], [14, -25], [40, -27], [48, -14], [40, 2], [10, 4], [-16, 4], [-42, 2]], true), 28); o('dough', at(ellipsePath(7, 11), 42, -12), 5); },
      doughnut(o) { const wavy = (R, w) => { const n = []; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, q = R + (i % 2 ? w : -w); n.push([Math.cos(a) * q, Math.sin(a) * q]); } return curve(n, true); }; o('dough', [at(ellipsePath(33), 0, -30), at(ellipsePath(10), 0, -30)], 24); o('icing', [at(wavy(25, 2.5), 0, -31), at(ellipsePath(12), 0, -30)], 8); o('dough', at(blob(15, 14, 7, .08), 27, -53), 60, { op: 'subtract', bevel: 4 }); },
      pizza(o) { o('cheese', c4([[-12, 4], [12, 4], [37, -62], [-37, -62]]), 18); for (const [x, y] of [[-14, -47], [14, -42], [-1, -20]]) o('sausage', at(ellipsePath(9), x, y), 8); o('crust', curve([[-46, -66], [-40, -77], [0, -80], [40, -77], [46, -66], [38, -57], [0, -60], [-38, -57]], true), 26); },   // on its tip
      chip(o) { o('chip', curve([[-27, -4], [-18, -16], [-4, -14], [10, -20], [25, -15], [28, -6], [14, 2], [-4, 4], [-20, 3]], true), 16); },
    };
    for (const [kind, x, y, k, flip] of FOOD) FOODS[kind]((m, p, h, o) => { const f = flip ? -1 : 1; out(l, 'Food ' + kind, m, x, y, (Array.isArray(p) ? p : [p]).map(q => transformPath(q, [k * f, 0, 0, k, 0, 0])), h, { bevel: h * .5, ...o }); });
  }

  // ---- what is solid: sides, ceiling, floor, basins, ledges. Heights: base 22, cap 6, so that paint on top stays under 40.
  const LOOK = { glaze: ['glaze', 'teal'], choc: ['choc', 'pink'], pink: ['pink', 'glaze'] };
  {
    const l = layer('solid');
    for (const s of [-1, 1]) {   // the side walls: a core with fat pressed bricks on it
      const c = s < 0 ? 0 : W, edge = 40;
      out(l, 'Side core', 'kraft', c, H / 2, rectPath(edge * 2 - 2, H + 120, 4), 12, { bevel: 6 });
      for (let y = 52; y < H;) { const h = 90 + rnd() * 130; out(l, 'Brick', pick(['choc', 'kraft', 'choc', 'plumd', 'putty']), c, y + 2, slab(edge * 2 + 2 + J(3), h - 5, { r: 16, wob: 4 }), 13, { bevel: 14 }); y += h; }
    }
    // the ceiling, with the way out through it
    const cl = (x0, x1) => { out(l, 'Ceiling', 'choc', (x0 + x1) / 2, -68, slab(x1 - x0, 120, { r: 14, wob: 5 }), 24, { bevel: 16 }); };
    cl(-20, EXIT.x - 76); cl(EXIT.x + 76, W + 20);
    // the floor, with the pool sunk into it; its ends slope at 45 degrees so that he can wade out
    const F = [[37, FLOOR], [372, FLOOR], [392, 3486], [430, 3524], [466, 3558], [520, 3570], [650, 3573], [780, 3569], [826, 3556], [860, 3522], [896, 3486], [916, FLOOR], [1243, FLOOR], [1243, H + 60], [37, H + 60]];
    let fp = { closed: true, nodes: F.map(q => N(q[0], q[1])) }; for (let i = 2; i < 11; i++) fp = autoHandles(fp, i); for (const i of [0, 1, 11, 12, 13, 14]) fp.nodes[i].c = 1;
    out(l, 'Floor', 'putty', 0, 0, fp, 24, { bevel: 14 });
    out(l, 'Floor icing', 'teal', 204, FLOOR, icing(330, 12, 26), 7, { bevel: 7 }); out(l, 'Floor icing', 'teal', 1080, FLOOR, icing(322, 12, 26), 7, { bevel: 7 });
    out(l, 'Step', 'glaze', 1147, 3404, slab(190, 78, { r: 16, wob: 1 }), 24, { bevel: 12 }); out(l, 'Step icing', 'pink', 1151, 3404, icing(172, 11, 24), 7, { bevel: 7 });
    // the bleach basin: one long glazed trough
    const B = [[284, 2216], [440, 2216], [454, 2221], [461, 2242], [474, 2262], [510, 2265], [620, 2266], [760, 2264], [900, 2266], [1000, 2265], [1036, 2262], [1049, 2242], [1056, 2221], [1070, 2216], [1242, 2216], [1242, 2288], [1040, 2291], [760, 2287], [560, 2290], [430, 2292], [326, 2286], [282, 2256]];
    let bp = { closed: true, nodes: B.map(q => N(q[0], q[1])) }; for (const i of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 17, 18, 19, 20, 21]) bp = autoHandles(bp, i); for (const i of [1, 13, 14, 15]) bp.nodes[i].c = 1; Object.assign(bp.nodes[0], { ix: -8, iy: 6, ox: 30, oy: 0, c: 1 });
    out(l, 'Basin', 'glaze', 0, 0, bp, 24, { bevel: 12 });
    out(l, 'Basin icing', 'teal', 366, 2216, icing(150, 11, 24), 7, { bevel: 7 }); out(l, 'Basin icing', 'teal', 1100, 2216, icing(62, 11, 22), 7, { bevel: 7 });
    out(l, 'Step', 'choc', 1189, 2140, slab(106, 78, { r: 14, wob: 1 }), 24, { bevel: 12 }); out(l, 'Step icing', 'pink', 1189, 2140, icing(98, 11, 22), 7, { bevel: 7 });
    for (const x of STONES) out(l, 'Stepping stone', 'pink', x, 2196, slab(76, 82, { r: 16, rb: 8, wob: 2 }), 30, { bevel: 20 });
    for (const [n, x0, x1, y, t, look] of LEDGES) {
      const c = (x0 + x1) / 2, w = x1 - x0, [a, b] = LOOK[look];
      out(l, 'Ledge ' + n, a, c, y, slab(w + 12, t, { r: 13, wob: 3 }), 22, { bevel: 12 }); out(l, 'Icing ' + n, b, c, y, icing(w - 2, 8, 17), 6, { bevel: 6 });
    }
  }

  // ---- decor: in the play layer but not solid
  const paint = new Map();
  {
    const l = layer('decor');
    // pebbles on the bottom of the pool
    for (const [x, y, r, m] of [[540, 3562, 14, 'pink'], [566, 3566, 9, 'bone'], [742, 3562, 17, 'plumd'], [766, 3566, 10, 'teal']]) out(l, 'Pebble', m, x, y, blob(r, r * .8, 6, .1), r * .9);
    // brass-like buttons where the lamps hang
    for (const [n, x, y] of LAMPS) { const g = LEDGES.filter(q => q[1] < x && q[2] > x && q[3] + q[4] < y).sort((a, b) => b[3] - a[3])[0]; if (g) out(l, 'Hook of ' + n, 'choc', x, g[3] + g[4] - 7, ellipsePath(11, 9), 8); }
    // buttons on some slabs
    for (const [x, y, m] of [[806, 2628, 'pink'], [1060, 2628, 'pink'], [564, 2472, 'teal'], [1020, 2472, 'teal'], [576, 1006, 'pink'], [744, 1006, 'pink'], [536, 470, 'teal'], [996, 470, 'teal']]) out(l, 'Button', m, x, y - 4, ellipsePath(7), 4);
    // paint that has run down off the ledges: laid and dripped with clayCraft's own simulation
    const drips = [   // x0, x1, y of the stroke, size, colour, length, time
      [850, 980, 2618, 34, '#4e2a15', 0.15, 3], [620, 720, 2464, 32, '#ee4290', 0.18, 2.6], [540, 640, 3266, 32, '#4e2a15', 0.18, 2.8], [820, 900, 3346, 28, '#ee4290', 0.16, 2.4],
      [540, 720, 2276, 34, '#1f9d9c', 0.21, 2.8], [900, 960, 2278, 30, '#4e2a15', 0.21, 2.8], [322, 384, 1930, 32, '#4e2a15', 0.13, 2.8], [1116, 1160, 1154, 28, '#4e2a15', 0.21, 2.8], [600, 680, 998, 32, '#ee4290', 0.19, 2.8],
      [900, 980, 1078, 30, '#4e2a15', 0.15, 3], [60, 160, 846, 32, '#4e2a15', 0.15, 2.8], [880, 970, 614, 30, '#ee4290', 0.15, 2.6], [560, 690, 462, 34, '#4e2a15', 0.24, 3], [560, 700, 306, 32, '#1f9d9c', 0.16, 2.4],
      [80, 400, 38, 40, '#6b3a1d', 0.2, 3.2], [840, 1160, 38, 40, '#6b3a1d', 0.2, 3.2],
    ];
    for (const [x0, x1, y, size, color, length, time] of drips) {
      const it = add(l, 'paint', 'Drips', 'chocw', 0, 0, [], 7, { drip: { on: true, time, length, speed: 1, angle: 90, runny: .62, trail: .7, fingers: .75 }, fuse: 3 }); it._stroke = [x0, x1, y, size, color];
    }
  }

  // ---- in front of everything, out of focus: only at the sides, each piece comes in from the edge and goes back out
  {
    const l = layer('front 1.3');
    tube(l, 'Pipe left low', 'plumd', run([[-120, 3420], [44, 3420], [44, 3060], [-120, 3060]], 70), 66, 50); tube(l, 'Cable right low', 'choc', curve([[1330, 2960], [1236, 3060], [1212, 3180], [1240, 3290], [1330, 3360]]), 22, 22);
    out(l, 'Blob right', 'pink', 1286, 2790, blob(66, 92, 8, .1), 60); out(l, 'Leaf left', 'teal', -4, 2690, curve([[-40, 90], [20, 60], [66, -30], [58, -110], [0, -60], [-40, 0]], true), 40);
    tube(l, 'Pipe right', 'teal', run([[1420, 2440], [1286, 2440], [1286, 2050], [1420, 2050]], 74), 62, 48); out(l, 'Blob left', 'choc', -8, 2130, blob(72, 120, 8, .12), 60);
    tube(l, 'Cable left', 'plumd', curve([[-60, 1960], [-4, 1840], [16, 1700], [-8, 1570], [-60, 1480]]), 26, 26); out(l, 'Blob taffy', 'plumd', 1290, 1560, blob(74, 130, 9, .12), 60);
    tube(l, 'Pipe left high', 'choc', run([[-120, 1330], [38, 1330], [38, 960], [-120, 960]], 70), 64, 50); out(l, 'Leaf right', 'pink', 1288, 860, curve([[30, 110], [-30, 70], [-70, -20], [-54, -100], [0, -60], [36, 10]], true), 40);
    tube(l, 'Cable high', 'teal', curve([[1340, 640], [1246, 540], [1226, 420], [1250, 310], [1340, 220]]), 24, 24); out(l, 'Blob top', 'plumd', -6, 470, blob(70, 110, 8, .12), 60);
  }

  // ---- markers (hidden): every hint and pool is a thin frame, every point a small diamond
  {
    const l = layer('markers', { visible: false }), frame = (name, x0, x1, y0, y1, color) => out(l, name, 'mark', (x0 + x1) / 2, (y0 + y1) / 2, [rectPath(x1 - x0, y1 - y0), rectPath(x1 - x0 - 6, y1 - y0 - 6)], 4, { bevel: 1, color });
    frame('pool water', 396, 892, 3496, 3572, '#33bbcc'); frame('pool bleach', 458, 1052, 2230, 2266, '#cdee8c');
    for (const [x0, x1, y0, y1, text] of HINTS) frame('hint ' + text, x0, x1, y0, y1, '#ffffff');
    const dia = (r, foot) => ({ closed: true, nodes: [N(0, -r - foot, 0, 0, 0, 0, 1), N(r, -foot, 0, 0, 0, 0, 1), N(0, r - foot, 0, 0, 0, 0, 1), N(-r, -foot, 0, 0, 0, 0, 1)] });
    const col = { spawn: '#ffe14d', checkpoint: '#ffffff', 'enemy soap': '#ff9ab0', 'enemy bubble': '#7ff0f0', 'enemy sponge': '#ffd84d', 'enemy drip': '#cdee8c', heart: '#ff2f8a' };
    for (const [n, x, y] of POINTS) out(l, n, 'mark', x, y, dia(16, /spawn|check|soap|sponge/.test(n) ? 16 : 0), 6, { bevel: 2, color: col[n] });
    out(l, 'exit', 'mark', EXIT.x, EXIT.y, ellipsePath(60), 6, { bevel: 2, color: '#bfe6ff' });
  }

  // ---- light: a weak sun for fill, daylight in the exit, and the lamps (clayCraft draws the first twelve)
  doc.lights = [
    newLight('Fill sun', { id: 'L_sun', type: 'sun', x: W / 2 - 350, y: H / 2 - 460, z: 820, color: '#ffeeda', power: .3, size: 60, shadows: true }),
    newLight('Daylight', { id: 'L_exit', x: EXIT.x, y: 112, z: 170, color: '#cfe6ff', power: .8, size: 130 }),
    ...LAMPS.map(([name, x, y, color, power], i) => newLight(name, { id: 'L_' + i, x, y, z: 150, color, power, size: 40 })),
  ];

  // ---- let the paint run
  const strokes = new Map(); for (const l of doc.layers) for (const it of l.items) if (it._stroke) { strokes.set(it.id, it._stroke); delete it._stroke; }
  const store = createStore(); store.load(normalizeDoc(doc), paint);
  const P = initPaint({ store, status() {}, requestRender() {} });
  for (const [k, [x0, x1, y, size, color]] of strokes) {
    P.begin(k, { mode: 'paint', size, flow: .55, scatter: .12, grain: .5, color }, x0, y, 1);
    for (let i = 1; i <= 16; i++) P.move(x0 + (x1 - x0) * i / 16, y + J(3), .75 + .25 * rnd(), 1 / 60); P.end();
  }
  P.advance(4); P.dry(null);
  return { doc: store.doc, paint: store.paint };
}
