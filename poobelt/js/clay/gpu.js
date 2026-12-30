// The clay camera: takes a sculpture (lumps.js), works out what can be seen where, and photographs it.
// Atlas: two figures side by side, SS samples a pixel. Layer: the whole picture, premultiplied sRGB, y up.
import { createGL } from '../render/gl.js';
import { NOISE } from '../render/glsl.js';
import { MARCH_VS, MARCH_FS, NOISE3, RECT_VS, LIGHT_FS, COPY_FS } from './shaders.js';
import { STRIDE, MAXL, FRAMES } from './lumps.js';

const TILE = 14, LIST = 48;                    // atlas px; most lumps a tile can list
const ROWS = 8000;                             // tiles for one frame
const SS = [2, 1.5, 1.15, 0.8];                // samples a pixel each way: the renderer steps along this when it runs late
let BUDGET = 7.5;                              // ms of GPU time for all figures together

const POO = [0.12, 0.045, 0.012];
const FAR = [-1000, 0, 0, 0], NONE = [0, 0, 0, 0];

export function createCamera(gl, doc) {
  let R = null, dead = false;
  const lists = new Uint16Array(ROWS * LIST), counts = new Uint8Array(ROWS), near = new Float32Array(ROWS), far = new Float32Array(ROWS);
  const inst = new Float32Array(ROWS * 6);
  const stats = { gpuMs: 0, ss: SS[0], level: 0, tiles: 0, lumps: 0, cut: 0, js: 0 };
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  let query = null, seen = 0, calm = 0, lock = false;

  // The longest reach of a figure is about 380 x 330 units (an elephant doing the splits): that has to fit in half the atlas.
  const cw = 1024, ch = 900;

  function build() {
    const G = createGL(gl);
    if (!G.float) return false;
    R = {
      G, tL: G.tex(7, MAXL, 'rgba8', gl.NEAREST), tI: null,
      march: G.program('march', MARCH_VS, NOISE3 + MARCH_FS),
      light: G.program('light', RECT_VS, NOISE + LIGHT_FS),
      copy: G.program('copy', RECT_VS, COPY_FS),
      atlas: G.target(cw * 2, ch, ['rgba16f', 'rgba8', 'rgba8'], gl.NEAREST),
      lit: G.target(cw * 2, ch, ['rgba8'], gl.LINEAR),
      layer: G.target(doc.pw, doc.ph, ['rgba8'], gl.LINEAR), blank: true, used: [[0, 0, doc.pw, doc.ph]],
      print: null, buf: gl.createBuffer(), vao: gl.createVertexArray(), empty: gl.createVertexArray(),
    };
    if (!R.atlas.ok || !R.lit.ok || !R.layer.ok) return false;
    const plain = (fmt, w, h) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      return t;
    };
    gl.deleteTexture(R.tL);
    R.tL = plain(gl.RGBA32F, 7, MAXL * 2); R.tI = plain(gl.R16UI, LIST, ROWS);
    // gl.js hands out units to sampler2D only; the integer one is placed by hand, out of its way
    R.march.use(); gl.uniform1i(R.march.u.tI, 5);
    gl.bindVertexArray(R.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.buf);
    gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
    [4, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, i * 16); gl.vertexAttribDivisor(i, 1); });
    G.rest();
    return true;
  }

  /** What part of the picture a sculpture covers. px, y up, relative to the feet. */
  function box(k, f, s) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const { data, discs, discN } = k;
    for (let i = 0; i < k.n; i++) {
      if (data[i * STRIDE + 17] > 0.5) continue;
      for (let j = 0, d = i * 12; j < discN[i]; j++, d += 3) {
        const x = discs[d] * f, y = discs[d + 1], r = discs[d + 2];
        if (x - r < x0) x0 = x - r; if (x + r > x1) x1 = x + r; if (y - r < y0) y0 = y - r; if (y + r > y1) y1 = y + r;
      }
    }
    return [x0 * s, y0 * s, x1 * s, y1 * s];
  }

  /** Deal the lumps out to the tiles of the figure's box. Straight-on camera: a ray stays in its tile. */
  function deal(k, f, s, ox, oy, w, h, row0, X, base) {
    const nx = Math.ceil(w / TILE), ny = Math.ceil(h / TILE), { data, discs, discN } = k, N = Math.min(nx * ny, ROWS - row0);
    counts.fill(0, row0, row0 + N); near.fill(-1e9, row0, row0 + N); far.fill(1e9, row0, row0 + N);
    let soft = 0;
    for (let i = 0; i < k.n; i++) {
      const o = i * STRIDE, cut = data[o + 17] > 0.5, bl = data[o + 16], z1 = data[o + 22] + data[o + 23] + bl * 0.25, z0 = data[o + 22] - data[o + 23];
      if (bl > soft) soft = bl;
      for (let j = 0, d = i * 12; j < discN[i]; j++, d += 3) {
        const r = (discs[d + 2] + 0.6 + bl * 0.9) * s, x = discs[d] * f * s + ox, y = discs[d + 1] * s + oy;
        const ax = Math.max(0, Math.floor((x - r) / TILE)), bx = Math.min(nx - 1, Math.floor((x + r) / TILE)), ay = Math.max(0, Math.floor((y - r) / TILE)), by = Math.min(ny - 1, Math.floor((y + r) / TILE));
        for (let v = ay; v <= by; v++) for (let u = ax; u <= bx; u++) {
          const t = v * nx + u; if (t >= N) continue;
          const gx = Math.max(u * TILE - x, 0, x - (u + 1) * TILE), gy = Math.max(v * TILE - y, 0, y - (v + 1) * TILE);
          if (gx * gx + gy * gy > r * r) continue;
          const q = row0 + t, c = counts[q]; if (c && lists[q * LIST + c - 1] === base + i) continue;
          if (c >= LIST) { stats.cut++; continue; }
          lists[q * LIST + c] = base + i; counts[q] = c + 1;
          if (!cut) { if (z1 > near[q]) near[q] = z1; if (z0 < far[q]) far[q] = z0; }
        }
      }
    }
    let n = 0;
    for (let t = 0; t < N; t++) {
      const q = row0 + t; if (!counts[q] || near[q] < -1e8) continue;
      const e = (row0 + n) * 6; inst[e] = X + (t % nx) * TILE; inst[e + 1] = Math.floor(t / nx) * TILE; inst[e + 2] = q; inst[e + 3] = counts[q]; inst[e + 4] = near[q]; inst[e + 5] = far[q]; n++;
    }
    return { row0, rows: N, n, soft: soft + 0.5 };
  }

  /** March and light sculptures into the atlas. jobs: [{ k, f, s, ax, ay (feet, atlas px), rect, tint, wet, flash }] */
  function shoot(jobs) {
    let row = 0, base = 0;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.tL);
    for (const j of jobs) {
      const [x0, y0, x1, y1] = j.rect;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, base, 7, j.k.n, gl.RGBA, gl.FLOAT, j.k.data, 0);
      j.deal = deal(j.k, j.f, j.s, j.ax - x0, j.ay - y0, x1 - x0, y1 - y0, row, x0, base);
      row += j.deal.rows; base += j.k.n;
    }
    stats.lumps = base; stats.tiles = jobs.reduce((a, j) => a + j.deal.n, 0);
    gl.bindTexture(gl.TEXTURE_2D, R.tI); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
    if (row) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LIST, row, gl.RED_INTEGER, gl.UNSIGNED_SHORT, lists, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.buf); if (row) gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, row * 6);

    const A = R.atlas;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, A.fbo); gl.viewport(0, 0, A.w, A.h);
    // only the boxes in use are wiped: on a small GPU wiping it all costs more than the figures do
    gl.enable(gl.SCISSOR_TEST);
    for (const j of jobs) { const r = j.rect; gl.scissor(r[0] - 1, r[1] - 1, r[2] - r[0] + 2, r[3] - r[1] + 2); gl.clearBufferfv(gl.COLOR, 0, FAR); }
    gl.disable(gl.SCISSOR_TEST);
    const M = R.march.use().tex({ tL: R.tL }).f1('uTile', TILE).f2('uAtlas', A.w, A.h);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, R.tI);
    gl.bindVertexArray(R.vao);
    for (const j of jobs) {
      if (!j.deal.n) continue;
      const o = j.deal.row0 * 24;
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, o); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, o + 16);
      M.f4('uMap', j.s, j.ax, j.ay, j.f).f4('uRect', ...j.rect).f1('uSoft', j.deal.soft); if (M.u.uFr) gl.uniform4fv(M.u.uFr, j.k.frames); const poo = j.poo || POO; gl.uniform3f(M.u.uPoo || null, poo[0], poo[1], poo[2]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, j.deal.n);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.lit.fbo);
    gl.enable(gl.SCISSOR_TEST);
    for (const j of jobs) { const r = j.rect; gl.scissor(r[0] - 1, r[1] - 1, r[2] - r[0] + 2, r[3] - r[1] + 2); gl.clearBufferfv(gl.COLOR, 0, NONE); }
    gl.disable(gl.SCISSOR_TEST);
    const L = R.light.use().tex({ g0: A.texs[0], g1: A.texs[1], g2: A.texs[2] }).f2('uAtlas', A.w, A.h);
    gl.bindVertexArray(R.empty);
    for (const j of jobs) {
      L.f4('uMap', j.s, j.ax, j.ay, j.f).f4('uRect', ...j.rect).f4('uTint', j.tint[0], j.tint[1], j.tint[2], j.tint[3]).f2('uWet', j.wet || 0, j.flash || 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  /** Slower than the budget: fewer samples. Much faster for a while: more again. */
  function judge() {
    if (query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
      const bad = gl.getParameter(timer.GPU_DISJOINT_EXT), ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(query); query = null;
      if (!bad && ms < 200) {
        stats.gpuMs = seen++ ? stats.gpuMs + (ms - stats.gpuMs) * 0.15 : ms;
        if (lock || seen < 10) return;
        const L = stats.level;
        if (stats.gpuMs > BUDGET * 1.15 && L < SS.length - 1) step(L + 1);
        else if (L > 0 && stats.gpuMs * (SS[L - 1] / SS[L]) ** 2 < BUDGET * 0.8) { if (++calm > 40) step(L - 1); } else calm = 0;
      }
    }
  }
  function step(L) { stats.level = L; stats.ss = SS[L]; seen = 0; calm = 0; }

  const api = {
    stats, SS, set budget(v) { BUDGET = v; },
    get ok() { return !!R && !dead; },
    /** The picture has another size now (doc.pw, doc.ph). */
    resize() { if (!R || dead) return; R.layer.free(); R.layer = R.G.target(doc.pw, doc.ph, ['rgba8'], gl.LINEAR); R.used = [[0, 0, doc.pw, doc.ph]]; R.blank = false; },
    /** Fix the sampling level (tests), or null to let it find its own. */
    level(L) { lock = L !== null && L !== undefined; if (lock) step(L); else seen = 0; },
    /** No timer on this device: the caller says how long frames take. */
    late(dt) { if (timer || lock || !(dt > 0)) return; stats.frame = (stats.frame || 0.016) + (Math.min(dt, 0.1) - (stats.frame || 0.016)) * 0.04; if (stats.frame > 0.024 && ++calm > 60 && stats.level < SS.length - 1) step(stats.level + 1); },
    /** Photograph the fighters into the layer, first one furthest back. figs: [{ k, f, x, y, tint, wet, flash }], world units. */
    layer(figs, view) {
      if (!R || dead) return null;
      const t0 = performance.now(), W = doc.pw, H = doc.ph, u = view.k, jobs = [];
      if (!figs.length && R.blank) return null;
      let at = 0;
      for (const g of figs) {
        if (at > 1 || !g.k.n) continue;
        const fx = (g.x - view.x) * u, fy = (g.y - view.y) * u, b = box(g.k, g.f, u);
        // whole pixels of the picture, so that samples line up with them; nothing outside the picture
        let x0 = Math.max(0, Math.floor(fx + b[0]) - 2), y0 = Math.max(0, Math.floor(fy + b[1]) - 2), x1 = Math.min(W, Math.ceil(fx + b[2]) + 2), y1 = Math.min(H, Math.ceil(fy + b[3]) + 2);
        const ss = Math.min(stats.ss, TILE * Math.sqrt(ROWS * 0.47 / Math.max(1, (x1 - x0) * (y1 - y0))), (cw - 6) / Math.max(1, x1 - x0), (ch - 6) / Math.max(1, y1 - y0)), mw = Math.floor((cw - 4) / ss), mh = Math.floor((ch - 4) / ss);
        if (x1 - x0 > mw) { x0 = Math.max(x0, Math.round(fx - mw / 2)); x1 = Math.min(x1, x0 + mw); }
        if (y1 - y0 > mh) y1 = y0 + mh;
        if (x1 <= x0 || y1 <= y0) continue;
        const X = at * cw + 2, Y = 2; at++;
        jobs.push({ ...g, s: u * ss, ax: X + (fx - x0) * ss, ay: Y + (fy - y0) * ss, rect: [X, Y, Math.min(X + Math.ceil((x1 - x0) * ss), X + cw - 3), Math.min(Y + Math.ceil((y1 - y0) * ss), ch - 1)], px: [x0, y0, x1, y1], X, Y, ss });
      }
      judge();
      const timing = timer && !query && jobs.length && !gl.getQuery(timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY);
      if (timing) { query = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, query); }
      if (jobs.length) shoot(jobs);
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.layer.fbo); gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST);
      for (const r of R.used) { gl.scissor(r[0], r[1], r[2] - r[0], r[3] - r[1]); gl.clearBufferfv(gl.COLOR, 0, NONE); }
      gl.disable(gl.SCISSOR_TEST); R.used = jobs.map((j) => j.px); R.blank = !jobs.length;
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const C = R.copy.use().tex({ uT: R.lit.texs[0] }).f2('uAtlas', W, H).f2('uSize', cw * 2, ch);
      gl.bindVertexArray(R.empty);
      for (const j of jobs) { const ss = j.ss; C.f4('uRect', ...j.px).f4('uFrom', j.X - j.px[0] * ss, j.Y - j.px[1] * ss, ss, ss); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.disable(gl.BLEND);
      if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT);
      R.G.rest(); gl.activeTexture(gl.TEXTURE0);
      stats.js += (performance.now() - t0 - stats.js) * 0.1;
      return jobs.length ? R.layer.texs[0] : null;
    },
    /** One figure as pixels: { w, h } canvas px, feet at x, y (from the bottom), s px to a unit. Returns straight-alpha ImageData or null. */
    still(k, f, w, h, x, y, s) {
      if (!R || dead || gl.isContextLost() || !k.n) return null;
      const ss = Math.min(3, (cw * 2 - 6) / w, (ch - 6) / h), b = box(k, f, s);
      const x0 = Math.max(0, Math.floor(x + b[0]) - 2), y0 = Math.max(0, Math.floor(y + b[1]) - 2), x1 = Math.min(w, Math.ceil(x + b[2]) + 2), y1 = Math.min(h, Math.ceil(y + b[3]) + 2);
      if (x1 <= x0 || y1 <= y0) return null;
      shoot([{ k, f, s: s * ss, ax: 2 + (x - x0) * ss, ay: 2 + (y - y0) * ss, rect: [2, 2, 2 + Math.floor((x1 - x0) * ss), 2 + Math.floor((y1 - y0) * ss)], tint: [0, 0, 0, 0] }]);
      if (!R.print || R.print.w !== w || R.print.h !== h) { if (R.print) R.print.free(); R.print = R.G.target(w, h, ['rgba8']); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.print.fbo); gl.viewport(0, 0, w, h); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
      R.copy.use().tex({ uT: R.lit.texs[0] }).f2('uAtlas', w, h).f2('uSize', cw * 2, ch).f4('uRect', x0, y0, x1, y1).f4('uFrom', 2 - x0 * ss, 2 - y0 * ss, ss, ss);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      R.G.rest(); gl.activeTexture(gl.TEXTURE0);
      const im = new ImageData(w, h), d = im.data;
      for (let v = 0; v < h; v++) for (let u = 0, i = (h - 1 - v) * w * 4, o = v * w * 4; u < w; u++, i += 4, o += 4) {
        const a = px[i + 3]; if (!a) continue; d[o] = px[i] * 255 / a; d[o + 1] = px[i + 1] * 255 / a; d[o + 2] = px[i + 2] * 255 / a; d[o + 3] = a;
      }
      return im;
    },
  };
  gl.canvas.addEventListener('webglcontextlost', () => { R = null; query = null; });
  gl.canvas.addEventListener('webglcontextrestored', () => { try { dead = !build(); } catch (err) { console.error('[clay] could not come back', err); dead = true; } });
  const t0 = performance.now();
  if (!build()) return null;
  stats.buildMs = performance.now() - t0;
  return api;
}
