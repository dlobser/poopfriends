// Every hand, as run.hands[p] = { mark, move, fire: [4], shots } (js/game/run.js). The mark is where the next poop bursts.
//   keys         W A S D and Space E R Q; the arrows and J K L ;  (one player: either set, and 1 2 3 4)
//   mouse        player 1's: the mark is the pointer; left, right, middle button and the wheel are the four poops
//   fingers      one player: a tap in the room is a bomb there (drag to aim, let go to poop); a button picks another poop for the next tap. Below the room a finger pushes the mark about.
//   controllers  pad() from index.js: a stick pushes the mark and it stays there; the d-pad does it slowly
// Whatever aimed last, aims. What was already held when the run came on screen does nothing until it is let go.
import { KEYS, DIGITS, LAY, PAD_CAPS, MOUSE_CAPS, slotAt } from '../core/catalog.js';
import { num, coarse } from './dom.js';

const GAIN = 1.9, DEAD = 0.2, PELLETS = 1, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), WAYS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
export function createInput(app) {
  let on = false, two = false, wheelAt = -1e9, armed = 0; const held = new Set(), glass = new Map(), hands = [0, 1].map(() => ({ px: 0, py: 0, point: false, mouse: 0, stale: 7, queue: [], pad: [false, false, false, false], old: [true, true, true, true], mx: 0, my: 0, by: '' }));
  const room = (x, y) => [(x - LAY.x) / LAY.z, (y - LAY.y) / LAY.z], ui = (e) => e.target && e.target.closest && e.target.closest('button,a,input');
  function point(h, x, y) { const R = LAY.room; h.px = clamp(x, 0, R.W); h.py = clamp(y, 0, R.H); h.point = true; }
  const send = (h, slot, at) => { if (h.queue.length < 3) h.queue.push({ slot, x: at ? h.px : null, y: at ? h.py : null }); };
  const slotUnder = (x, y) => { let b = -1, best = 1.2; for (let i = 0; i < 4; i++) { const s = slotAt(0, i, true), d = Math.hypot(x - s.x, y - s.y) / s.r; if (d < best) { best = d; b = i; } } return b; };
  const mouse = (e) => { const h = hands[0], b = e.buttons & 7; h.stale &= b; const was = h.mouse; h.mouse = b & ~h.stale; const fresh = h.mouse & ~was; if (fresh & 1) send(h, 0, true); if (fresh & 4) send(h, 2, true); };      // bits: 1 left, 2 right, 4 middle
  function down(e) {
    if (!on || ui(e)) return; const [x, y] = app.toSheet(e), h = hands[0]; if (e.pointerType === 'mouse') { h.by = 'mouse'; point(h, ...room(x, y)); mouse(e); return; }
    if (two) return; h.by = 'touch'; const s = slotUnder(x, y); if (s >= 0) { armed = s === armed ? 0 : s; glass.set(e.pointerId, { slot: s }); return; }
    const [rx, ry] = room(x, y), inside = ry < LAY.room.H; glass.set(e.pointerId, { slot: -1, x, y, inside, far: 0, arm: armed }); if (inside) point(h, rx, ry); else if (!h.point) { const q = app.run.players[0]; point(h, q.mx, q.my); }
  }
  function move(e) {
    if (!on) return; const [x, y] = app.toSheet(e), h = hands[0]; if (e.pointerType === 'mouse') { if (e.movementX || e.movementY || e.buttons) { h.by = 'mouse'; point(h, ...room(x, y)); } mouse(e); return; }
    const g = glass.get(e.pointerId); if (!g || g.slot >= 0) return; if (g.inside) point(h, ...room(x, y)); else { g.far += Math.hypot(x - g.x, y - g.y); point(h, h.px + (x - g.x) * GAIN / LAY.z, h.py + (y - g.y) * GAIN / LAY.z); g.x = x; g.y = y; }
  }
  function up(e) {
    if (e.pointerType === 'mouse') { mouse(e); return; } const g = glass.get(e.pointerId); if (!g) return; glass.delete(e.pointerId); if (!on || g.slot >= 0 || e.type === 'pointercancel') return;
    if (g.inside && Number.isFinite(e.clientX)) point(hands[0], ...room(...app.toSheet(e))); if (g.arm !== PELLETS && (g.inside || g.far > 14)) send(hands[0], g.arm, true); if (armed === g.arm) armed = 0;      // back to the bomb
  }
  addEventListener('pointerdown', down, true); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('mousedown', (e) => { if (on && e.button === 1) e.preventDefault(); });      // no scrolling with the wheel pressed in
  // one turn of the wheel is one press. Pressing the wheel in often turns it a little: not then, nor just after
  addEventListener('wheel', (e) => { if (!on) return; if (e.cancelable) e.preventDefault(); const t = performance.now(); if (hands[0].mouse & 4) { wheelAt = t; return; } if (t - wheelAt > 260) { hands[0].by = 'mouse'; send(hands[0], 3, hands[0].point); } wheelAt = t; }, { passive: false });
  const drop = () => { held.clear(); glass.clear(); armed = 0; for (const h of hands) { h.mouse = 0; h.stale = 7; h.queue.length = 0; h.pad.fill(false); h.old.fill(true); h.mx = h.my = 0; } }; addEventListener('blur', drop);
  const NAMES = new Map(); KEYS.forEach((K, p) => { K.move.forEach((c, i) => NAMES.set(c, [p, 1, i])); K.fire.forEach((l, i) => { for (const c of l) NAMES.set(c, [p, 0, i]); }); }); DIGITS.forEach((c, i) => NAMES.set(c, [0, 0, i]));
  return {
    /** a keydown or keyup while the run is on screen; true = used */
    key(e) { const c = e.code; if (e.type === 'keyup') { held.delete(c); return false; } const k = NAMES.get(c); if (!on || !k || e.ctrlKey || e.metaKey || e.altKey) return false; if (!e.repeat) { held.add(c); const h = hands[two ? k[0] : 0]; h.by = h.by === 'mouse' && !k[1] ? 'mouse' : 'keys'; if (!k[1] && k[2] !== PELLETS) send(h, k[2], false); } return true; },
    /** a controller (js/ui/index.js): a stick, right and down; the d-pad, the same; its four poops */
    pad(p, x, y, dx, dy, fire) { const h = hands[p]; if (!h || !on) return; const l = Math.hypot(x, y), k = l > DEAD ? Math.pow(Math.min(1, (l - DEAD) / (0.95 - DEAD)), 1.5) / l : 0; h.mx = x * k + dx * 0.35; h.my = y * k + dy * 0.35; let any = !!(h.mx || h.my); for (let i = 0; i < 4; i++) { if (!fire[i]) h.old[i] = false; h.pad[i] = fire[i] && !h.old[i]; any = any || h.pad[i]; } if (any) h.by = 'pad'; },
    padsOff() { for (const h of hands) { h.pad.fill(false); h.old.fill(true); h.mx = h.my = 0; } },
    setOn(v, isTwo = two) { on = !!v; two = !!isTwo; drop(); if (!on) for (const h of hands) h.point = false; else for (const h of hands) h.by = ''; },
    get two() { return two; }, get on() { return on; }, get armed() { return armed; },
    /** what player p plays with: 'keys' | 'mouse' | 'touch' | 'pad' */
    by(p) { const P = window.pfPad, n = P ? P.connected : 0; return hands[p].by || ((two ? n > p : n && P.active) ? 'pad' : coarse() && !two ? 'touch' : 'keys'); },
    /** every tick, before the rules: all of it together */
    tick() {
      const run = app.run, st = app.stage; if (!on || !run) return; const bots = app.bots && app.bots.length;
      for (let p = 0; p < (bots ? 0 : two ? 2 : 1); p++) {
        const h = hands[p], o = run.hands[p]; let mx = h.mx, my = h.my; for (let i = 0; i < 4; i++) o.fire[i] = h.pad[i]; for (const c of held) { const k = NAMES.get(c); if (two && k[0] !== p) continue; if (k[1]) { mx += WAYS[k[2]][0]; my += WAYS[k[2]][1]; } else if (k[2] === PELLETS) o.fire[PELLETS] = true; }
        if (!p) { if (h.mouse & 2) o.fire[PELLETS] = true; for (const g of glass.values()) if (g.slot < 0 && g.arm === PELLETS) o.fire[PELLETS] = true; }
        const l = Math.hypot(num(mx), num(my)); if (l > 1) { mx /= l; my /= l; } o.move[0] = num(mx); o.move[1] = num(my); if (l > 0.02) h.point = false; if (h.point) { o.mark = o.mark || [0, 0]; o.mark[0] = h.px; o.mark[1] = h.py; } else o.mark = null; while (h.queue.length) o.shots.push(h.queue.shift());
      }
      if (st && st.caps) { st.touch = !two && this.by(0) === 'touch'; st.armed = armed; for (let p = 0; p < 2; p++) { const b = this.by(p); st.caps[p] = p && run.pal ? null : b === 'pad' ? PAD_CAPS : b === 'mouse' ? MOUSE_CAPS : KEYS[p].caps; } }
    },
  };
}
