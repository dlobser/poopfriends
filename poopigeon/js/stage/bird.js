// The pigeon: body, head, two wings, tail and feet, each turned a little on its own. A turn is the whole bird going narrow and wide again the other way, with
// its wings spread; a dive folds the wings along the body; a flap beats them; a soar holds them out and trembles.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function createPose() {
  const P = { wing: 0.5, fold: 0, tail: 0.6, roll: 0, look: 0, peck: 0, push: 0, tilt: 0, t: 0 };
  P.event = (type) => { if (type === 'drop') P.push = 1; else if (type === 'full') P.peck = 0; };
  P.step = (b, dt) => {
    P.t += dt; const to = (k, v, r) => { P[k] += (v - P[k]) * (1 - Math.exp(-r * dt)); }; P.push = Math.max(0, P.push - dt * 5);
    let wing = 0.5 + 0.03 * Math.sin(P.t * 9), rate = 14; if (b.sat) wing = 0; else if (b.flapping) { wing = 0.08 + 0.92 * Math.cos(b.beat * 6.283); rate = 34; } else if (b.swooping) wing = 0.82; wing = Math.max(wing, b.sat || b.diving ? 0 : (1 - Math.abs(b.h)) * 0.95);
    to('wing', wing, rate); to('fold', b.sat || b.diving ? 1 : 0, b.diving ? 16 : 11); to('tail', b.sat ? 0.45 : b.swooping || b.flapping ? 1.15 : b.diving ? 0.4 : 0.75, 9); to('tilt', b.sat ? 0.42 : 0, 10); to('look', b.sat ? 0 : b.diving ? 0.25 : -0.12, 8);
  };
  return P;
}
/** size and y may be other than the bird's own on the map */
export function drawBird(stage, b, { put, shape }, P, size = 1, bx = b.x, by = b.y) {
  const side = b.h < 0 ? -1 : 1, w = side * Math.max(0.36, Math.abs(b.h)), k = 1.12 * size, R = (b.sat ? P.tilt : b.g * 0.92) * side, c = Math.cos(R), s = Math.sin(R), dizzy = b.dizzy > 0 ? Math.sin(P.t * 40) * 0.15 : 0, x = bx, y = by + (b.flapping && !b.sat ? -Math.cos(b.beat * 6.283) * 5 : 0);
  const gy = stage.ground(x); if (by - gy < 700 && !b.sat && size === 1) { const h = clamp(1 - (by - gy) / 700, 0, 1); shape(2, x, gy - 8, 46 + 30 * (1 - h), 9 + 4 * (1 - h), 0.1, 0.06, 0.12, 0.34 * h); }
  const part = (n, lx, ly, sx, sy, r, v = 1) => put(n, x + (c * lx * w - s * ly) * k, y + (s * lx * w + c * ly) * k, sx * w * k, sy * k, R + (r + dizzy) * side, v, v, v), open = 1 - P.fold;
  part('ptail', -38, 1 + P.push * 4, 1, P.tail, P.push * 0.35 - 0.05); if (open > 0.2) part('pwing', 6, 10, 0.94 * open, P.wing * 1.02 * open + 0.06, 0.32 - 0.1 * P.wing, 0.72);
  if (b.sat || (b.flapping && b.s < 560)) part('pfeet', 2, -17, 1, 1, b.sat ? -P.tilt : -0.5);
  part('pbody', 0, 0, 1 - 0.06 * P.push, 1 + 0.08 * P.push, 0); const peck = b.sat && b.sat.berries && b.belly < 3 ? Math.max(0, Math.sin(b.satT * 14)) : 0;
  part('phead', 35 + 6 * P.fold * open + peck * 8, 19 - peck * 16, 1, 1, (b.sat ? -P.tilt : -b.g * 0.42) + P.look - peck * 0.7); if (P.fold > 0.3) part('pfold', 2, 4, P.fold, 1, 0.02); if (open > 0.2) part('pwing', 0, 4, open, P.wing * 1.06 * open, 0.28 - 0.1 * P.wing);
}
