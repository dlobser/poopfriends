// The Bathroom's kit as a clayCraft document (CONTRACT.md R9.3 and R9.4; built into kit-bath.claycraft with dev/make-kit.mjs). The same layers, boxes and
// ways of naming as the other kits (kitdoc.js, R3.8), another place: everything is white porcelain and square tile, at giant scale. The pieces are drawn
// here, not by platforms(): big smooth sweeps with a rolled rim and one painted line, against a square grid.
// The wall's grid has a pitch of 100 px, counted from the middle of the panel and from 30 px under its top: panels follow each other every 600 px, so the
// grid runs on through the whole level whichever panels meet, turned round or not.
// New kinds of box: `sweep arc | dip` (wide porcelain hills and hollows), `alcove <n>` (a tiled recess, open to the right; its floor is n px under its
// roof's top), `soap`, `rollp` (a toilet roll lying down), `brush` (a toothbrush: a bridge), `floatb` (a float ball on its arm); for the boss's room
// `rim`, `plate`, `lid` (all of them Iron: nobody eats those).
import { newLight } from '../../../claycraft/js/core/doc.js';
import { rectPath, ellipsePath } from '../../../claycraft/js/geom/path.js';
import { studio, boxed, fire, W, PW, PH, CX, CY, YARD } from './kitdoc.js';

const FARS = 4, TILE = 100, GX = 40, GY = 30;      // the grid: its pitch, and where a line crosses another, from the panel's corner
const WHITES = ['#b4c9d2', '#adc3cd', '#bccfd6', '#a6bdc9'], TINT = { mint: ['#79bdaa', '#8ccab8'], blue: ['#7badd2', '#90bcdc'], lilac: ['#a28fcb', '#b3a3d6'], pink: ['#dc90ab', '#e3a4ba'] };

export function buildBathKit() {
  const T = studio(8806, 'Flushed: the Bathroom', '#bcd6e0'), { rnd, J, pick, slab, blob, curve, run, doc, mat, layer, out, tube, box, farPipe } = T;
  Object.assign(doc.render.ambient, { color: '#e6f0f6', power: .22 });
  // ---- the wall: a little greyer than what stands before it, so that white stays readable on white
  mat('grout', 'Wall grout', '#8499a5', 'clay', { color2: '#718794', prints: .3, lumps: .5, mottle: .4, rough: .9 });
  mat('tile', 'Wall tile', '#b4c9d2', 'clay', { color2: '#9fb8c4', prints: .3, lumps: .35, rough: .34, spec: .5, coat: .3, mottle: .25 });
  mat('wporc', 'Wall porcelain', '#cddbe0', 'clay', { color2: '#b6c8d0', prints: .2, lumps: .25, rough: .28, spec: .6, coat: .4, mottle: .2 });      // the white things on the wall: duller than what he can stand on
  // ---- what is on it, and what he stands on
  mat('porc', 'Porcelain', '#fbf9f3', 'shiny', { rough: .17, spec: .8, coat: .7, lumps: .2, prints: .08 });
  mat('enam', 'Porcelain mint', '#74cdb3', 'shiny', { rough: .2, spec: .75, coat: .6, lumps: .2, prints: .08 });
  mat('shelf', 'Tile white', '#f1f2ee', 'clay', { color2: '#d9e2e4', prints: .3, lumps: .3, rough: .3, spec: .55, coat: .35, mottle: .2 });
  mat('bisc', 'Bare porcelain', '#a9a6c0', 'clay', { color2: '#8c8aa8', prints: .4, lumps: .4, mottle: .3 });
  mat('chrome', 'Chrome', '#a4b1bd', 'shiny', { color2: '#66758a', rough: .12, lumps: .25, mottle: .35 });
  mat('mint', 'Mint', '#5cc4a6', 'clay', { prints: .25, lumps: .3, rough: .4, spec: .5, coat: .25 }); mat('blue', 'Baby blue', '#62aee4', 'clay', { prints: .25, lumps: .3, rough: .4, spec: .5, coat: .25 });
  mat('lilac', 'Lilac', '#a585d6', 'clay', { prints: .25, lumps: .3, rough: .4, spec: .5, coat: .25 }); mat('pink', 'Bath pink', '#f07ba6', 'clay', { prints: .35, lumps: .35, rough: .5, spec: .4, coat: .15 });
  mat('yell', 'Duck yellow', '#ffcf33', 'clay', { prints: .2, lumps: .25, rough: .35, spec: .55, coat: .3 }); mat('orange', 'Beak orange', '#f58a34', 'clay', { prints: .2 }); mat('ink', 'Ink', '#2c3344', 'clay', { prints: .1 });
  mat('towel', 'Towel pink', '#ee8fb2', 'matte', { color2: '#d96f98', lumps: .8, grain: .6, mottle: .5 });
  mat('glass', 'Mirror', '#a9d2e6', 'shiny', { color2: '#86b8d4', rough: .08, lumps: .1, mottle: .3 });
  mat('bpink', 'Bar pink', '#f293b4', 'clay', { color2: '#e2769d', prints: .2, lumps: .35, rough: .32, spec: .55, coat: .35, sss: .7 }); mat('bmint', 'Bar mint', '#82d6ba', 'clay', { color2: '#5fbfa2', prints: .2, lumps: .35, rough: .32, spec: .55, coat: .35, sss: .7 }); mat('blil', 'Bar lilac', '#b89ae0', 'clay', { color2: '#9c7ccc', prints: .2, lumps: .35, rough: .32, spec: .55, coat: .35, sss: .7 });
  mat('tissue', 'Tissue', '#f7f1e6', 'matte', { color2: '#e2dccf', prints: .2, lumps: .6, grain: .5, mottle: .3 }); mat('core', 'Cardboard', '#b88a5e', 'clay', { color2: '#94683f', prints: .5, mottle: .4 });
  // the boss's room: what nobody eats or blows up. It is white; only its name is Iron, because the game knows that name
  mat('iron', 'Iron', '#fbf9f3', 'shiny', { rough: .17, spec: .8, coat: .7, lumps: .2, prints: .08 });
  // food: as in the other kits
  mat('cheese', 'Food cheese', '#ffbf1f', 'matte', { color2: '#ffe48a' }); mat('pea', 'Food peas', '#6ccb2f', 'matte', { color2: '#b9ee6a' }); mat('corn', 'Food corn', '#ffe23b', 'matte', { color2: '#fff3a0' });
  mat('carrot', 'Food carrot', '#ff7420', 'plastic', { color2: '#ffb04a' }); mat('crust', 'Food crust', '#a4602a', 'shiny', { color2: '#e2b06c' }); mat('dough', 'Food dough', '#f3cf94', 'matte', { color2: '#fff0cf' });
  mat('sausage', 'Food sausage', '#d0453c', 'matte', { color2: '#f79a86' }); mat('icing', 'Food icing', '#ff66ad', 'matte', { color2: '#ffd0e6' }); mat('chip', 'Food chip', '#eeb23c', 'matte', { color2: '#ffe3a0' });
  // the distance: a sunny bathroom
  mat('fdeep', 'Far wall', '#8fb9c9', 'clay', { prints: 0, lumps: .5 }); mat('fline', 'Far grout', '#79a3b6', 'clay', { prints: 0 }); mat('fwhite', 'Far porcelain', '#f8f8f4', 'clay', { prints: 0, spec: .5, rough: .35 }); mat('fchrome', 'Far chrome', '#8fa0b0', 'clay', { prints: 0, spec: .7, rough: .25 });
  mat('fpink', 'Far pink', '#f07ea6', 'clay', { prints: 0 }); mat('fmint', 'Far mint', '#5fc4a8', 'clay', { prints: 0 }); mat('flil', 'Far lilac', '#a78bd6', 'clay', { prints: 0 }); mat('fyell', 'Far yellow', '#ffd040', 'clay', { prints: 0 }); mat('glow', 'Glow', '#fff4dc', 'matte'); mat('mark', 'Marker', '#ffe14d', 'matte');
  // terrain without pictures: only the colours and the finish count. Paper pulp is the soft filling, Scale the hard lumps in it
  mat('p1', 'Paper pulp cream', '#f3e8d2', 'matte', { color2: '#fffaf0' }); mat('p2', 'Paper pulp rose', '#f0c3cd', 'matte', { color2: '#fdeaee' }); mat('p3', 'Paper pulp sky', '#bcd5ea', 'matte', { color2: '#eaf4fc' });
  mat('k1', 'Scale ochre', '#c2a978', 'clay', { color2: '#e8dab4' }); mat('k2', 'Scale green', '#8fae9c', 'clay', { color2: '#cfe2d2' });
  mat('s1', 'Soft clay bath salts', '#c3a9e2', 'clay', { color2: '#eadcf6' }); mat('s2', 'Soft clay foam mint', '#a5dcc9', 'clay', { color2: '#e2f6ee' }); mat('s3', 'Soft clay face cream', '#f4cfae', 'clay', { color2: '#fdeedd' });
  mat('t1', 'Tough clay limescale', '#b39c6e', 'plastic', { color2: '#e0d0a4' });
  mat('h1', 'Hanging clay scale', '#8aa79a', 'clay', { color2: '#cddfd2' }); mat('h2', 'Hanging clay lilac', '#927cc0', 'clay', { color2: '#cdbfe8' }); mat('h3', 'Hanging clay steel blue', '#7ea3bd', 'clay', { color2: '#c0d8e6' });
  mat('w1', 'Side wall sea green', '#4b9d97', 'clay', { color2: '#8ccac2' }); mat('w2', 'Side wall bath blue', '#5b94c4', 'clay', { color2: '#9cc6e6' }); mat('w3', 'Side wall violet', '#8472b4', 'clay', { color2: '#b9abdc' }); mat('w4', 'Side wall rose', '#cf7896', 'clay', { color2: '#efb0c4' });
  mat('f1', 'Floor bath mat', '#e8779f', 'clay', { color2: '#f7b4ca' }); mat('f2', 'Floor blue tile', '#6f9fc0', 'clay', { color2: '#a9cbe0' });

  // ---- shapes of this place
  const calm = (p, ...at) => { for (const i of at) for (const k of ['ix', 'iy', 'ox', 'oy']) p.nodes[i][k] *= .3; return p; };      // no overshoot at the corners
  /** straight sides with rounded corners: [x, y, radius of that corner] */
  const poly = (pts, r = 10) => { const nodes = []; pts.forEach(([x, y, q = r], i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], u = Math.hypot(a[0] - x, a[1] - y), v = Math.hypot(b[0] - x, b[1] - y), d = Math.min(q, u * .49, v * .49), U = [(a[0] - x) / u * d, (a[1] - y) / u * d], V = [(b[0] - x) / v * d, (b[1] - y) / v * d]; nodes.push({ x: x + U[0], y: y + U[1], ix: 0, iy: 0, ox: -U[0] * .55, oy: -U[1] * .55, c: 1, w: 1 }, { x: x + V[0], y: y + V[1], ix: -V[0] * .55, iy: -V[1] * .55, ox: 0, oy: 0, c: 1, w: 1 }); }); return { closed: true, nodes }; };
  const disc = (l, n, m, x, y, r, h, o) => out(l, n, m, x, y, ellipsePath(r), h, o);
  const ring = (l, n, m, x, y, r, w, h, o) => out(l, n, m, x, y, [ellipsePath(r), ellipsePath(r - w)], h, o);
  /** a chain of beads from (x, y) down */
  const beads = (l, m, x, y0, y1, r, step, d = 1) => { tube(l, 'Wire', m, curve([[x, y0], [x, y1]]), r * .35, r * .3 * d); for (let y = y0 + step / 2; y < y1; y += step) disc(l, 'Bead', m, x, y, r, r * 1.1 * d); };
  function duck(l, x, y, s, d = 1, m = 'yell', beak = 'orange', eye = 'ink') {      // standing on y
    out(l, 'Duck', m, x, y, curve([[-52 * s, -44 * s], [-34 * s, -34 * s], [0, -38 * s], [34 * s, -34 * s], [44 * s, -16 * s], [26 * s, 0], [-22 * s, 0], [-44 * s, -14 * s]], true), 22 * d); disc(l, 'Head', m, x + 22 * s, y - 56 * s, 25 * s, 24 * d);
    out(l, 'Beak', beak, x + 50 * s, y - 52 * s, ellipsePath(13 * s, 7 * s), 12 * d); disc(l, 'Eye', eye, x + 30 * s, y - 63 * s, 4 * s, 4 * d); out(l, 'Wing', m, x - 8 * s, y - 20 * s, ellipsePath(20 * s, 11 * s), 9 * d, { rot: -12 });
  }
  const bottle = (l, x, y, w, h, m, cap, d = 1) => { out(l, 'Bottle', m, x, y, curve([[-w / 2, 0], [-w / 2, -h * .62], [-w * .22, -h * .8], [w * .22, -h * .8], [w / 2, -h * .62], [w / 2, 0]], true), 18 * d); out(l, 'Bottle cap', cap, x, y - h * .88, rectPath(w * .44, h * .22, w * .1), 16 * d); };
  /** a toothbrush standing up, bristles to the right */
  const upright = (l, x, y, h, m, white, d = 1, rot = 0) => { const a = rot / 57.3, at = (u, v) => [x + u * Math.cos(a) + v * Math.sin(a), y + u * Math.sin(a) - v * Math.cos(a)], w = h * .075; out(l, 'Brush handle', m, ...at(0, h / 2), rectPath(w, h, w / 2), 12 * d, { rot }); for (let k = 0; k < 4; k++) out(l, 'Bristles', white, ...at(w * 1.1, h * (.95 - k * .065)), rectPath(w * 1.5, h * .05, 3), 11 * d, { rot }); };

  // ---- far panels: upright things at the same places in every panel of a layer, so that any panel fits under any other
  const grid = (l, X, Y, step, w) => { for (let x = step / 2; x < PW; x += step) out(l, 'Far line', 'fline', X + x, Y + PH / 2, rectPath(w, PH + 40), 3, { bevel: 1.5 }); for (let y = 30; y < PH; y += step) out(l, 'Far line', 'fline', X + PW / 2, Y + y, rectPath(PW + 40, w), 3, { bevel: 1.5 }); };
  {
    const l = layer('far 0.2 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c); box('far 0.2', X, Y, X + PW, Y + PH);
      out(l, 'Back sheet', 'fdeep', X + PW / 2, Y + PH / 2, rectPath(PW + 40, PH + 40), 4, { bevel: 2 }); grid(l, X, Y, 200, 12);
      if (c === 0) {      // the window: daylight through frosted glass, a blind half down
        out(l, 'glow window', 'glow', X + 640, Y + 330, rectPath(560, 400, 30), 4, { color: '#8a9a94' }); out(l, 'Window frame', 'fwhite', X + 640, Y + 330, [rectPath(620, 460, 44), rectPath(540, 380, 26)], 60); out(l, 'Bar', 'fwhite', X + 640, Y + 330, rectPath(26, 400, 8), 40); out(l, 'Bar', 'fwhite', X + 640, Y + 330, rectPath(560, 26, 8), 40);
        out(l, 'Sill', 'fwhite', X + 640, Y + 570, slab(720, 40, { r: 16 }), 80); duck(l, X + 860, Y + 566, 1.2, 2.5, 'fyell', 'fpink');
      }
      if (c === 1) {      // the bath, on feet
        for (const k of [-1, 1]) disc(l, 'Foot', 'fchrome', X + 640 + k * 260, Y + 545, 40, 50); out(l, 'Bath', 'fwhite', X + 640, Y + 280, curve([[-400, 0], [-200, 10], [0, 12], [200, 10], [400, 0], [380, 110], [300, 220], [150, 255], [0, 260], [-150, 255], [-300, 220], [-380, 110]], true), 110);
        out(l, 'Bath rim', 'fwhite', X + 640, Y + 262, rectPath(860, 44, 22), 60); for (let k = 0; k < 9; k++) disc(l, 'Foam', 'fwhite', X + 380 + k * 64 + J(14), Y + 244 + J(10), 40 + J(12), 40); tube(l, 'Tap', 'fchrome', run([[X + 950, Y + 260], [X + 950, Y + 130], [X + 850, Y + 130], [X + 850, Y + 180]], 46), 34, 40);
      }
      if (c === 2) {      // the basin under a round mirror
        out(l, 'glow mirror', 'glow', X + 640, Y + 230, ellipsePath(150), 4, { color: '#4a6a78' }); ring(l, 'Mirror frame', 'fmint', X + 640, Y + 230, 178, 34, 60); out(l, 'Column', 'fwhite', X + 640, Y + 560, rectPath(120, 260, 30), 60); out(l, 'Basin', 'fwhite', X + 640, Y + 470, curve([[-250, 0], [0, 6], [250, 0], [220, 70], [110, 120], [0, 126], [-110, 120], [-220, 70]], true), 90);
        out(l, 'Towel', 'fpink', X + 1040, Y + 320, rectPath(150, 300, 20), 50); out(l, 'Rail', 'fchrome', X + 1040, Y + 176, rectPath(230, 24, 12), 60);
      }
      if (c === 3) {      // the shower and its curtain
        tube(l, 'Shower arm', 'fchrome', run([[X + 330, Y + 640], [X + 330, Y + 120], [X + 560, Y + 120], [X + 560, Y + 190]], 60), 34, 46); out(l, 'Shower head', 'fchrome', X + 560, Y + 210, curve([[-40, -30], [40, -30], [120, 30], [0, 40], [-120, 30]], true), 60); for (let k = 0; k < 15; k++) disc(l, 'glow drop', 'glow', X + 470 + (k % 5) * 45, Y + 290 + (k / 5 | 0) * 90 + J(20), 8, 5, { color: '#8fb6c8' });
        for (let k = 0; k < 6; k++) out(l, 'Curtain', k & 1 ? 'flil' : 'fwhite', X + 800 + k * 66, Y + 350, rectPath(76, 480, 34), 46 + (k & 1) * 10); out(l, 'Curtain rail', 'fchrome', X + 960, Y + 112, rectPath(480, 24, 12), 60);
      }
    }
  }
  {
    const l = layer('far 0.4 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c), P = (...p) => p.map(q => [X + q[0], Y + q[1]]); box('far 0.4', X, Y, X + PW, Y + PH);
      for (const x of [290, 1000]) farPipe(l, 'fchrome', P([x, -20], [x, PH + 20]), 50, 44, 20, 'fwhite');
      if (c === 0) { farPipe(l, 'fwhite', P([-16, 480], [600, 480], [600, 190], [1296, 190]), 92, 60, 110, 'fchrome'); disc(l, 'Float', 'fpink', X + 800, Y + 420, 92, 70); out(l, 'Float arm', 'fchrome', X + 940, Y + 390, rectPath(170, 16, 8), 30, { rot: -12 }); }
      if (c === 1) { out(l, 'Shelf', 'fwhite', X + 640, Y + 400, slab(470, 34, { r: 16 }), 60); for (const [k, m, w, h] of [[-170, 'fmint', 80, 170], [-70, 'fpink', 70, 120], [30, 'flil', 90, 190]]) bottle(l, X + 640 + k, Y + 402, w, h, m, 'fwhite', 2.4); duck(l, X + 800, Y + 402, 1.1, 2.4, 'fyell', 'fpink'); }
      if (c === 2) { for (const [x, y, r] of [[600, 280, 130], [800, 430, 84]]) { disc(l, 'Roll', 'fwhite', X + x, Y + y, r, 60); ring(l, 'Roll core', 'fpink', X + x, Y + y, r * .36, r * .12, 26); } out(l, 'Shelf', 'fmint', X + 690, Y + 516, slab(420, 30, { r: 14 }), 60); }
      if (c === 3) { out(l, 'Cistern', 'fwhite', X + 640, Y + 310, rectPath(380, 230, 46), 80); out(l, 'Cistern lid', 'fwhite', X + 640, Y + 190, rectPath(430, 44, 20), 90); disc(l, 'Button', 'fchrome', X + 640, Y + 290, 36, 40); farPipe(l, 'fchrome', P([640, 430], [640, PH + 20]), 70, 50, 20, 'fwhite'); }
      for (let i = 0; i < 8; i++) { const r = 12 + rnd() * 22, x = X + 60 + rnd() * 1160, y = Y + 80 + rnd() * (PH - 160); ring(l, 'Bubble', 'fwhite', x, y, r, r * .24, 10); }
    }
  }
  {
    const l = layer('far 0.65 coarse'), G = [[[-10, 330, 420], [860, 1290, 270]], [[500, 900, 400], [980, 1290, 520]], [[180, 640, 470], [930, 1290, 300]], [[-10, 380, 280], [620, 1100, 450]]];
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c); box('far 0.65', X, Y, X + PW, Y + PH);
      for (const x of [150, 1130]) beads(l, 'fchrome', X + x, Y - 20, Y + PH + 20, 17, 50, 1.8);      // the chain's step goes twelve times into the 600 px from panel to panel
      for (const [i, [x0, x1, y]] of G[c].entries()) {
        const m = X + (x0 + x1) / 2, w = x1 - x0; out(l, 'Shelf', 'fwhite', m, Y + y, curve([[-w / 2, 0], [-w / 4, 0], [0, 0], [w / 4, 0], [w / 2, 0], [w * .46, 24], [w * .25, 44], [0, 50], [-w * .25, 44], [-w * .46, 24]], true), 50); out(l, 'Line', pick(['fmint', 'flil', 'fpink']), m, Y + y + 14, rectPath(w * .9, 7, 3), 8);
        const what = (i + c * 2) % 4, q = m + w * (.1 + J(.12)); if (what === 0) duck(l, q, Y + y, 1.1, 2, 'fyell', 'fpink'); else if (what === 1) { out(l, 'Cup', 'fmint', q, Y + y - 36, rectPath(70, 76, 14), 44); upright(l, q - 12, Y + y - 40, 130, 'fpink', 'fwhite', 2, -10); upright(l, q + 14, Y + y - 40, 120, 'flil', 'fwhite', 2, 12); } else if (what === 2) { for (const k of [0, 1]) out(l, 'Soap', k ? 'fpink' : 'fmint', q + k * 8, Y + y - 20 - k * 40, rectPath(120 - k * 20, 40, 18), 40); } else { bottle(l, q - 34, Y + y, 52, 110, 'flil', 'fwhite', 2); bottle(l, q + 28, Y + y, 46, 84, 'fmint', 'fchrome', 2); }
      }
      const gx = X + [600, 330, 760, 480][c]; tube(l, 'Cord', 'fchrome', curve([[gx, Y - 20], [gx, Y + 150]]), 9, 14); disc(l, 'glow globe', 'glow', gx, Y + 176, 34, 24, { color: '#d8d4c4' }); out(l, 'Collar', 'fchrome', gx, Y + 140, rectPath(40, 20, 8), 30);
    }
  }

  // ---- wall panels: square tiles, hand cut. Openings are whole tiles left out, with a chrome or porcelain rim and pastel tiles round them, and big round ones
  {
    const l = layer('wall', { z: 60 }), PANELS = [   // win: [column, row, columns, rows, pastel, rim]; eye: [x, y, radius, pastel, rim]; pipe: [material, width, points, collar]; put: things
      { win: [[1, 1, 4, 3, 'mint', 'wporc']], pipe: [['chrome', 34, [[790, 660], [790, 60]], 'wporc']], put: [['towel', 1040, 230, 'towel', 1]] },
      { eye: [[890, 330, 178, 'blue', 'chrome']], put: [['shelf', 370, 330, 'wporc', 1, 0], ['chain', 590, 40, 'pink', 1]] },
      { win: [[1, 2, 2, 2, 'pink', 'chrome'], [8, 1, 3, 3, 'pink', 'chrome']], put: [['mirror', 590, 320, 'mint', 1]] },
      { win: [[6, 1, 5, 3, 'lilac', 'wporc']], pipe: [['chrome', 32, [[-10, 480], [290, 480], [290, 60]], 'wporc']], put: [['duckie', 470, 380, 'wporc', 1], ['roll', 440, 560, 'chrome', .8]] },
      { eye: [[340, 340, 150, 'mint', 'wporc'], [940, 340, 150, 'mint', 'wporc']], put: [['taps', 640, 300, 'chrome', 1]] },
      { win: [[2, 1, 8, 2, 'blue', 'wporc']], put: [['roll', 360, 510, 'chrome', 1], ['shelf', 860, 560, 'wporc', .9, 1]] },
      { win: [[8, 1, 3, 4, 'mint', 'chrome']], pipe: [['chrome', 34, [[690, 60], [690, 660]], 'wporc']], put: [['cistern', 380, 320, 'wporc', 1]] },
      { eye: [[390, 320, 190, 'lilac', 'chrome']], put: [['shower', 830, 180, 'chrome', 1], ['sponge', 1090, 500, 'yell', 1]] },
      { win: [[1, 1, 3, 2, 'blue', 'wporc'], [5, 3, 3, 2, 'blue', 'wporc']], put: [['towel', 1030, 260, 'towel', .95], ['mirror', 690, 200, 'chrome', .55]] },
    ];
    const rod = (x, y, w, m, h = 14) => { out(l, 'Rail', m, x, y, rectPath(w, 15, 7), h + 8); for (const k of [-1, 1]) { disc(l, 'Rose', m, x + k * w / 2, y, 19, h); disc(l, 'Knob', m, x + k * w / 2, y, 10, h); } };
    const PUT = {
      towel(x, y, m, s) { out(l, 'Towel', m, x + 6 * s, y, poly([[-76 * s, -12 * s], [76 * s, -12 * s], [80 * s, 110 * s, 60], [78 * s, 226 * s], [28 * s, 219 * s, 30], [-20 * s, 230 * s, 30], [-78 * s, 222 * s], [-75 * s, 110 * s, 60]]), 15); for (const [k, h] of [[164, 16], [190, 8]]) out(l, 'Towel stripe', 'wporc', x + 6 * s, y + k * s, rectPath(150 * s, h * s, 3), 4); for (const k of [-34, 26]) tube(l, 'Fold', m, curve([[x + k * s, y + 20 * s], [x + (k + 5) * s, y + 90 * s], [x + (k - 2) * s, y + 150 * s]]), 9 * s, 5); rod(x, y - 6 * s, 220 * s, 'chrome'); },
      shelf(x, y, m, s, k) { out(l, 'Shelf', m, x, y, curve([[-140 * s, 0], [-70 * s, 0], [0, 0], [70 * s, 0], [140 * s, 0], [128 * s, 16 * s], [60 * s, 26 * s], [0, 29 * s], [-60 * s, 26 * s], [-128 * s, 16 * s]], true), 24); tube(l, 'Line', 'blue', curve([[x - 118 * s, y + 9 * s], [x, y + 11 * s], [x + 118 * s, y + 9 * s]]), 4, 3); if (k) { bottle(l, x - 84 * s, y + 2, 50 * s, 118 * s, 'lilac', 'wporc'); bottle(l, x - 26 * s, y + 2, 44 * s, 86 * s, 'mint', 'chrome'); out(l, 'Soap', 'bpink', x + 62 * s, y - 16 * s, rectPath(94 * s, 34 * s, 15 * s), 18); } else { duck(l, x + 70 * s, y + 3, .95 * s); upright(l, x - 78 * s, y - 40 * s, 128 * s, 'pink', 'wporc', 1, -12); upright(l, x - 52 * s, y - 40 * s, 122 * s, 'blue', 'wporc', 1, 10); out(l, 'Cup', 'mint', x - 64 * s, y - 32 * s, poly([[-35 * s, -38 * s], [35 * s, -38 * s], [28 * s, 34 * s], [-28 * s, 34 * s]], 9 * s), 22); } },
      chain(x, y, m, s) { beads(l, 'chrome', x, y, y + 330 * s, 9 * s, 23 * s); out(l, 'Plug', m, x, y + 356 * s, curve([[-24 * s, -20 * s], [24 * s, -20 * s], [44 * s, 16 * s], [36 * s, 28 * s], [-36 * s, 28 * s], [-44 * s, 16 * s]], true), 22); ring(l, 'Eyelet', 'chrome', x, y + 332 * s, 13 * s, 5 * s, 8); },
      mirror(x, y, m, s) { disc(l, 'Mirror', 'glass', x, y, 112 * s, 8); for (const [a, b, w, k] of [[-22, -20, 20, 118], [14, 8, 9, 110]]) out(l, 'Glint', 'wporc', x + a * s, y + b * s, rectPath(w * s, k * s, 6), 2, { rot: 38 }); ring(l, 'Mirror rim', m, x, y, 128 * s, 24 * s, 18); for (let k = 0; k < 8; k++) disc(l, 'Stud', 'wporc', x + Math.cos(k * .785) * 116 * s, y + Math.sin(k * .785) * 116 * s, 6 * s, 5); },
      duckie(x, y, m, s) { out(l, 'Dish', m, x, y, curve([[-84 * s, 0], [0, 4 * s], [84 * s, 0], [60 * s, 26 * s], [0, 34 * s], [-60 * s, 26 * s]], true), 24); duck(l, x, y + 5 * s, 1.15 * s); },
      roll(x, y, m, s) { out(l, 'Sheet', 'tissue', x + 34 * s, y + 66 * s, poly([[-30 * s, -60 * s], [28 * s, -60 * s], [28 * s, 44 * s], [0, 38 * s, 20], [-30 * s, 45 * s]], 5), 6); disc(l, 'Roll', 'tissue', x, y, 64 * s, 22); for (const r of [52, 40]) ring(l, 'Winding', 'tissue', x, y, r * s, 4 * s, 3, { color: '#ddd5c6' }); ring(l, 'Core', 'core', x, y, 25 * s, 8 * s, 6); disc(l, 'Peg', m, x, y, 15 * s, 14); },
      taps(x, y, m, s) {
        for (const k of [-1, 1]) { const a = x + k * 88 * s; disc(l, 'Rose', m, a, y, 32 * s, 12); for (const r of [20, 110]) out(l, 'Tap arm', m, a, y, rectPath(84 * s, 17 * s, 8 * s), 16, { rot: r }); disc(l, 'Tap cap', k < 0 ? 'pink' : 'blue', a, y, 14 * s, 20); }
        disc(l, 'Rose', m, x, y + 12 * s, 38 * s, 14); tube(l, 'Spout', m, curve([[x, y + 12 * s], [x, y + 50 * s], [x + 4 * s, y + 92 * s]]), 34 * s, 26); ring(l, 'Spout lip', m, x + 4 * s, y + 98 * s, 21 * s, 8 * s, 26); out(l, 'Drop', 'glass', x + 4 * s, y + 156 * s, curve([[0, -22 * s], [12 * s, 4 * s], [0, 16 * s], [-12 * s, 4 * s]], true), 12);
      },
      cistern(x, y, m, s) { out(l, 'Cistern', m, x, y + 24 * s, poly([[-150 * s, -90 * s], [150 * s, -90 * s], [128 * s, 94 * s, 46 * s], [-128 * s, 94 * s, 46 * s]]), 28, { bevel: 26 }); out(l, 'Cistern lid', m, x, y - 72 * s, rectPath(330 * s, 36 * s, 16 * s), 34); out(l, 'Line', 'blue', x, y - 40 * s, rectPath(270 * s, 6 * s, 3), 4); disc(l, 'Button', 'chrome', x + 92 * s, y - 6 * s, 24 * s, 12); disc(l, 'Button middle', 'chrome', x + 92 * s, y - 6 * s, 14 * s, 8); out(l, 'Outlet', 'chrome', x, y + 136 * s, rectPath(44 * s, 44 * s, 8), 18); out(l, 'Outlet ring', 'chrome', x, y + 160 * s, rectPath(66 * s, 18 * s, 8), 22); },
      shower(x, y, m, s) { tube(l, 'Hose', m, curve([[x + 6 * s, y + 10 * s], [x + 60 * s, y + 160 * s], [x + 20 * s, y + 320 * s], [x - 70 * s, y + 350 * s], [x - 110 * s, y + 250 * s], [x - 96 * s, y + 160 * s]]), 14 * s, 12); disc(l, 'Rose', m, x - 96 * s, y + 150 * s, 28 * s, 16); out(l, 'Shower handle', m, x + 2 * s, y - 6 * s, rectPath(24 * s, 110 * s, 12 * s), 20, { rot: 24 }); disc(l, 'Shower head', m, x + 34 * s, y - 72 * s, 56 * s, 24); disc(l, 'Shower face', 'wporc', x + 34 * s, y - 72 * s, 40 * s, 5); for (let k = 0; k < 9; k++) { const a = k * .785, r = k < 8 ? 25 * s : 0; disc(l, 'Hole', 'ink', x + 34 * s + Math.cos(a) * r, y - 72 * s + Math.sin(a) * r, 3.6 * s, 2); } },
      sponge(x, y, m, s) { tube(l, 'String', 'wporc', curve([[x, y - 118 * s], [x - 16 * s, y - 84 * s], [x, y - 52 * s], [x + 16 * s, y - 84 * s], [x, y - 118 * s]]), 5 * s, 5); disc(l, 'Hook', 'chrome', x, y - 118 * s, 12 * s, 18); out(l, 'Sponge', m, x, y, slab(150 * s, 90 * s, { r: 26 * s, wob: 5 }), 26, {}).y -= 48 * s; for (let k = 0; k < 12; k++) disc(l, 'Pore', 'orange', x - 58 * s + (k % 4) * 38 * s + J(8), y - 30 * s + (k / 4 | 0) * 26 * s + J(6), (4 + 3 * rnd()) * s, 2, { color: '#e2a51e' }); },
    };
    const motif = (x, y, k) => {      // one tile in a dozen has a picture pressed on it
      const m = pick(['mint', 'blue', 'lilac', 'pink']); if (k === 0) out(l, 'Drop', m, x, y + 2, curve([[0, -26], [15, 6], [0, 21], [-15, 6]], true), 6); else if (k === 1) { for (let q = 0; q < 5; q++) out(l, 'Petal', m, x + Math.sin(q * 1.257) * 15, y - Math.cos(q * 1.257) * 15, ellipsePath(10, 12), 6, { rot: q * 72 }); disc(l, 'Eye', 'yell', x, y, 7, 7); }
      else if (k === 2) { ring(l, 'Bubble', m, x - 6, y + 5, 19, 5, 5); ring(l, 'Bubble', m, x + 17, y - 14, 10, 4, 5); } else { out(l, 'Fish', m, x - 4, y, ellipsePath(20, 12), 7); out(l, 'Tail', m, x + 20, y, curve([[-8, 0], [9, -12], [5, 0], [9, 12]], true), 6); disc(l, 'Eye', 'ink', x - 14, y - 3, 2.6, 3); }
    };
    const each = f => PANELS.forEach((p, c) => f(p, CX(c), CY(c), c));
    each((p, X, Y) => {
      box('wall', X, Y, X + PW, Y + PH); out(l, 'Sheet', 'grout', X + PW / 2, Y + (GY - 4 + PH + 10) / 2, rectPath(PW + 40, PH + 14 - GY), 6, { bevel: 4 });
      const wins = p.win || [], eyes = p.eye || []; for (let r = 0; r < 7; r++) for (let c = -1; c < 13; c++) {
        const x = GX + (c + .5) * TILE, y0 = GY + r * TILE, h = Math.min(TILE, PH + 8 - y0), y = y0 + h / 2; if (wins.some(([a, b, w, k]) => c >= a && c < a + w && r >= b && r < b + k) || eyes.some(([a, b, R]) => Math.hypot(x - a, y - b) < R - 62)) continue;
        const by = wins.find(([a, b, w, k]) => c >= a - 1 && c <= a + w && r >= b - 1 && r <= b + k), eye = eyes.find(([a, b, R]) => Math.hypot(x - a, y - b) < R + 44), tint = by ? by[4] : eye ? eye[3] : null;
        out(l, 'Tile', 'tile', X + x + J(1.2), Y + y + J(1), rectPath(TILE - 9 + J(1.5), h - 9 + J(1.5), 9), 7 + J(1), { rot: J(.5), color: tint ? (by && (c + r & 1) ? pick(WHITES) : pick(TINT[tint])) : pick(WHITES), bevel: 6 });
        if (!tint && r > 0 && r < 6 && c >= 0 && c < 12 && rnd() < .1 && !(p.put || []).some(([, a, b]) => Math.abs(a - x) < 190 && y - b < 380 && y - b > -170) && !(p.pipe || []).length) motif(X + x, Y + y, rnd() * 4 | 0);
      }
    });
    each((p, X, Y) => { for (const [a, b, w, k] of p.win || []) out(l, 'Opening', 'grout', X + GX + (a + w / 2) * TILE, Y + GY + (b + k / 2) * TILE, rectPath(w * TILE - 6, k * TILE - 6, 26), 60, { op: 'subtract', bevel: 5 }); for (const [a, b, R] of p.eye || []) out(l, 'Opening', 'grout', X + a, Y + b, ellipsePath(R), 60, { op: 'subtract', bevel: 5 }); });
    each((p, X, Y) => {
      for (const [a, b, w, k, , m] of p.win || []) out(l, 'Frame', m, X + GX + (a + w / 2) * TILE, Y + GY + (b + k / 2) * TILE, [rectPath(w * TILE + 16, k * TILE + 16, 34), rectPath(w * TILE - 20, k * TILE - 20, 20)], 15); for (const [a, b, R, , m] of p.eye || []) { ring(l, 'Frame', m, X + a, Y + b, R + 22, 30, 17); for (let k = 0; k < 12; k++) disc(l, 'Stud', m === 'wporc' ? 'chrome' : 'wporc', X + a + Math.cos(k * .5236 + .26) * (R + 8), Y + b + Math.sin(k * .5236 + .26) * (R + 8), 5.5, 5); }
      for (const [m, w, pts, cm] of p.pipe || []) {
        const q = pts.map(a => [X + a[0], Y + (a[1] === 660 ? 676 : a[1])]); tube(l, 'Pipe', m, run(q, 62), w, w * .5, { caps: 'flat' });
        for (let k = 0; k < q.length - 1; k++) { const [a, b] = [q[k], q[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), up = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]); for (let d = 100; d < L - 30; d += 200) out(l, 'Collar', cm, a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L, up ? rectPath(w * 1.5, 26, 11) : rectPath(26, w * 1.5, 11), 9, { bevel: 8 }); }
        for (const [e, f] of [[q[0], q[1]], [q[q.length - 1], q[q.length - 2]]]) if (e[0] > X && e[0] < X + PW && e[1] < Y + PH) disc(l, 'Rose', cm, e[0], e[1], w, 12);
      }
      for (const [k, x, y, m, s, o] of p.put || []) PUT[k](X + x, Y + y, m, s, o);
    });
  }

  // ---- the pieces. Each is drawn round (0, 0) = the middle of its top line and gets a box; the game takes whatever lies in the box
  let bottom = 0;
  {
    const l = layer('pieces'); let px = 16, py = YARD, row = 0;
    const queue = [], place = (...a) => queue.push(a);      // put down at the end, the tallest first: they lie closer together so
    const lay = (name, w, up, down, draw) => { w += 24; if (px + w > W - 8) { px = 16; py += row + 16; row = 0; } const x = Math.round((px + w / 2) / 4) * 4, y = Math.ceil((py + up) / 4) * 4; box(name, x - w / 2, y - up, x + w / 2, y + down); draw(x, y); px += w + 20; row = Math.max(row, up + down + 4); bottom = Math.max(bottom, y + down); };
    const LINE = { porc: 'blue', enam: 'porc' };
    /** a slab of porcelain, glossy and all of a piece: y = f(u) on top, y = g(u) underneath, bare clay showing under it, a painted line along the top. lip: its ends are folded over, as a basin's are */
    function sweep(m, x, y, w, f, g, { lip = 0, foot = null } = {}) {
      const q = w / 2, n = Math.max(6, Math.round(w / 42)), along = (Q, h, back) => Array.from({ length: n + 1 }, (_, i) => { const u = Q * Math.sin((i / n - .5) * Math.PI) * (back ? -1 : 1); return [u, h(u)]; }), even = (Q, h) => Array.from({ length: n + 1 }, (_, i) => { const u = Q * (2 * i / n - 1); return [u, h(u)]; });
      if (foot) foot(); out(l, 'Bare edge', 'bisc', x, y, curve([...even(q * .9, u => f(u) + 12), ...along(q * .9, u => g(u) + 7 * Math.cos(u / q * 1.6), true)], true), 15, { bevel: 8 });
      out(l, 'Skin', m, x, y, calm(curve([...even(q - 7, f), [q, f(q) + 9], ...along(q - 9, g, true), [-q, f(-q) + 9]], true), 0, n), 30, { bevel: 20 });
      if (lip) for (const k of [-1, 1]) out(l, 'Lip', m, x + k * (q - lip / 2), y + 13, rectPath(lip, 25, 12), 33, { bevel: 11 });
      tube(l, 'Painted line', LINE[m], curve(even(q - (lip ? lip + 8 : 22), u => f(u) + 13).map(([a, b]) => [x + a, y + b])), 5, 3.5);
    }
    const waste = (x, y, s = 1) => () => { out(l, 'Waste', 'chrome', x, y - 4, rectPath(46 * s, 34 * s, 8), 18); out(l, 'Waste ring', 'chrome', x, y + 6 * s, rectPath(64 * s, 13 * s, 6), 23); };      // where the water goes, under a hollow
    /** the outside of a basin: from the lips it drops quickly, then lies nearly flat; as deep as d */
    const tub = (w, d, e = 3) => u => 24 + (d - 24) * Math.max(0, 1 - Math.abs(2 * u / (w - 18)) ** e) ** .75;

    // ledges: a basin's lip; a tiled shelf; a towel rail
    const tiles = (x, y, w, m, size = 26, h = 26) => { const n = Math.max(2, Math.round(w / size)), s = w / n; for (let i = 0; i < n; i++) out(l, 'Little tile', m, x - w / 2 + s * (i + .5), y, rectPath(s - 4, h - 4, 4), 5, { rot: J(.8), bevel: 4, ...(i & 1 && { color: '#ffffff' }) }); };
    const LEDGES = {
      porc(x, y, w) { sweep('porc', x, y, w + 6, () => 0, tub(w + 6, 34), { lip: 30 }); },
      tile(x, y, w) { out(l, 'Shelf', 'shelf', x, y + 18, rectPath(w + 4, 36, 5), 22, { bevel: 7 }); out(l, 'Nosing', 'porc', x, y + 5, rectPath(w + 4, 10, 4), 6, { bevel: 4 }); tiles(x, y + 22, w - 4, 'mint'); },
      rail(x, y, w) { out(l, 'Rail', 'chrome', x, y + 11, rectPath(w, 22, 11), 24); if (w > 130) { const a = Math.round(w * .4), k = w * .1; out(l, 'Hung towel', 'towel', x + k, y, poly([[-a / 2, 0, 5], [a / 2, 0, 5], [a / 2, 37], [0, 34, 20], [-a / 2, 38]], 6), 10); out(l, 'Stripe', 'porc', x + k, y + 28, rectPath(a - 4, 4, 2), 3); } for (const k of [-1, 1]) { disc(l, 'End', 'chrome', x + k * (w / 2 - 13), y + 14, 14, 30); disc(l, 'Cap', k < 0 ? 'pink' : 'blue', x + k * (w / 2 - 13), y + 14, 6, 5); } },
    };
    for (const s of ['porc', 'tile', 'rail']) for (const w of [112, 164, 224, 304, 400]) place('ledge', w, 12, s === 'porc' ? 52 : 44, (x, y) => LEDGES[s](x, y, w));

    // the curves every kit has, in white and in mint
    for (const m of ['porc', 'enam']) {
      for (const [w, r] of [[220, 64], [300, 116]]) { const q = w / 2, f = x => { const t = Math.max(0, Math.min(1, (x + q - 46) / (w - 92))); return r * (1 - t * t * (3 - 2 * t)); }; place('ramp', w, 12, r + 48, (x, y) => sweep(m, x, y, w, f, u => f(u) + 34)); }
      for (const [w, r] of [[230, 40], [340, 70]]) place('arc', w, 12, r + 40, (x, y) => { const f = u => r * (2 * u / w) ** 2; sweep(m, x, y, w, f, u => f(u) + 28 + (r - f(u)) * .42); });
      { const w = 300; place('dip', w, 12, 100, (x, y) => sweep(m, x, y, w, u => 44 * Math.max(0, 1 - (2.3 * u / w) ** 2), tub(w, 82), { lip: 40, foot: waste(x, y + 86) })); }
      { const w = 420; place('wave', w, 12, 84, (x, y) => sweep(m, x, y, w, u => 18 - 18 * Math.cos(u / w * 12.6), u => 46 + .42 * (18 - 18 * Math.cos(u / w * 12.6)))); }
      for (const [w, d] of [[460, 84], [640, 96]]) place('bowl', w, 12, d + 60, (x, y) => {      // flat lips to stand on, sides he can walk out of
        const q = w / 2, L = 68, S = d * 1.15, f = u => { const t = Math.max(0, Math.min(1, (q - Math.abs(u) - L) / S)); return d * t * t * (3 - 2 * t); };
        sweep(m, x, y, w, f, tub(w, d + 40, 3.4), { lip: 58, foot: () => out(l, 'Foot', m, x, y + d + 40, poly([[-w * .15, -14], [w * .15, -14], [w * .19, 17], [-w * .19, 17]], 8), 24) });
      });
    }
    // the big sweeps: a hill or a hollow, level at its middle and at both ends
    const wide = (kind, w, r, m) => { const f = kind === 'arc' ? u => r * Math.sin(Math.PI * u / w) ** 2 : u => r * Math.cos(Math.PI * u / w) ** 2; place('sweep ' + kind, w, 12, r + (kind === 'arc' ? 40 : 72), (x, y) => sweep(m, x, y, w, f, kind === 'arc' ? u => f(u) + 30 + (r - f(u)) * .5 : tub(w, r + 46), kind === 'arc' ? {} : { lip: 52, foot: waste(x, y + r + 52, 1.25) })); };
    for (const [k, w, r, m] of [['arc', 520, 60, 'porc'], ['dip', 520, 76, 'porc'], ['arc', 520, 60, 'enam'], ['dip', 520, 76, 'enam'], ['arc', 760, 84, 'porc'], ['dip', 760, 100, 'porc']]) wide(k, w, r, m);

    // alcoves: roof, back and floor in one piece, open to the right. He stands 132 px under the roof
    const ROOF = 32, AIR = 132, FLOOR = ROOF + AIR, BACK = 34;
    for (const [m, w] of [['mint', 176], ['mint', 248], ['mint', 336], ['mint', 440], ['lilac', 248], ['lilac', 336]]) place('alcove ' + FLOOR, w, 12, FLOOR + 40, (x, y) => {
      const q = w / 2, H = FLOOR + 36, e = 20, r = rectPath(1, 1).nodes.length && [[-q, 6], [-q + 6, 0], [q - 8, 0], [q, 8], [q, ROOF - 8], [q - 8, ROOF], [-q + BACK + e, ROOF], [-q + BACK, ROOF + e], [-q + BACK, FLOOR - e], [-q + BACK + e, FLOOR], [q - 8, FLOOR], [q, FLOOR + 8], [q, H - 6], [q - 6, H], [-q + 6, H], [-q, H - 6]], p = curve(r, true);
      for (const n of p.nodes) n.ix = n.iy = n.ox = n.oy = 0; const g = p.nodes, K = .55; Object.assign(g[6], { ox: -e * K }); Object.assign(g[7], { iy: -e * K }); Object.assign(g[8], { oy: e * K }); Object.assign(g[9], { ix: -e * K });
      out(l, 'Alcove', 'shelf', x, y, p, 26, { bevel: 7 }); tiles(x + 2, y + 21, w - 8, m, 30, 20); tiles(x + 2, y + FLOOR + 23, w - 8, m, 30, 24); for (let k = 0; k < 4; k++) out(l, 'Little tile', m, x - q + BACK / 2, y + ROOF + (k + .5) * AIR / 4, rectPath(BACK - 8, AIR / 4 - 4, 4), 5, { rot: J(.8), bevel: 4, ...(k & 1 && { color: '#ffffff' }) });
      out(l, 'Nosing', 'porc', x, y + 5, rectPath(w, 10, 4), 6, { bevel: 4 }); out(l, 'Nosing', 'porc', x + BACK / 2, y + FLOOR + 5, rectPath(w - BACK, 10, 4), 6, { bevel: 4 });
    });

    // blocks and stones: a pedestal, a tiled plinth, an upturned beaker
    const pedestal = (m, x, y, w, h) => { const q = w / 2, k = Math.min(16, w * .15), c = Math.min(26, h * .3); out(l, 'Pedestal', m, x, y, poly([[-q, 0, 7], [q, 0, 7], [q, 15], [q - k, c, 16], [q - k, h - c * .7, 16], [q - 3, h - 9, 6], [q - 3, h, 5], [-q + 3, h, 5], [-q + 3, h - 9, 6], [-q + k, h - c * .7, 16], [-q + k, c, 16], [-q, 15]]), 28, { bevel: 17 }); tube(l, 'Painted line', LINE[m], curve([[x - q + 10, y + 10], [x, y + 10], [x + q - 10, y + 10]]), 4.5, 3.5); };
    const BLOCKS = {
      porc: (x, y, w, h) => pedestal('porc', x, y, w + 4, h + 2),
      tile(x, y, w, h) { out(l, 'Plinth', 'shelf', x, y + (h + 2) / 2, rectPath(w + 4, h + 2, 5), 24, { bevel: 7 }); out(l, 'Nosing', 'porc', x, y + 5, rectPath(w + 4, 10, 4), 6, { bevel: 4 }); const n = Math.round(w / 40), s = (w - 2) / n, k = Math.round((h - 12) / s), t = (h - 12) / k; for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) out(l, 'Little tile', 'blue', x - (w - 2) / 2 + s * (i + .5), y + 11 + t * (j + .5), rectPath(s - 4, t - 4, 5), 5, { rot: J(1), bevel: 4, ...(i + j & 1 && { color: '#ffffff' }) }); },
      beaker(x, y, w, h) { const q = w / 2; out(l, 'Beaker', 'pink', x, y, poly([[-q + 5, 0, 9], [q - 5, 0, 9], [q + 2, h + 2, 8], [-q - 2, h + 2, 8]]), 28, { bevel: 18 }); for (const k of h > 100 ? [.24, .5, .86] : [.3, .84]) out(l, 'Ridge', 'porc', x, y + h * k, rectPath(w - 9 + k * 12, 6, 3), 4); },
    };
    for (const s of ['porc', 'tile', 'beaker']) for (const [w, h] of [[84, 72], [132, 76], [88, 140]]) place('block', w, 12, h + 12, (x, y) => BLOCKS[s](x, y, w, h));
    place('stone', 76, 12, 116, (x, y) => pedestal('porc', x, y, 80, 106));
    place('stone', 76, 12, 116, (x, y) => { out(l, 'Plug', 'pink', x, y, poly([[-40, 0, 9], [40, 0, 9], [34, 26, 10], [20, 40, 10], [20, 68, 10], [39, 98, 10], [39, 108, 5], [-39, 108, 5], [-39, 98, 10], [-20, 68, 10], [-20, 40, 10], [-34, 26, 10]]), 28, { bevel: 16 }); out(l, 'Plug ring', 'chrome', x, y + 50, rectPath(56, 13, 6), 14); });

    // things left lying about, as big as furniture
    for (const m of ['bpink', 'bmint', 'blil']) for (const [w, h] of [[132, 56], [200, 72]]) place('soap', w, 12, h + 4, (x, y) => { out(l, 'Soap', m, x, y, slab(w, h, { r: h * .4, wob: 1.5 }), 30, { bevel: h * .36 }); out(l, 'Pressed oval', m, x, y + h * .53, ellipsePath(w * .33, h * .25), 4, { op: 'subtract', bevel: 5 }); out(l, 'Letters', m, x, y + h * .53, rectPath(w * .4, 6, 3), 4); for (const [a, b, r] of [[-.4, .24, 6], [-.34, .13, 3.5], [.41, .78, 5]]) disc(l, 'Suds', 'porc', x + a * w, y + b * h, r, 5); });
    for (const d of [128, 176]) place('rollp', d + 8, 12, d + 12, (x, y) => {      // seen from its end; the last sheet hangs down on the right
      const r = d / 2; out(l, 'Last sheet', 'tissue', x + r - 9, y + r + 22, rectPath(17, d * .62, 5), 12); disc(l, 'Roll', 'tissue', x, y + r, r, 32, { bevel: 14 }); for (const k of [.84, .68, .53]) ring(l, 'Winding', 'tissue', x, y + r, r * k, 3.5, 3, { color: '#d3cabb' }); ring(l, 'Core', 'core', x, y + r, r * .38, r * .11, 8); disc(l, 'Core inside', 'core', x, y + r, r * .27, 2, { color: '#6e4c30' });
    });
    place('rollp', 236, 12, 144, (x, y) => {      // seen from the side
      out(l, 'Roll', 'tissue', x - 6, y, poly([[-102, 0, 14], [98, 0, 20], [120, 36, 30], [120, 98, 30], [98, 134, 20], [-102, 134, 14], [-114, 98, 40], [-114, 36, 40]]), 34, { bevel: 24 }); out(l, 'Flap', 'tissue', x - 22, y + 82, rectPath(150, 92, 5), 5); for (let k = 0; k < 9; k++) disc(l, 'Perforation', 'tissue', x - 88 + k * 16.5, y + 44, 2.6, 2, { color: '#cfc6b6' }); for (const [a, b] of [[-62, 66], [-22, 66], [18, 66], [-42, 92], [-2, 92]]) disc(l, 'Pressed dot', 'pink', x + a, y + b, 5, 3, { color: '#f6b3c8' });
      out(l, 'Roll end', 'tissue', x + 92, y + 66, ellipsePath(23, 63), 5, { color: '#ebe3d4' }); out(l, 'Core', 'core', x + 93, y + 66, ellipsePath(10, 25), 6); out(l, 'Core inside', 'core', x + 94, y + 66, ellipsePath(6, 18), 2, { color: '#6e4c30' });
    });
    for (const m of ['enam', 'pink']) for (const w of [420, 620]) place('brush', w, 12, 60, (x, y) => {      // he walks along the handle and over the bristles
      const q = w / 2, B = q - 158; out(l, 'Brush', m, x, y, poly([[-q, 0, 14], [B - 56, 0, 30], [B - 8, 26, 30], [q - 2, 26, 9], [q - 2, 47, 9], [B - 16, 47, 30], [B - 66, 30, 30], [-q, 30, 14]]), 27, { bevel: 12 });
      for (let k = -4; k < 13; k++) { const t = Math.max(0, Math.min(1, (k * 11.9 + 59) / 48)), h = 6 + 24 * t * t * (3 - 2 * t); out(l, 'Bristles', k & 2 ? 'blue' : 'porc', x + B + 3 + k * 11.9, y + h / 2, rectPath(12.4, h, 3), 22, { bevel: 4 }); } for (let k = 0, n = Math.round(w / 90); k < n; k++) out(l, 'Grip', 'porc', x - q + 46 + k * 34, y + 15, ellipsePath(12, 5), 5, { rot: 24 }); if (w > 500) out(l, 'Stripe', 'porc', x + 10, y + 14, rectPath(150, 6, 3), 4);
    });
    place('floatb', 236, 12, 148, (x, y) => { const c = x + 44; out(l, 'Float arm', 'chrome', x - 66, y + 68, rectPath(110, 15, 7), 16); disc(l, 'Float', 'yell', c, y + 68, 68, 36, { bevel: 44 }); out(l, 'Seam', 'yell', c, y + 72, rectPath(138, 9, 4), 6, { color: '#f2ac1c' }); disc(l, 'Float nut', 'chrome', x - 24, y + 68, 14, 18); out(l, 'Wall rose', 'chrome', x - 112, y + 68, rectPath(16, 58, 6), 22); });

    // the boss's room, all of it Iron: the rim of the bowl out of a side wall (to the right), the plate the lever sits on, the lid
    place('rim', 340, 12, 172, (x, y) => {
      out(l, 'Bare edge', 'bisc', x, y, poly([[-170, 40, 2], [110, 40], [90, 74, 40], [-40, 148, 80], [-170, 167, 2]]), 14); const p = poly([[-170, 0, 2], [170, 0, 24], [170, 54, 24], [92, 56, 40], [-34, 136, 90], [-170, 159, 2]]);
      out(l, 'Bowl', 'iron', x, y, p, 30, { bevel: 22 }); tube(l, 'Rim fold', 'iron', curve([[x - 168, y + 52], [x - 40, y + 52], [x + 122, y + 48]]), 7, 5, { color: '#c9d3dc' }); tube(l, 'Painted line', 'blue', curve([[x - 166, y + 24], [x, y + 24], [x + 146, y + 24]]), 6, 3.5); for (let k = 0; k < 5; k++) out(l, 'Jet hole', 'ink', x - 140 + k * 46, y + 70 - (k > 3 ? 4 : 0), ellipsePath(5, 8), 3, { color: '#7f93a6' });
    });
    place('plate', 176, 12, 180, (x, y) => { out(l, 'Plate', 'iron', x, y + 88, rectPath(176, 176, 28), 26, { bevel: 14 }); out(l, 'Plate rim', 'chrome', x, y + 88, [rectPath(156, 156, 22), rectPath(140, 140, 16)], 5); for (const a of [-1, 1]) for (const b of [-1, 1]) { disc(l, 'Screw', 'chrome', x + a * 54, y + 88 + b * 54, 8, 6); out(l, 'Slot', 'ink', x + a * 54, y + 88 + b * 54, rectPath(11, 2.6, 1), 2, { rot: 40 * a + 20 * b }); } });
    place('lid', 640, 12, 96, (x, y) => {
      out(l, 'Bare edge', 'bisc', x, y, poly([[-250, 30], [250, 30], [170, 90, 90], [-170, 90, 90]]), 14); const p = poly([[-320, 0, 10], [320, 0, 10], [320, 28, 14], [180, 82, 160], [-180, 82, 160], [-320, 28, 14]]);
      out(l, 'Lid', 'iron', x, y, p, 32, { bevel: 28 }); out(l, 'Painted line', 'blue', x, y + 42, rectPath(470, 6, 3), 4); for (const k of [-1, 1]) { out(l, 'Hinge', 'chrome', x + k * 236, y + 16, rectPath(64, 26, 12), 14); disc(l, 'Hinge pin', 'porc', x + k * 236, y + 16, 7, 6); }
    });
    queue.sort((a, b) => b[2] + b[3] - a[2] - a[3]).forEach(a => lay(...a));
  }

  // ---- in front of everything, out of focus
  {
    const l = layer('front 1.3'), Y = bottom + 40; let x = 40; const put = (w, f) => { f(x + w / 2, Y + 200); x += w + 40; };
    put(170, (a, b) => tube(l, 'left pipe', 'chrome', run([[a - 80, b + 170], [a + 44, b + 170], [a + 44, b - 170], [a - 80, b - 170]], 90), 58, 46)); put(140, (a, b) => tube(l, 'right hose', 'chrome', curve([[a + 60, b - 180], [a - 34, b - 90], [a - 56, b + 20], [a - 30, b + 120], [a + 60, b + 180]]), 26, 24));
    put(190, (a, b) => out(l, 'right roll', 'tissue', a, b, [ellipsePath(94), ellipsePath(30)], 60)); put(190, (a, b) => out(l, 'left soap', 'bmint', a, b, rectPath(180, 110, 48), 60, { rot: -14 }));
    put(180, (a, b) => out(l, 'right basin', 'porc', a, b, poly([[88, -150], [-80, -150, 30], [-80, -96, 26], [-52, -84, 20], [-30, 90, 90], [88, 160, 30]]), 60)); put(150, (a, b) => out(l, 'left towel', 'towel', a, b, poly([[-70, -170], [64, -170], [70, 0, 90], [62, 156], [0, 140, 50], [-70, 156]], 14), 50));
    put(120, (a, b) => tube(l, 'left hose', 'lilac', curve([[a - 40, b + 190], [a + 14, b + 80], [a + 34, b - 50], [a + 10, b - 150], [a - 40, b - 190]]), 28, 26)); put(170, (a, b) => out(l, 'right float', 'yell', a, b, ellipsePath(84), 70));
    put(110, (a, b) => out(l, 'left brush', 'pink', a, b, rectPath(46, 360, 22), 40, { rot: 8 })); put(180, (a, b) => out(l, 'right bubble', 'glass', a, b, [ellipsePath(86), ellipsePath(70)], 24));
    put(180, (a, b) => out(l, 'left basin', 'porc', a, b, poly([[-88, -130], [84, -130, 30], [84, -76, 26], [54, -64, 20], [26, 80, 90], [-88, 140, 30]]), 60)); put(170, (a, b) => tube(l, 'right pipe', 'mint', run([[a + 80, b + 180], [a - 46, b + 180], [a - 46, b - 180], [a + 80, b - 180]], 90), 58, 46));
    doc.canvas.h = Math.ceil((Y + 420) / 4) * 4; if (doc.canvas.h > 4096) throw new Error('the kit does not fit on one sheet: ' + doc.canvas.h);
  }
  boxed(T);

  // ---- light: a cool, clear sun and daylight in the distance
  doc.lights = [newLight('Fill sun', { id: 'L_sun', type: 'sun', x: W / 2 - 350, y: doc.canvas.h / 2 - 460, z: 820, color: '#fbfaf2', power: .36, size: 60, shadows: true })];
  for (let c = 0; c < FARS; c++) for (const [i, [x, y, color, power]] of [[330, 270, '#fff6e2', .7], [930, 400, c % 2 ? '#dff2ff' : '#ffe6ee', .6]].entries()) doc.lights.push(newLight('Lamp', { id: 'L_' + c + i, x: CX(c) + x, y: CY(c) + y, z: 150, color, power, size: 40 }));
  doc.lights.push(newLight('Lamp', { id: 'L_p1', x: 900, y: YARD + 400, z: 300, color: '#fff6e6', power: .7, size: 60 }), newLight('Lamp', { id: 'L_p2', x: 3000, y: YARD + 500, z: 300, color: '#eef6ff', power: .7, size: 60 }));
  return fire(T);
}
