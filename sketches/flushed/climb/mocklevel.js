// Stand-in for level.js AND sprites.js: the same result shapes, drawn with plain rounded boxes, so that world.js and
// render.js can be built and tested before (and without) the real clay. See CONTRACT.md for what each field means.
import { VW, VH, CELL, GW, MAT, POO, FRAMES, FRAMES_R4, FRAMES_R5, FRAMES_R6, POWERUPS } from './consts.js';

const W = VW, H = 3600, GH = H / CELL;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const putty = [.78, .74, .66], bone = [.93, .90, .84], kraft = [.62, .47, .27], plum = [.36, .15, .40], choc = [.37, .21, .12], teal = [.10, .62, .62], pink = [.93, .25, .55];
const GLAZE = [60, 200, 160, 20], CLAYM = [185, 70, 0, 90];   // rough, shine, coat, subsurface

/** shapes: {x0,y0,x1,y1, r (corner), bevel, hmax 0..1, col [r,g,b] sRGB 0..1, round (1 = ellipse), m (mat bytes)} */
function relief(w, h, shapes, withMat) {
  const hgt = new Float32Array(w * h), alb = new ImageData(w, h), rel = new ImageData(w, h), mat = withMat ? new ImageData(w, h) : null;
  for (const s of shapes) {
    const cx = (s.x0 + s.x1) / 2, cy = (s.y0 + s.y1) / 2, hx = (s.x1 - s.x0) / 2, hy = (s.y1 - s.y0) / 2, r = Math.min(s.r || 6, hx, hy), bev = s.bevel || 8, hm = s.hmax == null ? .5 : s.hmax, m = s.m || CLAYM;
    for (let y = Math.max(0, s.y0 | 0); y < Math.min(h, Math.ceil(s.y1)); y++) for (let x = Math.max(0, s.x0 | 0); x < Math.min(w, Math.ceil(s.x1)); x++) {
      let d;
      if (s.round) { const u = (x + .5 - cx) / hx, v = (y + .5 - cy) / hy; d = (1 - Math.hypot(u, v)) * Math.min(hx, hy); }
      else { const qx = Math.abs(x + .5 - cx) - hx + r, qy = Math.abs(y + .5 - cy) - hy + r; d = -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r); }
      if (d <= 0) continue;
      const t = clamp(d / bev, 0, 1), hh = hm * (s.round ? Math.sqrt(1 - (1 - t) * (1 - t)) : t * (2 - t)), i = y * w + x;
      if (hh >= hgt[i] || alb.data[i * 4 + 3] === 0) { hgt[i] = Math.max(hgt[i], hh); alb.data.set([s.col[0] * 255, s.col[1] * 255, s.col[2] * 255, 255], i * 4); if (mat) mat.data.set(m, i * 4); }
    }
  }
  const K = 40;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = alb.data[i * 4 + 3];
    const dx = (hgt[y * w + Math.min(w - 1, x + 1)] - hgt[y * w + Math.max(0, x - 1)]) * K / 2, dy = (hgt[Math.min(h - 1, y + 1) * w + x] - hgt[Math.max(0, y - 1) * w + x]) * K / 2;
    const l = Math.hypot(dx, dy, 1);
    rel.data.set([(-dx / l * .5 + .5) * 255, (-dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, a ? hgt[i] * 255 : 0], i * 4);
  }
  return mat ? { albedo: alb, relief: rel, mat } : { albedo: alb, relief: rel };
}

// ---- the layout: a simple version of every part of the brief ----
const FLOOR = 3480;
const ledge = (x0, x1, y) => [{ x0, y0: y, x1, y1: y + 30, r: 12, hmax: .8, col: bone, m: GLAZE }, { x0: x0 + 2, y0: y - 6, x1: x1 - 2, y1: y + 8, r: 7, hmax: .9, col: teal }];
const LEDGES = [
  [960, 1240, 3400], [680, 900, 3320], [400, 620, 3240], [120, 340, 3160],      // 1 the basin: steps up
  [40, 170, 3060], [1110, 1240, 3060], [520, 700, 2990], [300, 470, 2920],      // 2 brackets under the plug, steps inside it
  [40, 200, 2860], [1080, 1240, 2860], [700, 1240, 2660],                       // 3 the build (200 up), checkpoint
  [380, 600, 2580], [80, 300, 2500], [380, 640, 2420], [40, 240, 2340],
  [40, 1240, 2260],                                                             // 4 the slab that holds the bleach
  [1040, 1240, 2180], [760, 960, 2100], [460, 680, 2020], [160, 380, 1940], [40, 240, 1860],   // up to the taffy
  [500, 700, 1650], [200, 380, 1500], [760, 940, 1400], [40, 220, 1250], [1060, 1240, 1250],   // 5 buried in the taffy
  [300, 520, 1170], [600, 820, 1090], [900, 1140, 1010], [600, 820, 930], [300, 520, 850], [60, 260, 770],   // 6 last climb
  [300, 520, 690], [600, 820, 610], [900, 1140, 530], [600, 820, 450], [330, 540, 370], [520, 760, 290],
];
const STONES = [[470, 2236], [640, 2236], [810, 2236], [980, 2236]];           // pink stepping stones in the bleach
const POOLS_ = [{ x0: 480, x1: 900, y0: 3500, y1: 3580, kind: 'water' }, { x0: 380, x1: 1090, y0: 2264, y1: 2300, kind: 'bleach' }];
const CLAYS = [[40, 1240, 2860, 3060, 2], [40, 1240, 1250, 1800, 2]];           // x0 x1 y0 y1 material
const POCKETS = [[300, 1560, 70], [860, 1480, 80], [560, 1330, 60]];            // holes in the taffy: x y r
const TOUGH = [[40, 1240, 1600, 1640], [40, 1240, 1380, 1410]];                 // bands of material 3

function setShapes() {
  const s = [
    { x0: -20, y0: -20, x1: 40, y1: H + 20, r: 0, hmax: .7, col: kraft }, { x0: 1240, y0: -20, x1: W + 20, y1: H + 20, r: 0, hmax: .7, col: kraft },
    { x0: -20, y0: -20, x1: W + 20, y1: 60, r: 0, hmax: .7, col: kraft },
    { x0: -20, y0: FLOOR, x1: 480, y1: H + 20, r: 10, hmax: .7, col: putty }, { x0: 900, y0: FLOOR, x1: W + 20, y1: H + 20, r: 10, hmax: .7, col: putty }, { x0: 470, y0: 3580, x1: 910, y1: H + 20, r: 4, hmax: .6, col: putty },
  ];
  for (const [x0, x1, y] of LEDGES) s.push(...ledge(x0, x1, y));
  // the bleach basin is the top of the slab cut away: draw the slab lower inside the pool
  s.push({ x0: 380, y0: 2262, x1: 1090, y1: 2300, r: 4, hmax: .35, col: [.70, .68, .62] });
  for (const [x, y] of STONES) s.push({ x0: x - 34, y0: y, x1: x + 34, y1: y + 60, r: 16, hmax: 1, col: pink, m: GLAZE });
  return s;
}

export async function loadLevel(opts = {}) {
  if (opts.progress) opts.progress(.3, 'stand-in level');
  await new Promise(r => setTimeout(r));
  // far: two finished pictures
  const mkFar = (par, scale, opaque, seed) => {
    const w = W / scale, h = Math.ceil((VH + (H - VH) * par) / scale), im = new ImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = x * scale, Y = y * scale;
      const blob = Math.max(0, 1 - Math.hypot((X - 640 - 380 * Math.sin(Y * .004 + seed)) / 260, ((Y + seed * 97) % 520 - 260) / 200));
      const i = (y * w + x) * 4;
      if (opaque) { const g = 26 + 34 * blob + 10 * Math.sin(Y * .01); im.data.set([g * 1.0, g * .62, g * .95, 255], i); }
      else { const a = clamp(blob * 1.6, 0, 1); im.data.set([20 + 50 * blob, 70 + 60 * blob, 80 + 60 * blob, a * 230], i); }
    }
    return { image: im, parallax: par, scale };
  };
  const far = [mkFar(.35, 2, true, 1), mkFar(.6, 2, false, 4)];

  // wall: one slab with windows
  const wall = relief(W, H, [{ x0: 0, y0: 0, x1: W, y1: H, r: 0, bevel: 1, hmax: .12, col: [.66, .52, .33] }], true);
  for (let k = 0; k < 9; k++) {
    const cx = 220 + (k * 397) % 840, cy = 220 + k * 390, rx = 90 + (k % 3) * 40, ry = 120 + (k % 2) * 50;
    for (let y = Math.max(0, cy - ry | 0); y < Math.min(H, cy + ry); y++) for (let x = Math.max(0, cx - rx | 0); x < Math.min(W, cx + rx); x++) if (((x - cx) / rx) ** 4 + ((y - cy) / ry) ** 4 < 1) { const i = (y * W + x) * 4; wall.albedo.data[i + 3] = 0; wall.relief.data[i + 3] = 0; }
  }
  if (opts.progress) opts.progress(.6, 'stand-in level');
  await new Promise(r => setTimeout(r));
  const shapes = setShapes(), set = relief(W, H, shapes, true);

  const solid = new Uint8Array(GW * GH), clay = new Uint8Array(GW * GH);
  const box = (x0, y0, x1, y1, a, v, only) => { for (let gy = Math.max(0, Math.round(y0 / CELL)); gy < Math.min(GH, Math.round(y1 / CELL)); gy++) for (let gx = Math.max(0, Math.round(x0 / CELL)); gx < Math.min(GW, Math.round(x1 / CELL)); gx++) if (!only || a[gy * GW + gx] === only) a[gy * GW + gx] = v; };
  for (const s of shapes) if (s.col !== teal && !(s.y0 === 2262 && s.x0 === 380)) box(s.x0, s.y0, s.x1, s.y1, solid, 1);
  box(380, 2256, 1090, 2300, solid, 0); box(380, 2296, 1090, 2300, solid, 1); for (const [x, y] of STONES) box(x - 34, y, x + 34, y + 60, solid, 1);
  for (const [x0, x1, y0, y1, m] of CLAYS) box(x0, y0, x1, y1, clay, m);
  for (const [x0, x1, y0, y1] of TOUGH) box(x0, y0, x1, y1, clay, 3, 2);
  for (const [px, py, pr] of POCKETS) for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) if (Math.hypot(gx * CELL + 2 - px, gy * CELL + 2 - py) < pr) clay[gy * GW + gx] = 0;
  // round 3: ONE grid. The fixed slabs are material 4 (art: their face is the `set` picture), the clay is 2 and 3.
  const cells = new Uint8Array(GW * GH); for (let i = 0; i < GW * GH; i++) cells[i] = solid[i] ? 4 : clay[i];

  // front: two blurred cut-outs
  const blob = (w, h, col) => { const im = new ImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = clamp(1.25 - Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)) * 1.25, 0, 1); im.data.set([col[0] * 255, col[1] * 255, col[2] * 255, a * 235], (y * w + x) * 4); } return im; };
  const front = [{ image: blob(260, 520, [.20, .10, .22]), x: 30, y: 3000, parallax: 1.3 }, { image: blob(300, 300, [.08, .30, .30]), x: 1270, y: 1900, parallax: 1.3 }, { image: blob(240, 600, [.25, .14, .08]), x: 20, y: 800, parallax: 1.45 }];

  const lamp = (x, y, ay, col = [1.0, .80, .56], power = 1) => ({ x, y, anchor: { x, y: ay }, color: col, power, radius: 18, sprite: 'lamp' });
  if (opts.progress) opts.progress(1, 'done');
  return {
    W, H, name: 'Stand-in shaft', seed: 1, far, wall, set, front, cells,
    materials: [null, POO,
      { name: 'plum clay', skin: plum, flesh: [.94, .86, .74], flesh2: [.88, .47, .58], tough: 1 },
      { name: 'teal taffy', skin: teal, flesh: [.80, .95, .90], flesh2: [.20, .40, .55], tough: 3 },
      { name: 'glazed slab', skin: [.93, .91, .86], flesh: [.99, .96, .90], flesh2: [.80, .74, .66], tough: 6, fixed: true, art: true, shine: .8 }],
    pools: POOLS_,
    lamps: [lamp(690, 3300, 3060), lamp(560, 2760, 2610, [1, .78, .60]), lamp(420, 2150, 2050, [.85, .95, 1]), lamp(900, 2140, 1970, [1, .8, .55]), lamp(640, 1110, 960), lamp(260, 640, 500, [1, .75, .6]), lamp(980, 420, 290),
      { x: 640, y: 120, anchor: null, color: [.75, .88, 1], power: 1.2, radius: 60, sprite: null }],
    ambient: [.07, .06, .08], sun: { dir: [-.35, -.45, .82], color: [1, .93, .85], power: .22 },
    spawn: { x: 200, y: FLOOR }, exit: { x: 640, y: 150, r: 60 },
    checkpoints: [{ x: 1000, y: 2660 }, { x: 150, y: 2260 }, { x: 130, y: 1860 }],
    enemies: [{ kind: 'soap', x: 860, y: 2660 }, { kind: 'bubble', x: 600, y: 2130 }, { kind: 'bubble', x: 900, y: 2100 }, { kind: 'bubble', x: 860, y: 1480 }, { kind: 'soap', x: 1000, y: 1010 }, { kind: 'soap', x: 700, y: 610 }, { kind: 'bubble', x: 420, y: 480 }, { kind: 'sponge', x: 480, y: 2420 }, { kind: 'drip', x: 560, y: 2612 }, { kind: 'drip', x: 700, y: 962 }].map((e, i, a) => ({ ...e, rank: ((i * 7) % a.length + .5) / a.length })),
    pickups: [{ kind: 'heart', x: 300, y: 1560 }, ...Object.keys(POWERUPS).filter(id => id !== 'nugget' && id !== 'coffee').map((id, i) => ({ kind: 'powerup', id, x: 330 + i * 90, y: FLOOR - 30 }))],
    streams: [{ x: 900, y: 3090, w: 28 }, { x: 300, y: 2300, w: 24 }, { x: 760, y: 700, w: 32 }],
    hints: [{ x0: 40, x1: 1240, y0: 3380, y1: 3600, text: 'A D move   Space jump' }, { x0: 40, x1: 1240, y0: 3080, y1: 3200, text: 'Hold J to eat. Hold W and a direction to eat your way up' },
      { x0: 40, x1: 1240, y0: 2700, y1: 2870, text: 'Too high to jump: hold S and K to poop a pile under you' }, { x0: 40, x1: 1240, y0: 2100, y1: 2262, text: 'Bleach burns. L sprays what you ate' }],
    sprites: null, mock: true,
  };
}

export async function bakeSprites(opts = {}) {
  if (opts.progress) opts.progress(.5, 'stand-in sprites');
  const frames = {}, shapes = []; let ox = 4; const AH = 200;
  const add = (name, w, h, ax, ay, sh) => { frames[name] = { x: ox, y: 0, w, h, ax, ay }; for (const s of sh) shapes.push({ ...s, x0: s.x0 + ox, x1: s.x1 + ox }); ox += w + 4; };
  const kengo = (lean, squat, c = pink) => [{ x0: 14 + lean, y0: 56 + squat, x1: 50 + lean, y1: 112, r: 12, hmax: .8, col: teal }, { x0: 8 + lean, y0: 26 + squat, x1: 56 + lean, y1: 70 + squat, round: 1, hmax: 1, col: c },
    { x0: 12 + lean, y0: 2 + squat, x1: 22 + lean, y1: 34 + squat, r: 5, hmax: .6, col: teal }, { x0: 42 + lean, y0: 2 + squat, x1: 52 + lean, y1: 34 + squat, r: 5, hmax: .6, col: teal }];
  add('kengo.stand', 64, 112, 32, 112, kengo(0, 0)); add('kengo.run0', 64, 112, 32, 112, kengo(3, 0)); add('kengo.run1', 64, 112, 32, 112, kengo(-3, 2)); add('kengo.jump', 64, 112, 32, 112, kengo(0, -2));
  add('kengo.squat', 64, 112, 32, 112, kengo(0, 14)); add('kengo.eat', 64, 112, 32, 112, kengo(6, 4)); add('kengo.swim', 64, 112, 32, 112, kengo(8, 20)); add('kengo.hurt', 64, 112, 32, 112, kengo(-8, 0, [1, .6, .6]));
  // spraying: the butt (bx, by, relative to the anchor, sprite facing right) is where the stream leaves him
  add('kengo.poop', 64, 112, 32, 112, kengo(-10, 10, [1, .5, .5])); frames['kengo.poop'].bx = 22; frames['kengo.poop'].by = -34;
  add('kengo.poopup', 64, 112, 32, 112, kengo(0, 22, [1, .5, .5])); frames['kengo.poopup'].bx = 0; frames['kengo.poopup'].by = -60;
  add('kengo.poopdown', 64, 112, 32, 112, kengo(0, 16, [1, .5, .5])); frames['kengo.poopdown'].bx = 0; frames['kengo.poopdown'].by = -8;
  add('kengo.poopdiagup', 64, 112, 32, 112, kengo(-6, 18, [1, .5, .5])); frames['kengo.poopdiagup'].bx = 16; frames['kengo.poopdiagup'].by = -52;
  add('kengo.poopdiagdown', 64, 112, 32, 112, kengo(-6, 12, [1, .5, .5])); frames['kengo.poopdiagdown'].bx = 16; frames['kengo.poopdiagdown'].by = -14;
  for (const [n, ba] of [['poop', 0], ['poopdiagup', -45], ['poopup', -90], ['poopdiagdown', 45], ['poopdown', 90]]) frames['kengo.' + n].ba = ba;
  add('lamp', 72, 84, 36, 60, [{ x0: 4, y0: 14, x1: 68, y1: 56, r: 20, hmax: .9, col: pink, m: GLAZE }, { x0: 20, y0: 42, x1: 52, y1: 78, round: 1, hmax: 1, col: [1, .95, .85] }, { x0: 30, y0: 0, x1: 42, y1: 18, hmax: .6, col: [.2, .12, .2] }]);
  const soap = (sq, k) => [{ x0: 4, y0: 8 + sq, x1: 60, y1: 40, r: 10, hmax: .8, col: [.98, .76, .80] }, { x0: 12 + k, y0: 38, x1: 22 + k, y1: 46, r: 3, hmax: .5, col: choc }, { x0: 40 - k, y0: 38, x1: 50 - k, y1: 46, r: 3, hmax: .5, col: choc }, { x0: 40, y0: 16 + sq, x1: 48, y1: 24 + sq, round: 1, hmax: .9, col: [.1, .08, .1] }];
  add('soap.0', 64, 46, 32, 46, soap(0, 0)); add('soap.1', 64, 46, 32, 46, soap(1, 4)); add('soap.flat', 64, 46, 32, 46, soap(20, 0));
  const bub = (r, a) => [{ x0: 26 - r, y0: 26 - r, x1: 26 + r, y1: 26 + r, round: 1, hmax: 1, col: [.45 + a, .85, .85], m: GLAZE }, { x0: 30, y0: 20, x1: 36, y1: 26, round: 1, hmax: 1, col: [.1, .1, .15] }];
  add('bubble.0', 52, 52, 26, 26, bub(22, 0)); add('bubble.1', 52, 52, 26, 26, bub(23, .05)); add('bubble.pop', 52, 52, 26, 26, [{ x0: 4, y0: 22, x1: 48, y1: 30, r: 3, hmax: .4, col: [.7, .95, .95] }, { x0: 22, y0: 4, x1: 30, y1: 48, r: 3, hmax: .4, col: [.7, .95, .95] }]);
  const sponge = (sq, up) => [{ x0: 6, y0: 8 + sq - up, x1: 54, y1: 44 - up, r: 9, hmax: .8, col: [.92, .82, .30] }, { x0: 36, y0: 16 + sq - up, x1: 44, y1: 24 + sq - up, round: 1, hmax: .9, col: [.1, .08, .1] }];
  add('sponge.0', 60, 48, 30, 46, sponge(6, 0)); add('sponge.1', 60, 48, 30, 46, sponge(0, 4)); add('sponge.flat', 60, 48, 30, 46, sponge(22, 0));
  add('tap', 40, 40, 20, 34, [{ x0: 10, y0: 0, x1: 30, y1: 30, r: 6, hmax: .9, col: [.8, .8, .78], m: GLAZE }, { x0: 15, y0: 26, x1: 25, y1: 36, r: 3, hmax: .7, col: [.6, .6, .6], m: GLAZE }]);
  add('drip.0', 20, 26, 10, 13, [{ x0: 4, y0: 4, x1: 16, y1: 24, round: 1, hmax: 1, col: [.85, .95, .55], m: GLAZE }]); add('drip.splat', 36, 16, 18, 10, [{ x0: 2, y0: 6, x1: 34, y1: 14, round: 1, hmax: .5, col: [.85, .95, .55], m: GLAZE }]);
  add('exit', 200, 150, 100, 110, [{ x0: 6, y0: 0, x1: 194, y1: 130, r: 26, hmax: 1, col: [.80, .78, .72], m: GLAZE }, { x0: 40, y0: 60, x1: 160, y1: 148, r: 30, hmax: .2, col: [.12, .14, .18] }]);
  const flag = on => [{ x0: 30, y0: 6, x1: 36, y1: 72, r: 2, hmax: .7, col: bone }, on ? { x0: 34, y0: 8, x1: 68, y1: 34, r: 4, hmax: .6, col: [.98, .97, .92] } : { x0: 26, y0: 4, x1: 44, y1: 22, round: 1, hmax: .9, col: [.98, .97, .92] }];
  add('flag.off', 72, 72, 33, 72, flag(false)); add('flag.on', 72, 72, 33, 72, flag(true));
  add('heart', 40, 40, 20, 20, [{ x0: 4, y0: 6, x1: 22, y1: 24, round: 1, hmax: 1, col: pink }, { x0: 18, y0: 6, x1: 36, y1: 24, round: 1, hmax: 1, col: pink }, { x0: 10, y0: 16, x1: 30, y1: 36, round: 1, hmax: 1, col: pink }]);
  const duck = (sq, k) => [{ x0: 6, y0: 18 + sq, x1: 50, y1: 46, r: 14, hmax: .9, col: [.98, .85, .2], m: GLAZE }, { x0: 30, y0: 2 + sq, x1: 54, y1: 26 + sq, round: 1, hmax: 1, col: [.98, .85, .2], m: GLAZE }, { x0: 50, y0: 12 + sq, x1: 62 + k, y1: 20 + sq, r: 3, hmax: .6, col: [.95, .45, .1] }];
  add('duck.0', 66, 48, 30, 46, duck(0, 0)); add('duck.1', 66, 48, 30, 46, duck(1, 2)); add('duck.flat', 66, 48, 30, 46, duck(20, 0));
  const brush = [{ x0: 16, y0: 0, x1: 24, y1: 60, r: 3, hmax: .7, col: bone, m: GLAZE }, { x0: 4, y0: 56, x1: 36, y1: 92, r: 10, hmax: .9, col: [.3, .7, .7] }];
  add('brush.0', 40, 96, 20, 48, brush); add('brush.stuck', 40, 96, 20, 92, brush);
  add('warn', 28, 28, 14, 14, [{ x0: 4, y0: 4, x1: 24, y1: 24, round: 1, hmax: 1, col: [.95, .2, .2] }]);
  add('helmet', 44, 30, 22, 30, [{ x0: 2, y0: 2, x1: 42, y1: 30, r: 14, hmax: 1, col: [.7, .72, .75], m: GLAZE }]);
  add('shield', 96, 96, 48, 48, [{ x0: 2, y0: 2, x1: 94, y1: 94, round: 1, hmax: .5, col: [.75, .92, 1], m: GLAZE }]);
  add('spout', 56, 40, 28, 40, [{ x0: 4, y0: 0, x1: 52, y1: 30, r: 8, hmax: .9, col: [.5, .32, .2], m: GLAZE }, { x0: 12, y0: 26, x1: 44, y1: 40, r: 4, hmax: .8, col: [.4, .25, .16] }]);
  const PU = { coffee: [.35, .2, .1], nugget: [.95, .78, .2], chili: [.9, .15, .1], lemon: [.98, .92, .3], gum: [.98, .5, .7], marshmallow: [.98, .96, .92], nut: [.5, .52, .56], sprinkles: [.4, .8, .95], prune: [.35, .15, .35], magnet: [.85, .1, .25] };
  for (const id in PU) add('pu.' + id, 44, 44, 22, 22, [{ x0: 4, y0: 4, x1: 40, y1: 40, round: id === 'nut' || id === 'gum' ? 0 : 1, r: 8, hmax: 1, col: PU[id], m: GLAZE }]);
  // round 4 stand-ins: plain blobs. The monkey is baked at half size and drawn at s = 2.
  for (const f of [...FRAMES_R4, ...FRAMES_R5, ...FRAMES_R6]) {
    if (f === 'kengo.tuft') add(f, 28, 40, 14, 34, [{ x0: 6, y0: 2, x1: 22, y1: 36, round: 1, hmax: 1, col: [.98, .88, .25], m: GLAZE }]);
    else if (f.startsWith('feast.')) add(f, 124, 124, 62, 62, [{ x0: 8, y0: 8, x1: 116, y1: 116, round: 1, hmax: 1, col: [.9, .4, .45] }]);
    else if (f.startsWith('monkey.')) { add(f, 166, 200, 83, 198, [{ x0: 8, y0: 20, x1: 158, y1: 198, r: 50, hmax: 1, col: [.42, .28, .2] }, { x0: 48, y0: 2, x1: 118, y1: 70, round: 1, hmax: 1, col: [.8, .66, .55] }]); Object.assign(frames[f], { s: 2, hx: 150, hy: -260, bx: -120, by: -40 }); }
    else if (f === 'exit.shut') add(f, 96, 96, 48, 48, [{ x0: 4, y0: 4, x1: 92, y1: 92, round: 1, hmax: .8, col: [.4, .42, .45], m: GLAZE }]);
    else add(f, 48, 48, 24, 24, [{ x0: 6, y0: 6, x1: 42, y1: 42, round: 1, hmax: 1, col: f === 'dung' ? [.2, .12, .07] : f === 'suds' ? [.9, .95, 1] : [.95, .8, .3], m: f === 'dung' ? GLAZE : undefined }]);
  }
  for (const f of [...FRAMES, ...FRAMES_R4, ...FRAMES_R5]) if (!frames[f]) throw new Error('stand-in sprites: missing ' + f);
  const atlas = relief(ox, AH, shapes);
  // lit 64 x 64 pictures of the pickups for the shell's panels (flat colour here)
  const icons = {}; for (const name of ['heart', ...Object.keys(PU).map(id => 'pu.' + id)]) { const f = frames[name], im = new ImageData(64, 64), src = atlas.albedo;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const sx = f.x + Math.floor(x * f.w / 64), sy = f.y + Math.floor(y * f.h / 64), o = (sy * src.width + sx) * 4; for (let c = 0; c < 4; c++) im.data[(y * 64 + x) * 4 + c] = src.data[o + c]; } icons[name] = im; }
  if (opts.progress) opts.progress(1, 'done');
  return { atlas, frames, icons, mock: true };
}
