// The clay camera for stills. From poostudio/js/figure/gpu.js, with everything that was for film taken out: here it has a WebGL2 context of its own
// (so nothing is put back), photographs one sculpture at a time, and hands the picture over as a 2D canvas without the pixels ever coming back to the page.
//   camera = createCamera(canvas)          throws nothing: camera.ok is false where the card cannot do it
//   await camera.ready                     the shaders are compiled (beside the page, not in its way)
//   camera.still(lumps, s, box, how) -> { img, ax, ay, s }      s: px to a model unit asked for; the s in the answer is what it was given
// New against the Studio: the sheet grows to 2048 (a picture may be 2000 px, not 976), tiles grow with it (at the old size the topmost ones ran out: ears), two samples a px up to 1000 px.
import { HEAD, TILE_VS, FEEL_FS, MARCH_FS, LIGHT_FS } from './shaders.js';
import { STRIDE, MAXL } from './lumps.js';

const LIST = 48, ROWS = 4096, EDGE = 16, CHUNK = 768;      // most lumps a tile can list; most tiles; clear texels round the picture; tiles in one draw
const FAR = [-1000, 0, 0, 0], NONE = [0, 0, 0, 0];
const SHOW_VS = `void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const SHOW_FS = `uniform sampler2D t; uniform int uN; out vec4 o; void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*uN+${EDGE}; vec4 s=vec4(0.); for(int y=0;y<uN;y++) for(int x=0;x<uN;x++) s+=texelFetch(t,b+ivec2(x,y),0); o=s/float(uN*uN); }`;

export function createCamera(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
  const fine = !!gl && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  if (!fine) return { ok: false, ready: Promise.resolve(), still: () => null, close() {} };
  const most = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE)), stats = { cut: 0, tiles: 0, lumps: 0, buildMs: 0 };
  const lists = new Uint16Array(ROWS * LIST), counts = new Uint8Array(ROWS), near = new Float32Array(ROWS), far = new Float32Array(ROWS), inst = new Float32Array(ROWS * 6);
  let P = null, R = null, S = null, dead = false;

  const program = (vs, fs) => { const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, HEAD + src); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p); return { p, sh, u: {} }; };
  function finish(Q, units) {
    const { p, u } = Q; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('[figure] ' + Q.sh.map((s) => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p));
    Q.sh.forEach((s) => gl.deleteShader(s)); gl.useProgram(p); for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
    units.forEach((k, i) => gl.uniform1i(u[k], i));
  }
  function tex(fmt, w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); return t;
  }
  function target(texs) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('[figure] cannot draw into these textures'); return f;
  }
  /** the textures, big enough for w x h texels. They only ever grow */
  function sheet(w, h) {
    const up = (v, was) => Math.min(most, Math.max(was, v <= 512 ? 512 : v <= 1024 ? 1024 : v <= 1536 ? 1536 : 2048)), W = up(w, S ? S.W : 0), H = up(h, S ? S.H : 0); if (S && S.W === W && S.H === H) return;
    if (S) { S.all.forEach((t) => gl.deleteTexture(t)); S.fbos.forEach((f) => gl.deleteFramebuffer(f)); }
    gl.activeTexture(gl.TEXTURE0); const z = tex(gl.R32F, W / 4, H / 4), g = [tex(gl.RGBA16F, W, H), tex(gl.RGBA8, W, H), tex(gl.RGBA8, W, H)], lit = tex(gl.RGBA8, W, H), atlas = target(g), out = target([lit]), nearF = target([z]);
    S = { W, H, z, g, lit, atlas, out, near: nearF, all: [z, ...g, lit], fbos: [atlas, out, nearF] };
  }

  /** What a sculpture covers, model units, y up, from the feet, by the circles its lumps are dealt with: generous. */
  function wide(k) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const { data, discs, discN } = k;
    for (let i = 0; i < k.n; i++) { if (data[i * STRIDE + 17] > 0.5) continue; for (let j = 0, d = i * 12; j < discN[i]; j++, d += 3) { const x = discs[d], y = discs[d + 1], r = discs[d + 2]; x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); } }
    return [x0, y0, x1, y1];
  }

  /** Deal the lumps out to the tiles of the figure's box. Straight-on camera: a ray stays in its tile. */
  function deal(k, s, ox, oy, w, h, TILE) {
    const nx = Math.ceil(w / TILE), ny = Math.ceil(h / TILE), { data, discs, discN } = k, N = Math.max(0, Math.min(nx * ny, ROWS)); counts.fill(0, 0, N); near.fill(-1e9, 0, N); far.fill(1e9, 0, N); let soft = 0;
    for (let i = 0; i < k.n; i++) {
      const o = i * STRIDE, cut = data[o + 17] > 0.5, bl = data[o + 16], z1 = data[o + 22] + data[o + 23] + bl * 0.25, z0 = data[o + 22] - data[o + 23]; if (bl > soft) soft = bl;
      for (let j = 0, d = i * 12; j < discN[i]; j++, d += 3) {
        const r = (discs[d + 2] + 0.2 + bl * 0.9) * s + 1.5, x = discs[d] * s + ox, y = discs[d + 1] * s + oy, ax = Math.max(0, Math.floor((x - r) / TILE)), bx = Math.min(nx - 1, Math.floor((x + r) / TILE)), ay = Math.max(0, Math.floor((y - r) / TILE)), by = Math.min(ny - 1, Math.floor((y + r) / TILE));
        for (let v = ay; v <= by; v++) for (let u = ax; u <= bx; u++) {
          const q = v * nx + u; if (q >= N) { stats.cut++; continue; }
          const gx = Math.max(u * TILE - x, 0, x - (u + 1) * TILE), gy = Math.max(v * TILE - y, 0, y - (v + 1) * TILE); if (gx * gx + gy * gy > r * r) continue;
          const c = counts[q]; if (c && lists[q * LIST + c - 1] === i) continue; if (c >= LIST) { stats.cut++; continue; }
          lists[q * LIST + c] = i; counts[q] = c + 1; if (!cut) { if (z1 > near[q]) near[q] = z1; if (z0 < far[q]) far[q] = z0; }
        }
      }
    }
    let n = 0; for (let q = 0; q < N; q++) { if (!counts[q] || near[q] < -1e8) continue; const e = n * 6; inst[e] = EDGE + (q % nx) * TILE; inst[e + 1] = EDGE + Math.floor(q / nx) * TILE; inst[e + 2] = q; inst[e + 3] = counts[q]; inst[e + 4] = near[q]; inst[e + 5] = far[q]; n++; }
    return { rows: N, n, soft: soft + 0.5 };
  }

  const bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
  /** March and light. s: texels a model unit; ax, ay: the feet; x1, y1: the far corner of its box (the near one is EDGE, EDGE). Texels, y up */
  function shoot(k, s, ax, ay, x1, y1, tile, how) {
    bind(0, R.tL); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 6, k.n, gl.RGBA, gl.FLOAT, k.data, 0); const D = deal(k, s, ax - EDGE, ay - EDGE, x1 - EDGE, y1 - EDGE, tile); stats.lumps = k.n; stats.tiles = D.n; if (!D.n) return false;
    bind(1, R.tI); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LIST, D.rows, gl.RED_INTEGER, gl.UNSIGNED_SHORT, lists, 0); gl.bindVertexArray(R.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, D.n * 6);
    const pass = (Q, fbo, v) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); if (v) gl.clearBufferfv(gl.COLOR, 0, v); gl.useProgram(Q.p); gl.uniform2f(Q.u.uAtlas, S.W, S.H); if (Q.u.uKey) gl.uniform3f(Q.u.uKey, 2.02, 1.84, 1.60);
      gl.uniform1f(Q.u.uTile, tile); gl.uniform4f(Q.u.uMap, s, ax, ay, 1); gl.uniform4f(Q.u.uRect, EDGE, EDGE, x1, y1); if (Q.u.uSoft) gl.uniform1f(Q.u.uSoft, D.soft);
      if (Q.u.uMess) { const c = how.mc; gl.uniform4f(Q.u.uMess, c ? c[0] : 0, c ? c[1] : 0, c ? c[2] : 0, c ? how.mess || 0 : 0); gl.uniform1f(Q.u.uTall, how.tall || 100); }
      for (let i = 0; i < D.n; i += CHUNK) { const o = i * 24; gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, o); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, o + 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(CHUNK, D.n - i)); if (D.n > CHUNK) gl.flush(); }
    };
    gl.viewport(0, 0, S.W / 4, S.H / 4); pass(P.feel, S.near, null); gl.viewport(0, 0, S.W, S.H); bind(2, S.z); pass(P.march, S.atlas, FAR); bind(0, S.g[0]); bind(1, S.g[1]); bind(2, S.g[2]); pass(P.light, S.out, NONE); return true;
  }

  const api = {
    stats, gl, get ok() { return !dead && !gl.isContextLost(); }, get up() { return !!R && api.ok; }, most, wide,
    /** One sculpture on a canvas of its own, clear round it. box: [x0, y0, x1, y1] model units, what must be in the picture. -> the feet at ax, ay from the top left (they may lie outside it) */
    still(k, s, box, how = {}) {
      if (!api.up || !k.n) return null;
      const b = box || wide(k), room = most - 2 * EDGE - 4; s = Math.min(s, (room - 4) / (b[2] - b[0]), (room - 4) / (b[3] - b[1]));
      const l = Math.floor(b[0] * s) - 1, d = Math.floor(b[1] * s) - 1, w = Math.ceil(b[2] * s) + 1 - l, h = Math.ceil(b[3] * s) + 1 - d, n = Math.max(w, h) * 2 <= room ? 2 : 1; let tile = 16; while (Math.ceil(w * n / tile) * Math.ceil(h * n / tile) > ROWS) tile *= 2;
      sheet(w * n + 2 * EDGE, h * n + 2 * EDGE); if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
      if (!shoot(k, s * n, EDGE - l * n, EDGE - d * n, EDGE + w * n, EDGE + h * n, tile, how)) return null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindVertexArray(R.none); gl.useProgram(P.show.p); bind(0, S.lit); gl.uniform1i(P.show.u.uN, n); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (gl.isContextLost()) return null;
      const img = document.createElement('canvas'); img.width = w; img.height = h; const c = img.getContext('2d'); if (!c) return null; c.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h); return { img, ax: -l, ay: d + h, s };
    },
    close() { dead = true; const e = gl.getExtension('WEBGL_lose_context'); if (e && !gl.isContextLost()) e.loseContext(); canvas.width = canvas.height = 1; },
  };
  api.ready = (async () => {
    const t0 = performance.now(), par = gl.getExtension('KHR_parallel_shader_compile'), Q = { show: program(SHOW_VS, SHOW_FS), feel: program(TILE_VS, FEEL_FS), march: program(TILE_VS, MARCH_FS), light: program(TILE_VS, LIGHT_FS) };
    await new Promise((r) => setTimeout(r)); if (par) while (!gl.isContextLost() && Object.values(Q).some((q) => !gl.getProgramParameter(q.p, par.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 8));
    if (gl.isContextLost()) { dead = true; return; }
    try {
      finish(Q.show, ['t']); finish(Q.feel, ['tL', 'tI']); finish(Q.march, ['tL', 'tI', 'tZ']); finish(Q.light, ['g0', 'g1', 'g2']); P = Q; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2); gl.activeTexture(gl.TEXTURE0);
      const r = { tL: tex(gl.RGBA32F, 6, MAXL * 2), tI: tex(gl.R16UI, LIST, ROWS), vao: gl.createVertexArray(), none: gl.createVertexArray(), buf: gl.createBuffer() };
      gl.bindVertexArray(r.vao); gl.bindBuffer(gl.ARRAY_BUFFER, r.buf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW); [4, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, i * 16); gl.vertexAttribDivisor(i, 1); });
      sheet(512, 512); R = r; stats.buildMs = performance.now() - t0;
    } catch (err) { if (!gl.isContextLost()) console.error(err); dead = true; }
  })();
  return api;
}
