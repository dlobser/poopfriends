// What only the eye and the ear get: events, particles, floating words, smears, things knocked flying. Nothing here changes the game.
// The simulation calls these hooks; a ghost (debug.simulate) has none.
import { ANIMALS, MATERIALS, CRITTERS, SCORE, GADGETS, THEMES } from '../core/catalog.js';
import { Rng, rgb, clamp, TAU } from './rules.js';

const MAXP = 600, POOC = {}; for (const a in ANIMALS) POOC[a] = rgb(ANIMALS[a].poo.color);
const PUFF = ['puff.0', 'puff.1', 'puff.2'], DROP = ['drop.0', 'drop.1'], WATER = ['water.0', 'water.1'], SPLAT = ['splat.0', 'splat.1', 'splat.2', 'splat.3'];
const CHUNK = {}; for (const m in MATERIALS) CHUNK[m] = [0, 1, 2].map((i) => `chunk.${m}.${i}`);
/** What a fed poo looks like: tint (0 = its own colour), glow, and the trail behind it. */
export const FED = {
  chili: { tint: 0xff8a66, glow: 0.75, trail: 0xff5a1e }, nugget: { tint: 0xffe28a, glow: 0.55, trail: 0xfabc34 }, lemon: { tint: 0xe9ff7a, glow: 0.4, trail: 0xc8f03c }, gum: { tint: 0xffb4e0, glow: 0.12, trail: 0xff8ad0 },
  marshmallow: { tint: 0xfff2ea, glow: 0.12, trail: 0xffffff }, nut: { tint: 0xaab0c0, glow: 0, trail: 0x707890 }, magnet: { tint: 0xc4ccff, glow: 0.3, trail: 0x8296ff }, prune: { tint: 0xc9a0dc, glow: 0.05, trail: 0x6a2a64 }, coffee: { tint: 0, glow: 0.1, trail: 0x623623 }, sprinkles: { tint: 0, glow: 0.1, trail: 0xf0227a },
};
export const lookOf = (fed) => { for (const k of ['chili', 'nugget', 'lemon', 'marshmallow', 'gum', 'magnet', 'nut', 'prune', 'coffee', 'sprinkles']) if (fed.includes(k)) return FED[k]; return null; };
const WET = { bathroom: 0x8fdcec, kitchen: 0xa2e2ee, garden: 0x98d8e8, sewer: 0x7fd0b4 };      // the water in the bowl, by place
const CANDY = [0xf0227a, 0x56c8c2, 0xfabc34, 0x9ad04a, 0xffffff];

export class Fx {
  constructor(world, seed) {
    this.world = world; this.R = new Rng(seed ^ 0x51f15e); this.events = [];
    this.out = { bands: [], dots: { n: 0, xy: new Float32Array(80) }, parts: [], partN: 0, texts: [] };
    for (let i = 0; i < MAXP; i++) this.out.parts.push({ s: '', x: 0, y: 0, a: 0, k: 1, al: 1, tint: 0, layer: 4, vx: 0, vy: 0, av: 0, g: 0, drag: 0, t: 0, life: 1, k0: 1, k1: 1, al0: 1, floor: 1e9, hold: 0 });
    this.splats = []; this.splatAt = 0; this.flying = []; this.pool = []; this.shake = 0; this.bandPool = []; this.lastHit = null;
  }
  emit(type, x, y, p) { const e = p || {}; e.type = type; e.x = x; e.y = y; this.events.push(e); }
  part(s, x, y, vx, vy, life, k0, k1, tint, g = 0, drag = 0, al = 1, layer = 4) {
    const o = this.out; let i = o.partN; if (i >= MAXP) { i = this.R.int(MAXP); } else o.partN++;
    const p = o.parts[i]; p.s = s; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.a = this.R.range(0, TAU); p.av = this.R.range(-5, 5); p.life = life; p.t = 0; p.k0 = k0; p.k1 = k1; p.k = k0; p.tint = tint; p.g = g; p.drag = drag; p.al = p.al0 = al; p.layer = layer; p.floor = 1e9; p.hold = 0; return p;
  }
  burst(names, x, y, n, sp, life, k0, k1, tint, g, drag, al = 1, up = 0, layer = 4) { const R = this.R; for (let i = 0; i < n; i++) { const a = R.range(0, TAU), v = sp * R.range(0.25, 1); this.part(names[R.int(names.length)], x, y, Math.cos(a) * v, Math.sin(a) * v - up, life * R.range(0.6, 1.2), k0 * R.range(0.7, 1.3), k1 * R.range(0.8, 1.2), tint, g, drag, al, layer); } }
  text(x, y, text, kind, player) { const l = this.out.texts, o = this.pool.pop() || {}; o.x = x; o.y = y; o.text = text; o.kind = kind; o.t = 0; o.player = player; o.life = kind === 'toilet' || kind === 'thing' || kind === 'flatten' ? 1.9 : kind === 'combo' || kind === 'trick' ? 1.1 : 0.95; l.push(o); if (l.length > 40) this.pool.push(l.shift()); }

  dust(x, y, n) { this.burst(PUFF, x, y, n, 90, 0.7, 0.35, 1, 0xe9ddc6, -40, 2.5, 0.55, 20); }
  scored(v, x, y, kind, player, combo, name, swish) {
    if (kind === 'thing') this.text(x, y - 60, `${name}! ${v}`, 'thing', player); else if (kind === 'flatten') this.text(x, y - 60, `Flattened! ${v}`, 'flatten', player); else if (kind === 'toilet') this.text(x, y - 60, `${v}`, 'toilet', player); else this.text(x, y - 16, `${v}`, 'score', player);
    if (swish) this.text(x, y - 130, 'Swish!', 'trick', player);
    if (combo > 2) this.text(x + 50, y - 50, `x${Math.min(2, 1 + SCORE.comboStep * (combo - 1)).toFixed(1)}`, 'combo', player);
  }
  /** One more step on the way: what a landing is worth now, by the thing that did it. */
  chain(x, y, n) { this.text(x, y - 34, `x${1 + n}`, 'chain', this.world.sim.player); }
  snip(x, y) { this.burst(DROP, x, y, 8, 260, 0.45, 0.5, 0.2, 0xba8056, 700, 1); }
  spring(x, y, a) { for (let i = 0; i < 9; i++) { const b = a + this.R.range(-0.6, 0.6), v = this.R.range(120, 520); this.part(PUFF[i % 3], x, y, Math.cos(b) * v, Math.sin(b) * v, 0.45, 0.4, 1.1, 0xffffff, 0, 3, 0.7); } }
  splat(p, o, x, y, nx, ny, speed) {
    const tint = POOC[p.animal], n = Math.min(14, 2 + speed / 130 | 0) * (p.small ? 0.4 : 1), R = this.R;
    for (let i = 0; i < n; i++) { const a = Math.atan2(-ny, -nx) + R.range(-1.2, 1.2), v = speed * R.range(0.12, 0.5) + 60; this.part(DROP[i & 1], x, y, Math.cos(a) * v, Math.sin(a) * v, R.range(0.4, 0.9), R.range(0.4, 1) * (p.r / 26 + 0.3), 0.2, tint, 1500, 0.2); }
    if (speed < 170 || o.kind === 'critter' || o.kind === 'figure') return;
    if (!p.small) this.shake = Math.min(9, this.shake + p.mass * speed / 9e5);
    this.smear(o, x, y, Math.atan2(ny, nx) - Math.PI / 2, clamp(p.r / 24 * (0.55 + speed / 1800), 0.25, 1.8), tint);
  }
  smear(o, x, y, a, k, tint) {
    const s = this.splats.length < 70 ? {} : this.splats[this.splatAt++ % 70]; if (this.splats.length < 70) this.splats.push(s);
    const at = o && (o.kind === 'block' || o.kind === 'toilet' || o.kind === 'gadget') ? o : null; s.id = at ? at.id : 0; s.s = SPLAT[this.R.int(4)]; s.k = k; s.tint = tint; s.t = 0; s.gone = false;
    if (at) { const b = at.b || at, c = Math.cos(b.a), n = Math.sin(b.a), dx = x - b.x, dy = y - b.y; s.x = dx * c + dy * n; s.y = -dx * n + dy * c; s.a = a - b.a; } else { s.x = x; s.y = y; s.a = a; }
  }
  trick(id, x, y, dir, p) {
    const c = POOC[p.animal]; this.text(x, y - 50, ANIMALS[p.animal].trickName, 'trick', this.world.sim.player);
    if (id === 'trumpet') { for (let i = 0; i < 26; i++) { const a = dir + this.R.range(-0.5, 0.5), v = this.R.range(400, 1500); this.part(PUFF[i % 3], x, y, Math.cos(a) * v, Math.sin(a) * v, 0.5, 0.5, 2.4, 0xffffff, 0, 2, 0.6); } this.shake = 7; } else if (id === 'jet') for (let i = 0; i < 16; i++) { const a = dir + Math.PI + this.R.range(-0.35, 0.35), v = this.R.range(200, 900); this.part(DROP[i & 1], x, y, Math.cos(a) * v, Math.sin(a) * v, 0.5, 1, 0.2, c, 300, 1); } else { this.burst(PUFF, x, y, 7, 190, 0.45, 0.35, 1.1, id === 'flap' || id === 'hop' ? 0xffffff : c, 0, 3, 0.75); this.burst(DROP, x, y, 8, 320, 0.5, 0.7, 0.2, c, 900, 0.5); }
  }
  explode(x, y, R, pow, kind) {
    const hot = kind === 'chili' || kind === 'beans' || kind === 'wars', c = kind === 'pie' ? POOC.cow : 0xe9ddc6;
    this.shake = Math.min(16, this.shake + pow * 11); const n = kind === 'thump' ? 12 : 22;
    if (kind === 'thump') { for (let i = 0; i < n; i++) { const s = i & 1 ? 1 : -1; this.part(PUFF[i % 3], x + s * 20, y, s * this.R.range(150, 700), this.R.range(-90, 0), 0.7, 0.5, 1.4, c, -30, 3, 0.7); } return; }
    if (hot) { this.burst(PUFF, x, y, 14, R * 3, 0.4, 0.8, 2.2, 0xffc24a, 0, 5, 0.95); this.burst(PUFF, x, y, 12, R * 2.6, 0.65, 0.6, 2, 0xf0521e, -60, 4, 0.85); }
    this.burst(PUFF, x, y, n, R * 2.6, 1, 0.6, 2.3, hot ? 0x8a7468 : c, -90, 3.4, 0.7); if (kind === 'pie') this.burst(DROP, x, y, 34, R * 5, 1, 1.4, 0.4, c, 1500, 0.4);
  }
  beans(x, y) { this.burst(DROP, x, y, 30, 900, 1, 1.1, 0.5, 0xc4622a, 1500, 0.3); this.burst(CHUNK.iron, x, y, 5, 600, 1, 0.8, 0.6, 0, 1500, 0.2); }
  slick(x, y, R) { this.burst(DROP, x, y, 36, 620, 0.8, 1.1, 0.3, 0x6a2a64, 1300, 0.4); for (const k of [-0.62, -0.2, 0.25, 0.66]) this.smear(null, x + R * k, y, 0, 1.5, 0x6a2a64); }
  crater(x, y, r) {                // clods out of the ground, and the smears that were there are gone with it
    const c = THEMES[this.world.theme] ? rgb(THEMES[this.world.theme].dirt) : 0x8c5636; this.burst(DROP, x, y, 22, r * 13, 1.1, 1.5, 0.7, c, 1500, 0.3, 1, 160); this.burst(PUFF, x, y, 6, r * 4, 0.9, 0.7, 1.8, c, -30, 3, 0.6);
    for (const q of this.splats) if (!q.id && Math.hypot(q.x - x, q.y - y) < r + 14) q.gone = true;
  }
  acid(x, y) { this.burst(PUFF, x, y, 8, 120, 0.8, 0.4, 1.3, 0xc8f03c, -160, 2, 0.8); this.burst(DROP, x, y, 10, 380, 0.6, 0.7, 0.2, 0xc8f03c, 1200, 0.3); }
  splash(T, x, y, k) {
    const wet = WET[this.world.theme] || WET.bathroom, n = 26 * k, up = 620 * (0.6 + 0.4 * k); if (k === 1) this.shake = Math.max(this.shake, 5);
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + this.R.range(-0.55, 0.55); const v = up * this.R.range(0.3, 1.1); this.part(DROP[i & 1], x + this.R.range(-18, 18), y - 14, Math.cos(a) * v, Math.sin(a) * v, this.R.range(0.6, 1.1), this.R.range(0.6, 1.2), 0.3, i % 3 ? wet : 0xffffff, 1500, 0.1); }
    for (let i = 0; i < 2 * k; i++) { const p = this.part(WATER[i & 1], x + (i ? 16 : -16), y - 18, (i ? 90 : -90), -300 * k, 0.5, 0.75, 0.35, wet, 1300, 0.1, 0.5, 2); p.a = 0; p.av = 0; }
    if (k === 1) this.burst(PUFF, x, y - 30, 6, 130, 0.8, 0.5, 1.5, 0xffffff, -120, 2, 0.6);
  }
  pop(x, y) { this.burst(DROP, x, y, 14, 420, 0.5, 0.9, 0.3, 0xf0227a, 900, 0.6); }
  pipe(x, y, a) { for (let i = 0; i < 9; i++) { const b = a + this.R.range(-0.5, 0.5), v = this.R.range(80, 380); this.part(PUFF[i % 3], x, y, Math.cos(b) * v, Math.sin(b) * v, 0.5, 0.4, 1.2, 0xd6f2e6, 0, 3, 0.7); } }
  food(id, x, y, player) { this.burst(['star'], x, y, 5, 260, 0.6, 0.35, 0.1, 0, 500, 1); this.text(x, y - 44, '+1 snack', 'heal', player); }
  knocked(c, vx, vy) {
    const x = c.x, y = c.y;
    if (c.t === 'bubble') { this.burst(DROP, x, y, 16, 300, 0.45, 0.7, 0.2, 0xc4f0f4, 500, 1); return; }
    this.flying.push({ s: `critter.${c.t}.hit`, x, y, a: c.a || 0, vx: clamp(vx, -900, 900), vy: Math.min(vy, -260), av: (vx < 0 ? -1 : 1) * this.R.range(4, 10), fx: c.fx, t: 0 });
    this.burst(PUFF, x, y, 6, 170, 0.5, 0.4, 1, 0xffffff, 0, 3, 0.8); if (c.t === 'duck') this.burst(DROP, x, y, 5, 260, 0.5, 0.6, 0.3, 0xfabc34, 900, 0.5);
  }
  broke(e, b) {
    const n = clamp(e.mass / MATERIALS[e.m].density / 700, 4, 11) | 0, c = Math.cos(b.a), s = Math.sin(b.a), R = this.R, w = e.ext * 0.75, floor = this.world.terrain.floor(b.x, b.y - 10) - 6;
    for (let i = 0; i < n; i++) { const u = R.range(-w, w), v = R.range(-9, 9), p = this.part(CHUNK[e.m][i % 3], b.x + u * c - v * s, b.y + u * s + v * c, b.vx * 0.6 + R.range(-190, 190), b.vy * 0.5 + R.range(-330, 60), R.range(1, 1.9), R.range(0.7, 1.15), 0.5, 0, 1500, 0.15, 1, 2); p.hold = 0.65; p.floor = floor; }
    this.burst(PUFF, b.x, b.y, 4, 120, 0.7, 0.5, 1.3, 0xe9ddc6, -40, 2.5, 0.5); for (const q of this.splats) if (q.id === e.id) q.gone = true;
  }
  pooGone(p, how) {
    if (how === 'in' || how === 'out' || how === 'split') return; const c = POOC[p.animal];
    this.burst(DROP, p.x, p.y, p.small ? 4 : 14, p.small ? 160 : 300, 0.5, 0.8, 0.2, c, 1200, 0.5); if (!p.small) { this.burst(PUFF, p.x, p.y, 4, 80, 0.7, 0.4, 1.2, c, -50, 2, 0.5); this.emit('splat', p.x, p.y, { size: p.r / 24 }); }
  }

  /** A frame of all that. */
  step(h) {
    const o = this.out, P = o.parts;
    for (let i = 0; i < o.partN; i++) {
      const p = P[i]; p.t += h; if (p.t >= p.life) { const l = P[--o.partN]; P[o.partN] = p; P[i] = l; i--; continue; }
      const d = 1 - Math.min(1, p.drag * h); p.vx *= d; p.vy = p.vy * d + p.g * h; p.x += p.vx * h; p.y += p.vy * h; p.a += p.av * h; if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; p.av *= 0.4; }
      const u = p.t / p.life; p.k = p.k0 + (p.k1 - p.k0) * u; p.al = p.al0 * (u < p.hold ? 1 : 1 - (u - p.hold) / (1 - p.hold));
    }
    const T = o.texts; let k = 0; for (const t of T) { t.t += h / t.life; if (t.t < 1) T[k++] = t; else this.pool.push(t); } T.length = k;
    k = 0; for (const f of this.flying) { f.t += h; f.vy += 1500 * h; f.x += f.vx * h; f.y += f.vy * h; f.a += f.av * h; if (f.t < 1.7) this.flying[k++] = f; } this.flying.length = k;
    this.shake = this.shake < 0.05 ? 0 : this.shake * Math.exp(-9 * h);
    const sim = this.world.sim, s = sim.shot;
    if (s) {                         // trails
      const look = lookOf(s.fed);
      for (const p of sim.poos) { if (p.hidden || p.stuck) continue; const v = Math.hypot(p.b.vx, p.b.vy); if (v < 260) continue; p.trail += h * (p.small ? 12 : look ? 55 : 24); while (p.trail > 1) { p.trail--; const c = s.sprinkles && this.R.next() < 0.7 ? CANDY[this.R.int(5)] : look ? look.trail : POOC[p.animal], hot = s.chili && !p.small; this.part(hot || p.jet ? PUFF[this.R.int(3)] : DROP[this.R.int(2)], p.b.x + this.R.range(-0.5, 0.5) * p.r, p.b.y + this.R.range(-0.5, 0.5) * p.r, p.b.vx * 0.12, p.b.vy * 0.12, hot ? 0.45 : 0.5, (hot ? 0.6 : 0.65) * (p.small ? 0.5 : 1), 0.12, c, hot ? -200 : 260, 1, 0.85, 2); } }
    }
    for (const g of sim.gadgets) if (g.t === 'fan' && g.run && this.R.next() < 0.35) { const c = Math.cos(g.a), n = Math.sin(g.a), u = this.R.range(-1, 1) * GADGETS.fan.width * 0.42; const p = this.part(PUFF[this.R.int(3)], g.x + c * 46 - n * u, g.y + n * 46 + c * u, c * 620, n * 620, 0.75, 0.22, 0.55, 0xffffff, 0, 0.5, 0.35); p.av = 0; }
  }
  /** A rubber or string to draw this frame. layer: which layer it lies in; left out, on top of everything. */
  band(x0, y0, x1, y1, w, color, layer) { const l = this.out.bands, i = this.bandN++, b = this.bandPool[i] || (this.bandPool[i] = {}); b.x0 = x0; b.y0 = y0; b.x1 = x1; b.y1 = y1; b.w = w; b.color = color; b.layer = layer; b.al = 1; b.under = false; l[i] = b; return b; }
  bandsStart() { this.bandN = 0; } bandsEnd() { this.out.bands.length = this.bandN; }
}
export { POOC };
