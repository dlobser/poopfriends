// Copied from poofighter/js/clay/lumps.js; here x is the picture's own right, whichever way he faces.
// Modelling tools: a sculpture is a list of soft lumps of clay (the language of Flushed's sprites.js, live).
// Space: world units, x = the way the fighter faces, y up, z toward the viewer, origin = middle of the feet.
// A frame (`on`) places what follows: position, rotation (quaternion), scale per axis.
export const STRIDE = 24, MAXL = 220;         // floats a lump (6 texels), lumps in one sculpture
export const MAT = { clay: 0, eye: 1, wet: 2, matte: 3 };   // clay with thumb marks; glossy black; shiny glaze; no marks

const S = Math.sin, C = Math.cos;
/** sRGB 0..255 -> linear, once per colour */
export const lin = (c) => c.map((v) => Math.pow(v / 255, 2.2));
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export function qrot(q, x, y, z) {
  const tx = 2 * (q[1] * z - q[2] * y), ty = 2 * (q[2] * x - q[0] * z), tz = 2 * (q[0] * y - q[1] * x);
  return [x + q[3] * tx + q[1] * tz - q[2] * ty, y + q[3] * ty + q[2] * tx - q[0] * tz, z + q[3] * tz + q[0] * ty - q[1] * tx];
}
/** Roll in the picture after yaw (0 = to the viewer, + = to the right) after pitch (+ = nose down). Radians. */
export const turn = (pitch, yaw, roll) => qmul(qmul([0, 0, S(roll / 2), C(roll / 2)], [0, S(yaw / 2), 0, C(yaw / 2)]), [S(pitch / 2), 0, 0, C(pitch / 2)]);
/** The rotation whose y axis is `y` and whose z axis is as near `z` as that allows. */
export function basis(y, z) {
  const Y = unit(y), d = dot(Y, z), Z = unit([z[0] - Y[0] * d, z[1] - Y[1] * d, z[2] - Y[2] * d]), X = cross(Y, Z);
  const t = X[0] + Y[1] + Z[2]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, s / 4]; }
  else if (X[0] > Y[1] && X[0] > Z[2]) { const s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; q = [s / 4, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; }
  else if (Y[1] > Z[2]) { const s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; q = [(Y[0] + X[1]) / s, s / 4, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; }
  else { const s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; q = [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, s / 4, (X[1] - Y[0]) / s]; }
  return q;
}
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return l > 1e-6 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 1]; };
export const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];

const NOTHING = {}, ID = [0, 0, 0, 1];

export function createLumps() {
  const data = new Float32Array(MAXL * STRIDE);
  // where each lump can be seen: up to 4 circles x y r, used to deal the lumps out to screen tiles
  const discs = new Float32Array(MAXL * 12), discN = new Uint8Array(MAXL);
  let n = 0, T = [0, 0, 0], Q = ID, Z = [1, 1, 1], m = 1, CA = null, cc = 1, cs = 0;
  const pt = (v) => { const r = qrot(Q, v[0] * Z[0], v[1] * Z[1], v[2] * Z[2]), y = r[1] + T[1], z = r[2] + T[2]; return [r[0] + T[0], y * cc - z * cs, z * cc + y * cs]; };

  function put(type, a, q, qw, s, sw, col, o, b, br) {
    if (n >= MAXL) return false;
    if (!Number.isFinite(a[0] + a[1] + a[2] + br)) return false;
    const i = n * STRIDE, k = Math.max(0.01, (o.k || 0) * m);
    data[i] = a[0]; data[i + 1] = a[1]; data[i + 2] = a[2]; data[i + 3] = type;
    data[i + 4] = q[0]; data[i + 5] = q[1]; data[i + 6] = q[2]; data[i + 7] = qw;
    data[i + 8] = s[0]; data[i + 9] = s[1]; data[i + 10] = s[2]; data[i + 11] = sw;
    data[i + 12] = col[0]; data[i + 13] = col[1]; data[i + 14] = col[2]; data[i + 15] = o.mat || 0;
    data[i + 16] = k; data[i + 17] = o.cut ? 1 : 0; data[i + 18] = o.seed || 0; data[i + 19] = 0;
    data[i + 20] = b[0]; data[i + 21] = b[1]; data[i + 22] = b[2]; data[i + 23] = br;
    return true;
  }
  function solid(type, p, r, w, col, o, reach) {
    const a = pt(p); let q = o.rot ? qmul(Q, o.rot) : Q; if (CA) q = qmul(CA, q);
    if (!put(type, a, [-q[0], -q[1], -q[2]], q[3], r, w, col, o, a, reach)) return;
    const d = n * 12; discs[d] = a[0]; discs[d + 1] = a[1]; discs[d + 2] = reach; discN[n] = 1; n++;
  }
  const api = {
    data, discs, discN,
    /** Seen from above by `a` radians: everything modelled from here on is turned about the line his feet stand on, its top toward us. */
    camera(a) { cc = C(a); cs = S(a); CA = a ? [S(a / 2), 0, 0, C(a / 2)] : null; return api; },
    /** Everything modelled so far tips over about the feet: a > 0 radians to the picture's right; then up by `dy`. */
    tip(a, dy = 0) {
      const c = C(a), s = S(a), rot = (d, i, w) => { const x = d[i], y = d[i + 1]; d[i] = x * c + y * s; d[i + 1] = y * c - x * s + w; }, z = S(-a / 2), w = C(a / 2);
      for (let j = 0; j < n; j++) {
        const i = j * STRIDE; rot(data, i, dy); rot(data, i + 20, dy); for (let e = 0; e < discN[j]; e++) rot(discs, j * 12 + e * 3, dy);
        if (data[i + 3] === 2) { rot(data, i + 4, 0); rot(data, i + 8, 0); }      // a coil keeps its two pulls there
        else { const q = qmul([0, 0, z, w], [-data[i + 4], -data[i + 5], -data[i + 6], data[i + 7]]); data[i + 4] = -q[0]; data[i + 5] = -q[1]; data[i + 6] = -q[2]; data[i + 7] = q[3]; }
      }
    },
    get n() { return n; },
    reset() { n = 0; return api.on(); },
    /** Model in this frame from here on; no arguments = back to the fighter's own. */
    on(t, q, s) { T = t || [0, 0, 0]; Q = q || ID; Z = s || [1, 1, 1]; m = (Z[0] + Z[1] + Z[2]) / 3; return api; },
    pt,
    ball(p, r, col, o = NOTHING) {
      const v = typeof r === 'number' ? [r * Z[0], r * Z[1], r * Z[2]] : [r[0] * Z[0], r[1] * Z[1], r[2] * Z[2]];
      solid(0, p, v, 0, col, o, Math.max(v[0], v[1], v[2])); return api;
    },
    box(p, h, round, col, o = NOTHING) {
      const v = [h[0] * Z[0], h[1] * Z[1], h[2] * Z[2]], w = Math.min(round * m, v[0], v[1], v[2]);
      solid(1, p, v, w, col, o, Math.hypot(v[0] - w, v[1] - w, v[2] - w) + w); return api;
    },
    /** A ring around the z axis of its frame. */
    ring(p, R, r, col, o = NOTHING) { solid(3, p, [R * (Z[0] + Z[1]) / 2, r * m, 1], 0, col, o, R * Math.max(Z[0], Z[1]) + r * m); return api; },
    /** A sausage bent once: from a, pulled toward b, to c. */
    coil(a, b, c, r0, r1, col, o = NOTHING) {
      const A = pt(a), B = pt(b), E = pt(c); r0 *= m; r1 *= m;
      let bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2]; const ex = E[0] - A[0], ey = E[1] - A[1], ez = E[2] - A[2];
      if (Math.abs(ex - 2 * bx) + Math.abs(ey - 2 * by) + Math.abs(ez - 2 * bz) < 0.4) { bx += 0.25; by += 0.3; }   // a dead straight one has no solution
      const mid = [A[0] + bx / 2 + ex / 4, A[1] + by / 2 + ey / 4, A[2] + bz / 2 + ez / 4], R = Math.max(r0, r1);
      const cen = [(A[0] + E[0]) / 4 + mid[0] / 2, (A[1] + E[1]) / 4 + mid[1] / 2, (A[2] + E[2]) / 4 + mid[2] / 2];
      const far = Math.max(Math.hypot(A[0] - cen[0], A[1] - cen[1], A[2] - cen[2]), Math.hypot(E[0] - cen[0], E[1] - cen[1], E[2] - cen[2]), Math.hypot(mid[0] - cen[0], mid[1] - cen[1], mid[2] - cen[2]));
      if (!put(2, A, [ex, ey, ez], r1, [bx, by, bz], r0, col, o, cen, far * 1.04 + R)) return api;
      let d = n * 12, px = A[0], py = A[1];
      for (let i = 1; i <= 4; i++, d += 3) {   // four pieces, each inside its own circle
        const t = i / 4, x = A[0] + 2 * t * (1 - t) * bx + t * t * ex, y = A[1] + 2 * t * (1 - t) * by + t * t * ey;
        discs[d] = (x + px) / 2; discs[d + 1] = (y + py) / 2; discs[d + 2] = Math.hypot(x - px, y - py) * 0.56 + R; px = x; py = y;
      }
      discN[n] = 4; n++; return api;
    },
    /** A longer hose through the pull of several points. */
    rope(p, r0, r1, col, o = NOTHING) {
      let a = p[0]; const N = p.length - 2, k = o.k || r0 * 0.4, q = { ...o, k };
      for (let i = 1; i <= N; i++) { const c = i === N ? p[i + 1] : at(p[i], p[i + 1], 0.5); api.coil(a, p[i], c, r0 + (r1 - r0) * (i - 1) / N, r0 + (r1 - r0) * i / N, col, i > 1 ? q : o); a = c; }
      return api;
    },
  };
  return api;
}
