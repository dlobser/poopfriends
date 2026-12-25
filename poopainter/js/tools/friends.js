// Friends: things that move into the painting and stay. They go down on release, so a press can be
// slid into place (or cancelled) first; the cursor shows what is coming.
import { toolRadius } from './sizes.js';
import { clamp, lerp, sat } from './util.js';

/** eyes: a click uses the brush size, a drag pulls the pair as wide as you like. 0..1 */
export function eyeSize(s, size) {
  const l = Math.hypot(s.tx - s.downX, s.ty - s.downY);
  return l < 14 ? sat(size) : sat((l - 8) / 170);
}

export function friendTools(T) {
  const { app, em, sym } = T;
  const place = (type, x, y, size, brush) => {
    const o = { x, y, size: clamp(size, 0, 1), color: em.brush.color.slice() };
    if (brush) o.brush = brush;
    app.life.add(type, o);
  };

  const eyes = {
    late: true, single: true,
    down(s) { s.data = {}; },
    step(s) { s.feed = 0; },
    up(s, cancelled) {
      if (cancelled) return;
      T.checkpoint(s);
      // life/ makes one eye per call (radius 9 + size * 45): a pair sits side by side, just touching
      const es = eyeSize(s, em.brush.size), gap = (9 + es * 45) * 1.08;
      place('eyes', s.downX - gap, s.downY, es);
      place('eyes', s.downX + gap, s.downY, es);
      T.one('stick', s.downX, { gain: 0.6, pitch: lerp(1.5, 0.8, eyeSize(s, em.brush.size)), wet: 0.2 });
      s.kick = 1;
    },
  };

  const flies = {
    free: true, single: true, // flies come and go by themselves: there is nothing to undo
    down(s) { s.data = { wait: 0 }; },
    step(s, dt) {
      const d = s.data;
      d.wait -= dt;
      s.feed = 0.5;
      if (d.wait > 0) return;
      const first = s.steps <= 1;
      d.wait = 0.55;
      app.life.summon(s.x, s.y, first ? 1 + Math.round(em.brush.flow * 6) : 1 + Math.round(em.brush.flow * 2));
      T.one('buzzby', s.x, { gain: first ? 0.6 : 0.3, pitch: 1, wet: 0 });
      s.kick = 0.7;
    },
  };

  const stink = {
    late: true, single: true,
    down(s) { s.data = {}; },
    step() {},
    up(s, cancelled) {
      if (cancelled) return;
      T.checkpoint(s);
      place('stink', s.tx, s.ty, em.brush.size);
      app.smell.add(s.tx, s.ty, 0.5);
      T.one('toot', s.tx, { gain: 0.35, pitch: 1.5 - em.brush.size * 0.6, wet: 0.2 });
      s.kick = 1;
    },
  };

  const dripper = {
    late: true,
    down(s) { s.data = {}; },
    step(s) { s.feed = 0.2 + 0.12 * Math.sin(s.t * 7); },
    up(s, cancelled) {
      if (cancelled) return;
      T.checkpoint(s);
      const b = em.brush;
      for (let k = 0; k < sym.n; k++) {
        sym.map(k, s.tx, s.ty);
        // each leak keeps its own brush, and must not multiply itself again
        place('dripper', sym.x, sym.y, b.size, { ...b, color: b.color.slice(), color2: (b.color2 || b.color).slice(), symmetry: 1 });
      }
      T.one('plop', s.tx, { gain: 0.5, pitch: 1.2 - 0.4 * b.size, wet: em.m.runny });
      s.kick = 1.2;
    },
  };

  const well = {
    late: true, single: true,
    down(s) { s.data = {}; },
    step() {},
    up(s, cancelled) {
      if (cancelled) return;
      T.checkpoint(s);
      place('well', s.tx, s.ty, em.brush.size);
      T.one('rumble', s.tx, { gain: 0.35, pitch: lerp(1.3, 0.7, em.brush.size), wet: 0 });
      app.gas.splat(s.tx, s.ty, 0, 0, toolRadius('well', em.brush.size) * 2, null);
      s.kick = 1;
    },
  };

  return { eyes, flies, stink, dripper, well };
}
