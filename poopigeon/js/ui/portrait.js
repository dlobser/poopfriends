// "Who to hit", as a small picture for the card: the person put together out of the same parts as the one down there (js/stage/people.js), or the thing itself, drawn once on a
// 2D canvas when the card is dealt (HEAT: never again until the next card).
import { drawOne } from '../stage/people.js';
const THING = { general: 'statue', cake: 'cake', tuba: 'tuba', coffee: 'cup', cat: 'cat', noodles: 'ramen', snowman: 'snowman', horn: 'alphorn', swan: 'swan', sax: 'sax', gnome: 'gnome', pool: 'pool', grill: 'grill' };
const pages = new WeakMap(); let tmp = null;
/** a page of the art as a canvas: made the first time a part of it is wanted */
function sheet(im) { let c = pages.get(im); if (!c) { c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); pages.set(im, c); } return c; }
export function portrait(canvas, app, card) {
  const g = canvas.getContext('2d'), art = app.art, W = canvas.width, H = canvas.height; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); if (!art || !card) return false;
  const parts = [], put = (s, x, y, sx = 1, sy = sx, a = 0, r = 1, gr = 1, b = 1) => { if (art.frames[s]) parts.push([s, x, y, sx, sy, a, r, gr, b]); }, dots = [], pen = { put, ink: null, shape: (k, x, y, rx, ry, r, gr, b) => { if (k === 4) dots.push([parts.length, x, y, rx, r, gr, b]); } };
  if (card.what) put(THING[card.what] || card.what, 0, 0, 1, 1, 0);
  else { const p = app.run.people[card.who], q = { ...p, x: 0, g: 0, lane: 0, d: 1, sit: 0, ph: 0.5, hit: 0, how: '', alert: 0, jump: 0, open: p.item === 'umbrella' ? 1 : 0, doing: 'stand' }, n = app.run.people.length; drawOne({ clock: 0.4 }, { splats: [], state: { time: 0, phase: 'over' } }, pen, q, { amp: new Float32Array(n), head: new Int16Array(n).fill(-1), next: [] }); }
  if (!parts.length) return false; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [s, x, y, sx, sy, a] of parts) { const f = art.frames[s], c = Math.cos(a), d = Math.sin(a), X = x + f.cx * sx * c - f.cy * sy * d, Y = y + f.cx * sx * d + f.cy * sy * c, w = Math.abs(f.hw * sx * c) + Math.abs(f.hh * sy * d), h = Math.abs(f.hw * sx * d) + Math.abs(f.hh * sy * c); x0 = Math.min(x0, X - w * 0.9); x1 = Math.max(x1, X + w * 0.9); y0 = Math.min(y0, Y - h * 0.94); y1 = Math.max(y1, Y + h * 0.94); }
  // somebody with something very long in front of them: the person matters more than its end
  if (!card.what) { x1 = Math.min(x1, 150); x0 = Math.max(x0, -120); } const k = Math.min((W - 6) / (x1 - x0), (H - 6) / (y1 - y0)), ox = W / 2 - k * (x0 + x1) / 2, oy = H / 2 + k * (y0 + y1) / 2; tmp ||= document.createElement('canvas');
  g.imageSmoothingQuality = 'high'; const dot = (i) => { for (const [at, x, y, r, a, b, c] of dots) if (at === i) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgb(${a * 255},${b * 255},${c * 255})`; g.beginPath(); g.arc(ox + x * k, oy - y * k, Math.max(1, r * k), 0, 7); g.fill(); } };
  parts.forEach(([s, x, y, sx, sy, a, r, gr, b], i) => {
    dot(i); const f = art.frames[s], im = sheet(art.pages[f.page]), w = Math.max(1, Math.round(f.w)), h = Math.max(1, Math.round(f.h)); tmp.width = w; tmp.height = h; const t = tmp.getContext('2d'); t.drawImage(im, f.x, f.y, f.w, f.h, 0, 0, w, h);
    if (r < 0.999 || gr < 0.999 || b < 0.999) { t.globalCompositeOperation = 'multiply'; t.fillStyle = `rgb(${Math.min(255, r * 255)},${Math.min(255, gr * 255)},${Math.min(255, b * 255)})`; t.fillRect(0, 0, w, h); t.globalCompositeOperation = 'destination-in'; t.drawImage(im, f.x, f.y, f.w, f.h, 0, 0, w, h); }
    const c = Math.cos(a), d = Math.sin(a); g.setTransform(k * sx * c, -k * sx * d, k * sy * d, k * sy * c, ox + k * x, oy - k * y); g.drawImage(tmp, f.cx - f.hw, -(f.cy + f.hh), f.hw * 2, f.hh * 2);
  }); dot(parts.length); g.setTransform(1, 0, 0, 1, 0, 0); return true;
}
