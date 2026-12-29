// How the game is played: keys, fingers and gamepads become app.move(p, x, y) every time they change, and app.big(p) on the way down.
//   Keys: index.js hands over every keydown (main's ui.key); what is down is remembered on every screen, so a key held through a break walks on
//   when the wave begins. Key-ups are listened for here, on the window, so that none is missed (a slider that has the focus, say).
//   Fingers: one anywhere is the stick, from where it lands (two players: the left half is player 1's, the right half player 2's).
//   Gamepads: the left stick or the cross walks, any face button, bumper or trigger is the Big One, Start is pause. In the break and where friends are
//   chosen a gamepad does what the keys do (on.pad); every other screen is steered by /menu/pad.js (index.js sets it up). A button that is already
//   down when a screen changes counts for nothing until it has been let go.
// Whatever is let go of, by a lift, a cancel, a lost window, a hidden page or another screen, stops the friend: nobody walks on alone.
import { num, safely, padOn, setPad } from './dom.js';

export const DEAD = 8, FULL = 60;          // CSS px: a finger this close to where it landed is standing still; from here on it is full speed
const DRAG = 78;                    // CSS px: further out than this the middle of the stick comes along, so that turning round stays quick
const PAD_DEAD = 0.22;

export function createInput(app, keys, on = {}) {          // on.pad(p, what): a gamepad in a menu or a break; on.pause()
  let live = false, two = false, lastSet = 0, sentRun = null, padTimer = 0, padN = 0, settle = true;
  const held = new Set(), sticks = new Map(), sent = [[0, 0], [0, 0]], pad = [[0, 0], [0, 0]], was = new Map();
  const did = [{ big: 0 }, { big: 0 }];

  function keyVec(p) {
    let x = 0, y = 0; for (let s = 0; s < 2; s++) { if (two && s !== p) continue; const t = keys.table(s), h = (a) => (held.has(t[a]) ? 1 : 0); x += h('right') - h('left'); y += h('down') - h('up'); }
    x = Math.sign(x); y = Math.sign(y); const l = Math.hypot(x, y) || 1; return [x / l, y / l];
  }
  function stickVec(f) { const dx = f.x - f.x0, dy = f.y - f.y0, d = Math.hypot(dx, dy); if (d < DEAD) return [0, 0]; const k = Math.min(1, (d - DEAD) / (FULL - DEAD)) / d; return [dx * k, dy * k]; }
  /** Tell the game, if it is something new. */
  function tell(force) {
    if (!app.run || !app.move) { sentRun = null; return; } if (app.run !== sentRun) { sentRun = app.run; force = true; }
    for (let p = 0; p < (two ? 2 : 1); p++) {
      let v = [0, 0]; if (live) { const f = [...sticks.values()].find((s) => s.p === p); v = f ? stickVec(f) : keyVec(p); if (!f && !v[0] && !v[1]) v = pad[p]; }
      const s = sent[p]; if (!force && Math.abs(v[0] - s[0]) < 0.004 && Math.abs(v[1] - s[1]) < 0.004 && (v[0] || v[1] || !(s[0] || s[1]))) continue;
      s[0] = v[0]; s[1] = v[1]; safely(() => app.move(p, v[0], v[1]));
    }
  }
  function big(p) { did[p].big++; if (app.big) safely(() => app.big(p)); }

  /* ---- keys: true = used */
  function key(e) {
    if (e.type === 'keyup') { const h = held.delete(e.code); if (h) tell(); return h && !!keys.find(e.code); }
    if (e.ctrlKey || e.metaKey) return false; held.add(e.code);
    const k = keys.find(e.code); if (!k) return false; if (!live) return false;
    lastSet = k.set; if (k.act === 'big') { if (!e.repeat) big(two ? k.set : 0); } else if (k.act !== 'alt') tell();
    return true;
  }
  addEventListener('keyup', (e) => { if (/^(Meta|OS)/.test(e.code)) held.clear(); else held.delete(e.code); tell(); }, true);

  /* ---- fingers */
  const half = (x) => { const v = app.view || {}; return x > num(v.left) + num(v.width, innerWidth) / 2 ? 1 : 0; };
  function down(e) {
    if (!live || e.pointerType === 'mouse') return; const t = e.target.closest ? e.target : null, b = t && t.closest('[data-big]');
    if (b) { big(+b.dataset.big); return; } if (t && t.closest('button,a,input')) return;
    const p = two ? half(e.clientX) : 0; for (const f of sticks.values()) if (f.p === p) return;          // one stick each: a second finger is just resting there
    sticks.set(e.pointerId, { id: e.pointerId, p, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }); tell();
  }
  function move(e) {
    const f = sticks.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY; const dx = f.x - f.x0, dy = f.y - f.y0, d = Math.hypot(dx, dy);
    if (d > DRAG) { f.x0 = f.x - dx / d * DRAG; f.y0 = f.y - dy / d * DRAG; } tell();
  }
  const up = (e) => { if (sticks.delete(e.pointerId)) tell(); };
  addEventListener('pointerdown', down, true); addEventListener('pointermove', move, { capture: true, passive: true }); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  // a finger whose pointerup never came: when the last one has left the glass, no stick is held
  for (const t of ['touchend', 'touchcancel']) addEventListener(t, (e) => { if (!e.touches.length && sticks.size) setTimeout(() => { if (sticks.size) { sticks.clear(); tell(); } }, 0); }, { capture: true, passive: true });

  /* ---- gamepads: looked at every frame of a run, and by a slow timer in the menus once there is one */
  function pads() {
    let list = []; try { list = document.hidden || !navigator.getGamepads ? [] : [...navigator.getGamepads()].filter((g) => g && g.connected); } catch { /* not allowed here */ }
    padN = list.length; if (!list.length) { if (pad.some((v) => v[0] || v[1])) { for (const v of pad) v[0] = v[1] = 0; tell(); } return; }
    const v = [[0, 0], [0, 0]];
    list.forEach((g, n) => {
      const p = two ? n % 2 : 0, b = (i) => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5)), ax = num(g.axes[0]), ay = num(g.axes[1]), d = Math.hypot(ax, ay);
      let x = (b(15) ? 1 : 0) - (b(14) ? 1 : 0), y = (b(13) ? 1 : 0) - (b(12) ? 1 : 0); if (x || y) { const l = Math.hypot(x, y); x /= l; y /= l; } else if (d > PAD_DEAD) { const k = Math.min(1, (d - PAD_DEAD) / (0.92 - PAD_DEAD)) / d; x = ax * k; y = ay * k; }
      if (Math.hypot(x, y) > Math.hypot(...v[p])) v[p] = [x, y]; if (x || y) setPad(true);
      const now = { big: b(0), alt: b(2) || b(3), back: b(1), side: b(4) || b(5) || b(6) || b(7), start: b(9), left: x < -0.6, right: x > 0.6, up: y < -0.6, down: y > 0.6 }, old = (!settle && was.get(g.index)) || now; was.set(g.index, now);
      for (const w in now) if (now[w] && !old[w]) { setPad(true); if (live) { if (w === 'big' || w === 'alt' || w === 'back' || w === 'side') big(p); else if (w === 'start' && on.pause) on.pause(); } else if (on.pad && w !== 'side') on.pad(p, w); }
    }); settle = false;
    for (const p of [0, 1]) { pad[p][0] = v[p][0]; pad[p][1] = v[p][1]; } tell();
  }
  const watch = () => { if (!padTimer) padTimer = setInterval(() => { if (!live) pads(); }, 60); };
  addEventListener('gamepadconnected', watch);

  function release() { held.clear(); sticks.clear(); for (const v of pad) v[0] = v[1] = 0; tell(true); }
  addEventListener('blur', release); addEventListener('pagehide', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  return {
    key, release, did, sticks, held,
    /** which set of keys was used last (one player: which big key to show) */
    get set() { return two ? 0 : lastSet; },
    /** player p is told what a controller's buttons do (and not the keys); how many controllers there are */
    padFor: (p) => padOn() && (!two || p < padN), get padN() { return padN; },
    /** The wave is on screen (or not), for one player or two. Leaving it stops everybody; coming back, whoever still holds a key walks on. */
    setOn(v, isTwo = two) { two = !!isTwo; live = !!v; settle = true; sticks.clear(); tell(true); },
    fresh() { did[0] = { big: 0 }; did[1] = { big: 0 }; },
    tick() { pads(); tell(); },
  };
}
