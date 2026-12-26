// SVG text -> clayCraft items and materials. Pure: no DOM, no store, runs in node. The file may come from anywhere, so it is only ever
// scanned by hand (nothing in it is run, nothing it points to is loaded) and every kind of work has a ceiling.
// Three stages: read the XML into a tree; walk the tree into flat shapes (subpaths in user space, a matrix, resolved colours); turn each
// shape into items in canvas space. A subpath is { x, y, closed, s } where s holds 7 numbers per segment: 1 for a line, x1, y1, x2, y2, x, y.
import { newItem, newMaterial, DEFAULT_SURFACE, MATERIAL_KINDS } from '../core/doc.js';
import { pathBounds, splitSegment, simplifyPath, simplify } from '../geom/path.js';
import { rawSamples, segPoint, isStraight } from '../geom/bezier.js';
import { unionLoops, loopArea } from '../geom/union.js';

const MAX = { chars: 128e6, items: 5000, nodes: 400000, visits: 200000, nest: 500, walk: 600, rules: 5000 };
const KAPPA = 0.5522847498307936, RAD = Math.PI / 180;
const dict = () => Object.create(null);
const tooMany = (n, what = 'shapes') => new Error(`The SVG has too many ${what} for clayCraft (${n}). Simplify it first.`);
const plural = (n, one, many) => n === 1 ? one : many.replace('#', n);

// ---- XML ----
const NAMED = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const decode = s => s.includes('&') ? s.replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{1,8});/gi, (all, e) => {
  if (e[0] !== '#') return NAMED[e] || all; const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
}) : s;

/** A tolerant reader: returns the root element { tag, a (attributes), kids, text }, or null. Text is kept for style and title only. */
function readXML(src) {
  const n = src.length, top = { tag: '', a: dict(), kids: [], text: '' }, stack = [top]; let i = 0;
  const ws = c => c <= 32, nameEnd = c => c <= 32 || c === 47 || c === 62 || c === 61;     // / > =
  const words = s => { const t = stack[stack.length - 1], g = t.tag.slice(t.tag.indexOf(':') + 1); if (g === 'style' || g === 'title') t.text += s; };
  while (i < n) {
    const lt = src.indexOf('<', i); if (lt < 0) break; if (lt > i) words(decode(src.slice(i, lt))); i = lt + 1;
    const c = src.charCodeAt(i);
    if (c === 33) { // <!
      if (src.startsWith('!--', i)) { const e = src.indexOf('-->', i + 3); i = e < 0 ? n : e + 3; }
      else if (src.startsWith('![CDATA[', i)) { const e = src.indexOf(']]>', i), to = e < 0 ? n : e; words(src.slice(i + 8, to)); i = e < 0 ? n : e + 3; }
      else for (let q = 0, deep = 0; i < n; i++) { // DOCTYPE, which may hold a [ ] block of its own (Illustrator)
        const d = src.charCodeAt(i); if (q) { if (d === q) q = 0; } else if (d === 34 || d === 39) q = d; else if (d === 91) deep++; else if (d === 93) deep--; else if (d === 62 && deep <= 0) { i++; break; }
      }
      continue;
    }
    if (c === 63) { const e = src.indexOf('?>', i); i = e < 0 ? n : e + 2; continue; }
    if (c === 47) { // a closing tag closes everything up to its opening one; one that was never opened is ignored
      let e = src.indexOf('>', i); if (e < 0) e = n; const name = src.slice(i + 1, e).trim(); i = e + 1;
      for (let k = stack.length - 1; k > 0; k--) if (stack[k].tag === name) { stack.length = k; break; }
      continue;
    }
    let e = i; while (e < n && !nameEnd(src.charCodeAt(e))) e++; if (e === i) continue;     // a lone "<"
    const el = { tag: src.slice(i, e), a: dict(), kids: [], text: '' }; i = e; let shut = false;
    while (i < n) {
      while (i < n && ws(src.charCodeAt(i))) i++; const d = src.charCodeAt(i);
      if (d === 62) { i++; break; } if (d === 47) { i++; shut = src.charCodeAt(i) === 62; continue; } if (d === 61 || !(i < n)) { i++; continue; }
      if (d === 60) break;                                                                  // the tag was never finished
      let k = i; while (k < n && !nameEnd(src.charCodeAt(k))) k++; const key = src.slice(i, k); i = k; while (i < n && ws(src.charCodeAt(i))) i++;
      if (src.charCodeAt(i) !== 61) { el.a[key] = ''; continue; } i++; while (i < n && ws(src.charCodeAt(i))) i++;
      const q = src.charCodeAt(i); let to;
      if (q === 34 || q === 39) { to = src.indexOf(src[i], i + 1); if (to < 0) to = n; el.a[key] = decode(src.slice(i + 1, to)); i = to + 1; }
      else { to = i; while (to < n && !ws(src.charCodeAt(to)) && src.charCodeAt(to) !== 62) to++; el.a[key] = decode(src.slice(i, to)); i = to; }
    }
    stack[stack.length - 1].kids.push(el);
    if (!shut) { stack.push(el); if (stack.length > MAX.nest) throw new Error('The SVG is nested too deeply to be read.'); }
  }
  return top.kids[0] || null;
}

// ---- numbers ----
/** Reads numbers and letters off a string of numbers, however tightly they are packed ("1.5.5", "-.5-.5", "1e-3"). */
class Scan {
  constructor(s) { this.s = s; this.i = 0; }
  skip() { const s = this.s; for (let c; (c = s.charCodeAt(this.i)) <= 32 || c === 44; ) this.i++; }
  /** The next number, or NaN (and the position stays) when there is none. */
  num() {
    this.skip(); const s = this.s, from = this.i; let i = from, c = s.charCodeAt(i), digits = 0;
    if (c === 43 || c === 45) c = s.charCodeAt(++i);
    while (c >= 48 && c <= 57) { digits++; c = s.charCodeAt(++i); }
    if (c === 46) { c = s.charCodeAt(++i); while (c >= 48 && c <= 57) { digits++; c = s.charCodeAt(++i); } }
    if (!digits) return NaN;
    if (c === 101 || c === 69) { let k = i + 1, d = s.charCodeAt(k); if (d === 43 || d === 45) d = s.charCodeAt(++k); if (d >= 48 && d <= 57) { while (d >= 48 && d <= 57) d = s.charCodeAt(++k); i = k; } }
    this.i = i; return +s.slice(from, i);
  }
  flag() { this.skip(); const c = this.s.charCodeAt(this.i); if (c !== 48 && c !== 49) return NaN; this.i++; return c - 48; }
}
const UNIT = { '': 1, px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96, q: 96 / 101.6, em: 16, rem: 16, ex: 8, ch: 8 };
/** A length in user units; `full` is what 100% stands for. NaN when it is not a length. */
function length(v, full = NaN) {
  if (v == null) return NaN; const S = new Scan(String(v).slice(0, 80)), n = S.num(), u = S.s.slice(S.i).trim().toLowerCase();
  return u === '%' ? n * full / 100 : u in UNIT ? n * UNIT[u] : NaN;
}

// ---- matrices: [a, b, c, d, e, f] as in canvas ----
const mul = (m, k) => [m[0] * k[0] + m[2] * k[1], m[1] * k[0] + m[3] * k[1], m[0] * k[2] + m[2] * k[3], m[1] * k[2] + m[3] * k[3], m[0] * k[4] + m[2] * k[5] + m[4], m[1] * k[4] + m[3] * k[5] + m[5]];
const ONE = [1, 0, 0, 1, 0, 0], shift = (x, y) => [1, 0, 0, 1, x, y];
/** A transform list as one matrix. A list that cannot be read counts as no transform, as in a browser. */
function transform(v) {
  let m = ONE; const S = new Scan(v);
  for (;;) {
    S.skip(); if (S.i >= v.length || v.startsWith('none', S.i)) return m; const open = v.indexOf('(', S.i); if (open < 0) return ONE;
    const name = v.slice(S.i, open).trim(), p = []; S.i = open + 1;
    for (;;) { const n = S.num(); if (n !== n) break; const u = /^(deg|px|rad|turn|grad)/.exec(v.slice(S.i, S.i + 4)); if (u) S.i += u[0].length; p.push(u && u[0] === 'rad' ? n / RAD : u && u[0] === 'turn' ? n * 360 : n); if (p.length > 6) return ONE; }
    S.skip(); if (v[S.i] !== ')' || !p.length || !p.every(isFinite)) return ONE; S.i++;
    const a = p[0] * RAD, c = Math.cos(a), s = Math.sin(a); let k;
    if (name === 'matrix' && p.length === 6) k = p; else if (name === 'translate') k = shift(p[0], p[1] || 0); else if (name === 'translateX') k = shift(p[0], 0); else if (name === 'translateY') k = shift(0, p[0]);
    else if (name === 'scale') k = [p[0], 0, 0, p[1] ?? p[0], 0, 0]; else if (name === 'scaleX') k = [p[0], 0, 0, 1, 0, 0]; else if (name === 'scaleY') k = [1, 0, 0, p[0], 0, 0];
    else if (name === 'rotate') k = p.length > 2 ? mul(mul(shift(p[1], p[2]), [c, s, -s, c, 0, 0]), shift(-p[1], -p[2])) : [c, s, -s, c, 0, 0];
    else if (name === 'skewX') k = [1, 0, Math.tan(a), 1, 0, 0]; else if (name === 'skewY') k = [1, Math.tan(a), 0, 1, 0, 0]; else return ONE;
    m = mul(m, k);
  }
}
function viewBox(v) { if (!v) return null; const S = new Scan(v), b = [S.num(), S.num(), S.num(), S.num()]; return b.every(isFinite) && b[2] > 0 && b[3] > 0 ? { x: b[0], y: b[1], w: b[2], h: b[3] } : null; }
/** Maps a viewBox into the box w x h at the origin (preserveAspectRatio; the default is to fit and centre). */
function viewMatrix(b, w, h, par = '') {
  let sx = w / b.w, sy = h / b.h; const at = /x(Min|Mid|Max)Y(Min|Mid|Max)/.exec(par), f = s => s === 'Min' ? 0 : s === 'Max' ? 1 : 0.5;
  if (!/none/.test(par)) sx = sy = /slice/.test(par) ? Math.max(sx, sy) : Math.min(sx, sy);
  return [sx, 0, 0, sy, (w - b.w * sx) * f(at && at[1]) - b.x * sx, (h - b.h * sy) * f(at && at[2]) - b.y * sy];
}

// ---- colours ----
const NAMES = new Map(('aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff '
  + 'darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff '
  + 'firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd '
  + 'lightblue add8e6 lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 '
  + 'magenta ff00ff maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 '
  + 'palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 '
  + 'tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32').split(' ').flatMap((w, i, all) => i & 1 ? [] : [[w, '#' + all[i + 1]]]));
export const colourNames = NAMES;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, toHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''), fromHex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

/** '#rrggbb' and alpha as { hex, a }, or null when it is not a colour. */
export function parseColour(v) {
  v = String(v).trim().toLowerCase(); if (v.length > 120) return null;
  if (NAMES.has(v)) return { hex: NAMES.get(v), a: 1 }; if (v === 'transparent') return { hex: '#000000', a: 0 };
  if (v[0] === '#') {
    if (!/^#[0-9a-f]+$/.test(v)) return null; if (v.length === 4 || v.length === 5) v = '#' + [...v.slice(1)].map(c => c + c).join('');
    return v.length === 7 ? { hex: v, a: 1 } : v.length === 9 ? { hex: v.slice(0, 7), a: parseInt(v.slice(7), 16) / 255 } : null;
  }
  const m = /^(rgba?|hsla?|color)\(([^()]*)\)$/.exec(v); if (!m) return null; let list = m[2].split(/[\s,/]+/).filter(Boolean);
  if (m[1] === 'color') { if (list.shift() !== 'srgb') return null; list = list.map((s, i) => i < 3 && !s.endsWith('%') ? parseFloat(s) * 100 + '%' : s); }     // other spaces always come with a plain colour before them
  if (list.length !== 3 && list.length !== 4) return null; const n = list.map(parseFloat); if (!n.every(isFinite)) return null;
  const a = list.length > 3 ? clamp(list[3].endsWith('%') ? n[3] / 100 : n[3], 0, 1) : 1;
  if (m[1][0] !== 'h') return { hex: toHex(n.slice(0, 3).map((x, i) => list[i].endsWith('%') ? x * 255 / 100 : x)), a };
  const h = n[0] * (list[0].endsWith('turn') ? 360 : list[0].endsWith('grad') ? 0.9 : list[0].endsWith('rad') ? 1 / RAD : 1), s = clamp(n[1] / 100, 0, 1), l = clamp(n[2] / 100, 0, 1), q = s * Math.min(l, 1 - l);
  return { hex: toHex([0, 8, 4].map(k => { const t = (((k + h / 30) % 12) + 12) % 12; return 255 * (l - q * Math.max(-1, Math.min(t - 3, 9 - t, 1))); })), a };
}
/** fill and stroke values: { k: 'none' | 'colour' | 'current' | 'url', ... }, or null when it cannot be read. */
function parsePaint(v) {
  const t = v.trim(), l = t.slice(0, 16).toLowerCase(); if (l === 'none') return { k: 'none' }; if (l === 'currentcolor') return { k: 'current' };
  if (l.startsWith('url(')) { const e = t.indexOf(')'); if (e < 0) return null; const id = t.slice(4, e).trim().replace(/^["']|["']$/g, ''), rest = t.slice(e + 1).trim(); return { k: 'url', id: id[0] === '#' ? id.slice(1) : '', back: rest ? parsePaint(rest) : null }; }
  if (l.startsWith('var(')) { const c = t.indexOf(','), e = t.lastIndexOf(')'); return c > 0 && e > c ? parsePaint(t.slice(c + 1, e)) : null; }     // the fallback of a variable, which is what Figma writes
  const c = parseColour(t); return c ? { k: 'colour', ...c } : null;
}

const HUES = [[14, 'red'], [41, 'orange'], [66, 'yellow'], [85, 'yellow green'], [158, 'green'], [184, 'teal'], [197, 'cyan'], [252, 'blue'], [288, 'purple'], [322, 'magenta'], [345, 'pink'], [361, 'red']];
/** A colour in words: "Red", "Dark teal", "Pale orange", "Greyish blue". */
export function colourName(hex) {
  const [r, g, b] = fromHex(hex).map(v => v / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2, cap = s => s[0].toUpperCase() + s.slice(1);
  if (l < 0.05) return 'Black'; if (d < 0.05 || (d < 0.09 && l < 0.85 && l > 0.15)) return l < 0.1 ? 'Black' : l < 0.35 ? 'Dark grey' : l < 0.65 ? 'Grey' : l < 0.94 ? 'Light grey' : l > 0.985 ? 'White' : 'Off-white';
  const h = ((hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360, s = d / (1 - Math.abs(2 * l - 1)); let name = HUES.find(x => h < x[0])[1], dark = 0.25;
  if (h >= 10 && h < 48 && l < 0.42 && !(s > 0.9 && l > 0.36)) { name = 'brown'; dark = 0.17; }
  else if (name === 'red' && l > 0.72) name = 'pink'; else if (name === 'teal' && l > 0.45) name = 'turquoise'; else if (name === 'magenta' && l < 0.42) name = 'purple';
  const tone = l < dark ? 'dark ' : l > 0.8 ? 'pale ' : l > 0.65 && name !== 'pink' ? 'light ' : '', dull = s < 0.3 && name !== 'brown' ? 'greyish ' : '';
  return cap(tone + dull + name);
}

// ---- styles ----
const PROPS = new Set(['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-dasharray', 'fill-rule', 'opacity', 'fill-opacity', 'stroke-opacity', 'display', 'visibility', 'color', 'stop-color', 'stop-opacity', 'paint-order', 'vector-effect', 'clip-path', 'mask', 'filter', 'transform']);
/** "a: b; c: d !important" -> [[name, value, important]], only the properties that matter here. */
function declarations(t) {
  const out = []; let from = 0, colon = -1, q = 0, deep = 0;
  for (let i = 0; i <= t.length; i++) {
    const c = i < t.length ? t.charCodeAt(i) : 59; if (q && i < t.length) { if (c === q) q = 0; continue; }
    if (c === 34 || c === 39) q = c; else if (c === 40) deep++; else if (c === 41) deep--; else if (c === 58 && colon < 0) colon = i;
    else if (c === 59 && (deep <= 0 || i === t.length)) {
      if (colon > 0) { const name = t.slice(from, colon).trim().toLowerCase(); if (PROPS.has(name)) { let v = t.slice(colon + 1, i).trim(); const bang = v.lastIndexOf('!'), hard = bang >= 0 && v.slice(bang + 1).trim().toLowerCase() === 'important'; if (hard) v = v.slice(0, bang).trim(); out.push([name, v, hard]); } }
      from = i + 1; colon = -1; deep = 0;
    }
  }
  return out;
}
/** Style sheets: only simple selectors (tag, .class, #id and those run together); the rest, and @rules, are passed over. */
function readCSS(t, sheet) {
  let i = 0, clean = ''; for (;;) { const a = t.indexOf('/*', i); if (a < 0) { clean += t.slice(i); break; } clean += t.slice(i, a) + ' '; const b = t.indexOf('*/', a + 2); if (b < 0) break; i = b + 2; }
  t = clean.replace(/<!--|-->/g, ' '); i = 0;
  while (i < t.length) {
    while (t.charCodeAt(i) <= 32) i++; if (i >= t.length) break;
    if (t[i] === '@') { // skip the statement, or the whole block with everything in it
      let deep = 0; for (; i < t.length; i++) { const c = t[i]; if (c === ';' && !deep) { i++; break; } if (c === '{') deep++; else if (c === '}' && --deep <= 0) { i++; break; } } continue;
    }
    const a = t.indexOf('{', i); if (a < 0) break; let b = t.indexOf('}', a); if (b < 0) b = t.length; const d = declarations(t.slice(a + 1, b));
    if (d.length) for (const raw of t.slice(i, a).split(',')) {
      const s = raw.trim(); if (!s || s.length > 300 || /[\s>+~:[\]()"'\\]/.test(s) || sheet.count >= MAX.rules) continue;
      const parts = s.match(/[.#]?[^.#]+/g) || [], r = { tag: '', id: '', cls: [], d, order: sheet.count++, rank: 0 }; if (parts.join('') !== s) continue;
      for (const p of parts) if (p[0] === '.') r.cls.push(p.slice(1)); else if (p[0] === '#') r.id = p.slice(1); else r.tag = p === '*' ? '' : p.slice(p.indexOf('|') + 1);
      r.rank = (r.id ? 1e6 : 0) + r.cls.length * 1e3 + (r.tag ? 1 : 0); const key = r.id ? '#' + r.id : r.cls.length ? '.' + r.cls[0] : r.tag || '*'; if (!sheet.by.has(key)) sheet.by.set(key, []); sheet.by.get(key).push(r);
    }
    i = b + 1;
  }
}
const START = { fill: { k: 'colour', hex: '#000000', a: 1 }, stroke: { k: 'none' }, width: 1, cap: 'butt', dash: false, rule: 'nonzero', fillA: 1, strokeA: 1, vis: true, color: { hex: '#000000', a: 1 }, under: false, op: 1 };
const alpha = v => { const n = parseFloat(v); return isFinite(n) ? clamp(v.trim().endsWith('%') ? n / 100 : n, 0, 1) : null; };
const KEY = { fill: 'fill', stroke: 'stroke', 'stroke-width': 'width', 'stroke-linecap': 'cap', 'stroke-dasharray': 'dash', 'fill-rule': 'rule', 'fill-opacity': 'fillA', 'stroke-opacity': 'strokeA', visibility: 'vis', color: 'color', 'paint-order': 'under' };
/** What a value means, or null when it is not valid: an invalid one leaves what was there before, as in CSS (Figma relies on that). */
function readValue(name, v, diag) {
  switch (name) {
    case 'fill': case 'stroke': return parsePaint(v);
    case 'stroke-width': { const n = length(v, diag); return n >= 0 ? n : null; }
    case 'stroke-linecap': return ['butt', 'round', 'square'].includes(v) ? v : null;
    case 'stroke-dasharray': return v !== 'none' && /[1-9]/.test(v);
    case 'fill-rule': return v === 'evenodd' || v === 'nonzero' ? v : null;
    case 'fill-opacity': case 'stroke-opacity': return alpha(v);
    case 'visibility': return v === 'visible';
    case 'color': return parseColour(v);
    case 'paint-order': { const s = v.indexOf('stroke'), f = v.indexOf('fill'); return s >= 0 && (f < 0 || s < f); }
  }
  return null;
}

// ---- geometry in user space ----
const P2 = Math.PI * 2;
/** Collects the subpaths of one shape. */
class Pen {
  constructor() { this.subs = []; this.cur = null; this.x = 0; this.y = 0; this.sx = 0; this.sy = 0; this.n = 0; }
  move(x, y) { this.cur = null; this.x = this.sx = x; this.y = this.sy = y; }
  seg(line, x1, y1, x2, y2, x, y) {
    if (!this.cur) { this.cur = { x: this.x, y: this.y, closed: false, s: [] }; this.subs.push(this.cur); }     // also after Z, which leaves the pen where the subpath began
    this.cur.s.push(line, x1, y1, x2, y2, x, y); this.x = x; this.y = y; if (++this.n > MAX.nodes) throw tooMany('over ' + MAX.nodes, 'points');
  }
  line(x, y) { this.seg(1, this.x, this.y, x, y, x, y); }
  cubic(a, b, c, d, x, y) { this.seg(0, a, b, c, d, x, y); }
  quad(a, b, x, y) { this.seg(0, this.x + (a - this.x) * 2 / 3, this.y + (b - this.y) * 2 / 3, x + (a - x) * 2 / 3, y + (b - y) * 2 / 3, x, y); }
  close() { if (this.cur) this.cur.closed = true; this.cur = null; this.x = this.sx; this.y = this.sy; }
  /** An elliptical arc as cubics of at most a quarter turn each (within 0.03% of the radius). */
  arc(rx, ry, turn, large, sweep, x, y) {
    const x0 = this.x, y0 = this.y; rx = Math.abs(rx); ry = Math.abs(ry); if (x0 === x && y0 === y) return; if (!(rx > 0 && ry > 0)) return this.line(x, y);
    const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), dx = (x0 - x) / 2, dy = (y0 - y) / 2, u = c * dx + s * dy, v = c * dy - s * dx, over = (u / rx) ** 2 + (v / ry) ** 2;
    if (over > 1) { rx *= Math.sqrt(over); ry *= Math.sqrt(over); }                                                                 // too small to reach: grown until it does
    const q = (u / rx) ** 2 + (v / ry) ** 2, k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, 1 / q - 1)), cu = k * rx * v / ry, cv = -k * ry * u / rx, cx = c * cu - s * cv + (x0 + x) / 2, cy = s * cu + c * cv + (y0 + y) / 2;
    const a0 = Math.atan2((v - cv) / ry, (u - cu) / rx); let da = Math.atan2((-v - cv) / ry, (-u - cu) / rx) - a0; if (sweep && da < 0) da += P2; else if (!sweep && da > 0) da -= P2;
    const n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-9)), h = da / n, g = 4 / 3 * Math.tan(h / 4), at = (p, w) => [cx + c * rx * p - s * ry * w, cy + s * rx * p + c * ry * w];
    for (let i = 0; i < n; i++) { const a = a0 + h * i, b = a + h, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), e = i === n - 1 ? [x, y] : at(cb, sb); this.cubic(...at(ca - g * sa, sa + g * ca), ...at(cb + g * sb, sb - g * cb), ...e); }
  }
}
/** Path data. After an error everything up to it is kept, as browsers do. Returns { subs, bad }. */
function readPath(d) {
  const S = new Scan(d), P = new Pen(), n = d.length; let cmd = 0, qx = 0, qy = 0, last = 0, bad = false;     // (qx, qy): the control point S and T mirror; last: 1 after a cubic, 2 after a quadratic
  const num = () => { const v = S.num(); if (!isFinite(v)) bad = true; return v; };
  for (;;) {
    S.skip(); if (S.i >= n) break; const c = d.charCodeAt(S.i);
    if ((c | 32) >= 97 && (c | 32) <= 122) { cmd = c; S.i++; } else if (!cmd || (cmd | 32) === 122) { bad = true; break; }     // numbers without a command
    const rel = cmd >= 97, u = cmd | 32, ox = rel ? P.x : 0, oy = rel ? P.y : 0; if (!P.subs.length && !P.started && u !== 109) { bad = true; break; }
    let k = 0;
    if (u === 122) P.close();
    else if (u === 109) { const x = num() + ox, y = num() + oy; if (bad) break; P.move(x, y); P.started = true; cmd = rel ? 108 : 76; }              // more pairs after a move are lines
    else if (u === 108) { const x = num() + ox, y = num() + oy; if (bad) break; P.line(x, y); }
    else if (u === 104) { const x = num() + ox; if (bad) break; P.line(x, P.y); }
    else if (u === 118) { const y = num() + oy; if (bad) break; P.line(P.x, y); }
    else if (u === 99 || u === 115) {
      const s = u === 115, a = s ? (last === 1 ? 2 * P.x - qx : P.x) : num() + ox, b = s ? (last === 1 ? 2 * P.y - qy : P.y) : num() + oy, x2 = num() + ox, y2 = num() + oy, x = num() + ox, y = num() + oy; if (bad) break;
      P.cubic(a, b, x2, y2, x, y); qx = x2; qy = y2; k = 1;
    } else if (u === 113 || u === 116) {
      const t = u === 116, a = t ? (last === 2 ? 2 * P.x - qx : P.x) : num() + ox, b = t ? (last === 2 ? 2 * P.y - qy : P.y) : num() + oy, x = num() + ox, y = num() + oy; if (bad) break;
      P.quad(a, b, x, y); qx = a; qy = b; k = 2;
    } else if (u === 97) { const rx = num(), ry = num(), r = num(), f = S.flag(), g = S.flag(), x = num() + ox, y = num() + oy; if (bad || f !== f || g !== g) { bad = true; break; } P.arc(rx, ry, r, f, g, x, y); }
    else { bad = true; break; }
    last = k;
  }
  return { subs: P.subs, bad };
}
function readPoints(v, close) {
  const S = new Scan(v || ''), P = new Pen(); let n = 0; for (;; n++) { const x = S.num(), y = S.num(); if (!isFinite(x) || !isFinite(y)) break; if (n) P.line(x, y); else P.move(x, y); }
  S.skip(); if (close) P.close(); return { subs: P.subs, bad: S.i < S.s.length };
}
const KIND = { path: 'Path', rect: 'Rectangle', circle: 'Circle', ellipse: 'Ellipse', line: 'Line', polyline: 'Polyline', polygon: 'Polygon' };
/** The subpaths of a shape element, or null when its attributes make no sense. vp: { w, h } for percentages. */
function shapeOf(tag, a, vp) {
  const diag = Math.hypot(vp.w, vp.h) / Math.SQRT2, L = (k, full, d = 0) => a[k] == null || a[k] === '' ? d : length(a[k], full), P = new Pen(), ok = (...v) => v.every(isFinite);
  if (tag === 'path') return readPath(a.d || ''); if (tag === 'polygon' || tag === 'polyline') return readPoints(a.points, tag === 'polygon');
  if (tag === 'line') { const x1 = L('x1', vp.w), y1 = L('y1', vp.h), x2 = L('x2', vp.w), y2 = L('y2', vp.h); if (!ok(x1, y1, x2, y2)) return null; P.move(x1, y1); P.line(x2, y2); return { subs: P.subs }; }
  let cx, cy, rx, ry, x, y, w, h;
  if (tag === 'rect') {
    x = L('x', vp.w); y = L('y', vp.h); w = L('width', vp.w); h = L('height', vp.h); if (!ok(x, y, w, h) || !(w > 0 && h > 0)) return null;
    rx = L('rx', vp.w, NaN); ry = L('ry', vp.h, NaN); if (!(rx >= 0)) rx = ry; if (!(ry >= 0)) ry = rx; rx = Math.min(rx >= 0 ? rx : 0, w / 2); ry = Math.min(ry >= 0 ? ry : 0, h / 2);
    if (!(rx > 0 && ry > 0)) { P.move(x, y); P.line(x + w, y); P.line(x + w, y + h); P.line(x, y + h); P.close(); return { subs: P.subs }; }
  } else {
    cx = L('cx', vp.w); cy = L('cy', vp.h); if (tag === 'circle') rx = ry = L('r', diag); else { rx = L('rx', vp.w, NaN); ry = L('ry', vp.h, NaN); if (!(rx >= 0)) rx = ry; if (!(ry >= 0)) ry = rx; }
    if (!ok(cx, cy, rx, ry) || !(rx > 0 && ry > 0)) return null; x = cx - rx; y = cy - ry; w = rx * 2; h = ry * 2;
  }
  // Four quarter turns with straight sides between them where any are left.
  const kx = rx * (1 - KAPPA), ky = ry * (1 - KAPPA), X = x + w, Y = y + h, fx = w - 2 * rx > 1e-9 * w, fy = h - 2 * ry > 1e-9 * h;
  P.move(X, y + ry); if (fy) P.line(X, Y - ry); P.cubic(X, Y - ky, X - kx, Y, X - rx, Y); if (fx) P.line(x + rx, Y); P.cubic(x + kx, Y, x, Y - ky, x, Y - ry); if (fy) P.line(x, y + ry); P.cubic(x, y + ky, x + kx, y, x + rx, y); if (fx) P.line(X - rx, y); P.cubic(X - kx, y, X, y + ky, X, y + ry);
  P.close(); return { subs: P.subs };
}

// ---- subpaths -> nodes, in canvas space ----
const SAME = 0.005, JOIN = 0.02;     // px: a segment shorter than SAME is dropped; ends of a closed subpath nearer than JOIN (rounding in the file) are one node
const applyM = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const mk = (x, y) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0, c: 1, w: 1 });
/** { closed, nodes }, or null when a number is out of reach. m may be null: the subpath is in canvas space already. */
function toPath(sub, m, closed) {
  let px = sub.x, py = sub.y; if (m) [px, py] = applyM(m, px, py); const N = [mk(px, py)], s = sub.s; let sum = Math.abs(px) + Math.abs(py);
  for (let i = 0; i < s.length; i += 7) {
    let x1 = s[i + 1], y1 = s[i + 2], x2 = s[i + 3], y2 = s[i + 4], x = s[i + 5], y = s[i + 6]; if (m) { [x1, y1] = applyM(m, x1, y1); [x2, y2] = applyM(m, x2, y2); [x, y] = applyM(m, x, y); }
    const a = N[N.length - 1], line = s[i], far = (u, v) => Math.abs(u - a.x) > SAME || Math.abs(v - a.y) > SAME; sum = Math.max(sum, Math.abs(x) + Math.abs(y), Math.abs(x1) + Math.abs(y1), Math.abs(x2) + Math.abs(y2)); if (!(sum < 1e7)) return null;
    if (far(x, y) || (!line && (far(x1, y1) || far(x2, y2)))) { const b = mk(x, y); if (!line) { a.ox = x1 - px; a.oy = y1 - py; b.ix = x2 - x; b.iy = y2 - y; } N.push(b); }
    px = x; py = y;
  }
  if (!(sum < 1e7)) return null;
  let P = N;
  if (closed && N.length > 1) {
    const f = N[0], l = N[N.length - 1]; if (Math.hypot(f.x - l.x, f.y - l.y) < JOIN) { // the end repeats the start
      if (N.length === 2) P = splitSegment({ closed: false, nodes: N }, 0, 0.5).path.nodes;       // a single loop of curve needs a second node to be a path
      const e = P.pop(); P[0].ix = e.ix; P[0].iy = e.iy;
    }
  }
  for (const p of P) { for (const k of ['ix', 'iy', 'ox', 'oy']) if (Math.abs(p[k]) < 1e-7) p[k] = 0; const a = Math.hypot(p.ix, p.iy), b = Math.hypot(p.ox, p.oy); p.c = a && b && -(p.ix * p.ox + p.iy * p.oy) >= a * b * 0.99939 ? 0 : 1; }     // cos 2 degrees
  return { closed, nodes: P };
}
/** Does a closed path cover anything, that is, do its points not all lie on one line? */
function hasArea(path) {
  if (path.nodes.length < 2) return false; const S = rawSamples(path, 0.1), a = S[0]; let far = 0, b = a; for (const p of S) { const d = (p.x - a.x) ** 2 + (p.y - a.y) ** 2; if (d > far) { far = d; b = p; } }
  if (far < 1e-4) return false; const l = Math.sqrt(far); for (const p of S) if (Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / l > 0.01) return true; return false;
}

// ---- nonzero -> even-odd ----
// clayCraft fills even-odd. The two rules differ exactly where the winding number is even but not 0. So: find where the edges meet, take the
// winding number on both sides of every run of edge between two meetings, and
//  - if no run borders such an area, keep every curve as it is (separate shapes, and holes wound the other way: nearly every file);
//  - a loop that meets nothing and has clay on both sides is no edge at all: leave it out, the others stay exact;
//  - loops that do meet go through unionLoops as polygons, and the result is traced back onto the original curves (see retrace).
const FLAT = 0.05, windOf = (P, x, y) => { let w = 0; for (let i = 0, n = P.length, j = n - 2; i < n; j = i, i += 2) { const ay = P[j + 1], by = P[i + 1]; if ((by > y) !== (ay > y) && x < (P[j] - P[i]) * (y - by) / (ay - by) + P[i]) w += ay > by ? 1 : -1; } return w; };
/** Returns { paths, state: 'kept' | 'repaired' | 'failed' }. work: { left } is what may still be spent on this file. */
function nonzero(paths, work) {
  const as = (p, state) => ({ paths: p, state }), smp = paths.map(p => rawSamples(p, FLAT)), polys = smp.map(S => { const a = new Array(S.length * 2); S.forEach((p, i) => { a[i * 2] = p.x; a[i * 2 + 1] = p.y; }); return a; }), L = polys.length;
  let E = 0; for (const p of polys) E += p.length / 2; if (E < 4) return as(paths, 'kept'); if (E > 1.5e6) return as(paths, 'failed');
  const A = new Float64Array(E * 4), loop = new Int32Array(E), start = new Int32Array(L + 1); let e = 0, X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
  const boxes = polys.map((p, l) => {
    start[l] = e; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n; A[e * 4] = p[i]; A[e * 4 + 1] = p[i + 1]; A[e * 4 + 2] = p[j]; A[e * 4 + 3] = p[j + 1]; loop[e++] = l; x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    X0 = Math.min(X0, x0); Y0 = Math.min(Y0, y0); X1 = Math.max(X1, x1); Y1 = Math.max(Y1, y1); return [x0, y0, x1, y1];
  }); start[L] = E;
  // Where edges meet: a grid of cells, each edge put only into the cells it runs through.
  const side = clamp(Math.ceil(Math.sqrt(E)), 1, 700), cw = (X1 - X0) / side || 1, ch = (Y1 - Y0) / side || 1, head = new Int32Array(side * side).fill(-1), cuts = new Map(), root = Int32Array.from({ length: L }, (_, i) => i), met = new Uint8Array(L); let nCuts = 0;
  let next = new Int32Array(E * 4), who = new Int32Array(E * 4), used = 0;
  const find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, col = v => clamp(Math.floor((v - X0) / cw), 0, side - 1), row = v => clamp(Math.floor((v - Y0) / ch), 0, side - 1);
  const cut = (i, t) => { if (!cuts.has(i)) cuts.set(i, []); cuts.get(i).push(clamp(t, 0, 1)); nCuts++; };
  const test = (i, j) => {
    const a = i * 4, b = j * 4, ax = A[a], ay = A[a + 1], rx = A[a + 2] - ax, ry = A[a + 3] - ay, bx = A[b], by = A[b + 1], sx = A[b + 2] - bx, sy = A[b + 3] - by, eps = 1e-6;
    if (Math.max(ax, ax + rx) < Math.min(bx, bx + sx) - eps || Math.max(bx, bx + sx) < Math.min(ax, ax + rx) - eps || Math.max(ay, ay + ry) < Math.min(by, by + sy) - eps || Math.max(by, by + sy) < Math.min(ay, ay + ry) - eps) return;
    const le = Math.hypot(rx, ry), lf = Math.hypot(sx, sy); if (le < 1e-9 || lf < 1e-9) return; const den = rx * sy - ry * sx, qx = bx - ax, qy = by - ay; let hit = false;
    if (Math.abs(den) < 1e-9 * le * lf) { // parallel: they meet only by lying on top of each other
      if (Math.abs(qx * ry - qy * rx) / le > eps) return; const p = (qx * rx + qy * ry) / le, q = p + (sx * rx + sy * ry) / le, lo = Math.max(0, Math.min(p, q)), hi = Math.min(le, Math.max(p, q)); if (hi - lo < eps) return;
      for (const v of [lo, hi]) { cut(i, v / le); cut(j, (v - p) / (q - p)); } hit = true;
    } else {
      const l = loop[i], n = start[l + 1] - start[l]; if (l === loop[j]) { const d = Math.abs(i - j); if (d === 1 || d === n - 1) return; }     // neighbours share a point
      const t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den, et = eps / le, eu = eps / lf; if (t < -et || t > 1 + et || u < -eu || u > 1 + eu) return; cut(i, t); cut(j, u); hit = true;
    }
    if (hit) { met[loop[i]] = met[loop[j]] = 1; root[find(loop[i])] = find(loop[j]); }
  };
  for (let i = 0; i < E; i++) {
    const ax = A[i * 4], ay = A[i * 4 + 1], bx = A[i * 4 + 2], by = A[i * 4 + 3], r0 = row(Math.min(ay, by)), r1 = row(Math.max(ay, by)), pad = 1e-6;
    for (let r = r0; r <= r1; r++) {
      let lo = Math.min(ax, bx), hi = Math.max(ax, bx);
      if (r1 > r0) { const at = y => ax + (bx - ax) * clamp((y - ay) / (by - ay), 0, 1), p = at(Y0 + r * ch - pad), q = at(Y0 + (r + 1) * ch + pad); lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); }
      for (let c = col(lo - pad), c1 = col(hi + pad); c <= c1; c++) {
        const k = r * side + c; for (let q = head[k]; q >= 0; q = next[q]) { test(i, who[q]); if (--work.left < 0 || nCuts > 1e6) return as(paths, 'failed'); }
        if (used === who.length) { const g = a => { const b = new Int32Array(a.length * 2); b.set(a); return b; }; next = g(next); who = g(who); if (used > 2e7) return as(paths, 'failed'); }
        who[used] = i; next[used] = head[k]; head[k] = used++;
      }
    }
  }
  // Winding numbers, from only those edges that share the point's horizontal band.
  let bands = clamp(E >> 2, 1, 4096), span = 0; for (let i = 0; i < E; i++) span += Math.abs(A[i * 4 + 3] - A[i * 4 + 1]); span = span / (Y1 - Y0 || 1); if (span * bands > 8 * E) bands = Math.max(1, Math.floor(8 * E / span));
  const bh = (Y1 - Y0) / bands || 1, band = v => clamp(Math.floor((v - Y0) / bh), 0, bands - 1), list = Array.from({ length: bands }, () => []); for (let i = 0; i < E; i++) for (let k = band(Math.min(A[i * 4 + 1], A[i * 4 + 3])), m = band(Math.max(A[i * 4 + 1], A[i * 4 + 3])); k <= m; k++) list[k].push(i);
  const wind = (x, y) => { let w = 0; const B = list[band(y)]; work.left -= B.length / 8; for (const i of B) { const ay = A[i * 4 + 1], by = A[i * 4 + 3]; if ((by > y) !== (ay > y) && x < (A[i * 4] - A[i * 4 + 2]) * (y - by) / (ay - by) + A[i * 4 + 2]) w += ay > by ? 1 : -1; } return w; };
  const bad = new Uint8Array(L), edge = new Uint8Array(L); let any = false;
  for (let l = 0; l < L; l++) {
    let best = 0, bx = 0, by = 0, nx = 0, ny = 0;
    const flush = () => { if (best > 1e-5) { const a = wind(bx + nx, by + ny), b = wind(bx - nx, by - ny); if ((a && !(a & 1)) || (b && !(b & 1))) bad[l] = 1, any = true; if (!a !== !b) edge[l] = 1; } best = 0; };
    for (let i = start[l]; i < start[l + 1]; i++) {
      const ax = A[i * 4], ay = A[i * 4 + 1], dx = A[i * 4 + 2] - ax, dy = A[i * 4 + 3] - ay, len = Math.hypot(dx, dy), c = cuts.get(i), part = (p, q) => { if ((q - p) * len > best) { best = (q - p) * len; const t = (p + q) / 2; bx = ax + dx * t; by = ay + dy * t; nx = -dy / len * 1e-6; ny = dx / len * 1e-6; } };
      if (!c) { part(0, 1); continue; } c.sort((p, q) => p - q); let p = 0; for (const t of c) { part(p, t); flush(); p = t; } part(p, 1);
    }
    flush(); if (work.left < 0) return as(paths, 'failed');
  }
  if (!any) return as(paths, 'kept');
  const out = [], groups = new Map(); let failed = false;
  for (let l = 0; l < L; l++) if (!met[l]) { if (edge[l]) out.push(paths[l]); } else { const r = find(l); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(l); }
  for (const g of groups.values()) {
    if (!g.some(l => bad[l])) { out.push(...g.map(l => paths[l])); continue; }     // these meet, but both rules fill them alike
    let edges = 0, c = 0; for (const l of g) { edges += start[l + 1] - start[l]; for (let i = start[l]; i < start[l + 1]; i++) { const q = cuts.get(i); if (q) c += q.length; } }
    const cost = c * c + c * edges / 4; let fixed = null; if (c < 12000 && edges < 3e5 && cost < work.left) { work.left -= cost; fixed = joined(g, polys, smp, paths, boxes); }
    if (fixed) out.push(...fixed); else { failed = true; out.push(...g.map(l => paths[l])); }
  }
  return as(out, failed ? 'failed' : 'repaired');
}
/** The edge of what the loops g cover together, given the loops around them, as paths. null if it cannot be found. */
function joined(g, polys, smp, paths, boxes) {
  // The other loops never cross these, so what they add to the winding number is the same all over the group: stand-in frames around it add it back.
  const [px, py] = polys[g[0]], mine = new Set(g); let base = 0; polys.forEach((p, l) => { const b = boxes[l]; if (!mine.has(l) && px >= b[0] && px <= b[2] && py >= b[1] && py <= b[3]) base += windOf(p, px, py); });
  const x0 = Math.min(...g.map(l => boxes[l][0])), y0 = Math.min(...g.map(l => boxes[l][1])), x1 = Math.max(...g.map(l => boxes[l][2])), y1 = Math.max(...g.map(l => boxes[l][3])), frames = [];
  for (let k = 0; k < Math.min(40, Math.abs(base)); k++) { const m = 10 + k, f = [x0 - m, y0 - m, x1 + m, y0 - m, x1 + m, y1 + m, x0 - m, y1 + m]; frames.push(windOf(f, x0, y0) === Math.sign(base) ? f : [f[0], f[1], f[6], f[7], f[4], f[5], f[2], f[3]]); }
  // Drawing the same loop twice adds nothing when all wind the same way, and edges on top of edges are the hard case: take repeats out first.
  const turn = g.map(l => Math.sign(loopArea(polys[l]))); if (!base && turn.every(t => t === turn[0])) { const seen = new Set(); g = g.filter(l => { const p = polys[l]; let u = 0, v = 0; for (let i = 0; i < p.length; i += 2) { const x = p[i] - x0, y = p[i + 1] - y0; u += x * x * y; v += x * y * y; } const k = p.length + ':' + [...boxes[l].map(q => q.toFixed(3)), u.toPrecision(8), v.toPrecision(8)].join(); return !seen.has(k) && seen.add(k); }); }
  let rough = null, seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
  for (let k = 0; k < 4; k++) {
    // unionLoops moves the points by itself when edges coincide, and then they cannot be recognised. So after such a failure move them here, where it is known which is which.
    const P = g.map(l => k ? polys[l].map(v => v + rnd() * 2e-3 * k) : polys[l]), res = unionLoops([...P, ...frames]); if (!res) continue;
    const loops = res.loops.filter(q => q[0] > x0 - 5 && q[0] < x1 + 5 && q[1] > y0 - 5 && q[1] < y1 + 5); rough = loops; const back = retrace(loops, P, g.map(l => smp[l]), g.map(l => paths[l])); if (!back) continue;
    return back.map(s => toPath(s, null, true)).filter(p => p && hasArea(p)).map(p => k ? simplifyPath(p, 0.05) : p);
  }
  return rough && rough.map(q => { const p = []; for (let i = 0; i < q.length; i += 2) p.push([q[i], q[i + 1]]); const s = simplify([...p, p[0]], FLAT / 2); s.pop(); return { closed: true, nodes: s.map(v => mk(v[0], v[1])) }; }).filter(p => p.nodes.length > 2 && hasArea(p));
}
/** Every corner of a union polygon is either a known sample of a curve or a crossing of two. So each stretch of it is a stretch of one original
 *  curve: cut exactly that piece out, with the crossings sharpened from chords to the curves themselves. Returns subpaths, or null. */
function retrace(loops, P, smp, paths) {
  const known = new Map(); P.forEach((p, l) => { for (let i = 0; i < p.length; i += 2) known.set(p[i] + ',' + p[i + 1], [l, i / 2]); });
  const ends = (l, s) => { const N = paths[l].nodes; return [N[s], N[(s + 1) % N.length]]; };
  const at = (l, s, t) => { const [a, b] = ends(l, s); return isStraight(a, b) ? [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t] : segPoint(a, b, t); };
  const speed = (l, s, t) => { const [a, b] = ends(l, s), u = 1 - t; if (isStraight(a, b)) return [b.x - a.x, b.y - a.y]; const mx = b.x + b.ix - a.x - a.ox, my = b.y + b.iy - a.y - a.oy; return [3 * (u * u * a.ox + 2 * u * t * mx - t * t * b.ix), 3 * (u * u * a.oy + 2 * u * t * my - t * t * b.iy)]; };
  const off = (l, c, x, y) => { const p = P[l], n = p.length, i = c * 2, j = (i + 2) % n, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], q = dx * dx + dy * dy, f = q ? clamp(((x - p[i]) * dx + (y - p[i + 1]) * dy) / q, 0, 1) : 0; return [Math.hypot(p[i] + dx * f - x, p[i + 1] + dy * f - y), f]; };
  const out = [];
  for (const q of loops) {
    const n = q.length / 2, K = []; let hits = 0; for (let i = 0; i < n; i++) { const k = known.get(q[i * 2] + ',' + q[i * 2 + 1]) || null; if (k) hits++; K.push(k); } if (!hits) return null;
    const run = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = K[i], b = K[j], ax = q[i * 2], ay = q[i * 2 + 1], bx = q[j * 2], by = q[j * 2 + 1]; let l, c, fwd;
      if (a && b) { l = a[0]; const m = P[l].length / 2; if (b[0] !== l) return null; if ((a[1] + 1) % m === b[1]) { c = a[1]; fwd = true; } else if ((b[1] + 1) % m === a[1]) { c = b[1]; fwd = false; } else return null; }
      else if (a || b) { const k = a || b, m = P[l = k[0]].length / 2, prev = (k[1] + m - 1) % m, x = a ? bx : ax, y = a ? by : ay, d0 = off(l, k[1], x, y)[0], d1 = off(l, prev, x, y)[0]; if (Math.min(d0, d1) > 1e-3) return null; c = d0 <= d1 ? k[1] : prev; fwd = !!a === (d0 <= d1); }
      else { let best = 1e-3; P.forEach((p, m) => { for (let k = 0; k < p.length / 2; k++) { const u = off(m, k, ax, ay); if (u[0] >= best) continue; const v = off(m, k, bx, by); if (v[0] < best) { best = Math.max(u[0], v[0]); l = m; c = k; fwd = v[1] > u[1]; } } }); if (l == null) return null; }
      const S = smp[l], s = S[c], e = S[(c + 1) % S.length], t0 = s.t, t1 = e.seg === s.seg && e.t > t0 ? e.t : 1, T = (k, x, y) => { // a crossing lies on the chord: take the nearest place of the curve above it
        if (k) return k[1] === c ? t0 : t1; let lo = t0, hi = t1; for (let r = 0; r < 30; r++) { const u = lo + (hi - lo) * 0.382, v = lo + (hi - lo) * 0.618, A = at(l, s.seg, u), B = at(l, s.seg, v); if (Math.hypot(A[0] - x, A[1] - y) < Math.hypot(B[0] - x, B[1] - y)) hi = v; else lo = u; } return (lo + hi) / 2;
      };
      const piece = { l, s: s.seg, a: T(a, ax, ay), b: T(b, bx, by), fwd, cut: a ? null : [ax, ay] }, last = run[run.length - 1];
      if (last && last.l === l && last.s === piece.s && last.fwd === fwd && Math.abs(last.b - piece.a) < 1e-9) last.b = piece.b; else run.push(piece);
    }
    const f = run[0], z = run[run.length - 1]; if (run.length > 1 && f.l === z.l && f.s === z.s && f.fwd === z.fwd && Math.abs(z.b - f.a) < 1e-9) { f.a = z.a; f.cut = z.cut; run.pop(); }     // the loop began in the middle of a piece
    const J = run.map((p, i) => { // where piece i begins
      const o = run[(i + run.length - 1) % run.length]; if (p.cut && run.length > 1) {
        let u = o.b, v = p.a, good = false; for (let k = 0; k < 12; k++) { const A = at(o.l, o.s, u), B = at(p.l, p.s, v), dx = B[0] - A[0], dy = B[1] - A[1]; if (Math.hypot(dx, dy) < 1e-9) { good = true; break; } const r = speed(o.l, o.s, u), s = speed(p.l, p.s, v), den = s[0] * r[1] - r[0] * s[1]; if (Math.abs(den) < 1e-9) break; u += (s[0] * dy - s[1] * dx) / den; v += (r[0] * dy - r[1] * dx) / den; if (!(u >= -1e-6 && u <= 1 + 1e-6 && v >= -1e-6 && v <= 1 + 1e-6)) break; }
        const X = good ? at(o.l, o.s, clamp(u, 0, 1)) : null; if (!X || Math.hypot(X[0] - p.cut[0], X[1] - p.cut[1]) > 0.5) return p.cut; o.b = clamp(u, 0, 1); p.a = clamp(v, 0, 1);     // curves that hardly cross: the chords' crossing has to do
      }
      const A = at(o.l, o.s, o.b), B = at(p.l, p.s, p.a); return [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    });
    const sub = { x: J[0][0], y: J[0][1], closed: true, s: [] };
    run.forEach((p, i) => { const a = J[i], b = J[(i + 1) % run.length], line = isStraight(...ends(p.l, p.s)), k = (p.b - p.a) / 3, u = speed(p.l, p.s, p.a), v = speed(p.l, p.s, p.b); if (line) sub.s.push(1, a[0], a[1], b[0], b[1], b[0], b[1]); else sub.s.push(0, a[0] + u[0] * k, a[1] + u[1] * k, b[0] - v[0] * k, b[1] - v[1] * k, b[0], b[1]); });
    out.push(sub);
  }
  return out;
}

/** Covered area and length of the edge of an even-odd shape. */
function measure(paths) {
  const F = paths.map(p => { const a = []; for (const s of rawSamples(p, 0.05)) a.push(s.x, s.y); return a; }); let area = 0, rim = 0;
  F.forEach((p, i) => { let a = loopArea(p); if (F.length <= 40) { let deep = 0; F.forEach((q, j) => { if (j !== i && windOf(q, p[0], p[1])) deep++; }); a = Math.abs(a) * (deep & 1 ? -1 : 1); } area += a; for (let k = 0, n = p.length, j = n - 2; k < n; j = k, k += 2) rim += Math.hypot(p[k] - p[j], p[k + 1] - p[j + 1]); });
  return { area: Math.abs(area), rim };
}

// ---- names ----
const JUNK = /^(path|rect|circle|ellipse|line|polyline|polygon|g|group|use|svg|layer|ebene|capa|calque|livello|vector|shape|object|svgid|xmlid)?[\s_-]*[\d\s_-]*$/i;
function cleanName(v) { // Illustrator: "_x33_" is a character, "_" a space, a trailing "_1_" makes repeats unique
  v = String(v || '').slice(0, 200).replace(/_x([0-9a-f]{2,4})_/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/_\d+_$/, '').replace(/[_\s]+/g, ' ').trim(); return v.slice(0, 60);
}
const nameOf = a => { for (const k of ['inkscape:label', 'data-name', 'id']) if (a[k]) { const v = cleanName(a[k]); if (v && !JUNK.test(v)) return v; } return ''; };

// ---- many colours -> few ----
const toLab = hex => { const [r, g, b] = fromHex(hex).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7825717662 * m - 0.808675766 * s]; };     // OKLab
/** Merge the two closest groups, a merge of large areas counting as further than one of small ones, until `max` are left. colours: Map hex -> area. Returns [{ hex, of: [hex] }] in order of first use. */
function cluster(colours, max) {
  const C = [...colours].map(([hex, w]) => { w = Math.max(w, 1e-3); return { p: toLab(hex), rgb: fromHex(hex), w, of: [hex], to: -1, d: Infinity }; }), n = C.length;
  const dist = (a, b) => { const u = Math.sqrt(a.w), v = Math.sqrt(b.w); return ((a.p[0] - b.p[0]) ** 2 + (a.p[1] - b.p[1]) ** 2 + (a.p[2] - b.p[2]) ** 2) * u * v / (u + v); };
  const look = i => { const c = C[i]; c.d = Infinity; c.to = -1; for (let j = 0; j < n; j++) if (j !== i && C[j]) { const d = dist(c, C[j]); if (d < c.d) { c.d = d; c.to = j; } } };
  for (let i = 0; i < n; i++) look(i);
  for (let left = n; left > max; left--) {
    let i = -1; for (let k = 0; k < n; k++) if (C[k] && (i < 0 || C[k].d < C[i].d)) i = k; let j = C[i].to; if (j < i) [i, j] = [j, i];
    const a = C[i], b = C[j], w = a.w + b.w, mix = (p, q) => p.map((v, k) => (v * a.w + q[k] * b.w) / w); C[i] = { p: mix(a.p, b.p), rgb: mix(a.rgb, b.rgb), w, of: [...a.of, ...b.of], to: -1, d: Infinity }; C[j] = null; look(i);
    for (let k = 0; k < n; k++) if (C[k] && k !== i) { if (C[k].to === i || C[k].to === j) look(k); else { const d = dist(C[k], C[i]); if (d < C[k].d) { C[k].d = d; C[k].to = i; } } }
  }
  return C.filter(Boolean).map(c => ({ hex: toHex(c.rgb), of: c.of }));
}

const CONTAIN = new Set(['g', 'a', 'svg', 'switch']), round = v => Math.round(v * 1e4) / 1e4 + 0;     // four decimals: far below anything visible, and half the file size

/** SVG text -> { name, items, materials, size: { w, h }, notes, stats: { shapes, skipped } }. items are bottom first. Throws an Error with a readable
 *  sentence when it is not an SVG, holds nothing that can be drawn, or is too large. stats.skipped counts what could not be used: malformed
 *  shapes, shapes without any extent, text and pictures (not things that are invisible in the SVG as well). A shape with a fill and a stroke is one
 *  outline item with item.stroke (stats.strokes), or two items where that would not look the same (stats.loose): open or dashed strokes, a
 *  stretched pen, fills whose overlapping parts had to be joined. */
export function parseSVG(text, opts = {}) {
  const canvas = opts.canvas || { w: 1280, h: 720 }, surface = { ...DEFAULT_SURFACE, ...(opts.surface || {}) }, maxMaterials = Math.max(1, Math.floor(opts.maxMaterials ?? 48) || 48), kind = MATERIAL_KINDS.includes(opts.kind) ? opts.kind : 'clay';
  text = typeof text === 'string' ? text : ''; if (text.charCodeAt(0) === 0x1f) throw new Error('This is a compressed SVG (svgz). Save it as a plain SVG first.'); if (text.length > MAX.chars) throw new Error('The SVG file is too large for clayCraft.');
  const root = readXML(text), local = root ? root.tag.slice(root.tag.indexOf(':') + 1) : ''; if (local !== 'svg') throw new Error('This is not an SVG file.');
  const prefix = root.tag.slice(0, root.tag.length - 3), tagOf = el => prefix && el.tag.startsWith(prefix) ? el.tag.slice(prefix.length) : el.tag.startsWith('svg:') ? el.tag.slice(4) : el.tag;

  // Everything with an id, the style sheets, and the number of shapes for the message when there are too many.
  const ids = new Map(), sheet = { by: new Map(), count: 0 }; let drawn = 0;
  for (const todo = [root]; todo.length; ) { const el = todo.pop(); el.tag = tagOf(el); if (el.a.id && !ids.has(el.a.id)) ids.set(el.a.id, el); if (el.tag === 'style' && !/less|scss/.test(el.a.type || '')) readCSS(el.text, sheet); if (KIND[el.tag]) drawn++; for (let i = el.kids.length - 1; i >= 0; i--) todo.push(el.kids[i]); }
  const href = a => { const h = a.href || a['xlink:href'] || Object.entries(a).find(([k]) => k.endsWith(':href'))?.[1] || ''; return h.trim()[0] === '#' ? h.trim().slice(1) : ''; };
  const saw = { gradient: false, pattern: false, clip: false, alpha: false, dash: false, filter: false, text: 0, image: 0, overlap: 0, tied: 0, loose: 0 };

  /** All declarations for an element, weakest first: attributes, style sheets by weight, the style attribute, then whatever is !important. */
  function cascade(el) {
    const a = el.a, D = []; for (const k in a) if (PROPS.has(k) && k !== 'transform') D.push([k, a[k].trim(), false]); const plain = [], hard = [];
    if (sheet.count) {
      const cls = a.class ? new Set(a.class.split(/\s+/).filter(Boolean)) : null, R = [], add = key => { const l = sheet.by.get(key); if (l) for (const r of l) if ((!r.tag || r.tag === el.tag) && (!r.id || r.id === a.id) && r.cls.every(c => cls && cls.has(c))) R.push(r); };
      add('*'); add(el.tag); if (a.id) add('#' + a.id); if (cls) for (const c of cls) add('.' + c); R.sort((p, q) => p.rank - q.rank || p.order - q.order); for (const r of R) plain.push(...r.d);
    }
    if (a.style) plain.push(...declarations(a.style)); for (const d of plain) (d[2] ? hard : D).push(d); return D.concat(hard);
  }
  /** The style an element computes to, with own (not inherited) things in `own`. */
  function styleOf(el, up, vp) {
    const s = { ...up }, own = { op: 1, display: '', clip: '', mask: '', filter: '', fixed: false, transform: null, stop: null, stopA: 1 }, diag = Math.hypot(vp.w, vp.h) / Math.SQRT2;
    for (const [name, v] of cascade(el)) {
      const key = KEY[name], low = v.length < 40 ? v.toLowerCase() : v;
      if (key) { if (low === 'inherit' || low === 'unset') s[key] = up[key]; else if (low === 'initial') s[key] = START[key]; else { const r = readValue(name, name === 'fill' || name === 'stroke' ? v : low, diag); if (r !== null) s[key] = r; } continue; }
      if (name === 'opacity') own.op = alpha(v) ?? own.op; else if (name === 'display') own.display = low; else if (name === 'clip-path') own.clip = v; else if (name === 'mask') own.mask = v; else if (name === 'filter') own.filter = v; else if (name === 'vector-effect') own.fixed = low === 'non-scaling-stroke'; else if (name === 'transform') own.transform = v;
      else if (name === 'stop-color') own.stop = parsePaint(v) || own.stop; else if (name === 'stop-opacity') own.stopA = alpha(v) ?? own.stopA;
    }
    s.op = up.op * own.op; return { s, own };
  }

  // ---- gradients and patterns: one colour that stands for the whole ----
  const servers = new Map(), below = (el, max = 2000) => { const out = [], todo = [...el.kids].reverse(); while (todo.length && out.length < max) { const k = todo.pop(); out.push(k); for (let i = k.kids.length - 1; i >= 0; i--) todo.push(k.kids[i]); } return out; };
  function server(id) {
    if (servers.has(id)) return servers.get(id); servers.set(id, null); let el = ids.get(id), r = null; const first = el, seen = new Set(), vp = { w: 100, h: 100 }; if (!el) return null;
    const pattern = el.tag === 'pattern', mean = list => { let w = 0, c = [0, 0, 0], a = 0; for (const p of list) { w += p.a; a += p.a; fromHex(p.hex).forEach((v, k) => { c[k] += v * p.a; }); } return list.length ? { hex: w ? toHex(c.map(v => v / w)) : list[0].hex, a: a / list.length } : null; };     // a stop fading to nothing has no say in the colour
    while (el && !seen.has(el) && seen.size < 50) {
      seen.add(el); const list = [];
      if (pattern) for (const k of below(el, 300)) { if (!KIND[k.tag]) continue; const { s } = styleOf(k, START, vp), c = [s.fill, s.stroke].map(p => p.k === 'colour' ? p : p.k === 'current' ? s.color : null).find(p => p && p.a > 0); if (c) list.push(c); }
      else for (const k of below(el)) if (k.tag === 'stop') { const { s, own } = styleOf(k, START, vp), c = !own.stop ? START.color : own.stop.k === 'colour' ? own.stop : s.color; list.push({ hex: c.hex, a: c.a * own.stopA }); }
      if (list.length) { r = mean(list); break; } el = ids.get(href(el.a));
    }
    if (!r && pattern) r = { hex: '#808080', a: 1 };     // a picture, most likely: a middle grey stands in
    if (r) r.what = pattern ? 'pattern' : /gradient$/i.test(first.tag) ? 'gradient' : ''; if (r && !r.what) r = null; servers.set(id, r); return r;
  }
  const paint = (p, s, a) => { let c = null; if (p && p.k === 'colour') c = p; else if (p && p.k === 'current') c = s.color; else if (p && p.k === 'url') { c = server(p.id); if (!c) return p.back ? paint(p.back, s, a) : null; if (c.a > 0) saw[c.what] = true; } if (!c || !(c.a * a > 0.001)) return null; if (c.a * a < 0.999) saw.alpha = true; return c.hex; };

  // ---- the walk: tree -> flat list of shapes ----
  const shapes = [], active = new Set(), geo = new Map(); let visits = 0, items = 0, nodes = 0, skipped = 0;
  const box = viewBox(root.a.viewBox), px = (v, d) => { const n = length(v, NaN); return n > 0 ? n : d; }, given = { w: px(root.a.width, 0), h: px(root.a.height, 0) }, page = box || (given.w && given.h ? { x: 0, y: 0, w: given.w, h: given.h } : null);
  const refTo = v => { const p = /url\(\s*["']?#([^"')]{1,300})/.exec(v); return p ? ids.get(p[1]) : null; };
  // Figma wraps every drawing in a clip the size of the page: that one hides nothing worth a note.
  const clips = v => { if (!v || v === 'none') return false; const c = refTo(v); if (!c) return false; const k = c.kids.filter(e => KIND[e.tag] || e.tag === 'use' || e.tag === 'text'); return !(page && k.length === 1 && k[0].tag === 'rect' && length(k[0].a.width, page.w) >= page.w * 0.999 && length(k[0].a.height, page.h) >= page.h * 0.999); };
  function walk(el, up, m, vp, name, depth) {
    const tag = el.tag, shape = KIND[tag]; if (!shape && !CONTAIN.has(tag) && tag !== 'use' && tag !== 'text' && tag !== 'image' && tag !== 'symbol') return;
    if (++visits > MAX.visits) throw tooMany(drawn > MAX.items ? drawn : 'over ' + MAX.items); if (depth > MAX.walk) { skipped++; return; }
    const { s, own } = styleOf(el, up, vp); if (own.display === 'none' || !(s.op > 0.001)) return;
    if (tag === 'text' || tag === 'image') { if (s.vis) { saw[tag]++; skipped++; } return; }
    const t = own.transform ?? el.a.transform; if (t) m = mul(m, transform(t)); if (clips(own.clip) || (own.mask && own.mask !== 'none' && refTo(own.mask))) saw.clip = true; if (own.filter && own.filter !== 'none') saw.filter = true;
    const mineName = nameOf(el.a);
    if (shape) {
      if (!s.vis) return; const fill = tag === 'line' ? null : paint(s.fill, s, s.fillA * s.op), stroke = s.width > 0 ? paint(s.stroke, s, s.strokeA * s.op) : null; if (!fill && !stroke) return;
      let g = geo.get(el); if (!g || g.vp !== vp) geo.set(el, g = { vp, ...(shapeOf(tag, el.a, vp) || { subs: [], bad: true }) }); if (!g.subs.length) { skipped++; return; }     // several uses share one reading
      if (stroke && s.dash) saw.dash = true; const both = (fill ? 1 : 0) + (stroke ? 1 : 0); items += both; for (const q of g.subs) nodes += (q.s.length / 7 + 1) * both;
      if (items > MAX.items) throw tooMany(Math.max(drawn, items)); if (nodes > MAX.nodes * 1.5) throw tooMany('over ' + MAX.nodes, 'points');
      shapes.push({ subs: g.subs, m, fill, stroke, width: s.width, fixed: own.fixed, dash: s.dash, cap: s.cap, rule: s.rule, under: s.under, name: mineName || name || shape }); return;
    }
    if (mineName && el !== root) name = mineName;
    if (tag === 'use') {
      const id = href(el.a), to = ids.get(id); if (!to || active.has(to)) { skipped++; return; } const L = (k, full) => { const v = length(el.a[k], full); return isFinite(v) ? v : 0; }; m = mul(m, shift(L('x', vp.w), L('y', vp.h))); active.add(to);
      if (to.tag === 'symbol' || to.tag === 'svg') frame(to, s, m, vp, name || nameOf(to.a), depth, el.a, true); else walk(to, s, m, vp, name, depth + 1); active.delete(to); return;
    }
    if (tag === 'symbol') return; if (tag === 'svg' && el !== root) return frame(el, s, m, vp, name, depth, null, false, true);
    if (tag === 'switch') { const k = el.kids.find(c => (KIND[c.tag] || CONTAIN.has(c.tag) || c.tag === 'use' || c.tag === 'text' || c.tag === 'image') && !c.a.requiredExtensions && !(c.a.systemLanguage && !/\ben\b/i.test(c.a.systemLanguage))); if (k) walk(k, s, m, vp, name, depth + 1); return; }
    for (const k of el.kids) walk(k, s, m, vp, name, depth + 1);
  }
  /** A nested <svg> or a <symbol>: its own viewport. size: the attributes of the <use> that places it. styled: its style is in s already. */
  function frame(el, s, m, vp, name, depth, size, used, styled) {
    if (!styled) { const r = styleOf(el, s, vp); if (r.own.display === 'none') return; s = r.s; }
    const L = (k, full, d) => { const v = length((size && size[k]) ?? el.a[k], full); return isFinite(v) ? v : d; }, w = L('width', vp.w, vp.w), h = L('height', vp.h, vp.h), b = viewBox(el.a.viewBox); if (!(w > 0 && h > 0)) return;
    if (el.tag === 'svg') { const x = length(el.a.x, vp.w), y = length(el.a.y, vp.h); m = mul(m, shift(x || 0, y || 0)); } if (b) m = mul(m, viewMatrix(b, w, h, el.a.preserveAspectRatio)); const v = b ? { w: b.w, h: b.h } : { w, h };
    for (const k of el.kids) walk(k, s, m, v, name, depth + 1);
  }
  walk(root, START, ONE, page ? { w: page.w, h: page.h } : { w: 300, h: 150 }, '', 0);

  // ---- place it on the canvas ----
  let view = page;
  if (!view) { // no size anywhere: the drawing itself is the page
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const grow = (m, x, y) => { [x, y] = applyM(m, x, y); if (Math.abs(x) + Math.abs(y) < 1e9) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } };
    for (const h of shapes) for (const q of h.subs) { grow(h.m, q.x, q.y); for (let i = 0; i < q.s.length; i += 7) grow(h.m, q.s[i + 5], q.s[i + 6]); } view = x1 > x0 || y1 > y0 ? { x: x0, y: y0, w: Math.max(x1 - x0, 1e-3), h: Math.max(y1 - y0, 1e-3) } : { x: 0, y: 0, w: 100, h: 100 };
  }
  const pad = Math.min(canvas.w, canvas.h) * 0.04, k = opts.fit === 'actual' ? 1 : Math.min((canvas.w - 2 * pad) / view.w, (canvas.h - 2 * pad) / view.h), place = [k, 0, 0, k, canvas.w / 2 - (view.x + view.w / 2) * k, canvas.h / 2 - (view.y + view.h / 2) * k], cssPx = k * (box && given.w ? box.w / given.w : box && given.h ? box.h / given.h : 1);

  const out = [], colours = new Map(), work = { left: 6e7 }; let done = 0, count = 0;
  // No taller than it is thick, or thin lines and specks would stand up like walls.
  const tall = thick => Math.min(surface.height, Math.max(1, Math.round(thick * 10) / 10)), use = (colour, weight) => colours.set(colour, (colours.get(colour) || 0) + weight);
  /** type 'outline' or 'tube' from canvas-space paths. The origin is the centre of the shape, as for one drawn by hand. line: the stroke tied to an outline, { colour, weight, width, below }, or null. */
  function emit(type, paths, colour, name, weight, thick, over, line = null) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of paths) { const b = pathBounds(p); x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); count += p.nodes.length; } if (count > MAX.nodes) throw tooMany('over ' + MAX.nodes, 'points');
    const cx = Math.round((x0 + x1) * 5) / 10, cy = Math.round((y0 + y1) * 5) / 10; if (type === 'outline') thick = Math.min(thick, (x1 - x0) / 2, (y1 - y0) / 2);
    if (line && line.below) use(line.colour, line.weight); use(colour, weight); if (line && !line.below) use(line.colour, line.weight);
    if (line) over = { ...over, stroke: { width: line.width, material: '', color: line.colour, height: tall(line.width), below: line.below } };
    out.push(newItem(type, { name, material: '', color: colour, op: 'over', x: cx, y: cy, ...over, surface: { ...surface, height: tall(thick) }, paths: paths.map(p => ({ closed: p.closed, nodes: p.nodes.map(n => ({ x: round(n.x - cx), y: round(n.y - cy), ix: round(n.ix), iy: round(n.iy), ox: round(n.ox), oy: round(n.oy), c: n.c, w: 1 })) })) }));
  }
  const lengthOf = paths => { let long = 0; for (const p of paths) { const S = rawSamples(p, 1); for (let i = 1; i < S.length; i++) long += Math.hypot(S[i].x - S[i - 1].x, S[i].y - S[i - 1].y); } return long; };
  /** Does the matrix keep the width of a line the same in every direction? */
  const evenly = m => { const p = m[0] ** 2 + m[1] ** 2, q = m[2] ** 2 + m[3] ** 2, big = Math.max(p, q); return Math.abs(p - q) <= 2e-3 * big && Math.abs(m[0] * m[2] + m[1] * m[3]) <= 1e-3 * big; };
  const shut = (q, m) => { if (q.closed) return true; const n = q.s.length; if (!n) return false; const a = applyM(m, q.x, q.y), b = applyM(m, q.s[n - 2], q.s[n - 1]); return Math.hypot(a[0] - b[0], a[1] - b[1]) < JOIN; };
  for (const h of shapes) {
    const m = mul(place, h.m), parts = [], width = h.stroke ? clamp(h.width * (h.fixed ? cssPx : Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]))), 0, 600) : 0; let tied = false;
    // Fill and stroke are one shape with a stroke of its own when that covers the same: the stroke follows every edge of the fill, all the way round, at one width.
    const may = h.fill && width > 0 && !h.dash && (h.fixed || evenly(m)) && h.subs.every(q => shut(q, m));
    if (h.fill) parts.push(() => {
      const all = h.subs.map(q => toPath(q, m, true)).filter(Boolean); let paths = all.filter(hasArea), same = paths.length === all.filter(p => p.nodes.length > 1).length; if (!paths.length) return false;
      if (h.rule === 'nonzero') { const r = nonzero(paths, work); if (r.state === 'failed') saw.overlap++; if (r.state === 'repaired') same = false; if (r.paths.length) paths = r.paths; }     // repaired: the fill lost edges that the stroke still draws
      tied = !!may && same;
      const { area, rim } = measure(paths); emit('outline', paths, h.fill, h.name, area, Math.max(1, 2 * area / (rim || 1)), {}, tied ? { colour: h.stroke, weight: lengthOf(paths) * width, width: Math.max(0.5, width), below: !!h.under } : null); return true;      // 2 area / rim: the radius of a disc, the width of a strip however it lies
    });
    if (h.stroke) parts.push(() => {
      if (tied || !(width > 0)) return false;
      const paths = h.subs.map(q => toPath(q, m, q.closed)).filter(p => p && p.nodes.length > 1); if (!paths.length) return false;
      emit('tube', paths, h.stroke, h.fill ? h.name + ' stroke' : h.name, lengthOf(paths) * width, width, { width: Math.max(0.5, width), caps: h.cap === 'round' ? 'round' : 'flat' }); return true;
    });
    const before = out.length; for (const f of parts) f(); const made = out.length - before; if (tied) saw.tied++; if (made > 1) { saw.loose++; if (h.under) out.push(out.splice(before, 1)[0]); }     // the fill is always made first: it decides whether the stroke is tied to it
    if (made) done++; else skipped++;
  }

  const lost = [];
  if (saw.text) lost.push(plural(saw.text, 'One piece of text was skipped: convert text to outlines in the program that made the SVG.', '# pieces of text were skipped: convert text to outlines in the program that made the SVG.'));
  if (saw.image) lost.push(plural(saw.image, 'One embedded picture was skipped.', '# embedded pictures were skipped.'));
  if (!out.length) throw new Error(['There is nothing in this SVG that clayCraft can draw.', ...lost].join(' '));

  // ---- one material per colour ----
  const many = colours.size > maxMaterials, groups = many ? cluster(colours, maxMaterials) : [...colours.keys()].map(hex => ({ hex, of: [hex] }));
  const names = groups.map(g => colourName(g.hex)), taken = new Set((opts.materials || []).map(m => m && m.name)), uses = new Map(); for (const n of names) uses.set(n, (uses.get(n) || 0) + 1);
  const materials = groups.map((g, i) => newMaterial(uses.get(names[i]) > 1 || taken.has(names[i]) ? `${names[i]} ${g.hex}` : names[i], g.hex, kind)), byColour = new Map(); groups.forEach((g, i) => { for (const hex of g.of) byColour.set(hex, materials[i]); });
  for (const it of out) { const mat = byColour.get(it.color); it.material = mat.id; if (it.color === mat.color) it.color = null; if (it.stroke) { const s = byColour.get(it.stroke.color); it.stroke.material = s.id; if (it.stroke.color === s.color) it.stroke.color = null; } }     // a colour that differs from its material's stays on the shape itself

  const notes = [];
  if (many) notes.push(`${colours.size} colours share ${maxMaterials} materials, and each shape keeps its exact colour as its own.`);
  notes.push(...lost);
  if (saw.overlap) notes.push(plural(saw.overlap, 'One shape has overlapping parts too complex to join, so it may show holes.', '# shapes have overlapping parts too complex to join, so they may show holes.'));
  if (saw.gradient || saw.pattern) notes.push(saw.gradient && saw.pattern ? 'Gradients and patterns became flat colours.' : saw.gradient ? 'Gradients became flat colours.' : 'Patterns became flat colours.');
  if (saw.clip) notes.push('Clipping and masks were ignored, so hidden parts may show.');
  if (saw.alpha) notes.push('Transparency is not supported, so see-through colours became solid.');
  if (saw.dash) notes.push('Dashed lines became solid.');
  if (saw.filter) notes.push('Filter effects such as blurs and shadows were ignored.');
  if (saw.loose) notes.push(plural(saw.loose, 'One stroke became a line of its own, because it does not follow its shape exactly.', '# strokes became lines of their own, because they do not follow their shapes exactly.'));
  const title = root.kids.find(e => e.tag === 'title');
  return { name: title ? title.text.replace(/\s+/g, ' ').trim().slice(0, 100) : '', items: out, materials, size: { w: given.w || (given.h && box ? given.h * box.w / box.h : view.w), h: given.h || (given.w && box ? given.w * box.h / box.w : view.h) }, notes: notes.slice(0, 4), stats: { shapes: done, skipped, strokes: saw.tied, loose: saw.loose } };
}
