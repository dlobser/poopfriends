// The poop in the air. It decides nothing: the rules (js/game/bout.js) have already said what hit whom and by how much; this makes it look so.
// A few hundred round bits with a place, a speed and a size. One that lands leaves a stain on floor, wall or fighter and is gone. No memory is made while it runs.
import { createRng } from '../core/rng.js';
import { ROOM, MOVES } from '../core/catalog.js';
export const MAX = 760, GOO = 0, PUFF = 1, DUST = 2;
const G = 1500, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createBits({ stamp, seed = 9 }) {
  const X = new Float32Array(MAX), Y = new Float32Array(MAX), VX = new Float32Array(MAX), VY = new Float32Array(MAX), R = new Float32Array(MAX), L = new Float32Array(MAX), A = new Float32Array(MAX), Z = new Float32Array(MAX), K = new Uint8Array(MAX), AT = new Int8Array(MAX), BY = new Int8Array(MAX);
  const rng = createRng(seed), rnd = () => rng.next(), span = (a, b) => a + (b - a) * rnd(); let n = 0, pour = [0, 0], drip = [0, 0];
  const me = { X, Y, VX, VY, R, L, A, K, get n() { return n; }, get flying() { let c = 0; for (let i = 0; i < n; i++) if (K[i] === GOO) c++; return c; } };
  /** one bit. aims at fighter `at` (-1: nobody); z: how far in front of (+) or behind (-) the line it will land */
  const bit = (x, y, vx, vy, r, { kind = GOO, at = -1, by = -1, life = 3, z = span(-34, 46) } = {}) => { if (n >= MAX) { if (kind !== GOO) return; const i = (rnd() * MAX) | 0; put(i); return; } put(n++); function put(i) { X[i] = x; Y[i] = y; VX[i] = vx; VY[i] = vy; R[i] = r; L[i] = life; A[i] = 0; K[i] = kind; AT[i] = at; BY[i] = by; Z[i] = z; } };
  const kill = (i) => { n--; for (const a of [X, Y, VX, VY, R, L, A, K, AT, BY, Z]) a[i] = a[n]; };
  me.bit = bit; me.clear = () => { n = 0; pour[0] = pour[1] = 0; };
  /** a splash: `c` bits out of x, y, mostly towards dir */
  me.burst = (x, y, c, speed, dir = 0, up = 0.5, size = 1) => { for (let i = 0; i < c; i++) { const a = span(-1, 1) * 2.4, s = speed * span(0.25, 1.1); const q = span(4, 26) * size; bit(x + Math.sin(a) * q, y + Math.cos(a) * q, Math.sin(a) * s * (dir ? 0.6 : 1) + dir * s * 0.7, Math.cos(a) * s * 0.6 + up * speed * span(0.3, 1), (rnd() < 0.22 ? span(6, 10.5) : span(1.6, 5)) * size); } };
  me.puff = (x, y, c, kind = PUFF, vx = 0, vy = 40, r = 16) => { for (let i = 0; i < c; i++) bit(x + span(-r, r), y + span(-r, r) * 0.6, vx * span(0.3, 1.2) + span(-50, 50), vy * span(0.3, 1.4), r * span(0.7, 1.4), { kind, life: span(0.45, 0.95) }); };

  /** What the rules said this step -> bits. look(p): { hand: [x, y], hand2, head, chest, rump, bum: [x, y, dx, dy], stuck: [[x, y]] } in the room. */
  me.hear = (events, b, look) => {
    for (const e of events) {
      const f = e.p !== undefined ? b.fighters[e.p] : null, o = e.p !== undefined ? look(e.p) : null;
      if (e.type === 'act') {
        const d = f.facing, v = b.fighters[1 - e.p], gap = Math.abs(v.x - f.x) - v.char.hw;
        if (e.move === 'fling' || e.move === 'low') { const low1 = e.move === 'low', h = [f.x + d * (f.char.hw * 0.7 + 14), low1 ? 20 : o.chest[1] + (e.string >= 3 ? 4 : 12)], fade = 1 - 0.17 * (e.tired || 0), big = (e.string >= 3 ? 1.5 : 1) * fade, low = e.move === 'low'; for (let i = 0; i < 16 * big; i++) { const s = span(620, 1250); bit(h[0] - d * span(0, 26), h[1] + span(-7, 7), d * s, (low ? -20 : 40) + span(-90, 110), span(2.4, 6.4) * big, { at: 1 - e.p, by: e.p }); } if (e.tired > 1) me.puff(o.bum[0], o.bum[1], 2, PUFF, -d * 60, 20, 9); if (big > 1) for (let i = 0; i < 14; i++) bit(h[0], h[1] + span(-4, 16), d * span(620, 1250), span(-60, 130), span(2.4, 9), { at: 1 - e.p, by: e.p }); void gap; }
        if (e.move === 'mail') { const n = 26 * (1 - 0.17 * (e.tired || 0)), h = [f.x + d * f.char.hw * 0.9, f.y + f.char.size[1] * 0.42]; for (let i = 0; i < n; i++) { const s = span(560, 1150), a = -0.86 + span(-0.16, 0.16); bit(h[0], h[1] + span(-9, 9), d * Math.cos(a) * s, Math.sin(a) * s, span(2.6, 8), { at: 1 - e.p, by: e.p }); } }
        if (e.move === 'spin') { const y = f.y + f.char.size[1] * 0.4; for (let i = 0; i < 64; i++) { const a = i / 64 * 6.283 + span(-0.1, 0.1), s = span(330, 760); bit(f.x + Math.cos(a) * 30, y + Math.sin(a) * 26, Math.cos(a) * s, Math.sin(a) * s * 0.8 + 60, span(2.4, 8), { at: 1 - e.p, by: e.p }); } }
        if (e.move === 'bomb') me.puff(o.bum[0], o.bum[1] + 30, 6, PUFF, 0, 160, 16);
        if (e.move === 'dust' || e.move === 'jet' || e.move === 'gey') me.puff(o.bum[0], o.bum[1], 8, PUFF, -d * 60, e.move === 'gey' ? 190 : -60, 17);
        if (e.move === 'dry') { me.puff(o.bum[0], o.bum[1], 4, PUFF, d * 110, 40, 9); for (let i = 0; i < 3; i++) bit(o.bum[0], o.bum[1], d * span(60, 170), span(30, 110), span(1.6, 2.6)); }
        if (e.move === 'smear') me.burst(o.hand[0], o.hand[1], 8, 260, d, 0.4, 0.9);
        if (e.move === 'lob') me.burst(o.hand[0], o.hand[1], 8, 220, 0, 0.8, 0.8);
        if (e.move === 'skid') me.puff(f.x, 12, 7, DUST, -d * 120, 40, 14);
        if (e.move === 'blast' || e.move === 'brown') me.puff(o.bum[0], o.bum[1], e.move === 'brown' ? 26 : 12, PUFF, d * 190, 70, e.move === 'brown' ? 30 : 20);
      } else if (e.type === 'hit') {
        const away = -f.facing, big = clamp(e.amount / 9, 0.35, 1.7); if (e.move === 'rub') { const x = o.head[0]; me.burst(x, 8, 26, 330, 0, 0.8, 1.1);  stamp(x, span(-26, 14), 30, 12, 0.9); } else if (e.move === 'sit') { me.burst(e.x, 12, 30, 420, 0, 0.7, 1.2); stamp(e.x, span(-20, 16), 46, 13, 0.9); }
        else if (e.more) me.burst(e.x, e.y + span(-26, 26), 7, 380, away, 0.5, 1.1); else me.burst(e.x, e.y, Math.round(10 + 22 * big), 250 + 230 * big, away, 0.55, 0.8 + 0.35 * big);
        if (e.move === 'blast' || e.move === 'brown') wall(e.x + away * 40, e.y + 20, e.move === 'brown' ? 9 : 6, 90);
      } else if (e.type === 'touch') { if (e.hard) { me.puff(e.x, 6, 14, DUST, 0, 60, 24); me.burst(e.x, 8, 26, 420, 0, 0.9, 1); stamp(e.x, span(-16, 6), 44, 13, 0.95); } else me.puff(e.x, 6, 4, DUST, 0, 30, 11); }
      else if (e.type === 'jump') me.puff(e.x, 6, 5, DUST, -f.vx * 0.2, 30, 12); else if (e.type === 'crumb') { stamp(e.x, span(-18, 8), 15, 7, 0.9); me.burst(e.x, 4, 5, 200, 0, 0.9, 0.7); }
      else if (e.type === 'loaded') me.puff(o.bum[0], o.bum[1], 6, PUFF, -f.facing * 90, 50, 12);
      else if (e.type === 'parry') { me.burst(e.x + f.facing * 12, e.y, 20, 520, f.facing, 0.7, 0.9); me.puff(e.x, e.y, 5, DUST, f.facing * 140, 60, 12); }      // it goes back where it came from, and sticks to nobody
      else if (e.type === 'block') me.burst(e.x, e.y, e.first ? 14 : 5, 300, f.facing, 0.6, 0.8);
      else if (e.type === 'fleck') { const c = Math.round(2 + e.n * 34); for (let i = 0; i < c; i++) off(o, f, 170 + 260 * e.n); }
      else if (e.type === 'shaken') { const c = Math.round(16 + e.off * 7); for (let i = 0; i < c; i++) { const s = (rnd() * o.stuck.length) | 0, p = o.stuck[s] || o.chest, a = rnd() * 6.283, v = span(240, 760); bit(p[0], p[1], Math.cos(a) * v, Math.abs(Math.sin(a)) * v * 0.7 + 60, span(2.2, 7), { at: 1 - e.p, by: e.p }); } wall(f.x, 110, Math.round(e.off / 2), 150); }
      else if (e.type === 'splat') { stamp(e.x, span(-20, 10), 46, 15, 1); me.burst(e.x, 6, 30, 380, 0, 0.9, 1.1); }
      else if (e.type === 'thud') { me.puff(f.x, 6, 12, DUST, 0, 50, 20); if (f.cover > 8) { stamp(f.x, span(-10, 8), 22 + f.cover * 0.4, 9, 0.4 + f.cover / 170); for (let i = 0; i < f.cover * 0.3; i++) off(o, f, 330); } }
      else if (e.type === 'dash') me.puff(f.x, 8, 5, DUST, -f.vx * 0.2, 30, 11);
      else if (e.type === 'broken') me.burst(f.x, f.char.size[1] * 0.6, 10, 300, 0, 0.8, 0.7);
      else if (e.type === 'over' && e.how === 'covered' && e.winner >= 0) { const l = look(1 - e.winner); me.burst(l.chest[0], l.chest[1], 46, 560, 0, 0.9, 1.3); }
    }
  };
  /** something comes off a fighter */
  function off(o, f, v) { const p = o.stuck.length ? o.stuck[(rnd() * o.stuck.length) | 0] : o.chest; bit(p[0], p[1], span(-v, v) + f.vx * 0.5, span(0.1, 1) * v, span(1.6, 4.2) * (0.8 + f.cover / 180)); }
  /** on the back wall behind them */
  function wall(x, y, c, wide) { for (let i = 0; i < c; i++) { const r = span(3, 13), px = x + span(-wide, wide), py = Math.max(56, y + span(-wide, wide) * 0.7); stamp(px, py, r, r * span(0.8, 1.2), 0.9); if (r > 7) stamp(px + span(-2, 2), py - r * 1.5, r * 0.28, r * 1.3, 0.8); } }

  /** dt of the bout's own time: nothing moves while the world holds its breath */
  me.step = (dt, b, look) => {
    for (const f of b.fighters) {      // what keeps coming: the streams, the trail of a skid, drips
      const o = look(f.i); if (!o) continue;
      if (f.state === 'move' && f.phase === 'act' && (f.move === 'blast' || f.move === 'brown')) { const big = f.move === 'brown', rate = big ? 330 : 400, V = MOVES[f.move].stream * (big ? 0.62 : 0.72), u = f.t - f.wind; if (big || u < 0.22) { pour[f.i] += rate * dt; while (pour[f.i] >= 1) { pour[f.i]--; const w = big ? 0.10 * Math.sin(b.time * 23) : 0, s = V * span(0.62, 1.05), back = rnd() * dt; bit(o.bum[0] + f.facing * (4 + back * s), o.bum[1] + span(-7, 7) * (big ? 1.6 : 1), f.facing * s, (w + 0.10 + span(-0.06, 0.09)) * s, span(3.4, big ? 11 : 7.6), { at: 1 - f.i, by: f.i }); } if (rnd() < 0.4) me.puff(o.bum[0] + f.facing * 20, o.bum[1] + 6, 1, PUFF, f.facing * 260, 90, big ? 26 : 16); } } else pour[f.i] = 0;
      if (f.state === 'move' && f.phase === 'act' && (f.move === 'gey' || f.move === 'jet')) { const up = f.move === 'gey' ? 1 : -1, V = up > 0 ? 900 : 1150; pour[f.i] += 300 * dt; while (pour[f.i] >= 1) { pour[f.i]--; const s = V * span(0.6, 1.05); bit(o.bum[0] + span(-7, 7), o.bum[1] + up * span(4, 18), span(-0.13, 0.13) * s + f.vx * 0.4, up * s, span(3.2, 8.5), { at: 1 - f.i, by: f.i }); } }
      if (f.state === 'move' && f.move === 'skid' && f.phase === 'act' && f.t - f.wind > 0.05) { stamp(f.x - f.facing * 6, span(-5, 3), 17, 6.5, 0.62); if (rnd() < 0.7) bit(f.x - f.facing * 16, 5, -f.facing * span(40, 240) + f.vx * 0.3, span(60, 300), span(1.6, 4)); }
      const c = f.cover / 100, moving = Math.min(1, Math.abs(f.vx) / 320); if (c > 0.12) { drip[f.i] += dt * (c * c * 5 + moving * c * 26); while (drip[f.i] >= 1) { drip[f.i]--; off(o, f, 40 + 170 * moving * (0.4 + c)); } }
    }
    for (const s of b.shots) if (s.kind === 'lob') { const u = Math.min(1, s.t / s.T), x = s.x0 + (s.x1 - s.x0) * u, y = lobY(s, u); if (rnd() < 0.8) bit(x + span(-6, 6), y + span(-6, 6), span(-40, 40), span(-60, 30), span(1.8, 4)); }
    for (let i = n - 1; i >= 0; i--) {
      A[i] += dt; L[i] -= dt; if (L[i] <= 0) { kill(i); continue; }
      if (K[i] !== GOO) { const q = Math.exp(-dt * 3.2); VX[i] *= q; VY[i] = VY[i] * q + (K[i] === PUFF ? 26 : -30) * dt; X[i] += VX[i] * dt; Y[i] += VY[i] * dt; R[i] += dt * 26; continue; }
      const heavy = A[i] < 0.13 && Math.abs(VX[i]) > 500 ? 0.35 : 1; VY[i] -= G * heavy * dt; X[i] += VX[i] * dt; Y[i] += VY[i] * dt;
      if (AT[i] >= 0) { const v = b.fighters[AT[i]], w = v.char.hw * 0.62; if (Math.abs(X[i] - v.x) < w + Math.abs(VX[i] * dt) * 0.5 && Y[i] > v.y - 8 && Y[i] - v.y < v.char.size[1] * (v.state === 'down' ? 0.4 : 0.98)) {      // it reaches him: some stays (the rules say how much), some flies on
        if (rnd() < 0.62) { kill(i); continue; } AT[i] = -1; X[i] = v.x - Math.sign(VX[i]) * w; VX[i] *= -span(0.05, 0.28); VY[i] = span(40, 330); R[i] *= 0.72; } }
      if (X[i] < 6 || X[i] > ROOM.w - 6) { X[i] = clamp(X[i], 6, ROOM.w - 6); stamp(X[i], Math.max(Y[i], 0), R[i] * 1.2, R[i] * 1.6, 0.9); kill(i); continue; }
      if (Y[i] < Z[i] * -1 && VY[i] < 0) { const v = Math.min(2.4, 1 + Math.abs(VX[i]) / 700); if (R[i] > 2) stamp(X[i], -Z[i], R[i] * 1.9 * v, R[i] * 0.95 + 1, 0.6 + R[i] * 0.05); if (R[i] > 5 && rnd() < 0.5) bit(X[i], -Z[i] + 1, VX[i] * 0.25 + span(-60, 60), span(60, 170), R[i] * 0.4); kill(i); }
      else if (A[i] > 0.5 && rnd() < dt * 0.5 && Y[i] > 60) { stamp(X[i], Y[i], R[i] * 1.2, R[i] * 1.25, 0.8); kill(i); }
    }
  };
  me.lobAt = (s) => { const u = Math.min(1, s.t / s.T); return [s.x0 + (s.x1 - s.x0) * u, lobY(s, u)]; };
  const lobY = (s, u) => s.y0 * 2.1 * (1 - u) + 1020 * u * (1 - u) + 70 * u;
  return me;
}
