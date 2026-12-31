// The card on the table, and everything that is done to it by hand: choosing, dragging, sizing, turning, typing where the words stand.
// One <canvas> for each side on show (one, or the pair that lies open together), drawn by the PICTURE module; the box and its beads are
// drawn over it from picture.bounds() every time, never remembered. Pointers are taken by the stage itself, not by the beads: a bead is
// found by distance, so it can be small to look at and big to a thumb.
import { faceList, unit, aspect } from '../core/model.js';
import { fontStack } from './fonts.js';
import { el, icon, dpr, clamp, keep } from './dom.js';

const RAD = Math.PI / 180;
export function createStage({ host, store, picture, onEdit }) {
  const canvases = new Map(), lines = el('div.st-lines'), box = el('div.st-box'), beads = {}, over = el('div.st-over', {}, lines, box); let panes = [], drawn = 0, dirty = new Set(), typing = null, hot = false;
  for (const [n, i] of [['nw', ''], ['ne', ''], ['sw', ''], ['se', 'size'], ['turn', 'turn'], ['wrap', 'wrap'], ['tail', '']]) { beads[n] = el('i.st-bead.' + n, {}, i && icon(i)); over.append(beads[n]); }
  host.append(over); const vx = el('u.v'), hy = el('u.h'); lines.append(vx, hy); vx.hidden = hy.hidden = true;
  const guides = { safe: keep.get('safe', true) ? 0.25 : 0, fold: true };

  /* ------------------------------------------------------------ where the sides lie */
  const pairOf = (f) => (store.card.size.fold === 'none' ? [f] : f === 'inL' || f === 'inR' ? ['inL', 'inR'] : ['back', 'front']);
  function layout() {
    if (!store.card) return; const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return;
    const ids = store.pair ? pairOf(store.face) : [store.face], two = ids.length > 1, top = store.card.size.fold === 'top', a = aspect(store.card), pad = Math.min(typing ? 10 : 26, H * 0.045), nx = two && !top ? 2 : 1, ny = two && top ? 2 : 1;
    let w = Math.min((W - pad * 2) / nx, (H - pad * 2) / ny * a); w = Math.max(40, Math.floor(w)); const h = Math.round(w / a), x0 = Math.round((W - w * nx) / 2), y0 = Math.round((H - h * ny) / 2);
    const next = ids.map((id, i) => ({ id, x: x0 + (nx > 1 ? i * w : 0), y: y0 + (ny > 1 ? i * h : 0), w, h }));
    for (const [id, c] of canvases) if (!ids.includes(id)) { c.remove(); canvases.delete(id); }
    for (const p of next) {
      let c = canvases.get(p.id); if (!c) { c = el('canvas.st-face', { 'aria-label': faceList(store.card).find((f) => f.id === p.id)?.name || '' }); canvases.set(p.id, c); host.insertBefore(c, over); dirty.add(p.id); }
      const s = dpr(), cw = Math.round(p.w * s), ch = Math.round(p.h * s); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; dirty.add(p.id); }
      Object.assign(c.style, { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px' }); c.classList.toggle('now', two && p.id === store.face); c.classList.toggle('left', two && nx > 1 && p === next[0]); c.classList.toggle('right', two && nx > 1 && p === next[1]);
    }
    panes = next; marks(); place(); redraw();
  }
  const pane = () => panes.find((p) => p.id === store.face) || panes[0];

  /* ------------------------------------------------------------ drawing: only what changed, once a frame (or soon after, where frames are slow) */
  let raf = 0, late = 0;
  function redraw(id) { for (const p of panes) if (!id || p.id === id) dirty.add(p.id); if (!raf) { raf = requestAnimationFrame(now); late = setTimeout(now, 120); } }
  function now() {
    cancelAnimationFrame(raf); clearTimeout(late); raf = 0; if (!store.card) return;
    for (const p of panes) if (dirty.has(p.id)) {
      const c = canvases.get(p.id); dirty.delete(p.id); drawn++;
      try { picture.draw(c.getContext('2d'), store.card, p.id, { w: c.width, h: c.height, guides, hide: typing && p.id === store.face ? [typing.id] : [], onload: () => redraw(p.id) }); } catch (e) { console.error('Card Shop: this side could not be drawn', e); }
    }
    marks();
  }
  const bounds = (it, p = pane()) => { try { return picture.bounds(store.card, p.id, it, { w: p.w, h: p.h }); } catch { return null; } };

  /* ------------------------------------------------------------ the box round the chosen thing, and its beads */
  function grip(it = store.item) {
    const p = pane(), b = it && it.t !== 'pnt' && bounds(it, p); if (!b) return null;
    const least = hot ? 32 : 20, hw = Math.max(b.w / 2 + 5, least), hh = Math.max(b.h / 2 + 5, least), cx = p.x + b.cx, cy = p.y + b.cy, c = Math.cos(b.rot * RAD), s = Math.sin(b.rot * RAD), at = (x, y) => ({ x: cx + x * c - y * s, y: cy + x * s + y * c });
    const W = host.clientWidth, H = host.clientHeight, inside = (q) => q.x > 12 && q.y > 12 && q.x < W - 12 && q.y < H - 12, arm = hot ? 38 : 32;
    const spots = { nw: at(-hw, -hh), ne: at(hw, -hh), sw: at(-hw, hh), se: at(hw, hh) };
    spots.turn = [at(0, -hh - arm), at(0, hh + arm), at(-hw - arm, 0), at(hw + arm, 0)].find(inside) || at(0, -hh + arm);      // the knob goes wherever there is room on the table
    if (it.t === 'txt' && !it.arc) spots.wrap = at(hw + 13, 0);
    if (it.t === 'txt' && it.tail && ['say', 'think', 'shout'].includes(it.box)) spots.tail = b.tip ? { x: p.x + b.tip.x, y: p.y + b.tip.y } : { x: p.x + it.tail.x * p.w, y: p.y + it.tail.y * p.h };
    for (const k of ['nw', 'ne', 'sw', 'se', 'wrap', 'tail']) if (spots[k]) { spots[k].x = clamp(spots[k].x, 9, W - 9); spots[k].y = clamp(spots[k].y, 9, H - 9); }     // a thing bigger than the table can still be caught
    return { b, cx, cy, hw, hh, rot: b.rot, spots };
  }
  function marks() {
    const g = !typing && panes.length ? grip() : null; over.classList.toggle('small', !!g && Math.min(g.hw, g.hh) < 56); box.hidden = !g; host.classList.toggle('picked', !!g);
    if (g) Object.assign(box.style, { left: g.cx + 'px', top: g.cy + 'px', width: g.hw * 2 + 'px', height: g.hh * 2 + 'px', transform: `translate(-50%,-50%) rotate(${g.rot}deg)` });
    for (const [k, e] of Object.entries(beads)) { const s = g && g.spots[k]; e.hidden = !s; if (s) { e.style.left = s.x + 'px'; e.style.top = s.y + 'px'; } }
  }

  /* ------------------------------------------------------------ what is under a finger */
  const inBox = (x, y, g, more = 0) => { const dx = x - g.cx, dy = y - g.cy, c = Math.cos(-g.rot * RAD), s = Math.sin(-g.rot * RAD); return Math.abs(dx * c - dy * s) <= g.hw + more && Math.abs(dx * s + dy * c) <= g.hh + more; };
  function bead(x, y, touch) { const g = grip(); if (!g) return null; let best = null, d = touch ? 27 : 15; for (const [k, s] of Object.entries(g.spots)) { const q = Math.hypot(x - s.x, y - s.y); if (q < d) { d = q; best = k; } } return best; }
  function under(x, y, touch) {
    const p = panes.find((q) => x >= q.x && y >= q.y && x <= q.x + q.w && y <= q.y + q.h);
    if (p) { const it = picture.hit(store.card, p.id, x - p.x, y - p.y, { w: p.w, h: p.h }); if (it) return { p, it }; }
    // hanging over the edge, or too small for the finger that wants it: the boxes, topmost first, with a little to spare
    let best = null, least = touch ? 20 : 5;
    for (const q of p ? [p] : panes) for (const it of [...store.card.faces[q.id].items].reverse()) { const b = it.t !== 'pnt' && bounds(it, q); if (!b) continue; const g = { cx: q.x + b.cx, cy: q.y + b.cy, hw: b.w / 2, hh: b.h / 2, rot: b.rot }; if (!p) { if (inBox(x, y, g, 6)) return { p: q, it }; } else { const d = Math.max(Math.abs(x - g.cx) - g.hw, Math.abs(y - g.cy) - g.hh); const r = b.rot * RAD, ew = (Math.abs(b.w * Math.cos(r)) + Math.abs(b.h * Math.sin(r))) / 2, eh = (Math.abs(b.w * Math.sin(r)) + Math.abs(b.h * Math.cos(r))) / 2, seen = Math.min(Math.min(q.w, b.cx + ew) - Math.max(0, b.cx - ew), Math.min(q.h, b.cy + eh) - Math.max(0, b.cy - eh));      // how much of it is still on the card
      if ((Math.min(b.w, b.h) < 44 || seen < 64) && d < least) { least = d; best = { p: q, it }; } } }
    return best || (p ? { p, it: null } : null);
  }

  /* ------------------------------------------------------------ moving, sizing, turning: always from how it was when the gesture began */
  const P = new Map(); let G = null, tapped = { t: 0, id: null };
  const pt = (e) => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function begin(kind, more) { const g = grip(), it = store.item; if (!g || !it) return null; return { kind, id: it.id, was: JSON.parse(JSON.stringify(it)), c: { x: g.cx, y: g.cy }, hw: g.hw, hh: g.hh, moved: false, ...more }; }
  /** the thing as it was, sized by s and turned by d degrees about its own middle, then moved by (mx, my) */
  function pose(it, was, c, s, d, mx, my) {
    const p = pane(), r = d * RAD, ax = p.x + was.x * p.w - c.x, ay = p.y + was.y * p.h - c.y;
    if (was.t === 'txt') { s = clamp(s, 12 / was.size, 900 / was.size); it.size = was.size * s; it.wrap = was.wrap ? clamp(was.wrap * s, 20, 4000) : 0; } else { s = clamp(s, (was.t === 'fig' ? 0.35 : 0.2) / was.k, (was.t === 'fig' ? 20 : 30) / was.k); it.k = was.k * s; }
    const x = c.x + mx + (ax * Math.cos(r) - ay * Math.sin(r)) * s, y = c.y + my + (ax * Math.sin(r) + ay * Math.cos(r)) * s; it.rot = ((was.rot + d + 540) % 360) - 180;
    it.x = clamp((x - p.x) / p.w, -1, 2); it.y = clamp((y - p.y) / p.h, -1, 2);
  }
  const upright = (rot, free) => { if (free) return 0; const n = Math.round(rot / 90) * 90; return Math.abs(rot - n) < 4 ? n - rot : 0; };                       // it falls into place when nearly straight
  function drag(q, e) {
    const it = store.item, p = pane(); if (!it || it.id !== G.id) { G = null; return; }
    store.change((_, i) => {
      if (G.kind === 'move') {
        let mx = q.x - G.at.x, my = q.y - G.at.y, sx = null, sy = null; const near = e.altKey ? 0 : 7;
        const ax = i.t === 'fig' ? p.x + G.was.x * p.w : G.c.x;                                                                                              // a friend stands in the middle by its feet
        if (Math.abs(ax + mx - (p.x + p.w / 2)) < near) { mx = p.x + p.w / 2 - ax; sx = 1; } if (Math.abs(G.c.y + my - (p.y + p.h / 2)) < near) { my = p.y + p.h / 2 - G.c.y; sy = 1; }
        // some of it always stays on the card, enough to take hold of
        const r = G.was.rot * RAD, ew = Math.abs(G.hw * Math.cos(r)) + Math.abs(G.hh * Math.sin(r)), eh = Math.abs(G.hw * Math.sin(r)) + Math.abs(G.hh * Math.cos(r)), kx = Math.min(44, ew), ky = Math.min(44, eh);
        mx = clamp(G.c.x + mx, p.x - ew + kx, p.x + p.w + ew - kx) - G.c.x; my = clamp(G.c.y + my, p.y - eh + ky, p.y + p.h + eh - ky) - G.c.y;
        i.x = clamp(G.was.x + mx / p.w, -1, 2); i.y = clamp(G.was.y + my / p.h, -1, 2); snapLines(sx, sy);
      } else if (G.kind === 'size') pose(i, G.was, G.c, Math.max(0.02, Math.hypot(q.x - G.c.x, q.y - G.c.y) / G.d0), 0, 0, 0);
      else if (G.kind === 'turn') { let d = Math.atan2(q.y - G.c.y, q.x - G.c.x) / RAD - G.a0; if (e.shiftKey) d = Math.round((G.was.rot + d) / 15) * 15 - G.was.rot; else d += upright(((G.was.rot + d + 540) % 360) - 180, e.altKey); pose(i, G.was, G.c, 1, d, 0, 0); }
      else if (G.kind === 'wrap') { const r = -G.was.rot * RAD, lx = (q.x - G.c.x) * Math.cos(r) - (q.y - G.c.y) * Math.sin(r); i.wrap = clamp((lx - G.slack) * 2 / unit(p.w, p.h), i.size * 0.6, 4000); }
      else if (G.kind === 'tail') i.tail = { x: clamp((q.x - p.x) / p.w, -0.2, 1.2), y: clamp((q.y - p.y) / p.h, -0.2, 1.2) };
    }, true);
  }
  function pinch() {
    const [a, b] = [...P.values()], p2 = () => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x) / RAD });
    if (G?.kind !== 'pinch') { G = begin('pinch', { from: p2(), moved: true, slip: false }); return; }
    const q = p2(), f = G.from, d0 = ((q.a - f.a + 540) % 360) - 180, s = q.d / f.d; if (Math.abs(d0) > 9) G.slip = true;                                         // two fingers are never quite level: it only turns once they mean it
    const d = G.slip ? d0 + upright(((G.was.rot + d0 + 540) % 360) - 180) : 0, r = d * RAD, cx = G.c.x - f.x, cy = G.c.y - f.y;                                         // what was between the fingers stays between them
    store.change((_, i) => pose(i, G.was, G.c, s, d, q.x + (cx * Math.cos(r) - cy * Math.sin(r)) * s - G.c.x, q.y + (cx * Math.sin(r) + cy * Math.cos(r)) * s - G.c.y), true);
  }
  function snapLines(x, y) { const p = pane(); vx.hidden = !x; hy.hidden = !y; if (x) Object.assign(vx.style, { left: p.x + p.w / 2 + 'px', top: p.y + 'px', height: p.h + 'px' }); if (y) Object.assign(hy.style, { left: p.x + 'px', top: p.y + p.h / 2 + 'px', width: p.w + 'px' }); }

  host.addEventListener('pointerdown', (e) => {
    if (!store.card || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (typing) { if (e.target.closest('.st-type')) return; endType(); }
    e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    try { host.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ }
    const touch = e.pointerType !== 'mouse', q = pt(e); hot = touch; P.set(e.pointerId, q);
    if (P.size === 2) { if (store.item) pinch(); return; } if (P.size > 2) return;
    const k = bead(q.x, q.y, touch), g0 = grip();
    if (k) { const g = begin(k === 'turn' || k === 'wrap' || k === 'tail' ? k : 'size', { at: q }); if (!g) return; g.d0 = Math.max(6, Math.hypot(q.x - g.c.x, q.y - g.c.y)); g.a0 = Math.atan2(q.y - g.c.y, q.x - g.c.x) / RAD; if (k === 'wrap') { const it = store.item, U = unit(pane().w, pane().h); g.slack = 13 + (it.wrap ? Math.min(g.hw - it.wrap * U / 2, g.hw - 8) : it.box === 'none' ? 5 : it.size * U * 0.5); } G = g; marks(); return; }
    // a press on the chosen thing moves it even where another lies over it; a tap there (no move) chooses the one on top
    const u = under(q.x, q.y, touch);
    if (store.item && store.item.t !== 'pnt' && inBox(q.x, q.y, g0)) { G = begin('move', { at: q, tap: u, again: true }); marks(); return; }
    if (u && u.p.id !== store.face) store.show(u.p.id, u.it?.id || null);
    if (u?.it) { store.select(u.it.id); G = begin('move', { at: q, tap: u }); } else G = { kind: 'none', at: q };
    marks();
  });
  host.addEventListener('pointermove', (e) => {
    const q = pt(e); if (!P.has(e.pointerId)) { if (e.pointerType === 'mouse' && !typing && store.card) { const k = bead(q.x, q.y, false), g = grip(); host.style.cursor = k ? (k === 'turn' ? 'grab' : k === 'wrap' ? 'ew-resize' : k === 'tail' ? 'move' : k === 'nw' || k === 'se' ? 'nwse-resize' : 'nesw-resize') : (g && inBox(q.x, q.y, g)) || under(q.x, q.y, false)?.it ? 'move' : ''; } return; }
    P.set(e.pointerId, q); if (!G) return; if (P.size === 2) { if (store.item) pinch(); return; }
    if (G.kind === 'none' || P.size > 2) return; if (!G.moved && Math.hypot(q.x - G.at.x, q.y - G.at.y) < (e.pointerType === 'mouse' ? 3 : 7)) return;
    if (!G.moved) { G.moved = true; host.classList.add('busy'); } drag(q, e);
  });
  const up = (e) => {
    if (!P.has(e.pointerId)) return; P.delete(e.pointerId); vx.hidden = hy.hidden = true;
    if (P.size === 1 && G?.kind === 'pinch') { G = begin('move', { at: [...P.values()][0], moved: true }); return; } if (P.size) return;                                   // one finger stays down: it goes on dragging
    const g = G; G = null; host.classList.remove('busy'); store.commit(); if (!g || g.moved || e.type === 'pointercancel') return;
    if (g.kind === 'none') { store.select(null); return; }
    if (g.kind !== 'move') return;
    const it = g.tap?.it || store.item, t = performance.now(); if (g.again && g.tap?.it && g.tap.it.id !== store.sel && g.tap.p.id === store.face) { store.select(g.tap.it.id); tapped = { t, id: it.id }; return; }
    if (it && tapped.id === it.id && t - tapped.t < 420) { tapped = { t: 0, id: null }; if (it.t === 'txt') type(it.id); else onEdit?.(it); } else tapped = { t, id: it?.id };
  };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  for (const n of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'contextmenu']) host.addEventListener(n, (e) => { if (!e.target.closest?.('.st-type')) e.preventDefault(); }, { passive: false });        // the page itself never moves or grows under the card
  host.addEventListener('wheel', (e) => { if (!store.item || store.item.t === 'pnt' || typing) return; e.preventDefault(); const g = begin('size'); if (g) store.change((_, i) => pose(i, g.was, g.c, Math.exp(-clamp(e.deltaY, -120, 120) * 0.0012), 0, 0, 0), true); }, { passive: false });

  /* ------------------------------------------------------------ typing where the words stand */
  function type(id = store.sel, all = false) {
    const it = store.items.find((i) => i.id === id); if (!it || it.t !== 'txt') return; if (typing) endType(); store.select(id);
    const mirror = el('span'), area = el('textarea', { value: it.text, spellcheck: false, 'aria-label': 'The words', rows: 1 }), wrap = el('div.st-type', {}, mirror, area); typing = { id, wrap, mirror, area };
    area.oninput = () => { store.change((_, i) => { if (i) i.text = area.value; }, true); }; area.onblur = () => setTimeout(() => { if (typing?.area === area) endType(); }, 0); area.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) endType(); };
    over.append(wrap); document.documentElement.classList.add('typing'); layout(); area.focus({ preventScroll: true }); if (all) area.select(); else area.setSelectionRange(area.value.length, area.value.length);
  }
  function place() {
    if (!typing) return; const it = store.items.find((i) => i.id === typing.id), p = pane(); if (!it) { endType(); return; }
    const U = unit(p.w, p.h), fs = it.size * U; typing.mirror.textContent = it.text + (it.text.endsWith('\n') || !it.text ? '\u200b' : '');
    Object.assign(typing.wrap.style, { left: p.x + it.x * p.w + 'px', top: p.y + it.y * p.h + 'px', transform: `translate(-50%,-50%) rotate(${it.rot}deg)`, fontFamily: fontStack(it.font), fontWeight: it.weight, fontSize: fs + 'px', lineHeight: it.lh, letterSpacing: it.ls + 'em', textAlign: it.align, color: it.color, textTransform: it.caps ? 'uppercase' : 'none',
      width: it.wrap ? it.wrap * U + 'px' : 'max-content', whiteSpace: it.wrap ? 'pre-wrap' : 'pre', background: it.box === 'none' ? '' : it.boxColor, padding: it.box === 'none' ? '' : '.35em .6em', webkitTextStroke: it.outline && it.outline.w ? `${it.outline.w * 2}em ${it.outline.c}` : '' });
  }
  function endType() { if (!typing) return; const t = typing, it = store.items.find((i) => i.id === t.id); typing = null; t.wrap.remove(); document.documentElement.classList.remove('typing'); if (it && !it.text.trim()) { store.change((c) => { const l = c.faces[store.face].items; l.splice(l.indexOf(it), 1); }); store.select(null); } store.commit(); layout(); store.tell('typed'); }

  store.on((w) => { if (w === 'card') { redraw(store.face); if (typing) place(); else marks(); } else if (w === 'sel') { if (typing && typing.id !== store.sel) endType(); marks(); } else if (w === 'face' || w === 'swap') { if (typing) endType(); if (w === 'swap') for (const p of panes) dirty.add(p.id); layout(); } });
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (host.clientWidth) layout(); }).observe(host);
  return { layout, redraw, now, type, endType, bounds, grip, get panes() { return panes; }, get typing() { return !!typing; }, get drawn() { return drawn; }, get safe() { return !!guides.safe; }, setSafe(on) { guides.safe = on ? 0.25 : 0; keep.set('safe', !!on); redraw(); } };
}
