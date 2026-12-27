// The Sump's kit as a clayCraft document (dev/make-kit.mjs sump writes it to kit-sump.claycraft). The same layers, boxes and kinds of piece as the wall's
// kit (kitdoc.js, CONTRACT.md R3.8 and R7.3), made with the same tools; other colours, another place: a flooded cellar with a pale mossy wall, royal blue
// pipes, oxblood ledges with moss on them, mushrooms, mould and slime. New kinds of box: `shroom` (stalk and cap), `drip` (a string of slime), `coat`
// (slime lying over a ledge). In those the clay keeps its own material: Mushroom cap, Mushroom stalk, Slime.
import { newLight } from '../../../claycraft/js/core/doc.js';
import { rectPath, ellipsePath, transformPath } from '../../../claycraft/js/geom/path.js';
import { studio, platforms, boxed, fire, W, PW, PH, CX, CY, YARD } from './kitdoc.js';

const FARS = 4;
export function buildSumpKit() {
  const T = studio(9127, 'Flushed: the Sump', '#2f5a55'), { rnd, J, pick, slab, port, blob, curve, run, region, doc, mat, layer, out, tube, box, farPipe } = T;
  Object.assign(doc.render.ambient, { color: '#dfeadb', power: .22 });
  // ---- the quiet wall, and the strong colours on it
  mat('wall', 'Wall plaster', '#b3c39d', 'clay', { color2: '#8da57c', prints: .8, lumps: .6, mottle: .45 });
  mat('wall2', 'Wall plaster, pale', '#c5d1b0', 'clay', { color2: '#9db38b', prints: .75, lumps: .55, mottle: .4 });
  mat('brick', 'Bare brick', '#93a78c', 'clay', { color2: '#7a8f78', prints: .4, lumps: .6, mottle: .5 });
  mat('blue', 'Royal blue', '#2b52b4', 'clay', { color2: '#1d3a8c', prints: .35, lumps: .35, rough: .42, spec: .55, coat: .25, mottle: .25 });
  mat('ox', 'Oxblood glaze', '#84262b', 'clay', { color2: '#5c1620', prints: .35, lumps: .35, rough: .4, spec: .55, coat: .3, mottle: .3 });
  mat('wine', 'Aubergine clay', '#5b2d55', 'clay', { color2: '#8a4a78', prints: .5, rough: .5, spec: .45, coat: .15 });
  mat('bone', 'Bone clay', '#ece2ca', 'clay', { prints: .5, lumps: .35 });
  mat('iron', 'Dark iron', '#39444a', 'clay', { prints: .3, rough: .45, spec: .5 });
  mat('moss', 'Moss', '#7d9c46', 'clay', { color2: '#b9c25a', prints: .1, lumps: 1, grain: .6, mottle: .6, rough: .95 });
  mat('mossd', 'Moss, deep', '#53753f', 'clay', { color2: '#86a04a', prints: .1, lumps: 1, grain: .6, mottle: .6, rough: .95 });
  mat('mossp', 'Moss, pale', '#c3d49a', 'clay', { color2: '#93b36a', prints: .15, lumps: .8, grain: .5, mottle: .5, rough: .95 });
  mat('lav', 'Lavender mould', '#b9a4d0', 'matte', { color2: '#8d76ac', mottle: .4, lumps: .6 });
  mat('lavd', 'Lavender mould, deep', '#8670a8', 'matte', { color2: '#5f4c80', mottle: .4, lumps: .6 });
  mat('lavp', 'Lavender mould, pale', '#ddd0e6', 'matte', { color2: '#b9a4d0', mottle: .35, lumps: .6 });
  mat('peach', 'Peach clay', '#f6ab86', 'clay', { color2: '#ee7f62', prints: .3, mottle: .35 });
  mat('coral', 'Coral clay', '#ea6a50', 'clay', { color2: '#c94a40', prints: .3, mottle: .3, spec: .4, rough: .5 });
  mat('mustard', 'Mustard', '#d9a22e', 'clay', { prints: .4 });
  mat('root', 'Root', '#7b5a52', 'clay', { color2: '#a58272', prints: .3, lumps: .7, mottle: .5 });
  mat('ink', 'Black oil', '#1b1524', 'shiny', { lumps: .2 });
  // what keeps its own name in the game
  mat('capc', 'Mushroom cap coral', '#f0705a', 'clay', { color2: '#f7a37c', prints: .15, lumps: .3, mottle: .4, rough: .34, spec: .6, coat: .4, sss: .7 });
  mat('capp', 'Mushroom cap peach', '#f9b48c', 'clay', { color2: '#f08a68', prints: .15, lumps: .3, mottle: .4, rough: .34, spec: .6, coat: .4, sss: .7 });
  mat('stalk', 'Mushroom stalk', '#f3e7cf', 'clay', { color2: '#dcc4a4', prints: .35, lumps: .5, sss: .6 });
  mat('sly', 'Slime yellow', '#e9cd2c', 'wet', { color2: '#f5e680', grain: 0, prints: 0, lumps: .35 }); mat('slp', 'Slime pink', '#ee6aa2', 'wet', { color2: '#f9b0cb', grain: 0, prints: 0, lumps: .35 }); mat('slm', 'Slime mint', '#5fd0a6', 'wet', { color2: '#b4f0d4', grain: 0, prints: 0, lumps: .35 });
  // food: as in the wall's kit
  mat('cheese', 'Food cheese', '#ffbf1f', 'matte', { color2: '#ffe48a' }); mat('pea', 'Food peas', '#6ccb2f', 'matte', { color2: '#b9ee6a' }); mat('corn', 'Food corn', '#ffe23b', 'matte', { color2: '#fff3a0' });
  mat('carrot', 'Food carrot', '#ff7420', 'plastic', { color2: '#ffb04a' }); mat('crust', 'Food crust', '#a4602a', 'shiny', { color2: '#e2b06c' }); mat('dough', 'Food dough', '#f3cf94', 'matte', { color2: '#fff0cf' });
  mat('sausage', 'Food sausage', '#d0453c', 'matte', { color2: '#f79a86' }); mat('icing', 'Food icing', '#ff66ad', 'matte', { color2: '#ffd0e6' }); mat('chip', 'Food chip', '#eeb23c', 'matte', { color2: '#ffe3a0' });
  // the distance: misty greens and blues with something warm in it
  mat('fdeep', 'Far deep', '#274a48', 'clay', { prints: 0, lumps: .5 }); mat('fstone', 'Far stone', '#6f9384', 'clay', { prints: 0, lumps: .6 }); mat('fblue', 'Far blue', '#3560b4', 'clay', { prints: 0 }); mat('fox', 'Far oxblood', '#8a3a3c', 'clay', { prints: 0 });
  mat('fbone', 'Far bone', '#dfe0c0', 'clay', { prints: 0 }); mat('fcoral', 'Far coral', '#ee7a5c', 'clay', { prints: 0, spec: .5, rough: .4 }); mat('flav', 'Far lavender', '#9a86ba', 'clay', { prints: 0 }); mat('glow', 'Glow', '#ffd79a', 'matte'); mat('mark', 'Marker', '#ffe14d', 'matte');
  // terrain without pictures: only the colours and the finish count
  mat('d1', 'Mould lavender', '#b6a2cc', 'matte', { color2: '#e3d5ea' }); mat('d2', 'Mould grey green', '#93ab93', 'matte', { color2: '#d3e0bf' }); mat('d3', 'Mould dusty rose', '#cf9fa6', 'matte', { color2: '#f2d6cb' });
  mat('s1', 'Soft clay moss', '#7d9446', 'clay', { color2: '#c3c25c' }); mat('s2', 'Soft clay violet', '#75629c', 'clay', { color2: '#b79fd0' }); mat('s3', 'Soft clay peach', '#e3987a', 'clay', { color2: '#f7cfa8' });
  mat('t1', 'Tough clay royal blue', '#2c55bb', 'plastic', { color2: '#6d93dd' }); mat('t2', 'Tough clay oxblood', '#8a272c', 'plastic', { color2: '#cf5a4c' });
  mat('h1', 'Hanging clay fern', '#4f7048', 'clay', { color2: '#a9b862' }); mat('h2', 'Hanging clay heather', '#6d5888', 'clay', { color2: '#b7a0cf' }); mat('h3', 'Hanging clay slate', '#4c6a72', 'clay', { color2: '#93b3ac' });
  mat('w1', 'Side wall bottle green', '#2f5548', 'clay', { color2: '#5f8a70' }); mat('w2', 'Side wall sage', '#7f9a7c', 'clay', { color2: '#a9bd98' }); mat('w3', 'Side wall slate blue', '#3a4f78', 'clay', { color2: '#6b82ac' }); mat('w4', 'Side wall oxblood', '#6a2429', 'clay', { color2: '#9a4a46' });
  mat('fl', 'Floor flagstone', '#9fae98', 'clay', { color2: '#74866f' });

  // ---- shapes of this place
  /** the top of a mushroom, seen from the side: local origin = middle of its highest point */
  const dome = (w, h) => curve([[-w / 2, h * .8], [-w * .46, h * .46], [-w * .3, h * .13], [0, 0], [w * .3, h * .13], [w * .46, h * .46], [w / 2, h * .8], [w * .4, h], [0, h * .9], [-w * .4, h]], true);
  /** a whole mushroom standing on y: cap and stalk with these materials; low: for the wall and the distance */
  function shroom(l, x, y, w, h, cap, stem, d = 1, spots = 'bone', gill = null) {
    const ch = h * .52, sw = w * .3; out(l, 'Stalk', stem, x, y, curve([[-sw * .42, -h + ch * .5], [sw * .42, -h + ch * .5], [sw * .44, -h * .3], [sw * .66, 0], [0, h * .02], [-sw * .66, 0], [-sw * .44, -h * .3]], true), 16 * d);
    if (gill) out(l, 'Gills', cap, x, y - h + ch * .84, ellipsePath(w * .4, ch * .16), 12 * d, { color: gill }); out(l, 'Cap', cap, x, y - h, dome(w, ch), 26 * d);
    for (const [a, b, r] of [[-.27, .46, .066], [.02, .3, .09], [.29, .5, .06], [-.06, .66, .045]]) out(l, 'Spot', spots, x + a * w, y - h + b * ch, ellipsePath(r * w, r * w * .8), 3.5 * d, { bevel: 4 });
  }
  /** a clump of moss: a few lumps melted together */
  const clump = (l, x, y, m, w, h, d = 1, n = 5) => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) - .5 : 0; out(l, 'Moss', m, x + t * w * .7 + J(w * .05), y + J(h * .2), blob(w * (.13 + .09 * rnd()), h * (.32 + .24 * rnd()), 8, .2), (10 + 5 * rnd()) * d, i ? { op: 'add', fuse: 9 } : {}); } };
  /** a root: a thick end up, thin ends down, wandering */
  function root(l, m, x, y, len, w, side = 1) {
    const at = t => [x + side * 24 * Math.sin(t * 5.2) * t + side * 30 * t * t, y + len * t]; tube(l, 'Root', m, curve([0, .2, .4, .6, .8, 1].map(t => [...at(t), 1 - .82 * t])), w, w * .7);
    for (const [t, d, k] of [[.24, 1, .42], [.46, -1, .34], [.66, 1, .24]]) { const [a, b] = at(t), s = d * side; tube(l, 'Rootlet', m, curve([[a, b, 1], [a + s * 22, b + len * k * .3, .8], [a + s * 30, b + len * k * .7, .5], [a + s * 26 + J(8), b + len * k, .2]]), w * .5, w * .4); }
  }
  /** slime that ran down the wall and set: a pool of it with fingers */
  function runs(l, m, x, y, w, len) {
    const n = Math.max(2, Math.round(w / 30)), a = [[-w / 2, 2], [-w * .3, -12], [0, -16], [w * .3, -11], [w / 2, 2]]; for (let i = 0; i < n; i++) { const c = w / 2 - w * (i + .5) / n, q = w / n * .3, L = len * (.3 + .7 * rnd()); a.push([c + q, 12], [c + q * .8, L - 12], [c, L], [c - q * .8, L - 12], [c - q, 12]); if (i < n - 1) a.push([c - w / n / 2, 7]); } out(l, 'Slime run', m, x, y, curve(a, true), 10);
  }

  // ---- far panels: upright things at the same places in every panel of a layer, so that any panel fits under any other
  const drum = (l, x, y0, y1, w, m) => { tube(l, 'Pillar', m, curve([[x, y0], [x, y1]]), w, 70, { caps: 'flat' }); for (let y = y0 + 140; y < y1 - 60; y += 170) out(l, 'Drum', m, x, y, rectPath(w * 1.07, 14, 6), 20); };
  const giant = (l, x, y, w, h, cap = 'fcoral', light = '#7a2a18') => { shroom(l, x, y, w, h, cap, 'fbone', 1.9, 'fbone'); out(l, 'glow gills', 'glow', x, y - h * .5, ellipsePath(w * .34, h * .05), 5, { color: light }); };
  const bank = (l, x, y, w, m = 'fstone') => { out(l, 'Bank', m, x, y, slab(w, 40, { r: 16, wob: 6 }), 46); clump(l, x, y + 6, 'fstone', w * .9, 34, 1.4, 6); };
  const wheel = (l, x, y, r, m, hub) => { for (let k = 0; k < 5; k++) out(l, 'Spoke', m, x, y, rectPath(r * 1.7, r * .13, r * .06), 11, { rot: k * 36 + 8 }); out(l, 'Valve wheel', m, x, y, [ellipsePath(r), ellipsePath(r * .77)], 18); out(l, 'Hub', hub, x, y, ellipsePath(r * .25), 17); };
  {
    const l = layer('far 0.2 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c), P = (...p) => p.map(q => [X + q[0], Y + q[1]]); box('far 0.2', X, Y, X + PW, Y + PH);
      out(l, 'Back sheet', 'fdeep', X + PW / 2, Y + PH / 2, rectPath(PW + 40, PH + 40), 4, { bevel: 2, color: '#3f716a' });
      for (const [x, w] of [[110, 180], [1170, 180]]) drum(l, X + x, Y - 20, Y + PH + 20, w, 'fstone'); for (const x of [420, 850]) farPipe(l, 'fblue', P([x, -20], [x, PH + 20]), 96, 60, 20, 'fblue');
      if (c === 0) { bank(l, X + 640, Y + 520, 520); giant(l, X + 560, Y + 520, 260, 300); giant(l, X + 790, Y + 520, 150, 170, 'flav', '#3a2a66'); }
      if (c === 1) { farPipe(l, 'fblue', P([-16, 250], [620, 250], [620, 450], [1296, 450]), 100, 60, 90, 'fbone'); giant(l, X + 980, Y + 404, 210, 240); }
      if (c === 2) { bank(l, X + 300, Y + 470, 460); giant(l, X + 260, Y + 470, 230, 280, 'flav', '#3a2a66'); wheel(l, X + 900, Y + 280, 150, 'fox', 'fbone'); }
      if (c === 3) { bank(l, X + 880, Y + 560, 500); giant(l, X + 930, Y + 560, 280, 360); farPipe(l, 'fox', P([-16, 170], [1296, 170]), 80, 50, 40, 'fbone'); }
      for (let i = 0; i < 26; i++) out(l, 'glow mote', 'glow', X + 40 + rnd() * 1200, Y + 60 + rnd() * (PH - 120), ellipsePath(3 + rnd() * 5), 4, { color: pick(['#ffd79a', '#ffc9a0', '#fff2c0', '#b8f5d0', '#ffb088']) });
    }
  }
  {
    const l = layer('far 0.4 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c), P = (...p) => p.map(q => [X + q[0], Y + q[1]]); box('far 0.4', X, Y, X + PW, Y + PH);
      for (const x of [290, 1000]) farPipe(l, 'fox', P([x, -20], [x, PH + 20]), 62, 50, 20, 'fbone');
      if (c === 0) { farPipe(l, 'fblue', P([-16, 480], [600, 480], [600, 170], [1296, 170]), 78, 56, 90, 'fbone'); bank(l, X + 850, Y + 430, 300); giant(l, X + 800, Y + 430, 130, 160); giant(l, X + 910, Y + 430, 84, 100); }
      if (c === 1) { bank(l, X + 170, Y + 360, 340); giant(l, X + 130, Y + 360, 170, 200, 'flav', '#3a2a66'); wheel(l, X + 700, Y + 300, 96, 'fblue', 'fbone'); bank(l, X + 1120, Y + 500, 300); giant(l, X + 1130, Y + 500, 140, 150); }
      if (c === 2) { farPipe(l, 'fblue', P([1296, 140], [640, 140], [640, 520], [-16, 520]), 74, 54, 90, 'fbone'); bank(l, X + 1010, Y + 420, 320); giant(l, X + 1080, Y + 420, 150, 190); }
      if (c === 3) { bank(l, X + 560, Y + 340, 380); giant(l, X + 480, Y + 340, 120, 140); giant(l, X + 620, Y + 340, 170, 210); wheel(l, X + 1130, Y + 210, 84, 'fox', 'fbone'); }
      for (let i = 0; i < 9; i++) out(l, 'glow mote', 'glow', X + 60 + rnd() * 1160, Y + 60 + rnd() * (PH - 120), ellipsePath(3.5 + rnd() * 4), 4, { color: pick(['#ffd79a', '#ffc0a0', '#c4f7d8']) });
    }
  }
  {
    const l = layer('far 0.65 coarse'), G = [[[-10, 330, 420], [860, 1290, 250]], [[500, 900, 380], [980, 1290, 520]], [[180, 640, 460], [930, 1290, 300]], [[-10, 380, 270], [620, 1100, 440]]];
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c), P = (...p) => p.map(q => [X + q[0], Y + q[1]]); box('far 0.65', X, Y, X + PW, Y + PH);
      farPipe(l, 'fblue', P([150, -20], [150, PH + 20]), 50, 44, 20, 'fbone'); farPipe(l, 'fblue', P([1130, -20], [1130, PH + 20]), 50, 44, 20, 'fbone');
      for (const [x0, x1, y] of G[c]) { const m = (x0 + x1) / 2; bank(l, X + m, Y + y, x1 - x0, 'fox'); giant(l, X + m - 60 + J(30), Y + y, 90 + J(12), 104 + J(14), pick(['fcoral', 'fcoral', 'flav'])); giant(l, X + m + 60 + J(20), Y + y, 54, 60); root(l, 'fdeep', X + m + J(60), Y + y + 30, 130 + J(30), 11, pick([1, -1])); }
      const [a, b, y, s] = [[-10, 700, 90, 120], [500, 1290, 100, 110], [-10, 900, 80, 130], [300, 1290, 80, 110]][c];
      tube(l, 'Creeper', 'fdeep', curve([[a, y], [a + (b - a) * .28, y + s * .8], [(a + b) / 2, y + s], [a + (b - a) * .74, y + s * .75], [b, y - 10]].map(q => [X + q[0], Y + q[1]])), 11, 10);
      for (let t = .06; t < 1; t += 96 / (b - a)) out(l, 'glow bud', 'glow', X + a + (b - a) * t, Y + y + 14 + s * (1 - (2 * t - 1) ** 2) * 1.02, ellipsePath(6, 8), 6, { color: pick(['#ffc9a0', '#ffd79a', '#ffa98a', '#baf5d4']) });
    }
  }

  // ---- wall panels: one hand-pressed sheet each, as in the wall's kit. A window is either framed or simply broken out of the plaster
  {
    const l = layer('wall'), PANELS = [   // windows (cx cy w h r frame, '' = broken), pipes (material width points collar), props
      { win: [[330, 330, 380, 240, 110, 'blue']], pipe: [['blue', 38, [[840, 660], [840, 330], [1290, 330]], 'bone']], put: [['wheel', 840, 480, 'coral', 1], ['mould', 1090, 520, 'lav', 1], ['moss', 330, 482, 'moss', 1.2]] },
      { win: [[900, 320, 520, 260, 0, '']], pipe: [['blue', 34, [[170, 60], [170, 660]], 'bone']], put: [['fungi', 420, 300, 'peach', 1], ['roots', 520, 90, 'root', 1], ['gauge', 170, 350, 'mustard', 1]] },
      { win: [[1050, 380, 230, 230, 115, 'ox'], [240, 330, 230, 230, 115, 'ox']], pipe: [], put: [['grate', 640, 300, 'iron', 1.15], ['runs', 640, 392, 'slm', 1], ['moss', 640, 214, 'mossd', .9], ['bricks', 860, 560, 'brick', 1]] },
      { win: [[400, 340, 540, 270, 118, 'bone']], pipe: [['ox', 32, [[1290, 200], [900, 200], [900, 660]], 'bone']], put: [['caps', 1090, 560, 'capc', 1], ['mould', 1120, 370, 'lavd', .8], ['moss', 220, 500, 'moss', .9]] },
      { win: [[660, 330, 300, 300, 148, 'blue']], pipe: [['blue', 34, [[-10, 330], [430, 330]], 'bone'], ['blue', 34, [[1290, 330], [890, 330]], 'bone']], put: [['wheel', 210, 330, 'ox', .95], ['fungi', 1080, 520, 'coral', .9], ['roots', 1090, 80, 'root', .8], ['bricks', 300, 550, 'brick', .8]] },
      { win: [[250, 360, 300, 240, 0, ''], [980, 310, 420, 230, 108, 'ox']], pipe: [], put: [['snail', 610, 330, 'mustard', 1], ['caps', 560, 580, 'capp', .9], ['mould', 640, 160, 'lav', .7], ['runs', 1120, 440, 'slp', .8]] },
      { win: [[1010, 330, 360, 280, 130, 'blue']], pipe: [['blue', 36, [[600, 60], [600, 420], [-10, 420]], 'bone']], put: [['grate', 270, 220, 'iron', .95], ['runs', 270, 296, 'sly', .9], ['moss', 1000, 494, 'mossd', 1.1], ['wheel', 380, 420, 'coral', .8]] },
      { win: [[640, 350, 640, 260, 0, '']], pipe: [], put: [['roots', 220, 80, 'root', 1.1], ['fungi', 1130, 260, 'peach', 1], ['mould', 180, 500, 'lavd', .9], ['caps', 1120, 590, 'capc', .8]] },
      { win: [[220, 320, 220, 220, 110, 'bone'], [540, 380, 220, 220, 110, 'bone']], pipe: [['ox', 32, [[790, 660], [790, 60]], 'bone'], ['blue', 30, [[1290, 470], [860, 470]], 'bone']], put: [['bricks', 1060, 220, 'brick', 1.1], ['gauge', 790, 270, 'mustard', 1], ['moss', 1080, 330, 'moss', 1]] },
    ];
    const PUT = {
      wheel(x, y, m, s) { wheel(l, x, y, 56 * s, m, 'bone'); },
      gauge(x, y, m, s) { out(l, 'Gauge', m, x, y, ellipsePath(46 * s), 14); out(l, 'Dial', 'bone', x, y, ellipsePath(34 * s), 3); for (let k = 0; k < 7; k++) { const a = (k - 3) * 40 / 57.3; out(l, 'Tick', 'iron', x + Math.sin(a) * 26 * s, y - Math.cos(a) * 26 * s, ellipsePath(2.6 * s), 2); } out(l, 'Needle', 'coral', x + 8 * s, y - 8 * s, rectPath(34 * s, 5 * s, 2), 4, { rot: -45 }); },
      grate(x, y, m, s) { out(l, 'Hole', 'ink', x, y, ellipsePath(80 * s), 3, { color: '#16211f' }); for (let k = -2; k <= 2; k++) { const h = Math.sqrt(78 ** 2 - (k * 28) ** 2) * 2 * s; out(l, 'Bar', m, x + k * 28 * s, y, rectPath(11 * s, h, 5), 12); } out(l, 'Ring', m, x, y, [ellipsePath(96 * s), ellipsePath(76 * s)], 16); for (let k = 0; k < 6; k++) out(l, 'Bolt', 'bone', x + Math.cos(k * 1.047 + .5) * 86 * s, y + Math.sin(k * 1.047 + .5) * 86 * s, ellipsePath(5.5 * s), 5); },
      mould(x, y, m, s) {   // a colony: lumps grown into each other, paler young ones on top, spots strewn round it
        const o = m === 'lav' ? 'lavd' : 'lav'; for (const [a, b, q, w] of [[0, 0, 62, m], [70, 30, 36, m], [-62, 38, 32, m], [30, -56, 26, m], [-16, 8, 34, 'lavp'], [58, 24, 18, 'lavp'], [-58, 36, 15, 'lavp'], [24, -20, 15, o], [-30, -22, 10, o], [16, 34, 9, o]]) out(l, 'Mould', w, x + a * s + J(5), y + b * s + J(5), blob(q * s, q * s * .92, 9, .11), w === m ? 9 : 5, w === m && a ? { op: 'add', fuse: 12 } : {});
        for (let k = 0; k < 13; k++) { const a = rnd() * 6.28, d = (78 + 62 * rnd()) * s, q = (3 + 6 * rnd()) * s; out(l, 'Mould spot', k % 3 ? m : 'lavp', x + Math.cos(a) * d * 1.15, y + Math.sin(a) * d * .8, blob(q, q, 6, .15), 4); }
      },
      moss(x, y, m, s) { clump(l, x, y, m, 220 * s, 66 * s, 1.1, 8); for (let k = 0; k < 4; k++) out(l, 'Moss bead', 'mossp', x + (k - 1.5) * 44 * s + J(12), y - 4 + J(9), ellipsePath(5 * s), 6); },
      fungi(x, y, m, s) { for (const [a, b, w] of [[0, 0, 150], [34, 52, 112], [-26, 96, 88], [40, 130, 58]]) { out(l, 'Shelf mushroom', m, x + a * s, y + b * s, curve([[-w / 2 * s, 4], [-w * .36 * s, -15 * s], [0, -23 * s], [w * .36 * s, -15 * s], [w / 2 * s, 4], [0, 10 * s]], true), 24); out(l, 'Gills', 'bone', x + a * s, y + (b + 9) * s, ellipsePath(w * .4 * s, 4.5 * s), 11); } },
      caps(x, y, m, s) { clump(l, x, y + 6, 'moss', 170 * s, 30 * s, .8, 5); for (const [a, w, h] of [[-46, 56, 70], [40, 50, 58], [0, 84, 112]]) shroom(l, x + a * s, y, w * s, h * s, m, 'stalk', .8); },
      roots(x, y, m, s) { root(l, m, x - 34 * s, y, 250 * s, 17 * s, 1); root(l, m, x + 26 * s, y, 180 * s, 13 * s, -1); root(l, m, x + 62 * s, y, 120 * s, 10 * s, 1); clump(l, x + 10 * s, y + 4, 'mossd', 170 * s, 48 * s, 1, 6); },
      runs(x, y, m, s) { runs(l, m, x, y, 118 * s, 120 * s); },
      bricks(x, y, m, s) { const e = blob(170 * s, 84 * s, 10, .1); out(l, 'Bare patch', 'brick', x, y, e, 4.5, { op: 'subtract', bevel: 7 }); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) out(l, 'Brick', m, x + (i * 98 + (j & 1 ? 26 : -20)) * s * .95 + J(2), y + j * 42 * s + J(1.5), rectPath(86 * s, 34 * s, 7), 7, { rot: J(2) }); },
      snail(x, y, m, s) { out(l, 'Snail', 'peach', x, y + 26 * s, curve([[-74 * s, 14 * s], [-30 * s, 0], [30 * s, -6 * s], [62 * s, -40 * s], [84 * s, -44 * s], [90 * s, -24 * s], [72 * s, 6 * s], [40 * s, 18 * s], [-30 * s, 20 * s]], true), 14); for (const a of [70, 86]) { tube(l, 'Feeler', 'peach', curve([[x + a * s, y - 14 * s], [x + (a + 7) * s, y - 44 * s]]), 5 * s, 5); out(l, 'Eye', 'bone', x + (a + 7) * s, y - 46 * s, ellipsePath(6.5 * s), 7); out(l, 'Pupil', 'ink', x + (a + 9) * s, y - 46 * s, ellipsePath(3 * s), 3); } out(l, 'Shell', m, x - 14 * s, y - 14 * s, ellipsePath(46 * s, 43 * s), 26); const q = []; for (let k = 0; k < 15; k++) { const a = k * .82, r = (38 - k * 2.5) * s; q.push([x - 14 * s + Math.cos(a) * r, y - 14 * s + Math.sin(a) * r * .94, 1 - k * .04]); } tube(l, 'Coil', 'ox', curve(q), 7 * s, 5); },
    };
    const each = f => PANELS.forEach((p, c) => f(p, CX(c), CY(c), c));
    each((p, X, Y, c) => { box('wall', X, Y, X + PW, Y + PH); const a = rnd() * 6; out(l, 'Sheet', c % 2 ? 'wall2' : 'wall', 0, 0, region(X - 30, X + PW + 30, x => Y + 26 + 12 * Math.sin((x - X) * .006 + a) + 7 * Math.sin((x - X) * .021 + a * 2), () => Y + PH + 24, 110), 7, { bevel: 9 }); });
    each((p, X, Y) => { for (const [cx, cy, w, h, r, m] of p.win) { const q = m ? port(w, h, r) : blob(w / 2, h / 2, 11, .09); (p.cut ||= []).push(q); if (!m) out(l, 'Broken edge', 'brick', X + cx, Y + cy, transformPath(q, [(w + 46) / w, 0, 0, (h + 46) / h, 0, 0]), 4, { bevel: 14 }); out(l, 'Opening', 'wall', X + cx, Y + cy, q, 60, { op: 'subtract', bevel: 5 }); } });
    each((p, X, Y) => {
      p.win.forEach(([cx, cy, w, h, , m], i) => { const e = 34; if (m) { out(l, 'Frame', m, X + cx, Y + cy, [transformPath(p.cut[i], [(w + e) / w, 0, 0, (h + e) / h, 0, 0]), p.cut[i]], 13); } else { clump(l, X + cx - w * .22, Y + cy + h / 2 + 8, 'moss', w * .46, 36, .8, 6); root(l, 'root', X + cx + w * .3, Y + cy - h / 2 - 12, h * .62, 11, -1); } });
      for (const [m, w, pts, cm] of p.pipe) {
        const q = pts.map(a => [X + a[0], Y + (a[1] === 660 ? 676 : a[1])]); tube(l, 'Pipe', m, run(q, 52), w, w * .46, { caps: 'flat' });
        for (let k = 0; k < q.length - 1; k++) { const [a, b] = [q[k], q[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), up = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]); for (let d = 84; d < L - 30; d += 210 + J(30)) out(l, 'Collar', cm, a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L, up ? rectPath(w * 1.35, 17, 7) : rectPath(17, w * 1.35, 7), 7, { bevel: 6 }); }
        for (const [e, f] of [[q[0], q[1]], [q[q.length - 1], q[q.length - 2]]]) if (e[0] > X && e[0] < X + PW && e[1] < Y + PH) { const up = Math.abs(e[1] - f[1]) > Math.abs(e[0] - f[0]); out(l, 'Flange', cm, e[0], e[1], up ? rectPath(w * 1.8, 26, 10) : rectPath(26, w * 1.8, 10), 10, { bevel: 8 }); }
      }
      for (const [k, x, y, m, s] of p.put) PUT[k](X + x, Y + y, m, s);
    });
  }

  // ---- platform pieces: glazed ledges with moss, mould or peach clay hanging over their front edge
  const shag = (a, deep, w) => { const k = Math.max(3, Math.round(w / 21)), lump = 5 * rnd(); for (let i = 0; i <= k; i++) a(Math.max(0, Math.min(1, (i + (i && i < k ? J(.28) : 0)) / k)), (i % 2 ? deep * (.7 + .55 * rnd()) : deep * (.38 + .24 * rnd())) * (.8 + .35 * Math.sin(i * .9 + lump))); };      // an uneven, ragged lower edge
  const calm = (p, ...at) => { for (const i of at) for (const k of ['ix', 'iy', 'ox', 'oy']) p.nodes[i][k] *= .3; return p; };      // no overshoot at the corners: the top of a cap is what he stands on
  const caps = {
    flat(w, lo, hi) { const n = [[-w / 2 + 6, 0], [-w / 4, 0], [0, 0], [w / 4, 0], [w / 2 - 6, 0], [w / 2, 7]]; shag((t, d) => n.push([w / 2 - 6 - (w - 12) * t, d]), hi, w); n.push([-w / 2, 7]); const p = calm(curve(n, true), 0, 4); for (let i = 0; i < 5; i++) p.nodes[i].iy = p.nodes[i].oy = 0; return p; },
    on(w, f, lo, hi) { const x = w / 2, n = Math.max(4, Math.round(w / 40)), a = []; for (let i = 0; i <= n; i++) { const u = -x + 6 + (w - 12) * i / n; a.push([u, f(u)]); } shag((t, d) => { const u = x - 6 - (w - 12) * t; a.push([u, f(u) + d]); }, hi, w); return calm(curve(a, true), 0, n); },
  };
  const bottom = platforms(T, {
    LOOK: { ox: ['ox', 'mossp'], wine: ['wine', 'peach'], bone: ['bone', 'mossd'] }, bowls: ['ox', 'wine', 'bone'], stones: ['ox', 'bone'], basins: [[340, 62], [460, 84], [640, 96]], caps,
    trim(kind, style, x, y, w) { if (kind !== 'ledge' || w < 200) return; const l = T.doc.layers.at(-1), m = style === 'ox' ? 'mustard' : style === 'wine' ? 'mossp' : 'ox'; for (const k of [-1, 1]) out(l, 'Rivet', m, x + k * (w / 2 - 22), y + 26, ellipsePath(4.5), 4); },
    more(place, l) {
      for (const [w, h] of [[78, 48], [116, 68], [172, 86]]) for (const [m, gill] of [['capc', '#a83c34'], ['capp', '#c86a4a']]) place('shroom', w, 12, h + 14, (x, y) => shroom(l, x, y + h, w, h, m, 'stalk', 1, 'bone', gill));
      for (const m of ['sly', 'slp', 'slm']) for (const [w, h] of [[46, 58], [54, 96], [60, 142]]) place('drip', w, 12, h + 14, (x, y) => { const k = w / 2, b = w * .19, n = w * .12, s = J(5); out(l, 'String', m, x, y, curve([[-k, 3], [-k * .5, 0], [k * .5, 0], [k, 3], [k * .5, 13], [n + 2, h * .32], [n + s, h * .6], [b + s, h - b * 1.4], [s, h], [-b + s, h - b * 1.4], [-n + s, h * .6], [-n - 2, h * .32], [-k * .5, 13]], true), 15); if (h > 90) out(l, 'Second string', m, x - k * .55, y + 2, curve([[-6, 0], [6, 0], [4, h * .22], [5, h * .34], [0, h * .4], [-5, h * .34], [-4, h * .22]], true), 11, { op: 'add', fuse: 5 }); });
      for (const m of ['sly', 'slp', 'slm']) for (const w of [160, 220, 300, 396]) place('coat', w, 12, 40, (x, y) => { const a = [[-w / 2, 8], [-w / 2 + 8, 1], [-w / 4, 0], [0, 0], [w / 4, 0], [w / 2 - 8, 1], [w / 2, 8]], k = Math.round(w / 34); for (let i = 0; i <= k; i++) a.push([w / 2 - 5 - (w - 10) * i / k, i % 2 ? 17 + 13 * rnd() : 10 + 2 * rnd()]); const p = calm(curve(a, true), 0, 1, 5, 6); for (let i = 1; i < 6; i++) p.nodes[i].iy = p.nodes[i].oy = 0; out(l, 'Slime', m, x, y, p, 26, { bevel: 9 }); });
    },
  });

  // ---- in front of everything, out of focus
  {
    const l = layer('front 1.3'), Y = bottom + 40; let x = 40; const put = (w, f) => { f(x + w / 2, Y + 200); x += w + 40; };
    put(170, (a, b) => tube(l, 'left pipe', 'blue', run([[a - 80, b + 170], [a + 44, b + 170], [a + 44, b - 170], [a - 80, b - 170]], 70), 66, 50)); put(150, (a, b) => tube(l, 'right root', 'root', curve([[a + 60, b - 180], [a - 34, b - 90], [a - 56, b + 20], [a - 30, b + 120], [a + 60, b + 180]]), 24, 22));
    put(150, (a, b) => out(l, 'right moss', 'mossd', a, b, blob(70, 96, 9, .15), 60)); put(150, (a, b) => out(l, 'left leaf', 'moss', a, b, curve([[-40, 90], [20, 60], [66, -30], [58, -110], [0, -60], [-40, 0]], true), 40));
    put(190, (a, b) => tube(l, 'right pipe', 'blue', run([[a + 90, b + 180], [a - 46, b + 180], [a - 46, b - 180], [a + 90, b - 180]], 74), 62, 48)); put(190, (a, b) => out(l, 'left mushroom', 'capc', a, b, dome(180, 120), 60));
    put(120, (a, b) => tube(l, 'left root', 'root', curve([[a - 40, b + 190], [a + 14, b + 80], [a + 34, b - 50], [a + 10, b - 150], [a - 40, b - 190]]), 28, 26)); put(180, (a, b) => out(l, 'right mould', 'lavd', a, b, blob(74, 130, 9, .12), 60));
    put(170, (a, b) => tube(l, 'left pipe', 'ox', run([[a - 80, b + 180], [a + 40, b + 180], [a + 40, b - 180], [a - 80, b - 180]], 70), 64, 50)); put(190, (a, b) => out(l, 'right mushroom', 'capp', a, b, dome(180, 130), 60));
    put(160, (a, b) => tube(l, 'left creeper', 'mossd', curve([[a - 60, b - 190], [a + 20, b - 100], [a + 44, b], [a + 10, b + 110], [a - 60, b + 190]]), 24, 24)); put(150, (a, b) => out(l, 'left moss', 'mossd', a, b, blob(64, 84, 8, .16), 60));
    doc.canvas.h = Math.ceil((Y + 420) / 4) * 4; if (doc.canvas.h > 4096) throw new Error('the kit does not fit on one sheet: ' + doc.canvas.h);
  }
  boxed(T);

  // ---- light: a weak, cool sun, and warm lamps in the distance
  doc.lights = [newLight('Fill sun', { id: 'L_sun', type: 'sun', x: W / 2 - 350, y: doc.canvas.h / 2 - 460, z: 820, color: '#f6f7e4', power: .34, size: 60, shadows: true })];
  for (let c = 0; c < FARS; c++) for (const [i, [x, y, color, power]] of [[330, 270, '#ffc4a0', .7], [930, 400, c % 2 ? '#d4ffe0' : '#ffe2b4', .62]].entries()) doc.lights.push(newLight('Lamp', { id: 'L_' + c + i, x: CX(c) + x, y: CY(c) + y, z: 150, color, power, size: 40 }));
  doc.lights.push(newLight('Lamp', { id: 'L_p1', x: 900, y: YARD + 400, z: 300, color: '#fff0d0', power: .8, size: 60 }), newLight('Lamp', { id: 'L_p2', x: 3000, y: YARD + 500, z: 300, color: '#fff4dc', power: .8, size: 60 }));
  return fire(T);
}
