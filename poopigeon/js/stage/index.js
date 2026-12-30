// What is on screen and when: the camera, the park, the people put together out of their parts, the pigeon, splats, feathers and words. It writes one list
// of sprites a picture (js/render/index.js says what is in it), always into the same memory (HEAT). World units, y up.
import { BODY, SPECIALS, STREETS, TUNE as T, VIEW, WORDS, WORLD } from '../core/catalog.js';
import { headX, headY } from '../game/people.js';
import { createCamera } from './camera.js';
import { drawPeople } from './people.js';
import { drawBird, createPose } from './bird.js';

const F = 16, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), BLUES = [[1, 1, 1], [0.86, 0.96, 1], [1, 0.92, 0.86], [0.9, 1, 0.88]], GREENS = [[0.46, 0.69, 0.34], [0.36, 0.62, 0.42], [0.58, 0.7, 0.3], [0.30, 0.56, 0.46]];
/** the nearer line of hills: the same as in the sky's shader */
const hill = (x) => 215 + 62 * Math.sin(x * 0.0014 + 2) + 30 * Math.sin(x * 0.0041 + 0.6), NEAR = 0.42;
const rnd = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };

export function createStage({ run, frames = {}, max = 3600, save = {} }) {
  const list = new Float32Array(max * F), cam = createCamera(), pose = createPose(), S = run.state, missing = new Set();
  const views = Array.from({ length: 7 }, () => ({ on: false, x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0, z: 1, from: 0, to: 0 })), bits = Array.from({ length: 90 }, () => ({ on: false, s: '', x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, t: 0, life: 1, g: 0, k: 1, r: 1, gr: 1, b: 1 })), words = Array.from({ length: 16 }, () => ({ on: false, s: '', n: 0, x: 0, y: 0, t: 0, life: 1, size: 60, dy: 0 }));
  // where the pigeon is drawn: the pigeon's own place, except that it glides the last bit onto a perch instead of being there at once
  const eye = { x: 0, y: 0, vx: 0, vy: 0, s: 0, d: 1, sat: null, ox: 0, oy: 0 }, look = (dt) => { const b = run.birds[0]; if (dt) { const jx = b.x - eye.px - b.vx * dt, jy = b.y - eye.py - b.vy * dt; if (b.sat && !eye.sat && jx * jx + jy * jy < 40000) { eye.ox = -jx; eye.oy = -jy; } const k = Math.exp(-14 * dt); eye.ox *= k; eye.oy *= k; } eye.px = b.x; eye.py = b.y; eye.x = b.x + eye.ox; eye.y = b.y + eye.oy; eye.vx = b.vx; eye.vy = b.vy; eye.s = b.s; eye.d = b.d; eye.sat = b.sat; return eye; };
  let n = 0, bitI = 0, wordI = 0, V = views[0], x0 = 0, x1 = 0, y0 = 0, y1 = 0;
  const stage = { list, views, cam, missing, count: 0, map: false, marks: { target: false }, events: [], state: { busy: false }, clock: 0, pose, words, people: null };

  /* ------------------------------------------------------------------ putting a sprite on the list */
  /** a picture with its own origin at x, y; sx, sy its size (negative: turned round), turned by a; tinted r g b; haze: how far off it is */
  function put(s, x, y, sx = 1, sy = sx, a = 0, r = 1, g = 1, b = 1, al = 1, haze = 0) {
    const f = frames[s]; if (!f) { missing.add(s); return; } if (n >= max) return; const c = a ? Math.cos(a) : 1, d = a ? Math.sin(a) : 0, ax = c * sx, ay = d * sx, bx = -d * sy, by = c * sy, X = x + f.cx * ax + f.cy * bx, Y = y + f.cx * ay + f.cy * by, R = f.hw * Math.abs(sx) + f.hh * Math.abs(sy);
    if (X + R < x0 || X - R > x1 || Y + R < y0 || Y - R > y1) return; const o = n++ * F;
    list[o] = X; list[o + 1] = Y; list[o + 2] = f.k; list[o + 3] = haze; list[o + 4] = ax * f.hw; list[o + 5] = ay * f.hw; list[o + 6] = bx * f.hh; list[o + 7] = by * f.hh; list[o + 8] = f.u; list[o + 9] = f.v; list[o + 10] = f.w; list[o + 11] = f.h; list[o + 12] = r; list[o + 13] = g; list[o + 14] = b; list[o + 15] = al;
  }
  /** a soft shape: 2 a blob, 3 a ring, 4 a dot */
  function shape(k, x, y, rx, ry, r, g, b, al, soft = 0) { if (n >= max || x + rx < x0 || x - rx > x1 || y + ry < y0 || y - ry > y1) return; const o = n++ * F; list[o] = x; list[o + 1] = y; list[o + 2] = k; list[o + 3] = soft; list[o + 4] = rx; list[o + 5] = 0; list[o + 6] = 0; list[o + 7] = ry; list[o + 8] = list[o + 9] = list[o + 10] = list[o + 11] = 0; list[o + 12] = r; list[o + 13] = g; list[o + 14] = b; list[o + 15] = al; }
  const pen = { put, shape };

  /* ------------------------------------------------------------------ feathers, bits, words */
  function bit(s, x, y, vx, vy, life, k, g, c) { const q = bits[bitI = (bitI + 1) % bits.length]; q.on = true; q.s = s; q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.a = Math.random() * 6.3; q.va = (Math.random() - 0.5) * 9; q.t = 0; q.life = life; q.k = k; q.g = g; q.r = c ? c[0] : 1; q.gr = c ? c[1] : 1; q.b = c ? c[2] : 1; }
  function feathers(x, y, m) { for (let i = 0; i < m; i++) bit('feather', x, y, (Math.random() - 0.5) * 420, Math.random() * 300 - 40, 1.3 + Math.random(), 0.8 + 0.5 * Math.random(), 260); }
  function word(s, num, x, y, size, life = 1.2, dy = 0) { const q = words[wordI = (wordI + 1) % words.length]; q.on = true; q.s = s; q.n = num; q.x = x; q.y = y; q.t = 0; q.life = life; q.size = size; q.dy = dy; }
  function happen(e) {
    const { type, a, x, y, b } = e;
    if (type === 'splat') { const m = 7 + (b > 900 ? 5 : 0); for (let i = 0; i < m; i++) { const t = Math.random() * 3.14, v = 150 + Math.random() * (180 + b * 0.16); bit('bit', x, y, Math.cos(t) * v, Math.sin(t) * v, 0.6 + 0.3 * Math.random(), 0.7 + 0.9 * Math.random(), 1300); } cam.shake = Math.max(cam.shake, Math.abs(x - run.birds[0].x) < 900 ? 0.55 : 0.2); }
    else if (type === 'ring') word('#splattered', a * 15, x, y, 36, 1.3, -58); else if (type === 'settle') { if (b) word('', b, x, y, a === 'wrong' ? 52 : 86, 1.7, 84); if (a !== 'wrong' && a !== 'late') cam.shake = 1; }
    else if (type === 'word') word('#' + (SPECIALS[a] ? SPECIALS[a].word : WORDS[a] || a), 0, x, y, a === 'head' ? 88 : 66, 1.7, 184); else if (type === 'special') { if (!run.card || run.card.result !== 'named') word('#' + SPECIALS[a].word, 0, x, y, 62, 1.7, run.card && run.card.result ? 250 : 160); if (a === 'cake' || a === 'coffee') for (let i = 0; i < 8; i++) bit('bit', x, y, (Math.random() - 0.5) * 500, 200 + Math.random() * 400, 0.9, 1.5, 1300, a === 'cake' ? [1, 0.72, 0.82] : [0.5, 0.28, 0.14]); }
    else if (type === 'points') word('', a, x, y, 60, 1.4, 84); else if (type === 'close') word('#' + WORDS.close, 0, x, y, 52, 1.2, 60);
    else if (type === 'notice') word('#!', 0, x, y, 70, 0.9, 74); else if (type === 'empty') word('#' + WORDS.empty, 0, x, y, 52, 1, 70); else if (type === 'full') { word('#' + WORDS.full, 0, x, y, 56, 1, 80); for (let i = 0; i < 5; i++) bit('berry', x + (Math.random() - 0.5) * 60, y - 40, (Math.random() - 0.5) * 160, 120 * Math.random(), 0.8, 0.8, 900); }
    else if (type === 'bump') { feathers(x, y, 6); cam.shake = Math.max(cam.shake, 0.7); if (y > 420) for (let i = 0; i < 6; i++) bit('leaf', x, y, (Math.random() - 0.5) * 300, Math.random() * 160, 1.6, 1, 240); } else if (type === 'takeoff') { feathers(x, y, 2); } else if (type === 'dive') { if (y > 300) feathers(x, y, 1); }
    pose.event(type);
  }

  /* ------------------------------------------------------------------ the park */
  const tint = (c) => (Array.isArray(c) ? c.map((v) => v / 250) : [1, 1, 1]), P = run.things.map((t) => ({ ...t, c: tint(t.color), s: t.flip ? -1 : 1, g: GREENS[t.id % 4] })), STALL = { pink: [0.97, 0.3, 0.55], yellow: [1, 0.78, 0.24], teal: [0.2, 0.62, 0.64] };
  const FAR = Array.from({ length: 30 }, (_, i) => { const x = -1400 + i * 430 + 170 * rnd(i); return { x, tree: i % 3 !== 1, y: hill(x) - 26, k: i % 3 !== 1 ? 0.7 + 0.35 * rnd(i + 9) : 0.62 + 0.2 * rnd(i + 5), c: i % 3 !== 1 ? GREENS[i % 4] : BLUES[i % 4] }; }), CLOUDS = Array.from({ length: 15 }, (_, i) => ({ x: -1500 + i * 420 + 260 * rnd(i + 40), y: 760 + 1000 * rnd(i + 3), k: 0.7 + 0.8 * rnd(i + 70), v: 3 + 5 * rnd(i) }));
  const TUFTS = Array.from({ length: 52 }, (_, i) => ({ x: 300 + i * 430 + 260 * rnd(i + 11), y: i % 2 ? -92 - 40 * rnd(i) : 44, k: 0.8 + 0.4 * rnd(i + 2) })).filter((q) => !STREETS.some(([a, b]) => q.x > a - 60 && q.x < b + 60));
  function backdrop() {
    for (const c of CLOUDS) put('cloud', V.cx + c.x + stage.clock * c.v - 0.12 * V.cx, c.y, c.k, c.k, 0, 1, 1, 1, 0.94, 0.12);
    for (const h of FAR) put(h.tree ? 'far' : 'house', V.cx + h.x - NEAR * V.cx, h.y, h.k, h.k, 0, h.c[0], h.c[1], h.c[2], 1, 0.3);
    for (let x = Math.floor(x0 / 1200) * 1200; x < x1; x += 1200) put('lawn', x, 0); for (const [a, b] of STREETS) { const m = Math.round((b - a) / 1200), k = (b - a) / m; for (let i = 0; i < m; i++) put('street', a + i * k, 0, k / 1200, 1); }
    for (const q of TUFTS) if (q.y > 0) put('tuft', q.x, q.y, q.k);
  }
  function behind() {
    for (const t of P) {
      const x = t.x, s = t.s; if (x < x0 - 500 || x > x1 + 500) continue;
      switch (t.kind) {
        case 'tree': case 'endtree': put('trunk', x, 4, t.kind === 'tree' ? 1.05 : 1.75, t.kind === 'tree' ? 1.05 : 1.6); if (t.kind === 'tree') put('branch', x + t.more.side * 126, 534, t.more.side, 1); break;
        case 'bush': put('bush', x, 26, 1, 1, 0, t.g[0], t.g[1], t.g[2]); break;
        case 'stall': put('stall', x, 20); break; case 'table': put('chair', x - 118, 0); if (t.more.cups[1] || t.more.parasol) put('chair', x + 118, 0, -1, 1); break;
        case 'car': case 'open': shape(2, x, 2, 230, 22, 0.1, 0.05, 0.12, 0.4); put(t.kind, x, 0, s, 1, 0, t.c[0], t.c[1], t.c[2]); break;
        case 'cake': break; case 'bench': case 'fountain': case 'statue': case 'bin': case 'lamp': case 'shelter': case 'cafe': case 'bandstand': case 'arch': put(t.kind, x, t.kind === 'cafe' || t.kind === 'bandstand' ? 24 : 6); break; default: break;
      }
    }
  }
  function before() {
    for (const t of P) {
      const x = t.x; if (x < x0 - 400 || x > x1 + 400) continue;
      if (t.kind === 'stall') { const c = STALL[t.more.color] || STALL.pink; put('counter', x, -6); put('roof', x, 0, 1, 1, 0, c[0], c[1], c[2]); } else if (t.kind === 'cake') put('cake', x, -4);
      else if (t.kind === 'table') { put('table', x, -6); if (t.more.parasol) put('parasol', x, 0); for (const c of t.cups) if (c) put('cup', c.x, c.y - 4); }
    }
  }
  function crowns() {
    for (const t of P) { if (t.kind !== 'tree' && t.kind !== 'endtree' || t.x < x0 - 600 || t.x > x1 + 600) continue; const g = t.kind === 'tree' ? GREENS[(t.id >> 2) % 4] : GREENS[3], w = Math.sin(stage.clock * 0.9 + t.id) * 0.012; for (let i = t.shapes.length - 1; i >= 0; i--) { const c = t.shapes[i], k = c.r / 212, v = 1 - 0.07 * i; put('crown', c.x, c.y, i & 1 ? -k : k, k, w + i * 0.7, g[0] * v, g[1] * v, g[2] * v); } }
  }
  /** splats on the ground and on things; those on people are drawn with them */
  function stains(ground) { const L = run.splats; for (let i = 0; i < L.length; i++) { const q = L[i]; if (q.who >= 0 || (q.thing < 0) !== ground) continue; const old = L.length > T.splats - 30 && ground ? clamp((i + 1) / 30, 0.1, 1) : 1, k = q.size * pop(S.time - q.t); if (ground) { put('splat', q.x, Math.min(q.y, 6) - 6, k, k * 0.42, 0, 1, 1, 1, old); } else put('splat', q.x, q.y, k * 0.62, k * 0.55, q.turn, 1, 1, 1); } }

  /* ------------------------------------------------------------------ one view */
  function view(v, x, y, w, h, cx, cy, z) { v.on = true; v.x = x; v.y = y; v.w = w; v.h = h; v.cx = cx; v.cy = cy; v.z = z; v.from = n; V = v; const hw = w / z / 2, hh = h / z / 2; x0 = cx - hw; x1 = cx + hw; y0 = cy - hh; y1 = cy + hh; }
  function world() { backdrop(); stains(true); behind(); drawPeople(stage, run, pen, 0, x0, x1); before(); stains(false); drawPeople(stage, run, pen, 1, x0, x1); crowns(); for (const q of TUFTS) if (q.y < 0) put('tuft', q.x, q.y, q.k * 1.15); }
  function top(map) {
    const b = run.birds[0], z = V.z;
    if (b.belly === 0 || map) { const p = 0.5 + 0.5 * Math.sin(stage.clock * 5); for (const q of run.park.perches) if (q.berries) shape(3, q.x - 30 * q.t.more.side, q.y, (80 + 14 * p) / (map ? 0.7 : 1), (80 + 14 * p) / (map ? 0.7 : 1), 1, 0.35, 0.62, 0.9, 0.12); }
    if (b.aiming && !map) {      // the dots: where it would land
      const A = run.aim(b), on = A.hit === 'person' || A.hit === 'held' || (A.hit === 'thing' && A.shape && A.shape.special), r = 8 / Math.sqrt(z), c = on ? ON : OFF; for (let i = 1; i < A.n; i++) { const k = r * (1 - 0.35 * i / 64); shape(4, A.x[i], A.y[i], k, k, c[0], c[1], c[2], 1); }
      const p = 1 + 0.12 * Math.sin(stage.clock * 14), R = (on ? 46 : 34) / Math.sqrt(z) * p; shape(3, A.ex, A.ey, R, on ? R : R * 0.5, c[0], c[1], c[2], 1, 0.16); shape(4, A.ex, A.ey, 9 / Math.sqrt(z), 9 / Math.sqrt(z), c[0], c[1], c[2], 1);
    }
    for (const q of run.poops) { const k = 1.15, a = Math.atan2(-q.vy, -q.vx) - Math.PI / 2; put('poop', q.x, q.y, k, k * clamp(0.9 + Math.hypot(q.vx, q.vy) / 2600, 1, 1.6), a); }
    for (const q of bits) if (q.on) { const k = q.k * Math.min(1, (q.life - q.t) * 4); put(q.s, q.x, q.y, k, k, q.a, q.r, q.gr, q.b); }
    drawBird(stage, b, pen, pose, map ? 2.6 : 1, eye.x, map ? Math.min(b.y, y1 - 90) : eye.y); if (map) shape(3, b.x, Math.min(b.y, y1 - 90), 210, 210, 1, 0.3, 0.6, 1, 0.1);
    if (stage.marks.target) { const t = run.debug.target(); if (t) shape(3, t.x, t.y, 60 / z, 60 / z, 1, 0.2, 0.1, 1, 0.14); } if (map && stage.marks.people) for (const p of run.people) shape(3, headX(p), headY(p), 60, 60, 1, 0.9, 0.2, 0.9, 0.14);
    if (map) return;
    for (const q of words) { if (!q.on) continue; const u = q.t / q.life, k = (u < 0.12 ? 0.4 + 0.8 * u / 0.12 : u < 0.2 ? 1.2 - 0.2 * (u - 0.12) / 0.08 : 1) * q.size / z, al = u > 0.75 ? (1 - u) * 4 : 1, W = widthOf(q) * k, X = clamp(q.x, x0 + W + 14 / z, x1 - W - 14 / z), Y = clamp(q.y + (q.dy + 34 * u) / z, y0 + 150 / z, y1 - 190 / z); wordAt(q, X, Y, k, al); }
  }
  const ON = [1, 0.36, 0.62], OFF = [1, 0.96, 0.84], glyph = '0123456789'.split('').map((c) => '#' + c);
  function digits(v) { let m = 1; while (v >= 10) { v = Math.floor(v / 10); m++; } return m; }
  const ADV = 0.6, widthOf = (q) => { const f = q.s && frames[q.s]; return (f ? f.hw : 0) + (q.n ? (digits(q.n) + 1) * ADV * 0.5 : 0); };
  function wordAt(q, X, Y, k, al) {      // "+45 splattered": the number first, digit by digit, then the word
    const f = q.s && frames[q.s], wn = q.n ? (digits(q.n) + 1) * ADV * k : 0, w = f ? f.hw * 2 * k : 0; let x = X - (wn + w) / 2; if (q.n) { put('#+', x + ADV * k / 2, Y, k, k, 0, 1, 1, 1, al); let d = digits(q.n), v = q.n; for (let i = d; i > 0; i--) { put(glyph[v % 10], x + (i + 0.5) * ADV * k, Y, k, k, 0, 1, 1, 1, al); v = Math.floor(v / 10); } x += wn; } if (f) put(q.s, x + w / 2, Y, k, k, 0, 1, 1, 1, al);
  }
  function build() {
    for (const v of views) v.on = false; n = 0; const w = VIEW.w, h = VIEW.h;
    if (stage.map) {      // the whole park, folded into rows: each reads left to right, the first on top
      const rows = h > w ? 6 : 3, z = w / (WORLD.w / rows), y = h > w ? 330 : 104, rh = (h - y) / rows; for (let i = 0; i < rows; i++) { const hh = rh / z / 2; view(views[i], 0, y + i * rh, w, rh - 6, (i + 0.5) * WORLD.w / rows, hh - 160, z); world(); top(true); views[i].to = n; }
    } else { view(views[0], 0, 0, w, h, cam.cx, cam.cy, cam.z); world(); top(false); views[0].to = n; }
    stage.count = n;
  }

  stage.zoom = () => (Number.isFinite(save.zoom) ? save.zoom : 2);
  stage.step = (dt) => {
    stage.clock += dt * S.slow; if (dt) for (const e of run.events) happen(e); const b = run.birds[0]; pose.step(b, dt * S.slow); cam.step(look(dt * S.slow), VIEW.w, VIEW.h, stage.zoom(), save.ease !== false, dt);
    const d = dt * S.slow; for (const q of bits) if (q.on) { q.t += d; if (q.t > q.life || q.y < -60) q.on = false; const drag = q.s === 'feather' || q.s === 'leaf' ? 2.2 : 0.2; q.vx -= q.vx * drag * d; q.vy -= (q.g + (q.vy < 0 ? q.vy * drag : 0)) * d; q.x += q.vx * d; q.y += q.vy * d; q.a += q.va * d; }
    for (const q of words) if (q.on) { q.t += dt; if (q.t > q.life) q.on = false; } build();
  };
  stage.resize = () => { cam.set(look(0), VIEW.w, VIEW.h, stage.zoom(), save.ease !== false); }; stage.settle = () => { for (const q of words) q.on = false; build(); };
  /** where a place on the sheet is in the park */
  stage.where = (sx, sy) => ({ x: cam.cx + (sx - VIEW.w / 2) / cam.z, y: cam.cy - (sy - VIEW.h / 2) / cam.z }); stage.onSheet = (x, y) => [VIEW.w / 2 + (x - cam.cx) * cam.z, VIEW.h / 2 - (y - cam.cy) * cam.z];
  stage.resize(); return stage;
}
/** a splat arrives: too big, then right */
export const pop = (t) => (t < 0 ? 1 : t < 0.09 ? 0.5 + 0.9 * t / 0.09 : t < 0.22 ? 1.4 - 0.4 * (t - 0.09) / 0.13 : 1);
