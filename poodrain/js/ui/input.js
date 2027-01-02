// Everything a hand does in a race, as app.flip(p). ONE button a player (the owner, 2027-01-01: "any key changes your direction (instead of left for left, right for right)"): each
// press swaps the way the poop is turning. Only the moment of a press counts: holding does nothing more, letting go does nothing. Keys come from index.js (main hands it every
// keydown), controllers through /menu/pad.js (index.js), fingers and the mouse are listened for here.
//   keys: one player has the whole keyboard, two have half each (catalog HALVES, NOT_KEYS)
//   touch: one player anywhere, two each their own view (the screen's halves). Every finger that comes down is a press
//   A press during the count does nothing: every poop starts off straight, and turns from its player's first press after GO (the owner, 2026-12-30).
import { HALVES, NOT_KEYS, MENU_KEYS } from '../core/catalog.js';
import { num, safely } from './dom.js';

const SKIP_WAIT = 1200;      // ms of the end scene before a press can end it: the hands are still at it when the race is over

const OWNER = new Map(); HALVES.forEach((h, p) => { for (const c of h) OWNER.set(c, p); });
/** whose button a KeyboardEvent.code is in a race: 0, 1, or -1 (nobody's) */
export const keyOwner = (code, two) => (NOT_KEYS.test(code || '') ? -1 : !two ? 0 : OWNER.has(code) ? OWNER.get(code) : -1);
const MENU = new Map(); MENU_KEYS.forEach((k, p) => { for (const c of k.left) MENU.set(c, [p, -1]); for (const c of k.right) MENU.set(c, [p, 1]); });
/** in a menu: [set, dir] of a left or right key, or undefined */
export const menuKey = (code) => MENU.get(code);

export function createInput(app) {
  let on = false, two = false, busySince = 0;
  const busy = () => !!(app.stage && app.stage.state && app.stage.state.busy) && !!(app.race && app.race.state && app.race.state.phase === 'over');
  function skip() { if (busySince && performance.now() - busySince > SKIP_WAIT && app.skip) safely(() => app.skip()); }
  function press(p) { if (!on) return; if (busy()) { skip(); return; } if (app.flip) app.flip(two ? p : 0); }

  /** a keydown while the race is on screen; true = used (the browser does not get it) */
  function key(e) {
    if (!on || e.ctrlKey || e.metaKey || e.altKey || NOT_KEYS.test(e.code || '')) return false;
    if (busy()) { if (!e.repeat) skip(); return true; }
    const p = keyOwner(e.code, two); if (p >= 0 && !e.repeat) press(p); return true;      // (also the space bar between two players: nobody's, but the page must not scroll)
  }

  /* ---- fingers */
  /** whose view a place on the sheet is in: the nearest one, so a finger on the gauge or beyond the edge still counts */
  function viewAt(x, y) {
    const V = app.stage && app.stage.layout && app.stage.layout.views || (app.stage && app.stage.views) || []; let best = null, bd = Infinity;
    for (const v of V) { const dx = Math.max(v.x - x, 0, x - v.x - v.w), dy = Math.max(v.y - y, 0, y - v.y - v.h), d = dx * dx + dy * dy; if (d < bd) { bd = d; best = v; } }
    return best;
  }
  addEventListener('pointerdown', (e) => {
    if (!on || (e.target && e.target.closest && e.target.closest('button,a,input'))) return; if (e.pointerType === 'mouse' && e.button !== 0) return;
    const v = two ? viewAt(...app.toSheet(e)) : null; press(v ? num(v.player) : 0);
  }, true);

  return {
    key, press,
    /** the play screen is up (or not), for one player or two */
    setOn(v, isTwo = two) { on = !!v; two = !!isTwo; },
    get two() { return two; },
    /** a new race */
    fresh() { busySince = 0; },
    /** every frame: the end scene has begun or ended */
    tick() { if (!busy()) busySince = 0; else if (!busySince) busySince = performance.now(); },
  };
}
