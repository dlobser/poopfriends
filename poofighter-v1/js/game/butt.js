// Where the bum is, per pose: the one place that knows. The game shoots from here, art draws it here.
// back, up   position from the middle of the feet, in body widths / STANDING body heights
//            (char.size, not the current hit box). `back` is away from `facing`.
// db, du     direction things leave: back and up
const B = {
  idle:    [0.36, 0.34, 1, -0.25],  run:      [0.38, 0.36, 1, -0.15],
  jump:    [0.30, 0.30, 0.7, -0.7], fall:     [0.30, 0.32, 0.85, -0.5],
  land:    [0.38, 0.24, 1, -0.3],   squat:    [0.26, 0.17, 0.25, -0.97],
  strain:  [0.42, 0.56, 1, 0.6],    lob:      [0.42, 0.56, 1, 0.6],     // direction comes from move.angle
  bomb:    [0.08, 0.10, 0, -1],     slam:     [0, 0.05, 0, -1],
  hit:     [0.36, 0.34, 1, 0],      stun:     [0.32, 0.25, 1, -0.4],
  buried:  [0.22, 0.30, 1, 0],      squashed: [0.42, 0.10, 1, 0],
  slip:    [-0.10, 0.14, -0.9, 0.4],
  eat:     [0.36, 0.34, 1, -0.25],  win:      [0.38, 0.48, 1, 0.3],
  lose:    [0.30, 0.18, 1, -0.4],   toot:     [0.42, 0.50, 1, 0.25],
  storm:   [0.42, 0.52, 0.93, 0.37], thump:   [0.20, 0.14, 0, -1],
  lay:     [0.42, 0.24, 0.85, -0.5], shield:  [0.46, 0.45, 1, 0],
  pie:     [0.08, 0.10, 0, -1],     charge:   [0.42, 0.50, 1, 0.15],
  fly:     [0.18, 0.16, 0.2, -0.98], gust:    [0.20, 0.25, 0.4, -0.9],
  spin:    [0.46, 0.42, 1, 0],      flop:     [0.34, 0.40, 0.4, 0.9],
  jet:     [0.46, 0.42, 1, 0.06],   slide:    [0.46, 0.30, 1, 0.1],
  honk:    [0.36, 0.36, 1, 0],      carpet:   [0.38, 0.32, 0.8, -0.6],
  mega:    [0.28, 0.20, 0.4, -0.9], trunk:    [0.36, 0.34, 1, 0],
};
for (const k in B) { const b = B[k], l = Math.hypot(b[2], b[3]); b[2] /= l; b[3] /= l; }
export const BUTTS = B;

export function buttOf(p, out = {}) {
  const lob = p.move && p.move.id === 'lob' && !p.forcePose;
  const b = lob ? B.strain : B[p.forcePose || p.pose] || B.idle;
  const back = p.facing < 0 ? 1 : -1, size = p.char.size;
  out.x = p.x + back * b[0] * size[0];
  out.y = p.y - b[1] * size[1];
  if (lob) {
    out.dx = back * Math.cos(p.move.angle);
    out.dy = -Math.sin(p.move.angle);
  } else {
    out.dx = back * b[2];
    out.dy = -b[3];
  }
  return out;
}
