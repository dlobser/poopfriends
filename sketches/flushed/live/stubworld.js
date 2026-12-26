// Stand-in for world.js: the same state shape with canned motion, so render.js can be built before the real
// simulation exists. Nothing here is physics. See CONTRACT.md.
import { W, H, CELL, GW, GH, CUBE, GUT, MAT } from './consts.js';

export function createWorld(bake) {
  const grid = { w: GW, h: GH, cell: CELL, mat: new Uint8Array(GW * GH), amt: new Uint8Array(GW * GH), cut: new Uint8Array(GW * GH), version: 1, dirty: { x0: 0, y0: 0, x1: GW, y1: GH } };
  for (let i = 0; i < GW * GH; i++) if (bake.clay[i]) { grid.mat[i] = bake.clay[i]; grid.amt[i] = 255; }
  const MAXP = 3000, parts = { n: 0, max: MAXP, x: new Float32Array(MAXP), y: new Float32Array(MAXP), vx: new Float32Array(MAXP), vy: new Float32Array(MAXP), r: new Float32Array(MAXP), mat: new Uint8Array(MAXP), seed: new Float32Array(MAXP) };
  const MAXC = 64, cubes = { n: 0, max: MAXC, size: CUBE, x: new Float32Array(MAXC), y: new Float32Array(MAXC), vx: new Float32Array(MAXC), vy: new Float32Array(MAXC), rot: new Float32Array(MAXC), sleep: new Uint8Array(MAXC), variant: new Uint8Array(MAXC) };
  const floor = bake.spawn.y;
  for (let k = 0; k < 5; k++) { const i = cubes.n++; cubes.x[i] = bake.spawn.x + (k === 4 ? 44 : 0) + Math.sin(k * 7) * 3; cubes.y[i] = floor - CUBE / 2 - (k === 4 ? 0 : k * CUBE); cubes.rot[i] = Math.sin(k * 3.3) * .06; cubes.sleep[i] = 1; cubes.variant[i] = k % 3; }
  const hero = { x: bake.spawn.x, y: floor - 4 * CUBE, vx: 0, vy: 0, face: 1, pose: 'stand', frame: 'kengo.stand', onGround: true, gut: new Uint8Array(GUT), hearts: 3, t: 0 };
  hero.gut.set([MAT.CLAY, MAT.CLAY, MAT.POO]);
  const lights = bake.lights.map(l => ({ ...l, color: [...l.color] }));
  const stats = { live: 0, awake: 0, simMs: 0 };
  let t = 0, drag = false, biteT = 0, bx = 40, by = 520;
  const bite = (x, y, r) => {
    const g0x = Math.max(0, (x - r) / CELL | 0), g1x = Math.min(GW, Math.ceil((x + r) / CELL) + 1), g0y = Math.max(0, (y - r) / CELL | 0), g1y = Math.min(GH, Math.ceil((y + r) / CELL) + 1);
    for (let gy = g0y; gy < g1y; gy++) for (let gx = g0x; gx < g1x; gx++) { const d = Math.hypot(gx * CELL + 2 - x, gy * CELL + 2 - y), i = gy * GW + gx; if (d < r) { grid.amt[i] = 0; grid.mat[i] = 0; } else if (d < r + 10 && grid.amt[i]) grid.cut[i] = 255; }
    grid.version++; grid.dirty = { x0: g0x, y0: g0y, x1: g1x, y1: g1y };
  };
  return {
    grid, parts, cubes, hero, lights, stats,
    step(dt, input) {
      t += dt; hero.t = t;
      const poses = ['stand', 'run', 'jump', 'squat', 'eat'], p = poses[(t / 1.2 | 0) % 5]; hero.pose = p; hero.frame = p === 'run' ? 'kengo.run' + ((t * 8 | 0) % 2) : 'kengo.' + p; hero.face = (t / 6 | 0) % 2 ? -1 : 1;
      const b = lights[0]; if (!drag && b.anchor) { const a = Math.sin(t * 1.3) * .25, L = 180; b.x = b.anchor.x + Math.sin(a) * L; b.y = b.anchor.y + Math.cos(a) * L; }
      // a fountain of chunks from the mound that falls back and bounces on the floor line
      for (let k = 0; k < 3 && parts.n < 400; k++) { const i = parts.n++; parts.x[i] = 330; parts.y[i] = 470; parts.vx[i] = 60 + Math.random() * 160; parts.vy[i] = -260 - Math.random() * 160; parts.r[i] = 3 + Math.random() * 4; parts.mat[i] = Math.random() < .7 ? MAT.CLAY : MAT.POO; parts.seed[i] = Math.random(); }
      for (let i = 0; i < parts.n; i++) {
        parts.vy[i] += 900 * dt; parts.x[i] += parts.vx[i] * dt; parts.y[i] += parts.vy[i] * dt;
        if (parts.y[i] > floor - parts.r[i] && parts.x[i] < 388) { parts.y[i] = floor - parts.r[i]; parts.vy[i] *= -.35; parts.vx[i] *= .7; }
        if (parts.y[i] > H + 20 || (Math.abs(parts.vy[i]) < 12 && parts.y[i] > floor - 12 && Math.abs(parts.vx[i]) < 4)) { const j = --parts.n; for (const a of [parts.x, parts.y, parts.vx, parts.vy, parts.r, parts.mat, parts.seed]) a[i] = a[j]; i--; }
      }
      biteT += dt; if (biteT > .5 && bx < 330) { biteT = 0; bite(bx, by + Math.sin(bx * .05) * 18, 24); bx += 22; }
      stats.live = parts.n; stats.awake = 0;
    },
    pointer(x, y, down) { const b = lights[0]; if (down && (drag || Math.hypot(x - b.x, y - b.y) < 60)) { drag = true; b.x = x; b.y = y; } else drag = false; },
    debugDraw(ctx) { ctx.fillStyle = '#222'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#a6c'; for (let i = 0; i < GW * GH; i++) if (grid.amt[i]) ctx.fillRect((i % GW) * CELL, (i / GW | 0) * CELL, CELL, CELL); },
    stub: true,
  };
}
