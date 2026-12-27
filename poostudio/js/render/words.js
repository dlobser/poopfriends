// Words in the picture: speech and thoughts, title cards and captions, and what is painted on signs. Drawn into the same GL canvas as everything else, so
// a recording of the canvas is the whole film.
//
// Each bubble is lettered once on small 2D canvases of its own (at the frame's real size in pixels) and kept as two textures, the clay shape and the
// letters; only the letters are drawn again, when one more has been said. Where it hangs, how big it is (it pops in) and its tail are worked out every
// frame. Bubbles and cards keep their size on the screen however near the camera is; they grow from where the speaker is in the picture.
import * as CAT from '../core/catalog.js';
import { QUAD_FS, WORD_VS } from './shaders.js';
const VIEW = CAT.VIEW, TAU = Math.PI * 2;
export const FONT = 'ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold","Trebuchet MS","Segoe UI",Roboto,"Noto Sans",system-ui,sans-serif,"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"';
const BONE = '#f6efe0', INK = '#33202e', PLUM = '#5c2666', PINK = '#f0227a';
/* size: letters, in units of a 900-wide frame; pad: round them; per: letters to a line; gap: from the speaker */
const HOW = {
  say: { size: 50, pad: [0.78, 0.56], per: 16, ink: INK }, shout: { size: 66, pad: [1.0, 0.95], per: 12, ink: '#c2125c' }, whisper: { size: 37, pad: [0.8, 0.6], per: 18, ink: '#6d5a68' },
  think: { size: 45, pad: [1.0, 0.95], per: 16, ink: '#4a3a56' }, sing: { size: 48, pad: [0.95, 0.72], per: 16, ink: PLUM },
};
const foot = () => (VIEW.h > VIEW.w * 1.2 ? 46 : 20) * Math.min(VIEW.w, VIEW.h) / 900;      // a caption's distance from the bottom: a phone's own buttons lie over an upright film's
const SIGN = { w: 256, h: 196, cols: 2, rows: 4 };

/* ------------------------------------------------------------------ setting type */
const seg = (() => { try { return new Intl.Segmenter(undefined, { granularity: 'grapheme' }); } catch { return null; } })(), wseg = (() => { try { return new Intl.Segmenter(undefined, { granularity: 'word' }); } catch { return null; } })();
const letters = (t) => (seg ? Array.from(seg.segment(t), (s) => s.segment) : [...t]);
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
let ruler = null, SPACED = false; const measure = (font) => { if (!ruler) ruler = document.createElement('canvas').getContext('2d'); ruler.font = font; if ('letterSpacing' in ruler) ruler.letterSpacing = SPACED ? '0.02em' : '0px'; return (t) => ruler.measureText(t).width; };
const DENSE = /[\u0e00-\u0e7f\u2e80-\u9fff\uac00-\ud7af\u0900-\u0dff]/;      // small strokes close together: no brush
const fontOf = (px) => `900 ${px.toFixed(1)}px ${FONT}`;
const NOSPACE = /[\u3040-\u9fff\u0e00-\u0e7f]/;      // written without spaces: may break between any two words or letters
/** break into lines no wider than `max`; what has no spaces (or is too long) is broken between its words or its letters */
function wrap(text, max, wide, whole) { // whole: never inside a word, however wide it is
  const bits = []; for (const [i, w] of text.split(' ').entries()) { const sp = i ? ' ' : ''; if ((whole || wide(w) <= max) && !NOSPACE.test(w)) { bits.push([sp, w]); continue; }
    let first = sp; for (const s of wseg ? Array.from(wseg.segment(w), (q) => q.segment) : [w]) { for (const p of wide(s) <= max ? [s] : letters(s)) { bits.push([first, p]); first = ''; } } }
  const lines = []; let cur = ''; for (const [sp, w] of bits) { if (cur && wide(cur + sp + w) > max && !/^[\p{P}]+$/u.test(w)) { lines.push(cur); cur = w; } else cur += sp + w; } if (cur) lines.push(cur); return lines;
}
/** as big as fits. o: { whole (no word is ever broken: it is made smaller, and at `least` times the size squeezed sideways: .sx), least, size, per (letters to a line), w, h (the most room, px) } -> { size, lines, w, h, lh } */
function set(text, o) {
  const t = String(text).replace(/\s+/g, ' ').trim(); const full = o.size; let size = full, best = null; SPACED = !RTL.test(t);
  for (let i = 0; i < 40; i++) {
    const wide = measure(fontOf(size)), long = Math.max(0, ...t.split(' ').filter((q) => !NOSPACE.test(q)).map(wide)), max = Math.min(o.w, Math.max(size * 0.62 * o.per, o.per > 30 ? o.w : 0, long + 1)), lh = size * 1.12; let lines = wrap(t, max, wide, o.whole), w = Math.max(1, ...lines.map(wide));
    for (let j = 0; j < 6 && lines.length > 1; j++) { const m = w - size * 0.45; if (m < long) break; const l = wrap(t, m, wide, o.whole); if (l.length > lines.length) break; const q = Math.max(...l.map(wide)); if (q >= w) break; lines = l; w = q; }      // lines of much the same length
    best = { size, lines, w, h: lines.length * lh, lh, rtl: RTL.test(t), sx: Math.min(1, o.w / w) }; if ((best.h <= o.h && lines.length <= (o.rows || 9) && w <= o.w) || size < full * (o.least || 0.42)) break; size *= 0.93; o = { ...o, per: o.per * 1.05 };
  }
  return best;
}
/** letters, heavy and round: every one is gone over with a round brush. n: how many of them */
function letter(g, T, x, y, ink, n = 1e9, fat = 0.036, under = null) {
  if (T.lines.some((l) => DENSE.test(l))) fat *= 0.2;
  SPACED = !T.rtl; g.font = fontOf(T.size); if ('letterSpacing' in g) g.letterSpacing = SPACED ? '0.02em' : '0px'; g.textBaseline = 'alphabetic'; g.lineJoin = g.lineCap = 'round'; g.direction = T.rtl ? 'rtl' : 'ltr'; g.textAlign = T.rtl ? 'right' : 'left'; const wide = measure(fontOf(T.size)); let k = 0;
  T.lines.forEach((l, i) => { if (k >= n) return; const all = letters(l), t = k + all.length <= n ? l : all.slice(0, n - k).join(''), w = wide(l), X = T.rtl ? x + w / 2 : x - w / 2, Y = y + (i + 0.79) * T.lh; k += all.length + 0; if (under) under(t, X, Y);
    g.fillStyle = g.strokeStyle = ink; g.lineWidth = T.size * fat; if (!/\p{Extended_Pictographic}/u.test(t)) g.strokeText(t, X, Y); else plain(g, t, X, Y); g.fillText(t, X, Y); });
}
function plain(g, t, X, Y) { const w = t.split(/(\p{Extended_Pictographic}[\ufe0f\u200d\p{Extended_Pictographic}\p{Emoji_Modifier}]*)/u); if (g.textAlign === 'right') return; let x = X; for (const [i, s] of w.entries()) { if (!(i & 1)) g.strokeText(s, x, Y); x += g.measureText(s).width; } }      // the brush leaves emoji alone

/* ------------------------------------------------------------------ shapes, px, the middle at 0, 0 */
const rnd = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
function outline(p, how, w, h, z) {
  const a = w / 2, b = h / 2;
  if (how === 'shout') { const n = Math.max(12, Math.round((w + h) / (z * 1.5))); for (let i = 0; i < n * 2; i++) { const t = i / (n * 2) * TAU - 1.6, c = Math.cos(t), s = Math.sin(t), q = i & 1 ? 0.97 : 1.17 + 0.13 * rnd(i + 3), e = 1 / Math.pow(Math.pow(Math.abs(c), 3.2) + Math.pow(Math.abs(s), 3.2), 1 / 3.2), out = i & 1 ? 0 : z * 0.36, L = Math.hypot(c * a, s * b); p[i ? 'lineTo' : 'moveTo'](c * a * e * q + c * out, s * b * e * q + s * out * (L ? 1 : 0)); } p.closePath(); return; }
  if (how === 'think') { const n = Math.max(8, Math.round((w + h) / (z * 1.35))), e = 0.86; p.ellipse(0, 0, a * 0.97, b * 0.97, 0, 0, TAU); for (let i = 0; i < n; i++) { const t = (i + 0.2 * rnd(i)) / n * TAU, c = Math.cos(t), s = Math.sin(t), f = 1 / Math.pow(Math.pow(Math.abs(c), 2.7) + Math.pow(Math.abs(s), 2.7), 1 / 2.7), r = z * (0.56 + 0.20 * rnd(i + 9)), x = c * a * e * f, y = s * b * e * f * 0.9; p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); } return; }
  const r = Math.min(b, z * 1.15), q = z * 0.05; p.moveTo(-a + r, -b); p.quadraticCurveTo(0, -b - q, a - r, -b); p.bezierCurveTo(a - r * 0.4, -b, a, -b + r * 0.4, a, -b + r); p.quadraticCurveTo(a + q, 0, a, b - r); p.bezierCurveTo(a, b - r * 0.4, a - r * 0.4, b, a - r, b); p.quadraticCurveTo(0, b + q, -a + r, b); p.bezierCurveTo(-a + r * 0.4, b, -a, b - r * 0.4, -a, b - r); p.quadraticCurveTo(-a - q, 0, -a, -b + r); p.bezierCurveTo(-a, -b + r * 0.4, -a + r * 0.4, -b, -a + r, -b); p.closePath();
}
/** fill a path as if it were a flat lump of clay: light on its upper left edge, shade on the lower right */
function clay(g, path, z, col = BONE) {
  g.save(); g.fillStyle = col; g.fill(path, 'nonzero'); g.clip(path, 'nonzero');
  const far = 1e4, edge = (dx, dy, blur, c) => { g.save(); g.shadowColor = c; g.shadowBlur = blur; g.shadowOffsetX = far + dx; g.shadowOffsetY = dy; g.beginPath(); g.translate(-far, 0); const q = new Path2D(); q.rect(-3e3, -3e3, 6e3, 6e3); q.addPath(path); g.fillStyle = '#000'; g.fill(q, 'evenodd'); g.restore(); };
  if (path.whole) { edge(-z * 0.10, -z * 0.14, z * 0.30, 'rgba(120,84,96,.55)'); edge(z * 0.07, z * 0.08, z * 0.13, 'rgba(255,255,255,.95)'); }
  g.restore();
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(h)); return c; };

/* ------------------------------------------------------------------ */
export function createWords(H) {
  const { gl } = H, T2 = gl.TEXTURE_2D, P = H.program('words', QUAD_FS, WORD_VS), kept = new Map(), spots = new Map(); let tail = null, ball = null, band = null, signs = null, signTex = null, frame = 0, ppu = 1, U = 1;
  const me = { draws: 0, uploads: 0, signTex: () => signTex, signOf: () => null };
  function upload(cv, t, mips) {
    if (!t || t.w !== cv.width || t.h !== cv.height) { if (t) gl.deleteTexture(t.t); t = { w: cv.width, h: cv.height, t: H.tex(cv.width, cv.height, gl.RGBA8, { levels: mips ? 1 + Math.floor(Math.log2(Math.max(cv.width, cv.height))) : 1 }) }; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, t.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(T2, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if (mips) gl.generateMipmap(T2); me.uploads++; return t;
  }
  function kit() { // the tail (its root at the left, its tip at the right), a ball for thoughts, the band behind a title
    let c = canvas(256, 128), g = c.getContext('2d'); g.translate(8, 64); let p = new Path2D(); p.moveTo(0, -46); p.bezierCurveTo(70, -34, 150, -20, 236, -4); p.quadraticCurveTo(243, 1, 236, 5); p.bezierCurveTo(150, 16, 70, 34, 0, 46); p.closePath(); p.whole = 1; clay(g, p, 34); tail = upload(c, null, true);
    c = canvas(96, 96); g = c.getContext('2d'); g.translate(48, 48); p = new Path2D(); p.arc(0, 0, 40, 0, TAU); p.whole = 1; clay(g, p, 40); ball = upload(c, null, true);
    c = canvas(4, 128); g = c.getContext('2d'); const v = g.createLinearGradient(0, 0, 0, 128); for (const [s, a] of [[0, 0], [0.16, 0.34], [0.34, 0.66], [0.66, 0.66], [0.84, 0.34], [1, 0]]) v.addColorStop(s, `rgba(30,12,28,${a})`); g.fillStyle = v; g.fillRect(0, 0, 4, 128); band = upload(c, null, false);
  }
  const free = (b) => { for (const k of ['body', 'ink', 'pic']) if (b[k]) gl.deleteTexture(b[k].t); };
  const keep = (key, make) => { let b = kept.get(key); if (!b) { b = make(); kept.set(key, b); if (kept.size > 14) { let old = null; for (const [k, q] of kept) if (q.seen < frame - 1 && (!old || q.seen < kept.get(old).seen)) old = k; if (old) { free(kept.get(old)); kept.delete(old); } } } b.seen = frame; return b; };

  /* ---- a bubble's shape and letters */
  function bubble(how, text) {
    const S = HOW[how], k = U * ppu, z = S.size * k, T = set(text, { size: z, per: S.per, w: Math.min(VIEW.w * 0.80, 760 * U) * ppu - 2 * S.pad[0] * z, h: Math.min(VIEW.h * 0.30, 420 * U) * ppu, rows: 6 });
    const px = S.pad[0] * T.size, py = S.pad[1] * T.size, w = Math.max(T.w + 2 * px, T.size * 2.3), h = T.h + 2 * py, m = Math.ceil(T.size * (how === 'shout' ? 1.1 : how === 'think' ? 0.75 : 0.55)) + 4, c = canvas(w + 2 * m, h + 2 * m), g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2);
    const p = new Path2D(); outline(p, how, w, h, T.size); p.whole = how !== 'think' ? 1 : 0; clay(g, p, T.size, how === 'think' ? '#eef1ee' : how === 'whisper' ? 'rgba(246,239,224,.93)' : BONE);
    if (how === 'think') { const t = canvas(c.width, c.height), q = t.getContext('2d'); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-atop'; q.shadowColor = 'rgba(110,96,128,.6)'; inner(q, c, -T.size * 0.10, -T.size * 0.15, T.size * 0.3); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.drawImage(t, 0, 0); g.restore(); }
    if (how === 'whisper') { g.setLineDash([T.size * 0.26, T.size * 0.30]); g.lineCap = 'round'; g.lineWidth = T.size * 0.11; g.strokeStyle = '#a08a98'; const q = new Path2D(), i = T.size * 0.2; outline(q, 'say', w - i, h - i, T.size); g.stroke(q); g.setLineDash([]); }
    if (how === 'sing') for (const [x, y, s, a, col] of [[-w / 2 + z * 0.05, -h / 2 + z * 0.02, 1, -0.25, PINK], [w / 2 - z * 0.12, -h / 2 - z * 0.05, 0.82, 0.22, '#1f9c9e'], [w / 2 + z * 0.02, h / 2 - z * 0.2, 0.7, 0.1, PLUM]]) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s * z / 50, s * z / 50); g.fillStyle = g.strokeStyle = BONE; for (const o of [9, 0]) { g.lineWidth = 5 + o; if (!o) g.fillStyle = g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.ellipse(-6, 13, 9 + o / 2, 7 + o / 2, -0.35, 0, TAU); g.fill(); g.beginPath(); g.moveTo(2, 11); g.lineTo(2, -17); g.quadraticCurveTo(5, -8, 15, -6); g.stroke(); } g.restore(); }
    const b = { how, T, ink: null, body: upload(c, null, true), n: -1, all: T.lines.reduce((a, l) => a + letters(l).length, 0), cv: canvas(T.w + T.size * 0.4, T.h + T.size * 0.3), w: w / ppu, h: h / ppu, z: T.size / ppu, bw: c.width / ppu, bh: c.height / ppu }; b.iw = b.cv.width / ppu; b.ih = b.cv.height / ppu; return b;
  }
  function inner(q, c, dx, dy, blur) { const far = 1e4, i = canvas(c.width, c.height), h = i.getContext('2d'); h.fillStyle = '#000'; h.fillRect(0, 0, i.width, i.height); h.globalCompositeOperation = 'destination-out'; h.drawImage(c, 0, 0); q.shadowBlur = blur; q.shadowOffsetX = far + dx; q.shadowOffsetY = dy; q.drawImage(i, -far, 0); }
  function spell(b, text, shown) {
    const len = text.length, cp = [...text].length, n = shown == null || shown >= cp ? b.all : Math.max(0, Math.ceil(shown / len * b.all)); if (n === b.n) return; b.n = n;
    const g = b.cv.getContext('2d'); g.clearRect(0, 0, b.cv.width, b.cv.height); letter(g, b.T, b.cv.width / 2, b.T.size * 0.12, HOW[b.how].ink, n); b.ink = upload(b.cv, b.ink, false);
  }

  /* ---- drawing: everything here is in units of the frame, x right, y down */
  let sx = 1, sy = 1; const V = new Float32Array(8);
  function quad(t, x, y, w, h, o = {}) { // the middle, the size; o: { cut (draw only this much of its length), a (turn), al, dark: [r, g, b], lod, ax, ay (where the middle is, -.5 .. .5) }
    const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0); for (let i = 0; i < 4; i++) { const u = ((i & 1) * (o.cut || 1) - 0.5 - (o.ax || 0)) * w, v = ((i >> 1) - 0.5 - (o.ay || 0)) * h; V[i * 2] = (x + c * u - s * v) * sx - 1; V[i * 2 + 1] = 1 - (y + s * u + c * v) * sy; }
    P.tex('uP', t.t); gl.uniform2fv(P.u.uV, V); const d = o.dark; P.f4('uC', o.al ?? 1, d ? d[0] : -1, d ? d[1] : 0, d ? d[2] : 0).f2('uL', o.lod || 0, o.cut || 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); me.draws++;
  }
  const DARK = [0.10, 0.04, 0.09], over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  /** where a bubble hangs: over the speaker's head and a little to its side, inside the frame, clear of those already there. It keeps to the choice it made */
  function place(key, tip, b, side, taken, low, heads, still) {
    const m = 26 * U, hw = b.bw / 2 - b.z * 0.3, hh = b.bh / 2 - b.z * 0.3, W = VIEW.w, Hh = low, near = b.how === 'think' ? 84 : 66, X = (x) => Math.max(m + hw, Math.min(W - m - hw, x)), Y = (y) => Math.max(m + hh, Math.min(Hh - m - hh, y));
    const box = (c) => [c[0] - hw, c[1] - hh, c[0] + hw, c[1] + hh], up = tip[1] - near * U - hh, tries = [], add = (x, y) => tries.push([X(x), Y(y)]), lean = Math.min(hw * 0.55, 150 * U);
    add(tip[0] + side * lean, up); add(tip[0] - side * lean, up); add(tip[0] + side * hw * 0.92, up); add(tip[0] - side * hw * 0.92, up); let hi = 1e9; for (const q of heads) hi = Math.min(hi, q[1]); if (hi < tip[1]) { add(tip[0] + side * lean, hi - hh - 14 * U); add(tip[0] - side * lean, hi - hh - 14 * U); } for (const t of taken) { add(tip[0] + side * lean, t[1] - hh - 16 * U); add(tip[0] - side * lean, t[1] - hh - 16 * U); } add(tip[0] + side * (hw + 90 * U), tip[1]); add(tip[0] - side * (hw + 90 * U), tip[1]); for (const t of taken) add(tip[0] + side * lean, t[3] + hh + 16 * U);
    const cost = (c) => { const q = box(c), on = tip[0] > q[0] - 20 * U && tip[0] < q[2] + 20 * U && tip[1] > q[1] - 20 * U && tip[1] < q[3] + 46 * U ? 4e4 * U * U : 0; return taken.reduce((a, t) => a + over(q, t) * 6, heads.reduce((a, t) => a + over(q, t) * 2.5, on)) + Math.max(0, Math.hypot(c[0] - tip[0], c[1] - tip[1]) - hh - near * U) * 40 * U; };
    let s = spots.get(key), i = 0, best = 1e18; tries.forEach((c, j) => { const v = cost(c) + j * 300 * U * U; if (v < best) { best = v; i = j; } });
    if (!s || s.seen < frame - 1 || still) { s = { i, off: null }; spots.set(key, s); } else if (s.i !== i && (s.i >= tries.length || cost(tries[s.i]) > best + hw * hh * 1.6)) { const c = tries[i]; s.off = s.at ? [s.at[0] - c[0], s.at[1] - c[1]] : null; s.i = i; }      // something came in its way: it slides over
    s.seen = frame; let c = tries[Math.min(s.i, tries.length - 1)]; if (s.off) { s.off[0] *= 0.86; s.off[1] *= 0.86; if (Math.hypot(...s.off) < 0.5) s.off = null; else c = [c[0] + s.off[0], c[1] + s.off[1]]; } s.at = c; if (spots.size > 40) for (const [k, v] of spots) if (v.seen < frame - 60) spots.delete(k); taken.push(box(c)); return c;
  }
  const pop = (t) => (t == null || t > 0.7 ? 1 : t <= 0 ? 0.25 : 1 - 0.75 * Math.exp(-11 * t) * Math.cos(15 * t));

  function talk(list, cam, low, figs, still) {
    const now = []; for (const b of list) if (b && b.text != null && String(b.text).trim() && !(b.al <= 0.01) && Number.isFinite(+b.x) && Number.isFinite(+b.y)) now.push(b); if (!now.length) return; now.sort((a, b) => (b.age || 0) - (a.age || 0));
    const taken = [], z = cam.zoom, tall = CAT.STAGE.figure * Math.min(VIEW.w, VIEW.h), fx = (x) => (x - cam.x) * z + VIEW.w / 2, fy = (y) => (y - cam.y) * z + VIEW.h / 2;
    const heads = (figs || []).filter((f) => f && !(f.al < 0.3) && Number.isFinite(f.x + f.y)).map((f) => { const h = tall * ((CAT.ANIMALS[f.id] || {}).size || 1); return [fx(f.x - h * 0.3), fy(f.y - h * 1.02), fx(f.x + h * 0.3), fy(f.y - h * 0.45)]; });      // faces are not to be covered
    const put = now.slice(0, 6).map((q) => { const how = HOW[q.how] ? q.how : 'say', text = String(q.text), b = keep(how + '|' + text, () => bubble(how, text)); spell(b, text, q.shown); const tip = [(q.x - cam.x) * z + VIEW.w / 2, (q.y - cam.y) * z + VIEW.h / 2]; return { q, b, how, tip, at: place((q.who || '') + how + text, tip, b, q.side < 0 ? -1 : 1, taken, low, heads, still) }; });
    const drawn = [];      // every tail first: none lies across somebody else's words
    for (const { q, b, how, tip, at } of put) { // a bubble goes as it came: it shrinks into the speaker, never see-through
      const al = 1, fade = q.al == null ? 1 : Math.min(1, q.al), s = pop(q.age) * (1 - (1 - fade) * (1 - fade)), wob = how === 'shout' ? Math.sin(frame * 0.9) * 0.012 * Math.exp(-(q.age || 0) * 1.5) : 0, T0 = [Math.max(-40 * U, Math.min(VIEW.w + 40 * U, tip[0])), Math.max(-40 * U, tip[1])], P0 = (x, y) => [T0[0] + (x - T0[0]) * s, T0[1] + (y - T0[1]) * s], c = P0(at[0], at[1]);
      // the tail: from inside the shape toward the speaker, stopping short of them
      const rx = b.w / 2, ry = b.h / 2, inx = Math.max(-rx * 0.6, Math.min(rx * 0.6, (tip[0] - at[0]) * 0.55)), iny = Math.max(-ry * 0.5, Math.min(ry * 0.5, tip[1] - at[1])), root = P0(at[0] + inx, at[1] + iny), dx = T0[0] - root[0], dy = T0[1] - root[1], d = Math.hypot(dx, dy) || 1, stop = Math.max(0, d - 16 * U), a = Math.atan2(dy, dx), wd = Math.min(b.z * 1.15, 62 * U) * s;
      const thought = how === 'think', dots = []; if (thought) { let e = Math.abs(dy) > 1 ? (ry + b.z * 0.25) * s / d * (d / Math.max(Math.abs(dy), d * 0.5)) : 0.3; e = Math.min(0.62, e * 0.9); for (let i = 0; i < 3; i++) { const t = e + (1 - e) * (0.16 + i * 0.32), age = (q.age == null ? 1 : q.age) - (2 - i) * 0.07; dots.push([root[0] + dx * t + Math.sin(i * 2.4) * 7 * U, root[1] + dy * t, (30 - i * 8.5) * U * pop(age)]); } }
      const tails = (o, ox, oy) => { if (thought) for (const p of dots) quad(ball, p[0] + ox * 0.6, p[1] + oy * 0.6, p[2] * 1.2, p[2] * 1.2, { ...o, lod: o.lod ? 0.6 : 0 }); else if (stop > 8) quad(tail, root[0] + ox, root[1] + oy, stop * 256 / 244, wd, { ...o, a, ax: -0.5 + 8 / 256 }); };
      tails({ al: 0.40 * al, dark: DARK, lod: 3.4 }, 5 * U, 13 * U); tails({ al }, 0, 0);
      drawn.push(() => { quad(b.body, c[0] + 5 * U, c[1] + 13 * U, b.bw * s, b.bh * s, { al: 0.40 * al, dark: DARK, lod: 3.4, a: wob }); tuck(); quad(b.body, c[0], c[1], b.bw * s, b.bh * s, { al, a: wob }); if (b.ink) quad(b.ink, c[0], c[1], b.iw * s, b.ih * s, { al, a: wob }); });
      const tuck = () => { if (thought || stop <= 8) return; const y = Math.min(1, (Math.min(rx / Math.max(1e-3, Math.abs(dx)), ry / Math.max(1e-3, Math.abs(dy))) * d + 34 * U) / stop); quad(tail, root[0], root[1], stop * 256 / 244, wd, { al, a, ax: -0.5 + 8 / 256, cut: y }); };      // where it leaves the bubble it is part of it: no shadow of the bubble there
    }
    for (const f of drawn) f();
  }

  /* ---- cards */
  function title(text) {
    const k = U * ppu, z = 118 * k, T = set(text, { size: z, per: 14, w: VIEW.w * 0.86 * ppu, h: VIEW.h * 0.42 * ppu, rows: 4 }), m = T.size * 0.4, c = canvas(T.w + 2 * m, T.h + 2 * m), g = c.getContext('2d'), e = T.size;
    letter(g, T, c.width / 2, m * 0.9, BONE, 1e9, 0.045, (t, X, Y) => { g.shadowColor = 'rgba(20,6,18,.6)'; g.shadowBlur = e * 0.14; g.shadowOffsetY = e * 0.07; g.strokeStyle = g.fillStyle = '#3d1645'; g.lineWidth = e * 0.27; g.strokeText(t, X, Y + e * 0.05); g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetY = 0; g.strokeStyle = PLUM; g.lineWidth = e * 0.21; g.strokeText(t, X, Y); g.strokeStyle = '#b9a98c'; g.lineWidth = e * 0.09; g.strokeText(t, X + e * 0.008, Y + e * 0.032); });
    g.globalCompositeOperation = 'source-atop'; return { pic: upload(c, null, false), w: c.width / ppu, h: c.height / ppu, band: T.h / ppu + 150 * U };
  }
  function caption(text) {
    const k = U * ppu, z = 43 * k, T = set(text, { size: z, per: VIEW.w > VIEW.h ? 44 : 31, w: VIEW.w * 0.84 * ppu, h: 200 * k, rows: 3 }), px = T.size * 0.85, py = T.size * 0.46, w = T.w + 2 * px, h = T.h + 2 * py, m = 10 * k, c = canvas(w + 2 * m, h + 2 * m), g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2);
    const p = new Path2D(); outline(p, 'say', w, h, T.size * 0.7); g.fillStyle = 'rgba(38,18,36,.84)'; g.fill(p); g.lineWidth = 2.4 * k; g.strokeStyle = 'rgba(246,239,224,.20)'; g.stroke(p); letter(g, T, 0, -T.h / 2, BONE); return { pic: upload(c, null, false), w: c.width / ppu, h: c.height / ppu };
  }
  function cards(list) {
    for (const q of list) { if (!q || q.text == null || !String(q.text).trim()) continue; const al = q.al == null ? 1 : Math.max(0, Math.min(1, q.al)), big = q.how !== 'caption', text = String(q.text); if (al <= 0.004) continue; const c = keep((big ? 't|' : 'c|') + text, () => (big ? title : caption)(text)), e = 1 - (1 - al) * (1 - al);
      if (big) { const y = VIEW.h * 0.42; quad(band, VIEW.w / 2, y, VIEW.w * 1.02, c.band * 1.35 * (0.6 + 0.4 * e), { al }); quad(c.pic, VIEW.w / 2, y, c.w * (0.9 + 0.1 * e), c.h * (0.9 + 0.1 * e), { al }); }
      else quad(c.pic, VIEW.w / 2, VIEW.h - foot() - c.h / 2 + (1 - e) * 26 * U, c.w, c.h, { al }); }
  }
  const lowest = (list) => { let y = VIEW.h; for (const q of list) if (q && q.how === 'caption' && q.al > 0.01 && q.text) { const c = kept.get('c|' + q.text); y = Math.min(y, VIEW.h - foot() - (c ? c.h : 90 * U)); } return y; };

  /* ---- signs: all of them on one sheet, painted when a word changes. signOf(i) -> [u, v, du, dv] of the i-th */
  let said = '';
  me.signs = (list) => {
    const L = list || [], key = L.map((s) => (s && s.text) || '').join('\u0001'); if (key !== said || !signTex) { said = key; if (!key.replace(/\u0001/g, '')) { if (!signTex) signTex = null; return; }
      if (!signs) signs = canvas(SIGN.w * SIGN.cols, SIGN.h * SIGN.rows); const g = signs.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, signs.width, signs.height);
      L.slice(0, SIGN.cols * SIGN.rows).forEach((s, i) => { if (!s || !s.text) return; const T = set(s.text, { size: 78, per: 40, w: SIGN.w - 22, h: SIGN.h - 12, rows: 7, whole: true, least: 0.3 }); g.setTransform(T.sx, 0, 0, 1, (i % SIGN.cols + 0.5) * SIGN.w, Math.floor(i / SIGN.cols) * SIGN.h); letter(g, T, 0, (SIGN.h - T.h) / 2, 'rgba(66,26,44,.94)', 1e9, 0.03); });
      const t = upload(signs, signTex && signTex.w ? signTex : null, true); signTex = t; }
  };
  me.signOf = (i) => [(i % SIGN.cols) / SIGN.cols, Math.floor(i / SIGN.cols) / SIGN.rows, 1 / SIGN.cols, 1 / SIGN.rows];

  /** everything that is said, over the finished picture. Blending is on, premultiplied */
  let was = '';
  me.draw = (stage, cam, w, h, dt = 0) => {
    frame++; me.draws = me.uploads = 0; const B = stage.bubbles, C = stage.cards; if (!(B && B.length) && !(C && C.length)) return;
    const p = w / VIEW.w, u = Math.min(VIEW.w, VIEW.h) / 900; const now = VIEW.w + 'x' + VIEW.h; if (now !== was) { was = now; for (const b of kept.values()) free(b); kept.clear(); spots.clear(); } if (Math.abs(p - ppu) > 1e-4 || u !== U) { for (const b of kept.values()) free(b); kept.clear(); spots.clear(); ppu = p; U = u; } if (!tail) kit();
    sx = 2 / VIEW.w; sy = 2 / VIEW.h; gl.bindVertexArray(null); P.use(); if (B && B.length) talk(B, cam, C && C.length ? lowest(C) : VIEW.h, stage.figures, !(dt > 0)); if (C && C.length) cards(C);
  };
  return me;
}
