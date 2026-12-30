// One player's well: bites that follow their ids, the falling pair, the tank and its nozzle, what pours out of it.
// Inside, x is in columns (0.5 = the middle of the first) and y in rows, up from the floor (0.5 = the middle of row 0).
import { BOARD, CELL, FOOD_IDS } from '../core/catalog.js';
import { Liquid } from './liquid.js';
import { clamp, num, mix, ease, rgb, shade, pooOf, FOODC, DROP, PUFF, TAU } from './parts.js';

const C = BOARD.cols, FOODN = FOOD_IDS.map((f) => `food.${f}`), POPN = FOOD_IDS.map((f) => `food.${f}.pop`), LINKN = FOOD_IDS.map((f) => `link.${f}`);
const isFood = (v) => v >= 1 && v <= FOOD_IDS.length, DIRX = [0, 1, 0, -1], DIRY = [1, 0, -1, 0], G = 95;

export class Well {
  constructor(p, stage, friend, foe) {
    this.p = p; this.st = stage; this.friend = friend; this.setSender(foe);
    this.liquid = new Liquid(this.color); this.liquid.onLand = (x, y, v) => this.splat(x, y, v);
    this.byId = new Map(); this.list = []; this.spare = []; this.grid = new Array(C * (BOARD.rows + BOARD.hidden)).fill(null); this.tick = 0;
    this.pair = { ida: 0, x: 0, y: 0, a: 0, on: false }; this.fast = false; this.g = G;
    this.ox = 0; this.oy = 0; this.shake = 0; this.danger = 0; this.tank = 0; this.tankV = 0; this.nx = C / 2; this.nv = 0; this.mouth = 0;
    this.pour = { t: 9, time: 1, wet: false, cols: new Float32Array(C), total: 0, emit: 0, n: 0, from: -1, dir: 1, sweeps: 1 }; this.skinId = 0; this.dead = 0; this.orbit = []; for (let i = 0; i < 14; i++) this.orbit.push({ a: 0, r: 0, t: 9, k: 1 });
    this.layout();
  }
  setSender(foe) { this.foe = foe; this.color = pooOf(foe); this.tint = shade(this.color, 0.42); if (this.liquid) for (let i = 0; i < 3; i++) this.liquid.fluid.color[i] = this.color[i]; }
  layout() { const L = this.st.layout.wells[this.p]; this.L = L; this.u = L.cell / 64; }
  X(x) { return this.L.x + x * this.L.cell + this.ox; }
  Y(y) { return this.L.y + this.L.h - y * this.L.cell + this.oy; }

  /* ---------------------------------------------------------------- pieces */
  piece(id) {
    let q = this.byId.get(id); if (q) return q;
    q = this.spare.pop() || {}; q.id = id; q.v = 0; q.x = q.y = q.tx = q.ty = 0; q.vy = 0; q.g = 0; q.wait = 0; q.sq = 0; q.sv = 0; q.pop = -1; q.gone = false; q.leave = false; q.seen = 0; q.lr = 0; q.lu = 0; q.shake = 0; q.born = 1; q.bounce = false; q.held = false; q.tint = 0; q.fresh = true; q.lean = 0; q.a = 0; q.tw = this.st.R.next(); q.still = 0;
    this.byId.set(id, q); this.list.push(q); return q;
  }
  sync(board) {
    const cells = board.cells, ids = board.ids, n = ++this.tick, grid = this.grid; grid.fill(null); if (!cells) return; let order = 0;
    for (let i = 0; i < grid.length && i < cells.length; i++) {
      const v = cells[i]; if (!v) continue; const id = ids && ids[i] ? ids[i] : -1 - i, q = this.piece(id), c = i % C, r = (i / C) | 0; grid[i] = q; q.seen = n; q.tx = c + 0.5; q.ty = r + 0.5;
      if (q.v !== v) { q.v = v; if (!isFood(v)) q.tint = v === CELL.crust ? this.tint : 0;      // (the cube comes brown)
        }
      if (q.held) { q.held = false; q.vy = this.fast ? -75 : -3; }
      if (q.fresh) {
        q.fresh = false; q.x = q.tx; q.y = q.ty; const P = this.pour;
        if (!isFood(v) && P.t < 0.1 && !P.wet && this.skinId !== id) { q.order = id; q.y = 13.4; q.x = q.tx; q.wait = -1; order++; } else if (!isFood(v)) q.born = this.skinId === id ? 0.6 : 0.3;
      }
    }
    if (order) { let k = 0; for (const q of [...this.list].sort((a, b) => a.id - b.id)) if (q.wait === -1) { const d = q.y - q.ty; q.wait = 0.05 * k++ + 0.05; q.g = Math.max(20, 2 * d / (0.29 * 0.29)); q.bounce = true; q.vy = 0; } this.pour.n = k; }
    const pr = board.pair, P = this.pair;
    if (pr) {
      const row = num(pr.row), col = num(pr.col);
      if (P.ida !== pr.ida || !P.on) { P.ida = pr.ida; P.on = true; P.x = col + 0.5; P.y = row + 1.3; P.a = (pr.rot & 3) * TAU / 4; }
      const a = this.piece(pr.ida || -900), b = this.piece(pr.idb || -901); a.v = pr.a; b.v = pr.b; a.seen = b.seen = n; a.held = b.held = true; a.fresh = b.fresh = false;
    } else P.on = false;
    for (const q of this.list) if (q.seen !== n && !q.gone && !q.leave) { if (q.pop >= 0) this.pop(q); else if (this.sweeping) { q.leave = true; q.held = false /* a pair still in the winner's hand is let go: held, it would never fall and never leave */; q.vy = this.st.R.range(-2, 3); } else { if (!isFood(q.v)) this.crumble(q); q.gone = true; } }
    let k = 0; for (const q of this.list) if (q.gone && q.seen !== n) { this.byId.delete(q.id); this.spare.push(q); } else this.list[k++] = q; this.list.length = k;
  }
  /** The bite bursts. */
  pop(q) {
    if (q.gone) return; q.gone = true; const f = this.st.fx, x = this.X(q.x), y = this.Y(q.y), c = FOODC[q.v] || this.tint;
    f.burst(DROP, x, y, 7, 420, 0.55, 0.95, 0.25, c, 1300, 0.5, 1, 90, this.u); f.part('spark.1', x, y, 0, 0, 0.28, 0.5 * this.u, 1.5 * this.u, c, 0, 0, 0.8).av = 0; if (this.chain > 1) f.burst(SPARK, x, y, 1 + Math.min(3, this.chain), 520, 0.6, 0.8, 0.3, 0xffe28a, 500, 1.2, 1, 60, this.u);
  }
  crumble(q) { const x = this.X(q.x), y = this.Y(q.y), f = this.st.fx; f.burst(DROP, x, y, 8, 330, 0.6, 0.9, 0.4, q.tint || this.tint, 1500, 0.3, 1, 90, this.u); f.burst(PUFF, x, y, 4, 120, 0.5, 0.45, 1, 0xe9ddc6, -40, 3, 0.6, 0, this.u); }
  splat(x, y, v) {
    const f = this.st.fx, R = f.R; if (R.next() < 0.45) { const u = this.u; for (let i = 0; i < 2; i++) f.part(DROP[i], this.X(x), this.Y(y) - 4 * u, R.range(-190, 190) * u, -R.range(80, 330) * u, R.range(0.3, 0.6), R.range(0.35, 0.8) * u, 0.2 * u, rgb(this.color), 1300 * u, 0.2, 1, 3); }
    this.shake = Math.min(3, this.shake + 0.5);
  }

  /* ---------------------------------------------------------------- what the rules say happened */
  handle(e) {
    const f = this.st.fx, u = this.u;
    switch (e.type) {
      case 'drop': this.fast = true; break;
      case 'lock': this.locked = 0.25; break;
      case 'fall': { let d = 0; for (const m of e.moves || []) d = Math.max(d, num(m.from) - num(m.to)); const t = Math.max(0.08, num(e.time, 0.3) * 0.94); this.g = Math.max(this.fast ? 160 : 40, 2 * d / (t * t)); break; }
      case 'digest': {
        const step = num(e.step, 1); this.chain = step; let i = 0, n = 0; for (const g of e.groups || []) for (const c of g.cells || []) { const q = this.byId.get(c.id); n++; if (q) q.pop = -0.012 * Math.min(8, i++); }
        const x = this.X(num(e.col, 2.5) + 0.5), y = this.Y(num(e.row, 4) + 0.5); f.part('spark.1', x, y, 0, 0, 0.45, 0.8 * u, (3 + step) * u, 0xffffff, 0, 0, 0.7).av = 0;
        if (step > 1) { f.text(clamp(x, this.L.x + 90 * u, this.L.x + this.L.w - 90 * u), y - 30 * u, `${step} chain!`, 'chain', this.p, (52 + 14 * Math.min(step, 7)) * mix(0.75, 1, u), 1.1 + 0.08 * step); f.burst(SPARK, x, y, 4 + step * 3, 560 + 60 * step, 0.8, 0.9, 0.3, 0xffd24a, 300, 1.6, 1, 0, u); this.shake = Math.min(9, 2 + step * 1.6); }
        else if (n > 5) f.text(x, y - 20 * u, `${n} at once!`, 'chain', this.p, 46 * mix(0.75, 1, u), 0.9);
        break;
      }
      case 'hit': { const q = this.byId.get(e.id); if (q) { q.shake = 0.3; q.sq = 0.16; if (e.gone && !q.gone) { q.gone = true; this.crumble(q); } else f.burst(DROP, this.X(q.x), this.Y(q.y), 4, 260, 0.4, 0.6, 0.2, q.tint || this.tint, 1300, 0.3, 1, 60, u); } break; }
      case 'pour': {
        const P = this.pour, src = e.from; if (src && src !== this.foe) this.setSender(src); P.t = 0; P.time = Math.max(0.25, num(e.time, 0.6)); P.wet = (e.kind || 'wet') === 'wet'; P.total = 0; P.emit = 0; P.n = 0; for (let c = 0; c < C; c++) P.total += P.cols[c] = num(e.cols && e.cols[c]); if (!P.total) { P.total = 1; P.cols[2] = 1; }
        P.from = this.nx > C / 2 ? 1 : 0; let used = 0; for (let c = 0; c < C; c++) used += P.cols[c] > 0; P.sweeps = used >= 5 ? 2 : 1; if (P.wet) this.liquid.hold = 0.36; this.shake = Math.max(this.shake, 2 + Math.min(5, P.total * 0.2)); break;
      }
      case 'land': { const q = this.byId.get(e.id); f.burst(PUFF, this.X(num(e.col) + 0.5), this.Y(num(e.row)), 3, 150, 0.4, 0.3, 0.8, 0xe9ddc6, -30, 3, 0.6, 0, u); this.shake = Math.min(7, this.shake + (e.kind === 'cube' ? 3 : 1.6)); if (q && q.bounce && q.y > q.ty + 1) { q.y = q.ty + 1; } break; }
      case 'splash': { const x = num(e.col) + 0.5; this.liquid.hit(x, this.fast ? 10 : 6, 3.4); const y = this.liquid.surface(x); f.burst(DROP, this.X(x), this.Y(y < 0 ? num(e.row) + 1 : y), this.fast ? 12 : 7, 300, 0.55, 0.8, 0.25, rgb(this.color), 1300, 0.3, 1, 250, u, 3); break; }
      case 'skin': this.skinId = e.id; f.burst(PUFF, this.X(num(e.col) + 0.5), this.Y(num(e.row) + 0.8), 3, 60, 0.6, 0.3, 0.8, 0xe9ddc6, -60, 2, 0.5, 20, u); break;
      case 'flush': {
        this.liquid.flush(num(e.col, 2.5), num(e.units, 4)); const n = clamp(6 + num(e.units) * 0.6, 6, 14) | 0; for (let i = 0; i < this.orbit.length; i++) { const o = this.orbit[i]; o.t = i < n ? -0.02 * i : 9; o.a = i / n * TAU * 2; o.r = this.st.R.range(1.1, 2.1); o.k = this.st.R.range(0.5, 1); }
        f.text(this.X(num(e.col, 2.5) + 0.5), this.Y(num(e.row, 2) + 2), 'Flush!', 'flush', this.p, 54 * mix(0.75, 1, u), 1); break;
      }
      case 'dead': this.dead = 0.001; this.shake = 14; break;
    }
  }
  /** Units on their way from (x, y) on the sheet: main uses it for what a clear sends. Where the tank takes them in. */
  inlet() { const t = this.st.layout.tanks[this.p]; return t; }
  newRound() { this.sweeping = 0.7; this.dead = 0; this.fast = false; this.pour.t = 9; this.liquid.bn = 0; this.chain = 0; for (const o of this.orbit) o.t = 9; }

  /* ---------------------------------------------------------------- a step */
  step(board, dt) {
    const b = board || EMPTY, R = this.st.R, P = this.pair, t = this.st.time; if (this.sweeping > 0) this.sweeping = Math.max(0, this.sweeping - dt); else this.sweeping = 0;
    this.sync(b); this.danger += (clamp(num(b.danger), 0, 1) - this.danger) * Math.min(1, dt * 4); if (this.dead) this.dead += dt;
    this.shake *= Math.exp(-dt * 7); if (this.shake < 0.05) this.shake = 0; this.ox = Math.sin(t * 71) * this.shake * this.u * 1.4; this.oy = Math.sin(t * 83 + 1) * this.shake * this.u;
    const pr = b.pair;
    if (pr && P.on) {
      this.fast = false; const row = num(pr.row) + 0.5, col = num(pr.col) + 0.5, want = (pr.rot & 3) * TAU / 4; P.x += (col - P.x) * (1 - Math.exp(-dt * 30)); P.y += (row - P.y) * (1 - Math.exp(-dt * 38)); let d = (want - P.a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; P.a += d * (1 - Math.exp(-dt * 24));
      const a = this.byId.get(pr.ida || -900), c = this.byId.get(pr.idb || -901), lean = clamp((col - P.x) * 0.5, -0.3, 0.3), rest = num(pr.lockT); if (a) { a.x = P.x; a.y = P.y; a.lean = lean; a.sq += (rest * 0.10 - a.sq) * dt * 12; a.vy = 0; } if (c) { c.x = P.x + Math.sin(P.a); c.y = P.y + Math.cos(P.a); c.lean = lean; c.sq += (rest * 0.10 - c.sq) * dt * 12; c.vy = 0; }
    }
    for (const q of this.list) {
      if (q.pop > -1 && q.pop !== -1) { q.pop += dt; if (q.pop > 0.6) this.pop(q); }
      if (q.shake > 0) q.shake -= dt; if (q.born < 1) q.born = Math.min(1, q.born + dt * 2.5);
      if (q.held) continue; q.lean *= Math.exp(-dt * 12);
      q.sv += (-420 * q.sq - 17 * q.sv) * dt; q.sq += q.sv * dt;
      if (q.leave) { q.vy -= 60 * dt; q.y += q.vy * dt; if (q.y < -1.5) q.gone = true; continue; }
      if (q.wait > 0) { q.wait -= dt; continue; }
      if (Math.abs(q.tx - q.x) > 0.001) q.x += (q.tx - q.x) * (1 - Math.exp(-dt * 26)); else q.x = q.tx;
      if (q.y > q.ty) {
        q.still = 0; q.vy -= (q.g || this.g) * dt; if (this.fast && q.vy > -40 && !q.g) q.vy = -40; q.y += q.vy * dt;
        if (q.y <= q.ty) { q.y = q.ty; const v = -q.vy; q.sv += Math.min(9, v * 0.22); if (q.bounce && v > 8) { q.bounce = false; q.vy = Math.min(9, v * 0.16); q.y += 0.001; q.g = 75; } else { q.vy = 0; q.g = 0; if (v > 30) { this.shake = Math.min(6, this.shake + 1.4); this.st.fx.burst(PUFF, this.X(q.x), this.Y(q.y - 0.5), 2, 130, 0.35, 0.25, 0.6, 0xe9ddc6, 0, 3, 0.5, 0, this.u); } const under = this.grid[((q.ty | 0) - 1) * C + (q.tx | 0)]; if (under && !under.held) under.sv += Math.min(5, v * 0.1); } }
      } else if (q.y < q.ty) { q.y = Math.min(q.ty, q.y + dt * 14); q.vy = 0; } else q.still += dt;
    }
    if (!pr && this.locked > 0) { this.locked -= dt; if (this.locked <= 0) this.fast = false; }
    this.links(dt); this.nozzle(b, dt, R);
    const l = this.L, F = this.liquid.fluid; F.x = l.x + this.ox; F.y = l.y - l.cell + this.oy; F.w = l.w; F.h = l.h + l.cell; this.liquid.step(b, dt);
    for (const o of this.orbit) if (o.t < 1) { o.t += dt * 1.15; o.a += dt * (7 + o.t * 16); }
  }
  links(dt) {
    const g = this.grid, up = 1 - Math.exp(-dt * 14);
    for (let i = 0; i < g.length; i++) {
      const q = g[i]; if (!q || q.held) continue; const r = i % C < C - 1 ? g[i + 1] : null, a = i + C < g.length ? g[i + C] : null, ok = (o) => o && o.v === q.v && isFood(q.v) && !o.held && Math.abs(q.y - q.ty) < 0.12 && Math.abs(o.y - o.ty) < 0.12 && !o.gone && !q.gone;
      q.lr += ((ok(r) ? 1 : 0) - q.lr) * (ok(r) ? up : 1); q.lu += ((ok(a) ? 1 : 0) - q.lu) * (ok(a) ? up : 1);
    }
  }
  nozzle(b, dt, R) {
    const P = this.pour, tank = Math.max(0, num(b.tank)), was = this.tank; this.tank += (tank - this.tank) * (1 - Math.exp(-dt * (tank > this.tank ? 5 : 9))); this.tankV = tank > was + 0.5 ? Math.min(1, this.tankV + dt * 6) : this.tankV * Math.exp(-dt * 5);
    let to = num(b.aim, -1) >= 0 ? b.aim + 0.5 : tank > 0 ? C / 2 + Math.sin(this.st.time * 1.7) * 1.9 : C / 2;
    if (P.t < P.time) {
      let u = clamp(P.t / P.time, 0, 1) * P.sweeps; u = P.sweeps > 1 && u > 1 ? 2 - u : u; if (P.from) u = 1 - u; let s = u * P.total, c = 0; while (c < C - 1 && s > P.cols[c]) s -= P.cols[c++]; to = c + clamp(P.cols[c] ? s / P.cols[c] : 0.5, 0.15, 0.85); this.nx += (to - this.nx) * (1 - Math.exp(-dt * 30));
      if (P.wet) { const rate = clamp(P.total / P.time * 2.2, 60, 150), r = clamp(0.13 + P.total / P.time * 0.0035, 0.16, 0.30); P.emit += rate * dt; while (P.emit > 1) { P.emit--; this.liquid.drop(clamp(this.nx, 0.25, C - 0.25) + R.range(-0.05, 0.05), 12.86 - P.emit * 0.1, R.range(-0.5, 0.5), 14, r * R.range(0.85, 1.15)); } }
      this.mouth = 1;
    } else { this.nx += (to - this.nx) * (1 - Math.exp(-dt * 9)); this.mouth *= Math.exp(-dt * 6); }
    P.t += dt;
  }

  /* ---------------------------------------------------------------- the draw list */
  draw(D, board) {
    const b = board || EMPTY, L = this.L, u = this.u, t = this.st.time, cx = L.x + L.w / 2 + this.ox, danger = this.danger, beat = danger > 0.45 ? (0.5 + 0.5 * Math.sin(t * (5 + danger * 7))) * (danger - 0.35) * 1.5 : 0, red = beat > 0.02 ? shade([255, 70, 60], 1 - clamp(beat, 0, 1)) : 0;
    let o = D.add('well.back', cx, L.y + L.h / 2 + this.oy, 0, 0, u); if (red) o.tint = shade([255, 90, 80], 1 - clamp(beat * 0.7, 0, 1));
    for (let s = -1; s <= 1; s += 2) { o = D.add('well.wall', cx + s * (L.w / 2 + 18 * u), L.y + L.h / 2 - 8 * u + this.oy, 0, 3, u, -s); o.tint = red; o.glow = clamp(beat * 0.5, 0, 0.6); }
    D.add('well.floor', cx, L.y + L.h - 2 * u + this.oy, 0, 3, u); D.add('well.rim', cx, L.y - 4 * u + this.oy, 0, 3, u);
    this.drawTank(D, cx, u, t);

    const pr = b.pair;
    if (pr && pr.land && !this.dead) for (let i = 0; i < 2; i++) { const c = pr.land[i], v = i ? pr.b : pr.a; if (!c || c[1] + 0.5 > (i ? this.pair.y + Math.cos(this.pair.a) : this.pair.y) - 0.4) continue; o = D.add('ghost', this.X(c[0] + 0.5), this.Y(c[1] + 0.5), 0, b.wet && b.wet[c[0]] ? 3 : 1, u * (1 + 0.04 * Math.sin(t * 6))); o.tint = FOODC[v] || 0; o.al = 0.75; }
    const g = this.grid, cell = L.cell;
    for (let i = 0; i < g.length; i++) {
      const q = g[i]; if (!q || q.gone) continue;
      if (q.lr > 0.05) { const r = g[i + 1]; if (r) this.link(D, q, r, q.lr, u); } if (q.lu > 0.05) { const a = g[i + C]; if (a) this.link(D, q, a, q.lu, u); }
    }
    if (pr && isFood(pr.a) && pr.a === pr.b) { const a = this.byId.get(pr.ida || -900), c = this.byId.get(pr.idb || -901); if (a && c) this.link(D, a, c, 1, u); }
    for (const q of this.list) {
      if (q.gone || (q.wait > 0 && !q.held)) continue; const food = isFood(q.v); let x = this.X(q.x), y = this.Y(q.y), k = u, name, a = q.lean, high = clamp((q.y - 6) / 5, 0, 1), tr = (q.held ? 0 : danger > 0.4 ? (danger - 0.4) * 2.6 * (0.35 + high) : 0) + (this.dead && !q.leave ? 2.5 : 0) + (q.shake > 0 ? q.shake * 12 : 0);
      if (tr) { x += Math.sin(t * 47 + q.tw * 40) * tr * u; y += Math.sin(t * 53 + q.tw * 90) * tr * 0.6 * u; }
      if (food) {
        name = FOODN[q.v - 1]; const i = q.v - 1;
        if (q.pop > 0) { const e = clamp(q.pop / 0.4, 0, 1); name = POPN[i]; k *= 1 + 0.28 * e * e + 0.05 * Math.sin(q.pop * 60) * e; a += Math.sin(q.pop * 48) * 0.08 * e; }
        else if (this.dead && !q.leave) name = POPN[i]; else if (danger > 0.55 && !q.held && (t * 0.45 + q.tw * 7) % 1 < 0.10 + 0.2 * high * danger) { name = POPN[i]; k *= 0.94; }
        // touching ones lean together, and one that has company leans into it
        if (q.still > 0 && !q.held) { const c = q.tx | 0, r = q.ty | 0, l = c > 0 ? g[r * C + c - 1] : null, d = r > 0 ? g[(r - 1) * C + c] : null; x += (q.lr - (l ? l.lr : 0)) * 1.8 * u; y -= (q.lu - (d ? d.lu : 0)) * 1.4 * u; }
      } else { name = q.v === CELL.crust ? 'crust' : q.v === CELL.cube ? 'cube' : 'cube.cracked'; if (q.g && q.y > q.ty + 0.2) a += q.vy * 0.02 * (q.tw > 0.5 ? 1 : -1); }
      const sq = clamp(q.sq, -0.22, 0.34); o = D.add(name, x, y + sq * cell * 0.34, a, 1, k * (0.8 + 0.2 * q.born)); o.kx = 1 + sq * 0.7; o.ky = 1 - sq; o.al = q.leave ? clamp(1 + q.y * 0.8, 0, 1) : clamp(q.born * 1.6, 0, 1); if (!food) o.tint = q.tint; if (q.pop > 0) o.glow = 0.55 * ease(q.pop / 0.35);
    }
    // the crust that is coming, seen through the liquid
    const dry = b.dry, wet = b.wet; if (dry && wet && b.h) for (let c = 0; c < C; c++) if (dry[c] > 0.45 && wet[c] >= BOARD.unit * 0.9) { o = D.add('crust', this.X(c + 0.5), this.Y(b.h[c] + 0.5), 0, 3, u * (0.86 + 0.1 * dry[c])); o.tint = this.tint; o.al = clamp((dry[c] - 0.45) * 1.25, 0, 0.7); o.dmg = 0.5; }
    for (const s of this.orbit) if (s.t > 0 && s.t < 1) { const W = this.liquid.whirl, r = s.r * (1 - s.t) * (1 - s.t * 0.3), x = W.at / 8 + Math.cos(s.a) * r; if (x < 0.1 || x > C - 0.1) continue; const y = Math.max(this.liquid.base[clamp(x | 0, 0, C - 1)] + 0.1, this.liquid.surface(x)); o = D.add(DROP[0], this.X(x), this.Y(y + 0.05 + Math.sin(s.a) * r * 0.16), s.a, 4, s.k * u); o.tint = shade(this.color, 0.35); o.al = clamp((1 - s.t) * 4, 0, 1); }
  }
  link(D, a, b, on, u) { const o = D.add(LINKN[a.v - 1] || LINKN[0], (this.X(a.x) + this.X(b.x)) / 2, (this.Y(a.y) + this.Y(b.y)) / 2, Math.atan2(this.Y(b.y) - this.Y(a.y), this.X(b.x) - this.X(a.x)), 1, u * (0.6 + 0.4 * on)); if (a.pop > 0) { o.k *= 1 + 0.25 * clamp(a.pop / 0.4, 0, 1); o.glow = 0.5 * ease(a.pop / 0.35); } }
  drawTank(D, cx, u, t) {
    const T = this.st.layout.tanks[this.p], k = T.k, full = 1 - Math.exp(-this.tank / 20), big = this.tank > 14 ? Math.min(1, (this.tank - 14) / 30) : 0, tx = T.x + T.w / 2 + this.ox + Math.sin(t * 39) * big * 1.6 * u, ty = T.y + T.h / 2 + this.oy, pulse = 1 + this.tankV * 0.06 + big * 0.025 * Math.sin(t * 9);
    let o = D.add('tank', tx, ty, 0, 2, k * pulse); o.glow = big * 0.25;
    if (this.tank > 0.15) {
      const w = 240 * k * pulse, h = 46 * k * pulse, lv = Math.max(5 * k, h * full), y = ty + h / 2 - lv / 2, x0 = tx - w / 2 + lv / 2 + 3 * k, x1 = tx + w / 2 - lv / 2 - 3 * k, sl = Math.sin(t * 3.1) * (1 - full) * 2.5 * k; this.st.fx.band(x0, y + sl, x1, y - sl, lv, rgb(this.color), 2);
      for (let i = 0; i < 3; i++) { const e = (t * 0.45 + i * 0.37) % 1; o = D.add('drop.0', tx + Math.sin(i * 2.4 + t * 0.6) * w * 0.38, ty + h / 2 - lv * e, 0, 3, 0.45 * k * (1 - e * 0.4)); o.tint = shade(this.color, 0.3); o.al = Math.min(1, lv / h * 2) * (1 - e) * 0.8; }
    }
    const nx = this.X(clamp(this.nx, 0.35, C - 0.35)), m = this.mouth, y = this.L.mouth + this.oy; o = D.add('nozzle', nx, y, clamp(this.nv, -0.2, 0.2), 3, u * 0.8 * (1 + 0.12 * m * (0.6 + 0.4 * Math.sin(t * 50)))); o.kx = 1 + 0.12 * m; o.ky = 1 - 0.06 * m;
    if (this.tank > 0.5 && m < 0.1) { const e = (t * (0.5 + big)) % 1; o = D.add('drop.0', nx, y + (e < 0.7 ? 4 * e * u : (e - 0.7) ** 2 * 900 * u), Math.PI / 2, 3, u * Math.min(1, e * 1.6) * 0.7); o.tint = rgb(this.color); o.al = e > 0.9 ? (1 - e) * 10 : 1; }
  }
}
const SPARK = ['spark.0', 'spark.0', 'spark.1'];
const EMPTY = { cells: null, ids: null, h: new Uint8Array(C), wet: new Uint16Array(C), dry: new Float32Array(C), tank: 0, aim: -1, pair: null, danger: 0 };
