// One fixed substep: flight and landing, forces, neighbour solve, grip of the sheet, edges, trails, drying.
import { FX, EV, MAT } from '../core/consts.js';
import { DT as FINE_DT, Z_GRAVITY, MAX_SPEED, MAX_AIR_SPEED, OPEN_MARGIN, loosen } from './params.js';
import { createWork, layoutGrid, buildPairs, density, pressure, support, springs, viscosity, mix } from './pairs.js';
import { createNBody } from './nbody.js';

// the step of the substep being computed: FINE_DT, or twice that when the machine cannot keep up
let DT = FINE_DT, DT2 = DT * DT;
/** a property of material t, watered down by f toward liquid */
const thinned = (col, t, f) => col[t] + (col[MAT.B7] - col[t]) * f;
const SLEEP_AFTER = 30;          // substeps without moving
const WELL_PULL = 3;             // scales the masses life/ hands us
const WELL_SOFT2 = 34 * 34;
const TWIST = 0.03;              // space: a little of every pull goes sideways, so moons turn slowly
const SPLASH_CAP = 20;           // secondary droplets per substep
const TRAIL_MIN_R = 1;
const STUCK_FILM = 4.5;          // how much harder a lone thin droplet clings than a pool

export function createSolver(S, sim, prm, rng) {
  const W = createWork(S.max);
  const gravity = createNBody(S);
  // the parameters that depend on the room, refreshed when it changes
  const room = { rho0: 0, rhoN0: 0, kp: 0, kn: 0, cap: 0, coh: 0 };
  for (const k of Object.keys(room)) room[k] = new Float64Array(MAT.COUNT);
  const mark = new Uint8Array(S.max); // slots to remove at the end of the substep
  let tick = 0, last = '', wellSum = 0, dripBudget = 0, squishBudget = 0, cachedPull = false;

  const T = {
    gdx: 0, gdy: 1, useSup: false,
    bounce(i, closing) {
      const s = W.slot[i];
      if (rng.next() < 0.5) S.event(EV.BOUNCE, S.x[s], S.y[s], closing * 0.14, S.mat[s]);
    },
  };

  const wakeAll = () => { S.still.fill(0, 0, S.n); };

  function readEnv(env) {
    const g = env.gravity || [0, 0];
    const num = (v, d, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
    const E = W.env || (W.env = {});
    E.gx = num(g[0], 0, -4000, 4000); E.gy = num(g[1], 0, -4000, 4000);
    E.grip = num(env.grip, 1, 0, 1); E.nbodyG = num(env.nbodyG, 0, 0, 5);
    E.box = env.bounds === 'box'; E.wrap = env.bounds === 'wrap';
    E.autoDry = !!env.autoDry; E.dryTime = num(env.dryTime, 1.2, 0.05, 600);
    E.g = Math.hypot(E.gx, E.gy);
    T.gdx = E.g > 1 ? E.gx / E.g : 0; T.gdy = E.g > 1 ? E.gy / E.g : 1;
    T.useSup = E.g > 1 && E.grip < 0.5;
    const key = `${E.gx}|${E.gy}|${E.grip}|${E.nbodyG > 0}|${E.box}|${E.wrap}`;
    if (key !== last) { last = key; loosen(prm, room, E.grip); wakeAll(); cachedPull = false; }
    // wells: life/ may hand over a new array every frame, so compare what is in it
    let sum = 0;
    const ws = sim.wells || [];
    for (let i = 0; i < ws.length; i++) sum += ws[i].x * 1.3 + ws[i].y * 2.7 + ws[i].mass * 1e-3 + 1;
    if (!(Math.abs(sum - wellSum) < 0.5)) { wellSum = sum; wakeAll(); }
    return E;
  }

  function splash(i, speed) {
    // a few small droplets thrown up and out of the crater
    const k = 1 + ((rng.next() * 2.6) | 0);
    const x = S.x[i], y = S.y[i];
    for (let c = 0; c < k; c++) {
      const j = S.alloc();
      if (j < 0) return c;
      const t = rng.next() * 6.2832, v = speed * (0.12 + 0.3 * rng.next());
      S.x[j] = x; S.y[j] = y; S.z[j] = 0.5;
      S.vx[j] = S.vx[i] * 0.35 + Math.cos(t) * v; S.vy[j] = S.vy[i] * 0.35 + Math.sin(t) * v;
      S.vz[j] = 90 + speed * (0.1 + 0.2 * rng.next());
      S.r[j] = Math.max(0.7, S.r[i] * (0.28 + 0.24 * rng.next()));
      S.cr[j] = S.cr[i]; S.cg[j] = S.cg[i]; S.cb[j] = S.cb[i]; S.a[j] = S.a[i]; S.wet[j] = S.wet[i];
      S.mat[j] = S.mat[i]; S.fx[j] = (S.fx[i] & ~FX.STRAND) | FX.SPLASH; S.seed[j] = rng.next();
    }
    S.r[i] *= 0.95;
    return k;
  }

  /** Everything with z > 0. */
  function fly(E, w, h) {
    const { x, y, z, vx, vy, vz, r, mat, fx, wet } = S;
    const wind = sim.wind, wd = wind && wind.data && wind.w > 1 && wind.h > 1 ? wind.data : null;
    const n = S.n, wells = sim.wells || [], roomy = S.max * 0.85;
    // a wall seen from the front barely bends the short flight; in a tank it is a real throw
    const fall = 1 - 0.75 * E.grip, gx = E.gx * fall * DT, gy = E.gy * fall * DT;
    let splashes = 0;
    for (let i = 0; i < n; i++) {
      if (!(z[i] > 0)) continue;
      const m = mat[i], light = 4 / r[i];
      let u = vx[i] + gx, v = vy[i] + gy;
      const air = 1 - 0.22 * light * DT;
      u *= air; v *= air;
      if (E.nbodyG > 0) { u += S.gx[i] * DT; v += S.gy[i] * DT; }
      for (let q = 0; q < wells.length; q++) {
        const k = wells[q], dx = k.x - x[i], dy = k.y - y[i], d2 = dx * dx + dy * dy + WELL_SOFT2;
        const f = WELL_PULL * k.mass / (d2 * Math.sqrt(d2)) * DT;
        if (f === f) { u += dx * f; v += dy * f; }
      }
      if (wd) {
        let cx = (x[i] / w * wind.w) | 0, cy = (y[i] / h * wind.h) | 0;
        if (cx < 0) cx = 0; else if (cx >= wind.w) cx = wind.w - 1;
        if (cy < 0) cy = 0; else if (cy >= wind.h) cy = wind.h - 1;
        const o = (cy * wind.w + cx) * 2, a = wd[o], b = wd[o + 1];
        if (a * a + b * b > 4) { const k = Math.min(0.2, 1.4 * light * DT); u += (a - u) * k; v += (b - v) * k; }
      }
      const sp2 = u * u + v * v;
      if (!(sp2 < MAX_AIR_SPEED * MAX_AIR_SPEED)) {
        const k = sp2 > 0 && sp2 < 1e30 ? MAX_AIR_SPEED / Math.sqrt(sp2) : 0;
        u = k ? u * k : 0; v = k ? v * k : 0;
      }
      let q = vz[i] - Z_GRAVITY * DT;
      if (!(q > -MAX_AIR_SPEED)) q = -MAX_AIR_SPEED; else if (q > MAX_AIR_SPEED) q = MAX_AIR_SPEED;
      x[i] += u * DT; y[i] += v * DT;
      let zz = z[i] + q * DT;
      if (E.box) {
        const e = r[i] * 0.7;
        if (x[i] < e) { x[i] = e; u = Math.abs(u) * 0.35; } else if (x[i] > w - e) { x[i] = w - e; u = -Math.abs(u) * 0.35; }
        if (y[i] < e) { y[i] = e; v = Math.abs(v) * 0.35; } else if (y[i] > h - e) { y[i] = h - e; v = -Math.abs(v) * 0.35; }
      } else if (E.wrap) { x[i] = wrapTo(x[i], w); y[i] = wrapTo(y[i], h); }
      else if (!(x[i] > -OPEN_MARGIN && x[i] < w + OPEN_MARGIN
        && y[i] > -OPEN_MARGIN && y[i] < h + OPEN_MARGIN)) mark[i] = 1;

      if (!(zz > 0)) { // landed
        const hit = -q, sp = Math.sqrt(u * u + v * v);
        const onSheet = x[i] >= 0 && x[i] <= w && y[i] >= 0 && y[i] <= h;
        zz = 0;
        if (prm.solid[m]) {
          const up = hit * (0.52 - 0.12 * S.seed[i]) * (E.grip > 0 ? 1 : 0.6);
          const keep = 1 - 0.25 * E.grip;
          u *= keep; v *= keep;
          if (up > 85) {
            // lumps are not round, so they hop off sideways a bit
            const j = up * 0.16;
            u += rng.signed() * j; v += rng.signed() * j;
            q = up; zz = 0.01;
          } else q = 0;
          if (hit > 110 && onSheet) S.event(EV.BOUNCE, x[i], y[i], hit / 1300 * Math.min(1.4, r[i] / 5), m);
        } else {
          const runny = Math.max(prm.runny[m], wet[i] * 0.95);
          const keep = 1 - E.grip * Math.min(0.92, 0.42 + 0.55 * prm.sticky[m] - 0.12 * runny);
          u *= keep; v *= keep;
          const strand = fx[i] & FX.STRAND, spread = Math.max(prm.spread[m], wet[i] * 0.8);
          if (!strand && spread > 0) {
            const t = rng.next() * 6.2832, k = spread * hit * 0.42 * Math.sqrt(rng.next()) * (0.35 + 0.65 * E.grip);
            u += Math.cos(t) * k; v += Math.sin(t) * k;
          }
          const energy = Math.sqrt(hit * hit + sp * sp * 0.4);
          if (onSheet) {
            if (energy > 60) S.event(EV.LAND, x[i], y[i], energy / 1500 * Math.min(1.5, r[i] / 4), m);
            if (!(fx[i] & FX.SPLASH) && !strand && E.grip > 0 && splashes < SPLASH_CAP && S.n < roomy
              && rng.next() < spread * (energy - 260) / 2600) {
              vx[i] = u; vy[i] = v;
              splashes += splash(i, energy);
            }
          }
          q = 0;
        }
        S.still[i] = 0; S.rest[i] = 0;
      }
      z[i] = zz; vz[i] = zz > 0 ? q : 0; vx[i] = u; vy[i] = v;
    }
  }

  const wrapTo = (v, size) => { v %= size; return v < 0 ? v + size : v < size ? v : 0; };

  /** Forces, predicted positions, and copies in cell order. */
  function gather(E, w, h) {
    layoutGrid(W, w, h, E.wrap);
    const { x, y, z, vx, vy, r, mat, wet, still, sup, n } = S;
    const { rank, cellOf, start, hist, tx, ty, nx, ny, cw, ch, ox, oy, cell } = W;
    const wells = sim.wells || [], wind = sim.wind;
    const wd = wind && wind.data && wind.w > 1 && wind.h > 1 ? wind.data : null;
    const pull = E.nbodyG > 0;
    let m = 0;
    for (let i = 0; i < n; i++) {
      if (z[i] > 0) { rank[i] = -1; continue; }
      m++;
      let u = vx[i], v = vy[i];
      if (still[i] < SLEEP_AFTER) {
        u += E.gx * DT; v += E.gy * DT;
        if (pull) {
          u += (S.gx[i] - S.gy[i] * TWIST) * DT; v += (S.gy[i] + S.gx[i] * TWIST) * DT;
        }
        for (let q = 0; q < wells.length; q++) {
          const k = wells[q], dx = k.x - x[i], dy = k.y - y[i], d2 = dx * dx + dy * dy + WELL_SOFT2;
          const f = WELL_PULL * k.mass / (d2 * Math.sqrt(d2)) * DT;
          if (f === f) { u += dx * f; v += dy * f; }
        }
        const runny = prm.runny[mat[i]];
        if (wd && runny > 0.6) {
          let cx = (x[i] / w * wind.w) | 0, cy = (y[i] / h * wind.h) | 0;
          if (cx < 0) cx = 0; else if (cx >= wind.w) cx = wind.w - 1;
          if (cy < 0) cy = 0; else if (cy >= wind.h) cy = wind.h - 1;
          const o = (cy * wind.w + cx) * 2, a = wd[o], b = wd[o + 1];
          if (a * a + b * b > 900) { u += (a - u) * 0.5 * runny * DT; v += (b - v) * 0.5 * runny * DT; }
        }
        const sp2 = u * u + v * v;
        if (!(sp2 < MAX_SPEED * MAX_SPEED)) {
          const k = sp2 > 0 && sp2 < 1e30 ? MAX_SPEED / Math.sqrt(sp2) : 0;
          if (k) { u *= k; v *= k; } else { u = 0; v = 0; }
        }
      } else { u = 0; v = 0; }
      vx[i] = u; vy[i] = v;
      let a = x[i] + u * DT, b = y[i] + v * DT;
      if (E.wrap) { a = wrapTo(a, w); b = wrapTo(b, h); }
      tx[i] = a; ty[i] = b;
      let cx = ((a - ox) / cw) | 0, cy = ((b - oy) / ch) | 0;
      if (cx < 0) cx = 0; else if (cx >= nx) cx = nx - 1;
      if (cy < 0) cy = 0; else if (cy >= ny) cy = ny - 1;
      const c = cy * nx + cx;
      rank[i] = c; start[c + 1]++;
      const hi = r[i] * prm.range[mat[i]];
      hist[hi < 63 ? hi | 0 : 63]++;
    }
    W.m = m;
    const nc = nx * ny;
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

    const {
      asleep: W_asleep, big: W_big, body: W_body, cap: W_cap, coh: W_coh, drag: W_drag, dx: W_dx, dy: W_dy,
      h: W_h, hard: W_hard, hold: W_hold, im: W_im, kn: W_kn, kp: W_kp, px: W_px, py: W_py, r: W_r,
      rho0: W_rho0, rhoN0: W_rhoN0, run: W_run, side: W_side, slot: W_slot, sup0: W_sup0, vis: W_vis, wx: W_wx, wy: W_wy,
    } = W;
    const { body: p_body, dens: p_dens, drag: p_drag, hold: p_hold, range: p_range, runny: p_runny,
      side: p_side, solid: p_solid, visc: p_visc } = prm;
    const { cap: m_cap, coh: m_coh, kn: m_kn, kp: m_kp, rho0: m_rho0, rhoN0: m_rhoN0 } = room;
    const limit = Math.min(cell, cw, ch);
    for (let s = 0; s < m; s++) {
      const i = W_slot[s], t = mat[i], q = wet[i];
      W_wx[s] = tx[i]; W_wy[s] = ty[i];
      const dx = vx[i] * DT, dy = vy[i] * DT;
      W_dx[s] = dx; W_dy[s] = dy; W_px[s] = tx[i] - dx; W_py[s] = ty[i] - dy;
      const ri = r[i];
      W_sup0[s] = sup[i];
      W_r[s] = ri; W_h[s] = ri * p_range[t]; W_big[s] = W_h[s] > limit ? 1 : 0;
      W_hard[s] = p_solid[t]; W_asleep[s] = still[i] >= SLEEP_AFTER ? 1 : 0;
      W_im[s] = 1 / (ri * ri * p_dens[t]);
      let f = p_solid[t] ? 0 : q; // water does not soften a pellet
      if (f < 0.02) f = 0;
      if (f === 0) {
        W_run[s] = p_runny[t]; W_rho0[s] = m_rho0[t]; W_rhoN0[s] = m_rhoN0[t]; W_kp[s] = m_kp[t];
        W_kn[s] = m_kn[t]; W_coh[s] = m_coh[t]; W_cap[s] = m_cap[t]; W_vis[s] = p_visc[t];
        W_hold[s] = p_hold[t]; W_drag[s] = p_drag[t]; W_body[s] = p_body[t]; W_side[s] = p_side[t];
      } else {
        W_run[s] = thinned(p_runny, t, f);
        W_rho0[s] = thinned(m_rho0, t, f);
        W_rhoN0[s] = thinned(m_rhoN0, t, f);
        W_kp[s] = thinned(m_kp, t, f);
        W_kn[s] = thinned(m_kn, t, f);
        W_coh[s] = thinned(m_coh, t, f);
        W_cap[s] = thinned(m_cap, t, f);
        W_vis[s] = thinned(p_visc, t, f);
        W_hold[s] = thinned(p_hold, t, f);
        W_drag[s] = thinned(p_drag, t, f);
        W_body[s] = thinned(p_body, t, f);
        W_side[s] = thinned(p_side, t, f);
      }
    }
  }

  /** Apply the accumulated pressure, limited per material: goo creeps, liquid jumps. */
  function applyPressure() {
    const { m, qx, qy, wx, wy, cap, r, hard } = W;
    for (let s = 0; s < m; s++) {
      let a = qx[s], b = qy[s];
      if (a === 0 && b === 0) continue;
      const lim = hard[s] ? r[s] * 0.5 + 1.6 * W.app[s] : r[s] * cap[s];
      const l2 = a * a + b * b;
      if (l2 > lim * lim) { const k = lim / Math.sqrt(l2); a *= k; b *= k; }
      wx[s] += a; wy[s] += b;
    }
  }

  function finish(E, w, h) {
    const { m, slot, px, py, wx, wy, qx, qy, dx, dy, r, hard, asleep, poke, run, rho, rho0, sup } = W;
    const { x, y, vx, vy, still, rest, trail, mat, fx, seed, wet, held } = S;
    const wetDry = 1 - DT / 3.5;
    for (let s = 0; s < m; s++) {
      const i = slot[s], solid = hard[s], runny = run[s];
      let ex = wx[s] - px[s] + qx[s], ey = wy[s] - py[s] + qy[s];
      if (ex !== ex || ey !== ey) { ex = 0; ey = 0; }
      const thick = rho[s] / rho0[s];
      // the floor counts as full support; sleepers only see part of their neighbours, so keep what they had
      if (S.sup[i] === 1 || (asleep[s] && S.sup[i] > sup[s])) sup[s] = S.sup[i];

      // who holds it: the sheet (grip) or the pile under it (support)
      let hold = 0, drag = 0, lane = 0.3;
      if (E.grip > 0) {
        hold = W.hold[s] * E.grip;
        if (!solid) {
          // deep goo rides on goo, not on the sheet, so its own weight can win
          if (thick > 1.2) hold /= 1 + (0.12 + 0.6 * runny) * (thick - 1.2);
          if (runny > 0.5) { // a lone thin droplet clings, a pool runs
            const film = rho[s] < 1.2 ? 1 - rho[s] / 1.2 : 0;
            hold *= (1 + STUCK_FILM * film * (0.3 + seed[i])) * 3.4 / (r[s] + 0.2);
            // no wall is perfectly even: some lanes are slicker, so a wet edge breaks up into fingers,
            // and what runs beside a lane is drawn into it. across/along are relative to gravity.
            const along = x[i] * T.gdx + y[i] * T.gdy;
            const c = (x[i] * T.gdy - y[i] * T.gdx) + 8 * Math.sin(along * 0.013 + x[i] * 0.017);
            const ph = c * 0.1 + 2.2 * Math.sin(c * 0.029 + 1) + 1.4 * Math.sin(c * 0.0113 + along * 0.004);
            lane = 0.5 + 0.5 * Math.sin(ph);
            if (E.g > 1 && ex * T.gdx + ey * T.gdy > 0.15) {
              const pull = -Math.cos(ph) * 0.22 * (ex * T.gdx + ey * T.gdy);
              ex += T.gdy * pull; ey -= T.gdx * pull;
            }
            hold *= 0.35 + 2.2 * lane;
          }
        }
        drag = W.drag[s] * E.grip * (0.7 + lane);
        if (held[i] > 0) {
          hold *= 1 - 0.9 * held[i]; drag *= 1 - 0.9 * held[i];
          held[i] = held[i] > 0.02 ? held[i] * 0.72 : 0;
        }
      }
      if (T.useSup) {
        const b = W.body[s] * E.g * sup[s] / (solid || thick < 1.5 ? 1 : 1 + 0.35 * (thick - 1.5));
        if (b > hold) hold = b;
        drag += sup[s] * (solid ? 0.6 : 0.5 + 5 * (1 - runny) * (1 - runny));
      } else if (E.grip === 0) drag += thick > 0.7 ? 0.35 : 0.02; // clumps lose wild spin, loose bits fly on
      const len = Math.sqrt(ex * ex + ey * ey);
      const moving = len > 0.12;
      const thr = hold * DT2 * (solid && moving ? 0.86 : 1);
      let stuck = false;
      if (len <= thr || len < 1e-7) { ex = 0; ey = 0; stuck = thr > 0; }
      else {
        let k = (1 - thr / len) / (1 + drag * DT);
        if (len * k > MAX_SPEED * DT) k = MAX_SPEED * DT / len;
        ex *= k; ey *= k;
      }

      if (asleep[s]) {
        if (poke[s] || !stuck) still[i] = 0;
        if (stuck) { vx[i] = 0; vy[i] = 0; if (E.autoDry && dry(i, s, E, thick)) mark[i] = 1; continue; }
      }

      // corrections may move a particle further than they speed it up, or crowded spots would explode
      let ux = ex, uy = ey;
      const l1 = Math.sqrt(ex * ex + ey * ey), l0 = Math.sqrt(dx[s] * dx[s] + dy[s] * dy[s]);
      const gain = l1 - l0 - (solid ? 0.12 + 0.8 * W.app[s] : 0.2);
      if (gain > 0) { const k = (l1 - gain * (solid ? 0.95 : 0.7)) / l1; if (k < 1) { ux *= k; uy *= k; } }
      let nx = px[s] + ex, ny = py[s] + ey, u = ux / DT, v = uy / DT, floor = 0;

      if (E.box) {
        // goo pressed on the glass sits at slightly different depths, or it would line up in one row
        const e = r[s] * (solid ? 0.95 : 0.4 + 1.1 * seed[i]), over = 0.05;
        const lo = nx < e + over, hi = nx > w - e - over, up = ny < e + over, dn = ny > h - e - over;
        if (lo || hi) {
          nx = lo ? Math.max(nx, e) : Math.min(nx, w - e);
          if (lo ? u < 0 : u > 0) { floorHit(i, s, Math.abs(u), solid); u *= solid ? -0.45 : 0; if (!solid) v += kick; }
          if (T.gdx * (lo ? -1 : 1) > 0.3) floor = 1;
        }
        if (up || dn) {
          ny = up ? Math.max(ny, e) : Math.min(ny, h - e);
          if (up ? v < 0 : v > 0) { floorHit(i, s, Math.abs(v), solid); v *= solid ? -0.45 : 0; if (!solid) u += kick; }
          if (T.gdy * (up ? -1 : 1) > 0.3) floor = 1;
        }
        if (solid && Math.abs(u) + Math.abs(v) < 14 && floor) { u *= 0.8; v = 0; }
      } else if (E.wrap) { nx = wrapTo(nx, w); ny = wrapTo(ny, h); }
      else if (!(nx > -OPEN_MARGIN && nx < w + OPEN_MARGIN && ny > -OPEN_MARGIN && ny < h + OPEN_MARGIN)) mark[i] = 1;
      S.sup[i] = floor ? 1 : sup[s] > 0 ? sup[s] : 0;

      x[i] = nx; y[i] = ny; vx[i] = u; vy[i] = v;
      if (wet[i] > 0) wet[i] = wet[i] > 0.01 ? wet[i] * wetDry : 0;

      const speed = l1 / DT;
      if (stuck) {
        if (still[i] < 255) still[i]++;
        if (still[i] > 40) S.run[i] = 0;
      } else {
        still[i] = 0;
        if (speed > 25) rest[i] = 0;
      }
      if (speed < 8) {
        if (E.autoDry && dry(i, s, E, thick)) mark[i] = 1; else if (!E.autoDry) rest[i] += DT;
      } else if (!solid && runny > 0.5 && E.grip > 0 && E.autoDry) slide(i, l1, speed, E, thick, runny);

      if (!solid && thick > 1.7 && speed > 45 && squishBudget > 0 && rng.next() < 0.004) {
        squishBudget--; S.event(EV.SQUISH, nx, ny, Math.min(1, speed / 400) * 0.8, mat[i]);
      }
    }
  }

  let kick = 0;
  /** hitting a wall of the tank: sound, and splashing liquid turns sideways */
  function floorHit(i, s, speed, solid) {
    kick = 0;
    if (solid) {
      if (speed > 90) S.event(EV.BOUNCE, S.x[i], S.y[i], speed / 900, S.mat[i]);
    } else if (speed > 120) {
      kick = rng.signed() * speed * 0.45 * W.run[s];
      if (rng.next() < 0.5) S.event(EV.LAND, S.x[i], S.y[i], speed / 1400, S.mat[i]);
    }
  }

  /** @returns {boolean} true when it has dried into the painting (already queued) */
  function dry(i, s, E, thick) {
    const t = (S.rest[i] += DT);
    let k;
    if (W.hard[s]) k = 0.7;
    else {
      const d = thick < 2.2 ? thick : 2.2;
      k = 0.5 + 0.45 * d + 0.7 * W.run[s] * d; // thin first, the middle of a big wet pool last
    }
    if (t < E.dryTime * k * (0.85 + 0.3 * S.seed[i])) return false;
    S.bake(i);
    return true;
  }

  /** A running drip marks its path and is used up by it. */
  function slide(i, dist, speed, E, thick, runny) {
    const thin = thick < 1.1;
    if (!S.run[i] && speed > 22 && E.g > 1) {
      S.run[i] = 1;
      if (dripBudget > 0 && rng.next() < 0.25) {
        dripBudget--;
        S.event(EV.DRIP, S.x[i], S.y[i], 0.25 + 0.4 * rng.next(), S.mat[i]);
      }
    }
    const r = S.r[i];
    S.trail[i] += dist;
    if (S.trail[i] > r * (thin ? 0.85 : 3.2)) {
      S.trail[i] = 0;
      S.bake(i, r * (0.5 + 0.12 * S.seed[i] + 0.9 * (1 - runny)), S.a[i] * 0.92);
    }
    // a lone drip runs a hand's width or two, a fed stream about half the sheet; thicker stuff gives up sooner
    S.r[i] = r - dist * (thin ? 0.012 : 0.004) * (0.45 + 1.3 * S.seed[i]) * (1.7 - 0.7 * runny);
    if (S.r[i] < TRAIL_MIN_R && !(S.fx[i] & FX.SPLASH)) { S.bake(i); mark[i] = 1; }
    else if (S.r[i] < 0.5) { S.bake(i); mark[i] = 1; }
  }

  function sweep() {
    for (let i = S.n - 1; i >= 0; i--) if (mark[i]) { S.remove(i); mark[i] = 0; }
  }

  function grow() { const { age, n } = S, dt = DT; for (let i = 0; i < n; i++) age[i] += dt; }

  function substep(E, dt) {
    DT = dt; DT2 = dt * dt;
    const w = sim.doc.w, h = sim.doc.h;
    tick++;
    dripBudget = 6; squishBudget = 3;
    if (E.nbodyG > 0) { gravity(E.nbodyG, w, h, E.wrap, prm.dens, !cachedPull); cachedPull = true; }
    fly(E, w, h);
    gather(E, w, h);
    if (W.m) {
      buildPairs(W);
      density(W, S);
      pressure(W, T);
      if (T.useSup) { // changes slowly: every other substep will do
        if (tick & 1) support(W, T); else W.sup.set(W.sup0.subarray(0, W.m));
      }
      applyPressure();
      springs(W, S, prm);
      viscosity(W, E.nbodyG > 0 && E.grip === 0);
      if ((tick & 3) === 0) mix(W, S);
      finish(E, w, h);
    } else W.np = 0;
    grow();
    sweep();
    return W.np;
  }
  return { readEnv, substep, wakeAll };
}
