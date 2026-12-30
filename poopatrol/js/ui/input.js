// Every hand, as run.hands[p] = { aim, turn, reach, fire: [4] } (js/game/run.js).
//   keys         W/S and Space D F G; the arrows and J K L ;  (one player: either set, and 1 2 3 4)
//   mouse        player 1's: the arc goes through the pointer; left, right, middle button and the wheel are the four poops
//   fingers      one player: a finger in the room is where the arc goes, one below the room pushes the cross about; the four big buttons are drawn by the stage (slotAt)
//   controllers  pad() from index.js: a stick points the behind and it stays there; the d-pad turns it finely
// Whatever aimed last, aims. What was already held when the run came on screen does nothing until it is let go.
import { KEYS, DIGITS, LAY, PAD_CAPS, MOUSE_CAPS, slotAt } from '../core/catalog.js';
import { aimAt } from '../game/index.js';
import { num, coarse } from './dom.js';

const GAIN = 1.9, FAR = 0.6, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function createInput(app) {
  let on = false, two = false, wheelT = 0, wheelAt = -1e9, wheelNext = false; const held = new Set(), glass = new Map(), hands = [0, 1].map(() => ({ aim: null, px: 0, py: 0, point: false, mouse: 0, stale: 7, pad: [false, false, false, false], old: [true, true, true, true], dpad: 0, by: '' }));
  const room = (x, y) => [(x - LAY.x) / LAY.z, (y - LAY.y) / LAY.z], ui = (e) => e.target && e.target.closest && e.target.closest('button,a,input');
  function point(h, x, y) { const R = LAY.room; h.px = clamp(x, 0, R.W); h.py = clamp(y, 0, R.H); h.point = true; h.aim = null; }
  const slotUnder = (x, y) => { let b = -1, best = 1.3; for (let i = 0; i < 4; i++) { const s = slotAt(0, i, true), d = Math.hypot(x - s.x, y - s.y) / s.r; if (d < best) { best = d; b = i; } } return b; };
  const mouse = (e) => { const h = hands[0], b = (e.buttons & 1) | (e.buttons & 2) | (e.buttons & 4); h.stale &= b; h.mouse = b & ~h.stale; };      // bits: 1 left, 2 right, 4 middle
  function down(e) {
    if (!on || ui(e)) return; const [x, y] = app.toSheet(e); if (e.pointerType === 'mouse') { hands[0].by = 'mouse'; point(hands[0], ...room(x, y)); mouse(e); return; }
    if (two) return; hands[0].by = 'touch'; const s = slotUnder(x, y); if (s >= 0) { glass.set(e.pointerId, { slot: s }); return; } const [rx, ry] = room(x, y), inside = ry < LAY.room.H; glass.set(e.pointerId, { slot: -1, x, y, inside }); if (inside) point(hands[0], rx, ry); else if (!hands[0].point) { const q = app.run.players[0]; point(hands[0], q.x + 420, q.y - Math.tan(q.aim) * 420 + 60); }
  }
  function move(e) {
    if (!on) return; const [x, y] = app.toSheet(e); if (e.pointerType === 'mouse') { if (e.movementX || e.movementY || e.buttons) { hands[0].by = 'mouse'; point(hands[0], ...room(x, y)); } mouse(e); return; }
    const g = glass.get(e.pointerId), h = hands[0]; if (!g || g.slot >= 0) return; if (g.inside) point(h, ...room(x, y)); else { point(h, h.px + (x - g.x) * GAIN / LAY.z, h.py + (y - g.y) * GAIN / LAY.z); g.x = x; g.y = y; }
  }
  const up = (e) => { if (e.pointerType === 'mouse') mouse(e); else glass.delete(e.pointerId); };
  addEventListener('pointerdown', down, true); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('mousedown', (e) => { if (on && e.button === 1) e.preventDefault(); });      // no scrolling with the wheel pressed in
  // one turn of the wheel is one press. Pressing the wheel in often turns it a little: not then, nor just after
  addEventListener('wheel', (e) => { if (!on) return; if (e.cancelable) e.preventDefault(); const t = performance.now(); if (hands[0].mouse & 4) { wheelAt = t; return; } if (t - wheelAt > 260) wheelNext = true; wheelAt = t; }, { passive: false });
  const drop = () => { held.clear(); glass.clear(); wheelT = 0; wheelNext = false; for (const h of hands) { h.mouse = 0; h.stale = 7; h.pad.fill(false); h.old.fill(true); h.dpad = 0; h.aim = null; } }; addEventListener('blur', drop);
  const NAMES = new Map(); KEYS.forEach((K, p) => { for (const c of K.up) NAMES.set(c, [p, 1, -1]); for (const c of K.down) NAMES.set(c, [p, -1, -1]); K.fire.forEach((l, i) => { for (const c of l) NAMES.set(c, [p, 0, i]); }); }); DIGITS.forEach((c, i) => NAMES.set(c, [0, 0, i]));
  return {
    /** a keydown or keyup while the run is on screen; true = used */
    key(e) { const c = e.code; if (e.type === 'keyup') { held.delete(c); return false; } const k = NAMES.get(c); if (!on || !k || e.ctrlKey || e.metaKey || e.altKey) return false; if (!e.repeat) { held.add(c); hands[two ? k[0] : 0].by = hands[0].by === 'mouse' && !k[1] && !(two && k[0]) ? 'mouse' : 'keys'; } return true; },
    /** a controller (js/ui/index.js): the stick, right and down; the d-pad, up 1, down -1; its four poops */
    pad(p, x, y, turn, fire) { const h = hands[p]; if (!h || !on) return; const far = Math.hypot(x, y) > FAR, dir = p ? -1 : 1; if (far) { h.aim = Math.atan2(-y, x * dir); if (h.aim < -2.4) h.aim += 2 * Math.PI; h.point = false; } h.dpad = turn; let any = far || !!turn; for (let i = 0; i < 4; i++) { if (!fire[i]) h.old[i] = false; h.pad[i] = fire[i] && !h.old[i]; any = any || h.pad[i]; } if (any) h.by = 'pad'; },
    padsOff() { for (const h of hands) { h.pad.fill(false); h.old.fill(true); h.dpad = 0; } },
    setOn(v, isTwo = two) { on = !!v; two = !!isTwo; drop(); if (!on) for (const h of hands) h.point = false; else for (const h of hands) h.by = ''; },
    get two() { return two; }, get on() { return on; },
    /** what player p plays with: 'keys' | 'mouse' | 'touch' | 'pad' */
    by(p) { const P = window.pfPad, n = P ? P.connected : 0; return hands[p].by || ((two ? n > p : n && P.active) ? 'pad' : coarse() && !two ? 'touch' : 'keys'); },
    /** every tick, before the rules: all of it together */
    tick(dt) {
      const run = app.run, st = app.stage; if (!on || !run) return; if (wheelNext) { wheelNext = false; wheelT = 0.05; hands[0].by = 'mouse'; } else if (wheelT > 0) wheelT -= dt;
      for (let p = 0; p < (two ? 2 : 1); p++) {
        const h = hands[p], o = run.hands[p], q = run.players[p]; let turn = h.dpad; for (let i = 0; i < 4; i++) o.fire[i] = h.pad[i]; for (const c of held) { const k = NAMES.get(c); if (two && k[0] !== p) continue; if (k[2] < 0) turn += k[1]; else o.fire[k[2]] = true; }
        if (!p) { if (h.mouse & 1) o.fire[0] = true; if (h.mouse & 2) o.fire[1] = true; if (h.mouse & 4) o.fire[2] = true; if (wheelT > 0) o.fire[3] = true; for (const g of glass.values()) if (g.slot >= 0) o.fire[g.slot] = true; }
        o.turn = clamp(num(turn), -1, 1); if (turn) { h.aim = null; h.point = false; } o.aim = h.point ? aimAt(q, h.px, h.py) : h.aim; o.reach = h.point && (h.px - q.x) * q.dir > 60 ? h.px : null;
      }
      if (st && st.caps) { st.touch = !two && this.by(0) === 'touch'; for (let p = 0; p < 2; p++) { const b = this.by(p); st.caps[p] = p && run.pal ? null : b === 'pad' ? PAD_CAPS : b === 'mouse' ? MOUSE_CAPS : KEYS[p].caps; } const h = hands[0]; if (h.point) { st.cross = st.cross || [0, 0]; st.cross[0] = h.px; st.cross[1] = h.py; } else st.cross = null; }
    },
  };
}
