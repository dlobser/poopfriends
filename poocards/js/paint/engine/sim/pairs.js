// The part of the solver that looks at neighbours: uniform grid (counting sort), pair list, density,
// pressure and contacts, tube springs, viscosity, support, colour mixing.
//
// Everything here works on scratch copies in cell order (W.*), so neighbours sit next to each other in
// memory. Pressure and viscosity follow Clavet et al. 2005 (double density relaxation, pairwise
// impulses), in displacement form: velocities are "units moved this substep".
import { MAT } from '../core/consts.js';
import { OPEN_MARGIN } from './params.js';

const PAIRS_EACH = 26;      // neighbours one particle may list: bounds the cost of a silly pile-up
const PAIRS_BIG = 90;
const MIN_CELL = 8;
const F = ['px', 'py', 'dx', 'dy', 'wx', 'wy', 'qx', 'qy', 'r', 'h', 'rho', 'rhn', 'P', 'N', 'im', 'vis',
  'run', 'rho0', 'rhoN0', 'kp', 'kn', 'coh', 'cap', 'hold', 'drag', 'body', 'side', 'sup', 'sup0', 'app'];

export function createWork(max) {
  const W = { m: 0, np: 0, cell: 14, nx: 1, ny: 1, cw: 14, ch: 14, ox: 0, oy: 0, wrap: false, sw: 1, sh: 1 };
  for (const k of F) W[k] = new Float64Array(max);
  W.slot = new Int32Array(max);     // sorted -> particle slot
  W.rank = new Int32Array(max);     // particle slot -> sorted, -1 when airborne
  W.cellOf = new Int32Array(max);
  W.tx = new Float64Array(max); W.ty = new Float64Array(max);
  W.hard = new Uint8Array(max); W.asleep = new Uint8Array(max); W.big = new Uint8Array(max); W.poke = new Uint8Array(max);
  const cap = max * PAIRS_EACH;
  W.pi = new Int32Array(cap); W.pj = new Int32Array(cap);
  W.pw = new Float32Array(cap); W.pnx = new Float32Array(cap); W.pny = new Float32Array(cap);
  W.pm = new Float32Array(cap);     // share of a correction that the first of the pair takes
  W.start = new Int32Array(2);
  W.hist = new Int32Array(64);
  W.la = new Int32Array(max * 2); W.lb = new Int32Array(max * 2); W.ls = new Int32Array(max * 2);
  W.lrest = new Float64Array(max * 2); W.lk = new Float64Array(max * 2); W.lbreak = new Float64Array(max * 2);
  return W;
}

/** Choose the grid for this substep. The cell fits nearly all particles; the few larger ones ("big")
 *  search several cells instead, so one wombat cube does not make every cell huge. */
export function layoutGrid(W, w, h, wrap) {
  const hist = W.hist;
  let total = 0;
  for (let b = 0; b < 64; b++) total += hist[b];
  if (total > 0) {
    let acc = 0, b = 0;
    while (b < 63 && (acc += hist[b]) < total * 0.96) b++;
    W.cell = Math.max(MIN_CELL, b + 1);
  }
  hist.fill(0);
  W.wrap = wrap; W.sw = w; W.sh = h;
  if (wrap) {
    W.nx = Math.max(3, Math.floor(w / W.cell)); W.ny = Math.max(3, Math.floor(h / W.cell));
    W.cw = w / W.nx; W.ch = h / W.ny; W.ox = W.oy = 0;
  } else {
    W.ox = W.oy = -OPEN_MARGIN;
    W.cw = W.ch = W.cell;
    W.nx = Math.ceil((w + 2 * OPEN_MARGIN) / W.cell) + 1; W.ny = Math.ceil((h + 2 * OPEN_MARGIN) / W.cell) + 1;
  }
  const need = W.nx * W.ny + 1;
  if (W.start.length < need) W.start = new Int32Array(need + 256);
  W.start.fill(0, 0, need);
}

/** Lists candidate pairs without branching on the distance test (it is a coin toss, and mispredicted
 *  branches would cost more than the arithmetic), then turns the hits into weight + normal + mass share. */
export function buildPairs(W) {
  const { m, wx, wy, h, start, nx, ny, big, asleep, pi, pj, pw, pnx, pny, pm, im, cellOf, cw, ch } = W;
  const w = W.sw, hh = W.sh, hw = w / 2, hv = hh / 2, cap = pi.length - 1;
  let np = 0, anyBig = 0;
  for (let i = 0; i < m; i++) anyBig |= big[i];
  const minCell = cw < ch ? cw : ch;
  for (let i = 0; i < m; i++) {
    const xi = wx[i], yi = wy[i], hi = h[i], c = cellOf[i], ai = asleep[i], bi = big[i];
    const cx = c % nx, cy = (c / nx) | 0;
    const reach = bi ? Math.ceil(hi / minCell) : 1;
    // only cells at the seam have to think about the other side
    const wrap = W.wrap && (cx < reach || cy < reach || cx >= nx - reach || cy >= ny - reach);
    const limit = np + (bi ? PAIRS_BIG : PAIRS_EACH);
    const stop = limit < cap ? limit : cap;
    // ordinary particles look at half of the neighbourhood (each pair once); big ones at all of it
    for (let gy = bi ? -reach : 0; gy <= reach && np < stop; gy++) {
      let y = cy + gy;
      if (wrap) { if (y < 0) y += ny; else if (y >= ny) y -= ny; }
      if (y < 0 || y >= ny) continue;
      const row = y * nx;
      let x0 = cx + (!bi && gy === 0 ? 0 : -reach), x1 = cx + reach;
      if (!wrap) { if (x0 < 0) x0 = 0; if (x1 >= nx) x1 = nx - 1; }
      // without wrapping the cells of a row are one contiguous run of particles
      for (let x = x0; x <= x1; x = wrap ? x + 1 : x1 + 1) {
        let xa = x, xb = wrap ? x : x1;
        if (wrap) { if (x < 0) xa = xb = x + nx; else if (x >= nx) xa = xb = x - nx; if (xa < 0 || xa >= nx) continue; }
        const from = !bi && row + xa === c ? i + 1 : start[row + xa], end = start[row + xb + 1];
        if (!wrap && !anyBig && !ai) {
          for (let j = from; j < end && np < stop; j++) {
            const dx = wx[j] - xi, dy = wy[j] - yi, s = hi + h[j], d2 = dx * dx + dy * dy;
            pi[np] = i; pj[np] = j; pnx[np] = dx; pny[np] = dy; pw[np] = d2;
            np += +(4 * d2 < s * s);
          }
          continue;
        }
        for (let j = from; j < end && np < stop; j++) {
          if (ai && asleep[j]) continue;
          if (big[j]) {
            if (!bi) continue; // the big one lists it
            if (h[j] > hi || (h[j] === hi && j >= i)) continue;
          }
          let dx = wx[j] - xi, dy = wy[j] - yi;
          if (wrap) {
            if (dx > hw) dx -= w; else if (dx < -hw) dx += w;
            if (dy > hv) dy -= hh; else if (dy < -hv) dy += hh;
          }
          const s = hi + h[j], d2 = dx * dx + dy * dy;
          pi[np] = i; pj[np] = j; pnx[np] = dx; pny[np] = dy; pw[np] = d2;
          np += +(4 * d2 < s * s);
        }
      }
    }
  }
  W.np = np;
  for (let k = 0; k < np; k++) {
    const i = pi[k], j = pj[k], d = Math.sqrt(pw[k]);
    pm[k] = im[i] / (im[i] + im[j]);
    if (d < 1e-3) { // exactly on top of each other: any direction will do, but a fixed one
      const t = i * 12.9898 + j * 78.233;
      pnx[k] = Math.cos(t); pny[k] = Math.sin(t); pw[k] = 1;
    } else {
      const q = 1 / d;
      pnx[k] *= q; pny[k] *= q;
      const v = 1 - 2 * d / (h[i] + h[j]);
      pw[k] = v > 0 ? v : 0; // rounding to float32 can land a hair outside
    }
  }
}

export function density(W, S) {
  const { np, pi, pj, pw, rho, rhn, m, asleep, slot, P, N, rho0, rhoN0, kp, kn, coh } = W;
  rho.fill(0, 0, m); rhn.fill(0, 0, m);
  for (let k = 0; k < np; k++) {
    const i = pi[k], j = pj[k], w = pw[k], w2 = w * w, w3 = w2 * w;
    rho[i] += w2; rho[j] += w2; rhn[i] += w3; rhn[j] += w3;
  }
  const cached = S.rho;
  for (let i = 0; i < m; i++) {
    const s = slot[i];
    // sleepers do not list each other, so what they see now is partial
    if (asleep[i] && cached[s] > rho[i]) rho[i] = cached[s]; else cached[s] = rho[i];
    let p = rho[i] - rho0[i];
    if (p > 9) p = 9; else if (p < -coh[i]) p = -coh[i];
    P[i] = kp[i] * p;
    let q = rhn[i] - rhoN0[i];
    if (q < 0) q = 0; else if (q > 12) q = 12;
    N[i] = kn[i] * q;
  }
}

/** Pressure (goo) and contacts (solids), accumulated in qx/qy. */
export function pressure(W, T) {
  const { np, pi, pj, pw, pnx, pny, pm, qx, qy, dx, dy, r, h, P, N, hard, m, app, run, asleep, poke } = W;
  const { bounce } = T;
  qx.fill(0, 0, m); qy.fill(0, 0, m); app.fill(0, 0, m); poke.fill(0, 0, m);
  for (let k = 0; k < np; k++) {
    const i = pi[k], j = pj[k], w = pw[k], nx = pnx[k], ny = pny[k];
    const hi = hard[i], hj = hard[j], hij = 0.5 * (h[i] + h[j]);
    const mm = pm[k];
    let D = 0;
    if (hi | hj) {
      const d = (1 - w) * hij;
      const both = hi & hj;
      const sum = both ? r[i] + r[j] : hi ? r[i] + 0.6 * r[j] : 0.6 * r[i] + r[j];
      if (d < sum) {
        const a = (dx[i] - dx[j]) * nx + (dy[i] - dy[j]) * ny; // closing distance this substep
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
        const lim = 0.5 * (r[i] < r[j] ? r[i] : r[j]) + 1.5 * (a > 0 ? a : 0);
        if (D > lim) D = lim;
      }
    } else {
      D = hij * 0.5 * ((P[i] + P[j]) * w + (N[i] + N[j]) * w * w);
    }
    if (D !== 0) {
      const a = D * mm, b = D - a;
      qx[i] -= nx * a; qy[i] -= ny * a; qx[j] += nx * b; qy[j] += ny * b;
    }
    if (asleep[i]) { if (dx[j] * dx[j] + dy[j] * dy[j] > 0.04) poke[i] = 1; }
    else if (asleep[j] && dx[i] * dx[i] + dy[i] * dy[i] > 0.04) poke[j] = 1;
  }
}

/** How well each particle is carried by what is below it: 1 on the floor, passed upward with a small
 *  loss, sideways with a big one (an overhang of stiff goo holds for a few lumps, then sags). This is
 *  what lets a pile keep its shape: whatever is carried has static friction against its own pile.
 *  Liquid does not carry anything stiffer than itself. */
export function support(W, T) {
  const { np, pi, pj, pw, pnx, pny, hard, m, h, r, sup, sup0, side, run } = W;
  const { gdx, gdy } = T;
  sup.fill(0, 0, m);
  for (let k = 0; k < np; k++) {
    const i = pi[k], j = pj[k], a = sup0[i], b = sup0[j];
    if (a === 0 && b === 0) continue;
    const w = pw[k];
    if (hard[i] | hard[j]) {
      const d = (1 - w) * 0.5 * (h[i] + h[j]);
      if (d > 1.05 * (hard[i] ? r[i] + (hard[j] ? r[j] : 0.6 * r[j]) : 0.6 * r[i] + r[j])) continue;
    } else if (w < 0.22) continue;
    const dot = pnx[k] * gdx + pny[k] * gdy; // > 0: j is below i
    const lost = side[i] > side[j] ? side[i] : side[j];
    const ci = b - (dot > 0.45 ? (run[j] - run[i] > 0.45 ? 1 : 0.004) : dot < -0.45 ? 1 : lost);
    const cj = a - (dot < -0.45 ? (run[i] - run[j] > 0.45 ? 1 : 0.004) : dot > 0.45 ? 1 : lost);
    if (ci > sup[i]) sup[i] = ci;
    if (cj > sup[j]) sup[j] = cj;
  }
}

/** Tube springs. They keep the distance the tube was laid with, give way slowly (plastic) and snap. */
export function springs(W, S, prm) {
  const { la, lb, ls, lrest, lk, lbreak, rank, asleep, wx, wy, im, r } = W;
  const { lk1, lg1, lr1, lk2, lg2, lr2, gen, slotOf, mat, n, wet, held } = S;
  const w = W.sw, h = W.sh, wrap = W.wrap;
  let c = 0;
  for (let i = 0; i < n; i++) {
    if (lk1[i] < 0 && lk2[i] < 0) continue;
    const a = rank[i];
    if (a < 0) continue; // still in the air
    for (let t = 1; t <= 2; t++) {
      const lk_ = t === 1 ? lk1 : lk2, id = lk_[i];
      if (id < 0) continue;
      if (gen[id] !== (t === 1 ? lg1 : lg2)[i]) { lk_[i] = -1; continue; }
      const j = slotOf[id], b = rank[j];
      if (b < 0 || (asleep[a] && asleep[b])) continue;
      const k = 0.5 * (prm.link[mat[i]] + prm.link[mat[j]]) * (1 - 0.8 * wet[i]) * (1 - 0.92 * held[i]);
      if (k < 0.02) continue;
      la[c] = a; lb[c] = b; ls[c] = t === 1 ? i : -i - 1;
      lrest[c] = (t === 1 ? lr1 : lr2)[i];
      lk[c] = t === 1 ? k : k * 0.55;
      lbreak[c] = (t === 1 ? 1.6 : 3) * (r[a] + r[b]) * (1 - 0.4 * wet[i]);
      c++;
    }
  }
  for (let it = 0; it < 4; it++) {
    for (let q = 0; q < c; q++) {
      const a = la[q], b = lb[q];
      if (a < 0) continue;
      let dx = wx[b] - wx[a], dy = wy[b] - wy[a];
      if (wrap) {
        if (dx > w / 2) dx -= w; else if (dx < -w / 2) dx += w;
        if (dy > h / 2) dy -= h; else if (dy < -h / 2) dy += h;
      }
      const d = Math.sqrt(dx * dx + dy * dy), rest = lrest[q];
      if (d < 1e-4) continue;
      if (it === 0) {
        const s = ls[q];
        if (d > lbreak[q]) { if (s >= 0) lk1[s] = -1; else lk2[-s - 1] = -1; la[q] = -1; continue; }
        const e = d - rest;
        if (e > 0.18 * rest + 0.2 || e < -0.3 * rest - 0.2) {
          const nr = rest + e * (e > 0.6 * rest ? 0.05 : 0.02);
          lrest[q] = nr; if (s >= 0) lr1[s] = nr; else lr2[-s - 1] = nr;
        }
      }
      let f = (d - rest) * lk[q];
      const lim = 0.04 * (r[a] + r[b]); // dough, not rope: pulled hard, it stretches instead of towing the rest
      if (f > lim) f = lim; else if (f < -lim) f = -lim;
      const s = f / (d * (im[a] + im[b])), ka = s * im[a], kb = s * im[b];
      wx[a] += dx * ka; wy[a] += dy * ka; wx[b] -= dx * kb; wy[b] -= dy * kb;
    }
  }
}

/** Neighbours drag each other along. In space mostly along the line between
 *  them: sideways drag would stop a moon from spinning, a little of it stops it from flying apart. */
export function viscosity(W, centralOnly) {
  const { np, pi, pj, pw, pnx, pny, pm, qx, qy, px, py, wx, wy, vis, hard, rho, m, h, r } = W;
  qx.fill(0, 0, m); qy.fill(0, 0, m);
  for (let k = 0; k < np; k++) {
    const i = pi[k], j = pj[k], w = pw[k];
    let c;
    if (hard[i] & hard[j]) {
      if ((1 - w) * 0.5 * (h[i] + h[j]) > r[i] + r[j]) continue;
      c = 0.05;
    } else {
      const v = hard[i] ? vis[j] + 0.05 : hard[j] ? vis[i] + 0.05 : 0.5 * (vis[i] + vis[j]);
      c = 2 * v * w * w / (1 + 0.5 * (rho[i] + rho[j]));
    }
    let ux = wx[j] - px[j] - wx[i] + px[i], uy = wy[j] - py[j] - wy[i] + py[i];
    if (centralOnly) {
      const nx = pnx[k], ny = pny[k], un = ux * nx + uy * ny;
      ux = un * nx + 0.5 * (ux - un * nx); uy = un * ny + 0.5 * (uy - un * ny); c *= 1.6;
    }
    const a = 2 * c * pm[k], b = 2 * c - a;
    qx[i] += ux * a; qy[i] += uy * a; qx[j] -= ux * b; qy[j] -= uy * b;
  }
}

/** Wet-on-wet colour exchange, and water thinning whatever it touches. Runs every fourth substep. */
export function mix(W, S) {
  const { np, pi, pj, pw, run, slot, im } = W;
  const { cr, cg, cb, a, mat, wet } = S;
  for (let k = 0; k < np; k++) {
    const i = pi[k], j = pj[k], ri = run[i], rj = run[j], lo = ri < rj ? ri : rj;
    if (lo < 0.12) {
      if (lo <= 0 || (ri < 0.99 && rj < 0.99)) continue;
    }
    const w = pw[k], s = slot[i], t = slot[j];
    const wi = mat[s] === MAT.WATER, wj = mat[t] === MAT.WATER;
    if (wi !== wj) {
      const p = wi ? t : s, q = wi ? s : t; // paint, water
      let v = wet[p] + 0.22 * w; wet[p] = v > 1 ? 1 : v;
      if (a[p] > 0.5) a[p] -= (a[p] - 0.5) * 0.035 * w;
      if (a[q] < 0.7) a[q] += (0.7 - a[q]) * 0.02 * w;
      const f = 0.12 * w;
      cr[q] += (cr[p] - cr[q]) * f; cg[q] += (cg[p] - cg[q]) * f; cb[q] += (cb[p] - cb[q]) * f;
      continue;
    }
    // each takes on the other's colour in proportion to the other's mass
    const f = 0.035 * lo * w, fi = f * im[i] / (im[i] + im[j]), fj = f - fi;
    const dr = cr[t] - cr[s], dg = cg[t] - cg[s], db = cb[t] - cb[s];
    cr[s] += dr * fi; cg[s] += dg * fi; cb[s] += db * fi;
    cr[t] -= dr * fj; cg[t] -= dg * fj; cb[t] -= db * fj;
  }
}
