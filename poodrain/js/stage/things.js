// What lies in the pipes, drawn from the race's live list and only where some view can see it.
import { THINGS, spriteOf } from '../core/catalog.js';
import { TAU, BUB, DROP, clamp, num } from './util.js';

export class Things {
  constructor(st) {
    this.st = st; this.names = new Map();
    for (const kind in THINGS) this.names.set(kind, THINGS[kind].pick ? ['pick.' + kind] : [0, 1, 2, 3].map((l) => spriteOf(kind, l)));
  }
  step(dt) {
    const st = this.st, D = st.draw, R = st.fx.R, T = st.time, list = st.race.things || []; let near = 0;
    for (let n = 0; n < list.length; n++) {
      const t = list[n]; if (!t || t.state === 'taken' || t.state === 'gone' || !st.seen(t.x, t.y, 160)) continue;
      const def = THINGS[t.kind], names = this.names.get(t.kind); if (!def) continue; near++;
      const s = names[t.look | 0] || names[0], up = st.path.up(t.seg, num(t.i)), a = num(t.a), ph = (t.id || n) * 1.7;
      if (def.pick) {      // bobbing, a glint now and then, and always the right way up in every view
        const k = 1 + 0.07 * Math.sin(T * 4 + ph), g = Math.max(0, Math.sin(T * 2.1 + ph) - 0.8) * 3;
        for (let v = 0; v < st.views.length; v++) if (st.seenIn(v, t.x, t.y, 60)) { const o = D.add(s, t.x, t.y, -st.views[v].cam.rot + 0.1 * Math.sin(T * 2.6 + ph), k, 1, up, v); o.glow = g; }
        continue;
      }
      if (t.kind === 'slime') { const o = D.add(s, t.x, t.y, ph, num(t.r, 46) / 46, 0, up), w = Math.sin(T * 2 + ph) * 0.04; o.kx = 1 + w; o.ky = 1 - w; if (dt > 0 && R.next() < dt * 0.8) st.fx.part(BUB[R.int(2)], t.x + R.range(-30, 30), t.y + R.range(-30, 30), 0, 0, 0.9, 0.3, 1.1, 0.5, 0xbfe07a, 1, up); continue; }
      if (t.kind === 'jet') {      // the mouth of the side pipe, and its water as drops
        D.add(s, t.x, t.y, a, 1, 1, up); const reach = num(t.len, 120), c = Math.cos(a), q = Math.sin(a);
        this.acc = (this.acc || 0) + dt * 34; let k = this.acc | 0; this.acc -= k;
        for (; k > 0; k--) { const f = R.range(-22, 22), life = 0.42, p = st.fx.part(DROP[R.int(2)], t.x - q * f, t.y + c * f, c * reach / life, q * reach / life, life, 0.7, 1.7, 0.6, 0xd8f0f4, 1, up); p.a = a; p.kx = 1.8; }
        continue;
      }
      const o = D.add(s, t.x, t.y, a, 1, 1, up);
      if (t.kind === 'brush' || t.kind === 'root') { o.kx = (num(t.len, 109) + num(t.r, 11)) / 120; if (t.kind === 'root') o.a += Math.sin(T * 1.3 + ph) * 0.03; }
      else if (t.kind === 'valve') o.kx = (num(t.len, 65) + num(t.r, 10)) / 75;
      else if (t.kind === 'berg') o.k = num(t.r, 46) / 46;
      else if (t.kind === 'duck') o.a += Math.sin(T * 3 + ph) * 0.12;
      else if (t.kind === 'fish') { const w = Math.sin(T * 11 + ph); o.a += w * 0.14; o.ky = 1 + 0.08 * w; if (dt > 0 && R.next() < dt * 2) st.fx.part(BUB[R.int(2)], t.x - Math.cos(a) * 20, t.y - Math.sin(a) * 20, 0, 0, 0.7, 0.3, 0.8, 0.6, 0, 1, up); }
      if (t.by >= 0) { const age = (this.age ||= new Map()); if (!age.has(t.id)) age.set(t.id, T); const u = clamp((T - age.get(t.id)) / 0.35, 0, 1); o.k *= 1 + 1.6 * (1 - u) * (1 - u); o.al = 0.3 + 0.7 * u; }      // a thrown hairball drops in from above
    }
    this.near = near;
  }
  /** Taken: it swells, fades and scatters. */
  pop(t) {
    if (!t) return; const st = this.st; if (!st.seen(t.x, t.y, 60)) return; const up = st.path.up(t.seg, num(t.i)), s = this.names.get(t.kind);
    if (s) { const p = st.fx.part(s[0], t.x, t.y, 0, 0, 0.28, 1.1, 2.1, 0.9, 0, 3, up); p.a = -(st.views[0].cam.rot % TAU); p.glow = 0.6; }
    const q = st.fx.part('spark.0', t.x, t.y, 0, 0, 0.35, 0.6, 3, 0.9, 0, 3, up); q.glow = 0.5; st.fx.burst(BUB, t.x, t.y, 9, 190, 0.5, 0.8, 0.2, 0.9, 0, 3, up);
  }
}
