// node dev/svg-test.mjs     Tests of js/io/svg.js: SVG text to clayCraft items and materials.
import assert from 'node:assert/strict';
import { parseSVG, parseColour, colourName, colourNames } from '../js/io/svg.js';
import { newItem, newDoc, normalizeDoc, newLayer, strokeItem, MATERIAL_PRESETS } from '../js/core/doc.js';
import * as geom from '../js/geom/path.js';
import { createStore } from '../js/core/store.js';
import { createCommands } from '../js/core/commands.js';
import { init } from '../js/io/index.js';

let n = 0, failed = 0;
async function test(name, fn) { try { const t = performance.now(); await fn(); console.log('ok   ' + name + ` (${Math.round(performance.now() - t)} ms)`); n++; } catch (e) { failed++; console.error('FAIL ' + name + '\n', e); } }
const near = (a, b, tol = 1e-3, m = '') => assert(Math.abs(a - b) <= tol, `${m} ${a} is not ${b}`), nearP = (a, b, tol, m) => { near(a[0], b[0], tol, m); near(a[1], b[1], tol, m); };
const S = 100, V = `xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}"`, C = { w: S, h: S };
/** Every item is checked on the way: the document normaliser leaves it alone and geom accepts it. With fit 'actual' and a 100 x 100 canvas, user units are canvas px. */
const parse = (t, o) => {
  const r = parseSVG(t, { canvas: C, fit: 'actual', ...o }), ids = new Set(r.materials.map(m => m.id));
  for (const it of r.items) { assert.deepEqual(newItem(it.type, it), it); assert(ids.has(it.material)); assert(geom.itemBounds(it)); assert(geom.itemPolygons(it).polys.length, 'polygons of ' + it.name); assert.equal(it.op, 'over'); assert.deepEqual([it.rot, it.scale], [0, 1]); }
  const d = newDoc(); d.materials.push(...r.materials); d.layers.push(newLayer('x', { items: r.items })); assert.deepEqual(normalizeDoc(d).layers[1].items, r.items); return r;
};
const svg = (body, o) => parse(`<svg ${V}>${body}</svg>`, o), path = (d, more = '') => svg(`<path d="${d}" ${more}/>`), line = d => path(d, 'fill="none" stroke="red"').items[0];
/** Nodes of path i in canvas space, handles as absolute points. */
const nodes = (it, i = 0) => it.paths[i].nodes.map(p => ({ p: [p.x + it.x, p.y + it.y], in: [p.ix, p.iy], out: [p.ox, p.oy], c: p.c })), points = (it, i = 0) => nodes(it, i).map(q => q.p);
const samePts = (it, want, i = 0, tol = 1e-3) => { const p = points(it, i); assert.equal(p.length, want.length, JSON.stringify(p)); p.forEach((q, k) => nearP(q, want[k], tol, 'node ' + k)); };
const inside = (it, x, y) => geom.pointInPolys(geom.itemPolygons(it, 0.02), x - it.x, y - it.y);
const handles = it => it.paths[0].nodes.flatMap(p => [[p.ix, p.iy], [p.ox, p.oy]]);
const effective = (r, it) => it.color || r.materials.find(m => m.id === it.material).color;
/** The curve of a path, sampled in canvas space. */
const curve = (it, i = 0, k = 40) => { const p = it.paths[i], o = []; for (let s = 0; s < geom.segCount(p); s++) for (let j = 0; j <= k; j++) { const q = geom.segPoint(p.nodes[s], p.nodes[(s + 1) % p.nodes.length], j / k); o.push([q[0] + it.x, q[1] + it.y]); } return o; };

await test('basic shapes', () => {
  let it = svg('<circle cx="40" cy="50" r="10"/>').items[0]; assert.equal(it.type, 'outline'); assert.equal(it.name, 'Circle'); nearP([it.x, it.y], [40, 50]); samePts(it, [[50, 50], [40, 60], [30, 50], [40, 40]]);
  for (const h of handles(it)) near(Math.hypot(...h), 5.523, 1e-3); assert(it.paths[0].nodes.every(p => p.c === 0)); assert(it.paths[0].closed);
  it = svg('<ellipse cx="40" cy="50" rx="20" ry="10"/>').items[0]; samePts(it, [[60, 50], [40, 60], [20, 50], [40, 40]]); assert.equal(it.name, 'Ellipse');
  it = svg('<rect x="10" y="20" width="40" height="30"/>').items[0]; samePts(it, [[10, 20], [50, 20], [50, 50], [10, 50]]); assert(handles(it).every(h => !h[0] && !h[1])); assert(it.paths[0].nodes.every(p => p.c === 1)); nearP([it.x, it.y], [30, 35]);
  it = svg('<rect x="10" y="20" width="40" height="30" rx="5"/>').items[0]; assert.equal(it.paths[0].nodes.length, 8); assert.deepEqual(geom.pathBounds(it.paths[0]), { x0: -20, y0: -15, x1: 20, y1: 15 }); samePts(it, [[50, 25], [50, 45], [45, 50], [15, 50], [10, 45], [10, 25], [15, 20], [45, 20]]); assert(!inside(it, 10.5, 20.5) && inside(it, 12.5, 22.5));
  assert.equal(svg('<rect width="40" height="30" rx="99"/>').items[0].paths[0].nodes.length, 4);
  samePts(svg('<polygon points="10,10 50,10 30,40"/>').items[0], [[10, 10], [50, 10], [30, 40]]);
  it = svg('<polyline points="10 10 50 10 30 40" fill="none" stroke="#000"/>').items[0]; assert(!it.paths[0].closed); assert.equal(it.type, 'tube');
  it = svg('<line x1="10" y1="10" x2="50%" y2="30" stroke="blue" stroke-width="4" stroke-linecap="round"/>').items; assert.equal(it.length, 1); samePts(it[0], [[10, 10], [50, 30]]); assert.deepEqual([it[0].width, it[0].caps], [4, 'round']);
});
await test('path commands, absolute and relative', () => {
  const want = [[10, 10], [30, 10], [30, 30], [10, 40]]; samePts(line('M10 10H30V30L10 40'), want); samePts(line('m10 10h20v20l-20 10'), want); samePts(line('M10 10 30 10 30 30 10 40'), want); samePts(line('m10,10 20,0 0,20-20,10'), want);
  const cub = line('M10 10C10 20 30 20 30 10S50 0 50 10'), rel = line('m10 10c0 10 20 10 20 0s20-10 20 0'); assert.deepEqual(rel.paths, cub.paths); assert.deepEqual(cub.paths[0].nodes.map(p => [p.ix, p.iy, p.ox, p.oy, p.c]), [[0, 0, 0, 10, 1], [0, 10, 0, -10, 0], [0, -10, 0, 0, 1]]);
  const q = line('M10 10Q20 30 30 10T50 10'); assert.deepEqual(q.paths, line('m10 10q10 20 20 0t20 0').paths); const p = q.paths[0].nodes; near(p[0].ox, 20 / 3); near(p[0].oy, 40 / 3); near(p[1].ox, 20 / 3); near(p[1].oy, -40 / 3); nearP(curve(q)[20], [20, 20]); nearP(curve(q)[61], [40, 0]);
  samePts(line('M10 10S20 20 30 10'), [[10, 10], [30, 10]]); assert.equal(line('M10 10S20 20 30 10').paths[0].nodes[0].ox, 0);
  const two = line('M10 10h10v10zl-5 -5M50 50h10'); assert.equal(two.paths.length, 3); assert.deepEqual(two.paths.map(x => x.closed), [true, false, false]); samePts(two, [[10, 10], [5, 5]], 1);
  const dup = path('M10 10L30 10L30 30L10 10Z').items[0]; samePts(dup, [[10, 10], [30, 10], [30, 30]]); samePts(path('M10 10L30 10L30 10L30 30').items[0], [[10, 10], [30, 10], [30, 30]]);
  assert.equal(path('M10 10C50 10 10 50 10 10Z').items[0].paths[0].nodes.length, 2, 'one looping segment'); assert.equal(line('M10 10h20 nonsense').paths[0].nodes.length, 2, 'kept up to the error');
});
await test('awkward numbers', () => {
  samePts(line('M1.5.5L10-.5-.5-.5'), [[1.5, 0.5], [10, -0.5], [-0.5, -0.5]]); samePts(line('M1e1,1E+1 L3e-1 .5e1'), [[10, 10], [0.3, 5]]); samePts(line('M+5+6l1.-2.'), [[5, 6], [6, 4]]);
  const a = line('M10 10a1 1 0 011 1'), b = line('M10 10a1 1 0 0 1 1 1'), c = line('M10,10a1,1,0,0,1,1,1'); assert.deepEqual(a.paths, b.paths); assert.deepEqual(a.paths, c.paths); assert.equal(line('M10 10a5 5 0 1110 0 5 5 0 11-10 0').paths[0].nodes.length > 3, true);
});
await test('arcs follow the true ellipse', () => {
  let worst = 0; for (const [rx, ry, rot] of [[20, 20, 0], [30, 12, 0], [30, 12, 35], [15, 28, -70]]) for (const large of [0, 1]) for (const sweep of [0, 1]) for (const up of ['A', 'a']) {
    const from = [40, 45], to = [58, 52], it = line(`M${from} ${up}${rx} ${ry} ${rot} ${large} ${sweep} ${up === 'A' ? to : [18, 7]}`), P = curve(it), r = rot * Math.PI / 180, turn = ([x, y]) => [(x * Math.cos(r) + y * Math.sin(r)) / rx, (-x * Math.sin(r) + y * Math.cos(r)) / ry];
    nearP(P[0], from); nearP(P[P.length - 1], to); const a = turn(from), b = turn(to), h = [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2], q = Math.hypot(...h), k = Math.sqrt(1 - q * q) / q, cs = [1, -1].map(s => [(a[0] + b[0]) / 2 - s * k * h[1], (a[1] + b[1]) / 2 + s * k * h[0]]);     // unit circle space: two possible centres
    const err = cs.map(c => Math.max(...P.map(p => { const u = turn(p); return Math.abs(Math.hypot(u[0] - c[0], u[1] - c[1]) - 1); }))), i = err[0] < err[1] ? 0 : 1; assert(err[i] < 0.01, 'off by ' + err[i]); worst = Math.max(worst, err[i]);
    let sum = 0; const g = P.map(turn).map(u => Math.atan2(u[1] - cs[i][1], u[0] - cs[i][0])); for (let j = 1; j < g.length; j++) { let d = g[j] - g[j - 1]; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; sum += d; } assert.equal(sum > 0, !!sweep, 'sweep'); assert.equal(Math.abs(sum) > Math.PI, !!large, 'large');
  }
  console.log('     worst error ' + (worst * 100).toFixed(3) + '% of the radius'); const s = line('M40 50A1 1 0 0 1 60 50'); near(Math.min(...curve(s).map(p => p[1])), 40, 0.01, 'too small a radius grows'); samePts(line('M10 10A0 5 0 0 1 20 20'), [[10, 10], [20, 20]]);
});
await test('transforms', () => {
  samePts(svg('<g transform="translate(10 20) scale(2)"><rect x="1" y="2" width="10" height="5" transform="rotate(90)"/></g>').items[0], [[6, 22], [6, 42], [-4, 42], [-4, 22]]);
  samePts(svg('<polygon points="10,10 20,10 20,20" transform="rotate(90 10 10)"/>').items[0], [[10, 10], [10, 20], [0, 20]]); samePts(svg('<polygon points="0,0 10,0 10,10" transform="skewX(45),translate(1,2)"/>').items[0], [[3, 2], [13, 2], [23, 12]]); samePts(svg('<polygon points="0,0 10,0 10,10" transform="skewY(45)"/>').items[0], [[0, 0], [10, 10], [10, 20]]);
  samePts(svg('<polygon points="0,0 10,0 10,10" transform="matrix(1 2 3 4 5 6)"/>').items[0], [[5, 6], [15, 26], [45, 66]]); const e = svg('<circle r="10" transform="translate(50,50) skewX(30)"/>').items[0]; for (const [x, y] of curve(e)) near(Math.hypot(x - 50 - (y - 50) * Math.tan(Math.PI / 6), y - 50), 10, 0.01);
  near(svg('<path d="M0 0h10" stroke="red" stroke-width="3" transform="scale(2 8)"/>').items[0].width, 12); near(svg('<path d="M0 0h10" stroke="red" stroke-width="3" vector-effect="non-scaling-stroke" transform="scale(2 8)"/>').items[0].width, 3);
});
await test('use, symbols, defs, nested svg, switch', () => {
  const r = svg('<defs><g id="pair"><rect id="Brick" width="10" height="10"/><circle cx="20" cy="5" r="5" fill="blue"/></g></defs><use href="#pair" x="5" y="6" fill="red"/><use xlink:href="#pair" transform="translate(0 50)"/>'); assert.equal(r.items.length, 4); samePts(r.items[0], [[5, 6], [15, 6], [15, 16], [5, 16]]); samePts(r.items[2], [[0, 50], [10, 50], [10, 60], [0, 60]]); assert.deepEqual(r.items.map(i => effective(r, i)), ['#ff0000', '#0000ff', '#000000', '#0000ff']); assert.equal(r.items[0].name, 'Brick');
  samePts(svg('<symbol id="s" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol><use href="#s" x="10" y="10" width="40" height="20"/>').items[0], [[20, 10], [40, 10], [40, 30], [20, 30]]);
  samePts(svg('<svg x="10" y="20" width="50" height="50" viewBox="0 0 5 5"><rect width="1" height="1"/></svg>').items[0], [[10, 20], [20, 20], [20, 30], [10, 30]]);
  assert.equal(svg('<rect width="9" height="9"/><g id="a"><use href="#b"/></g><g id="b"><use href="#a"/></g>').items.length, 1); assert.equal(svg('<switch><foreignObject requiredExtensions="x"/><g><rect width="9" height="9"/></g><rect width="5" height="5"/></switch>').items.length, 1);
  const bomb = Array.from({ length: 30 }, (_, i) => `<g id="g${i + 1}">${`<use href="#g${i}"/>`.repeat(10)}</g>`).join(''); assert.throws(() => svg('<g id="g0"><rect width="5" height="5"/></g>' + bomb), /too many shapes for clayCraft/);
});
await test('styles: precedence and inheritance', () => {
  const css = '<style>/* x */ @media print{.a{fill:#111}} @import "u"; .a, .z{fill:#00ff00} rect{fill:#123456} #id{fill:#abcdef} rect.b{fill:#0000ff} g > rect{fill:#999} .imp{fill:#fedcba !important}</style>', col = b => { const r = svg(css + b); return effective(r, r.items[0]); };
  assert.equal(col('<circle r="9" fill="red"/>'), '#ff0000'); assert.equal(col('<circle r="9" class="q a" fill="red"/>'), '#00ff00'); assert.equal(col('<circle r="9" class="a" fill="red" style="fill:#fafafa"/>'), '#fafafa'); assert.equal(col('<rect width="9" height="9" class="b a"/>'), '#0000ff'); assert.equal(col('<rect id="id" class="a" width="9" height="9"/>'), '#abcdef'); assert.equal(col('<rect class="a" width="9" height="9"/>'), '#00ff00'); assert.equal(col('<circle r="9" class="imp" style="fill:red"/>'), '#fedcba');
  assert.equal(col('<g fill="#010203"><g><circle r="9"/></g></g>'), '#010203'); assert.equal(col('<g color="#040506"><circle r="9" fill="currentColor"/></g>'), '#040506'); assert.equal(col('<g class="a"><circle r="9"/></g>'), '#00ff00'); assert.equal(col('<circle r="9" style="fill:#D9D9D9;fill:color(display-p3 0.85 0.85 0.85);fill-opacity:1"/>'), '#d9d9d9'); assert.equal(col('<circle r="9" fill="var(--fill-0, white)"/>'), '#ffffff'); assert.equal(col('<circle r="9"/>'), '#000000');
  const t = svg('<g stroke="red" stroke-width="3" stroke-linecap="round" fill="none"><path d="M0 0h20"/></g>').items[0]; assert.deepEqual([t.width, t.caps], [3, 'round']);
  const hid = svg('<rect width="9" height="9" display="none"/><g style="display:none"><rect width="9" height="9"/></g><g visibility="hidden"><rect width="9" height="9"/><rect width="9" height="9" visibility="visible" fill="red"/></g><rect width="9" height="9" opacity="0"/><g opacity="0"><rect width="9" height="9"/></g><rect width="9" height="9" fill="none"/><rect width="9" height="9" fill="transparent"/><rect width="9" height="9" fill-opacity="0"/>'); assert.equal(hid.items.length, 1);
});
await test('colours', () => {
  const is = (v, hex, a = 1) => { const c = parseColour(v); assert(c, v); assert.equal(c.hex, hex, v); near(c.a, a, 0.01, v); };
  is('#F0a', '#ff00aa'); is('#f0a8', '#ff00aa', 0.533); is('#12345680', '#123456', 0.5); is('rgb(1, 2,3)', '#010203'); is('rgb(100%,50%,0%)', '#ff8000'); is('rgba(1,2,3,.5)', '#010203', 0.5); is('rgb(255 0 10 / 50%)', '#ff000a', 0.5); is('hsl(120,100%,25%)', '#008000'); is('hsl(-120deg 100% 50%)', '#0000ff'); is('hsla(0,0%,50%,.2)', '#808080', 0.2); is('RebeccaPurple', '#663399'); is('color(srgb 1 0.5 0)', '#ff8000'); for (const v of ['#12', '#xyz', 'rgb(1,2)', 'nope', 'url(#a)', '']) assert.equal(parseColour(v), null, v);
  assert.equal(colourNames.size, 148); for (const [k, v] of colourNames) assert(/^#[0-9a-f]{6}$/.test(v), k);
  const name = { '#ff0000': 'Red', '#0b4a4a': 'Dark teal', '#ffd2a0': 'Pale orange', '#000000': 'Black', '#ffffff': 'White', '#808080': 'Grey', '#0000ff': 'Blue', '#ffff00': 'Yellow', '#008000': 'Green', '#7a4a20': 'Brown', '#ffc0cb': 'Pale pink', '#ff69b4': 'Pink', '#7a8aa0': 'Greyish blue', '#ff8000': 'Orange', '#800080': 'Purple' }; for (const k in name) assert.equal(colourName(k), name[k], k);
});
await test('gradients, patterns and other things that cannot be kept', () => {
  const r = svg('<defs><linearGradient id="a"><stop offset="0" stop-color="#ff0000"/><stop offset="1" style="stop-color:#0000ff"/></linearGradient><radialGradient id="b" xlink:href="#a"/><linearGradient id="l1" href="#l2"/><linearGradient id="l2" href="#l1"/></defs><rect width="20" height="20" fill="url(#a)"/><rect width="20" height="20" fill="url(\'#b\')"/><rect width="20" height="20" fill="url(#l1) lime"/><rect width="20" height="20" fill="url(#none)"/>');
  assert.deepEqual(r.items.map(i => effective(r, i)), ['#800080', '#800080', '#00ff00']); assert.deepEqual(r.notes, ['Gradients became flat colours.']);
  const q = svg('<text>a</text><text>b</text><text>c</text><image href="http://x/y.png"/><clipPath id="c"><circle r="5"/></clipPath><rect clip-path="url(#c)" width="20" height="20" opacity=".5" stroke="red" stroke-dasharray="4 2"/>'); assert.equal(q.notes.length, 4); assert.equal(q.notes[0], '3 pieces of text were skipped: convert text to outlines in the program that made the SVG.'); assert.equal(q.notes[1], 'One embedded picture was skipped.'); assert(/Clipping/.test(q.notes[2]) && /Transparency/.test(q.notes[3])); assert.deepEqual(q.stats, { shapes: 1, skipped: 4, strokes: 0, loose: 1 }); assert.deepEqual(q.items.map(i => i.type), ['outline', 'tube'], 'a dashed stroke stays a line');
});
await test('an Illustrator file', () => {
  const r = parse(`<?xml version="1.0" encoding="utf-8"?><!-- Generator: Adobe Illustrator 27.0 -->
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [ <!ENTITY ns_svg "http://www.w3.org/2000/svg"> <!ENTITY x "a>b"> ]>
<svg version="1.1" id="Layer_1" xmlns="&ns_svg;" x="0px" y="0px" viewBox="0 0 100 100" style="enable-background:new 0 0 100 100;" xml:space="preserve"><style type="text/css"><![CDATA[
	.st0{fill:#F00;}
	.st1{fill:none;stroke:#1D71B8;stroke-width:4;stroke-linecap:round;stroke-miterlimit:10;}
	.st2{clip-path:url(#SVGID_2_);}
]]></style><g id="Big_x5F_Hat_1_"><path class="st0" d="M10,10h30v30H10V10z"/><path class="st1" d="M10,60c0,0,20-10,40,0"/></g><circle id="_x33_rd_eye" class="st0" cx="70" cy="70" r="8"/></svg>`);
  assert.deepEqual(r.items.map(i => [i.type, i.name, effective(r, i)]), [['outline', 'Big Hat', '#ff0000'], ['tube', 'Big Hat', '#1d71b8'], ['outline', '3rd eye', '#ff0000']]); samePts(r.items[0], [[10, 10], [40, 10], [40, 40], [10, 40]]); assert.deepEqual([r.items[1].width, r.items[1].caps], [4, 'round']); assert.deepEqual(r.materials.map(m => m.name), ['Red', 'Blue']); assert.equal(r.items[0].material, r.items[2].material);
});
await test('an Inkscape file', () => {
  const r = parseSVG(`<?xml version="1.0"?><svg width="100mm" height="50mm" viewBox="0 0 100 50" id="svg5" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="s"><title id="t">My &amp; drawing</title><sodipodi:namedview id="base"><inkscape:grid id="g"/></sodipodi:namedview><g inkscape:label="Layer 1" inkscape:groupmode="layer" id="layer1" transform="translate(-10,-20)"><path style="fill:#ff0000;stroke:none;stroke-width:0.264583" d="m 20,30 h 20 v 10 z" id="path12" inkscape:label="Roof"/><rect style="fill:#00ff00;stroke:#000000;stroke-width:2;stroke-linecap:square" id="rect34" width="20" height="10" x="60" y="30"/></g></svg>`, { canvas: { w: 1000, h: 500 }, fit: 'fit' });
  assert.equal(r.name, 'My & drawing'); assert.deepEqual(r.items.map(i => [i.type, i.name]), [['outline', 'Roof'], ['outline', 'Rectangle']]); near(r.size.w, 377.95, 0.01); assert.equal(r.items[0].stroke, null); near(r.items[1].stroke.width, 2 * 9.2); assert.equal(r.items[1].stroke.below, false); assert.equal(r.materials.find(m => m.id === r.items[1].stroke.material).color, '#000000'); samePts(r.items[0], [[132, 112], [316, 112], [316, 204]], 0, 0.01);
});
await test('a Figma file', () => {
  const r = parse(`<svg width="100" height="100" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
<g clip-path="url(#clip0_1_2)"><rect width="100" height="100" fill="white"/><g id="Icon" filter="url(#f)"><path fill-rule="evenodd" clip-rule="evenodd" d="M20 20H80V80H20V20ZM40 40H60V60H40V40Z" fill="#F24E1E"/><path d="M10 90L90 90" stroke="black" stroke-width="2"/></g></g><defs><clipPath id="clip0_1_2"><rect width="100" height="100" fill="white"/></clipPath></defs></svg>`);
  assert.deepEqual(r.items.map(i => [i.type, i.name, effective(r, i)]), [['outline', 'Rectangle', '#ffffff'], ['outline', 'Icon', '#f24e1e'], ['tube', 'Icon', '#000000']]); assert(!inside(r.items[1], 50, 50) && inside(r.items[1], 30, 30)); assert(!r.notes.some(t => /Clip/.test(t)), 'a page-sized clip is not worth a note');
});
await test('fill and stroke, order, heights', () => {
  const r = svg('<rect x="10" y="10" width="60" height="60" fill="red" stroke="blue" stroke-width="3"/><circle cx="50" cy="50" r="4"/><path d="M0 0h50" stroke="red" stroke-width=".2"/>'); assert.deepEqual(r.items.map(i => i.type), ['outline', 'outline', 'tube']); assert.deepEqual(r.items[0].stroke, { width: 3, material: r.materials[1].id, color: null, height: 3, below: false }); assert.deepEqual(r.items.map(i => i.surface.height), [22, 4, 1]); assert.equal(r.items[2].width, 0.5); assert.deepEqual(r.stats, { shapes: 3, skipped: 0, strokes: 1, loose: 0 }); assert.deepEqual(r.notes, []);
  const u = svg('<rect width="60" height="60" fill="red" stroke="blue" paint-order="stroke"/>').items; assert.equal(u.length, 1); assert.equal(u[0].stroke.below, true); const o = svg('<rect width="60" height="60"/>', { surface: { height: 9, bevel: 4, round: 0.5, fuse: 0, soft: 2 } }).items[0]; assert.deepEqual(o.surface, { height: 9, bevel: 4, round: 0.5, fuse: 0, soft: 2, follow: 1 });
});
await test('a stroke is tied to its shape only where that is faithful', () => {
  const both = 'fill="red" stroke="blue" stroke-width="4"', ring = 'M10 10H90V90H10ZM30 30V70H70V30Z', round = 'M50 20C70 20 80 40 50 60C20 40 30 20 50 20';
  // tied: it covers exactly what the line of its own would
  for (const [tag, more = ''] of [['<rect x="10" y="10" width="50" height="40" rx="6"'], ['<circle cx="50" cy="50" r="20"'], ['<polygon points="10,10 60,10 40,50"'], [`<path d="${ring}"`], [`<path d="${round}"`], ['<rect width="20" height="10"', 'transform="translate(40 30) rotate(30) scale(2)"'], ['<rect width="20" height="10"', 'transform="scale(-2 2) translate(-40 0)"'], ['<rect width="20" height="10"', 'transform="scale(4 2)" vector-effect="non-scaling-stroke"']]) {
    const r = svg(`${tag} ${both} ${more}/>`), it = r.items[0]; assert.equal(r.items.length, 1, tag + more); assert(it.stroke, tag); assert.deepEqual([r.stats.strokes, r.stats.loose], [1, 0]); assert.deepEqual(r.notes, []);
    const t = svg(`${tag} fill="none" stroke="blue" stroke-width="4" ${more}/>`).items[0], a = strokeItem(it), box = i => geom.itemCanvasBounds(i), p = box(a), q = box(t); assert.equal(t.type, 'tube'); assert.equal(a.width, t.width); assert.equal(a.surface.height, t.surface.height); for (const k in q) near(p[k], q[k], 0.06, tag + ' ' + k); let off = 0; for (let y = 0.5; y < 100; y += 1) for (let x = 0.5; x < 100; x += 1) if (inside(a, x, y) !== inside(t, x, y)) off++; assert(off <= 4, tag + more + ': ' + off + ' px differ');
  }
  // two items, with a note
  for (const [tag, more = '', types = 'outline tube'] of [['<path d="M10 10H60V50"'], [`<path d="M10 10H60V50ZM70 70h20v20"`], ['<polyline points="10,10 60,10 40,50"'], ['<rect width="20" height="10"', 'transform="scale(4 2)"'], ['<rect width="20" height="10"', 'transform="skewX(20)"'], ['<rect width="20" height="10"', 'stroke-dasharray="3 1"'], ['<path d="M10 10H60V60H10ZM40 40H90V90H40Z"'], ['<path d="M10 10H60V60H10ZM70 20H90Z"'], ['<path d="M10 10H60V50"', 'paint-order="stroke"', 'tube outline']]) {
    const r = svg(`${tag} ${both} ${more}/>`); assert.equal(r.items.map(i => i.type).join(' '), types, tag + more); assert(r.items.every(i => !i.stroke)); assert.deepEqual([r.stats.shapes, r.stats.strokes, r.stats.loose], [1, 0, 1]); assert.equal(r.notes.at(-1), 'One stroke became a line of its own, because it does not follow its shape exactly.');
  }
  // no fill: a line, and nothing to say about it. A stroke of the fill's colour, and one that shares a material with other colours, keep their colour
  const r = svg('<rect width="20" height="10" fill="none" stroke="red"/>'); assert.deepEqual([r.items[0].type, r.stats.strokes, r.stats.loose, r.notes.length], ['tube', 0, 0, 0]); const s = svg('<rect width="20" height="10" fill="red" stroke="red"/>'); assert.equal(s.materials.length, 1); assert.equal(s.items[0].stroke.material, s.items[0].material);
  const few = svg('<rect width="20" height="10" fill="#ff0000" stroke="#0000ff"/><rect width="20" height="10" fill="#00ff00" stroke="#0000f0"/>', { maxMaterials: 2 }); assert.equal(few.materials.length, 2); assert.deepEqual(few.items.map(i => strokeItem(i)).map(i => effective(few, i)), ['#0000ff', '#0000f0']);
});
const area = it => { let a = 0; for (let y = 0.25; y < 100; y += 0.5) for (let x = 0.25; x < 100; x += 0.5) if (inside(it, x, y)) a += 0.25; return a; };
await test('holes: nonzero becomes even-odd', () => {
  const ring = path('M10 10H90V90H10ZM30 30V70H70V30Z').items[0]; assert(!inside(ring, 50, 50) && inside(ring, 20, 20)); assert.equal(ring.paths.length, 2);
  const nest = path('M10 10H90V90H10ZM30 30H70V70H30Z').items[0]; assert(inside(nest, 50, 50)); assert.equal(nest.paths.length, 1, 'the inner loop is no edge'); samePts(nest, [[10, 10], [90, 10], [90, 90], [10, 90]]);
  const eo = path('M10 10H90V90H10ZM30 30H70V70H30Z', 'fill-rule="evenodd"').items[0]; assert(!inside(eo, 50, 50)); assert.equal(eo.paths.length, 2);
  const two = 'M10 10H60V60H10ZM40 40H90V90H40Z', u = path(two).items[0]; assert(inside(u, 50, 50) && inside(u, 20, 20) && inside(u, 80, 80) && !inside(u, 80, 20)); assert.equal(u.paths.length, 1); assert.equal(u.paths[0].nodes.length, 8); assert(!inside(path(two, 'fill-rule="evenodd"').items[0], 50, 50)); near(area(u), 4600, 1);
  const opp = path('M10 10H60V60H10ZM40 40V90H90V40Z').items[0]; assert(!inside(opp, 50, 50), 'windings that cancel leave a hole under both rules'); assert.equal(opp.paths.length, 2);
  const star = path('M50 5L79 95 3 39H97L21 95Z').items[0]; assert(inside(star, 50, 50)); assert.equal(star.paths[0].nodes.length, 10); assert(!inside(path('M50 5L79 95 3 39H97L21 95Z', 'fill-rule="evenodd"').items[0], 50, 50));
  const far = path('M10 10H20V20H10ZM30 30H40V40H30Z').items[0]; assert.equal(far.paths.length, 2);
});
await test('holes: repaired curves are the original curves', () => {
  const c = (x, y, r, s = 1) => `M${x - r} ${y}A${r} ${r} 0 1 ${s} ${x + r} ${y}A${r} ${r} 0 1 ${s} ${x - r} ${y}Z`, r = path(c(40, 50, 25) + c(65, 50, 20)).items[0]; assert.equal(r.paths.length, 1); assert(inside(r, 55, 50)); assert(r.paths[0].nodes.length <= 8); let worst = 0; for (const [x, y] of curve(r)) worst = Math.max(worst, Math.min(Math.abs(Math.hypot(x - 40, y - 50) - 25), Math.abs(Math.hypot(x - 65, y - 50) - 20))); console.log('     worst error ' + worst.toFixed(4) + ' px, ' + r.paths[0].nodes.length + ' nodes'); assert(worst < 0.01);
  // The same inside a big ring's hole and inside a big disc, with a counter punched through, and next to a separate loop that must stay exact.
  const mix = path(c(50, 50, 48) + c(50, 50, 40, 0) + c(40, 50, 15) + c(55, 50, 15) + c(48, 50, 3, 0)).items[0]; assert(inside(mix, 50, 5) && !inside(mix, 50, 15) && inside(mix, 47, 60) && inside(mix, 48, 50) && inside(mix, 30, 50)); assert.equal(mix.paths.length, 3);
  const deep = path(c(50, 50, 48) + c(40, 50, 15) + c(55, 50, 15)).items[0]; assert.equal(deep.paths.length, 1); assert(inside(deep, 47, 50) && inside(deep, 30, 50) && inside(deep, 50, 5));
  const bite = path(c(50, 50, 40) + c(40, 50, 15, 0) + c(60, 50, 15, 0)).items[0]; assert(inside(bite, 50, 50), 'two holes over each other: winding -1'); assert(!inside(bite, 30, 50) && !inside(bite, 70, 50) && inside(bite, 50, 85));
  for (const [d, a] of [['M10 10H50V90H10ZM50 10H90V90H50Z', 6400], ['M10 10H50V90H10ZM10 10H50V90H10Z', 3200], ['M10 10H60V90H10ZM10 10H40V50H10Z', 4000], ['M10 10H60V60H10ZM30 10H90V60H30Z', 4000]]) { const it = path(d).items[0]; near(area(it), a, a * 0.004, d); }
  const pinned = path(c(50, 50, 40) + c(30, 50, 20, 0)).items[0]; assert(!inside(pinned, 30, 50) && inside(pinned, 70, 50), 'a hole that touches the rim');
});
await test('random overlapping loops match the nonzero rule', () => {
  let s = 99; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; let wrong = 0, total = 0, states = 0, far = 0;
  for (let k = 0; k < 60; k++) {
    let d = ''; for (let j = 0, m = 2 + k % 5; j < m; j++) { const p = () => (5 + rnd() * 90).toFixed(2) + ' ' + (5 + rnd() * 90).toFixed(2); d += k % 3 ? `M${p()}C${p()} ${p()} ${p()}S${p()} ${p()}Q${p()} ${p()}Z` : `M${p()}L${p()} ${p()} ${p()}Z`; }
    const nz = path(d), eo = path(d, 'fill-rule="evenodd"').items[0], it = nz.items[0], P = geom.itemPolygons(eo, 0.02), Q = { polys: P.polys, rule: 'nonzero' }; if (nz.notes.length) states++;
    for (let i = 0; i < 400; i++) { const x = rnd() * 100, y = rnd() * 100; total++; if (geom.pointInPolys(Q, x - eo.x, y - eo.y) !== inside(it, x, y)) { wrong++; for (const p of [[0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]]) if (geom.pointInPolys(Q, x + p[0] - eo.x, y + p[1] - eo.y) === inside(it, x, y)) { far--; break; } far++; } }
  }
  console.log(`     ${wrong} of ${total} points differ, ${far} of them more than 0.12 px from an edge, ${states} of 60 could not be joined`); assert(wrong <= total * 0.001); assert.equal(far, 0); assert.equal(states, 0);
});
await test('materials: one per colour', () => {
  const r = svg('<rect width="9" height="9" fill="#d21f1f"/><rect width="9" height="9" fill="blue" stroke="#D21F1F"/><rect width="9" height="9" fill="rgb(0,0,255)"/><rect width="9" height="9" fill="#e01010"/>'); assert.deepEqual(r.materials.map(m => m.name), ['Red #d21f1f', 'Blue', 'Red #e01010']); assert.deepEqual(r.items.map(i => r.materials.findIndex(m => m.id === i.material)), [0, 1, 1, 2]); assert.equal(r.items[1].stroke.material, r.materials[0].id); assert.equal(r.items[1].stroke.color, null); assert(r.items.every(i => i.color === null)); assert(r.materials.every(m => m.kind === 'clay' && m.rough === MATERIAL_PRESETS.clay.rough)); assert.equal(new Set(r.materials.map(m => m.id)).size, 3);
  assert.equal(svg('<rect width="9" height="9" fill="blue"/>', { materials: [{ name: 'Blue' }], kind: 'shiny' }).materials[0].name, 'Blue #0000ff');
});
await test('materials: more colours than allowed', () => {
  const want = [], body = Array.from({ length: 300 }, (_, i) => { const c = '#' + (i * 55555 % 16777216).toString(16).padStart(6, '0'); want.push(c); return `<rect x="${i % 20}" width="${5 + i % 7}" height="5" fill="${c}"/>`; }).join(''); let r = svg(body); assert.equal(r.materials.length, 48); assert.deepEqual(r.items.map(i => effective(r, i)), want); assert(/^300 colours share 48 materials/.test(r.notes[0])); assert.equal(new Set(r.items.map(i => i.material)).size, 48); assert.equal(new Set(r.materials.map(m => m.name)).size, 48);
  r = svg(body, { maxMaterials: 5 }); assert.equal(r.materials.length, 5); assert.deepEqual(r.items.map(i => effective(r, i)), want);
});
await test('fitting the canvas', () => {
  for (const [w, h, head] of [[1280, 720, 'viewBox="-50 -20 200 100"'], [500, 900, 'viewBox="-50 -20 200 100" width="10cm"'], [1280, 720, '']]) {
    const r = parse(`<svg ${head}><rect x="-50" y="-20" width="200" height="100" stroke="red" stroke-width="2"/></svg>`, { canvas: { w, h }, fit: 'fit' }), it = r.items[0], b = geom.itemCanvasBounds({ ...it, stroke: null }), pad = Math.min(w, h) * 0.04; assert(b.x0 >= pad - 0.01 && b.y0 >= pad - 0.01 && b.x1 <= w - pad + 0.01 && b.y1 <= h - pad + 0.01); near((b.x0 + b.x1) / 2, w / 2, 0.01); near((b.y0 + b.y1) / 2, h / 2, 0.01); near((b.x1 - b.x0) / (b.y1 - b.y0), 2, 1e-3); near(it.stroke.width, (b.x1 - b.x0) / 100, 0.01); assert(Math.abs(b.x0 - pad) < 0.01 || Math.abs(b.y0 - pad) < 0.01);
  }
  const a = parse('<svg viewBox="0 0 40 20"><rect width="40" height="20"/></svg>', { canvas: { w: 200, h: 100 } }).items[0]; samePts(a, [[80, 40], [120, 40], [120, 60], [80, 60]]); near(parse('<svg width="1in" height="72pt"><rect width="4" height="4"/></svg>').size.h, 96);
});
await test('malformed input', () => {
  for (const t of ['', 'hello', '<html><body/></html>', '{"a":1}', null, undefined, 42, '<', '<svg', '<!DOCTYPE', '<svg></svg>', '<svg><rect/></svg>', '<svg><path d="garbage"/></svg>', '<svg><path d="M0 0"/><path d="M5 5L5 5Z"/><path d="M0 0L10 10L20 20Z"/></svg>', '<svg viewBox="0 0 0 0"><circle r="-4"/></svg>', '<svg><path d="M1e999 0L5 5 0 9z"/></svg>', '\x1f\x8b', '<svg>'.repeat(3000)]) assert.throws(() => parseSVG(t, { canvas: C }), e => e.constructor === Error && /^[A-Z].*\.$/.test(e.message), String(t).slice(0, 40));
  assert.throws(() => svg('<text>a</text>'), /convert text to outlines/); const r = svg('<rect width="nan" height="5"/></nope><rect width=9 height=\'9\' __proto__="x" constructor="y" fill=red><circle r="5" fill="url(#__proto__)"/><g transform="rubbish(1)"><rect width="9" height="9"/></g>'); assert.equal(r.stats.skipped, 1); assert.equal(r.items.length, 1, 'children of a shape are not drawn');
  const good = `<svg ${V}><style>.a{fill:red}</style><g><path class="a" d="M10 10C20 20 30 0 40 10L20 50Z" stroke="blue"/><use href="#q"/></g><circle id="q" r="5"/></svg>`; for (let i = 0; i < good.length; i++) for (const t of [good.slice(0, i), good.slice(0, i) + good.slice(i + 1), good.slice(0, i) + '<"' + good.slice(i)]) try { parseSVG(t, { canvas: C }); } catch (e) { assert.equal(e.constructor, Error, e.stack); }
  assert.throws(() => svg('<rect width="5" height="5"/>'.repeat(5001)), /too many shapes for clayCraft \(5001\)\. Simplify it first\./); const ns = parse('<ns0:svg xmlns:ns0="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><ns0:rect width="9" height="9"/></ns0:svg>'); assert.equal(ns.items.length, 1);
});
await test('large files are quick', () => {
  let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647 - 0.5, time = (what, t, ok) => { const t0 = performance.now(); let r = null, err = ''; try { r = parseSVG(t, { canvas: { w: 1280, h: 720 } }); } catch (e) { err = e.message; } const ms = performance.now() - t0; console.log(`     ${what}: ${(t.length / 1e6).toFixed(1)} MB in ${Math.round(ms)} ms${err ? ': ' + err : ', ' + r.items.reduce((a, i) => a + i.paths.reduce((b, p) => b + p.nodes.length, 0), 0) + ' nodes'}${r && r.notes.length ? '. ' + r.notes.join(' ') : ''}`); assert(ms < (ok || 1000 * t.length / 1e6)); return r; };
  let d = ''; for (let i = 0; i < 90000; i++) { const a = i / 90000 * 2 * Math.PI, r = 400 + 20 * Math.sin(a * 900); d += (i ? 'L' : 'M') + (500 + r * Math.cos(a)).toFixed(12) + ' ' + (500 + r * Math.sin(a)).toFixed(12); } assert(time('one detailed outline', `<svg viewBox="0 0 1000 1000"><path d="${d}Z"/></svg>`).items.length);
  d = 'M500 500'; while (d.length < 3e6) d += `c${(rnd() * 9).toFixed(5)} ${(rnd() * 9).toFixed(5)} ${(rnd() * 9).toFixed(5)} ${(rnd() * 9).toFixed(5)} ${(rnd() * 9).toFixed(5)} ${(rnd() * 9).toFixed(5)}`; time('a scribble as a line', `<svg viewBox="0 0 1000 1000"><path fill="none" stroke="red" d="${d}"/></svg>`); time('the scribble filled', `<svg viewBox="0 0 1000 1000"><path d="${d}"/></svg>`, 12000);
  d = 'M0 0'; for (let i = 0; i < 20000; i++) d += `L${(500 + rnd() * 1000).toFixed(1)} ${(500 + rnd() * 1000).toFixed(1)}`; time('20,000 edges that all cross', `<svg viewBox="0 0 1000 1000"><path d="${d}Z"/></svg>`, 12000);
  time('no numbers end', `<svg><path d="M${'1'.repeat(3e6)}"/></svg>`); time('open quotes', '<svg><g a="' + '<g a='.repeat(6e5), 3000); time('many brackets', '<svg><style>' + '.a{'.repeat(1e6) + '</style></svg>'); time('entities', '<svg><g id="' + '&#'.repeat(1e6) + '"/></svg>'); time('4,900 shapes', `<svg viewBox="0 0 1000 1000">${Array.from({ length: 4900 }, (_, i) => `<circle cx="${i % 70 * 14}" cy="${(i / 70 | 0) * 14}" r="6" fill="#${(i * 3401).toString(16).padStart(6, '0')}"/>`).join('')}</svg>`, 6000);
});
await test('io.importSVG and dropping a file', async () => {
  const on = {}, said = []; globalThis.window = { addEventListener: (k, f) => { on[k] = f; } }; globalThis.location = { search: '?manual' }; const app = { store: createStore(newDoc()), status: (t, k) => said.push([t, k]) }; app.cmd = createCommands(app); const D = app.store, io = await init(app), before = D.doc, text = `<svg ${V}><title>Hat</title><rect width="9" height="9" fill="red" stroke="blue"/></svg>`;
  const r = await io.importSVG(new File([text], 'logo.svg')); assert.equal(r.items.length, 1); assert(r.items[0].stroke); assert.deepEqual(said.pop(), ['Imported logo.svg: 1 shape, 2 materials.', 'info']); const l = D.doc.layers[1]; assert.equal(l.name, 'logo'); assert.deepEqual(l.items, r.items); assert.equal(D.doc.materials.length, before.materials.length + 2); D.undo(); assert.equal(JSON.stringify(D.doc), JSON.stringify(before), 'one undo step');
  await io.importSVG(text); assert.equal(D.doc.layers[1].name, 'Hat'); assert.equal(await io.importSVG('nope'), null); assert.deepEqual(said.pop(), ['Could not import the SVG: This is not an SVG file.', 'error']); assert.equal(await io.importSVG(null), null);
  const count = D.doc.layers.length; on.drop({ preventDefault() {}, dataTransfer: { types: ['Files'], files: [new File([text], 'A.SVG', { type: 'image/svg+xml' })] } }); await new Promise(ok => setTimeout(ok, 50)); assert.equal(D.doc.layers.length, count + 1); assert.equal(D.doc.reference.image, null);
});

console.log(`svg: ${n} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
