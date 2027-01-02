// The camera over one pigeon. It holds on to the pigeon exactly and only its offset and its zoom are eased, so the pigeon never slides about on the screen.
// Near the ground the ground sits still at the foot of the picture; high up it draws back until the path below is in the picture again.
import { TUNE as T, ZOOMS } from '../core/catalog.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), soft = (rate, dt) => 1 - Math.exp(-rate * dt);
export function createCamera(WORLD) {
  const C = { g: NaN, cx: 0, cy: 0, z: 1, lead: 0, lift: 0, ease: 1, base: 1, shake: 0, free: false, t: 0 };
  /** how much of the picture lies under the path: upright the thumbs are there */
  const floor = (w, h, z) => (h > w * 1.1 ? h * 0.235 : 118 * (h / 900)) / z;
  const small = (w, h) => (h > w * 1.1 ? 0.7 : Math.min(1, h / 900 + 0.12));      // a narrow or a low view starts a little further off
  C.set = (b, w, h, zoom, auto) => { C.ease = 1; C.g = NaN; C.base = ZOOMS[zoom] * small(w, h); C.lead = b.d * 170; C.lift = 0; C.step(b, w, h, zoom, auto, 10); };
  C.step = (b, w, h, zoom, auto, dt) => {
    C.t += dt; if (C.shake > 0) C.shake = Math.max(0, C.shake - dt * 3.4); C.base += (ZOOMS[zoom] * small(w, h) - C.base) * soft(7, dt); if (C.free) return;
    // all of it goes by how far up the pigeon is over the ground there, which is not flat everywhere
    const g = WORLD.at(b.x); C.g = Number.isFinite(C.g) ? C.g + (g - C.g) * soft(3.5, dt) : g; const Y = b.y - C.g;
    // eased: out when high or fast, in when low and slow
    let want = 1; if (auto) { const f = floor(w, h, C.base), need = h / C.base / (Math.max(Y, Y + b.vy * 0.22) + 175 + f); want = (need < 1 ? Math.pow(need, clamp(1 - (C.base - 1) * 0.7, 0.55, 1)) : Math.min(1.05, need)) * (1 - 0.1 * clamp((b.s - T.cruise) / 800, 0, 1)); if (b.sat) want = Math.min(1, want); want = clamp(want, 0.42, 1.05); }
    C.ease += (want - C.ease) * soft(want < C.ease ? 5.5 : 1.7, dt); const z = C.z = C.base * C.ease, hw = w / z / 2, hh = h / z / 2;
    C.lead += ((b.sat ? b.d * 90 : clamp(b.vx * 0.3, -0.42 * hw * 1, 0.42 * hw)) - C.lead) * soft(2.6, dt); C.lift += ((b.sat ? 0 : clamp(b.vy * 0.1, -110, 60)) - C.lift) * soft(3, dt);
    C.cx = clamp(b.x + C.lead, hw - 60, WORLD.w - hw + 60); if (hw * 2 > WORLD.w) C.cx = WORLD.w / 2;
    const low = hh - floor(w, h, z); C.cy = C.g + Math.max(low, Y + C.lift * 0.4 - hh + 200 * hh / 450);
    // whatever else happens the pigeon is in the picture
    C.cy = clamp(C.cy, b.y - hh + 95 / z * 1, b.y + hh - 95 / z); if (C.shake > 0) { const s = C.shake * C.shake * 10 / z; C.cx += Math.sin(C.t * 71) * s; C.cy += Math.cos(C.t * 63) * s; }
  };
  return C;
}
