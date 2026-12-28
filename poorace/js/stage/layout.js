// Where the two floors are, for either shape of the sheet, and everything measured from that. Sheet units. Strip p is player p's floor.
import { VIEW } from '../core/catalog.js';
import { clamp, mix } from './parts.js';

const DEPTH = [0.88, 0.94, 1];           // the far lane is drawn a little smaller
const SKEW = 0.52, SHIFT = 44;                        // the floor is seen from a little to the left: each lane further away lies this part of a lane's depth (at most SHIFT) further right, so a tall thing in a near lane does not hide what lies beside it on the same beat
const MAN = 1.04, BIG = 1.2;             // a runner's scale, for a thing's scale of 1; on the large floor of an upright sheet, BIG when the lanes are deep enough (a tall phone)
export const JUMP = 102;                 // how high a jump goes, likewise

/** near: the near lane's ground line, from the floor's own top. gapY: from one lane to the next. k: the scale of things in the near lane. top: where the slab above stops hiding it. */
function floor(y, h, near, gapY, k, runnerX, beatPx, top, man = MAN) {
  const dx = Math.min(SHIFT, gapY * SKEW); return { x: 0, y, w: VIEW.w, h, man, top: y + top, runnerX, beatPx, laneY: [y + near - 2 * gapY, y + near - gapY, y + near], laneX: [dx, 0, -dx], laneK: DEPTH.map((d) => d * k) };
}

/** solo: a fun run. One floor over the whole sheet: the same floor, with deeper lanes and everything on it bigger, and no slab.
 *  pace: SONGS[..].pace, how much longer a beat of track is drawn than usual; half as much of it upright, where little enough is seen ahead. Nothing else grows with it. */
export function createLayout(solo = false, pace = 1) {
  const W = VIEW.w, H = VIEW.h, upright = H > W, f = upright ? 1 + (pace - 1) * 0.5 : pace, back = (upright ? 105 : 125) * (f - 1),      // back: two floors, one picture: somebody a beat behind must still be whole in it
        L = { upright, pace: f, W, H, strips: [], names: [], guts: [], gap: null, slab: null, count: null };
  if (solo) {
    if (!upright) { L.strips = [floor(0, H, H - 175, 140, 1.15, 300, 200 * f, 0, 1.25)]; L.names = [{ x: 28, y: 32, align: 'left' }]; L.guts = [{ x: 28, y: 48, w: 300, h: 30 }]; }
    else { const u = clamp((H - 1035) / 900, 0, 1); L.strips = [floor(0, H, H - mix(170, 310, u), mix(112, 205, u), mix(1, 1.15, u), 230, 155 * f, 0, mix(MAN, 1.3, u))]; L.names = [{ x: 24, y: 34, align: 'left' }]; L.guts = [{ x: 24, y: 50, w: 300, h: 32 }]; }
    L.count = { x: W / 2, y: L.strips[0].laneY[0] * 0.45, size: 260 }; return L;      // no slab and no tag: `slab` and `gap` stay null
  }
  if (!upright) {
    const h = H / 2; L.strips = [floor(0, h, 382, 84, 0.84, 340 + back, 180 * f, 0), floor(h, h, 382, 84, 0.84, 340 + back, 180 * f, 28)];
    L.slab = { x: W / 2, y: h, k: W / 1600, tilt: 1.4 * Math.PI / 180 };
    for (let p = 0; p < 2; p++) { const y = p ? h + 40 : 0; L.names.push({ x: 28, y: y + 32, align: 'left' }); L.guts.push({ x: 28, y: y + 48, w: 230, h: 24 }); }
    L.count = { x: W / 2, y: H / 2, size: 260 };
  } else {
    const hs = Math.round(clamp(H * 0.38, 345, 740)), h = H - hs, near = h - 175, big = clamp((near - 30) * 0.155, 88, 160), nearS = hs - 48, small = clamp(nearS * 0.2, 58, 84);
    L.strips = [floor(hs, h, near, big, 1, 255 + back, 150 * f, 20, mix(MAN, BIG, clamp((big - 88) / 60, 0, 1))), floor(0, hs, nearS, small, clamp(small / 100, 0.6, 0.84), 255 + back, 150 * f, 0)];
    L.slab = { x: W / 2, y: hs, k: 0.72, tilt: 1.8 * Math.PI / 180 };
    L.names = [{ x: 24, y: hs + 66, align: 'left' }, { x: 24, y: 34, align: 'left' }]; L.guts = [{ x: 24, y: hs + 82, w: 300, h: 32 }, { x: 24, y: 48, w: 200, h: 22 }];
    L.count = { x: W / 2, y: hs + (L.strips[0].laneY[0] - hs) * 0.45, size: 260 };
  }
  L.gap = { x: L.slab.x, y: L.slab.y, a: 0, k: L.slab.k, al: 0, text: '', lead: 0, leader: -1 };       // live: the stage keeps it where the tag is
  return L;
}
/** a: one number a lane; lane: a float, half way through a change */
export const across = (a, lane) => { lane = clamp(lane, 0, 2); const i = lane < 1 ? 0 : 1; return mix(a[i], a[i + 1], lane - i); };
