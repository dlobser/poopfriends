// Pooraoke, from the Studio: the camera every set is photographed with, shared by the bake (rooms.js, clay.js) and the renderer.
//
// The stage is a plane (z = 0) that the friends stand on, square to the camera; a set is what lies behind it (z > 0, away from us) and the floor that
// runs from the far wall (z = zw) towards us and out under the bottom of the frame. World units are the film's (x right, y DOWN); `up` is height over the floor.
// The camera stands D in front of the stage, level, its eye half way down the frame, so that on the stage plane one unit is one unit in every format,
// and a thing at depth z is drawn D / (D + z) as big. The angle of view is the same for all formats (D follows the frame's height).
import { STAGE } from '../core/catalog.js';
export const DEEP = 400;                 // from the friends to a room's wall
export function lensOf(W, H, zw = DEEP) {
  const D = 1.4625 * H, floor = STAGE.floor * H, eye = H / 2;
  return { W, H, D, zw, floor, eye,
    grow: (z) => 1 + z / D,                                             // units there to one unit on the stage plane
    half: (z) => W / 2 * (1 + z / D),                                   // half the width one sees at that depth
    top: (z) => floor - eye + eye * (1 + z / D),                        // how high one sees there, over the floor
    line: (z) => eye + (floor - eye) / (1 + z / D) };                   // where the floor at that depth is in the frame (y)
}
