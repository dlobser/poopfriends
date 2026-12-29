// The band, alive: thirteen people in animal suits, modelled in clay and photographed every frame. See README.md, and CONTRACT.md ("BAND").
//   band.render(actors, { time, dt, px, quality })  once a frame, then  actor.draw(ctx, x, y, scale)  for each.
import { createCamera, SMALL, LARGE } from './gpu.js';
import { createLumps } from './lumps.js';
import { sculpt, dims, dressed, rest, mirror, middles, spots, KEYS, ANGLES, TALL, clamp } from './figure.js';
import { MOVES, REPERTOIRE, strike } from './moves.js';
import { WHO } from './look.js';
import { createStills } from './stills.js';
import { paint } from './flat.js';

const BLEND = 0.13, PI2 = Math.PI * 2, num = (v, d = 0) => (Number.isFinite(v) ? v : d);
/* What each quality may cost: texels per canvas pixel, texels on the whole sheet, how much is spent on shading, and every how many frames a
   figure is taken again when there are n of them (clay animation is allowed to move on twos, and on threes).
   Measured 2026-12-27, nine figures in the film on a 2560x1440 canvas: taking them is nearly all of a frame (2.8 ms each; the stage, lights and liquid 3.4 ms
   together), and the shading (light) costs next to nothing. All nine every frame 28.5 ms, on twos 16.2, on threes 12.7. So the best quality goes on threes
   too when there are many: sharp figures at 20 a second in a film that runs at 60. */
const GRADE = [
  { fine: 0.70, area: 0.55e6, sheet: SMALL, light: 0, every: (n) => (n <= 2 ? 1 : n <= 4 ? 2 : 3) },
  { fine: 0.85, area: 1.1e6, sheet: SMALL, light: 1, every: (n) => (n <= 2 ? 1 : n <= 5 ? 2 : 3) },
  { fine: 0.90, area: 1.6e6, sheet: LARGE, light: 2, every: (n) => (n <= 2 ? 1 : n <= 5 ? 2 : 3) },
];

let cam = null; try { cam = createCamera(); } catch (err) { console.error('[band]', err); }
export const stills = createStills(cam);
/** Resolves when the shaders are ready (or are known not to work). */
export const ready = cam ? cam.start().then(() => { stills.ahead(); }) : Promise.resolve();

/* ------------------------------------------------------------------ one figure */
const spare = { p: rest(), m: [0, 0, 0, 0] };
let serial = 0;
function createActor({ character, hue = null, bare = false } = {}) {
  const id = WHO[character] || (dims(character).id === character ? character : 'sponge'), D = dims(id), L = dressed(id, hue), n = serial++; void bare;
  const st = { move: 'idle', phase: 0, energy: 0.5, face: 1, lean: 0, hit: 99, look: { x: 0, y: 0 } };
  const P = rest(), from = {}, S = { bt: 1, key: '', eyes: '', mouth: '', eo: 1, mo: 1, hold: 0, first: true, late: 0, hx: 0, hy: 0, bx: 0, by: 0, ux: 0, uy: 0, wx: 0, wy: 0, px: 0, py: 0, qx: 0, qy: 0, lag: { lagX: 0, lagY: 0, jx: 0, jy: 0 } };
  const cell = { w: Math.max(2 * (D.shX + L.armL) + L.arm * 6, D.tall * 1.16), h: D.tall * 1.2 };
  const a = {
    character, id, state: st, cell: null, shot: null, want: cell, S,
    spots: spots(),
    /** The box draw() may fill, and how tall he stands to the top of his hood / of his ears, horns and hat. */
    size: { w: cell.w, h: cell.h, stand: D.H, tall: D.tall },
    pic: null, ver: 0,
    photo(src, ver = 0) { a.pic = src || null; a.ver = ver; },
    set(o) { for (const k in o) if (o[k] !== undefined) st[k] = o[k]; return a; },
    /** Numbers for this frame, dt later. */
    pose(T, dt) {
      const move = Object.hasOwn(MOVES, st.move) ? st.move : 'idle', face = st.face < 0 ? -1 : 1, key = move + face, q = spare.p;
      if (key !== S.key) { if (S.key) { for (const k of KEYS) from[k] = P[k]; S.bt = 0; } S.key = key; }
      strike(q, D, move, num(st.phase), num(st.energy, 0.5), T); if (face < 0) mirror(q);
      const lean = clamp(num(st.lean), -1, 1); if (lean) { q.lx += lean * 0.22; q.nr += lean * 0.12; q.ny += lean * 0.35; q.hx += lean * 0.2; }
      const lk = st.look; if (lk && (lk.x || lk.y)) { q.lookx = clamp(q.lookx + num(lk.x), -1.2, 1.2); q.looky = clamp(q.looky + num(lk.y), -1.2, 1.2); q.ny += num(lk.x) * 0.22; q.np -= num(lk.y) * 0.12; }
      // a note: a jolt of the bum, a puff of the cheeks
      const h = num(st.hit, 99), hit = h >= 0 && h < 0.6 ? Math.exp(-h * 9) : 0;
      if (hit > 0.02) { const kind = MOVES[move].kind; q.ck += 0.20 * hit; q.sq += 0.07 * hit; q.hp += 0.12 * hit; q.fat -= 0.05 * hit; q.nu += 0.06 * hit * Math.sin(h * 26); q.tk = Math.max(q.tk, hit * 1.4 - 0.2); if (kind !== 'poo' && hit > 0.28) q.mouth = 'cheeks'; }
      if (S.bt < 1) { S.bt = Math.min(1, S.bt + dt / BLEND); const w = S.bt * S.bt * (3 - 2 * S.bt); for (const k of KEYS) { let d = q[k] - from[k]; if (ANGLES.has(k)) d -= PI2 * Math.round(d / PI2); P[k] = q[k] - d * (1 - w); } } else for (const k of KEYS) P[k] = q[k];
      // a face changes through a blink, and not more than ten times a second
      let e = q.eyes; if (e === 'open' && (T * 0.29 + n * 0.37) % 1 < 0.04) e = 'blink'; S.hold += dt; const fl = Math.max(0.09, 0);
      if (S.first) { S.eyes = e; S.mouth = q.mouth; } else if (S.hold > fl || S.bt < 0.2) { if (e !== S.eyes) { if (e !== 'blink' && S.eyes !== 'blink') S.eo = 0.2; S.eyes = e; S.hold = 0; } if (q.mouth !== S.mouth) { S.mouth = q.mouth; S.mo = 0.25; S.hold = 0; } }
      S.eo += (1 - S.eo) * (1 - Math.exp(-dt * 24)); S.mo += (1 - S.mo) * (1 - Math.exp(-dt * 20)); P.eyes = S.eyes; P.mouth = S.mouth;
      // loose ends trail behind the head and the rump on wobbly springs
      const m = middles(P, id, spare.m), lag = S.lag;
      if (S.first || dt <= 0) { if (S.first) { S.hx = m[0]; S.hy = m[1]; S.bx = m[2]; S.by = m[3]; } S.first = false; return; }
      const v = (now, was) => clamp((now - was) / dt, -620, 620), vx = v(m[0], S.hx), vy = v(m[1], S.hy), rx = v(m[2], S.bx), ry = v(m[3], S.by); S.hx = m[0]; S.hy = m[1]; S.bx = m[2]; S.by = m[3];
      for (let left = Math.min(dt, 0.12); left > 1e-5; left -= 1 / 120) { const h = Math.min(left, 1 / 120); S.wx += ((vx - S.ux) * 480 - S.wx * 15) * h; S.wy += ((vy - S.uy) * 560 - S.wy * 15) * h; S.ux += S.wx * h; S.uy += S.wy * h; S.px += ((rx - S.qx) * 700 - S.px * 13) * h; S.py += ((ry - S.qy) * 700 - S.py * 13) * h; S.qx += S.px * h; S.qy += S.py * h; }
      const u = 46 / D.L.hipY; lag.lagX = clamp((S.ux - vx) * 0.03 * u, -13, 13); lag.lagY = clamp((S.uy - vy) * 0.028 * u, -14, 14); lag.jx = clamp((S.qx - rx) * 0.05 * u, -14, 14); lag.jy = clamp((ry - S.qy) * 0.05 * u - hit * 8 * Math.sin(h * 34), -14, 14);
    },
    sculpt(k, T) { return sculpt(k, id, P, { L, T, ...S.lag, photo: !!a.pic, eo: S.eo, mo: S.mo, out: a.spots }); },
    /** Feet at (x, y), scale canvas px to a figure unit. */
    draw(ctx, x, y, scale) {
      const s = a.spots; if (!s) return; shadow(ctx, a, x, y, scale);
      const g = a.shot; if (g && frame && g.ok === epoch) { const q = ctx.imageSmoothingQuality; if (scale > g.s * 1.1) ctx.imageSmoothingQuality = 'high'; ctx.drawImage(frame, g.sx, g.sy, g.sw, g.sh, x + g.x * scale, y - g.y * scale, g.sw / g.s * scale, g.sh / g.s * scale); ctx.imageSmoothingQuality = q; return; }
      a.sculpt(flat, lastT); paint(ctx, flat, x, y, scale, false);
      if (a.pic) { const h = s.head, r = h.r * 0.78 * scale; ctx.save(); ctx.beginPath(); ctx.arc(x + h.x * scale, y - (h.y - h.r * 0.07) * scale, r, 0, 7); ctx.clip(); try { ctx.drawImage(a.pic, x + h.x * scale - r, y - (h.y - h.r * 0.07) * scale - r, r * 2, r * 2); } catch { /* not a picture (yet) */ } ctx.restore(); }
    },
    release() { a.shot = null; a.cell = null; a.pic = null; layoutKey = ''; },
  };
  return a;
}

/* a soft shadow where he touches the floor: made once, drawn small */
let blob = null;
function shadow(ctx, a, x, y, s) {
  if (!blob) { blob = document.createElement('canvas'); blob.width = 128; blob.height = 32; const c = blob.getContext('2d'); c.scale(1, 0.25); const g = c.createRadialGradient(64, 64, 0, 64, 64, 63); g.addColorStop(0, 'rgba(38,16,38,.62)'); g.addColorStop(0.45, 'rgba(38,16,38,.36)'); g.addColorStop(1, 'rgba(38,16,38,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
  const p = a.spots, L = dims(a.id).L, was = ctx.globalAlpha, put = (cx, w, up) => { const k = clamp(1 - up / (L.hipY * 1.6), 0.15, 1); w *= 0.6 + 0.4 * k; ctx.globalAlpha = was * k * k; ctx.drawImage(blob, x + (cx - w) * s, y - w * 0.13 * s, w * 2 * s, w * 0.30 * s); };
  put(p.bum.x * 0.4 + p.feet.x * 0.6, L.rump * 1.15 + L.st * 0.8, Math.max(0, p.feet.y)); put(p.feetL.x, L.footL * 1.5, p.feetL.y); put(p.feetR.x, L.footL * 1.5, p.feetR.y); ctx.globalAlpha = was;
}

/* ------------------------------------------------------------------ all of them */
const pool = [], flat = createLumps(); let frame = null, epoch = 0, layoutKey = '', S0 = 0, lim = Infinity, who = '', tick = 0, lastT = 0, moan = 0;
const stats = { n: 0, took: 0, poseMs: 0, jsMs: 0, texels: 0, every: 1 };

/** Cells for everybody, tallest first, in rows. The sheet is as small as it can be. */
function arrange(actors, s, [maxW, maxH]) {
  const L = actors.map((a) => ({ a, w: Math.ceil((a.want.w * s + 24) / 16) * 16, h: Math.ceil((a.want.h * s + 24) / 16) * 16 })).sort((p, q) => q.h - p.h), sum = L.reduce((t, c) => t + c.w * c.h, 0), widest = Math.max(...L.map((c) => c.w)); let best = null;
  for (let W = Math.max(widest, 256); W <= maxW; W += 64) { let x = 0, y = 0, r = 0; for (const c of L) { if (x + c.w > W) { x = 0; y += r; r = 0; } c.x = x; c.y = y; x += c.w; r = Math.max(r, c.h); } const H = y + r; if (H <= maxH && (!best || W * H < best.W * best.H)) best = { W, H, at: L.map((c) => [c.a, c.x, c.y, c.w, c.h]) }; }
  if (!best) return false; for (const [a, x, y, w, h] of best.at) a.cell = [x, y, x + w, y + h]; cam.sheet(best.W, best.H); return true;
}

export const band = {
  get ok() { return !!cam && cam.ok; },
  MOVES, REPERTOIRE, stats, camera: cam,
  /** How many figure units the tallest figure is: scale = px / band.TALL draws everybody in proportion. */
  TALL,
  actor: createActor,
  render(actors, { time = performance.now() / 1000, dt = 1 / 60, px = 200, quality = 2, all: whole = false } = {}) {      // (all: everybody is taken now, nobody waits for a turn; for a stage that asks only a few times a second, and is thrifty with the texels too: js/core/cool.js)
    const t0 = performance.now(), G = GRADE[clamp(Math.round(num(quality, 2)), 0, 2)], n = Math.min(16, actors.length); lastT = time; dt = clamp(num(dt), 0, 0.12); tick++;
    for (const a of actors) { try { a.pose(time, dt); } catch (err) { if (moan++ < 5) console.error('[band]', err); } }
    if (!band.ok || !n) { for (const a of actors) a.shot = null; stats.n = n; stats.took = 0; return; }
    // how fine: what is asked for, as far as the sheet's budget goes; changed only when it is well off, because everybody is taken again then
    let area = 0; for (let i = 0; i < n; i++) area += (actors[i].want.w + 4) * (actors[i].want.h + 4); const cast = actors.slice(0, n).map((a) => (a.no ??= ++ids)).join(); if (cast !== who) { who = cast; lim = Infinity; }
    const room = whole ? G.area * 0.65 : G.area, ask = Math.min(lim, Math.max(0.3, Math.min(num(px, 200) / TALL * G.fine, Math.sqrt(room / area), 5)));
    if (!(S0 >= ask * 0.98 && S0 <= ask * 1.25)) S0 = Math.min(ask * 1.06, lim, Math.max(ask, Math.sqrt(room / area)));
    let all = cam.epochWas !== cam.epoch || layoutKey !== S0 + '|' + cast + '|' + G.light;
    if (all) { let s = S0; while (!arrange(actors.slice(0, n), s, G.sheet) && s > 0.2) s *= 0.93; if (s < S0) lim = S0 = s; layoutKey = S0 + '|' + cast + '|' + G.light; epoch++; cam.epochWas = cam.epoch; }
    const every = all || whole ? 1 : G.every(n), jobs = []; let t1 = performance.now();
    for (let i = 0; i < n; i++) {
      const a = actors[i]; if (every > 1 && (tick + i) % every && a.shot && a.shot.ok === epoch) continue;
      const k = pool[jobs.length] ??= createLumps(); let m; try { m = a.sculpt(k, time); } catch (err) { k.reset(); if (moan++ < 5) console.error('[band]', err); } if (!m || !k.n) { a.shot = null; continue; }
      const b = cam.box(k), [cx, cy, cX, cY] = a.cell, W = cX - cx - 20, H = cY - cy - 20, s = Math.min(S0, W / (b[2] - b[0] + 1), H / (b[3] - b[1] + 1)), l = Math.floor(b[0] * s) - 2, d = Math.floor(b[1] * s) - 2, w = Math.min(W, Math.ceil(b[2] * s) + 2 - l), h = Math.min(H, Math.ceil(b[3] * s) + 2 - d), X = cx + 8, Y = cy + 8, t = (v) => Math.ceil(v / 16) * 16;
      jobs.push({ k, s, ax: X - l, ay: Y - d, rect: [X, Y, Math.min(X + t(w), cX - 1), Math.min(Y + t(h), cY - 1)], cell: a.cell, head: m.head, face: a.pic, ver: a.ver });
      a.shot = { sx: X, sy: cam.stats.h - Y - h, sw: w, sh: h, x: l / s, y: (d + h) / s, s, ok: epoch };
    }
    const t2 = performance.now(); try { frame = cam.take(jobs, G.light); } catch (err) { if (moan++ < 5) console.error('[band]', err); frame = null; }
    stats.n = n; stats.took = jobs.length; stats.every = every; stats.texels = S0; stats.poseMs += (t2 - t1 - stats.poseMs) * 0.1; stats.jsMs += (performance.now() - t0 - stats.jsMs) * 0.1; t1 = 0;
  },
};
let ids = 0;
