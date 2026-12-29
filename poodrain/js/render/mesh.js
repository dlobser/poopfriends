// Round the Bend: a drain (catalog.js "what a drain is made of") as one static mesh. Pure sums, no GL, so node can check it.
//
// Every seg is a few ribbons along its middle line: the inside from side to side, and on either side the cut edge (WALL units, on the outside) with the shadow it
// throws beyond it (SHADE units). Order: walls of the plain pipes, their insides, walls of the bridges, their insides. Walls first, so an inside is laid over any
// wall in its way: where pipes fork or join there is no wall across the opening. Two arms that still share water fade into one another (`open`).
// `parts` are runs of at most STEP rows with a circle round them: what is out of the view is not sent.
export const WALL = 24, SHADE = 34, ROW = 28;                // bytes to a vertex: 4 floats (x, y, along, off), 2 int16 (the way it runs), 4 bytes (zone, side, open left, open right), 2 uint16 (half width in 64ths, joint)
const TILE = 512, STEP = 24, EVERY = 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ok = (s) => s && s.n > 1 && s.x && s.y && s.w && s.x.length >= s.n && s.y.length >= s.n && s.w.length >= s.n;

export function buildMesh(drain) {
  const segs = ((drain && drain.segs) || []).filter(ok), by = new Map(segs.map((s) => [s.id, s])), len = new Map(), u0 = new Map(), scale = new Map();
  const list = (a) => (Array.isArray(a) ? a : a >= 0 ? [a] : []).map((i) => by.get(i)).filter(Boolean);
  const rows = new Map(); let nv = 0, ni = 0;
  for (const s of segs) {
    const at = []; for (let i = 0; i < s.n; i += EVERY) at.push(i); if (at[at.length - 1] !== s.n - 1) at.push(s.n - 1);
    const L = new Float32Array(s.n); for (let i = 1; i < s.n; i++) L[i] = L[i - 1] + Math.hypot(s.x[i] - s.x[i - 1], s.y[i] - s.y[i - 1]); rows.set(s, { at, L }); len.set(s, L[s.n - 1]); nv += at.length * 6; ni += (at.length - 1) * 18;
  }
  /* how far along: carried from pipe to pipe, so the joints and the water run on. The second arm of a fork is stretched a little to come out even */
  const placing = new Set();
  const place = (s) => { if (u0.has(s)) return; if (placing.has(s)) { u0.set(s, 0); scale.set(s, 1); return; } placing.add(s); const p = list(s.prev).sort((a, b) => a.id - b.id); for (const q of p) place(q); u0.set(s, p.length ? u0.get(p[0]) + len.get(p[0]) * scale.get(p[0]) : 0); scale.set(s, 1);
    const twin = list(s.next).flatMap((n) => list(n.prev)).filter((q) => q.id < s.id && u0.has(q))[0];
    if (twin) { const want = u0.get(twin) + len.get(twin) * scale.get(twin), have = u0.get(s) + len.get(s), off = want - have, near = off - Math.round(off / TILE) * TILE; if (len.get(s) > 1) scale.set(s, clamp(1 + near / len.get(s), 0.6, 1.5)); } };
  for (const s of segs.slice().sort((a, b) => a.id - b.id)) place(s);

  /** how far x, y is inside one of `others` (units, negative outside) */
  const within = (x, y, others) => { let best = -1e9; for (const o of others) for (let i = 0; i < o.n; i++) { const dx = o.x[i] - x, dy = o.y[i] - y, w = o.w[i], m = w + 6; if (dx > m || dx < -m || dy > m || dy < -m) continue; const d = w - Math.hypot(dx, dy); if (d > best) best = d; } return best; };
  const buf = new ArrayBuffer(nv * ROW), F = new Float32Array(buf), I16 = new Int16Array(buf), U16 = new Uint16Array(buf), U8 = new Uint8Array(buf), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, at = 0;
  const vert = (x, y, u, off, tx, ty, zone, side, ol, or, w, joint) => { const f = v * 7, b = v * ROW; F[f] = x; F[f + 1] = y; F[f + 2] = u; F[f + 3] = off; I16[b / 2 + 8] = tx * 32767; I16[b / 2 + 9] = ty * 32767; U8[b + 20] = zone; U8[b + 21] = side * 255; U8[b + 22] = ol * 255; U8[b + 23] = or * 255; U16[b / 2 + 12] = clamp(Math.round(w * 64), 0, 65535); U16[b / 2 + 13] = joint * 65535; v++; };
  const firsts = new Map();
  for (const s of segs) {
    const { at: A, L } = rows.get(s), zone = clamp(s.zone | 0, 0, 4), U = u0.get(s), k = scale.get(s), first = v; firsts.set(s, first);
    const kin = s.bridge ? [] : [...new Set([...list(s.prev).flatMap((p) => list(p.next)), ...list(s.next).flatMap((p) => list(p.prev))])].filter((q) => q !== s && !q.bridge);
    // where the two arms still are one pipe their edges lie on each other: the arm laid later gives its own up a little before they part, or there would be two shadows
    const late = kin.some((q) => q.id < s.id), open = (d) => clamp(late ? (d + 4) / 10 : d / 14, 0, 1);
    const newZone = (o) => o && (o.zone | 0) !== (s.zone | 0), jointA = newZone(list(s.prev)[0]), jointB = newZone(list(s.next)[0]);
    A.forEach((i, r) => {
      const a = Math.max(0, i - 1), b = Math.min(s.n - 1, i + 1); let tx = s.tx ? s.tx[i] : s.x[b] - s.x[a], ty = s.ty ? s.ty[i] : s.y[b] - s.y[a]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const nx = ty, ny = -tx, x = s.x[i], y = s.y[i], w = s.w[i];
      // how tight it bends here: on the inside of a bend no ribbon may reach past the middle of the circle (it would fold)
      const ia = Math.max(0, i - 2), ib = Math.min(s.n - 1, i + 2), t1x = s.x[i] - s.x[ia], t1y = s.y[i] - s.y[ia], t2x = s.x[ib] - s.x[i], t2y = s.y[ib] - s.y[i], arc = (Math.hypot(t1x, t1y) + Math.hypot(t2x, t2y)) / 2;
      const kap = i > ia && ib > i && arc > 0 ? Math.atan2(t1x * t2y - t1y * t2x, t1x * t2x + t1y * t2y) / arc : 0, lim = [kap > 1e-5 ? 0.96 / kap : 1e9, kap < -1e-5 ? -0.96 / kap : 1e9];
      const wl = Math.min(w, lim[0]), wr = Math.min(w, lim[1]), u = U + L[i] * k; let ol = 0, or = 0;
      if (kin.length) { ol = open(within(x - nx * wl, y - ny * wl, kin)); or = open(within(x + nx * wr, y + ny * wr, kin)); }
      const j = Math.max(jointA && L[i] < 26 ? 1 : 0, jointB && L[s.n - 1] - L[i] < 26 ? 1 : 0);
      vert(x - nx * wl, y - ny * wl, u, -1, tx, ty, zone, 0, ol, or, w, j); vert(x + nx * wr, y + ny * wr, u, 1, tx, ty, zone, 1, ol, or, w, j);
      for (const sd of [0, 1]) { const g = sd ? 1 : -1, W = sd ? wr : wl; for (const off of [-1.5, WALL + SHADE]) { const q = Math.min(W + off, lim[sd]) * g; vert(x + nx * q, y + ny * q, u, off, tx, ty, zone, sd, ol, or, w, j); } }
    });
  }
  /* the runs */
  const parts = [], lay = (s, inside) => { const { at: A } = rows.get(s), f = firsts.get(s);
    for (let r0 = 0; r0 < A.length - 1; r0 += STEP) { const r1 = Math.min(A.length - 1, r0 + STEP), from = at; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, w = 0;
      for (let r = r0; r <= r1; r++) { const i = A[r]; x0 = Math.min(x0, s.x[i]); x1 = Math.max(x1, s.x[i]); y0 = Math.min(y0, s.y[i]); y1 = Math.max(y1, s.y[i]); w = Math.max(w, s.w[i]); }
      for (let r = r0; r < r1; r++) { const a = f + r * 6, b = a + 6; for (const [p, q] of inside ? [[0, 1]] : [[2, 3], [4, 5]]) { idx[at++] = a + p; idx[at++] = a + q; idx[at++] = b + p; idx[at++] = b + p; idx[at++] = a + q; idx[at++] = b + q; } }
      parts.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.hypot(x1 - x0, y1 - y0) / 2 + w + WALL + SHADE, from, n: at - from }); } };
  const plain = segs.filter((s) => !s.bridge), over = segs.filter((s) => s.bridge), run = (ss, inside) => { const a = parts.length; for (const s of ss) lay(s, inside); return [a, parts.length]; };
  const walls = run(plain, false), insides = run(plain, true), bridges = over.map((s) => ({ id: s.id, walls: run([s], false), insides: run([s], true) }));
  return { verts: buf, idx, nv: v, ni: at, parts, walls, insides, bridges };
}

/** Where each zone's ground ends. The drain falls one way on the whole: the ground is cut across that way, where it best parts the pipes of one zone from the next. -> { ax, ay, b: [4], sea: [nx, ny, c, on] } */
export function layGround(drain) {
  const segs = ((drain && drain.segs) || []).filter(ok), out = { ax: 0, ay: 1, b: [1e9, 1e9, 1e9, 1e9], sea: [0, 1, 1e9, 0] }; if (!segs.length) return out;
  const f = segs[0], l = segs[segs.length - 1], ex = drain.end ? drain.end.x : l.x[l.n - 1], ey = drain.end ? drain.end.y : l.y[l.n - 1], dx = ex - f.x[0], dy = ey - f.y[0], d = Math.hypot(dx, dy); if (d > 1) { out.ax = dx / d; out.ay = dy / d; }
  const P = []; for (const s of segs) for (let i = 0; i < s.n; i += 6) P.push([s.x[i] * out.ax + s.y[i] * out.ay, clamp(s.zone | 0, 0, 4)]); P.sort((a, b) => a[0] - b[0]); let last = -1e9; const top = P.reduce((m, p) => Math.max(m, p[1]), 0);
  for (let k = 0; k < 4; k++) { if (k >= top) break; let wrong = P.filter((p) => p[1] <= k).length, best = wrong, c = P[0][0] - 400; for (let i = 0; i < P.length; i++) { wrong += P[i][1] <= k ? -1 : 1; if (wrong < best) { best = wrong; c = (P[i][0] + (P[i + 1] ? P[i + 1][0] : P[i][0] + 100)) / 2; } } out.b[k] = last = Math.max(last + 1, c); }
  if (drain.end && isFinite(drain.end.a)) { const nx = Math.cos(drain.end.a), ny = Math.sin(drain.end.a); out.sea = [nx, ny, drain.end.x * nx + drain.end.y * ny - 8, 1]; }
  return out;
}
