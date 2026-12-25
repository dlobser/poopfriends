// Where the bum is when p.butt is missing (portraits): the game's own answer if that module is there,
// else a rough one, so art never depends on another folder to load.
let real = null;
try { real = (await import('../game/butt.js')).buttOf; } catch { /* fine */ }

const AT = {
  strain: [-0.26, 0.66, -0.62, -0.78], lob: [-0.26, 0.66, -0.62, -0.78], storm: [-0.30, 0.62, -0.8, -0.6],
  spin: [-0.32, 0.58, -0.9, -0.44], jet: [-0.44, 0.40, -1, 0], shield: [-0.40, 0.50, -1, -0.1],
  squat: [-0.28, 0.13, -0.45, 0.89], lay: [-0.32, 0.18, -0.6, 0.8], mega: [-0.28, 0.13, -0.45, 0.89], pie: [-0.2, 0.12, -0.2, 0.98],
  bomb: [-0.03, 0.10, 0, 1], slam: [-0.03, 0.02, 0, 1],
  slip: [0.22, 0.20, 0.85, 0.2], squashed: [-0.7, 0.10, -1, 0], buried: [-0.4, 0.3, -1, 0],
  slide: [-0.62, 0.24, -0.96, -0.28], flop: [-0.62, 0.42, -0.95, -0.3], charge: [-0.46, 0.46, -0.98, -0.2],
  lose: [-0.34, 0.12, -0.8, 0.6],
};
export function standInButt(p, out = {}) {
  if (real) { real(p, out); if (Number.isFinite(out.x + out.y + out.dx + out.dy)) return out; }
  const f = p.facing < 0 ? -1 : 1, w = p.char.size[0], h = p.char.size[1];
  const a = AT[p.pose] || [-0.42, 0.38, -1, 0], l = Math.hypot(a[2], a[3]);
  out.x = p.x + f * a[0] * w; out.y = p.y - a[1] * h; out.dx = f * a[2] / l; out.dy = a[3] / l;
  return out;
}
