// The part of the solver that looks at neighbours: uniform grid (counting sort), pair list, density,
// pressure and contacts, tube springs, viscosity, support, colour mixing.
//
// Everything here works on scratch copies in cell order (W.*), so neighbours sit next to each other in
// memory. Pressure and viscosity follow Clavet et al. 2005 (double density relaxation, pairwise
// impulses), in displacement form: velocities are "units moved this substep".
import { GRID_MARGIN } from './params.js';

const PAIRS_EACH = 26;      // neighbours one particle may list: bounds the cost of a silly pile-up
const PAIRS_BIG = 80;
const SLACK = 2.4;            // twice the extra distance the list covers, so it still holds a substep later
const MIN_CELL = 8;
const F = ['px', 'py', 'dx', 'dy', 'wx', 'wy', 'qx', 'qy', 'r', 'h', 'rho', 'rhn', 'P', 'N', 'ux', 'uy', 'im', 'vis',
  'run', 'side', 'sup', 'sup0', 'app'];
export const AIR_BREAK = 150;       // how far a tube that is still flying may stretch
/** a tube wants its particles this many radius sums apart */
export const TUBE = 0.86;

export function createWork(max) {
  const W = { m: 0, np: 0, cell: 14, nx: 1, ny: 1, ox: 0, oy: 0 };
  for (const k of F) W[k] = new Float64Array(max);
  W.slot = new Int32Array(max);     // sorted -> particle slot
  W.rank = new Int32Array(max);     // particle slot -> sorted, -1 = not taking part
  W.cellOf = new Int32Array(max);
  W.tx = new Float64Array(max); W.ty = new Float64Array(max);
  for (const k of ['hard', 'asleep', 'big', 'poke', 'stir', 't', 'keep', 'ih', 'moved', 'hitb']) W[k] = new Uint8Array(max);
  const cap = max * PAIRS_EACH;
  W.cj = new Int32Array(cap);
  W.cs = new Int32Array(max + 1);   // where each particle's run of pairs begins
  W.pw = new Float32Array(cap); W.pnx = new Float32Array(cap); W.pny = new Float32Array(cap);
  W.pm = new Float32Array(cap);     // share of a correction that the first of the pair takes
  W.start = new Int32Array(2); W.awk = new Uint8Array(2); // awk: somebody in this cell is awake
  W.hist = new Int32Array(64);
  W.la = new Int32Array(max * 2); W.lb = new Int32Array(max * 2);
  W.lrest = new Float64Array(max * 2); W.lk = new Float64Array(max * 2); W.llim = new Float64Array(max * 2);
  return W;
}

/** Choose the grid for this substep. The cell fits nearly all particles; the few larger ones ("big")
 *  search several cells instead, so one wombat cube does not make every cell huge. */
export function layoutGrid(W, w, h) {
  const hist = W.hist;
  let total = 0;
  for (let b = 0; b < 64; b++) total += hist[b];
  if (total > 0) {
    let acc = 0, b = 0;
    while (b < 63 && (acc += hist[b]) < total * 0.96) b++;
    W.cell = Math.max(MIN_CELL, b + 1);
  }
  hist.fill(0);
  W.ox = W.oy = -GRID_MARGIN;
  W.nx = Math.ceil((w + 2 * GRID_MARGIN) / W.cell) + 1; W.ny = Math.ceil((h + 2 * GRID_MARGIN) / W.cell) + 1;
  const need = W.nx * W.ny + 1;
  if (W.start.length < need) { W.start = new Int32Array(need + 256); W.awk = new Uint8Array(need + 512); }
  W.start.fill(0, 0, need);
}

/** Lists candidate pairs without branching on the distance test (it is a coin toss, and mispredicted
 *  branches would cost more than the arithmetic). */
export function listPairs(W) {
  const { awk, m, wx, wy, h, start, nx, ny, big, asleep, cj: pj, cellOf, cell, cs } = W;
  const cap = pj.length - 1;
  let np = 0, anyBig = 0;
  awk.fill(0, 0, nx * ny);
  for (let i = 0; i < m; i++) { anyBig |= big[i]; if (!asleep[i]) awk[cellOf[i]] = 1; }
  for (let i = 0; i < m; i++) {
    const xi = wx[i], yi = wy[i], hi = h[i], hs = hi + SLACK, c = cellOf[i], ai = asleep[i], bi = big[i];
    cs[i] = np;
    const cx = c % nx, cy = (c / nx) | 0;
    if (ai && !bi) { // sleepers list only who is awake, and mostly nobody is
      const e = c + nx - 1;
      if (!(awk[c] | awk[c + 1] | awk[e] | awk[e + 1] | awk[e + 2])) continue;
    }
    const reach = bi ? Math.ceil(hi / cell) : 1;
    const limit = np + (bi ? PAIRS_BIG : PAIRS_EACH);
    const stop = limit < cap ? limit : cap;
    // ordinary particles look at half of the neighbourhood (each pair once); big ones at all of it
    for (let gy = bi ? -reach : 0; gy <= reach && np < stop; gy++) {
      const y = cy + gy;
      if (y < 0 || y >= ny) continue;
      const row = y * nx;
      let x0 = cx + (!bi && gy === 0 ? 0 : -reach), x1 = cx + reach;
      if (x0 < 0) x0 = 0;
      if (x1 >= nx) x1 = nx - 1;
      // the cells of a row are one contiguous run of particles
      const from = !bi && gy === 0 ? i + 1 : start[row + x0], end = start[row + x1 + 1];
      if (!anyBig && !ai) {
        for (let j = from; j < end && np < stop; j++) {
          const dx = wx[j] - xi, dy = wy[j] - yi, s = hs + h[j];
          pj[np] = j;
          np += +(4 * (dx * dx + dy * dy) < s * s);
        }
        continue;
      }
      for (let j = from; j < end && np < stop; j++) {
        if (ai && asleep[j]) continue;
        if (big[j]) {
          if (!bi) continue; // the big one lists it
          if (h[j] > hi || (h[j] === hi && j >= i)) continue;
        }
        const dx = wx[j] - xi, dy = wy[j] - yi, s = hs + h[j];
        pj[np] = j;
        np += +(4 * (dx * dx + dy * dy) < s * s);
      }
    }
  }
  W.np = cs[m] = np;
}

// The passes below go through the pairs particle by particle: what belongs to the first of the pair stays in
// registers, only the second is looked up.

/** The listed pairs as they are now (weight, normal, mass share), and the density they add up to. Pairs that
 *  are out of reach stay in with weight 0: sorting them out costs a mispredicted branch each, which is
 *  more than carrying them along. */
export function density(W, S, prm) {
  const { cs, cj, pw, pnx, pny, pm, im, wx, wy, h, rho, rhn, m, asleep, slot, P, N, t } = W;
  const { rho0, rhoN0, kp, kn, coh } = prm;
  rho.fill(0, 0, m); rhn.fill(0, 0, m);
  for (let i = 0; i < m; i++) {
    const xi = wx[i] - 1e-4, yi = wy[i], hi = h[i], mi = im[i], to = cs[i + 1]; // the hair: no pair has distance 0
    let r2 = 0, r3 = 0;
    for (let k = cs[i]; k < to; k++) {
      const j = cj[k], dx = wx[j] - xi, dy = wy[j] - yi, d = Math.sqrt(dx * dx + dy * dy) + 1e-6, g = 1 / d;
      const o = 1 - 2 * d / (hi + h[j]), w = 0.5 * (o + Math.abs(o)), w2 = w * w, w3 = w2 * w;
      pw[k] = w; pnx[k] = dx * g; pny[k] = dy * g; pm[k] = mi / (mi + im[j]);
      r2 += w2; r3 += w3; rho[j] += w2; rhn[j] += w3;
    }
    rho[i] += r2; rhn[i] += r3;
  }
  const cached = S.rho;
  for (let i = 0; i < m; i++) {
    const s = slot[i], q = t[i];
    // sleepers do not list each other, so what they see now is partial
    if (asleep[i] && cached[s] > rho[i]) rho[i] = cached[s]; else cached[s] = rho[i];
    let p = rho[i] - rho0[q];
    if (p > 9) p = 9; else if (p < -coh[q]) p = -coh[q];
    P[i] = kp[q] * p;
    let v = rhn[i] - rhoN0[q];
    if (v < 0) v = 0; else if (v > 12) v = 12;
    N[i] = kn[q] * v;
  }
}

/** Pressure (goo) and contacts (solids), accumulated in qx/qy. */
export function pressure(W, bounce) {
  const { cs, cj, pw, pnx, pny, pm, qx, qy, dx, dy, r, h, P, N, hard, m, app, run, asleep, poke, stir } = W;
  qx.fill(0, 0, m); qy.fill(0, 0, m); app.fill(0, 0, m); poke.fill(0, 0, m);
  for (let i = 0; i < m; i++) {
    const from = cs[i], to = cs[i + 1];
    if (from === to) continue;
    const hi = hard[i], hhi = h[i], Pi = P[i], Ni = N[i], ri = r[i], ui = dx[i], vi = dy[i], ai = asleep[i], si = stir[i];
    let sx = 0, sy = 0;
    for (let k = from; k < to; k++) {
      const j = cj[k], w = pw[k], nx = pnx[k], ny = pny[k], hij = 0.5 * (hhi + h[j]), hj = hard[j];
      if (ai) { if (stir[j]) poke[i] = 1; } else if (si) poke[j] = 1;
      let D = 0;
      if (hi | hj) {
        const d = (1 - w) * hij, both = hi & hj;
        const sum = both ? ri + r[j] : hi ? ri + 0.6 * r[j] : 0.6 * ri + r[j];
        if (d >= sum) continue;
        const a = (ui - dx[j]) * nx + (vi - dy[j]) * ny; // closing distance this substep
        D = (sum - d) * (both ? 0.42 : 0.16 - 0.15 * Math.sqrt(hi ? run[j] : run[i])); // the runnier, the easier a lump sinks in
        if (a > 0) {
          if (a > app[i]) app[i] = a;
          if (a > app[j]) app[j] = a;
          if (both && a > 0.42) {
            const b = 1.5 * a;
            if (b > D) D = b;
            if (a > 0.7) bounce(i, a);
          }
        }
        const lim = 0.5 * (ri < r[j] ? ri : r[j]) + 1.5 * (a > 0 ? a : 0);
        if (D > lim) D = lim;
      } else D = hij * 0.5 * w * (Pi + P[j] + (Ni + N[j]) * w);
      const a = D * pm[k], b = D - a;
      sx -= nx * a; sy -= ny * a; qx[j] += nx * b; qy[j] += ny * b;
    }
    qx[i] += sx; qy[i] += sy;
  }
}

/** How well each particle is carried by what is below it: 1 on a ledge, passed upward with a small
 *  loss, sideways with a big one (an overhang of stiff goo holds for a few lumps, then sags). This is
 *  what lets a pile keep its shape: whatever is carried has static friction against its own pile.
 *  Liquid does not carry anything stiffer than itself. Down is +y. */
export function support(W) {
  const { cs, cj, pw, pny, hard, m, h, r, sup, sup0, side, run } = W;
  sup.fill(0, 0, m);
  for (let i = 0; i < m; i++) {
    const to = cs[i + 1], a = sup0[i], hi = hard[i], ri = r[i], hhi = h[i], si = side[i], ru = run[i];
    let best = sup[i];
    for (let k = cs[i]; k < to; k++) {
      const j = cj[k], b = sup0[j], w = pw[k], hj = hard[j];
      if (a === 0 && b === 0) continue;
      if (hi | hj) {
        const d = (1 - w) * 0.5 * (hhi + h[j]);
        if (d > 1.1 * (hi ? ri + (hj ? r[j] : 0.6 * r[j]) : 0.6 * ri + r[j])) continue;
      } else if (w < 0.13) continue;
      const dot = pny[k];
      if (dot > 0.45) { if (run[j] - ru <= 0.45 && b - 0.004 > best) best = b - 0.004; }           // j is below
      else if (dot < -0.45) { if (ru - run[j] <= 0.45 && a - 0.004 > sup[j]) sup[j] = a - 0.004; }
      else {
        const lost = si > side[j] ? si : side[j];
        if (b - lost > best) best = b - lost;
        if (a - lost > sup[j]) sup[j] = a - lost;
      }
    }
    sup[i] = best;
  }
}

/** Tube springs. They keep the distance the tube was laid with, give way slowly (plastic) and snap. */
export function springs(W, S, prm) {
  const { la, lb, lrest, lk, llim, rank, asleep, wx, wy, im, r } = W;
  const { lk1, lg1, lr1, lk2, lg2, lr2, gen, slotOf, mat, n, air } = S;
  let c = 0;
  for (let i = 0; i < n; i++) {
    if (lk1[i] < 0 && lk2[i] < 0) continue;
    const a = rank[i];
    if (a < 0) continue;
    for (let t = 1; t <= 2; t++) {
      const lks = t === 1 ? lk1 : lk2, id = lks[i];
      if (id < 0) continue;
      if (gen[id] !== (t === 1 ? lg1 : lg2)[i]) { lks[i] = -1; continue; }
      const j = slotOf[id], b = rank[j];
      if (b < 0 || (asleep[a] && asleep[b])) continue;
      const k = 0.5 * (prm.link[mat[i]] + prm.link[mat[j]]);
      if (k < 0.02) { lks[i] = -1; continue; }
      const dx = wx[b] - wx[a], dy = wy[b] - wy[a], d = Math.sqrt(dx * dx + dy * dy), sum = r[a] + r[b];
      const snap = t === 1 ? 1.6 * sum : 3 * sum;
      if (d > snap) {
        // still flying: reel() closes it up, only a real tear counts
        if (!air[i] || d > AIR_BREAK * t) lks[i] = -1;
        continue;
      }
      const lrs = t === 1 ? lr1 : lr2;
      let rest = lrs[i];
      const most = (t === 1 ? 1 : 3) * sum; // it shrinks with its particles
      if (rest > most) lrs[i] = rest = most;
      const e = d - rest;
      if (e > 0.18 * rest + 0.2 || e < -0.3 * rest - 0.2) {
        rest += e * (e > 0.6 * rest ? 0.05 : 0.02);
        lrs[i] = rest;
      }
      la[c] = a; lb[c] = b; lrest[c] = rest;
      lk[c] = t === 1 ? k : k * 0.55;
      llim[c] = 0.04 * sum; // dough, not rope: pulled hard, it stretches instead of towing the rest
      c++;
    }
  }
  for (let it = 0; it < 3; it++) {
    for (let q = 0; q < c; q++) {
      const a = la[q], b = lb[q];
      const dx = wx[b] - wx[a], dy = wy[b] - wy[a];
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1e-4) continue;
      let f = (d - lrest[q]) * lk[q];
      const lim = llim[q];
      if (f > lim) f = lim; else if (f < -lim) f = -lim;
      const s = f / (d * (im[a] + im[b])), ka = s * im[a], kb = s * im[b];
      wx[a] += dx * ka; wy[a] += dy * ka; wx[b] -= dx * kb; wy[b] -= dy * kb;
    }
  }
}

/** Neighbours drag each other along. */
export function viscosity(W) {
  const { cs, cj, pw, pm, qx, qy, px, py, wx, wy, vis, hard, rho, m, h, r, ux: U, uy: V } = W;
  qx.fill(0, 0, m); qy.fill(0, 0, m);
  for (let s = 0; s < m; s++) { U[s] = wx[s] - px[s]; V[s] = wy[s] - py[s]; }
  for (let i = 0; i < m; i++) {
    const to = cs[i + 1], hi = hard[i], hhi = h[i], ri = r[i], ui = U[i], vi = V[i], ki = vis[i], di = 1 + 0.5 * rho[i];
    let sx = 0, sy = 0;
    for (let k = cs[i]; k < to; k++) {
      const j = cj[k], w = pw[k], hj = hard[j];
      let c;
      if (hi & hj) {
        if ((1 - w) * 0.5 * (hhi + h[j]) > ri + r[j]) continue;
        c = 0.1;
      } else c = 2 * (hi ? 2 * vis[j] + 0.1 : hj ? 2 * ki + 0.1 : ki + vis[j]) * w * w / (di + 0.5 * rho[j]);
      const ux = U[j] - ui, uy = V[j] - vi, a = c * pm[k], b = c - a;
      sx += ux * a; sy += uy * a; qx[j] -= ux * b; qy[j] -= uy * b;
    }
    qx[i] += sx; qy[i] += sy;
  }
}

/** Wet-on-wet colour exchange. Runs now and then. */
export function mix(W, S) {
  const { cs, cj, pw, pm, run, slot, m } = W;
  const { cr, cg, cb } = S;
  for (let i = 0; i < m; i++) {
    if (run[i] < 0.12) continue;
    const s = slot[i], to = cs[i + 1];
    for (let k = cs[i]; k < to; k++) {
      const j = cj[k], lo = run[i] < run[j] ? run[i] : run[j];
      if (lo < 0.12) continue;
      // each takes on the other's colour in proportion to the other's mass
      const t = slot[j], f = 0.07 * lo * pw[k], fi = f * pm[k], fj = f - fi;
      const dr = cr[t] - cr[s], dg = cg[t] - cg[s], db = cb[t] - cb[s];
      cr[s] += dr * fi; cg[s] += dg * fi; cb[s] += db * fi;
      cr[t] -= dr * fj; cg[t] -= dg * fj; cb[t] -= db * fj;
    }
  }
}
