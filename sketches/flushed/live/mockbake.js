// Stand-in for bake.js: the same result shape, drawn with plain rounded boxes. Lets world.js and render.js be
// built and tested before (and without) the real clay bake. See CONTRACT.md for what each field means.
import { W, H, CELL, GW, GH, CUBE, MAT } from './consts.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/** shapes: {x0,y0,x1,y1, r (corner), bevel, hmax 0..1, col [r,g,b] sRGB 0..1, round (1 = ellipse)} */
function relief(w, h, shapes) {
  const hgt = new Float32Array(w * h), alb = new ImageData(w, h), rel = new ImageData(w, h);
  for (const s of shapes) {
    const cx = (s.x0 + s.x1) / 2, cy = (s.y0 + s.y1) / 2, hx = (s.x1 - s.x0) / 2, hy = (s.y1 - s.y0) / 2, r = Math.min(s.r || 6, hx, hy), bev = s.bevel || 8, hm = s.hmax == null ? .5 : s.hmax;
    for (let y = Math.max(0, s.y0 | 0); y < Math.min(h, Math.ceil(s.y1)); y++) for (let x = Math.max(0, s.x0 | 0); x < Math.min(w, Math.ceil(s.x1)); x++) {
      let d;
      if (s.round) { const u = (x + .5 - cx) / hx, v = (y + .5 - cy) / hy; d = (1 - Math.hypot(u, v)) * Math.min(hx, hy); }
      else { const qx = Math.abs(x + .5 - cx) - hx + r, qy = Math.abs(y + .5 - cy) - hy + r; d = -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r); }
      if (d <= 0) continue;
      const t = clamp(d / bev, 0, 1), hh = hm * (s.round ? Math.sqrt(1 - (1 - t) * (1 - t)) : t * (2 - t)), i = y * w + x;
      if (hh >= hgt[i] || alb.data[i * 4 + 3] === 0) { hgt[i] = Math.max(hgt[i], hh); alb.data.set([s.col[0] * 255, s.col[1] * 255, s.col[2] * 255, 255], i * 4); }
    }
  }
  const K = 40;   // height 1 = 40 px of relief
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = alb.data[i * 4 + 3];
    const dx = (hgt[y * w + Math.min(w - 1, x + 1)] - hgt[y * w + Math.max(0, x - 1)]) * K / 2, dy = (hgt[Math.min(h - 1, y + 1) * w + x] - hgt[Math.max(0, y - 1) * w + x]) * K / 2;
    const l = Math.hypot(dx, dy, 1);
    rel.data.set([(-dx / l * .5 + .5) * 255, (-dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, a ? hgt[i] * 255 : 0], i * 4);
  }
  return { albedo: alb, relief: rel };
}

export async function bake(opts = {}) {
  if (opts.progress) opts.progress(0.5, 'mock bake');
  const putty = [.78, .74, .66], bone = [.90, .86, .78], plum = [.36, .15, .40], choc = [.37, .21, .12], teal = [.10, .62, .62], pink = [.93, .25, .55];

  // far: a finished, opaque picture (the real one is the blurred halls)
  const far = new ImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = 40 + 50 * Math.exp(-((x - 300) ** 2 + (y - 300) ** 2) / 30000) + 60 * Math.exp(-((x - 980) ** 2 + (y - 420) ** 2) / 12000); far.data.set([g * .9, g * .8, g, 255], (y * W + x) * 4); }

  // wall: back wall with two holes (arch left, broken gap right)
  const wall = relief(W, H, [{ x0: 0, y0: 0, x1: W, y1: H, r: 0, bevel: 1, hmax: .12, col: [.72, .68, .60] },
    { x0: 520, y0: 250, x1: 700, y1: 430, round: 1, hmax: .3, col: [.42, .22, .46] }, { x0: 60, y0: 60, x1: 180, y1: 92, hmax: .25, col: bone }, { x0: 1000, y0: 500, x1: 1110, y1: 530, hmax: .25, col: bone }]);
  const hole = (cx, cy, rx, ry) => { for (let y = cy - ry | 0; y < cy + ry; y++) for (let x = cx - rx | 0; x < cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) { const i = (y * W + x) * 4; wall.albedo.data[i + 3] = 0; wall.relief.data[i + 3] = 0; } };
  hole(300, 330, 70, 110); hole(980, 420, 60, 80);

  // set: the static, sharp play-layer pieces
  const setShapes = [
    { x0: -20, y0: 588, x1: 388, y1: 740, r: 10, hmax: .7, col: putty }, { x0: 768, y0: 588, x1: 1300, y1: 740, r: 10, hmax: .7, col: putty },
    { x0: 376, y0: 588, x1: 392, y1: 740, hmax: .8, col: bone }, { x0: 764, y0: 588, x1: 780, y1: 740, hmax: .8, col: bone }, { x0: 388, y0: 700, x1: 768, y1: 740, hmax: .5, col: [.05, .25, .30] },
    { x0: 440, y0: 560, x1: 480, y1: 700, hmax: .8, col: choc }, { x0: 640, y0: 548, x1: 680, y1: 700, hmax: .8, col: choc },
    { x0: 930, y0: 308, x1: 1300, y1: 332, r: 8, hmax: .9, col: bone }, { x0: 1130, y0: 332, x1: 1300, y1: 588, hmax: .6, col: [.80, .77, .70] },
    { x0: 1150, y0: 60, x1: 1260, y1: 308, r: 30, hmax: 1, col: [.55, .30, .18] },
  ];
  const set = relief(W, H, setShapes);

  // collision and clay masks on the grid
  const solid = new Uint8Array(GW * GH), clay = new Uint8Array(GW * GH);
  for (const s of setShapes.slice(0, 9)) for (let gy = Math.max(0, Math.round(s.y0 / CELL)); gy < Math.min(GH, Math.round(s.y1 / CELL)); gy++) for (let gx = Math.max(0, Math.round(s.x0 / CELL)); gx < Math.min(GW, Math.round(s.x1 / CELL)); gx++) solid[gy * GW + gx] = 1;
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) { const x = gx * CELL + 2, y = gy * CELL + 2; if (y < 588 && ((x - 120) / 230) ** 2 + ((y - 600) / 350) ** 2 < 1 && x < 345) clay[gy * GW + gx] = MAT.CLAY; }

  // fg: finished blurred overlay with straight alpha
  const fg = new ImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = clamp(1.2 - Math.hypot(x - 1240, y - 730) / 150, 0, 1) * .9 + clamp(1.1 - Math.hypot(x + 10, y - 40) / 120, 0, 1) * .8; if (a > 0) fg.data.set([60, 70, 40, clamp(a, 0, 1) * 255], (y * W + x) * 4); }

  // sprites: one row of frames
  const frames = {}, shapes = []; let ox = 4; const AH = 128;
  const add = (name, w, h, ax, ay, sh) => { frames[name] = { x: ox, y: 0, w, h, ax, ay }; for (const s of sh) shapes.push({ ...s, x0: s.x0 + ox, x1: s.x1 + ox }); ox += w + 4; };
  const kengo = (lean, squat) => [{ x0: 14 + lean, y0: 56 + squat, x1: 50 + lean, y1: 112, r: 12, hmax: .8, col: teal }, { x0: 8 + lean, y0: 26 + squat, x1: 56 + lean, y1: 70 + squat, round: 1, hmax: 1, col: pink },
    { x0: 12 + lean, y0: 2 + squat, x1: 22 + lean, y1: 34 + squat, r: 5, hmax: .6, col: teal }, { x0: 42 + lean, y0: 2 + squat, x1: 52 + lean, y1: 34 + squat, r: 5, hmax: .6, col: teal }];
  add('kengo.stand', 64, 112, 32, 112, kengo(0, 0)); add('kengo.run0', 64, 112, 32, 112, kengo(3, 0)); add('kengo.run1', 64, 112, 32, 112, kengo(-3, 2)); add('kengo.jump', 64, 112, 32, 112, kengo(0, -2));
  add('kengo.squat', 64, 112, 32, 112, kengo(0, 14)); add('kengo.eat', 64, 112, 32, 112, kengo(6, 4));
  for (let i = 0; i < 3; i++) add('cube.' + i, CUBE + 8, CUBE + 8, CUBE / 2 + 4, CUBE / 2 + 4, [{ x0: 4, y0: 4, x1: CUBE + 4, y1: CUBE + 4, r: 8, bevel: 10, hmax: .9, col: [choc[0] + i * .03, choc[1] + i * .02, choc[2]] }]);
  add('bulb', 48, 60, 24, 36, [{ x0: 6, y0: 14, x1: 42, y1: 56, round: 1, hmax: 1, col: [1, .95, .85] }, { x0: 16, y0: 2, x1: 32, y1: 18, hmax: .6, col: [.3, .15, .3] }]);
  const atlas = relief(ox, AH, shapes);

  if (opts.progress) opts.progress(1, 'done');
  return {
    W, H, far, wall, set, fg, solid, clay,
    water: { x0: 392, x1: 764, y0: 600, y1: 700 },
    sprites: { atlas, frames },
    actors: [],
    lights: [
      { id: 'bulb', x: 745, y: 170, radius: 20, color: [1.0, 0.82, 0.60], power: 1.0, movable: true, anchor: { x: 745, y: -10 } },
      { id: 'pipe', x: 1090, y: 250, radius: 34, color: [0.70, 0.85, 1.0], power: 0.6, movable: false },
    ],
    ambient: [0.10, 0.10, 0.12],
    spawn: { x: 860, y: 588 },
    mock: true,
  };
}
