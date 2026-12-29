// Playing with a controller. Menus are the shared helper's (/menu/pad.js, /menu/PAD.md); the stroke is here, because its pull has to stay where it is put:
//   the left stick drags the pull from where it is, slowly for a small tilt and fast for a full one, and letting go of the stick leaves it there. At full
//   stretch it slides round the rim, so there the stick simply points. A lets go. (A stick that WAS the pull would lose the stroke as it springs back, and
//   a thumb cannot hold two degrees still.) The D-pad begins from this spot's last stroke and moves the pull a hair at a time.
import { usePad } from './ui/dom.js';

const DEAD = 0.22, REST = 0.18, SPEED = 1.7, CURVE = 1.9, TURN = 3.5;      // full stretches a second at full tilt, and how much gentler a small tilt is
const HAIR = 0.006, HOLD = 0.3, CREEP = 0.07, CREEP_MAX = 0.3;       // the D-pad: one press, how long until it runs, and how fast it runs then
const ID = 'pad', LOOK = 1400;

export function setupPad(app) {
  const pf = window.pfPad; if (!pf) return;
  const MAX = app.catalog.PHYS.maxPull, VIEW = app.catalog.VIEW, $ = (s) => document.querySelector(s);
  let round = 0, time = 0, dt = 0, world = null, kept = null, keptAt = '';      // kept: a pull put aside to look around, and where that was
  const at = { x: 0, y: 0 }, pads = [];          // at: the pull, 1 = as far as it goes
  const live = () => !!app.world && app.screen === 'play' && !app.paused;
  const mine = (w) => !!w.pull && w.pull.id === ID;
  const spot = (w) => `${w.markKey()}/${w.state.strokes}`;
  const info = (w, x, y) => { const g = (w.pull && w.pull.gain) || 1; return { id: ID, button: 0, touch: false, px: app.view.scale, sx: VIEW.w / 2 + x * MAX / g, sy: VIEW.h / 2 + y * MAX / g }; };
  const tell = (w, kind) => w.pointer(kind, 0, 0, info(w, at.x, at.y));
  function pullTo(w, x, y) { const d = Math.hypot(x, y), k = d > 1 ? 1 / d : 1; at.x = x * k; at.y = y * k; tell(w, 'move'); }
  /** (ux, uy): where the stick points; v: how far that takes the pull this frame. At the rim it turns to where the stick points instead, quicker than it would slide there. */
  function steer(w, ux, uy, v) {
    if (Math.hypot(at.x, at.y) < 0.995 || at.x * ux + at.y * uy < 0) { pullTo(w, at.x + ux * v, at.y + uy * v); return; }
    const a = Math.atan2(at.y, at.x), b = a + Math.atan2(at.x * uy - at.y * ux, at.x * ux + at.y * uy) * Math.min(1, v * TURN); pullTo(w, Math.cos(b), Math.sin(b));
  }
  function grab(w, p) { at.x = at.y = 0; tell(w, 'down'); if (!mine(w)) { tell(w, 'cancel'); return false; } if (p) pullTo(w, p.x, p.y); kept = null; return true; }
  function drop(w, keep) { if (!mine(w)) return; kept = keep ? { ...at } : null; keptAt = spot(w); tell(w, 'cancel'); }
  const again = (w) => { const m = w.mark, a = w.anchor(); return m ? { x: (m.x - a.x) / MAX, y: (m.y - a.y) / MAX } : null; };

  function play(who, p) {
    if (!live()) return; const w = app.world, st = w.state;
    if (who === 0) { dt = Math.min(0.05, Math.max(0, app.time - time)); time = app.time; }
    if (w !== world) { world = w; kept = null; } if (kept && keptAt !== spot(w)) kept = null;
    // the D-pad by itself: the helper's up / down / left / right are the left stick as well
    const q = { a: p.a || p.rt, b: p.b, x: p.x, y: p.y, rb: p.rb, lb: p.lb, start: p.start, select: p.select, up: p.up && p.ly > -0.55, down: p.down && p.ly < 0.55, left: p.left && p.lx > -0.55, right: p.right && p.lx < 0.55 };
    let P = pads[who]; if (!P || P.round !== round) P = pads[who] = { was: q, rest: false, run: 0, round };      // whatever is still held from a menu does nothing until it is let go
    const hit = (n) => q[n] && !P.was[n], tilt = Math.hypot(p.lx, p.ly), look = Math.hypot(p.rx, p.ry); if (tilt < REST) P.rest = true;
    if (Object.keys(q).some(hit)) { usePad(true); app.audio.unlock(); } else if (tilt > 0.4 || look > 0.4) usePad(true);
    const dx = (q.right ? 1 : 0) - (q.left ? 1 : 0), dy = (q.down ? 1 : 0) - (q.up ? 1 : 0), newDir = (dx || dy) && (hit('up') || hit('down') || hit('left') || hit('right'));

    if (hit('start')) { P.was = q; app.pause(true); return; }
    if (hit('a')) {
      if (mine(w)) { for (const o of pads) if (o) o.rest = false; tell(w, 'up'); kept = null; } else if (st.phase !== 'aim' && st.phase !== 'pull') w.skip();
    }
    if (hit('b')) { if (mine(w)) { drop(w, false); P.rest = false; } else if (st.look) w.look(false); else kept = null; }
    if (hit('lb')) { drop(w, true); w.look(); }
    ['x', 'y', 'rb'].forEach((n, k) => { if (hit(n)) w.useFood(k); });
    if (hit('select') && st.canGiveUp && st.phase === 'aim') { P.was = q; app.giveUp(); return; }
    if (look > DEAD) {
      drop(w, true); const v = (((Math.min(1, look) - DEAD) / (1 - DEAD)) ** 1.5) / look;
      if (p.lt) w.zoomBy(Math.exp(-p.ry * v * dt * 1.8)); else w.pan(p.rx * v * LOOK * dt / w.cam.zoom, p.ry * v * LOOK * dt / w.cam.zoom);
    } else if (st.phase === 'aim' || mine(w)) {
      if (P.rest && tilt > DEAD && (mine(w) || grab(w, kept))) { const v = SPEED * dt * ((Math.min(1, tilt) - DEAD) / (1 - DEAD)) ** CURVE; steer(w, p.lx / tilt, p.ly / tilt, v); }
      else if (dx || dy) {
        P.run = newDir ? 0 : P.run + dt;
        if (!mine(w)) { const from = newDir && (kept || again(w)); if (from) grab(w, from); }
        else { const k = newDir ? HAIR : P.run > HOLD ? Math.min(CREEP_MAX, CREEP + (P.run - HOLD) * 0.15) * dt : 0; if (k) pullTo(w, at.x + dx * k, at.y + dy * k); }
      }
    }
    P.was = q;
  }

  const key = (code) => app.ui.key({ code, key: code, type: 'keydown', repeat: false });
  // a hand on the mouse takes over: what the controller was pulling goes back, or the mouse could not begin a pull
  addEventListener('pointerdown', (e) => { if (e.isTrusted) { usePad(false); if (app.world) drop(app.world, false); } }, true);
  addEventListener('pointermove', (e) => { if (e.isTrusted && (e.movementX || e.movementY)) usePad(false); }, { capture: true, passive: true });
  pf.setup({
    playing: () => { const ok = !!app.ui && !!app.ui.screen && app.ui.screen !== 'loading' && !app.ui.wiping; if (!ok) round++; return ok; },
    menu: () => {
      if (app.ui.screen === 'play') return null;
      round++; if (pf.marked) usePad(true);
      return $('#ui .pg-sure:not([hidden])') && app.ui.screen === 'title' ? $('#ui .pg-sure') : $('#ui > .pg-screen:not([hidden])');
    },
    home: '[data-act=keep], .pf-btn.pink:not([data-act=flush])',
    menuKeys: {
      start: (down) => { if (down) { if (app.screen === 'pause') app.pause(false); else key('Enter'); } },
      lb: (down) => { if (down && app.ui.screen === 'card') key('ArrowLeft'); }, rb: (down) => { if (down && app.ui.screen === 'card') key('ArrowRight'); },
    },
    stick: play,
  });
}
