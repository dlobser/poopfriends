// Everything a hand does in a race, as app.steer(p, dir). Two buttons a player, and only the moment a button goes DOWN counts: the newest press
// wins, letting go does nothing (a poop always veers one way or the other). Keys come from index.js (main hands it every keydown), controllers
// through /menu/pad.js (index.js), fingers and the mouse are listened for here.
//   touch: the left half of a player's own view is left, the right half right; with one player the whole sheet is theirs. A finger that slides
//   across the middle counts as a press on the other side, so one thumb can rock from side to side.
//   A press during the count is kept and given to the race at GO: nobody's first press is lost.
import { VIEW, KEYS } from '../core/catalog.js';
import { num, safely } from './dom.js';

const CROSS = 26;            // sheet units past the middle before a sliding finger has changed sides
const SKIP_WAIT = 700;       // ms of the end scene before a press can end it: the hands are still steering when the race is over

const CODES = new Map(); KEYS.forEach((k, p) => { for (const c of k.left) CODES.set(c, [p, -1]); for (const c of k.right) CODES.set(c, [p, 1]); });
/** [set, dir] of a KeyboardEvent.code, or undefined */
export const findKey = (code) => CODES.get(code);

export function createInput(app) {
  let on = false, two = false, busySince = 0; const wish = [0, 0], fingers = new Map();
  /** presses each player has made in this race */
  const did = [0, 0];
  const busy = () => !!(app.stage && app.stage.state && app.stage.state.busy) && !!(app.race && app.race.state && app.race.state.phase === 'over');
  const counting = () => !!(app.race && app.race.state && app.race.state.phase === 'count');
  function skip() { if (busySince && performance.now() - busySince > SKIP_WAIT && app.skip) safely(() => app.skip()); }
  function steer(p, dir) {
    if (!on) return; if (busy()) { skip(); return; }
    p = two ? p : 0; did[p]++; if (counting()) wish[p] = dir; if (app.steer) app.steer(p, dir);
  }

  /** a keydown while the race is on screen; true = used */
  function key(e) {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return false; const k = CODES.get(e.code);
    if (busy()) { if (!e.repeat) skip(); return !!k || e.code === 'Space' || e.code === 'Enter'; }
    if (!k) return e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown';      // (used by nothing, but the page must not scroll)
    if (!e.repeat) steer(k[0], k[1]); return true;
  }

  /* ---- fingers */
  /** whose view a place on the sheet is in: the nearest one, so a finger on the gauge or beyond the edge still counts */
  function viewAt(x, y) {
    if (!two) return null; const V = app.stage && app.stage.layout && app.stage.layout.views || (app.stage && app.stage.views) || []; let best = null, bd = Infinity;
    for (const v of V) { const dx = Math.max(v.x - x, 0, x - v.x - v.w), dy = Math.max(v.y - y, 0, y - v.y - v.h), d = dx * dx + dy * dy; if (d < bd) { bd = d; best = v; } }
    return best;
  }
  function down(e) {
    if (!on || (e.target && e.target.closest && e.target.closest('button,a,input'))) return; if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (busy()) { skip(); return; }
    const [x, y] = app.toSheet(e), v = viewAt(x, y), mid = v ? v.x + v.w / 2 : VIEW.w / 2, p = v ? num(v.player) : 0, dir = x < mid ? -1 : 1;
    fingers.set(e.pointerId, { p, mid, dir }); steer(p, dir);
  }
  function move(e) {
    const f = fingers.get(e.pointerId); if (!f) return; const x = app.toSheet(e)[0], d = x - f.mid;
    if (d * f.dir < -CROSS) { f.dir = -f.dir; steer(f.p, f.dir); }
  }
  const up = (e) => { fingers.delete(e.pointerId); };
  addEventListener('pointerdown', down, true); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('blur', () => fingers.clear());

  return {
    key, steer, did,
    /** the play screen is up (or not), for one player or two */
    setOn(v, isTwo = two) { on = !!v; two = !!isTwo; if (!on) fingers.clear(); },
    get two() { return two; },
    /** a new race */
    fresh() { did[0] = did[1] = 0; wish[0] = wish[1] = 0; busySince = 0; },
    /** GO: what was pressed during the count counts now */
    go() { for (let p = 0; p < 2; p++) { const d = wish[p]; wish[p] = 0; if (d && app.steer) app.steer(p, d); } },
    /** every frame: the end scene has begun or ended */
    tick() { if (!busy()) busySince = 0; else if (!busySince) busySince = performance.now(); },
  };
}
