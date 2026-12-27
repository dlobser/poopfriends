// The overlay canvas: crisp lines and constant-size handles in device pixels, plus the cursors.

const css = (name, d) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || d;

export function createOverlay(app) {
  const ctx = app.els.overlay.getContext('2d'), D = app.doc;
  const C = { accent: css('--accent', '#ffcc44'), accent2: css('--accent2', '#5aa0ff'), white: '#ffffff', dark: '#15171a', danger: css('--danger', '#ff6655') };
  const HALO = 'rgba(0,0,0,0.38)';
  let dpr = 1, u = 1, spare = null;   // u = one crisp screen line in device pixels; spare = a second canvas for shapes made of many strokes
  const dev = (x, y, item) => { if (item) [x, y] = D.toCanvas(item, x, y); const p = app.toScreen(x, y); return [p[0] * dpr, p[1] * dpr]; };
  const snap = v => Math.round(v - (u & 1) / 2) + (u & 1) / 2;

  /** Stroke the current path in a colour over a dark halo, so it reads on any clay. */
  const ink = (color, { w = 1, alpha = 1, dash = null, halo = true } = {}) => {
    ctx.save(); ctx.globalAlpha = alpha; ctx.lineJoin = 'round'; if (dash) ctx.setLineDash(dash.map(d => d * dpr));
    if (halo) { ctx.strokeStyle = HALO; ctx.lineWidth = w * u + 2 * u; ctx.stroke(); }
    ctx.strokeStyle = color; ctx.lineWidth = w * u; ctx.stroke(); ctx.restore();
  };
  const o = {
    ctx, C, dev, inkNow: ink,
    begin() { dpr = app.dpr || 1; u = Math.max(1, Math.round(dpr)); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); },
    /** Real bezier curves of one path (item = whose local space it is in, or null for canvas space). */
    trace(path, item) {
      const N = path.nodes, n = N.length; if (!n) return;
      ctx.moveTo(...dev(N[0].x, N[0].y, item));
      for (let i = 1; i < n + (path.closed && n > 1 ? 1 : 0); i++) { const a = N[i - 1], b = N[i % n]; ctx.bezierCurveTo(...dev(a.x + a.ox, a.y + a.oy, item), ...dev(b.x + b.ix, b.y + b.iy, item), ...dev(b.x, b.y, item)); }
      if (path.closed) ctx.closePath();
    },
    path(path, item, color, opts) { ctx.beginPath(); o.trace(path, item); ink(color, opts); },
    polys(polys, item, color, opts) {
      ctx.beginPath(); for (const p of polys) { for (let i = 0; i < p.length; i += 2) { const q = dev(p[i], p[i + 1], item); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.closePath(); }
      ink(color, opts);
    },
    /** A tube of varying width: a thin edge over a dark halo, and a see-through fill. s: [x, y, radius] in canvas space, the radius changing
     *  little from one to the next (util.tubeSamples). cap: 'round' or 'butt'. Runs of nearly equal width are plain strokes, so a stroke of
     *  thousands of points stays cheap; they overlap, so they are drawn solid on a spare canvas and laid over as one picture. */
    tube(s, color, { cap = 'round', closed = false, fill = 0.32 } = {}) {
      const n = s.length, cv = ctx.canvas, k = app.store.ui.view.zoom * dpr; if (n < 2 || !cv.width || !cv.height) return;
      if (!spare) spare = document.createElement('canvas').getContext('2d'); const g = spare; if (g.canvas.width !== cv.width || g.canvas.height !== cv.height) { g.canvas.width = cv.width; g.canvas.height = cv.height; }
      const P = s.map(p => { const q = dev(p[0], p[1]); return [q[0], q[1], p[2] * k]; }), m = closed ? n : n - 1, runs = []; let run = null, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of P) { const r = p[2] + 4 * u; x0 = Math.min(x0, p[0] - r); y0 = Math.min(y0, p[1] - r); x1 = Math.max(x1, p[0] + r); y1 = Math.max(y1, p[1] + r); }
      x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); const w = Math.min(cv.width, Math.ceil(x1)) - x0, h = Math.min(cv.height, Math.ceil(y1)) - y0; if (w <= 0 || h <= 0) return;
      for (let i = 0; i < m; i++) { const d = P[i][2] + P[(i + 1) % n][2], key = Math.round(d); if (!run || run.key !== key) runs.push(run = { key, from: i, to: i, sum: 0 }); run.to = i + 1; run.sum += d; }
      const push = (a, b, by) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * by, a[1] + (a[1] - b[1]) / l * by]; };   // a flat end needs its edge line too
      const lay = (ink, pad) => {
        g.clearRect(x0, y0, w, h); g.strokeStyle = ink; g.lineJoin = 'round'; g.lineCap = cap;
        const a = pad && cap === 'butt' && !closed ? push(P[0], P[1], pad) : P[0], z = pad && cap === 'butt' && !closed ? push(P[n - 1], P[n - 2], pad) : P[n - 1];
        const at = i => i === 0 ? a : i === n - 1 ? z : P[i % n];
        for (const r of runs) {   // each run also covers the first piece of the next, which rounds the bend between them
          g.lineWidth = Math.max(0.01, r.sum / (r.to - r.from) + 2 * pad); g.beginPath(); const p = at(r.from); g.moveTo(p[0], p[1]);
          for (let i = r.from + 1, e = closed ? r.to + 1 : Math.min(r.to + 1, n - 1); i <= e; i++) { const q = at(i); g.lineTo(q[0], q[1]); } g.stroke();
        }
      };
      const put = (alpha, op) => { ctx.globalAlpha = alpha; ctx.globalCompositeOperation = op; ctx.drawImage(g.canvas, x0, y0, w, h, x0, y0, w, h); };
      ctx.save(); lay('#000', 2 * u); put(0.38, 'source-over'); lay(color, u); put(1, 'source-over'); lay(color, 0); put(1, 'destination-out'); put(fill, 'source-over'); ctx.restore();
    },
    line(pts, color, opts) { if (!pts.length) return; ctx.beginPath(); pts.forEach((p, i) => { const q = dev(p[0], p[1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); if (opts && opts.closed) ctx.closePath(); ink(color, opts); },
    /** Polygon given in screen (CSS) px, snapped to whole pixels when it is an upright rectangle. */
    poly(pts, color, opts = {}) {
      const up = pts.length === 4 && Math.abs(pts[0][1] - pts[1][1]) < 0.01 && Math.abs(pts[1][0] - pts[2][0]) < 0.01;
      ctx.beginPath(); pts.forEach((p, i) => { let x = p[0] * dpr, y = p[1] * dpr; if (up) { x = snap(x); y = snap(y); } i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
      if (opts.fill) { ctx.fillStyle = opts.fill; ctx.fill(); } ink(color, opts);
    },
    seg(ax, ay, bx, by, color, opts) { ctx.beginPath(); ctx.moveTo(ax * dpr, ay * dpr); ctx.lineTo(bx * dpr, by * dpr); ink(color, opts); },
    /** Many separate lines of one look: [[a, b], ...] in screen px. */
    segs(list, color, opts) { if (!list.length) return; ctx.beginPath(); for (const [a, b] of list) { ctx.moveTo(a[0] * dpr, a[1] * dpr); ctx.lineTo(b[0] * dpr, b[1] * dpr); } ink(color, opts); },
    /** Many handles of one look at screen points. One by one: measured, stamping a picture of them or one big path is slower. */
    knobs(shape, at, size, fill, stroke = C.dark) { for (const q of at) o.knob(shape, q[0], q[1], size, fill, stroke); },
    /** A handle at a screen point. shape: 'square' | 'round' | 'diamond'. size in CSS px. */
    knob(shape, sx, sy, size, fill, stroke = C.dark) {
      const x = snap(sx * dpr), y = snap(sy * dpr), r = Math.round(size * dpr / 2); ctx.beginPath();
      if (shape === 'round') ctx.arc(x, y, r, 0, 6.2832); else if (shape === 'diamond') { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); } else ctx.rect(x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = u; ctx.stroke();
    },
    circle(sx, sy, r, color, opts) { ctx.beginPath(); ctx.arc(sx * dpr, sy * dpr, Math.max(0.5, r * dpr), 0, 6.2832); ink(color, opts); },
    disc(sx, sy, r, fill) { ctx.beginPath(); ctx.arc(sx * dpr, sy * dpr, r * dpr, 0, 6.2832); ctx.fillStyle = fill; ctx.fill(); },
    /** Small measurement next to the cursor, kept inside the viewport. back: how much of its width lies left of sx, 0..1. */
    label(sx, sy, text, back = 0) {
      ctx.font = `${11 * dpr}px system-ui, "Segoe UI", sans-serif`; ctx.textBaseline = 'middle'; const w = Math.ceil(ctx.measureText(text).width + 10 * dpr), h = Math.round(18 * dpr);
      const x = Math.round(Math.min(ctx.canvas.width - w - 4, Math.max(4, sx * dpr - w * back))), y = Math.round(Math.min(ctx.canvas.height - h - 4, Math.max(4, sy * dpr)));
      ctx.fillStyle = 'rgba(21,23,26,0.88)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#d6d9de'; ctx.fillText(text, x + 5 * dpr, y + h / 2 + dpr * 0.5);
    },
  };
  return o;
}

// ---- cursors ----
const svg = (body, x, y, fallback, size = 24) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`)}") ${x} ${y}, ${fallback}`;
const two = (d, w = 1.6) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="#fff" stroke-width="${w + 2.4}"/><path d="${d}" stroke="#111" stroke-width="${w}"/></g>`;
const arrow = '<path d="M3 2v14l3.6-3.3 2.4 5.5 2.6-1.1-2.4-5.4H14z" fill="#111" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>';
const white = '<path d="M3 2v14l3.6-3.3 2.4 5.5 2.6-1.1-2.4-5.4H14z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/>';
const cross = 'M12 3v6M12 15v6M3 12h6M15 12h6';
export const CURSOR = {
  rotate: svg(two('M6.5 8.2A7 7 0 1 1 5 13M6.5 3.8v4.6h4.6'), 12, 12, 'grab'),
  node: svg(white, 3, 2, 'default'),
  nodeMove: svg(white + '<rect x="16" y="15" width="5" height="5" fill="#fff" stroke="#111"/>', 3, 2, 'move'),
  nodeAdd: svg(white + two('M18.5 14.5v6M15.5 17.5h6', 1.4), 3, 2, 'copy'),
  copy: svg(arrow + white.replace('M3 2', 'M8 6').replace('fill="#fff"', 'fill="#fff"'), 3, 2, 'copy', 28),
  pen: svg(two(cross, 1.2) + '<circle cx="12" cy="12" r="1" fill="#111"/>', 12, 12, 'crosshair'),
  penClose: svg(two(cross, 1.2) + '<circle cx="19" cy="19" r="3" fill="#fff" stroke="#111" stroke-width="1.3"/>', 12, 12, 'crosshair'),
};
/** Resize cursor for a handle that points in direction (x, y) on screen. */
export const resizeCursor = (x, y) => ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][((Math.round(Math.atan2(y, x) / (Math.PI / 4)) % 4) + 4) % 4];
