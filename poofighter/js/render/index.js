// Poofighter render module: wall, stains, fighters, and the poo as a wet height field, in one light.
//
// Frame:  particles -> field buffers (goo) + bead relief -> compose (tiles with goo only) -> props and
//         hard bits on top -> small height/glow maps -> shade to the canvas with backdrop, stains, actors, gas.
// Nothing is kept from frame to frame except the stains: one texture that fades by itself.
import { PSTRIDE, P, MAT, FX } from '../core/consts.js';
import { MATERIALS } from '../core/catalog.js';
import { createGL, FULL_VS } from './gl.js';
import * as SP from './splat.js';
import * as CO from './compose.js';
import { PROP_VS, PROP_FS, MAX_PROPS, PROP_STRIDE } from './props.js';
import { SHADE_FS } from './shade.js';

const TILE = 64;            // px
const GHOSTS = 2048;        // bits turning into stains at the same time
const GHOST_T = 0.45;       // s it takes: the bit sinks away while its stain appears
const STAIN_TAU = 19;       // s. A solid stain is out of sight after about 45
const FADE_EVERY = 0.4;     // s between fade passes
/** how much of each bead shows in the surface: hard logs are strings of lumps, liquid is a mirror */
const RELIEF = { [MAT.B2]: 1.0, [MAT.B3]: 0.85, [MAT.B4]: 0.6, [MAT.B5]: 0.45, [MAT.B6]: 0.5 };
const KINDS = { boulder: 0, cube: 1, mega: 2 };
const NOPEEK = new Float32Array(8);
const num = (v, d) => (Number.isFinite(v) ? v : d);

export function init(app) {
  const gl = app.gl, doc = app.doc;
  const stats = { ms: 0, live: 0, stains: 0, tiles: 0, props: 0, float: true };

  const m0 = new Float32Array(MAT.COUNT * 4), m1 = new Float32Array(MAT.COUNT * 4);
  MATERIALS.forEach((m, i) => {
    m0.set([m.gloss, m.lumpy, RELIEF[i] || 0, m.merge], i * 4);
    m1.set([m.runny, m.size, m.solid, 0], i * 4);
  });

  let R = null;              // every GL object; null while the context is lost
  let backdrop = null;       // kept to come back after a lost context
  const fx = { shake: 0, flash: 0 };
  const kick = { x: 0, y: 0 };
  let wall = 0, lastTime = null, stainAge = Infinity, fadeT = 0;
  // ghosts lie at the front of the particle buffer, so the stain pass can draw just them
  const ghost = new Float32Array(GHOSTS * PSTRIDE), ghostT = new Float32Array(GHOSTS), ghostR = new Float32Array(GHOSTS);
  let ghostN = 0;
  const propBuf = new Float32Array(MAX_PROPS * PROP_STRIDE);

  /* ───────────── building ───────────── */
  function instanced(buf, stride, sizes) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    let off = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off);
      gl.vertexAttribDivisor(i, 1);
      off += n * 4;
    });
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return vao;
  }

  function build() {
    const G = createGL(gl), hf = G.float ? 'rgba16f' : 'rgba8', h1 = G.float ? 'r16f' : 'rgba8';
    stats.float = G.float;
    const w = doc.pw, h = doc.ph, T = G.target;
    const prog = {
      goo: G.program('goo', SP.GOO_VS, '#define FULL 0\n' + SP.GOO_FS),
      gooFx: G.program('gooFx', SP.GOO_VS, '#define FULL 1\n' + SP.GOO_FS),
      dens: G.program('dens', SP.DENS_VS, SP.DENS_FS),
      bump: G.program('bump', SP.BUMP_VS, SP.BUMP_FS),
      solid: [0, 1].map((k) => G.program('solid' + k, `#define PELLETS ${k}\n` + SP.SOLID_VS, `#define PELLETS ${k}\n` + SP.SOLID_FS)),
      stain: G.program('stain', SP.STAIN_VS, SP.STAIN_FS),
      prop: G.program('prop', PROP_VS, PROP_FS),
      compose: G.program('compose', CO.TILE_VS, CO.COMPOSE_FS),
      quarter: G.program('quarter', FULL_VS, CO.QUARTER_FS),
      blur: G.program('blur', FULL_VS, CO.BLUR_FS),
      fade: G.program('fade', FULL_VS, 'layout(location=0) out vec4 o0; uniform float uK; void main(){ o0=vec4(uK); }'),
      shade: G.program('shade', FULL_VS, SHADE_FS),
    };
    const pbuf = gl.createBuffer(), tbuf = gl.createBuffer(), rbuf = gl.createBuffer();
    const fw = Math.min(w, Math.ceil(doc.w * 0.66)), fh = Math.round(fw * h / w);
    const qw = Math.ceil(w / 4), qh = Math.ceil(h / 4), nx = Math.ceil(w / TILE), ny = Math.ceil(h / TILE);
    R = {
      G, prog, empty: gl.createVertexArray(), pbuf, tbuf, rbuf, pcap: 0,
      pvao: instanced(pbuf, PSTRIDE, [4, 4, 4, 4]), tvao: instanced(tbuf, 2, [2]), rvao: instanced(rbuf, PROP_STRIDE, [4, 4, 4]),
      field: T(fw, fh, [hf, hf]), fieldFx: null, dens: T(Math.ceil(doc.w * 0.2), Math.ceil(doc.h * 0.2), [h1]), bump: T(w, h, [G.float ? 'rg16f' : 'rgba8']),
      comp: T(w, h, ['rgba8', hf, 'rgba8'], gl.LINEAR, true),
      q0: T(qw, qh, [hf, 'rgba8']), b0: T(qw, qh, [hf, 'rgba8']), b1: T(qw, qh, [hf, 'rgba8']),
      stain: T(Math.ceil(doc.w * 0.5), Math.ceil(doc.h * 0.5), [hf]),
      back: null, act: null, black: G.tex(1, 1, 'rgba8'),
      nx, ny, tiles: new Float32Array(nx * ny * 2), marks: new Uint8Array(nx * ny),
      busy: true, // the composed picture is not empty
    };
    // the glow and glitter buffer is only bound, and only paid for, when something needs it
    const third = G.tex(fw, fh, hf), f3 = gl.createFramebuffer(), all = [...R.field.texs, third];
    gl.bindFramebuffer(gl.FRAMEBUFFER, f3);
    all.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(all.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    R.fieldFx = { fbo: f3, w: fw, h: fh, texs: all };
    gl.bindTexture(gl.TEXTURE_2D, R.black);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.bindBuffer(gl.ARRAY_BUFFER, rbuf);
    gl.bufferData(gl.ARRAY_BUFFER, propBuf.byteLength, gl.DYNAMIC_DRAW);
    wipe(R.stain); stainAge = Infinity;
    if (backdrop) R.back = canvasTex(R.back, backdrop);
    G.rest();
  }

  function wipe(t) {
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.viewport(0, 0, t.w, t.h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /** Canvas -> texture, reusing the texture. Kept top row first and premultiplied: that is how the
   *  canvas holds its pixels, so the browser can copy them as they are. */
  function canvasTex(old, c) {
    if (!c || !(c.width > 0 && c.height > 0)) return old;
    let t = old;
    if (!t || t.w !== c.width || t.h !== c.height) {
      if (t) gl.deleteTexture(t.tex);
      t = { tex: R.G.tex(c.width, c.height, 'rgba8'), w: c.width, h: c.height };
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return t;
  }

  const fields = (p) => p.tex({ uF0: R.field.texs[0], uF1: R.field.texs[1], uF2: R.fieldFx.texs[2], uFD: R.dens.texs[0], uBump: R.bump.texs[0] })
    .f4('uFSize', R.field.w, R.field.h, R.dens.w, R.dens.h).f2('uDocPx', doc.pw, doc.ph).f1('uPpu', doc.pxPerUnit);
  const particles = (p, tpu) => p.v4('uM0', m0).v4('uM1', m1).f2('uDoc', doc.w, doc.h).f1('uTpu', tpu);

  /* ───────────── what is in the buffer ───────────── */
  const scan = { goo: 0, fx: 0, solid: 0, pellets: 0, glow: false };
  function inspect(buf, n) {
    const s = scan, k = doc.pxPerUnit, nx = R.nx, ny = R.ny, marks = R.marks, H = doc.ph;
    for (let i = 0, o = 0; i < n; i++, o += PSTRIDE) {
      const mat = buf[o + P.MAT] | 0, m = MATERIALS[mat];
      if (!m) continue;
      const f = buf[o + P.FX] & 3;
      if (f & FX.GLOW) s.glow = true;
      if (!(m.merge > 0)) { s.solid++; if (mat === MAT.B1) s.pellets++; continue; }
      s.goo++; if (f) s.fx++;
      // the kernel's reach, generously, stretched by speed
      const e = (buf[o + P.R] * 2.6 * (1 + Math.min((Math.abs(buf[o + P.VX]) + Math.abs(buf[o + P.VY])) * 0.0011, 1.7)) + 3) * k;
      const x = buf[o] * k, y = H - buf[o + 1] * k;
      if (!(x + e > 0 && y + e > 0 && x - e < doc.pw && y - e < H)) continue;
      const ax = Math.max(0, ((x - e) / TILE) | 0), bx = Math.min(nx - 1, ((x + e) / TILE) | 0);
      const ay = Math.max(0, ((y - e) / TILE) | 0), by = Math.min(ny - 1, ((y + e) / TILE) | 0);
      for (let j = ay; j <= by; j++) for (let t = ax; t <= bx; t++) marks[j * nx + t] = 1;
    }
  }

  function packProps(list) {
    let n = 0;
    if (!list) return 0;
    for (let i = 0; i < list.length && n < MAX_PROPS; i++) {
      const b = list[i];
      if (!b || !Number.isFinite(b.x + b.y + b.r) || !(b.r > 0)) continue;
      const c = b.color || [0.3, 0.21, 0.11], o = n * PROP_STRIDE;
      propBuf[o] = b.x; propBuf[o + 1] = b.y; propBuf[o + 2] = b.r; propBuf[o + 3] = num(b.rot, 0) % 6.283185;
      propBuf[o + 4] = num(c[0], 0.3); propBuf[o + 5] = num(c[1], 0.2); propBuf[o + 6] = num(c[2], 0.1); propBuf[o + 7] = KINDS[b.kind] || 0;
      const f = num(b.fx, 0) & 3;
      if (f & FX.GLOW) scan.glow = true;
      propBuf[o + 8] = f; propBuf[o + 9] = num(b.squash, 0);
      propBuf[o + 10] = (num(b.id, 0) * 0.381966) % 1; // optional: two boulders need not be twins
      propBuf[o + 11] = b.owner === 0 ? 0.35 : b.owner === 1 ? 0.65 : 0.5;
      n++;
    }
    return n;
  }

  /* ───────────── passes ───────────── */
  function draw(p, t, n, eq) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.viewport(0, 0, t.w, t.h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendEquation(eq); gl.blendFunc(gl.ONE, gl.ONE);
    particles(p.use(), t.w / doc.w);
    gl.bindVertexArray(R.pvao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.disable(gl.BLEND);
  }

  const alphaBlend = () => {
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };

  /** pellets first, then cubes, corn and seeds on top of them */
  function solids(s, n, edge) {
    for (let k = 1; k >= 0; k--) {
      if (!(k ? s.pellets : s.solid - s.pellets)) continue;
      const p = fields(R.prog.solid[k].use()).f1('uEdge', edge);
      particles(p, doc.pxPerUnit);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
  }

  function compose(n, np) {
    const s = scan, C = R.comp, any = s.goo || s.solid || np;
    if (!any && !R.busy) return;
    R.busy = !!any;
    if (s.goo) {
      draw(s.fx ? R.prog.gooFx : R.prog.goo, s.fx ? R.fieldFx : R.field, n, gl.FUNC_ADD);
      draw(R.prog.dens, R.dens, n, gl.FUNC_ADD);
      draw(R.prog.bump, R.bump, n, gl.MAX);
    } else { wipe(R.field); wipe(R.dens); }

    wipe(C);
    if (s.goo) {
      let c = 0;
      for (let t = 0; t < R.marks.length; t++) if (R.marks[t]) { R.tiles[c * 2] = (t % R.nx) * TILE; R.tiles[c * 2 + 1] = Math.floor(t / R.nx) * TILE; c++; }
      stats.tiles = c;
      gl.bindBuffer(gl.ARRAY_BUFFER, R.tbuf);
      gl.bufferData(gl.ARRAY_BUFFER, R.tiles, gl.DYNAMIC_DRAW, 0, c * 2);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      fields(R.prog.compose.use()).f1('uTile', TILE).f1('uFx', s.fx ? 1 : 0);
      gl.bindVertexArray(R.tvao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c);
    } else stats.tiles = 0;
    if (np) {
      gl.bindBuffer(gl.ARRAY_BUFFER, R.rbuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, propBuf, 0, np * PROP_STRIDE);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      alphaBlend();
      fields(R.prog.prop.use()).f2('uDoc', doc.w, doc.h);
      gl.bindVertexArray(R.rvao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, np);
      gl.disable(gl.BLEND);
    }
    if (s.solid) {
      gl.bindVertexArray(R.pvao);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
      gl.clearBufferfv(gl.DEPTH, 0, [1]);
      solids(s, n, 0);
      gl.depthMask(false);
      alphaBlend();
      solids(s, n, 1);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
    }

    const q = R.q0, k = doc.pxPerUnit / 4 * 1.9; // blur in world units, whatever the resolution
    gl.bindVertexArray(R.empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, q.fbo);
    gl.viewport(0, 0, q.w, q.h);
    R.prog.quarter.use().tex({ uC0: C.texs[0], uC1: C.texs[1], uC2: C.texs[2] }).f2('uQSize', q.w, q.h).f2('uDocPx', doc.pw, doc.ph);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (let i = 0; i < 2; i++) {
      const from = i ? R.b1 : q, to = i ? R.b0 : R.b1;
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
      R.prog.blur.use().tex({ uT: from.texs[0], uT2: from.texs[1] }).f2('uQSize', q.w, q.h).f2('uDir', i ? 0 : k / q.w, i ? k / q.h : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /** the ghosts leave their marks, and all marks fade */
  function stains(dt) {
    const t = R.stain;
    stainAge += dt;
    if (ghostN) stainAge = 0;
    stats.stains = stainAge < STAIN_TAU * 2.6 ? 1 : 0;
    if (!stats.stains || !(dt > 0)) return;
    fadeT += dt;
    if (!ghostN && fadeT < FADE_EVERY) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.viewport(0, 0, t.w, t.h);
    gl.enable(gl.BLEND);
    if (fadeT >= FADE_EVERY) {
      // 8 bits cannot hold a slow exponential: there, take a step off instead
      const k = R.G.float ? Math.exp(-fadeT / STAIN_TAU) : Math.max(1, Math.round(fadeT * 5.6)) / 255;
      if (R.G.float) { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); }
      else { gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); }
      R.prog.fade.use().f1('uK', k);
      gl.bindVertexArray(R.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      fadeT = 0;
    }
    if (ghostN) {
      gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      particles(R.prog.stain.use(), t.w / doc.w).f1('uInc', Math.min(1, dt / GHOST_T));
      gl.bindVertexArray(R.pvao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ghostN);
    }
    gl.disable(gl.BLEND);
  }

  function shade(gas, clay) {
    const C = R.comp.texs, isTex = (t) => (t instanceof WebGLTexture ? t : null);
    const wisp = gas ? isTex(gas.wispTex) : null, paint = gas ? isTex(gas.paintTex) : null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, doc.pw, doc.ph);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    const s = fx.shake;
    kick.x = s ? Math.sin(wall * 71) * s : 0; kick.y = s ? Math.cos(wall * 59) * s : 0;
    R.prog.shade.use().tex({
      uC0: C[0], uC1: C[1], uC2: C[2], uQ0: R.q0.texs[0], uB0: R.b0.texs[0], uB1: R.b0.texs[1], uStain: R.stain.texs[0],
      uBack: R.back ? R.back.tex : R.black, uAct: R.act ? R.act.tex : R.black, uWisp: wisp || R.black, uGasP: paint || R.black, uClay: clay || R.black,
    }).f2('uDocPx', doc.pw, doc.ph).f1('uPpu', doc.pxPerUnit).f1('uTime', wall % 1000)
      .f4('uKick', -kick.x / doc.w, kick.y / doc.h, 1 - 2 * s / doc.h, Math.min(1, fx.flash)) // zoomed in just enough to hide the edges
      .v4('uPeek', clay ? app.clay.peeks : NOPEEK).f1('uClayOn', clay ? 1 : 0)
      .f4('uOn', R.act ? 1 : 0, wisp || paint ? 1 : 0, scan.glow ? 1 : 0, stats.stains);
    gl.bindVertexArray(R.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** ghosts sink: their size follows the time they have left */
  function sinkGhosts(dt) {
    let w = 0;
    for (let i = 0; i < ghostN; i++) {
      const t = ghostT[i] - dt;
      if (t <= 0) continue;
      if (i !== w) { ghost.copyWithin(w * PSTRIDE, i * PSTRIDE, (i + 1) * PSTRIDE); ghostR[w] = ghostR[i]; }
      ghostT[w] = t; ghost[w * PSTRIDE + P.R] = ghostR[w] * Math.sqrt(t / GHOST_T);
      w++;
    }
    ghostN = w;
  }

  /* ───────────── API ───────────── */
  const api = {
    setBackdrop(canvas) {
      if (!canvas) return;
      backdrop = canvas;
      if (!R) return;
      R.back = canvasTex(R.back, canvas); R.G.rest();
    },
    setActors(canvas) {
      if (!R || !canvas) return;
      R.act = canvasTex(R.act, canvas);
    },
    clear() {
      ghostN = 0; stainAge = Infinity; fadeT = 0; fx.shake = fx.flash = 0; lastTime = null;
      if (!R) return;
      wipe(R.stain); wipe(R.comp); R.busy = true; R.G.rest();
    },
    bake(buf, count) {
      if (!R || !buf) return;
      count = Math.min(count | 0, (buf.length / PSTRIDE) | 0);
      for (let i = 0; i < count; i++) {
        const o = i * PSTRIDE;
        // these stay on the wall for a while: nothing broken may get in
        if (!Number.isFinite(buf[o + P.X] + buf[o + P.Y] + buf[o + P.CR] + buf[o + P.CG] + buf[o + P.CB] + buf[o + P.SEED]) || !(buf[o + P.R] > 0) || !MATERIALS[buf[o + P.MAT] | 0]) continue;
        if (buf[o + P.MAT] === MAT.WATER) continue;
        let g = ghostN;
        if (g < GHOSTS) ghostN++; else { g = (Math.random() * GHOSTS) | 0; } // far too many at once: an old one gives way
        const q = g * PSTRIDE, r = Math.min(buf[o + P.R], 12);
        for (let k = 0; k < PSTRIDE; k++) ghost[q + k] = buf[o + k];
        ghost[q + P.R] = r; ghost[q + P.VX] = ghost[q + P.VY] = 0; ghost[q + P.SPARE] = 10 + r;
        ghostR[g] = r; ghostT[g] = GHOST_T;
      }
    },
    render(buf, count, o) {
      if (!R || gl.isContextLost()) return;
      const t0 = performance.now();
      const dt = Math.max(0, Math.min(0.1, num(o && o.dt, 0))), time = num(o && o.time, wall + dt);
      const step = lastTime === null ? 0 : Math.max(0, Math.min(0.1, time - lastTime)); // stains follow the game's clock: paused, they wait
      lastTime = time; wall += dt;
      fx.shake *= Math.exp(-dt * 7); if (fx.shake < 0.15) fx.shake = 0;
      fx.flash *= Math.exp(-dt * 11); if (fx.flash < 0.004) fx.flash = 0;
      count = buf ? Math.max(0, Math.min(count | 0, (buf.length / PSTRIDE) | 0)) : 0;

      sinkGhosts(step);
      scan.goo = scan.fx = scan.solid = scan.pellets = 0; scan.glow = false;
      R.marks.fill(0);
      inspect(ghost, ghostN); inspect(buf, count);
      const n = ghostN + count, np = packProps(o && o.props);
      if (n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, R.pbuf);
        if (n > R.pcap) R.pcap = Math.max(4096, Math.ceil(n * 1.4));
        gl.bufferData(gl.ARRAY_BUFFER, R.pcap * PSTRIDE * 4, gl.DYNAMIC_DRAW); // orphan, no stall
        if (ghostN) gl.bufferSubData(gl.ARRAY_BUFFER, 0, ghost, 0, ghostN * PSTRIDE);
        if (count) gl.bufferSubData(gl.ARRAY_BUFFER, ghostN * PSTRIDE * 4, buf, 0, count * PSTRIDE);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
      }
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      stains(step);
      compose(n, np);
      const clay = app.clay && app.clay.ok ? app.clay.render(dt) : null; // the fighters, already lit
      shade(o && o.gas, clay);
      R.G.rest();
      stats.live = n; stats.props = np;
      stats.ms += (performance.now() - t0 - stats.ms) * 0.1;
    },
    setFx(o) {
      if (!o) return;
      if (o.shake > 0) fx.shake = Math.max(fx.shake, Math.min(40, o.shake));
      if (o.flash > 0) fx.flash = Math.max(fx.flash, Math.min(1, o.flash));
    },
    /** where the camera is kicked to right now, world units: add it to things drawn on the overlay */
    kick,
    stats,
  };

  const canvas = gl.canvas;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); R = null; });
  canvas.addEventListener('webglcontextrestored', () => {
    // the stains are gone; everything else is redrawn from the CPU anyway
    try { build(); } catch (err) { console.error('[render] could not come back', err); R = null; }
  });

  build();
  if (!R.field.ok || !R.comp.ok) console.warn('[render] a framebuffer is incomplete on this device');
  return api;
}
