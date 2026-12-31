// The house lettering as centre lines, so words can be squeezed out of a tube. A to Z, ? ! ' . and - come from Poopainter's
// ui/lettering.js; the figures and the other signs are drawn to match. [advance, path], capitals run from y = 10 to y = 90.
const G = {
  A: [60, 'M8 90L30 10L52 90M17 62H43'],
  B: [58, 'M10 10V90H30C56 90 56 48 30 48H10M10 10H28C50 10 50 48 28 48'],
  C: [60, 'M54 26C44 4 10 4 10 50S44 96 54 74'],
  D: [64, 'M10 10V90H22C64 90 64 10 22 10Z'],
  E: [56, 'M48 10H10V90H50M10 50H42'],
  F: [52, 'M48 10H10V90M10 52H40'],
  G: [64, 'M54 26C44 4 10 4 10 50S54 98 55 58H38'],
  H: [62, 'M10 10V90M52 10V90M10 50H52'],
  I: [20, 'M10 10V90'],
  J: [50, 'M40 10V66C40 96 10 96 8 70'],
  K: [58, 'M10 10V90M50 10L12 52L52 90'],
  L: [52, 'M10 10V90H46'],
  M: [78, 'M9 90V10L39 60L69 10V90'],
  N: [64, 'M10 90V10L54 90V10'],
  O: [68, 'M34 10C2 10 2 90 34 90S66 10 34 10Z'],
  P: [58, 'M10 90V10H30C58 10 58 56 30 56H10'],
  Q: [68, 'M34 10C2 10 2 90 34 90S66 10 34 10ZM42 66L62 92'],
  R: [60, 'M10 90V10H30C58 10 58 54 30 54H10M30 54L52 90'],
  S: [58, 'M48 24C40 4 10 6 11 30C13 54 50 44 49 70C48 96 16 96 8 76'],
  T: [60, 'M6 10H54M30 10V90'],
  U: [64, 'M10 10V60C10 100 54 100 54 60V10'],
  V: [60, 'M8 10L30 90L52 10'],
  W: [86, 'M7 10L23 90L43 28L63 90L79 10'],
  X: [58, 'M8 10L50 90M50 10L8 90'],
  Y: [60, 'M6 10L30 52L54 10M30 52V90'],
  Z: [58, 'M8 10H50L8 90H52'],
  0: [64, 'M32 10C4 10 4 90 32 90S60 10 32 10Z'],
  1: [36, 'M8 28L24 10V90'],
  2: [58, 'M10 30C12 4 48 4 48 32C48 54 20 66 9 90H51'],
  3: [56, 'M10 16C30 2 48 14 46 30C44 46 32 48 24 48C36 48 50 54 48 70C46 94 18 96 8 80'],
  4: [60, 'M40 90V10L8 64H54'],
  5: [56, 'M46 10H14L11 48C28 36 50 46 48 68C46 94 18 96 8 80'],
  6: [60, 'M46 14C22 8 10 40 10 62C10 98 52 98 51 66C50 42 18 40 11 62'],
  7: [54, 'M7 10H48L22 90'],
  8: [60, 'M30 48C6 44 8 10 30 10S54 44 30 48C2 52 4 90 30 90S58 52 30 48Z'],
  9: [60, 'M14 86C38 92 50 60 50 38C50 2 8 2 9 34C10 58 42 60 49 38'],
  '?': [54, 'M8 28C10 4 48 4 46 30C44 48 27 46 27 62M27 89V90'],
  '!': [20, 'M10 10V60M10 89V90'],
  "'": [18, 'M9 10V26'], '"': [36, 'M9 10V26M27 10V26'],
  '.': [18, 'M9 89V90'], ',': [20, 'M11 86L7 100'],
  ':': [18, 'M9 40V41M9 84V85'], ';': [20, 'M11 40V41M11 84L7 98'],
  '-': [36, 'M8 52H28'], '_': [52, 'M8 92H44'], '+': [52, 'M8 52H44M26 34V70'], '=': [50, 'M8 40H42M8 64H42'],
  '/': [46, 'M40 8L6 92'], '(': [32, 'M24 6C6 30 6 70 24 94'], ')': [32, 'M8 6C26 30 26 70 8 94'],
  '&': [70, 'M62 90L20 34C10 14 42 0 42 24C42 44 8 48 9 70C10 98 50 96 58 54'],
  '#': [62, 'M24 14L16 86M46 14L38 86M8 36H56M6 64H54'], '*': [44, 'M22 14V50M7 23L37 41M37 23L7 41'],
  '♥': [84, 'M42 84C16 62 8 48 10 34C13 12 36 14 42 34C48 14 71 12 74 34C76 48 68 62 42 84Z'],
  ' ': [30, ''],
};
const SAME = { '’': "'", '‘': "'", '`': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '❤': '♥', '\u{1F496}': '♥', '\u{1F497}': '♥', '\u{1F495}': '♥', '¡': '!', '¿': '?', ß: 'SS', Æ: 'AE', Ø: 'O', Œ: 'OE', Ł: 'L', Ð: 'D' };

/** absolute M L H V C S Z -> [[x, y], ...] per stroke */
function trace(d) {
  const out = []; let p = null, x = 0, y = 0, cx = 0, cy = 0;
  for (const [, op, rest] of d.matchAll(/([MLHVCSZ])([^MLHVCSZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) || []).map(Number); let i = 0;
    const cubic = (a, b, c, e, X, Y) => { for (let k = 1; k <= 14; k++) { const t = k / 14, u = 1 - t; p.push([u * u * u * x + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * X, u * u * u * y + 3 * u * u * t * b + 3 * u * t * t * e + t * t * t * Y]); } cx = c; cy = e; x = X; y = Y; };
    if (op === 'Z') { p.push([...p[0]]); p.closed = true; [x, y] = p[0]; continue; }
    do {
      if (op === 'M') { p = [[x = n[i], y = n[i + 1]]]; out.push(p); i += 2; }
      else if (op === 'C') { cubic(...n.slice(i, i + 6)); i += 6; continue; }
      else if (op === 'S') { cubic(2 * x - cx, 2 * y - cy, ...n.slice(i, i + 4)); i += 4; continue; }
      else { if (op === 'L') { x = n[i]; y = n[i + 1]; i += 2; } else if (op === 'H') x = n[i++]; else y = n[i++]; p.push([x, y]); }
      cx = x; cy = y;
    } while (i < n.length);
  }
  return out;
}

const made = new Map();
/** Another alphabet, an emoji: its filled shape from the device's own font, as dots to paint over. */
function stencil(ch) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true });
  g.font = '900 88px "Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif'; g.textBaseline = 'alphabetic';
  const adv = Math.min(120, g.measureText(ch).width); g.fillText(ch, 4, 94);
  const a = g.getImageData(0, 0, 128, 128).data, dots = [];
  for (let y = 0; y < 128; y += 5) for (let x = 0; x < 128; x += 5) if (a[(y * 128 + x) * 4 + 3] > 110) dots.push([x - 4, y]);
  return { w: Math.max(18, adv), lines: [], dots };
}
/** One sign -> { w, lines: [[x, y]...], dots }, in the 100-high box. */
export function glyph(ch) {
  let g = made.get(ch);
  if (!g) { const s = G[ch]; g = s ? { w: s[0], lines: trace(s[1]), dots: null } : stencil(ch); made.set(ch, g); }
  return g;
}
/** What can be lettered: capitals, accents off, look-alike signs made the same. */
export function plain(text) {
  let s = [...String(text ?? '')].map((c) => SAME[c] ?? c).join('').toUpperCase();
  s = [...s].map((c) => (G[c] ? c : SAME[c] ?? c)).join('').normalize('NFD').replace(/[\u0300-\u036f\ufe0f\u200d]/g, '').normalize('NFC');
  return s.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
}

const GAP = 21, LINE = 126;
const long = (s) => [...s].reduce((n, c) => n + glyph(c).w + GAP, -GAP);
/** Break the words into lines so that they come out as big as they can in w x h. -> { lines, k (world units per glyph unit) } */
export function fit(text, w, h, most) {
  const paras = text.split('\n').map((p) => p.split(' ').filter(Boolean)).filter((p) => p.length);
  if (!paras.length) return { lines: [], k: 0 };
  const lo = Math.max(...paras.flat().map(long)), hi = Math.max(...paras.map((p) => long(p.join(' '))));
  let best = null;
  for (let i = 0; i <= 48; i++) {
    const room = lo + (hi - lo) * (i / 48) + 0.01, lines = [];
    for (const p of paras) { let l = ''; for (const word of p) { const t = l ? l + ' ' + word : word; if (l && long(t) > room) { lines.push(l); l = word; } else l = t; } lines.push(l); }
    const wide = Math.max(...lines.map(long)) + 24, k = Math.min(w / wide, h / (lines.length * LINE - 20), most / 80);
    // among equals, the more even lines
    const even = Math.min(...lines.map(long)) / wide, score = k * (1 + 0.06 * even);
    if (!best || score > best.score + 1e-9) best = { lines, k, score };
  }
  return best;
}
export const lineHeight = LINE, letterGap = GAP, width = long;
