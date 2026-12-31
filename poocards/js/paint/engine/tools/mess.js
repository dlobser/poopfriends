// Mess tools: they move, wash, dry, melt or remove what is already there. Loose particles are pushed
// through sim, dried paint through renderer.brush, gas through gas.splat, so one gesture moves all three.
// Every per-frame amount is scaled by dt, so a 120 Hz screen does not rub twice as hard.
//
// Also the museum-mode poke, which is the gentlest of the lot.
import { MAT, BASE_R, PSTRIDE, P } from '../core/consts.js';
import { MATERIALS } from '../core/catalog.js';
import { toolRadius } from './sizes.js';
import { gasTint } from './color.js';
import { TAU, clamp, ease, lerp, noise1, sat } from './util.js';

const WATER = [0.72, 0.86, 0.95];
const AIR = [0.93, 0.95, 0.9];
const STEAM = [0.94, 0.95, 0.93];

export function messTools(T) {
  const { app, em, sym } = T, rng = app.rng;

  /** how many places along this frame's path to act on, keeping copies * steps affordable */
  const stepsFor = (s, R, max) => clamp(Math.ceil(s.len / Math.max(3, R * 0.35)), 1, Math.max(1, Math.floor(max / sym.n)));

  /* ───────────── Finger ───────────── */
  const finger = {
    loop: 'smear',
    down(s) { s.data = { px: s.x, py: s.y }; T.one('squish', s.x, { gain: 0.25, pitch: 1.1, wet: 0.6 }); },
    step(s, dt) {
      const R = toolRadius('finger', em.brush.size) * lerp(0.8, 1.2, s.pressure), d = s.data;
      const steps = stepsFor(s, R, 16), hard = lerp(0.6, 1, s.pressure);
      const grip = ease(dt, 0.028) * hard; // reaches the finger's own speed in about two frames
      const vx = clamp((s.x - d.px) / dt, -3500, 3500), vy = clamp((s.y - d.py) / dt, -3500, 3500);
      let px = d.px, py = d.py;
      for (let i = 1; i <= steps; i++) {
        s.sample(i / steps);
        const mx = s.sx - px, my = s.sy - py;
        for (let k = 0; k < sym.n; k++) {
          sym.map(k, s.sx, s.sy); sym.vec(k, mx, my);
          if (mx * mx + my * my > 0.01) app.renderer.brush('smudge', sym.x, sym.y, R, hard, sym.vx, sym.vy);
          const x = sym.x, y = sym.y;
          sym.vec(k, vx, vy);
          app.sim.drag(x, y, R * 1.15, sym.vx, sym.vy, grip);
        }
        px = s.sx; py = s.sy;
      }
      d.px = s.x; d.py = s.y;
      if (s.speed > 60) {
        for (let k = 0; k < sym.n; k++) {
          sym.map(k, s.x, s.y); sym.vec(k, s.vx, s.vy);
          app.gas.splat(sym.x, sym.y, sym.vx * 0.22, sym.vy * 0.22, R, null);
          app.life.pushAt(sym.x, sym.y, R, sym.vx * dt, sym.vy * dt);
        }
      }
      T.force('finger', s.x, s.y, R, vx * dt, vy * dt);
      const under = Math.max(+app.renderer.paintAt(s.x, s.y) || 0, sat((app.sim.countIn(s.x, s.y, R) | 0) / 25));
      const go = sat(s.speed / 900);
      s.feed = go;
      // dry squeak on bare tile, thick squelch through a pile
      T.sound(s, go * lerp(0.25, 1, under), lerp(1.5, 0.75, under) + 0.25 * go, lerp(0.1, 0.9, under));
    },
  };

  /* ───────────── Toot Blaster ───────────── */
  const dyeAir = { wisp: [AIR[0], AIR[1], AIR[2], 0] };
  const fan = {
    loop: 'fan',
    down(s) {
      s.data = {};
      if (!s.moved) { s.dirX = 0; s.dirY = -1; }
      T.one('toot', s.x, { gain: 0.6, pitch: lerp(1.3, 0.7, em.brush.size) * rng.range(0.9, 1.1), wet: 0.15 });
      s.kick = 0.8;
    },
    step(s, dt) {
      const b = em.brush, R = toolRadius('fan', b.size), gust = 1 + 0.3 * noise1(s.t * 7);
      const power = lerp(700, 3600, b.flow) * lerp(0.7, 1.3, s.pressure) * gust, dv = power * dt;
      const dx = s.dirX, dy = s.dirY;
      for (let k = 0; k < sym.n; k++) {
        sym.vec(k, dx, dy);
        const ux = sym.vx, uy = sym.vy;
        sym.map(k, s.x, s.y);
        const x = sym.x, y = sym.y;
        // three discs in a row, each wider and weaker: a cone
        for (let j = 0; j < 3; j++) {
          const at = R * (0.25 + j * 0.75), r = R * (0.5 + j * 0.3), w = 1 - j * 0.28;
          app.sim.push(x + ux * at, y + uy * at, r, ux * dv * w, uy * dv * w);
        }
        const a = noise1(s.t * 5 + k) * 0.35, c = Math.cos(a), q = Math.sin(a);
        dyeAir.wisp[3] = 0.05 * b.flow;
        app.gas.splat(x + ux * R * 0.3, y + uy * R * 0.3, (ux * c - uy * q) * power * 0.35, (ux * q + uy * c) * power * 0.35, R * 0.45, dyeAir);
        // paint that has only just set still creeps downwind; a full smudge would fight the finger
        app.renderer.brush('smudge', x + ux * R * 0.7, y + uy * R * 0.7, R * 0.75, 0.3 * b.flow, ux * dv * 0.09, uy * dv * 0.09);
        app.life.pushAt(x + ux * R * 0.7, y + uy * R * 0.7, R, ux * dv * 0.1, uy * dv * 0.1);
        app.life.scare(x + ux * R, y + uy * R, R * 1.3);
      }
      T.force('fan', s.x + dx * R * 0.6, s.y + dy * R * 0.6, R, dx * dv, dy * dv);
      s.feed = sat(0.4 + 0.6 * b.flow) * gust;
      T.sound(s, sat(0.3 + 0.6 * b.flow * gust), 0.85 + 0.3 * gust - 0.3 * b.size, 0.1);
    },
  };

  /* ───────────── Plunger ───────────── */
  /** pull a little set paint loose, so there is something to suck on after it has dried */
  function loosen(x, y, R, want) {
    const max = Math.floor(Math.min(want, em.space() * 0.3));
    if (max < 8) return 0;
    const got = app.renderer.lift(x, y, R, max);
    if (!got || !(got.count > 0)) return 0;
    app.sim.emitPacked(got.buf, got.count);
    return got.count;
  }
  const plunger = {
    loop: 'suck',
    down(s) {
      const R = toolRadius('plunger', em.brush.size);
      s.data = { charge: 0 };
      for (let k = 0; k < sym.n; k++) { sym.map(k, s.x, s.y); loosen(sym.x, sym.y, R * 0.55, 220 / sym.n); }
      T.one('squish', s.x, { gain: 0.5, pitch: 0.7, wet: 0.8 });
    },
    step(s, dt) {
      const b = em.brush, d = s.data, R = toolRadius('plunger', b.size);
      d.charge = Math.min(1, d.charge + dt / 0.9);
      const pump = 1 + 0.35 * Math.sin(s.t * 11);
      const pull = lerp(1400, 5200, b.flow) * pump * dt, spin = lerp(900, 3000, b.flow) * dt;
      for (let k = 0; k < sym.n; k++) {
        sym.map(k, s.x, s.y);
        const x = sym.x, y = sym.y, way = sym.n === 2 && k ? -1 : 1; // a mirror image turns the other way
        app.sim.radial(x, y, R, -pull);
        app.sim.vortex(x, y, R, spin * way, pull * 0.3);
        const a = s.t * 9 + k;
        for (let j = 0; j < (sym.n > 4 ? 1 : 2); j++) {
          const t = a + j * Math.PI, c = Math.cos(t), q = Math.sin(t);
          app.gas.splat(x + c * R * 0.55, y + q * R * 0.55, (-q * way * 0.9 - c * 0.7) * 420 * b.flow, (c * way * 0.9 - q * 0.7) * 420 * b.flow, R * 0.35, null);
        }
      }
      T.force('plunger', s.x, s.y, R, 0, 0);
      s.feed = d.charge * (0.75 + 0.25 * Math.sin(s.t * 11));
      T.sound(s, 0.35 + 0.55 * d.charge * pump * 0.8, 0.7 + 0.7 * d.charge, 0.8);
    },
    up(s, cancelled) {
      if (cancelled) return; // no surprise explosion when a dialog opens
      const b = em.brush, d = s.data, R = toolRadius('plunger', b.size);
      const power = lerp(0.45, 1, d.charge) * lerp(420, 1250, b.flow);
      gasTint(b.color, T.tmp);
      const spokes = sym.n > 3 ? 3 : 7;
      for (let k = 0; k < sym.n; k++) {
        sym.map(k, s.x, s.y);
        const x = sym.x, y = sym.y;
        app.sim.radial(x, y, R * 1.25, power);
        for (let j = 0; j < spokes; j++) {
          const a = (j / spokes) * TAU + s.t, c = Math.cos(a), q = Math.sin(a);
          em.puff(x + c * R * 0.3, y + q * R * 0.3, c * power * 0.9, q * power * 0.9, R * 0.32, T.tmp, 0.16 * (0.5 + 0.5 * d.charge));
        }
        app.life.scare(x, y, R * 2);
      }
      T.force('plunger', s.x, s.y, R * 1.25, 0, -power * 0.05);
      T.one('pop', s.x, { gain: 0.55 + 0.4 * d.charge, pitch: lerp(1.1, 0.6, b.size), wet: 0.7 });
      if (d.charge > 0.6) app.renderer.setFx({ shake: 0.18 * d.charge });
      s.kick = 1.6;
    },
  };

  /* ───────────── Hose ───────────── */
  const hose = {
    loop: 'hose',
    down(s) { s.data = { acc: 3, rub: 0 }; },
    step(s, dt) {
      const b = em.brush, d = s.data, R = toolRadius('hose', b.size), press = lerp(0.6, 1.4, s.pressure);
      const steps = stepsFor(s, R, 12);
      const wash = 1 - Math.exp(-dt * lerp(1.6, 6.5, b.flow) * press / Math.sqrt(steps));
      for (let i = 1; i <= steps; i++) {
        s.sample(i / steps);
        for (let k = 0; k < sym.n; k++) {
          sym.map(k, s.sx, s.sy); sym.vec(k, s.vx, s.vy);
          app.renderer.brush('wash', sym.x, sym.y, R, wash, sym.vx * dt / steps, sym.vy * dt / steps);
          app.gas.erase(sym.x, sym.y, R, wash);
        }
      }
      d.acc = Math.min(40, d.acc + em.share(lerp(130, 620, b.flow) * press) * dt);
      const n = Math.floor(d.acc);
      d.acc -= n;
      const jx = s.moved ? s.dirX : 0, jy = s.moved ? s.dirY : 0;
      for (let i = 0; i < n; i++) {
        s.sample((i + rng.next()) / n);
        const a = rng.range(0, TAU), q = R * 0.75 * Math.sqrt(rng.next()), c = Math.cos(a), k = Math.sin(a);
        em.x = s.sx + c * q * 0.6; em.y = s.sy + k * q * 0.6; em.z = rng.range(16, 44);
        em.vx = c * q * 3.2 + jx * 130; em.vy = k * q * 3.2 + jy * 130; em.vz = -330;
        em.mat = MAT.WATER; em.fx = 0; em.a = 0.4;
        em.r = BASE_R * MATERIALS[MAT.WATER].size * rng.range(0.75, 1.3) * lerp(0.9, 1.5, b.size);
        for (let j = 0; j < 3; j++) em.color[j] = sat(WATER[j] + rng.signed() * 0.03);
        if (!em.fire()) break;
      }
      em.a = 1;
      d.rub -= dt;
      if (d.rub <= 0) { // one smell sweep now and then: clean paint should stop drawing flies
        d.rub = 0.35;
        for (let k = 0; k < sym.n; k++) { sym.map(k, s.x, s.y); app.smell.clearAt(sym.x, sym.y, R); }
      }
      app.life.scare(s.x, s.y, R * 1.6);
      T.force('hose', s.x, s.y, R, s.vx * dt, s.vy * dt);
      s.feed = sat(0.3 + 0.7 * b.flow * press);
      T.sound(s, s.feed, 1.15 - 0.3 * b.size + 0.05 * noise1(s.t * 8), 1);
    },
  };

  /* ───────────── Hair Dryer ───────────── */
  const dryer = {
    loop: 'dryer',
    down(s) { s.data = {}; },
    step(s, dt) {
      const R = toolRadius('dryer', em.brush.size), press = lerp(0.7, 1.4, s.pressure);
      const steps = stepsFor(s, R, 8), age = 1 - Math.exp(-dt * 5 * press / steps);
      for (let i = 1; i <= steps; i++) {
        s.sample(i / steps);
        for (let k = 0; k < sym.n; k++) { sym.map(k, s.sx, s.sy); app.renderer.brush('dry', sym.x, sym.y, R, age, 0, 0); }
      }
      const jig = s.t * 13;
      for (let k = 0; k < sym.n; k++) {
        sym.map(k, s.x, s.y);
        const x = sym.x, y = sym.y;
        // skin first (stop moving, so it sets), then the breeze nudges what is still loose at the rim
        app.sim.drag(x, y, R * 0.8, 0, 0, ease(dt, 0.12));
        app.sim.radial(x, y, R * 1.1, 190 * dt * press);
        em.puff(x + Math.cos(jig + k) * R * 0.4, y + Math.sin(jig + k) * R * 0.4,
          Math.cos(jig + k) * 130, Math.sin(jig + k) * 130 - 170, R * 0.45, AIR, 0.012);
      }
      app.life.scare(s.x, s.y, R * 1.3);
      T.force('dryer', s.x, s.y, R, 0, -60 * dt);
      s.feed = 0.7;
      T.sound(s, 0.45 + 0.35 * press, 1 + 0.08 * sat(s.speed / 1500), 0);
    },
  };

  /* ───────────── Microwave ───────────── */
  const zap = {
    loop: 'microwave',
    down(s) { s.data = { wait: 0, turn: 0, hot: 0 }; T.one('zap', s.x, { gain: 0.4, pitch: 1, wet: 0.3 }); },
    step(s, dt) {
      const d = s.data, R = toolRadius('zap', em.brush.size), n = sym.n;
      d.wait -= dt;
      if (d.wait <= 0) {
        // reading the layer back is slow, so one spot at a time and copies take turns
        d.wait = Math.max(0.055 / Math.min(n, 3), d.wait + 0.055 / Math.min(n, 3));
        d.turn = (d.turn + 1) % n;
        s.sample(rng.next());
        sym.map(d.turn, s.sx, s.sy);
        const x = sym.x, y = sym.y;
        // never lift what the sim has no room for: that paint would simply vanish
        const max = Math.floor(Math.min(68 / Math.min(n, 3), em.space() * 0.5) * em.room());
        const got = max >= 4 ? app.renderer.lift(x, y, R, max) : null;
        if (got && got.count > 0) {
          const cnt = Math.min(got.count | 0, max);
          app.sim.emitPacked(got.buf, cnt);
          em.total += cnt;
          d.hot = 1;
          if (rng.next() < 0.28) {
            const o = Math.floor(rng.next() * cnt) * PSTRIDE, bx = got.buf[o + P.X], by = got.buf[o + P.Y];
            if (Number.isFinite(bx) && Number.isFinite(by)) {
              app.sim.radial(bx, by, R * 0.35, rng.range(120, 330)); // a bubble bursts
              T.one('pop', bx, { gain: 0.3, pitch: rng.range(1, 1.9), wet: 0.8 });
              s.kick = 0.6;
            }
          }
        }
        app.renderer.brush('wet', x, y, R, 0.25, 0, 0);
        app.sim.wake(x, y, R);
        const a = rng.range(0, TAU), q = R * Math.sqrt(rng.next());
        app.sim.radial(x + Math.cos(a) * q * 0.5, y + Math.sin(a) * q * 0.5, R * 0.6, rng.range(15, 60));
        em.puff(x + Math.cos(a) * q, y + Math.sin(a) * q, rng.signed() * 40, -130, R * 0.35, STEAM, 0.03 + 0.09 * d.hot);
      }
      d.hot = Math.max(0, d.hot - dt * 2);
      T.force('zap', s.x, s.y, R, 0, 0);
      s.feed = 0.5 + 0.5 * d.hot;
      T.sound(s, 0.4 + 0.4 * d.hot, 1, 0.5);
    },
  };

  /* ───────────── Toilet Paper ───────────── */
  const wipe = {
    down(s) { s.data = { run: 0, px: 0, py: 0 }; T.one('wipe', s.x, { gain: 0.5, pitch: 1, wet: 0.3 }); },
    step(s, dt) {
      const R = toolRadius('wipe', em.brush.size), d = s.data, steps = stepsFor(s, R, 16);
      // one slow pass leaves a stain, a second one is clean: exactly like real life
      const rub = 1 - Math.exp(-(dt * 3 + Math.min(1.4, (s.len / R) * 1.5)) * lerp(0.7, 1.5, s.pressure) / steps);
      for (let i = 1; i <= steps; i++) {
        s.sample(i / steps);
        for (let k = 0; k < sym.n; k++) {
          sym.map(k, s.sx, s.sy);
          app.renderer.brush('erase', sym.x, sym.y, R, rub, 0, 0);
          app.sim.erase(sym.x, sym.y, R * 0.92);
          app.gas.erase(sym.x, sym.y, R, rub);
          app.life.removeAt(sym.x, sym.y, R * 0.8);
        }
      }
      for (let k = 0; k < sym.n; k++) { sym.map(k, s.x, s.y); app.smell.clearAt(sym.x, sym.y, R); }
      T.force('wipe', s.x, s.y, R, s.vx * dt, s.vy * dt);
      // a new wiping sound on each stroke of the hand: when it turns back, or every so far
      d.run += s.len;
      const back = s.dirX * d.px + s.dirY * d.py < -0.2;
      if ((back && d.run > 40) || d.run > 320) {
        T.one('wipe', s.x, { gain: 0.3 + 0.3 * sat(s.speed / 1500), pitch: rng.range(0.9, 1.15), wet: 0.3 });
        d.run = 0;
      }
      if (d.run === 0 || (d.px === 0 && d.py === 0)) { d.px = s.dirX; d.py = s.dirY; }
      s.feed = sat(s.speed / 1200);
    },
  };

  /* ───────────── museum mode: look, and touch a bit ───────────── */
  const poke = {
    gas: true, free: true,
    down(s) {
      s.data = {};
      const R = toolRadius('poke', 0);
      app.sim.wake(s.x, s.y, R); app.sim.radial(s.x, s.y, R, 130);
      app.life.scare(s.x, s.y, R * 1.6);
      T.one('squish', s.x, { gain: 0.25, pitch: rng.range(0.9, 1.3), wet: 0.6 });
      s.kick = 0.8;
    },
    step(s, dt) {
      const R = toolRadius('poke', 0), k = ease(dt, 0.09);
      app.sim.wake(s.x, s.y, R);
      if (s.speed > 20) {
        app.sim.push(s.x, s.y, R, clamp(s.vx * 0.5 * k, -300, 300), clamp(s.vy * 0.5 * k, -300, 300));
        app.life.pushAt(s.x, s.y, R, s.vx * dt * 0.5, s.vy * dt * 0.5);
      }
      const a = s.t * 2.4; // even a still finger keeps the gas turning
      app.gas.splat(s.x, s.y, clamp(s.vx * 0.5, -900, 900) + Math.cos(a) * 60, clamp(s.vy * 0.5, -900, 900) + Math.sin(a) * 60, R, null);
      app.life.scare(s.x, s.y, R);
      T.force('poke', s.x, s.y, R, s.vx * dt, s.vy * dt);
      s.feed = 0;
    },
  };

  return { finger, fan, plunger, hose, dryer, zap, wipe, poke };
}
