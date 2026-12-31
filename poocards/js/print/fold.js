// Card Shop, PRINT: the printed sheet as a piece of paper that folds itself on the screen. The pieces are cut out of the very pictures of
// the sheet sides (both of them, the second one turned over as the printer turns it), so what it shows is what the paper will do.
const div = (css, cls = '') => { const d = document.createElement('div'); d.className = cls; d.style.cssText = css; return d; };
const paperBack = '#fbf8f2';

/** sides: the drawn sides (canvases, one or two), p: the plan. Returns { el, set(t) } : t 0 flat, 1 closed, 2 open again. px: how wide the closed card is */
export function foldable(p, canvases, px) {
  const A = p.sheets[0], B = p.sheets[1], ca = canvases[0], front = A.places.find((q) => q.face === 'front'), k = px / Math.max(front.w, front.h), W = front.w * k, H = front.h * k, fold = p.card.fold, two = p.single === 'glue';
  // a picture of one place of a side, as it is seen from that side, with the sheet standing as it does on side A
  const cut = (canvas, side, q, spun) => { const c = document.createElement('canvas'), s = canvas.width / side.w; c.width = Math.round(q.w * s); c.height = Math.round(q.h * s); const g = c.getContext('2d'); if (spun) { g.translate(c.width, c.height); g.rotate(Math.PI); } g.drawImage(canvas, q.x * s, q.y * s, q.w * s, q.h * s, 0, 0, c.width, c.height); c.style.cssText = 'width:100%;height:100%;display:block'; return c; };
  const behind = (q) => { // what lies behind a place of side A, on side B
    if (!B) return null; const axis = two ? (fold === 'top' ? 'H' : 'V') : p.turned, x = axis === 'V' ? A.w - q.x - q.w : q.x, y = axis === 'H' ? A.h - q.y - q.h : q.y, r = B.places.find((o) => Math.abs(o.x - x) < 0.01 && Math.abs(o.y - y) < 0.01);
    // seen from behind by swinging it round its upright middle: over the top edge comes to the same with half a turn more
    return r && { r, spun: axis === 'H' }; };
  const leaf = (face) => { const q = A.places.find((o) => o.face === face), e = div(`position:absolute;left:${(q.x - front.x) * k}px;top:${(q.y - front.y) * k}px;width:${W}px;height:${H}px;transform-style:preserve-3d`), b = behind(q);
    const a = div('position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;transform:translateZ(.3px)'); a.append(cut(ca, A, q)); const z = div(`position:absolute;inset:0;background:${paperBack};backface-visibility:hidden;-webkit-backface-visibility:hidden;transform:rotateY(180deg) translateZ(.3px)`); if (b) z.append(cut(canvases[1], B, b.r, b.spun)); e.append(a, z); return e; };
  const hinge = (x, y) => div(`position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-style:preserve-3d;transform-origin:${x}px ${y}px`);
  const root = div(`position:relative;width:${W}px;height:${H}px;transform-style:preserve-3d`), el = div('perspective:1400px;display:grid;place-items:center', 'prt-fold'); el.append(root);
  const f = leaf('front'); root.append(f); let set;
  const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, side = fold === 'side';
  if (fold === 'none') set = (t) => { root.style.transform = `rotateX(6deg) rotateY(${-180 * ease(t)}deg)`; };
  else {
    // the cover (front, and what is folded behind it) swings about the spine; the rest of the card is the base
    const cover = hinge(side ? 0 : W / 2, side ? H / 2 : 0), base = hinge(side ? 0 : W / 2, side ? H / 2 : 0); cover.append(f); base.append(leaf('back')); root.append(base, cover);
    let h1 = null, h2 = null; if (p.single === 'four') { h1 = side ? hinge(W / 2, 0) : hinge(W, H / 2); h1.append(leaf('inL')); h2 = side ? hinge(W / 2, 0) : hinge(W, H / 2); h2.append(leaf('inR')); cover.append(h1); base.append(h2); }
    set = (t) => {
      const u = h1 ? Math.min(1, t * 2) : 1, v = h1 ? Math.max(0, Math.min(1, t) * 2 - 1) : Math.min(1, t), open = Math.max(0, t - 1);      // first fold, second fold, opening
      // four thicknesses of paper: the back lies a little way behind, or they would show through each other
      const q = 179.4 * ease(u), s = 179.2 * ease(v), o = 165 * ease(open); if (h1) for (const h of [h1, h2]) h.style.transform = side ? `rotateX(${q}deg)` : `rotateY(${q}deg)`;
      base.style.transform = (h1 ? `translateZ(${-4 * ease(v)}px) ` : '') + (side ? `rotateY(${-s}deg)` : `rotateX(${s}deg)`); cover.style.transform = side ? `rotateY(${-o}deg)` : `rotateX(${o}deg)`;
      const c = ease(v); root.style.transform = side ? `rotateX(8deg) rotateY(${-14 * c * (1 - open)}deg) translateX(${(1 - c) * W / 2 + ease(open) * W / 2}px)${h1 ? ` translateY(${(1 - ease(u)) * H / 2}px)` : ''}` : `rotateX(${10 + 8 * c}deg) translateY(${(1 - c) * H / 2 + ease(open) * H / 2}px)${h1 ? ` translateX(${-(1 - ease(u)) * W / 2}px)` : ''}`;
    };
  }
  set(0); return { el, set, max: fold === 'none' ? 1 : 2 };
}
