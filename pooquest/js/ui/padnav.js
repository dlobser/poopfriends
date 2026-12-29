// A controller in the kitchen panel. The left stick goes on walking there, so /menu/pad.js (whose menus take the stick) cannot steer it: this moves the
// same dashed mark with the d-pad or the right stick, and only over the panel's own buttons.
const box = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };

/** node: the panel. home(): the button to start on. */
export function createPadNav(node, home) {
  let cur = null, where = null, dir = '', next = 0, want = null;
  const items = () => [...node.querySelectorAll('button')].filter((b) => !b.disabled && b.getClientRects().length);
  function mark(b) { if (cur && cur !== b) cur.classList.remove('pf-padmark'); if (b && b !== cur) { b.classList.add('pf-padmark'); b.scrollIntoView({ block: 'nearest' }); } cur = b || null; if (cur) where = box(cur); }
  /** the marked button; the panel redraws itself, so if it is gone, what lies where it was */
  function hold() {
    if (want) { const b = want(); if (b && b.getClientRects().length) { want = null; mark(b); return cur; } }
    if (cur && cur.isConnected && cur.getClientRects().length) return cur;
    let best = null, far = 120; if (where) for (const b of items()) { const c = box(b), d = Math.hypot(c.x - where.x, c.y - where.y); if (d < far) { far = d; best = b; } } mark(best || home()); return cur;
  }
  function step(d) {
    const c = box(cur), ux = d === 'left' ? -1 : d === 'right' ? 1 : 0, uy = d === 'up' ? -1 : d === 'down' ? 1 : 0; let best = null, low = Infinity;
    for (const b of items()) {
      if (b === cur) continue; const o = box(b), dx = o.x - c.x, dy = o.y - c.y, along = dx * ux + dy * uy; if (along < 4) continue;
      const over = ux ? Math.min(c.r.bottom, o.r.bottom) - Math.max(c.r.top, o.r.top) : Math.min(c.r.right, o.r.right) - Math.max(c.r.left, o.r.left), across = Math.abs(ux ? dy : dx), s = over > 0 ? along + across * 0.3 : along + across * 2.5 + 400;
      if (s < low) { low = s; best = b; }
    }
    if (best) mark(best);
  }
  return {
    get marked() { return cur; }, hold,
    /** mark this one as soon as it is there: a function that finds it */
    aim(f) { want = f; },
    off() { if (cur) mark(null); where = want = null; dir = ''; },
    /** every frame: the direction held now, or '' */
    frame(d, now) { if (!hold()) return; if (d && (d !== dir || now >= next)) { next = now + (d !== dir ? 350 : 120); step(d); } dir = d; },
  };
}
