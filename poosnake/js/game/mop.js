// The mop: a bell, three seconds, and a wave of water from one wall to the opposite one. It takes everything with it that no earlier wave has left behind, and
// heaps it against the far wall as a bank that stays. state: { phase: '' | 'warn' | 'wave', side, t, pos, next, load (per line), cx, cy }.
//   side: the wall it comes FROM: 0 left, 1 top, 2 right, 3 bottom
import { TUNE as T, CELL, WHO } from '../core/catalog.js';
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createMop(run, every, visitors) {
  const F = run.field, P = run.P, rng = run.rng, st = { phase: '', side: 0, t: 0, pos: 0, from: 0, to: 0, speed: 0, next: 0, load: new Float32Array(Math.max(F.cols, F.rows)), total: 0, cx: 0, cy: 0, dx: 1, dy: 0, since: 0, taken: 0 }, deep = new Float32Array(st.load.length);
  let look = 0, done = 0, sides = [];
  const wait = () => (every >= 0 ? (every || 1e9) : Math.max(P.least, P.mop - P.sooner * done));
  function warn() { if (st.phase) return; if (!sides.length) { sides = rng.shuffle([0, 1, 2, 3]); if (sides[3] === st.side && done) sides.reverse(); } st.side = sides.pop(); st.phase = 'warn'; st.t = 0; st.dx = DX[st.side]; st.dy = DY[st.side]; run.emit('bell', { side: st.side }); }
  function roll() {
    const r = run.room, s = st.side; st.phase = 'wave'; st.t = 0; st.load.fill(0); st.total = 0; st.from = s === 0 ? r.x0 : s === 1 ? r.y0 : s === 2 ? r.x1 : r.y1; st.to = s === 0 ? r.x1 : s === 1 ? r.y1 : s === 2 ? r.x0 : r.y0; st.pos = st.from; st.speed = Math.abs(st.to - st.from) / T.cross; st.taken = s === 0 || s === 1 ? 0 : s === 2 ? F.cols * CELL : F.rows * CELL; st.cx = st.dx * st.speed * 0.42; st.cy = st.dy * st.speed * 0.42; run.emit('wave', { side: s });
  }
  /** everything in one line of cells across the way of the wave */
  function take(k) {
    const r = run.room, flat = st.dx !== 0, a = 0, b = flat ? F.rows : F.cols; void r; if (k < 0 || k >= (flat ? F.cols : F.rows)) return;
    for (let j = a; j < b; j++) { const x = flat ? k : j, y = flat ? j : k, i = y * F.cols + x; if (F.hard[i]) continue; const v = F.paper[i] ? F.amt[i] * 0.4 + 60 : F.amt[i]; if (v || F.burn[i]) { st.load[j] += v / 255; st.total += v / 255; F.amt[i] = F.wet[i] = F.paper[i] = F.burn[i] = 0; F.mark(x, y); } }
  }
  function bank() {
    const r = run.room, flat = st.dx !== 0, a = 0, b = flat ? F.rows : F.cols, span = (flat ? r.x1 - r.x0 : r.y1 - r.y0) / CELL, most = span * T.bank.most, base = (flat ? T.bank.x : T.bank.y) / CELL; let sum = 0, all = 0, ph = rng() * 9;
    for (let j = a; j < b; j++) { let s = 0, m = 0; for (let k = -9; k < 10; k++) { const q = j + k; if (q < a || q >= b) continue; const w = 10 - Math.abs(k); s += st.load[q] * w; m += w; } deep[j] = clamp(base + s / m * T.bank.pack, base, most); sum += deep[j]; }
    const mean = sum / Math.max(1, b - a);
    for (let j = a; j < b; j++) {
      const d = clamp(deep[j] * 0.6 + mean * 0.4 + 1.1 * Math.sin(j * 0.33 + ph) + 0.8 * Math.sin(j * 0.77 + ph * 2), 3, most + 2), n = Math.round(d), edge = Math.round(st.to / CELL), sg = st.dx + st.dy;
      for (let k = -12; k <= n; k++) { const c = sg > 0 ? edge - 1 - k : edge + k, x = flat ? c : j, y = flat ? j : c; if (x < 0 || y < 0 || x >= F.cols || y >= F.rows) continue; const i = y * F.cols + x; if (k < 0 && F.hard[i]) continue; const v = k === n ? 60 : 150 + 60 * Math.sin(j * 0.6 + ph) * Math.sin(c * 0.55) + 40 * Math.min(1, (n - k) / 4); F.amt[i] = Math.max(F.amt[i], clamp(v, k === n ? 0 : 100, 255)); F.wet[i] = 255; F.paper[i] = F.burn[i] = 0; if (k < n) { F.hard[i] = 1; F.who[i] = WHO.bank; } F.mark(x, y); }
      all = Math.max(all, n);
    }
    // the room ends where the bank does, on the whole
    const inn = (mean + 1) * CELL; if (st.side === 0) r.x1 -= inn; else if (st.side === 1) r.y1 -= inn; else if (st.side === 2) r.x0 += inn; else r.y0 += inn;
    for (const f of run.friends) { if (f.state !== 'go') continue; let k = 0; while (F.touch(f.x, f.y, T.feet + 9) && k++ < 80) { f.x -= st.dx * 6; f.y -= st.dy * 6; } f.x = clamp(f.x, T.feet + 2, run.w - T.feet - 2); f.y = clamp(f.y, T.feet + 2, run.h - T.feet - 2); f.grace = Math.max(f.grace, 1.1); f.stats.waves++; run.survived(f); }
    for (let i = run.food.length - 1; i >= 0; i--) if (F.touch(run.food[i].x, run.food[i].y, 20)) run.food.splice(i, 1);
    done++; run.state.waves++; run.emit('banked', { side: st.side, total: st.total, deep: mean * CELL }); st.phase = ''; st.t = 0; st.since = 0; st.next = wait(); visitors.waved();
  }
  run.survived = (f) => { f.score += T.wave * (f.prunes > 0 ? 2 : 1); run.state.score = run.friends[0].score; run.emit('points', { p: f.p, v: T.wave, x: f.x, y: f.y, say: 'Washed!' }); };
  return {
    state: st, call() { st.next = 0; },
    reset() { st.phase = ''; st.t = 0; st.since = 0; done = 0; sides = []; st.next = wait(); look = 0; },
    step(dt) {
      st.t += dt; if (!st.phase) { if (run.state.phase !== 'play') return; st.since += dt; st.next -= dt; if ((look -= dt) <= 0) { look = 0.5; st.cover = F.cover(run.room); if (every !== 0 && st.since > 9 && st.cover > T.full) st.next = 0; } if (st.next <= 0) { st.coverAt = F.cover(run.room); warn(); } return; }
      if (st.phase === 'warn') { if (st.t >= T.warn) roll(); return; }
      st.pos += (st.dx + st.dy) * st.speed * dt; const sg = st.dx + st.dy; while ((st.pos - st.taken) * sg > 0 && (st.to - st.taken) * sg > 0) { take(sg > 0 ? (st.taken / CELL) | 0 : Math.ceil(st.taken / CELL) - 1); st.taken += CELL * sg; }
      for (const f of run.friends) { const q = (st.dx ? f.x : f.y), d = (st.pos - q) * sg; if (f.state === 'go' && d > -18 && d < 60 && f.waved !== done) { f.waved = done; f.carry = T.carry; f.holding = false; f.hold = 0; f.skid = 0; f.grace = Math.max(f.grace, T.carry + 0.5); run.emit('carried', { p: f.p, x: f.x, y: f.y }); } }
      visitors.wave(st); if ((st.to - st.pos) * sg <= 0) bank();
    },
  };
}
