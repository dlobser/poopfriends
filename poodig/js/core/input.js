// Every hand, written into world.hands before the game steps. Devices: two key sets, up to four controllers (two are used), a finger (touch, filled in by js/ui/touch.js).
// People are numbered in seat order; deal() says who has what:
//   one person alone: everything (both key sets, every controller, the finger)
//   more: the controllers, in the order they first pressed something (`order`), go to player 1, 2, ..; whoever is left gets the keys: alone both sets, two of them WASD and the arrows
// A button that was already down when the game came on screen does nothing until it is let go. A tap shorter than a frame still counts.
import { KEYS } from './catalog.js';
const DOES = ['poop', 'push', 'use'], WAYS = ['up', 'down', 'left', 'right'], num = (v) => (Number.isFinite(v) ? v : 0);
export function createInput(app) {
  let on = false, people = [], hands = []; const held = new Set(), taps = new Set(), order = [], pads = [], NAMES = new Map();
  KEYS.forEach((K, s) => { for (const n of [...WAYS, ...DOES]) for (const c of K[n]) NAMES.set(c, [s, n]); });
  const touch = { on: false, x: 0, y: 0, poop: false, push: false, use: false };      // x, y on the SCREEN, -1..1
  const pad = (i) => (pads[i] ||= { x: 0, y: 0, now: {}, old: { poop: 1, push: 1, use: 1 }, tap: {} });
  function deal(n = people.length) {
    if (n <= 1) return [{ kind: 'all' }]; const out = [], have = order.filter((i) => i < (window.pfPad ? window.pfPad.connected : 0)); for (let p = 0; p < n; p++) out.push(p < have.length ? { kind: 'pad', pad: have[p] } : null);
    const rest = []; out.forEach((d, p) => { if (!d) rest.push(p); }); rest.forEach((p, j) => { out[p] = rest.length === 1 ? { kind: 'keys', sets: [0, 1] } : j < 2 ? { kind: 'keys', sets: [j] } : { kind: 'none' }; }); return out;
  }
  const api = {
    touch, order, deal, held,
    /** a controller pressed something: from now on it is the next one in the line. -> true if it was not in it yet */
    join(i) { if (i < 0 || order.includes(i)) return false; order.push(i); hands = deal(); return true; },
    /** which controllers hold any button right now */
    pressing() { const P = window.pfPad; return P ? P.pads().map((g, i) => (g.buttons.some((b) => b && (b.pressed || b.value > 0.5)) ? i : -1)).filter((i) => i >= 0) : []; },
    /** seats: the seats that people sit in, in order */
    setOn(v, seats = people) { on = !!v; people = seats.slice(); hands = deal(); api.drop(); },
    drop() { held.clear(); taps.clear(); Object.assign(touch, { x: 0, y: 0, poop: false, push: false, use: false }); for (const p of pads) if (p) { p.x = p.y = 0; p.old = { poop: 1, push: 1, use: 1 }; p.now = {}; p.tap = {}; } },
    padsGone() { order.length = 0; hands = deal(); api.drop(); },
    /** a keydown or keyup while the game is on screen; true = used */
    key(e) { const c = e.code, k = NAMES.get(c); if (e.type === 'keyup') { held.delete(c); return false; } if (!on || !k || e.metaKey || e.altKey) return false; if (!e.repeat) { held.add(c); taps.add(c); } return true; },
    /** controller i as /menu/pad.js reads it, every frame of a game */
    pad(i, p) {
      if (!on) return; const q = pad(i), far = Math.hypot(num(p.lx), num(p.ly)) > 0.16, dx = (p.dright ? 1 : 0) - (p.dleft ? 1 : 0), dy = (p.ddown ? 1 : 0) - (p.dup ? 1 : 0), l = Math.hypot(dx, dy) || 1; q.x = dx || dy ? dx / l : far ? p.lx : 0; q.y = dx || dy ? dy / l : far ? p.ly : 0;
      const n = { poop: !!(p.a || p.rb), push: !!(p.x || p.lb), use: !!(p.y || p.b) }; for (const k of DOES) { if (!n[k]) q.old[k] = 0; const was = q.now[k]; q.now[k] = n[k] && !q.old[k]; if (q.now[k] && !was) q.tap[k] = 1; } if ((q.now.poop || q.now.push || q.now.use || q.x || q.y) && !order.includes(i)) api.join(i);
    },
    /** what person n plays with, for the words on screen: 'pad' | 'keys' | 'touch' | 'none', and which key sets */
    of(n, count = people.length) { const d = deal(count)[n] || { kind: 'none' }; if (d.kind !== 'all') return d; const P = window.pfPad; return P && P.connected && P.active ? { kind: 'pad', pad: 0 } : touch.on ? { kind: 'touch' } : { kind: 'keys', sets: [0, 1] }; },
    /** all of it into the game's hands: call it right before every step */
    write(w) {
      if (!on) return;
      people.forEach((k, n) => {
        const h = w.hands[k], d = hands[n]; if (!h) return; let x = 0, y = 0; h.poop = h.push = h.use = false; if (!d) { h.x = h.y = 0; return; } const sets = d.kind === 'all' ? [0, 1] : d.sets || [];
        for (const c of new Set([...held, ...taps])) { const q = NAMES.get(c); if (!sets.includes(q[0])) continue; if (DOES.includes(q[1])) h[q[1]] = true; else if (q[1] === 'left') x = Math.max(-1, x - 1); else if (q[1] === 'right') x = Math.min(1, x + 1); else if (q[1] === 'up') y = Math.max(-1, y - 1); else y = Math.min(1, y + 1); } if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
        const list = d.kind === 'all' ? pads.map((_, i) => i) : d.kind === 'pad' ? [d.pad] : []; for (const i of list) { const q = pads[i]; if (!q) continue; if (q.x || q.y) { x = q.x; y = q.y; } for (const a of DOES) if (q.now[a] || q.tap[a]) h[a] = true; }
        if (d.kind === 'all') { if (touch.x || touch.y) { x = touch.x; y = touch.y; } for (const a of DOES) if (touch[a]) h[a] = true; } h.x = x; h.y = y;
      }); taps.clear(); for (const p of pads) if (p) p.tap = {};
    },
    get people() { return people; }, get on() { return on; },
  };
  addEventListener('blur', () => api.drop()); return api;
}
