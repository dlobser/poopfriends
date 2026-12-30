// Playing with a controller: a file of its own that index.html loads beside main.js, and that reads the game through window.app. The menus are the shared
// helper's (/menu/pad.js, /menu/PAD.md); the shot is here, because its pull has to stay where it is put:
//   the left stick drags the poo from where it is, slowly for a small tilt and fast for a full one, and letting go of the stick leaves it there. At full
//   stretch it slides round the rim, so there the stick simply points. A lets go. (A stick that WAS the pull would lose the shot as it springs back, and
//   a thumb cannot hold two degrees still.) The D-pad begins from the last shot and moves the pull a hair at a time.
// (From angrypoop/js/pad.js. Two controllers: the first is player 1's, the second player 2's. One: it plays whoever's turn it is.)
const pf = window.pfPad, app = () => window.app, $ = (s) => document.querySelector(s);
const DEAD = 0.22, REST = 0.18, SPEED = 1.7, CURVE = 1.9, TURN = 3.5;      // full stretches a second at full tilt, and how much gentler a small tilt is
const HAIR = 0.006, HOLD = 0.3, CREEP = 0.07, CREEP_MAX = 0.3;       // the D-pad: one press, how long until it runs, and how fast it runs then
const ID = 'pad', LOOK = 1400;

/* ------------------------------------------------------------------ the shot */
let round = 0, time = 0, dt = 0, world = null, kept = null, keptAt = '', walking = '';      // kept: a pull put aside to look around, and which shot that was
const at = { x: 0, y: 0 }, pads = [];          // at: the pull, 1 = as far as it goes
const MAX = () => app().catalog.PHYS.maxPull;
const mine = (w) => !!w.pull && w.pull.id === ID;
const spot = (w) => `${w.state.turn}/${w.state.shot}`;
const info = (w, x, y) => { const V = app().catalog.VIEW, g = (w.pull && w.pull.gain) || 1; return { id: ID, button: 0, touch: false, px: app().view.scale, sx: V.w / 2 + x * MAX() / g, sy: V.h / 2 + y * MAX() / g }; };
const tell = (w, kind) => w.pointer(kind, 0, 0, info(w, at.x, at.y));
const tap = (w, code) => { w.key(code, true); w.key(code, false); };
function pullTo(w, x, y) { const d = Math.hypot(x, y), k = d > 1 ? 1 / d : 1; at.x = x * k; at.y = y * k; tell(w, 'move'); }
/** (ux, uy): where the stick points; v: how far that takes the pull this frame. At the rim it turns to where the stick points instead, quicker than it would slide there. */
function steer(w, ux, uy, v) {
  if (Math.hypot(at.x, at.y) < 0.995 || at.x * ux + at.y * uy < 0) { pullTo(w, at.x + ux * v, at.y + uy * v); return; }
  const a = Math.atan2(at.y, at.x), b = a + Math.atan2(at.x * uy - at.y * ux, at.x * ux + at.y * uy) * Math.min(1, v * TURN); pullTo(w, Math.cos(b), Math.sin(b));
}
function grab(w, p) { at.x = at.y = 0; tell(w, 'down'); if (!mine(w)) { tell(w, 'cancel'); return false; } if (p) pullTo(w, p.x, p.y); kept = null; return true; }
function drop(w, keep) { if (!mine(w)) return; kept = keep ? { ...at } : null; keptAt = spot(w); tell(w, 'cancel'); }
const again = (w) => { const m = w.mark, s = w.sling; return m ? { x: (m.x - s.x) / MAX(), y: (m.y - s.y) / MAX() } : null; };
function walk(w, code) { if (walking === code) return; if (walking) w.key(walking, false); walking = code; if (code) w.key(code, true); }

const dpad = (q) => q.up || q.down || q.left || q.right;
/** The trick. Space does it; with the stick held out somewhere it goes there (the pigeon's flap asks where). */
function trick(w, p, aimed) {
  const b = w.state.phase === 'flight' && !w.snap && w.sim.shot && w.sim.shot.main && w.sim.shot.main.b;
  if (aimed && b) { const i = { ...info(w, 0, 0), id: ID + '2' }, x = b.x + p.lx * 500, y = b.y + p.ly * 500; w.pointer('down', x, y, i); w.pointer('up', x, y, i); } else tap(w, 'Space');
}

function play(who, p) {
  const a = app(), w = a.world; if (!w || a.screen !== 'play' || a.paused) return; const st = w.state, cpu = !!(w.isCpu && w.isCpu());
  if (who === 0) { dt = Math.min(0.05, Math.max(0, a.time - time)); time = a.time; }
  if (w !== world) { world = w; kept = null; walking = ''; } if (kept && keptAt !== spot(w)) kept = null;
  // the D-pad by itself: the helper's up / down / left / right are the left stick as well
  const q = { a: p.a || p.rt, b: p.b, x: p.x, y: p.y, rb: p.rb, lb: p.lb, start: p.start, select: p.select, up: p.up && p.ly > -0.55, down: p.down && p.ly < 0.55, left: p.left && p.lx > -0.55, right: p.right && p.lx < 0.55 };
  let P = pads[who]; if (!P || P.round !== round) { P = pads[who] = { was: q, rest: false, run: 0, round }; walk(w, ''); }      // whatever is still held from a menu does nothing until it is let go
  const hit = (n) => q[n] && !P.was[n], tilt = Math.hypot(p.lx, p.ly), look = Math.hypot(p.rx, p.ry); if (tilt < REST) P.rest = true;
  if (Object.keys(q).some(hit)) { usePad(true); a.touch(); a.audio.unlock(); } else if (tilt > DEAD || look > DEAD || dpad(q)) { usePad(true); a.touch(); }
  if (hit('start')) { P.was = q; a.pause(true); return; }
  // two people with a controller each: only the one whose turn it is. (With one controller it is passed over, like the mouse. Against the computer any of them will do)
  if (pf.connected >= 2 && !w.players.some((x) => x.cpu > 0) && who !== st.turn) { P.was = q; P.rest = false; return; }

  const dx = (q.right ? 1 : 0) - (q.left ? 1 : 0), dy = (q.down ? 1 : 0) - (q.up ? 1 : 0), newDir = (dx || dy) && (hit('up') || hit('down') || hit('left') || hit('right')), aim = st.phase === 'aim' && !cpu;
  if (hit('a')) {
    if (mine(w)) { for (const o of pads) if (o) o.rest = false; tell(w, 'up'); kept = null; } else if (st.phase !== 'aim' && st.phase !== 'pull') trick(w, p, P.rest && tilt > 0.4);
  }
  if (hit('b')) { if (mine(w)) { drop(w, false); P.rest = false; } else if (st.look) w.look(false); else kept = null; }
  if (hit('lb')) { drop(w, true); w.look(); }
  if (aim) ['x', 'y', 'rb'].forEach((n, k) => { if (hit(n)) w.useFood(k); });
  const shuffle = aim && !mine(w) && dx && !dy; if (shuffle) walk(w, dx < 0 ? 'KeyA' : 'KeyD'); else if (walking && (P.walks || !aim)) walk(w, ''); P.walks = !!shuffle;
  if (look > DEAD) {
    drop(w, true); const v = (((Math.min(1, look) - DEAD) / (1 - DEAD)) ** 1.5) / look;
    if (p.lt) { if (st.phase !== 'intro' && !w.busy()) w.zoomBy(Math.exp(-p.ry * v * dt * 1.8)); } else w.pan(p.rx * v * LOOK * dt / w.cam.zoom, p.ry * v * LOOK * dt / w.cam.zoom);
  } else if ((aim || mine(w)) && !shuffle) {
    if (P.rest && tilt > DEAD && (mine(w) || grab(w, kept))) { const v = SPEED * dt * ((Math.min(1, tilt) - DEAD) / (1 - DEAD)) ** CURVE; steer(w, p.lx / tilt, p.ly / tilt, v); }
    else if (dx || dy) {
      P.run = newDir ? 0 : P.run + dt;
      if (!mine(w)) { const from = newDir && (kept || again(w)); if (from) grab(w, from); }
      else { const k = newDir ? HAIR : P.run > HOLD ? Math.min(CREEP_MAX, CREEP + (P.run - HOLD) * 0.15) * dt : 0; if (k) pullTo(w, at.x + dx * k, at.y + dy * k); }
    }
  }
  P.was = q;
}

/* ------------------------------------------------------------------ the words: the hints and the help ask app.how() */
const usePad = (on) => { const u = app() && app().ui; if (u && u.usePad) u.usePad(on); };
// a hand on the mouse takes over: what the controller was pulling goes back, or the mouse could not begin a pull
addEventListener('pointerdown', (e) => { if (e.isTrusted) { usePad(false); const w = app() && app().world; if (w) drop(w, false); } }, true);

/* ------------------------------------------------------------------ the menus */
let count = -1;
if (pf) pf.setup({
  playing: () => { const u = app() && app().ui, ok = !!u && !!u.screen && u.screen !== 'loading'; if (!ok) round++; return ok; },
  menu: () => { const up = app().ui.menu; if (up) { round++; if (pf.active) usePad(true); } return up; },
  home: () => app().ui.home || $('.sw-pick:not([hidden]) [data-card]'),
  onPress: () => !app().ui.early(),
  back: () => app().ui.back(),              // (with the cards up: pause. There is nothing behind them)
  menuKeys: { start: (down) => { if (!down) return; const u = app().ui; if (u.screen === 'play') app().pause(true); else u.primary(); } },
  stick: play,
  onPads: (n) => { if (n < count && app() && app().ui && app().ui.screen === 'play') app().pause(true); count = n; },      // its battery died, or somebody tripped over the cable
});
