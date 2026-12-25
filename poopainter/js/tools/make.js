// Make tools that throw loose bits: Splatter Cannon, Pellet Popper, Dribbler, Flinger, and the Fart Brush.
// (Soft Serve and The Classic are built from strands: tube.js and stamp.js.)
//
// A tool is {loop?, late?, down(s), step(s, dt), up(s, cancelled)}. `s` is the Stroke. `late` = nothing
// happens until release, so the undo checkpoint is taken there and a cancelled press leaves no trace.
import { MAT, BASE_R } from '../core/consts.js';
import { MATERIALS } from '../core/catalog.js';
import { toolRadius, particleR } from './sizes.js';
import { pickColor } from './color.js';
import { TAU, clamp, lerp, noise1, sat } from './util.js';

const Z_G = 2600; // the sim's pull toward the sheet

/** the ANIMALS entry the brush was set from, or null */
export function animalOf(app) {
  const p = app.store.state.brush.preset;
  if (typeof p !== 'string' || !p.startsWith('animal:')) return null;
  const id = p.slice(7);
  for (const a of app.catalog.ANIMALS) if (a.id === id) return a;
  return null;
}

/** where a slingshot pull of (dx, dy) lands and how long it flies */
export function flingShot(dx, dy, out) {
  const l = Math.hypot(dx, dy);
  out.power = sat(l / 260);
  const reach = l < 10 ? 0 : l * 2.6;
  out.time = lerp(0.3, 0.62, out.power);
  out.vx = l < 10 ? 0 : (dx / l) * reach / out.time;
  out.vy = l < 10 ? 0 : (dy / l) * reach / out.time;
  out.vz = (Z_G * out.time) / 2;
  out.pull = l;
  return out;
}

export function makeTools(T) {
  const { app, em, sym } = T, rng = app.rng;
  const shot = { power: 0, time: 0, vx: 0, vy: 0, vz: 0, pull: 0 };

  /* ───────────── Splatter Cannon ───────────── */
  const spray = {
    loop: 'spray',
    down(s) { s.data = { acc: 6, spin: rng.range(0, TAU), animal: animalOf(app) }; },
    step(s, dt) {
      const b = em.brush, d = s.data, press = lerp(0.35, 1.45, s.pressure);
      const R = toolRadius('spray', b.size) * lerp(0.8, 1.15, s.pressure);
      const prop = d.animal && d.animal.propeller, jet = d.animal && d.animal.jet;
      let rate = lerp(70, 980, Math.pow(b.flow, 1.25)) * press * lerp(0.6, 1.1, b.size);
      if (prop) rate *= 0.75; else if (jet) rate *= 0.6;
      // big hard lumps cover far more paper each, so fewer of them make the same brush
      rate /= Math.max(1, Math.pow(em.m.size, 1.6));
      const real = em.share(rate), fat = clamp(Math.sqrt(rate / Math.max(1, real)), 1, 1.35);
      d.acc = Math.min(d.acc + real * dt, 60);
      const n = Math.floor(d.acc);
      d.acc -= n;
      const spinV = 15 + 6 * b.flow;
      const carryX = clamp(s.vx * 0.1, -240, 240), carryY = clamp(s.vy * 0.1, -240, 240);
      // the cannon spits in gusts, not like a tap
      const gust = 1 + 0.35 * noise1(s.t * 9 + s.id);
      for (let i = 0; i < n; i++) {
        const u = (i + rng.next()) / n;
        s.sample(u);
        const roll = rng.next();
        em.mat = em.brushMat; em.fx = em.brushFx;
        em.r = em.baseR * fat * (roll < 0.03 ? rng.range(1.35, 1.75) : 0.5 + 0.75 * rng.next() * rng.next() + 0.25 * rng.next());
        const a = rng.range(0, TAU);
        let lane = 0;
        if (prop) {
          const side = rng.next() < 0.5 ? 0 : Math.PI;
          const ang = d.spin + spinV * dt * u + side + rng.gauss() * 0.13;
          const sp = lerp(260, 900, b.size) * rng.range(0.25, 1.15) * gust;
          em.x = s.sx + Math.cos(ang) * R * 0.25; em.y = s.sy + Math.sin(ang) * R * 0.25;
          // the tail drags every blob sideways as it lets go: that is what bends the arcs
          em.vx = Math.cos(ang) * sp - Math.sin(ang) * sp * 0.3; em.vy = Math.sin(ang) * sp + Math.cos(ang) * sp * 0.3;
          em.z = 18; em.vz = rng.range(240, 430);
          lane = side ? 1 : -1;
        } else if (jet) {
          const wob = noise1(s.t * 6) * 0.06 + rng.gauss() * 0.035;
          const c = Math.cos(wob), k = Math.sin(wob), dx = s.dirX * c - s.dirY * k, dy = s.dirX * k + s.dirY * c;
          const sp = lerp(700, 1500, b.flow) * lerp(0.7, 1.2, s.pressure) * gust * rng.range(0.93, 1.05);
          em.x = s.sx + rng.signed() * R * 0.18; em.y = s.sy + rng.signed() * R * 0.18;
          em.vx = dx * sp; em.vy = dy * sp;
          em.z = 14; em.vz = rng.range(380, 440);
          em.r *= 0.9;
        } else {
          const sat1 = roll < 0.045 ? rng.range(1.1, 1.9) : 1;
          const q = Math.pow(rng.next(), 0.62) * R * sat1, ca = Math.cos(a), sa = Math.sin(a);
          em.x = s.sx + ca * q * 0.7; em.y = s.sy + sa * q * 0.7;
          // the last third of the spread happens in the air, so it opens out like a real spray
          em.vx = carryX + ca * q * 2.6 * gust; em.vy = carryY + sa * q * 2.6 * gust;
          em.z = rng.range(26, 62); em.vz = rng.range(-380, -170);
          lane = (ca * q) / R;
        }
        em.tint(s.along - s.len * (1 - u), lane);
        em.corn();
        if (!em.fire()) break;
      }
      d.spin += spinV * dt;
      s.along += dt * 60;
      s.feed = sat((0.3 + 0.7 * b.flow) * (0.55 + 0.75 * s.pressure)) * gust;
      if (prop) { s.nozX = Math.cos(d.spin) * R * 0.2; s.nozY = Math.sin(d.spin) * R * 0.2; }
      T.sound(s, sat(0.2 + b.flow * 0.6 * press) * gust, (jet ? 1.5 : prop ? 0.75 + 0.25 * Math.sin(d.spin * 2) : 1.1) - b.size * 0.3, em.m.runny);
      em.whiff(s, dt, s.x, s.y, 0.6 + 0.6 * b.flow);
    },
  };

  /* ───────────── Pellet Popper ───────────── */
  const pellets = {
    down(s) { s.data = { wait: 0, animal: animalOf(app) }; },
    step(s, dt) {
      const b = em.brush, d = s.data;
      const cube = d.animal && d.animal.cubes, solid = b.consistency < 3 || cube;
      const mat = cube ? MAT.CUBE : solid ? MAT.B1 : em.brushMat;
      const r0 = particleR(mat, b.size), room = em.room();
      s.along += dt * 50;
      d.wait -= dt;
      let guard = 3;
      while (d.wait <= 0 && guard-- > 0) {
        d.wait += lerp(0.34, 0.075, b.flow) * rng.range(0.7, 1.3) / Math.max(0.25, room);
        const many = Math.max(1, Math.round(rng.range(0.6, 1.4) * lerp(1.2, cube ? 2.5 : 5, b.flow) * lerp(0.7, 1.3, s.pressure)));
        s.sample(rng.next());
        const sx = s.sx, sy = s.sy;
        for (let i = 0; i < many; i++) {
          const spread = s.moved ? rng.gauss() * 0.24 : rng.range(-Math.PI, Math.PI);
          const c = Math.cos(spread), k = Math.sin(spread);
          const sp = (s.moved ? lerp(240, 620, s.pressure) + Math.min(s.speed, 1500) * 0.3 : 130) * rng.range(0.55, 1.2);
          const vx = (s.dirX * c - s.dirY * k) * sp, vy = (s.dirX * k + s.dirY * c) * sp, vz = rng.range(210, 470);
          const lane = rng.signed() * 2;
          if (solid) {
            em.x = sx; em.y = sy; em.z = 12 + i * r0; em.vx = vx; em.vy = vy; em.vz = vz;
            em.mat = mat; em.fx = em.brushFx; em.r = r0 * (cube ? rng.range(0.92, 1.08) : rng.range(0.72, 1.18));
            em.tint(s.along + i * 37, lane);
            if (!em.fire()) break;
          } else {
            // softer than type 3 does not come in pellets: a round gob that travels together instead
            const count = Math.max(4, Math.round(lerp(6, 11, b.size) / Math.sqrt(sym.n > 2 ? 2 : 1)));
            const gr = r0 * 0.85, ball = gr * Math.sqrt(count) * 0.62;
            for (let j = 0; j < count; j++) {
              const q = ball * Math.sqrt((j + 0.5) / count), a = j * 2.39996;
              em.x = sx + Math.cos(a) * q; em.y = sy + Math.sin(a) * q;
              em.z = 14 + (ball - q) * 0.8; em.vx = vx; em.vy = vy; em.vz = vz;
              em.mat = mat; em.fx = em.brushFx; em.r = gr * rng.range(0.9, 1.1);
              em.tint(s.along + i * 37, lane);
              if (!em.fire()) break;
            }
          }
        }
        s.kick = Math.max(s.kick, 0.75);
        T.one('pop', sx, { gain: 0.22 + 0.2 * s.pressure, pitch: rng.range(1.2, 1.7) - b.size * 0.6, wet: em.m.runny });
      }
      if (guard < 0) d.wait = Math.max(d.wait, 0.02);
      s.feed = 0.12;
      em.whiff(s, dt, s.x, s.y, 0.4);
    },
  };

  /* ───────────── Dribbler ───────────── */
  const drip = {
    down(s) { s.data = { wait: 0, animal: animalOf(app), n: 0 }; },
    step(s, dt) {
      const b = em.brush, d = s.data, bird = d.animal && d.animal.bird;
      const every = lerp(0.62, 0.11, b.flow) / Math.max(0.2, em.room()) / lerp(0.75, 1.3, s.pressure) * (bird ? 1.5 : 1);
      s.along += dt * 45;
      d.wait -= dt;
      // the drop swells at the opening before it lets go
      s.feed = 0.15 + 0.6 * sat(1 - d.wait / every);
      if (d.wait > 0) return;
      d.wait = Math.max(0, d.wait + every * rng.range(0.85, 1.15));
      s.sample(rng.next());
      const sx = s.sx, sy = s.sy, r0 = em.baseR;
      const count = Math.max(3, Math.round(lerp(4, 15, b.size) * (sym.n > 2 ? 0.7 : 1) * rng.range(0.85, 1.2)));
      const lane = rng.signed() * 2, ball = r0 * Math.sqrt(count) * 0.6;
      if (bird) {
        const c1 = b.color2 || b.color;
        // white first, thrown outward into a ragged star...
        for (let j = 0; j < count * 1.6; j++) {
          const streak = j % 5 === 0, a = rng.range(0, TAU), q = ball * Math.sqrt(rng.next()) * 1.1;
          em.x = sx + Math.cos(a) * q; em.y = sy + Math.sin(a) * q; em.z = 24;
          const sp = streak ? rng.range(180, 460) : rng.range(0, 60);
          em.vx = Math.cos(a) * sp; em.vy = Math.sin(a) * sp + 30; em.vz = -240;
          em.mat = em.brushMat; em.fx = em.brushFx; em.r = r0 * (streak ? rng.range(0.55, 0.8) : rng.range(0.85, 1.2));
          const g = rng.signed() * 0.025;
          for (let k = 0; k < 3; k++) em.color[k] = sat(b.color[k] + g);
          if (!em.fire()) break;
        }
        // ...then the dark bit, a moment later, right in the middle of it
        const ox = rng.signed() * ball * 0.25, oy = rng.signed() * ball * 0.25;
        for (let j = 0; j < Math.max(3, count * 0.35); j++) {
          const a = j * 2.39996, q = ball * 0.32 * Math.sqrt(j / 3);
          em.x = sx + ox + Math.cos(a) * q; em.y = sy + oy + Math.sin(a) * q * 1.4; em.z = 58;
          em.vx = 0; em.vy = 20; em.vz = -240;
          em.mat = MAT.B4; em.fx = em.brushFx; em.r = BASE_R * rng.range(0.6, 0.95) * lerp(0.8, 1.3, b.size);
          const g = 1 + rng.signed() * 0.15;
          for (let k = 0; k < 3; k++) em.color[k] = sat(c1[k] * g);
          if (!em.fire()) break;
        }
      } else {
        for (let j = 0; j < count; j++) {
          const a = j * 2.39996, q = ball * Math.sqrt((j + 0.3) / count);
          em.x = sx + Math.cos(a) * q; em.y = sy + Math.sin(a) * q;
          em.z = 26 + (ball - q); em.vx = clamp(s.vx * 0.05, -90, 90); em.vy = clamp(s.vy * 0.05, -90, 90); em.vz = -140;
          em.mat = em.brushMat; em.fx = em.brushFx; em.r = r0 * rng.range(0.9, 1.2);
          em.tint(s.along + d.n * 23, lane);
          if (!em.fire()) break;
        }
      }
      d.n++;
      s.kick = 1;
      T.one('drip', sx, { gain: 0.35, pitch: lerp(1.35, 0.7, b.size) * rng.range(0.9, 1.1), wet: em.m.runny });
      s.whiffT = 0;
      em.whiff(s, dt, sx, sy, 0.7);
    },
  };

  /* ───────────── Flinger ───────────── */
  const fling = {
    late: true,
    down(s) { s.data = { notch: 0, shot: flingShot(0, 0, { power: 0 }) }; },
    step(s) {
      const d = s.data;
      flingShot(s.downX - s.tx, s.downY - s.ty, d.shot);
      s.feed = -0.5 * d.shot.power; // clenched: the further you pull, the tighter
      const notch = Math.floor(d.shot.pull / 38);
      if (notch !== d.notch) {
        if (notch > d.notch) T.one('squish', s.tx, { gain: 0.16, pitch: 1 + notch * 0.09, wet: 0.2 });
        d.notch = notch;
      }
    },
    up(s, cancelled) {
      if (cancelled) return;
      flingShot(s.downX - s.tx, s.downY - s.ty, shot);
      T.checkpoint(s);
      const b = em.brush, tap = shot.pull < 10;
      const want = lerp(90, 460, Math.pow(b.size, 0.8)) * lerp(0.75, 1.1, shot.power) / Math.max(1, Math.pow(em.m.size, 1.4));
      const n = sym.n, total = want * (1 + 0.35 * (n - 1));
      const per = Math.floor(Math.min(total, 1300, em.space() * 0.6) * em.room() / n);
      if (per < 1) return;
      const r0 = em.baseR * clamp(Math.sqrt(want / per), 1, 1.4);
      const ball = r0 * Math.cbrt(per) * 0.92, x0 = s.downX, y0 = s.downY;
      for (let i = 0; i < per; i++) {
        // golden-angle ball: even all through, so it hits as one gob and not as a cloud
        const k = (i + 0.5) / per, cz = 1 - 2 * ((i * 0.618034) % 1), rr = ball * Math.cbrt(k);
        const ring = Math.sqrt(Math.max(0, 1 - cz * cz)) * rr, a = i * 2.39996;
        em.x = x0 + Math.cos(a) * ring; em.y = y0 + Math.sin(a) * ring;
        em.z = ball + 4 + cz * rr + (tap ? 90 : 0);
        const tail = rng.next() < 0.06 ? rng.range(0.72, 0.95) : 1; // a few bits lag behind and trail
        em.vx = shot.vx * tail + rng.gauss() * (6 + 22 * shot.power); em.vy = shot.vy * tail + rng.gauss() * (6 + 22 * shot.power);
        em.vz = tap ? -120 : shot.vz * tail + rng.gauss() * 12;
        em.mat = em.brushMat; em.fx = em.brushFx; em.r = r0 * rng.range(0.82, 1.2);
        em.tint(s.along + em.x + em.z, (Math.sin(a) * ring) / ball * 1.6);
        em.corn(0.8);
        em.fire(null, 0, true);
      }
      s.kick = 1.6;
      if (tap) T.one('plop', x0, { gain: 0.6, pitch: 1.1 - b.size * 0.5, wet: em.m.runny });
      else {
        T.one('boing', x0, { gain: 0.6 + 0.3 * shot.power, pitch: 1.25 - 0.4 * shot.power, wet: 0.3 });
        T.one('whoosh', x0, { gain: 0.3 * shot.power, pitch: 1, wet: 0.3 });
      }
      s.whiffT = 0;
      em.whiff(s, 0.1, x0, y0, 1.6);
    },
  };

  /* ───────────── Fart Brush ───────────── */
  const dye = { paint: [0, 0, 0, 0] };
  const col = [0, 0, 0];
  const fart = {
    loop: 'fart', gas: true,
    down(s) {
      s.data = { ang: rng.range(0, TAU) };
      T.one('toot', s.x, { gain: 0.25, pitch: rng.range(0.9, 1.3), wet: 0.1 });
    },
    step(s, dt) {
      const b = em.brush, d = s.data, R = toolRadius('fart', b.size), n = sym.n;
      const press = lerp(0.4, 1.4, s.pressure);
      // each splat is a couple of GPU passes: a dozen per frame per finger is the ceiling
      const steps = clamp(Math.ceil(s.len / (R * 0.4)), 1, Math.max(1, Math.floor(12 / n)));
      const dens = 1 - Math.exp((-dt * lerp(2.2, 10, b.flow) * press) / Math.sqrt(steps));
      const puff = lerp(60, 240, b.flow) * press;
      s.along += dt * 70;
      for (let i = 0; i < steps; i++) {
        const u = (i + 1) / steps;
        s.sample(u);
        // the puff direction wanders, so holding still billows out in lobes instead of a round disc
        d.ang += (2.1 + 3 * noise1(s.t * 1.7 + s.id)) * dt / steps * 3;
        const still = 1 - sat(s.speed / 500), ca = Math.cos(d.ang), sa = Math.sin(d.ang);
        const vx = clamp(s.vx * 0.55, -1500, 1500) + ca * puff * (0.35 + still);
        const vy = clamp(s.vy * 0.55, -1500, 1500) + sa * puff * (0.35 + still) - puff * 0.35;
        const ox = ca * R * 0.3 * still, oy = sa * R * 0.3 * still;
        const wob = R * (0.85 + 0.3 * Math.abs(noise1(s.t * 5 + i)));
        pickColor(b, col, s.along - s.len * (1 - u), noise1(s.t * 2.3) * 1.5, 0, 0.7);
        const p = dye.paint;
        p[0] = col[0]; p[1] = col[1]; p[2] = col[2]; p[3] = clamp(dens, 0, 1);
        for (let k = 0; k < n; k++) {
          sym.map(k, s.sx + ox, s.sy + oy); sym.vec(k, vx, vy);
          app.gas.splat(sym.x, sym.y, sym.vx, sym.vy, wob, dye);
        }
      }
      s.feed = sat(0.35 + 0.65 * b.flow * press) * (1 + 0.16 * Math.sin(s.t * 47)); // flapping
      // high up the page = high note, and a fast swipe squeaks
      const pitch = lerp(1.7, 0.6, sat(s.y / app.doc.h)) * (1 + 0.35 * sat(s.speed / 2200));
      T.sound(s, sat(0.25 + 0.65 * b.flow * press), pitch, 0.15);
      s.whiffT -= dt;
      if (s.whiffT <= 0) { s.whiffT = 0.2; app.smell.add(s.x, s.y, 0.03); }
    },
  };

  return { spray, pellets, drip, fling, fart };
}
