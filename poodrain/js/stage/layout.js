// Where everything goes on the sheet (CONTRACT.md 1.6). Lying down: two views side by side with a strip between them for the gauge. Upright with two players: one
// above the other, the strip between them. Upright with one player: the whole sheet, the gauge down its right edge.
import { VIEW, ZONES, TUNE } from '../core/catalog.js';
import { clamp } from './util.js';

const STRIP = 76, AHEAD = 2.3;      // seconds of straight pipe below the poop at the zone's speed (the contract asks for 2)

export function createLayout({ mode, drain, cams }) {
  const W = VIEW.w, H = VIEW.h, upright = H > W, one = upright && mode === 'one', rects = [];
  if (one) rects.push([0, 0, W, H]);
  else if (upright) { const h = (H - STRIP) / 2; rects.push([0, 0, W, h], [0, h + STRIP, W, h]); }
  else { const w = (W - STRIP) / 2; rects.push([0, 0, w, H], [w + STRIP, 0, w, H]); }
  const views = rects.map(([x, y, w, h], p) => ({ player: p, x, y, w, h, ax: x + w / 2, ay: y + h * (one ? 0.3 : upright ? 0.27 : 0.31), cam: cams[p].out, dim: cams[p].dim }));
  const L = drain.length || 1, zones = (drain.zones || []).map((z) => ({ id: z.id, from: z.from / L, to: z.to / L }));
  const gauge = one ? { x: W - 46, y: 250, w: 26, h: H - 250 - 330, upright: true } : upright ? { x: 120, y: views[0].h + 24, w: W - 240, h: STRIP - 48, upright: false } : { x: views[0].w + 24, y: 120, w: STRIP - 48, h: H - 160, upright: true };
  gauge.zones = zones; gauge.pips = [0, 1].map((p) => ({ player: p, f: 0, stuck: false }));
  const lives = [], names = [];
  for (let p = 0; p < 2; p++) {      // each player's own outside top corner; a computer's poop with no view of its own gets the top right
    const v = views[p] || views[0], right = p === 1 && (one || !upright), x = right ? v.x + v.w - 24 : v.x + 24, y = v.y + 24 + (one ? 70 : 0);
    names.push({ x, y: y + 12, align: right ? 'right' : 'left' }); lives.push({ x, y: y + 56, align: right ? 'right' : 'left' });
  }
  return { upright, one, views, gauge, lives, names, pause: one ? { x: W - 50, y: 50 } : upright ? { x: W - 50, y: views[0].h + STRIP / 2 } : { x: W / 2, y: 56 } };
}

/** How close a view looks in a zone: near enough to see faces, far enough for AHEAD seconds of pipe below the poop. */
export function zoomFor(view, speed) { return clamp((view.y + view.h - view.ay) / (speed * AHEAD), 0.3, view.h > 1200 ? 1.35 : 1.14); }      // main, 2026-12-29: a phone's one tall view was capped at 1 and the poop was 30 CSS px across; 1.35 still shows well over 2 s ahead
export const speedOf = (zone) => TUNE.speed * (ZONES[clamp(zone | 0, 0, ZONES.length - 1)].speed);
