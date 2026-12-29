// A made-up drain in the shape catalog.js describes, and a made-up stage over it, for dev/render-view.html: bends, a U-bend, a loop that comes back over itself on a
// bridge, a fork that joins again, a squeeze, a chamber, all five zones. Nothing in it is played: poops slide along the middle, waggling.
import { VIEW, ZONES, TUNE, THINGS, spriteOf, PLAYER_COLORS } from '../js/core/catalog.js';
const DS = TUNE.ds, D = Math.PI / 180;

export function madeUpDrain() {
  const segs = []; let x = 0, y = 0, a = Math.PI / 2, zone = 0, w = ZONES[0].w, pts = [], s0 = 0, prev = [];
  const push = () => pts.push([x, y, Math.cos(a), Math.sin(a), w]);
  const go = (len, turn = 0, toW = 0) => { const n = Math.max(1, Math.round(len / DS)), w0 = w, w1 = toW || w; for (let i = 0; i < n; i++) { a += turn / n / 2; x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; a += turn / n / 2; const t = (i + 1) / n; w = w0 + (w1 - w0) * t * t * (3 - 2 * t); push(); } };
  const bend = (deg, r) => go(Math.abs(deg) * D * r, deg * D);
  const make = (P, o = {}) => { const n = P.length, s = { id: segs.length, n, x: new Float32Array(n), y: new Float32Array(n), w: new Float32Array(n), tx: new Float32Array(n), ty: new Float32Array(n), ds: DS, s0, s1: s0 + (n - 1) * DS, next: [], prev: prev.slice(), zone, bridge: false, over: -1, ...o }; P.forEach((p, i) => { s.x[i] = p[0]; s.y[i] = p[1]; s.tx[i] = p[2]; s.ty[i] = p[3]; s.w[i] = p[4]; }); for (const q of s.prev) segs[q].next.push(s.id); segs.push(s); return s; };
  const cut = (o) => { const s = make(pts, o); s0 = s.s1; prev = [s.id]; pts = [pts[pts.length - 1]]; return s; };
  const enter = (z) => { cut(); zone = z; go(80, 0, ZONES[z].w); };
  push(); go(380); bend(-60, 260); bend(120, 200); bend(-60, 240); go(160); bend(90, 160); go(40); bend(-180, 170); bend(90, 170);      // the U-bend
  enter(1); go(200); const under = segs.length; go(300); bend(270, 230); go(70); cut(); go(270); cut({ bridge: true, over: under }); go(120); bend(90, 170); go(200); go(140, 0, 40); go(160); go(140, 0, ZONES[1].w);      // the loop, a squeeze
  enter(2); go(200); { // the fork: two curves from here to there
    cut(); const from = prev.slice(), X = x, Y = y, arm = (mx, my, k) => { const P = [], n = 90; let L = 0, last = null; const B = [[X, Y], [X, Y + 170], [X + mx, Y + my - 190], [X + mx, Y + my], [X + mx, Y + my + 190], [X, Y + 1000 - 170], [X, Y + 1000]], b3 = (p, t) => { const u = 1 - t; return [0, 1].map((i) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]); }; for (let i = 0; i <= n * 2; i++) { const p = i <= n ? b3(B.slice(0, 4), i / n) : b3(B.slice(3), i / n - 1); if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= DS || i === n * 2) { P.push([p[0], p[1], 0, 1, k]); last = p; } } for (let i = 0; i < P.length; i++) { const q = P[Math.max(0, i - 1)], r = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(r[0] - q[0], r[1] - q[1]); P[i][2] = (r[0] - q[0]) / l; P[i][3] = (r[1] - q[1]) / l; } return P; };
    const A = make(arm(-130, 480, w)), B = make(arm(230, 520, w)); B.s1 = A.s1; s0 = A.s1; prev = [A.id, B.id]; y = Y + 1000; a = Math.PI / 2; pts = []; push(); void from; }
  go(200); bend(-80, 180); bend(80, 180); enter(3); go(300); go(120, 0, 120); go(260); go(120, 0, ZONES[3].w); bend(70, 200); bend(-70, 200); enter(4); go(300); bend(80, 220); bend(-160, 220); bend(80, 220); go(400); cut();      // a chamber, then the sewer
  const length = s0, things = []; let id = 0; const put = (kind, seg, f, side, look = 0, aa = 0) => { const s = segs[seg], i = Math.round((s.n - 1) * f), nx = s.ty[i], ny = -s.tx[i]; things.push({ id: id++, kind, seg, i, side, x: s.x[i] + nx * side, y: s.y[i] + ny * side, a: Math.atan2(s.ty[i], s.tx[i]) + aa, r: THINGS[kind].r, look, state: 'there', len: 0 }); };
  const n = segs.length - 1; put('hair', 0, 0.18, 30); put('duck', 0, 0.3, -20); put('roll', 0, 0.42, 20); put('toy', 0, 0.55, 26, 2); put('bubble', 0, 0.7, -10); put('brush', 1, 0.55, -ZONES[1].w, 0, -Math.PI / 2); put('chili', 1, 0.8, 10); put('toy', 2, 0.35, 20, 0); put('slime', 2, 0.6, 0); put('prune', 2, 0.85, -20); put('hair', 4, 0.2, -20, 1);
  put('valve', 5, 0.7, 0, 0, 0.6); put('flush', 6, 0.5, 10); put('toy', 7, 0.45, -20, 1); put('jet', 7, 0.7, ZONES[2].w, 0, Math.PI / 2); put('clog', 8, 0.5, 0); put('fish', 9, 0.2, 14, 0, Math.PI); put('root', 9, 0.4, 118, 0, Math.PI / 2); put('valve', 9, 0.33, -20, 0, 1); put('berg', n, 0.4, -34); put('fish', n, 0.6, 30, 1, Math.PI); put('duck', n, 0.25, 30, 1);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of segs) for (let i = 0; i < s.n; i++) { x0 = Math.min(x0, s.x[i]); x1 = Math.max(x1, s.x[i]); y0 = Math.min(y0, s.y[i]); y1 = Math.max(y1, s.y[i]); }
  return { seed: 1, size: 'short', length, segs, bowl: { x: 0, y: -190, r: 280 }, end: { x, y, a }, zones: ZONES.map((z) => ({ id: z.id, from: 0, to: 0 })), things, bounds: { x0, y0, x1, y1 } };
}

/** where a poop is, `s` units down, in arm `arm` of a fork */
function along(drain, s, arm, out) { let q = drain.segs[0]; for (const g of drain.segs) if (s >= g.s0 && s <= g.s1 && (g.prev.length !== 1 || drain.segs[g.prev[0]].next.length < 2 || drain.segs[g.prev[0]].next[arm] === g.id)) { q = g; break; } const f = Math.max(0, Math.min(q.n - 1.001, (s - q.s0) / (q.s1 - q.s0) * (q.n - 1))), i = f | 0, t = f - i; out.seg = q; out.x = q.x[i] + (q.x[i + 1] - q.x[i]) * t; out.y = q.y[i] + (q.y[i + 1] - q.y[i]) * t; out.tx = q.tx[i]; out.ty = q.ty[i]; return out; }

export function madeUpStage(drain, o) {
  const st = { views: [], items: [], itemN: 0, parts: [], partN: 0, ghost: [[], []], texts: [] }, S = [o.s ?? 300, (o.s ?? 300) + (o.gap ?? 260)], rot = [0, 0], T = [{}, {}], F = [{}, {}], cols = [0x683e22, 0xe27896]; let first = true;
  const put = (l, c, s, x, y, a, k, layer, more) => { const it = st[l][st[c]] || (st[l][st[c]] = {}); st[c]++; it.s = s; it.x = x; it.y = y; it.a = a; it.k = k; it.layer = layer; it.al = 1; it.tint = 0; it.glow = 0; it.over = false; it.view = -1; it.kx = it.ky = 1; if (more) Object.assign(it, more); return it; };
  st.at = (p, s) => { S[p] = s; first = true; };
  st.step = (dt, time) => {
    const one = o.one, up = VIEW.h > VIEW.w, n = one ? 1 : 2, gap = one ? 0 : 40; st.views.length = n; st.itemN = st.partN = 0;
    for (let p = 0; p < 2; p++) {
      S[p] += dt * 250; if (S[p] > drain.length - 10) S[p] = 60; const q = along(drain, S[p], p, T[p]), l = along(drain, Math.min(drain.length, S[p] + 120), p, F[p]); let d = Math.PI / 2 - Math.atan2(l.ty, l.tx) - rot[p]; d = Math.atan2(Math.sin(d), Math.cos(d)); rot[p] += first ? d : d * Math.min(1, dt * 4);
      if (p < n) { const r = up ? { x: 0, y: p * (VIEW.h + gap) / n, w: VIEW.w, h: (VIEW.h - gap) / n } : { x: p * (VIEW.w + gap) / n, y: 0, w: (VIEW.w - gap) / n, h: VIEW.h }; st.views[p] = { player: p, ...r, ax: r.x + r.w / 2, ay: r.y + r.h * 0.33, cam: { x: q.x, y: q.y, rot: rot[p], zoom: o.zoom || 1 }, dim: o.dim && p ? 0.6 : 0 }; }
      st.ghost[p].length = 0; for (const g of drain.segs) if (g.bridge && q.seg.id === g.over) { const m = g.n >> 1; if (Math.hypot(g.x[m] - q.x, g.y[m] - q.y) < 330) st.ghost[p].push(g.id); }
      const steer = Math.sin(time * 7 + p * 2), lean = steer > 0 ? 1 : -1, side = Math.sin(time * 7 + p * 2 - 1.2) * 13, a = Math.atan2(q.ty, q.tx) - Math.cos(time * 7 + p * 2 - 1.2) * 0.35, x = q.x + q.ty * side, y = q.y - q.tx * side, over = q.seg.bridge, c = PLAYER_COLORS[p], w = 1 + 0.06 * steer;
      put('items', 'itemN', 'ring', x, y, 0, 0.9, 0, { tint: (c[0] << 16) | (c[1] << 8) | c[2], over }); put('items', 'itemN', 'poop', x, y, a, 0.9, 2, { tint: cols[p], over, kx: w, ky: 2 - w }); put('items', 'itemN', lean < 0 ? 'face.left' : 'face.right', x, y, a, 0.9, 2, { over });
      put('items', 'itemN', 'arrow', x + Math.cos(a) * 44 - Math.cos(a + Math.PI / 2) * lean * 16, y + Math.sin(a) * 44 - Math.sin(a + Math.PI / 2) * lean * 16, a - lean * 0.7, 0.8, 3, { tint: (c[0] << 16) | (c[1] << 8) | c[2], over }); if (o.shield) put('items', 'itemN', 'shield', x, y, -rot[p], 0.9, 3, { over });
      const N = o.many ? 240 : 26; for (let i = 0; i < N; i++) { const b = along(drain, Math.max(0, S[p] - 12 - i * (o.many ? 2 : 9)), p, F[p]), h = Math.sin(i * 12.9 + p) * 18; put('parts', 'partN', i % 5 ? 'puff.' + (i & 1) : 'bub.0', b.x + b.ty * h, b.y - b.tx * h, i, 0.34 + 0.2 * Math.sin(i), 0, { tint: i % 5 ? cols[p] : 0, al: (1 - i / N) * 0.6, over: b.seg.bridge }); }
    }
    for (const t of drain.things) { const pick = THINGS[t.kind].pick; put('items', 'itemN', pick ? 'pick.' + t.kind : spriteOf(t.kind, t.look), t.x, t.y, pick ? -rot[0] : t.a + (t.kind === 'valve' ? time * 1.4 : 0), t.kind === 'valve' ? 0.6 : t.kind === 'brush' ? 0.6 : t.kind === 'slime' ? 0.95 : 1, t.kind === 'slime' ? 0 : 1); }
    put('items', 'itemN', 'bowl', drain.segs[0].x[0], drain.segs[0].y[0], 0, 1, -1); put('items', 'itemN', 'outfall', drain.end.x, drain.end.y, drain.end.a - Math.PI / 2, 1, 1); put('items', 'itemN', 'splat.1', drain.segs[0].x[20] + 78, drain.segs[0].y[20], 1, 0.8, 0, { tint: cols[0] }); first = false;
  };
  st.s = S; return st;
}
