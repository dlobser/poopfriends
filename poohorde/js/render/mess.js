// The painted floor. Two copies of it: the raw paint (what the stamps are painted into) and the developed paint (what the frame shows).
//   paint(stamps)   one instanced draw into the raw paint, in the order they came; then only the tiles they touched are developed again:
//                   relief, the paint's own shadows, edges, depth of colour, and the half-size copy. So a frame costs the same however dirty the floor is.
// shaders.js says what each channel holds.
import { STAMP_VS, STAMP_FS, TILE_VS, DEVELOP_FS, HALF_FS, COPY_FS } from './shaders.js';

const TILE = 32, MARGIN = 16, WORDS = 13, ROOM = 512;              // texels a side of a tile; how far (units) the look of a spot depends on its neighbours; floats a stamp; stamps a draw
const KINDS = { plop: 0, splat: 1, streak: 2, drip: 3, clean: 4, wipe: 5, bleach: 6 };
const num = (v, d) => (Number.isFinite(v) ? v : d);

export function createMess(H, unit = 1.5) {
  const { gl } = H, T2 = gl.TEXTURE_2D, deep = H.float && !createMess.shallow ? [gl.RGBA16F, gl.RGBA16F, gl.R16F] : null, plain = [gl.RGBA8, gl.RGBA8, gl.R8];      // no half floats to draw into: bytes, and the relief is a little stepped
  const P = { stamp: H.program('stamp', STAMP_FS, STAMP_VS), develop: H.program('develop', DEVELOP_FS, TILE_VS), half: H.program('half', HALF_FS, TILE_VS) };
  const F = new Float32Array(ROOM * WORDS), U8 = new Uint8Array(F.buffer), vao = gl.createVertexArray(), vbo = gl.createBuffer(), tvao = gl.createVertexArray(), tvbo = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, F.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); if (i < 3) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, WORDS * 4, i * 16); else gl.vertexAttribPointer(i, 4, gl.UNSIGNED_BYTE, true, WORDS * 4, 48); }
  gl.bindVertexArray(tvao); gl.bindBuffer(gl.ARRAY_BUFFER, tvbo); gl.enableVertexAttribArray(0); gl.vertexAttribDivisor(0, 1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  let raw = null, dev = null, halfFbo = null, W = 0, Hh = 0, w = 0, h = 0, cols = 0, rows = 0, dirty = null, list = null, listN = 0, n = 0, seed = 1, any = false;

  function size(aw, ah, u) {
    const nw = Math.max(TILE, Math.min(4096, Math.ceil(aw / u / 2) * 2)), nh = Math.max(TILE, Math.min(4096, Math.ceil(ah / u / 2) * 2)); if (raw && nw === w && nh === h && aw === W && ah === Hh) return;
    const old = raw, keep = raw && any && aw === W && ah === Hh; W = aw; Hh = ah; w = nw; h = nh; unit = u;
    raw = H.target(w, h, deep || plain); if (!raw.ok && deep) { raw.free(); raw = H.target(w, h, plain); }
    if (dev) { dev.free(); gl.deleteFramebuffer(halfFbo); } dev = H.target(w, h, [gl.RGBA8, gl.RGBA8], { levels: 2 });
    halfFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, halfFbo); dev.texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, T2, t, 1)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    cols = Math.ceil(w / TILE); rows = Math.ceil(h / TILE); dirty = new Uint8Array(cols * rows); list = new Float32Array(cols * rows * 2); listN = 0; gl.bindBuffer(gl.ARRAY_BUFFER, tvbo); gl.bufferData(gl.ARRAY_BUFFER, list.byteLength, gl.DYNAMIC_DRAW);
    wipe();
    if (keep) { // the same mess, finer or coarser
      P.copy = P.copy || H.program('copy', COPY_FS); gl.bindFramebuffer(gl.FRAMEBUFFER, raw.fbo); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); P.copy.use().tex('uPaint', old.texs[0]).tex('uBody', old.texs[1]).tex('uStain', old.texs[2]).f2('uSize', w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); touch(0, 0, W, Hh); any = true; develop();
    }
    if (old) old.free();
  }
  const EMPTY = [new Float32Array([0, 0, 0, 0]), new Float32Array([0.4, 0.27, 0.18, 0]), new Float32Array([0.5, 0.5, 0.75, 0])];
  function wipe() {
    if (!raw) return; gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, raw.fbo); gl.clearBufferfv(gl.COLOR, 0, EMPTY[0]); gl.clearBufferfv(gl.COLOR, 1, EMPTY[0]); gl.clearBufferfv(gl.COLOR, 2, EMPTY[0]);
    for (const f of [dev.fbo, halfFbo]) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearBufferfv(gl.COLOR, 0, EMPTY[1]); gl.clearBufferfv(gl.COLOR, 1, EMPTY[2]); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); dirty.fill(0); listN = 0; n = 0; any = false;
  }
  function touch(x0, y0, x1, y1) {
    const q = 1 / (unit * TILE), a = Math.max(0, Math.floor((x0 - MARGIN) * q)), b = Math.min(cols - 1, Math.floor((x1 + MARGIN) * q)), c = Math.max(0, Math.floor((y0 - MARGIN) * q)), d = Math.min(rows - 1, Math.floor((y1 + MARGIN) * q));
    for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) { const i = y * cols + x; if (!dirty[i]) { dirty[i] = 1; list[listN * 2] = x; list[listN * 2 + 1] = y; listN++; } }
  }
  function add(s, x, y, r, a, len, amount, color) {
    const k = KINDS[s]; if (k === undefined || !(r > 0) || !Number.isFinite(x + y)) return;
    if (n >= ROOM) flush();
    seed = (seed * 16807) % 2147483647; const sd = (seed % 9973) / 97, hl = Math.max(0, len / 2), long = k === 2 || k === 5, qx = k === 2 ? hl + r * 1.2 + 3 : k === 5 ? hl + r * 0.5 + 14 : k > 3 ? r * 1.1 + 12 : k === 1 ? r * 1.75 + 5 : r * 1.32 + 5, qy = long ? r * 1.3 + 6 : qx;
    const an = long || k === 4 ? a : k === 3 ? (sd * 7) % 6.28 : (sd * 31) % 6.2832, o = n * WORDS, b = o * 4 + 48, c = Math.abs(Math.cos(an)), v = Math.abs(Math.sin(an)), ex = c * qx + v * qy, ey = v * qx + c * qy;
    if (x + ex < 0 || y + ey < 0 || x - ex > W || y - ey > Hh) return;
    F[o] = x; F[o + 1] = y; F[o + 2] = qx; F[o + 3] = qy; F[o + 4] = an; F[o + 5] = sd; F[o + 6] = k; F[o + 7] = Math.max(0, Math.min(1, amount)); F[o + 8] = r; F[o + 9] = hl; F[o + 10] = F[o + 11] = 0;
    U8[b] = (color >> 16) & 255; U8[b + 1] = (color >> 8) & 255; U8[b + 2] = color & 255; U8[b + 3] = 255; n++; touch(x - ex, y - ey, x + ex, y + ey);
  }
  /** which way a cleaner is going: the game does not say, but its last wipe lies just behind this one */
  const trail = new Float32Array(48); let tn = 0;
  function heading(x, y, r, a) {
    let best = r * r * 2.6, at = -1; for (let i = 0; i < 48; i += 2) { const dx = x - trail[i], dy = y - trail[i + 1], d = dx * dx + dy * dy; if (d < best && d > 1) { best = d; at = i; } }
    if (at >= 0) a = Math.atan2(y - trail[at + 1], x - trail[at]); else at = tn = (tn + 2) % 48; trail[at] = x; trail[at + 1] = y; return a;
  }
  function flush() {
    if (!n) return; any = true; gl.bindFramebuffer(gl.FRAMEBUFFER, raw.fbo); gl.viewport(0, 0, w, h); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, F.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F, 0, n * WORDS);
    P.stamp.use().f2('uArena', W, Hh); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); gl.bindVertexArray(null); n = 0;
  }
  function develop() {
    if (!listN) return; gl.disable(gl.BLEND); gl.bindVertexArray(tvao); gl.bindBuffer(gl.ARRAY_BUFFER, tvbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, list, 0, listN * 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dev.fbo); gl.viewport(0, 0, w, h); P.develop.use().tex('uPaint', raw.texs[0]).tex('uBody', raw.texs[1]).tex('uStain', raw.texs[2]).f1('uU', W / w).f2('uTile', TILE, TILE).f2('uSize', w, h); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, listN);
    const max = (v) => { dev.texs.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(T2, t); gl.texParameteri(T2, gl.TEXTURE_MAX_LEVEL, v); }); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, halfFbo); gl.viewport(0, 0, w >> 1, h >> 1); P.half.use(); max(0); P.half.tex('uPaint', dev.texs[0]).tex('uBody', dev.texs[1]).f2('uTile', TILE / 2, TILE / 2).f2('uSize', w >> 1, h >> 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, listN); max(1);
    gl.bindVertexArray(null); dirty.fill(0); listN = 0;
  }
  return {
    size, wipe, get skin() { return dev && dev.texs[0]; }, get form() { return dev && dev.texs[1]; }, get w() { return w; }, get unit() { return unit; }, get float() { return H.float; },
    /** stamps as in CONTRACT.md 3.4. -> how many were painted */
    paint(stamps, count) {
      if (!raw) return 0; let m = 0; for (let i = 0; i < count; i++) { const s = stamps[i]; if (!s) continue; const r = num(+s.r, 16), a = num(+s.a, 0); add(s.kind, +s.x, +s.y, r, s.kind === 'clean' && !a ? heading(+s.x, +s.y, r, a) : a, num(+s.len, 0), num(+s.amount, 0.6), s.color ? s.color : 0x68401f); m++; }
      flush(); develop(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return m;
    },
    /** from the game's coarse grid: a dollop for every dirty cell. colors: whose they may be */
    rebuild(m, colors) {
      if (!raw) return 0; wipe(); if (!m || !m.a || !m.cols) return 0; const cell = num(+m.cell, 20), C = colors && colors.length ? colors : [0x68401f]; let c = 0;
      const rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
      for (let i = 0, e = m.cols * m.rows; i < e; i++) { const j = (i * 7919) % e, v = m.a[j]; if (v < 40) continue; const x = j % m.cols, y = (j / m.cols) | 0; // out of order, or the rows would show
        const t = Math.sin(x * 0.19 + Math.sin(y * 0.13) * 2) + Math.sin(y * 0.23 + 1.7) + (rnd(j, 4) - 0.5) * 0.9, q = rnd(j, 5), px = (x + 0.5 + (rnd(j, 1) - 0.5) * 0.8) * cell, py = (y + 0.5 + (rnd(j, 2) - 0.5) * 0.8) * cell, am = 0.12 + v / 255 * (0.3 + 0.5 * rnd(j, 6)), flow = Math.sin(x * 0.11 + 2) * 1.6 + Math.sin(y * 0.17) * 1.2;
        const col = C[t > 0 && C.length > 1 ? 1 : 0]; if (q < 0.3) add('streak', px, py, cell * 0.62, flow, cell * 2, am, col); else if (q < 0.36) add('splat', px, py, cell * 1.1, 0, 0, am, col); else add('plop', px, py, cell * (0.7 + 0.45 * rnd(j, 3)), 0, 0, am, col); c++; }
      flush(); develop(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return c;
    },
  };
}
