// The clay camera: takes sculptures (lumps.js), works out what can be seen where, and photographs each into its own cell of a small texture.
// From poofighter/js/clay/gpu.js. It lives on somebody else's context: everything it touches is put back (`guard`).
import { HEAD, TILE_VS, FEEL_FS, MARCH_FS, LIGHT_FS } from './shaders.js';
import { STRIDE, MAXL } from './lumps.js';

const TILE = 16 /* or 8, for a small one */, LIST = 48, ROWS = 5120;          // texels; most lumps a tile can list; tiles in one frame
const AW = 1536, AH = 1024, PAD = 16, MOST = 5;     // the sheet. One or two figures: a tall half each; three or four: a quarter each; five: a sixth each. Everything in whole tiles
export const FULL = 320 / 150;                    // texels per world unit at the finest
const STEPS = [1, 0.82, 0.66, 0.52];              // sampling levels: it steps along these when it runs late
const BUDGET = [3.0, 5.0, 7.0, 9.0, 10.0];        // ms of GPU time for one figure .. five
const tiles = (v) => Math.ceil(v / TILE) * TILE;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const FAR = [-1000, 0, 0, 0], NONE = [0, 0, 0, 0];

export function createCamera(gl) {
  if (!gl || !gl.texStorage2D || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  let R = null, atBottom = false, dead = false, cap = 0, lock = false, slack = 1, seen = 0, calm = 0, query = null, kept = [], shape = 0;
  const lists = new Uint16Array(ROWS * LIST), counts = new Uint8Array(ROWS), near = new Float32Array(ROWS), far = new Float32Array(ROWS), inst = new Float32Array(ROWS * 6);
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const stats = { gpuMs: 0, jsMs: 0, level: 0, tiles: 0, lumps: 0, cut: 0, px: 0, timed: !!timer }, key = [2.02, 1.84, 1.60];

  function program(vs, fs) {      // compiled side by side, asked about afterwards
    const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, HEAD + src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); return { p, sh, u: {} };
  }
  function ready(P, units) {
    const { p, u } = P;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('[figure] ' + P.sh.map((s) => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p));
    P.sh.forEach((s) => gl.deleteShader(s)); gl.useProgram(p);
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
    units.forEach((k, i) => gl.uniform1i(u[k], i));
  }
  function tex(fmt, w, h, filter, levels = 1) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function target(texs) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('[figure] cannot draw into these textures');
    return f;
  }

  /** Run fn and leave the context as it was found. Three things are not asked for, because each question costs 0.1 ms: the scissor BOX is left changed
      (the scissor test itself is put back), the colour mask is left all true, and UNPACK_ROW_LENGTH and its kin are taken to be 0. */
  function guard(fn) {
    const g = (k) => gl.getParameter(k), on = [gl.BLEND, gl.DEPTH_TEST, gl.SCISSOR_TEST, gl.CULL_FACE, gl.STENCIL_TEST].map((k) => [k, gl.isEnabled(k)]);
    const prog = g(gl.CURRENT_PROGRAM), vao = g(gl.VERTEX_ARRAY_BINDING), dfb = g(gl.DRAW_FRAMEBUFFER_BINDING), rfb = g(gl.READ_FRAMEBUFFER_BINDING), vp = g(gl.VIEWPORT), buf = g(gl.ARRAY_BUFFER_BINDING);
    const pbo = g(gl.PIXEL_UNPACK_BUFFER_BINDING), al = g(gl.UNPACK_ALIGNMENT), fl = g(gl.UNPACK_FLIP_Y_WEBGL), pm = g(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL), unit = g(gl.ACTIVE_TEXTURE), texs = [], sam = [];
    for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE0 + i); texs[i] = g(gl.TEXTURE_BINDING_2D); sam[i] = g(gl.SAMPLER_BINDING); if (sam[i]) gl.bindSampler(i, null); }
    for (const [k] of on) gl.disable(k);
    if (pbo) gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    gl.colorMask(true, true, true, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
    try { return fn(); } finally {
      for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[i]); if (sam[i]) gl.bindSampler(i, sam[i]); }
      gl.activeTexture(unit); gl.useProgram(prog); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dfb); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rfb);
      gl.viewport(vp[0], vp[1], vp[2], vp[3]);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, al); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, fl); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pm); if (pbo) gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, pbo);
      for (const [k, was] of on) if (was) gl.enable(k); else gl.disable(k);
    }
  }

  function build() {
    gl.getExtension('OES_texture_float_linear');
    const W = AW, H = AH;
    R = { W, H, feel: program(TILE_VS, FEEL_FS), march: program(TILE_VS, MARCH_FS), light: program(TILE_VS, LIGHT_FS), z: tex(gl.R32F, W / 4, H / 4, gl.NEAREST),
      tL: tex(gl.RGBA32F, 6, MAXL * MOST, gl.NEAREST), tI: tex(gl.R16UI, LIST, ROWS, gl.NEAREST),
      g: [tex(gl.RGBA16F, W, H, gl.NEAREST), tex(gl.RGBA8, W, H, gl.NEAREST), tex(gl.RGBA8, W, H, gl.NEAREST)], lit: tex(gl.RGBA8, W, H, gl.LINEAR, 4), vao: gl.createVertexArray(), buf: gl.createBuffer() };
    ready(R.feel, ['tL', 'tI']); ready(R.march, ['tL', 'tI', 'tZ']); ready(R.light, ['g0', 'g1', 'g2']);
    R.atlas = target(R.g); R.out = target([R.lit]); R.near = target([R.z]);
    gl.bindVertexArray(R.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.buf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
    [4, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, i * 16); gl.vertexAttribDivisor(i, 1); });
  }

  /** What a sculpture covers, model units, y up, from the feet. */
  function box(k) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const { data, discs, discN } = k;
    for (let i = 0; i < k.n; i++) {
      if (data[i * STRIDE + 17] > 0.5) continue;
      for (let j = 0, d = i * 12; j < discN[i]; j++, d += 3) { const x = discs[d], y = discs[d + 1], r = discs[d + 2]; if (x - r < x0) x0 = x - r; if (x + r > x1) x1 = x + r; if (y - r < y0) y0 = y - r; if (y + r > y1) y1 = y + r; }
    }
    return [x0, y0, x1, y1];
  }

  /** Deal the lumps out to the tiles of the figure's box. Straight-on camera: a ray stays in its tile. */
  function deal(k, s, ox, oy, w, h, row0, X, Y, base, TILE) {
    const nx = Math.ceil(w / TILE), ny = Math.ceil(h / TILE), { data, discs, discN } = k, N = Math.max(0, Math.min(nx * ny, ROWS - row0));
    counts.fill(0, row0, row0 + N); near.fill(-1e9, row0, row0 + N); far.fill(1e9, row0, row0 + N);
    let soft = 0;
    for (let i = 0; i < k.n; i++) {
      const o = i * STRIDE, cut = data[o + 17] > 0.5, bl = data[o + 16], z1 = data[o + 22] + data[o + 23] + bl * 0.25, z0 = data[o + 22] - data[o + 23];
      if (bl > soft) soft = bl;
      for (let j = 0, d = i * 12; j < discN[i]; j++, d += 3) {
        const r = (discs[d + 2] + 0.2 + bl * 0.9) * s + 1.5, x = discs[d] * s + ox, y = discs[d + 1] * s + oy;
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
      const e = (row0 + n) * 6; inst[e] = X + (t % nx) * TILE; inst[e + 1] = Y + Math.floor(t / nx) * TILE; inst[e + 2] = q; inst[e + 3] = counts[q]; inst[e + 4] = near[q]; inst[e + 5] = far[q]; n++;
    }
    return { row0, rows: N, n, soft: soft + 0.5 };
  }

  const f4 = (l, a) => gl.uniform4f(l, a[0], a[1], a[2], a[3]), bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
  function wipe(jobs, v) { gl.enable(gl.SCISSOR_TEST); for (const j of jobs) { const r = j.rect; gl.scissor(r[0] - 4, r[1] - 4, r[2] - r[0] + 8, r[3] - r[1] + 8); gl.clearBufferfv(gl.COLOR, 0, v); } gl.disable(gl.SCISSOR_TEST); }

  /** March and light. jobs: [{ k, s (texels a model unit), ax, ay (the feet), rect: [x0, y0, x1, y1] }], texels, y up. */
  function shoot(jobs) {
    let row = 0, base = 0; stats.cut = 0;
    bind(0, R.tL);
    for (const j of jobs) {
      const [x0, y0, x1, y1] = j.rect; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, base, 6, j.k.n, gl.RGBA, gl.FLOAT, j.k.data, 0);
      j.deal = deal(j.k, j.s, j.ax - x0, j.ay - y0, x1 - x0, y1 - y0, row, x0, y0, base, j.tile = (x1 - x0) * (y1 - y0) < 64 * 900 ? 8 : 16); row += j.deal.rows; base += j.k.n;
    }
    stats.lumps = base; stats.tiles = 0; for (const j of jobs) stats.tiles += j.deal.n;
    if (!row) return;
    bind(1, R.tI); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LIST, row, gl.RED_INTEGER, gl.UNSIGNED_SHORT, lists, 0);
    gl.bindVertexArray(R.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, row * 6);
    const pass = (P, fbo, v) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); if (v) wipe(jobs, v); gl.useProgram(P.p); gl.uniform2f(P.u.uAtlas, R.W, R.H);
      if (P.u.uKey) gl.uniform3f(P.u.uKey, key[0], key[1], key[2]);
      for (const j of jobs) {
        if (!j.deal.n) continue;
        const o = j.deal.row0 * 24; gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, o); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, o + 16);
        gl.uniform1f(P.u.uTile, j.tile); f4(P.u.uMap, [j.s, j.ax, j.ay, 1]); f4(P.u.uRect, j.rect); if (P.u.uMess) { const c = j.mc; gl.uniform4f(P.u.uMess, c ? c[0] : 0, c ? c[1] : 0, c ? c[2] : 0, c ? j.mess : 0); gl.uniform1f(P.u.uTall, j.tall || 100); } if (P.u.uSoft) gl.uniform1f(P.u.uSoft, j.deal.soft);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, j.deal.n);
      }
    };
    gl.viewport(0, 0, R.W / 4, R.H / 4); pass(R.feel, R.near, null);
    gl.viewport(0, 0, R.W, R.H); bind(2, R.z); pass(R.march, R.atlas, FAR);
    bind(0, R.g[0]); bind(1, R.g[1]); bind(2, R.g[2]);
    pass(R.light, R.out, NONE);
  }

  function step(L) { stats.level = L; seen = 0; calm = 0; }
  /** Slower than the budget: fewer samples. Much faster for a while: more again. */
  function judge(n) {
    if (!query || !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
    const bad = gl.getParameter(timer.GPU_DISJOINT_EXT), ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(query); query = null;
    if (bad || ms > 200) return;
    stats.gpuMs = seen++ ? stats.gpuMs + (ms - stats.gpuMs) * 0.12 : ms;
    if (lock || seen < 24) return;
    const L = stats.level, B = BUDGET[Math.min(n, MOST) - 1] || BUDGET[0], B1 = B * slack;
    if (stats.gpuMs > B1 * 1.15 && L < STEPS.length - 1 && !atBottom) step(L + 1);
    else if (L > cap && stats.gpuMs * (STEPS[L - 1] / STEPS[L]) ** 2 < B1 * 0.75) { if (++calm > 90) step(L - 1); } else calm = 0;
  }

  const api = {
    stats, STEPS,
    get ok() { return !!R && !dead; },
    get tex() { return R && R.lit; },
    get size() { return [AW, AH]; },
    /** The coarsest level allowed to be the best: 0 finest. Or pin one (tests), null lets go. */
    cap(c) { cap = c; if (stats.level < c) step(c); }, pin(L) { lock = L !== null && L !== undefined; if (lock) step(L); else seen = 0; },
    /** how much more time he may take than usual: a film being recorded has twice as long for a frame */
    slack(k) { slack = k > 0 ? k : 1; seen = calm = 0; },
    light(c) { key[0] = 2.02 * c[0]; key[1] = 1.98 * c[1]; key[2] = 1.95 * c[2]; },
    /** view: [x0, y0, x1, y1] what the camera sees, world units: whoever is outside costs nothing (he gets a quad of no size). figs: [{ k, u (world units a model unit), x, y (feet, world), who, hold (last frame's picture of him will do), sx, sy (squash), clip (world y, nothing below it; 0: whole) }]; pxu: screen pixels per world unit, or 0. Fills quads (world, y down). */
    frame(figs, pxu, quads, view) {
      // seen from afar he needs no more than 1.3 texels a pixel (outlines are smooth already), and never gets less than about one, except close up (0.6: clay is smooth, and four big ones are a lot of clay)
      const t0 = performance.now(), jobs = [], mips = !(pxu > 0), best = mips ? FULL : clamp(pxu * 1.3, 0.7, FULL), fine = Math.max(best * STEPS[stats.level], Math.min(best, mips ? 1.1 : pxu * 0.95, mips ? 9 : Math.max(1.45, pxu * 0.6))); atBottom = fine >= best * STEPS[stats.level] + 1e-3;
      if (R.mips !== mips) kept = [];
      quads.length = 0; stats.held = stats.away = 0; const n = Math.min(MOST, figs.length), rows = n > 2 ? 2 : 1, cols = n > 4 ? 3 : 2, CW = AW / cols, CH = AH / rows; if (shape !== rows * cols) { shape = rows * cols; kept = []; }
      // squashed or stretched about the feet (the camera is straight on, so the picture may be: same volume, same clay), and cut off at `clip`
      const place = (g, q) => {
        const sx = g.sx || 1, sy = g.sy || 1, o = { x: g.x + q.x * sx, y: g.y + q.y * sy, w: q.w * sx, h: q.h * sy, u0: q.u0, v0: q.v0, u1: q.u1, v1: q.v1 };
        if (g.clip && o.y + o.h > g.clip) { const h = Math.max(0, g.clip - o.y); o.v1 = o.v0 + (o.v1 - o.v0) * h / o.h; o.h = h; if (!h) o.w = 0; }
        quads.push(o);
      };
      for (let i = 0; i < n; i++) {
        const g = figs[i], old = kept[i];
        if (g.hold && old && old.who === g.who) { stats.held++; place(g, old.q); continue; }      // last frame's picture will do
        const b = box(g.k), ux = g.u * (g.sx || 1), uy = g.u * (g.sy || 1); kept[i] = null; const away = g.k.n && ((g.clip && g.y - b[3] * uy >= g.clip) || (view && (g.x + b[2] * ux < view[0] || g.x + b[0] * ux > view[2] || g.y - b[1] * uy < view[1] || g.y - b[3] * uy > view[3]))); if (away) stats.away++;
        if (!g.k.n || away) { quads.push({ x: g.x, y: g.y, w: 0, h: 0, u0: 0, v0: 0, u1: 0, v1: 0 }); continue; }
        // too big for the cell (an elephant flung about): a little coarser
        const s = Math.min(fine * g.u, (CW - PAD * 2 - 4) / (b[2] - b[0]), (CH - PAD * 2 - 4) / (b[3] - b[1]));
        const l = Math.floor(b[0] * s) - 2, d = Math.floor(b[1] * s) - 2, w = Math.min(CW - PAD * 2, tiles(Math.ceil(b[2] * s) + 2 - l)), h = Math.min(CH - PAD * 2, tiles(Math.ceil(b[3] * s) + 2 - d)), X = (i % cols) * CW + PAD, Y = Math.floor(i / cols) * CH + PAD, e = g.u / s;
        jobs.push({ k: g.k, mess: g.mess, mc: g.mc, tall: g.tall, s, ax: X - l, ay: Y - d, rect: [X, Y, X + w, Y + h] });
        const q = { x: l * e, y: -(d + h) * e, w: w * e, h: h * e, u0: X / AW, v0: (Y + h) / AH, u1: (X + w) / AW, v1: Y / AH };
        kept[i] = { who: g.who, q }; place(g, q);
        stats.px = s / g.u;
      }
      if (!jobs.length) return;
      guard(() => {
        if (timer) judge(jobs.length);
        const timing = timer && !query && !gl.getQuery(timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY);
        if (timing) { query = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, query); }
        shoot(jobs); bind(0, R.lit); if (mips) gl.generateMipmap(gl.TEXTURE_2D);
        if (mips !== R.mips) { R.mips = mips; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); }
        if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT);
      });
      stats.jsMs += (performance.now() - t0 - stats.jsMs) * 0.1;
    },
    /** One sculpture as straight-alpha pixels: { data: ImageData, ax, ay } with the feet at ax, ay from the top left; s px to a model unit. `crop`: [x0, y0, x1, y1] model units. */
    still(k, s, crop, how = {}) {
      if (!R || dead || gl.isContextLost() || !k.n) return null;
      const b = crop || box(k), S2 = Math.max(1, Math.min(2, Math.floor((AW - 48) / ((b[2] - b[0]) * s + 6)), Math.floor((AH - 48) / ((b[3] - b[1]) * s + 6))));
      const l = Math.floor(b[0] * s) - 2, d = Math.floor(b[1] * s) - 2, w = Math.min(Math.floor((AW - 48) / S2), Math.ceil(b[2] * s) + 2 - l), h = Math.min(Math.floor((AH - 48) / S2), Math.ceil(b[3] * s) + 2 - d), px = new Uint8Array(w * S2 * h * S2 * 4);
      kept = [];
      guard(() => {
        shoot([{ k, mess: how.mess, mc: how.mc, tall: how.tall, s: s * S2, ax: 16 - l * S2, ay: 16 - d * S2, rect: [16, 16, 16 + tiles(w * S2), 16 + tiles(h * S2)] }]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, R.out); const pb = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING), pa = gl.getParameter(gl.PACK_ALIGNMENT); if (pb) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
        gl.readPixels(16, 16, w * S2, h * S2, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.pixelStorei(gl.PACK_ALIGNMENT, pa); if (pb) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb);
      });
      const im = new ImageData(w, h), o = im.data, W = w * S2;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let r = 0, g = 0, c = 0, a = 0; for (let v = 0; v < S2; v++) for (let u = 0; u < S2; u++) { const i = (((h - 1 - y) * S2 + v) * W + x * S2 + u) * 4; r += px[i]; g += px[i + 1]; c += px[i + 2]; a += px[i + 3]; }
        if (!a) continue; const i = (y * w + x) * 4; o[i] = r * 255 / a; o[i + 1] = g * 255 / a; o[i + 2] = c * 255 / a; o[i + 3] = a / (S2 * S2);
      }
      return { data: im, ax: -l, ay: d + h };
    },
    guard,
  };
  const make = () => { const t = performance.now(); guard(build); stats.buildMs = performance.now() - t; };
  if (gl.canvas && gl.canvas.addEventListener) {
    gl.canvas.addEventListener('webglcontextlost', () => { R = null; kept = []; query = null; });
    gl.canvas.addEventListener('webglcontextrestored', () => { try { gl.getExtension('EXT_color_buffer_float'); make(); dead = false; } catch (err) { console.error('[figure] could not come back', err); dead = true; } });
  }
  make();
  return api;
}
