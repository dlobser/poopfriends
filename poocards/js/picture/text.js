// Card Shop, PICTURE: lettering. layoutText() is pure (it is handed a way to measure) and says where every line or letter stands, in
// units from the item's (x, y); boxPieces() cuts the bubble, plate or ribbon round the words; drawWords() puts the letters down.
import { rng, hash, light, dark, luma, path, ellipse, poly, rrect, wobble, union, piecesBox, extent } from './kit.js';

const RAD = Math.PI / 180;
// scripts whose letters join up or stack: never taken apart letter by letter
const JOINED = /[\u0590-\u08ff\u0900-\u0dff\ufb1d-\ufdff\ufe70-\ufeff]/, CJK = /[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/;
let seg = null;
export function letters(s) { if (JOINED.test(s)) return s.split(/(?<=\s)/); if (typeof Intl !== 'undefined' && Intl.Segmenter) { seg ||= new Intl.Segmenter(undefined, { granularity: 'grapheme' }); return [...seg.segment(s)].map((x) => x.segment); } return [...s]; }

/** break one paragraph so that no line is wider than `max` (ems). width(text) -> ems. A word wider than the line stays whole. */
export function wrapLine(text, max, width) {
  if (!max || width(text) <= max) return [text];
  const words = CJK.test(text) ? [...text].reduce((a, c) => { if (a.length && !CJK.test(c) && !CJK.test(a[a.length - 1].slice(-1)) && !/\s$/.test(a[a.length - 1])) a[a.length - 1] += c; else a.push(c); return a; }, []) : text.match(/\S+\s*|^\s+/g) || [text], out = []; let line = '';
  for (const w of words) { if (line && width((line + w).trimEnd()) > max) { out.push(line.trimEnd()); line = w.trimStart(); } else line += w; }
  out.push(line.trimEnd()); return out;
}
/** the same number of lines, evened out (a heading looks wrong with one word left over) */
export function wrapEven(text, max, width) {
  const first = wrapLine(text, max, width); if (first.length < 2 || first.length > 8) return first;
  let lo = max * 0.45, hi = max; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2, t = wrapLine(text, m, width); if (t.length <= first.length && t.every((l) => width(l) <= m + 1e-6)) hi = m; else lo = m; }
  return wrapLine(text, hi, width);
}
/**
 * measure(text) -> { w, l, r, a, d } in ems: advance; ink left of the start, right of the start, above and below the baseline.
 * -> { size, lines: [{ text, w, x, y, rm, glyphs? }], R, cap, words: box, ink: box } ; everything in units, (0, 0) = the item's (x, y)
 */
export function layoutText(it, measure) {
  const S = it.size, joined = JOINED.test(it.text), ls = joined ? 0 : it.ls, txt = it.caps ? it.text.toUpperCase() : it.text, n1 = (s) => Math.max(0, letters(s).length - 1);
  const width = (s) => (s ? measure(s).w + (ls ? n1(s) * ls : 0) : 0), max = it.wrap ? it.wrap / S : 0, wrap = it.align === 'center' ? wrapEven : wrapLine;
  const rows = txt.replace(/\r/g, '').split('\n').flatMap((p) => wrap(p.replace(/\t/g, '  '), max, width)), H = measure('H'), cap = (H.a || 0.7) * S, pitch = it.lh * S, W = Math.max(...rows.map(width), 0.02) * S, n = rows.length;
  const top = -(cap + pitch * (n - 1)) / 2, lines = rows.map((text, i) => { const w = width(text) * S; return { text, w, x: it.align === 'left' ? -W / 2 : it.align === 'right' ? W / 2 - w : -w / 2, y: top + cap + pitch * i }; });
  // bent: the middle of the block has radius R (signed); a point (x, y) of the straight block goes to angle x / rm on radius R - y
  let R = 0, shift = 0; const arc = Math.abs(it.arc) < 1 ? 0 : it.arc * RAD;
  if (arc) {
    R = W / arc; const s = Math.sign(R);
    for (const l of lines) { const m = l.y - cap / 2; R = s * Math.max(Math.abs(R), s * m + Math.max(l.w, 2 * Math.abs(l.x), 2 * Math.abs(l.x + l.w)) / (330 * RAD), s * m + cap * 0.75); }
  }
  for (const l of lines) l.rm = R - (l.y - cap / 2);
  const cutUp = arc || ls;
  for (const l of lines) if (cutUp && l.text) {
    const g = letters(l.text); let pre = '', at = 0, k = 0; l.glyphs = [];
    for (const c of g) { pre += c; const e = measure(pre).w; l.glyphs.push({ c, x: l.x + (at + k * ls) * S, w: (e - at) * S, m: measure(c) }); at = e; k++; }
  }
  const far = (b, x, y) => { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }, none = () => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  if (arc) {
    const b = none(); for (const l of lines) for (const g of l.glyphs || []) { const t = (g.x + g.w / 2) / l.rm; for (const y of [l.y, l.y - cap]) for (const x of [-g.w / 2, g.w / 2]) far(b, (R - y) * Math.sin(t) + x * Math.cos(t), R - (R - y) * Math.cos(t) + x * Math.sin(t)); }
    if (b.y0 < b.y1) shift = -(b.y0 + b.y1) / 2;
  }
  const L = { size: S, lines, R, shift, cap, pitch, W, words: none(), ink: none() };
  L.bend = (x, y, rm) => { if (!R) return [x, y]; const t = x / (rm || R), q = R - y; return [q * Math.sin(t), R - q * Math.cos(t) + shift]; };
  for (const l of lines) {
    if (l.glyphs) for (const g of l.glyphs) {
      const t = R ? (g.x + g.w / 2) / l.rm : 0, [cx, cy] = R ? L.bend(g.x + g.w / 2, l.y, l.rm) : [g.x + g.w / 2, l.y]; g.cx = cx; g.cy = cy; g.t = t; const c = Math.cos(t), s = Math.sin(t), p = (b, x, y) => far(b, cx + x * c - y * s, cy + x * s + y * c), h = g.w / 2;
      for (const x of [-h, h]) { p(L.words, x, -cap); p(L.words, x, 0); } if (g.c.trim()) for (const x of [Math.min(-h, -h - g.m.l * S), Math.max(h, -h + g.m.r * S)]) for (const y of [-Math.max(g.m.a * S, cap * 0.7), g.m.d * S]) p(L.ink, x, y);
    } else { const m = measure(l.text || 'x'); far(L.words, l.x, l.y - cap); far(L.words, l.x + l.w, l.y); far(L.ink, l.x - m.l * S, l.y - Math.max(m.a * S, cap)); far(L.ink, l.x + Math.max(l.w, m.r * S), l.y + Math.max(0, m.d * S)); }
  }
  if (!(L.ink.x0 < L.ink.x1)) { far(L.ink, -W / 2, -cap / 2); far(L.ink, W / 2, cap / 2); } if (!(L.words.x0 < L.words.x1)) Object.assign(L.words, L.ink);
  const o = (it.outline ? it.outline.w * S : 0); L.edge = o; L.ink.x0 -= o; L.ink.y0 -= o; L.ink.x1 += o; L.ink.y1 += o;
  return L;
}

/* ------------------------------------------------------------------ what the words sit on */
const SN = 2.7;      // how square a bubble is
const rim = (A, B, a) => { const c = Math.abs(Math.cos(a)) / A, s = Math.abs(Math.sin(a)) / B; return (c ** SN + s ** SN) ** (-1 / SN); };
const blob = (A, B, step) => { const n = Math.max(40, Math.ceil((A + B) * 3 / step)), c = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), p = 2 / SN; c.push([A * Math.sign(x) * Math.abs(x) ** p, B * Math.sign(y) * Math.abs(y) ** p]); } c.open = false; return c; };
/** places evenly along a bubble's edge: [x, y, angle] */
function along(A, B, n) { const b = blob(A, B, 2), at = [0]; for (let i = 1; i <= b.length; i++) { const p = b[i - 1], q = b[i % b.length]; at.push(at[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); } const L = at[b.length], out = []; let k = 0; for (let i = 0; i < n; i++) { while (at[k + 1] < i * L / n) k++; const [x, y] = b[k % b.length]; out.push([x, y, Math.atan2(y, x)]); } return { p: out, L }; }

/** -> { ps: pieces, box: the body without its tail, tip: [x, y] | null } ; T: where the tail points, in units from the item */
export function boxPieces(it, L, T) {
  const S = L.size, c = it.boxColor, sd = hash(it.box + it.text.length) % 900, step = Math.max(2, S * 0.045), amp = Math.min(5, 0.7 + S * 0.014), sh = Math.min(12, 2.5 + S * 0.035), rm = Math.min(3.4, 0.9 + S * 0.01), P = (cs, f = c, o = {}) => ({ c: wobble(cs, o.amp ?? amp, sd + (o.sd || 0), S * 1.1 + 24), f, sh: o.sh ?? 0, rim: o.rim ?? rm });
  // the words' own box, given room for tails of letters and for an outline
  const w = L.words, k = L.ink, X0 = Math.min(w.x0, k.x0), X1 = Math.max(w.x1, k.x1), Y0 = Math.min(w.y0, k.y0 + S * 0.06), Y1 = Math.max(w.y1 + S * 0.04, k.y1 - S * 0.1), cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2, hw = (X1 - X0) / 2, hh = (Y1 - Y0) / 2, mv = (cs) => cs.map((q) => { const o = q.map(([x, y]) => [x + cx, y + cy]); o.open = q.open; return o; });
  if (it.box === 'plate') { const px = S * 0.5, py = S * 0.4, body = P(mv([rrect(-hw - px, -hh - py, 2 * (hw + px), 2 * (hh + py), S * 0.34, step)])), i = S * 0.13; return { ps: [body, { c: mv([rrect(-hw - px + i, -hh - py + i, 2 * (hw + px - i), 2 * (hh + py - i), S * 0.24, step)]), f: luma(c) > 0.42 ? dark(c, 0.24) : light(c, 0.4), w: Math.max(1.2, S * 0.026), dash: [S * 0.1, S * 0.1] }], box: extent(body.c), tip: null }; }
  if (it.box === 'strip') {
    const ps = L.lines.filter((l) => l.text.trim()).map((l, i) => { const r = rng(sd + i), o1 = L.edge, a = l.x - S * 0.32 - o1, b = l.x + l.w + S * 0.32 + o1, y0 = l.y - L.cap - S * 0.25 - o1, y1 = l.y + S * 0.27 + o1, t = r.in(-0.02, 0.02) * S, pts = [], n = 5, h = y1 - y0; pts.push([a, y0 + t]); pts.push([b, y0 - t]); for (let j = 1; j < n * 2; j++) pts.push([b + (j % 2 ? S * 0.07 : 0), y0 - t + h * j / (n * 2)]); pts.push([b, y1 - t], [a, y1 + t]); for (let j = n * 2 - 1; j > 0; j--) pts.push([a - (j % 2 ? S * 0.07 : 0), y0 + t + h * j / (n * 2)]);
      const q = poly(pts, step * 1.5), o = q.map(([x, y]) => L.bend(x, y, l.rm)); o.open = false; return P([o], c, { amp: amp * 0.4, sh: i ? sh * 0.4 : 0, sd: i }); });
    if (!ps.length) ps.push(P([rrect(-S * 0.4, -S * 0.5, S * 0.8, S, S * 0.05, step)])); return { ps, box: piecesBox(ps), tip: null };
  }
  if (it.box === 'ribbon') {
    const n = L.lines.length, y0 = L.lines[0].y - L.cap - S * 0.36 - L.edge * 0.6, y1 = L.lines[n - 1].y + S * 0.36 + L.edge * 0.6, a = L.W / 2 + S * 0.42 + L.edge, dy = Math.min(S * 0.3, (y1 - y0) * 0.24), tl = S * 1.05, B = (d) => path(d, step).map((q) => { const o = q.map(([x, y]) => L.bend(x, y)); o.open = q.open; return o; }), ps = [];
    for (const s of [-1, 1]) { ps.push(P(B(`M${s * (a - S * 0.42)} ${y0 + dy} L${s * (a + tl)} ${y0 + dy} L${s * (a + tl - S * 0.36)} ${(y0 + y1) / 2 + dy} L${s * (a + tl)} ${y1 + dy} L${s * (a - S * 0.42)} ${y1 + dy} Z`), dark(c, 0.13), { sd: s, amp: amp * 0.7 })); ps.push({ c: B(`M${s * a} ${y1 - 0.5} L${s * (a - S * 0.42)} ${y1 + dy} L${s * (a - S * 0.42)} ${y1 - 0.5} Z`), f: dark(c, 0.42) }); }
    ps.push(P(B(`M${-a} ${y0} L${a} ${y0} L${a} ${y1} L${-a} ${y1} Z`), c, { sh: sh * 0.5, amp: amp * 0.7 })); const i = S * 0.12; for (const y of [y0 + i, y1 - i]) ps.push({ c: [poly([[-a + i, y], [a - i, y]], step, true).map(([x, q]) => L.bend(x, q))].map((q) => { q.open = true; return q; }), f: luma(c) > 0.42 ? dark(c, 0.2) : light(c, 0.4), w: Math.max(1.2, S * 0.024), dash: [S * 0.1, S * 0.1] });
    return { ps, box: piecesBox(ps), tip: null };
  }
  // the round ones: big enough that every line's corners are inside with room to spare
  let A = hw + S * 0.5, B = hh + S * 0.5; const G = S * 0.2, corner = []; if (L.R) for (const x of [X0 - G, X1 + G]) for (const y of [Y0 - G, Y1 + G]) corner.push([x - cx, y - cy]); else for (const l of L.lines) if (l.w) for (const x of [l.x - G, l.x + l.w + G]) for (const y of [l.y - L.cap - G, l.y + G * 1.35]) corner.push([x - cx, y - cy]);
  const g = Math.max(1, ...corner.map(([x, y]) => ((Math.abs(x) / A) ** SN + (Math.abs(y) / B) ** SN) ** (1 / SN))); A *= g; B *= g; B = Math.max(B, A * 0.3);
  const t = T ? [T.x - cx, T.y - cy] : null, a = t ? Math.atan2(t[1], t[0]) : 0, far = t ? Math.hypot(...t) : 0, r0 = rim(A, B, a), tail = t && far > r0 * 1.06, m = Math.min(A, B), seed = rng(sd + 3);
  let cs; const extraPs = [];
  if (it.box === 'say') cs = [blob(A, B, step)];
  else if (it.box === 'think') { const bump = Math.max(m * 0.4, S * 0.3), n = Math.max(8, Math.round(along(A, B, 1).L / (bump * 1.25))); cs = [blob(A * 0.98, B * 0.98, step), ...along(A * 0.93, B * 0.93, n).p.map(([x, y]) => { const q = bump * seed.in(0.78, 0.98); return ellipse(x, y, q, q * 0.92, step); })]; }
  else { const burst = it.box === 'burst', e = Math.min(m * (burst ? 0.3 : 0.46), S * (burst ? 0.62 : 0.95)), n = Math.max(9, Math.round(along(A, B, 1).L / (e * (burst ? 1.02 : 1.5)))), ring = along(A, B, n * 2).p, pts = ring.map(([x, y], i) => { const o = i % 2 ? 0 : e * (burst ? 1 : seed.in(0.62, 1.15)), l = Math.hypot(x / A / A, y / B / B); return [x + x / A / A / l * o, y + y / B / B / l * o]; }); cs = [poly(pts, step * 1.5)]; if (burst) extraPs.push(P(mv([blob(A * 0.97, B * 0.97, step)]), light(c, luma(c) > 0.85 ? 0.7 : 0.26), { amp: amp * 0.6, sh: sh * 0.25, rim: rm * 0.7 })); }
  const bodyBox = extent(mv(cs)); let tip = null;
  if (tail && it.box === 'think') { const gap = far - r0, s0 = m * 0.24; for (const [f, q] of gap > s0 * 3 ? [[0.3, 1], [0.64, 0.66], [0.96, 0.4]] : [[0.55, 0.7], [0.97, 0.42]]) { const d = r0 + s0 * 0.7 + (gap - s0 * 0.7) * f; extraPs.push(P(mv([ellipse(Math.cos(a) * d, Math.sin(a) * d, s0 * q * 1.12, s0 * q, step)]), c, { sd: f * 10 | 0, amp: amp * 0.6 })); } tip = [t[0] + cx, t[1] + cy]; }
  else if (tail && it.box !== 'burst') {
    // the tail: a horn from the bubble's edge to the point, leaning a little; its foot is inside the body so the two are one piece of paper
    const wide = Math.min(m * 0.3, S * 0.6) * (it.box === 'shout' ? 1.15 : 1), nx = -Math.sin(a), ny = Math.cos(a), rb = r0 * 0.9, bx = Math.cos(a) * rb, by = Math.sin(a) * rb, lean = it.box === 'say' ? (t[0] > 0 ? 1 : -1) * Math.min(far * 0.12, S * 0.8) : 0, mx = (bx + t[0]) / 2 + nx * -lean, my = (by + t[1]) / 2 + ny * -lean, f = (v) => v.toFixed(2);
    cs.push(...path(`M${f(bx + nx * wide)} ${f(by + ny * wide)} Q${f(mx + nx * wide * 0.35)} ${f(my + ny * wide * 0.35)} ${f(t[0])} ${f(t[1])} Q${f(mx - nx * wide * 0.35)} ${f(my - ny * wide * 0.35)} ${f(bx - nx * wide)} ${f(by - ny * wide)} Z`, step)); tip = [t[0] + cx, t[1] + cy];
  }
  return { ps: [P(union(mv(cs)), c, { amp: it.box === 'say' ? amp : amp * 0.6 }), ...extraPs], box: bodyBox, tip };
}

/* ------------------------------------------------------------------ putting the letters down */
/** ctx is scaled to units with (0, 0) at the item. font: (px) -> css font. Letters are set at 100 px and scaled, so lines break alike at every size */
export function drawWords(ctx, it, L, font) {
  const S = L.size, k = S / 100, o = it.outline && it.outline.w > 0 ? it.outline : null;
  const each = (f) => { for (const l of L.lines) { if (l.glyphs) for (const g of l.glyphs) { if (!g.c.trim()) continue; ctx.save(); ctx.translate(g.cx, g.cy); if (g.t) ctx.rotate(g.t); ctx.scale(k, k); f(g.c, -g.w / 2 / k); ctx.restore(); } else if (l.text) { ctx.save(); ctx.translate(l.x, l.y); ctx.scale(k, k); f(l.text, 0); ctx.restore(); } } };
  ctx.save(); ctx.font = font(100); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = ctx.lineCap = 'round'; ctx.miterLimit = 2;
  if (o) { ctx.strokeStyle = o.c; ctx.fillStyle = o.c; ctx.lineWidth = o.w * 200; each((s, x) => ctx.strokeText(s, x, 0)); }
  ctx.fillStyle = it.color; each((s, x) => ctx.fillText(s, x, 0)); ctx.restore();
}

