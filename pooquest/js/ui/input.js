// How the game is played: keys (catalog.KEYS), fingers and gamepads become app.move(x, y) and app.act(name, ...).
//   Fingers: one anywhere on the picture is the stick, from where it lands. Buttons with data-do act the moment they are touched.
//   Gamepads (read by padread.js, whatever kind they are): the stick walks and every button goes to on.pad, index.js says what it does. With a stick and a
//   d-pad the d-pad works the backpack ('dup', 'dleft' ...); with only one of them it walks. In the kitchen the d-pad and the right stick steer the panel
//   (`dir`) and the stick walks; a pad with only one of them steers the panel with it, and on.roam() (Select) says when it walks instead. Every menu, card and the ~ menu is steered by /menu/pad.js (set up in index.js); meanwhile
//   nothing here acts, and a button still down when it closes counts for nothing until it has been let go.
// Whatever is let go of, by a lift, a lost window, a hidden page or another screen, stops you: nobody walks on alone.
import { KEYS } from '../core/catalog.js';
import { safely, setPad, setPadKind } from './dom.js';
import { createPadReader } from './padread.js';

export const DEAD = 8, FULL = 60;          // CSS px: a finger this close to where it landed stands still; from here on it is full speed
const DRAG = 78;          // further out than DRAG the middle of the stick comes along, so turning round stays quick
const ACT = new Map(); for (const a in KEYS) KEYS[a].forEach((code, i) => ACT.set(code, [a, i]));
const NOT_STICK = 'button,a,input,.pq-solid';          // a finger here is not the stick

export function createInput(app, on) {          // on.act(what); on.pad(button, lt: is LT held); on.away(): something is over the game; on.home(): in the kitchen; on.roam(): there, one stick walks
  let live = false, stick = null, sent = [0, 0], sentTo = null, timer = 0, settle = true, dir = '';
  const held = new Set(), pad = [0, 0], was = new Map();

  function keyVec() {
    const h = (a) => (KEYS[a].some((c) => held.has(c)) ? 1 : 0), x = h('right') - h('left'), y = h('down') - h('up'), l = Math.hypot(x, y) || 1; return [x / l, y / l];
  }
  function stickVec(f) { const dx = f.x - f.x0, dy = f.y - f.y0, d = Math.hypot(dx, dy); if (d < DEAD) return [0, 0]; const k = Math.min(1, (d - DEAD) / (FULL - DEAD)) / d; return [dx * k, dy * k]; }
  /** Tell the game, if it is something new. */
  function tell(force) {
    if (!app.game || !app.move) { sentTo = null; return; } if (sentTo !== app.game) { sentTo = app.game; force = true; }
    let v = [0, 0]; if (live) { v = stick ? stickVec(stick) : keyVec(); if (!stick && !v[0] && !v[1]) v = [...pad]; }
    if (!force && v[0] === sent[0] && v[1] === sent[1]) return; sent = v; safely(() => app.move(v[0], v[1]));
  }

  function key(e) {          // true = used
    if (e.type === 'keyup') { held.delete(e.code); tell(); return false; }
    if (e.ctrlKey || e.metaKey) return false; held.add(e.code); const k = ACT.get(e.code); if (!k || !live) return false; const [a, i] = k;
    if (a === 'dev') return false; if (a === 'up' || a === 'down' || a === 'left' || a === 'right') tell(); else if (!e.repeat) { if (a === 'pack') on.act('slot', i); else on.act(a); }
    return true;
  }
  addEventListener('keyup', (e) => { if (/^(Meta|OS)/.test(e.code)) held.clear(); else held.delete(e.code); tell(); }, true);

  addEventListener('pointerdown', (e) => { if (!live || e.pointerType === 'mouse' || stick || (e.target.closest && e.target.closest(NOT_STICK))) return; stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; tell(); }, true);
  addEventListener('pointermove', (e) => {
    const f = stick; if (!f || f.id !== e.pointerId) return; f.x = e.clientX; f.y = e.clientY; const dx = f.x - f.x0, dy = f.y - f.y0, d = Math.hypot(dx, dy);
    if (d > DRAG) { f.x0 = f.x - dx / d * DRAG; f.y0 = f.y - dy / d * DRAG; } tell();
  }, { capture: true, passive: true });
  const up = (e) => { if (stick && stick.id === e.pointerId) { stick = null; tell(); } };
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  for (const t of ['touchend', 'touchcancel']) addEventListener(t, (e) => { if (!e.touches.length && stick) setTimeout(() => { stick = null; tell(); }, 0); }, { capture: true, passive: true });          // a finger whose pointerup never came

  const read = createPadReader(); let lt = false;
  const way = ([x, y]) => (y < -0.55 ? 'up' : y > 0.55 ? 'down' : x < -0.55 ? 'left' : x > 0.55 ? 'right' : '');
  function pads() {
    let list = []; try { list = document.hidden || !navigator.getGamepads ? [] : [...navigator.getGamepads()].filter((g) => g && g.connected); } catch { /* not allowed here */ }
    const play = live && !on.away(), home = play && on.home(), roam = home && on.roam(); let v = [0, 0], d2 = ''; lt = false;
    for (const g of list) {
      const p = read(g), d = p.dir[0] || p.dir[1], l = Math.hypot(...p.dir) || 1, stick = p.walk[0] || p.walk[1], one = stick ? p.walk : [p.dir[0] / l, p.dir[1] / l];
      if (home && !roam) d2 = d2 || way(p.right) || way(p.two ? p.dir : one);
      if (p.two ? stick : (d || stick) && (!home || roam)) v = p.two ? p.walk : one;
      const now = { ...p.b }, old = was.get(g.index) || now; if (p.two && !home) { const w = way(p.dir); if (w) now['d' + w] = true; } was.set(g.index, now);
      const used = d || stick || way(p.right) || Object.values(p.b).some(Boolean); if (used) { setPad(true); setPadKind(p.names, p.two); } lt = lt || p.b.lt;
      for (const w in now) if (now[w] && !old[w] && play && !settle && live && !on.away()) on.pad(w, now.lt);
    }
    if (list.length) settle = !play; dir = d2; if (!play) v = [0, 0];
    if (v[0] !== pad[0] || v[1] !== pad[1]) { pad[0] = v[0]; pad[1] = v[1]; tell(); }
  }
  addEventListener('gamepadconnected', () => { if (!timer) timer = setInterval(() => { if (!live) pads(); }, 60); });

  function release() { held.clear(); stick = null; pad[0] = pad[1] = 0; tell(true); }
  addEventListener('blur', release); addEventListener('pagehide', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  return {
    key, release, get stick() { return stick; }, get live() { return live; }, get dir() { return dir; },
    /** a trigger that is reported is held down now */
    get chord() { return lt; },
    /** The game is on screen with nothing over it (or not). Leaving stops you; coming back, a key still held walks on. */
    setOn(v) { if (live === !!v) return; live = !!v; settle = true; stick = null; tell(true); },
    tick() { pads(); tell(); },
  };
}
