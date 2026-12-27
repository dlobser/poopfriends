// The clay camera: takes sculptures (lumps.js), works out what can be seen where, and photographs each into its own cell of one picture,
// on a WebGL2 canvas of its own. From angrypoop/js/figure/gpu.js; new here: any number of figures, cells that keep their picture (so a figure
// need not be taken every frame), photographs for faces, and the finished sheet handed over as one canvas a frame.
import { HEAD, TILE_VS, FEEL_FS, MARCH_FS, LIGHT_FS, EDGE_FS, COPY_VS, COPY_FS } from './shaders.js';
import { STRIDE, MAXL } from './lumps.js';

const LIST = 48, FOLD = 4, ROWS = 12288, ACTORS = 16;     // most lumps a tile can list; tiles side by side in the list texture; tiles in one frame; figures in one frame
const FAR = [-1000, 0, 0, 0], NONE = [0, 0, 0, 0], FACE_PX = 192;
/** The sheet's two sizes, texels: to begin with (a still at twice its size fits as well), and for the best quality. */
export const SMALL = [1024, 1344], LARGE = [1792, 1344];
const tiles = (v, t) => Math.ceil(v / t) * t;

export function createCamera() {
  if (typeof document === 'undefined') return null;
  const attrs = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
  let canvas = null, gl = null, off = false;
  // an OffscreenCanvas can hand over its picture without a copy; elsewhere the canvas itself is the picture
  if (typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.transferToImageBitmap) { try { canvas = new OffscreenCanvas(64, 64); gl = canvas.getContext('webgl2', attrs); off = !!gl; } catch { gl = null; } }
  if (!gl) { canvas = document.createElement('canvas'); canvas.width = canvas.height = 64; gl = canvas.getContext('webgl2', attrs); }
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  const side = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)); if (side < 2048) return null;
  const USED = [0, 0]; let R = null, dead = false, made = null, W = 0, H = 0, frame = null, plate = null, pen = null, pending = [];
  const lists = new Uint16Array(ROWS * LIST), counts = new Uint8Array(ROWS), near = new Float32Array(ROWS), far = new Float32Array(ROWS), inst = new Float32Array(ROWS * 6);
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), par = gl.getExtension('KHR_parallel_shader_compile');
  const stats = { gpuMs: 0, dealMs: 0, handMs: 0, tiles: 0, lumps: 0, cut: 0, w: 0, h: 0, offscreen: off, timed: !!timer };

  function program(vs, fs) {
    const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, HEAD + src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); return { p, sh, u: {} };
  }
  function ready(P, units) {
    const { p, u } = P;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('[band] ' + P.sh.map((s) => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p));
    P.sh.forEach((s) => gl.deleteShader(s)); gl.useProgram(p);
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
    units.forEach((k, i) => k && u[k] && gl.uniform1i(u[k], i));
  }
  function tex(fmt, w, h, filter) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  function target(texs) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('[band] cannot draw into these textures');
    return f;
  }
  function build() {
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    R = { feel: program(TILE_VS, FEEL_FS), march: program(TILE_VS, MARCH_FS), light: program(TILE_VS, LIGHT_FS), edge: program(TILE_VS, EDGE_FS), copy: program(COPY_VS, COPY_FS), vao, buf, none: gl.createVertexArray(), faces: new WeakMap(), faceN: [] };
    R.finish = () => {
      ready(R.feel, ['tL', 'tI']); ready(R.march, ['tL', 'tI', 'tZ']); ready(R.light, ['g0', 'g1', 'g2', 'tP']); ready(R.edge, ['t']); ready(R.copy, ['t']);
      R.tL = tex(gl.RGBA32F, 6, MAXL * ACTORS, gl.NEAREST); R.tI = tex(gl.R16UI, LIST * FOLD, ROWS / FOLD, gl.NEAREST);
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
      [4, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, i * 16); gl.vertexAttribDivisor(i, 1); });
      for (const e of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.DITHER]) gl.disable(e);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2); R.done = true; W = H = 0;
    };
  }
  /** Room for a sheet of w x h. It only ever grows, and in two steps: making these textures anew in the middle of a song is what a stutter is made of.
      True if it grew (the cells are lost). The used corner is the lower left one, USED[0] x USED[1]. */
  function sheet(w, h) {
    USED[0] = w; USED[1] = h; if (w <= W && h <= H) return false; w = Math.max(W, w <= SMALL[0] ? SMALL[0] : Math.max(w, LARGE[0])); h = Math.max(H, SMALL[1], h); w = Math.min(side, tiles(w, 64)); h = Math.min(side, tiles(h, 64));
    if (R.g) { for (const t of [...R.g, R.lit, R.fin, R.z]) gl.deleteTexture(t); for (const f of [R.atlas, R.out, R.near, R.end]) gl.deleteFramebuffer(f); }
    W = w; H = h; canvas.width = W; canvas.height = H; stats.w = W; stats.h = H;
    R.z = tex(gl.R16F, W / 4, H / 4, gl.NEAREST); R.g = [tex(gl.RGBA16F, W, H, gl.NEAREST), tex(gl.RGBA8, W, H, gl.NEAREST), tex(gl.RGBA8, W, H, gl.NEAREST)]; R.lit = tex(gl.RGBA8, W, H, gl.LINEAR); R.fin = tex(gl.RGBA8, W, H, gl.NEAREST);
    R.atlas = target(R.g); R.out = target([R.lit]); R.end = target([R.fin]); gl.clearBufferfv(gl.COLOR, 0, NONE); R.near = target([R.z]); gl.clearBufferfv(gl.COLOR, 0, NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, R.out); gl.clearBufferfv(gl.COLOR, 0, NONE); return true;
  }

  /** What a sculpture covers, figure units, y up, from the feet. */
  function box(k) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const { data, discs, discN } = k;
    for (let i = 0; i < k.n; i++) {
      if (data[i * STRIDE + 17] > 0.5) continue;
      for (let j = 0, d = i * 12; j < discN[i]; j++, d += 3) { const x = discs[d], y = discs[d + 1], r = discs[d + 2]; if (x - r < x0) x0 = x - r; if (x + r > x1) x1 = x + r; if (y - r < y0) y0 = y - r; if (y + r > y1) y1 = y + r; }
    }
    return [x0, y0, x1, y1];
  }

  /** Deal the lumps out to the tiles of the figure's box. Straight-on camera: a ray stays in its tile. */
  function deal(k, s, ox, oy, w, h, row0, X, Y, base, T) {
    const nx = Math.ceil(w / T), ny = Math.ceil(h / T), { data, discs, discN } = k, N = Math.max(0, Math.min(nx * ny, ROWS - row0));
    counts.fill(0, row0, row0 + N); near.fill(-1e9, row0, row0 + N); far.fill(1e9, row0, row0 + N);
    let soft = 0;
    for (let i = 0; i < k.n; i++) {
      const o = i * STRIDE, cut = data[o + 17] > 0.5, bl = data[o + 16], z1 = data[o + 22] + data[o + 23] + bl * 0.25, z0 = data[o + 22] - data[o + 23], id = base + i;
      if (bl > soft) soft = bl;
      for (let j = 0, d = i * 12; j < discN[i]; j++, d += 3) {
        const r = (discs[d + 2] + 0.2 + bl * 0.9) * s + 1.5, x = discs[d] * s + ox, y = discs[d + 1] * s + oy, rr = r * r;
        const ax = Math.max(0, Math.floor((x - r) / T)), bx = Math.min(nx - 1, Math.floor((x + r) / T)), ay = Math.max(0, Math.floor((y - r) / T)), by = Math.min(ny - 1, Math.floor((y + r) / T));
        for (let v = ay; v <= by; v++) {
          const gy = Math.max(v * T - y, 0, y - (v + 1) * T), g2 = rr - gy * gy; if (g2 < 0) continue;
          for (let u = ax; u <= bx; u++) {
            const t = v * nx + u; if (t >= N) continue;
            const gx = Math.max(u * T - x, 0, x - (u + 1) * T); if (gx * gx > g2) continue;
            const q = row0 + t, c = counts[q]; if (c && lists[q * LIST + c - 1] === id) continue;
            if (c >= LIST) { stats.cut++; continue; }
            lists[q * LIST + c] = id; counts[q] = c + 1;
            if (!cut) { if (z1 > near[q]) near[q] = z1; if (z0 < far[q]) far[q] = z0; }
          }
        }
      }
    }
    let n = 0;
    for (let t = 0; t < N; t++) {
      const q = row0 + t; if (!counts[q] || near[q] < -1e8) continue;
      const e = (row0 + n) * 6; inst[e] = X + (t % nx) * T; inst[e + 1] = Y + Math.floor(t / nx) * T; inst[e + 2] = q; inst[e + 3] = counts[q]; inst[e + 4] = near[q]; inst[e + 5] = far[q]; n++;
    }
    return { row0, rows: N, n, soft: soft + 0.5 };
  }

  const f4 = (l, a) => gl.uniform4f(l, a[0], a[1], a[2], a[3]), bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
  function wipe(jobs, v) { gl.enable(gl.SCISSOR_TEST); for (const j of jobs) { const r = j.cell; gl.scissor(r[0], r[1], r[2] - r[0], r[3] - r[1]); gl.clearBufferfv(gl.COLOR, 0, v); } gl.disable(gl.SCISSOR_TEST); }

  /** A picture to wear, as a texture. The same picture is sent once (or again when `ver` changes). */
  function faceTex(src, ver) {
    let f = R.faces.get(src); if (f && f.ver === ver) { f.used = performance.now(); return f.t; }
    const c = document.createElement('canvas'); c.width = c.height = FACE_PX; const x = c.getContext('2d'), w = src.naturalWidth || src.videoWidth || src.width, h = src.naturalHeight || src.videoHeight || src.height, m = Math.min(w, h);
    if (!(m > 0)) return null;
    try { x.imageSmoothingQuality = 'high'; x.drawImage(src, (w - m) / 2, (h - m) / 2, m, m, 0, 0, FACE_PX, FACE_PX); } catch { return null; }
    if (!f) {
      f = { t: gl.createTexture() }; R.faces.set(src, f); R.faceN.push(f);
      if (R.faceN.length > 40) { R.faceN.sort((a, b) => a.used - b.used); const o = R.faceN.shift(); gl.deleteTexture(o.t); o.ver = NaN; o.gone = true; }
    } else if (f.gone) { f.t = gl.createTexture(); f.gone = false; R.faceN.push(f); }
    f.ver = ver; f.used = performance.now(); bind(3, f.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.generateMipmap(gl.TEXTURE_2D); return f.t;
  }

  /** March and light. jobs: [{ k, s (texels a figure unit), ax, ay (the feet), rect (whole tiles), cell, head, face, ver, hole }], texels, y up. */
  function shoot(jobs, fine = 2) {
    let row = 0, base = 0; stats.cut = 0; const t0 = performance.now();
    const T = 16;      // (8 and 32 are both slower, at every size and quality: measured)
    bind(0, R.tL);
    for (const j of jobs) {
      const [x0, y0, x1, y1] = j.rect; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, base, 6, j.k.n, gl.RGBA, gl.FLOAT, j.k.data, 0);
      j.deal = deal(j.k, j.s, j.ax - x0, j.ay - y0, x1 - x0, y1 - y0, row, x0, y0, base, T); row += j.deal.rows; base += j.k.n;
    }
    stats.lumps = base; stats.tiles = 0; for (const j of jobs) stats.tiles += j.deal.n; stats.dealMs += (performance.now() - t0 - stats.dealMs) * 0.1;
    if (!row) return;
    bind(1, R.tI); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LIST * FOLD, Math.ceil(row / FOLD), gl.RED_INTEGER, gl.UNSIGNED_SHORT, lists, 0);
    gl.bindVertexArray(R.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, row * 6);
    const pass = (P, fbo, v, light) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); if (v) wipe(jobs, v); gl.useProgram(P.p); gl.uniform2f(P.u.uAtlas, W, H); gl.uniform1f(P.u.uTile, T);
      if (light) { gl.uniform3f(P.u.uKey, 2.02, 1.86, 1.66); gl.uniform1i(P.u.uAO, fine > 1 ? 11 : fine > 0 ? 7 : 4); gl.uniform1i(P.u.uSH, fine > 1 ? 7 : fine > 0 ? 5 : 3); }
      for (const j of jobs) {
        if (!j.deal.n) continue;
        const o = j.deal.row0 * 24; gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, o); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, o + 16);
        f4(P.u.uMap, [j.s, j.ax, j.ay, 1]); f4(P.u.uRect, j.rect); if (P.u.uSoft) gl.uniform1f(P.u.uSoft, j.deal.soft);
        if (light) {
          const t = j.face ? faceTex(j.face, j.ver) : null; if (t) bind(3, t);
          gl.uniform1i(P.u.uFace, j.hole ? 2 : t ? 1 : 0); if (j.head) { gl.uniform3f(P.u.uHead, ...j.head.c); f4(P.u.uHq, j.head.q); gl.uniform1f(P.u.uHr, j.head.r); }
        }
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, j.deal.n);
      }
    };
    bind(2, null); gl.viewport(0, 0, W / 4, H / 4); pass(R.feel, R.near, null);
    gl.viewport(0, 0, W, H); bind(2, R.z); pass(R.march, R.atlas, FAR);
    bind(0, R.g[0]); bind(1, R.g[1]); bind(2, R.g[2]); pass(R.light, R.out, NONE, true);
    if (fine < 3) { bind(0, R.lit); gl.useProgram(R.edge.p); gl.uniform2f(R.edge.u.uPx, 1 / W, 1 / H); gl.uniform1f(R.edge.u.uSpan, fine > 1 ? 4 : 6); pass(R.edge, R.end, NONE); }
  }

  /** The used corner of the sheet into whatever is bound. */
  function out() { gl.viewport(0, 0, USED[0], USED[1]); gl.bindVertexArray(R.none); bind(0, R.fin); gl.useProgram(R.copy.p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  const time = () => {      // the GPU's own clock, where the browser lets us read it
    for (let i = pending.length - 1; i >= 0; i--) { const q = pending[i]; if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) continue; const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); pending.splice(i, 1); if (!gl.getParameter(timer.GPU_DISJOINT_EXT) && ms < 400) { stats.lastGpu = ms; stats.gpuMs += (ms - stats.gpuMs) * (stats.gpuMs ? 0.12 : 1); } }
  };
  const api = {
    stats, box, epoch: 0 /* one more whenever the cells were lost */, epochWas: -1, get ok() { return !!R && !!R.done && !dead && !gl.isContextLost(); }, side,
    /** Shaders are compiled in the background where that is possible; then the rest is made. */
    start() {
      made ??= (async () => {
        build();
        if (par) for (let i = 0; i < 1500; i++) { if (gl.isContextLost() || [R.feel, R.march, R.light].every((p) => gl.getProgramParameter(p.p, par.COMPLETION_STATUS_KHR))) break; await new Promise((r) => setTimeout(r, 8)); }
        const t = performance.now(); R.finish(); sheet(...SMALL); stats.finishMs = performance.now() - t; return true;
      })().catch((err) => { console.error('[band] no live figures', err); dead = true; return false; });
      return made;
    },
    sheet,
    /** Take these figures; the other cells keep their picture. Returns the whole sheet, to be drawn from with drawImage before the next call. */
    take(jobs, fine) {
      if (jobs.length) {
        const q = timer && pending.length < 4 ? gl.createQuery() : null; if (q) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
        shoot(jobs, fine); if (q) { gl.endQuery(timer.TIME_ELAPSED_EXT); pending.push(q); }
      }
      if (timer) time();
      const t0 = performance.now(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); out();
      // Fetched from WebGL ONCE a frame, onto an ordinary canvas: every drawImage straight from the WebGL picture costs a transfer of its own
      // (13 figures: 67 ms a frame that way, 14 ms this way, on an Intel UHD laptop).
      const got = off ? canvas.transferToImageBitmap() : canvas; plate ??= document.createElement('canvas'); if (plate.width !== W || plate.height !== H) { plate.width = W; plate.height = H; pen = null; }
      pen ??= plate.getContext('2d'); { const y = H - USED[1]; pen.clearRect(0, y, USED[0], USED[1]); pen.drawImage(got, 0, y, USED[0], USED[1], 0, y, USED[0], USED[1]); } if (off) got.close(); frame = plate;
      stats.handMs += (performance.now() - t0 - stats.handMs) * 0.1; return frame;
    },
    /** One sculpture as a canvas: w x h px, s px a figure unit, the feet at (ax, ay) from the top left. o: { head, face, hole } */
    still(k, w, h, s, ax, ay, o = {}) {
      if (!api.ok) return null;
      const Q = Math.min(2, (SMALL[0] - 48) / w, (SMALL[1] - 48) / h), G = Math.ceil(w * Q), U = Math.ceil(h * Q);
      sheet(G + 48, U + 48); const rect = [16, 16, 16 + tiles(G, 16), 16 + tiles(U, 16)];
      shoot([{ k, s: s * Q, ax: 16 + ax * Q, ay: 16 + (h - ay) * Q, rect, cell: [0, 0, W, H], ...o }], 3); api.epoch++;
      const px = new Uint8ClampedArray(G * U * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, R.out); gl.readPixels(16, 16, G, U, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const im = new ImageData(G, U), d = im.data;
      for (let y = 0; y < U; y++) for (let x = 0, i = (U - 1 - y) * G * 4, j = y * G * 4; x < G; x++, i += 4, j += 4) { const a = px[i + 3]; if (!a) continue; d[j] = px[i] * 255 / a; d[j + 1] = px[i + 1] * 255 / a; d[j + 2] = px[i + 2] * 255 / a; d[j + 3] = a; }
      const big = document.createElement('canvas'); big.width = G; big.height = U; big.getContext('2d').putImageData(im, 0, 0);
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, w, h); big.width = big.height = 0; return c;
    },
    /** Tests: wait until the GPU has really finished. */
    finish() { gl.bindFramebuffer(gl.FRAMEBUFFER, R.out); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); time(); }, canvas, gl,
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); R = null; pending = []; });
  canvas.addEventListener('webglcontextrestored', () => { for (const e of ['EXT_color_buffer_float', 'EXT_disjoint_timer_query_webgl2', 'KHR_parallel_shader_compile']) gl.getExtension(e); /* a restored context has forgotten them */ made = null; dead = false; W = H = 0; api.start(); api.epoch++; });
  return api;
}
