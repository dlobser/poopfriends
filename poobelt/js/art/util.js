// Small Canvas 2D helpers shared by everything in art/.
export const TAU = Math.PI * 2;
export const LINE = '#3b2414';                 // outlines: dark brown, never black
export const INK = '#2f212b', BONE = '#efe6d6', PLUM = '#5c2666', GOLD = '#fabc34';   // the look shared with Flushed
export const PCOL = ['#ee4290', '#1fb0ae'];    // the two players: hot pink and teal
export const PDARK = ['#8c1450', '#0a525c'];
export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** A finite number or the fallback: other modules' NaNs stop here. */
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const css = (c, a) => {
  const r = Math.round(clamp(c[0], 0, 1) * 255), g = Math.round(clamp(c[1], 0, 1) * 255), b = Math.round(clamp(c[2], 0, 1) * 255);
  return a === undefined ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
};
/** Repeatable noise 0..1 from an integer. */
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function ell(c, x, y, rx, ry = rx, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); }
export function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
export function poly(c, pts, close = true) {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  if (close) c.closePath();
}
/** Fill then outline the current path. */
export function fs(c, fill, lw, line = LINE) {
  c.fillStyle = fill; c.fill();
  if (lw > 0) { c.lineWidth = lw; c.strokeStyle = line; c.stroke(); }
}
export function line(c, x0, y0, x1, y1, w, col = LINE) {
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = w; c.strokeStyle = col; c.stroke();
}
/** An outlined round-ended tube, bent through a control point: arms, legs, necks, trunks. */
export function tube(c, x0, y0, cx, cy, x1, y1, w, fill, lw) {
  c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1);
  c.lineWidth = w + lw * 2; c.strokeStyle = LINE; c.stroke();
  c.lineWidth = w; c.strokeStyle = fill; c.stroke();
}
/** Path round two circles joined by their outer tangents (a pear or a bean). */
export function hull(c, x0, y0, r0, x1, y1, r1) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  c.beginPath();
  if (d <= Math.abs(r0 - r1) + 0.01) { if (r0 > r1) c.arc(x0, y0, r0, 0, TAU); else c.arc(x1, y1, r1, 0, TAU); return; }
  const a = Math.atan2(y1 - y0, x1 - x0), b = Math.acos(clamp((r0 - r1) / d, -1, 1));
  c.arc(x0, y0, r0, a + b, a - b + TAU);
  c.arc(x1, y1, r1, a - b, a + b);
  c.closePath();
}
/** Lettering in the manner of the titles: solid, standing on a plum edge, with a soft dark breath round it. Centred. */
export function say(c, text, x, y, size, fill = BONE, edge = PLUM, align = 'center') {
  c.font = `900 ${size.toFixed(1)}px ${FONT}`;
  c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round'; const d = size * 0.075;
  c.lineWidth = size * 0.34; c.strokeStyle = 'rgba(19,17,20,.22)'; c.strokeText(text, x, y + d);
  c.lineWidth = size * 0.17; c.strokeStyle = edge; c.strokeText(text, x, y + d); c.strokeText(text, x, y);
  c.lineWidth = size * 0.035; c.strokeStyle = fill; c.strokeText(text, x, y); c.fillStyle = fill; c.fillText(text, x, y);
}
/** Outlined comic lettering, centred. */
export function word(c, text, x, y, size, fill, stroke = LINE, sw = size * 0.22, align = 'center') {
  c.font = `900 ${size.toFixed(1)}px ${FONT}`;
  c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = sw; c.strokeStyle = stroke; c.strokeText(text, x, y);
  c.fillStyle = fill; c.fillText(text, x, y);
}
