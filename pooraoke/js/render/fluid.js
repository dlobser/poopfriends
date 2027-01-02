// Wet poop: stage.fluids. Each is a small density grid (the surface is where it crosses 128). When its version changes it is uploaded and blurred twice
// at its own size (a few thousand texels); every frame one quad, no bigger than what is wet, turns that into a rounded, lit surface. Up to eight.
import { FIELD_FS, FLUID_VS, FLUID_FS } from './shaders.js';
import { MUCK_FS, CLOD_VS, CLOD_FS } from './muck.js';
import { OLD_POO } from '../core/look.js';

const MAX = 8;
export function createFluids(H) {
  const { gl } = H, T2 = gl.TEXTURE_2D, fmt = H.float ? gl.RGBA16F : gl.RGBA8, max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const pField = H.program('fluid field', FIELD_FS), P = H.program('fluid', OLD_POO ? FLUID_FS : MUCK_FS, FLUID_VS), slots = [];
  const C = OLD_POO ? null : H.program('clods', CLOD_FS, CLOD_VS), plain = OLD_POO ? null : H.tex(1, 1, gl.RGBA8), REC = 16; let cvao = null, cbuf = null, room = 0;
  if (plain) { gl.bindTexture(T2, plain); gl.texSubImage2D(T2, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 0, 0, 0])); }      // a fluid that does not say what it is like (f.mat)
  const me = { uploads: 0, sync, draw, clods, drop, warm, slots };

  // Making a slot's three textures stops the picture for 300 to 600 ms on an Intel chip (measured 2026-12-31: all of it inside checkFramebufferStatus), and a new
  // puddle comes in the middle of a song. So slots are made while the page loads (warm) and kept: one that is let go waits in `spare` for the next puddle of its size.
  const spare = [], kill = (s) => { gl.deleteTexture(s.grid); if (s.mat) gl.deleteTexture(s.mat); s.fa.free(); s.fb.free(); };
  const fresh = (c, r) => ({ c, r, grid: H.tex(c, r, gl.R8, { filter: gl.NEAREST }), mat: OLD_POO ? null : H.tex(c, r, gl.RGBA8), fa: H.target(c, r, [fmt]), fb: H.target(c, r, [fmt]), data: null, version: null, top: 1 });
  const take = (c, r) => { const k = spare.findIndex((s) => s.c === c && s.r === r); if (k < 0) return fresh(c, r); const s = spare.splice(k, 1)[0]; s.data = null; s.version = null; s.top = 1; return s; };
  const free = (s) => { if (!s) return; spare.push(s); while (spare.length > MAX) kill(spare.shift()); };
  /** have n slots of this size ready before they are wanted */
  function warm(c, r, n) { c |= 0; r |= 0; if (!(c > 1 && r > 1 && c <= max && r <= max)) return; const same = (s) => s && s.c === c && s.r === r; let have = spare.filter(same).length + slots.filter(same).length; for (n = Math.min(n | 0, MAX); have < n; have++) spare.push(fresh(c, r)); }
  function drop() { for (const s of slots) free(s); slots.length = 0; }
  const good = (f) => f && f.data && f.cols > 1 && f.rows > 1 && f.cols <= max && f.rows <= max && f.data.length >= f.cols * f.rows && f.w > 0 && f.h > 0 && isFinite(f.x + f.y);

  /** before anything of the frame is drawn */
  function sync(list) {
    const n = list ? Math.min(MAX, list.length) : 0;
    for (let i = 0; i < n; i++) {
      const f = list[i]; let s = slots[i]; if (!good(f)) { if (s) s.top = 1; continue; }
      const c = f.cols | 0, r = f.rows | 0;
      if (!s || s.c !== c || s.r !== r) { free(s); s = slots[i] = take(c, r); }
      if (s.data === f.data && s.version === f.version) continue;
      const y_ = !OLD_POO && f.from > 0 && s.data === f.data && s.version === f.version - 1 ? Math.min(r - 1, f.from | 0) : 0;      // rows above this one were empty and are
      s.data = f.data; s.version = f.version; const d = f.data, m = s.mat && f.mat && f.mat.length >= c * r * 4 ? f.mat : null; s.has = !!m; let x0 = c, x1 = -1, y0 = r, y1 = -1; for (let y = y_, k = y_ * c; y < r; y++) for (let x = 0; x < c; x++, k++) if (d[k] >= 24 || (m && m[k * 4 + 2] > 4)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
      s.top = x1 < 0 ? 1 : 0; if (x1 < 0) continue;                 // nothing in it
      s.cut = [Math.max(0, x0 - 2) / c, Math.max(0, y0 - 2) / r, Math.min(c, x1 + 3) / c, Math.min(r, y1 + 3) / r];
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, s.grid); gl.texSubImage2D(T2, 0, 0, y_, c, r - y_, gl.RED, gl.UNSIGNED_BYTE, d, y_ * c); if (m) { gl.bindTexture(T2, s.mat); gl.texSubImage2D(T2, 0, 0, y_, c, r - y_, gl.RGBA, gl.UNSIGNED_BYTE, m, y_ * c * 4); }
      gl.viewport(0, 0, c, r); pField.use().tex('uT', s.grid); gl.uniform2i(pField.u.uDir, 1, 0); pField.i1('uFirst', 1); gl.bindFramebuffer(gl.FRAMEBUFFER, s.fa.fbo); gl.drawArrays(gl.TRIANGLES, 0, 3);
      pField.tex('uT', s.fa.t).i1('uFirst', 0); gl.uniform2i(pField.u.uDir, 0, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb.fbo); gl.drawArrays(gl.TRIANGLES, 0, 3); me.uploads++;
    }
  }
  /** those of one layer; blending is on, premultiplied. o: { V: [cx, cy, 2/vw, -2/vh], mk, mask, px, time, light(program), w, h }. -> how many */
  function draw(list, layer, o) {
    const n = list ? Math.min(MAX, list.length) : 0; let k = 0;
    for (let i = 0; i < n; i++) {
      const f = list[i], s = slots[i]; if (!good(f) || !s || s.top >= 1 || (f.layer >= 0 ? Math.min(4, f.layer | 0) : 2) !== layer) continue;
      if (!k++) { gl.bindVertexArray(null); o.light(P.use()).tex('uMask', o.mask).tex('uMir', o.mir || o.mask).f4('uPool', !OLD_POO && f.floor > 0 ? f.floor : o.floor, o.mir ? 1 : 0, 0, 0).f4('uV', ...o.V).f4('uMk', ...o.mk).f2('uRes', o.w, o.h); }
      const c = f.color || [92, 60, 30], skin = f.skin > 0 ? Math.min(1, f.skin) : 0;
      if (!OLD_POO) P.tex('uMat', s.has ? s.mat : plain); P.tex('uField', s.fb.t).f4('uBox', f.x, f.y, f.w, f.h).f4('uK', o.time % 3600, o.px, skin, 0).f4('uCut', ...s.cut).f4('uG', s.c, s.r, i * 17.3, layer).f3('uCol', c[0] / 255, c[1] / 255, c[2] / 255); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    return k;
  }
  /** the lumps and the drops (show/clods.js): { n, buf, layer }, 16 numbers each. They come after the liquid of their layer. -> draw calls */
  function clods(l, layer, o) {
    if (!C || !l || !(l.n > 0) || (l.layer === undefined ? 2 : l.layer) !== layer) return 0; const n = Math.min(l.n, l.buf.length / REC | 0);
    if (!cvao || room < n) { if (!cvao) { cvao = gl.createVertexArray(); cbuf = gl.createBuffer(); } room = Math.max(n, l.buf.length / REC | 0); gl.bindVertexArray(cvao); gl.bindBuffer(gl.ARRAY_BUFFER, cbuf); gl.bufferData(gl.ARRAY_BUFFER, room * REC * 4, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, REC * 4, i * 16); gl.vertexAttribDivisor(i, 1); } }
    gl.bindVertexArray(cvao); gl.bindBuffer(gl.ARRAY_BUFFER, cbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, l.buf, 0, n * REC);
    o.light(C.use()).tex('uMask', o.mask).f4('uV', ...o.V).f4('uMk', ...o.mk).f2('uRes', o.w, o.h).f4('uK', o.time % 3600, o.px, 0, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); return 1;
  }
  return me;
}
