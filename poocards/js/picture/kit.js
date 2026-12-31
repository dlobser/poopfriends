// Card Shop, PICTURE: scissors and paper. Shapes are plain lists of points in their own units, wobbled a little as if cut by hand, then
// laid down as flat colour with a soft shadow, a lit edge and a faint grain. Everything down to "drawing" is pure and runs in node.

/* ------------------------------------------------------------------ chance and colour */
export function rng(seed) {
  let a = (Math.floor(seed) * 2654435761 + 1013904223) >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.in = (lo, hi) => lo + (hi - lo) * f(); f.of = (l) => l[Math.floor(f() * l.length)]; f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) % 1000003; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hx = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hx(p.map((v, i) => v + (q[i] - v) * t)); };
export const INK = '#432536', CREAM = '#F6EBD6';
export const light = (c, t = 0.2) => mix(c, '#fff8ec', t);
export const dark = (c, t = 0.2) => mix(c, '#3a1230', t);
/** the same colour, richer and darker */
export const deep = (c, p = 2.4) => hx(rgb(c).map((v) => 255 * (v / 255) ** p));
export const luma = (c) => { const [r, g, b] = rgb(c); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
/** a colour that shows up on c */
export const against = (c, t = 0.22) => (luma(c) > 0.42 ? dark(c, t) : light(c, t));

/* ------------------------------------------------------------------ shapes: a shape is a list of contours, a contour a list of [x, y] (contour.open: a line, not an area) */
/** an SVG path (absolute M L H V C Q A-less Z) as contours, sampled every `step` */
export function path(d, step = 3) {
  const out = [], tok = d.match(/[MLHVCQZ]|-?\d*\.?\d+/g) || []; let i = 0, cmd = '', c = null, x = 0, y = 0;
  const n = () => +tok[i++], line = (X, Y) => { const k = Math.max(1, Math.ceil(Math.hypot(X - x, Y - y) / step)); for (let j = 1; j <= k; j++) c.push([x + (X - x) * j / k, y + (Y - y) * j / k]); x = X; y = Y; };
  const curve = (f, len, X, Y) => { const k = Math.max(4, Math.ceil(len / step)); for (let j = 1; j <= k; j++) c.push(f(j / k)); x = X; y = Y; };
  while (i < tok.length) {
    if (/[A-Z]/.test(tok[i])) cmd = tok[i++];
    if (cmd === 'M') { x = n(); y = n(); c = [[x, y]]; c.open = true; out.push(c); cmd = 'L'; }
    else if (cmd === 'L') line(n(), n()); else if (cmd === 'H') line(n(), y); else if (cmd === 'V') line(x, n());
    else if (cmd === 'C') { const x0 = x, y0 = y, a = n(), b = n(), e = n(), f = n(), g = n(), h = n(); curve((t) => { const u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, s = t * t * t; return [p * x0 + q * a + r * e + s * g, p * y0 + q * b + r * f + s * h]; }, Math.hypot(a - x0, b - y0) + Math.hypot(e - a, f - b) + Math.hypot(g - e, h - f), g, h); }
    else if (cmd === 'Q') { const x0 = x, y0 = y, a = n(), b = n(), g = n(), h = n(); curve((t) => { const u = 1 - t; return [u * u * x0 + 2 * u * t * a + t * t * g, u * u * y0 + 2 * u * t * b + t * t * h]; }, Math.hypot(a - x0, b - y0) + Math.hypot(g - a, h - b), g, h); }
    else if (cmd === 'Z') { const s = c[0]; if (Math.hypot(s[0] - x, s[1] - y) > 0.01) line(s[0], s[1]); c.pop(); c.open = false; x = s[0]; y = s[1]; }
    else i++;
  }
  return out;
}
export const ellipse = (x, y, rx, ry = rx, step = 3) => { const n = Math.max(14, Math.ceil(Math.PI * (rx + ry) / step)), c = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; c.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]); } c.open = false; return c; };
export const poly = (pts, step = 6, open = false) => { const c = [], m = pts.length - (open ? 1 : 0); for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let j = 0; j < k; j++) c.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); } if (open) c.push(pts[pts.length - 1].slice()); c.open = open; return c; };
export const rect = (x, y, w, h, step = 8) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], step);
export const rrect = (x, y, w, h, r, step = 3) => { r = Math.min(r, w / 2, h / 2); const c = r * 0.45, X = x + w, Y = y + h; return path(`M${x + r} ${y} L${X - r} ${y} C${X - c} ${y} ${X} ${y + c} ${X} ${y + r} L${X} ${Y - r} C${X} ${Y - c} ${X - c} ${Y} ${X - r} ${Y} L${x + r} ${Y} C${x + c} ${Y} ${x} ${Y - c} ${x} ${Y - r} L${x} ${y + r} C${x} ${y + c} ${x + c} ${y} ${x + r} ${y} Z`.replace(/-?\d+(\.\d+)?(e-\d+)?/g, (v) => (+v).toFixed(3)), step)[0]; };
export const star = (x, y, n, R, r, rot = -90, step = 5) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = (rot + i * 180 / n) * Math.PI / 180, q = i % 2 ? r : R; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } return poly(p, step); };
/** move, scale, turn */
export function put(cs, { x = 0, y = 0, s = 1, sx = 1, rot = 0 } = {}) {
  const a = rot * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), one = (k) => { const o = k.map(([p, q]) => { const u = p * s * sx, v = q * s; return [x + u * c - v * n, y + u * n + v * c]; }); o.open = k.open; return o; };
  return typeof cs[0]?.[0] === 'number' ? one(cs) : cs.map(one);
}
/** the hand in hand-cut: a slow drift of the edge, closed where the shape is closed. amp in the shape's own units, wave: how long a drift is */
export function wobble(cs, amp, seed, wave = 45) {
  const one = (c, k) => {
    const r = rng(seed * 31 + k * 7 + 5), at = [0]; let L = 0;
    for (let i = 1; i < c.length; i++) at.push(L += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
    if (!c.open) L += Math.hypot(c[0][0] - c[c.length - 1][0], c[0][1] - c[c.length - 1][1]);
    const wav = [1, 0.47, 0.23].map((m, j) => [Math.max(1, Math.round(L / (wave * m) + r() - 0.5)) * Math.PI * 2 / (L || 1), [0.55, 0.32, 0.2][j] * amp, r() * 7, r() * 7]);
    const o = c.map(([x, y], i) => { let dx = 0, dy = 0; for (const [f, a, p, q] of wav) { dx += a * Math.sin(at[i] * f + p); dy += a * Math.sin(at[i] * f + q); } return [x + dx, y + dy]; });
    o.open = c.open; return o;
  };
  return typeof cs[0]?.[0] === 'number' ? one(cs, 0) : cs.map(one);
}
const area = (c) => { let a = 0; for (let i = 0; i < c.length; i++) { const p = c[i], q = c[(i + 1) % c.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
/** all going round the same way, so that overlapping ones melt into one shape */
export const union = (cs) => cs.map((c) => { if (c.open || area(c) >= 0) return c; const o = c.slice().reverse(); o.open = false; return o; });
export function extent(cs, pad = 0) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const c of cs) for (const [x, y] of c) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad }; }

/* ------------------------------------------------------------------ the shapes everybody uses */
export const HEART = path('M0 42 C-22 24 -50 6 -50 -18 C-50 -36 -38 -46 -25 -46 C-12 -46 -3 -38 0 -27 C3 -38 13 -46 26 -46 C39 -46 50 -36 50 -18 C50 6 22 24 0 42 Z');
export const PILE = path('M-50 -15 C-50 -3 -40 0 -29 0 L29 0 C41 0 50 -4 50 -16 C50 -27 43 -33 34 -34 C41 -44 35 -57 22 -58 C27 -69 21 -77 11 -82 C5 -86 2 -91 4 -97 C-9 -94 -17 -85 -17 -75 C-17 -68 -19 -62 -24 -58 C-37 -56 -41 -44 -34 -34 C-44 -33 -50 -26 -50 -15 Z');
export const CREASES = path('M-34 -34 C-24 -26 6 -25 24 -31 M-24 -58 C-14 -51 4 -51 14 -55', 3);
export const DROP = path('M0 -50 C10 -28 30 -8 30 18 C30 38 17 50 0 50 C-17 50 -30 38 -30 18 C-30 -8 -10 -28 0 -50 Z');
export const cloud = (r, w = 100) => { const h = w * 0.5, m = r() < 0.5 ? 1 : -1, cs = [rrect(-w / 2, -h * 0.36, w, h * 0.36, h * 0.18)]; for (const [x, R, y] of [[-0.27, 0.27, 0.34], [-0.05, 0.4, 0.56], [0.2, 0.3, 0.42], [0.36, 0.19, 0.25]]) { const q = h * R * r.in(0.94, 1.08); cs.push(ellipse(m * x * w, -h * y, q * 1.08, q)); } return union(cs); };

/* ------------------------------------------------------------------ drawing: g = { ctx, px } where px is canvas pixels per unit just now */
export function mk(w, h) { const W = Math.max(1, Math.ceil(w)), H = Math.max(1, Math.ceil(h)); if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; } return new OffscreenCanvas(W, H); }
export const free = (c) => { if (c) { c.width = 0; c.height = 0; } };
export const SHADE = [62, 18, 50];
export function trace(cs) { const p = new Path2D(); for (const c of cs) { if (!c.length) continue; p.moveTo(c[0][0], c[0][1]); for (let i = 1; i < c.length; i++) p.lineTo(c[i][0], c[i][1]); if (!c.open) p.closePath(); } return p; }
/** lay a piece of paper down. sh: how far it stands off (units), rim: width of its lit edge, eo: overlaps are holes */
export function lay(g, cs, color, { sh = 0, rim = 0, eo = false, al = 1, deep = 0.3 } = {}) {
  const { ctx, px } = g, p = trace(cs), rule = eo ? 'evenodd' : 'nonzero';
  ctx.save(); ctx.globalAlpha *= al;
  if (sh) { ctx.shadowColor = `rgba(${SHADE},${deep})`; ctx.shadowBlur = sh * 1.5 * px; ctx.shadowOffsetX = sh * 0.3 * px; ctx.shadowOffsetY = sh * 0.75 * px; }
  ctx.fillStyle = rim ? light(color, 0.34) : color; ctx.fill(p, rule); ctx.shadowColor = 'transparent';
  if (rim) { ctx.clip(p, rule); ctx.translate(rim * 0.55, rim); ctx.fillStyle = color; ctx.fill(p, rule); }
  ctx.restore();
}
export function draw(g, cs, color, w, { dash = null, al = 1 } = {}) { const { ctx } = g; ctx.save(); ctx.globalAlpha *= al; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; if (dash) ctx.setLineDash(dash); ctx.stroke(trace(cs)); ctx.restore(); }
/** pieces: [{ c: contours, f: colour, sh, rim, eo, al, w (a line of that width instead of an area), dash }] */
export function paint(g, pieces) { for (const p of pieces) { if (p.clip) { g.ctx.save(); g.ctx.clip(trace(path(p.clip))); } p.w ? draw(g, p.c, p.f, p.w, p) : lay(g, p.c, p.f, p); if (p.clip) g.ctx.restore(); } }
export function piecesBox(ps) { const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }; for (const p of ps) { if (p.clip) continue; const e = extent(p.c, (p.w || 0) / 2); b.x0 = Math.min(b.x0, e.x0); b.y0 = Math.min(b.y0, e.y0); b.x1 = Math.max(b.x1, e.x1); b.y1 = Math.max(b.y1, e.y1); } return b; }

/** a swirl as pieces, base at (0, 0), 100 wide. face: 0 none, 1 glad, 2 asleep, 3 looking up */
export function pilePieces(color, { face = 0, seed = 1, amp = 1.1, sh = 3, rim = 2, crease = 0.3 } = {}) {
  const out = [{ c: wobble(PILE, amp, seed), f: color, sh, rim }, { c: wobble(CREASES, amp * 0.6, seed + 1), f: against(color, crease), w: 3.2 }];
  if (face) {
    if (face === 2) out.push({ c: path('M-19 -21 C-16 -16 -9 -16 -6 -21 M6 -21 C9 -16 16 -16 19 -21'), f: INK, w: 3 });
    else for (const x of [-13, 13]) out.push({ c: [ellipse(x, -22, 8.5, 9.5)], f: '#FFFFFF' }, { c: [ellipse(x + (face === 3 ? 1 : x > 0 ? -2 : 2), face === 3 ? -26 : -21, 4, 4.6)], f: INK });
    out.push({ c: path(face === 2 ? 'M-4 -10 C-2 -7 2 -7 4 -10' : 'M-9 -10 C-5 -3 5 -3 9 -10'), f: INK, w: 3 });
  }
  return out;
}
export const place = (ps, o) => { const s = o.s ?? 1; return ps.map((p) => ({ ...p, c: put(p.c, o), sh: (p.sh || 0) * s, rim: (p.rim || 0) * s, w: p.w ? p.w * s : 0, dash: p.dash ? p.dash.map((d) => d * s) : null })); };

/* ------------------------------------------------------------------ the grain of the paper */
let tile = null;
const TILE = 384;
function grainTile() {
  if (tile) return tile;
  tile = mk(TILE, TILE); const c = tile.getContext('2d'), im = c.createImageData(TILE, TILE), r = rng(77), N = 24, low = Array.from({ length: N * N }, () => r() - 0.5), sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const u = x / TILE * N, v = y / TILE * N, i = Math.floor(u), j = Math.floor(v), a = sm(u - i), b = sm(v - j), at = (p, q) => low[(q % N) * N + (p % N)];
    const m = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b, k = m * 15 + (r() + r() - 1) * 22, o = (y * TILE + x) * 4;
    im.data[o] = k > 0 ? 255 : 60; im.data[o + 1] = k > 0 ? 250 : 20; im.data[o + 2] = k > 0 ? 238 : 48; im.data[o + 3] = Math.abs(k);
  }
  c.putImageData(im, 0, 0); c.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const x = r() * TILE, y = r() * TILE, a = r() * 7, l = r.in(4, 13), b = r.in(-5, 5), dk = r() < 0.5; c.strokeStyle = dk ? 'rgba(80,40,50,.07)' : 'rgba(255,252,240,.13)'; c.lineWidth = r.in(0.6, 1.2);
    for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) { c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 - Math.sin(a) * b, y + oy + Math.sin(a) * l / 2 + Math.cos(a) * b, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke(); } }
  return tile;
}
/** over what is already there, in canvas pixels; U: pixels per card unit */
export function grain(ctx, w, h, U, al = 0.8) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const s = Math.max(0.3, U * 1.25); ctx.scale(s, s); ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = al; ctx.fillStyle = ctx.createPattern(grainTile(), 'repeat'); ctx.fillRect(0, 0, w / s, h / s); ctx.restore(); }

/** the soft shadow a cut-out throws, as a small picture. Returns { img, pad, q }: draw img at (-pad, -pad), 1/q times its size, in the pixels of `src` */
export function shadowOf(src, blur) {
  const q = Math.min(1, 5 / Math.max(1, blur)), pad = Math.ceil(blur * 1.6), W = Math.ceil((src.width + pad * 2) * q), H = Math.ceil((src.height + pad * 2) * q), img = mk(W, H), c = img.getContext('2d'), off = W + 50;
  c.shadowColor = `rgb(${SHADE})`; c.shadowBlur = blur * q; c.shadowOffsetX = off; c.drawImage(src, pad * q - off, pad * q, src.width * q, src.height * q);
  return { img, pad, q };
}
