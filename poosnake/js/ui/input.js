// Every hand, as run.hands[p] = { x, y, hold } (CONTRACT.md 1.10).
//   keys     WASD or the arrows and Space; two players: WASD + Space, arrows + Enter       controllers: pad() from index.js
//   fingers  the first finger of a player steers: which way it has been dragged from where it lay; a second one (or the big button) clenches.
//            Two on one phone: each half of the screen is one player's
//   mouse    press and drag, like a finger; the right button clenches
import { KEYS, LAY } from '../core/catalog.js';
import { num } from './dom.js';

const REACH = 34, DEAD = 9;      // sheet units a thumb rolls from where it lies: beyond REACH its centre follows it, so a turn is always a short way off
export function createInput(app) {
  let on = false, two = false; const held = new Set(), fingers = new Map(), pads = [[0, 0, false], [0, 0, false]], hand = [0, 1].map(() => ({ id: null, cx: 0, cy: 0, x: 0, y: 0, hold: null }));
  const half = (x, y) => (app.view.upright ? (y > app.view.height / 2 / app.view.scale ? 0 : 1) : x < app.view.width / 2 / app.view.scale ? 0 : 1); let button = false;
  function down(e) {
    if (!on || (e.target && e.target.closest && e.target.closest('button,a,input'))) return; const [x, y] = app.toSheet(e), p = two ? half(x, y) : 0, h = hand[p]; if (e.pointerType === 'mouse' && e.button === 2) { h.hold = e.pointerId + 0.5; return; } if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (h.id === null) { h.id = e.pointerId; h.cx = x; h.cy = y; fingers.set(e.pointerId, p); } else if (h.hold === null) { h.hold = e.pointerId; fingers.set(e.pointerId, p); }
  }
  function move(e) {
    if (!on) return; const p = fingers.get(e.pointerId), h = hand[p]; if (!h || h.id !== e.pointerId) return; const [x, y] = app.toSheet(e); let dx = x - h.cx, dy = y - h.cy; const d = Math.hypot(dx, dy); if (d < DEAD) return; h.x = dx / d; h.y = dy / d; if (d > REACH) { h.cx = x - h.x * REACH; h.cy = y - h.y * REACH; }
  }
  function up(e) { if (e.pointerType === 'mouse') for (const h of hand) if (h.hold === e.pointerId + 0.5 && !(e.buttons & 2)) h.hold = null; const p = fingers.get(e.pointerId); if (p === undefined || (e.pointerType === 'mouse' && e.buttons & 1)) return; fingers.delete(e.pointerId); const h = hand[p]; if (h.id === e.pointerId) { h.id = null; h.x = h.y = 0; } if (h.hold === e.pointerId) h.hold = null; }
  addEventListener('pointerdown', down, true); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up); void LAY;
  const drop = () => { held.clear(); fingers.clear(); button = false; for (const h of hand) { h.id = h.hold = null; h.x = h.y = 0; } for (const q of pads) { q[0] = q[1] = 0; q[2] = false; } }; addEventListener('blur', drop);
  const mine = (c) => (c in KEYS[0].ways || KEYS[0].hold.includes(c) ? 0 : c in KEYS[1].ways || KEYS[1].hold.includes(c) ? 1 : -1);
  return {
    /** a keydown or keyup while the run is on screen; true = used */
    key(e) { const c = e.code; if (e.type === 'keyup') { held.delete(c); return false; } if (!on || e.ctrlKey || e.metaKey || e.altKey || mine(c) < 0) return false; held.add(c); return true; },
    /** a controller (js/ui/index.js): player, right, down (-1..1), any of its buttons */
    pad(p, x, y, hold) { const q = pads[p]; if (!q) return; const d = Math.hypot(x, y); q[0] = d < 0.3 ? 0 : x; q[1] = d < 0.3 ? 0 : y; q[2] = !!hold; }, padsOff() { for (const q of pads) { q[0] = q[1] = 0; q[2] = false; } },
    /** the big button on the glass */
    clench(v) { button = !!v; },
    setOn(v, isTwo = two) { on = !!v; two = !!isTwo; drop(); },
    get two() { return two; },
    /** every tick: all of it together. Nobody pushing: straight on */
    tick() {
      const run = app.run; if (!on || !run) return; const n = two ? 2 : 1;
      for (let p = 0; p < n; p++) {
        let x = pads[p][0], y = pads[p][1], hold = pads[p][2]; for (const c of held) { const q = mine(c); if (two && q !== p) continue; const K = KEYS[q], d = K.ways[c]; if (d) { x += d[0]; y += d[1]; } else hold = true; }
        const h = hand[p]; if (h.id !== null) { x += h.x; y += h.y; } if (h.hold !== null || (!p && button)) hold = true; const o = run.hands[p]; o.x = num(x); o.y = num(y); o.hold = hold;
      }
    },
  };
}
