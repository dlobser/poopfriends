// A flat drawing of a sculpture, for a browser without WebGL2: every lump as a soft-edged shape on a 2D canvas, back to front.
import { STRIDE } from './lumps.js';
const css = (c, m = 1, a = 1) => `rgba(${c.map((v) => Math.round(255 * Math.min(1, Math.pow(Math.max(0, v) * m, 1 / 2.2)))).join(',')},${a})`;
/** hole: leave out what a photograph covers. */
export function paint(ctx, k, x, y, s, hole = false) {
  const d = k.data, L = []; for (let i = 0; i < k.n; i++) { const o = i * STRIDE, t = d[o + 3]; L.push([d[o + 22] + (t === 2 ? d[o + 23] * 0.3 : Math.min(d[o + 8], d[o + 10], d[o + 23])) + (d[o + 17] > 0.5 || (t === 2 ? Math.max(d[o + 7], d[o + 11]) < 3 : Math.max(d[o + 8], d[o + 9]) < 7) ? 11 : 0), o]); }     // small things (eyes, mouths, claws) lie ON what they are next to
  L.sort((a, b) => a[0] - b[0]); ctx.save(); ctx.translate(x, y); ctx.scale(s, -s); ctx.lineCap = 'round';
  for (const [, o] of L) {
    const t = d[o + 3], col = [d[o + 12], d[o + 13], d[o + 14]], X = d[o], Y = d[o + 1]; if (hole && d[o + 15] === 4) { ctx.globalCompositeOperation = 'destination-out'; }
    if (t === 2) { ctx.strokeStyle = css(col); ctx.lineWidth = d[o + 7] + d[o + 11]; ctx.beginPath(); ctx.moveTo(X, Y); ctx.quadraticCurveTo(X + d[o + 8], Y + d[o + 9], X + d[o + 4], Y + d[o + 5]); ctx.stroke(); }
    else {
      const q = [-d[o + 4], -d[o + 5], -d[o + 6], d[o + 7]], R = t === 3 ? [d[o + 8], d[o + 8], d[o + 9]] : [d[o + 8], d[o + 9], d[o + 10]], ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => { const c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], u = c(q, v), w = c(q, [u[0] + q[3] * v[0], u[1] + q[3] * v[1], u[2] + q[3] * v[2]]); return [v[0] + 2 * w[0], v[1] + 2 * w[1]]; });
      let a = 0, b = 0, c = 0; for (let i = 0; i < 3; i++) { const r = R[i] * R[i]; a += r * ax[i][0] ** 2; b += r * ax[i][0] * ax[i][1]; c += r * ax[i][1] ** 2; }
      const m = (a + c) / 2, e = Math.hypot((a - c) / 2, b), rx = Math.sqrt(m + e), ry = Math.sqrt(Math.max(0.01, m - e)), an = 0.5 * Math.atan2(2 * b, a - c); ctx.beginPath(); ctx.ellipse(X, Y, rx, ry, an, 0, 7);
      if (t === 3) { ctx.strokeStyle = css(col, 0.9); ctx.lineWidth = d[o + 9] * 2; ctx.stroke(); } else { const g = ctx.createRadialGradient(X - rx * 0.35, Y + ry * 0.4, rx * 0.1, X, Y, rx * 1.15); g.addColorStop(0, css(col, 1.12)); g.addColorStop(1, css(col, 0.72)); ctx.fillStyle = g; ctx.fill(); }
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}
