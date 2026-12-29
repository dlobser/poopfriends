// Steering the menus with a controller. The menus are ordinary buttons, sliders and pickers, so this only moves a mark
// from one to the next and presses what it is on: stick or d-pad moves (held: it repeats), A presses, B goes back,
// left and right on a slider or a picker change it. It knows nothing about the game.
//   const nav = createPadNav({ pane: () => the menu on top (an element) or null, back: () => {...} });
//   nav.poll(pad, nowMs)   every frame, with the controller or null. True while a menu is up and a controller is there.
//   nav.mark               the thing the mark is on, or null. The mark is a class (padfocus), not the browser's focus, so keys behave as before.
// Buttons by the browser's standard layout: 0 A/cross, 1 B/circle, 12 to 15 the d-pad; axes 0 and 1 the left stick.
const CAN = 'button, input, select, a[href]';
const seen = (e) => !e.disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
const mid = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; };
const send = (e, type) => e.dispatchEvent(new Event(type, { bubbles: true }));

export function createPadNav({ pane, back = () => {}, cls = 'padfocus', first = 350, again = 120 }) {
  let cur = null, where = null, root = null, was = {}, dir = '', nextT = 0, shown = false;
  const items = () => (root ? [...root.querySelectorAll(CAN)].filter(seen) : []);
  const put = (e) => {
    if (cur && cur !== e) cur.classList.remove(cls);
    cur = e; shown = !!e; if (!e) return;
    where = mid(e); e.classList.add(cls); e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  // the thing to start on: what the menu itself marks as the main button, else the first
  const home = (list) => list.find((e) => e.matches('.pf-btn.pink')) || list[0] || null;
  // menus redraw themselves when pressed, which throws the marked thing away: find what now lies where it was
  const hold = (list) => {
    if (cur && cur.isConnected && list.includes(cur)) return cur;
    if (!where || !list.length) return home(list);
    let best = null, bd = 1e9; for (const e of list) { const [x, y] = mid(e), d = Math.hypot(x - where[0], y - where[1]); if (d < bd) { bd = d; best = e; } }
    return best;
  };
  function step(d, list) {
    const tag = cur.tagName, type = cur.type;
    if ((d === 'left' || d === 'right') && tag === 'INPUT' && type === 'range') {
      const lo = +cur.min || 0, hi = cur.max === '' ? 100 : +cur.max, by = Math.max(+cur.step || 0, (hi - lo) / 20) * (d === 'left' ? -1 : 1);
      cur.value = Math.min(hi, Math.max(lo, +cur.value + by)); send(cur, 'input'); send(cur, 'change'); return;
    }
    if ((d === 'left' || d === 'right') && tag === 'SELECT') {
      const n = cur.options.length, i = Math.min(n - 1, Math.max(0, cur.selectedIndex + (d === 'left' ? -1 : 1)));
      if (i !== cur.selectedIndex) { cur.selectedIndex = i; send(cur, 'input'); send(cur, 'change'); } return;
    }
    const [x, y, r] = mid(cur), ux = d === 'left' ? -1 : d === 'right' ? 1 : 0, uy = d === 'up' ? -1 : d === 'down' ? 1 : 0;
    let best = null, bs = 1e9;
    for (const e of list) {
      if (e === cur) continue; const [ex, ey, er] = mid(e), dx = ex - x, dy = ey - y, along = dx * ux + dy * uy; if (along < 4) continue;
      // things that share a row (or a column) with this one come first, then the nearest
      const overlap = ux ? Math.min(r.bottom, er.bottom) - Math.max(r.top, er.top) : Math.min(r.right, er.right) - Math.max(r.left, er.left);
      const across = Math.abs(ux ? dy : dx), s = overlap > 0 ? along + across * 0.3 : along + across * 2.5 + 400;
      if (s < bs) { bs = s; best = e; }
    }
    if (best) put(best);
  }
  function press() {
    const tag = cur.tagName, type = cur.type;
    if (tag === 'SELECT' || (tag === 'INPUT' && type !== 'checkbox' && type !== 'radio' && type !== 'button')) return;      // left and right do these
    cur.click();
  }
  addEventListener('pointermove', (e) => { if (shown && cur && (e.movementX || e.movementY)) { cur.classList.remove(cls); shown = false; } });

  return {
    get mark() { return shown ? cur : null; },
    poll(pad, now) {
      const b = (i) => !!(pad && pad.buttons[i] && pad.buttons[i].pressed), a = b(0), bk = b(1), p = pad ? pane() : null;
      if (p !== root) { if (cur) cur.classList.remove(cls); root = p; cur = null; where = null; shown = false; dir = ''; if (root) put(home(items())); }
      if (!root) { was = { a, b: bk }; return false; }           // (a button held as a menu opens is not a press)
      if (shown && cur && !cur.isConnected) put(hold(items()));   // the menu redrew itself: the mark stays where it was
      const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
      const d = b(12) || ay < -0.55 ? 'up' : b(13) || ay > 0.55 ? 'down' : b(14) || ax < -0.55 ? 'left' : b(15) || ax > 0.55 ? 'right' : '';
      const go = d && (d !== dir || now >= nextT);
      if (d !== dir) { dir = d; nextT = now + first; } else if (go) nextT = now + again;
      if (go || (a && !was.a)) {
        const list = items(), h = hold(list);
        if (h) { if (h !== cur || !shown) put(h); if (go) step(d, list); else press(); }
      }
      if (bk && !was.b) back();
      was = { a, b: bk };
      return true;
    },
  };
}
