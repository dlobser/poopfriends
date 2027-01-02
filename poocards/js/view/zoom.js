// A closer look at the card: how far in, and how far across. Pure numbers (the scene and the flat card both draw what is in here).
//   on the screen   p' = C + z (p - C) + (x, y)      C: the middle of the window; x, y in CSS px
// The card cannot be lost: the middle of the window always has some of the card under it.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const MOST = 6;
export function createZoom({ calm = false } = {}) {
  let box = { cx: 0, cy: 0, hw: 200, hh: 300 }, going = false;
  const o = { z: 1, x: 0, y: 0,
    /** where the card is when it is not zoomed: its middle from the window's middle, and half its size (CSS px) */
    card(b) { box = b; if (!going) hold(); },
    get on() { return o.z > 1.02 || Math.hypot(o.x, o.y) > 4; }, get busy() { return going; },
    /** f times closer, keeping what is under (px, py) there; (px, py) from the middle of the window */
    by(f, px = 0, py = 0) { going = false; const z = clamp(o.z * f, 1, MOST), k = z / o.z; o.x = px - k * (px - o.x); o.y = py - k * (py - o.y); o.z = z; hold(); },
    pan(dx, dy) { going = false; o.x += dx; o.y += dy; hold(); },
    home() { if (!o.on) { o.z = 1; o.x = o.y = 0; going = false; } else if (calm) { o.z = 1; o.x = o.y = 0; } else going = true; },
    step(dt) { if (!going) return; const k = 1 - Math.exp(-dt * 11); o.z += (1 - o.z) * k; o.x -= o.x * k; o.y -= o.y * k; if (Math.abs(o.z - 1) < 0.004 && Math.hypot(o.x, o.y) < 0.6) { o.z = 1; o.x = o.y = 0; going = false; } },
  };
  function hold() { o.x = clamp(o.x, -o.z * (box.cx + box.hw), -o.z * (box.cx - box.hw)); o.y = clamp(o.y, -o.z * (box.cy + box.hh), -o.z * (box.cy - box.hh)); }
  return o;
}
