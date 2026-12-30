// ?render=debug: the same round as dots and boxes, no art needed.
import { VIEW, TUNE, DIRX, DIRY } from '../core/catalog.js';
export function createDebugRenderer(canvas) {
  const c = canvas.getContext('2d'), none = () => {};
  return { gl: null, debug: true, stats: { draws: 0, items: 0 }, lost: false, setThings: none, setRoom: none, setSheet: none, resize(w, h) { canvas.width = w; canvas.height = h; },
    draw(st) { if (!st) return; this.stats.draws++; const R = st.round, m = R.room, k = canvas.width / VIEW.w, v = st.view; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#345'; c.fillRect(0, 0, canvas.width, canvas.height); c.setTransform(k * v.s, 0, 0, k * v.s, k * v.x, k * v.y);
      c.fillStyle = '#dcb'; c.fillRect(m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0); c.fillStyle = '#a86'; for (const t of m.things) c.fillRect(t.x - (t.w || 80) / 2, t.y - (t.d || 10) / 2, t.w || 80, t.d || 10);
      for (const b of R.bodies) { if (b.gone) continue; c.fillStyle = b.pose === 'blush' ? '#f44' : b.fidget > 0 ? '#fc4' : '#58a'; c.beginPath(); c.arc(b.x, b.y, TUNE.r, 0, 7); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + DIRX[b.face] * 30, b.y + DIRY[b.face] * 30); c.stroke(); }
      c.fillStyle = 'rgba(120,200,30,.5)'; for (const q of R.clouds) { c.beginPath(); c.arc(q.x, q.y, q.big ? 80 : 50, 0, 7); c.fill(); } } };
}
