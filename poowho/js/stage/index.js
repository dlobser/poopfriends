// What is on the screen: reads the round, never changes it. Fills `items` (numbers for the renderer, 16 each), sorted from back to front.
// While a round is on, nothing here may look at round.me: only when it is over do the two get their rings.
import { VIEW, TUNE as T, PLAYER_COLORS } from '../core/catalog.js';
import { sitWay, strideOf } from './sheet.js';
export const ITEM = 16, MOST = 420;
// an item: x, y, w, h (the room's units, top left) | u0, v0, u1, v1 (px) | tex, alpha, light, turn | r, g, b, shear
export const TEX = { room: 0, thing: 1, friend: 2, shade: 3, ring: 4 };

const RED = [226, 58, 44];
export function createStage({ round, sheet, things }) {
  const R = round.room, items = new Float32Array(ITEM * MOST), order = [], F = things.frames, S = sheet.frames, dist = new Float32Array(T.crowd), lastX = new Float32Array(T.crowd), lastY = new Float32Array(T.crowd), show = new Float32Array(T.crowd).fill(1), stride = strideOf();
  const st = { items, itemN: 0, view: { x: 0, y: 0, s: 1, w: R.w, h: R.h }, round, time: 0, dim: 0, sheet, things, tags: [{ x: 0, y: 0, on: false }, { x: 0, y: 0, on: false }], flash: 0 };
  round.bodies.forEach((b, i) => { lastX[i] = b.x; lastY[i] = b.y; dist[i] = ((i * 0.37) % 1) * stride; });
  let n = 0;
  const put = (x, y, w, h, u0, v0, u1, v1, tex, alpha = 1, light = 1, turn = 0, r = 0, g = 0, b = 0, shear = 0) => { if (n >= MOST) return; const o = n++ * ITEM; items[o] = x; items[o + 1] = y; items[o + 2] = w; items[o + 3] = h; items[o + 4] = u0; items[o + 5] = v0; items[o + 6] = u1; items[o + 7] = v1; items[o + 8] = tex; items[o + 9] = alpha; items[o + 10] = light; items[o + 11] = turn; items[o + 12] = r; items[o + 13] = g; items[o + 14] = b; items[o + 15] = shear; };
  const pic = (f, tex, x, y, sx = 1, sy = 1, alpha = 1, light = 1, turn = 0, shear = 0) => put(x - f.ax * f.s * sx, y - f.ay * f.s * sy, f.w * f.s * sx, f.h * f.s * sy, f.x, f.y, f.x + f.w, f.y + f.h, tex, alpha, light, turn, 0, 0, 0, shear);
  const shade = (x, y, w, h, a) => put(x - w, y - h, 2 * w, 2 * h, 0, 0, 1, 1, TEX.shade, a), ring = (x, y, w, c, a) => put(x - w, y - w * 0.5, 2 * w, w, 0, 0, 1, 1, TEX.ring, a, 1, 0, c[0] / 255, c[1] / 255, c[2] / 255);
  const wall = R.things.filter((t) => t.w === 0), solid = R.things.filter((t) => t.w > 0);
  // something to look at on the bare stretches of the wall
  const deco = []; { const used = R.things.filter((t) => t.y < R.y0 + 40).map((t) => [t.x, t.kind === 'board' ? 88 : t.kind === 'exit' || t.kind === 'toilet' ? 74 : 46]); for (const k of ['clock', 'poster', 'clock']) { let bx = 0, bd = 0; for (let x = R.x0 + 50; x < R.x1 - 50; x += 10) { let d = Math.min(x - R.x0, R.x1 - x) ; for (const [u, w] of used) d = Math.min(d, Math.abs(u - x) - w); if (d > bd) { bd = d; bx = x; } } if (bd > (k === 'poster' ? 40 : 30) && deco.filter((q) => q.kind === k).length === 0) { deco.push({ kind: k, x: bx, y: R.y0 }); used.push([bx, k === 'poster' ? 44 : 30]); } } }
  for (const t of solid) order.push({ y: t.y, thing: t }); for (const b of round.bodies) order.push({ y: b.y, body: b });

  function body(b) {
    const i = b.id, id = b.id, dark = 1 - 0.5 * st.dim, v = round.verdict, lit = st.dim > 0 && v && (v.by === id || v.target === id) ? 1 : dark, d = b.face, p = b.pose; let f, sy = 1, sx = 1, turn = 0, shear = 0, y = b.y;
    if (p === 'walk') f = S.walk[d][((dist[i] / stride * 8) | 0) % 8];
    else if (p === 'sit') f = b.fidget > 0 ? S.squirm[sitWay(d)][((st.time * 3.4 + id * 0.3) | 0) % 2] : S.sit[sitWay(d)][0];
    else if (p === 'wave') f = S.wave[d][((b.poseT * 4.4) | 0) % 2];
    else if (p === 'fidget') f = S.fidget[d][((b.poseT * 3.2) | 0) % 2];
    else if (p === 'point') f = S.point[d][0];
    else if (p === 'blush') f = S.blush[0][((b.poseT * 3) | 0) % 2];
    else if (p === 'cheer') f = S.cheer[0][((b.poseT * 5.35) | 0) % 4];
    else if (p === 'bow') { const t = b.poseT % 2.6; f = S.bow[0][t < 0.4 ? 0 : t < 0.6 ? 1 : t < 1.6 ? 2 : t < 1.8 ? 1 : 0]; }
    else if (p === 'down') f = S.down[0][((b.poseT * 4) | 0) % 2];
    else if (p === 'shrug') f = S.shrug[0][0];
    else f = S.idle[d][0];
    if (p !== 'walk') { const q = Math.sin(st.time * 2.3 + id * 1.7) * 0.012; sy += q; sx -= q * 0.6; }
    if (b.wobbleT > 0) { const k = Math.min(1, b.wobbleT * 4); shear = Math.sin(b.wobbleT * 34) * 0.13 * k; sx += 0.05 * k; sy -= 0.05 * k; }
    if (p === 'point' && b.poseT < 0.25) { const k = 1 - b.poseT / 0.25; sx += 0.1 * k; sy += 0.06 * k; }
    pic(f, TEX.friend, b.x, y, sx, sy, show[i], lit, turn, shear);
  }
  st.step = (dt) => {
    st.time += dt; n = 0; const over = round.phase === 'over';
    st.dim += ((round.phase === 'point' ? 1 : 0) - st.dim) * Math.min(1, dt * 14); if (st.dim < 0.01) st.dim = 0; const L = 1 - 0.42 * st.dim;
    put(0, 0, R.w, R.h, 0, 0, 0, 0, TEX.room, 1, L);
    for (const t of wall) pic(F[t.kind], TEX.thing, t.x, t.y - 6, 1, 1, 1, L); for (const t of deco) pic(F[t.kind], TEX.thing, t.x, t.y - 6, 1, 1, 1, L);
    for (const t of solid) shade(t.x + 4, t.y + 4, t.w * 0.72, t.d * 0.66 + 4, 0.34);
    for (const b of round.bodies) {
      const i = b.id, d = Math.hypot(b.x - lastX[i], b.y - lastY[i]); lastX[i] = b.x; lastY[i] = b.y; if (b.pose === 'walk') dist[i] += Math.max(Math.min(d, 20), 40 * dt); show[i] = Math.max(0, Math.min(1, show[i] + (b.gone ? -dt * 5 : dt * 5)));
      if (b.pose === 'blush') { const k = 1 + 0.12 * Math.sin(st.time * 9); ring(b.x, b.y - 3, 48 * k, RED, 0.85); }
      if (show[i] > 0) shade(b.x + 3, b.y - 1 - (b.seat ? 2 : 0), 34, 15, 0.42 * show[i]);
    }
    if (over) for (const p of [0, 1]) { const b = round.bodies[round.me[p]], k = Math.min(1, round.overT * 4), e = 1 + 0.35 * (1 - k) + 0.03 * Math.sin(st.time * 6); st.tags[p].on = show[b.id] > 0; st.tags[p].x = b.x; st.tags[p].y = b.y - T.tall - 16; if (show[b.id] > 0) ring(b.x, b.y - 3, 50 * e, PLAYER_COLORS[p], k); if (p && st.tags[0].on && Math.abs(st.tags[0].x - st.tags[1].x) < 170 && Math.abs(st.tags[0].y - st.tags[1].y) < 40) st.tags[st.tags[0].y < st.tags[1].y ? 0 : 1].y = Math.min(st.tags[0].y, st.tags[1].y) - 2, st.tags[st.tags[0].y < st.tags[1].y ? 0 : 1].y -= 40; } else st.tags[0].on = st.tags[1].on = false;
    // by how near they are: an insertion sort, for they hardly ever change places
    for (const o of order) if (o.body) o.y = o.body.y + (o.body.seat ? 4 : 0); for (let i = 1; i < order.length; i++) { const o = order[i]; let j = i - 1; while (j >= 0 && order[j].y > o.y) { order[j + 1] = order[j]; j--; } order[j + 1] = o; }
    for (const o of order) { if (o.body) { if (show[o.body.id] > 0) body(o.body); } else pic(F[o.thing.kind], TEX.thing, o.thing.x, o.thing.y + (o.thing.kind === 'table' ? 8 : o.thing.kind === 'plant' ? 4 : 2), 1, 1, 1, L); }
    for (const c of round.clouds) {
      const m = c.big ? 9 : 6, up = Math.min(1, c.t / 0.45), out = Math.min(1, (c.life - c.t) / 1.6) * (over ? Math.max(0.22, 1 - Math.max(0, round.overT - 0.5)) : 1), e = up < 1 ? 1 - (1 - up) ** 3 : 1, size = (c.big ? 1.25 : 0.92) * (0.35 + 0.65 * e) * (1 + 0.05 * c.t), R0 = (c.big ? 46 : 29) * e * (1 + 0.08 * c.t), drift = Math.sin(c.id * 2.4) * 7 * c.t;
      for (let i = 0; i < m; i++) { const a = i * 2.4 + c.id + st.time * (0.5 + (i % 3) * 0.12), q = i === m - 1 ? 0 : 0.55 + 0.45 * ((i * 0.618) % 1), f = i === m - 1 ? F.puff1 : i % 3 === 2 ? F.puff2 : F.puff0, s = size * (i === m - 1 ? 1.08 : 0.72 + 0.3 * ((i * 0.37) % 1)) * (1 + 0.06 * Math.sin(st.time * 3 + i)); pic(f, TEX.thing, c.x + drift + Math.cos(a) * R0 * q, c.y - 62 - c.t * 5 + Math.sin(a) * R0 * q * 0.7, s, s, Math.max(0, out) * 0.97, 1, i === m - 1 ? Math.sin(st.time * 2 + c.id) * 0.12 : a * 0.7); }
    }
    if (round.phase === 'point') { const b = round.bodies[round.verdict.target], k = Math.min(1, (T.point - round.verdict.t) * 6); pic(F.mark, TEX.thing, b.x, b.y - T.tall - 4 - 6 * Math.abs(Math.sin(st.time * 9)), k, k); }
    st.itemN = n;
  };
  /** fit the room into a rectangle of the sheet */
  st.place = (x, y, w, h) => { const s = Math.min(w / R.w, h / R.h), v = st.view; v.s = s; v.x = x + (w - R.w * s) / 2; v.y = y + (h - R.h * s) / 2; };
  st.toSheet = (x, y, out) => { out.x = st.view.x + x * st.view.s; out.y = st.view.y + y * st.view.s; return out; };
  void VIEW; st.step(0); return st;
}
