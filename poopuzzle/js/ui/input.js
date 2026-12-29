// Everything a hand does while a match is on, as app.press(p, key, down): the keyboard for one or two, one thumb for one, and app.skip()
// for any key or tap during a ceremony. Keys come from index.js (main hands it every keydown and keyup), fingers it listens for itself.
//   One thumb, anywhere on the screen: sideways moves a column for every cell's width, a tap turns (right half clockwise, left half the
//   other way), a flick down drops, a slow pull down falls faster for as long as it is held.
import { num, safely } from './dom.js';
import { ACTS } from './keys.js';

const TAP_MOVE = 12, TAP_TIME = 380;       // a tap: CSS px it may wander, ms it may last
const FLICK_SPEED = 0.85, FLICK_WAY = 34;  // a flick: CSS px a ms over its last moments, CSS px it must have gone
const SKIP_WAIT = 700;                     // ms of a ceremony before a key can end it: the hands are still playing when the round is lost

export function createInput(app, keys) {
  let on = false, two = false, busySince = 0, lastSet = 2; const me = 0, held = new Map();
  /** how often each player has done each thing: the lessons go by it */
  const did = [{}, {}];
  const press = (p, key, down) => { if (down) did[p][key] = (did[p][key] || 0) + 1; if (app.press) safely(() => app.press(p, key, down)); };
  const busy = () => !!(app.stage && app.stage.state && app.stage.state.busy);
  const hit = (p, key) => { press(p, key, true); press(p, key, false); };
  const isHeld = (p, act) => { for (const h of held.values()) if (h.p === p && h.act === act) return true; return !!(T && T.soft && p === me && act === 'down'); };
  /** Let go of whatever nobody holds: a release may have fallen between two rounds, or into a pause. */
  const settle = () => { for (const p of two ? [0, 1] : [me]) for (const a of ACTS) if (!isHeld(p, a) && app.press) safely(() => app.press(p, a, false)); };
  function skip() { if (busySince && performance.now() - busySince > SKIP_WAIT && app.skip) safely(() => app.skip()); }
  function release() { for (const h of held.values()) press(h.p, h.act, false); held.clear(); endTouch(); }

  /* ---- a controller's button (pads.js): held under a name of its own, like a key */
  function pad(k, button, act, down) {
    const id = `pad${k} ${button}`; if (!down) { lift(id); return; }
    if (!on || (two && k > 1)) return; if (busy()) { skip(); return; }
    const p = two ? k : me, already = /^(left|right|down)$/.test(act) && isHeld(p, act); held.set(id, { p, act }); if (!already) press(p, act, true);
  }
  function lift(id) { const h = held.get(id); if (!h) return false; held.delete(id); if (!isHeld(h.p, h.act)) press(h.p, h.act, false); return true; }

  /* ---- keys: true = used */
  function key(e) {
    if (e.type === 'keyup') return lift(e.code);
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return false; const k = keys.find(e.code);
    if (busy()) { if (!e.repeat) skip(); return !!k || e.code === 'Space' || e.code === 'Enter'; }
    if (!k || (two && k.set > 1)) return false; if (e.repeat || held.has(e.code)) return true;
    lastSet = k.set; const p = two ? k.set : me, already = isHeld(p, k.act); held.set(e.code, { p, act: k.act }); if (!already) press(p, k.act, true); return true;
  }

  /* ---- a thumb */
  let T = null;         // the finger that plays; another one is not there
  const cell = () => { const L = app.stage && app.stage.layout, w = L && L.wells && L.wells[me]; return Math.min(64, Math.max(20, num(w && w.cell, 64) * num(app.view && app.view.scale, 1))); };
  function soft(v) { if (!T || T.soft === v) return; T.soft = v; press(me, 'down', v); }
  function endTouch() { if (T) { soft(false); T = null; } }
  function down(e) {
    if (!on || (e.target.closest && e.target.closest('button,a,input'))) return;
    if (busy()) { skip(); return; }
    if (e.pointerType === 'mouse' || two || T) return;
    const t = performance.now(); T = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: t, ax: e.clientX, ay: e.clientY, far: 0, dir: 0, soft: false, trail: [[t, e.clientX, e.clientY]] };
  }
  /** how fast it is going down, over its last 90 ms: [CSS px a ms, CSS px] */
  function falling(now, y) { let i = T.trail.length - 1; while (i > 0 && now - T.trail[i][0] < 90) i--; const [t, , y1] = T.trail[i]; return [(y - y1) / Math.max(8, now - t), y - y1]; }
  function move(e) {
    if (!T || e.pointerId !== T.id) return; const now = performance.now(), x = e.clientX, y = e.clientY, w = cell();
    T.trail.push([now, x, y]); if (T.trail.length > 40) T.trail.shift(); T.far = Math.max(T.far, Math.hypot(x - T.x0, y - T.y0));
    const steep = Math.abs(y - T.ay) > Math.abs(x - T.ax) * 1.4;
    // sideways: the first column comes a little early, turning back needs three quarters of a cell, so a trembling thumb does nothing
    for (let n = 0; n < 8; n++) {
      const d = x - T.ax, dir = Math.sign(d), need = !T.dir ? w * 0.6 : dir === T.dir ? w : w * 0.75; if (Math.abs(d) < need || (steep && Math.abs(d) < w * 1.5)) break;
      hit(me, dir > 0 ? 'right' : 'left'); T.ax += dir * need; T.dir = dir; if (!T.soft) T.ay = y;
    }
    const [v] = falling(now, y);
    if (!T.soft && y - T.ay > w * 0.7 && steep && v < FLICK_SPEED * 0.7 && now - T.t0 > 130) soft(true);
    else if (T.soft && v < -0.12) { soft(false); T.ay = y; }
    if (y < T.ay) T.ay = y;
  }
  function up(e, cancel) {
    if (!T || e.pointerId !== T.id) return; const now = performance.now(), x = e.clientX, y = e.clientY, [v, way] = falling(now, y), t = T; soft(false); T = null; if (cancel || !on || busy()) return;
    if (Math.max(t.far, Math.hypot(x - t.x0, y - t.y0)) < TAP_MOVE && now - t.t0 < TAP_TIME) { const r = app.view || {}; hit(me, x >= num(r.left, 0) + num(r.width, innerWidth) / 2 ? 'cw' : 'ccw'); return; }
    let side = 0; for (const [s, px] of t.trail) if (now - s < 130) side = Math.max(side, Math.abs(x - px));
    if (v > FLICK_SPEED && way > FLICK_WAY && way > side * 1.3) hit(me, 'drop');
  }
  addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', (e) => up(e, false)); addEventListener('pointercancel', (e) => up(e, true));
  addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  return {
    key, pad, release, did,
    /** which of the three sets of keys was used last */
    get set() { return lastSet; },
    /** the play screen is up (or not), for one player or two */
    setOn(v, isTwo = two) { if (on && !v) release(); two = !!isTwo; if (v && !on) { on = true; settle(); } on = !!v; },
    fresh() { did[0] = {}; did[1] = {}; },
    /** every frame: a ceremony has begun or ended */
    tick() { if (!busy()) busySince = 0; else if (!busySince) { busySince = performance.now(); release(); } },
    /** a new pair starts with a fresh thumb, so that a pull down never carries over to it */
    handle(events) {
      for (const e of events) if (e) {
        if (e.type === 'go') settle();
        if (T && e.p === me && (e.type === 'lock' || e.type === 'spawn')) { const l = T.trail[T.trail.length - 1]; soft(false); T.ax = l[1]; T.ay = l[2]; T.dir = 0; }
      }
    },
  };
}
