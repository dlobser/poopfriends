// Wet poop: stage.fluids. Each is a small density grid (the surface is where it crosses 128). When its version changes it is uploaded and blurred twice
// at its own size (a few thousand texels); every frame one quad turns that into a rounded, lit surface. Up to four.
// Besides the contract's fields: skins (optional), up to 8 values of `skin` for as many equal columns from the left; they win over `skin`.
import { FIELD_FS, FLUID_VS, FLUID_FS } from './shaders.js';

const MAX = 4;
export function createFluids(H) {
  const { gl } = H, T2 = gl.TEXTURE_2D, fmt = H.float ? gl.RGBA16F : gl.RGBA8, max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const pField = H.program('fluid field', FIELD_FS), P = H.program('fluid', FLUID_FS, FLUID_VS), slots = [];
  const me = { uploads: 0, sync, draw, drop, slots };

  const free = (s) => { if (!s) return; gl.deleteTexture(s.grid); s.fa.free(); s.fb.free(); };
  function drop() { for (const s of slots) free(s); slots.length = 0; }
  const good = (f) => f && f.data && f.cols > 1 && f.rows > 1 && f.cols <= max && f.rows <= max && f.data.length >= f.cols * f.rows && f.w > 0 && f.h > 0 && isFinite(f.x + f.y);

  /** before anything of the frame is drawn */
  function sync(list) {
    const n = list ? Math.min(MAX, list.length) : 0;
    for (let i = 0; i < n; i++) {
      const f = list[i]; let s = slots[i]; if (!good(f)) { if (s) s.top = 1; continue; }
      const c = f.cols | 0, r = f.rows | 0;
      if (!s || s.c !== c || s.r !== r) { free(s); s = slots[i] = { c, r, grid: H.tex(c, r, gl.R8, { filter: gl.NEAREST }), fa: H.target(c, r, [fmt]), fb: H.target(c, r, [fmt]), data: null, version: null, top: 1 }; }
      if (s.data === f.data && s.version === f.version) continue;
      s.data = f.data; s.version = f.version; const d = f.data, e = c * r; let k = 0; while (k < e && d[k] < 24) k++;
      s.top = Math.max(0, Math.floor(k / c) - 1) / r; if (k >= e) { s.top = 1; continue; }                 // nothing in it
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, s.grid); gl.texSubImage2D(T2, 0, 0, 0, c, r, gl.RED, gl.UNSIGNED_BYTE, d, 0);
      gl.viewport(0, 0, c, r); pField.use().tex('uT', s.grid); gl.uniform2i(pField.u.uDir, 1, 0); pField.i1('uFirst', 1); gl.bindFramebuffer(gl.FRAMEBUFFER, s.fa.fbo); gl.drawArrays(gl.TRIANGLES, 0, 3);
      pField.tex('uT', s.fa.t).i1('uFirst', 0); gl.uniform2i(pField.u.uDir, 0, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb.fbo); gl.drawArrays(gl.TRIANGLES, 0, 3); me.uploads++;
    }
  }
  /** those of one floor and layer; blending is on, premultiplied. o: { V: [cx, cy, 2/vw, -2/vh], stripOf(fluid), px, time, light(program), w, h }. -> how many */
  function draw(list, strip, layer, o) {
    const n = list ? Math.min(MAX, list.length) : 0; let k = 0;
    for (let i = 0; i < n; i++) {
      const f = list[i], s = slots[i]; if (!good(f) || !s || s.top >= 1 || o.stripOf(f) !== strip || (f.layer >= 0 ? Math.min(4, f.layer | 0) : 2) !== layer) continue;
      if (!k++) { gl.bindVertexArray(null); o.light(P.use()).f4('uV', ...o.V).f2('uRes', o.w, o.h); }
      const c = f.color || [92, 60, 30], skin = f.skin > 0 ? Math.min(1, f.skin) : 0;
      P.tex('uField', s.fb.t).f4('uBox', f.x, f.y, f.w, f.h).f4('uK', o.time % 3600, o.px, skin, s.top).f4('uG', s.c, s.r, i * 17.3, layer).f3('uCol', c[0] / 255, c[1] / 255, c[2] / 255); const ks = f.skins && f.skins.length <= 8 ? f.skins.length : 0; P.i1('uSn', ks); if (ks) gl.uniform1fv(P.u.uSk || P.u['uSk[0]'], f.skins); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    return k;
  }
  return me;
}
