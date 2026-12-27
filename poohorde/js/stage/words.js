// The words over the picture (fx.texts, SHEET units, at most 40) and where things are on the sheet for the UI.
import { VIEW, PLAYER, ANIMALS } from '../core/catalog.js';
import { clamp, num, MAXT } from './parts.js';

const DIGITS = Array.from({ length: 1000 }, (_, i) => String(i)), PLUS = DIGITS.map((d) => '+' + d), say = (n, plus) => { n = Math.max(0, Math.round(num(n))); return n < 1000 ? (plus ? PLUS : DIGITS)[n] : (plus ? '+' : '') + n; };
const LIFE = { dmg: 0.55, crit: 0.8, heal: 1, corn: 0.9, level: 1.5, wave: 2.4, boss: 2.6, big: 1.1, call: 1.4 };
const RANK = { dmg: 0, corn: 1, crit: 2, heal: 3, call: 4, big: 5, level: 6, boss: 7, wave: 7 };

export class Words {
  constructor(C) { this.C = C; this.texts = []; this.pool = []; this.layout = { players: [], boss: null, off: [] }; this.bossAt = { x: 0, y: 0 }; this.offs = []; }
  /** fixed: x, y on the sheet; else a place on the floor that it stays over. A full list loses its least important, oldest word. */
  add(kind, text, x, y, player = -1, fixed = false) {
    const T = this.texts; if (T.length >= MAXT) { let w = -1; for (let i = 0; i < T.length; i++) if (w < 0 || RANK[T[i].kind] < RANK[T[w].kind] || (T[i].kind === T[w].kind && T[i].t > T[w].t)) w = i; if (RANK[T[w].kind] > RANK[kind]) return null; this.pool.push(T[w]); T[w] = T[T.length - 1]; T.length--; }
    const o = this.pool.pop() || { x: 0, y: 0, text: '', kind: '', t: 0, player: -1, wx: 0, wy: 0, fixed: false, life: 1, n: 0, up: 0 };
    o.kind = kind; o.text = text; o.t = 0; o.player = player; o.fixed = fixed; o.life = LIFE[kind] || 1; o.wx = x; o.wy = y; o.n = 0; o.up = 0; if (fixed) { o.x = x; o.y = y; } else this.place(o); T.push(o); return o;
  }
  place(o) { const c = this.C.cam; o.x = (o.wx - c.x) * c.zoom + VIEW.w / 2; o.y = (o.wy - c.y) * c.zoom + VIEW.h / 2 - o.up; }
  /** a hit's number: hits close together in place and time add up in one number */
  damage(x, y, n, crit) {
    const T = this.texts, C = this.C, kind = crit ? 'crit' : 'dmg'; let count = 0;
    for (let i = 0; i < T.length; i++) { const o = T[i]; if (o.kind !== kind) continue; count++; if (o.t < 0.35 && Math.abs(o.wx - x) < 34 && Math.abs(o.wy + 44 - y) < 34) { o.n += n; o.text = say(o.n); return; } }
    if (!crit && count >= (C.run.enemyN > 120 ? 12 : 24)) return;
    const o = this.add(kind, say(n), x + C.R.range(-8, 8), y - 44); if (o) o.n = n;
  }
  /** corn and health add up over the friend's head */
  gain(kind, p, n) { const f = this.C.friends[p]; if (!f || !(n > 0)) return; for (const o of this.texts) if (o.kind === kind && o.player === p && o.t < 0.6) { o.n += n; o.text = say(o.n, true); o.t = Math.min(o.t, 0.15); return; } const o = this.add(kind, say(n, true), f.x, f.y - f.tall - 14, p); if (o) o.n = n; }
  clear() { while (this.texts.length) this.pool.push(this.texts.pop()); }
  step(dt) {
    const C = this.C, T = this.texts; let k = 0;
    for (let i = 0; i < T.length; i++) { const o = T[i]; o.t += dt / o.life; if (o.t >= 1) { this.pool.push(o); continue; } T[k++] = o; if (o.fixed) continue; if (o.player >= 0 && (o.kind === 'corn' || o.kind === 'heal' || o.kind === 'call')) { const f = C.friends[o.player]; if (f) { o.wx = f.x; o.wy = f.y - f.tall - 14; } } o.up = 34 * (1 - (1 - o.t) * (1 - o.t)); this.place(o); }
    T.length = k;
    const L = this.layout, F = C.friends, cam = C.cam, sx = (x) => (x - cam.x) * cam.zoom + VIEW.w / 2, sy = (y) => (y - cam.y) * cam.zoom + VIEW.h / 2; this.n = 0; L.off.length = 0;
    L.players.length = F.length; for (let i = 0; i < F.length; i++) { const f = F[i], o = L.players[i] || (L.players[i] = { x: 0, y: 0 }); o.x = sx(f.x); o.y = sy(f.y - f.up - f.tall - 16); if (F.length > 1) this.off('friend', f.x, f.y - 40, sx(f.x), sy(f.y - 40)); }
    const b = C.boss; if (b) { L.boss = this.bossAt; L.boss.x = sx(b.x); L.boss.y = sy(b.y - b.tall - 14); this.off('boss', b.x, b.y, sx(b.x), sy(b.y - b.tall * 0.4)); } else L.boss = null;
    const D = C.run.drops; if (D) for (let i = 0; i < num(C.run.dropN); i++) if (D[i] && D[i].kind === 'lunchbox') this.off('lunchbox', 0, 0, sx(D[i].x), sy(D[i].y));
  }
  off(kind, wx, wy, x, y) {
    if (x > 0 && y > 0 && x < VIEW.w && y < VIEW.h) return; const o = this.offs[this.n] || (this.offs[this.n] = { kind: '', x: 0, y: 0, a: 0 }); this.n++;
    const cx = VIEW.w / 2, cy = VIEW.h / 2, dx = x - cx, dy = y - cy, k = Math.min((cx - 56) / Math.max(1e-3, Math.abs(dx)), (cy - 56) / Math.max(1e-3, Math.abs(dy)), 1); o.kind = kind; o.x = cx + dx * k; o.y = cy + dy * k; o.a = Math.atan2(dy, dx); this.layout.off.push(o);
  }
}
export const tallOf = (id) => PLAYER.tall * (ANIMALS[id] || { size: 1 }).size;
