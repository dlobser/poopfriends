// A template is written for the tall face (1000 x 1545 units). On a square or a wide face the same fractions would put a friend's head through
// the headline, because sizes go by the SHORT side. refit() lays the card out again for its own shape: friends shrink to the height there is, whatever
// touches a friend stays with it, and the words take all the room they can.
import { FACE_IDS, faceUnits } from '../core/model.js';
import { TALL } from './lib.js';
import { measure, balance, boxOf, arrange } from './measure.js';
export { measure, boxOf };

const over = (a, b, k = 1) => Math.abs(a.x0 + a.x1 - b.x0 - b.x1) < (a.x1 - a.x0 + b.x1 - b.x0) * k && Math.abs(a.y0 + a.y1 - b.y0 - b.y1) < (a.y1 - a.y0 + b.y1 - b.y0) * k;

/** lay a card fresh from a template out for its own size (changes it and gives it back) */
export function refit(card) {
  const { w: W, h: H } = faceUnits(card);
  if (Math.abs(H - TALL) < 12 && W === 1000) return card;
  const s = Math.min(1, H / TALL), wide = W / H > 1.15, r4 = (v) => +v.toFixed(4);
  for (const id of FACE_IDS) {
    const items = card.faces[id].items, B = items.map((i) => boxOf(i, 1000, TALL)), up = items.map((_, i) => i), root = (i) => (up[i] === i ? i : root(up[i])), join = (a, b) => { up[root(a)] = root(b); };
    items.forEach((a, i) => {
      if (a.t === 'txt') { if (a.tail) { let best = -1, d = 1e9; items.forEach((f, j) => { if (f.t === 'fig') { const q = Math.hypot((f.x - a.tail.x) * 1000, (B[j].y0 + B[j].y1) / 2 - a.tail.y * TALL); if (q < d) { d = q; best = j; } } }); if (best >= 0) join(i, best); } return; }
      if (a.t === 'pnt') return;
      items.forEach((b, j) => {
        if (j === i || b.t !== 'fig' && !(b.t === 'stk' && !b.s.startsWith('cut.'))) return;
        if (a.t === 'fig' ? b.t === 'fig' && over(B[i], B[j], 0.72) : b.t === 'fig' ? over(B[i], B[j], a.s.startsWith('cut.') && B[i].y1 - B[i].y0 > 330 ? 0.7 : 1.06) : !a.s.startsWith('cut.') && over(B[i], B[j], 0.8)) join(i, j);
      });
    });
    const groups = new Map(); items.forEach((it, i) => { const g = root(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(i); });
    for (const g of groups.values()) {
      const one = items[g[0]];
      if (g.length === 1 && one.t === 'pnt') continue;
      if (g.length === 1 && one.t === 'txt') {      // words: as big as the height they had allows, wrapped wider where the face is wider
        const h0 = measure(one).h * s, most = W * 0.84, forms = [one.text];
        if (wide && !one.arc && one.box === 'none' && one.text.includes('\n') && !one.text.includes('__')) { const L = one.text.split('\n'); if (!L.includes('')) { forms.push(L.join(' ')); if (L.length > 2) forms.push(L.reduce((o, l, i) => (i % 2 ? (o[o.length - 1] += ' ' + l, o) : [...o, l]), []).join('\n')); } }
        let best = null;
        for (const text of forms) for (let f = 1; f > s - 0.01; f -= 0.02) {
          const t = { ...one, text, size: one.size * f, wrap: one.wrap ? Math.min(most, one.wrap * (wide ? 1.5 : 1)) : 0 }, m = measure(t);
          if (m.w <= most && m.h <= h0 * 1.03 + 1) { if (!best || t.size > best.size) best = t; break; }
        }
        if (!best) best = { ...one, size: one.size * s, wrap: one.wrap * s };
        balance(best);
        const m = measure(best), half = Math.min(0.46, m.w / 2 / W + 0.05), x = 0.5 + (one.x - 0.5) * (wide ? 0.85 : 0.95);
        Object.assign(one, best, { size: +best.size.toFixed(1), wrap: Math.round(best.wrap), x: r4(Math.min(1 - half, Math.max(half, x))) });
        continue;
      }
      // everything else moves as one piece, standing where it stood, and is drawn s times the size
      const bx = g.map((i) => B[i]), x0 = Math.min(...bx.map((b) => b.x0)), x1 = Math.max(...bx.map((b) => b.x1)), y1 = Math.max(...bx.map((b) => b.y1)), cx = (x0 + x1) / 2000, half = (x1 - x0) / 2 * s / W, decor = g.length === 1 && one.t === 'stk';
      const k = decor && one.s === 'cut.bunting' ? Math.sqrt(s) * (wide ? 1.15 : 1) : s;
      let nx = 0.5 + (cx - 0.5) * (decor ? (wide ? 0.95 : 1) : wide ? 0.74 : 0.92);
      if (x0 >= 0 && x1 <= 1000 && half < 0.47) nx = Math.min(0.97 - half, Math.max(0.03 + half, nx));      // what was on the card stays on it; what peeped in from the edge may still peep
      const fy = y1 / TALL, X = (x) => r4(nx + (x - cx) * 1000 * s / W), Y = (y) => r4(decor ? y : fy + (y - fy) * TALL * s / H);
      for (const i of g) { const it = items[i]; it.x = X(it.x); it.y = Y(it.y); if (it.k) it.k = +(it.k * k).toFixed(3); if (it.t === 'txt') { it.size = +(it.size * s).toFixed(1); it.wrap = Math.round(it.wrap * s); if (it.tail) it.tail = { x: X(it.tail.x), y: Y(it.tail.y) }; } }
    }
    if (id !== 'back') arrange(items, card.faces[id].bg.id, id === 'inR' ? 1.4 : 1.25, W, H);
  }
  return card;
}
