// The offline bake, second half: a clay picture at several times its size -> pixel art. A shared palette, sharp texels, alpha 0 or 255. Not loaded by the game.
// Ramps run from light to dark. Entry 0 of the palette is "nothing".
export const RAMPS = {
  white: ['#fffaf0', '#f2e6d8', '#d9c8bc', '#b39fa0', '#7f6b7a'],
  cool: ['#e4ecf4', '#b9c5d4', '#8692a8', '#586380'],
  dark: ['#4a3552', '#2d2038', '#180f20'],
  poo: ['#d9a868', '#b07840', '#855028', '#5e3418', '#3a1e14'],
  pink: ['#ffd3dc', '#ff97b8', '#f0528e', '#aa2b68'],
  cream: ['#ffe9c2', '#f5cd98'],
  skin: ['#ffcdb4', '#f2a596'],
  red: ['#ff6e58', '#e0302f', '#931c30'],
  orange: ['#ffa443', '#dd6a20'],
  yellow: ['#fff2a8', '#ffd640', '#eda624', '#ad6c18'],
  green: ['#def582', '#a3d64c', '#62a440', '#33703c', '#1c4434'],
  mint: ['#cdf7e4', '#90e0c6', '#54b89e'],
  aqua: ['#8cf0e2', '#4fd0c6', '#2aa0a4', '#1b6878', '#123c50'],
  blue: ['#d2ecff', '#98cdf7', '#5b9ce8', '#3566c4', '#263f82'],
  lilac: ['#dcc6f4', '#aa86d6', '#6e4ca0'],
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const PALETTE = [[0, 0, 0], ...Object.values(RAMPS).flat().map(hex)];
const START = {}; { let n = 1; for (const k in RAMPS) { START[k] = n; n += RAMPS[k].length; } }
const LIN = new Float32Array(256).map((_, i) => (i / 255) ** 2.2);
const lab = (r, g, b) => { const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const LAB = PALETTE.map(([r, g, b]) => lab(LIN[r], LIN[g], LIN[b]));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** palette numbers of some ramps: 'white blue' */
export const ramps = (s) => s.split(' ').flatMap((n) => RAMPS[n].map((_, i) => START[n] + i));
const ALL = PALETTE.map((_, i) => i).slice(1);

/** rgba: w * h * 4 floats (straight, sRGB 0..255), already at the final size. o: { pal: 'ramps', dither, sharp, gain, gamma, sat, rim: dark edge outside, wrap, cut } -> Uint8Array of palette numbers */
export function quantise(src, w, h, o = {}) {
  const pal = o.pal ? ramps(o.pal) : ALL, out = new Uint8Array(w * h), sharp = o.sharp ?? 0.35, dither = o.dither ?? 0, gain = o.gain ?? 1, sat = o.sat ?? 1.12, cut = o.cut ?? 128;
  const at = (x, y, c) => { if (o.wrap) { x = (x + w) % w; y = (y + h) % h; } else { x = Math.min(w - 1, Math.max(0, x)); y = Math.min(h - 1, Math.max(0, y)); } return src[(y * w + x) * 4 + c]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (src[i * 4 + 3] < cut) continue;
    const q = [0, 1, 2].map((c) => { let v = src[i * 4 + c]; if (sharp) { let s = 0, n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(x + a, y + b, 3) >= cut) { s += at(x + a, y + b, c); n++; } if (n) v += (v - s / n) * sharp; } return Math.min(255, Math.max(0, v * gain)); });
    const L = lab(...q.map((v) => (v / 255) ** 2.2)); if (o.lift) L[0] += o.lift; const d = ((BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * dither * 2; L[0] += d;
    let best = 0, bd = 1e9; for (const p of pal) { const P = LAB[p], a = L[0] - P[0], b = (L[1] * sat - P[1]) * 1.25, c = (L[2] * sat - P[2]) * 1.25, e = a * a + b * b + c * c; if (e < bd) { bd = e; best = p; } }
    out[i] = best;
  }
  // a texel that none of its neighbours shares, and that hardly differs from them, is noise: clean it up
  for (let pass = 0; pass < (o.clean ?? 1); pass++) { const a = out.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, c = a[i]; if (!c) continue; const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([u, v]) => { let X = x + u, Y = y + v; if (o.wrap) { X = (X + w) % w; Y = (Y + h) % h; } return X < 0 || Y < 0 || X >= w || Y >= h ? 0 : a[Y * w + X]; }); if (n.filter((q) => q === c).length > (o.calm ? 1 : 0)) continue; let best = 0, m = 0; for (const q of n) { const k = n.filter((e) => e === q).length; if (q && k > m) { m = k; best = q; } } if (m > 1 && best !== c && Math.abs(LAB[best][0] - LAB[c][0]) < (o.calm || 0.13)) out[i] = best; } }
  return out;
}
/** how dark a rim goes beside each colour */
const DARK = PALETTE.map((_, i) => { for (const k in RAMPS) { const a = START[k], n = RAMPS[k].length; if (i >= a && i < a + n) { const last = { white: START.dark, cool: START.dark + 1, pink: START.dark, cream: START.poo + 3, skin: START.pink + 3, red: START.dark + 1, orange: START.poo + 4, yellow: START.poo + 3, lilac: START.dark + 1, mint: START.aqua + 4, aqua: START.aqua + 4, blue: START.dark + 1, green: START.green + 4, poo: START.dark + 2, dark: START.dark + 2 }; return last[k]; } } return 0; });
export function rim(a, w, h) {
  const out = a.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (a[i]) continue; for (const [u, v] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const c = a[Y * w + X]; if (c) { out[i] = DARK[c]; break; } } }
  return out;
}
/** ImageData-like, n times too big -> floats at the final size; the mean of each square, colour weighted by alpha */
export function reduce(im, n) {
  const w = Math.floor(im.width / n), h = Math.floor(im.height / n), o = new Float32Array(w * h * 4), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, a = 0; for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const i = ((y * n + v) * im.width + x * n + u) * 4, q = d[i + 3]; r += d[i] * q; g += d[i + 1] * q; b += d[i + 2] * q; a += q; } const i = (y * w + x) * 4; if (a) { o[i] = r / a; o[i + 1] = g / a; o[i + 2] = b / a; } o[i + 3] = a / (n * n); }
  return o;
}
/** floats of a picture P wider and higher than W x H: its ends laid over each other, so it repeats */
export function joined(src, sw, mx, W, H, P, tall) {
  const o = new Float32Array(W * H * 4), g = (x, y, c) => src[((y + mx) * sw + x + mx) * 4 + c], s = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const fx = x < P ? s((x + 0.5) / P) : 1, fy = !tall && y < P ? s((y + 0.5) / P) : 1, row = (Y) => (fx < 1 ? g(x + W, Y, c) * (1 - fx) + g(x, Y, c) * fx : g(x, Y, c)); o[(y * W + x) * 4 + c] = fy < 1 ? row(y + H) * (1 - fy) + row(y) * fy : row(y); }
  return o;
}
export const lum = (i) => LAB[i][0];
export const INDEX = (ramp, i) => START[ramp] + i;
