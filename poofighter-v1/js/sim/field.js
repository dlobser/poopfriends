// A coarse map of what is lying about: how much, how well it carries weight, how slippery, whose. The game
// stands fighters on it and drags them through it. `dens` is relative to the part of a cell that is not
// solid level, so a thin layer on a ledge reads the same wherever the ledge is.
const CELL = 20, GW = 80, GH = 45;
const SLOW2 = 250 * 250;
const FULL = 1;              // dens of a packed pile

export function createField(S, prm, solids) {
  const N = GW * GH;
  const dens = new Float32Array(N), stiff = new Float32Array(N), slip = new Float32Array(N), own = new Float32Array(N);
  const free = new Float32Array(N).fill(1);
  const field = { cell: CELL, w: GW, h: GH, dens, stiff, slip, own };
  const area = new Float64Array(prm.r.length);
  for (let i = 0; i < area.length; i++) area[i] = Math.PI * prm.fill[i] / (CELL * CELL);

  function level() {
    for (let y = 0, c = 0; y < GH; y++) for (let x = 0; x < GW; x++, c++) free[c] = 1 - solids.shareOf(x * CELL, y * CELL, CELL);
  }

  function refresh() {
    dens.fill(0); stiff.fill(0); slip.fill(0); own.fill(0);
    const { x, y, vx, vy, r, mat, owner, n } = S;
    for (let i = 0; i < n; i++) {
      if (vx[i] * vx[i] + vy[i] * vy[i] > SLOW2) continue;
      // shared out over the cells its square covers: a pile that shifts a little must not flicker
      const e = r[i] * 0.886, x0 = (x[i] - e) / CELL, x1 = (x[i] + e) / CELL, y0 = (y[i] - e) / CELL, y1 = (y[i] + e) / CELL;
      if (!(y1 > 0) || !(x1 > 0)) continue;
      const m = mat[i], k = area[m] * r[i] * r[i] / ((x1 - x0) * (y1 - y0)), st = prm.stiff[m], sl = prm.slip[m];
      const cx0 = x0 > 0 ? x0 | 0 : 0, cx1 = x1 < GW ? x1 | 0 : GW - 1, cy0 = y0 > 0 ? y0 | 0 : 0, cy1 = y1 < GH ? y1 | 0 : GH - 1;
      for (let cy = cy0; cy <= cy1; cy++) {
        const h = (y1 < cy + 1 ? y1 : cy + 1) - (y0 > cy ? y0 : cy);
        for (let cx = cx0; cx <= cx1; cx++) {
          const w = ((x1 < cx + 1 ? x1 : cx + 1) - (x0 > cx ? x0 : cx)) * h * k, c = cy * GW + cx;
          dens[c] += w; stiff[c] += w * st; slip[c] += w * sl;
          if (owner[i] >= 0) own[c] += owner[i] ? w : -w;
        }
      }
    }
    for (let c = 0; c < N; c++) {
      const d = dens[c];
      if (d === 0) continue;
      stiff[c] /= d; slip[c] /= d; own[c] /= d;
      const f = free[c];
      dens[c] = f > 0.999 ? d : f < 0.12 ? 0 : d / f;
    }
  }

  const put = (out, d, st, sl, ow) => {
    out.dens = d;
    if (d > 1e-6) { out.stiff = st / d; out.slip = sl / d; out.own = ow / d; } else out.stiff = out.slip = out.own = 0;
    return out;
  };
  const tmp = { dens: 0, stiff: 0, slip: 0, own: 0 };

  function sample(x, y, out) {
    out = out || {};
    const u = x / CELL - 0.5, v = y / CELL - 0.5;
    if (!(u > -1 && v > -1 && u < GW && v < GH)) return put(out, 0, 0, 0, 0);
    const cx = Math.floor(u), cy = Math.floor(v), fx = u - cx, fy = v - cy;
    let d = 0, a = 0, b = 0, o = 0;
    for (let q = 0; q < 4; q++) {
      const px = cx + (q & 1), py = cy + (q >> 1);
      if (px < 0 || py < 0 || px >= GW || py >= GH) continue;
      const c = py * GW + px, w = (q & 1 ? fx : 1 - fx) * (q >> 1 ? fy : 1 - fy) * dens[c];
      d += w; a += w * stiff[c]; b += w * slip[c]; o += w * own[c];
    }
    return put(out, d, a, b, o);
  }

  /** averages over a rectangle; what is solid level does not count as empty */
  function boxFill(x0, y0, x1, y1, out) {
    out = out || {};
    if (!(x1 > x0 && y1 > y0)) return put(out, 0, 0, 0, 0);
    const ax = Math.max(0, x0 / CELL), bx = Math.min(GW, x1 / CELL), ay = Math.max(0, y0 / CELL), by = Math.min(GH, y1 / CELL);
    let W = 0, d = 0, a = 0, b = 0, o = 0;
    for (let cy = ay | 0; cy < by; cy++) {
      const h = Math.min(by, cy + 1) - Math.max(ay, cy);
      for (let cx = ax | 0; cx < bx; cx++) {
        const c = cy * GW + cx, k = (Math.min(bx, cx + 1) - Math.max(ax, cx)) * h * free[c], w = k * dens[c];
        W += k; d += w; a += w * stiff[c]; b += w * slip[c]; o += w * own[c];
      }
    }
    if (W < 1e-6) return put(out, 0, 0, 0, 0);
    return put(out, d / W, a / W, b / W, o / W);
  }

  /** Scanning down: the surface of the first pile that is dense and stiff enough. Finer than the cells:
   *  how full the top rows are says where in them the surface runs. */
  function pileTop(x0, x1, yFrom, yTo, minDens = 0.5, minStiff = 0.5) {
    if (!(x1 > x0) || !(yTo > yFrom)) return Infinity;
    const r0 = Math.max(0, Math.floor(yFrom / CELL)), r1 = Math.min(GH - 1, Math.floor((yTo - 1e-6) / CELL));
    for (let cy = r0; cy <= r1; cy++) {
      const top = cy * CELL;
      boxFill(x0, top, x1, top + CELL, tmp);
      if (tmp.dens < minDens || tmp.stiff < minStiff) continue;
      const room = freeRow(x0, x1, cy), full = Math.max(FULL, tmp.dens);
      let up = tmp.dens / full * room;               // height of poo in this row, in cells
      if (up > 0.9 * room && cy > 0) {
        boxFill(x0, top - CELL, x1, top, tmp);
        if (tmp.stiff >= minStiff) up += Math.min(1, tmp.dens / FULL);
      }
      const y = top + CELL - (1 - room) * CELL - up * CELL;
      return y > yTo ? Infinity : y < yFrom ? yFrom : y;
    }
    return Infinity;
  }
  function freeRow(x0, x1, cy) {
    let W = 0, s = 0;
    for (let cx = Math.max(0, (x0 / CELL) | 0); cx < Math.min(GW, x1 / CELL); cx++) {
      const k = Math.min(x1 / CELL, cx + 1) - Math.max(x0 / CELL, cx);
      W += k; s += k * free[cy * GW + cx];
    }
    return W > 0 ? s / W : 1;
  }

  return { field, level, refresh, sample, boxFill, pileTop, densAt: (x, y) => sample(x, y, tmp).dens,
    clear() { dens.fill(0); stiff.fill(0); slip.fill(0); own.fill(0); } };
}
