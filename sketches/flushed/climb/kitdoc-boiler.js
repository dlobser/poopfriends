// The Boiler Room's kit as a clayCraft document (dev/make-kit.mjs boiler writes it to kit-boiler.claycraft). The same layers, boxes and kinds of piece as
// the other kits (kitdoc.js, CONTRACT.md R3.8 and R8.2), made with the same tools; another place: the boiler house in the cellar. A warm brick wall, sooty
// toward the top of each panel, riveted iron and brass, copper gone green, cream gauges with red needles, fire behind everything. New kinds of box:
// `catwalk` (a very long ledge: the game slides it into the side wall, so one length does for many), `tank` (platforms like the others: a round-ended
// boiler), `hotpipe` (a straight run of pipe, all of it Hot pipe), `furnace` and `flue` (Iron: the boss's room). The last three keep their own material.
import { newLight } from '../../../claycraft/js/core/doc.js';
import { rectPath, ellipsePath, transformPath } from '../../../claycraft/js/geom/path.js';
import { studio, platforms, boxed, fire, W, PW, PH, CX, CY, YARD } from './kitdoc.js';

const FARS = 4;
/** a colour between two others, all '#rrggbb' */
const blend = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// clayCraft tells 255 pairs of material and colour apart in one document, so the bricks come in a few shades each, not one for every brick
const SHADES = ['#93503f', '#8c4a3a', '#985a4e', '#84473d', '#9c6557'].map(c => [0, .18, .36, .54, .72].map(t => blend(c, '#4a3032', t))), SHELF = [0, .25, .5, .75, 1].map(t => blend('#d0714f', '#a34c39', t)), ARCH = [0, .3, .6].map(t => blend('#c67458', '#8f4a3e', t));

export function buildBoilerKit() {
  const T = studio(6203, 'Flushed: the Boiler Room', '#5a2f28'), { rnd, J, pick, slab, port, blob, curve, run, region, doc, mat, layer, out, tube, box, farPipe, hangLamp } = T;
  Object.assign(doc.render.ambient, { color: '#f0d6c4', power: .22 });
  // ---- the wall and what is on it
  mat('wall', 'Wall mortar', '#6c4640', 'clay', { color2: '#523534', prints: .7, lumps: .6, mottle: .5 });
  mat('brick', 'Wall brick', '#a85b45', 'clay', { color2: '#8a4538', prints: .75, lumps: .6, mottle: .45, rough: .9 });
  mat('soot', 'Soot', '#4a3334', 'matte', { color2: '#6a4640', mottle: .5, lumps: .5 });
  mat('navy', 'Navy iron', '#2f3b50', 'clay', { color2: '#222b3c', prints: .3, lumps: .3, rough: .45, spec: .5, coat: .15, mottle: .3 });
  mat('navyp', 'Navy iron, worn', '#4d5d78', 'clay', { color2: '#34425a', prints: .35, lumps: .35, rough: .5, spec: .45, mottle: .4 });
  mat('copper', 'Copper clay', '#c8703f', 'clay', { color2: '#a4532e', prints: .3, lumps: .3, rough: .36, spec: .6, coat: .3, mottle: .35 });
  mat('brass', 'Brass clay', '#dda544', 'clay', { color2: '#b98230', prints: .25, lumps: .25, rough: .34, spec: .6, coat: .3, mottle: .3 });
  mat('verd', 'Verdigris', '#6fae98', 'clay', { color2: '#4b8a7c', prints: .4, lumps: .5, rough: .7, mottle: .55 });
  mat('terra', 'Terracotta', '#c9694a', 'clay', { color2: '#a94f3a', prints: .6, lumps: .5, mottle: .4 });
  mat('cream', 'Cream enamel', '#f1e6cc', 'shiny', { lumps: .14 });
  mat('stone', 'Limestone', '#e3cfae', 'clay', { color2: '#c4a784', prints: .6, lumps: .45, mottle: .3 });
  mat('red', 'Signal red', '#d8402f', 'plastic', { lumps: .2 });
  mat('ink', 'Black', '#1d171b', 'clay', { prints: .2 });
  // what keeps its own name in the game
  mat('hot', 'Hot pipe', '#a4543a', 'clay', { color2: '#8a4434', prints: .25, lumps: .4, rough: .5, spec: .4, mottle: .4 });
  mat('cold', 'Cold pipe', '#a4543a', 'clay', { color2: '#8a4434', prints: .25, lumps: .4, rough: .5, spec: .4, mottle: .4 });
  mat('iron', 'Iron', '#3a465c', 'clay', { color2: '#28324a', prints: .35, lumps: .35, rough: .45, spec: .5, coat: .15, mottle: .35 });
  // food: as in the other kits
  mat('cheese', 'Food cheese', '#ffbf1f', 'matte', { color2: '#ffe48a' }); mat('pea', 'Food peas', '#6ccb2f', 'matte', { color2: '#b9ee6a' }); mat('corn', 'Food corn', '#ffe23b', 'matte', { color2: '#fff3a0' });
  mat('carrot', 'Food carrot', '#ff7420', 'plastic', { color2: '#ffb04a' }); mat('crust', 'Food crust', '#a4602a', 'shiny', { color2: '#e2b06c' }); mat('dough', 'Food dough', '#f3cf94', 'matte', { color2: '#fff0cf' });
  mat('sausage', 'Food sausage', '#d0453c', 'matte', { color2: '#f79a86' }); mat('icing', 'Food icing', '#ff66ad', 'matte', { color2: '#ffd0e6' }); mat('chip', 'Food chip', '#eeb23c', 'matte', { color2: '#ffe3a0' });
  // the distance
  mat('fdeep', 'Far deep', '#3e2326', 'clay', { prints: 0, lumps: .5 }); mat('fbrick', 'Far brick', '#8e4a3a', 'clay', { prints: 0, lumps: .6 }); mat('fnavy', 'Far navy', '#34435e', 'clay', { prints: 0 }); mat('fcop', 'Far copper', '#c4703e', 'clay', { prints: 0, spec: .5, rough: .4 });
  mat('fverd', 'Far verdigris', '#5f9f8c', 'clay', { prints: 0 }); mat('fbrass', 'Far brass', '#d9a24a', 'clay', { prints: 0, spec: .5, rough: .4 }); mat('fcream', 'Far cream', '#ecdcb8', 'clay', { prints: 0 }); mat('glow', 'Glow', '#ffb054', 'matte'); mat('mark', 'Marker', '#ffe14d', 'matte');
  // terrain without pictures: only the colours and the finish count. Ash is the soft filling, Coal the hard seams in it (both can be eaten)
  mat('a1', 'Ash grey', '#a89a94', 'matte', { color2: '#d8ccc2' }); mat('a2', 'Ash rose', '#b8958a', 'matte', { color2: '#e2c6b8' }); mat('a3', 'Ash blue', '#8f94a4', 'matte', { color2: '#c6c8d2' });
  mat('c1', 'Coal black', '#2b2830', 'shiny', { color2: '#4b4554' }); mat('c2', 'Coal brown', '#352a2b', 'shiny', { color2: '#5c4740' });
  mat('s1', 'Soft clay brick dust', '#c07a5c', 'clay', { color2: '#eab795' }); mat('s2', 'Soft clay cinder', '#8a7a78', 'clay', { color2: '#bdaaa4' }); mat('s3', 'Soft clay sand', '#cfa877', 'clay', { color2: '#f0dab0' });
  mat('t1', 'Tough clay clinker', '#40343a', 'plastic', { color2: '#6a5458' });
  mat('h1', 'Hanging clay scale', '#5d9484', 'clay', { color2: '#a4ccb8' }); mat('h2', 'Hanging clay rust', '#a3553a', 'clay', { color2: '#e0a070' }); mat('h3', 'Hanging clay slate', '#56607a', 'clay', { color2: '#98a2b8' });
  mat('w1', 'Side wall navy', '#2b3548', 'clay', { color2: '#56637e' }); mat('w2', 'Side wall brick', '#7c3f33', 'clay', { color2: '#b06a54' }); mat('w3', 'Side wall sooty brick', '#53302f', 'clay', { color2: '#8a5248' }); mat('w4', 'Side wall copper', '#94573a', 'clay', { color2: '#c98a5c' });
  mat('fl', 'Floor iron plate', '#5b6274', 'clay', { color2: '#3f4557' });

  // ---- shapes of this place
  const rivet = (l, x, y, r = 4.5, m = 'brass', h = 4) => out(l, 'Rivet', m, x, y, ellipsePath(r), h);
  const gauge = (l, x, y, s, turn, rim = 'brass', d = 1, needle = 'red') => {
    out(l, 'Gauge', rim, x, y, ellipsePath(46 * s), 14 * d); out(l, 'Dial', d > 1 ? 'fcream' : 'cream', x, y, ellipsePath(36 * s), 3 * d);
    for (let k = 0; k < 7; k++) { const a = (k - 3) * 40 / 57.3; out(l, 'Tick', 'ink', x + Math.sin(a) * 28 * s, y - Math.cos(a) * 28 * s, ellipsePath(2.7 * s), 2); }
    const a = turn / 57.3; out(l, 'Needle', needle, x + Math.sin(a) * 11 * s, y - Math.cos(a) * 11 * s, rectPath(5.5 * s, 34 * s, 2), 4 * d, { rot: turn }); out(l, 'Pin', 'ink', x, y, ellipsePath(5 * s), 5 * d);
  };
  const wheel = (l, x, y, r, m, hub, d = 1) => { for (let k = 0; k < 3; k++) out(l, 'Spoke', m, x, y, rectPath(r * 1.7, r * .15, r * .07), 10 * d, { rot: k * 60 + 14 }); out(l, 'Wheel', m, x, y, [ellipsePath(r), ellipsePath(r * .76)], 16 * d); out(l, 'Hub', hub, x, y, ellipsePath(r * .24), 15 * d); };
  /** links of a chain from (x, y) down */
  const chain = (l, m, x, y, len, s = 1) => { for (let k = 0, h = 26 * s; k * h * .74 < len; k++) out(l, 'Link', m, x + J(1.5), y + k * h * .74, k % 2 ? rectPath(6 * s, h, 3 * s) : [ellipsePath(9 * s, h * .56), ellipsePath(4 * s, h * .34)], 7 * s); };
  const ladder = (l, m, x, y0, y1, w, s = 1) => { for (const k of [-1, 1]) out(l, 'Rail', m, x + k * w / 2, (y0 + y1) / 2, rectPath(9 * s, y1 - y0, 4), 9 * s); for (let y = y0 + 22 * s; y < y1 - 8; y += 34 * s) out(l, 'Rung', m, x, y, rectPath(w, 8 * s, 4), 7 * s); };
  /** a heap of lumps */
  const heap = (l, m, x, y, w, h, d = 1, n = 22) => { out(l, 'Heap', m, x, y, curve([[-w / 2, 0], [-w * .32, -h * .5], [-w * .1, -h * .95], [w * .12, -h], [w * .34, -h * .45], [w / 2, 0], [0, h * .1]], true), 20 * d); for (let k = 0; k < n; k++) { const u = rnd() * 2 - 1, t = rnd(), r = (9 + 9 * rnd()) * (w > 260 ? 1.5 : 1); out(l, 'Lump', m, x + u * w * .44, y - t * h * (1 - Math.abs(u) ** 1.4) * .92, blob(r, r * .82, 6, .2), 12 * d); } };
  /** a boiler lying on its side: round ends, two bands, rivets. (x, y) = the middle of its top */
  function boiler(l, x, y, w, h, m, band, o = {}) {
    const { d = 1, riv = 'brass', foot = null } = o, r = h * .42, e = 9;
    if (foot) for (const k of [-1, 1]) out(l, 'Foot', foot, x + k * w * .29, y + h - 11, rectPath(46, 28, 6), 12 * d);
    const p = curve([[-w / 2, h * .5], [-w / 2 + r * .3, r * .42], [-w / 2 + r, e * .3], [-w / 4, 0], [0, 0], [w / 4, 0], [w / 2 - r, e * .3], [w / 2 - r * .3, r * .42], [w / 2, h * .5], [w / 2 - r * .3, h - r * .42], [w / 2 - r, h - 2], [0, h], [-w / 2 + r, h - 2], [-w / 2 + r * .3, h - r * .42]], true); for (const i of [3, 4, 5]) p.nodes[i].iy = p.nodes[i].oy = 0;
    out(l, 'Boiler', m, x, y, p, 34 * d, { bevel: Math.min(30, h * .3) });
    for (const k of [-1, 1]) { const u = k * (w / 2 - r * 1.05); out(l, 'Band', band, x + u, y + h / 2 + 1, rectPath(16, h - 5, 7), 9 * d, { bevel: 6 }); for (let q = 0; q < Math.max(3, h / 24 | 0); q++) rivet(l, x + u, y + 12 + (h - 24) * q / (Math.max(3, h / 24 | 0) - 1), 3.6, riv, 4 * d); }
  }

  /** a ring of bricks standing on end round an opening made with port(w, h, r) */
  function archOf(l, x, y, w, h, r) {
    const e = 2 / (2.2 + 2.6 * (1 - Math.min(1, r / (Math.min(w, h) / 2)))), k = w / h > 1.8 || h / w > 1.8 ? e * .72 : e, at = a => [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** k * w / 2, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** k * h / 2], P = Array.from({ length: 721 }, (_, i) => at(i / 720 * Math.PI * 2)); let total = 0; const S = P.map((p, i) => total += i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), n = Math.round(total / 39);
    for (let q = 0; q < n; q++) { const i = Math.max(4, Math.min(716, S.findIndex(v => v >= (q + .5) / n * total))), [a, b] = [P[i - 4], P[i + 4]]; out(l, 'Arch brick', 'terra', x + P[i][0], y + P[i][1], rectPath(total / n - 5, 46, 8), 11, { rot: Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3 + J(2), color: pick(ARCH), bevel: 7 }); }
  }

  // ---- far panels: upright things at the same places in every panel of a layer, so that any panel fits under any other
  const stack = (l, x, y0, y1, w, m, band) => { tube(l, 'Stack', m, curve([[x, y0], [x, y1]]), w, 70, { caps: 'flat' }); for (let y = y0 + 120; y < y1 - 60; y += 170) { out(l, 'Hoop', band, x, y, rectPath(w * 1.06, 18, 7), 22); } };
  const fireDoor = (l, x, y, s) => { out(l, 'Door frame', 'fnavy', x, y, port(150 * s, 116 * s, 40 * s), 40); out(l, 'glow fire', 'glow', x, y, port(108 * s, 76 * s, 26 * s), 8, { color: '#ff7a24' }); for (const k of [-1, 0, 1]) out(l, 'Grate bar', 'fnavy', x + k * 30 * s, y, rectPath(8 * s, 80 * s, 3), 14); };
  {
    const l = layer('far 0.2 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c), P = (...p) => p.map(q => [X + q[0], Y + q[1]]); box('far 0.2', X, Y, X + PW, Y + PH);
      out(l, 'Back sheet', 'fdeep', X + PW / 2, Y + PH / 2, rectPath(PW + 40, PH + 40), 4, { bevel: 2, color: '#5e2f28' });
      for (const [x, w] of [[110, 180], [1170, 180]]) stack(l, X + x, Y - 20, Y + PH + 20, w, 'fbrick', 'fnavy'); for (const x of [430, 850]) farPipe(l, 'fcop', P([x, -20], [x, PH + 20]), 84, 60, 20, 'fbrass');
      if (c === 0) { boiler(l, X + 640, Y + 180, 560, 300, 'fnavy', 'fcop', { d: 2.2, riv: 'fbrass' }); fireDoor(l, X + 640, Y + 336, 1.5); }
      if (c === 1) { farPipe(l, 'fverd', P([-16, 230], [640, 230], [640, 470], [1296, 470]), 104, 60, 90, 'fbrass'); gauge(l, X + 960, Y + 240, 2.3, -50, 'fbrass', 2); }
      if (c === 2) { boiler(l, X + 330, Y + 300, 440, 230, 'fcop', 'fnavy', { d: 2.2, riv: 'fbrass' }); fireDoor(l, X + 330, Y + 420, 1.1); wheel(l, X + 920, Y + 280, 150, 'fverd', 'fbrass', 2); }
      if (c === 3) { for (const x of [300, 640, 980]) { out(l, 'Arch', 'fbrick', X + x, Y + 390, [port(310, 420, 130), port(230, 340, 96)], 44); out(l, 'glow arch', 'glow', X + x, Y + 440, port(200, 230, 90), 4, { color: '#a83c12' }); } }
      for (let i = 0; i < 26; i++) out(l, 'glow spark', 'glow', X + 40 + rnd() * 1200, Y + 60 + rnd() * (PH - 120), ellipsePath(3 + rnd() * 5), 4, { color: pick(['#ffb054', '#ff8a3a', '#ffd79a', '#ff6a2a']) });
    }
  }
  {
    const l = layer('far 0.4 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c), P = (...p) => p.map(q => [X + q[0], Y + q[1]]); box('far 0.4', X, Y, X + PW, Y + PH);
      for (const x of [290, 1000]) farPipe(l, 'fverd', P([x, -20], [x, PH + 20]), 64, 50, 20, 'fbrass');
      if (c === 0) { farPipe(l, 'fcop', P([-16, 480], [600, 480], [600, 170], [1296, 170]), 78, 56, 90, 'fbrass'); gauge(l, X + 820, Y + 400, 1.5, 40, 'fbrass', 2); }
      if (c === 1) { boiler(l, X + 640, Y + 260, 380, 180, 'fbrick', 'fnavy', { d: 2, riv: 'fbrass' }); fireDoor(l, X + 640, Y + 350, .85); chain(l, 'fnavy', X + 500, Y - 20, 270, 1.6); chain(l, 'fnavy', X + 780, Y - 20, 270, 1.6); }
      if (c === 2) { farPipe(l, 'fcop', P([1296, 140], [640, 140], [640, 520], [-16, 520]), 74, 54, 90, 'fbrass'); wheel(l, X + 1140, Y + 380, 90, 'fcop', 'fbrass', 2); }
      if (c === 3) { ladder(l, 'fnavy', X + 640, Y - 20, Y + PH + 20, 90, 1.7); gauge(l, X + 440, Y + 250, 1.4, -80, 'fbrass', 2); gauge(l, X + 840, Y + 410, 1.2, 70, 'fcop', 2); }
      for (const [x, y] of [[[480, 330], [1130, 420]], [[170, 300], [1130, 480]], [[460, 250], [850, 300]], [[150, 430], [1140, 260]]][c]) hangLamp(l, X + x, Y - 10, Y + y, 1.3, 'fnavy');
      for (let i = 0; i < 9; i++) out(l, 'glow spark', 'glow', X + 60 + rnd() * 1160, Y + 60 + rnd() * (PH - 120), ellipsePath(3.5 + rnd() * 4), 4, { color: pick(['#ffb054', '#ff8a3a', '#ffd79a']) });
    }
  }
  {
    const l = layer('far 0.65 coarse'), G = [[[-10, 330, 420], [860, 1290, 250]], [[500, 900, 400], [980, 1290, 520]], [[180, 640, 470], [930, 1290, 300]], [[-10, 380, 280], [620, 1100, 450]]];
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c), P = (...p) => p.map(q => [X + q[0], Y + q[1]]); box('far 0.65', X, Y, X + PW, Y + PH);
      farPipe(l, 'fcop', P([150, -20], [150, PH + 20]), 50, 44, 20, 'fbrass'); farPipe(l, 'fcop', P([1130, -20], [1130, PH + 20]), 50, 44, 20, 'fbrass');
      for (const [i, [x0, x1, y]] of G[c].entries()) {
        const m = X + (x0 + x1) / 2, w = x1 - x0; out(l, 'Gallery', 'fnavy', m, Y + y, slab(w, 26, { r: 8, wob: 2 }), 40); for (let x = x0 + 26; x < x1 - 10; x += 62) out(l, 'Post', 'fnavy', X + x, Y + y - 34, rectPath(8, 70, 4), 20); out(l, 'Handrail', 'fbrass', m, Y + y - 66, rectPath(w - 14, 9, 4), 24);
        hangLamp(l, X + x0 + w * (.3 + .4 * rnd()), Y + y + 24, Y + y + 116 + J(16), 1.3, pick(['fnavy', 'fverd'])); if ((i + c) % 2) heap(l, 'fdeep', m + w * .2, Y + y, 150, 54, 2, 10);
      }
      const [a, y, n] = [[640, -20, 190], [330, -20, 240], [760, -20, 210], [480, -20, 170]][c]; chain(l, 'fdeep', X + a, Y + y, n, 1.5); chain(l, 'fdeep', X + a + 60, Y + y, n * .6, 1.5);
    }
  }

  // ---- wall panels: courses of hand-cut brick on a sheet of mortar, sooty toward the top; openings through to the distance in iron frames or brick arches
  {
    const l = layer('wall', { z: 60 }), PANELS = [   // windows (cx cy w h r frame, 'arch' = a ring of bricks), pipes (material width points collar), props
      { win: [[340, 340, 380, 240, 110, 'navy']], pipe: [['copper', 38, [[840, 660], [840, 330], [1290, 330]], 'brass']], put: [['gauge', 840, 490, 'brass', 1.1, -40], ['gauge', 1090, 330, 'brass', .9, 60], ['plate', 1100, 540, 'navyp', 1]] },
      { win: [[900, 340, 460, 300, 128, 'arch']], pipe: [['verd', 36, [[170, 60], [170, 660]], 'brass']], put: [['hatch', 420, 380, 'navy', 1], ['gauge', 170, 300, 'copper', 1, 20], ['chain', 560, 40, 'navyp', 1]] },
      { win: [[1050, 380, 230, 230, 115, 'copper'], [240, 340, 230, 230, 115, 'copper']], pipe: [], put: [['ladder', 640, 60, 'navyp', 1], ['plate', 850, 250, 'navyp', .8], ['bottles', 440, 560, 'verd', 1]] },
      { win: [[400, 350, 540, 260, 118, 'navy']], pipe: [['verd', 32, [[1290, 200], [900, 200], [900, 660]], 'brass']], put: [['shovel', 1110, 440, 'copper', 1], ['gauge', 900, 400, 'brass', 1, -70], ['chain', 780, 40, 'navyp', .9]] },
      { win: [[660, 350, 300, 320, 140, 'arch']], pipe: [['copper', 36, [[-10, 300], [420, 300]], 'brass'], ['copper', 36, [[1290, 300], [900, 300]], 'brass']], put: [['gauge', 210, 300, 'brass', 1.15, 30], ['hatch', 1080, 500, 'navy', .85], ['plate', 240, 510, 'navyp', .9]] },
      { win: [[250, 370, 300, 260, 116, 'arch'], [980, 320, 420, 230, 108, 'navy']], pipe: [['copper', 30, [[610, 60], [610, 660]], 'verd']], put: [['gauge', 610, 250, 'brass', 1, 0], ['bottles', 1030, 570, 'copper', .9], ['chain', 700, 40, 'navyp', .8]] },
      { win: [[1010, 340, 360, 280, 130, 'copper']], pipe: [['verd', 36, [[600, 60], [600, 420], [-10, 420]], 'brass']], put: [['hatch', 280, 250, 'navy', .95], ['gauge', 380, 420, 'copper', .95, 50], ['plate', 720, 560, 'navyp', .8]] },
      { win: [[640, 360, 620, 250, 112, 'arch']], pipe: [['copper', 28, [[160, 60], [160, 660]], 'verd'], ['copper', 28, [[212, 60], [212, 660]], 'verd']], put: [['gauge', 186, 330, 'brass', 1.2, -20], ['shovel', 1130, 400, 'verd', .95]] },
      { win: [[220, 330, 220, 220, 110, 'navy'], [540, 390, 220, 220, 110, 'navy']], pipe: [['verd', 32, [[790, 660], [790, 60]], 'brass'], ['copper', 32, [[1290, 470], [860, 470]], 'brass']], put: [['ladder', 1080, 60, 'navyp', .9], ['gauge', 790, 270, 'brass', 1, 80], ['plate', 930, 230, 'navyp', .7]] },
    ];
    const PUT = {
      gauge(x, y, m, s, turn) { gauge(l, x, y, s, turn, m); },
      plate(x, y, m, s) { out(l, 'Iron plate', m, x, y, slab(190 * s, 120 * s, { r: 12, wob: 3 }), 8, { bevel: 6 }); for (const a of [-1, 0, 1]) for (const b of [0, 1]) rivet(l, x + a * 76 * s, y + (16 + b * 88) * s, 5 * s, 'brass', 5); },
      hatch(x, y, m, s) { out(l, 'Hatch', m, x, y, port(180 * s, 150 * s, 40 * s), 14); out(l, 'Hatch door', 'navyp', x, y, port(140 * s, 110 * s, 30 * s), 8); for (const k of [-1, 0, 1]) out(l, 'Slit', 'ink', x, y + (k * 24 - 4) * s, rectPath(84 * s, 9 * s, 4), 3, { color: '#c4541c' }); out(l, 'Handle', 'brass', x + 56 * s, y + 6 * s, rectPath(12 * s, 46 * s, 6), 12); for (const k of [-1, 1]) out(l, 'Hinge', 'brass', x - 78 * s, y + k * 38 * s, rectPath(26 * s, 14 * s, 5), 12); },
      chain(x, y, m, s) { chain(l, m, x, y, 210 * s, s); out(l, 'Hook', 'brass', x, y + 236 * s, curve([[-6 * s, -14 * s], [7 * s, -14 * s], [9 * s, 8 * s], [-4 * s, 24 * s], [-22 * s, 12 * s], [-20 * s, 2 * s], [-6 * s, 10 * s]], true), 10); },
      ladder(x, y, m, s) { ladder(l, m, x, y - 10, y + 616, 76 * s, s); },
      bottles(x, y, m, s) { out(l, 'Shelf', 'navy', x, y, slab(230 * s, 20, { r: 7 }), 16); for (const [k, c, h] of [[-74, m, 92], [-24, 'brass', 70], [24, m, 84], [72, 'terra', 62]]) { out(l, 'Flask', c, x + k * s, y - h * s * .5 + 2, curve([[-18 * s, h * .5 * s], [-20 * s, -h * .1 * s], [-9 * s, -h * .38 * s], [-8 * s, -h * .5 * s], [8 * s, -h * .5 * s], [9 * s, -h * .38 * s], [20 * s, -h * .1 * s], [18 * s, h * .5 * s]], true), 14); out(l, 'Cap', 'cream', x + k * s, y - h * s + 1, rectPath(22 * s, 10 * s, 4), 12); } },
      shovel(x, y, m, s) { out(l, 'Peg', 'brass', x, y - 128 * s, rectPath(74 * s, 13 * s, 6), 12); out(l, 'Shaft', 'terra', x, y - 30 * s, rectPath(13 * s, 210 * s, 6), 10); out(l, 'Grip', 'terra', x, y - 142 * s, [ellipsePath(24 * s, 18 * s), ellipsePath(13 * s, 8 * s)], 10); out(l, 'Blade', m, x, y + 108 * s, curve([[-42 * s, -46 * s], [0, -52 * s], [42 * s, -46 * s], [40 * s, 22 * s], [0, 52 * s], [-40 * s, 22 * s]], true), 13); out(l, 'Rib', 'navy', x, y + 84 * s, rectPath(11 * s, 52 * s, 5), 6); },
    };
    const each = f => PANELS.forEach((p, c) => f(p, CX(c), CY(c), c));
    each((p, X, Y, c) => {
      box('wall', X, Y, X + PW, Y + PH); const a = rnd() * 6, top = x => Y + 26 + 12 * Math.sin((x - X) * .006 + a) + 7 * Math.sin((x - X) * .021 + a * 2); out(l, 'Sheet', 'wall', 0, 0, region(X - 30, X + PW + 30, top, () => Y + PH + 24, 110), 6, { bevel: 9 });
      // the bricks: every other course shifted by half a brick; none where an opening will be, none that would stand out over the wavy top edge
      const bw = 128, bh = 50; for (let j = 0; j < 12; j++) for (let i = -1; i < 11; i++) {
        const x = i * bw + (j & 1 ? bw / 2 : 0) + 18, y = 84 + j * (bh + 2); if (x < -20 || x > PW + 20 || y > PH + 10) continue; if (p.win.some(([cx, cy, w, h]) => Math.abs(x - cx) < w / 2 - 40 && Math.abs(y - cy) < h / 2 - 10) || rnd() < .06) continue;
        const dark = Math.max(0, 1 - (y - 60) / 300) ** 1.2 * 3.8, col = pick(SHADES)[Math.max(0, Math.min(4, Math.round(dark + J(.5))))]; out(l, 'Brick', 'brick', X + x + J(2), Y + y + J(1.5), rectPath(bw - 11 + J(3), bh - 8 + J(2), 9), 5 + J(1), { rot: J(.7), color: col, bevel: 5 });
      }
    });
    each((p, X, Y) => { for (const [cx, cy, w, h, r, m] of p.win) { const q = port(w, h, r); (p.cut ||= []).push(q); if (m === 'arch') archOf(l, X + cx, Y + cy, w + 40, h + 40, r + 20); out(l, 'Opening', 'wall', X + cx, Y + cy, q, 60, { op: 'subtract', bevel: 5 }); } });
    each((p, X, Y) => {
      p.win.forEach(([cx, cy, w, h, , m], i) => { if (m === 'arch') return; const e = 36; out(l, 'Frame', m, X + cx, Y + cy, [transformPath(p.cut[i], [(w + e) / w, 0, 0, (h + e) / h, 0, 0]), p.cut[i]], 12); const n = Math.round((w + h) / 60); for (let k = 0; k < n; k++) { const a = (k + .5) / n * 6.283, C = Math.cos(a), S = Math.sin(a), q = 2 / 2.6; rivet(l, X + cx + Math.sign(C) * Math.abs(C) ** q * (w / 2 + 9), Y + cy + Math.sign(S) * Math.abs(S) ** q * (h / 2 + 9), 4.5, m === 'copper' ? 'brass' : 'copper', 4); } });
      for (const [m, w, pts, cm] of p.pipe) {
        const q = pts.map(a => [X + a[0], Y + (a[1] === 660 ? 676 : a[1])]); tube(l, 'Pipe', m, run(q, 52), w, w * .46, { caps: 'flat' });
        for (let k = 0; k < q.length - 1; k++) { const [a, b] = [q[k], q[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), up = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]); for (let d = 84; d < L - 30; d += 190 + J(30)) out(l, 'Collar', cm, a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L, up ? rectPath(w * 1.4, 18, 7) : rectPath(18, w * 1.4, 7), 8, { bevel: 6 }); }
        for (const [e, f] of [[q[0], q[1]], [q[q.length - 1], q[q.length - 2]]]) if (e[0] > X && e[0] < X + PW && e[1] < Y + PH) { const up = Math.abs(e[1] - f[1]) > Math.abs(e[0] - f[0]); out(l, 'Flange', cm, e[0], e[1], up ? rectPath(w * 1.8, 26, 10) : rectPath(26, w * 1.8, 10), 10, { bevel: 8 }); }
      }
      for (const [k, x, y, m, s, turn] of p.put) PUT[k](X + x, Y + y, m, s, turn);
    });
  }

  // ---- platform pieces: riveted iron with a brass or copper edge, brick shelves under a slab of limestone. The bright edge is what he stands on
  const calm = (p, ...at) => { for (const i of at) for (const k of ['ix', 'iy', 'ox', 'oy']) p.nodes[i][k] *= .3; return p; };      // no overshoot at the corners
  const caps = {      // a plain lip, a little uneven: metal and stone do not run
    flat(w, lo, hi) { const h = Math.max(10, hi * .72), n = [[-w / 2 + 6, 0], [-w / 4, 0], [0, 0], [w / 4, 0], [w / 2 - 6, 0], [w / 2, 6], [w / 2 - 1, h - 3]], k = Math.max(3, Math.round(w / 60)); for (let i = 0; i <= k; i++) n.push([w / 2 - 7 - (w - 14) * i / k, h + J(1.3)]); n.push([-w / 2 + 1, h - 3], [-w / 2, 6]); const p = calm(curve(n, true), 0, 4); for (let i = 0; i < 5; i++) p.nodes[i].iy = p.nodes[i].oy = 0; return p; },
    on(w, f, lo, hi) { const x = w / 2, h = Math.max(10, hi * .75), n = Math.max(4, Math.round(w / 40)), a = []; for (let i = 0; i <= n; i++) { const u = -x + 6 + (w - 12) * i / n; a.push([u, f(u)]); } for (let i = n; i >= 0; i--) { const u = -x + 6 + (w - 12) * i / n; a.push([u, f(u) + h + J(1.3)]); } return calm(curve(a, true), 0, n, n + 1, 2 * n + 1); },
  };
  const front = (l, style, x, y, w) => {      // the front of a flat ledge under its lip: rivets, or a course of bricks
    if (style === 'brick') { const n = Math.max(2, Math.round(w / 46)), s = (w - 10) / n; for (let i = 0; i < n; i++) out(l, 'Brick', 'terra', x - w / 2 + 5 + s * (i + .5), y + 23, rectPath(s - 5, 15, 5), 5, { color: pick(SHELF) }); return; }
    const n = Math.max(2, Math.round(w / 48)), s = (w - 30) / (n - 1); for (let i = 0; i < n; i++) rivet(l, x - w / 2 + 15 + s * i, y + 22, 4.6, style === 'iron' ? 'copper' : 'cream', 5);
  };
  const bottom = platforms(T, {
    LOOK: { iron: ['navyp', 'brass'], brick: ['terra', 'stone'], copper: ['copper', 'verd'] }, bowls: ['iron', 'brick', 'copper'], stones: ['brick', 'iron'], caps,
    trim(kind, style, x, y, w, h) {
      const l = T.doc.layers.at(-1); if (kind === 'ledge') return front(l, style, x, y, w);
      if (style === 'brick') { for (let j = 0, q = y + 26; q < y + h - 10; j++, q += 20) for (const k of j & 1 ? [-.5, .5] : [-1, 0, 1]) { const bw = (w - 8) / (j & 1 ? 2 : 3); out(l, 'Brick', 'terra', x + k * bw, q + 8, rectPath(bw - 5, 16, 5), 5, { color: pick(SHELF) }); } } else { for (const a of [-1, 1]) for (const b of [30, h - 14]) rivet(l, x + a * (w / 2 - 14), y + b, 4.6, style === 'iron' ? 'copper' : 'cream', 5); if (h < 100 && w > 100) gauge(l, x, y + h * .6, .42, -30); }
    },
    more(place, l) {
      const lay = (style, a, b, x, y, w) => { out(l, 'Body', a, x, y, slab(w + 8, 34, { r: 10, wob: 2 }), 22, { bevel: 11 }); out(l, 'Lip', b, x, y, caps.flat(w - 4, 8, 17), 6, { bevel: 5 }); front(l, style, x, y, w); };
      for (const w of [1040, 720]) for (const [s, a, b] of [['iron', 'navyp', 'brass'], ['brick', 'terra', 'stone'], ['copper', 'copper', 'verd']]) place('catwalk', w, 12, 60, (x, y) => { lay(s, a, b, x, y, w); });
      for (const [w, h] of [[176, 76], [232, 80], [330, 148], [260, 116]]) for (const [m, band, riv] of [['copper', 'navy', 'brass'], ['navyp', 'brass', 'copper'], ['verd', 'copper', 'brass']]) place('tank', w, 12, h + 12, (x, y) => { boiler(l, x, y, w, h, m, band, { riv, foot: h < 100 ? 'navy' : null }); if (h > 100) { gauge(l, x, y + h * .5, h / 170, pick([-60, 30, 75])); out(l, 'Weld', band, x - w * .17, y + h / 2 + 1, rectPath(5, h - 12, 2), 4); out(l, 'Weld', band, x + w * .17, y + h / 2 + 1, rectPath(5, h - 12, 2), 4); } else { out(l, 'Porthole', band, x, y + h * .5, [ellipsePath(17), ellipsePath(10)], 6); } });
      // a run of hot pipe: everything on it is Hot pipe, only the shades differ
      for (const w of [64, 132, 216, 320]) place('hotpipe', w, 12, 44, (x, y) => { out(l, 'Hot pipe', 'hot', x, y + 4, slab(w - 8, 24, { r: 8, wob: 1 }), 24, { bevel: 12 }); for (const k of [-1, 1]) out(l, 'Hot flange', 'hot', x + k * (w / 2 - 8), y, slab(15, 32, { r: 5, wob: 1 }), 30, { color: '#7e4236', bevel: 6 }); if (w > 130) for (let k = 1, n = Math.round(w / 90); k < n; k++) out(l, 'Hot collar', 'hot', x - w / 2 + w * k / n, y + 1, slab(13, 30, { r: 5, wob: 1 }), 28, { color: '#8a4838', bevel: 5 }); });
      // the boss's room: the furnace with its shoulders and the flue out of its top (the line = the mouth of the flue), and the stub of a flue out of a side wall
      place('furnace', 320, 12, 316, (x, y) => {
        out(l, 'Flue', 'iron', x, y, slab(96, 92, { r: 8, wob: 1 }), 26, { bevel: 14 }); out(l, 'Flue ring', 'brass', x, y, slab(96, 16, { r: 5, wob: 1 }), 30, { bevel: 5 });
        out(l, 'Shoulders', 'iron', x, y + 228, slab(320, 76, { r: 12, wob: 1, rb: 6 }), 24, { bevel: 12 }); out(l, 'Firebox', 'iron', x, y + 76, slab(232, 228, { r: 20, wob: 1, rb: 8 }), 34, { bevel: 18 });
        out(l, 'Mantel', 'brass', x, y + 76, caps.flat(226, 10, 22), 8, { bevel: 6 }); for (const k of [-1, 1]) out(l, 'Step', 'copper', x + k * 138, y + 228, caps.flat(40, 9, 18), 7, { bevel: 5 }); for (let k = 0; k < 6; k++) rivet(l, x - 95 + 38 * k, y + 108, 5, 'copper', 5); for (const a of [-1, 1]) { for (const b of [150, 190, 230, 268]) rivet(l, x + a * 104, y + b, 5, 'copper', 5); rivet(l, x + a * 138, y + 268, 5, 'brass', 5); }
        out(l, 'Door seat', 'iron', x, y + 224, port(156, 134, 40), 8, { color: '#222a3a' }); out(l, 'Ash lip', 'brass', x, y + 290, rectPath(150, 12, 5), 12);
      });
      place('flue', 64, 12, 108, (x, y) => { out(l, 'Flue', 'iron', x, y, slab(64, 96, { r: 6, wob: 1 }), 26, { bevel: 16 }); out(l, 'Flue ring', 'brass', x + 23, y, slab(18, 96, { r: 6, wob: 1 }), 30, { bevel: 6 }); for (const k of [20, 48, 76]) rivet(l, x + 2, y + k, 4.5, 'copper', 4); });
    },
  });

  // ---- in front of everything, out of focus
  {
    const l = layer('front 1.3'), Y = bottom + 40; let x = 40; const put = (w, f) => { f(x + w / 2, Y + 200); x += w + 40; };
    put(170, (a, b) => tube(l, 'left pipe', 'copper', run([[a - 80, b + 170], [a + 44, b + 170], [a + 44, b - 170], [a - 80, b - 170]], 70), 66, 50)); put(140, (a, b) => tube(l, 'right cable', 'navy', curve([[a + 60, b - 180], [a - 34, b - 90], [a - 56, b + 20], [a - 30, b + 120], [a + 60, b + 180]]), 26, 24));
    put(200, (a, b) => out(l, 'right wheel', 'verd', a, b, [ellipsePath(94), ellipsePath(68), transformPath(rectPath(150, 18, 6), [1, 0, 0, 1, 0, 0])], 40)); put(180, (a, b) => out(l, 'left coal', 'soot', a, b, curve([[-86, 90], [-70, 10], [-30, -40], [10, -84], [56, -40], [84, 30], [88, 92], [0, 104]], true), 60));
    put(190, (a, b) => tube(l, 'right pipe', 'verd', run([[a + 90, b + 180], [a - 46, b + 180], [a - 46, b - 180], [a + 90, b - 180]], 74), 62, 48)); put(120, (a, b) => out(l, 'left plate', 'navy', a, b, rectPath(110, 280, 14), 40));
    put(120, (a, b) => tube(l, 'left cable', 'soot', curve([[a - 40, b + 190], [a + 14, b + 80], [a + 34, b - 50], [a + 10, b - 150], [a - 40, b - 190]]), 28, 26)); put(180, (a, b) => out(l, 'right coal', 'soot', a, b, blob(84, 96, 7, .16), 60));
    put(170, (a, b) => tube(l, 'left pipe', 'navy', run([[a - 80, b + 180], [a + 40, b + 180], [a + 40, b - 180], [a - 80, b - 180]], 70), 64, 50)); put(170, (a, b) => out(l, 'right tank', 'copper', a, b, port(160, 260, 78), 60));
    put(190, (a, b) => out(l, 'left gauge', 'brass', a, b, [ellipsePath(92), ellipsePath(66)], 44)); put(120, (a, b) => out(l, 'right plate', 'navy', a, b, rectPath(104, 300, 14), 40));
    doc.canvas.h = Math.ceil((Y + 420) / 4) * 4; if (doc.canvas.h > 4096) throw new Error('the kit does not fit on one sheet: ' + doc.canvas.h);
  }
  boxed(T);

  // ---- light: a weak, warm sun, and fires in the distance
  doc.lights = [newLight('Fill sun', { id: 'L_sun', type: 'sun', x: W / 2 - 350, y: doc.canvas.h / 2 - 460, z: 820, color: '#ffe9d2', power: .34, size: 60, shadows: true })];
  for (let c = 0; c < FARS; c++) for (const [i, [x, y, color, power]] of [[330, 400, '#ff9a4c', .75], [930, 270, c % 2 ? '#ffd29a' : '#ffb870', .62]].entries()) doc.lights.push(newLight('Lamp', { id: 'L_' + c + i, x: CX(c) + x, y: CY(c) + y, z: 150, color, power, size: 40 }));
  doc.lights.push(newLight('Lamp', { id: 'L_p1', x: 900, y: YARD + 400, z: 300, color: '#ffe6c4', power: .8, size: 60 }), newLight('Lamp', { id: 'L_p2', x: 3000, y: YARD + 500, z: 300, color: '#fff0d8', power: .8, size: 60 }));
  return fire(T);
}
