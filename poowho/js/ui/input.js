// Hands: keys, controllers and fingers, as round.input[p] = { dir, hold, accuse }. Everybody walks in eight ways at one speed: a stick is snapped to them,
// so that how somebody holds a stick cannot be seen in how an animal walks. The nearest way wins, and it takes a clear push past the line to change it.
import { KEYS } from '../core/catalog.js';
const DEAD = 0.38, STICKY = Math.PI / 8 + 0.09, CODES = new Map(); KEYS.forEach((k, p) => { for (const n in k) CODES.set(k[n], [p, n]); });
export const findKey = (c) => CODES.get(c);
/** a stick -> one of eight ways or -1. was: the way it had */
export function snap(x, y, was) { const m = Math.hypot(x, y); if (m < (was >= 0 ? DEAD * 0.75 : DEAD)) return -1; const a = Math.atan2(y, x); if (was >= 0) { const d = a - was * Math.PI / 4; if (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < STICKY) return was; } return (Math.round(a / (Math.PI / 4)) + 8) % 8; }
const BOTH = [0, 1], JUST = [[0], [1]], WAY = [[3, 2, 1], [4, -1, 0], [5, 6, 7]];      // [1 - dy][dx + 1]
const ways = (l, r, u, d) => { const x = (r ? 1 : 0) - (l ? 1 : 0), y = (d ? 1 : 0) - (u ? 1 : 0); return WAY[1 - y][x + 1]; };

export function createInput() {
  let on = false, two = false; const held = [{}, {}], press = [false, false], pad = [0, 1].map(() => ({ x: 0, y: 0, dir: -1, deal: false, l: 0, r: 0, u: 0, d: 0 })), hand = [0, 1].map(() => ({ x: 0, y: 0, dir: -1, deal: false }));
  const clear = () => { for (const p of [0, 1]) { held[p] = {}; press[p] = false; Object.assign(pad[p], { x: 0, y: 0, dir: -1, deal: false, l: 0, r: 0, u: 0, d: 0 }); Object.assign(hand[p], { x: 0, y: 0, dir: -1, deal: false }); } };
  addEventListener('blur', clear);
  const api = {
    pad, hand, clear,
    setOn(v, isTwo) { if (v !== on || isTwo !== two) clear(); on = v; two = isTwo; },
    get two() { return two; },
    accuse(p) { if (on) press[two ? p : 0] = true; },
    key(e) { const k = CODES.get(e.code), down = e.type === 'keydown'; if (!k) return false; const p = two ? k[0] : 0, n = k[1]; if (!down) { held[k[0]][n] = false; return true; } if (!on || e.ctrlKey || e.metaKey || e.altKey) return false; if (!e.repeat) { held[k[0]][n] = true; if (n === 'accuse') press[p] = true; } return true; },
    /** once a step of the game: what every hand is doing now */
    write(round) {
      for (const p of BOTH) {
        if (round.cpu[p]) { press[p] = false; continue; } const I = round.input[p], a = held[p], b = held[1], one = !two && p === 0; let dir = one ? ways(a.left || b.left, a.right || b.right, a.up || b.up, a.down || b.down) : ways(a.left, a.right, a.up, a.down), deal = a.deal || (one && b.deal);
        for (const q of one ? BOTH : JUST[p]) { const g = pad[q]; g.dir = snap(g.x, g.y, g.dir); if (dir < 0) dir = ways(g.l, g.r, g.u, g.d); if (dir < 0) dir = g.dir; deal ||= g.deal; }
        const h = hand[p]; h.dir = snap(h.x, h.y, h.dir); if (dir < 0) dir = h.dir; deal ||= h.deal;
        I.dir = dir; I.hold = !!deal; if (press[p]) { I.accuse = true; press[p] = false; }
      }
    },
  };
  return api;
}
