// The Laundry's kit as a clayCraft document (dev/make-kit.mjs laundry writes it to kit-laundry.claycraft). The same layers and boxes as the other kits
// (kitdoc.js, CONTRACT.md R3.8 and R9.1, R9.4), but every piece is this place's own: nothing here is a slab with icing. What he stands on is the top of a
// washing machine, folded towels, wicker, or cloth slung from two corners. Soft outlines: catenary curves, stacks of rounded slabs, round doors.
// The wall is quiet (grey-blue fish-scale tile), the washing is loud. New kinds of box: `machine` (its door in the middle is as big as the sprite door.*
// in the middle size), `stack` (folded towels; the widest is a flight of steps), `basket`, `sheet` (a cloth dip).
// The look of a piece = its biggest item, as everywhere: Enamel, Towel, Wicker or Sheet. `Sheet ...`: cloth, to be bitten through (R9.1: toughness 1.5).
import { newLight } from '../../../claycraft/js/core/doc.js';
import { rectPath, ellipsePath, transformPath } from '../../../claycraft/js/geom/path.js';
import { studio, platforms, boxed, fire, W, PW, PH, CX, CY, YARD } from './kitdoc.js';

const FARS = 4, TAU = Math.PI * 2;
/** machines: [width, height, radius of the door's glass and ring, how far the door's middle is below the top] */
export const MACHINES = [[124, 120, 36, 72], [172, 180, 55, 108], [236, 244, 78, 146]];

export function buildLaundryKit() {
  const T = studio(7411, 'Flushed: the Laundry', '#5f93ae'), { rnd, J, pick, N, slab, port, blob, curve, run, region, doc, mat, layer, out, tube, box } = T;
  Object.assign(doc.render.ambient, { color: '#e2eef6', power: .24 });
  // ---- the quiet wall: everything on it is a shade greyer than what can be stood on
  mat('wall', 'Wall grout', '#6a808e', 'clay', { color2: '#596e7b', prints: .6, lumps: .5, mottle: .4 });
  mat('tile', 'Wall tile', '#89a0ae', 'clay', { color2: '#778f9e', prints: .5, lumps: .4, mottle: .3, rough: .5, spec: .4, coat: .2 });
  mat('wchrome', 'Wall chrome', '#b9c4ca', 'clay', { color2: '#8d9ca6', prints: .3, lumps: .25, rough: .36, spec: .6, coat: .3, mottle: .3 });
  mat('wpow', 'Wall powder blue', '#7fa3bf', 'clay', { color2: '#6388a6', prints: .4, lumps: .35, rough: .5, spec: .4, mottle: .3 });
  mat('wmint', 'Wall mint', '#84b3a4', 'clay', { color2: '#669a8a', prints: .4, lumps: .35, rough: .5, spec: .4, mottle: .3 });
  mat('wrose', 'Wall rose', '#c09a9c', 'clay', { color2: '#a57f84', prints: .5, lumps: .4, mottle: .35 });
  mat('wcream', 'Wall cream', '#cfccbd', 'clay', { color2: '#b3b2a6', prints: .55, lumps: .4, mottle: .3 });
  mat('wwood', 'Wall wood', '#a3917a', 'clay', { color2: '#86745f', prints: .5, lumps: .4, mottle: .4 });
  mat('wink', 'Wall ink', '#4b5f70', 'clay', { prints: .3 });
  // ---- what he stands on: machines, towels, wicker, cloth
  mat('blue', 'Enamel powder blue', '#58b4f2', 'clay', { color2: '#3a94dc', prints: .22, lumps: .25, rough: .3, spec: .6, coat: .4, mottle: .2 });
  mat('mint', 'Enamel mint', '#58dcb0', 'clay', { color2: '#34bd94', prints: .22, lumps: .25, rough: .3, spec: .6, coat: .4, mottle: .2 });
  mat('white', 'Enamel white', '#fff8ea', 'clay', { color2: '#efe0c6', prints: .25, lumps: .22, rough: .32, spec: .55, coat: .4, mottle: .15 });
  mat('chrome', 'Chrome', '#dfe8ee', 'shiny', { color2: '#9fb2c0', lumps: .16, rough: .2, mottle: .25 });
  mat('glass', 'Door glass', '#23466a', 'shiny', { color2: '#3b6f9c', lumps: .12, mottle: .3 });
  mat('towel', 'Towel cotton', '#ffd9c2', 'matte', { color2: '#f5a98e', lumps: .5, grain: .55, mottle: .25 });
  mat('terry', 'Towelling', '#f04b48', 'matte', { lumps: .45, grain: .6, mottle: .2 });
  mat('wicker', 'Wicker', '#c98a3e', 'clay', { color2: '#9a622a', prints: .3, lumps: .4, rough: .6, mottle: .4 });
  mat('cane', 'Wicker cane', '#e9b566', 'clay', { color2: '#cf9444', prints: .2, lumps: .3, rough: .5, spec: .35, mottle: .3 });
  mat('sheet', 'Sheet cream', '#fff1d2', 'matte', { color2: '#f3d9ac', lumps: .5, prints: .35, grain: .25, mottle: .2 });
  mat('sheetp', 'Sheet pink', '#ff9fbd', 'matte', { color2: '#f87ba4', lumps: .5, prints: .35, grain: .25, mottle: .2 });
  mat('sheety', 'Sheet lemon', '#ffdf62', 'matte', { color2: '#f8c33c', lumps: .5, prints: .35, grain: .25, mottle: .2 });
  mat('red', 'Red cotton', '#ee3f3f', 'matte', { lumps: .35, mottle: .15 });
  // ---- food: as in the other kits
  mat('cheese', 'Food cheese', '#ffbf1f', 'matte', { color2: '#ffe48a' }); mat('pea', 'Food peas', '#6ccb2f', 'matte', { color2: '#b9ee6a' }); mat('corn', 'Food corn', '#ffe23b', 'matte', { color2: '#fff3a0' });
  mat('carrot', 'Food carrot', '#ff7420', 'plastic', { color2: '#ffb04a' }); mat('crust', 'Food crust', '#a4602a', 'shiny', { color2: '#e2b06c' }); mat('dough', 'Food dough', '#f3cf94', 'matte', { color2: '#fff0cf' });
  mat('sausage', 'Food sausage', '#d0453c', 'matte', { color2: '#f79a86' }); mat('icing', 'Food icing', '#ff66ad', 'matte', { color2: '#ffd0e6' }); mat('chip', 'Food chip', '#eeb23c', 'matte', { color2: '#ffe3a0' });
  // ---- the distance
  mat('fdeep', 'Far deep', '#33607c', 'clay', { prints: 0, lumps: .5 }); mat('fblue', 'Far powder blue', '#6fb0d8', 'clay', { prints: 0 }); mat('fmint', 'Far mint', '#79c9b0', 'clay', { prints: 0 }); mat('fwhite', 'Far white', '#bccfda', 'clay', { prints: 0 });
  mat('fred', 'Far red', '#dd6a66', 'clay', { prints: 0 }); mat('fpink', 'Far pink', '#eba3b6', 'clay', { prints: 0 }); mat('fyel', 'Far yellow', '#ecc862', 'clay', { prints: 0 }); mat('fcane', 'Far wicker', '#bd8d56', 'clay', { prints: 0 });
  mat('glow', 'Glow', '#e6f6ff', 'matte'); mat('mark', 'Marker', '#ffe14d', 'matte');
  // ---- terrain without pictures: only the colours and the finish count. Suds is the soft filling (toughness 0.5), Soap the hard bars in it (3, slippery on top)
  mat('u1', 'Suds white', '#eaf6fb', 'matte', { color2: '#ffffff' }); mat('u2', 'Suds blue', '#bfe3f4', 'matte', { color2: '#f2fbff' }); mat('u3', 'Suds pink', '#f6d3e2', 'matte', { color2: '#fff4f8' });
  mat('b1', 'Soap rose', '#f0719c', 'shiny', { color2: '#ffc1d5' }); mat('b2', 'Soap green', '#4fbf86', 'shiny', { color2: '#b4efcd' }); mat('b3', 'Soap amber', '#f0a030', 'shiny', { color2: '#ffdc96' });
  mat('s1', 'Soft clay lint', '#b9b4cf', 'clay', { color2: '#e6e2f2' }); mat('s2', 'Soft clay peach', '#f4ae90', 'clay', { color2: '#ffdcc8' }); mat('s3', 'Soft clay washing blue', '#7f9fe0', 'clay', { color2: '#c0d1f8' });
  mat('t1', 'Tough clay starch', '#5a78b8', 'plastic', { color2: '#a4badf' }); mat('t2', 'Tough clay coral', '#e0605a', 'plastic', { color2: '#f8a89c' });
  mat('h1', 'Hanging clay flannel', '#8a7fc4', 'clay', { color2: '#c9c2ee' }); mat('h2', 'Hanging clay mint', '#4fae94', 'clay', { color2: '#a5e3cf' }); mat('h3', 'Hanging clay denim', '#4d70a8', 'clay', { color2: '#9ab6de' });
  mat('w1', 'Side wall washday blue', '#4a7fa8', 'clay', { color2: '#86b4d4' }); mat('w2', 'Side wall sea mint', '#4f9a8a', 'clay', { color2: '#92cdbd' }); mat('w3', 'Side wall slate', '#526c84', 'clay', { color2: '#8aa3b8' }); mat('w4', 'Side wall lavender', '#7b7bae', 'clay', { color2: '#b3b3da' });
  mat('fl', 'Floor lino', '#c3d6dc', 'clay', { color2: '#93aebb' });

  // ---- shapes of this place
  const WASH = ['#ff5c52', '#ffcc3e', '#ff8fb8', '#3fd0c6', '#fff3dc', '#a192ff', '#ff9a4a'];      // the washing: a colour for each towel
  /** three different ones */
  const some = n => { const l = [...WASH], o = []; while (o.length < n) { if (!l.length) l.push(...WASH); o.push(l.splice(rnd() * l.length | 0, 1)[0]); } return o; };
  const flat = (p, n) => { for (let i = 0; i < n; i++) p.nodes[i].iy = p.nodes[i].oy = 0; return p; };
  /** a sag: 0 at both ends (level for `lip` px), `sag` in the middle */
  const sagOf = (w, sag, lip = 14) => u => { const t = Math.min(1, Math.abs(u) / (w / 2 - lip)); return sag * (1 - t * t) * (1 + .12 * t * t); };
  /** what lies between y = f(u) and y = f(u) + t(u), u from a to b */
  const band = (f, t, a, b, step = 24) => { const n = Math.max(2, Math.round((b - a) / step)), q = []; for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; q.push([u, f(u)]); } for (let i = n; i >= 0; i--) { const u = a + (b - a) * i / n; q.push([u, f(u) + t(u)]); } const p = curve(q, true); for (const i of [0, n, n + 1, 2 * n + 1]) for (const k of ['ix', 'iy', 'ox', 'oy']) p.nodes[i][k] *= .25; return p; };
  const along = (l, name, m, x, y, f, a, b, w, h, o = {}) => { const n = Math.max(3, Math.round((b - a) / 40)); return tube(l, name, m, curve(Array.from({ length: n + 1 }, (_, i) => { const u = a + (b - a) * i / n; return [x + u, y + f(u)]; })), w, h, o); };
  /** one towel folded over, its fold at the left or the right: (x, y) = the middle of its top, h thick */
  function folded(l, x, y, w, h, side, color, stripe, m = 'terry', d = 1) {
    const q = h / 4, a = x - side * (w / 2 - q), b = x + side * (w / 2 - q); tube(l, 'Towel', m, run([[a, y + 3 * q], [b, y + 3 * q], [b, y + q], [a, y + q]], q), 2 * q + 1.2, 13 * d, { color });
    if (stripe) for (const k of [.2, .27, .8]) if (w > 90 || k < .25) out(l, 'Stripe', m, x + side * (k - .5) * w * .94, y + q, rectPath(k > .7 ? 11 : 5.5, 2 * q - 1, 2), 3 * d, { color: stripe, bevel: 2 });
  }
  /** plaited cane, each row leaning the other way, in the shape inside(u, v), u from -w/2 to w/2, v from 0 to h */
  function weave(l, x, y, w, v0, v1, inside = () => true, m = 'cane', s = 1) {
    const cw = 26 * s, ch = 13.5 * s, rows = Math.max(1, Math.round((v1 - v0) / ch)), rh = (v1 - v0) / rows, n = Math.round(w / cw), sw = w / n;
    for (let j = 0; j < rows; j++) for (let i = 0; i < n + (j & 1 ? 1 : 0); i++) { const u = -w / 2 + sw * (i + (j & 1 ? 0 : .5)), v = v0 + rh * (j + .5); if (!inside(Math.abs(u) + sw * .46, v)) continue; out(l, 'Cane', m, x + u, y + v + (inside.at ? inside.at(u) : 0), ellipsePath(sw * .58, rh * .43), 7.5, { color: j % 3 ? null : '#f6cd88', rot: (j & 1 ? -27 : 27) + (inside.at ? Math.atan(inside.at(u + 2) / 4 - inside.at(u - 2) / 4) * 57.3 : 0), bevel: 5 }); }
  }
  /** the plaited rim of a basket along y = f(u): its top is what he stands on */
  const plait = (l, x, y, a, b, f = () => 0, m = 'cane') => { const n = Math.max(2, Math.round((b - a) / 17)), s = (b - a) / n; for (let i = 0; i < n; i++) { const u = a + s * (i + .5); out(l, 'Plait', m, x + u, y + f(u) + 7.5, ellipsePath(s * .68, 6), 9, { rot: 22 + Math.atan((f(u + 2) - f(u - 2)) / 4) * 57.3, color: i & 1 ? '#f6cd88' : null }); } };
  const knob = (l, x, y, r, turn, m = 'chrome', d = 1, ink = 'glass') => { out(l, 'Knob', m, x, y, ellipsePath(r), 8 * d); const a = turn / 57.3; out(l, 'Knob mark', ink, x + Math.sin(a) * r * .5, y - Math.cos(a) * r * .5, rectPath(r * .28, r * .8, r * .12), 3 * d, { rot: turn }); };
  const light = (l, x, y, r, color) => out(l, 'Button', 'terry', x, y, ellipsePath(r), 4, { color });
  /** the round door of a washer */
  function door(l, x, y, r, o = {}) {
    const { ring = 'chrome', glass = 'glass', cloth = 'terry', d = 1, wash = true } = o; out(l, 'Door ring', ring, x, y, ellipsePath(r), 9 * d, { bevel: 7 }); out(l, 'Door glass', glass, x, y, ellipsePath(r * .74), 6 * d, { bevel: r * .3 });
    if (wash) for (const [k, c] of some(4).entries()) { const a = .5 + k * .72, q = r * .34; out(l, 'Wash', cloth, x + Math.cos(a) * q, y + Math.sin(a) * q * .8 + r * .06, blob(r * .3, r * .21, 7, .16), 4 * d, { color: c, rot: a * 57 + 60 }); }
    out(l, 'Door shine', 'white', x - r * .3, y - r * .36, curve([[-r * .2, r * .13], [-r * .1, -r * .08], [r * .14, -r * .16], [r * .02, -r * .03], [-r * .1, r * .12]], true), 2 * d); out(l, 'Door handle', ring, x + r * .9, y, rectPath(r * .2, r * .46, r * .09), 9 * d);
  }
  /** a washer or a dryer: (x, y) = the middle of its top */
  function machine(l, x, y, [w, h, r, dy], m, dryer) {
    const s = w / 172, lip = m === 'white' ? 'blue' : 'white'; for (const k of [-1, 1]) out(l, 'Foot', 'chrome', x + k * w * .33, y + h - 7, rectPath(26 * s, 14, 6), 12);
    out(l, 'Machine', m, x, y, slab(w + 2, h - 7, { r: 17, wob: 1.5, rb: 20 }), 26, { bevel: 17 }); out(l, 'Worktop', lip, x, y, flat(slab(w + 6, 13, { r: 6.4, wob: .6 }), 2), 32, { bevel: 6 });
    const py = y + 13 + (dy - r - 13) * .5; if (dryer) { knob(l, x, py, 8.5 * s, 40); for (const k of [-1, 1]) for (const q of [0, 1, 2]) light(l, x + k * (30 + q * 14) * s, py, 3.6 * s, pick(WASH)); } else { out(l, 'Soap drawer', lip, x - w * .25, py, rectPath(w * .3, 13 * s, 5 * s), 6); out(l, 'Drawer pull', 'chrome', x - w * .25, py + 1, rectPath(w * .12, 4 * s, 2), 5); knob(l, x + w * .31, py, 8.5 * s, -50); light(l, x + w * .1, py, 3.8 * s, '#ffc83a'); light(l, x + w * .1 + 12 * s, py, 3.8 * s, '#f04b48'); }
    door(l, x, y + dy, r); if (h > 150) { out(l, 'Kick plate', lip, x, y + h - 19, rectPath(w * .62, 8, 4), 4); }
  }
  // garments, each hanging down from (0, 0): on the wall, on the far lines, in front
  const dress = {
    shirt: (l, x, y, s, m, h, o) => out(l, o.name || 'Shirt', m, x, y, curve([[-20 * s, 0], [-9 * s, 6 * s], [9 * s, 6 * s], [20 * s, 0], [48 * s, 22 * s], [37 * s, 40 * s], [25 * s, 32 * s], [27 * s, 88 * s], [0, 92 * s], [-27 * s, 88 * s], [-25 * s, 32 * s], [-37 * s, 40 * s], [-48 * s, 22 * s]], true), h, o),
    sock: (l, x, y, s, m, h, o) => out(l, o.name || 'Sock', m, x, y, curve([[-13 * s, 0], [13 * s, 0], [13 * s, 42 * s], [30 * s, 58 * s], [34 * s, 72 * s], [20 * s, 80 * s], [-6 * s, 70 * s], [-14 * s, 50 * s]], true), h, o),
    pants: (l, x, y, s, m, h, o) => out(l, o.name || 'Pants', m, x, y, curve([[-36 * s, 0], [0, 3 * s], [36 * s, 0], [40 * s, 34 * s], [13 * s, 44 * s], [0, 40 * s], [-13 * s, 44 * s], [-40 * s, 34 * s]], true), h, o),
    towel: (l, x, y, s, m, h, o) => out(l, o.name || 'Towel', m, x, y, curve([[-27 * s, 1 * s], [0, 3 * s], [27 * s, 1 * s], [30 * s, 7 * s], [29 * s, 34 * s], [30 * s, 64 * s], [28 * s, 92 * s], [24 * s, 97 * s], [8 * s, 93 * s], [-8 * s, 97 * s], [-24 * s, 94 * s], [-28 * s, 88 * s], [-30 * s, 60 * s], [-29 * s, 30 * s], [-30 * s, 7 * s]], true), h, o),
  };
  /** a washing line from (x0, y0) to (x1, y1) with things pegged on it: [kind, where 0..1, size, material, colour] */
  function line(l, x0, y0, x1, y1, sag, things, rope, peg, d = 1) {
    const f = t => y0 + (y1 - y0) * t + sag * 4 * t * (1 - t); for (const [k, t, s, m, color] of things) { const x = x0 + (x1 - x0) * t, y = f(t); dress[k](l, x, y, s, m, 8 * d, { rot: J(4), ...(color && { color }) }); for (const q of k === 'sock' ? [0] : [-1, 1]) out(l, 'Peg', peg, x + q * 19 * s, y + 3 * s, rectPath(6 * s, 20 * s, 3 * s), 12 * d); }
    tube(l, 'Line', rope, curve(Array.from({ length: 9 }, (_, i) => [x0 + (x1 - x0) * i / 8, f(i / 8)])), 5 * d ** .5, 6 * d);
  }

  // ---- far panels: upright things (long drapes, chrome poles) at the same places in every panel of a layer, so that any panel fits under any other
  const drape = (l, x, w, m, m2) => { const y0 = CYof(l) - 20, y1 = y0 + PH + 40; tube(l, 'Drape', m, curve([[x, y0], [x, y1]]), w, 60, { caps: 'flat' }); for (const k of [-.3, 0, .3]) tube(l, 'Drape fold', k ? m : m2, curve([[x + k * w, y0], [x + k * w, y1]]), w * .15, 34, { caps: 'flat' }); }; let yNow = 0; const CYof = () => yNow;
  const pole = (l, x, w, m) => { tube(l, 'Pole', m, curve([[x, yNow - 20], [x, yNow + PH + 20]]), w, 46, { caps: 'flat' }); };
  // what is called "glow" shines seven times as bright as it is: these are dim on purpose, or the windows outshine the play layer
  const farWasher = (l, x, y, w, h, m, lit = '#4a7f9e') => { out(l, 'Washer', m, x, y, slab(w, h, { r: w * .13, wob: 4 }), 60, { bevel: 26 }); out(l, 'Panel', 'fwhite', x, y + h * .06, rectPath(w * .84, h * .1, h * .04), 20); for (const k of [.1, .24]) out(l, 'Dial', 'fred', x + w * k, y + h * .06, ellipsePath(h * .036), 20); const r = Math.min(w, h) * .33; out(l, 'Ring', 'fwhite', x, y + h * .58, ellipsePath(r), 34); out(l, 'glow door', 'glow', x, y + h * .58, ellipsePath(r * .74), 8, { color: lit }); for (const [k, m2] of ['fred', 'fyel', 'fpink'].entries()) out(l, 'Wash', m2, x + (k - 1) * r * .36, y + h * .58 + r * (.3 + .12 * (k % 2)), blob(r * .3, r * .24, 7, .15), 20); };
  const farStack = (l, x, y, w, n, h = 26) => { for (let i = 0; i < n; i++) out(l, 'Folded', pick(['fred', 'fwhite', 'fyel', 'fpink', 'fmint', 'fblue']), x + J(5), y - h * (i + 1), rectPath(w * (1 - i * .03) + J(8), h - 3, h * .42), 34); };
  const farSheet = (l, x0, x1, y, sag, th, m) => { const w = x1 - x0, x = (x0 + x1) / 2, f = sagOf(w, sag, 8); out(l, 'Sheet', m, x, y, band(f, u => th * (1 - .5 * (2 * u / w) ** 2), -w / 2, w / 2, 60), 44); for (const k of [.3, .6]) along(l, 'Fold', m, x, y + th * k * .6, u => f(u) * (1 + k * .16), -w * .46, w * .46, 12, 16); };
  const tubeLamp = (l, x, y, w, m) => { for (const k of [-1, 1]) tube(l, 'Lamp cord', 'fdeep', curve([[x + k * w * .36, yNow - 20], [x + k * w * .36, y - 14]]), 5, 6); out(l, 'Lamp shade', m, x, y - 16, curve([[-w * .56, 12], [-w * .42, -10], [0, -14], [w * .42, -10], [w * .56, 12], [0, 15]], true), 18); out(l, 'glow tube', 'glow', x, y + 4, rectPath(w * .94, 15, 7.5), 12, { color: '#a4c6da' }); };
  const bubbles = (l, X, Y, n, r) => { for (let i = 0; i < n; i++) { const q = r * (.5 + rnd()); out(l, 'glow bubble', 'glow', X + 40 + rnd() * 1200, Y + 60 + rnd() * (PH - 120), rnd() < .4 ? [ellipsePath(q * 1.9), ellipsePath(q * 1.4)] : ellipsePath(q), 4, { color: pick(['#9cc3d8', '#b9ccd6', '#d0a9b8', '#8fc9b8']) }); } };
  {
    const l = layer('far 0.2 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = yNow = CY(c); box('far 0.2', X, Y, X + PW, Y + PH);
      out(l, 'Back sheet', 'fdeep', X + PW / 2, Y + PH / 2, rectPath(PW + 40, PH + 40), 4, { bevel: 2, color: '#467a98' }); drape(l, X + 110, 190, 'fblue', 'fwhite'); drape(l, X + 1170, 190, 'fblue', 'fwhite');
      if (c === 0) farWasher(l, X + 640, Y + 90, 470, 480, 'fmint');
      if (c === 1) { farSheet(l, X + 190, X + 1090, Y + 110, 190, 90, 'fwhite'); farStack(l, X + 640, Y + 610, 320, 5, 34); }
      if (c === 2) { farWasher(l, X + 430, Y + 210, 330, 340, 'fwhite', '#96703f'); farWasher(l, X + 810, Y + 120, 360, 430, 'fmint'); }
      if (c === 3) { for (const [x, y, r] of [[370, 230, 130], [660, 410, 160], [930, 200, 120]]) { out(l, 'Ring', 'fwhite', X + x, Y + y, ellipsePath(r), 44); out(l, 'glow door', 'glow', X + x, Y + y, ellipsePath(r * .74), 8, { color: pick(['#4a7f9e', '#96703f', '#45806f']) }); out(l, 'Wash', pick(['fred', 'fyel', 'fpink']), X + x, Y + y + r * .34, blob(r * .5, r * .26, 8, .14), 22); } }
      bubbles(l, X, Y, 20, 6);
    }
  }
  {
    const l = layer('far 0.4 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = yNow = CY(c); box('far 0.4', X, Y, X + PW, Y + PH); pole(l, X + 290, 30, 'fwhite'); pole(l, X + 1000, 30, 'fwhite');
      const hang = (x0, y0, x1, y1, sag, list) => line(l, X + x0, Y + y0, X + x1, Y + y1, sag, list, 'fwhite', 'fcane', 2.4);
      if (c === 0) { hang(290, 170, 1000, 190, 70, [['shirt', .17, 1.5, 'fred'], ['towel', .4, 1.5, 'fyel'], ['sock', .57, 1.4, 'fwhite'], ['shirt', .8, 1.6, 'fmint']]); farSheet(l, X - 10, X + 290, Y + 420, 70, 50, 'fpink'); farSheet(l, X + 1000, X + 1290, Y + 400, 70, 50, 'fwhite'); }
      if (c === 1) { farWasher(l, X + 640, Y + 280, 260, 270, 'fblue', '#96703f'); tubeLamp(l, X + 640, Y + 150, 210, 'fmint'); hang(-10, 330, 290, 300, 40, [['pants', .36, 1.5, 'fpink'], ['sock', .7, 1.4, 'fred']]); hang(1000, 260, 1290, 290, 40, [['towel', .45, 1.4, 'fyel']]); }
      if (c === 2) { farSheet(l, X + 290, X + 1000, Y + 140, 120, 70, 'fpink'); hang(290, 390, 1000, 370, 60, [['sock', .14, 1.4, 'fyel'], ['sock', .24, 1.4, 'fred'], ['pants', .45, 1.6, 'fwhite'], ['towel', .7, 1.4, 'fmint'], ['sock', .87, 1.4, 'fred']]); }
      if (c === 3) { tubeLamp(l, X + 470, Y + 190, 200, 'fblue'); tubeLamp(l, X + 830, Y + 240, 200, 'fmint'); farStack(l, X + 640, Y + 560, 230, 7, 28); out(l, 'Shelf', 'fwhite', X + 640, Y + 560, slab(700, 24, { r: 11 }), 34); farStack(l, X + 420, Y + 560, 170, 4, 28); farStack(l, X + 860, Y + 560, 170, 5, 28); }
      bubbles(l, X, Y, 9, 7);
    }
  }
  {
    const l = layer('far 0.65 coarse'), G = [[[-10, 330, 430], [860, 1290, 260]], [[480, 900, 410], [980, 1290, 540]], [[180, 640, 480], [930, 1290, 310]], [[-10, 380, 290], [620, 1100, 460]]];
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = yNow = CY(c); box('far 0.65', X, Y, X + PW, Y + PH); pole(l, X + 150, 24, 'fmint'); pole(l, X + 1130, 24, 'fmint');
      for (const [i, [x0, x1, y]] of G[c].entries()) { const m = X + (x0 + x1) / 2, w = x1 - x0; out(l, 'Shelf', 'fwhite', m, Y + y, slab(w, 28, { r: 13, wob: 2 }), 40); farStack(l, m - w * .2, Y + y, 110, 3 + (i + c) % 3, 22); if ((i + c) % 2) farStack(l, m + w * .22, Y + y, 100, 2 + c % 2, 22); else { out(l, 'Basket', 'fcane', m + w * .22, Y + y - 66, curve([[-58, 0], [0, 3], [58, 0], [46, 60], [0, 68], [-46, 60]], true), 40); out(l, 'Wash', 'fred', m + w * .19, Y + y - 68, blob(34, 16, 7, .15), 38); out(l, 'Wash', 'fyel', m + w * .26, Y + y - 68, blob(24, 14, 7, .15), 38); } }
      const [a, b, y, s] = [[150, 860, 80, 80], [150, 1130, 70, 100], [150, 1130, 90, 90], [380, 1130, 70, 70]][c], n = 5 + c % 2; line(l, X + a, Y + y, X + b, Y + y + J(20), s, Array.from({ length: n }, (_, k) => [pick(['sock', 'sock', 'pants', 'towel', 'shirt']), (k + .7) / (n + .4), 1.1 + J(.12), ['fred', 'fyel', 'fwhite', 'fpink', 'fblue'][(k + c) % 5]]), 'fwhite', 'fcane', 2);
    }
  }

  // ---- wall panels: fish-scale tile on a sheet of grout. Openings are portholes: round or long, framed like a washer's door. Hoses hang where other places have pipes
  {
    const SCALE = ['#89a0ae', '#839baa', '#90a6b2', '#7d95a5', '#9aaeb8'], RARE = ['#a9b8bd', '#7ba598', '#7295b2'], R = 58;
    const scale = r => { const k = .5523 * r, a = K => K; return { closed: true, nodes: [N(-r, 0, k * .9, 0, 0, a(k), 1), N(0, r, -k, 0, k, 0), N(r, 0, 0, k, -k * .9, 0, 1), N(0, -r * .96, 0, -k * .1, 0, -k * .1, 1)].map((n, i) => i === 3 ? { ...n, ix: 0, iy: k, ox: 0, oy: k } : n) }; };
    const l = layer('wall', { z: 60 }), PANELS = [   // windows (cx cy w h r frame), hoses (material, width, points), props
      { win: [[320, 350, 300, 300, 150, 'wchrome']], hose: [['wpow', 26, [[800, 250], [812, 430], [930, 540], [1080, 470], [1130, 250]]]], put: [['tap', 800, 226, 'wchrome', 1], ['tap', 1130, 226, 'wchrome', 1], ['label', 965, 330, 'wash', 1], ['bottles', 620, 590, 'wmint', .9]] },
      { win: [[900, 350, 520, 260, 129, 'wmint']], hose: [], put: [['line', 60, 150, 'wcream', 1, 560], ['dial', 330, 440, 'wpow', 1.25], ['label', 540, 520, 'iron', .85]] },
      { win: [[1040, 370, 250, 250, 125, 'wpow'], [250, 340, 250, 250, 125, 'wpow']], hose: [['wchrome', 22, [[380, 560], [520, 640], [700, 630], [820, 520], [910, 520]]]], put: [['bottles', 645, 330, 'wrose', 1.1], ['label', 645, 480, 'dry', .9]] },
      { win: [[410, 340, 560, 250, 124, 'wchrome']], hose: [], put: [['shirt', 1040, 200, 'wrose', 1.7], ['vent', 1160, 540, 'wmint', .9], ['dial', 850, 540, 'wchrome', .8], ['label', 200, 560, 'wash', .75]] },
      { win: [[650, 350, 330, 330, 165, 'wmint']], hose: [['wpow', 24, [[150, 190], [160, 420], [270, 560], [420, 560], [500, 610]]]], put: [['tap', 150, 166, 'wchrome', 1], ['line', 850, 180, 'wcream', .95, 400], ['vent', 1080, 500, 'wchrome', 1.05], ['label', 330, 300, 'dry', .85]] },
      { win: [[250, 370, 270, 270, 135, 'wchrome'], [990, 330, 440, 230, 114, 'wpow']], hose: [], put: [['board', 610, 330, 'wrose', 1], ['bottles', 1000, 590, 'wmint', .85], ['label', 420, 180, 'iron', .8]] },
      { win: [[1000, 350, 350, 280, 138, 'wmint']], hose: [['wchrome', 26, [[700, 230], [690, 460], [560, 570], [380, 540], [330, 420]]]], put: [['tap', 700, 206, 'wchrome', 1], ['dial', 330, 350, 'wrose', 1.35], ['label', 520, 330, 'wash', .95]] },
      { win: [[640, 370, 640, 240, 119, 'wpow']], hose: [], put: [['line', 60, 130, 'wcream', .8, 1160], ['vent', 170, 500, 'wmint', .9], ['label', 1120, 500, 'dry', .95]] },
      { win: [[220, 330, 230, 230, 115, 'wchrome'], [530, 400, 230, 230, 115, 'wmint'], [840, 330, 230, 230, 115, 'wpow']], hose: [['wpow', 22, [[1060, 330], [1080, 480], [1160, 560], [1230, 480]]]], put: [['tap', 1060, 306, 'wchrome', .9], ['label', 1180, 330, 'iron', .8], ['bottles', 240, 590, 'wrose', .8]] },
    ];
    const RND = ['wrose', 'wpow', 'wmint', 'wcream'];
    /** the lowest part of something on the wall: it bridges the joints between the tiles, they do not print through it */
    const fit = (...a) => { const it = out(l, ...a); it.surface.follow = 0; return it; };
    const PUT = {
      tap(x, y, m, s) { fit('Tap plate', m, x, y - 4 * s, ellipsePath(26 * s), 8); fit('Tap', m, x, y + 14 * s, rectPath(24 * s, 44 * s, 11 * s), 16); for (const r of [0, 90]) fit('Tap handle', 'wrose', x, y - 8 * s, rectPath(58 * s, 13 * s, 6 * s), 12, { rot: r + 8 }); fit('Tap nut', m, x, y - 8 * s, ellipsePath(9 * s), 12); },
      dial(x, y, m, s) { fit('Dial', m, x, y, ellipsePath(62 * s), 12); out(l, 'Dial face', 'wcream', x, y, ellipsePath(48 * s), 4); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; out(l, 'Dial dot', k % 5 ? 'wink' : 'wrose', x + Math.sin(a) * 38 * s, y - Math.cos(a) * 38 * s, ellipsePath((k % 5 ? 3 : 5) * s), 3); } knob(l, x, y, 24 * s, 40, 'wchrome', 1.2, 'wink'); },
      vent(x, y, m, s) { fit('Vent', m, x, y, ellipsePath(74 * s), 13); out(l, 'Vent hole', 'wink', x, y, ellipsePath(56 * s), 3); for (const k of [-2, -1, 0, 1, 2]) out(l, 'Vent slat', m, x, y + k * 21 * s, rectPath(2 * Math.sqrt(57 ** 2 - (k * 21) ** 2) * s, 10 * s, 5 * s), 10); },
      bottles(x, y, m, s) { fit('Shelf', 'wcream', x, y, slab(250 * s, 20, { r: 9 }), 16); for (const [k, c, w, h] of [[-86, m, 46, 84], [-28, 'wpow', 40, 64], [26, 'wcream', 50, 74], [84, pick(RND), 38, 92]]) { fit('Bottle', c, x + k * s, y - h * s + 2, curve([[-w * .2 * s, 0], [w * .2 * s, 0], [w * .5 * s, h * .3 * s], [w * .5 * s, h * .92 * s], [0, h * s], [-w * .5 * s, h * .92 * s], [-w * .5 * s, h * .3 * s]], true), 15); out(l, 'Bottle cap', 'wrose', x + k * s, y - h * s - 4 * s, rectPath(w * .44 * s, 15 * s, 6 * s), 15); out(l, 'Bottle label', 'wcream', x + k * s, y - h * .4 * s, ellipsePath(w * .3 * s, h * .15 * s), 4, { color: '#dcd8c6' }); } },
      shirt(x, y, m, s) { tube(l, 'Hanger hook', 'wchrome', curve([[x + 12 * s, y - 30 * s], [x + 6 * s, y - 40 * s], [x - 5 * s, y - 34 * s], [x, y - 20 * s], [x, y - 4 * s]]), 5 * s, 7); tube(l, 'Hanger', 'wwood', curve([[x - 30 * s, y + 9 * s], [x, y - 5 * s], [x + 30 * s, y + 9 * s]]), 8 * s, 8); dress.shirt(l, x, y, s, m, 11, {}).surface.follow = 0; out(l, 'Collar', 'wcream', x, y + 6 * s, curve([[-13 * s, -5 * s], [0, 2 * s], [13 * s, -5 * s], [9 * s, 9 * s], [0, 4 * s], [-9 * s, 9 * s]], true), 5); for (const k of [28, 46, 64]) out(l, 'Shirt button', 'wcream', x, y + k * s, ellipsePath(3 * s), 4); },
      board(x, y, m, s) { for (const k of [-1, 1]) tube(l, 'Board leg', 'wchrome', curve([[x - k * 40 * s, y + 40 * s], [x + k * 64 * s, y + 270 * s]]), 11 * s, 9); fit('Ironing board', m, x, y - 170 * s, curve([[0, 0], [36 * s, 40 * s], [50 * s, 130 * s], [48 * s, 300 * s], [0, 312 * s], [-48 * s, 300 * s], [-50 * s, 130 * s], [-36 * s, 40 * s]], true), 14); for (let k = 0; k < 5; k++) out(l, 'Board stripe', 'wcream', x, y + (-110 + k * 52) * s, rectPath((k ? 88 : 66) * s, 12 * s, 5 * s), 3); },
      line(x, y, m, s, w) { const n = Math.round(w / (96 * s)); line(l, x, y, x + w, y + 14, 34 * s, Array.from({ length: n }, (_, k) => [['sock', 'towel', 'pants', 'sock', 'shirt'][(k + (w & 3)) % 5], (k + .6) / (n + .2), .92 * s, RND[(k * 3 + 1) % 4]]), 'wcream', 'wwood', 1); for (const q of [0, w]) out(l, 'Line hook', 'wchrome', x + q, y + (q ? 14 : 0), ellipsePath(10 * s), 12); },
      label(x, y, what, s) {      // the signs of a care label, pressed into a plaque
        fit('Plaque', 'wcream', x, y, port(128 * s, 116 * s, 40 * s), 9); const t = (n, p, w = 8) => tube(l, n, 'wink', curve(p.map(q => [x + q[0] * s, y + q[1] * s])), w * s, 5);
        if (what === 'wash') { t('Sign tub', [[-42, -24], [-34, 26], [0, 31], [34, 26], [42, -24]]); t('Sign water', [[-36, -10], [-18, -17], [0, -9], [18, -17], [36, -10]], 7); }
        if (what === 'dry') { out(l, 'Sign square', 'wink', x, y, [rectPath(76 * s, 76 * s, 12 * s), rectPath(61 * s, 61 * s, 7 * s)], 5); out(l, 'Sign circle', 'wink', x, y, [ellipsePath(26 * s), ellipsePath(18.5 * s)], 5); out(l, 'Sign dot', 'wrose', x, y, ellipsePath(7 * s), 5); }
        if (what === 'iron') { t('Sign iron', [[-42, 24], [-26, -8], [18, -10], [26, -26], [-6, -28]]); t('Sign plate', [[-42, 24], [0, 25], [40, 24], [30, -10]]); }
      },
    };
    const each = f => PANELS.forEach((p, c) => f(p, CX(c), CY(c), c));
    each((p, X, Y, c) => {
      box('wall', X, Y, X + PW, Y + PH); const a = rnd() * 6, top = x => Y + 26 + 12 * Math.sin((x - X) * .006 + a) + 7 * Math.sin((x - X) * .021 + a * 2); out(l, 'Sheet', 'wall', 0, 0, region(X - 30, X + PW + 30, top, () => Y + PH + 24, 110), 6, { bevel: 9 });
      // the tiles: none where an opening will be, none that would stand out over the wavy top edge, a few that fell off
      for (let j = 0; j < 11; j++) for (let i = 0; i < 13; i++) { const x = i * 2 * R + (j & 1 ? R : 0) - 18, y = 100 + j * R; if (x > PW + 40 || p.win.some(([cx, cy, w, h]) => Math.hypot(Math.max(0, Math.abs(x - cx) - (w - h) / 2), y - cy) < h / 2 - R * .9) || rnd() < .035) continue; out(l, 'Tile', 'tile', X + x + J(1.2), Y + y + J(1.2), scale(R - 3.5), 5 + J(1), { rot: J(1.2), color: rnd() < .07 ? pick(RARE) : pick(SCALE), bevel: 6 }); }
    });
    each((p, X, Y) => { for (const [cx, cy, w, h, r] of p.win) { const q = w === h ? ellipsePath(w / 2) : rectPath(w, h, h / 2 - 1); (p.cut ||= []).push(q); out(l, 'Opening', 'wall', X + cx, Y + cy, q, 60, { op: 'subtract', bevel: 5 }); } });
    each((p, X, Y) => {
      p.win.forEach(([cx, cy, w, h, , m], i) => { const grow = e => transformPath(p.cut[i], [(w + e) / w, 0, 0, (h + e) / h, 0, 0]); fit('Door frame', m, X + cx, Y + cy, [grow(56), p.cut[i]], 13, { bevel: 11 }); out(l, 'Door seal', 'wink', X + cx, Y + cy, [grow(14), p.cut[i]], 5); out(l, 'Door latch', 'wcream', X + cx + w / 2 + 16, Y + cy, rectPath(24, 62, 11), 12); for (const k of [-1, 1]) out(l, 'Door hinge', 'wcream', X + cx - w / 2 - 18, Y + cy + k * 30, rectPath(34, 20, 9), 12); });
      for (const [m, w, pts] of p.hose) { const q = curve(pts.map(a => [X + a[0], Y + a[1]])); tube(l, 'Hose', m, q, w, w * .5); let at = 0; for (let k = 0; k < q.nodes.length - 1; k++) { const a = q.nodes[k], b = q.nodes[k + 1]; let last = [a.x, a.y]; for (let t = .02; t <= 1; t += .02) { const u = 1 - t, P = i => i.map((v, z) => v * [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t][z]).reduce((s, v) => s + v), x = P([a.x, a.x + a.ox, b.x + b.ix, b.x]), y = P([a.y, a.y + a.oy, b.y + b.iy, b.y]); at += Math.hypot(x - last[0], y - last[1]); if (at > 25) { at = 0; out(l, 'Hose rib', m, x, y, rectPath(9, w * 1.24, 4), w * .36, { rot: Math.atan2(y - last[1], x - last[0]) * 57.3, bevel: 4 }); } last = [x, y]; } } const e = q.nodes.at(-1); out(l, 'Hose end', 'wchrome', e.x, e.y, ellipsePath(w * .82), w * .7); }
      for (const [k, x, y, m, s, w] of p.put) PUT[k](X + x, Y + y, m, s, w);
    });
  }

  // ---- what he stands on. Nothing of platforms() but its rows of boxes: every piece is drawn here
  const bottom = platforms(T, { LOOK: {}, bowls: [], stones: [], more(place, l) {
    const worktop = (x, y, w, m = 'white') => out(l, 'Worktop', m, x, y, flat(slab(w + 6, 13, { r: 6.4, wob: .6 }), 2), 30, { bevel: 6 });
    /** the front of a machine's top: soap drawer, dial, lamps; on a long one several */
    const controls = (x, y, w) => { const n = Math.max(1, Math.round(w / 170)), s = w / n; for (let i = 0; i < n; i++) { const c = x - w / 2 + s * (i + .5); out(l, 'Soap drawer', 'white', c - s * .2, y + 25, rectPath(Math.min(58, s * .4), 12, 5), 6); out(l, 'Drawer pull', 'chrome', c - s * .2, y + 26, rectPath(Math.min(26, s * .16), 4, 2), 5); knob(l, c + s * .3, y + 25, 8, J(70)); light(l, c + s * .12, y + 25, 3.8, WASH[i % 2 ? 1 : 0]); if (s > 140) light(l, c + s * .12 + 11, y + 25, 3.8, WASH[i % 2 ? 2 : 1]); } };
    const enamelTop = (m, x, y, w) => { out(l, 'Machine top', m, x, y, slab(w + 4, 38, { r: 14, wob: 1.2, rb: 16 }), 24, { bevel: 14 }); worktop(x, y, w); controls(x, y, w); };
    const pile = (x, y, w, h, n) => { const th = h / n, c = some(n); out(l, 'Pile', 'towel', x, y + 1, slab(w - 7, h - 2, { r: th * .5, wob: 0, rb: th * .5 }), 10, { bevel: 8 }); for (let i = n - 1; i >= 0; i--) folded(l, x + (i ? J(3) : 0), y + i * th, w - (i ? 2 + rnd() * 9 : 0), th, (i + (w & 4 ? 1 : 0)) % 2 ? 1 : -1, c[i], c[i] === '#fff3dc' ? '#f04b48' : '#fff3dc'); };
    /** a tray of wicker with a plaited edge */
    const tray = (x, y, w, h = 40) => { out(l, 'Wicker tray', 'wicker', x, y + 1, slab(w + 2, h - 1, { r: 10, wob: 1.5, rb: 16 }), 18, { bevel: 12 }); weave(l, x, y, w - 8, 14, h - 3, (u, v) => u < w / 2 - 2 - Math.max(0, v - h + 16) * .7); plait(l, x, y, -w / 2 + 1, w / 2 - 1); };
    for (const w of [112, 164, 224, 304, 400]) { for (const m of ['blue', 'mint']) if (m === 'blue' || w === 164 || w === 304) place('ledge', w, 12, 60, (x, y) => enamelTop(m, x, y, w)); place('ledge', w, 12, 60, (x, y) => pile(x, y, w, 42, 2)); place('ledge', w, 12, 60, (x, y) => tray(x, y, w)); }

    // slopes: an ironing board, a patchwork quilt, wicker
    for (const [w, r] of [[220, 64], [300, 116]]) { const q = w / 2, f = u => { const t = Math.max(0, Math.min(1, (u + q - 46) / (w - 92))); return r * (1 - t * t * (3 - 2 * t)); }, th = u => 38 - 10 * Math.abs(2 * u / w) ** 4, R = draw => place('ramp', w, 12, r + 56, draw);
      R((x, y) => { out(l, 'Ironing board', 'blue', x, y, band(f, th, -q, q), 20, { bevel: 12 }); out(l, 'Board pad', 'white', x, y, band(f, () => 19, -q + 1, q - 1), 9, { bevel: 8 }); for (let u = -q + 18; u < q - 14; u += 30) out(l, 'Pad stripe', 'red', x, y, band(f, () => 17.5, u, u + 9, 5), 2.5, { bevel: 2 }); });
      R((x, y) => { out(l, 'Quilt', 'towel', x, y, band(f, th, -q, q), 14, { bevel: 12 }); const n = Math.round(w / 38), s = (w - 6) / n, c = some(n + 2); for (let i = 0; i < n; i++) for (const j of [0, 1]) { const a = -q + 3 + s * i; out(l, 'Patch', 'terry', x, y, band(u => f(u) + (j ? 18 : .5), u => (j ? th(u) - 19 : 17), a + 1, a + s - 1, 12), 10, { color: c[(i + j * 2) % c.length], bevel: 9 }); } });
      R((x, y) => { out(l, 'Wicker slope', 'wicker', x, y, band(f, th, -q, q), 18, { bevel: 12 }); weave(l, x, y, w - 10, 14, 38, Object.assign(u => u < q - 4, { at: f })); plait(l, x, y, -q + 2, q - 2, f); }); }
    // humps: the lid of a drum with a porthole, a pillow, an upturned basket
    for (const [w, r] of [[230, 40], [340, 70]]) { const f = u => r * (2 * u / w) ** 2, th = u => 34 + r * .5 * (1 - (2 * u / w) ** 2), A = draw => place('arc', w, 12, r + 60, draw), e = w / 2;
      A((x, y) => { out(l, 'Drum lid', 'mint', x, y, band(f, th, -e, e), 24, { bevel: 15 }); out(l, 'Drum rim', 'white', x, y, band(f, () => 12, -e + 1, e - 1), 9, { bevel: 6 }); out(l, 'Porthole', 'chrome', x, y + 21 + r * .18, ellipsePath(r * .22 + 13, r * .14 + 9), 8); out(l, 'Porthole glass', 'glass', x, y + 21 + r * .18, ellipsePath(r * .16 + 8, r * .1 + 5), 5); for (const k of [-.52, .52]) { const u = k * e; knob(l, x + u, y + f(u) + 24, 7, k * 90); light(l, x + u * 1.3, y + f(u * 1.3) + 23, 3.8, '#ffc83a'); light(l, x + u * .66, y + f(u * .66) + 24, 3.8, '#f04b48'); } });
      A((x, y) => { out(l, 'Pillow', 'towel', x, y, band(f, th, -e, e), 26, { bevel: 22 }); for (let u = -e + 20; u < e - 14; u += 26) out(l, 'Ticking', 'terry', x, y, band(v => f(v) + 1, v => th(v) - 3, u, u + 6, 4), 2, { color: '#ff7fae', bevel: 2 }); for (const k of [-1, 1]) out(l, 'Pillow corner', 'terry', x + k * (e - 9), y + r + 17, ellipsePath(9, 11), 14, { color: '#f04b48' }); });
      A((x, y) => { out(l, 'Upturned basket', 'wicker', x, y, band(f, th, -e, e), 22, { bevel: 14 }); weave(l, x, y, w - 14, 14, 34 + r * .5, Object.assign((u, v) => u < e - 6 && v < th(u) - 3, { at: f })); plait(l, x, y, -e + 2, e - 2, f); }); }

    /** cloth: hems, folds that run from corner to corner, bands of colour woven across it. f = its top edge */
    const cloth = (x, y, w, f, thick, m, stripe, corners, bands) => {
      const e = w / 2, th = u => thick * (.6 + .4 * (1 - (2 * u / w) ** 2)) + 3.4 * Math.abs(Math.sin(u * Math.PI / 38)) - 1.7, dark = { sheet: '#f7e2bb', sheetp: '#fa8fb2', sheety: '#fbd04c' }[m], pale = { sheet: '#fffaf0', sheetp: '#ffc4d6', sheety: '#fff0a4' }[m];
      out(l, 'Sheet', m, x, y, band(f, th, -e + 2, e - 2), 17, { bevel: 9 });
      for (const [k, s] of [[.44, .82], [.76, .94]]) along(l, 'Fold', m, x, y, u => f(u) + th(u) * k + 1.6 * Math.sin(u * .035 + k * 9), -e * s, e * s, 8.5, 3.6, { color: dark });
      for (const [a, b] of bands) out(l, 'Woven band', 'terry', x, y, band(u => f(u) + .6, u => th(u) - 1.6, a, b, 7), 2.2, { color: stripe, bevel: 2 });
      along(l, 'Hem', m, x, y, u => f(u) + 4, -e + 9, e - 9, 7.6, 6, { color: pale });
      if (corners) for (const k of [-1, 1]) { out(l, 'Corner tail', m, x + k * (e - 15), y + 13, curve([[-6, 0], [6, 0], [8 - k * 3, 27], [-k * 3, 21], [-8 - k * 3, 29]], true), 14, { color: pale }); out(l, 'Knot', m, x + k * (e - 11), y + 11, ellipsePath(11, 10.5), 21); out(l, 'Knot turn', 'terry', x + k * (e - 21), y + 12, rectPath(6, 19, 3), 20, { color: stripe, rot: k * 16 }); }
    };
    const DYES = [['sheet', '#f04b48'], ['sheetp', '#fff6ea'], ['sheety', '#2fb7b0']];
    const ends = (w, n = 2) => { const o = []; for (const k of [-1, 1]) for (let i = 0; i < n; i++) { const c = k * (w * .5 - 52 - i * 21), t = i ? 4 : 7; o.push([c - t, c + t]); } return o; }, all = w => { const o = [], n = Math.round(w / 44) | 1; for (let i = 0; i < n; i++) { const c = (i - (n - 1) / 2) * w * .88 / n; o.push([c - 9, c + 9]); } return o; };
    for (const [i, [m, s]] of DYES.entries()) { const w = 300; place('dip', w, 12, 96, (x, y) => cloth(x, y, w, sagOf(w, 44, 20), 32, m, s, true, i ? all(w) : ends(w))); }
    for (const [i, [m, s]] of DYES.entries()) { const w = 420, f = u => 18 - 18 * Math.cos(u / w * 12.6); place('wave', w, 12, 88, (x, y) => { cloth(x, y, w, f, 34, m, s, false, i ? all(w) : [-w / 2 + 34, -w / 4 - 9, -9, w / 4 - 9, w / 2 - 52].map(a => [a, a + 18])); }); }
    for (const [w, sag] of [[260, 40], [380, 60], [520, 80]]) for (const [i, [m, s]] of DYES.entries()) place('sheet', w, 12, sag + 56, (x, y) => cloth(x, y, w, sagOf(w, sag, 18), 36, m, s, true, (i + (w === 380)) % 3 ? all(w) : ends(w, w > 300 ? 3 : 2)));

    // tubs that hold water: two enamel sinks and a basket with a cloth in it. A flat lip at each end, sides he can walk out of
    for (const [w, d] of [[460, 84], [640, 96]]) for (const m of ['blue', 'mint', 'wicker']) place('bowl', w, 12, d + 62, (x, y) => {
      const q = w / 2, L = 68, S = d * 1.15, f = u => { const e = q - Math.abs(u), t = Math.max(0, Math.min(1, (e - L) / S)); return d * t * t * (3 - 2 * t); }, a = [], n = Math.round(w / 26); for (let i = 0; i <= n; i++) { const u = -q + 8 + (w - 16) * i / n; a.push([u, f(u)]); }
      a.push([q, 15], [q - 12, 36], [q - L * .8, d * .7 + 10], [q - L - S * .6, d + 38], [q * .3, d + 44], [0, d + 45], [-q * .3, d + 44], [-q + L + S * .6, d + 38], [-q + L * .8, d * .7 + 10], [-q + 12, 36], [-q, 15]); out(l, m === 'wicker' ? 'Wicker tub' : 'Sink', m, x, y, curve(a, true), 24, { bevel: 14 });
      if (m === 'wicker') { const under = u => Math.min(d + 42, 30 + Math.max(0, q - u - 12) * .92); weave(l, x, y, w - 20, 26, d + 42, (u, v) => v > f(u - 10) + 17 && v < under(u) - 3); along(l, 'Lining', 'sheet', x, y, u => f(u) + 7, -q + 10, q - 10, 13, 9); for (const k of [-1, 1]) { out(l, 'Lining flap', 'sheet', x + k * (q - 36), y + 2, flat(curve([[-30, 0], [0, 0], [30, 0], [31, 14], [26, 26], [12, 31], [0, 26], [-12, 32], [-26, 26], [-31, 14]], true), 3), 12); out(l, 'Flap stripe', 'red', x + k * (q - 36), y + 15, rectPath(50, 5, 2), 2.5); } }
      else { along(l, 'Rim', 'white', x, y, u => f(u) + 6.5, -q + 8, q - 8, 13, 10); const c = m === 'blue' ? '#ffc83a' : '#ff7fae'; for (let k = -2; k <= 2; k++) out(l, 'Rivet', 'terry', x + k * w * .1, y + d + 27, ellipsePath(k ? 5.5 : 8), 5, { color: k ? c : '#fff3dc' }); for (const k of [-1, 1]) out(l, 'Sink handle', 'chrome', x + k * (q - 42), y + 25, rectPath(34, 8, 4), 10); }
    });

    // blocks and stones: a little spin dryer, a pile, a hamper; a tub of washing powder, a bucket upside down
    const hamper = (x, y, w, h) => { out(l, 'Hamper', 'wicker', x, y + 3, flat(curve([[-w / 2 + 6, 0], [0, 0], [w / 2 - 6, 0], [w / 2 + 1, 12], [w / 2 + 2, h * .5], [w / 2 - 5, h - 9], [w / 2 - 14, h - 2], [0, h - 2], [-w / 2 + 14, h - 2], [-w / 2 + 5, h - 9], [-w / 2 - 2, h * .5], [-w / 2 - 1, 12]], true), 3), 22, { bevel: 14 }); weave(l, x, y, w - 10, 30, h - 6); out(l, 'Hamper lid', 'wicker', x, y, flat(slab(w + 6, 25, { r: 11, wob: 1 }), 2), 26, { bevel: 8 }); plait(l, x, y + 1, -w / 2, w / 2); plait(l, x, y + 11, -w / 2 + 3, w / 2 - 3); };
    for (const [w, h] of [[84, 72], [132, 76], [88, 140]]) {
      place('block', w, 12, h + 12, (x, y) => { out(l, 'Spin dryer', 'blue', x, y, slab(w + 4, h, { r: 15, wob: 1, rb: 18 }), 26, { bevel: 16 }); worktop(x, y, w); if (h > 100) { door(l, x, y + 58, 29); for (const k of [100, 112, 124]) out(l, 'Grille', 'white', x, y + k, rectPath(w * .56, 6, 3), 4); } else { door(l, x - (w > 100 ? 26 : 0), y + 43, 23); if (w > 100) { knob(l, x + 34, y + 34, 10, 35); light(l, x + 26, y + 56, 4, '#ffc83a'); light(l, x + 40, y + 56, 4, '#f04b48'); } } });
      place('block', w, 12, h + 12, (x, y) => pile(x, y, w, h, Math.round(h / 20))); place('block', w, 12, h + 12, (x, y) => hamper(x, y, w, h)); }
    place('stone', 76, 12, 116, (x, y) => { out(l, 'Powder tub', 'mint', x, y, slab(80, 108, { r: 12, rb: 14, wob: 1.5 }), 28, { bevel: 18 }); worktop(x, y, 74); out(l, 'Lid', 'white', x, y + 9, rectPath(74, 13, 6), 26); out(l, 'Powder label', 'white', x, y + 64, ellipsePath(28, 27), 5); out(l, 'Label star', 'red', x, y + 64, curve(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, r = i & 1 ? 12 : 20; return [Math.sin(a) * r, Math.cos(a) * r]; }), true), 4); });
    place('stone', 76, 12, 116, (x, y) => { out(l, 'Bucket', 'blue', x, y, flat(curve([[-27, 0], [0, 0], [27, 0], [32, 8], [34, 36], [37, 70], [40, 98], [34, 107], [0, 108], [-34, 107], [-40, 98], [-37, 70], [-34, 36], [-32, 8]], true), 3), 28, { bevel: 18 }); out(l, 'Bucket foot', 'white', x, y, flat(slab(64, 13, { r: 6, wob: .5 }), 2), 28, { bevel: 6 }); for (const k of [30, 42]) out(l, 'Bucket band', 'white', x, y + k, rectPath(64 + k * .1, 5, 2), 4); out(l, 'Bucket rim', 'chrome', x, y + 100, rectPath(82, 13, 6), 20); tube(l, 'Bucket handle', 'chrome', curve([[x - 38, y + 98], [x - 27, y + 66], [x, y + 54], [x + 27, y + 66], [x + 38, y + 98]]), 6, 9); });

    // the kinds of this stage alone
    for (const q of MACHINES) for (const [i, m] of ['blue', 'mint', 'white'].entries()) place('machine', q[0], 12, q[1] + 12, (x, y) => machine(l, x, y, q, m, i === 1));
    for (const [w, h, n] of [[104, 40, 2], [136, 80, 4], [168, 120, 6]]) for (let k = 0; k < 2; k++) place('stack', w, 12, h + 12, (x, y) => pile(x, y, w, h, n));
    place('stack', 252, 12, 132, (x, y) => { for (let k = 2; k >= 0; k--) pile(x + 42 * k, y + 40 * (2 - k), 252 - 84 * k, 40, 2); });      // three steps up to the right
    for (const [w, h] of [[152, 88], [216, 104], [300, 120]]) for (let k = 0; k < 2; k++) place('basket', w, 12, h + 14, (x, y) => {
      const e = w / 2, f = sagOf(w - 26, 20, 6), hw = v => e - 1 - 20 * (v / h) ** 1.6 + 5 * Math.sin(v / h * 3.1), c = some(5), n = 10, a = []; for (let i = 0; i <= n; i++) { const u = -e + 4 + (w - 8) * i / n; a.push([u, f(u)]); } for (const v of [12, h * .3, h * .6, h * .88]) a.push([hw(v), v]); a.push([hw(h) - 12, h], [0, h + 2], [-hw(h) + 12, h]); for (const v of [h * .88, h * .6, h * .3, 12]) a.push([-hw(v), v]);
      out(l, 'Basket', 'wicker', x, y, curve(a, true), 24, { bevel: 15 }); weave(l, x, y, w - 4, 42, h - 4, (u, v) => u < hw(v) - 1);
      const s = (w - 34) / 5; for (let i = 0; i < 5; i++) { const g = -e + 17 + s * i; out(l, 'Washing', 'terry', x, y, band(u => f(u) + .5, () => 25, g, g + s, 9), 17, { color: c[i], bevel: 10 }); }      // what is in it: he stands on that
      plait(l, x, y + 26, -e + 6, e - 6); for (const q of [-1, 1]) plait(l, x + q * (e - 11), y + 1.5, -10, 10); dress[k ? 'sock' : 'towel'](l, x + (k ? -1 : 1) * w * .2, y + 22, k ? .62 : .5, 'terry', 14, { color: c[k ? 0 : 3] === '#fff3dc' ? '#a192ff' : c[k ? 0 : 3], name: 'Hanging out' });
    });
  } });

  // ---- in front of everything, out of focus: washing hung too near, hoses, bottles, a rubber glove
  {
    const l = layer('front 1.3'), Y = bottom + 40; let x = 40; const put = (w, f) => { f(x + w / 2, Y + 200); x += w + 40; };
    put(190, (a, b) => dress.towel(l, a, b - 180, 3, 'red', 40, { name: 'left towel' })); put(160, (a, b) => tube(l, 'right hose', 'blue', curve([[a + 60, b - 180], [a - 30, b - 100], [a - 56, b + 20], [a - 24, b + 120], [a + 60, b + 180]]), 34, 30));
    put(230, (a, b) => dress.sock(l, a - 10, b - 180, 3.8, 'sheetp', 50, { name: 'left sock' })); put(200, (a, b) => out(l, 'right glove', 'sheety', a, b, curve([[-44, 160], [-40, 60], [-84, 10], [-80, -26], [-58, -26], [-42, -2], [-40, -120], [-22, -132], [-12, -118], [-8, -52], [0, -140], [18, -150], [28, -136], [26, -50], [38, -120], [56, -126], [64, -108], [54, 10], [44, 160]], true), 50));
    put(180, (a, b) => out(l, 'left bottle', 'mint', a, b, curve([[-22, -160], [22, -160], [26, -110], [74, -60], [78, 130], [0, 146], [-78, 130], [-74, -60], [-26, -110]], true), 60)); put(200, (a, b) => dress.towel(l, a, b - 180, 3.2, 'sheet', 40, { name: 'right towel' }));
    put(130, (a, b) => tube(l, 'left hose', 'chrome', curve([[a - 44, b + 190], [a + 14, b + 80], [a + 34, b - 50], [a + 10, b - 150], [a - 44, b - 190]]), 32, 28)); put(190, (a, b) => out(l, 'right basket', 'wicker', a, b, curve([[-84, -90], [0, -84], [84, -90], [70, 80], [0, 96], [-70, 80]], true), 60));
    put(110, (a, b) => out(l, 'left peg', 'cane', a, b, curve([[-18, -140], [18, -140], [30, -20], [22, 140], [6, 140], [0, 20], [-6, 140], [-22, 140], [-30, -20]], true), 44)); put(200, (a, b) => dress.sock(l, a - 20, b - 170, 3.4, 'red', 50, { name: 'right sock' }));
    put(200, (a, b) => out(l, 'left suds', 'white', a, b, blob(90, 110, 7, .2), 60)); put(190, (a, b) => out(l, 'right button', 'blue', a, b, [ellipsePath(88), ...[[-26, -26], [26, -26], [-26, 26], [26, 26]].map(([p, q]) => transformPath(ellipsePath(13), [1, 0, 0, 1, p, q]))], 44));
    doc.canvas.h = Math.ceil((Y + 420) / 4) * 4; if (doc.canvas.h > 4096) throw new Error('the kit does not fit on one sheet: ' + doc.canvas.h);
  }
  boxed(T);

  // ---- light: a cool, clear sun, and white lamps in the distance
  doc.lights = [newLight('Fill sun', { id: 'L_sun', type: 'sun', x: W / 2 - 350, y: doc.canvas.h / 2 - 460, z: 820, color: '#f4faff', power: .38, size: 60, shadows: true })];
  for (let c = 0; c < FARS; c++) for (const [i, [x, y, color, power]] of [[330, 270, '#d8f0ff', .7], [930, 400, c % 2 ? '#fff0d8' : '#dcfff2', .62]].entries()) doc.lights.push(newLight('Lamp', { id: 'L_' + c + i, x: CX(c) + x, y: CY(c) + y, z: 150, color, power, size: 40 }));
  doc.lights.push(newLight('Lamp', { id: 'L_p1', x: 900, y: YARD + 400, z: 300, color: '#fff8ec', power: .8, size: 60 }), newLight('Lamp', { id: 'L_p2', x: 3000, y: YARD + 500, z: 300, color: '#f4faff', power: .8, size: 60 }));
  return fire(T);
}
