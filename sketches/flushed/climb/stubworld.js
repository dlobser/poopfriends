// Stand-in for world.js: the same state shape with canned motion, so render.js can be built before the real
// simulation exists. Nothing here is physics. The camera drifts up and down the whole level. See CONTRACT.md.
import { VW, VH, CELL, GW, GUT, HEARTS, MAT, STREAM, START, TUNE, POWERUPS } from './consts.js';

export function createWorld(level) {
  const H = level.H, GH = H / CELL, N = GW * GH;
  const grid = { w: GW, h: GH, cell: CELL, mat: new Uint8Array(N), amt: new Uint8Array(N), cut: new Uint8Array(N), version: 1, dirty: { x0: 0, y0: 0, x1: GW, y1: GH } };
  const fillGrid = () => { for (let i = 0; i < N; i++) { grid.mat[i] = level.cells[i]; grid.amt[i] = level.cells[i] ? 255 : 0; grid.cut[i] = 0; }
    // three heaps of set poop in three colours beside the spawn (128 | material)
    [1, 2, 3].forEach((m, k) => { const cx = (level.spawn.x + 120 + k * 70) / CELL | 0, cy = level.spawn.y / CELL | 0; for (let gy = cy - 12; gy < cy; gy++) for (let gx = cx - 7; gx <= cx + 7; gx++) if (Math.abs(gx - cx) < (gy - cy + 13) * .6 && !grid.mat[gy * GW + gx]) { grid.mat[gy * GW + gx] = MAT.SET | m; grid.amt[gy * GW + gx] = 255; } });
    grid.version++; grid.dirty = { x0: 0, y0: 0, x1: GW, y1: GH }; };
  fillGrid();
  const F = n => new Float32Array(n), MAXP = 3000;
  const parts = { n: 0, max: MAXP, x: F(MAXP), y: F(MAXP), vx: F(MAXP), vy: F(MAXP), r: F(MAXP), mat: new Uint8Array(MAXP), seed: F(MAXP), wet: F(MAXP), fx: new Uint8Array(MAXP) };
  const hero = { x: level.spawn.x, y: level.spawn.y, vx: 0, vy: 0, face: 1, pose: 'stand', onGround: true, swim: false, gut: new Uint8Array(GUT), hearts: HEARTS - 1.5, t: 0 };
  hero.gut.set([2, 2, 3, MAT.POO]);
  const water = { n: 0, max: 64, x0: F(64), y0: F(64), x1: F(64), y1: F(64), dir: new Int8Array(64) };
  const blasts = { n: 0, max: 16, x: F(16), y: F(16), r: F(16), age: F(16) };
  const pools = level.pools.map(p => ({ ...p })), library = [...START.library], cannons = START.cannons.map(c => [...c]);
  const lamps = level.lamps.map(l => ({ ...l, color: [...l.color], anchor: l.anchor && { ...l.anchor } }));
  const S = 256, sprites = { n: 0, max: S, frame: new Array(S).fill(''), x: F(S), y: F(S), rot: F(S), flip: F(S), alpha: F(S), flash: F(S) };
  const cords = { n: 0, max: 32, x0: F(32), y0: F(32), x1: F(32), y1: F(32) };
  const ripples = { n: 0, max: 32, x: F(32), y: F(32), age: F(32), power: F(32) };
  const cam = { x: 0, y: H - VH }, stats = { live: 0, awake: 0, simMs: 0, eaten: 0, sprayed: 0, kills: 0, deaths: 0 }, events = [];
  let t = 0, drag = -1, biteT = 0, bite = 0, auto = true;
  const put = (frame, x, y, rot = 0, flip = 1, alpha = 1, flash = 0) => { const i = sprites.n++; sprites.frame[i] = frame; sprites.x[i] = x; sprites.y[i] = y; sprites.rot[i] = rot; sprites.flip[i] = flip; sprites.alpha[i] = alpha; sprites.flash[i] = flash; };
  const clayAt = [];   // a few places to bite, found once
  for (let i = 0; i < N && clayAt.length < 400; i += 97) if (level.cells[i]) clayAt.push(i);
  const world = {
    grid, parts, hero, lamps, sprites, cords, ripples, cam, events, stats, hard: false, stream: { ...STREAM }, tune: { ...TUNE }, water, blasts, pools, library, cannons, aim: { x: 0, y: 0, on: false }, state: 'play', time: 0, checkpoint: -1, stub: true,
    step(dt, input) {
      t += dt; hero.t = t; world.time = t;
      if (input && (input.y || input.x)) auto = false;
      if (auto) cam.y = (H - VH) * (.5 + .5 * Math.cos(t * .12)); else cam.y = Math.max(0, Math.min(H - VH, cam.y + (input ? input.y : 0) * 600 * dt));
      // the hero stands in the middle of the view cycling through his poses
      const poses = ['stand', 'run', 'jump', 'squat', 'eat', 'swim', 'hurt', 'poop', 'poopdiagup', 'poopup', 'poopdiagdown', 'poopdown'], p = poses[(t / 1.2 | 0) % poses.length]; hero.pose = p; hero.face = (t / 6 | 0) % 2 ? -1 : 1;
      hero.x = 640 + Math.sin(t * .4) * 300; hero.y = cam.y + 470;
      for (let k = 0; k < lamps.length; k++) { const l = lamps[k]; if (l.anchor && k !== drag) { const L = level.lamps[k].y - l.anchor.y, a = Math.sin(t * 1.3 + k) * .22; l.x = l.anchor.x + Math.sin(a) * L; l.y = l.anchor.y + Math.cos(a) * L; } }
      // sprites, back to front
      sprites.n = 0; cords.n = 0;
      put('exit', level.exit.x, level.exit.y);
      level.checkpoints.forEach((c, i) => put((t / 3 | 0) % 2 === i % 2 ? 'flag.on' : 'flag.off', c.x, c.y));
      for (const q of level.pickups) put(q.kind === 'powerup' ? 'pu.' + q.id : 'heart', q.x, q.y + Math.sin(t * 3 + q.x) * 4);
      (level.streams || []).forEach(s => put('spout', s.x, s.y));
      put('warn', 300 + (t * 40) % 600, cam.y + 20); put('duck.' + ((t * 6 | 0) % 2), 760 + Math.sin(t) * 80, cam.y + 600); put('helmet', 760 + Math.sin(t) * 80, cam.y + 600 - 44); put('brush.0', 1000, cam.y + (t * 300) % 700, 0); put('brush.stuck', 1100, cam.y + 640);
      level.enemies.forEach((e, i) => { const f = (t * 6 | 0) % 2; if (e.kind === 'soap' || e.kind === 'sponge') put(e.kind + '.' + f, e.x + Math.sin(t + i) * 60, e.y - (e.kind === 'sponge' ? Math.abs(Math.sin(t * 3 + i)) * 40 : 0), 0, Math.cos(t + i) > 0 ? 1 : -1); else if (e.kind === 'drip') { put('tap', e.x, e.y); const d = (t * .6 + i * .37) % 1; put(d > .9 ? 'drip.splat' : 'drip.0', e.x, e.y + (d > .9 ? 150 : d * 166)); } else put('bubble.' + f, e.x + Math.sin(t * .7 + i) * 40, e.y + Math.cos(t * .9 + i) * 30); });
      for (const l of lamps) if (l.sprite) { const a = l.anchor ? Math.atan2(l.anchor.x - l.x, l.y - l.anchor.y) : 0; put(l.sprite, l.x, l.y, a); if (l.anchor) { const i = cords.n++; cords.x0[i] = l.anchor.x; cords.y0[i] = l.anchor.y; cords.x1[i] = l.x; cords.y1[i] = l.y; } }
      put('kengo.' + (p === 'run' ? 'run' + ((t * 8 | 0) % 2) : p), hero.x, hero.y, 0, hero.face, p === 'hurt' ? .5 + .5 * Math.sin(t * 40) : 1, p === 'hurt' ? .6 : 0);
      // a fountain of chunks in view
      for (let k = 0; k < 3 && parts.n < 300; k++) { const i = parts.n++; parts.x[i] = 250; parts.y[i] = cam.y + 500; parts.vx[i] = 60 + Math.random() * 200; parts.vy[i] = -300 - Math.random() * 160; parts.r[i] = 3 + Math.random() * 4; parts.mat[i] = 1 + (i % 4); parts.seed[i] = Math.random(); parts.wet[i] = (i % 4) / 3; parts.fx[i] = [0, 0, 0, 1, 2, 4][i % 6]; }
      for (let i = 0; i < parts.n; i++) {
        parts.vy[i] += 900 * dt; parts.x[i] += parts.vx[i] * dt; parts.y[i] += parts.vy[i] * dt;
        if (parts.y[i] > cam.y + VH + 20) { const j = --parts.n; for (const a of [parts.x, parts.y, parts.vx, parts.vy, parts.r, parts.mat, parts.seed, parts.wet, parts.fx]) a[i] = a[j]; i--; }
      }
      // rings on every pool
      for (let i = 0; i < ripples.n; i++) ripples.age[i] += dt;
      if ((t * 60 | 0) % 40 === 0 && level.pools.length) { const q = level.pools[(t | 0) % level.pools.length]; if (ripples.n === ripples.max) { for (const a of [ripples.x, ripples.y, ripples.age, ripples.power]) a.copyWithin(0, 1); ripples.n--; } const i = ripples.n++; ripples.x[i] = q.x0 + (q.x1 - q.x0) * Math.random(); ripples.y[i] = q.y0; ripples.age[i] = 0; ripples.power[i] = .4 + .6 * Math.random(); }
      // a bite out of the clay now and then
      biteT += dt; if (biteT > .4 && clayAt.length) { biteT = 0; const c = clayAt[bite++ % clayAt.length], cx = c % GW, cy = c / GW | 0, r = 6; for (let gy = Math.max(0, cy - r - 3); gy < Math.min(GH, cy + r + 3); gy++) for (let gx = Math.max(0, cx - r - 3); gx < Math.min(GW, cx + r + 3); gx++) { const d = Math.hypot(gx - cx, gy - cy), i = gy * GW + gx; if (d < r) { grid.amt[i] = 0; grid.mat[i] = 0; } else if (d < r + 3 && grid.amt[i]) grid.cut[i] = 255; } grid.version++; const b = { x0: Math.max(0, cx - r - 3), y0: Math.max(0, cy - r - 3), x1: Math.min(GW, cx + r + 3), y1: Math.min(GH, cy + r + 3) }, o = grid.dirty; grid.dirty = o ? { x0: Math.min(o.x0, b.x0), y0: Math.min(o.y0, b.y0), x1: Math.max(o.x1, b.x1), y1: Math.max(o.y1, b.y1) } : b; }
      // water: every source falls 300 px and runs 120 px each way; a blast now and then; set poop of two colours near the hero
      water.n = 0; const wr = (x0, y0, x1, y1, d) => { const i = water.n++; water.x0[i] = x0; water.y0[i] = y0; water.x1[i] = x1; water.y1[i] = y1; water.dir[i] = d; };
      for (const s of level.streams || []) { wr(s.x - s.w / 2, s.y, s.x + s.w / 2, s.y + 300, 0); wr(s.x - 120, s.y + 292, s.x, s.y + 300, -1); wr(s.x, s.y + 292, s.x + 120, s.y + 300, 1); }
      for (let i = 0; i < blasts.n; i++) { blasts.age[i] += dt; if (blasts.age[i] > .6) { blasts.n--; for (const a of [blasts.x, blasts.y, blasts.r, blasts.age]) a[i] = a[blasts.n]; i--; } }
      if ((t * 60 | 0) % 150 === 0 && blasts.n < blasts.max) { const i = blasts.n++; blasts.x[i] = 300 + Math.random() * 700; blasts.y[i] = cam.y + 200 + Math.random() * 300; blasts.r[i] = 24 + Math.random() * 40; blasts.age[i] = 0; cam.shake = 6; events.push({ type: 'boom', x: blasts.x[i], y: blasts.y[i], v: blasts.r[i] }); }
      cam.shake = (cam.shake || 0) * .9; world.aim.x = hero.x + Math.cos(t) * 200; world.aim.y = hero.y - 100 + Math.sin(t) * 150; world.aim.on = true;
      stats.live = parts.n;
    },
    equip(c, s, id) { if (id && !library.includes(id)) return false; if (id) for (const q of cannons) for (let k = 0; k < 3; k++) if (q[k] === id) q[k] = null; cannons[c][s] = id || null; return true; },
    carry(o) { library.length = 0; library.push(...o.library); o.cannons.forEach((q, i) => q.forEach((id, k) => cannons[i][k] = id)); },
    restart() { t = 0; world.time = 0; world.state = 'play'; parts.n = 0; fillGrid(); cam.y = H - VH; auto = true; },
    debugDraw(ctx) { ctx.fillStyle = '#222'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = '#ccc'; ctx.fillText('stand-in world', 20, 20); },
    debug: { teleport(x, y) { hero.x = x; hero.y = y; cam.y = Math.max(0, Math.min(H - VH, y - VH * .6)); auto = false; }, fill() {}, god: false, giveAll() { for (const id in POWERUPS) if (!library.includes(id)) library.push(id); } },
  };
  return world;
}
