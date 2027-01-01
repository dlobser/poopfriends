// What only the eye gets: particles, floating words, a shake. (The pool is Angry Poop's, the rest is new.)
const MAXP = 420, TAU = Math.PI * 2;
export const PUFF = ['puff.0', 'puff.1', 'puff.2'], DROP = ['drop.0', 'drop.1'], WATER = ['water.0', 'water.1'];
export class Fx {
  constructor() {
    this.out = { bands: [], pips: [], panels: [], dots: { n: 0, xy: new Float32Array(120) }, parts: [], partN: 0, texts: [] }; this.u = false; this.out.marks = { list: [], epoch: Math.random() }; this.out.bowl = null; this.shake = 0; this.bn = this.pn = 0; this.bp = []; this.pp = [];
    for (let i = 0; i < MAXP; i++) this.out.parts.push({ s: '', x: 0, y: 0, a: 0, k: 1, al: 1, tint: 0, layer: 4, vx: 0, vy: 0, av: 0, g: 0, drag: 0, t: 0, life: 1, k0: 1, k1: 1, al0: 1 });
  }
  part(s, x, y, vx, vy, life, k0, k1, tint, g = 0, drag = 0, al = 1, layer = 4) {
    const o = this.out, i = o.partN < MAXP ? o.partN++ : (Math.random() * MAXP) | 0, p = o.parts[i];
    p.s = s; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.a = Math.random() * TAU; p.av = Math.random() * 8 - 4; p.life = life; p.t = 0; p.k = p.k0 = k0; p.k1 = k1; p.tint = tint; p.g = g; p.drag = drag; p.al = p.al0 = al; p.layer = layer;
  }
  burst(names, x, y, n, sp, life, k0, k1, tint, g = 0, drag = 0, al = 1, layer = 4) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.25 + 0.75 * Math.random()); this.part(names[i % names.length], x, y, Math.cos(a) * v, Math.sin(a) * v, life * (0.7 + 0.6 * Math.random()), k0, k1, tint, g, drag, al, layer); } }
  text(x, y, text, kind = 'score', life = 1.1) {
    if (kind === 'trick' || kind === 'big') {      // a word, not a number: keep it on the table (the strip of tables is at the right) and off any word that is still up
      x = Math.max(190, Math.min(650, x)); for (let k = 0; k < 4; k++) { const o = this.out.texts.find((q) => (q.kind === 'trick' || q.kind === 'big') && q.t < 0.8 && Math.abs(q.y - y) < 52 && Math.abs(q.x - x) < 330); if (!o) break; y = o.y - 56; }
    }
    if (this.out.texts.length > 14) this.out.texts.shift(); this.out.texts.push({ x, y, text, kind, t: 0, life });
  }
  step(h) {
    const o = this.out, P = o.parts; let i = 0;
    while (i < o.partN) { const p = P[i]; p.t += h; if (p.t >= p.life) { const l = P[--o.partN]; P[o.partN] = p; P[i] = l; continue; } const d = 1 - Math.min(1, p.drag * h), u = p.t / p.life; p.vx *= d; p.vy = p.vy * d + p.g * h; p.x += p.vx * h; p.y += p.vy * h; p.a += p.av * h; p.k = p.k0 + (p.k1 - p.k0) * u; p.al = p.al0 * (1 - u * u); i++; }
    o.texts = o.texts.filter((t) => (t.t += h / t.life) < 1); this.shake *= Math.exp(-8 * h); if (this.shake < 0.05) this.shake = 0;
  }
  /** Something that stays: kind 0 a splat, 1 a smear, 2 a drop. hx, hy: half its size along a and across. The renderer paints it once into a picture it keeps; the list is only there in case that picture is lost. */
  mark(kind, x, y, hx, hy, a, color) { const L = this.out.marks.list; if (L.length < 60000) L.push([kind, x, y, hx, hy, a, color, Math.random() * 97]); }
  start() { this.bn = this.pn = 0; }
  end() { this.out.bands.length = this.bn; this.out.pips.length = this.pn; }
  /** a roll of clay */
  band(x0, y0, x1, y1, w, color, layer = 1, al = 1) { const b = this.bp[this.bn] || (this.bp[this.bn] = { under: false }); b.x0 = x0; b.y0 = y0; b.x1 = x1; b.y1 = y1; b.w = w; b.color = color; b.layer = layer; b.al = al; b.under = this.u; this.out.bands[this.bn++] = b; }
  /** a ball of clay */
  pip(x, y, r, color, layer = 1, al = 1) { const b = this.pp[this.pn] || (this.pp[this.pn] = {}); b.x = x; b.y = y; b.r = r; b.color = color; b.layer = layer; b.al = al; b.under = this.u; this.out.pips[this.pn++] = b; }
}
