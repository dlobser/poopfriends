// The lamps let into the tables. A level lists strings of them (kit word `lamps(id, points, n, { color })` in js/shaft/layout.js: an id, a line of points, how many bulbs). They glow
// a little all the time; when something good happens a string runs. What lights what is decided in js/game/bling.js.
//   world.lights.run(id, o)        every string with that id (a string may carry several: 'a b'). o.table: only on that table. -> how many
//   world.lights.near(x, y, o)     the string with a bulb nearest to (x, y), if one is within 420; it starts at the end (or, with `out`, at the bulb) that is nearest. -> true | false
//   world.lights.all(table, o)     every string of a table, one a moment after the other
//   world.lights.start(string, o)  this one
// o: { how, times (1), color (0: the string's own), reach (0 .. 1: how far along it gets), k (0 .. 1: how bright), speed (1), wait (seconds before it starts), from (a bulb, for `out`) }
// how: run (one after another) | back (from the far end) | bounce (there and back) | fill (they stay on, then go together) | flash (all at once, `times` times)
//      chase (every third bulb, walking: for a ring) | out (from one bulb both ways) | sparkle (here and there)
// A line whose last point is its first is a ring: n bulbs evenly round it, and `out` and `chase` go round the join. Only for the eye: nothing here touches the game, and nothing is made anew while it runs.
import { INK, clamp, lerp } from '../shaft/ink.js';

const SLOTS = 4, HOT = 0xfffbe0, NONE = Object.freeze({}), FLASH = 0.22, BEAT = 0.8;      // patterns at once on one string; the colour of a bulb at its brightest; seconds: a flash, a round of chase or sparkle
const mix = (a, b, u) => (lerp((a >> 16) & 255, (b >> 16) & 255, u) << 16) | (lerp((a >> 8) & 255, (b >> 8) & 255, u) << 8) | lerp(a & 255, b & 255, u);

export class Lights {
  constructor(level) { this.strings = (level.lamps || []).map(string); this.mood = 0; this.table = -1; this.lit = 0; }      // mood: 0 .. 1, how far a run has got: the whole of table `table` breathes with it
  start(s, o = NONE) {
    let r = null; for (const q of s.runs) if (!q.on) { r = q; break; } if (!r) { r = s.runs[0]; for (const q of s.runs) if (q.t > r.t) r = q; }      // no room: the oldest gives way
    r.on = true; r.how = o.how || 'run'; r.left = o.times || 1; r.t = 0; r.u = 0; r.color = o.color || s.color; r.reach = o.reach ?? 1; r.k = o.k ?? 1; r.speed = o.speed || 1; r.wait = o.wait || 0; r.from = o.from || 0; s.busy = true;
  }
  run(id, o = NONE) { let n = 0; for (const s of this.strings) if (s.ids.includes(id) && (o.table === undefined || s.table === o.table)) { this.start(s, o); n++; } return n; }
  near(x, y, o = NONE) {
    let best = null, at = 0, d = 420; for (const s of this.strings) { if (y < s.y0 - d || y > s.y1 + d) continue; for (let i = 0; i < s.n; i++) { const e = Math.hypot(s.xy[i * 2] - x, s.xy[i * 2 + 1] - y); if (e < d) { d = e; best = s; at = i; } } }
    if (!best) return false; const how = o.how || 'run'; this.start(best, best.ring && /run|bounce/.test(how) ? { ...o, how: 'out', from: at } : how === 'out' ? { ...o, from: at } : how === 'run' && at > best.n / 2 ? { ...o, how: 'back' } : o); return true;
  }
  all(table, o = NONE) { let n = 0; for (const s of this.strings) if (s.table === table) this.start(s, { ...o, wait: (o.wait || 0) + 0.07 * n++ }); return n; }
  step(dt) {
    const fade = Math.exp(-dt * lerp(6, 2.6, this.mood)), drop = dt * 0.35; this.lit = 0;
    for (const s of this.strings) {
      if (!s.busy) continue; const g = s.glow, n = s.n; let any = false; for (let i = 0; i < n; i++) if (g[i] > 0) { g[i] = Math.max(0, g[i] * fade - drop); if (g[i] > 0) { any = true; this.lit++; } }
      for (const r of s.runs) if (r.on) { any = true; if (r.wait > 0) r.wait -= dt; else this.play(s, r, dt); } s.busy = any;
    }
  }
  play(s, r, dt) {
    const n = s.n, g = s.glow, was = r.u, end = Math.max(1, Math.round(n * r.reach)), put = (i) => { if (g[i] < r.k) g[i] = r.k; s.hue = r.color; }; r.t += dt;
    if (r.how === 'flash') { r.u += dt / FLASH; if (r.u % 1 < 0.45) for (let i = 0; i < n; i++) put(i); if (r.u >= r.left) r.on = false; return; }
    if (r.how === 'chase') { r.u += dt * 13 * r.speed; const k = Math.floor(r.u) % 3; for (let i = k; i < n; i += 3) put(i); if (r.t >= BEAT * r.left) r.on = false; return; }
    if (r.how === 'sparkle') { if (Math.random() < dt * n * 2.6) put(Math.random() * n | 0); if (r.t >= BEAT * r.left) r.on = false; return; }
    r.u += dt * r.speed * n / (0.26 + 0.024 * n); const a = Math.floor(was), b = Math.floor(r.u), far = r.how === 'out' ? Math.ceil(s.ring ? end / 2 : Math.max(r.from, n - 1 - r.from) * r.reach) + 1 : r.how === 'bounce' ? end * 2 : end;
    if (r.how === 'fill') { for (let i = 0; i < Math.min(b, end); i++) put(i); }
    else for (let i = a; i < Math.min(b, far); i++) {
      if (r.how === 'back') put(n - 1 - i); else if (r.how === 'bounce') put(i < end ? i : end * 2 - 1 - i);
      else if (r.how === 'out') { const p = r.from + i, q = r.from - i; if (s.ring) { put(p % n); put(((q % n) + n) % n); } else { if (p < n) put(p); if (q >= 0) put(q); } } else put(i);
    }
    if (r.u >= far + (r.how === 'fill' ? 3 : 0)) { r.u = 0; if (--r.left <= 0) r.on = false; }
  }
  /** seen(y, margin): is that height on the screen? A dark bulb is two balls of clay, a lit one three */
  draw(X, t, seen) {
    X.u = true; for (const s of this.strings) {
      if (!seen((s.y0 + s.y1) / 2, (s.y1 - s.y0) / 2 + 30)) continue; const c = s.hue, m = s.table === this.table ? this.mood : 0;
      for (let i = 0; i < s.n; i++) {
        const x = s.xy[i * 2], y = s.xy[i * 2 + 1], idle = 0.34 * Math.max(0, Math.sin(t * 1.5 - i * 0.55 + s.y0 * 0.013)) ** 6, g = Math.max(s.glow[i], idle, m > 0.03 ? m * (0.16 + 0.2 * Math.sin(t * 6 - i * 0.9)) : 0);      // idle: a table at rest is not dark, a soft glint wanders along every string so the lamps can be made out before anything has lit them
        X.pip(x, y, 8.5, INK.dark, 0, 0.9);
        if (g > 0.05) { X.pip(x, y, 9 + 7 * g, c, 0, 0.12 + 0.7 * g); X.pip(x, y, 5.6 + 2.6 * g, g > 0.5 ? mix(c, HOT, g * 2 - 1) : mix(s.dim, c, g * 2), 0); } else X.pip(x, y, 5.6, s.dim, 0, 0.8 + 0.2 * Math.sin(t * 2.2 + i * 0.7));
      }
    } X.u = false;
  }
}

function string(d) {
  const p = d.p, at = [0], n = Math.max(1, d.n | 0), ring = p.length > 2 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 1, xy = new Float32Array(n * 2), c = d.color || INK.lamp; let len = 0; for (let i = 1; i < p.length; i++) at.push(len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  for (let k = 0; k < n; k++) { const s = ring ? len * k / n : n > 1 ? len * k / (n - 1) : 0; let i = 1; while (i < p.length - 1 && s > at[i]) i++; const u = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1), 0, 1), b = p[i] || p[0]; xy[k * 2] = lerp(p[i - 1][0], b[0], u); xy[k * 2 + 1] = lerp(p[i - 1][1], b[1], u); }
  let y0 = 1e9, y1 = -1e9; for (let k = 0; k < n; k++) { y0 = Math.min(y0, xy[k * 2 + 1]); y1 = Math.max(y1, xy[k * 2 + 1]); }
  return { ...d, n, ids: String(d.id).split(' '), ring, xy, glow: new Float32Array(n), color: c, hue: c, dim: mix(INK.lampOff, c, 0.3), y0, y1, busy: false, runs: Array.from({ length: SLOTS }, () => ({ on: false, how: 'run', left: 0, t: 0, u: 0, color: c, reach: 1, k: 1, speed: 1, wait: 0, from: 0 })) };
}
