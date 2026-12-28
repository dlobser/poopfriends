// The Kitchen Drain's kit as a clayCraft document (dev/make-kit.mjs drain writes it to kit-drain.claycraft). The same layers and boxes as the other kits
// (kitdoc.js, CONTRACT.md R3.8 and R9.2); another place: the waste pipe under a restaurant's sink. Nothing is level and nothing was built: the ground is
// cutlery and crockery jammed across a bent pipe of wet slate and dull steel, and the colour is the leftover food.
// Every piece is drawn lying straight and then TILTED (piece(kind, degrees, draw)); its box is measured afterwards, and yard() packs the boxes on the sheet.
// Kinds as in the other kits: ledge, ramp, arc, dip, wave, bowl, block, stone. New ones: `fork`, `spoon`, `plate`, `stick` (chopsticks), `cap` (bottle caps),
// `trap` (the pool room's bowl), `rim` (a pipe flange that comes out of a side wall: the boss's room) and `blade` (knives, a cleaver, a grater). In `blade`
// the clay keeps its own material: Blade (the edge: sharp) and Knife ... (flats and handles: ordinary ground). `coat` is grease lying over a ledge (Slime grease).
import { newLight } from '../../../claycraft/js/core/doc.js';
import { rectPath, ellipsePath, transformPath, autoHandles, itemCanvasBounds } from '../../../claycraft/js/geom/path.js';
import { studio, boxed, fire, W, PW, PH, CX, CY, YARD } from './kitdoc.js';

const FARS = 4, RAD = Math.PI / 180;
/** a colour between two others, all '#rrggbb' */
const blend = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);

export function buildDrainKit() {
  const T = studio(5519, 'Flushed: the Kitchen Drain', '#1f3a34'), { rnd, J, pick, N, slab, strip, port, blob, run, region, doc, mat, layer, out, tube, box } = T;
  Object.assign(doc.render.ambient, { color: '#d3e2dc', power: .23 });
  /** A curve through unevenly spaced points swings out beyond them. So: where a long side meets a short one the curve leaves along the long one, and no handle is longer than a third of the way to the next point */
  const tame = p => { const n = p.nodes, k = n.length; if (p.closed) n.forEach((q, i) => { const a = n[(i + k - 1) % k], b = n[(i + 1) % k], A = Math.hypot(q.x - a.x, q.y - a.y), B = Math.hypot(b.x - q.x, b.y - q.y), I = Math.hypot(q.ix, q.iy), O = Math.hypot(q.ox, q.oy); if (!I || !O || Math.max(A, B) < 2.6 * Math.min(A, B)) return; const [u, v] = A > B ? [(q.x - a.x) / A, (q.y - a.y) / A] : [(b.x - q.x) / B, (b.y - q.y) / B]; q.ix = -u * I; q.iy = -v * I; q.ox = u * O; q.oy = v * O; }); n.forEach((q, i) => { for (const [k, o] of [['i', n[i - 1] || (p.closed ? n[n.length - 1] : q)], ['o', n[i + 1] || (p.closed ? n[0] : q)]]) { const L = Math.hypot(q[k + 'x'], q[k + 'y']), M = Math.hypot(o.x - q.x, o.y - q.y) * .36; if (L > M) { q[k + 'x'] *= M / L; q[k + 'y'] *= M / L; } } }); return p; };
  const curve = (pts, closed) => tame(T.curve(pts, closed));
  const METAL = { prints: .18, lumps: .28, rough: .34, spec: .6, coat: .3, mottle: .25 };
  // ---- the pipe: wet slate and dull steel
  const SLATE = '#4c5c63';
  mat('wall', 'Wall slate', SLATE, 'clay', { color2: '#37464d', prints: .55, lumps: .6, mottle: .5, rough: .5, spec: .4, coat: .15 });
  mat('wall2', 'Wall slate, pale', '#5a6b71', 'clay', { color2: '#435359', prints: .55, lumps: .6, mottle: .5, rough: .5, spec: .4, coat: .15 });
  mat('dull', 'Dull steel', '#74838a', 'clay', { color2: '#58676e', prints: .3, lumps: .35, rough: .42, spec: .5, coat: .15, mottle: .4 });
  mat('dulld', 'Dull steel, dark', '#3b4a50', 'clay', { color2: '#2b383d', prints: .3, lumps: .35, rough: .45, spec: .45, mottle: .4 });
  mat('lime', 'Limescale', '#93a29a', 'matte', { color2: '#71827c', lumps: .8, grain: .5, mottle: .5 });
  mat('stain', 'Stain', '#4a5a50', 'clay', { prints: .2, lumps: .5, rough: .4, spec: .4 });
  mat('old', 'Old leftovers', '#8a6a4a', 'clay', { prints: .4, lumps: .5, mottle: .4 });      // food stuck to the wall: every item has its own dulled colour
  // ---- what is jammed across it: bright, or it would sink into the wall
  mat('steel', 'Cutlery steel', '#cfd9df', 'clay', { color2: '#a9b8c2', ...METAL });
  mat('china', 'Crockery white', '#f7f0e0', 'shiny', { lumps: .16, rough: .2, coat: .6 });
  mat('wood', 'Kitchen wood', '#e09a4a', 'clay', { color2: '#c47a34', prints: .45, lumps: .35, mottle: .45 });
  mat('gnaw', 'Gnawed bone', '#f3dfb4', 'clay', { color2: '#dcbd86', prints: .45, lumps: .55, mottle: .4 });
  mat('tom', 'Enamel tomato', '#e2402b', 'plastic', { color2: '#f0745a', lumps: .2 });
  mat('mus', 'Enamel mustard', '#efb222', 'plastic', { color2: '#f7d36a', lumps: .2 });
  mat('grn', 'Enamel pea green', '#6db53a', 'plastic', { color2: '#a6d877', lumps: .2 });
  mat('pasta', 'Pasta sheet', '#f6cf7a', 'clay', { color2: '#ffe7ae', prints: .3, lumps: .5, mottle: .35, sss: .5 });
  mat('cobalt', 'Glaze cobalt', '#2f62c4', 'shiny', { lumps: .1 });
  mat('beet', 'Glaze beetroot', '#a02560', 'shiny', { lumps: .1 });
  mat('grainw', 'Wood, dark', '#a8622a', 'clay', { prints: .3 });
  mat('ink', 'Dark inside', '#28343a', 'clay', { prints: .1 });
  // sauces and crumbs on it
  mat('sTom', 'Sauce tomato', '#d92f1c', 'wet', { grain: 0, lumps: .3 }); mat('sMus', 'Sauce mustard', '#e8ab16', 'wet', { grain: 0, lumps: .3 }); mat('sBeet', 'Sauce beetroot', '#9c1f5c', 'wet', { grain: 0, lumps: .3 }); mat('sPea', 'Sauce pea', '#6fae2c', 'wet', { grain: 0, lumps: .3 });
  mat('crumb', 'Crumbs', '#8ed044', 'plastic', { lumps: .3 }); mat('nood', 'Noodle cream', '#fbe6ae', 'clay', { color2: '#eccb84', prints: .15, lumps: .3, rough: .45, spec: .4, sss: .5 });
  // ---- what keeps its own name in the game
  mat('blade', 'Blade', '#f4fbff', 'clay', { color2: '#c9dbe6', prints: 0, lumps: .1, rough: .2, spec: .9, coat: .6, mottle: .1 });
  mat('kst', 'Knife steel', '#9fb0ba', 'clay', { color2: '#8496a1', ...METAL });
  mat('kha', 'Knife handle', '#7a2b2a', 'clay', { color2: '#a2453c', prints: .35, lumps: .3, rough: .4, spec: .5, coat: .25 });
  mat('grease', 'Slime grease', '#f0a92c', 'wet', { color2: '#ffdc8a', grain: 0, prints: 0, lumps: .35 });
  // food: as in the other kits, and the noodle he climbs
  mat('cheese', 'Food cheese', '#ffbf1f', 'matte', { color2: '#ffe48a' }); mat('pea', 'Food peas', '#6ccb2f', 'matte', { color2: '#b9ee6a' }); mat('corn', 'Food corn', '#ffe23b', 'matte', { color2: '#fff3a0' });
  mat('carrot', 'Food carrot', '#ff7420', 'plastic', { color2: '#ffb04a' }); mat('crust', 'Food crust', '#a4602a', 'shiny', { color2: '#e2b06c' }); mat('dough', 'Food dough', '#f3cf94', 'matte', { color2: '#fff0cf' });
  mat('sausage', 'Food sausage', '#d0453c', 'matte', { color2: '#f79a86' }); mat('icing', 'Food icing', '#ff66ad', 'matte', { color2: '#ffd0e6' }); mat('chip', 'Food chip', '#eeb23c', 'matte', { color2: '#ffe3a0' });
  mat('fnood', 'Food noodle', '#fbe3a4', 'matte', { color2: '#fff4d2' });
  // the distance: bottle green, with cold light in it
  mat('fdeep', 'Far deep', '#16302b', 'clay', { prints: 0, lumps: .5 }); mat('fgreen', 'Far bottle green', '#2f6655', 'clay', { prints: 0, spec: .5, rough: .4 }); mat('fslate', 'Far slate', '#56707a', 'clay', { prints: 0, spec: .5, rough: .4 }); mat('fsteel', 'Far steel', '#94aab2', 'clay', { prints: 0, spec: .5, rough: .4 });
  mat('fchina', 'Far crockery', '#d3dcc8', 'clay', { prints: 0 }); mat('ftom', 'Far tomato', '#b8432f', 'clay', { prints: 0 }); mat('fmus', 'Far mustard', '#c9982f', 'clay', { prints: 0 }); mat('fnoo', 'Far noodle', '#d9c48c', 'clay', { prints: 0 }); mat('glow', 'Glow', '#d4ecff', 'matte'); mat('mark', 'Marker', '#ffe14d', 'matte');
  // ---- terrain without pictures: only the colours and the finish count. Scraps are the soft filling, Bone the hard bits in it (both can be eaten)
  mat('p1', 'Scraps tomato', '#d4472f', 'matte', { color2: '#f59078' }); mat('p2', 'Scraps mustard', '#dda32a', 'matte', { color2: '#f8da80' }); mat('p3', 'Scraps pea', '#7fae3e', 'matte', { color2: '#c3e384' }); mat('p4', 'Scraps noodle', '#ecd29a', 'matte', { color2: '#fff1cd' }); mat('p5', 'Scraps beetroot', '#93305f', 'matte', { color2: '#d9739f' }); mat('p6', 'Scraps orange', '#d9702a', 'matte', { color2: '#f9b36c' });
  mat('b1', 'Bone', '#f0e2c2', 'shiny', { color2: '#fff8e6' }); mat('b2', 'Tooth', '#fffaf0', 'shiny', { color2: '#ffffff' });
  mat('s1', 'Soft clay cabbage', '#8fb35a', 'clay', { color2: '#d3e6a0' }); mat('s2', 'Soft clay pumpkin', '#d9853a', 'clay', { color2: '#f7c583' }); mat('s3', 'Soft clay beet', '#8d3a62', 'clay', { color2: '#cf84a6' });
  mat('t1', 'Tough clay old crust', '#8a5228', 'plastic', { color2: '#d29a5c' }); mat('t2', 'Tough clay cold fat', '#d9cfae', 'plastic', { color2: '#f6f0d8' });
  mat('h1', 'Hanging clay sludge', '#4f6a4a', 'clay', { color2: '#93ad74' }); mat('h2', 'Hanging clay tea leaf', '#6a4a34', 'clay', { color2: '#b08a60' }); mat('h3', 'Hanging clay slate', '#5c7078', 'clay', { color2: '#9db0b6' });
  mat('w1', 'Side wall slate', '#36454b', 'clay', { color2: '#62757c' }); mat('w2', 'Side wall dull steel', '#5d6c73', 'clay', { color2: '#8c9ca3' }); mat('w3', 'Side wall bottle green', '#24463c', 'clay', { color2: '#4d7a68' }); mat('w4', 'Side wall limescale', '#75857f', 'clay', { color2: '#a5b2a8' });
  mat('fl', 'Floor silt', '#6b6a58', 'clay', { color2: '#4d4f44' });

  // ---- shapes of this place. All are drawn lying straight: x along the piece, y = 0 the line he walks on
  /** a closed shape with sharp corners; a point [x, y, 1] is smooth */
  const shard = pts => { let p = { closed: true, nodes: pts.map(q => N(q[0], q[1], 0, 0, 0, 0, q[2] ? 0 : 1)) }; pts.forEach((q, i) => { if (q[2]) p = autoHandles(p, i); }); return tame(p); };
  /** the strip between two circles round (0, R), from -a to a degrees off straight up */
  const arcBand = (R, r0, r1, a, n = 14) => { const at = (r, i) => { const q = (i / n * 2 - 1) * a * RAD; return [Math.sin(q) * r, R - Math.cos(q) * r, i > 0 && i < n]; }; return shard([...Array.from({ length: n + 1 }, (_, i) => at(r1, i)), ...Array.from({ length: n + 1 }, (_, i) => at(r0, n - i))]); };
  /** sauce that ran over the front edge of a piece whose top is y = f(x); it never stands above the line */
  const sauce = (l, m, x0, x1, f = () => 0, deep = 20) => { const n = Math.max(3, Math.round((x1 - x0) / 34)), k = Math.max(2, Math.round((x1 - x0) / 17)), a = []; for (let i = 0; i <= n; i++) { const u = x0 + (x1 - x0) * i / n; a.push([u, f(u) + 1.5]); } for (let i = k; i >= 0; i--) { const u = x0 + (x1 - x0) * i / k; a.push([u, f(u) + (i === 0 || i === k ? 6 : i % 2 ? deep * (.65 + .5 * rnd()) : deep * .42)]); } out(l, 'Sauce', m, 0, 0, curve(a, true), 6, { bevel: 6 }); };
  const crumbs = (l, m, x, y, n = 3) => { for (let i = 0; i < n; i++) out(l, 'Crumb', m, x + (i - (n - 1) / 2) * 13 + J(3), y + J(3), blob(6.5 + J(1), 6 + J(1), 6, .1), 8); };
  const SAUCES = ['sTom', 'sMus', 'sBeet', 'sPea']; let turn = 0; const nextSauce = () => SAUCES[turn++ % 4];
  const steelOf = { a: 'steel', rivet: 'steel' };

  function fork(l, L, grip, m = steelOf) {      // the handle is the way, the tines are a comb at the right end
    const a = -L / 2, e = L / 2, h = e - 130, s = a + L * .3; out(l, 'Fork', m.a, 0, 0, curve([[s, 9], [(s + h) / 2, 8], [h - 40, 6], [h + 4, 1], [h + 34, -2], [h + 54, 2], [h + 58, 36], [h + 54, 72], [h + 30, 76], [h + 2, 62], [h - 36, 34], [h - 74, 27], [(s + h) / 2, 27], [s, 28]], true), 20, { bevel: 10 });
    for (let k = 0; k < 4; k++) { const y = 5 + k * 22.5, t = e - [6, 0, 3, 12][k]; out(l, 'Tine', m.a, 0, 0, curve([[h + 34, y - 6.5], [h + 84, y - 6], [t - 16, y - 4], [t, y + 1], [t - 16, y + 5], [h + 84, y + 6.5], [h + 34, y + 7]], true), 18, { op: 'add', fuse: 5, bevel: 6 }); }
    if (grip) { const g = a + L * .47; out(l, 'Grip', grip, 0, 0, curve([[a + 9, 1], [a + L * .16, 2], [g - 20, 5], [g, 9], [g + 5, 18], [g, 27], [g - 20, 30], [a + L * .16, 36], [a + 9, 36], [a, 18]], true), 12, { bevel: 11 }); for (const k of [.09, .3]) out(l, 'Rivet', m.rivet, a + L * k, 18, ellipsePath(4.6), 4); }
  }
  /** the top line of a spoon, and its depth in the bowl; b = where the bowl begins */
  const spoonTop = (L, B, d) => { const b = L / 2 - B; return [u => u < b ? 0 : d * (1 - Math.cos((u - b) / B * Math.PI * 2)) / 2, u => u < b ? 15 : 15 + 17 * Math.sin(clamp((u - b) / B) * Math.PI)]; };
  function spoon(l, L, B, d, grip, m = steelOf) {
    const [f, t] = spoonTop(L, B, d), a = -L / 2, b = L / 2 - B; out(l, 'Spoon', m.a, 0, 0, strip(L, f, t, .6), 22, { bevel: 10 }); out(l, 'Shine', m.a, 0, 0, strip(B * .62, u => f(u + b + B / 2) + 12, 7, .4), 4, { x: b + B / 2, bevel: 4 });
    if (grip) { const g = a + L * .42; out(l, 'Grip', grip, 0, 0, curve([[a + 8, 0], [a + L * .18, 0], [g, 0], [g + 9, 8], [g, 19], [a + L * .18, 25], [a + 8, 28], [a - 3, 14]], true), 12, { bevel: 10 }); for (const k of [.08, .32]) out(l, 'Rivet', m.rivet, a + L * k, 12, ellipsePath(4.2), 4); } else for (const k of [.1, .15, .2]) out(l, 'Bead', m.a, a + L * k, 8, ellipsePath(5), 5);
  }
  const wellOf = w => u => 15 * ease(clamp((w / 2 - Math.abs(u) - 12) / (w * .2)));
  function plate(l, w, rim, m = 'china') {      // a plate seen from its edge
    const f = wellOf(w); out(l, 'Foot', m, 0, 32, slab(w * .44, 17, { r: 5, wob: 1 }), 14); out(l, 'Plate', m, 0, 0, strip(w, f, u => 15 + 9 * ease(clamp((w / 2 - Math.abs(u)) / (w * .3))), .6), 24, { bevel: 10 });
    if (rim) for (const k of [-1, 1]) out(l, 'Stripe', rim, k * w * .39, 0, strip(w * .19, u => f(u + k * w * .39) + 6, 5.5, .3), 3, { bevel: 3 });
  }
  /** a piece of a plate seen from the front: the rim is an arc of radius R, a degrees each way; depth(u) px of it are left, the rest is broken off */
  function broken(l, R, a, depth, rim, m = 'china') {
    const w = 2 * R * Math.sin(a * RAD), f = u => R - Math.sqrt(Math.max(0, R * R - u * u)), n = 18, p = []; for (let i = 0; i <= n; i++) { const q = (i / n * 2 - 1) * a * RAD; p.push([Math.sin(q) * R, R - Math.cos(q) * R, i > 0 && i < n]); }
    const k = Math.max(4, Math.round(w / 40)); for (let i = 1; i < k; i++) { const u = w / 2 - w * i / k + J(8); p.push([u, f(u) + depth(u) * (i % 2 ? .78 + J(.08) : 1.08 + J(.1))]); }
    out(l, 'Broken plate', m, 0, 0, shard(p), 22, { bevel: 8 }); out(l, 'Stripe', rim, 0, 0, arcBand(R, R - 20, R - 12, a * .93), 3, { bevel: 3 }); out(l, 'Stripe', rim, 0, 0, arcBand(R, R - 29, R - 26, a * .9), 2, { bevel: 2 }); return f;
  }
  const flower = (l, x, y, s, m, eye) => { for (let k = 0; k < 6; k++) out(l, 'Petal', m, x + Math.cos(k * 1.047) * 15 * s, y + Math.sin(k * 1.047) * 15 * s, ellipsePath(11 * s, 6.5 * s), 3, { rot: k * 60 }); out(l, 'Eye', eye, x, y, ellipsePath(7 * s), 5); };
  const scallop = (r, n, d = .07) => curve(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI, q = r * (i % 2 ? 1 : 1 - d); return [Math.cos(a) * q, Math.sin(a) * q]; }), true);
  const star = r => shard(Array.from({ length: 10 }, (_, i) => { const a = (i / 5 - .5) * Math.PI, q = i % 2 ? r * .45 : r; return [Math.cos(a) * q, Math.sin(a) * q]; }));
  /** a noodle through these points */
  const noodle = (l, m, pts, w, h = w * .8) => tube(l, 'Noodle', m, curve(pts), w, h);
  /** things drawn round (0, 0), turned, scaled and put down at (x, y) */
  function put(l, x, y, deg, s, draw) { const q = { name: l.name, items: [] }, c = Math.cos(deg * RAD) * s, i = Math.sin(deg * RAD) * s; draw(q); for (const it of q.items) { const [a, b] = [it.x, it.y]; it.x = x + a * c - b * i; it.y = y + a * i + b * c; it.rot += deg; it.scale *= s; l.items.push(it); } return q.items; }

  const flat = l => { for (const it of l.items) it.surface.height *= .6; };      // the wall lies over all three of them when the whole sheet is seen in clayCraft
  // ---- far panels: upright things at the same places in every panel of a layer. A ribbed waste hose, giant cutlery, strainers with daylight behind them
  const FM = { a: 'fsteel', rivet: 'fsteel' }, hose = (l, x, y0, y1, w, m) => { tube(l, 'Hose', m, curve([[x, y0], [x, y1]]), w, 60, { caps: 'flat' }); for (let y = Math.ceil(y0 / 33) * 33 + 8; y < y1; y += 33) out(l, 'Rib', m, x, y, rectPath(w * 1.12, 19, 9), 26); };
  const strainer = (l, x, y, r, m = 'fslate', c = '#64879a') => { out(l, 'Strainer', m, x, y, ellipsePath(r), 30); out(l, 'Ring', 'fsteel', x, y, [ellipsePath(r * 1.12), ellipsePath(r * .94)], 40); for (const [n, q] of [[1, 0], [6, .38], [12, .74]]) for (let k = 0; k < n; k++) out(l, 'glow hole', 'glow', x + Math.cos(k / n * 6.283 + q) * r * q, y + Math.sin(k / n * 6.283 + q) * r * q, ellipsePath(r * .11), 5, { color: c }); };
  const motes = (l, X, Y, n, r) => { for (let i = 0; i < n; i++) out(l, 'glow mote', 'glow', X + 40 + rnd() * 1200, Y + 60 + rnd() * (PH - 120), ellipsePath(r + rnd() * r * 1.4), 4, { color: pick(['#d4ecff', '#e8ffc4', '#ffc65a', '#bfe8d4', '#ffb23c']) }); };
  {
    const l = layer('far 0.2 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c); box('far 0.2', X, Y, X + PW, Y + PH);
      out(l, 'Back sheet', 'fdeep', X + PW / 2, Y + PH / 2, rectPath(PW + 40, PH + 40), 4, { bevel: 2, color: '#1f443b' });
      for (const x of [110, 1170]) hose(l, X + x, Y - 20, Y + PH + 20, 170, 'fgreen');
      if (c === 0) { tube(l, 'Trap', 'fslate', run([[X + 300, Y + 90], [X + 300, Y + 540], [X + 620, Y + 540], [X + 620, Y + 250], [X + 980, Y + 250], [X + 980, Y + 580]], 150), 128, 70, { caps: 'flat' }); for (const [x, y, w, h] of [[300, 190, 170, 44], [620, 400, 170, 44], [980, 400, 170, 44]]) out(l, 'Nut', 'fsteel', X + x, Y + y, rectPath(w, h, 14), 34); }
      if (c === 1) { strainer(l, X + 640, Y + 300, 190); for (const [y, w, d] of [[560, 420, -7], [520, 380, 5]]) put(l, X + 640, Y + y, d, 1.3, q => plate(q, w, 'fgreen', 'fchina')); }
      if (c === 2) { put(l, X + 620, Y + 330, 38, 1.9, q => fork(q, 440, 'ftom', FM)); put(l, X + 700, Y + 300, -40, 1.8, q => spoon(q, 440, 170, 42, 'fmus', FM)); }
      if (c === 3) { for (const [x, y, w, d, m] of [[420, 480, 360, -9, 'ftom'], [440, 420, 330, 6, 'fgreen'], [410, 356, 340, -4, 'fmus'], [450, 300, 300, 11, 'fgreen']]) put(l, X + x, Y + y, d, 1.25, q => plate(q, w, m, 'fchina')); strainer(l, X + 890, Y + 230, 120); }
      motes(l, X, Y, 24, 3);
    }
    flat(l);
  }
  {
    const l = layer('far 0.4 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c); box('far 0.4', X, Y, X + PW, Y + PH);
      for (const x of [290, 1000]) hose(l, X + x, Y - 20, Y + PH + 20, 76, 'fslate');
      if (c === 0) { put(l, X + 640, Y + 250, 17, 1.6, q => fork(q, 460, 'fmus', FM)); strainer(l, X + 820, Y + 500, 74); }
      if (c === 1) { put(l, X + 610, Y + 400, -14, 1.5, q => spoon(q, 460, 170, 42, 'ftom', FM)); put(l, X + 1130, Y + 220, 20, 1.2, q => plate(q, 260, 'fgreen', 'fchina')); strainer(l, X + 540, Y + 190, 66); }
      if (c === 2) { for (const [y, d] of [[250, 24], [330, -19]]) put(l, X + 650, Y + y, d, 1, q => out(q, 'Chopstick', 'ftom', 0, 0, curve([[-330, -13], [330, -7], [330, 7], [-330, 13]], true), 34)); strainer(l, X + 1140, Y + 420, 80); }
      if (c === 3) { put(l, X + 640, Y + 330, -21, 1.6, q => fork(q, 420, 'fgreen', FM)); put(l, X + 150, Y + 250, -16, 1.2, q => plate(q, 250, 'ftom', 'fchina')); }
      motes(l, X, Y, 9, 3.6);
    }
    flat(l);
  }
  {
    const l = layer('far 0.65 coarse');
    for (let c = 0; c < FARS; c++) {
      const X = CX(c), Y = CY(c); box('far 0.65', X, Y, X + PW, Y + PH);
      for (const [x, s] of [[150, 1], [196, -1], [1110, 1]]) noodle(l, 'fnoo', [0, .16, .34, .5, .66, .84, 1].map((t, i) => [X + x + (i && i < 6 ? s * (i % 2 ? 13 : -13) : 0), Y - 20 + t * (PH + 40)]), 25, 30);
      const G = [[[180, 420, 13, 'fork', 380], [1090, 250, -12, 'spoon', 360]], [[720, 420, -15, 'spoon', 420], [1130, 540, 10, 'plate', 280]], [[420, 480, 11, 'plate', 380], [1080, 300, -17, 'fork', 380]], [[190, 280, -12, 'spoon', 380], [840, 460, 15, 'fork', 420]]][c];
      for (const [x, y, d, k, w] of G) put(l, X + x, Y + y, d, 1.12, q => { if (k === 'fork') fork(q, w, pick(['ftom', 'fmus']), FM); else if (k === 'spoon') spoon(q, w, 150, 38, pick(['fgreen', 'ftom']), FM); else plate(q, w, 'ftom', 'fchina'); });
      for (const [x, y, r] of [[[560, 170, 44]], [[330, 210, 48]], [[760, 150, 42]], [[560, 200, 46]]][c]) { tube(l, 'Cord', 'fdeep', curve([[X + x, Y - 10], [X + x + 5, Y + y / 2], [X + x, Y + y]]), 8, 8); strainer(l, X + x, Y + y, r, 'fslate', '#86aabd'); }
      const [a, y] = [[640, 330], [470, 300], [250, 260], [560, 380]][c]; noodle(l, 'fnoo', [[a - 90, y - 60], [a - 40, y + 30], [a + 20, y + 44], [a + 60, y - 10], [a + 20, y - 46], [a - 20, y - 6], [a + 10, y + 90], [a + 60, y + 150]].map(p => [X + p[0], Y + p[1]]), 19, 24);
      motes(l, X, Y, 6, 4);
    }
    flat(l);
  }

  // ---- wall panels: rings of a bent pipe, each lapped over the next and none of them level; branch pipes, slanted slots, strainers and tears to look through
  {
    const l = layer('wall', { z: 90 }), old = c => blend(c, SLATE, .3), O = { tom: old('#d2452f'), mus: old('#dca62c'), pea: old('#7cab40'), nood: old('#e6d09a'), beet: old('#94305f'), org: old('#d9762f'), egg: old('#f2ecd8'), leaf: old('#4f9448'), crust: old('#a86a38'), bone: old('#eadcb8') };
    const PANELS = [      // openings [kind cx cy w h lean], seams (how far each ring leans, px at the edge), stuck things
      { win: [['mouth', 330, 350, 330, 250, -8], ['slots', 960, 330, 5, 210, 16]], lean: [30, -26, 38], put: [['pasta', 640, 200, 'nood', 1], ['splat', 700, 510, 'tom', 1], ['peas', 1110, 540, 'pea', 1]] },
      { win: [['tear', 860, 340, 520, 250, 0]], lean: [-34, 22, -30], put: [['egg', 300, 260, 'egg', 1], ['leaf', 420, 500, 'leaf', 1], ['lime', 170, 520, '', 1.1], ['peas', 520, 180, 'mus', .8]] },
      { win: [['strain', 320, 340, 152, 0, 0], ['mouth', 960, 370, 380, 220, 10]], lean: [24, 40, -20], put: [['fish', 640, 240, 'bone', 1], ['splat', 610, 520, 'mus', .9], ['ring', 1180, 180, 'beet', 1]] },
      { win: [['slots', 420, 340, 7, 230, -15]], lean: [-26, -40, 30], put: [['patch', 980, 260, '', 1], ['pasta', 1080, 480, 'nood', .9], ['splat', 850, 500, 'beet', .9], ['lime', 760, 190, '', .8]] },
      { win: [['strain', 940, 350, 160, 0, 0], ['tear', 330, 360, 360, 220, 0]], lean: [36, -20, 26], put: [['leaf', 640, 500, 'leaf', .9], ['ring', 640, 220, 'nood', 1], ['peas', 1190, 540, 'pea', .9], ['egg', 1170, 170, 'egg', .7]] },
      { win: [['mouth', 640, 350, 480, 270, 6]], lean: [-30, 34, 24], put: [['fish', 210, 250, 'bone', .9], ['splat', 1080, 240, 'org', 1], ['peas', 230, 480, 'mus', 1], ['pasta', 1090, 510, 'nood', .8]] },
      { win: [['slots', 930, 350, 5, 230, 17], ['strain', 360, 330, 128, 0, 0]], lean: [28, 30, -36], put: [['patch', 620, 520, '', .85], ['splat', 620, 220, 'tom', .8], ['leaf', 190, 520, 'leaf', .8]] },
      { win: [['tear', 640, 350, 640, 230, 0]], lean: [-22, 32, -34], put: [['egg', 180, 200, 'egg', .9], ['ring', 1130, 180, 'beet', .9], ['lime', 1120, 530, '', 1], ['pasta', 190, 500, 'nood', .8]] },
      { win: [['mouth', 260, 340, 250, 280, 0], ['mouth', 1010, 350, 270, 240, -12]], lean: [34, -30, 22], put: [['patch', 640, 300, '', 1], ['peas', 620, 520, 'pea', 1], ['splat', 790, 160, 'mus', .7], ['fish', 1010, 560, 'bone', .7]] },
    ];
    const lump = (m, c, x, y, p, h, o) => out(l, m, 'old', x, y, p, h, { color: c, ...o });
    const PUT = {
      splat(x, y, c, s) { const n = 14, a = []; for (let i = 0; i < n; i++) { const q = i / n * 6.283, r = (i % 2 ? 58 : 43) * s * (1 + J(.16)); a.push([Math.cos(q) * r * 1.15, Math.sin(q) * r * .85]); } lump('Splat', c, x, y, curve(a, true), 7, { bevel: 7 }); for (const [u, h] of [[-26, 90], [4, 130], [30, 74]]) lump('Run', c, x + u * s, y + 10 * s, curve([[-6 * s, 0], [6 * s, 0], [5 * s, h * .7 * s], [8 * s, h * .9 * s], [0, h * s], [-8 * s, h * .9 * s], [-5 * s, h * .7 * s]], true), 7, { op: 'add', fuse: 5 }); for (let k = 0; k < 6; k++) { const q = rnd() * 6.283; lump('Spot', c, x + Math.cos(q) * 92 * s, y + Math.sin(q) * 70 * s, blob((4 + 5 * rnd()) * s, (4 + 4 * rnd()) * s, 6), 5); } },
      pasta(x, y, c, s) { for (let k = 0; k < 4; k++) { const q = k * 1.7, a = Array.from({ length: 8 }, (_, i) => [x + (Math.cos(q + i * .95) * (58 - i * 3) + J(8)) * s, y + (Math.sin(q + i * .95) * (36 - i * 2) + (i > 5 ? (i - 5) * 26 : 0) + J(6)) * s]); tube(l, 'Stuck noodle', 'old', curve(a), 10 * s, 9, { color: k % 2 ? c : blend(c, '#ffffff', .12) }); } lump('Meatball', O.crust, x + 6 * s, y - 6 * s, blob(21 * s, 19 * s, 8, .08), 16); },
      peas(x, y, c, s) { for (let k = 0; k < 11; k++) { const q = rnd() * 6.283, r = Math.sqrt(rnd()) * 74 * s; lump('Pea', c, x + Math.cos(q) * r * 1.3, y + Math.sin(q) * r * .7, ellipsePath((8 + rnd() * 2) * s), 9); } },
      egg(x, y, c, s) { lump('Egg white', c, x, y, blob(76 * s, 58 * s, 9, .16), 7); lump('Egg white run', c, x + 28 * s, y + 40 * s, curve([[-16 * s, -10], [16 * s, -10], [10 * s, 46 * s], [0, 64 * s], [-10 * s, 46 * s]], true), 7, { op: 'add', fuse: 8 }); lump('Yolk', O.mus, x - 8 * s, y - 4 * s, ellipsePath(26 * s, 24 * s), 14); },
      leaf(x, y, c, s) { lump('Leaf', c, x, y, curve([[-84, 20], [-60, -14], [-40, -8], [-22, -36], [2, -24], [24, -46], [44, -24], [72, -30], [86, -4], [64, 14], [50, 34], [22, 28], [4, 46], [-20, 30], [-46, 40]].map(q => [q[0] * s, q[1] * s]), true), 8, { rot: -14 }); tube(l, 'Leaf vein', 'old', curve([[x - 96 * s, y + 42 * s], [x - 20 * s, y + 10 * s], [x + 66 * s, y - 26 * s]]), 6 * s, 5, { color: O.nood }); },
      ring(x, y, c, s) { for (const [r, d] of [[56, 0], [40, 1], [25, 0]]) lump('Onion ring', d ? O.egg : c, x + J(2), y + J(2), [ellipsePath(r * s, r * s * .86), ellipsePath((r - 8) * s, (r - 8) * s * .86)], 7, { rot: 12 }); },
      fish(x, y, c, s) { const at = (a, b) => [x + a * s, y + b * s]; tube(l, 'Spine', 'old', curve([at(-92, 14), at(-20, -2), at(70, 6)]), 9 * s, 9, { color: c }); for (let k = 0; k < 6; k++) for (const e of [-1, 1]) tube(l, 'Rib', 'old', curve([at(-62 + k * 22, 4 - k * .8), at(-72 + k * 22, e * (34 - Math.abs(k - 2) * 4))]), 5.5 * s, 6, { color: c }); lump('Head', c, x + 88 * s, y + 6 * s, curve([[-22 * s, -24 * s], [6 * s, -20 * s], [32 * s, 2 * s], [4 * s, 20 * s], [-22 * s, 22 * s]], true), 11); lump('Eye', '#2b383d', x + 90 * s, y, ellipsePath(5 * s), 4); lump('Tail', c, x - 104 * s, y + 16 * s, shard([[14 * s, 0], [-24 * s, -28 * s], [-12 * s, 0], [-24 * s, 28 * s]]), 9); },
      lime(x, y, c, s) { for (let k = 0; k < 9; k++) out(l, 'Limescale', 'lime', x + J(76) * s, y + J(44) * s, blob((16 + 22 * rnd()) * s, (12 + 14 * rnd()) * s, 8, .2), 5, k ? { op: 'add', fuse: 8 } : {}); },
      patch(x, y, c, s) { out(l, 'Patch', 'dull', x, y, shard([[-104 * s, -58 * s], [92 * s, -74 * s], [108 * s, 48 * s], [-88 * s, 70 * s]]), 9, { bevel: 6 }); for (const [a, b] of [[-88, -44], [78, -58], [91, 36], [-75, 55]]) { out(l, 'Screw', 'dulld', x + a * s, y + b * s, ellipsePath(9 * s), 6); out(l, 'Slot', 'dull', x + a * s, y + b * s, rectPath(13 * s, 3.4 * s, 1), 3, { rot: rnd() * 180 }); } },
    };
    const each = f => PANELS.forEach((p, c) => f(p, CX(c), CY(c), c));
    each((p, X, Y, c) => {
      box('wall', X, Y, X + PW, Y + PH); const a = rnd() * 6, seam = (j, u) => 26 + j * 172 + p.lean[j - 1] * 1.4 * u + 34 * (1 - u * u), u = x => (x - X - PW / 2) / (PW / 2);
      out(l, 'Sheet', c % 2 ? 'wall2' : 'wall', 0, 0, region(X - 30, X + PW + 30, x => Y + 26 + 12 * Math.sin((x - X) * .006 + a) + 7 * Math.sin((x - X) * .021 + a * 2), () => Y + PH + 24, 110), 6, { bevel: 9 }).surface.follow = 0;      // it lies flat: nothing of the distance prints through
      for (let j = 1; j < 4; j++) { out(l, 'Ring of pipe', (c + j) % 2 ? 'wall2' : 'wall', 0, 0, region(X - 30, X + PW + 30, x => Y + seam(j, u(x)), j < 3 ? x => Y + seam(j + 1, u(x)) + 22 : () => Y + PH + 24, 110), 7, { bevel: 12, color: pick(['#52636a', '#4a5a61', '#5b6c72', '#475a5a']) }); tube(l, 'Lip', 'dull', curve([-1.04, -.5, 0, .5, 1.04].map(v => [X + PW / 2 + v * PW / 2, Y + seam(j, v) + 9])), 13, 7); }
      for (let k = 0; k < 13; k++) { const x = X + 40 + rnd() * 1200, j = 1 + (rnd() * 3 | 0), y = Y + seam(j, u(x)) + 14, h = Math.min(60 + 150 * rnd(), Y + PH - 14 - y), w = 5 + 9 * rnd(); if (h > 30) out(l, 'Trickle', 'stain', x, y, curve([[-w, 0], [w, 0], [w * .6, h * .5], [w * .8, h - w], [0, h], [-w * .8, h - w], [-w * .6, h * .5]], true), 3, { color: pick(['#3d5048', '#5f7062', '#6d6a4c', '#3a484e']) }); }
      // what the holes are cut into stands before the holes
      for (const [k, x, y, w] of p.win) if (k === 'strain') { out(l, 'Strainer', 'dull', X + x, Y + y, ellipsePath(w), 12); }
    });
    each((p, X, Y) => {
      const cut = (x, y, q, rot = 0) => out(l, 'Opening', 'wall', x, y, q, 60, { op: 'subtract', bevel: 5, rot });
      for (const w of p.win) { const [k, cx, cy, a, b, lean] = w, x = X + cx, y = Y + cy;
        if (k === 'mouth') cut(x, y, w.q = port(a, b, Math.min(a, b) / 2), lean);
        if (k === 'slots') for (let i = 0; i < a; i++) cut(x + (i - (a - 1) / 2) * 76, y + J(8), rectPath(44, b, 22), lean);
        if (k === 'strain') for (const [n, r, h] of [[1, 0, .15], [6, .37, .13], [12, .73, .125]]) for (let i = 0; i < n; i++) { const q = i / n * 6.283 + r; cut(x + Math.cos(q) * r * a, y + Math.sin(q) * r * a, ellipsePath(h * a)); }
        if (k === 'tear') { const n = 15, P = Array.from({ length: n }, (_, i) => { const q = i / n * 6.283, r = i % 2 ? 1 : .74 + rnd() * .1; return [Math.cos(q) * a / 2 * r, Math.sin(q) * b / 2 * r]; }); w.P = P; cut(x, y, shard(P)); }
      }
    });
    each((p, X, Y) => {
      for (const w of p.win) { const [k, cx, cy, a, b, lean] = w, x = X + cx, y = Y + cy;
        if (k === 'mouth') { const grow = e => transformPath(w.q, [(a + e) / a, 0, 0, (b + e) / b, 0, 0]); out(l, 'Flange', 'dulld', x, y, [grow(84), grow(4)], 10, { rot: lean }); out(l, 'Branch pipe', 'dull', x, y, [grow(40), w.q], 20, { rot: lean }); for (let i = 0; i < 6; i++) { const q = i * 1.047 + .5 + lean * RAD, c = Math.cos(q), s = Math.sin(q); out(l, 'Lug', 'dull', x + c * (a / 2 + 34), y + s * (b / 2 + 34), rectPath(26, 22, 7), 10, { rot: q / RAD }); } const m = pick([O.org, O.pea, O.beet, O.mus]); PUT.splat(x + a * .16, y + b / 2 + 22, m, .55); }
        if (k === 'slots') for (let i = 0; i < a; i++) out(l, 'Slot rim', 'dull', x + (i - (a - 1) / 2) * 76, y, [rectPath(62, b + 18, 31), rectPath(44, b, 22)], 9, { rot: lean });
        if (k === 'strain') { out(l, 'Strainer ring', 'dull', x, y, [ellipsePath(a * 1.16), ellipsePath(a * .95)], 18); for (let i = 0; i < 3; i++) out(l, 'Clip', 'dulld', x + Math.cos(i * 2.09 + .5) * a * 1.06, y + Math.sin(i * 2.09 + .5) * a * 1.06, rectPath(44, 26, 8), 12, { rot: i * 120 + 28 }); PUT.peas(x + a * .4, y + a * .86, O.pea, .5); }
        if (k === 'tear') for (let i = 1; i < w.P.length; i += 2) { const [q, r] = w.P[i], [e, f] = w.P[i - 1], [g, h] = w.P[(i + 1) % w.P.length], z = 1.13 + rnd() * .12; out(l, 'Torn flap', i % 4 === 1 ? 'dull' : 'dulld', x, y, shard([[e, f], [e * .4 + q * .75 * z, f * .4 + r * .75 * z], [q * z + J(6), r * z * 1.06 + J(6)], [g * .4 + q * .75 * z, h * .4 + r * .75 * z], [g, h], [q * .97, r * .97]]), 13, { bevel: 6 }); }
      }
      for (const [k, x, y, c, s] of p.put) PUT[k](X + x, Y + y, O[c], s);
    });
  }

  // ---- the pieces. piece() draws one round (0, 0) and turns it; yard() finds every one a place on the sheet, the tallest first
  const YARDS = [], piece = (kind, deg, draw) => { const l = { name: 'pieces', items: [] }; put(l, 0, 0, deg, 1, draw); const b = l.items.map(i => itemCanvasBounds(i)).reduce((a, c) => ({ x0: Math.min(a.x0, c.x0), y0: Math.min(a.y0, c.y0), x1: Math.max(a.x1, c.x1), y1: Math.max(a.y1, c.y1) })); YARDS.push({ kind, items: l.items, b, w: Math.ceil((b.x1 - b.x0) / 4) * 4 + 16, h: Math.ceil((b.y1 - b.y0) / 4) * 4 + 16 }); };
  function yard() {      // -> where the last row ends
    const l = layer('pieces'), rows = []; let end = YARD;
    for (const p of YARDS.slice().sort((a, b) => b.h - a.h)) {
      let r = rows.find(r => r.x + p.w <= W - 8); if (!r) rows.push(r = { x: 12, y: end, h: p.h }), end += p.h + 8;
      const x = r.x, y = r.y; r.x += p.w + 8; box(p.kind, x, y, x + p.w, y + p.h); const dx = x + 8 - p.b.x0, dy = y + 8 - p.b.y0; for (const it of p.items) { it.x += dx; it.y += dy; l.items.push(it); }
    }
    return end;
  }
  const calm = (p, ...at) => { for (const i of at) for (const k of ['ix', 'iy', 'ox', 'oy']) p.nodes[i][k] *= .3; return p; };

  // the few level ones: a bone, a piece of chopping board, the rim of a baking tray
  for (const w of [112, 164, 224, 304, 400]) {
    if (w !== 304) piece('ledge', 0, l => { const x = w / 2, k = Math.min(30, w * .16); out(l, 'Bone', 'gnaw', 0, 0, curve([[-x + k * .6, 0], [-x + k * 1.5, 3], [-x / 3, 5], [x / 3, 5], [x - k * 1.5, 3], [x - k * .6, 0], [x, 10], [x - 5, 21], [x, 33], [x - k * .7, 44], [x - k * 1.7, 33], [x / 3, 29], [-x / 3, 30], [-x + k * 1.7, 33], [-x + k * .7, 44], [-x, 33], [-x + 5, 21], [-x, 10]], true), 24, { bevel: 14 }); if (w > 130) for (const [a, b] of [[-.16, 14], [-.12, 20], [.2, 16]]) out(l, 'Tooth mark', 'grainw', a * w, b, ellipsePath(5, 2.4), 2, { rot: 60, color: '#c79a5c' }); if (w > 200) sauce(l, 'sTom', w * .02, w * .3, () => 5, 24); });
    if (w !== 164) piece('ledge', 0, l => { const x = w / 2; out(l, 'Board', 'wood', 0, 0, shard([[-x + 5, 0, 1], [x - 22, 0], [x - 8, 9], [x - 16, 14], [x, 21], [x - 12, 27], [x - 26, 34], [-x + 5, 34, 1], [-x, 17, 1]]), 24, { bevel: 8 }); for (const [y, a, b] of [[10, -.42, .1], [18, -.3, .36], [26, -.44, .22]]) tube(l, 'Grain', 'grainw', curve([[a * w, y], [(a + b) / 2 * w, y + J(3)], [b * w, y + J(2)]]), 2.6, 2); if (w > 150) out(l, 'Hole', 'ink', -x + 24, 17, ellipsePath(7.5), 2); if (w > 200) { sauce(l, 'sPea', -w * .16, w * .06); crumbs(l, 'crumb', w * .2, 18, 3); } });
    if (w !== 400) piece('ledge', 0, l => { const x = w / 2; out(l, 'Tray', 'steel', 0, 0, shard([[-x + 8, 0, 1], [x - 8, 0, 1], [x, 8, 1], [x - 8, 15, 1], [x - 24, 34], [-x + 24, 34], [-x + 8, 15, 1], [-x, 8, 1]]), 22, { bevel: 9 }); out(l, 'Rolled rim', 'steel', 0, 1, rectPath(w - 6, 11, 5.5), 8, { y: 6.5 }); if (w > 200) sauce(l, 'sBeet', -w * .3, -w * .02, () => 0, 26); if (w > 280) crumbs(l, 'mus', w * .24, 24, 4); });
  }
  // ramps: a wooden spatula, a slotted fish slice
  for (const [w, r] of [[220, 64], [300, 116], [260, 42], [372, 100]]) { const deg = -Math.atan2(r, w) / RAD, L = Math.hypot(w, r), x = L / 2;
    if (w !== 260) piece('ramp', deg, l => { out(l, 'Spatula', 'wood', 0, 0, curve([[-x + 6, 0], [-x * .3, 0], [x * .2, 0], [x - 8, 0], [x, 9], [x - 5, 22], [x * .3, 27], [-x * .1, 40], [-x + 26, 44], [-x + 4, 36], [-x, 14]], true), 24, { bevel: 10 }); for (const y of [12, 23]) tube(l, 'Grain', 'grainw', curve([[-x + 34, y + 4], [-x * .2, y + J(3)], [x * .6, y - 3]]), 2.6, 2); out(l, 'Hole', 'ink', x - 20, 12, ellipsePath(5.5), 2); if (w > 240) sauce(l, 'sTom', -x * .74, -x * .3, () => 0, 26); });
    if (w < 372) piece('ramp', deg, l => { out(l, 'Fish slice', 'steel', 0, 0, shard([[-x, 3], [-x * .1, 0, 1], [x - 8, 0, 1], [x, 9, 1], [x - 8, 20, 1], [x * .1, 22, 1], [-x * .02, 44, 1], [-x + 14, 40]]), 22, { bevel: 8 }); for (let k = 0; k < 3; k++) out(l, 'Slot', 'ink', -x * .54 + (k - 1) * L * .125, 22, rectPath(L * .085, 7, 3.5), 2); out(l, 'Grip', w === 300 ? 'mus' : 'grn', x * .62, 0, curve([[-L * .16, 0], [L * .18, 0], [L * .19, 12], [L * .18, 25], [-L * .16, 24], [-L * .18, 12]], true), 10, { bevel: 10 }); });
  }
  // arcs: pieces of plates on edge, and a whisk
  for (const [w, s, rim] of [[230, 40, 'cobalt'], [340, 70, 'beet'], [430, 62, 'cobalt']]) { const R = (w * w / 4 + s * s) / (2 * s), a = Math.asin(w / 2 / R) / RAD; piece('arc', w === 340 ? 5 : -4, l => { const f = broken(l, R, a, u => 52 + 26 * (1 - Math.abs(2 * u / w)), rim); if (w > 300) sauce(l, rim === 'beet' ? 'sPea' : 'sTom', -w * .3, -w * .1, f, 30); }); }
  piece('arc', -9, l => {      // the whisk: a handle, then the balloon of wires. The dark inside is solid
    const f = (u, k) => 40 * k * Math.sin(Math.PI * clamp((u + 60) / 240) ** .72), P = (k, o = 0) => { const n = 12, a = []; for (let i = 0; i <= n; i++) { const u = -60 + 240 * i / n; a.push([u, -f(u, k) - o]); } for (let i = n - 1; i > 0; i--) { const u = -60 + 240 * i / n; a.push([u, f(u, k) + o]); } return a; };
    out(l, 'Whisk', 'steel', 0, 0, curve(P(1, 4), true), 16, { bevel: 14 }); out(l, 'Inside', 'ink', 0, 0, curve(P(.86), true), 2, { color: '#5b6f7a' }); for (const k of [1, .62, .24]) { const a = P(k); tube(l, 'Wire', 'steel', curve([...a, a[0]]), 7.5, 10); } out(l, 'Handle', 'tom', -112, 0, curve([[-76, -11], [0, -13], [60, -9], [66, 0], [60, 9], [0, 13], [-76, 11], [-84, 0]], true), 22, { bevel: 11 }); for (const u of [-54, 48]) out(l, 'Band', 'steel', -112 + u, 0, rectPath(8, 25, 3), 5);
  });
  // dips: a ladle, a wooden spoon, a broken soup bowl
  for (const [w, d] of [[240, 34], [300, 44]]) { const f = u => d * Math.max(0, 1 - (2.2 * u / w) ** 2) ** 1.15, deg = w === 300 ? 7 : -8;
    piece('dip', deg, l => { out(l, 'Ladle', 'steel', 0, 0, strip(w, f, u => 16 + 22 * Math.max(0, 1 - (2.2 * u / w) ** 2), .6), 24, { bevel: 12 }); out(l, 'Shine', 'steel', 0, 0, strip(w * .5, u => f(u) + 15, 7, .4), 4, { bevel: 4 }); });
    if (w === 240) piece('dip', -deg, l => { out(l, 'Wooden spoon', 'wood', 0, 0, strip(w, f, u => 24 + 16 * Math.max(0, 1 - (2.2 * u / w) ** 2), 1), 26, { bevel: 12 }); for (const y of [11, 22]) tube(l, 'Grain', 'grainw', curve([-.4, -.2, 0, .2, .4].map(t => [t * w, f(t * w) + y + J(1.5)])), 2.6, 2); });
    if (w === 300) piece('dip', deg * .8, l => { const n = 9, a = []; for (let i = 0; i <= n; i++) { const u = -w / 2 + w * i / n; a.push([u, f(u), i > 0 && i < n]); } for (const [t, y] of [[.44, 14], [.47, 28], [.36, 34], [.24, 52], [.02, 46], [-.2, 56], [-.32, 36], [-.45, 32], [-.42, 16]]) a.push([t * w, f(t * w) + y * (d / 44) ** .5]); out(l, 'Broken bowl', 'china', 0, 0, shard(a), 22, { bevel: 8 }); out(l, 'Stripe', 'cobalt', 0, 0, strip(w * .84, u => f(u) + 9, 7, .3), 3, { bevel: 3 }); });
  }
  // waves: sheets of lasagne with curly edges
  for (const w of [300, 420]) piece('wave', w === 420 ? 6 : -8, l => { const f = u => 17 - 17 * Math.cos(u / w * (w > 400 ? 18.85 : 12.6)), n = Math.round(w / 23), a = [], b = []; for (let i = 0; i <= n * 2; i++) { const u = -w / 2 + 4 + (w - 8) * i / n / 2; a.push([u, f(u)]); b.push([u, f(u) + 31 + (i % 2 ? 6 : -1)]); } out(l, 'Lasagne', 'pasta', 0, 0, calm(curve([...a, ...b.reverse()], true), 0, n * 2, n * 2 + 1, n * 4 + 1), 24, { bevel: 9 }); tube(l, 'Fold', 'pasta', curve(a.map(q => [q[0], q[1] + 20])), 5, 5, { color: '#dba84e' }); sauce(l, 'sTom', -w * .4, -w * .18, f, 24); if (w > 400) sauce(l, 'sPea', w * .1, w * .26, f, 22); });
  // forks, spoons
  for (const [L, deg, g] of [[300, 12, 'tom'], [400, -9, 'mus'], [500, 14, 'grn']]) piece('fork', deg, l => { fork(l, L, g); if (L > 300) sauce(l, nextSauce(), L * .06, L * .2, () => 8, 21); });
  for (const [L, B, d, deg, g] of [[280, 128, 30, 13, ''], [400, 160, 36, -14, 'tom'], [500, 180, 42, 12, 'mus']]) piece('spoon', deg, l => { spoon(l, L, B, d, g); if (L === 500) crumbs(l, 'crumb', L / 2 - B / 2, d + 13, 4); });
  // plates from their edge, tilted; a stack that slid; plates standing on edge, the lower half gone
  for (const [w, deg, r] of [[200, 19, 'beet'], [300, 13, 'cobalt'], [400, 9, 'cobalt']]) piece('plate', deg, l => { plate(l, w, r); if (w > 250) sauce(l, nextSauce(), w * .02, w * .2, wellOf(w), 24); });
  piece('plate', -8, l => { for (const [x, y, w, r] of [[14, 46, 250, 'beet'], [-12, 23, 262, 'cobalt'], [0, 0, 250, 'beet']]) put(l, x, y, x * .18, 1, q => plate(q, w, r)); });
  for (const [R, h, a, r] of [[106, 104, 76, 'cobalt'], [146, 142, 74, 'beet']]) piece('plate edge', 6, l => { broken(l, R, a, u => h * (1 - .72 * (Math.abs(u) / R) ** 2), r); flower(l, 0, R * .6, R / 90, r, 'mus'); });
  // chopsticks: one alone, or two that slipped
  const chop = (l, L, m, band) => { const x = L / 2; out(l, 'Chopstick', m, 0, 0, curve([[-x + 4, 0], [-x * .3, 0], [x * .4, 2], [x - 4, 4], [x, 9], [x - 4, 14], [x * .4, 17], [-x * .3, 20], [-x + 4, 21], [-x, 10]], true), 22, { bevel: 9 }); for (const [u, w] of [[.05, 9], [.085, 5], [.24, 5]]) out(l, 'Band', band, -x + L * u, 10.5, rectPath(w, 21, 2), 4); };
  for (const [L, deg, m, two] of [[240, 10, 'wood', 0], [340, 16, 'tom', 0], [400, -12, 'wood', 1], [400, 20, 'tom', 1], [440, 24, 'wood', 0]]) piece('stick', deg, l => { if (two) put(l, 8, 17, -3.4, 1, q => chop(q, L * .94, m, m === 'tom' ? 'mus' : 'tom')); chop(l, L, m, m === 'tom' ? 'mus' : 'tom'); });
  // bottle caps: lying, tilted, standing
  const crown = (l, w, m) => { const x = w / 2, k = 9, a = [[-x + 13, 0], [0, -1.5], [x - 13, 0], [x - 3, 9]]; for (let i = 0; i <= k * 2; i++) a.push([x - w * i / k / 2, i % 2 ? 24 : 29]); a.push([-x + 3, 9]); out(l, 'Crown cap', m, 0, 0, curve(a, true), 22, { bevel: 9 }); for (let i = 0; i < k; i++) out(l, 'Flute', m, -x + w * (i + .5) / k, 18, ellipsePath(3, 8), 5); };
  for (const [m, i] of [['tom', 0], ['mus', 1], ['grn', 2]]) {
    piece('cap', [6, -7, 8][i], l => crown(l, 84, m)); piece('cap', [-18, 16, -14][i], l => crown(l, 104, m));
    piece('cap', [10, -14, 22][i], l => { const r = [42, 58, 42][i]; out(l, 'Bottle cap', m, 0, 0, scallop(r, r > 50 ? 23 : 19), 20, { bevel: 9 }); out(l, 'Face', m, 0, 0, ellipsePath(r * .76), 5, { bevel: 5 }); out(l, 'Star', 'china', 0, 0, star(r * .5), 4, { bevel: 3 }); });
  }
  // blocks: tins without a home. The paper label is the colour
  for (const [m, i] of [['tom', 0], ['mus', 1], ['grn', 2]]) for (const [w, h, deg] of [[84, 72, 5], [132, 76, -4], [88, 140, 4]]) piece('block', deg * (i === 1 ? -1 : 1), l => {
    out(l, 'Tin', m, 0, 0, slab(w, h, { r: 7, rb: 7, wob: 1 }), 26, { bevel: 14 }); for (const y of [0, h - 12]) out(l, 'Tin rim', 'steel', 0, y, slab(w + 6, 12, { r: 5, wob: .5 }), 8, { bevel: 5 }); const y = h / 2, r = Math.min(w, h) * .27; out(l, 'Label', 'china', 0, y, ellipsePath(w > 120 ? r * 1.7 : r * 1.15, r), 4, { bevel: 4 });
    if (i === 2) for (const [a, b] of [[-9, 3], [8, 5], [0, -7]]) out(l, 'Pea', 'grn', a, y + b, ellipsePath(7), 6); if (i === 0) { out(l, 'Tomato', 'tom', 0, y + 1, ellipsePath(r * .62, r * .56), 7); out(l, 'Stalk', 'grn', 0, y - r * .5, star(r * .32), 5); } if (i === 1) { out(l, 'Fish', 'cobalt', -2, y, ellipsePath(r * .8, r * .4), 6); out(l, 'Fish tail', 'cobalt', r * .8, y, shard([[-7, 0], [7, -8], [7, 8]]), 5); }
    if (h > 100) for (const q of [24, h - 30]) out(l, 'Groove', m, 0, q, slab(w - 6, 6, { r: 3, wob: .3 }), 4);
  });
  // stones: what stands in a pool: a bottle on its head, a salt cellar, a cork
  piece('stone', 0, l => { out(l, 'Bottle', 'grn', 0, 0, curve([[-31, 0], [0, 0], [31, 0], [37, 8], [37, 40], [35, 62], [19, 84], [16, 96], [17, 114], [-17, 114], [-16, 96], [-19, 84], [-35, 62], [-37, 40], [-37, 8]], true), 28, { bevel: 18 }); out(l, 'Label', 'china', 0, 38, rectPath(54, 34, 5), 4); out(l, 'Star', 'tom', 0, 38, star(12), 4); });
  piece('stone', 0, l => { out(l, 'Salt cellar', 'china', 0, 16, curve([[-30, 0], [30, 0], [34, 40], [38, 92], [34, 99], [-34, 99], [-38, 92], [-34, 40]], true), 28, { bevel: 17 }); out(l, 'Lid', 'steel', 0, 0, slab(70, 26, { r: 11, rb: 5, wob: .5 }), 30, { bevel: 12 }); for (const u of [-18, 0, 18]) out(l, 'Hole', 'ink', u, 10, ellipsePath(3.4), 2); out(l, 'S', 'cobalt', 0, 66, curve([[10, -14], [-4, -18], [-12, -8], [0, 0], [12, 8], [4, 18], [-10, 14], [-9, 9], [2, 11], [5, 7], [-4, 3], [-19, -9], [-5, -25], [12, -20]], true), 4); });
  piece('stone', 0, l => { out(l, 'Cork', 'wood', 0, 0, slab(76, 114, { r: 9, rb: 12, wob: 2 }), 28, { bevel: 16 }); for (let k = 0; k < 12; k++) out(l, 'Pore', 'grainw', J(26), 18 + rnd() * 82, ellipsePath(2.5 + rnd() * 4, 1.8), 2, { rot: J(20) }); sauce(l, 'sBeet', -34, 10, () => 0, 30); });
  /** a basin: flat lips L wide, d deep, S = how far its sides take, thick = its wall. -> [outline, f] */
  const basin = (w, d, L, S, thick = 44, round = true) => { const q = w / 2, f = u => d * ease(clamp((q - Math.abs(u) - L) / S)), a = [], n = Math.round(w / 26); for (let i = 0; i <= n; i++) { const u = -q + 9 + (w - 18) * i / n; a.push([u, f(u)]); } const under = round ? [[q, 14], [q - 9, 30], [q - 24, d * .45 + 26], [q - L * .9, d * .8 + 30], [q - L - S * .5, d + thick * .82]] : [[q, 14], [q - 16, 36], [q - L - 24, d * .52 + 30], [q - L - S * .55, d + thick * .72]]; a.push(...under); for (let k = 0; k < 5; k++) a.push([(q - L - S) * (1 - k / 2), d + thick]); a.push(...under.map(p => [-p[0], p[1]]).reverse()); return [curve(a, true), f]; };
  // bowls: a colander (its holes are painted: it holds what is in it), a mixing bowl
  for (const [w, d] of [[340, 62], [460, 84], [640, 96]]) {
    piece('bowl', 0, l => { const S = d * 1.2, [p, f] = basin(w, d, 66, S); for (const k of [-1, 1]) out(l, 'Foot', 'mus', k * w * .17, d + 34, slab(46, 26, { r: 6 }), 16); out(l, 'Colander', 'mus', 0, 0, p, 24, { bevel: 12 }); for (const k of [-1, 1]) out(l, 'Rim', 'china', k * (w / 2 - 35), 0, slab(66, 13, { r: 6, wob: .6 }), 6, { bevel: 5 }); for (let k = 0; k < 2; k++) for (let u = -w / 2 + 92 + k * 13; u < w / 2 - 88; u += 26) out(l, 'Hole', 'ink', u, f(u) + 14 + k * 14, ellipsePath(5.2), 2, { color: '#7a5210' }); });
    if (w < 600) piece('bowl', 0, l => { const S = d * 1.2, [p, f] = basin(w, d, 66, S); out(l, 'Foot ring', 'china', 0, d + 34, slab(w * .3, 22, { r: 6 }), 16); out(l, 'Mixing bowl', 'china', 0, 0, p, 24, { bevel: 12 }); out(l, 'Stripe', 'cobalt', 0, 0, strip(w - 34, u => f(u) + 11, 9, .4), 3, { bevel: 4 }); out(l, 'Stripe', 'cobalt', 0, 0, strip(w - 70, u => f(u) + 26, 4, .3), 3, { bevel: 3 }); });
  }
  // the trap rooms' pools: the belly of the pipe itself, cut open; and its flange out of a side wall
  for (const [w, d] of [[760, 128]]) piece('trap', 0, l => { const S = d * 1.35, [p, f] = basin(w, d, 86, S, 48, false); out(l, 'Clean-out plug', 'mus', 0, d + 36, slab(92, 34, { r: 7 }), 20); out(l, 'Trap', 'steel', 0, 0, p, 24, { bevel: 13 }); out(l, 'Nut', 'mus', 0, d + 16, slab(124, 26, { r: 6, wob: .5 }), 10, { bevel: 7 }); for (const k of [-1, 1]) { out(l, 'Flange', 'steel', k * (w / 2 - 42), 0, slab(82, 17, { r: 6, wob: .5 }), 8, { bevel: 6 }); for (const e of [-24, 24]) out(l, 'Bolt', 'tom', k * (w / 2 - 42) + e, 25, ellipsePath(6), 6); const u = k * (w / 2 - 86 - S * .5); out(l, 'Seam', 'steel', 0, 0, strip(w * .2, x => f(x + k * w * .2) + 15, 6, .4), 5, { x: k * w * .2, bevel: 4 }); sauce(l, k < 0 ? 'sPea' : 'sBeet', u - 34, u + 26, f, 26); } });
  for (const w of [120, 180, 250]) piece('rim', 0, l => { const x = w / 2; out(l, 'Bracket', 'steel', -x + 22, 24, shard([[-22, 0], [w * .5, 0], [w * .3, 16, 1], [6, 44], [-22, 48]]), 16, { bevel: 8 }); out(l, 'Pipe rim', 'steel', 0, 0, slab(w, 36, { r: 7, wob: 1 }), 24, { bevel: 11 }); out(l, 'Lip', 'mus', 0, 0, slab(w - 2, 12, { r: 5, wob: .6 }), 7, { bevel: 5 }); for (let u = -x + 18; u < x - 10; u += 40) out(l, 'Bolt', 'tom', u, 24, ellipsePath(5.6), 6); });

  // blades: everything in the box is Blade (the edge) or Knife steel / Knife handle (the ground); the first item is what any other clay on it counts as
  const grip = (l, x0, x1, y) => { out(l, 'Knife handle', 'kha', 0, 0, curve([[x0 + 8, y - 15], [(x0 + x1) / 2, y - 13], [x1, y - 15], [x1 + 3, y], [x1, y + 14], [(x0 + x1) / 2, y + 12], [x0 + 12, y + 19], [x0, y + 3]], true), 26, { bevel: 12 }); for (const t of [.2, .5, .8]) out(l, 'Rivet', 'china', x0 + (x1 - x0) * t, y, ellipsePath(4.4), 4); };
  /** the bright edge: a band e wide along y = g(x), with little teeth on the outside (s = 1: below, -1: above) */
  const edge = (l, x0, x1, g, e, s, teeth = 1) => { const n = Math.round((x1 - x0) / 13), a = [], b = []; for (let i = 0; i <= n; i++) { const u = x0 + (x1 - x0) * i / n; a.push([u, g(u) - s * e, 1]); if (i < n) b.push([u, g(u) - s * 1.5], [u + (x1 - x0) / n / 2, g(u) + s * 4 * teeth]); else b.push([u, g(u)]); } out(l, 'Blade', 'blade', 0, 0, shard([...a, ...b.reverse()]), 7, { bevel: 7 }); };
  for (const [w, deg] of [[300, 10], [400, -13]]) piece('blade', deg, l => {      // stuck with the edge down: he walks on its back
    const x = w / 2, a = -x + w * .36, g = u => 68 * Math.sqrt(clamp(1 - ((u - a) / (x - a)) ** 2.4)) + 6 * clamp((u - a) / (x - a)), n = 9, p = [[a - 10, 0], [x - 16, 0, 1], [x, 6]]; for (let i = n; i >= 0; i--) { const u = a + 4 + (x - a - 8) * i / n; p.push([u, g(u), i > 0]); } p.push([a - 10, 34]); out(l, 'Knife', 'kst', 0, 0, shard(p), 20, { bevel: 8 }); edge(l, a + 4, x - 5, g, 13, 1); grip(l, -x, a - 4, 15);
  });
  for (const [w, deg] of [[260, 8], [340, -11]]) piece('blade', deg, l => {      // edge up: only its handle is ground
    const x = w / 2, a = -x + w * .4, g = u => 50 - 46 * Math.sqrt(clamp(1 - ((u - a) / (x - a)) ** 2.6)), n = 9, p = [[a - 10, 26], [a + 4, g(a)]]; for (let i = 1; i <= n; i++) { const u = a + 4 + (x - a - 8) * i / n; p.push([u, g(u), i < n]); } p.push([x - 6, 60, 1], [a - 10, 60]); out(l, 'Knife', 'kst', 0, 0, shard(p), 20, { bevel: 8 }); edge(l, a + 4, x - 6, g, 13, -1); grip(l, -x, a - 4, 45);
  });
  piece('blade', -7, l => { out(l, 'Cleaver', 'kst', 40, 0, shard([[-80, 4], [70, 0], [84, 8, 1], [84, 92], [-76, 86]]), 20, { bevel: 8 }); out(l, 'Hole', 'ink', 104, 20, ellipsePath(8), 2); edge(l, -36, 122, u => 88 + u * .035, 14, 1); grip(l, -160, -42, 18); });
  piece('blade', 6, l => {      // a grater: its top is ground, both its sides are teeth
    const h = 158; out(l, 'Grater', 'kst', 0, 0, shard([[-36, 8, 1], [36, 8, 1], [62, h], [-62, h]]), 22, { bevel: 8 }); for (let j = 0; j < 6; j++) for (let i = 0; i <= 3 + (j >> 1); i++) { const n = 3 + (j >> 1), u = (i / n - .5) * (54 + j * 9); out(l, 'Burr', 'kst', u, 40 + j * 19, ellipsePath(5.4, 4.4), 6, { color: '#c4d2da' }); out(l, 'Hole', 'ink', u, 43 + j * 19, ellipsePath(3.8, 2.2), 2); }
    for (const s of [-1, 1]) { const at = (t, o) => [s * (36 + 26 * t + o), 26 + (h - 32) * t], n = 9, a = [], b = []; for (let i = 0; i <= n; i++) { a.push(at(i / n, -9)); if (i < n) b.push(at(i / n, 1), at((i + .5) / n, 9)); else b.push(at(1, 1)); } out(l, 'Blade', 'blade', 0, 0, shard([...a, ...b.reverse()]), 8, { bevel: 6 }); }
    out(l, 'Grater top', 'kha', 0, 0, slab(104, 24, { r: 10, wob: .6 }), 26, { bevel: 10 });
  });
  // grease that ran out over a level top
  for (const w of [160, 220, 300]) piece('coat', 0, l => { const a = [[-w / 2, 8], [-w / 2 + 8, 1], [-w / 4, 0], [0, 0], [w / 4, 0], [w / 2 - 8, 1], [w / 2, 8]], k = Math.round(w / 30); for (let i = 0; i <= k; i++) a.push([w / 2 - 5 - (w - 10) * i / k, i % 2 ? 16 + 15 * rnd() : 9 + 2 * rnd()]); const p = calm(curve(a, true), 0, 1, 5, 6); for (let i = 1; i < 6; i++) p.nodes[i].iy = p.nodes[i].oy = 0; out(l, 'Grease', 'grease', 0, 0, p, 26, { bevel: 9 }); });
  const bottom = yard();

  // ---- in front of everything, out of focus: each item is one cut-out
  {
    const l = layer('front 1.3'), Y = bottom + 20; let x = 40; const put = (w, f) => { f(x + w / 2, Y + 200); x += w + 40; };
    const tines = s => { const a = [[-86, 180], [-86, 40]]; for (let k = 0; k < 4; k++) { const u = -80 + k * 46; a.push([u, -176, 1], [u + 22, -176, 1], [u + 25, 30]); if (k < 3) a.push([u + 43, 30]); } a.push([86, 60, 1], [40, 120, 1], [22, 180]); return shard(a.map(q => [q[0] * s, q[1]])); };
    put(190, (a, b) => out(l, 'left fork', 'steel', a, b, tines(1), 40)); put(150, (a, b) => tube(l, 'right noodle', 'nood', curve([[a + 60, b - 180], [a - 34, b - 90], [a - 56, b + 20], [a - 30, b + 120], [a + 60, b + 180]]), 30, 26));
    put(190, (a, b) => out(l, 'right spoon', 'steel', a, b, curve([[-84, -90], [-40, -170], [40, -170], [84, -90], [50, 0], [22, 60], [22, 180], [-22, 180], [-22, 60], [-50, 0]], true), 60)); put(130, (a, b) => tube(l, 'left chopstick', 'tom', curve([[a - 40, b + 180], [a + 40, b - 180]]), 34, 34));
    put(200, (a, b) => out(l, 'right plate', 'china', a, b, [ellipsePath(98, 190), ellipsePath(62, 150)], 30)); put(170, (a, b) => tube(l, 'left hose', 'dulld', run([[a - 80, b + 170], [a + 44, b + 170], [a + 44, b - 170], [a - 80, b - 170]], 70), 66, 50));
    put(150, (a, b) => tube(l, 'left noodle', 'nood', curve([[a - 60, b - 190], [a + 20, b - 100], [a + 50, b - 10], [a - 4, b + 30], [a - 20, b - 40], [a + 40, b + 60], [a + 10, b + 130], [a - 60, b + 190]]), 26, 24)); put(180, (a, b) => out(l, 'right cap', 'mus', a, b, scallop(88, 21), 50));
    put(130, (a, b) => out(l, 'left bone', 'gnaw', a, b, curve([[-20, -120], [-54, -140], [-46, -180], [-6, -170], [34, -186], [56, -150], [24, -118], [20, 0], [26, 120], [56, 150], [30, 186], [-4, 168], [-44, 184], [-56, 146], [-22, 118]], true), 50)); put(170, (a, b) => out(l, 'right leaf', 'crumb', a, b, curve([[30, 160], [-20, 120], [-70, 90], [-50, 40], [-80, -10], [-46, -50], [-60, -110], [0, -150], [40, -170], [60, 0]], true), 40, { color: '#4f8a3a' }));
    put(150, (a, b) => tube(l, 'right hose', 'dulld', curve([[a + 60, b - 190], [a - 20, b - 100], [a - 44, b], [a - 10, b + 110], [a + 60, b + 190]]), 52, 44)); put(190, (a, b) => out(l, 'left onion', 'beet', a, b, [ellipsePath(92), ellipsePath(70)], 40));
    doc.canvas.h = Math.ceil((Y + 410) / 4) * 4; if (doc.canvas.h > 4096) throw new Error('the kit does not fit on one sheet: ' + doc.canvas.h);
  }
  boxed(T);

  // ---- light: a weak, cold sun (daylight through the strainer above), cold lamps and one amber one in the distance
  doc.lights = [newLight('Fill sun', { id: 'L_sun', type: 'sun', x: W / 2 - 350, y: doc.canvas.h / 2 - 460, z: 820, color: '#eef6ff', power: .36, size: 60, shadows: true })];
  for (let c = 0; c < FARS; c++) for (const [i, [x, y, color, power]] of [[360, 210, '#cfe8ff', .7], [930, 430, c % 2 ? '#d8ffc0' : '#ffd08a', .6]].entries()) doc.lights.push(newLight('Lamp', { id: 'L_' + c + i, x: CX(c) + x, y: CY(c) + y, z: 150, color, power, size: 40 }));
  doc.lights.push(newLight('Lamp', { id: 'L_p1', x: 900, y: YARD + 400, z: 300, color: '#fff0d8', power: .8, size: 60 }), newLight('Lamp', { id: 'L_p2', x: 3000, y: YARD + 500, z: 300, color: '#f4f8ff', power: .8, size: 60 }));
  return fire(T);
}
