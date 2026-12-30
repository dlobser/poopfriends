// Hands: keys, controllers and a thumb on glass, all into what the rules want: { x, down, up, fling, blast, grab, block } for each player.
// With one player every key set and every controller is theirs. A controller button still held when a menu closes does nothing until it is let go.
import { KEYS } from './catalog.js';
export function createInput() {
  const keys = new Set(), pads = [none(), none()], armed = [false, false], touch = none(), out = [none(), none()]; let on = false, two = false;
  function none() { return { x: 0, down: false, up: false, fling: false, blast: false, grab: false, block: false }; }
  const wipe = (h) => { h.x = 0; h.down = h.up = h.fling = h.blast = h.grab = h.block = false; };
  const add = (h, g) => { if (g.x) h.x = g.x; for (const k of ['down', 'up', 'fling', 'blast', 'grab', 'block']) if (g[k]) h[k] = true; };
  const known = new Set(KEYS.flatMap((k) => Object.values(k)));
  return {
    touch, get two() { return two; },
    setOn(v, duo) { on = v; two = duo; keys.clear(); wipe(touch); for (let i = 0; i < 2; i++) { wipe(pads[i]); armed[i] = false; } },
    /** true: it was one of ours */
    key(e) { if (!known.has(e.code)) return false; if (e.type === 'keyup') keys.delete(e.code); else if (on) keys.add(e.code); return on; },
    clearKeys() { keys.clear(); },
    /** controller k as pad.js hands it over, every frame */
    pad(k, p) {
      const i = two ? Math.min(k, 1) : 0, h = pads[i], x = p.dright ? 1 : p.dleft ? -1 : p.lx > 0.45 ? 1 : p.lx < -0.45 ? -1 : 0, any = p.a || p.b || p.x || p.y || p.rb || p.rt;
      if (!armed[i]) { if (any) return; armed[i] = true; } if (!two && k > 0 && !any && !x) return;
      h.x = x; h.down = !!p.ddown || p.ly > 0.5; h.up = !!p.dup || p.ly < -0.55; h.fling = !!p.x; h.blast = !!p.y; h.grab = !!p.b; h.block = !!(p.rb || p.rt);
    },
    padsOff() { wipe(pads[0]); wipe(pads[1]); },
    /** what the two of them do now */
    read() {
      for (let i = 0; i < 2; i++) { const h = out[i]; wipe(h); if (!on) continue; for (let s = 0; s < 2; s++) { if (two ? s !== i : i) continue; const K = KEYS[s], l = keys.has(K.left), r = keys.has(K.right); if (l !== r) h.x = r ? 1 : -1; if (keys.has(K.down)) h.down = true; if (keys.has(K.up)) h.up = true; for (const k of ['fling', 'blast', 'grab', 'block']) if (keys.has(K[k])) h[k] = true; } if (two || !i) add(h, pads[i]); if (!two && !i) add(h, touch); }
      return out;
    },
  };
}
