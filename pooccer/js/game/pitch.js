// The walls, for anything round. wallAt(x, y, r, ball) -> how deep it is in a wall (0: not at all), with the way out in OUT.x, OUT.y.
// A ball may go through the goals; for a kart the wall goes straight across them.
import { PITCH as P } from '../core/catalog.js';
export const OUT = { x: 0, y: 0, gap: 0 };
const HX = P.L / 2, HY = P.W / 2, C = P.corner;
export function wallAt(x, y, r, ball) {
  const px = x - HX, py = y - HY, ax = Math.abs(px), ay = Math.abs(py), sx = px < 0 ? 1 : -1, sy = py < 0 ? 1 : -1;
  if (ball && ay < P.mouth && HX - ax < HY - ay) {      // in front of a goal: only the two ends of its rim
    const qx = ax - HX, qy = ay - P.mouth, d = Math.hypot(qx, qy) || 1e-6; OUT.gap = d - r; OUT.x = -sx * qx / d; OUT.y = -sy * qy / d; if (qx >= 0) { OUT.x = 0; OUT.y = sy; OUT.gap = P.mouth - ay - r; } return Math.max(0, -OUT.gap);
  }
  const qx = ax - (HX - C), qy = ay - (HY - C); let d;
  if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1e-6; d = C - l; OUT.x = sx * qx / l; OUT.y = sy * qy / l; }
  else if (HX - ax < HY - ay) { d = HX - ax; OUT.x = sx; OUT.y = 0; } else { d = HY - ay; OUT.x = 0; OUT.y = sy; }
  OUT.gap = d - r; return Math.max(0, -OUT.gap);
}
