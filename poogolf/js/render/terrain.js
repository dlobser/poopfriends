// The dirt: a density grid -> three blurs of it -> a modelled, coloured surface in two textures at up to 1.25 texels a unit.
// Only what changed is uploaded, blurred and modelled again.
import { FIELD_FS, EARTH_H, EARTH_FS, GRAIN_FS } from './shaders.js';

const TILE = 512, REACH = 23;               // texels of the surface modelled at a time; cells the widest blur reaches
const BUDGET = 7.6e6;                       // texels of surface, at most
const UNDER = 820;                          // units of solid ground modelled below the level: a phone held upright shows them

export function createEarth(H) {
  const { gl } = H, T2 = gl.TEXTURE_2D;
  const pField = H.program('field', FIELD_FS), pH = H.program('earth height', EARTH_H), pS = H.program('earth', EARTH_FS), pGrain = H.program('grain', GRAIN_FS);
  const scratch = H.target(TILE + 2, TILE + 2, [gl.RGBA8], { filter: gl.NEAREST });
  const grain = H.target(256, 256, [gl.RGBA8], { wrapS: gl.REPEAT, wrapT: gl.REPEAT, levels: 4 });
  const fmt = H.float ? gl.RGBA16F : gl.RGBA8, max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  let grid = null, was = null, fa = null, fb = null, surf = null, gw = 0, gh = 0, cell = 6, src = null, version = -1, dirt = [0.5, 0.3, 0.3], crust = [1, 1, 1], mow = 0;

  gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, grain.fbo); gl.viewport(0, 0, 256, 256); pGrain.use(); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, grain.t); gl.generateMipmap(T2);

  const me = { ok: false, field: H.tex(1, 1, gl.RGBA8), t0: null, t1: null, grain: grain.t, W: 1, H: 1, fw: 1, fh: 1, scale: 1, top: 0, bakes: 0, set, sync, drop };
  const none = me.field;                    // all clear: nothing is near any dirt

  function drop() {
    for (const t of [grid, was]) if (t) gl.deleteTexture(t);
    for (const t of [fa, fb, surf]) if (t) t.free();
    grid = was = fa = fb = surf = null; src = null; me.ok = false; me.field = none; me.t0 = me.t1 = null;
  }
  const good = (t) => t && t.data && t.w > 1 && t.h > 1 && t.data.length >= t.w * t.h;

  function set(t, colours) {
    drop(); if (!good(t)) return;
    ({ dirt, crust, mow = 0 } = colours); gw = t.w | 0; gh = t.h | 0; cell = t.cell || 6;
    me.fw = gw * cell; me.fh = gh * cell; me.W = me.fw; me.H = me.fh + UNDER;
    if (gw > max || gh > max) return;
    grid = H.tex(gw, gh, gl.R8, { filter: gl.NEAREST }); was = H.tex(gw, gh, gl.R8, { filter: gl.NEAREST });
    for (const g of [grid, was]) { gl.bindTexture(T2, g); gl.texSubImage2D(T2, 0, 0, 0, gw, gh, gl.RED, gl.UNSIGNED_BYTE, t.data, 0); }
    fa = H.target(gw, gh, [fmt]); fb = H.target(gw, gh, [fmt]);
    const lim = Math.min(4096, max), s = me.scale = Math.min(1.25, Math.sqrt(BUDGET / (me.W * me.H)), lim / me.W, lim / me.H);
    surf = H.target(Math.floor(me.W * s), Math.floor(me.H * s), [gl.RGBA8, gl.RGBA8], { levels: 4, wrapS: gl.MIRRORED_REPEAT, wrapT: gl.MIRRORED_REPEAT });
    if (!surf.ok || !fa.ok) { drop(); return; }
    me.field = fb.t; me.t0 = surf.texs[0]; me.t1 = surf.texs[1]; src = t.data; version = t.version; me.ok = true;
    let k = 0; const n = gw * gh; while (k < n && t.data[k] < 100) k++; me.top = Math.floor(k / gw) * cell - 24;
    model(0, 0, gw, gh, true); t.dirty = null;
  }

  /** every frame: the world's changes since the last one */
  function sync(t, colours) {
    if (!good(t)) { if (me.ok) drop(); return; }
    if (!me.ok || t.data !== src || t.w !== gw || t.h !== gh) { if (t.data !== src || t.w !== gw || t.h !== gh) set(t, colours); return; }
    const d = t.dirty; if (!d && t.version === version) return;
    let x0 = 0, y0 = 0, x1 = gw, y1 = gh;
    if (d && isFinite(d.x0 + d.y0 + d.x1 + d.y1)) { x0 = Math.max(0, Math.floor(d.x0) - 1); y0 = Math.max(0, Math.floor(d.y0) - 1); x1 = Math.min(gw, Math.ceil(d.x1) + 2); y1 = Math.min(gh, Math.ceil(d.y1) + 2); } // whether x1 is in or out is not said: a cell more does no harm
    version = t.version; t.dirty = null; if (x1 <= x0 || y1 <= y0) return;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, grid); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, gw); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
    gl.texSubImage2D(T2, 0, x0, y0, x1 - x0, y1 - y0, gl.RED, gl.UNSIGNED_BYTE, t.data, 0);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    if (y0 * cell - 24 < me.top) me.top = y0 * cell - 24;
    model(x0, y0, x1, y1);
  }

  function model(x0, y0, x1, y1, all) { // cells; all: and the ground under the level
    const X0 = Math.max(0, x0 - REACH), X1 = Math.min(gw, x1 + REACH), Y0 = Math.max(0, y0 - REACH), Y1 = Math.min(gh, y1 + REACH);
    gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST);
    pField.use().tex('uT', grid).tex('uWas', was).i1('uFirst', 1); gl.uniform2i(pField.u.uDir, 1, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fa.fbo); gl.viewport(0, 0, gw, gh); gl.scissor(X0, y0, X1 - X0, y1 - y0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    pField.tex('uT', fa.t).i1('uFirst', 0); gl.uniform2i(pField.u.uDir, 0, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.fbo); gl.scissor(X0, Y0, X1 - X0, Y1 - Y0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const s = me.scale, tx0 = Math.max(0, Math.floor(X0 * cell * s)), ty0 = Math.max(0, Math.floor(Y0 * cell * s)), tx1 = Math.min(surf.w, Math.ceil(X1 * cell * s)), ty1 = all ? surf.h : Math.min(surf.h, Math.ceil((Y1 * cell + (Y1 >= gh ? 60 : 0)) * s));
    for (let y = ty0; y < ty1; y += TILE) for (let x = tx0; x < tx1; x += TILE) {
      const w = Math.min(TILE, tx1 - x), h = Math.min(TILE, ty1 - y);
      pH.use().tex('uField', fb.t).f2('uGrid', gw, gh).f2('uO', x / s, y / s).f1('uS', s);
      gl.bindFramebuffer(gl.FRAMEBUFFER, scratch.fbo); gl.viewport(0, 0, TILE + 2, TILE + 2); gl.scissor(0, 0, w + 2, h + 2); gl.drawArrays(gl.TRIANGLES, 0, 3);
      pS.use().tex('uField', fb.t).tex('uH', scratch.t).f2('uGrid', gw, gh).f2('uO', x / s, y / s).f1('uS', s).f2('uTile', x, y).v3('uDirt', dirt).v3('uCrust', crust).f1('uMow', mow);
      gl.bindFramebuffer(gl.FRAMEBUFFER, surf.fbo); gl.viewport(0, 0, surf.w, surf.h); gl.scissor(x, y, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0); for (const t of surf.texs) { gl.bindTexture(T2, t); gl.generateMipmap(T2); } me.bakes++;
  }
  return me;
}
