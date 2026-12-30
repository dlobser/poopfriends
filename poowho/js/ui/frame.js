// Where the room, the score and the touch controls go on the sheet, for every shape of screen. Sheet units.
//   { room: { x, y, w, h }, hud: { y, h }, hands: [{ x, y, w, h, turned, side }] }     turned: for somebody sitting at the other end of the phone
import { ROOMS } from '../core/catalog.js';
const HUD = 74, HUDUP = 104;
function fit(V, up, touch, two, R) {
  if (up) {
    const hud = HUDUP; let room = { w: Math.min(V.w, 900), h: 0 }; const least = touch ? (two ? 480 : 250) : 0, s = Math.min(V.w / R.w, (V.h - hud - least) / R.h), rh = R.h * s, left = V.h - hud - rh;
    const top = touch && two ? left / 2 : touch ? Math.min(40, left * 0.1) : left * 0.35, bottom = left - top; room = { x: 0, y: top + hud, w: V.w, h: rh };
    const hands = !touch ? [] : [{ x: 0, y: V.h - Math.min(bottom, 420), w: V.w, h: Math.min(bottom, 420), turned: false, side: 'row' }, ...(two ? [{ x: 0, y: 0, w: V.w, h: Math.min(top, 420), turned: true, side: 'row' }] : [])];
    return { s, room, hud: { y: top, h: hud }, hands };
  }
  const col = touch ? 236 : 0, s = Math.min((V.w - 2 * col) / R.w, (V.h - HUD) / R.h), w = R.w * s, side = (V.w - w) / 2, room = { x: side, y: HUD + (V.h - HUD - R.h * s) / 2, w, h: R.h * s };
  const cw = Math.min(side, 330), hand = (x, side) => ({ x, y: HUD, w: cw, h: V.h - HUD, turned: false, side });
  return { s, room, hud: { y: 0, h: HUD }, hands: !touch ? [] : two ? [hand(0, 'both'), hand(V.w - cw, 'both')] : [hand(0, 'stick'), hand(V.w - cw, 'buttons')] };
}
export const frameOf = (V, up, touch, two, R) => fit(V, up, touch, two, R);
/** which of the two rooms comes out bigger on this screen? true: the tall one */
export const bestShape = (V, up, touch, two) => fit(V, up, touch, two, ROOMS.tall).s > fit(V, up, touch, two, ROOMS.wide).s * 0.92;
