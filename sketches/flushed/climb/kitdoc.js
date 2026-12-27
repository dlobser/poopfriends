// The kit of pieces as a clayCraft document, built in code: buildKit() -> { doc, paint }. Pure (runs in node: dev/make-kit.mjs
// writes the result to kit.claycraft, which is what the game bakes and what a person edits). How layers and items must be named:
// CONTRACT.md, R3.8. The sheet: at the top nine screens of wall with the far layers showing through their windows, below them the
// platform pieces in their boxes, at the bottom the cut-outs for the front.
// studio(), platforms(), boxed() and fire() are the parts every stage's kit is made with (kitdoc-sump.js is the other one); buildKit() is the wall's.
import { newDoc, newItem, newLayer, newMaterial, newLight, newNode, normalizeDoc } from '../../../claycraft/js/core/doc.js';
import { createStore } from '../../../claycraft/js/core/store.js';
import { rectPath, ellipsePath, autoHandles, transformPath } from '../../../claycraft/js/geom/path.js';
import { rng } from '../../../claycraft/js/paint/sim.js';
import { init as initPaint } from '../../../claycraft/js/paint/index.js';

export const W = 4096, PW = 1280, PH = 660, CX = i => 8 + (i % 3) * 1360, CY = i => 20 + (i / 3 | 0) * 720, YARD = 2208;   // panels: size, place of number i; where the pieces start

// ---- shapes -----------------------------------------------------------------------------------------------------
const K = .5523;
/** a new document with the tools to fill it: hand-made shapes, materials, layers, boxes, things for the distance */
export function studio(seed, name, bg) {
  const rnd = rng(seed), J = a => (rnd() * 2 - 1) * a, pick = l => l[rnd() * l.length | 0];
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
  /** A thick stroke of clay under the line y = f(x), -w/2..w/2: round ends, a wandering underside t(x) lower. */
  function strip(w, f, t, wob = 3) {
    const x = w / 2, n = Math.max(4, Math.round(w / 44)), a = [], T = typeof t === 'function' ? t : () => t;
    for (let i = 0; i <= n; i++) { const u = -x + 10 + (w - 20) * i / n; a.push([u, f(u)]); }
    a.push([x, f(x) + T(x) * .5]); for (let i = n; i >= 0; i--) { const u = -x + 12 + (w - 24) * i / n; a.push([u, f(u) + T(u) + J(wob)]); } a.push([-x, f(-x) + T(-x) * .5]); return curve(a, true);
  }
  /** icing that follows y = f(x): smooth on top, scalloped below */
  function icingOn(w, f, lo, hi) {
    const x = w / 2, n = Math.max(4, Math.round(w / 40)), k = Math.max(2, Math.round(w / 34)) * 2, a = [];
    for (let i = 0; i <= n; i++) { const u = -x + 6 + (w - 12) * i / n; a.push([u, f(u)]); } for (let i = k; i >= 0; i--) { const u = -x + 4 + (w - 8) * i / k; a.push([u, f(u) + (i % 2 ? hi + J(hi * .3) : lo + J(2))]); } return curve(a, true);
  }

  // ---- the document ----
  const doc = newDoc(); doc.name = name; doc.materials = []; doc.layers = [];
  doc.canvas = { w: W, h: 4096, bg: { mode: 'color', color: bg, image: null, lit: true } };   // also the colour the far layers fade to
  Object.assign(doc.render, { exposure: 1, ambient: { color: '#d9cfe6', power: .2 }, ao: .7, shadow: .85, bounce: .35, groundShadow: .6, depth: 1, grain: 0 });
  const M = {}, mat = (key, name, color, kind, over = {}) => { const m = { ...newMaterial(name, color, kind), ...over, id: 'm_' + key }; doc.materials.push(m); M[key] = m.id; };
  const layer = (name, over = {}) => { const l = { ...newLayer(name, over), id: id('y') }; doc.layers.push(l); return l; };
  const add = (l, type, name, m, x, y, paths, height, o = {}) => {
    const { bevel = null, round = 1, fuse = 0, soft = 0, ...rest } = o;
    if (l.name.startsWith('far')) height *= .42;   // low, or they would show as bumps through the wall when the whole level is seen in clayCraft; the bake deepens them again
    const it = newItem(type, { id: id('s'), name, material: M[m], x, y, paths: Array.isArray(paths) ? paths : [paths], surface: { height, bevel, round, fuse, soft }, ...rest }); l.items.push(it); return it;
  };
  const out = (l, name, m, x, y, p, h, o) => add(l, 'outline', name, m, x, y, p, h, o), tube = (l, name, m, p, w, h, o = {}) => add(l, 'tube', name, m, 0, 0, p, h, { width: w, ...o });

  // ---- the boxes: every thin frame in the hidden top layer is one picture the game cuts out of the sheet
  const boxes = [], box = (name, x0, y0, x1, y1) => boxes.push([name, Math.floor(x0 / 4) * 4, Math.floor(y0 / 4) * 4, Math.ceil(x1 / 4) * 4, Math.ceil(y1 / 4) * 4]);

  // ---- far panels: at the top and bottom edge only upright pipes at the same places in all panels of a layer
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
  return { rnd, J, pick, N, slab, icing, port, blob, curve, run, region, strip, icingOn, doc, M, mat, layer, add, out, tube, boxes, box, hangLamp, farPipe, tank, strokes: new Map() };
}

/** Platform pieces, every kind in every style. LOOK: style -> [body, cap]; bowls, stones: the styles they come in; basins: [width, depth]; drips(style): the colour of the paint that runs
 *  down a long one (null: none); caps: how a cap is drawn ({ flat(w, lo, hi), on(w, f, lo, hi) }); trim(kind, style, x, y, w, h): something of one's own on a piece; more(place): further pieces, after these.
 *  Returns where the last row ends. */
export function platforms(T, { LOOK, bowls, stones, basins = [[460, 84], [640, 96]], drips = () => null, caps = {}, trim = () => {}, more = () => {} }) {
  const { rnd, J, slab, strip, curve, layer, add, out, box, strokes } = T, icing = caps.flat || T.icing, icingOn = caps.on || T.icingOn, STYLES = Object.keys(LOOK);
  // ---- platform pieces. Each is drawn round (0, 0) = the middle of its top line and gets a box; the game takes whatever lies in the box.
  let bottom = 0;
  {
    const l = layer('pieces'); let px = 16, py = YARD, row = 0;
    const paint = (x0, x1, y, color) => { if (!color) return; const it = add(l, 'paint', 'Drips', 'chocw', 0, 0, [], 7, { drip: { on: true, time: 2.6, length: .1, speed: 1, angle: 90, runny: .62, trail: .7, fingers: .75 }, fuse: 3 }); strokes.set(it.id, [x0, x1, y, 28, color]); };
    /** room for one piece: w wide, `up` above its line and `down` below; draw(x, y) */
    const place = (name, w, up, down, draw) => { w += 24; if (px + w > W - 8) { px = 16; py += row + 16; row = 0; } const x = Math.round((px + w / 2) / 4) * 4, y = Math.ceil((py + up) / 4) * 4; box(name, x - w / 2, y - up, x + w / 2, y + down); draw(x, y); px += w + 20; row = Math.max(row, up + down + 4); bottom = Math.max(bottom, y + down); };
    const body = (m, x, y, p) => out(l, 'Body', m, x, y, p, 22, { bevel: 12 }), ice = (m, x, y, p) => out(l, 'Icing', m, x, y, p, 6, { bevel: 6 }), button = (m, x, y) => out(l, 'Button', m, x, y, ellipsePath(7), 4);
    for (const s of STYLES) { const [a, b] = LOOK[s];
      for (const w of [112, 164, 224, 304, 400]) place('ledge', w, 12, 68, (x, y) => { body(a, x, y, slab(w + 8, 34, { r: 13, wob: 3 })); ice(b, x, y, icing(w - 4, 8, 17)); if (w > 250) { button(b, x - w / 2 + 20, y + 26); button(b, x + w / 2 - 20, y + 26); } if (w > 200) paint(x - w * .1, x + w * .3, y + 17, drips(s)); trim('ledge', s, x, y, w, 34); }); }
    for (const s of STYLES) { const [a, b] = LOOK[s];
      for (const [w, r] of [[220, 64], [300, 116]]) { const q = w / 2, f = x => { const t = Math.max(0, Math.min(1, (x + q - 46) / (w - 92))); return r * (1 - t * t * (3 - 2 * t)); }; place('ramp', w, 12, r + 52, (x, y) => { body(a, x, y, strip(w, f, 36)); ice(b, x, y, icingOn(w - 14, f, 8, 16)); }); }
      for (const [w, r] of [[230, 40], [340, 70]]) { const f = x => r * (2 * x / w) ** 2; place('arc', w, 12, r + 52, (x, y) => { body(a, x, y, strip(w, f, u => 30 + 16 * (1 - Math.abs(2 * u / w)))); ice(b, x, y, icingOn(w - 14, f, 8, 16)); }); }
      { const w = 300, f = x => 44 * Math.max(0, 1 - (2.3 * x / w) ** 2); place('dip', w, 12, 96, (x, y) => { body(a, x, y, strip(w, f, 36)); ice(b, x, y, icingOn(w - 14, f, 8, 16)); }); }
      { const w = 420, f = x => 18 - 18 * Math.cos(x / w * 12.6); place('wave', w, 12, 92, (x, y) => { body(a, x, y, strip(w, f, 40)); ice(b, x, y, icingOn(w - 14, f, 8, 16)); paint(x + 20, x + 120, y + 40, drips(s)); }); } }
    for (const s of bowls) { const [a, b] = LOOK[s];   // bowls: flat lips to stand on, sides he can walk out of
      for (const [w, d] of basins) place('bowl', w, 12, d + 60, (x, y) => {
        const q = w / 2, L = 68, S = d * 1.15, f = u => { const e = q - Math.abs(u), t = Math.max(0, Math.min(1, (e - L) / S)); return d * t * t * (3 - 2 * t); }, a1 = [], n = Math.round(w / 26);
        for (let i = 0; i <= n; i++) { const u = -q + 9 + (w - 18) * i / n; a1.push([u, f(u)]); } a1.push([q, 16], [q - 16, 42], [q - L - 26, d + 26], [q - L - S * .8, d + 44]); for (let k = 1; k < 5; k++) a1.push([(q - L - S * .8) * (1 - k / 2.5), d + 44 + J(4)]); a1.push([-q + L + 26, d + 26], [-q + 16, 42], [-q, 16]);
        body(a, x, y, curve(a1, true)); for (const e of [-1, 1]) ice(b, x + e * (q - 36), y, icing(66, 10, 20)); for (let k = -2; k <= 2; k++) button(b, x + k * w * .11, y + d + 24); }); }
    for (const s of STYLES) { const [a, b] = LOOK[s];
      for (const [w, h] of [[84, 72], [132, 76], [88, 140]]) place('block', w, 12, h + 12, (x, y) => { body(a, x, y, slab(w + 6, h + 4, { r: 15, wob: 2 })); ice(b, x, y, icing(w - 4, 11, 24)); trim('block', s, x, y, w, h); if (h > 100) for (const k of [50, 80, 110]) button(b, x, y + k); }); }
    for (const s of stones) { const [a, b] = LOOK[s]; place('stone', 76, 12, 116, (x, y) => { out(l, 'Body', a, x, y, slab(82, 108, { r: 16, rb: 8, wob: 2 }), 28, { bevel: 18 }); ice(b, x, y, icing(70, 8, 18)); }); }
    more(place, l);
  }
  return bottom;
}

/** the hidden top layer with a frame round every picture */
export function boxed(T) {
  const { layer, out, boxes } = T; { const l = layer('boxes', { visible: false }), col = { far: '#7ff0f0', wall: '#ffffff', bowl: '#33bbcc' }; for (const [name, x0, y0, x1, y1] of boxes) out(l, name, 'mark', (x0 + x1) / 2, (y0 + y1) / 2, [rectPath(x1 - x0, y1 - y0), rectPath(x1 - x0 - 4, y1 - y0 - 4)], 4, { bevel: 1, color: col[name.split(' ')[0]] || '#ffe14d' }); }
}

/** the paint runs and dries; the document is done */
export function fire(T) {
  const { rnd, J, doc, strokes } = T;
  const store = createStore(); store.load(normalizeDoc(doc), new Map());
  const P = initPaint({ store, status() {}, requestRender() {} });
  for (const [k, [x0, x1, y, size, color]] of strokes) {
    P.begin(k, { mode: 'paint', size, flow: .5, scatter: .12, grain: .5, color }, x0, y, 1);
    for (let i = 1; i <= 12; i++) P.move(x0 + (x1 - x0) * i / 12, y + J(3), .7 + .25 * rnd(), 1 / 60); P.end();
  }
  P.advance(4); P.dry(null);
  return { doc: store.doc, paint: store.paint };
}

const FARS = 4;

export function buildKit() {
  const T = studio(4071, 'Flushed: the kit', '#33213f'), { rnd, J, pick, slab, icing, port, blob, curve, run, region, doc, mat, layer, out, tube, box, hangLamp, farPipe, tank } = T;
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
  mat('plum', 'Soft clay plum', '#74338a', 'clay', { color2: '#a8407f', mottle: .3, prints: .55, lumps: .6 });
  mat('taffy', 'Tough clay taffy', '#14aca6', 'plastic', { color2: '#0d6f8c', mottle: .35, lumps: .3 });
  // food: each its own clay, so it bites open in its own colour. Kind = how tough: shiny and plastic three times clay
  mat('cheese', 'Food cheese', '#ffbf1f', 'matte', { color2: '#ffe48a' }); mat('pea', 'Food peas', '#6ccb2f', 'matte', { color2: '#b9ee6a' }); mat('corn', 'Food corn', '#ffe23b', 'matte', { color2: '#fff3a0' });
  mat('carrot', 'Food carrot', '#ff7420', 'plastic', { color2: '#ffb04a' }); mat('crust', 'Food crust', '#a4602a', 'shiny', { color2: '#e2b06c' }); mat('dough', 'Food dough', '#f3cf94', 'matte', { color2: '#fff0cf' });
  mat('sausage', 'Food sausage', '#d0453c', 'matte', { color2: '#f79a86' }); mat('icing', 'Food icing', '#ff66ad', 'matte', { color2: '#ffd0e6' }); mat('chip', 'Food chip', '#eeb23c', 'matte', { color2: '#ffe3a0' });
  mat('plumd', 'Dark plum', '#4a2256', 'clay', { prints: .4 });
  mat('fplum', 'Far plum', '#5b2f68', 'clay', { prints: 0, lumps: .4 });
  mat('fdeep', 'Far deep', '#33203f', 'clay', { prints: 0, lumps: .5 });
  mat('fteal', 'Far teal', '#1d7d84', 'clay', { prints: 0 });
  mat('fbone', 'Far bone', '#d8c6a6', 'shiny', { rough: .3, coat: .5 });
  mat('fkraft', 'Far kraft', '#93603c', 'clay', { prints: 0 });
  mat('glow', 'Glow', '#ffd79a', 'matte');
  mat('mark', 'Marker', '#ffe14d', 'matte');

  mat('mint', 'Mint glaze', '#7cc9b4', 'shiny', { lumps: .14 }); mat('brass', 'Brass', '#c9973a', 'shiny', { rough: .3 }); mat('paper', 'Paper white', '#f1ebdd', 'matte');
  // terrain that has no picture of its own: the game takes only the colours and the finish. The first words of the name say what it is.
  mat('s2', 'Soft clay raspberry', '#a2365f', 'clay', { color2: '#e58a7a' }); mat('s3', 'Soft clay olive', '#7d8433', 'clay', { color2: '#c9b24a' }); mat('s4', 'Soft clay rust', '#b4532c', 'clay', { color2: '#efa04e' }); mat('s5', 'Soft clay indigo', '#44488f', 'clay', { color2: '#8c6bc0' }); mat('s6', 'Soft clay lilac', '#a583b4', 'clay', { color2: '#74338a' });
  mat('t2', 'Tough clay butterscotch', '#d98a22', 'plastic', { color2: '#8f4a12' }); mat('t3', 'Tough clay cherry', '#c62f3f', 'plastic', { color2: '#6e1526' });
  mat('h1', 'Hanging clay plum', '#5a2a6c', 'clay', { color2: '#a8407f' }); mat('h2', 'Hanging clay moss', '#5f7038', 'clay', { color2: '#b7a94a' }); mat('h3', 'Hanging clay cocoa', '#7a4a2c', 'clay', { color2: '#c98a55' });
  mat('w1', 'Side wall chocolate', '#5e361d', 'clay', { color2: '#8a5a34' }); mat('w2', 'Side wall kraft', '#8a6440', 'clay', { color2: '#b58a5c' }); mat('w3', 'Side wall dark plum', '#4a2256', 'clay', { color2: '#7a4488' }); mat('w4', 'Side wall putty', '#b3a88f', 'clay', { color2: '#8a7a5e' });
  mat('fl', 'Floor putty', '#c7bea9', 'clay', { color2: '#9a8a6c' });
  {
    const l = layer('far 0.2');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c), P = (...p) => p.map(q => [X + q[0], Y + q[1]]); box('far 0.2', X, Y, X + PW, Y + PH);
      out(l, 'Back sheet', 'fdeep', X + PW / 2, Y + PH / 2, rectPath(PW + 40, PH + 40), 4, { bevel: 2 });
      for (const [x, w, m] of [[90, 190, 'fplum'], [400, 130, 'fteal'], [880, 130, 'fteal'], [1190, 190, 'fplum']]) farPipe(l, m, P([x, -20], [x, PH + 20]), w, 60, 20, m);
      if (c === 0) { farPipe(l, 'fkraft', P([-16, 330], [540, 330], [540, 500], [1296, 500]), 110, 70, 90, 'fbone'); tank(l, 'fplum', 'fbone', X + 940, Y + 230, 150, 170, 80); }
      if (c === 1) { tank(l, 'fteal', 'fkraft', X + 260, Y + 320, 170, 200, 80); tank(l, 'fkraft', 'fbone', X + 860, Y + 350, 170, 190, 80); }
      if (c === 2) { farPipe(l, 'fteal', P([1296, 160], [700, 160], [700, 480], [-16, 480]), 100, 60, 100, 'fbone'); tank(l, 'fkraft', 'fbone', X + 1040, Y + 420, 120, 140, 80); }
      if (c === 3) { for (const [x, y, r, m] of [[320, 300, 200, 'fkraft'], [900, 370, 230, 'fteal']]) { out(l, 'Wheel', m, X + x, Y + y, [ellipsePath(r), ellipsePath(r * .72)], 70); for (let k = 0; k < 3; k++) out(l, 'Spoke', m, X + x, Y + y, rectPath(r * 1.6, r * .16, 10), 50, { rot: k * 60 + 15 }); out(l, 'glow hub', 'glow', X + x, Y + y, ellipsePath(r * .16), 8); } }
      for (let i = 0; i < 20; i++) out(l, 'glow spark', 'glow', X + 40 + rnd() * 1200, Y + 60 + rnd() * (PH - 120), ellipsePath(3 + rnd() * 6), 4, { color: pick(['#ffd79a', '#ffb25e', '#ff7fb4', '#8ff0e4', '#ffe9c4']) });
    }
  }
  {
    const l = layer('far 0.4'), up = [[300, 'fteal', 74], [980, 'fteal', 74]];
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c), P = (...p) => p.map(q => [X + q[0], Y + q[1]]); box('far 0.4', X, Y, X + PW, Y + PH);
      for (const [x, m, w] of up) farPipe(l, m, P([x, -20], [x, PH + 20]), w, 56, 20, 'fbone');
      if (c === 0) { farPipe(l, 'fplum', P([-16, 470], [560, 470], [560, 190], [1296, 190]), 88, 60, 90, 'fkraft'); tank(l, 'fkraft', 'fteal', X + 800, Y + 430, 105, 130, 60); }
      if (c === 1) { farPipe(l, 'fkraft', P([1296, 520], [640, 520], [640, 130], [-16, 130]), 80, 54, 90, 'fbone'); tank(l, 'fplum', 'fbone', X + 150, Y + 380, 110, 140, 60); }
      if (c === 2) { tank(l, 'fteal', 'fbone', X + 640, Y + 300, 120, 160, 60); tank(l, 'fkraft', 'fbone', X + 1130, Y + 400, 100, 120, 60); }
      if (c === 3) { farPipe(l, 'fplum', P([-16, 160], [640, 160], [640, 480], [1296, 480]), 92, 60, 120, 'fbone'); tank(l, 'fkraft', 'fteal', X + 480, Y + 420, 80, 110, 60); }
      for (const [x0, x1, y] of [[[60, 460, 300], [760, 1180, 330]], [[420, 860, 260], [830, 1230, 420]], [[60, 430, 220], [840, 1240, 190]], [[90, 420, 330], [800, 1200, 250]]][c]) { out(l, 'Shelf', pick(['fbone', 'fkraft', 'fbone']), X + (x0 + x1) / 2, Y + y, slab(x1 - x0, 26, { r: 10 }), 34); hangLamp(l, X + x0 + (x1 - x0) * (.25 + .5 * rnd()), Y + y + 24, Y + y + 110, 1, pick(['fteal', 'fplum'])); }
      for (let i = 0; i < 7; i++) out(l, 'glow spark', 'glow', X + 60 + rnd() * 1160, Y + 60 + rnd() * (PH - 120), ellipsePath(4 + rnd() * 4), 4, { color: pick(['#ffd79a', '#ff8fc0', '#9af0e6']) });
    }
  }
  {
    const l = layer('far 0.65'), G = [[[-10, 330, 380], [860, 1290, 200]], [[520, 900, 330], [-10, 420, 190], [980, 1290, 470]], [[180, 640, 420], [930, 1290, 260]], [[-10, 380, 230], [620, 1100, 400]]];
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c), P = (...p) => p.map(q => [X + q[0], Y + q[1]]); box('far 0.65', X, Y, X + PW, Y + PH);
      farPipe(l, 'fkraft', P([160, -20], [160, PH + 20]), 58, 46, 20, 'fbone'); farPipe(l, 'fkraft', P([1120, -20], [1120, PH + 20]), 58, 46, 20, 'fbone');
      if (c === 1) farPipe(l, 'fteal', P([-16, 500], [700, 500], [700, 120], [1296, 120]), 60, 48, 70, 'fbone'); if (c === 2) farPipe(l, 'fplum', P([1296, 520], [780, 520], [780, 150], [-16, 150]), 66, 50, 80, 'fbone');
      for (const [i, [x0, x1, y]] of G[c].entries()) { const m = X + (x0 + x1) / 2; out(l, 'Gallery', (i + c) % 3 ? 'fbone' : 'fkraft', m, Y + y, slab(x1 - x0, 34, { r: 14, wob: 4 }), 40); out(l, 'Icing', pick(['fteal', 'fplum']), m, Y + y - 2, icing(x1 - x0 - 6, 8, 20), 10); hangLamp(l, X + x0 + (x1 - x0) * (.3 + .4 * rnd()), Y + y + 30, Y + y + 130 + J(20), 1.35, pick(['fteal', 'pink'])); }
      const [a, b, y, s] = [[-10, 700, 80, 130], [500, 1290, 90, 120], [-10, 900, 70, 140], [300, 1290, 70, 120]][c];
      tube(l, 'Cable', 'fdeep', curve([[a, y], [a + (b - a) * .28, y + s * .8], [(a + b) / 2, y + s], [a + (b - a) * .74, y + s * .75], [b, y - 10]].map(q => [X + q[0], Y + q[1]])), 9, 9);
      for (let t = .06; t < 1; t += 78 / (b - a)) out(l, 'glow bulb', 'glow', X + a + (b - a) * t, Y + y + 12 + s * (1 - (2 * t - 1) ** 2) * 1.02, ellipsePath(6.5, 8), 6, { color: pick(['#ffd79a', '#ffc070', '#ff8fc0', '#a6f2ea']) });
    }
  }

  // ---- wall panels: one hand-pressed sheet each. Its wavy top edge lies over the bottom 60 px of the panel above, so nothing has to match.
  {
    const l = layer('wall'), PANELS = [   // windows (cx cy w h r frame), pipes (material width points... collar), props
      { win: [[292, 330, 330, 210, 90, 'choc'], [930, 300, 420, 250, 116, 'teal']], pipe: [['bone', 30, [[620, 660], [620, 470], [1290, 470]], 'teal']], put: [['sprig', 560, 200, 'teal', 1], ['wheel', 620, 330, 'pink', 1]] },
      { win: [[735, 320, 610, 230, 100, 'plum'], [160, 340, 170, 270, 80, 'choc']], pipe: [['choc', 30, [[1190, 660], [1190, 60]], 'teal']], put: [['gauge', 1100, 250, 'brass', 1], ['boom', 330, 150, 'teal', 1, 40], ['boom', 1090, 490, 'pink', .9, -20]] },
      { win: [[620, 230, 220, 110, 55, 'pink'], [1040, 380, 300, 250, 110, 'teal'], [210, 400, 200, 200, 98, 'choc']], pipe: [['teal', 32, [[400, 660], [400, 170], [-10, 170]], 'bone']], put: [['shelf', 640, 420, 'kraft', 1], ['sprig', 840, 180, 'choc', .9]] },
      { win: [[312, 330, 400, 250, 110, 'teal'], [1150, 330, 130, 230, 62, 'plum']], pipe: [['bone', 34, [[640, 60], [640, 330], [930, 330], [930, 660]], 'choc']], put: [['tiles', 790, 480, 'mint', 1], ['roll', 800, 200, 'paper', 1], ['boom', 1050, 540, 'teal', .8, 200]] },
      { win: [[800, 330, 500, 250, 116, 'choc']], pipe: [['teal', 28, [[90, 60], [90, 430], [470, 430], [470, 660]], 'bone'], ['choc', 26, [[1140, 60], [1140, 660]], 'bone']], put: [['shelf', 300, 270, 'choc', 1], ['sprig', 250, 540, 'pink', .9], ['wheel', 1140, 330, 'teal', .8]] },
      { win: [[250, 340, 340, 220, 100, 'plum'], [640, 330, 150, 150, 75, 'teal'], [1030, 340, 340, 220, 100, 'plum']], pipe: [], put: [['pot', 640, 520, 'pink', 1], ['sprig', 640, 170, 'teal', .8], ['boom', 450, 520, 'choc', .9, 160], ['boom', 840, 520, 'choc', .9, 20]] },
      { win: [[1000, 220, 330, 180, 88, 'pink'], [420, 390, 360, 240, 108, 'choc']], pipe: [['bone', 30, [[1290, 420], [760, 420], [760, 60]], 'teal']], put: [['tiles', 190, 220, 'pink', 1], ['pot', 960, 590, 'teal', 1], ['gauge', 640, 200, 'brass', .9]] },
      { win: [[640, 320, 300, 300, 148, 'teal']], pipe: [['choc', 32, [[-10, 520], [300, 520], [300, 60]], 'bone'], ['teal', 32, [[1290, 520], [980, 520], [980, 60]], 'bone']], put: [['roll', 160, 250, 'paper', 1], ['shelf', 1120, 300, 'kraft', .9], ['wheel', 300, 300, 'pink', .9]] },
      { win: [[180, 320, 170, 250, 80, 'teal'], [470, 380, 170, 250, 80, 'pink'], [1060, 330, 300, 230, 105, 'choc']], pipe: [['bone', 28, [[760, 660], [760, 60]], 'choc']], put: [['gauge', 760, 260, 'brass', 1.1], ['sprig', 330, 160, 'plumd', .9], ['tiles', 660, 520, 'mint', .8]] },
    ];
    const leaf = s => curve([[0, -34 * s], [13 * s, -8 * s], [0, 34 * s], [-13 * s, -8 * s]], true);
    const PUT = {
      sprig(x, y, m, s) { for (let k = 0; k < 5; k++) { const a = (k - 2) * 32; out(l, 'Leaf', k === 2 ? 'pink' : m, x + Math.sin(a * Math.PI / 180) * 36 * s, y - Math.cos(a * Math.PI / 180) * 36 * s, leaf(s), 7, { rot: a }); } out(l, 'Button', 'bone', x, y + 6, ellipsePath(8 * s), 8); },
      boom(x, y, m, s, rot) { out(l, 'Boomerang', m, x, y, curve([[-40 * s, 16 * s], [-6 * s, -22 * s], [38 * s, 12 * s], [30 * s, 24 * s], [-2 * s, 2 * s], [-32 * s, 28 * s]], true), 7, { rot }); },
      wheel(x, y, m, s) { for (let k = 0; k < 3; k++) out(l, 'Valve spoke', m, x, y, rectPath(84 * s, 9 * s, 4), 7, { rot: k * 60 + 10 }); out(l, 'Valve wheel', m, x, y, [ellipsePath(50 * s), ellipsePath(37 * s)], 13); out(l, 'Valve hub', 'bone', x, y, ellipsePath(13 * s), 12); },
      gauge(x, y, m, s) { out(l, 'Gauge', m, x, y, ellipsePath(46 * s), 12); out(l, 'Dial', 'paper', x, y, ellipsePath(35 * s), 3); for (let k = 0; k < 7; k++) { const a = (k - 3) * 40 / 57.3; out(l, 'Tick', 'choc', x + Math.sin(a) * 27 * s, y - Math.cos(a) * 27 * s, ellipsePath(2.6 * s), 2); } out(l, 'Needle', 'pink', x + 8 * s, y - 8 * s, rectPath(36 * s, 5 * s, 2), 4, { rot: -45 }); },
      shelf(x, y, m, s) { out(l, 'Shelf', m, x, y, slab(230 * s, 20, { r: 7 }), 16); let at = x - 92 * s; for (const [c, w, h] of [['teal', 34, 62], ['pink', 28, 46], ['paper', 40, 40], ['mint', 30, 70], ['plumd', 26, 52]]) { const b = w * s, t = h * s; out(l, 'Jar', c, at, y - t / 2 + 2, blob(b * .56, t * .54, 8, .04), 13); out(l, 'Lid', 'choc', at, y - t - 1, rectPath(b * .6, 11 * s, 4), 13); at += 46 * s; } },
      roll(x, y, m, s) { out(l, 'Holder', 'choc', x, y - 30 * s, slab(118 * s, 16, { r: 7 }), 9); out(l, 'Paper', m, x + 24 * s, y + 46 * s, curve([[-34 * s, -40 * s], [30 * s, -40 * s], [31 * s, 40 * s], [12 * s, 34 * s], [-6 * s, 42 * s], [-33 * s, 36 * s]], true), 5); out(l, 'Roll', m, x, y, ellipsePath(52 * s, 46 * s), 16); out(l, 'Core', 'kraft', x, y, ellipsePath(17 * s, 15 * s), 5); },
      tiles(x, y, m, s) { for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) if (rnd() < .84) out(l, 'Tile', rnd() < .2 ? 'bone' : m, x + (i - 1.5) * 47 * s + J(1.5), y + (j - 1) * 47 * s + J(1.5), rectPath(42 * s, 42 * s, 6), 7, { rot: J(2.5) }); },
      pot(x, y, m, s) { for (const [a, k] of [[-52, 1.1], [-22, 1.5], [6, 1.7], [34, 1.35], [60, 1]]) { const q = a / 57.3; out(l, 'Leaf', 'teal', x + Math.sin(q) * 46 * k * s, y - 40 * s - Math.cos(q) * 40 * k * s, leaf(s * k), 9, { rot: a }); } out(l, 'Pot', m, x, y - 14 * s, curve([[-36 * s, -26 * s], [36 * s, -26 * s], [25 * s, 30 * s], [-25 * s, 30 * s]], true), 18); out(l, 'Pot rim', 'choc', x, y - 40 * s, rectPath(82 * s, 14 * s, 6), 18); },
    };
    const each = f => PANELS.forEach((p, c) => f(p, CX(c), CY(c), c));
    each((p, X, Y, c) => { box('wall', X, Y, X + PW, Y + PH); const a = rnd() * 6; out(l, 'Sheet', c % 2 ? 'wall2' : 'wall', 0, 0, region(X - 30, X + PW + 30, x => Y + 26 + 12 * Math.sin((x - X) * .006 + a) + 7 * Math.sin((x - X) * .021 + a * 2), () => Y + PH + 24, 110), 7, { bevel: 9 }); });
    each((p, X, Y) => { for (const [cx, cy, w, h, r] of p.win) { const q = port(w, h, r); p.cut = [...(p.cut || []), q]; out(l, 'Opening', 'wall', X + cx, Y + cy, q, 60, { op: 'subtract', bevel: 5 }); } });
    each((p, X, Y) => {
      p.win.forEach(([cx, cy, w, h, , m], i) => { const e = 30; out(l, 'Frame', m, X + cx, Y + cy, [transformPath(p.cut[i], [(w + e) / w, 0, 0, (h + e) / h, 0, 0]), p.cut[i]], 11); });
      for (const [m, w, pts, cm] of p.pipe) {
        const q = pts.map(a => [X + a[0], Y + (a[1] === 660 ? 676 : a[1])]); tube(l, 'Pipe', m, run(q, 46), w, w * .42, { caps: 'flat' });
        for (let k = 0; k < q.length - 1; k++) { const [a, b] = [q[k], q[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), up = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]); for (let d = 76; d < L - 30; d += 190 + J(30)) out(l, 'Collar', cm, a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L, up ? rectPath(w * 1.35, 15, 6) : rectPath(15, w * 1.35, 6), 6, { bevel: 5 }); }
        for (const [e, f] of [[q[0], q[1]], [q[q.length - 1], q[q.length - 2]]]) if (e[0] > X && e[0] < X + PW && e[1] < Y + PH) { const up = Math.abs(e[1] - f[1]) > Math.abs(e[0] - f[0]); out(l, 'Flange', cm, e[0], e[1], up ? rectPath(w * 1.8, 24, 9) : rectPath(24, w * 1.8, 9), 9, { bevel: 7 }); }
      }
      for (const [k, x, y, m, s, rot] of p.put) PUT[k](X + x, Y + y, m, s, rot);
    });
  }

  const bottom = platforms(T, { LOOK: { glaze: ['glaze', 'teal'], choc: ['choc', 'pink'], pink: ['pink', 'glaze'], mint: ['mint', 'choc'] }, bowls: ['glaze', 'choc', 'mint'], stones: ['pink', 'glaze', 'mint'], drips: s => s === 'choc' ? '#ee4290' : '#4e2a15' });

  // ---- in front of everything, out of focus: each item is one cut-out and is pushed part of the way off the side its name says
  {
    const l = layer('front 1.3'), Y = bottom + 40; let x = 40; const put = (w, f) => { f(x + w / 2, Y + 200); x += w + 40; };
    put(170, (a, b) => tube(l, 'left pipe', 'plumd', run([[a - 80, b + 170], [a + 44, b + 170], [a + 44, b - 170], [a - 80, b - 170]], 70), 66, 50)); put(150, (a, b) => tube(l, 'right cable', 'choc', curve([[a + 60, b - 180], [a - 34, b - 90], [a - 56, b + 20], [a - 30, b + 120], [a + 60, b + 180]]), 22, 22));
    put(150, (a, b) => out(l, 'right blob', 'pink', a, b, blob(66, 92, 8, .1), 60)); put(150, (a, b) => out(l, 'left leaf', 'teal', a, b, curve([[-40, 90], [20, 60], [66, -30], [58, -110], [0, -60], [-40, 0]], true), 40));
    put(190, (a, b) => tube(l, 'right pipe', 'teal', run([[a + 90, b + 180], [a - 46, b + 180], [a - 46, b - 180], [a + 90, b - 180]], 74), 62, 48)); put(170, (a, b) => out(l, 'left blob', 'choc', a, b, blob(72, 120, 8, .12), 60));
    put(120, (a, b) => tube(l, 'left cable', 'plumd', curve([[a - 40, b + 190], [a + 14, b + 80], [a + 34, b - 50], [a + 10, b - 150], [a - 40, b - 190]]), 26, 26)); put(180, (a, b) => out(l, 'right blob', 'plumd', a, b, blob(74, 130, 9, .12), 60));
    put(170, (a, b) => tube(l, 'left pipe', 'choc', run([[a - 80, b + 180], [a + 40, b + 180], [a + 40, b - 180], [a - 80, b - 180]], 70), 64, 50)); put(160, (a, b) => out(l, 'right leaf', 'pink', a, b, curve([[30, 110], [-30, 70], [-70, -20], [-54, -100], [0, -60], [36, 10]], true), 40));
    put(160, (a, b) => tube(l, 'left cable', 'teal', curve([[a - 60, b - 190], [a + 20, b - 100], [a + 44, b], [a + 10, b + 110], [a - 60, b + 190]]), 24, 24)); put(150, (a, b) => out(l, 'right blob', 'choc', a, b, blob(62, 80, 7, .14), 60));
    doc.canvas.h = Math.ceil((Y + 420) / 4) * 4; if (doc.canvas.h > 4096) throw new Error('the kit does not fit on one sheet: ' + doc.canvas.h);
  }

  boxed(T);

  // ---- light: a weak sun for fill, and lamps inside the far panels (clayCraft draws the first twelve)
  doc.lights = [newLight('Fill sun', { id: 'L_sun', type: 'sun', x: W / 2 - 350, y: doc.canvas.h / 2 - 460, z: 820, color: '#ffeeda', power: .3, size: 60, shadows: true })];
  for (let c = 0; c < FARS; c++) for (const [i, [x, y, color, power]] of [[330, 250, '#ffcf96', .62], [930, 400, c % 2 ? '#ffd0dc' : '#fff0c4', .55]].entries()) doc.lights.push(newLight('Lamp', { id: 'L_' + c + i, x: CX(c) + x, y: CY(c) + y, z: 150, color, power, size: 40 }));
  doc.lights.push(newLight('Lamp', { id: 'L_p1', x: 900, y: YARD + 400, z: 300, color: '#ffe0b8', power: .8, size: 60 }), newLight('Lamp', { id: 'L_p2', x: 3000, y: YARD + 500, z: 300, color: '#fff0d8', power: .8, size: 60 }));

  return fire(T);
}
