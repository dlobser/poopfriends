// The hands: keys, a controller's stick, two thumbs, a mouse button -> run.hands[0] = { x, y (1 flap, -1 dive), poop }.
//   fingers   the left half is a stick that starts where the thumb lands; the right half is the poop button
//   mouse     a click is a poop (with ?debug it puts the pigeon there: js/ui/debug.js)
import { KEYS, VIEW } from '../core/catalog.js';

export function createInput(app) {
  let on = false, stickId = null, poopId = null, sx = 0, sy = 0, fx = 0, fy = 0, mouse = false; const held = new Set(), fingers = { on: false, x: 0, y: 0, dx: 0, dy: 0, poop: false }, pad = { x: 0, y: 0, a: false }, order = [];
  const R = () => 74 * (VIEW.h > VIEW.w ? 1.25 : 1), any = (l) => l.some((c) => held.has(c)), skip = (e) => e.target && e.target.closest && e.target.closest('button,a,input');
  function down(e) {
    if (!on || skip(e)) return; const [x, y] = app.toSheet(e); if (e.pointerType === 'mouse') { if (e.button === 0 && !app.debug) mouse = true; return; }
    if (x < VIEW.w * 0.5 && stickId === null) { stickId = e.pointerId; sx = x; sy = y; fx = fy = 0; Object.assign(fingers, { on: true, x, y, dx: 0, dy: 0 }); } else if (x >= VIEW.w * 0.5 && poopId === null) { poopId = e.pointerId; fingers.poop = true; }
  }
  function move(e) {
    if (e.pointerId !== stickId) return; const [x, y] = app.toSheet(e), r = R(); let dx = (x - sx) / r, dy = (y - sy) / r; const l = Math.hypot(dx, dy); if (l > 1.25) { sx = x - dx / l * r * 1.25; sy = y - dy / l * r * 1.25; dx = dx / l * 1.25; dy = dy / l * 1.25; }      // the stick comes along when the thumb wanders
    fx = Math.abs(dx) > 0.34 ? Math.sign(dx) : 0; fy = Math.abs(dy) > 0.42 ? -Math.sign(dy) : 0; fingers.x = sx; fingers.y = sy; fingers.dx = dx; fingers.dy = dy;
  }
  function up(e) { if (e.pointerType === 'mouse') mouse = false; if (e.pointerId === stickId) { stickId = null; fx = fy = 0; fingers.on = false; } if (e.pointerId === poopId) { poopId = null; fingers.poop = false; } }
  addEventListener('pointerdown', down, true); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const drop = () => { held.clear(); order.length = 0; stickId = poopId = null; fx = fy = 0; fingers.on = fingers.poop = mouse = false; pad.x = pad.y = 0; pad.a = false; }; addEventListener('blur', drop);
  const MINE = new Set(Object.values(KEYS).flat());
  return {
    fingers,
    /** a keydown or keyup while a run is on screen; true = used */
    key(e) { const c = e.code; if (e.type === 'keyup') { held.delete(c); return false; } if (!on || e.ctrlKey || e.metaKey || e.altKey || !MINE.has(c)) return false; if (!e.repeat) { held.add(c); order.push(c); if (order.length > 8) order.shift(); } return true; },
    stick(x, y, a) { pad.x = Math.abs(x) > 0.38 ? Math.sign(x) : 0; pad.y = Math.abs(y) > 0.42 ? -Math.sign(y) : 0; pad.a = !!a; }, padsOff() { pad.x = pad.y = 0; pad.a = false; },
    setOn(v) { on = !!v; drop(); },
    /** before every step. Both ways held: the newer one */
    tick() {
      if (!on || !app.run) return; const h = app.run.hands[0], l = any(KEYS.left), r = any(KEYS.right), u = any(KEYS.up), d = any(KEYS.down), newer = (a, b) => { for (let i = order.length - 1; i >= 0; i--) { if (a.includes(order[i]) && held.has(order[i])) return 1; if (b.includes(order[i]) && held.has(order[i])) return -1; } return 0; };
      h.x = (l && r ? newer(KEYS.right, KEYS.left) : r ? 1 : l ? -1 : 0) || pad.x || fx; h.y = (u && d ? newer(KEYS.up, KEYS.down) : u ? 1 : d ? -1 : 0) || pad.y || fy; h.poop = any(KEYS.poop) || pad.a || fingers.poop || mouse;
    },
  };
}
