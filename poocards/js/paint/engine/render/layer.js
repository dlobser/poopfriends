// The painting itself: four textures the size of the document, a scratch copy for passes that read and
// write the same place, and undo copies.
//
// Undo is copy-on-write by tile: a snapshot is a list of references to 256 px tiles, and a tile is
// only copied when it changed since the last snapshot. A stroke across one corner costs one corner.
import { FULL_VS } from './gl.js';
import { COPY_FS } from './edit.js';

export const TILE = 256;
const SCRATCH_W = 1024, SCRATCH_H = 512;
/** extra room around a block, for passes that look at neighbouring texels */
const PAD = 24;
const BYTES = 20;

export function createLayer(G) {
  const { gl } = G;
  const fmts = ['rgba8', 'rgba8', G.float ? 'rgba16f' : 'rgba8', 'rgba8'];
  const COPY = G.program('copy', FULL_VS, COPY_FS);
  const vao = gl.createVertexArray();
  let main = null, scratch = null, nx = 0, ny = 0;
  /** per tile: has it ever been painted ; the undo tile that still equals it, if any */
  let occ = null, same = null;
  let bytes = 0, handles = 0, gen = 0;
  const free = []; // recycled tile targets

  const L = {
    get w() { return main.w; }, get h() { return main.h; },
    get nx() { return nx; }, get ny() { return ny; },
    get occ() { return occ; },
    get texs() { return main.texs; }, get fbo() { return main.fbo; },
    get scratch() { return scratch; },
    /** start of the layer's clock, in seconds of the renderer's own clock */
    epoch: 0,

    alloc(w, h) {
      L.dispose();
      main = G.target(w, h, fmts, gl.NEAREST);
      scratch = G.target(SCRATCH_W + 2 * PAD, SCRATCH_H + 2 * PAD, fmts, gl.NEAREST);
      nx = Math.ceil(w / TILE); ny = Math.ceil(h / TILE);
      occ = new Uint8Array(nx * ny); same = new Array(nx * ny).fill(null);
      gen++;
      L.clear();
    },
    dispose() {
      if (main) { main.free(); scratch.free(); main = scratch = null; }
      while (free.length) free.pop().free();
      bytes = 0; handles = 0;
    },

    clear(x = 0, y = 0, w = main.w, h = main.h) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, main.fbo);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
      gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
      gl.clearBufferfv(gl.COLOR, 2, G.float ? [0, -1000, 0, 0] : [0, 0, 0, 0]);
      gl.clearBufferfv(gl.COLOR, 3, [0, 0, 0, 0]);
      gl.disable(gl.SCISSOR_TEST);
      if (w === main.w && h === main.h) { occ.fill(0); same.fill(null); }
    },

    /** Something is about to be written in this pixel box. */
    touch(x0, y0, x1, y1, fn) {
      const ax = Math.max(0, Math.floor(x0 / TILE)), bx = Math.min(nx - 1, Math.floor((x1 - 1) / TILE));
      const ay = Math.max(0, Math.floor(y0 / TILE)), by = Math.min(ny - 1, Math.floor((y1 - 1) / TILE));
      for (let j = ay; j <= by; j++) for (let i = ax; i <= bx; i++) {
        const t = j * nx + i;
        occ[t] = 1; same[t] = null;
        if (fn) fn(t);
      }
    },

    /** Copy a box (at most the scratch size, SCRATCH_* + 2 PAD) of the painting into the scratch textures, at 0,0. */
    toScratch(x, y, w, h) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, main.fbo);
      gl.activeTexture(gl.TEXTURE0);
      for (let i = 0; i < 4; i++) {
        gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
        gl.bindTexture(gl.TEXTURE_2D, scratch.texs[i]);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, x, y, w, h);
      }
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.bindTexture(gl.TEXTURE_2D, null);
    },

    /** Ready to draw into the painting, clipped to a box. */
    bind(x, y, w, h) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, main.fbo);
      gl.viewport(0, 0, main.w, main.h);
      gl.disable(gl.BLEND);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h);
    },

    /* ── undo ── */
    snapshot() {
      const tiles = new Array(nx * ny).fill(null);
      for (let t = 0; t < tiles.length; t++) {
        if (!occ[t]) continue;
        let k = same[t];
        if (!k) {
          k = free.pop() || G.target(TILE, TILE, fmts, gl.NEAREST);
          k.refs = 0; k.epoch = L.epoch;
          const x = (t % nx) * TILE, y = Math.floor(t / nx) * TILE, w = Math.min(TILE, main.w - x), h = Math.min(TILE, main.h - y);
          gl.bindFramebuffer(gl.FRAMEBUFFER, main.fbo);
          gl.activeTexture(gl.TEXTURE0);
          for (let i = 0; i < 4; i++) {
            gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
            gl.bindTexture(gl.TEXTURE_2D, k.texs[i]);
            gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, x, y, w, h);
          }
          gl.readBuffer(gl.COLOR_ATTACHMENT0);
          bytes += TILE * TILE * BYTES;
          same[t] = k;
        }
        k.refs++;
        tiles[t] = k;
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      handles++;
      return { gen, tiles, live: true };
    },
    /** onTile(t) is called for every tile whose content changed */
    restore(s, onTile) {
      if (!s || !s.live || s.gen !== gen) return false;
      gl.bindVertexArray(vao);
      for (let t = 0; t < s.tiles.length; t++) {
        const k = s.tiles[t];
        const x = (t % nx) * TILE, y = Math.floor(t / nx) * TILE, w = Math.min(TILE, main.w - x), h = Math.min(TILE, main.h - y);
        if (!k) { if (occ[t]) { L.clear(x, y, w, h); occ[t] = 0; same[t] = null; onTile(t); } continue; }
        if (same[t] === k) continue;
        L.bind(x, y, w, h);
        COPY.use().tex({ uL0: k.texs[0], uL1: k.texs[1], uL2: k.texs[2], uL3: k.texs[3] }).i2('uOff', x, y).f1('uShift', k.epoch - L.epoch);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        occ[t] = 1; same[t] = k; onTile(t);
      }
      gl.disable(gl.SCISSOR_TEST);
      return true;
    },
    release(s) {
      if (!s || !s.live) return;
      s.live = false;
      if (s.gen !== gen) return;
      handles--;
      for (let t = 0; t < s.tiles.length; t++) {
        const k = s.tiles[t];
        if (!k || --k.refs > 0) continue;
        if (same[t] === k) same[t] = null;
        bytes -= TILE * TILE * BYTES;
        if (free.length < 12) free.push(k); else k.free();
      }
      s.tiles = null;
    },
    undoBytes: () => bytes,
    /** How many snapshots fit the budget, judged from what they really cost so far. */
    capacity(budget) {
      const whole = main.w * main.h * BYTES;
      const each = handles > 1 ? Math.max(bytes / handles, whole * 0.04) : whole * 0.3;
      return Math.max(2, Math.min(24, Math.floor(budget / each)));
    },

    /** Move the zero of the layer's clock forward so half floats keep their precision. */
    rebase(newEpoch) {
      const shift = L.epoch - newEpoch;
      gl.bindVertexArray(vao);
      for (let y = 0; y < main.h; y += SCRATCH_H) for (let x = 0; x < main.w; x += SCRATCH_W) {
        const w = Math.min(SCRATCH_W, main.w - x), h = Math.min(SCRATCH_H, main.h - y);
        L.toScratch(x, y, w, h);
        L.bind(x, y, w, h);
        const s = scratch.texs;
        COPY.use().tex({ uL0: s[0], uL1: s[1], uL2: s[2], uL3: s[3] }).i2('uOff', x, y).f1('uShift', shift);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);
      L.epoch = newEpoch;
    },
    SCRATCH_W, SCRATCH_H, PAD,
  };
  return L;
}
