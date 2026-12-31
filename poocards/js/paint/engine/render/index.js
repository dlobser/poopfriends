// Poopainter render module: a wet height field, lit. See glsl.js for how a texel of paint is stored.
//
// Frame:  loose particles -> field buffers -> compose (only the tiles that changed) -> loose solids
//         -> small height/glow maps -> shade to the canvas.
// Particles that dry wait in a short queue (still drawn as loose ones) and go into the painting a few
// frames' worth at a time, which costs a fraction of baking every frame and looks identical.
import { createDrips } from './drips.js';
import { PSTRIDE, P, MAT, FX, BASE_R } from '../core/consts.js';
import { MATERIALS } from '../core/catalog.js';
import { createGL, FULL_VS } from './gl.js';
import { createLayer, TILE } from './layer.js';
import * as SP from './splat.js';
import * as CO from './compose.js';
import * as ED from './edit.js';
import { SHADE_FS } from './shade.js';
import { SURFACE_FS, SURFACE_IDS } from './surface.js';

const { OP } = ED;
const SLOTS = 16, SLOT = 64;      // finger loads
const PICK = 40;                  // microwave grid
const MW = 64;                    // paintAt mirror
const CLOCK_SPAN = 240;           // seconds between epoch moves

export function init(app) {
  const gl = app.gl;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const BUDGET = (coarse ? 64 : 160) * 1048576;
  const stats = { live: 0, baked: 0, tiles: 0, undoMB: 0, float: true };

  const m0 = new Float32Array(MAT.COUNT * 4), m1 = new Float32Array(MAT.COUNT * 4);
  MATERIALS.forEach((m, i) => {
    m0.set([m.gloss, m.lumpy, m.crack, m.merge], i * 4);
    m1.set([m.runny, m.size, m.solid, 0], i * 4);
  });

  let R = null;          // every GL object; null while the context is lost
  let lost = false;
  let doc = { ...app.doc };
  let surfaceArg = 'clear'; // Card Shop: was 'tile', which builds the surface shader at once
  const fx = { swirl: 0, sx: 0.5, sy: 0.5, shake: 0 };
  let clock = 1, lastTime = null, frameNo = 0, wall = 0;
  let hasGlow = false;
  let pend = new Float32Array(PSTRIDE * 1024), pendN = 0, pendAge = 0;
  let lastGas = null, lastCount = 0;
  let drips = null;
  const mirror = new Uint8Array(MW * MW * 4);
  const slots = []; // {x, y, t, id, front}

  /* ───────────── building ───────────── */
  function build() {
    const G = createGL(gl);
    stats.float = G.float;
    const defs = `const float S0=${G.float ? '1.' : '.1'},S1=${G.float ? '1.' : '1./300.'};\n`;
    const prog = {
      goo: G.program('goo', SP.GOO_VS, '#define FULL 0\n' + defs + SP.GOO_FS),
      gooFx: G.program('gooFx', SP.GOO_VS, '#define FULL 1\n' + defs + SP.GOO_FS),
      dens: G.program('dens', SP.DENS_VS, defs + SP.DENS_FS),
      air: G.program('air', SP.AIR_VS, SP.AIR_FS),
      solidLive: [0, 1].map((k) => G.program('solidLive' + k, `#define PELLETS ${k}\n` + SP.SOLID_VS, `#define PELLETS ${k}\n` + SP.SOLID_LIVE_FS)),
      solidBake: [0, 1].map((k) => G.program('solidBake' + k, `#define PELLETS ${k}\n` + SP.SOLID_VS, `#define PELLETS ${k}\n` + SP.SOLID_BAKE_FS)),
      bake: G.program('bake', FULL_VS, CO.BAKE_FS),
      compose: G.program('compose', CO.TILE_VS, CO.COMPOSE_FS),
      quarter: G.program('quarter', CO.TILE_VS, CO.QUARTER_FS),
      blur: G.program('blur', FULL_VS, CO.BLUR_FS),
      brush: G.program('brush', FULL_VS, ED.BRUSH_FS),
      load: G.program('load', FULL_VS, ED.LOAD_FS),
      pick: G.program('pick', FULL_VS, ED.PICK_FS),
      exp: G.program('export', FULL_VS, ED.EXPORT_FS),
      imp: G.program('import', FULL_VS, ED.IMPORT_FS),
      shade: G.program('shade', FULL_VS, SHADE_FS),
      // Card Shop: only the see-through sheet is used, and this one shader takes a cold Intel laptop many seconds to build
      get surface() { const p = G.program('surface', FULL_VS, SURFACE_FS); Object.defineProperty(this, 'surface', { value: p }); return p; },
      mirror: G.program('mirror', FULL_VS, `uniform sampler2D uT; layout(location=0) out vec4 o0;
        void main(){ vec2 uv=gl_FragCoord.xy/${MW}.; float a=0.; for(int j=0;j<4;j++)for(int i=0;i<4;i++) a+=texture(uT,uv+(vec2(i,j)-1.5)/4./${MW}.).y; o0=vec4(a/16.); }`),
    };
    const empty = gl.createVertexArray();
    // particles
    const pbuf = gl.createBuffer(), pvao = gl.createVertexArray();
    gl.bindVertexArray(pvao);
    gl.bindBuffer(gl.ARRAY_BUFFER, pbuf);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, PSTRIDE * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    // tiles
    const tbuf = gl.createBuffer(), tvao = gl.createVertexArray();
    gl.bindVertexArray(tvao);
    gl.bindBuffer(gl.ARRAY_BUFFER, tbuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    R = {
      G, prog, empty, pbuf, pvao, pcap: 0, tbuf, tvao,
      layer: createLayer(G), field: null, dens: null, comp: null, q0: null, b0: null, b1: null, air: null,
      surf: null, img: null, black: G.tex(1, 1, 'rgba8'),
      load: [G.target(SLOTS * SLOT, SLOT, ['rgba8']), G.target(SLOTS * SLOT, SLOT, ['rgba8'])],
      pick: G.target(PICK, PICK, ['rgba8', 'rgba8'], gl.NEAREST),
      mirror: G.target(MW, MW, ['rgba8'], gl.NEAREST), pbo: gl.createBuffer(), fence: null, mirrorT: 0,
      tileList: null, dirty: null, wasLive: null, isLive: null, airDrawn: true,
      fpu: 1, dpu: 1,
    };
    gl.bindTexture(gl.TEXTURE_2D, R.black);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  function allocate() {
    const { G } = R, w = doc.pw, h = doc.ph, hf = G.float ? 'rgba16f' : 'rgba8';
    for (const k of ['field', 'dens', 'comp', 'q0', 'b0', 'b1', 'air']) if (R[k]) R[k].free();
    R.layer.alloc(w, h);
    R.layer.epoch = clock;
    // coarse, but never so coarse that a small droplet falls between the texels
    const fpu = Math.min(doc.pxPerUnit, Math.max(0.66, doc.pxPerUnit * 0.5));
    R.field = G.target(Math.ceil(doc.w * fpu), Math.ceil(doc.h * fpu), [hf, hf, hf]);
    R.dens = G.target(Math.ceil(doc.w * 0.2), Math.ceil(doc.h * 0.2), [hf]);
    R.fpu = R.field.w / doc.w; R.dpu = R.dens.w / doc.w;
    R.comp = G.target(w, h, ['rgba8', hf, 'rgba8'], gl.LINEAR, true);
    const qw = Math.ceil(w / 4), qh = Math.ceil(h / 4);
    R.q0 = G.target(qw, qh, [hf, 'rgba8']);
    R.b0 = G.target(qw, qh, [hf, 'rgba8']);
    R.b1 = G.target(qw, qh, [hf, 'rgba8']);
    R.air = G.target(qw, qh, ['rgba8']);
    const n = R.layer.nx * R.layer.ny;
    R.tileList = new Float32Array(n * 3);
    R.dirty = new Uint8Array(n).fill(1); R.wasLive = new Uint8Array(n); R.isLive = new Uint8Array(n);
    R.airDrawn = true; R.fxDirty = true; fieldDirty = true;
    for (const t of R.load) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); }
    drips = createDrips(doc);
    slots.length = 0;
    pendN = 0; hasGlow = false; mirror.fill(0); lastCount = 0;
    if (!R.field.ok || !R.comp.ok) console.warn('[render] a framebuffer is incomplete on this device');
    G.rest();
  }

  const tick = () => clock - R.layer.epoch;
  const stampNow = () => Math.floor((clock * 10) % 255) / 255;
  /** uniforms every pass that touches the painting wants; src = layer or scratch textures */
  function state(p, texs) {
    p.use().tex({ uL0: texs[0], uL1: texs[1], uL2: texs[2], uL3: texs[3] })
      .f1('uNow', tick()).f1('uStamp', stampNow()).f1('uPpu', doc.pxPerUnit).f2('uDocPx', doc.pw, doc.ph);
    return p;
  }
  function fields(p) {
    const f = R.field;
    return p.tex({ uF0: f.texs[0], uF1: f.texs[1], uF2: f.texs[2], uFD: R.dens.texs[0] })
      .f4('uFSize', f.w, f.h, R.dens.w, R.dens.h);
  }
  function particles(p, tpu) {
    return p.v4('uM0', m0).v4('uM1', m1).f2('uDoc', doc.w, doc.h).f1('uTpu', tpu);
  }

  /** GPU buffer <- a run of packed particles, starting at particle index `at` */
  function upload(buf, n, at, total) {
    gl.bindBuffer(gl.ARRAY_BUFFER, R.pbuf);
    if (total > R.pcap) {
      R.pcap = Math.max(2048, Math.ceil(total * 1.4));
    }
    if (at === 0) gl.bufferData(gl.ARRAY_BUFFER, R.pcap * PSTRIDE * 4, gl.DYNAMIC_DRAW); // orphan, no stall
    if (n) gl.bufferSubData(gl.ARRAY_BUFFER, at * PSTRIDE * 4, buf, 0, n * PSTRIDE);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  const scan = { goo: 0, fx: 0, solid: 0, pellets: 0, air: 0, x0: 0, y0: 0, x1: 0, y1: 0 };
  /** What is in this run of particles, and which tiles does it reach? */
  function inspect(buf, n, marks, reset) {
    const s = scan, k = doc.pxPerUnit, nx = R.layer.nx, ny = R.layer.ny, H = doc.ph;
    if (reset) { s.goo = s.fx = s.solid = s.pellets = s.air = 0; s.x0 = s.y0 = 1e9; s.x1 = s.y1 = -1e9; }
    for (let i = 0, o = 0; i < n; i++, o += PSTRIDE) {
      const mat = buf[o + P.MAT] | 0, m = MATERIALS[mat];
      if (!m) continue;
      const z = buf[o + P.Z] > 0 ? buf[o + P.Z] : 0;
      if (z > 0.5) s.air++;
      let r = buf[o + P.R] * (1 + Math.min(z, 500) * 0.0022);
      if (m.merge > 0) { s.goo++; if (mat === MAT.WATER || ((buf[o + P.FX] | 0) & 3)) s.fx++; r *= 5.5 * (1 + Math.min((Math.abs(buf[o + P.VX]) + Math.abs(buf[o + P.VY])) * 0.0012, 1.5)); } else { s.solid++; if (mat === MAT.B1) s.pellets++; r *= 2.5; }
      if ((buf[o + P.FX] | 0) & FX.GLOW) hasGlow = true;
      const x = buf[o] * k, y = H - buf[o + 1] * k, e = r * k + 3;
      const x0 = x - e, x1 = x + e, y0 = y - e, y1 = y + e;
      if (!(x1 > 0 && y1 > 0 && x0 < doc.pw && y0 < H)) continue;
      if (x0 < s.x0) s.x0 = x0; if (x1 > s.x1) s.x1 = x1; if (y0 < s.y0) s.y0 = y0; if (y1 > s.y1) s.y1 = y1;
      const ax = Math.max(0, (x0 / TILE) | 0), bx = Math.min(nx - 1, (x1 / TILE) | 0);
      const ay = Math.max(0, (y0 / TILE) | 0), by = Math.min(ny - 1, (y1 / TILE) | 0);
      for (let j = ay; j <= by; j++) for (let i2 = ax; i2 <= bx; i2++) marks[j * nx + i2] = 1;
    }
    return s;
  }

  /** Splat the first n uploaded particles into the field buffers. */
  function splat(n, goo, effects) {
    gl.disable(gl.SCISSOR_TEST);
    // the third buffer (glow, glitter, water) is only filled, and only paid for, when something needs it
    const third = effects > 0, all = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2];
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.field.fbo);
    gl.drawBuffers(third || R.fxDirty ? all : [all[0], all[1], gl.NONE]);
    if (R.fxDirty && !third) { gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.drawBuffers([all[0], all[1], gl.NONE]); }
    R.fxDirty = third;
    for (const [t, p, tpu] of [[R.field, third ? R.prog.gooFx : R.prog.goo, R.fpu], [R.dens, R.prog.dens, R.dpu]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.viewport(0, 0, t.w, t.h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!goo) continue;
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
      particles(p.use(), tpu);
      gl.bindVertexArray(R.pvao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.disable(gl.BLEND);
    }
  }

  /** pellets first, then cubes, corn and seeds on top of them */
  function solids(s, n, ready) {
    gl.bindVertexArray(R.pvao);
    for (const k of [1, 0]) {
      if (!(k ? s.pellets : s.solid - s.pellets)) continue;
      particles(ready(k), doc.pxPerUnit);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
  }

  /* ───────────── baking ───────────── */
  let marks = null;
  function flushBakes() {
    if (!pendN) return;
    const L = R.layer, n = pendN;
    pendN = 0; pendAge = 0;
    if (!marks || marks.length !== R.dirty.length) marks = new Uint8Array(R.dirty.length);
    marks.fill(0);
    const s = inspect(pend, n, marks, true);
    if (s.x1 <= s.x0) return;
    upload(pend, n, 0, n);
    if (s.goo) splat(n, s.goo, s.fx);
    const bx0 = Math.max(0, Math.floor(s.x0)), by0 = Math.max(0, Math.floor(s.y0));
    const bx1 = Math.min(doc.pw, Math.ceil(s.x1)), by1 = Math.min(doc.ph, Math.ceil(s.y1));
    const stepX = L.SCRATCH_W / TILE, stepY = L.SCRATCH_H / TILE;
    for (let ty = 0; ty < L.ny; ty += stepY) for (let tx = 0; tx < L.nx; tx += stepX) {
      let ax = 99, ay = 99, zx = -1, zy = -1;
      for (let j = 0; j < stepY && ty + j < L.ny; j++) for (let i = 0; i < stepX && tx + i < L.nx; i++) {
        if (!marks[(ty + j) * L.nx + tx + i]) continue;
        if (i < ax) ax = i; if (i > zx) zx = i; if (j < ay) ay = j; if (j > zy) zy = j;
      }
      if (zx < 0) continue;
      const x = Math.max(bx0, (tx + ax) * TILE), y = Math.max(by0, (ty + ay) * TILE);
      const w = Math.min(bx1, (tx + zx + 1) * TILE) - x, h = Math.min(by1, (ty + zy + 1) * TILE) - y;
      if (w <= 0 || h <= 0) continue;
      if (s.goo) {
        const cx = Math.max(0, x - L.PAD), cy = Math.max(0, y - L.PAD);
        const cw = Math.min(doc.pw, x + w + L.PAD) - cx, ch = Math.min(doc.ph, y + h + L.PAD) - cy;
        L.toScratch(cx, cy, cw, ch);
        L.bind(x, y, w, h);
        fields(state(R.prog.bake, L.scratch.texs)).i2('uOff', cx, cy);
        gl.uniform4i(R.prog.bake.u.uBox || null, 0, 0, cw - 1, ch - 1);
        gl.bindVertexArray(R.empty);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (s.solid) {
        L.toScratch(x, y, w, h);
        L.bind(x, y, w, h);
        solids(s, n, (k) => state(R.prog.solidBake[k], L.scratch.texs).i2('uOff', x, y));
      }
      L.touch(x, y, x + w, y + h, (t) => { R.dirty[t] = 1; });
    }
    gl.disable(gl.SCISSOR_TEST);
    stats.baked += n;
  }

  /* ───────────── the frame ───────────── */
  function compose(n, s) {
    const L = R.layer, N = R.dirty.length, live = s.goo > 0;
    splatLive(n, s);
    // drying is slow: every tile with paint is looked at again a few times a second, in turn
    const every = 12;
    let c = 0;
    for (let t = 0; t < N; t++) {
      if (!(R.isLive[t] || R.wasLive[t] || R.dirty[t] || (L.occ[t] && (t + frameNo) % every === 0))) continue;
      R.tileList[c * 3] = (t % L.nx) * TILE; R.tileList[c * 3 + 1] = Math.floor(t / L.nx) * TILE;
      R.tileList[c * 3 + 2] = R.isLive[t] && live ? 1 : 0;
      c++;
      R.dirty[t] = 0; R.wasLive[t] = R.isLive[t];
    }
    stats.tiles = c;
    if (!c) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, R.tbuf);
    gl.bufferData(gl.ARRAY_BUFFER, R.tileList, gl.DYNAMIC_DRAW, 0, c * 3);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    gl.bindFramebuffer(gl.FRAMEBUFFER, R.comp.fbo);
    gl.viewport(0, 0, R.comp.w, R.comp.h);
    fields(state(R.prog.compose, L.texs)).f1('uTile', TILE);
    gl.bindVertexArray(R.tvao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c);
    if (s.solid) {
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
      gl.clearBufferfv(gl.DEPTH, 0, [1]);
      gl.disable(gl.BLEND);
      solids(s, n, (k) => fields(state(R.prog.solidLive[k], L.texs)).f1('uEdge', 0));
      gl.depthMask(false);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      solids(s, n, (k) => fields(state(R.prog.solidLive[k], L.texs)).f1('uEdge', 1));
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
    }
    // small maps: only the same tiles, then a blur of the lot
    const C = R.comp.texs, q = R.q0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, q.fbo);
    gl.viewport(0, 0, q.w, q.h);
    R.prog.quarter.use().tex({ uC0: C[0], uC1: C[1], uC2: C[2] }).f2('uQSize', q.w, q.h).f2('uDocPx', doc.pw, doc.ph).f1('uTile', TILE);
    gl.bindVertexArray(R.tvao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c);
    gl.bindVertexArray(R.empty);
    const k = doc.pxPerUnit / 4 * 1.9; // blur in world units, whatever the resolution
    const pass = (from, to, dx, dy) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
      R.prog.blur.use().tex({ uT: from.texs[0], uT2: from.texs[1] }).f2('uQSize', q.w, q.h).f2('uDir', dx * k / q.w, dy * k / q.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pass(q, R.b1, 1, 0); pass(R.b1, R.b0, 0, 1);
  }
  let fieldDirty = true;
  function splatLive(n, s) {
    if (s.goo) { splat(n, s.goo, s.fx); fieldDirty = true; } else if (fieldDirty) { splat(0, 0, 0); fieldDirty = false; }
    if (s.air || R.airDrawn) {
      const t = R.air;
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.viewport(0, 0, t.w, t.h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (s.air) {
        gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
        particles(R.prog.air.use(), t.w / doc.w);
        gl.bindVertexArray(R.pvao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);
      }
      R.airDrawn = s.air > 0;
    }
  }

  function shade(clean, transparent) {
    const C = R.comp.texs, g = lastGas;
    let wisp = null, paint = null;
    if (g) { wisp = g.wispTex || null; paint = g.paintTex || null; }
    if (wisp && !(wisp instanceof WebGLTexture)) wisp = null;
    if (paint && !(paint instanceof WebGLTexture)) paint = null;
    const k = clean ? 0 : fx.shake;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, doc.pw, doc.ph);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    const p = R.prog.shade.use();
    p.tex({ uC0: C[0], uC1: C[1], uC2: C[2], uQ0: R.q0.texs[0], uB0: R.b0.texs[0], uB1: R.b0.texs[1], uAir: R.air.texs[0],
      uSurf: R.surf || R.black, uWisp: wisp || R.black, uGasP: paint || R.black });
    p.f2('uDocPx', doc.pw, doc.ph).f1('uPpu', doc.pxPerUnit).f1('uTime', wall % 1000)
      .f4('uSwirl', fx.sx, fx.sy, clean ? 0 : fx.swirl, doc.pw / doc.ph)
      .f4('uKick', k > 0.004 ? Math.sin(wall * 47) * 0.007 * k : 0, k > 0.004 ? Math.cos(wall * 39) * 0.009 * k : 0, k > 0.004 ? Math.sin(wall * 31) * 0.012 * k : 0, 0)
      .f4('uOn', R.surf && !transparent ? 1 : 0, wisp || paint ? 1 : 0, hasGlow ? 1 : 0, R.airDrawn ? 1 : 0);
    gl.bindVertexArray(R.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** paintAt's coarse copy: read back without waiting for the GPU */
  function mirrorStep() {
    if (R.fence) {
      const st = gl.clientWaitSync(R.fence, 0, 0);
      if (st === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(R.fence); R.fence = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, R.pbo);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, mirror);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      return;
    }
    if (wall - R.mirrorT < 0.4) return;
    R.mirrorT = wall;
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.mirror.fbo);
    gl.viewport(0, 0, MW, MW);
    R.prog.mirror.use().tex({ uT: R.q0.texs[0] });
    gl.bindVertexArray(R.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, R.pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, MW * MW * 4, gl.STREAM_READ);
    gl.readPixels(0, 0, MW, MW, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    R.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }

  /* ───────────── surface ───────────── */
  function drawSurface() {
    const { G } = R, arg = surfaceArg;
    let kind = -1, col = [1, 1, 1], img = null;
    if (typeof arg === 'string') kind = SURFACE_IDS.indexOf(arg);
    if (arg === 'color' || (arg && arg.color)) { kind = 7; col = (arg && arg.color) || (app.store && app.store.state.surfaceColor) || col; }
    if (arg && arg.image) { kind = 8; img = arg.image; }
    if (arg === 'image') return; // main says "still the image": keep what is there
    if (R.surf) { gl.deleteTexture(R.surf); R.surf = null; }
    if (kind < 0) return; // 'clear' (or something unknown): the page shows through
    let fit = [1, 1], it = null;
    if (img) {
      const iw = img.naturalWidth || img.videoWidth || img.width || 1, ih = img.naturalHeight || img.videoHeight || img.height || 1;
      const s = Math.min(1, 2048 / Math.max(iw, ih));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(iw * s)); c.height = Math.max(1, Math.round(ih * s));
      const g = c.getContext('2d');
      try { g.drawImage(img, 0, 0, c.width, c.height); } catch (err) { console.warn('[render] cannot draw that image', err); return; }
      surfaceArg = { image: c }; // our own copy: the caller may close its ImageBitmap
      const a = c.width / c.height, d = doc.pw / doc.ph; // cover
      fit = a > d ? [d / a, 1] : [1, a / d];
      it = G.tex(c.width, c.height, 'rgba8');
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    const t = G.target(doc.pw, doc.ph, ['rgba8']);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.viewport(0, 0, doc.pw, doc.ph);
    gl.disable(gl.BLEND);
    R.prog.surface.use().tex({ uImg: it || R.black }).i1('uKind', kind).f2('uDocPx', doc.pw, doc.ph).f2('uDoc', doc.w, doc.h)
      .f4('uFit', fit[0], fit[1], 0, 0);
    gl.uniform3f(R.prog.surface.u.uColor || null, col[0], col[1], col[2]);
    gl.bindVertexArray(R.empty);
    gl.enable(gl.SCISSOR_TEST);
    // in pieces: grass is slow, and one long draw can trip a phone's GPU watchdog
    for (let y = 0; y < doc.ph; y += 256) for (let x = 0; x < doc.pw; x += 512) { gl.scissor(x, y, 512, 256); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(t.fbo);
    if (it) gl.deleteTexture(it);
    R.surf = t.texs[0];
  }

  /* ───────────── brushes ───────────── */
  /** The load that belongs to this finger: the one whose last position this call continues from. */
  function slotFor(x, y, dx, dy, radius) {
    let best = null, bd = radius * 0.8 + 3;
    for (const s of slots) {
      if (clock - s.t > 0.6 && wall - s.w > 0.6) continue;
      const d = Math.hypot(s.x - (x - dx), s.y - (y - dy));
      if (d < bd) { bd = d; best = s; }
    }
    if (best) { best.fresh = false; return best; }
    if (slots.length < SLOTS) { best = { id: slots.length, front: 0, seed: 0 }; slots.push(best); } else best = slots.reduce((a, b) => (a.w < b.w ? a : b));
    best.fresh = true; best.seed = app.rng.next();
    return best;
  }

  function brushPass(op, X, Y, rad, dX, dY, str, slot, seed) {
    const L = R.layer, reach = Math.ceil(rad * 1.25 + Math.hypot(dX, dY)) + 3;
    const x0 = Math.max(0, Math.floor(X - reach)), y0 = Math.max(0, Math.floor(Y - reach));
    const x1 = Math.min(doc.pw, Math.ceil(X + reach)), y1 = Math.min(doc.ph, Math.ceil(Y + reach));
    if (x1 <= x0 || y1 <= y0) return;
    // a brush wider than the scratch copy is done in pieces (with a margin, for the ones that move paint)
    const m = 12, sw = L.SCRATCH_W - 2 * m, sh = L.SCRATCH_H - 2 * m;
    for (let y = y0; y < y1; y += sh) for (let x = x0; x < x1; x += sw) {
      const cx0 = Math.max(0, x - m), cy0 = Math.max(0, y - m);
      const cx1 = Math.min(doc.pw, x + sw + m, x1 + m), cy1 = Math.min(doc.ph, y + sh + m, y1 + m);
      L.toScratch(cx0, cy0, cx1 - cx0, cy1 - cy0);
      L.bind(x, y, Math.min(sw, x1 - x), Math.min(sh, y1 - y));
      const p = state(R.prog.brush, L.scratch.texs).tex({ uLoad: slot ? R.load[slot.front].texs[0] : R.black });
      p.i2('uOff', cx0, cy0).f4('uBox', cx0, cy0, cx1, cy1).i1('uOp', op).f2('uPos', X, Y).f1('uRad', rad).f2('uDelta', dX, dY)
        .f1('uStr', str).f1('uSeed', seed).f4('uSlot', slot ? slot.id / SLOTS : 0, 0, 1 / SLOTS, 1);
      gl.bindVertexArray(R.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.SCISSOR_TEST);
    L.touch(x0, y0, x1, y1, (t) => { R.dirty[t] = 1; });
  }

  function pickUp(slot, X, Y, rad, move) {
    const to = R.load[1 - slot.front];
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
    gl.viewport(0, 0, to.w, to.h);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(slot.id * SLOT, 0, SLOT, SLOT);
    state(R.prog.load, R.layer.texs).tex({ uLoad: R.load[slot.front].texs[0] })
      .f4('uSlotPx', slot.id * SLOT, 0, SLOT, SLOT).f2('uPos', X, Y).f1('uRad', rad).f1('uMove', move).f1('uFresh', slot.fresh ? 1 : 0);
    gl.bindVertexArray(R.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
    slot.front = 1 - slot.front; slot.fresh = false;
  }

  /** is any painted tile under this disc? (world units) */
  function anyPaint(x, y, r) {
    const L = R.layer, k = doc.pxPerUnit, Y = doc.ph - y * k, X = x * k; r *= k;
    const ax = Math.max(0, Math.floor((X - r) / TILE)), bx = Math.min(L.nx - 1, Math.floor((X + r) / TILE));
    const ay = Math.max(0, Math.floor((Y - r) / TILE)), by = Math.min(L.ny - 1, Math.floor((Y + r) / TILE));
    for (let j = ay; j <= by; j++) for (let i = ax; i <= bx; i++) if (L.occ[j * L.nx + i]) return true;
    return false;
  }

  /** what a bit of painting was made of, guessed from how it looks */
  function guess(gloss, lumpy, crack, kind, r, g, b) {
    if (kind === 1) return r > 0.6 && g > 0.42 && b < 0.45 && gloss > 0.6 ? MAT.CORN : gloss > 0.4 ? MAT.SEED : MAT.B1;
    let best = MAT.B4, bd = 1e9;
    for (let m = MAT.B2; m <= MAT.B7; m++) {
      const M = MATERIALS[m], d = (M.gloss - gloss) ** 2 + (M.lumpy - lumpy) ** 2 * 0.8 + (M.crack - crack) ** 2 * 0.8;
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  const pickA = new Uint8Array(PICK * PICK * 4), pickB = new Uint8Array(PICK * PICK * 4);
  let liftBuf = new Float32Array(PSTRIDE * 1024);

  /* ───────────── API ───────────── */
  const api = {
    setDoc(d) {
      doc = { ...d };
      if (!R) return;
      allocate(); drawSurface(); R.G.rest();
    },
    setSurface(arg) {
      if (arg == null) arg = 'tile';
      if (arg !== 'image') surfaceArg = arg;
      if (!R) return;
      drawSurface(); R.G.rest();
    },
    /** Card Shop: let the paint set for s seconds without drawing (new paint then lies ON the old) */
    age(s) { if (R && !lost) { flushBakes(); clock += s; } },
    /** Card Shop: an empty sheet with every clock back at the start, so the same paint gives the same picture */
    restart() { clock = 1; lastTime = null; wall = 0; frameNo = 0; if (R) { R.layer.epoch = 1; R.mirrorT = 0; } api.clear(); },
    clear() {
      pendN = 0; hasGlow = false; mirror.fill(0); slots.length = 0;
      if (!R) return;
      drips.forget(); R.layer.clear(); R.dirty.fill(1); R.G.rest();
    },
    bake(buf, count) {
      count |= 0;
      if (!R || !buf || count <= 0) return;
      const need = (pendN + count) * PSTRIDE;
      if (need > pend.length) { const p = new Float32Array(Math.max(need, pend.length * 2)); p.set(pend.subarray(0, pendN * PSTRIDE)); pend = p; }
      pend.set(buf.subarray(0, count * PSTRIDE), pendN * PSTRIDE);
      let w = pendN * PSTRIDE; // written position: a copy that would add nothing is left out
      for (let i = 0; i < count; i++) {
        const o = (pendN + i) * PSTRIDE, m = MATERIALS[pend[o + P.MAT] | 0];
        if (!m) continue;
        let share = 1;
        if (m.runny > 0.5 && pend[o + P.MAT] !== MAT.WATER) {
          share = drips.share(pend[o + P.X], pend[o + P.Y], pend[o + P.R], clock);
          if (share < 0.06) continue;
        }
        if (o !== w) pend.copyWithin(w, o, o + PSTRIDE);
        pend[w + P.Z] = 0; pend[w + P.VX] = 0; pend[w + P.VY] = 0; pend[w + P.SPARE] = share; // lying still from now on
        w += PSTRIDE;
      }
      pendN = w / PSTRIDE;
    },
    render(buf, count, o) {
      if (!R || lost) return;
      const time = (o && o.time) || 0, dt = (o && o.dt) || 0;
      // our own clock: the sim's can jump (undo, opening a painting, a new sheet) and paint must not
      const step = lastTime === null ? 0 : time - lastTime;
      if (step > 0) clock += Math.min(step, 1);
      lastTime = time; wall += dt; frameNo++;
      fx.shake *= Math.exp(-dt * 4.5); if (fx.shake < 0.004) fx.shake = 0;
      lastGas = (o && o.gas) || null;
      count = buf ? Math.min(count | 0, (buf.length / PSTRIDE) | 0) : 0;
      if (clock - R.layer.epoch > CLOCK_SPAN) { flushBakes(); R.layer.rebase(clock); }
      if (pendN && (++pendAge >= 4 || pendN > 1500)) flushBakes();

      R.isLive.fill(0);
      inspect(buf, count, R.isLive, true);
      const s = inspect(pend, pendN, R.isLive, false), n = count + pendN;
      if (n) { upload(buf, count, 0, n); if (pendN) upload(pend, pendN, count, n); }
      compose(n, s);
      shade(false, false);
      mirrorStep();
      R.G.rest();
      stats.live = lastCount = n;
      stats.undoMB = Math.round(R.layer.undoBytes() / 1048576);
    },
    brush(op, x, y, radius, strength = 1, dx = 0, dy = 0) {
      const id = OP[op];
      if (!R || lost || id === undefined || !(radius > 0) || !Number.isFinite(x + y + dx + dy)) return;
      flushBakes();
      strength = Math.max(0, Math.min(1, strength));
      if (!anyPaint(x, y, radius * 1.3) && id !== OP.smudge) { R.G.rest(); return; }
      const k = doc.pxPerUnit, rad = radius * k;
      if (id !== OP.smudge) {
        if (id === OP.erase || id === OP.wash) drips.forget(x, y, radius);
        brushPass(id, x * k, doc.ph - y * k, rad, dx * k, -dy * k, strength, null, (clock * 0.37) % 1);
      } else {
        const len = Math.hypot(dx, dy), slot = slotFor(x, y, dx, dy, radius);
        const n = Math.max(1, Math.min(12, Math.ceil(len / (radius * 0.2))));
        if (slot.fresh) pickUp(slot, (x - dx) * k, doc.ph - (y - dy) * k, rad, 0);
        if (len > 0.01) for (let i = 1; i <= n; i++) {
          const f = i / n - 1, px = (x + dx * f) * k, py = doc.ph - (y + dy * f) * k;
          brushPass(OP.smudge, px, py, rad, dx * k / n, -dy * k / n, strength, slot, slot.seed);
          pickUp(slot, px, py, rad, len / n / radius);
        }
        slot.x = x; slot.y = y; slot.t = clock; slot.w = wall;
      }
      R.G.rest();
    },
    lift(x, y, radius, maxCount = 400) {
      if (!R || lost || !(radius > 0)) return null;
      flushBakes();
      if (!anyPaint(x, y, radius)) { R.G.rest(); return null; }
      const cap = Math.max(1, Math.min(4000, maxCount | 0)), k = doc.pxPerUnit;
      const cell = Math.max(BASE_R * 1.45, 2 * radius / PICK, Math.sqrt(Math.PI * radius * radius / cap));
      const grid = Math.min(PICK, Math.ceil(2 * radius / cell));
      const X = x * k, Y = doc.ph - y * k;
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.pick.fbo);
      gl.viewport(0, 0, PICK, PICK);
      state(R.prog.pick, R.layer.texs).f2('uPos', X, Y).f1('uCell', cell * k).f1('uGrid', grid);
      gl.bindVertexArray(R.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, grid, grid, gl.RGBA, gl.UNSIGNED_BYTE, pickA);
      gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, grid, grid, gl.RGBA, gl.UNSIGNED_BYTE, pickB);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      if (liftBuf.length < cap * PSTRIDE) liftBuf = new Float32Array(cap * PSTRIDE);
      let n = 0;
      for (let layerNo = 0; layerNo < 3 && n < cap; layerNo++) { // thick paint gives more than one bit per cell
        for (let j = 0; j < grid && n < cap; j++) for (let i = 0; i < grid && n < cap; i++) {
          const o = (j * grid + i) * 4, cov = pickA[o + 3] / 255;
          const ox = (i - (grid - 1) / 2) * cell, oy = -(j - (grid - 1) / 2) * cell;
          if (cov < 0.25 || ox * ox + oy * oy > (radius - 2.5) * (radius - 2.5)) continue;
          const H = pickB[o] / 255 * 64;
          if (layerNo && H < layerNo * 24) continue;
          const kg = pickB[o + 1], kind = Math.min(2, Math.floor((kg + 0.5) / 85)), gloss = (kg - kind * 85) / 84;
          const lumpy = (pickB[o + 2] >> 4) / 15, crack = (pickB[o + 2] & 15) / 15;
          const r = pickA[o] / 255, g = pickA[o + 1] / 255, b = pickA[o + 2] / 255;
          const mat = guess(gloss, lumpy, crack, kind, r, g, b);
          if (kind === 1 && (layerNo || ((i + j) & 1))) continue; // a kernel is bigger than a cell
          const q = n++ * PSTRIDE, jx = Math.random() - 0.5, jy = Math.random() - 0.5;
          liftBuf[q + P.X] = x + ox + jx * cell * 0.5; liftBuf[q + P.Y] = y + oy + jy * cell * 0.5; liftBuf[q + P.Z] = 0;
          liftBuf[q + P.R] = BASE_R * MATERIALS[mat].size * (0.92 + 0.16 * Math.random());
          liftBuf[q + P.CR] = r; liftBuf[q + P.CG] = g; liftBuf[q + P.CB] = b;
          liftBuf[q + P.MAT] = mat;
          liftBuf[q + P.FX] = ((pickB[o + 3] >> 4) > 7 ? FX.GLOW : 0) | ((pickB[o + 3] & 15) > 7 ? FX.SPARKLE : 0);
          liftBuf[q + P.SEED] = Math.random();
          liftBuf[q + P.VX] = 0; liftBuf[q + P.VY] = 0; liftBuf[q + P.A] = 1; liftBuf[q + P.AGE] = 0; liftBuf[q + P.VZ] = 0; liftBuf[q + P.SPARE] = 0;
        }
      }
      if (n) drips.forget(x, y, radius);
      if (n) brushPass(OP.cut, X, Y, radius * k, 0, 0, 1, null, 0);
      R.G.rest();
      return n ? { buf: liftBuf, count: n } : null;
    },
    paintAt(x, y) {
      const i = Math.floor(x / doc.w * MW), j = Math.floor((1 - y / doc.h) * MW);
      return i < 0 || j < 0 || i >= MW || j >= MW ? 0 : mirror[(j * MW + i) * 4] / 255;
    },
    setFx(o) {
      if (!o) return;
      if (o.swirl !== undefined) fx.swirl = Math.max(0, Math.min(1, o.swirl));
      if (o.swirlX !== undefined) fx.sx = o.swirlX / doc.w;
      if (o.swirlY !== undefined) fx.sy = 1 - o.swirlY / doc.h;
      if (o.shake !== undefined) fx.shake = Math.max(fx.shake, Math.min(2, o.shake));
    },
    snapshot() {
      if (!R || lost) return null;
      flushBakes();
      const s = R.layer.snapshot();
      s.glow = hasGlow;
      R.G.rest();
      return s;
    },
    restore(s) {
      if (!R || lost || !s) return;
      pendN = 0; slots.length = 0; drips.forget();
      if (R.layer.restore(s, (t) => { R.dirty[t] = 1; })) hasGlow = s.glow;
      R.G.rest();
    },
    release(s) { if (R && !lost) R.layer.release(s); },
    get maxSnapshots() { return R && !lost ? R.layer.capacity(BUDGET) : 2; },

    exportImage(o) {
      const c = document.createElement('canvas');
      c.width = doc.pw; c.height = doc.ph;
      if (!R || lost) return c;
      const g = c.getContext('2d');
      shade(true, !!(o && o.transparent));
      g.drawImage(gl.canvas, 0, 0); // same task as the draw, so the buffer is still there
      shade(false, false);
      R.G.rest();
      return c;
    },
    exportLayers() {
      const out = { v: 1, w: doc.pw, h: doc.ph, glow: hasGlow, rect: null, color: null, form: null, props: null };
      if (!R || lost) return out;
      flushBakes();
      const L = R.layer;
      let ax = 1e9, ay = 1e9, bx = -1, by = -1;
      for (let t = 0; t < L.occ.length; t++) if (L.occ[t]) {
        const i = t % L.nx, j = Math.floor(t / L.nx);
        if (i < ax) ax = i; if (i > bx) bx = i; if (j < ay) ay = j; if (j > by) by = j;
      }
      if (bx < 0) { R.G.rest(); return out; }
      const x = ax * TILE, y = ay * TILE, w = Math.min(doc.pw, (bx + 1) * TILE) - x, h = Math.min(doc.ph, (by + 1) * TILE) - y;
      const t = R.G.target(w, h, ['rgba8', 'rgba8', 'rgba8'], gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      state(R.prog.exp, L.texs).i2('uOff', x, y);
      gl.bindVertexArray(R.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
      const read = (i) => { const a = new Uint8Array(w * h * 4); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
      out.rect = [x, y, w, h]; out.color = read(0); out.form = read(1); out.props = read(2);
      t.free();
      R.G.rest();
      return out;
    },
    importLayers(o) {
      if (!R || lost || !o) return;
      api.clear();
      if (!o.rect || !o.color || !o.form || !o.props) return;
      const [x, y, w, h] = o.rect, n = w * h * 4;
      if (!(w > 0 && h > 0) || o.color.length !== n || o.form.length !== n || o.props.length !== n) { console.warn('[render] importLayers: sizes do not add up'); return; }
      const { G } = R, L = R.layer;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      const up = (a) => { const t = G.tex(w, h, 'rgba8', gl.NEAREST); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(a.buffer, a.byteOffset, n)); return t; };
      const e = [up(o.color), up(o.form), up(o.props)];
      const sx = doc.pw / (o.w || doc.pw), sy = doc.ph / (o.h || doc.ph); // a painting from a differently sized sheet is stretched to fit
      const X = Math.floor(x * sx), Y = Math.floor(y * sy), W = Math.min(doc.pw - X, Math.ceil(w * sx)), H = Math.min(doc.ph - Y, Math.ceil(h * sy));
      L.bind(X, Y, W, H);
      state(R.prog.imp, [null, null, null, null]).tex({ uE0: e[0], uE1: e[1], uE2: e[2] }).f4('uRect', x * sx, y * sy, w * sx, h * sy);
      gl.bindVertexArray(R.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      e.forEach((t) => gl.deleteTexture(t));
      L.touch(X, Y, X + W, Y + H, (t) => { R.dirty[t] = 1; });
      hasGlow = !!o.glow;
      G.rest();
    },
    stats,
  };

  /* ───────────── context loss ───────────── */
  const canvas = gl.canvas;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; R = null; });
  canvas.addEventListener('webglcontextrestored', () => {
    // the GPU copy of the painting is gone; loose particles and everything on the CPU carry on
    try { lost = false; build(); allocate(); drawSurface(); R.G.rest(); } catch (err) { console.error('[render] could not come back', err); R = null; lost = true; }
  });

  build();
  allocate();
  drawSurface();
  R.G.rest();
  return api;
}
