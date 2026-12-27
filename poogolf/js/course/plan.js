// The cheap player: a grid of what is solid, a flying ball with a bounce and a roll, and a plan over every place it can come to rest.
// It answers two questions for hole(): can the cup be reached from everywhere a stroke can stop, and how many strokes does it take.
// It knows dirt, water, statics, toilets, pads, fans and pipes. Blocks slow it down; what moves (creatures, spinners) it does not see,
// and a cup that moves is taken in the middle of its way, half as wide.
import { PHYS, TOILETS, GADGETS, GOLF, SHAPES, STATICS } from '../core/catalog.js';
import { place, toiletBox, lineY } from './geom.js';

const C = 10, R = 20, G = PHYS.g;
const AIR = 0, DIRT = 1, HARD = 2, PAD = 3, CUP = 4, SOFT = 5, WATER = 6;
// As js/game/sim.js does it, for a middling poo: a landing takes up to LOSS of the speed along the ground, all of it from SPLAT units/s straight
// in; a ball rests on a slope of 0.24 and its roll dies away.
const SPRING = 0.27, LOSS = 0.7, SPLAT = 900, FRIC = 0.5, ROLLG = 0.667, DRAG = G * 0.24 * ROLLG, DAMP = 0.6;
const DIRS = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)]);

export class Table {
  constructor(L) {
    this.L = L; const w = this.w = Math.ceil(L.W / C), h = this.h = Math.ceil(L.H / C), g = this.g = new Uint8Array(w * h);
    for (let i = 0; i < w; i++) for (let j = Math.max(0, Math.round(lineY(L.ground, (i + 0.5) * C) / C)); j < h; j++) g[j * w + i] = DIRT;
    for (const p of L.lumps || []) this.fill(p, DIRT);
    for (const p of L.holes || []) this.fill(p, AIR);
    for (const p of L.ponds || []) { const i1 = Math.min(w - 1, Math.floor(p.x1 / C)); for (let i = Math.max(0, Math.ceil(p.x0 / C)); i <= i1; i++) for (let j = Math.max(0, Math.round(p.y / C)); j < h && g[j * w + i] === AIR; j++) g[j * w + i] = WATER; }
    for (const o of L.statics || []) { const d = STATICS[o.s]; if (d) this.fill(place(d.pts || rect(d.w, d.h), o.x, o.y, o.a || 0), HARD); }
    for (const o of L.blocks || []) { const d = SHAPES[o.s]; if (d) this.fill(place(d.pts || rect(d.w || d.r * 2, d.h || d.r * 2), o.x, o.y, o.a || 0), SOFT); }
    this.fans = []; this.pipes = [];
    for (const o of L.gadgets || []) {
      const d = GADGETS[o.t];
      if (o.t === 'bouncer') this.fill(place(rect(d.w, d.h), o.x, o.y, o.a || 0), PAD);
      else if (o.t === 'fan') { this.fill(place(rect(d.w, d.h), o.x, o.y, o.a || 0), HARD); this.fans.push({ x: o.x, y: o.y, c: Math.cos(o.a), s: Math.sin(o.a) }); }
      else if (o.t === 'gate') this.fill(place(rect(d.w, d.h), o.x, o.y, o.a || 0), HARD);
      else if (o.t === 'pipe') this.pipes.push(o);
    }
    (L.toilets || []).forEach((t, k) => {
      const d = TOILETS[t.t]; let T = t, slim = 0;
      if (t.on != null) { const m = L.gadgets[t.on]; T = { ...t, x: t.x + (m.x2 - m.x) / 2, y: t.y + (m.y2 - m.y) / 2 }; slim = 0.22; }
      if (t.hang) { slim = 0.15; T = { ...t, x: t.hang.x }; }
      for (const b of d.solids) this.fill(toiletBox(T, b), HARD);
      if (k !== L.cup) return;
      const s = d.sensor, up = Math.max(Math.min(d.mouth[0][1], d.mouth[1][1]) + 6, s[1] - 45), e = (s[2] - s[0]) * slim;
      this.fill(toiletBox(T, [s[0] + e, t.t === 'urinal' ? s[1] - 20 : up, s[2] - e, s[3]]), CUP);
      const m = d.mouth; this.cx = T.x + (T.face || 1) * (m[0][0] + m[1][0]) / 2; this.cy = T.y + (m[0][1] + m[1][1]) / 2; this.moves = slim > 0;
    });
    // the first solid thing in each column, so that a ball high up may take big steps
    this.sky = new Int16Array(w);
    for (let i = 0; i < w; i++) { let j = 0; while (j < h && g[j * w + i] === AIR) j++; this.sky[i] = j * C; }
    for (const p of this.pipes) for (const x of [p.x, p.x2]) for (let i = Math.max(0, Math.floor((x - 60) / C)); i < Math.min(w, (x + 60) / C); i++) this.sky[i] = Math.min(this.sky[i], (x === p.x ? p.y : p.y2) - 60);
    for (const f of this.fans) for (let i = Math.max(0, Math.floor((f.x - 560) / C)); i < Math.min(w, (f.x + 560) / C); i++) this.sky[i] = Math.min(this.sky[i], f.y - 560);
    // the highest of each stretch of eight
    this.lee = new Int16Array(w); for (let i = 0; i < w; i++) { let m = 9999; for (let k = Math.max(0, i - 9); k <= Math.min(w - 1, i + 9); k++) if (this.sky[k] < m) m = this.sky[k]; this.lee[i] = m; }
    // how close anything is: 0 where there is nothing within four cells each way (a ball there need not look round it)
    const t = new Uint8Array(w * h), m = this.busy = new Uint8Array(w * h), S = 4;
    for (let j = 0; j < h; j++) { const o = j * w; for (let i = 0, last = -99; i < w; i++) { if (g[o + i]) last = i; if (i - last <= S) t[o + i] = 1; } for (let i = w - 1, last = 1e6; i >= 0; i--) { if (g[o + i]) last = i; if (last - i <= S) t[o + i] = 1; } }
    const seen = new Int16Array(w).fill(-99); for (let j = 0; j < h; j++) for (let i = 0, o = j * w; i < w; i++, o++) { if (t[o]) seen[i] = j; if (j - seen[i] <= S) m[o] = 1; }
    seen.fill(9999); for (let j = h - 1; j >= 0; j--) for (let i = 0, o = j * w; i < w; i++, o++) { if (t[o]) seen[i] = j; if (seen[i] - j <= S) m[o] = 1; }
    this.gy = new Float32Array(w + 1); for (let i = 0; i <= w; i++) this.gy[i] = lineY(L.ground, i * C);
    this.end = { x: 0, y: 0, code: 0, t: 0 };
  }
  fill(p, v) {
    const { w, h, g } = this; let y0 = 1e9, y1 = -1e9; for (const q of p) { if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    const a = Math.max(0, Math.ceil(y0 / C - 0.5)), b = Math.min(h - 1, Math.floor(y1 / C - 0.5)), n = p.length;
    for (let j = a; j <= b; j++) {
      const y = (j + 0.5) * C, xs = [];
      for (let e = 0; e < n; e++) { const s = p[e], t = p[(e + 1) % n]; if ((s[1] > y) !== (t[1] > y)) xs.push(s[0] + (t[0] - s[0]) * (y - s[1]) / (t[1] - s[1])); }
      xs.sort((s, t) => s - t);
      for (let k = 0; k + 1 < xs.length; k += 2) { const i1 = Math.min(w - 1, Math.floor(xs[k + 1] / C - 0.5)); for (let i = Math.max(0, Math.ceil(xs[k] / C - 0.5)); i <= i1; i++) g[j * w + i] = v; }
    }
  }
  at(x, y) {
    const i = x / C | 0, j = y / C | 0; if (x < 0) return AIR; if (y < 0 || i >= this.w) return AIR; if (j >= this.h) return AIR;
    return this.g[j * this.w + i];
  }
  line(x) { x /= C; if (x <= 0) return this.gy[0]; if (x >= this.w) return this.gy[this.w]; const i = x | 0; return this.gy[i] + (this.gy[i + 1] - this.gy[i]) * (x - i); }
  hard(x, y) { const v = this.at(x, y); return v === DIRT || v === HARD || v === PAD; }
  /** The first floor at or under (x, y); 1e9 when there is none. */
  floor(x, y) {
    const i = Math.floor(x / C); if (i < 0 || i >= this.w) return 1e9;
    for (let j = Math.max(0, Math.floor(y / C)), o = j * this.w + i; j < this.h; j++, o += this.w) { const v = this.g[o]; if (v === DIRT || v === HARD || v === PAD) return j * C; if (v === WATER) return j * C + 0.5; }
    return 1e9;
  }
  /** One stroke with his feet at (x, y): angle of flight, speed. Gives back a shared { x, y (feet of the next lie), code: rest | cup | water | far | lost }. */
  shoot(fx, fy, a, v) {
    const E = this.end, W = this.L.W, far = this.L.far, dir = Math.cos(a) >= 0 ? 1 : -1;
    let x = fx + dir * GOLF.butt.back, y = fy - GOLF.butt.up; if (this.near(x, y)) { x = fx; if (this.near(x, y)) y = fy - R - 6; }
    let vx = Math.cos(a) * v, vy = Math.sin(a) * v, t = 0, hits = 0, soft = 0, piped = 0; E.code = 'rest';
    for (let k = 0; k < 900; k++) {
      const i = x / C | 0, sp = Math.abs(vx) + Math.abs(vy);
      const j0 = y / C | 0, open = i >= 0 && x >= 0 && i < this.w && y >= 0 && j0 < this.h && this.busy[j0 * this.w + i] === 0;
      let h = (open ? 21 : 12) / (sp + 60); if (h > 1 / 60) h = 1 / 60;
      const sky = i >= 0 && i < this.w ? this.lee[i] : 0, room = sky - y - 30;
      if (room > 40) { const hx = 80 / (Math.abs(vx) + 1), hy = vy > 0 ? room / (vy + 200) : 0.2; h = Math.max(h, Math.min(hx, hy, 0.12)); }
      if (this.fans.length) for (const f of this.fans) { const dx = x - f.x, dy = y - f.y, al = dx * f.c + dy * f.s, sd = -dx * f.s + dy * f.c; if (al > 0 && al < 558 && Math.abs(sd) < 85) { if (h > 1 / 90) h = 1 / 90; const p = 2600 * (1.15 - 0.4 * al / 558) * h; vx += f.c * p; vy += f.s * p; } }
      x += vx * h; y += vy * h + G * h * h / 2; vy += G * h; t += h;
      if (x > W + 60) { E.code = 'far'; break; } if (x < -60 || y > this.L.H + 60) { E.code = 'lost'; break; } if (t > GOLF.flightMax) break;
      for (const p of this.pipes) if (piped < 2) for (let q = 0; q < 2; q++) {
        const mx = q ? p.x2 : p.x, my = q ? p.y2 : p.y, an = q ? p.a2 : p.a, c = Math.cos(an), s = Math.sin(an), out = (x - mx) * c + (y - my) * s, side = Math.abs(-(x - mx) * s + (y - my) * c);
        if (out < -24 || out > 26 || side > 42 || vx * c + vy * s > 40) continue;
        const sv = Math.min(1700, Math.max(520, Math.hypot(vx, vy) * 0.92)), oa = q ? p.a : p.a2; x = (q ? p.x : p.x2) + Math.cos(oa) * 28; y = (q ? p.y : p.y2) + Math.sin(oa) * 28; vx = Math.cos(oa) * sv; vy = Math.sin(oa) * sv; piped++; break;
      }
      if (y + R < 0) continue;
      { const i1 = x / C | 0, j1 = y / C | 0; if (x >= 0 && y >= 0 && i1 < this.w && j1 < this.h && this.busy[j1 * this.w + i1] === 0) continue; }
      const here = this.at(x, y); if (here === CUP && vy > -900) { E.code = 'cup'; break; } if (here === WATER) { E.code = 'water'; break; }
      if (here === SOFT && !soft) { soft = 1; vx *= 0.35; vy *= 0.5; } else if (here !== SOFT) soft = 0;
      let nx = 0, ny = 0, pad = false;
      if (y > sky - R - 14) for (let q = 0; q < 12; q++) { const d = DIRS[q], m = this.at(x + d[0] * R, y + d[1] * R); if (m === DIRT || m === HARD || m === PAD) { nx -= d[0]; ny -= d[1]; if (m === PAD) pad = true; } }
      if (nx === 0 && ny === 0) { if (this.hard(x, y)) { y -= 12; vy = Math.min(vy, 0); } continue; }
      let l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if (ny < -0.6 && !pad) {      // on the dirt the true slope is known better than the grid tells
        const gy = this.line(x); if (Math.abs(gy - y - R) < 26) { const s = (this.line(x + 16) - this.line(x - 16)) / 32; if (Math.abs(s) < 1.2) { l = Math.hypot(s, 1); nx = s / l; ny = -1 / l; } } else if (Math.abs(nx) < 0.3) { nx = 0; ny = -1; }
      }
      const vn = vx * nx + vy * ny; x += nx * 3; y += ny * 3; if (vn >= 0) continue; hits++;
      const tx = -ny, ty = nx, k0 = pad ? 1 : 1 - LOSS * Math.min(1, -vn / SPLAT), v0 = (vx * tx + vy * ty) * k0, slip = pad ? 0 : Math.min(Math.abs(v0) / 3, -FRIC * 1.25 * vn), vt = v0 - Math.sign(v0) * slip, up = -vn * (pad ? 1.05 : SPRING * (0.6 + 0.4 * k0));
      if (up < 70 && ny < -0.5) { const r = this.roll(x, y, vt * tx, E); if (r === 2) { x = E.x; y = E.y; vx = E.vx; vy = 0; continue; } return this.finish(E, far, t); }
      vx = vt * tx + up * nx; vy = vt * ty + up * ny; if (hits > 60) break;
    }
    if (E.code === 'rest') { const f = this.floor(x, y); E.x = x; E.y = f; if (f > 1e8) E.code = 'lost'; else if (f % C) E.code = 'water'; return this.finish(E, far, t); }
    E.x = x; E.y = y; E.t = t; return E;
  }
  finish(E, far, t) { E.t = t; if (E.code === 'rest' && E.x > far) E.code = 'far'; return E; }
  near(x, y) { for (let q = 0; q < 12; q += 1) if (this.hard(x + DIRS[q][0] * 17, y + DIRS[q][1] * 17)) return true; return this.hard(x, y); }
  /** Rolling, a cell at a time. 1: stopped (or in the water) and E says where; 2: over an edge, in the air again. */
  roll(x, y, v, E) {
    let f = this.floor(x, y), e = v * v, d = v >= 0 ? 1 : -1; E.code = 'rest';
    for (let k = 0; k < 420; k++) {
      const nx = x + d * C; if (nx < 0) { E.code = 'lost'; E.x = nx; E.y = f; return 1; } if (nx > this.L.W) { E.code = 'far'; E.x = nx; E.y = f; return 1; }
      const nf = this.floor(nx, f - 34); if (nf % C) { E.code = 'water'; E.x = nx; E.y = nf; return 1; }
      let dy = nf - f; const wall = dy < -24 || this.hard(nx + d * (R - 6), Math.min(f, nf) - R - 6);
      if (wall) { if (e < 90000) { E.x = x; E.y = f; return 1; } d = -d; e *= 0.1; continue; }
      if (dy > 24) { E.x = nx + d * 8; E.y = Math.min(f - R, nf - R - 2); E.vx = d * Math.max(110, Math.sqrt(e)); return 2; }
      const gy = this.line(x), dirt = Math.abs(gy - f) < 14, s = dirt ? this.line(nx) - gy : dy;
      const e2 = e + 2 * (G * ROLLG * s - DRAG * C) - 2 * DAMP * C * Math.sqrt(e);
      if (e2 <= 0) {      // stops here, unless the slope is steep enough to take it back
        if (-G * ROLLG * s > DRAG * C * 1.05 && e > 0) { d = -d; e = 1; continue; } if (G * ROLLG * s > DRAG * C) { e = 1; x = nx; f = nf; continue; }
        E.x = x; E.y = f; return 1;
      }
      x = nx; f = nf; e = e2;
    }
    E.x = x; E.y = f; return 1;
  }
}
const rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

const UPS = [0.2, 0.42, 0.65, 0.86, 1.08, 1.32].map((a) => a), NP = 15;
const SPEEDS = Array.from({ length: NP }, (_, i) => PHYS.minLaunch + (PHYS.maxLaunch - PHYS.minLaunch) * Math.pow(i / (NP - 1), 1.12));
const LIES = 26;
/** Everywhere a stroke can stop, and the strokes it takes from there. -> { ok, strokes, lies, stuck: [{x, y}], ms } */
export function plan(L, T = new Table(L)) {
  const key = (x, y) => Math.round(x / 90) * 64 + Math.round(y / 110), lies = [], ids = new Map();
  // every place a poo can come to rest is noted, LIES of them are looked at: by turns the one nearest the cup and the one most strokes end in
  const add = (x, y) => { const k = key(x, y); let i = ids.get(k); if (i === undefined) { i = lies.length; ids.set(k, i); lies.push({ x, y, to: null, v: 99, hits: 0, d: Math.abs(T.cx - x) + 0.7 * Math.abs(T.cy - y) }); } lies[i].hits++; return i; };
  const next = (q) => {
    let b = -1, m = -1e9;
    for (const l of lies) if (!l.to) { let near = 1e9; for (const o of lies) if (o.to) near = Math.min(near, Math.abs(o.x - l.x) + 2 * Math.abs(o.y - l.y)); const s = q % 2 ? -l.d - (near < 220 ? 3000 : 0) : l.hits * Math.min(1, near / 250); if (s > m) { m = s; b = lies.indexOf(l); } }
    return b;
  };
  add(L.tee.x, L.tee.y); let shots = 0;
  const HOLED = -1, SAME = -2, TEE = -3;
  for (let q = 0, i; q < LIES && (i = next(q)) >= 0; q++) {
    const l = lies[i], side = T.cx >= l.x ? 1 : -1; l.to = [];
    const steep = Math.abs(T.cx - l.x) < 500;
    for (const s of [side, -side]) {
      const main = s === side, ups = main ? UPS : [0.3, 1.1], row = [];
      for (let u = 0; u < ups.length; u++) {
        const line = [];
        for (let p = 0; p < NP; p += main ? 1 : 3) {
          if (main && !steep && p === 0) { line.push(SAME); continue; }
          const E = T.shoot(l.x, l.y, s > 0 ? -ups[u] : Math.PI + ups[u], SPEEDS[p]); shots++;
          let to; if (E.code === 'cup') to = HOLED; else if (E.code === 'far') to = TEE; else if (E.code !== 'rest') to = SAME; else to = add(E.x, E.y);
          line.push(to);
        }
        row.push(line);
      }
      l.to.push(row);
    }
  }
  // the ones not looked at count as the nearest that was
  const seen = lies.filter((l) => l.to), as = lies.map((l) => { if (l.to) return seen.indexOf(l); let b = 0, m = 1e9; seen.forEach((o, i) => { const d = Math.hypot(o.x - l.x, 3 * (o.y - l.y)); if (d < m) { m = d; b = i; } }); return b; });
  for (const l of seen) for (const row of l.to) for (const line of row) for (let i = 0; i < line.length; i++) if (line[i] >= 0) line[i] = as[line[i]];
  lies.length = 0; lies.push(...seen);
  // the strokes from every lie: a shot is worth the average of itself and its neighbours, because hands shake
  const val = (to, i) => (to === HOLED ? 0 : to === SAME ? lies[i].v : to === TEE ? lies[0].v : lies[to].v);
  for (let r = 0, moved = 1; r < 16 && moved > 0.01; r++) { moved = 0; for (let i = lies.length - 1; i >= 0; i--) {
    let best = 98;
    for (const row of lies[i].to) for (let u = 0; u < row.length; u++) {
      const line = row[u];
      for (let p = 0; p < line.length; p++) {
        let s = 0, w = 0; for (let du = -1; du <= 1; du++) { const l2 = row[u + du]; if (!l2) continue; for (let dp = -1; dp <= 1; dp++) { const to = l2[p + dp]; if (to === undefined) continue; const k = du ? (dp ? 0 : 0.35) : dp ? 0.75 : 1; if (!k) continue; s += k * val(to, i); w += k; } }
        if (s / w < best) best = s / w;
      }
    }
    if (best + 1 < lies[i].v) { moved = Math.max(moved, lies[i].v - best - 1); lies[i].v = best + 1; }
  } }
  const stuck = lies.filter((l) => l.v > 14).map((l) => ({ x: l.x, y: l.y }));
  return { ok: !stuck.length, strokes: lies[0].v, lies, stuck, shots, moves: T.moves };
}
