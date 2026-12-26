// One fixed substep: forces, tubes reeling in, neighbour solve, the grip of the pile, bodies, solids, age.
import { EV } from '../core/consts.js';
import { MAX_SPEED } from './params.js';
import { createWork, layoutGrid, listPairs, density, pressure, support, springs, viscosity, mix } from './pairs.js';
import { createBodies } from './bodies.js';

const SLEEP_AFTER = 24;          // substeps without moving
const ACT = 40;                  // cell of the map of where anything is awake
const REEL = 0.15;               // seconds in which a stretched tube closes up in flight
const LAID = 0.3;                // carried this well by the pile, it has landed
const SHRINK = 0.35, SHRINK_FAST = 1.6, GONE = 0.45; // of the radius it had, per second; and the end

export function createSolver(S, sim, prm, solids, rng) {
  const W = createWork(S.max);
  const bodies = createBodies(S, W, prm, solids, rng);
  const mark = new Uint8Array(S.max); // slots to remove at the end of the substep
  const E = { gx: 0, gy: 1500, g: 1500 };
  let tick = 0, last = '', squishBudget = 0, listed = -1, act = new Uint8Array(1), aw = 1, ah = 1, DT = 1 / 120;

  function readEnv(env) {
    const g = (env && env.gravity) || [0, 1500];
    const num = (v, d) => (Number.isFinite(v) ? Math.min(6000, Math.max(-6000, v)) : d);
    E.gx = num(g[0], 0); E.gy = num(g[1], 1500); E.g = Math.hypot(E.gx, E.gy);
    const key = E.gx + '|' + E.gy;
    if (key !== last) { last = key; S.still.fill(0, 0, S.n); }
  }

  const bounce = (s, closing) => {
    const i = W.slot[s];
    if (rng.next() < 0.5) S.event(EV.BOUNCE, S.x[i], S.y[i], closing * 0.14, S.mat[i]);
  };

  /** Tubes leave the bum faster than they are made, so their particles start far apart. While it flies,
   *  each one hurries along its own arc (its clock runs fast) until it is right behind the one before it.
   *  Pulling them together with forces instead makes the tail overtake the head and the tube fly apart. */
  function reel() {
    const { x, y, vx, vy, r, lk1, lg1, gen, slotOf, air, warp, seed, n } = S;
    for (let i = 0; i < n; i++) {
      const id = lk1[i];
      if (id < 0 || !air[i]) continue;
      const j = slotOf[id], sp = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
      if (gen[id] !== lg1[i] || !air[j] || sp < 200) { warp[i] = 0; continue; }
      const ahead = ((x[j] - x[i]) * vx[i] + (y[j] - y[i]) * vy[i]) / sp - 1.02 * (r[i] + r[j]);
      const w = Math.min(1.4, warp[j] + (ahead > 0 ? ahead / (REEL * sp) : 0));
      warp[i] = w;
      if (w < 0.002) continue;
      const f = w * DT, C = solids.move(x[i], y[i], x[i] + vx[i] * f, y[i] + vy[i] * f, r[i] * (0.55 + 0.4 * seed[i]));
      x[i] = C.x; y[i] = C.y;
      vx[i] += E.gx * f; vy[i] += E.gy * f;
    }
  }

  function sort(nc, n, m, start, rank, cellOf) {
    for (let c = 0; c < nc; c++) start[c + 1] += start[c];
    // fill each cell from its end, walking backwards, which leaves start[] pointing at the beginnings
    for (let i = n - 1; i >= 0; i--) {
      const c = rank[i];
      if (c < 0) continue;
      const s = --start[c + 1];
      rank[i] = s; W.slot[s] = i; cellOf[s] = c;
    }
    // that shifted every boundary one to the left: start[c+1] is now the beginning of c
    for (let c = 0; c < nc; c++) start[c] = start[c + 1];
    start[nc] = m;
  }

  /** Mark where anything is going on. Sleepers with nothing awake near them stay out of the step altogether:
   *  a match has a few hundred lively particles and a few thousand that just lie there. */
  function survey(w, h) {
    aw = Math.ceil(w / ACT) + 2; ah = Math.ceil(h / ACT) + 2;
    if (act.length < aw * ah) act = new Uint8Array(aw * ah);
    act.fill(0);
    const { x, y, still, n } = S;
    for (let i = 0; i < n; i++) if (still[i] < SLEEP_AFTER) act[actCell(x[i], y[i])] = 1;
    bodies.each((x0, y0, x1, y1) => {
      const a = actCell(x0, y0), b = actCell(x1, y1);
      for (let r = (a / aw) | 0; r <= ((b / aw) | 0); r++) for (let q = a % aw; q <= b % aw; q++) act[r * aw + q] = 1;
    });
    for (let c = 0; c < aw * ah; c++) if (act[c] === 1) { // one cell further all round
      const q = c % aw, r = (c / aw) | 0;
      for (let v = r > 0 ? r - 1 : 0; v <= r + 1 && v < ah; v++) for (let u = q > 0 ? q - 1 : 0; u <= q + 1 && u < aw; u++) {
        if (act[v * aw + u] === 0) act[v * aw + u] = 2;
      }
    }
  }
  function actCell(x, y) {
    let cx = ((x / ACT) | 0) + 1, cy = ((y / ACT) | 0) + 1;
    if (!(cx > 0)) cx = 0; else if (cx >= aw) cx = aw - 1;
    if (!(cy > 0)) cy = 0; else if (cy >= ah) cy = ah - 1;
    return cy * aw + cx;
  }

  /** Forces, predicted positions, and copies in cell order. again: the order of the last substep still
   *  holds, because nobody can have got far. */
  function gather(w, h, again) {
    if (!again) { layoutGrid(W, w, h); survey(w, h); }
    const { x, y, vx, vy, r, mat, still, sup, n, die } = S;
    const { rank, cellOf, start, hist, tx, ty, nx, ny, ox, oy, cell } = W;
    const wind = sim.wind, wd = wind && wind.data && wind.w > 1 && wind.h > 1 ? wind.data : null;
    const ax = E.gx * DT, ay = E.gy * DT, q1 = 1 / cell;
    let m = 0;
    for (let i = 0; i < n; i++) {
      if (again) { if (rank[i] < 0) continue; }
      else if (still[i] >= SLEEP_AFTER && act[actCell(x[i], y[i])] === 0) { rank[i] = -1; vx[i] = 0; vy[i] = 0; continue; }
      m++;
      let u = vx[i], v = vy[i];
      if (still[i] < SLEEP_AFTER) {
        u += ax; v += ay;
        if (wd && sup[i] < 0.05) { // farts blow light wet bits about
          let cx = (x[i] / w * wind.w) | 0, cy = (y[i] / h * wind.h) | 0;
          if (cx < 0) cx = 0; else if (cx >= wind.w) cx = wind.w - 1;
          if (cy < 0) cy = 0; else if (cy >= wind.h) cy = wind.h - 1;
          const o = (cy * wind.w + cx) * 2, a = wd[o], b = wd[o + 1];
          if (a * a + b * b > 3600) { const k = 0.5 * prm.runny[mat[i]] * DT; u += (a - u) * k; v += (b - v) * k; }
        }
        const sp2 = u * u + v * v;
        if (!(sp2 < MAX_SPEED * MAX_SPEED)) {
          const k = sp2 > 0 && sp2 < 1e30 ? MAX_SPEED / Math.sqrt(sp2) : 0;
          if (k) { u *= k; v *= k; } else { u = 0; v = 0; }
        }
      } else { u = 0; v = 0; }
      vx[i] = u; vy[i] = v;
      const a = x[i] + u * DT, b = y[i] + v * DT;
      if (a - a !== 0 || b - b !== 0) { x[i] = -1; y[i] = 0; tx[i] = ty[i] = 0; mark[i] = 1; } // somebody wrote rubbish into it
      else { tx[i] = a; ty[i] = b; }
      if (again) continue;
      let cx = ((tx[i] - ox) * q1) | 0, cy = ((ty[i] - oy) * q1) | 0;
      if (cx < 0) cx = 0; else if (cx >= nx) cx = nx - 1;
      if (cy < 0) cy = 0; else if (cy >= ny) cy = ny - 1;
      const c = cy * nx + cx;
      rank[i] = c; start[c + 1]++;
      const hi = r[i] * prm.range[mat[i]];
      hist[hi < 63 ? hi | 0 : 63]++;
    }
    W.m = m;
    if (!again) sort(nx * ny, n, m, start, rank, cellOf);

    const { asleep, big, dx: W_dx, dy: W_dy, h: W_h, hard, im, px, py, r: W_r, run, side, slot, sup0, vis, wx, wy, t: W_t, stir, ih } = W;
    const fall = E.gy * DT * DT;
    for (let s = 0; s < m; s++) {
      const i = slot[s], t = mat[i], ri = r[i];
      const dx = vx[i] * DT, dy = vy[i] * DT;
      wx[s] = tx[i]; wy[s] = ty[i]; W_dx[s] = dx; W_dy[s] = dy;
      px[s] = x[i]; py[s] = y[i];
      W_t[s] = t; sup0[s] = sup[i]; ih[s] = 0;
      W_r[s] = ri; W_h[s] = ri * prm.range[t]; big[s] = W_h[s] > cell ? 1 : 0;
      hard[s] = prm.solid[t]; asleep[s] = still[i] >= SLEEP_AFTER ? 1 : 0;
      stir[s] = die[i] || dx * dx + (dy - fall) * (dy - fall) > 0.03 ? 1 : 0; // disturbs sleepers beside it
      im[s] = 1 / (ri * ri * prm.dens[t]);
      run[s] = prm.runny[t]; vis[s] = prm.visc[t]; side[s] = prm.side[t];
    }
  }

  /** Apply the accumulated pressure, limited per material: goo creeps, liquid jumps. */
  function applyPressure() {
    const { m, qx, qy, wx, wy, r, hard, app, t } = W, { cap } = prm;
    for (let s = 0; s < m; s++) {
      let a = qx[s], b = qy[s];
      if (a === 0 && b === 0) continue;
      const lim = hard[s] ? r[s] * 0.5 + 1.6 * app[s] : r[s] * cap[t[s]];
      const l2 = a * a + b * b;
      if (l2 > lim * lim) { const k = lim / Math.sqrt(l2); a *= k; b *= k; }
      wx[s] += a; wy[s] += b;
    }
  }

  /** What the pile does to it. Leaves the new positions in qx/qy and velocities in dx/dy. */
  function settle() {
    const { m, slot, px, py, wx, wy, qx, qy, dx, dy, hard, asleep, poke, run, rho, sup, t, keep, app, moved } = W;
    const { still, mat } = S, S_sup = S.sup, DT2 = DT * DT;
    for (let s = 0; s < m; s++) {
      const i = slot[s], solid = hard[s], runny = run[s], q = t[s];
      let ex = wx[s] - px[s] + qx[s], ey = wy[s] - py[s] + qy[s];
      if (ex - ex !== 0 || ey - ey !== 0) { ex = 0; ey = 0; }
      const thick = rho[s] / prm.rho0[q];
      // a ledge counts as full support; sleepers only see part of their neighbours, so keep what they had
      if (S_sup[i] === 1 || (asleep[s] && S_sup[i] > sup[s])) sup[s] = S_sup[i];
      const carried = sup[s];
      const len = Math.sqrt(ex * ex + ey * ey);
      let hold = prm.body[q] * E.g * carried / (solid || thick < 1.25 ? 1 : 1 + 2.5 * (thick - 1.25)); // squashed goo gives way until it has its room back
      if (len > 0.3) hold *= prm.slide[q];
      const drag = 0.02 + carried * (solid ? 0.6 : 0.5 + 5 * (1 - runny) * (1 - runny));
      const thr = hold * DT2;
      const lull = carried > 0 && len < 0.16 ? (solid ? 14 : 5 + 9 * runny) : 0; // the last trembling dies down, or nothing would ever sleep
      let stuck = 0;
      if (len <= thr || len < 1e-7) { ex = 0; ey = 0; stuck = thr > 0 ? 1 : 0; }
      else {
        let k = (1 - thr / len) / (1 + (drag + lull) * DT);
        if (len * k > MAX_SPEED * DT) k = MAX_SPEED * DT / len;
        ex *= k; ey *= k;
      }
      if (asleep[s]) {
        // the push it sees is one-sided (sleepers do not list each other), so only a disturbance wakes it
        if (poke[s]) still[i] = 0;
        else { keep[s] = 1; moved[s] = 0; qx[s] = px[s]; qy[s] = py[s]; dx[s] = 0; dy[s] = 0; continue; }
      }
      keep[s] = 0; moved[s] = stuck ^ 1;
      // corrections may move a particle further than they speed it up, or crowded spots would explode
      const l1 = Math.sqrt(ex * ex + ey * ey), l0 = Math.sqrt(dx[s] * dx[s] + dy[s] * dy[s]);
      const gain = l1 - l0 - (solid ? (carried > 0 ? 0.04 : 0.12) + 0.8 * app[s] : carried > 0 ? 0.12 : 0.2);
      let k = 1 / DT;
      if (gain > 0) k *= (l1 - gain * (solid ? 0.95 : 0.7)) / l1;
      qx[s] = px[s] + ex; qy[s] = py[s] + ey; dx[s] = ex * k; dy[s] = ey * k;
      if (!solid && thick > 1.7 && l1 > 0.4 && squishBudget > 0 && rng.next() < 0.004) {
        squishBudget--; S.event(EV.SQUISH, px[s], py[s], Math.min(1, l1 / DT / 400) * 0.8, mat[i]);
      }
    }
  }

  /** The level has the last word, then everything is written back. */
  function commit() {
    const { m, slot, px, py, qx, qy, dx, dy, r, hard, run, sup, t, keep, ih, moved } = W;
    const { x, y, vx, vy, still, seed, mat, fresh, air, age, ft, ign, lie } = S;
    for (let s = 0; s < m; s++) {
      const i = slot[s];
      if (ign[i] >= 0 && (!ih[s] || age[i] > 0.4)) ign[i] = -1;
      if (keep[s]) { vx[i] = 0; vy[i] = 0; S.sup[i] = sup[s]; still[i] = still[i] < 250 ? still[i] + 1 : SLEEP_AFTER - 8; continue; }
      const solid = hard[s], q = t[s], runny = run[s];
      // goo does not line up in a perfect row on a ledge
      const e = r[s] * (solid ? 0.95 : 0.55 + 0.4 * seed[i]);
      let u = dx[s], v = dy[s], carried = sup[s];
      const C = solids.move(px[s], py[s], qx[s], qy[s], e);
      const nx = C.x, ny = C.y;
      if (nx - nx !== 0 || ny - ny !== 0 || u - u !== 0 || v - v !== 0) { x[i] = px[s]; y[i] = py[s]; vx[i] = 0; vy[i] = 0; continue; }
      let struck = 0;
      const top = C.ny < 0;
      if (C.ny !== 0) {
        const into = -v * C.ny;                    // > 0: against the face
        if (into > 0) {
          struck = into;
          const jt = prm.mu[q] * into + (top ? 0 : prm.cling[q] * Math.abs(u));
          u = Math.abs(u) > jt ? u - Math.sign(u) * jt : 0;
          v = 0;
          if (solid) { if (into > 45) { v = into * C.ny * (prm.bounce[q] - 0.12 * seed[i]); u += rng.signed() * into * 0.12; } }
          else if (into > 120) {
            u += rng.signed() * into * 0.55 * prm.spread[q];
            // some of it leaps back up out of the crater
            if (runny > 0.5 && into > 260 && rng.next() < 0.45 * runny) v = C.ny * into * (0.08 + 0.3 * rng.next());
          }
        }
        if (top && v > -30) carried = 1;
      }
      if (C.nx !== 0) {
        const into = -u * C.nx;
        if (into > 0) {
          if (into > struck) struck = into;
          const jt = Math.min(Math.abs(v), prm.mu[q] * into);
          v -= Math.sign(v) * jt;
          u = solid && into > 45 ? into * C.nx * prm.bounce[q] : 0;
          if (!solid && into > 120) v += rng.signed() * into * 0.4 * prm.spread[q];
        }
        v *= 1 - prm.cling[q];                     // creeps down the wall
        if (!solid && Math.abs(u) < 20 && !top) u = -C.nx * 6; // and stays on it
      }
      if (struck > 0) {
        if (struck > 110) S.event(solid ? EV.BOUNCE : EV.LAND, nx, ny, struck / 1400 * Math.min(1.4, r[s] / 4.5), mat[i]);
        fresh[i] = 0; air[i] = 0;
        if (moved[s] === 0 && struck > 30) moved[s] = 1;
      } else if (C.nx !== 0 || C.ny !== 0) { fresh[i] = 0; air[i] = 0; }
      if (fresh[i] | air[i]) {
        ft[i] += DT;
        const sp2 = u * u + v * v;
        if (ft[i] > 0.1 && carried > LAID) {
          if (sp2 > 14400) S.event(solid ? EV.BOUNCE : EV.LAND, nx, ny, Math.sqrt(sp2) / 1500, mat[i]);
          fresh[i] = 0; air[i] = 0;
        } else if ((ft[i] > 0.25 && sp2 < 6400) || ft[i] > 5) fresh[i] = 0;
      }
      S.sup[i] = carried > 0 ? carried : 0;
      const ddx = nx - x[i], ddy = ny - y[i];
      x[i] = nx; y[i] = ny; vx[i] = u; vy[i] = v;
      if (moved[s] && ddx * ddx + ddy * ddy > (0.004 + 0.022 * runny + 0.04 * solid)) still[i] = 0;
      else if (carried > 0 && still[i] < 255) still[i]++;
      if (u * u + v * v < 14400 || carried > 0.5) lie[i] += DT;
    }
  }

  /** Age, and the end of life: it sinks away, then leaves a stain. */
  function grow() {
    const { age, life, lie, die, r, r0, still, n } = S;
    for (let i = 0; i < n; i++) {
      age[i] += DT;
      if (still[i] >= SLEEP_AFTER) lie[i] += DT;
      if (!die[i]) { if (lie[i] < life[i] && age[i] < life[i] * 2 + 8) continue; die[i] = 1; still[i] = 0; }
      r[i] -= r0[i] * (die[i] === 2 ? SHRINK_FAST : SHRINK) * DT;
      if (still[i] > SLEEP_AFTER - 4) still[i] = SLEEP_AFTER - 4; // a shrinking pile keeps slumping
      if (!(r[i] > r0[i] * GONE)) { r[i] = r0[i] * GONE; S.stain(i); mark[i] = 1; }
    }
  }

  function substep(dt, f0, f1, fresh) {
    DT = dt; tick++; squishBudget = 3;
    reel();
    // sorting and listing is a quarter of the work: the second substep of a step reuses the first one's
    const again = !fresh && listed === S.n;
    gather(sim.doc.w, sim.doc.h, again);
    listed = S.n;
    if (W.m) {
      if (!again) listPairs(W);
      density(W, S, prm);
      pressure(W, bounce);
      if ((tick & 3) === 1) support(W); else W.sup.set(W.sup0.subarray(0, W.m)); // changes slowly, and guessing its branches is dear
      applyPressure();
      springs(W, S, prm);
      viscosity(W);
      if ((tick & 7) === 0) mix(W, S);
      settle();
      bodies.collide(f0, f1, DT, sim.time);
      commit();
    } else W.np = 0; // everything sleeps
    grow();
    for (let i = S.n - 1; i >= 0; i--) if (mark[i]) { S.remove(i); mark[i] = 0; listed = -1; }
    return W.np;
  }
  return { readEnv, substep, bodies };
}
