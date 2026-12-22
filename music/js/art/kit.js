// Scraggle Band art kit: palette, a tiny SVG drawing kit, the ink-wobble filters and the
// data-URL wrapper. Pure string building: no DOM, no imports from the rest of the app.

export const INK = '#1A1023', PAPER = '#FFF8E7', VIO = '#2B1055', PUR = '#7C3AED', MID = '#5B2A9D',
  LIL = '#C4B5FD', PINK = '#FF4FA3', YEL = '#FFD23F', MINT = '#3DDC97', SKY = '#38BDF8', TAN = '#FF8A3D',
  W = '#fff', ROSE = '#E0257F';

// ---------- seeded scribble randomness (so every drawing is identical on every run) ----------
let _s = 7;
export const seed = (n) => { _s = n; };
export const rnd = () => { _s = (_s * 16807) % 2147483647; return _s / 2147483647; };
export const f1 = (n) => Math.round(n * 10) / 10;

// ---------- primitives ----------
export const p = (d, f, w = 3.2) => `<path d="${d}" fill="${f || 'none'}" stroke="${INK}" stroke-width="${w}"/>`;
export const ln = (d, w = 1.5, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
export const cl = (d, c, w = 3) => ln(d, w, c);
export const e = (cx, cy, rx, ry, f, w = 2.6) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${INK}" stroke-width="${w}"/>`;
export const dot = (cx, cy, r, f = INK) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}"/>`;
export const limb = (d, c, w = 8) => ln(d, w + 5.4) + ln(d, w, c);
export const g = (t, inner) => `<g transform="${t}">${inner}</g>`;
export const pick = (k, a, b, c) => (k === 1 ? b : k === 2 ? c : a);

export function hatch(x, y, n, step, len, ang = 65, w = 1.3, col = INK) {
  const a = ang * Math.PI / 180, cx = Math.cos(a), sy = Math.sin(a);
  let d = '';
  for (let i = 0; i < n; i++) {
    const l = len * (0.5 + 0.5 * rnd()), px = x + i * step + (rnd() - 0.5) * step * 0.5, py = y + (rnd() - 0.5) * 2.4;
    d += `M${f1(px)} ${f1(py)}l${f1(cx * l)} ${f1(sy * l)}`;
  }
  return ln(d, w, col);
}
export const xhatch = (x, y, n, step, len, w = 1.2, col = INK) =>
  hatch(x, y, n, step, len, 62, w, col) + hatch(x + len * 0.45, y, n, step, len, 118, w, col);

// lumpy closed blob path
export function blob(cx, cy, rx, ry, n, jit) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.2832, r = 1 + (rnd() - 0.5) * jit;
    pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 1; i <= n; i++) {
    const a = pts[i - 1], b = pts[i % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    d += `Q${f1(mx + (mx - cx) * 0.36)} ${f1(my + (my - cy) * 0.36)} ${f1(b[0])} ${f1(b[1])}`;
  }
  return d + 'Z';
}

// spiky fur / quill outline. Angles in degrees, clockwise from 3 o'clock (screen coordinates).
// Goes from a0 to a1 with n tips; valleys on (rx1, ry1), tips on (rx2, ry2). Closed with a straight line.
export function spikes(cx, cy, rx1, ry1, rx2, ry2, n, a0 = 0, a1 = 360, jit = 0.12) {
  const full = Math.abs(a1 - a0) >= 360;
  const at = (deg, rx, ry) => {
    const a = deg * Math.PI / 180;
    return `${f1(cx + Math.cos(a) * rx)} ${f1(cy + Math.sin(a) * ry)}`;
  };
  const stepA = (a1 - a0) / n;
  let d = 'M' + at(a0, rx1, ry1);
  for (let i = 0; i < n; i++) {
    const k = 1 + (rnd() - 0.5) * jit * 2, lean = (rnd() - 0.5) * stepA * 0.5;
    d += 'L' + at(a0 + (i + 0.5) * stepA + lean, rx2 * k, ry2 * k);
    if (!(full && i === n - 1)) d += 'L' + at(a0 + (i + 1) * stepA, rx1, ry1);
  }
  return d + 'Z';
}

// a little eighth note (a drawing, not a glyph)
export const note = (x, y, s = 1, c = INK) => g(`translate(${x} ${y}) scale(${s})`,
  `<ellipse cx="0" cy="0" rx="3.6" ry="2.8" fill="${c}" transform="rotate(-20)"/>` + ln('M3 -1 L3 -13 Q8 -11 8 -6', 1.8, c));

// 5-point star path centred on (x, y)
export function starPath(x, y, r, r2 = r * 0.45, rot = -90) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (rot + i * 36) * Math.PI / 180, rr = i % 2 ? r2 : r;
    d += (i ? 'L' : 'M') + f1(x + Math.cos(a) * rr) + ' ' + f1(y + Math.sin(a) * rr);
  }
  return d + 'Z';
}

// ---------- faces: every one happy, sleepy, dopey or silly ----------
// open eye: white ball, pupil pushed (px, py) off centre, a shine dot on big pupils
export const eye = (cx, cy, rx, ry, px = 0, py = 0, pr = 3) =>
  e(cx, cy, rx, ry, W, 2.6) + dot(f1(cx + px), f1(cy + py), pr) +
  (pr >= 3 ? dot(f1(cx + px - pr * 0.32), f1(cy + py - pr * 0.36), f1(pr * 0.3), W) : '');

// heavy sleepy eyelid: covers the top `frac` of an eye
export function lid(cx, cy, rx, ry, col, frac = 0.5, sag = 1.8) {
  rx += 0.7; ry += 0.7;
  const yl = cy - ry + 2 * ry * frac, xw = rx * Math.sqrt(Math.max(0, 1 - ((yl - cy) / ry) ** 2));
  return p(`M${f1(cx - xw)} ${f1(yl)}A${f1(rx)} ${f1(ry)} 0 ${frac > 0.5 ? 1 : 0} 1 ${f1(cx + xw)} ${f1(yl)}Q${cx} ${f1(yl + sag)} ${f1(cx - xw)} ${f1(yl)}Z`, col, 2.4);
}
export const sleepy = (cx, cy, rx, ry, px, py, pr, col, frac = 0.52, sag = 1.8) =>
  eye(cx, cy, rx, ry, px, py, pr) + lid(cx, cy, rx, ry, col, frac, sag);

// "^" eye, squeezed shut with joy
export const joy = (cx, cy, w, sw = 2.8, c = INK) =>
  ln(`M${f1(cx - w)} ${f1(cy + w * 0.4)}Q${cx} ${f1(cy - w * 1.1)} ${f1(cx + w)} ${f1(cy + w * 0.4)}`, sw, c);
// "u" eye, peacefully asleep, with two lashes
export const snooze = (cx, cy, w, sw = 2.6, c = INK) =>
  ln(`M${f1(cx - w)} ${f1(cy - w * 0.25)}Q${cx} ${f1(cy + w * 0.9)} ${f1(cx + w)} ${f1(cy - w * 0.25)}`, sw, c) +
  ln(`M${f1(cx - w * 0.55)} ${f1(cy + w * 0.28)}l${f1(-w * 0.25)} ${f1(w * 0.4)}M${f1(cx + w * 0.55)} ${f1(cy + w * 0.28)}l${f1(w * 0.25)} ${f1(w * 0.4)}`, 1.3, c);

export const blush = (cx, cy, rx = 5.5, ry = 3.6, c = PINK, o = 0.6) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}"/>` +
  ln(`M${f1(cx - rx * 0.45)} ${f1(cy - ry * 0.5)}l-1.2 ${f1(ry)}M${f1(cx + rx * 0.2)} ${f1(cy - ry * 0.5)}l-1.2 ${f1(ry)}`, 0.9);

const quad = (x1, y1, cx, cy, x2, y2) => (u) =>
  [(1 - u) * (1 - u) * x1 + 2 * u * (1 - u) * cx + u * u * x2, (1 - u) * (1 - u) * y1 + 2 * u * (1 - u) * cy + u * u * y2];

// closed smile from corner to corner, sagging by d, with little cheek ticks
export function grin(x1, y1, x2, y2, d, w = 2.6) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return ln(`M${x1} ${y1}Q${f1(mx)} ${f1(my + 2 * d)} ${x2} ${y2}`, w) +
    ln(`M${f1(x1 - 1.6)} ${f1(y1 - 2.4)}q-1.6 2.2 0.6 4.2M${f1(x2 + 1.6)} ${f1(y2 - 2.4)}q1.6 2.2 -0.6 4.2`, 1.3);
}

// big open laughing mouth: dark inside, a pink tongue, and at most a couple of square gap teeth
export function laugh(x1, y1, x2, y2, d, o = {}) {
  const { t = d * 0.14, tongue = true, teeth = [], fill = VIO, w = 2.4, tc = PINK } = o;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, cbx = mx, cby = my + 2 * d, cty = my + 2 * t;
  const B = quad(x1, y1, cbx, cby, x2, y2), T = quad(x1, y1, mx, cty, x2, y2);
  const out = `M${x1} ${y1}Q${f1(cbx)} ${f1(cby)} ${x2} ${y2}Q${f1(mx)} ${f1(cty)} ${x1} ${y1}Z`;
  let s = p(out, fill, w);
  if (tongue) {
    const u0 = 0.22, u1 = 0.78, a = B(u0), b = B(u1);
    // control point of the sub-curve (the quadratic's blossom)
    const bl = (v0, c, v1) => (1 - u0) * (1 - u1) * v0 + ((1 - u0) * u1 + u0 * (1 - u1)) * c + u0 * u1 * v1;
    s += p(`M${f1(a[0])} ${f1(a[1])}Q${f1(bl(x1, cbx, x2))} ${f1(bl(y1, cby, y2))} ${f1(b[0])} ${f1(b[1])}Q${f1(mx)} ${f1(my + d * 0.22)} ${f1(a[0])} ${f1(a[1])}Z`, tc, 1.3);
    s += ln(`M${f1(mx)} ${f1(my + d * 0.62)}v${f1(d * 0.22)}`, 1);
    s += ln(out, w);
  }
  const tw = Math.abs(x2 - x1) * 0.15, th = d * 0.4;
  for (const u of teeth) {
    const l = T(u - 0.075), r = T(u + 0.075);
    s += p(`M${f1(l[0])} ${f1(l[1] - 0.4)}v${f1(th)}q${f1(tw / 2)} ${f1(th * 0.3)} ${f1(r[0] - l[0])} ${f1(r[1] - l[1])}V${f1(r[1] - 0.4)}Z`, W, 1.3);
  }
  return s;
}

// closed smile with the tongue poking out (a "blep") at position u along the smile
export function blep(x1, y1, x2, y2, d, u = 0.5, tw = 8, th = 8, w = 2.6) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, B = quad(x1, y1, mx, my + 2 * d, x2, y2);
  const du = tw / 2 / Math.abs(x2 - x1), a = B(u - du), b = B(u + du), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
  return p(`M${f1(a[0])} ${f1(a[1])}Q${f1(a[0] - 0.6)} ${f1(cy + th)} ${f1(cx)} ${f1(cy + th)}Q${f1(b[0] + 0.6)} ${f1(cy + th)} ${f1(b[0])} ${f1(b[1])}Z`, PINK, 1.6) +
    ln(`M${f1(cx)} ${f1(cy + 1)}v${f1(th * 0.55)}`, 1) + grin(x1, y1, x2, y2, d, w);
}

// one or two square buck teeth hanging from a point
export const tooth = (x, y, tw = 5, th = 5) => p(`M${x} ${y}v${th}q${f1(tw / 2)} ${f1(th * 0.32)} ${tw} 0v${-th}Z`, W, 1.3);

// ---------- filters (live inside each image, rasterised once by the browser) ----------
// wobbly double-printed ink line for full-body poses (pose units)
export const F_INK = `<filter id="ink" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="3" result="n1"/>
<feDisplacementMap in="SourceGraphic" in2="n1" scale="5.6" xChannelSelector="R" yChannelSelector="G" result="a"/>
<feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="1" seed="12" result="n2"/>
<feDisplacementMap in="SourceGraphic" in2="n2" scale="3.8" xChannelSelector="G" yChannelSelector="B" result="b"/>
<feMerge><feMergeNode in="b"/><feMergeNode in="a"/></feMerge></filter>`;

// die-cut sticker: wobbly ink, paper border, ink edge, hard offset shadow (head-sticker units)
export const F_STK = `<filter id="stk" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.048" numOctaves="2" seed="7" result="n1"/>
<feDisplacementMap in="SourceGraphic" in2="n1" scale="4.2" xChannelSelector="R" yChannelSelector="G" result="a"/>
<feTurbulence type="fractalNoise" baseFrequency="0.095" numOctaves="1" seed="21" result="n2"/>
<feDisplacementMap in="SourceGraphic" in2="n2" scale="2.5" xChannelSelector="G" yChannelSelector="B" result="b"/>
<feMerge result="g"><feMergeNode in="b"/><feMergeNode in="a"/></feMerge>
<feColorMatrix in="g" type="matrix" values="0 0 0 0 1  0 0 0 0 .973  0 0 0 0 .906  0 0 0 1 0" result="w"/>
<feMorphology in="w" operator="dilate" radius="2.9" result="border"/>
<feColorMatrix in="border" type="matrix" values="0 0 0 0 .102  0 0 0 0 .063  0 0 0 0 .137  0 0 0 1 0" result="k"/>
<feMorphology in="k" operator="dilate" radius="1.2" result="cut"/>
<feOffset in="cut" dx="1.9" dy="2.4" result="sh"/>
<feMerge><feMergeNode in="sh"/><feMergeNode in="cut"/><feMergeNode in="border"/><feMergeNode in="g"/></feMerge></filter>`;

// gentle wobble for the big backdrops (backdrop units)
export const F_WOB = `<filter id="wob" x="-3%" y="-3%" width="106%" height="106%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.013" numOctaves="2" seed="3"/>
<feDisplacementMap in="SourceGraphic" scale="13" xChannelSelector="R" yChannelSelector="G"/></filter>`;

// ---------- output ----------
export const svgDoc = (vb, inner, attrs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${attrs}>${inner}</svg>`;
export const toURL = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/\n\s*/g, ''));

const memo = new Map();
export function cached(key, make) {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key);
}
